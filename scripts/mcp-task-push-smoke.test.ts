/*
Checks task push on the built Argsbarg CLI's two MCP transports. The raw
wire peer exposes the accepted subscription filter, correlation ID, and
the final messages sent when the server shuts down.
*/

import { Client, type McpSubscription, StreamableHTTPClientTransport } from "@modelcontextprotocol/client";
import { TasksClientExtension } from "@modelcontextprotocol/client/ext/tasks";
import assert from "node:assert/strict";
import { fork } from "node:child_process";
import { EventEmitter, on, once } from "node:events";
import { createServer } from "node:net";
import { createInterface } from "node:readline";
import { test } from "node:test";
import { setTimeout as delay } from "node:timers/promises";
import { fileURLToPath } from "node:url";

/** Modern revision used by both serving entries. */
const revision = "2026-07-28";

/** JSON-RPC notification metadata key linking each event to its listen request. */
const subscriptionId = "io.modelcontextprotocol/subscriptionId";

/** Exact Tasks client extension capability required to select task IDs. */
const taskCapabilities = { extensions: { "io.modelcontextprotocol/tasks": {} } };

/** Visible portions of the raw response and notification frames. */
interface Frame {
  /** Reply correlation ID. */
  readonly id?: number;
  /** Method on a server notification. */
  readonly method?: string;
  /** Notification data and metadata. */
  readonly params?: Record<string, unknown> & { _meta?: Record<string, unknown> };
  /** Success result returned by an ordinary request. */
  readonly result?: Record<string, unknown> & { _meta?: Record<string, unknown> };
  /** Error payload returned by a rejected request. */
  readonly error?: {
    /** JSON-RPC error code. */
    readonly code: number;
    /** Structured error data. */
    readonly data?: unknown;
  };
}

/** Worker event returned over IPC independently of the MCP wire. */
interface WorkerEvent {
  /** Worker control response, or asynchronous watcher cleanup. */
  readonly operation: string;
  /** Task associated with watcher cleanup. */
  readonly taskId?: string;
  /** Live subscriptions observed by the provider. */
  readonly watchers?: string[];
  /** Calls received by the provider's job cancellation callback. */
  readonly cancellations?: number;
}

/** Creates an ordinary modern MCP request frame with per-request capabilities. */
function request(
  /** Correlation ID expected on the response. */
  id: number,
  /** Method mirrored in HTTP routing headers. */
  method: string,
  /** Body parameters before the per-request MCP envelope. */
  params: Record<string, unknown>,
  /** Whether this client advertises Tasks. */
  advertiseTasks = true,
) {
  return {
    id,
    jsonrpc: "2.0",
    method,
    params: {
      ...params,
      _meta: {
        "io.modelcontextprotocol/protocolVersion": revision,
        "io.modelcontextprotocol/clientCapabilities": advertiseTasks ? { ...taskCapabilities, elicitation: { form: {} } } : {},
      },
    },
  };
}

/** Reserves an available loopback port to start the CLI's actual HTTP listener. */
async function availablePort(): Promise<number> {
  const probe = createServer().listen(0, "127.0.0.1");
  await once(probe, "listening");
  const address = probe.address();
  assert.ok(address && typeof address !== "string");
  await new Promise<void>((resolve, reject) => {
    probe.close((error) => error === undefined ? resolve() : reject(error));
  });
  return address.port;
}

/** Reads SSE messages across transport chunks and skips empty or heartbeat frames. */
async function* sseFrames(
  /** Successful listen response from the real HTTP listener. */
  response: Response,
): AsyncGenerator<Frame> {
  assert.ok(response.body);
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) return;
      buffer += decoder.decode(value, { stream: true });
      while (true) {
        const boundary = /\r?\n\r?\n/.exec(buffer);
        if (boundary === null) break;
        const event = buffer.slice(0, boundary.index);
        buffer = buffer.slice(boundary.index + boundary[0].length);
        const data = event.split(/\r?\n/).filter((line) => line.startsWith("data: "));
        if (data.length > 0) yield JSON.parse(data.map((line) => line.slice(6)).join("\n")) as Frame;
      }
    }
  } finally {
    reader.releaseLock();
  }
}

