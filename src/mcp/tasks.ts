/*
MCP 2026 Tasks extension types and app-owned provider dispatch.
Argsbarg validates and routes the protocol; apps retain execution, state, and storage.
*/

import {
  CLIENT_CAPABILITIES_META_KEY,
  type ExtensionServerEvent,
  type ListenContext,
  type ListenExtension,
  MissingRequiredClientCapabilityError,
  PROTOCOL_VERSION_META_KEY,
  ProtocolError,
  ProtocolErrorCode,
  type ServerContext,
  type ServerExtension,
} from "#mcp-server";
import {
  type DetailedTask,
  TasksExtension,
  type TaskStore,
  type TaskToolResult,
} from "#mcp-server/ext/tasks";
import { AsyncLocalStorage } from "node:async_hooks";
import { z } from "zod";
import { AppError } from "../core/errors.ts";
import type {
  BoundDeclaration,
  Guard,
  InvocationBase,
  InvocationContext,
  InvocationOutcome,
  MaybePromise,
} from "../core/invocation.ts";
import type { Locals } from "../core/types.ts";
import { compileGuardPlan, invokeBound } from "../runtime/invoke.ts";
import { markMcpHandlerStarted } from "./progress.ts";
import {
  encodeMcpResult,
  MCP_PROTOCOL_VERSION,
  type McpErrorResponse,
  type McpProtocolError,
  type McpRequest,
  type McpRequestId,
  type McpResultResponse,
  type McpServerInfo,
  mcpErrorResponse,
} from "./protocol.ts";
import {
  isJsonValue,
  isMcpTaskInputRequests,
  isMcpTaskInputResponses,
  isMcpTaskToolResult,
  mcpTaskInputUsesSamplingTools,
} from "./task-payloads.ts";

/** Stable extension identifier used in MCP capability negotiation. */
export const MCP_TASKS_EXTENSION = "io.modelcontextprotocol/tasks" as const;

/** Throws from a tool that cannot run without negotiated Tasks. */
export class McpTasksRequiredError extends AppError {
  /** Rejects the tool call before any background work starts. */
  constructor() {
    super("This tool requires MCP Tasks", { code: "MCP_TASKS_CAPABILITY_REQUIRED" });
  }
}

/** Throws from a provider for a missing, expired, or inaccessible task. */
export class McpTaskNotFoundError extends AppError {
  /** Uses the same error for unknown and inaccessible IDs. */
  constructor() {
    super("Task not found", { code: "MCP_TASK_NOT_FOUND" });
  }
}

/** Lifecycle state allowed by the 2026-07-28 Tasks extension. */
export type McpTaskStatus = "working" | "input_required" | "completed" | "failed" | "cancelled";

/** One server-to-client input request carried by an input-required task. */
export type McpTaskInputRequest =
  | {
      /** Standard elicitation request. */
      readonly method: "elicitation/create";
      /** Elicitation request parameters. */
      readonly params: Readonly<Record<string, unknown>>;
    }
  | {
      /** Deprecated 2026 sampling request retained by the Tasks schema. */
      readonly method: "sampling/createMessage";
      /** Sampling request parameters. */
      readonly params: Readonly<Record<string, unknown>>;
    }
  | {
      /** Deprecated 2026 roots request retained by the Tasks schema. */
      readonly method: "roots/list";
      /** Optional roots request parameters. */
      readonly params?: Readonly<Record<string, unknown>>;
    };

/** Responses to outstanding task input requests. */
export type McpTaskInputResponse =
  | {
      /** Elicitation user action. */
      readonly action: "accept" | "decline" | "cancel";
      /** Optional submitted form values. */
      readonly content?: Readonly<Record<string, unknown>>;
    }
  | {
      /** Sampling response role. */
      readonly role: "user" | "assistant";
      /** Sampling response content block or blocks. */
      readonly content: unknown;
      /** Selected model name. */
      readonly model: string;
      /** Optional sampling stop reason. */
      readonly stopReason?: string;
    }
  | {
      /** Roots returned by a client. */
      readonly roots: readonly Readonly<Record<string, unknown>>[];
    };

/** Input requests keyed by provider-owned request IDs. */
export type McpTaskInputRequests = Readonly<Record<string, McpTaskInputRequest>>;

/** Client input responses keyed to provider-owned request IDs. */
export type McpTaskInputResponses = Readonly<Record<string, McpTaskInputResponse>>;

/** Native MCP tool result stored as the terminal result of a completed task. */
export interface McpTaskToolResult {
  /** Complete MCP result discriminator. */
  readonly resultType: "complete";
  /** Native MCP content blocks returned by the original tool. */
  readonly content: readonly Readonly<Record<string, unknown>>[];
  /** Optional structured content returned by the original tool. */
  readonly structuredContent?: unknown;
  /** Whether the original tool result represents an application error. */
  readonly isError?: boolean;
  /** Optional result metadata retained from the original MCP result. */
  readonly _meta?: Readonly<Record<string, unknown>>;
}

/** Required fields shared by every app-owned MCP task snapshot. */
export interface McpTaskBase {
  /** Stable app-owned task identifier. */
  readonly taskId: string;
  /** Current task lifecycle state. */
  readonly status: McpTaskStatus;
  /** Optional human-readable task state message. */
  readonly statusMessage?: string;
  /** RFC 3339 creation time supplied by the app provider. */
  readonly createdAt: string;
  /** RFC 3339 last-update time supplied by the app provider. */
  readonly lastUpdatedAt: string;
  /** Time to live from creation in milliseconds, or `null` for unlimited. */
  readonly ttlMs: number | null;
  /** Optional suggested polling interval in milliseconds. */
  readonly pollIntervalMs?: number;
}

