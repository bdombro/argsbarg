# MCP

Declare tools with `tool()` and launch over stdio. You need Node 22.18.0 or later
and a client that supports MCP `2026-07-28`.

```bash
npm install argsbarg zod@^4
```

Save this app as `myapp.mjs`.

```javascript
import { argsbarg, tool } from "argsbarg";
import { z } from "zod";

const greet = tool()({
  name: "greet",
  description: "Greet someone.",
  inputSchema: z.strictObject({ name: z.string() }),
  outputSchema: z.strictObject({ message: z.string() }),
  handler: ({ inputs }) => ({ message: `hello ${inputs.name}` }),
});

const app = argsbarg({
  commands: [],
  description: "Greeting tools",
  key: "myapp",
  mcp: { tools: [greet] },
  version: "1.0.0",
});

await app.run();
```

```bash
node myapp.mjs serve mcp --stdio
```

Argsbarg ships the MCP TypeScript SDK server based on version 2.6.0 with patches
for task subscriptions. The packaged server handles protocol and transport on
both stdio and HTTP. Argsbarg runs your declarations with Zod inputs, guards,
hooks, and request-local context. The package also includes an optional patched
client archive that preserves accepted task IDs in the subscription returned by
`client.listen()`. [SDK patch and client setup](../vendor/mcp-sdk/README.md)

## Launch

Each app selects one MCP transport. The default is stdio. Use the absolute path
to the app in your client's configuration.

```json
{ "command": "node", "args": ["/path/to/myapp.mjs", "serve", "mcp", "--stdio"] }
```

Keep stdin open until the expected responses arrive. EOF cancels outstanding
requests. Reserve stdout for MCP frames.

For managed HTTP, set `mcp.transport: "http"` and run the following command.

```bash
node myapp.mjs serve mcp
```

