/*
Runs a built Argsbarg app with an app-owned job store. The smoke test acts
as the worker over IPC so it can commit snapshots independently of MCP requests.
*/

import assert from "node:assert/strict";
import { EventEmitter, on } from "node:events";
import { pathToFileURL } from "node:url";
import { z } from "zod";
import type { Locals, McpTask, McpTaskOperationContext } from "../src/index.ts";

/** Selects the compiled local entry or the entry from a clean installation. */
const installedEntry = process.env.ARGSBARG_TASK_PUSH_SMOKE_ENTRY;
/** Loads the package entry used by an installed app. */
const { allow, argsbarg, McpTaskNotFoundError, tool }: typeof import("../src/index.ts") =
  await import((installedEntry === undefined
    ? new URL("../dist/index.js", import.meta.url)
    : pathToFileURL(installedEntry)).href);

/** Selects the app configuration used by the CLI serving entry point. */
const transport = process.env.ARGSBARG_TASK_PUSH_SMOKE_TRANSPORT === "http" ? "http" : "stdio";

/** App-owned ID used when the MCP tool is called without a task ID. */
const ownedId = "owned-job";

/** Initial job state shared by both owners. */
const initial = {
  createdAt: "2026-12-20T09:00:00Z",
  lastUpdatedAt: "2026-12-20T09:00:00Z",
  status: "working",
  ttlMs: null,
} as const;

/** One store entry carries its owner and latest committed state. */
interface Job {
  /** App principal authorized to read or observe this job. */
  readonly owner: string;
  /** Latest committed state. */
  readonly snapshot: McpTask;
}

/** Worker command for advancing one job that the tool created. */
interface JobTransition {
  /** State to commit, using `finish` for completion. */
  readonly operation: "input_required" | "finish" | "failed" | "cancelled";
  /** App-owned ID returned by the tool. */
  readonly taskId: string;
}

/** Includes a real private job owned by another caller before the test starts. */
const jobs = new Map<string, Job>([["private-job", {
  owner: "bob",
  snapshot: { ...initial, taskId: "private-job" },
}]]);

/** Emits committed snapshots independently of the transport. */
const committed = new EventEmitter();

/** Tracks live watcher IDs so the test can verify that the iterator drains. */
const watchers = new Set<string>();

/** Counts provider cancellations separately from watcher cleanup. */
let cancellations = 0;

/** Enforces the same task access policy for polling and push. */
function getTask(
  /** Current operation context with locals authorized by the fixture guard. */
  { taskId, locals }: McpTaskOperationContext<Locals>,
): McpTask {
  const job = jobs.get(taskId);
  if (job === undefined || !("caller" in locals) || job.owner !== locals.caller) throw new McpTaskNotFoundError();
  return job.snapshot;
}

/** Advances a job without using the MCP subscription's signal. */
function commit(
  /** New snapshot for a job the fixture already owns. */
  snapshot: McpTask,
): void {
  const job = jobs.get(snapshot.taskId);
  assert.ok(job);
  assert.ok(job.snapshot.status === "working" || job.snapshot.status === "input_required");
  jobs.set(snapshot.taskId, { ...job, snapshot });
  committed.emit(snapshot.taskId, snapshot);
}

/** Applies a worker command and reports the watcher state after the commit. */
function receiveWorkerCommand(
  /** A command for the default job or a transition for a specific job. */
  message: "progress" | "finish" | "inspect" | JobTransition,
): void {
  const operation = typeof message === "string" ? message : message.operation;
  const taskId = typeof message === "string" ? ownedId : message.taskId;
  if (typeof message !== "string") assert.equal(jobs.get(taskId)?.owner, "alice");
  const updated = { ...initial, taskId, lastUpdatedAt: "2026-12-20T09:01:00Z" };
  switch (operation) {
    case "progress":
      commit({ ...initial, taskId: "private-job", statusMessage: "private update" });
      commit({ ...initial, taskId, statusMessage: "indexed 40%" });
      break;
    case "input_required":
      commit({
        ...updated,
        status: "input_required",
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
      });
      break;
    case "finish":
      commit({
        ...updated,
        status: "completed",
        result: { resultType: "complete", content: [], structuredContent: { rows: 3 } },
      });
      break;
    case "failed":
      commit({
        ...updated,
        status: "failed",
        statusMessage: "The worker could not finish indexing.",
        error: { code: -32_603, message: "Indexing failed", data: { phase: "index", rows: 1 } },
      });
      break;
    case "cancelled":
      commit({ ...updated, status: "cancelled", statusMessage: "Cancelled by the fixture worker" });
      break;
    case "inspect":
      break;
  }
  process.send?.({
    operation,
    ...(typeof message === "string" ? {} : { taskId }),
    cancellations,
    watchers: [...watchers],
  });
}

process.on("message", receiveWorkerCommand);

/** Minimal CLI app with independent HTTP and stdio caller verification. */
const app = argsbarg({
  commands: [],
  description: "Task push smoke fixture",
  key: "task-push-smoke",
  mcp: {
    transport,
    guard: ({ headers, env }) => {
      const credential = headers?.get("x-fixture-credential") ?? env?.get("ARGSBARG_TASK_PUSH_SMOKE_CREDENTIAL");
      return credential === "alice-fixture-token" ? allow({ caller: "alice" }) : false;
    },
    tasks: {
      cancel: (context) => {
        getTask(context);
        cancellations++;
      },
      get: getTask,
      update: (context) => { getTask(context); },
      watch: (context) => {
        getTask(context);
        const updates = on(committed, context.taskId, { signal: context.signal }) as AsyncIterable<[McpTask]>;
        watchers.add(context.taskId);
        /** Unregisters once the stream stops pulling committed snapshots. */
        async function* observe() {
          try {
            for await (const [snapshot] of updates) yield snapshot;
          } finally {
            watchers.delete(context.taskId);
            process.send?.({ operation: "drained", taskId: context.taskId });
          }
        }
        return observe();
      },
    },
    tools: [
      tool<Locals>()({
        description: "Create a job that the fixture worker will finish.",
        /** Creates a job for the authenticated caller and returns its task handle. */
        handler: ({ inputs, locals, mcp }) => {
          assert.ok("caller" in locals && locals.caller === "alice");
          const taskId = inputs.taskId ?? ownedId;
          assert.ok(!jobs.has(taskId));
          const snapshot = { ...initial, taskId };
          jobs.set(taskId, { owner: locals.caller, snapshot });
          return mcp.tasks.reference(snapshot);
        },
        inputSchema: z.strictObject({
          /** Allows each fixture job to be started and observed independently. */
          taskId: z.string().min(1).optional(),
        }),
        name: "start_fixture_job",
      }),
    ],
  },
  version: "1.0.0",
});

await app.run();
