/*
Mounts the SDK's Streamable HTTP handler at the managed /mcp endpoint.
Argsbarg admits requests, binds their verified locals and credential source, and preserves native HTTP denials.
*/

import { createMcpHandler } from "#mcp-server";
import type { Denial, NameView } from "../core/invocation.ts";
import type { AllowedOrigins, Locals } from "../core/types.ts";
import type { HttpMount } from "../server/listener.ts";
import { type OriginGateOptions, withOriginGate } from "../server/origin.ts";
import type { McpPrompts } from "./prompts.ts";
import { decodeMcpName, isMcpTaskMethod, type McpServerInfo, mcpErrorResponse } from "./protocol.ts";
import type { McpRegistry } from "./registry.ts";
import type { McpResources } from "./resources.ts";
import { createMcpSdkServer } from "./sdk-server.ts";
import { createMcpTaskListenExtension, type McpTaskRuntime } from "./tasks.ts";

/** Stable mount-local view of the MCP routing headers before the body is consumed. */
export interface McpHttpMiddlewareContext {
  /** Exact `Mcp-Method` value supplied by the caller. */
  readonly method: string;
  /** Decoded `Mcp-Name` value, omitted when the caller did not supply it. */
  readonly name?: string;
  /** Case-insensitive name-only view over the native request headers. */
  readonly headers: NameView;
}

/** One middleware decision: a native response stops dispatch; fresh locals continue it. */
export type McpHttpMiddlewareResult<Seed extends object> =
  | {
      /** Continues with fresh verified request-local seed locals. */
      readonly kind: "next";
      /** Verified locals merged before D2 guard evaluation. */
      readonly locals: Seed;
    }
  | {
      /** Ends the request before body decoding or MCP dispatch. */
      readonly kind: "respond";
      /** Exact native HTTP response returned to the caller. */
      readonly response: Response;
    };

/** Mount-local middleware run before body consumption or MCP dispatch. */
export type McpHttpMiddleware<Seed extends object> = (
  /** Native request retained only at the HTTP middleware boundary. */
  request: Request,
  /** Parsed routing-header values and a non-enumerable credential source. */
  context: McpHttpMiddlewareContext,
) => McpHttpMiddlewareResult<Seed> | Promise<McpHttpMiddlewareResult<Seed>>;

/** Public MCP HTTP policy configuration. */
export interface McpHttpConfig<Seed extends object = Locals> {
  /** Exact trusted HTTP(S) origins, or "*" to skip the Origin gate. */
  readonly allowedOrigins?: AllowedOrigins;
  /** Optional pre-dispatch middleware that verifies and seeds one HTTP caller. */
  readonly middleware?: McpHttpMiddleware<Seed>;
}

/** Inputs for constructing the package-internal MCP HTTP mount. */
export interface CreateMcpHttpMountOptions<Seed extends object> extends OriginGateOptions {
  /** Startup registry containing the app's tools and optional generated guide reader. */
  readonly registry: McpRegistry<Seed>;
  /** Snapshot of the app's fixed and parameterized resource declarations. */
  readonly resources: McpResources<Seed>;
  /** Snapshot of the app's MCP prompt declarations. */
  readonly prompts?: McpPrompts<Seed>;
  /** Optional configured app-owned Tasks provider runtime. */
  readonly tasks?: McpTaskRuntime;
  /** Identity returned by the SDK in discovery. */
  readonly serverInfo: McpServerInfo;
  /** App-owned instructions returned by discovery. */
  readonly instructions?: string;
  /** Optional pre-dispatch verification of an HTTP caller. */
  readonly middleware?: McpHttpMiddleware<Seed>;
  /** Creates runtime-owned framework locals once for each dispatched request. */
  readonly seedLocals?: () => Seed;
  /** Graceful listener stop ends subscriptions while ordinary calls drain. */
  readonly subscriptionShutdown?: AbortSignal;
}

/** Context shared by the SDK factory and HTTP response for one admitted request. */
interface AdmittedRequest<Seed extends object> {
  /** Frozen name-only view over the original request headers. */
  readonly headers: NameView;
  /** Verified caller locals returned from middleware. */
  readonly middlewareLocals: Seed;
  /** Optional native HTTP denial reported by Argsbarg's invocation layer. */
  denial?: Denial;
  /** Whether the verified tool result includes an app-owned task handle. */
  taskReference?: boolean;
}