/** Task in a normal working state. */
export interface McpWorkingTask extends McpTaskBase {
  /** Working-state discriminator. */
  readonly status: "working";
}

/** Task waiting for app-defined request input. */
export interface McpInputRequiredTask extends McpTaskBase {
  /** Input-required discriminator. */
  readonly status: "input_required";
  /** Outstanding input requests keyed by the app provider's stable request IDs. */
  readonly inputRequests: McpTaskInputRequests;
}

/** Task with its terminal operation result. */
export interface McpCompletedTask extends McpTaskBase {
  /** Completed-state discriminator. */
  readonly status: "completed";
  /** Native MCP result object for the operation that created the task. */
  readonly result: McpTaskToolResult;
}

/** Task with its terminal JSON-RPC failure. */
export interface McpFailedTask extends McpTaskBase {
  /** Failed-state discriminator. */
  readonly status: "failed";
  /** JSON-RPC-compatible failure returned by the app provider. */
  readonly error: McpProtocolError;
}

/** Task whose cancellation was accepted and reached terminal state. */
export interface McpCancelledTask extends McpTaskBase {
  /** Cancelled-state discriminator. */
  readonly status: "cancelled";
}

/** One validated app-owned task snapshot returned by a provider. */
export type McpTask =
  | McpWorkingTask
  | McpInputRequiredTask
  | McpCompletedTask
  | McpFailedTask
  | McpCancelledTask;

/** App-owned task snapshot accepted by `mcp.tasks.reference`. */
export type McpTaskReferenceInput = McpTaskBase;

/** Runtime-only brand placed on an app task returned from a tool handler. */
const taskReference: unique symbol = Symbol("argsbarg.mcp-task-reference");

/** Associates issued handles with the exact tool invocation that created them. */
const referenceOwner = new WeakMap<McpTaskReference, McpTaskAccess>();

/** Strict RFC 3339 parser used for app-owned task lifecycle timestamps. */
const RFC3339_DATE_TIME = z.iso.datetime({ offset: true });

/** App task snapshot marked for MCP `CreateTaskResult` encoding. */
export type McpTaskReference = McpTaskBase & {
  /** Runtime-only marker proving the value came from `mcp.tasks.reference`. */
  readonly [taskReference]: true;
};

/** MCP task helper exposed only on MCP tool invocation contexts. */
export interface McpTaskAccess {
  /** True when the server has a provider and this client opted into the Tasks extension. */
  readonly available: boolean;
  /** Validates and brands an app-owned task snapshot as an MCP task reference. */
  reference(task: McpTaskReferenceInput): McpTaskReference;
}

/** MCP-only protocol controls exposed to an MCP tool handler. */
export interface McpToolProtocolContext {
  /** Task capability and reference helper for the current request. */
  readonly tasks: McpTaskAccess;
}

/** MCP tool handler context with protocol-specific task controls. */
export type McpToolInvocationContext<Input, Seed extends object> = InvocationContext<Input, Seed> & {
  /** MCP-only task controls; absent from CLI, REST, and JSON-RPC contexts. */
  readonly mcp: McpToolProtocolContext;
};

/** Common inputs supplied to an app-owned task provider operation. */
export interface McpTaskOperationContext<Seed extends object> {
  /** Exact task ID assigned by the app. */
  readonly taskId: string;
  /** Fresh operation locals produced by MCP middleware and the MCP surface guard. */
  readonly locals: Seed;
  /** Exact signal for this follow-up request only. */
  readonly signal: AbortSignal;
  /** Current request's protocol revision. */
  readonly protocolVersion: typeof MCP_PROTOCOL_VERSION;
  /** Immutable client capabilities for this request, not the creation request. */
  readonly clientCapabilities: Readonly<Record<string, unknown>>;
}

/** Inputs supplied to an app-owned task input update. */
export interface McpTaskUpdateContext<Seed extends object> extends McpTaskOperationContext<Seed> {
  /** Responses keyed to the provider's outstanding input-request IDs. */
  readonly inputResponses: McpTaskInputResponses;
}

/** App-owned MCP Tasks provider. Argsbarg owns protocol framing, never the task engine. */
export interface McpTaskProvider<Seed extends object = Locals> {
  /** Returns the current complete task snapshot for the caller. */
  get(context: McpTaskOperationContext<Seed>): MaybePromise<McpTask>;
  /** Supplies pending input responses and returns when the update is accepted. */
  update(context: McpTaskUpdateContext<Seed>): MaybePromise<void>;
  /** Requests cooperative cancellation and returns once that request is accepted. */
  cancel(context: McpTaskOperationContext<Seed>): MaybePromise<void>;
  /**
   * Opens a stream of complete snapshots after the caller's current snapshot is read.
   * Authorize the caller before returning the iterable. Release the observer when the
   * signal aborts and let the job continue independently.
   */
  watch?(context: McpTaskOperationContext<Seed>): MaybePromise<AsyncIterable<McpTask>>;
}

/** Result emitted by one task provider dispatch. */
export interface McpTaskDispatchResult {
  /** Native MCP protocol response. */
  readonly response: McpErrorResponse | McpResultResponse;
  /** Exact D2 outcome retained for HTTP denial response mapping. */
  readonly outcome: InvocationOutcome<unknown>;
}

