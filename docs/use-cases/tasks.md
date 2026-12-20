# Durable MCP work

Use MCP Tasks when a report export needs to finish after the client disconnects.
Your app saves the job and runs it through its own worker. The client can
reconnect later and use the original task ID to read its status or result.
For work that can finish within the original request, a normal tool result
can be enough.

| Concern | Argsbarg | Your app |
| --- | --- | --- |
| Start work | Checks the request's Tasks capability and returns a task handle | Queues the job and commits its initial snapshot |
| Read or change state | Routes follow-up calls through the MCP guard and validates wire payloads | Checks access to that job, owns state and pending input, and handles cancellation |
| Push updates | Acknowledges accepted IDs and sends snapshots over the subscription | Watches committed changes and releases each observer on abort |
| Reconnect and restart | Routes fresh requests with the original ID | Keeps job state, results, execution, and expiry independent of the serving process when needed |

## Connect an existing job provider

Register `get`, `update`, and `cancel` under `mcp.tasks`. Check
`mcp.tasks.available` before enqueuing. This example assumes the app has a
`jobs` provider, an inline export function, and a guard that verifies the
caller and sets `locals.caller`.

```typescript
import { type McpAppConfig, tool } from "argsbarg";
import { z } from "zod";

const exportReport = tool<{ caller: Caller }>()({
  name: "export_report",
  description: "Export a report.",
  inputSchema: z.strictObject({ report: z.string() }),
  async handler({ inputs, locals, mcp, signal }) {
    if (!mcp.tasks.available) return exportInline(inputs, locals.caller, signal);
    const task = await jobs.enqueue(inputs, locals.caller);
    return mcp.tasks.reference(task);
  },
});

const mcp = {
  guard: requireCaller,
  tools: [exportReport],
  tasks: {
    get: ({ taskId, locals, signal }) => jobs.get(taskId, locals.caller, signal),
    update: ({ taskId, inputResponses, locals, signal }) =>
      jobs.update(taskId, inputResponses, locals.caller, signal),
    cancel: ({ taskId, locals, signal }) => jobs.cancel(taskId, locals.caller, signal),
  },
} satisfies McpAppConfig<{ caller: Caller }>;
```

Commit the job before returning a reference so the first authorized
`tasks/get` can find it. Pass the invocation's signal to work tied to that
request. Give the saved job its own lifetime, and check the new caller's
access to the job on every follow-up. Use an unguessable ID and throw
`McpTaskNotFoundError` for missing, expired, or inaccessible IDs.
[Tasks wire behavior](../mcp.md#tasks)

## Poll and reconnect

Run the API example with `example-api serve mcp`. From a client that declares
the Tasks capability, call `taskProbe` with `{ "label": "demo" }`. Use the
returned `taskId` in `tasks/get` to read the snapshot and, after completion,
the result. The sample's in-memory store keeps the job across client
disconnects while the process runs. Use persistent storage and a worker
whose lifecycle can outlast the server if your app needs restart recovery.
[API example](../../examples/api/README.md#try-task-updates)

Every snapshot includes `taskId`, `status`, `createdAt`, `lastUpdatedAt`, and
`ttlMs`. Use `null` for a task with no time-to-live limit. A `working` or
`cancelled` snapshot contains only common fields. An `input_required`
snapshot adds `inputRequests`, a `completed` snapshot adds `result`, and a
`failed` snapshot adds a JSON-RPC `error`.

Save the original tool result as `result` with `resultType: "complete"`,
`content`, and any `structuredContent` or `isError`. Validate that result against
the tool's output schema before storing it. Argsbarg checks the wire shape at
readback. A tool result with `isError: true` belongs in a `completed` snapshot.
Use `failed` for a JSON-RPC error from the original operation.

## Accept input and cancellation

In `update`, match each response to a currently outstanding, lifetime-unique
key in the same authorized mutation. `isMcpTaskInputResponse(response, request)`
checks the response variant. Validate submitted values against the stored
request schema as well. Ignore stale keys and keep terminal tasks closed.

Handle `tasks/cancel` as a cooperative request to your worker. The reply
acknowledges your provider's callback. Clients can poll for the outcome, since
the job may finish before it processes cancellation.

## Push committed status changes

Add a `watch` callback to authorize the task and return an async iterable of
committed snapshots. Argsbarg calls `get` and `watch` before acknowledging an
ID. Yield the current snapshot when the client needs immediate state, then
yield later committed changes. Release the observer when its signal aborts.
The job continues independently.
[API example provider](../../examples/api/src/app.ts)

Send `subscriptions/listen` with `params.notifications.taskIds` to receive
updates on a separate request. Check the acknowledged IDs before consuming
`notifications/tasks`. After reconnecting, use `tasks/get` to recover the
latest snapshot. [Task subscription wire behavior](../mcp.md#task-subscriptions)
