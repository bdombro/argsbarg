/*
Hosts the Argsbarg app on public MCP SDK stdio and keeps protocol output
separate from app diagnostics and captured invocation output.
*/

import {
  isJSONRPCNotification,
  isJSONRPCRequest,
  type JSONRPCMessage,
  ProtocolErrorCode,
  specTypeSchemas,
} from "#mcp-server";
import { serveStdio, StdioServerTransport } from "#mcp-server/stdio";
import { type Readable, Writable } from "node:stream";
import { processEnvView } from "../cli/bind.ts";
import { invocationScopeState } from "../runtime/invocation-scope.ts";
import { createMcpSdkServer, type McpSdkServerOptions } from "./sdk-server.ts";
import { createMcpTaskListenExtension } from "./tasks.ts";

export type { McpProgressLocals } from "./sdk-server.ts";

/** Argsbarg-owned configuration around the SDK's stdio lifecycle. */
export interface McpStdioOptions<Seed extends object> extends McpSdkServerOptions<Seed> {
  /** Optional input stream for an embedding or test. */
  readonly stdin?: Readable;
  /** Optional output stream for an embedding or test. */
  readonly stdout?: Writable;
  /** Optional signal that closes this connection and its requests. */
  readonly signal?: AbortSignal;
  /** Requests an orderly server shutdown while the connection can still send terminal frames. */
  readonly shutdown?: AbortSignal;
  /** Creates fresh framework locals for a task subscription. */
  readonly createListenLocals?: () => Seed;
  /** Optional diagnostic lifecycle sink. */
  readonly emitLifecycle?: (message: string, action: string) => void;
}

/** Guards active request IDs before the SDK assigns their cancellation slots. */
class RequestIsolatedStdio extends StdioServerTransport {
  /** Exact JSON-RPC IDs whose requests are active on this connection. */
  readonly #active = new Set<string | number>();

  /** Receives decoded messages from SDK stdio and forwards accepted requests to SDK dispatch. */
  override start(): Promise<void> {
    const dispatch = this.onmessage;
    this.onmessage = (message) => {
      if (isJSONRPCRequest(message)) {
        if (this.#active.has(message.id)) {
          void super.send({
            jsonrpc: "2.0",
            id: message.id,
            error: { code: ProtocolErrorCode.InvalidRequest, message: "Request ID is already in flight" },
          }).catch((error: unknown) => this.onerror?.(asError(error)));
          return;
        }
        this.#active.add(message.id);
      }
      dispatch?.(message);
      if (isJSONRPCNotification(message) && message.method === "notifications/cancelled") {
        const cancellation = specTypeSchemas.CancelledNotification["~standard"].validate(message);
        const requestId = cancellation.issues === undefined ? cancellation.value.params.requestId : undefined;
        if (requestId !== undefined) {
          this.#active.delete(requestId);
        }
      }
    };
    return super.start();
  }

  /** Releases a slot on terminal response while leaving framing and writing to the SDK. */
  override send(
    /** SDK-generated frame. */
    message: JSONRPCMessage,
  ): Promise<void> {
    if ("id" in message && !("method" in message) &&
      (typeof message.id === "string" || typeof message.id === "number")) {
      this.#active.delete(message.id);
    }
    return super.send(message);
  }

  /** Releases tracking state when the SDK closes its streams. */
  override close(): Promise<void> {
    this.#active.clear();
    return super.close();
  }
}

/** Runs the SDK until EOF, explicit abort, or a fatal stream failure. */
export async function serveMcpStdio<Seed extends object>(
  /** Configured server and its launch streams. */
  options: McpStdioOptions<Seed>,
): Promise<void> {
  const input = options.stdin ?? process.stdin;
  const scope = invocationScopeState();
  const previousOutsidePolicy = scope.stdoutOutsideToStderr;
  const output = options.stdout ?? new Writable({
    /** Uses the real process stdout writer and preserves its completion callback. */
    write(chunk: Buffer, _encoding, done) {
      scope.rawStdoutWrite(chunk.toString("utf8"), done);
    },
  });
  const transport = new RequestIsolatedStdio(input, output);
  const taskListen = options.tasks === undefined ? undefined : createMcpTaskListenExtension(
    options.tasks,
    ({ signal }) => ({
      source: "local",
      surface: "mcp",
      env: processEnvView(),
      signal,
      locals: options.createListenLocals?.() ?? {},
    }),
  );
  let resolveClosed: () => void = () => {};
  let rejectClosed: (error: unknown) => void = () => {};
  const closed = new Promise<void>((resolve, reject) => {
    resolveClosed = resolve;
    rejectClosed = reject;
  });
  let failure: Error | undefined;
  if (options.stdout === undefined) scope.stdoutOutsideToStderr = true;
  const handle = serveStdio(() => createMcpSdkServer(options), {
    transport,
    legacy: "reject",
    ...(taskListen === undefined ? {} : { listenExtensions: [taskListen] }),
    onerror: (error) => {
      process.stderr.write(`MCP stdio: ${error.message}\n`);
    },
  });
  const closeFromSdk = transport.onclose;
  transport.onclose = () => {
    closeFromSdk?.();
    resolveClosed();
  };

  /** Lets the SDK terminate active subscriptions before closing the transport. */
  function stop(): void {
    void handle.close().then(resolveClosed, rejectClosed);
  }

  /** Records a stream or lifecycle failure before closing SDK dispatch. */
  function fail(error: unknown): void {
    failure ??= asError(error);
    stop();
  }

  /** Converts the launcher abort into the same owned-transport shutdown path. */
  function abort(): void {
    fail(options.signal?.reason ?? new Error("MCP stdio lifecycle aborted"));
  }

  input.on("error", fail);
  output.on("error", fail);
  if (options.shutdown?.aborted) stop();
  else options.shutdown?.addEventListener("abort", stop, { once: true });
  if (options.signal?.aborted) abort();
  else options.signal?.addEventListener("abort", abort, { once: true });
  try {
    options.emitLifecycle?.("MCP stdio adapter ready", "mcp.server.ready");
    await closed;
    if (failure !== undefined) throw failure;
    options.emitLifecycle?.("MCP stdio adapter stopped", "mcp.server.stop");
  } finally {
    options.signal?.removeEventListener("abort", abort);
    options.shutdown?.removeEventListener("abort", stop);
    try {
      await handle.close();
    } finally {
      input.off("error", fail);
      output.off("error", fail);
      if (options.stdout === undefined) scope.stdoutOutsideToStderr = previousOutsidePolicy;
    }
  }
}

/** Normalizes thrown stream reasons for stderr and launcher error handling. */
function asError(
  /** Arbitrary stream or abort failure. */
  error: unknown,
): Error {
  return error instanceof Error ? error : new Error(String(error));
}
