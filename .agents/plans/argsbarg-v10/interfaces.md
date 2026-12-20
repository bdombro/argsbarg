<!-- Defines the native-first v10 architecture and consumer interface previews. -->
# v10 MCP architecture and API previews

**Current decision:** all consumer MCP access goes through Argsbarg. The SDK remains internal. The native examples below are retained as SDK reference sketches, **not v10 consumer APIs**. Their replacement Argsbarg interfaces are still to be designed and reviewed against the [capability checklist](sdk-capabilities.md). See [D8](design.md#current-authority-and-human-choices).

- [Decision and boundaries](#decision-and-boundaries) · [Managed server and raw HTTP](#managed-server-and-raw-http)
- [Registration and composition](#registration-and-composition) · [Subscriptions and extensions](#subscriptions-and-extensions)
- [Multi-round-trip input](#multi-round-trip-input) · [Native client and portable options](#native-client-and-portable-options)
- [Auth and framework adapters](#auth-and-framework-adapters) · [Wire Skills](#wire-skills) · [Tasks](#tasks)
- [v9 migration](#v9-migration)

## Decision and boundaries

**Current design boundary:** Argsbarg owns the consumer-facing tool declarations, client, and integration interfaces. Preserve the SDK's options and behavior through Argsbarg where possible; do not rebuild the protocol or hand consumers raw SDK objects. An internal SDK factory may still handle discovery probes, HTTP per-request instances, and pinned stdio lifetime. The old direct-use options below are superseded as consumer designs.

| Approach | Effort / risk (1 low, 10 high) | Decision |
| --- | --- | --- |
| SDK factory plus a small launcher | 4 / 5 | Superseded as a consumer interface. Internal lifecycle design remains relevant. |
| App wires SDK transport entries directly | 3 / 6 | Superseded by D8. App-owned routing through an Argsbarg interface is a distinct design question. |
| Adapt every SDK feature into a v9-style registry | 8 / 8 | Not selected. D8 requires an Argsbarg API, not a single registry or reimplementation of SDK contracts. |

| Owner | Owns | Does not own |
| --- | --- | --- |
| Argsbarg | Explicit MCP opt-in; managed CLI, mounts, bind and shutdown; manifest generation; expose public SDK options and extensions, including Tasks. | App jobs or access policy. No first-party Tasks implementation is selected; evaluate specific gaps separately. |
| SDK | Native server/client, negotiation, dispatch and typed results; HTTP/stdio framing; event filtering, correlation and subscription lifetime. | Job storage or application access decisions. |
| App | Explicit declarations through Argsbarg and handler policy; optional HTTP admission; reusable catalog or job state; execution, persistence, authorized task lookup and committed change publication. | Direct SDK setup, rebuilding the transport, or turning unrelated CLI declarations into tools. |

Argsbarg owns the SDK dependency graph. Prove that a packed consumer needs no SDK imports for runtime or types. Keep Node-only loaders, optional frameworks and opt-in auth code out of the default/client-only import path.

## Managed server and raw HTTP

Preview: one Argsbarg config type. Use the SDK's own factory and option types. Default mount `/mcp`; no default Argsbarg auth middleware or extra protocol validation. Follow SDK defaults wherever there is no product decision to override them. The documented modern client pins or negotiates `2026-07-28`; legacy remains outside the gate.

```ts
import type { McpHttpHandler, McpServerFactory } from "@modelcontextprotocol/server";
import type { ServeStdioOptions } from "@modelcontextprotocol/server/stdio";

type McpAppConfig = {
  create: McpServerFactory;
  http?: {
    path?: `/${string}`;
    createHandler?: (create: McpServerFactory) => McpHttpHandler;
  };
  stdio?: ServeStdioOptions;
};
```

Argsbarg calls `createMcpHandler(create)` or an explicit `http.createHandler` once per HTTP mount and owns that handler until shutdown. Pass stdio options as-is to `serveStdio`. Return a fresh server from `create`: HTTP may call it per exchange; stdio can discard a discovery probe before pinning another instance. Keep durable state outside the factory. Shutdown follows ownership and calls native close once, including on partial startup failure. A stdio-only launch opens no HTTP endpoint. External composition can run both transports without an Argsbarg restriction.

```ts
import { McpServer } from "@modelcontextprotocol/server";
import { argsbarg } from "argsbarg";
import { z } from "zod";

const create = () => {
  const server = new McpServer({ name: "hello", version: "1.0.0" });
  server.registerTool("greet", { inputSchema: z.object({ name: z.string() }) }, ({ name }) => ({
    content: [{ type: "text", text: `hello ${name}` }],
  }));
  return server;
};

await argsbarg({ key: "hello", description: "Greeting tools", version: "1.0.0", mcp: { create } }).run();
```

Use `hello serve mcp --stdio` or `hello serve mcp`. Keep manifest commands where useful. For non-default HTTP options, supply the whole native handler rather than copying options into a second type:

```ts
const mcp = {
  create,
  http: {
    path: "/tools/mcp",
    createHandler: (factory) => createMcpHandler(factory, { responseMode: "sse", keepAliveMs: 5000 }),
  },
  stdio: { transport }, // optional app-supplied native transport
} satisfies McpAppConfig;
```

An app-owned router instead mounts `createMcpHandler(create, options).fetch`, uses its real `notify`/`bus`, and closes the handler. For raw per-request inputs use `handler.fetch(request, { authInfo, parsedBody })` only when the app has verified auth and/or already parsed that same body. Omit unused inputs; never populate verified identity directly from an unverified header. SDK HTTP/stdio handle options, SSE modes, extensions and error hooks remain native.

## Registration and composition

**Accepted authoring direction (D9):** keep tools declarative through Argsbarg on HTTP and stdio. Use v9 examples to judge ergonomics, not to freeze config shape or runtime behavior. [E1e](research.md#e1e-guarded-declarations-alongside-native-tools) demonstrates a guarded callback seam; direct registration was a probe control, not a consumer feature.

Register tools, resources, URI templates, prompts and completions against `McpServer`. Retain the native registration handle for updates, disable/enable and removal; no second lookup map. Use the low-level `Server` when the app needs typed custom request/notification schemas or a result path the high-level helper cannot express. Do not mix high- and low-level handlers that claim the same method.

```ts
server.registerResource("summary", "reports://summary", { mimeType: "text/plain" }, (uri) => ({
  contents: [{ uri: uri.href, text: "3 rows" }],
}));
server.registerResource("report", new ResourceTemplate("reports://item/{id}", { list: undefined }), {},
  (uri, { id }) => ({ contents: [{ uri: uri.href, text: `report ${id}` }] }));
const prompt = server.registerPrompt("summary", { argsSchema: z.object({ id: z.string() }) }, ({ id }) => ({
  messages: [{ role: "user", content: { type: "text", text: `Summarize ${id}` } }],
}));
prompt.disable();
```

Use `completable(z.string(), ...)` in prompt args or the native template completion option. Pass Standard Schema, JSON Schema converters, native output schemas, annotations, `_meta` and cache hints directly. Validate tool inputs/ordinary outputs once at the layer that owns their schema. Native content/results, protocol errors and request context remain SDK values. Validate rich success, error and Tasks variants independently.

Stateless HTTP: update app-owned catalog data that every new factory reads; publish the change through the HTTP handler after it is visible to the next list. Mutating a prior HTTP exchange's registration handle is not a global update. Stdio: use the live connection instance's handle, with app-owned state supplying the next connection. Avoid mutating one instance's per-caller registrations into another caller's catalog.

Share app functions and schemas through ordinary imports. Register each operation explicitly through its Argsbarg surface. Do not compose child apps or merge servers, guards, or stores (D13). Old task handles have no continuity guarantee (D11).

## Subscriptions and extensions

```ts
const watch = await client.listen({
  toolsListChanged: true,
  promptsListChanged: true,
  resourcesListChanged: true,
  resourceSubscriptions: ["reports://summary"],
}, { signal });
try {
  // Use native notification handlers; honor watch.honoredFilter.
  await refresh();
} finally {
  await watch.close();
}
```

For HTTP notify via `handler.notify.toolsChanged()` / `resourceUpdated(uri)` or supply a native `ServerEventBus`; for stdio notify from the actual SDK server instance. `ClientOptions.listChanged` is the native auto-refresh path; explicit `listen` is available for raw filter/lifecycle control. Stopping observation does not stop app work. Log/progress callbacks and inline cancel target their own request; no extension subscription is required for them.

For a custom extension, define public schemas and use the SDK typed overloads:

```ts
const Params = z.object({ section: z.string() });
const Result = z.object({ rows: z.number() });
rawServer.setRequestHandler("reports/count", { params: Params, result: Result },
  ({ section }, context) => ({ rows: countVisibleRows(section, context) }));
const report = await client.request({ method: "reports/count", params: { section: "weekly" } }, Result);
```

Advertise the extension's native capability in the server options. For push, pass the same native `ListenExtension` in either serving entry: `validate` checks filter shape, `honor` returns the accepted subset, `accepts` matches events. Keep those hooks side-effect-free. Publish committed events with HTTP `handler.notify.extension(...)` or stdio `server.notification(...)`. No private imports or second subscription filter.

## Multi-round-trip input

```ts
// Native flow sketch: use the selected SDK's inputRequired helper/types.
if (!inputResponses) {
  return inputRequired({
    inputRequests: { reportName: inputRequired.elicit(formRequest) },
    requestState: sealedState,
  });
}
const answer = acceptedContent(inputResponses, "reportName", formRequest.requestedSchema);
// Authorize again, validate the answer and commit the effect only once.
```

Use `inputRequired.elicitUrl({ message, url })`, `inputRequired.createMessage(samplingParams)` and `inputRequired.listRoots()` in the same `inputRequests` map for the other native modes. Cover each supported original operation (`tools/call`, `prompts/get`, `resources/read`). Use `createRequestStateCodec` with an app-owned key for state the app needs to authenticate. The client can use the SDK driver with registered input handlers or set `inputRequired: { autoFulfill: false }` and pass `allowInputRequired: true` for manual continuations (`withInputRequired(Result)` for explicit response schemas). Declines and invalid/replayed responses cannot duplicate effects. Modern embedded input does not use a legacy reverse request channel; roots do not change process cwd.

## Native client and portable options

```ts
import { Client, StreamableHTTPClientTransport } from "@modelcontextprotocol/client";
import { StdioClientTransport } from "@modelcontextprotocol/client/stdio";

const client = new Client({ name: "reports-client", version: "1.0.0" }, {
  versionNegotiation: { mode: { pin: "2026-07-28" } },
});
const transport = new StreamableHTTPClientTransport(new URL("http://127.0.0.1:3000/mcp"));
// Alternative: new StdioClientTransport({ command: "reports", args: ["serve", "mcp", "--stdio"] })
try {
  await client.connect(transport);
  const { tools } = await client.listTools();
  console.log(tools.map(({ name }) => name));
  console.log(await client.readResource({ uri: "reports://summary" }));
} finally {
  await client.close();
}
```

Use `callTool`, `listPrompts`/`getPrompt`, `listResources`/`listResourceTemplates`/`readResource`, and `complete` without Argsbarg projection. Expose all SDK discovery/prior-state options, pagination controls, response cache/store options, request options, callbacks and native errors.

```ts
const clientOptions = {
  listMaxPages: 16,
  responseCacheStore: new InMemoryResponseCacheStore(),
  cachePartition: callerKey, // use verified authorization context if sharing a store
} satisfies ClientOptions;
const schema = fromJsonSchema(reportJsonSchema, validatorProvider);
```

Argsbarg adds no cache of its own; preserve SDK behavior and test partitioning/invalidation. Custom transports can use native framing/types or `InMemoryTransport` in tests. Use `fromJsonSchema`, validator subpaths, `preloadSchemas` and tracing options on their supported runtime conditions without changing the app config type. No mandatory OpenTelemetry exporter or framework dependency.

## Auth and framework adapters

```ts
http: {
  createHandler(factory) {
    const handler = createMcpHandler(factory);
    return {
      ...handler,
      async fetch(request, options) {
        const admission = await verifyRequest(request);
        if (admission instanceof Response) return admission;
        return handler.fetch(request, { ...options, authInfo: admission });
      },
    };
  },
}
```

Use the native Host/Origin checks, Bearer replies and token verifier, protected-resource metadata and `requireScopes` where needed. Keep REST policy unchanged. No mandatory OAuth, global verifier, duplicate allowlist, forwarded credentials, or hardening preset. Node mounts the same handler through `toNodeHandler(handler)`; Express, Fastify and Hono use their public adapters/middleware, with one example and test per adapter.

```ts
const transport = new StreamableHTTPClientTransport(url, {
  authProvider: appOAuthProvider,
  fetch: appFetch,
});
```

Use the same native transport interface for SDK OAuth discovery/code/refresh and client-credentials, JWT, cross-app grants, DPoP, fetch and logging middleware. Keep state/keys/tokens app-owned. Use local issuers and synthetic inputs for tests; actual host login is a separate claim.

## Wire Skills

```ts
const skills = await SkillsExtension.load(skillFiles, { pageSize: 10 });
function create() {
  const server = new McpServer({ name: "reports", version: "1.0.0" });
  skills.attach(server); // attach before SDK serving connects the instance
  return server;
}
const skillsClient = new SkillsClient(connectedClient);
const page = await skillsClient.list();
```

Use `SkillsExtension`/`SkillCatalog` and `memorySkillFiles` from `@modelcontextprotocol/server/ext/skills`, or `loadSkills`/`nodeSkillFiles` from its `/node` subpath. Use `SkillsClient` from `@modelcontextprotocol/client/ext/skills`. Compile and test memory and Node loader examples, paging and content verification. These are MCP wire resources; leave Argsbarg authoring skills, scaffolds and packaging separate.

## Tasks

Expose public SDK Tasks options and extensions through the proposed integration, without requiring an Argsbarg wrapper. The app owns jobs and access policy. [D7](design.md#current-authority-and-human-choices) excludes gap-filling from this plan, without ruling out a separately approved proposal. Do not make a working v9-style provider a prerequisite for the launcher. If native support has a gap, distinguish it from an Argsbarg passthrough failure and document the consumer impact.

The disposable probe asks whether an ordinary `McpServer.registerTool` and a tool returning a standard task handle can coexist as native registrations. It does not implement `tasks/*` or prove Tasks server support. Verify the [packed-consumer path](delivery-spec.md#first-packed-consumer-proof) for the capabilities actually adopted. The probe does not require support for returning both result kinds from one schema-backed tool. If push is in scope, prove the app's documented access policy with simultaneous clients rather than assuming SDK listen hooks get caller context.

One proposal for app wiring is to publish committed transitions to the native event surface instead of starting watchers from a listen filter. This is not an approved replacement for v9 `watch`. Whatever the SDK supports, explicit stop must release listen-owned resources and disconnect must release connection-owned resources without stopping the job. Verify accepted IDs at the installed client boundary, not just from server frames. Keep the specific missing-capability listen exception documented and tested separately.

## v9 migration

These are proposals, not approved removals or replacements. Resolve them before changing the corresponding consumer API. Non-MCP behavior stays in scope. D5's push guard change does not decide tool or polling policy migration; D7 governs any proposal to fill a spec gap.

| v9 pattern | Proposal for review |
| --- | --- |
| `tool()` / `mcp.tools` | Keep declarative authoring (D9). Compare v9 and proposed v10 examples; neither exact syntax nor a fixed catalog is required by this decision. |
| `mcp.guard` and HTTP middleware | Preserve correct authorization and caller isolation; prefer SDK behavior. Review consequential differences in config, guard composition, or HTTP denial responses before settling the API. Tasks follow-up policy remains separate. No framework push guard. |
| Keyed `children` and gateways | Remove keyed child apps across all surfaces (D13); no replacement composition or gateway API. Declare operations in one app, sharing ordinary modules, or run separate apps. |
| `mcp call` and one-shot `--relay` | Keep both (D12). Local calls target the app's own tool catalog and policy without a listener. Relay sends a single remote tool call with explicit headers only, with no remote-to-local fallback. |
| `mcp.tasks.watch` and `reference` | No first-party replacement mandated by D7. Expose supported SDK equivalents through Argsbarg. Document that v9-issued handles aren't guaranteed to work in v10 and that no drain is required (D11). |
| Fixed `/mcp`, one transport and launch arguments | Keep the concise managed launch and stdio manifests; allow explicit native router or transport composition. Keep help and imports free of bind/launch side effects. |
