/*
Transport-neutral routing for MCP 2026 discovery, catalog listing, and tool calls.
It performs exact registry lookup and is the only bridge from decoded protocol data to D2 invocation.
*/

import { type CallToolResult, specTypeSchemas } from "#mcp-server";
import { AppError } from "../core/errors.ts";
import type { InvocationBase, InvocationOutcome } from "../core/invocation.ts";
import {
  encodeMcpResult,
  MCP_CACHE_POLICY,
  MCP_PROTOCOL_VERSION,
  type McpErrorResponse,
  type McpRequest,
  type McpRequestId,
  type McpResultResponse,
  type McpServerInfo,
  mcpErrorResponse,
} from "./protocol.ts";
import type { McpRegisteredTool, McpRegistry } from "./registry.ts";
import {
  encodeMcpTaskReference,
  McpTasksRequiredError,
  isMcpTaskReference,
  MCP_TASKS_EXTENSION,
  missingMcpCapabilities,
  supportsTasks,
  type McpTaskAccess,
  type McpTaskReference,
  type McpTaskRuntime,
  unavailableMcpTaskAccess,
} from "./tasks.ts";

/** Fixed server capabilities advertised by this MCP-only slice. */
export const MCP_CAPABILITIES = Object.freeze({ tools: Object.freeze({}) });

/** Inputs owned by the stateless MCP dispatcher. */
export interface McpDispatchRequest<Seed extends object> {
  /** Already decoded and validated MCP request or notification. */
  readonly request: McpRequest;
  /** One fixed startup registry used for both listing and invocation. */
  readonly registry: McpRegistry<Seed>;
  /** Adapter-owned source, fresh seed locals, signal, and MCP surface. */
  readonly base: InvocationBase<Seed>;
  /** Server identity stamped into every encoded result. */
  readonly serverInfo: McpServerInfo;
  /** Optional fixed server instructions in discovery. */
  readonly instructions?: string;
  /** Optional configured app-owned Tasks provider runtime. */
  readonly tasks?: McpTaskRuntime;
}

/** Transport-neutral response emitted for a request, or `undefined` for a notification. */
export type McpDispatchResponse = McpErrorResponse | McpResultResponse | undefined;

/** Routes one decoded MCP request through discovery, listing, or one native-bound invocation. */
export async function dispatchMcpRequest<Seed extends object>(
  /** Decoded request and all adapter-owned dispatch inputs. */
  dispatch: McpDispatchRequest<Seed>,
): Promise<McpDispatchResponse> {
  return (await dispatchMcpRequestDetailed(dispatch)).response;
}