/** Runtime closure that accepts a task operation through one compiled D2 declaration. */
export type McpTaskInvokeDecorator<Seed extends object> = (
  /** Exact task method or subscription selected by the dispatcher. */
  method: TaskMethod | "subscriptions/listen",
  /** Raw request params supplied to the one D2 parse. */
  rawInputs: unknown,
  /** Request-owned source, signal, and mutable locals. */
  base: InvocationBase<Seed>,
  /** Compiled task invocation. */
  invoke: () => Promise<InvocationOutcome<unknown>>,
) => Promise<InvocationOutcome<unknown>>;

/** Package-internal task runtime shared by the MCP dispatcher and native adapters. */
export interface McpTaskRuntime {
  /** Returns request-capability-aware task helpers for one tool call. */
  access(supported: boolean): McpTaskAccess;
  /** Dispatches one validated task method through caller guards and provider callbacks. */
  dispatch(
    request: McpRequest,
    base: InvocationBase<object>,
    serverInfo: McpServerInfo,
  ): Promise<McpTaskDispatchResult>;
  /** Executes a follow-up whose protocol envelope and Tasks capability the SDK accepted. */
  operate(
    /** Selected task method. */
    method: TaskMethod,
    /** Method parameters from the SDK's store call. */
    params: Readonly<Record<string, unknown>>,
    /** Current transport request's invocation base. */
    base: InvocationBase<object>,
    /** Current transport request's client capabilities. */
    clientCapabilities: Readonly<Record<string, unknown>>,
  ): Promise<TaskOperationResult>;
  /** Starts an authorized app watch when a subscription requests this task. */
  prepareWatch?(
    /** Task ID selected by the client. */
    taskId: string,
    /** Verified caller context for this listen request. */
    base: InvocationBase<object>,
    /** Capabilities declared by the listening client. */
    capabilities: Readonly<Record<string, unknown>>,
  ): Promise<PreparedTaskWatch | undefined>;
}

/** Construction inputs for one immutable app-owned MCP task runtime. */
export interface McpTaskRuntimeOptions<Seed extends object> {
  /** App callbacks that own task state and IDs. */
  readonly provider: McpTaskProvider<Seed>;
  /** MCP surface guard applied before every task operation. */
  readonly guard?: Guard<unknown, Seed, object>;
  /** Optional app hook wrapper applied around task operations. */
  readonly decorateInvoke?: McpTaskInvokeDecorator<Seed>;
}

/** Creates one provider-backed runtime for exact 2026 Tasks extension methods. */
export function createMcpTaskRuntime<Seed extends object>(
  /** App-owned task callbacks and invocation policy. */
  options: McpTaskRuntimeOptions<Seed>,
): McpTaskRuntime {
  const { provider, guard, decorateInvoke } = options;
  const invocations = createTaskInvocations(provider, guard);

  /** Applies the app's guard and invocation hooks to one provider operation. */
  async function invokeTask(
    /** Method selected by the current request. */
    method: TaskMethod | "subscriptions/listen",
    /** Parameters supplied by the request adapter. */
    rawInputs: Readonly<Record<string, unknown>>,
    /** Verified caller context for the operation. */
    base: InvocationBase<object>,
    /** Immutable capabilities declared by this caller. */
    capabilities: Readonly<Record<string, unknown>>,
    /** Compiled provider operation. */
    invocation: TaskInvocations<Seed>[TaskOperation],
  ): Promise<InvocationOutcome<unknown>> {
    const requestBase = base as InvocationBase<Seed>;
    /** Runs the same compiled guard and provider callback with or without app hooks. */
    const invoke = () => invocation(rawInputs, requestBase, capabilities);
    try {
      return decorateInvoke === undefined ? await invoke() : await decorateInvoke(method, rawInputs, requestBase, invoke);
    } catch (error) {
      return { kind: "error", error, stdout: "", stderr: "" };
    }
  }

  /** Runs a follow-up against the app provider and validates any returned snapshot. */
  async function operate(
    /** Exact follow-up method. */
    method: TaskMethod,
    /** Parameters supplied by the request adapter. */
    params: Readonly<Record<string, unknown>>,
    /** Fresh operation base. */
    base: InvocationBase<object>,
    /** Client capabilities from this operation. */
    capabilities: Readonly<Record<string, unknown>>,
  ): Promise<TaskOperationResult> {
    const operation = TASK_OPERATIONS[method];
    const taskId = params.taskId;
    if (typeof taskId !== "string" || taskId.length === 0) {
      return { error: { code: -32_602, message: "Invalid taskId" }, outcome: taskInvalidOutcome() };
    }
    const { _meta: _metaValue, ...rawInputs } = params;
    const clientCapabilities = immutableCapabilities(capabilities);
    const outcome = await invokeTask(method, rawInputs, base, clientCapabilities, invocations[operation]);
    return prepareTaskOutcome(operation, outcome, taskId, clientCapabilities);
  }

  const { watch } = provider;
  const invokeWatch = watch === undefined ? undefined : taskInvocation(
    z.object({ taskId: z.string().min(1) }),
    guard,
    async (context) => {
      const { taskId, clientCapabilities, signal } = context;
      const current = await provider.get(context);
      taskSnapshotForWire(current, taskId, clientCapabilities);
      signal.throwIfAborted();
      const snapshots = await watch.call(provider, context);
      const iterator = snapshots[Symbol.asyncIterator]();
      /** Releases the iterator on cancellation even while an app read is pending. */
      const close = (): void => {
        void Promise.resolve().then(() => iterator.return?.()).catch(() => {
          // The signal is already aborted and the app's cleanup cannot change the response.
        });
      };
      if (signal.aborted) close();
      else signal.addEventListener("abort", close, { once: true });
      if (typeof iterator.next !== "function") throw new TypeError("Task watch returned an invalid iterator");
      return iterator;
    },
  );

  /** Shares guarded provider operations between the wire adapters. */
  const runtime: McpTaskRuntime = {
    access: createTaskAccess,
    operate,
    /** Opens the observer before acknowledgment and retains it for delivery afterward. */
    prepareWatch: invokeWatch === undefined ? undefined : async (taskId, base, capabilities) => {
      const controller = new AbortController();
      const signal = AbortSignal.any([base.signal, controller.signal]);
      const clientCapabilities = immutableCapabilities(capabilities);
      const outcome = await untilTaskWatchAbort(
        invokeTask("subscriptions/listen", { taskId }, { ...base, signal }, clientCapabilities, invokeWatch),
        signal,
      );
      if (outcome?.kind === "ok" && !signal.aborted) {
        return { iterator: outcome.result as AsyncIterator<McpTask>, taskId, clientCapabilities, controller, signal };
      }

      controller.abort();
      if (outcome === undefined || base.signal.aborted || outcome.kind === "denied" ||
        (outcome.kind === "error" && outcome.error instanceof McpTaskNotFoundError)) return undefined;
      if (outcome.kind === "error" && outcome.error instanceof TaskInputCapabilityError) {
        throw new MissingRequiredClientCapabilityError({ requiredCapabilities: outcome.error.required });
      }
      throw new ProtocolError(ProtocolErrorCode.InternalError, "Task watch could not be opened");
    },
    dispatch: async (
      request: McpRequest,
      base: InvocationBase<object>,
      serverInfo: McpServerInfo,
    ): Promise<McpTaskDispatchResult> => {
      if (!isTaskMethod(request.method)) {
        throw new TypeError(`Unsupported MCP task method ${JSON.stringify(request.method)}`);
      }
      if (request.id === undefined) throw new TypeError("MCP task operations require a request ID");
      if (!supportsTasks(request)) {
        return {
          response: missingMcpCapabilities(request.id),
          outcome: taskUnsupportedOutcome(),
        };
      }
      const result = await operate(request.method, request.params, base, request.meta?.clientCapabilities ?? {});
      return {
        outcome: result.outcome,
        response: "error" in result
          ? mcpErrorResponse(request.id, result.error.code, result.error.message, result.error.data)
          : encodeMcpResult(request.id, { ...result.task }, serverInfo),
      };
    },
  };
  return Object.freeze(runtime);
}

