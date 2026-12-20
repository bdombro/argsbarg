/*
Binds the app's tool, prompt, and resource catalog to the SDK's public server API.
Argsbarg owns guarded invocation and app hooks while the SDK routes native requests.
*/

import {
  type CallToolResult,
  McpServer,
  MissingRequiredClientCapabilityError,
  type Prompt,
  ProtocolError,
  ProtocolErrorCode,
  ResourceNotFoundError,
  type Result,
  type ServerContext,
  type StandardSchemaV1,
  type StandardSchemaWithJSON,
  type Tool,
  type ToolAnnotations,
} from "#mcp-server";
import { AsyncLocalStorage } from "node:async_hooks";
import type { z } from "zod";
import { processEnvView } from "../cli/bind.ts";
import { AppError } from "../core/errors.ts";
import type { Denial, InvocationBase, InvocationOutcome, NameView } from "../core/invocation.ts";
import { runScopedInvocation } from "../runtime/invoke.ts";
import {
  executeMcpTool,
  formatMcpOrdinaryResult,
  invalidInputs,
  invalidInputsMessage,
  type McpToolPayload,
  serializationFailure,
  toolPayload,
  unwrapInputs,
} from "./dispatcher.ts";
import { MCP_HANDLER_STARTED } from "./progress.ts";
import type { McpPrompts } from "./prompts.ts";
import type { McpServerInfo } from "./protocol.ts";
import { MCP_RESOURCE_READ, type McpRegistry } from "./registry.ts";
import type { McpResources } from "./resources.ts";
import {
  createMcpSdkTasksExtension,
  MCP_TASKS_EXTENSION,
  type McpTaskAccess,
  type McpTaskRuntime,
  sdkMcpTaskAccess,
  sdkMcpTaskResult,
  sdkSupportsTasks,
} from "./tasks.ts";

/** Progress control added to MCP request locals. */
export interface McpProgressLocals {
  /** Sends progress for a client that opted into notifications. */
  reportProgress(progress: number, total?: number, message?: string): void;
}

/** App-owned settings used by the SDK server factory. */
export interface McpSdkServerOptions<Seed extends object> {
  /** Explicit declarations and the generated resource reader. */
  readonly registry: McpRegistry<Seed>;
  /** Startup snapshot of the app's named prompts. */
  readonly prompts?: McpPrompts<Seed>;
  /** Startup snapshot of fixed resources and resource templates. */
  readonly resources: McpResources<Seed>;
  /** Identity returned by the SDK in discovery. */
  readonly serverInfo: McpServerInfo;
  /** App-owned instructions returned by discovery. */
  readonly instructions?: string;
  /** Credential source for this HTTP request. Stdio uses the process environment. */
  readonly headers?: NameView;
  /** App-owned provider runtime adapted to the SDK Tasks extension. */
  readonly tasks?: McpTaskRuntime;
  /** Allows the HTTP mount to apply an explicit guard denial to the response. */
  readonly onDenial?: (denial: Denial) => void;
  /** Allows the HTTP mount to prevent caching a newly issued task handle. */
  readonly onTaskReference?: () => void;
  /** Creates locals for one operation, independently of other calls. */
  createSeedLocals(context: ServerContext): Seed | Promise<Seed>;
}

/** Carries request-owned data through the SDK validation and callback stages. */
interface SdkToolCall {
  /** Authored inputs as provided by the caller, before schema defaults and transforms. */
  readonly rawInputs: unknown;
  /** Cancellation for the invocation currently undergoing validation. */
  readonly signal: AbortSignal;
  /** Capability-aware task helper created for exactly this call. */
  readonly tasks: McpTaskAccess;
  /** Runs the selected declaration with the SDK's parsed inputs. */
  invokeParsed(inputs: unknown): Promise<InvocationOutcome<unknown>>;
  /** Guard or handler outcome retained for the app hook lifecycle. */
  outcome?: InvocationOutcome<unknown>;
  /** Prepared result from the callback, including any capability failure. */
  payload?: McpToolPayload;
  /** Input parse or transform failure before the SDK entered the tool callback. */
  inputFailure?: { error: z.ZodError } | { thrown: unknown };
  /** Original output validation failure for the app's error hook. */
  outputFailure?: unknown;
}