for (const transport of ["stdio", "http"] as const) {
  test(`built ${transport} delivers task states and drains watchers on unsubscribe and shutdown`, {
    timeout: 10_000,
  }, async (t) => {
    const port = transport === "http" ? await availablePort() : undefined;
    const child = fork(fileURLToPath(new URL("./mcp-task-push-smoke-fixture.ts", import.meta.url)), [
      "serve", "mcp",
      ...(port === undefined ? ["--stdio"] : ["--host", "127.0.0.1", "--port", String(port)]),
    ], {
      execArgv: [],
      env: {
        ...process.env,
        ARGSBARG_TASK_PUSH_SMOKE_TRANSPORT: transport,
        ARGSBARG_TASK_PUSH_SMOKE_CREDENTIAL: "alice-fixture-token",
      },
      stdio: ["pipe", "pipe", "pipe", "ipc"],
    });
    const exited = once(child, "exit");
    /** Stops live fixture I/O if the test times out. */
    const stop = (): void => {
      t.diagnostic(`Fixture timed out while ${phase}`);
      child.kill("SIGKILL");
    };
    t.signal.addEventListener("abort", stop, { once: true });
    assert.ok(child.stdin && child.stdout && child.stderr);
    let diagnostics = "";
    child.stderr.on("data", (chunk: Buffer) => { diagnostics += chunk.toString("utf8"); });
    const stdin = child.stdin;
    const lines = createInterface({ input: child.stdout });
    const stdioFrames = lines[Symbol.asyncIterator]();
    const workerEvents = on(child, "message", { close: ["exit"], signal: t.signal });
    const endpoint = new URL(`http://127.0.0.1:${port ?? 80}/mcp`);
    let streamAbort: AbortController | undefined;
    let stream: AsyncGenerator<Frame> | undefined;
    let phase = "waiting for startup";

    /** Reads the next stdout message, including any unexpected notification. */
    async function readStdio(): Promise<Frame> {
      const item = await stdioFrames.next();
      assert.equal(item.done, false, diagnostics || `Stdout ended while ${phase}`);
      return JSON.parse(item.value) as Frame;
    }

    /** Sends a modern HTTP MCP frame with the appropriate routing headers. */
    function sendHttp(frame: ReturnType<typeof request>, signal = t.signal): Promise<Response> {
      const name = "name" in frame.params ? frame.params.name
        : "taskId" in frame.params ? frame.params.taskId : undefined;
      return fetch(endpoint, {
        method: "POST",
        headers: {
          Accept: "application/json, text/event-stream",
          "Content-Type": "application/json",
          "Mcp-Method": frame.method,
          "MCP-Protocol-Version": revision,
          "x-fixture-credential": "alice-fixture-token",
          ...(typeof name === "string" ? { "Mcp-Name": name } : {}),
        },
        body: JSON.stringify(frame),
        signal,
      });
    }

    /** Exchanges one terminal JSON request on the current transport. */
    async function call(frame: ReturnType<typeof request>, status = 200): Promise<Frame> {
      let reply: Frame;
      if (transport === "http") {
        const response = await sendHttp(frame);
        assert.equal(response.status, status);
        assert.match(response.headers.get("content-type") ?? "", /^application\/json/);
        reply = await response.json() as Frame;
      } else {
        stdin.write(`${JSON.stringify(frame)}\n`);
        reply = await readStdio();
      }
      assert.equal(reply.id, frame.id);
      assert.equal(reply.method, undefined);
      return reply;
    }

    /** Receives one worker event without using the MCP request or its cancellation signal. */
    async function nextWorker(operation: string): Promise<WorkerEvent> {
      const item = await workerEvents.next();
      assert.equal(item.done, false, diagnostics);
      const [event] = item.value as [WorkerEvent];
      assert.equal(event.operation, operation);
      return event;
    }

    /** Opens the next subscription using the current transport. */
    async function subscribe(selection: ReturnType<typeof request>): Promise<void> {
      if (transport === "http") {
        streamAbort = new AbortController();
        const response = await sendHttp(selection, AbortSignal.any([t.signal, streamAbort.signal]));
        assert.equal(response.status, 200);
        assert.match(response.headers.get("content-type") ?? "", /^text\/event-stream/);
        stream = sseFrames(response);
      } else {
        stdin.write(`${JSON.stringify(selection)}\n`);
      }
    }

    /** Reads the next subscription frame without waiting for the stream to close. */
    async function nextNotification(): Promise<Frame> {
      if (stream === undefined) return readStdio();
      const item = await stream.next();
      assert.equal(item.done, false, `SSE ended while ${phase}`);
      return item.value;
    }

    /** Stops observing a job without sending a durable task cancellation. */
    async function unsubscribe(id: number): Promise<void> {
      if (transport === "http") {
        streamAbort?.abort();
        await stream?.return(undefined);
        stream = undefined;
      } else {
        stdin.write(`${JSON.stringify({
          jsonrpc: "2.0",
          method: "notifications/cancelled",
          params: { requestId: id },
        })}\n`);
      }
    }

    try {
      if (transport === "http") {
        while (true) {
          assert.equal(child.exitCode, null, diagnostics);
          const ready = await fetch(new URL("/health/readiness", endpoint), { signal: t.signal })
            .then(async (response) => {
              await response.body?.cancel();
              return response.ok;
            }, () => false);
          if (ready) break;
          await delay(20, undefined, { signal: t.signal });
        }
      }

      phase = "creating the job";
      let nextId = 1;
      const handle = (await call(request(nextId++, "tools/call", { name: "start_fixture_job", arguments: {} }))).result;
      assert.equal(handle?.resultType, "task");
      assert.equal(handle.taskId, "owned-job");
      const params = { notifications: { taskIds: [handle.taskId, "private-job"] } };

      for (const [method, requestParams] of [
        ["subscriptions/listen", params],
        ["tasks/get", { taskId: handle.taskId }],
        ["tasks/update", { taskId: handle.taskId, inputResponses: {} }],
        ["tasks/cancel", { taskId: handle.taskId }],
      ] as const) {
        phase = `rejecting ${method} without the Tasks capability`;
        const rejected = await call(request(nextId++, method, requestParams, false), 400);
        assert.equal(rejected.error?.code, -32_021);
        assert.deepEqual(rejected.error.data, { requiredCapabilities: taskCapabilities });
      }
      child.send("inspect");
      const beforeSubscription = await nextWorker("inspect");
      assert.deepEqual(beforeSubscription.watchers, []);
      assert.equal(beforeSubscription.cancellations, 0);

      phase = "opening the authorized subscription";
      const selection = request(nextId++, "subscriptions/listen", params);
      await subscribe(selection);

      const ack = await nextNotification();
      assert.equal(ack.method, "notifications/subscriptions/acknowledged");
      assert.equal(ack.params?._meta?.[subscriptionId], selection.id);
      assert.deepEqual(ack.params?.notifications, { taskIds: [handle.taskId] });

      phase = "reading the committed update";
      child.send("progress");
      const state = await nextWorker("progress");
      assert.deepEqual(state.watchers, [handle.taskId]);
      const progress = await nextNotification();
      assert.equal(progress.method, "notifications/tasks");
      assert.equal(progress.params?._meta?.[subscriptionId], selection.id);
      assert.equal(progress.params?.taskId, handle.taskId);
      assert.equal(progress.params?.status, "working");
      assert.equal(progress.params?.statusMessage, "indexed 40%");

      phase = "draining the watcher after unsubscribe";
      await unsubscribe(selection.id);
      assert.equal((await nextWorker("drained")).taskId, handle.taskId);

      phase = "polling the surviving job";
      const working = (await call(request(nextId++, "tasks/get", { taskId: handle.taskId }))).result;
      assert.equal(working?.status, "working");
      assert.equal(working.statusMessage, "indexed 40%");
      const { _meta: _progressMetadata, ...pushedProgress } = progress.params;
      const { _meta: _workingMetadata, resultType: _workingResultType, ...polledProgress } = working;
      assert.deepEqual(pushedProgress, polledProgress);

      phase = "starting the other jobs";
      const inputJob = "input-job";
      const failedJob = "failed-job";
      const cancelledJob = "cancelled-job";
      for (const taskId of [inputJob, failedJob, cancelledJob]) {
        const created = (await call(
          request(nextId++, "tools/call", { name: "start_fixture_job", arguments: { taskId } }),
        )).result;
        assert.equal(created?.resultType, "task");
        assert.equal(created.taskId, taskId);
      }

      phase = "subscribing to the original and new jobs";
      const taskIds = [handle.taskId, inputJob, failedJob, cancelledJob];
      const allJobs = request(nextId++, "subscriptions/listen", { notifications: { taskIds } });
      await subscribe(allJobs);
      const allJobsAck = await nextNotification();
      assert.equal(allJobsAck.method, "notifications/subscriptions/acknowledged");
      assert.equal(allJobsAck.params?._meta?.[subscriptionId], allJobs.id);
      assert.deepEqual(allJobsAck.params?.notifications, { taskIds });

      for (const { operation, status, taskId, details } of [
        {
          operation: "finish", status: "completed", taskId: handle.taskId,
          details: { result: { resultType: "complete", content: [], structuredContent: { rows: 3 } } },
        },
        {
          operation: "input_required", status: "input_required", taskId: inputJob,
          details: {
            inputRequests: {
              approval: {
                method: "elicitation/create",
                params: {
                  message: "Approve the index?",
                  requestedSchema: {
                    type: "object",
                    properties: { approved: { type: "boolean" } },
                    required: ["approved"],
                  },
                },
              },
            },
          },
        },
        {
          operation: "failed", status: "failed", taskId: failedJob,
          details: {
            statusMessage: "The worker could not finish indexing.",
            error: { code: -32_603, message: "Indexing failed", data: { phase: "index", rows: 1 } },
          },
        },
        {
          operation: "cancelled", status: "cancelled", taskId: cancelledJob,
          details: { statusMessage: "Cancelled by the fixture worker" },
        },
      ]) {
        phase = `receiving and polling the ${status} snapshot`;
        child.send({ operation, taskId });
        const committed = await nextWorker(operation);
        assert.equal(committed.taskId, taskId);
        assert.equal(committed.cancellations, 0);

        const pushed = await nextNotification();
        assert.equal(pushed.method, "notifications/tasks");
        assert.equal(pushed.id, undefined);
        assert.equal(pushed.params?._meta?.[subscriptionId], allJobs.id);
        assert.equal(pushed.params?.taskId, taskId);
        assert.equal(pushed.params.status, status);

        const polled = (await call(request(nextId++, "tasks/get", { taskId }))).result;
        assert.equal(polled?.resultType, "complete");
        const { _meta: _pushMetadata, ...pushedSnapshot } = pushed.params;
        const { _meta: _pollMetadata, resultType: _resultType, ...polledSnapshot } = polled;
        for (const [field, expected] of Object.entries(details)) {
          assert.deepEqual(pushedSnapshot[field], expected);
        }
        assert.deepEqual(pushedSnapshot, polledSnapshot);
      }

      phase = "draining the resubscribed watchers";
      await unsubscribe(allJobs.id);
      const drained = [];
      for (const _taskId of taskIds) drained.push((await nextWorker("drained")).taskId);
      assert.deepEqual(drained.sort(), [...taskIds].sort());

      if (transport === "http") {
        await t.test("the SDK client exposes accepted task IDs and delivers completion without polling", async () => {
          phase = "opening an official SDK client subscription";
          const tasks = new TasksClientExtension();
          const client = new Client({ name: "tasks-push-smoke", version: "1.0.0" }, {
            extensions: [tasks],
            versionNegotiation: { mode: { pin: revision } },
          });
          const methods: string[] = [];
          const sdkTransport = new StreamableHTTPClientTransport(endpoint, {
            requestInit: { headers: { "x-fixture-credential": "alice-fixture-token" } },
            /** Records outgoing operations so the smoke test can rule out a poll. */
            fetch(input, init) {
              const method = new Headers(init?.headers).get("Mcp-Method");
              if (method !== null) methods.push(method);
              return fetch(input, init);
            },
          });
          const notifications = new EventEmitter();
          client.fallbackNotificationHandler = async (notification) => {
            if (notification.method === "notifications/tasks") notifications.emit("task", notification.params);
          };

          let subscription: McpSubscription | undefined;
          const taskId = "sdk-client-job";
          try {
            await client.connect(sdkTransport, { signal: t.signal });
            const started = await tasks.callTool(
              { name: "start_fixture_job", arguments: { taskId } },
              { signal: t.signal },
            );
            assert.equal(started.kind, "task");
            assert.equal(started.task.taskId, taskId);
            subscription = await client.listen({ taskIds: [taskId, "private-job"] }, { signal: t.signal });
            assert.deepEqual(subscription.honoredFilter, { taskIds: [taskId] });

            phase = "receiving completion through the SDK client";
            const completion = once(notifications, "task", { signal: t.signal });
            child.send({ operation: "finish", taskId });
            const [pushed] = await completion as [Frame["params"]];
            assert.equal((await nextWorker("finish")).taskId, taskId);
            assert.equal(pushed?.taskId, taskId);
            assert.equal(pushed.status, "completed");
            assert.deepEqual(pushed.result, { resultType: "complete", content: [], structuredContent: { rows: 3 } });
            assert.ok(methods.includes("subscriptions/listen"));
            assert.equal(methods.includes("tasks/get"), false);
          } finally {
            await subscription?.close();
            await client.close();
          }
          assert.equal((await nextWorker("drained")).taskId, taskId);
        });
      }

      phase = "opening a subscription to a working job before shutdown";
      const shutdownJob = "shutdown-job";
      const started = (await call(request(nextId++, "tools/call", {
        name: "start_fixture_job", arguments: { taskId: shutdownJob },
      }))).result;
      assert.equal(started?.resultType, "task");
      assert.equal(started.taskId, shutdownJob);

      const shutdownListen = request(nextId++, "subscriptions/listen", { notifications: { taskIds: [shutdownJob] } });
      await subscribe(shutdownListen);
      const shutdownAck = await nextNotification();
      assert.equal(shutdownAck.method, "notifications/subscriptions/acknowledged");
      assert.equal(shutdownAck.params?._meta?.[subscriptionId], shutdownListen.id);
      child.send("inspect");
      assert.deepEqual((await nextWorker("inspect")).watchers, [shutdownJob]);

      phase = "receiving subscription cancellation after SIGTERM";
      assert.equal(child.kill("SIGTERM"), true);
      const cancelled = await nextNotification();
      assert.equal(cancelled.method, "notifications/cancelled");
      assert.equal(cancelled.params?.requestId, shutdownListen.id);
      assert.equal(cancelled.params._meta?.[subscriptionId], shutdownListen.id);

      phase = "receiving subscription completion after SIGTERM";
      const complete = await nextNotification();
      assert.equal(complete.id, shutdownListen.id);
      assert.equal(complete.result?.resultType, "complete");
      assert.equal(complete.result._meta?.[subscriptionId], shutdownListen.id);

      phase = "draining the watcher and closing the transport after shutdown";
      assert.equal((await nextWorker("drained")).taskId, shutdownJob);
      child.send("inspect");
      const shutdown = await nextWorker("inspect");
      assert.deepEqual(shutdown.watchers, []);
      assert.equal(shutdown.cancellations, 0);
      // The fixture's IPC handlers keep the child alive independently of the MCP transport.
      child.disconnect();
      assert.equal((await (stream ?? stdioFrames).next()).done, true, diagnostics);
      assert.deepEqual(await exited, [0, null], diagnostics);
    } finally {
      phase = "closing the fixture";
      streamAbort?.abort();
      await stream?.return(undefined);
      await workerEvents.return?.();
      lines.close();
      if (child.connected) child.disconnect();
      child.kill("SIGTERM");
      await exited;
      stdin.destroy();
      child.stdout.destroy();
      child.stderr.destroy();
      t.signal.removeEventListener("abort", stop);
      if (diagnostics !== "") t.diagnostic(diagnostics);
    }
  });
}
