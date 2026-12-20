# MCP

Declare tools with `tool()` and launch over stdio with a client that supports MCP `2026-07-28`.

```typescript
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

The official SDK handles negotiation, discovery, and the stdio connection. Argsbarg runs the selected declaration with its Zod inputs, guards, hooks, and request-local context.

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
    text: "Use the person's preferred name.",
  }],
}
```

A tool description can point to the URI for its relevant guide. SDK stdio clients can list guides with `resources/list` and read one with `resources/read`. For tool-only clients, Argsbarg registers `mcp_resource_read` when at least one resource exists. Call it with `{ "uri": "example://greetings/guide" }` and read `structuredContent.text`. Both reads use the same registered content and the configured MCP surface guard. Guide metadata and server instructions are visible during discovery and listing as applicable.

URIs identify app-supplied strings. Argsbarg reads them by exact match, rejects duplicate registrations, and never opens a file from a request URI. Apps can bundle text or load it before declaration. See the [shipped agent-plugin example](../examples/agent-plugin/README.md) for a bundled guide.

## Guards and caller seeds

`mcp.guard` is the MCP surface policy. A tool `guard` supplements it:

```typescript
const protectedMcp = {
  guard: requireMcpCaller,
  http: {
    middleware: async (request, { method, name, headers }) => {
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
      guard: requireReportScope,
      inputSchema: z.strictObject({ report: z.string() }),
      handler: ({ inputs, locals }) => generateReport(inputs, locals.caller),
    }),
  ],
} satisfies McpAppConfig<{ caller: Caller }>;
```

`tool.guard: { mode: "override", run }` replaces only `mcp.guard`; `tool.guard: "public"` removes only that default. Neither bypasses HTTP middleware. Guards do not run for `server/discover` or `tools/list`; configured HTTP middleware does run for those `/mcp` requests as mount policy.

`mcp.http.middleware` is the one transport admission callback. Before consuming the body, it receives the native `Request`, `Mcp-Method`, optional `Mcp-Name`, and a case-insensitive header-only `NameView`. Return `{ kind: "respond", response }` to finish the HTTP request, or `{ kind: "next", locals }` to seed fresh request-local verified locals. Other return values are treated as internal server errors. The middleware object is not passed to guards or handlers, and app middleware cannot replace framework progress behavior.

The HTTP adapter merges framework locals with middleware locals, keeps the exact linked request signal, and passes the seed into normal guarded dispatch. Middleware may establish a verified caller, but `mcp.guard` still decides whether it is sufficient. A guard denial with HTTP status/header or bearer-challenge metadata completes before progress SSE starts and is returned as an HTTP denial; other denials remain native MCP tool errors.

There are deliberately no stdio or local seed callbacks:

- stdio constructs fresh framework locals and exposes only process-local `env`;
- local `mcp call` does the same;
- `mcp.guard` or a tool guard must verify local credentials and add the caller;
- protected declarations cannot synthesize a caller from the other transport or make it an optional handler precondition.

The MCP guard/tool plan runs identically for HTTP `tools/call`, stdio, and local `mcp call`. Relays perform no local plan; the destination server performs its own middleware, guards, and denial encoding. A relay never falls back locally.

## Launch

The v10 plugin MVP accepts `2026-07-28` over SDK stdio. Clients using the
`2025-11-25` initialize handshake need a modern connection path. Keep stdin open
until expected responses arrive. EOF cancels outstanding requests.

Existing MCP HTTP consumers can keep the v9-compatible shared-listener path.
Use the same explicit MCP declaration and run:

```bash
myapp serve mcp
```

