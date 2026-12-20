/*
Binds the app's fixed tool and guide catalog to the SDK's public server API.
Argsbarg still owns invocation, guards, hooks and application results.
*/

import {
  type CallToolResult,
  ProtocolError,
  ProtocolErrorCode,
  ResourceNotFoundError,
  Server,
  type ServerContext,
  type Tool,
} from "@modelcontextprotocol/server";
import { processEnvView } from "../cli/bind.ts";
import type { InvocationBase } from "../core/invocation.ts";
import { executeMcpTool } from "./dispatcher.ts";
import type { McpServerInfo } from "./protocol.ts";
import { MCP_RESOURCE_READ, type McpRegistry } from "./registry.ts";
import type { McpResources } from "./resources.ts";

/** Progress control added to a stdio request's locals. */
export interface McpProgressLocals {
  /** Sends progress for a client that opted into notifications. */
  reportProgress(progress: number, total?: number, message?: string): void;
}

/** App-owned settings used by the SDK server factory. */
export interface McpSdkServerOptions<Seed extends object> {
  /** Explicit declarations and the generated resource reader. */
  readonly registry: McpRegistry<Seed & McpProgressLocals>;
  /** Snapshot of the app's explicit guide declarations. */
  readonly resources: McpResources;
  /** Identity returned by the SDK in discovery. */
  readonly serverInfo: McpServerInfo;
  /** App-owned instructions returned by discovery. */
  readonly instructions?: string;
  /** Creates locals for one operation, independently of other calls. */
  createSeedLocals(context: ServerContext): Seed | Promise<Seed>;
}

/** Creates one SDK server over the already assembled Argsbarg app. */
export function createMcpSdkServer<Seed extends object>(
  /** Configured catalog and per-request settings. */
  options: McpSdkServerOptions<Seed>,
): Server {
  const { registry, resources } = options;
  const resourceList = resources.list();
  const server = new Server(options.serverInfo, {
    capabilities: { tools: {}, ...(resourceList.length === 0 ? {} : { resources: {} }) },
    ...(options.instructions === undefined ? {} : { instructions: options.instructions }),
  });
  const env = processEnvView();

  /** Runs the selected tool against a fresh Argsbarg invocation base. */
  async function invoke(
    /** Tool name in the fixed registry. */
    name: string,
    /** Arguments accepted by the SDK envelope. */
    args: Record<string, unknown>,
    /** SDK context that owns cancellation and notifications. */
    context: ServerContext,
  ): Promise<CallToolResult> {
    const entry = registry.lookup(name);
    if (entry === undefined) throw new ProtocolError(ProtocolErrorCode.InvalidParams, `Unknown tool: ${name}`);

    const request = context.mcpReq;
    const token = request._meta?.progressToken;
    const seed = await options.createSeedLocals(context);
    let active = true;
    let previous = -1;
    const base: InvocationBase<Seed & McpProgressLocals> = {
      env,
      signal: request.signal,
      source: "local",
      surface: "mcp",
      locals: {
        ...seed,
        /** Translates opted-in tool progress into SDK notifications. */
        reportProgress(progress, total, message) {
          if (!active || request.signal.aborted || token === undefined) return;
          if (!Number.isFinite(progress) || progress < 0 || progress <= previous ||
            (total !== undefined && (!Number.isFinite(total) || total < progress))) {
            throw new RangeError("Progress must increase and must not exceed its finite total");
          }
          previous = progress;
          void request.notify({
            method: "notifications/progress",
            params: { progressToken: token, progress, ...(total === undefined ? {} : { total }),
              ...(message === undefined ? {} : { message }) },
          }).catch(() => {
            // The SDK owns the transport failure and stops pending work on close.
          });
        },
      },
    };
    try {
      const { payload } = await executeMcpTool(entry, args, base);
      if ("result" in payload) return payload.result;
      if ("invalidParams" in payload) throw new ProtocolError(ProtocolErrorCode.InvalidParams, payload.invalidParams);
      throw new ProtocolError(ProtocolErrorCode.InternalError, "Tasks are unavailable on this stdio server");
    } finally {
      active = false;
    }
  }

  server.setRequestHandler("tools/list", () => ({
    tools: registry.list().map((entry) => ({
      ...entry,
      inputSchema: entry.inputSchema as Tool["inputSchema"],
      ...(entry.outputSchema === undefined ? {} : { outputSchema: entry.outputSchema as Tool["inputSchema"] }),
    })),
  }));
  server.setRequestHandler("tools/call", ({ params }, context) =>
    invoke(params.name, params.arguments ?? {}, context),
  );
  if (resourceList.length > 0) {
    server.setRequestHandler("resources/list", () => ({ resources: [...resourceList] }));
    server.setRequestHandler("resources/templates/list", () => ({ resourceTemplates: [] }));
    server.setRequestHandler("resources/read", async ({ params }, context) => {
      const resource = resources.lookup(params.uri);
      if (resource === undefined) throw new ResourceNotFoundError(params.uri);
      const result = await invoke(MCP_RESOURCE_READ, { uri: params.uri }, context);
      const body = result.structuredContent;
      if (result.isError === true || typeof body !== "object" || body === null ||
        !("text" in body) || typeof body.text !== "string") {
        throw new ResourceNotFoundError(params.uri);
      }
      return { contents: [{
        uri: resource.uri,
        text: body.text,
        ...(resource.mimeType === undefined ? {} : { mimeType: resource.mimeType }),
      }] };
    });
  }
  return server;
}