/** A provider observer admitted before a listen acknowledgment. */
interface PreparedTaskWatch {
  /** Validated ID belonging to the caller. */
  readonly taskId: string;
  /** App's iterator over committed snapshots. */
  readonly iterator: AsyncIterator<McpTask>;
  /** Capabilities frozen for the lifetime of this watch. */
  readonly clientCapabilities: Readonly<Record<string, unknown>>;
  /** Stops observing this task when delivery ends or preparation fails. */
  readonly controller: AbortController;
  /** Cancels the provider observer when either delivery or the listen ends. */
  readonly signal: AbortSignal;
}

/** Allows SDK subscriptions to deliver task updates to the caller who requested them. */
export function createMcpTaskListenExtension(
  /** App-owned task provider and invocation policy. */
  runtime: McpTaskRuntime,
  /** Builds the invocation base from the SDK's verified listen request. */
  getBase: (listen: ListenContext) => InvocationBase<object> | Promise<InvocationBase<object>>,
): ListenExtension {
  return {
    name: MCP_TASKS_EXTENSION,
    methods: ["notifications/tasks"],
    /** Checks the task selector before opening any provider observers. */
    validate(requested) {
      const { taskIds } = requested;
      if (taskIds !== undefined &&
        (!Array.isArray(taskIds) || taskIds.some((id) => typeof id !== "string" || id.length === 0))) {
        return "Invalid task IDs";
      }
    },
    /** Admits only task IDs whose current snapshots and watches are available to this caller. */
    async honor(requested, _serverCapabilities, listen) {
      const taskIds = requested.taskIds as string[] | undefined;
      if (taskIds === undefined || taskIds.length === 0) return undefined;
      const meta = listen.request.params?._meta;
      const capabilities = isRecord(meta) ? meta[CLIENT_CAPABILITIES_META_KEY] : undefined;
      if (!isRecord(capabilities) || !hasTasksCapability(capabilities)) {
        throw new MissingRequiredClientCapabilityError({
          requiredCapabilities: { extensions: { [MCP_TASKS_EXTENSION]: {} } },
        });
      }
      if (runtime.prepareWatch === undefined || listen.signal.aborted) return undefined;
      const base = await getBase(listen);
      const signal = base.signal === listen.signal ? listen.signal : AbortSignal.any([base.signal, listen.signal]);
      const watches: PreparedTaskWatch[] = [];
      /** Releases all acquired observers, including when a later task fails before acknowledgment. */
      const dispose = (): void => {
        for (const watch of watches) watch.controller.abort();
      };
      try {
        for (const taskId of new Set(taskIds)) {
          signal.throwIfAborted();
          const watch = await runtime.prepareWatch(taskId, { ...base, signal }, capabilities);
          if (watch !== undefined) watches.push(watch);
        }
        signal.throwIfAborted();
        if (watches.length === 0) return undefined;
        listen.onStart((send) => {
          for (const watch of watches) void deliverTaskWatch(watch, send);
          return dispose;
        });
        return { taskIds: watches.map(({ taskId }) => taskId) };
      } catch (error) {
        dispose();
        throw error;
      }
    },
    /** Filters task events against the IDs this listen actually admitted. */
    accepts(honored, event) {
      return event.method === "notifications/tasks" &&
        Array.isArray(honored.taskIds) && honored.taskIds.includes(event.params?.taskId);
    },
  };
}