HTTP MCP is exactly `/mcp`. Send `MCP-Protocol-Version: 2026-07-28`,
`Accept: application/json, text/event-stream`, and `Mcp-Method` on each POST.
`Mcp-Name` carries `params.name` for `tools/call` and the public `params.taskId`
for `tasks/get`, `tasks/update`, and `tasks/cancel`. Routing headers must match
the body. MCP over HTTP uses the same [Origin policy as REST](http-server.md#wire):
set `mcp.http.allowedOrigins` to a list of exact HTTP(S) origins
(for example `["https://app.example.com"]`), or to `"*"` to skip Argsbarg's
check. The default rejects supplied origins with an actionable `403`; requests
without `Origin` still go through middleware and guards. Use `"*"` for a conforming
deployment only when a trusted ingress validates Origin and direct access is
blocked. Stdio writes protocol data only to stdout. One process selects one MCP
transport.

Client configuration:

```json
{ "command": "myapp", "args": ["serve", "mcp", "--stdio"] }
```

## Results

Tool declarations return ordinary values or errors through `AppError`. Discovery schemas come from Zod. For native content such as an image or resource link, set `resultMode: "mcp"` and return a `McpToolResult` from the Argsbarg type export. The declared output schema then describes the result’s `structuredContent`. Stdio progress is opt-in per request and stops when the call settles or is cancelled.

Concurrent calls overlap by default in the shared dispatcher. Caller, locals, captured output, progress, and cancellation stay request-local. `process.chdir` is forbidden during overlapping MCP work.

## Tasks

The retained HTTP path supports the v9-style `mcp.tasks` provider. SDK stdio in the plugin MVP serves ordinary tools and resources. Apps providing Tasks over the HTTP path own the queue, worker, store, and scheduler.

```typescript
const mcp = {
  tools: [exportReport],
  tasks: {
    get: ({ taskId, locals, signal }) =>
      jobs.get(taskId, locals.caller, signal),
    update: ({ taskId, inputResponses, locals, signal }) =>
      jobs.update(taskId, inputResponses, locals.caller, signal),
    cancel: ({ taskId, locals, signal }) =>
      jobs.cancel(taskId, locals.caller, signal),
  },
};
```

An MCP tool handler receives `ctx.mcp.tasks`:

```typescript
handler: async ({ inputs, locals, signal, mcp }) => {
  if (!mcp.tasks.available) return exportInline(inputs, locals.caller, signal);
  const task = await jobs.enqueue(inputs, locals.caller);
  return mcp.tasks.reference(task);
};
```

`available` is true only when the app registered a provider and the current client
declared `io.modelcontextprotocol/tasks`. A tool that has no inline path may throw
`McpTasksRequiredError` before creating work; a client missing the capability gets
JSON-RPC `-32021`. Return `reference` only from the invocation that created it.
It emits a flat `resultType: "task"` handle without state-specific payloads.
Argsbarg routes `tasks/get`, `tasks/update`, and
`tasks/cancel`, applies the MCP surface guard and app hooks to every follow-up, and
passes fresh request-local `locals`, `signal`, `protocolVersion`, and immutable
`clientCapabilities` to the provider. Throw `McpTaskNotFoundError` for missing,
expired, or inaccessible tasks (`-32602`). Unexpected provider failures return
`-32603`. The provider owns authorization, state, pending input, results, cancellation,
persistence, and expiry.

Task snapshots are `working`, `input_required`, `completed`, `failed`, or `cancelled`.
They require `taskId`, `createdAt`, `lastUpdatedAt`, and `ttlMs`; completed tasks add a
`result`, failed tasks add a JSON-RPC `error`, and input-required tasks add
`inputRequests`. `update` and `cancel` acknowledge with an empty complete result.
Polling follow-ups do not emit inline progress. Providers can opt into task
status push with `watch`. Clients that declare `io.modelcontextprotocol/tasks`
can send `subscriptions/listen` with `notifications: { taskIds: [taskId] }`
over HTTP SSE. Use `Mcp-Method: subscriptions/listen` and omit
`Mcp-Name`. The acknowledgment lists only authorized IDs that the server
agreed to watch; subsequent `notifications/tasks` carry detailed snapshots and
the subscription ID. Progress during a job can be shown through snapshot
fields such as `statusMessage`; these are not `notifications/progress` frames.

After subscribing, including after reconnect, call `tasks/get` to catch changes
that happened before the watch opened. Do not overwrite a newer snapshot with
an older one (`lastUpdatedAt`). Closing the SSE stream stops observation. Use `tasks/cancel` to cancel the durable job. Whether completion starts
another agent turn depends on the host.
See [Durable MCP work](use-cases/tasks.md) for the ownership and storage split.

## Migrate keyed apps

Apps with the old `children` option must register declarations directly. Move CLI groups
to ordinary commands and set any intended tool, route, or method prefixes explicitly.
See the [migration guide](use-cases/child-apps.md) for credential and policy migration.

## Local mirror and relay

```bash
printf '%s\n' '{"name":"Ada"}' | myapp mcp call greet
printf '%s\n' '{"name":"Ada"}' | myapp mcp call greet --relay https://service.example/mcp
```

The relay performs exactly one `tools/call` request with protocol metadata and framework-owned routing headers. It reads the terminal JSON-RPC reply from JSON or SSE, skipping streamed notifications, and does not poll tasks. It never discovers tools, forwards ambient credentials, or falls back locally.

## Packaging

`mcp bundle` packages the same executable, with stdio launch arguments `serve mcp --stdio`. Bundle, Claude plugin, and Cursor plugin manifests therefore use the same runtime path.

OAuth and external issuers are not supplied by this middleware API. Apps own token verification, metadata, challenge policy, sign-in flows, and upstream authorization; those integrations remain unverified by local fixtures. Real host compatibility is also unverified; the [harness notes](mcp/harness/README.md) are configuration guidance, not guarantees.