Use the shared listener settings for the address and port. The default URL is
`http://127.0.0.1:3000/mcp`. [Listener settings](http-server.md#listener-settings)

MCP over HTTP accepts POST requests at `/mcp` and sends server-sent events (SSE)
on the POST response when streaming. Legacy HTTP+SSE clients open a separate
GET stream and receive `405 Method Not Allowed` at this endpoint. Configure
Streamable HTTP in the client.

Send `Content-Type: application/json`,
`MCP-Protocol-Version: 2026-07-28`, `Accept: application/json, text/event-stream`,
and `Mcp-Method` with the JSON-RPC method. A modern request carries its protocol
version and client capabilities in `params._meta` under
`io.modelcontextprotocol/protocolVersion` and
`io.modelcontextprotocol/clientCapabilities`.

| Method | Value of `Mcp-Name` |
| --- | --- |
| `tools/call` | Tool name |
| `resources/read` | Concrete resource URI |
| `prompts/get` | Prompt name |
| `tasks/get`, `tasks/update`, `tasks/cancel` | Task ID |
| `server/discover`, `tools/list`, `subscriptions/listen` | Omit the header |

Routing headers must match the request body. Set `mcp.http.allowedOrigins` to
the exact HTTP(S) origins you serve, such as `["https://app.example.com"]`. The
default rejects requests that send `Origin` with `403`. Requests without the
header still go through normal admission. Use `"*"` only when a trusted ingress
validates Origin and blocks direct access to Argsbarg.
[Hosted MCP security](security.md#hosted-mcp-over-http)

## Instructions and guides

Set `mcp.instructions` to a short string if the client needs usage guidance during discovery. Register longer guides by URI in `mcp.resources` when needed.

```typescript
mcp: {
  tools: [greet],
  instructions: "Read example://greetings/guide for greeting conventions.",
  resources: [{
    uri: "example://greetings/guide",
    name: "Greeting conventions",
    mimeType: "text/plain",
    read: async () => "Use the person's preferred name.",
  }],
}
```

A tool description can point to its guide URI. Clients can list fixed resources
with `resources/list` and read one with `resources/read` over either transport.
For tool-only clients, Argsbarg registers `mcp_resource_read` when you configure
resources. Call it with `{ "uri": "example://greetings/guide" }` and read
`structuredContent.text`.

Each resource requires an async `read` callback returning `Promise<string>`.
Both native and fallback reads use the same callback, with fresh locals, a
request cancellation signal, and the configured MCP guard and hooks. Your
callback loads the text on each read and controls access to the data.
[Bundled guide example](../examples/agent-plugin/README.md)

## Prompts and parameterized resources

Declare prompts at startup with `prompt()`. Clients list them with `prompts/list` and request their messages with `prompts/get`. The client decides how to present prompts to users.

```typescript
import { argsbarg, prompt } from "argsbarg";
import { z } from "zod";

const reviewProject = prompt()({
  name: "review_project",
  description: "Start a project review.",
  inputSchema: z.strictObject({
    project: z.string().min(1).describe("Project to review"),
  }),
  handler: ({ inputs }) => ({
    messages: [{
      role: "user",
      content: { type: "text", text: `Review the pending changes in ${inputs.project}.` },
    }],
  }),
});

const app = argsbarg({
  key: "project-review",
  description: "Project review prompts and guides",
  version: "1.0.0",
  commands: [],
  mcp: {
    tools: [],
    prompts: [reviewProject],
    resources: [{
      name: "Project guide",
      uri: "project://workspace/:projectId/guide",
      mimeType: "text/plain",
      read: async ({ params }) => `Review the latest changes for ${params.projectId}.`,
    }],
  },
});

await app.run();
```

A client can request `review_project` with `arguments: { project: "docs" }`.
MCP sends argument values as strings. Zod parses them before the callback runs.
Prompt invocations apply the configured MCP guard and hooks with fresh
request-local context.

Use `:param` for a resource path segment. Clients discover the example above as
`project://workspace/{projectId}/guide` through `resources/templates/list`. They
can read `project://workspace/docs/guide` with `resources/read` or
`mcp_resource_read`. The callback receives the concrete `uri` and the decoded
value `"docs"` in `params.projectId`. An exact registration takes precedence
over a matching template.

The prompt and resource catalogs are fixed at startup. Handlers and readers can
fetch current app data on every invocation. [Workspace example](../examples/api/README.md)

## Guards and caller seeds

`mcp.guard` controls access to MCP operations. A tool's `guard` can add a check
for that tool. An HTTP app can use its own verification functions to set a
caller in middleware and check what that caller is allowed to do in the guards.

```typescript
import { type McpAppConfig, tool } from "argsbarg";
import { z } from "zod";

const protectedMcp = {
  transport: "http",
  guard: requireMcpCaller,
  http: {
    middleware: async (_request, { headers }) => {
      const caller = await verifyBearer(headers.get("Authorization"));
      return caller
        ? { kind: "next", locals: { caller } }
        : {
            kind: "respond",
            response: new Response(null, { status: 401 }),
          };
    },
  },
  tools: [
    tool<{ caller: Caller }>()({
      name: "generate_report",
      description: "Generate a report.",
      guard: requireReportScope,
      inputSchema: z.strictObject({ report: z.string() }),
      handler: ({ inputs, locals }) => generateReport(inputs, locals.caller),
    }),
  ],
} satisfies McpAppConfig<{ caller: Caller }>;
```

`tool.guard: { mode: "override", run }` replaces the surface guard for the tool.
`tool.guard: "public"` skips the surface guard for the tool. HTTP middleware
still applies to both tools and discovery requests, including `server/discover`
and `tools/list`. Use middleware to restrict access to discovery and listing.

`mcp.http.middleware` receives the native `Request` before the body is read,
along with `method`, optional `name`, and a case-insensitive header-only
`NameView`. Return `{ kind: "respond", response }` to finish the HTTP request
or `{ kind: "next", locals }` to pass verified caller data to the invocation.
Other return values produce a server error.

Argsbarg merges middleware locals with fresh framework locals. A guard denial
with HTTP status, header, or bearer-challenge metadata can end a tool request
before the progress stream opens. Other tool denials are reported through MCP.

Stdio and local `mcp call` start with fresh framework locals and expose the
process environment. Verify any local credentials in a guard and add the
verified caller there. HTTP `tools/call`, stdio, and local `mcp call` all run
the same configured MCP and tool guards.

## Results

Tool declarations return ordinary values or throw `AppError`. Discovery schemas
come from Zod. For native content such as an image or resource link, set
`resultMode: "mcp"` and return a `McpToolResult` from the Argsbarg type export.
The declared output schema then describes the result's `structuredContent`.

Clients can request per-call progress on either transport by supplying
`params._meta.progressToken`. Call `locals.reportProgress?.(progress, total, message)`
from the handler to emit `notifications/progress`. On HTTP, the response starts
SSE when the first progress notification is sent and ends with the original
call's terminal reply. A call that completes without progress returns JSON.
Closing the response stream aborts that invocation. Task notifications arrive
on their own `subscriptions/listen` request.

Concurrent calls overlap by default in the shared dispatcher. Caller, locals, captured output, progress, and cancellation stay request-local. `process.chdir` is forbidden during overlapping MCP work.

## Tasks

HTTP and stdio apps can opt into Tasks with app-owned `get`, `update`, and
`cancel` callbacks under `mcp.tasks`. Your app owns the job and its state. A
tool checks `ctx.mcp.tasks.available` before creating a job and returns a flat
`resultType: "task"` handle through `ctx.mcp.tasks.reference(task)`. Return the
reference from the invocation that made it. [Provider example](use-cases/tasks.md)

Clients declare Tasks on each request by including
`"extensions": { "io.modelcontextprotocol/tasks": {} }` in their client
capabilities. A tool can run inline when `available` is false or throw
`McpTasksRequiredError` to require Tasks before creating work. A tool that
requires Tasks, a task follow-up, or a subscription selecting task IDs returns
JSON-RPC `-32021` with the message `Missing required client capability` if the
client omitted the capability. The error includes
`data.requiredCapabilities.extensions["io.modelcontextprotocol/tasks"] = {}`.
HTTP task follow-ups and listens with this error return status `400`.

The MCP surface guard and app hooks run for `tasks/get`, `tasks/update`, and
`tasks/cancel`. Provider callbacks get fresh request-local `locals`, `signal`,
`protocolVersion`, and immutable `clientCapabilities`. Use
`McpTaskNotFoundError` for unknown, expired, or inaccessible IDs. The response
code is `-32602`. Unexpected provider failures return `-32603`.

`tasks/update` and `tasks/cancel` acknowledge success with an empty
`resultType: "complete"` reply. Use `tasks/get` to read the current snapshot,
including after reconnecting with the same task ID. A successful cancellation
request acknowledges the provider callback. The job's state reflects the
outcome of cancellation.

### Task subscriptions

Supply `mcp.tasks.watch` to enable task updates over either transport. Clients
send a separate `subscriptions/listen` with
`params.notifications: { taskIds: ["job-42"] }`. For each requested ID, Argsbarg
runs the MCP surface guard and invocation hooks, reads the current snapshot
with `get`, and opens the app's `watch`. The provider checks access to the task
before returning its async iterable of committed snapshots.

`notifications/subscriptions/acknowledged` lists the accepted IDs in
`params.notifications.taskIds`. A task-only listen that accepts no IDs receives
an empty acknowledgment and a complete reply. For accepted IDs, later
`notifications/tasks` messages carry the snapshots.

Close the HTTP stream or send `notifications/cancelled` with the listen request
ID on stdio to stop observation. A watcher must stop waiting for snapshots when
its `signal` aborts. On orderly shutdown, the server sends active subscriptions
`notifications/cancelled` followed by a final `resultType: "complete"` reply
before closing the connection. The app controls the job's lifetime and clients
can use `tasks/get` to recover state after reconnecting.
[App-owned watchers](use-cases/tasks.md#push-committed-status-changes)

With the patched TypeScript SDK client, install `TasksClientExtension` on your
`Client` and call `await client.listen({ taskIds: [taskId] })`. Read the accepted
IDs from the returned subscription's `honoredFilter.taskIds` and handle
`notifications/tasks` with the client's notification handler. Call
`subscription.close()` when you're done observing.
[Patched client installation](../vendor/mcp-sdk/README.md#use-the-patched-client)

## Upgrade to v10

- Use Node 22.18.0 or later and connect with an MCP `2026-07-28` client. Clients
  using the `2025-11-25` initialize handshake need a modern connection path.
- Add `mcp.transport: "http"` to HTTP apps. If you also ship a local plugin, use
  a separate app declaration for stdio. Keep `mcp.http` on the HTTP app.
  [Launch](#launch)
- Replace resource declarations using `text: "Guide text"` with
  `read: async () => "Guide text"`. [Resource readers](#instructions-and-guides)
- V9-issued task IDs are outside v10's compatibility guarantees.
- Replace keyed `children` mounts with explicit CLI groups, tools, routes, and
  methods. Preserve intended prefixes and attach each declaration's policy.
  [Migrating keyed child apps](use-cases/child-apps.md)

## Local mirror and relay

```bash
printf '%s\n' '{"name":"Ada"}' | myapp mcp call greet
printf '%s\n' '{"name":"Ada"}' | myapp mcp call greet --relay https://service.example/mcp
```

The relay sends one `tools/call` request with protocol metadata and routing
headers. It reads the terminal JSON-RPC reply from JSON or SSE and returns that
result. The destination applies its own admission and guards. Supply any
credentials explicitly with `--header`.
[Local mirrors and relays](cli-program.md#local-mirrors-and-relays)

## Packaging

`mcp bundle` packages a stdio app with launch arguments `serve mcp --stdio`. Bundle, Claude plugin, and Cursor plugin manifests use the same runtime path.

See the client-specific launch instructions when configuring an agent host.
Host compatibility depends on its supported MCP revision and features.
[Harness configuration](mcp/harness/README.md)