/** Gives cancellation a way to finish pre-ack startup while observing late provider failures. */
function untilTaskWatchAbort<T>(
  /** Pending guarded provider startup. */
  pending: Promise<T>,
  /** Listen and observer cancellation. */
  signal: AbortSignal,
): Promise<T | undefined> {
  return new Promise((resolve, reject) => {
    /** Stops waiting, leaving the provider free to finish its cleanup. */
    const abort = (): void => resolve(undefined);
    if (signal.aborted) abort();
    else signal.addEventListener("abort", abort, { once: true });
    void pending.then(
      (outcome) => {
        signal.removeEventListener("abort", abort);
        resolve(outcome);
      },
      (error: unknown) => {
        signal.removeEventListener("abort", abort);
        reject(error);
      },
    );
  });
}

/** Delivers validated snapshots after acknowledgment and releases the observer when delivery ends. */
async function deliverTaskWatch(
  /** Observer prepared during subscription authorization. */
  watch: PreparedTaskWatch,
  /** Sends an event on this acknowledged SDK listen. */
  send: (event: ExtensionServerEvent) => void,
): Promise<void> {
  const { taskId, clientCapabilities, controller, iterator, signal } = watch;
  try {
    while (!signal.aborted) {
      const next = await iterator.next();
      if (signal.aborted || next.done === true) return;
      const snapshot = taskSnapshotForWire(next.value, taskId, clientCapabilities);
      send({ kind: "extension", method: "notifications/tasks", params: { ...snapshot } });
    }
  } catch {
    // The observer stops when the app or writer fails. No unvalidated payload goes on the wire.
  } finally {
    controller.abort();
  }
}

/** Returns a disabled task helper for local mirror calls that cannot negotiate task capability. */
export function unavailableMcpTaskAccess(): McpTaskAccess {
  return createTaskAccess(false);
}

/** True when a handler returned a task snapshot created by `mcp.tasks.reference`. */
export function isMcpTaskReference(value: unknown): value is McpTaskReference {
  return typeof value === "object" && value !== null && (value as Record<PropertyKey, unknown>)[taskReference] === true;
}

/** Encodes a branded task snapshot as the exact flat 2026 `CreateTaskResult`. */
export function encodeMcpTaskReference(
  id: McpRequestId,
  reference: McpTaskReference,
  serverInfo: McpServerInfo,
  access: McpTaskAccess,
): McpResultResponse {
  return {
    jsonrpc: "2.0",
    id,
    result: {
      ...ownedTaskReference(reference, access),
      _meta: {
        "io.modelcontextprotocol/serverInfo": { name: serverInfo.name, version: serverInfo.version },
      },
    },
  };
}

/** Creates task helpers from the SDK's current request and configured app provider. */
export function sdkMcpTaskAccess(
  /** Compiled app task provider routing. */
  runtime: McpTaskRuntime | undefined,
  /** SDK context for the current tool request. */
  context: ServerContext,
): McpTaskAccess {
  return runtime?.access(sdkSupportsTasks(context)) ?? unavailableMcpTaskAccess();
}

/** Checks the SDK request for the exact Tasks capability declaration. */
export function sdkSupportsTasks(
  /** Current SDK request whose envelope carries the client capabilities. */
  context: ServerContext,
): boolean {
  const envelope: Readonly<Record<string, unknown>> | undefined = context.mcpReq.envelope;
  return envelope?.[PROTOCOL_VERSION_META_KEY] === MCP_PROTOCOL_VERSION &&
    hasTasksCapability(envelope[CLIENT_CAPABILITIES_META_KEY]);
}

/** Returns the committed handle to the SDK without creating another task. */
export function sdkMcpTaskResult(
  /** Task reference returned by the tool. */
  reference: McpTaskReference,
  /** Task helpers issued to the current tool invocation. */
  access: McpTaskAccess,
): TaskToolResult {
  return { ...ownedTaskReference(reference, access), content: [] };
}

/** Removes the invocation brand after confirming the current call issued the reference. */
function ownedTaskReference(
  /** Task reference returned by the tool. */
  reference: McpTaskReference,
  /** Task helpers issued to the current tool invocation. */
  access: McpTaskAccess,
): McpTaskBase & { readonly resultType: "task" } {
  if (!access.available || referenceOwner.get(reference) !== access) {
    throw new TypeError("MCP task reference was not issued by this invocation");
  }
  const { [taskReference]: _brand, ...task } = reference;
  return { ...task, resultType: "task" };
}

/** Supported polling operations exposed by the SDK Tasks extension. */
const TASK_OPERATIONS = {
  /** Reads the current committed snapshot. */
  "tasks/get": "get",
  /** Submits responses for pending input. */
  "tasks/update": "update",
  /** Acknowledges a cooperative cancellation request. */
  "tasks/cancel": "cancel",
} as const;

/** Method names dispatched by the Tasks extension. */
type TaskMethod = keyof typeof TASK_OPERATIONS;

/** Internal task operation name. */
type TaskOperation = (typeof TASK_OPERATIONS)[TaskMethod];

/** Provider outcome and validated payload shared by both request adapters. */
interface TaskOperationSuccess {
  /** Invocation outcome for transport denial and lifecycle hooks. */
  readonly outcome: InvocationOutcome<unknown>;
  /** Validated snapshot for a successful poll. */
  readonly task?: McpTask;
}