/** Request scope shared by SDK instances so per-request HTTP factories do not retain new stores. */
const currentToolCall = new AsyncLocalStorage<SdkToolCall>();

/** Adapts the registered wire schema and the authored parser to the SDK's schema interface. */
function sdkSchema(
  /** The existing object-rooted schema advertised on the wire. */
  wire: Readonly<Record<string, unknown>>,
  /** Validates or forwards the value at the SDK's schema boundary. */
  validate: StandardSchemaV1<unknown, unknown>["~standard"]["validate"],
): StandardSchemaWithJSON {
  return {
    /** Standard Schema and JSON Schema hooks consumed by native registration. */
    "~standard": {
      version: 1,
      vendor: "argsbarg",
      validate,
      jsonSchema: {
        /** Returns the existing input-side wire schema. */
        input: () => wire,
        /** Returns the existing output-side wire schema. */
        output: () => wire,
      },
    },
  };
}

/** Checks whether a decoded argument value can pass the native MCP envelope. */
function isArgumentObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Creates one SDK server over the already assembled Argsbarg app. */
export function createMcpSdkServer<Seed extends object>(
  /** Configured catalog and per-request settings. */
  options: McpSdkServerOptions<Seed>,
): McpServer {
  const { registry, resources, prompts = [] } = options;
  const resourceList = resources.list();
  const resourceTemplates = resources.listTemplates();
  const hasResources = resourceList.length > 0 || resourceTemplates.length > 0;
  const env = processEnvView();

  /** Creates a fresh invocation base and a reporter that closes when the operation settles. */
  async function prepareInvocation(
    /** SDK context that owns the current request, cancellation and notifications. */
    context: ServerContext,
    /** Whether the operation accepts progress in addition to its terminal response. */
    allowProgress = true,
  ): Promise<{
    base: InvocationBase<Seed & McpProgressLocals>;
    finish: () => void;
  }> {
    const request = context.mcpReq;
    const token = allowProgress ? request._meta?.progressToken : undefined;
    const seed = await options.createSeedLocals(context);
    let active = true;
    let previous = -1;
    let armed = options.headers === undefined;
    const buffered: Parameters<McpProgressLocals["reportProgress"]>[] = [];

    /** Sends progress to the SDK while the request can still consume notifications. */
    function notify(progress: number, total?: number, message?: string): void {
      if (!active || request.signal.aborted || token === undefined) return;
      void request.notify({
        method: "notifications/progress",
        params: {
          progressToken: token,
          progress,
          ...(total === undefined ? {} : { total }),
          ...(message === undefined ? {} : { message }),
        },
      }).catch(() => {
        // The SDK owns the transport failure and stops pending work on close.
      });
    }

    /** Preserves monotonic progress and waits for HTTP access checks to allow the handler. */
    const reportProgress: McpProgressLocals["reportProgress"] = (progress, total, message) => {
      if (!active || request.signal.aborted || token === undefined) return;
      if (!Number.isFinite(progress) || progress < 0 || progress <= previous ||
        (total !== undefined && (!Number.isFinite(total) || total < progress))) {
        throw new RangeError("Progress must increase and must not exceed its finite total");
      }
      previous = progress;
      if (armed) notify(progress, total, message);
      else buffered.push([progress, total, message]);
    };
    Object.defineProperty(reportProgress, MCP_HANDLER_STARTED, {
      /** Arms progress delivery only after the compiled guards have allowed execution. */
      value: () => {
        armed = true;
        for (const event of buffered.splice(0)) notify(...event);
      },
    });

    return {
      base: {
        ...(options.headers === undefined ? { source: "local", env } : { source: "http", headers: options.headers }),
        signal: request.signal,
        surface: "mcp",
        locals: { ...seed, reportProgress },
      },
      /** Deactivates progress even if app callbacks retain the reporter. */
      finish: () => {
        active = false;
        buffered.length = 0;
      },
    };
  }

  const server = new McpServer(options.serverInfo, {
    capabilities: {
      tools: { listChanged: false },
      ...(prompts.length === 0 ? {} : { prompts: { listChanged: false } }),
      ...(hasResources ? { resources: {} } : {}),
    },
    ...(options.instructions === undefined ? {} : { instructions: options.instructions }),
    ...(options.tasks === undefined ? {} : {
      extensions: [createMcpSdkTasksExtension(options.tasks, (context) => prepareInvocation(context, false), (outcome) => {
        if (outcome.kind === "denied") options.onDenial?.(outcome.denial);
      })],
    }),
  });
  const catalog = registry.list();
  const sdkNames = new Map<string, string>();
  const publicNames = new Map<string, string>();

  // SDK 2.6.0 indexes its tools in an ordinary object. Preserve public names
  // that collide with inherited properties using an internal registration name.
  for (const view of catalog) {
    const entry = registry.lookup(view.name)!;
    let sdkName = view.name;
    if (Object.hasOwn(Object.prototype, view.name)) {
      sdkName = `argsbarg.${view.name}`;
      while (registry.lookup(sdkName) !== undefined) sdkName = `argsbarg.${sdkName}`;
      sdkNames.set(view.name, sdkName);
      publicNames.set(sdkName, view.name);
    }

    const inputSchema = sdkSchema(entry.inputSchema, (args) => {
      const call = currentToolCall.getStore()!;
      if (entry.authoredInputSchema === undefined) return { value: args };
      try {
        call.signal.throwIfAborted();
        const parsed = entry.authoredInputSchema.safeParse(call.rawInputs);
        call.signal.throwIfAborted();
        if (parsed.success) return { value: parsed.data };
        call.inputFailure = { error: parsed.error };
        return { issues: parsed.error.issues };
      } catch (thrown) {
        call.inputFailure = { thrown };
        throw thrown;
      }
    });
    const output = entry.authoredOutputSchema ?? entry.richOutputSchema;
    const outputSchema = entry.outputSchema === undefined
      ? undefined
      : sdkSchema(entry.outputSchema, (value) => {
          const call = currentToolCall.getStore()!;
          const candidate = entry.outputWrapped && isArgumentObject(value) ? value.result : value;
          try {
            const parsed = output?.safeParse(candidate);
            if (parsed === undefined) return { value };
            if (!parsed.success) {
              call.outputFailure = parsed.error;
              return { issues: parsed.error.issues };
            }
            if (parsed.data === undefined) {
              return { issues: [{ message: "Tool output does not have a JSON value" }] };
            }
            const normalized = entry.outputWrapped ? { result: parsed.data } : parsed.data;
            if (call.payload !== undefined && "result" in call.payload) {
              // The SDK validates structured content but sends the callback's envelope.
              // Apply the single parse's output to that envelope before it reaches the wire.
              const { result } = call.payload;
              if (entry.resultMode === "mcp") result.structuredContent = normalized;
              else Object.assign(result, formatMcpOrdinaryResult(normalized));
              JSON.stringify(result);
            }
            return { value: normalized };
          } catch (error) {
            call.outputFailure = error;
            throw error;
          }
        });
    server.registerTool(sdkName, {
      description: entry.description,
      inputSchema,
      ...(outputSchema === undefined ? {} : { outputSchema }),
      ...(entry.annotations === undefined ? {} : { annotations: entry.annotations as ToolAnnotations }),
    }, async (inputs, context) => {
      const call = currentToolCall.getStore()!;
      const outcome = await call.invokeParsed(inputs);
      call.outcome = outcome;
      call.payload = toolPayload(entry, outcome, !sdkSupportsTasks(context), true);
      return nativePayload(call.payload, call.tasks);
    });
  }

  // Keep the registry's deterministic listing even for integer-like names.
  server.server.use("tools/list", async (request, context, next) => {
    if (options.headers !== undefined && request.params !== undefined && "cursor" in request.params) {
      throw new ProtocolError(ProtocolErrorCode.InvalidParams, "Invalid params: pagination cursors are not issued by this server");
    }
    const result = await next(request, context);
    const tools = result.tools as Tool[];
    const byName = new Map(tools.map((item) => [publicNames.get(item.name) ?? item.name, item]));
    return { ...result, tools: catalog.map(({ name }) => ({ ...byName.get(name), name })) };
  });

  // Wrap the SDK's schema validation in the same request and hook scope as the handler.
  server.server.use("tools/call", async (request, context, next) => {
    const name = request.params?.name;
    const args = request.params?.arguments === undefined ? {} : request.params.arguments;
    if (typeof name !== "string" || !isArgumentObject(args)) {
      return next(request, context);
    }
    const entry = registry.lookup(name);
    if (entry === undefined) throw new ProtocolError(ProtocolErrorCode.InvalidParams, `Unknown tool: ${name}`);
    const rawInputs = unwrapInputs(entry, args);
    if (rawInputs === invalidInputs) throw new ProtocolError(ProtocolErrorCode.InvalidParams, invalidInputsMessage);
    const { base, finish } = await prepareInvocation(context);
    const tasks = sdkMcpTaskAccess(options.tasks, context);
    const missingTasks = !sdkSupportsTasks(context);
    const call: SdkToolCall = {
      rawInputs,
      signal: base.signal,
      tasks,
      /** Shares the selected declaration with the native callback without erasing its locals. */
      invokeParsed: (inputs) => entry.invokeUndecorated(rawInputs, base, tasks, { value: inputs }),
    };

    /** Holds the one validated SDK result when the app lifecycle accepts its invocation outcome. */
    let sdkResult: Result | undefined;
    /** Runs the SDK handler within process-output capture and retains the original invocation outcome. */
    const invoke = async (): Promise<InvocationOutcome<unknown>> => runScopedInvocation(base, async (output) => {
      const sdkName = sdkNames.get(name);
      const sdkRequest = sdkName === undefined ? request : { ...request, params: { ...request.params, name: sdkName } };
      sdkResult = await currentToolCall.run(call, () => next(sdkRequest, context));
      if (call.inputFailure !== undefined) {
        return "error" in call.inputFailure
          ? { kind: "invalid", error: call.inputFailure.error, ...output() }
          : { kind: "error", error: call.inputFailure.thrown, ...output() };
      }
      if (call.outcome === undefined) {
        throw new ProtocolError(ProtocolErrorCode.InternalError, "Tool execution failed");
      }
      const { stdout, stderr } = output();
      const captured = {
        stdout: stdout + call.outcome.stdout,
        stderr: stderr + call.outcome.stderr,
      };
      if (sdkResult.isError === true &&
        call.payload !== undefined && "result" in call.payload && call.payload.result.isError !== true) {
        return {
          ...captured,
          kind: "error",
          error: new AppError("Invalid tool structured content", {
            code: "INVALID_OUTPUT",
            cause: call.outputFailure,
          }),
        };
      }
      return { ...call.outcome, ...captured };
    }, true);

    try {
      const outcome = entry.decorateInvoke === undefined
        ? await invoke()
        : await entry.decorateInvoke(invoke, rawInputs, base, tasks);
      if (outcome.kind === "denied") options.onDenial?.(outcome.denial);
      // The runtime's hook wrapper may copy the outcome to append captured output.
      const unchanged = call.outcome?.kind === outcome.kind &&
        Object.is(outcomeValue(call.outcome), outcomeValue(outcome));
      if (unchanged && sdkResult !== undefined) {
        if (call.payload !== undefined && "missingTasks" in call.payload) {
          throw new MissingRequiredClientCapabilityError({
            requiredCapabilities: { extensions: { [MCP_TASKS_EXTENSION]: {} } },
          });
        }
        if (sdkResult.resultType === "task") options.onTaskReference?.();
        return sdkResult;
      }
      return nativePayload(toolPayload(entry, outcome, missingTasks, true), tasks);
    } finally {
      finish();
    }
  });

  if (prompts.length > 0) {
    const sdkPromptNames = new Map<string, string>();
    const publicPromptNames = new Map<string, string>();
    for (const prompt of prompts) {
      if (prompt.sdkName !== prompt.name) {
        sdkPromptNames.set(prompt.name, prompt.sdkName);
        publicPromptNames.set(prompt.sdkName, prompt.name);
      }
      server.registerPrompt(prompt.sdkName, {
        title: prompt.title,
        description: prompt.description,
        // The SDK validates the MCP envelope and uses this schema for listing.
        // The bound invocation parses the authored Zod schema inside the app's hooks.
        argsSchema: sdkSchema(prompt.inputSchema, (value) => ({ value })),
      }, async (inputs, context) => {
        const { base, finish } = await prepareInvocation(context);
        try {
          const outcome = await prompt.invoke(inputs, base);
          if (outcome.kind === "ok") return outcome.result;
          if (outcome.kind === "denied") {
            options.onDenial?.(outcome.denial);
            throw new ProtocolError(-32_003, outcome.denial.message, { code: outcome.denial.code });
          }
          if (outcome.kind === "invalid") {
            throw new ProtocolError(ProtocolErrorCode.InvalidParams, `Invalid arguments for prompt ${prompt.name}`);
          }
          throw new ProtocolError(ProtocolErrorCode.InternalError, "Prompt retrieval failed");
        } finally {
          finish();
        }
      });
    }
    if (sdkPromptNames.size > 0) {
      server.server.use("prompts/list", async (request, context, next) => {
        const result = await next(request, context);
        const listed = result.prompts as Prompt[];
        return { ...result, prompts: listed.map((item) => ({ ...item, name: publicPromptNames.get(item.name) ?? item.name })) };
      });
      server.server.use("prompts/get", (request, context, next) => {
        const name = request.params?.name;
        if (typeof name !== "string") return next(request, context);
        if (publicPromptNames.has(name)) throw new ProtocolError(ProtocolErrorCode.InvalidParams, `Prompt ${name} not found`);
        const sdkName = sdkPromptNames.get(name);
        return next(sdkName === undefined ? request : { ...request, params: { ...request.params, name: sdkName } }, context);
      });
    }
  }

  if (hasResources) {
    server.server.setRequestHandler("resources/list", () => ({ resources: [...resourceList] }));
    server.server.setRequestHandler("resources/templates/list", () => ({ resourceTemplates: [...resourceTemplates] }));
    server.server.setRequestHandler("resources/read", async ({ params }, context) => {
      const resource = resources.lookup(params.uri);
      const reader = registry.lookup(MCP_RESOURCE_READ);
      if (resource === undefined || reader === undefined) throw new ResourceNotFoundError(params.uri);
      const { base, finish } = await prepareInvocation(context);
      try {
        const { outcome, payload } = await executeMcpTool(reader, { uri: params.uri }, base);
        if (outcome?.kind === "denied") options.onDenial?.(outcome.denial);
        const result = "result" in payload ? payload.result : undefined;
        const body = result?.structuredContent;
        if (result?.isError === true || !isArgumentObject(body) || typeof body.text !== "string") {
          throw new ResourceNotFoundError(params.uri);
        }
        return { contents: [{
          uri: resource.uri,
          text: body.text,
          ...(resource.mimeType === undefined ? {} : { mimeType: resource.mimeType }),
        }] };
      } finally {
        finish();
      }
    });
  }
  return server;
}

/** Reads the payload from an invocation outcome, ignoring captured diagnostics. */
function outcomeValue(outcome: InvocationOutcome<unknown>): unknown {
  if (outcome.kind === "ok") return outcome.result;
  return outcome.kind === "denied" ? outcome.denial : outcome.error;
}

/** Shapes a guarded invocation result for the SDK without emitting any transport frames. */
function nativePayload(
  /** Result prepared by Argsbarg's shared tool invocation logic. */
  payload: McpToolPayload,
  /** Task helper that issued a reference in this exact invocation. */
  tasks: McpTaskAccess,
): CallToolResult {
  if ("task" in payload) {
    try {
      return sdkMcpTaskResult(payload.task, tasks);
    } catch (error) {
      return serializationFailure(error);
    }
  }
  if ("result" in payload) return payload.result;
  return { isError: true, content: [{ type: "text", text: "MCP Tasks capability is required" }] };
}