/** Creates an SDK-backed mount for the exact `/mcp` path. */
export function createMcpHttpMount<Seed extends object>(options: CreateMcpHttpMountOptions<Seed>): HttpMount {
  const admittedRequests = new WeakMap<Request, AdmittedRequest<Seed>>();
  const taskListen = options.tasks === undefined ? undefined : createMcpTaskListenExtension(
    options.tasks,
    ({ requestInfo, signal }) => {
      const admitted = requestInfo === undefined ? undefined : admittedRequests.get(requestInfo);
      if (admitted === undefined) throw new Error("Missing MCP subscription admission");
      return {
        source: "http",
        surface: "mcp",
        headers: admitted.headers,
        signal,
        locals: { ...admitted.middlewareLocals, ...options.seedLocals?.() },
      };
    },
  );
  const handler = createMcpHandler(({ requestInfo }) => {
    const admitted = requestInfo === undefined ? undefined : admittedRequests.get(requestInfo);
    if (admitted === undefined) throw new Error("Missing MCP request admission");
    return createMcpSdkServer({
      registry: options.registry,
      resources: options.resources,
      ...(options.prompts === undefined ? {} : { prompts: options.prompts }),
      serverInfo: options.serverInfo,
      ...(options.instructions === undefined ? {} : { instructions: options.instructions }),
      ...(options.tasks === undefined ? {} : { tasks: options.tasks }),
      headers: admitted.headers,
      /** Combines verified caller locals with fresh framework locals for this call. */
      createSeedLocals: () => ({ ...admitted.middlewareLocals, ...options.seedLocals?.() }),
      /** Retains typed denial metadata until the SDK returns the response. */
      onDenial: (denial) => {
        admitted.denial = denial;
      },
      /** Marks an app-owned handle so this response can preserve the task cache policy. */
      onTaskReference: () => {
        admitted.taskReference = true;
      },
    });
  }, {
    legacy: "reject",
    ...(taskListen === undefined ? {} : { listenExtensions: [taskListen] }),
    ...(options.subscriptionShutdown === undefined ? {} : { subscriptionShutdown: options.subscriptionShutdown }),
  });

  return withOriginGate("mcp.http.allowedOrigins", options, {
    claims: [{ kind: "exact", path: "/mcp" }],
    /** Passes one admitted POST from the shared Web bridge to the SDK. */
    async handle(request, context) {
      if (request.method !== "POST") {
        return new Response(null, { status: 405, headers: { Allow: "POST" } });
      }

      const requestHeaders = new Headers(request.headers);
      const method = requestHeaders.get("Mcp-Method");
      const rawName = requestHeaders.get("Mcp-Name");
      const name = rawName === null ? undefined : decodeMcpName(rawName);
      if (!method) return routingHeaderError("Mcp-Method is required");
      if (rawName !== null && !name) return routingHeaderError("Invalid Mcp-Name header");

      const headers = headerView(requestHeaders);
      let middlewareLocals = {} as Seed;
      try {
        if (options.middleware !== undefined) {
          const result = await options.middleware(request, {
            method,
            ...(name === undefined ? {} : { name }),
            headers,
          });
          if (!isMiddlewareResult<Seed>(result)) return serverError();
          if (result.kind === "respond") return result.response;
          middlewareLocals = result.locals;
        }

        if (name !== undefined &&
          (method === "server/discover" || method === "tools/list" || method === "subscriptions/listen")) {
          return routingHeaderError("Mcp-Name is not valid for this MCP method");
        }

        if (request.bodyUsed || request.body?.locked) {
          return jsonResponse(mcpErrorResponse(null, -32_700, "Could not read request body"), 400);
        }
        const signal = request.signal === context.signal
          ? context.signal
          : AbortSignal.any([request.signal, context.signal]);
        const sdkRequest = new Request(request, { headers: requestHeaders, signal });
        const admitted: AdmittedRequest<Seed> = { headers, middlewareLocals };
        admittedRequests.set(sdkRequest, admitted);

        const response = await handler.fetch(sdkRequest);
        const denial = admitted.denial;
        const streaming = response.headers.get("content-type") === "text/event-stream";
        if (!streaming && denial !== undefined && (denial.http !== undefined || denial.challenge !== undefined)) {
          return denialResponse(denial);
        }
        if (streaming) {
          response.headers.set("cache-control", "no-store, no-transform");
        } else if (isMcpTaskMethod(method) || admitted.taskReference || method === "subscriptions/listen") {
          response.headers.set("cache-control", "no-store");
        }
        return response;
      } catch {
        return serverError();
      }
    },
  });
}

/** Rejects a routing header that cannot be used to admit or serve the request. */
function routingHeaderError(message: string): Response {
  return jsonResponse(mcpErrorResponse(null, -32_020, message), 400);
}

/** Returns a native pre-SSE HTTP denial using D2 status, headers, and bearer challenge metadata. */
function denialResponse(denial: Denial): Response {
  const headers: Record<string, string> = {
    "content-type": "application/json",
    ...(denial.http?.headers ?? {}),
  };
  const challenge = bearerChallenge(denial);
  if (challenge !== undefined) headers["www-authenticate"] = challenge;
  return new Response(JSON.stringify({ error: { code: denial.code, message: denial.message } }), {
    status: denial.http?.status ?? 403,
    headers,
  });
}

/** Builds the accepted bearer challenge without exposing other denial metadata. */
function bearerChallenge(denial: Denial): string | undefined {
  if (denial.challenge === undefined) return undefined;
  const attributes: string[] = [];
  if (denial.challenge.error !== undefined) {
    attributes.push(`error="${quoteChallenge(denial.challenge.error)}"`);
  }
  if (denial.challenge.scopes !== undefined && denial.challenge.scopes.length > 0) {
    attributes.push(`scope="${quoteChallenge(denial.challenge.scopes.join(" "))}"`);
  }
  return `Bearer${attributes.length === 0 ? "" : ` ${attributes.join(", ")}`}`;
}

/** Escapes one quoted bearer challenge attribute. */
function quoteChallenge(value: string): string {
  return value.replaceAll("\\", "\\\\").replaceAll('"', '\\"');
}

/** Exposes only exact header lookup through the accepted D2 HTTP source contract. */
function headerView(headers: Headers): NameView {
  const view: NameView = {
    get: (name) => (typeof name === "string" ? (headers.get(name) ?? undefined) : undefined),
  };
  return Object.freeze(view);
}

/** Returns a sanitized unexpected adapter failure. */
function serverError(): Response {
  return jsonResponse({ error: "Internal server error" }, 500);
}

/** Serializes one protocol or native JSON body with exact application/json media type. */
function jsonResponse(body: unknown, status: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

/** Accepts only the exact middleware discriminated result branches. */
function isMiddlewareResult<Seed extends object>(
  value: unknown,
): value is McpHttpMiddlewareResult<Seed> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return false;
  const candidate = value as Record<string, unknown>;
  if (candidate.kind === "respond") return candidate.response instanceof Response;
  return (
    candidate.kind === "next" &&
    typeof candidate.locals === "object" &&
    candidate.locals !== null &&
    !Array.isArray(candidate.locals)
  );
}