/** Provider outcome and safe protocol error shared by both request adapters. */
interface TaskOperationFailure {
  /** Invocation outcome for transport denial and lifecycle hooks. */
  readonly outcome: InvocationOutcome<unknown>;
  /** Protocol error without raw provider implementation details. */
  readonly error: McpProtocolError;
}

/** Result of a guarded task follow-up before the transport serializes it. */
type TaskOperationResult = TaskOperationSuccess | TaskOperationFailure;

/** Request-owned provider context and optional framework cleanup. */
interface TaskSdkInvocation {
  /** Current caller's freshly created invocation base. */
  readonly base: InvocationBase<object>;
  /** Finishes framework controls scoped to this request. */
  readonly finish?: () => void;
}

/**
 * Shares request scope across SDK server instances. The store interface carries only a
 * principal, so extension middleware binds the full context to the matching store call.
 */
const currentTaskRequest = new AsyncLocalStorage<ServerContext>();

/** Adds the SDK's polling extension over an app-owned task runtime. */
export function createMcpSdkTasksExtension(
  /** App-owned provider callbacks and policy shared across server instances. */
  runtime: McpTaskRuntime,
  /** Builds an invocation base for the individual operation. */
  createBase: (context: ServerContext) => TaskSdkInvocation | Promise<TaskSdkInvocation>,
  /** Lets the transport apply its policy for guard denials. */
  observeOutcome?: (outcome: InvocationOutcome<unknown>, context: ServerContext) => void,
): ServerExtension {
  /** Implements the SDK store boundary over the app's committed job state. */
  const store: TaskStore = {
    /** Tools commit their own jobs before returning a reference. */
    async create() {
      throw new ProtocolError(ProtocolErrorCode.InternalError, "MCP task creation is owned by the app");
    },
    /** Reads the app's committed snapshot using this poll's invocation context. */
    async get(taskId) {
      const task = await operate("tasks/get", { taskId });
      // The app snapshot validator uses the extension's wire contract. The SDK
      // declarations additionally require mutable arrays in tool result payloads.
      return task as DetailedTask | undefined;
    },
    /** Forwards the SDK's unwrapped responses for the app's pending input. */
    async update(taskId, inputResponses) {
      await operate("tasks/update", { taskId, inputResponses });
      return true;
    },
    /** Forwards cancellation to the app without tying job lifetime to the request. */
    async cancel(taskId) {
      await operate("tasks/cancel", { taskId });
      return true;
    },
  };
  const extension = new TasksExtension(store);
  return {
    id: extension.id,
    /** Binds request scope around only the SDK's polling handlers. */
    setup(context) {
      extension.setup(context);
      for (const method of Object.keys(TASK_OPERATIONS)) {
        context.use(method, (request, requestContext, next) => {
          if (requestContext.mcpReq.envelope !== undefined && !sdkSupportsTasks(requestContext)) {
            throw new MissingRequiredClientCapabilityError({
              requiredCapabilities: { extensions: { [MCP_TASKS_EXTENSION]: {} } },
            });
          }
          return currentTaskRequest.run(requestContext, () => next(request, requestContext));
        });
      }
    },
  };

  /** Calls the app provider and forwards only the framework's safe protocol errors. */
  async function operate(
    /** Method selected by the SDK's task handler. */
    method: TaskMethod,
    /** Exact parameters supplied to the store. */
    params: Readonly<Record<string, unknown>>,
  ): Promise<McpTask | undefined> {
    const context = currentTaskRequest.getStore();
    if (context === undefined || context.mcpReq.method !== method) {
      throw new ProtocolError(ProtocolErrorCode.InternalError, "MCP task operation has no request context");
    }
    const envelope: Readonly<Record<string, unknown>> | undefined = context.mcpReq.envelope;
    const capabilities = envelope?.[CLIENT_CAPABILITIES_META_KEY];
    const invocation = await createBase(context);
    try {
      const result = await runtime.operate(method, params, invocation.base, isRecord(capabilities) ? capabilities : {});
      observeOutcome?.(result.outcome, context);
      if ("error" in result) {
        const { code, message, data } = result.error;
        throw new ProtocolError(code, message, data);
      }
      return result.task;
    } finally {
      invocation.finish?.();
    }
  }
}

/** Compiled request invocations shared by all requests for one task provider. */
type TaskInvocations<Seed extends object> = Record<
  TaskOperation,
  (rawInputs: unknown, base: InvocationBase<Seed>, capabilities: Readonly<Record<string, unknown>>) =>
    Promise<InvocationOutcome<unknown>>
>;

/** Creates strict request schemas and one guarded D2 invocation per task operation. */
function createTaskInvocations<Seed extends object>(
  provider: McpTaskProvider<Seed>,
  guard: Guard<unknown, Seed, object> | undefined,
): TaskInvocations<Seed> {
  const get = z.object({ taskId: z.string().min(1) });
  const update = z.object({
    taskId: z.string().min(1),
    inputResponses: z.custom<McpTaskInputResponses>(isMcpTaskInputResponses, "Invalid MCP task input responses"),
  });
  const cancel = get;
  return {
    get: taskInvocation(get, guard, (context) => provider.get(context)),
    update: taskInvocation(update, guard, (context) => provider.update(context)),
    cancel: taskInvocation(cancel, guard, (context) => provider.cancel(context)),
  };
}

/** Builds one strict task invocation whose handler receives provider-safe fields only. */
function taskInvocation<
  Schema extends z.ZodType<{ taskId: string }>,
  Seed extends object,