/** Routes one request while retaining the exact terminal D2 outcome for native HTTP admission encoding. */
export async function dispatchMcpRequestDetailed<Seed extends object>(
  /** Decoded request and all adapter-owned dispatch inputs. */
  dispatch: McpDispatchRequest<Seed>,
): Promise<McpDispatchResult> {
  const { request } = dispatch;
  if (request.id === undefined) return { response: undefined };

  if (request.method === "initialize") {
    return {
      response: mcpErrorResponse(request.id, -32_022, "Unsupported protocol version: initialize is not supported", {
        supported: [MCP_PROTOCOL_VERSION],
      }),
    };
  }
  if (request.method === "tools/list" && "cursor" in request.params) {
    return {
      response: mcpErrorResponse(request.id, -32_602, "Invalid params: pagination cursors are not issued by this server"),
    };
  }

  if (request.method === "server/discover") {
    return {
      response: encodeMcpResult(
        request.id,
        {
          ...MCP_CACHE_POLICY,
          supportedVersions: [MCP_PROTOCOL_VERSION],
          capabilities:
            dispatch.tasks === undefined
              ? MCP_CAPABILITIES
              : Object.freeze({
                  ...MCP_CAPABILITIES,
                  extensions: Object.freeze({ [MCP_TASKS_EXTENSION]: Object.freeze({}) }),
                }),
          ...(dispatch.instructions === undefined ? {} : { instructions: dispatch.instructions }),
        },
        dispatch.serverInfo,
      ),
    };
  }
  if (request.method === "tools/list") {
    return {
      response: encodeMcpResult(
        request.id,
        {
          ...MCP_CACHE_POLICY,
          tools: dispatch.registry.list(),
        },
        dispatch.serverInfo,
      ),
    };
  }
  if (request.method === "tasks/get" || request.method === "tasks/update" || request.method === "tasks/cancel") {
    if (dispatch.tasks === undefined) {
      return { response: mcpErrorResponse(request.id, -32_601, "Method not found") };
    }
    return dispatch.tasks.dispatch(request, dispatch.base, dispatch.serverInfo);
  }
  if (request.method !== "tools/call") {
    return { response: mcpErrorResponse(request.id, -32_601, "Method not found") };
  }

  const name = request.params.name;
  if (typeof name !== "string") {
    return { response: mcpErrorResponse(request.id, -32_602, "Invalid params: name is required") };
  }
  const argumentsValue = request.params.arguments === undefined ? {} : request.params.arguments;
  if (!isRecord(argumentsValue)) {
    return {
      response: mcpErrorResponse(request.id, -32_602, "Invalid params: arguments must be an object"),
    };
  }

  const entry = dispatch.registry.lookup(name);
  if (entry === undefined) {
    return { response: mcpErrorResponse(request.id, -32_602, `Unknown tool: ${name}`) };
  }
  const call = await invokeMcpRegisteredTool(
    request.id,
    entry,
    argumentsValue,
    dispatch.base,
    dispatch.serverInfo,
    dispatch.tasks?.access(supportsTasks(request)),
    !supportsTasks(request),
  );
  return {
    response: call.response,
    ...(call.outcome === undefined ? {} : { outcome: call.outcome }),
  };
}

/** Complete protocol response plus any D2 outcome produced by a selected tool call. */
export interface McpDispatchResult {
  /** Native MCP response, or `undefined` for a notification. */
  readonly response: McpDispatchResponse;
  /** Exact D2 outcome when argument unwrapping reached registered invocation. */
  readonly outcome?: InvocationOutcome<unknown>;
}

/** Unique marker returned when a declared wire wrapper is malformed. */
export const invalidInputs = Symbol("invalid MCP wrapped inputs");

/** Transport error used when an explicit input wrapper is malformed. */
export const invalidInputsMessage = 'Invalid params: wrapped input must contain exactly one "input" key';

/** One native MCP response plus output captured from the exact D2 invocation. */
export interface McpRegisteredToolCall {
  /** Complete native MCP JSON-RPC response. */
  readonly response: McpResultResponse | McpErrorResponse;
  /** Exact D2 outcome for transport-level denial encoding. */
  readonly outcome?: InvocationOutcome<unknown>;
  /** Stdout captured by the local invocation. */
  readonly stdout: string;
  /** Stderr captured by the local invocation. */
  readonly stderr: string;
}

/** A selected call before any transport writes its envelope. */
export type McpToolPayload =
  | { /** Tool result for an ordinary or rich call. */ readonly result: CallToolResult }
  | { /** Invalid request details for the transport to report. */ readonly invalidParams: string }
  | { /** Failure when the operation requires an undeclared task capability. */ readonly missingTasks: true }
  | { /** App-owned task reference retained for the v9-compatible transport. */ readonly task: McpTaskReference };

/** Invocation outcome and transport-independent payload. */
export interface McpToolExecution {
  /** Payload ready for the selected transport. */
  readonly payload: McpToolPayload;
  /** Exact Argsbarg outcome for policy mapping and diagnostics. */
  readonly outcome?: InvocationOutcome<unknown>;
}

