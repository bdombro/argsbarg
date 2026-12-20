/*
Checks that the SDK stdio client can follow a job after the built
Argsbarg server exits and a replacement process opens the same store.
*/

import { Client } from "@modelcontextprotocol/client";
import { TasksClientExtension } from "@modelcontextprotocol/client/ext/tasks";
import { StdioClientTransport } from "@modelcontextprotocol/client/stdio";
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import type { McpTask } from "../src/index.ts";

/** Connects a test client to a new built Argsbarg server process. */
async function open(
  /** Snapshot that outlives each fixture launch. */
  storePath: string,
  /** Stops the check if the test times out. */
  signal: AbortSignal,
  /** Whether to advertise the Tasks extension. */
  tasks?: TasksClientExtension,
): Promise<Client> {
  const client = new Client({ name: "tasks-smoke", version: "1.0.0" }, {
    extensions: tasks === undefined ? [] : [tasks],
    versionNegotiation: { mode: { pin: "2026-07-28" } },
  });
  const transport = new StdioClientTransport({
    command: process.execPath,
    args: [fileURLToPath(new URL("./mcp-tasks-smoke-fixture.ts", import.meta.url)), "serve", "mcp", "--stdio"],
    env: { ARGSBARG_TASK_SMOKE_STORE: storePath },
  });
  try {
    await client.connect(transport, { signal });
    return client;
  } catch (error) {
    await client.close();
    throw error;
  }
}

test("built stdio can poll the original job after the server process exits", { timeout: 8_000 }, async (t) => {
  const directory = await mkdtemp(join(tmpdir(), "argsbarg-tasks-smoke-"));
  const storePath = join(directory, "job.json");
  const call = { name: "start_synthetic_mining", arguments: {} };
  try {
    const ordinary = await open(storePath, t.signal);
    try {
      assert.deepEqual((await ordinary.callTool(call)).structuredContent, { tasksAvailable: false });
      await assert.rejects(readFile(storePath), { code: "ENOENT" });
    } finally {
      await ordinary.close();
    }

    const tasks = new TasksClientExtension();
    const first = await open(storePath, t.signal, tasks);
    let taskId: string;
    try {
      const outcome = await tasks.callTool(call);
      assert.equal(outcome.kind, "task");
      if (outcome.kind !== "task") throw new Error("The tool did not return a task handle");
      taskId = outcome.task.taskId;
      assert.equal((await tasks.get(taskId)).status, "working");
    } finally {
      await first.close();
    }

    const working = JSON.parse(await readFile(storePath, "utf8")) as McpTask;
    assert.equal(working.status, "working");
    assert.equal(working.taskId, taskId);
    await writeFile(storePath, JSON.stringify({
      ...working,
      status: "completed",
      lastUpdatedAt: new Date().toISOString(),
      result: { resultType: "complete", content: [], structuredContent: { rows: 3 } },
    }));

    const resumed = new TasksClientExtension();
    const second = await open(storePath, t.signal, resumed);
    try {
      const final = await resumed.get(taskId);
      assert.equal(final.taskId, taskId);
      assert.equal(final.status, "completed");
      if (final.status !== "completed") throw new Error("The saved job is unfinished");
      assert.deepEqual(final.result.structuredContent, { rows: 3 });
    } finally {
      await second.close();
    }
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});