>(
  inputSchema: Schema,
  guard: Guard<unknown, Seed, object> | undefined,
  provider: (
    context: z.output<Schema> & McpTaskOperationContext<Seed>,
  ) => unknown | Promise<unknown>,
): TaskInvocations<Seed>[TaskOperation] {
  const compile = compileGuardPlan<z.output<Schema>, Seed>();
  const guardPlan = compile({ surface: guard as Guard<z.output<Schema>, Seed, object> | undefined });
  return (rawInputs, base, clientCapabilities) => {
    const declaration = {
      inputSchema,
      guardPlan,
      handler: (context: InvocationContext<z.output<Schema>, Seed>) => {
        markMcpHandlerStarted(context.locals);
        return provider({
          ...context.inputs,
          locals: context.locals,
          signal: context.signal,
          protocolVersion: MCP_PROTOCOL_VERSION,
          clientCapabilities,
        });
      },
    } as BoundDeclaration<Schema, unknown, Seed>;
    return invokeBound({ declaration, rawInputs, base, forbidChdir: true });
  };
}

/** True for the official Tasks extension capability shape. */
export function supportsTasks(request: McpRequest): boolean {
  return hasTasksCapability(request.meta?.clientCapabilities);
}

/** Matches the extension's empty-object declaration in either request adapter. */
function hasTasksCapability(capabilities: unknown): boolean {
  if (!isRecord(capabilities) || !isRecord(capabilities.extensions)) return false;
  const declared = capabilities.extensions[MCP_TASKS_EXTENSION];
  return isRecord(declared) && Object.keys(declared).length === 0;
}

/** Encodes the current request's missing capability set. */
export function missingMcpCapabilities(
  id: McpRequestId,
  requiredCapabilities: Readonly<Record<string, unknown>> = { extensions: { [MCP_TASKS_EXTENSION]: {} } },
): McpErrorResponse {
  const { code, message, data } = taskCapabilityError(requiredCapabilities);
  return mcpErrorResponse(id, code, message, data);
}

/** Builds the missing-capability error used for Tasks and pending task inputs. */
function taskCapabilityError(requiredCapabilities: Readonly<Record<string, unknown>>): McpProtocolError {
  return { code: -32_021, message: "Missing required client capability", data: { requiredCapabilities } };
}

/** Copies and freezes JSON capabilities without exposing the decoded envelope to providers. */
function immutableCapabilities(value: Readonly<Record<string, unknown>>): Readonly<Record<string, unknown>> {
  return Object.freeze(Object.fromEntries(Object.entries(value).map(([key, item]) => [key, freezeCapability(item)])));
}

/** Freezes one nested value in a request's JSON capability map. */
function freezeCapability(value: unknown): unknown {
  if (Array.isArray(value)) return Object.freeze(value.map(freezeCapability));
  if (isRecord(value)) return immutableCapabilities(value);
  return value;
}

/** Finds capabilities missing for the pending input variants in this task. */
function missingInputCapabilities(
  requests: McpTaskInputRequests,
  capabilities: Readonly<Record<string, unknown>>,
): Readonly<Record<string, unknown>> {
  const required: Record<string, unknown> = {};
  const elicitation: Record<string, object> = {};
  const sampling: Record<string, object> = {};
  for (const request of Object.values(requests)) {
    if (request.method === "roots/list" && !isRecord(capabilities.roots)) required.roots = {};
    if (request.method === "elicitation/create") {
      const mode = request.params.mode === "url" ? "url" : "form";
      const declared = capabilities.elicitation;
      const implicitForm = mode === "form" && isRecord(declared) &&
        declared.form === undefined && declared.url === undefined;
      if (!implicitForm && !(isRecord(declared) && isRecord(declared[mode]))) elicitation[mode] = {};
    }
    if (request.method === "sampling/createMessage") {
      const declared = capabilities.sampling;
      if (!isRecord(declared)) required.sampling = sampling;
      if (request.params.includeContext !== undefined && request.params.includeContext !== "none" &&
        !(isRecord(declared) && isRecord(declared.context))) {
        sampling.context = {};
        required.sampling = sampling;
      }
      if (mcpTaskInputUsesSamplingTools(request) && !(isRecord(declared) && isRecord(declared.tools))) {
        sampling.tools = {};
        required.sampling = sampling;
      }
    }
  }
  if (Object.keys(elicitation).length !== 0) required.elicitation = elicitation;
  return required;
}

/** Creates immutable, validated task helpers for one tool call. */
function createTaskAccess(available: boolean): McpTaskAccess {
  const access: McpTaskAccess = Object.freeze({
    available,
    reference: (task: McpTaskReferenceInput): McpTaskReference => {
      if (!available) throw new McpTasksRequiredError();
      const reference = Object.freeze({
        ...validateTaskBase(task),
        [taskReference]: true as const,
      });
      referenceOwner.set(reference, access);
      return reference;
    },
  });
  return access;
}

/** Tests whether the request selects a supported polling operation. */
function isTaskMethod(method: string): method is TaskMethod {
  return Object.hasOwn(TASK_OPERATIONS, method);
}