/** Runs the already selected tool through Argsbarg once. */
export async function executeMcpTool<Seed extends object>(
  /** Registered declaration with its compiled guards and hooks. */
  entry: McpRegisteredTool<Seed>,
  /** Arguments from the MCP call envelope. */
  args: Record<string, unknown>,
  /** Request-scoped context from the selected transport. */
  base: InvocationBase<Seed>,
  /** Optional task access for compatibility callers. */
  tasks: McpTaskAccess = unavailableMcpTaskAccess(),
  /** Whether the wire caller omitted a valid Tasks capability. */
  missingTasksCapability = false,
): Promise<McpToolExecution> {
  const inputs = unwrapInputs(entry, args);
  if (inputs === invalidInputs) {
    return { payload: { invalidParams: invalidInputsMessage } };
  }
  const outcome = await entry.invoke(inputs, base, tasks);
  const payload = toolPayload(entry, outcome, missingTasksCapability);
  return { payload, outcome };
}

/** Encodes the shared outcome for compatibility HTTP and local CLI callers. */
export async function invokeMcpRegisteredTool<Seed extends object>(
  /** Request ID retained in the compatibility response. */
  id: McpRequestId,
  /** Registered declaration selected by name. */
  entry: McpRegisteredTool<Seed>,
  /** Arguments from the call envelope. */
  argumentsValue: Record<string, unknown>,
  /** Request-scoped invocation state. */
  base: InvocationBase<Seed>,
  /** Server identity for compatibility response metadata. */
  serverInfo: McpServerInfo,
  /** Compatibility task access. */
  tasks: McpTaskAccess = unavailableMcpTaskAccess(),
  /** Whether the wire caller omitted a valid Tasks capability. */
  missingTasksCapability = false,
): Promise<McpRegisteredToolCall> {
  const { outcome, payload } = await executeMcpTool(entry, argumentsValue, base, tasks, missingTasksCapability);
  let response: McpErrorResponse | McpResultResponse;
  if ("task" in payload) {
    try {
      response = encodeMcpTaskReference(id, payload.task, serverInfo, tasks);
    } catch (error) {
      response = encodeMcpResult(id, serializationFailure(error), serverInfo);
    }
  } else if ("result" in payload) {
    response = encodeMcpResult(id, payload.result, serverInfo);
  } else if ("invalidParams" in payload) {
    response = mcpErrorResponse(id, -32_602, payload.invalidParams);
  } else {
    response = missingMcpCapabilities(id);
  }
  return {
    response,
    ...(outcome === undefined ? {} : { outcome }),
    stdout: outcome?.stdout ?? "",
    stderr: outcome?.stderr ?? "",
  };
}

/** Unwraps only the object-root marker declared by the registered entry. */
export function unwrapInputs(
  entry: McpRegisteredTool,
  argumentsValue: Record<string, unknown>,
): unknown | typeof invalidInputs {
  if (!entry.inputWrapped) return argumentsValue;
  const keys = Object.keys(argumentsValue);
  if (keys.length !== 1 || keys[0] !== "input") return invalidInputs;
  return argumentsValue.input;
}

