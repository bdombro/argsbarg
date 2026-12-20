/*
Serves a synthetic file-backed job over the built Argsbarg stdio entry.
The test runner acts as a worker that survives the MCP process.
*/

import { readFileSync, writeFileSync } from "node:fs";
import { z } from "zod";
import type { McpTask } from "../src/index.ts";

/** Loads the same entry an installed Argsbarg app uses. */
const { argsbarg, McpTaskNotFoundError, tool }: typeof import("../src/index.ts") =
  await import(new URL("../dist/index.js", import.meta.url).href);

/** Shared snapshot path owned by this smoke test's temporary directory. */
const storePath = process.env.ARGSBARG_TASK_SMOKE_STORE ?? "";
if (storePath === "") throw new Error("Missing ARGSBARG_TASK_SMOKE_STORE");

/** Stable identity of the one job the fixture can enqueue. */
const taskId = "synthetic-mining-1";

/** Gets the one saved job, if the tool has committed it. */
function getTask(
  /** Public ID sent by the MCP client. */
  id: string,
): McpTask {
  if (id !== taskId) throw new McpTaskNotFoundError();
  try {
    return JSON.parse(readFileSync(storePath, "utf8")) as McpTask;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") throw new McpTaskNotFoundError();
    throw error;
  }
}

/** Minimal stdio app that persists a task across server processes. */
const app = argsbarg({
  commands: [],
  description: "Synthetic mining fixture",
  key: "mining-smoke",
  mcp: {
    tasks: {
      cancel: ({ taskId }) => {
        const task = getTask(taskId);
        if (task.status !== "working") return;
        writeFileSync(storePath, JSON.stringify({
          ...task,
          status: "cancelled",
          lastUpdatedAt: new Date().toISOString(),
        }));
      },
      get: ({ taskId }) => getTask(taskId),
      update: ({ taskId }) => { getTask(taskId); },
    },
    tools: [
      tool()({
        description: "Enqueue a disposable job that counts three synthetic rows.",
        handler: ({ mcp }) => {
          if (!mcp.tasks.available) return { tasksAvailable: false };
          const createdAt = new Date().toISOString();
          const queued: McpTask = {
            createdAt,
            lastUpdatedAt: createdAt,
            status: "working",
            taskId,
            ttlMs: null,
          };
          writeFileSync(storePath, JSON.stringify(queued), { flag: "wx" });
          return mcp.tasks.reference(queued);
        },
        inputSchema: z.strictObject({}),
        name: "start_synthetic_mining",
      }),
    ],
  },
  version: "1.0.0",
});

await app.run();