/** Validates provider output and prepares a payload or a safe protocol error. */
function prepareTaskOutcome(
  operation: TaskOperation,
  outcome: InvocationOutcome<unknown>,
  taskId: string,
  capabilities: Readonly<Record<string, unknown>>,
): TaskOperationResult {
  if (outcome.kind === "ok") {
    if (operation === "get") {
      try {
        return { outcome, task: taskSnapshotForWire(outcome.result, taskId, capabilities) };
      } catch (error) {
        return {
          outcome,
          error: error instanceof TaskInputCapabilityError
            ? taskCapabilityError(error.required)
            : { code: -32_603, message: "Task provider returned an invalid snapshot" },
        };
      }
    }

    return { outcome };
  }
  if (outcome.kind === "invalid") {
    return { outcome, error: { code: -32_602, message: "Invalid task operation params" } };
  }
  if (outcome.kind === "denied") {
    return { outcome, error: { code: -32_003, message: outcome.denial.message, data: { code: outcome.denial.code } } };
  }
  if (outcome.error instanceof McpTaskNotFoundError) {
    return { outcome, error: { code: -32_602, message: "Task not found" } };
  }
  return { outcome, error: { code: -32_603, message: "Task operation failed" } };
}

/** Carries the exact missing capability details for a task snapshot. */
class TaskInputCapabilityError extends Error {
  /** Capabilities required by the pending task input requests. */
  readonly required: Readonly<Record<string, unknown>>;

  /** Records missing input capabilities without exposing the pending input itself. */
  constructor(required: Readonly<Record<string, unknown>>) {
    super("Client is missing capabilities required by the task snapshot");
    this.required = required;
  }
}

/** Validates a polled or pushed snapshot and confirms its app-owned identity. */
function taskSnapshotForWire(
  value: unknown,
  taskId: string,
  capabilities: Readonly<Record<string, unknown>>,
): McpTask {
  const task = validateMcpTask(value);
  if (task.taskId !== taskId) throw new TypeError("Task provider returned an invalid snapshot");
  if (task.status === "input_required") {
    const missing = missingInputCapabilities(task.inputRequests, capabilities);
    if (Object.keys(missing).length !== 0) throw new TaskInputCapabilityError(missing);
  }
  return task;
}

/** Validates and copies only the fields allowed on a creation handle. */
function validateTaskBase(value: unknown): McpTaskBase {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new TypeError("Task provider returned an invalid task");
  }
  const record = value as Record<string, unknown>;
  const taskId = record.taskId;
  const status = record.status;
  const createdAt = record.createdAt;
  const lastUpdatedAt = record.lastUpdatedAt;
  const ttlMs = record.ttlMs;
  const pollIntervalMs = record.pollIntervalMs;
  if (
    typeof taskId !== "string" ||
    taskId.length === 0 ||
    !isTaskStatus(status) ||
    typeof createdAt !== "string" || !RFC3339_DATE_TIME.safeParse(createdAt).success ||
    typeof lastUpdatedAt !== "string" || !RFC3339_DATE_TIME.safeParse(lastUpdatedAt).success ||
    (record.statusMessage !== undefined && typeof record.statusMessage !== "string") ||
    !validDuration(ttlMs, true) ||
    (pollIntervalMs !== undefined && !validDuration(pollIntervalMs, false))
  ) {
    throw new TypeError("Task provider returned an invalid task");
  }
  return {
    taskId,
    status,
    createdAt,
    lastUpdatedAt,
    ttlMs: ttlMs as number | null,
    ...(typeof record.statusMessage === "string" ? { statusMessage: record.statusMessage } : {}),
    ...(pollIntervalMs === undefined ? {} : { pollIntervalMs: pollIntervalMs as number }),
  };
}

/** Validates and copies one detailed provider snapshot for the wire. */
function validateMcpTask(value: unknown): McpTask {
  if (!isRecord(value)) throw new TypeError("Task provider returned an invalid task");
  const common = validateTaskBase(value);
  const { status } = common;
  const record = value;
  if (status === "working" || status === "cancelled") return { ...common, status };
  if (status === "input_required" && isMcpTaskInputRequests(record.inputRequests)) {
    return { ...common, status, inputRequests: record.inputRequests };
  }
  if (status === "completed" && isMcpTaskToolResult(record.result)) {
    return { ...common, status, result: record.result };
  }
  if (status === "failed" && isProtocolError(record.error)) {
    return { ...common, status, error: record.error };
  }
  throw new TypeError("Task provider returned an invalid status payload");
}

/** Returns true only for the exact 2026 task lifecycle set. */
function isTaskStatus(value: unknown): value is McpTaskStatus {
  return (
    value === "working" ||
    value === "input_required" ||
    value === "completed" ||
    value === "failed" ||
    value === "cancelled"
  );
}

/** Validates task duration fields against the extension's integer bounds. */
function validDuration(value: unknown, nullable: boolean): boolean {
  if (nullable && value === null) return true;
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
}

/** Checks the wire-safe JSON-RPC error subset carried by failed tasks. */
function isProtocolError(value: unknown): value is McpProtocolError {
  if (!isRecord(value)) return false;
  return (
    typeof value.code === "number" &&
    Number.isSafeInteger(value.code) &&
    typeof value.message === "string" &&
    isJsonValue(value)
  );
}

/** Creates a synthetic error outcome for requests rejected before provider invocation. */
function taskUnsupportedOutcome(): InvocationOutcome<unknown> {
  return {
    kind: "error",
    error: new AppError("MCP Tasks client capability is required for this request", {
      code: "MCP_TASKS_CAPABILITY_REQUIRED",
    }),
    stdout: "",
    stderr: "",
  };
}

/** Creates a synthetic parse outcome for invalid task method inputs. */
function taskInvalidOutcome(): InvocationOutcome<unknown> {
  return {
    kind: "error",
    error: new AppError("MCP task ID is invalid or cannot be routed", {
      code: "MCP_TASK_ID_INVALID",
    }),
    stdout: "",
    stderr: "",
  };
}

/** Checks for a non-null object without accepting arrays. */
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