/** Converts a terminal outcome into a tool payload without constructing a JSON-RPC response. */
export function toolPayload(
  /** Tool settings controlling ordinary and rich results. */
  entry: McpRegisteredTool,
  /** Terminal invocation outcome. */
  outcome: InvocationOutcome<unknown>,
  /** Whether task capability was absent at the compatibility entrypoint. */
  missingTasksCapability: boolean,
  /** Whether this transport delegates structured output validation to the SDK. */
  sdkValidatesOutput = false,
): McpToolPayload {
  if (outcome.kind === "error" && outcome.error instanceof McpTasksRequiredError && missingTasksCapability) {
    return { missingTasks: true };
  }
  if (outcome.kind !== "ok") return { result: failureResult(outcome) };

  try {
    if (isMcpTaskReference(outcome.result)) return { task: outcome.result };
    if (entry.resultMode === "mcp") {
      const rich = specTypeSchemas.CallToolResult["~standard"].validate(outcome.result);
      if (rich.issues !== undefined) return { result: toolFailure({ code: "INVALID_OUTPUT", message: "Invalid MCP tool result" }) };
      if (!sdkValidatesOutput && rich.value.isError !== true && entry.richOutputSchema !== undefined &&
        !entry.richOutputSchema.safeParse(rich.value.structuredContent).success) {
        return { result: toolFailure({ code: "INVALID_OUTPUT", message: "Invalid tool structured content" }) };
      }
      if (!sdkValidatesOutput || entry.outputSchema === undefined || entry.richOutputSchema === undefined) {
        JSON.stringify(rich.value);
      }
      return { result: rich.value };
    }
    const value = entry.outputWrapped ? { result: outcome.result } : outcome.result;
    if (sdkValidatesOutput && entry.outputSchema !== undefined && entry.authoredOutputSchema !== undefined) {
      return { result: {
        content: [],
        isError: false,
        ...(value === undefined ? {} : { structuredContent: value }),
      } };
    }
    const result = formatMcpOrdinaryResult(value);
    JSON.stringify(result);
    return { result };
  } catch (error) {
    return { result: serializationFailure(error) };
  }
}

/** Builds the ordinary structured response and its matching automatic text block. */
export function formatMcpOrdinaryResult(
  /** Value after any required parsing, normalization, and object-root wrapping. */
  value: unknown,
): CallToolResult {
  return {
    content: [{ type: "text", text: formatContentText(value) }],
    isError: false,
    ...(value === undefined ? {} : { structuredContent: value }),
  };
}

/** Preserves the stable failure code when a result cannot be sent. */
export function serializationFailure(
  /** Error raised while preparing an invocation result. */
  error: unknown,
): CallToolResult {
  return toolFailure({
    code: "SERIALIZATION_ERROR",
    message: error instanceof Error ? error.message : "Handler result is not JSON serializable",
  });
}

/** Maps invalid input, denial and handler errors to safe MCP tool failures. */
function failureResult(
  /** Terminal Argsbarg failure. */
  outcome: Exclude<InvocationOutcome<unknown>, { readonly kind: "ok" }>,
): CallToolResult {
  if (outcome.kind === "denied") {
    return toolFailure({
      code: outcome.denial.code,
      message: outcome.denial.message,
      ...(outcome.denial.http === undefined ? {} : { http: outcome.denial.http }),
      ...(outcome.denial.challenge === undefined ? {} : { challenge: outcome.denial.challenge }),
    });
  }
  if (outcome.kind === "invalid") {
    return toolFailure({ code: "INVALID_INPUT", message: "Invalid tool arguments", details: outcome.error.issues });
  }
  if (outcome.error instanceof AppError) {
    return toolFailure({
      code: outcome.error.code,
      message: outcome.error.message,
      ...(outcome.error.details === undefined ? {} : { details: outcome.error.details }),
    });
  }
  return toolFailure({ code: "INTERNAL_ERROR", message: "Tool execution failed" });
}

/** Builds a tool error payload without exposing an unserializable app error. */
function toolFailure(
  /** Public failure details. */
  error: Readonly<Record<string, unknown>>,
): CallToolResult {
  const result = {
    content: [{ type: "text" as const, text: String(error.message) }],
    structuredContent: { error },
    isError: true,
  };
  try {
    JSON.stringify(result);
    return result;
  } catch {
    return {
      content: [{ type: "text", text: "Tool execution failed" }],
      structuredContent: { error: { code: "INTERNAL_ERROR", message: "Tool execution failed" } },
      isError: true,
    };
  }
}

/** Formats a JSON text block while keeping strings unquoted. */
function formatContentText(value: unknown): string {
  if (typeof value === "string") return value;
  if (value === undefined) return "";
  const encoded = JSON.stringify(value);
  return encoded === undefined ? "" : encoded;
}

/** Checks for a plain protocol argument object. */
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
