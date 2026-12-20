<!-- Inventory of consumer-facing SDK features and the v10 release checklist. -->
# Modern MCP SDK coverage

See [E1 coverage ownership](../../epics/E1__argsbarg_v10/README.md#coverage-ownership) for each row's plan. Earlier prereleases cover subsets; record proof here only for the variants exercised.

Source inventory: [SDK source `7b9b883`](https://github.com/modelcontextprotocol/typescript-sdk/tree/7b9b8834192ef135aa3441192c13cb35b92a961d/packages), the exact listen preview used for feasibility. This is a source inventory, not the shipping SDK pin. Compare against the actual installed package exports and modern wire registry before freezing the checklist. The published `2.4.0` and preview share a version label but have different listen support. Argsbarg baseline: released v9.3.0. See the [API previews](#interface-previews) and [release evidence rules](#release-evidence).

**Scope:** all consumer-facing modern client and server capabilities: protocol operations, public SDK configuration and extension hooks, schema/types, transports and public adapters. Preserve upstream optionality and negotiation. Each row needs an Argsbarg consumer route; direct SDK imports and calls do not count (D8). SDK code pointers and older native-use notes below describe upstream mechanisms, not an accepted consumer API. Legacy-only paths are inventoried, not part of the implementation target. Private imports, conditional build shims, repository examples and migration tooling are not MCP capabilities.

**Status:** ⬜ unverified in v10 · ❓ upstream support not established for one or more variants · 🔄 in progress · ✅ all applicable variants passed their [named installed-consumer tests](capability-tests.md) · ➖ outside the modern implementation target. Update each row with its receipt as tests pass. The v9 column describes baseline behavior, not v10 progress. Separate client and server proof is required wherever both are named. The checklist does not decide publication.

## Server and shared protocol

| ID / status | Capability and SDK code | Argsbarg v9 | v10 exposure and evidence |
| --- | --- | --- | --- |
| S01 🔄 | Modern discovery, identities, instructions, revisions, metadata and capabilities: [`Server`][server], [modern codec][era], [`registerCapabilities`][server] | Fixed discovery/revision and tool catalog via [dispatcher][dispatch] and [protocol decoder][v9protocol]. | Use SDK negotiation/metadata; discovery with and without a prior probe, advertised features match installed handlers. [P1 receipt](../../epics/E1__argsbarg_v10/plans/P1__plugin_mvp/verification.md): SDK 2.6.0 discovery, instructions and capabilities worked on packed modern stdio. SDK HTTP and the broader discovery variants remain open. |
| S02 🔄 | Tool registration, discovery and call; schemas, annotations, metadata and registration handles: [`McpServer.registerTool`][mcp] | [Argsbarg tool builder][tool] with Zod; fixed registry. | Native registration in the served instance. Exercise listing, schemas, metadata, dispatch and native results on both transports. [P1 receipt](../../epics/E1__argsbarg_v10/plans/P1__plugin_mvp/verification.md): explicit static tools, Zod input handling, annotations, and SDK stdio list/call passed. SDK HTTP and mutable registration are tracked separately. |
| S03 🔄 | Native tool values, structured content, error results, rich content blocks and projection: [`projectCallToolResult`][server], [result families][results] | [Own encoding][dispatch] and native Tasks result path. | Verify adopted public result families without a second envelope or loss of discriminators. A single declaration returning both result kinds is not required unless the SDK supports it or it is separately agreed. [P1 receipt](../../epics/E1__argsbarg_v10/plans/P1__plugin_mvp/verification.md): ordinary output and tool failures passed on SDK stdio, and the stdio suite exercised rich image content and invocation cancellation. Broader result families and SDK HTTP are still open. |
| S04 🔄 | Resource listing, reading, metadata and contents: [`registerResource`][mcp] | No resource methods in [dispatcher][dispatch]. | Native static resources; prove expected URI and text/binary result through the served mount. [P1 receipt](../../epics/E1__argsbarg_v10/plans/P1__plugin_mvp/verification.md): text and MIME metadata matched native and tool-only reads on the installed stdio server. Binary resource contents and SDK HTTP remain open. |
| S05 ⬜ | Resource templates, listing, dynamic variables and reads: [`ResourceTemplate`][mcp] | No native resource templates. | Native registration; test URI expansion, listing and resolution. |
| S06 ⬜ | Prompts, argument schemas, list/get and messages: [`registerPrompt`][mcp] | No prompt methods in [dispatcher][dispatch]. | Native prompt registration; test discovery, validated arguments and response. |
| S07 ⬜ | Completion for prompts and resource templates: [`completable`][complete], [`ResourceTemplate.completeCallback`][mcp] | Not exposed. | Native completions; test each reference family and invalid input. |
| S08 ⬜ | Live register/update/enable/disable/remove and list-changed notifications: [registration handles][mcp], [notifier][bus] | Fixed [registry][tool]; not live. | Return/retain native handles. Test all three catalog types; notification and effective dispatch agree. |
| S09 ⬜ | `subscriptions/listen`, subset ack, catalog events, and URI-scoped resource updates: [listen router][listen], [bus][bus] | [Tasks-oriented subscriptions][v9push]; no equivalent public core notifier. | Native filter/ack/events, stop and reconnect. Verify catalog event families, resource filter and correlated teardown on HTTP and stdio. |
| S10 ⬜ | Native notifications for logs, progress and cancellation: [`Server`][server], [`Protocol`][protocol], [modern metadata][modern-types] | Request-local [progress][v9http] and [stdio cancellation][v9stdio]; [app logs][logs] are separate. | Preserve native metadata, correlation and filters; exercise request progress, context log level, cancellation and neighboring-request isolation. |
| S11 ⬜ | Multi-round-trip input, form/URL elicitation, embedded sampling/roots and request-state codec: [input builders/readers][input], [request-state codec][state-codec] | [Tasks pending input][v9tasks], but not general tool continuation. | Native helper/options and original result shape; verify all supported input modes, state round-trip and app-controlled side effects. No reverse wire channel on the modern revision. |
| S12 ⬜ | Public generic request/notification registration and removal, custom schemas and request context: [`Protocol`][protocol] | Fixed [dispatch][dispatch]; no low-level SDK instance. | Give apps the real `Server`/`Protocol` registration surface; test a typed extension method plus a notification without hand-editing the router. |
| S13 ⬜ | Server extensions/capability flags, requirements, custom result branches and public listen extension hooks: [`ServerOptions`][server], [`ListenExtension`][bus] | First-party Tasks integration only. | Let apps configure native extension hooks; test both regular and listen paths distinctly. Do not promise internal `core-internal` imports. |
| S14 ⬜ | Server cache hints and per-resource cache policy: [`ServerOptions`][server], [registration][mcp] | Fixed cache policy in [protocol][v9protocol]. | Forward native hints and qualifiers; verify configurable headers/metadata without caching private responses by default through Argsbarg. |
| S15 ⬜ | Modern HTTP `createMcpHandler`, per-request transport, request classification and body limits: [handler][http], [server exports][server-index] | [Fixed HTTP mount][v9http], shared listener. | Native handler/factory, request options, response modes, limits, SSE keepalive, lifecycle and raw `Request`/`Response`. Provide an independent mount example and check each modern response mode. |
| S16 🔄 | Modern stdio serving, raw transport, injected streams/transport, configurable subscriptions, close: [stdio entry][stdio], [public subpath][stdio-index] | [Argsbarg stdio engine][v9stdio]. | Pass through public options and transport ownership. Test process stdio, injected transport, EOF, close and resource cleanup. [P1 receipt](../../epics/E1__argsbarg_v10/plans/P1__plugin_mvp/verification.md): real process stdio, injected streams, EOF cancellation and output failure passed. Public transport options and subscription settings remain open. |
| S17 ⬜ | Host and Origin validation, Bearer challenge/token verifier, OAuth protected-resource metadata and scope challenges: [server exports][server-index] | [Own Origin gate][origin], app middleware, no SDK auth helpers. | Allow native app-owned HTTP admission without a mandatory verifier, framework guard, OAuth provider or preset. Verify representative allow/deny and metadata paths. |
| S18 ⬜ | Node web bridge and Express/Fastify/Hono adapters, including framework-native middleware: [adapter sources][middleware] | Own shared HTTP listener; no native SDK mounts. | Design and prove Argsbarg entry points for supported Node/Express/Fastify/Hono mounting without pulling all web frameworks into the default app. |
| S19 ⬜ | Modern JSON-RPC/error/codecs, metadata/types, URI templates, framing, transport types and in-memory transport: [core][core], [curated exports][public] | [Custom protocol types/codec][v9protocol]. | Use or expose SDK types/helpers unchanged. Inventory real packed exports and type-check native transport, schema and error examples. |
| S20 ⬜ | Standard Schema/JSON Schema, runtime converters, Ajv/Cloudflare providers and schema preloading: [server][server-index], [client][client-index], [validator modules][validators] | [Zod-only declarations][schemas]. | Leave SDK-compatible schemas/providers reachable; retain a Zod convenience only if it does not narrow native support. Exercise packaging on applicable runtime conditions. |
| S21 ⬜ | Request/notification options, cancellation, timeouts, instrumentation and OpenTelemetry: [`ProtocolOptions`][protocol], [server/client exports][client-index] | Own [logs][logs], inline cancellation. | Forward SDK runtime options, trace context and lifecycle callbacks without forcing instrumentation. Verify distinct incoming/outgoing operations and no instrumentation required for minimal use. |
| S22 ⬜ | Skills extension: server catalog, memory/Node files, paging, resource serving, capability/schema exports: [server][skills-server], [Node][skills-node], [core][skills-core] | Argsbarg authorship/distribution skills are not the SDK wire extension. | Native extension with raw options; verify discovery and a local list/read example. |

## Client

The only v9 remote MCP consumer is [the one-shot `mcp call --relay`][relay]; it reads the terminal tool reply without discovery or subscriptions. It is not a general client. A v10 native client route must not be limited by what the v9 CLI can print.

| ID / status | Capability and SDK code | Argsbarg v9 | v10 exposure and evidence |
| --- | --- | --- | --- |
| CL01 ⬜ | Client construction, modern discovery/version negotiation, server info/capability introspection and close: [`Client`][client], [negotiation modes][negotiation] | None; relay sends the fixed profile. | Keep native client type and options. Exercise explicit modern pin, auto probe with the chosen defaults, raw capabilities and lifecycle. |
| CL02 ⬜ | Streamable HTTP client, custom fetch, request options and transport lifecycle: [client transport][client-http] | Own one-shot relay fetch. | Raw `StreamableHTTPClientTransport`; exercise native request/fetch customization, auth challenge options and per-request abort/SSE completion. Legacy session/resumption variants are L02. |
| CL03 ⬜ | Stdio client, subprocess transport, stderr, explicit environment and parameters: [client stdio subpath][client-stdio] | No client-side stdio transport. | Raw transport with opt-in launch. Verify local fixture; no real host required. |
| CL04 ⬜ | List/call tools, pagination, ordinary/native result parsing, output validation and request options: [`listTools`/`callTool`][client] | Relay supports one declared call only. | Native non-CLI client; verify pagination, schemas, arguments and raw results. |
| CL05 ⬜ | List/get prompts and native messages: [`listPrompts`/`getPrompt`][client] | Not exposed. | Raw client call and paging example. |
| CL06 ⬜ | List/read resources, list templates, pagination and native contents: [`Client`][client] | Not exposed. | Raw calls; verify static and templated fixtures. |
| CL07 ⬜ | Completion calls: [`complete`][client] | Not exposed. | Native client; verify answers for prompt and template references. |
| CL08 ⬜ | Modern listen, automatic list-change handlers, subscription messages/ack/filter and close: [`listen`, `listChanged`][client] | No client subscription API. | Do not reduce native API to a CLI relay. Verify core event families and stop. Tasks-specific parsed ack is tracked separately (T03). |
| CL09 ⬜ | Raw callbacks, request/notification APIs, progress, cancellation/timeout and fallback handlers: [`Client`][client], [`Protocol`][protocol] | Relay skips notifications. | Native context/payloads/options; test a custom extension, progress before terminal response, and cancellation on the matching request only. |
| CL10 ⬜ | Modern multi-round-trip client driver and manual mode, form/URL input: [`inputRequired` option][client], [`withInputRequired`][client-index] | Not exposed. | Native callbacks/request options; demonstrate both modes with local fixtures and no automatic rerun that duplicates effects. |
| CL11 ⬜ | Response cache options/store, modes, partitioning and invalidation: [client options][client], [cache implementation][cache] | No cache. | Native opt-in store and options; test appropriate hits and invalidation per supported operation/scope. |
| CL12 ⬜ | OAuth discovery, code exchange, PKCE flow, registration, refresh, scope and typed errors: [client auth exports][client-index] | No SDK OAuth client. | Document native `OAuthClientProvider`/transport setup; app owns credentials/storage. Verify against a local test issuer, not a required real account. |
| CL13 ⬜ | Client credentials, private-key JWT and cross-app access grants: [auth extension exports][client-index] | Not exposed. | Native providers and grants available on the client route; verify public methods with local fixtures. |
| CL14 ⬜ | DPoP, OAuth middleware, logging middleware and request customization: [client middleware/DPoP exports][client-index] | Not exposed. | Native SDK helpers remain separately usable and composable. Verify a local request/response exercise without live credentials. |
| CL15 ⬜ | Client Skills list/read and verification: [SkillsClient][skills-client] | Not exposed. | Native extension and types; exercise catalog and content verification. |
| CL16 ⬜ | Sampling and roots as embedded MRTR input payloads: [input builders/readers][input], [client MRTR options][client], [modern registry][era] | Not exposed. | Use the modern driver and app-provided callbacks; verify each variant without coupling Argsbarg to host cwd or a model service. Legacy reverse requests are L01. |

## Tasks and legacy boundary

Tasks rows distinguish public SDK features to verify from missing upstream behavior to document (D6/D7). A known gap in the preview is not a finding that release is blocked.

| ID / status | Capability and SDK code | Argsbarg v9 | v10 exposure and evidence |
| --- | --- | --- | --- |
| T01 ❓ | Native shape for handle, poll, input update and cancel: [schema/result references][modern-types], [SDK PR for Tasks polling](https://github.com/modelcontextprotocol/typescript-sdk/pull/2782) (separate source, not a shipped feature at the inventory pin) | [App-owned provider][v9tasks], both transports. | [E1d](research.md#e1d-mixed-native-tool-registrations) proves a narrow mixed-registration path, not Tasks server support or a candidate pass. Expose what is public in the adopted SDK; disposition missing behavior under D7. |
| T02 ❓ | Tasks push acceptance, working/terminal snapshots and watcher lifecycle: [preview extension seam][listen], [stdio entry][stdio] | [Existing v9 push][v9push]. | E1b delivered fixture events. The tested `honor` wiring left a watcher active per provider on stdio; HTTP cleaned up. If push is in scope, prove stop, cleanup and readback without copying the tested wiring or changing D5. |
| T03 ⬜ | Tasks client path, extension fields in acknowledgments and events: [`Client.listen`][client], [extension preview][bus] | No Tasks client. | Preserve raw extension access through a supported client/transport path; prove the Tasks client can observe the needed fields, or explicitly record the selected SDK's parsed-ack limitation while proving a native raw path. Do not mark missing fields verified based on server wire frames. |
| T04 ⬜ | Exact missing-capability listen outcome: [listen router][listen], [Tasks clause ledger](tasks-conformance.md#candidate-evidence-ledger) | Has the Tasks-specific check in [dispatch][dispatch]. | Measure and document D5's narrow error deviation, not a spec pass. Keep other capability checks. A capability audit is not permission to change that decision. |
| L01 ➖ | Legacy `initialize`, `ping`, `logging/setLevel`, resource subscribe/unsubscribe, reverse requests (sampling/elicitation/roots) and legacy notifications: [era registry][era], [client methods][client] | Fixed modern profile. | Legacy-only wire methods, not modern substitutes. Embedded MRTR payloads and native modern context controls stay in scope. |
| L02 ➖ | HTTP+SSE legacy transport, legacy sessionful/stateless Streamable HTTP serving, legacy stdio fallback and older resumable event-store variants: [legacy package][legacy], [HTTP fallback][http], [web transport][legacy-stream], [Node wrapper][node-stream], [client SSE export][client-index] | Not exposed. | Catalog supported pin's modes. Modern SSE and modern HTTP request options remain required; do not advertise a v10 legacy profile. |
| L03 ➖ | Legacy Express authorization server/provider, DCR/token/revocation serving: [legacy auth source][legacy-auth] | Not exposed. | Not a v10 authorization-server deliverable. This does not exclude modern resource-server auth or client OAuth. |
| L04 ➖ | Codemod, internal package/private export paths (including `core/internal`), and platform build shims: [package tree][packages] | Not an app-facing MCP capability. | Do not wrap or stabilize these internals. Public APIs re-exported from them are covered under their public entry points. |

### Package and wire cross-check

| Published source entry | Checklist home |
| --- | --- |
| [`@modelcontextprotocol/server`][server-manifest] | S01–S21 for root; S16 `/stdio`; S20 `/validators/ajv` and `/validators/cf-worker`; S22 `/ext/skills` and `/ext/skills/node`; L02 legacy-only transport variants; L04 `/_shims`. |
| [`@modelcontextprotocol/client`][client-manifest] | CL01–CL16 for root; CL03 `/stdio`; CL15 `/ext/skills`; S19–S21 shared types and validator subpaths; L01–L02 legacy methods/transports; L04 `/_shims`. |
| [`@modelcontextprotocol/core`][core-manifest] | S19 root; S22 `/ext/skills`; L04 `/internal` and direct private-package consumer imports. |
| [`@modelcontextprotocol/node`][node-entry], [`express`][express-entry], [`fastify`][fastify-entry], [`hono`][hono-entry] | S18 modern adapter path(s), S17 middleware, L02 old transport mode. Verify behavioral variants rather than treating one framework test as four. |
| [Modern request registry][era] | Discovery S01/CL01; tools S02–S03/CL04; prompts S06/CL05; resources and templates S04–S05/CL06; completions S07/CL07; listen S08–S09/CL08. |
| [Modern notification registry][era] | Progress, log/message and cancellation S10/CL09; three catalog changes, resource update and acknowledgment S08–S09/CL08. The Tasks extension family isn't in this core registry; see T01–T04. |

## Interface previews

See the [architecture decision, API previews and migration patterns](interfaces.md). The launcher passes the same SDK factory to both serving entries. Most SDK rows introduce documented native usage, not new Argsbarg methods.

## Release evidence

1. Pin exact package manifests/exports and registry; reconcile each public modern operation, option, adapter and extension group to a row. Split groups when variants need independent checks. Record exclusions and removed/replaced v9 behaviors with migration notes; `blocked` and `not implemented` cannot close a required row.
2. Put an Argsbarg export/config pointer, runnable example and exact candidate evidence on each row. Capture declared versus actual capabilities and SDK defaults. Don't count merely importing a symbol, directly calling the SDK, or observing an SDK-only fixture as feature evidence.
3. Use a short vertical slice first, then SDK feature families in parallel where boundaries are independent, Tasks and its lifecycle, and a packed-consumer pass. New launch/config examples and strategic abstractions need before/after interface previews. Update the [existing security guide](../../../docs/security.md), document Argsbarg imports, lifecycle and migration, and verify examples. No host wake-up, full spec, or legacy coverage claim from these tests.

The [delivery table](delivery-spec.md#delivery-order-and-boundaries) assigns every required ID to a slice, and the [test matrix](capability-tests.md) defines the runtime/transport variants and observable proof. Record results here rather than copying statuses into those plans.

[packages]: https://github.com/modelcontextprotocol/typescript-sdk/tree/7b9b8834192ef135aa3441192c13cb35b92a961d/packages
[server-index]: https://github.com/modelcontextprotocol/typescript-sdk/blob/7b9b8834192ef135aa3441192c13cb35b92a961d/packages/server/src/index.ts
[server]: https://github.com/modelcontextprotocol/typescript-sdk/blob/7b9b8834192ef135aa3441192c13cb35b92a961d/packages/server/src/server/server.ts
[mcp]: https://github.com/modelcontextprotocol/typescript-sdk/blob/7b9b8834192ef135aa3441192c13cb35b92a961d/packages/server/src/server/mcp.ts
[complete]: https://github.com/modelcontextprotocol/typescript-sdk/blob/7b9b8834192ef135aa3441192c13cb35b92a961d/packages/server/src/server/completable.ts
[bus]: https://github.com/modelcontextprotocol/typescript-sdk/blob/7b9b8834192ef135aa3441192c13cb35b92a961d/packages/server/src/server/serverEventBus.ts
[listen]: https://github.com/modelcontextprotocol/typescript-sdk/blob/7b9b8834192ef135aa3441192c13cb35b92a961d/packages/server/src/server/listenRouter.ts
[http]: https://github.com/modelcontextprotocol/typescript-sdk/blob/7b9b8834192ef135aa3441192c13cb35b92a961d/packages/server/src/server/createMcpHandler.ts
[stdio]: https://github.com/modelcontextprotocol/typescript-sdk/blob/7b9b8834192ef135aa3441192c13cb35b92a961d/packages/server/src/server/serveStdio.ts
[stdio-index]: https://github.com/modelcontextprotocol/typescript-sdk/blob/7b9b8834192ef135aa3441192c13cb35b92a961d/packages/server/src/stdio.ts
[middleware]: https://github.com/modelcontextprotocol/typescript-sdk/tree/7b9b8834192ef135aa3441192c13cb35b92a961d/packages/middleware
[state-codec]: https://github.com/modelcontextprotocol/typescript-sdk/blob/7b9b8834192ef135aa3441192c13cb35b92a961d/packages/server/src/server/requestStateCodec.ts
[input]: https://github.com/modelcontextprotocol/typescript-sdk/blob/7b9b8834192ef135aa3441192c13cb35b92a961d/packages/core-internal/src/shared/inputRequired.ts
[core]: https://github.com/modelcontextprotocol/typescript-sdk/blob/7b9b8834192ef135aa3441192c13cb35b92a961d/packages/core/src/index.ts
[public]: https://github.com/modelcontextprotocol/typescript-sdk/blob/7b9b8834192ef135aa3441192c13cb35b92a961d/packages/core-internal/src/exports/public/index.ts
[protocol]: https://github.com/modelcontextprotocol/typescript-sdk/blob/7b9b8834192ef135aa3441192c13cb35b92a961d/packages/core-internal/src/shared/protocol.ts
[era]: https://github.com/modelcontextprotocol/typescript-sdk/blob/7b9b8834192ef135aa3441192c13cb35b92a961d/packages/core-internal/src/wire/rev2026-07-28/registry.ts
[modern-types]: https://github.com/modelcontextprotocol/typescript-sdk/blob/7b9b8834192ef135aa3441192c13cb35b92a961d/packages/core-internal/src/types/spec.types.2026-07-28.ts
[results]: https://github.com/modelcontextprotocol/typescript-sdk/blob/7b9b8834192ef135aa3441192c13cb35b92a961d/packages/core-internal/src/wire/resultFamilies.ts
[validators]: https://github.com/modelcontextprotocol/typescript-sdk/tree/7b9b8834192ef135aa3441192c13cb35b92a961d/packages/server/src/validators
[skills-server]: https://github.com/modelcontextprotocol/typescript-sdk/blob/7b9b8834192ef135aa3441192c13cb35b92a961d/packages/server/src/ext/skills/index.ts
[skills-node]: https://github.com/modelcontextprotocol/typescript-sdk/blob/7b9b8834192ef135aa3441192c13cb35b92a961d/packages/server/src/ext/skills/node.ts
[skills-core]: https://github.com/modelcontextprotocol/typescript-sdk/blob/7b9b8834192ef135aa3441192c13cb35b92a961d/packages/core/src/ext/skills/index.ts
[skills-client]: https://github.com/modelcontextprotocol/typescript-sdk/blob/7b9b8834192ef135aa3441192c13cb35b92a961d/packages/client/src/ext/skills/skillsClient.ts
[client-index]: https://github.com/modelcontextprotocol/typescript-sdk/blob/7b9b8834192ef135aa3441192c13cb35b92a961d/packages/client/src/index.ts
[client]: https://github.com/modelcontextprotocol/typescript-sdk/blob/7b9b8834192ef135aa3441192c13cb35b92a961d/packages/client/src/client/client.ts
[negotiation]: https://github.com/modelcontextprotocol/typescript-sdk/blob/7b9b8834192ef135aa3441192c13cb35b92a961d/packages/client/src/client/versionNegotiation.ts
[client-http]: https://github.com/modelcontextprotocol/typescript-sdk/blob/7b9b8834192ef135aa3441192c13cb35b92a961d/packages/client/src/client/streamableHttp.ts
[client-stdio]: https://github.com/modelcontextprotocol/typescript-sdk/blob/7b9b8834192ef135aa3441192c13cb35b92a961d/packages/client/src/stdio.ts
[cache]: https://github.com/modelcontextprotocol/typescript-sdk/blob/7b9b8834192ef135aa3441192c13cb35b92a961d/packages/client/src/client/responseCache.ts
[legacy]: https://github.com/modelcontextprotocol/typescript-sdk/blob/7b9b8834192ef135aa3441192c13cb35b92a961d/packages/server-legacy/package.json
[legacy-auth]: https://github.com/modelcontextprotocol/typescript-sdk/tree/7b9b8834192ef135aa3441192c13cb35b92a961d/packages/server-legacy/src/auth
[legacy-stream]: https://github.com/modelcontextprotocol/typescript-sdk/blob/7b9b8834192ef135aa3441192c13cb35b92a961d/packages/server/src/server/streamableHttp.ts
[node-stream]: https://github.com/modelcontextprotocol/typescript-sdk/blob/7b9b8834192ef135aa3441192c13cb35b92a961d/packages/middleware/node/src/streamableHttp.ts
[server-manifest]: https://github.com/modelcontextprotocol/typescript-sdk/blob/7b9b8834192ef135aa3441192c13cb35b92a961d/packages/server/package.json
[client-manifest]: https://github.com/modelcontextprotocol/typescript-sdk/blob/7b9b8834192ef135aa3441192c13cb35b92a961d/packages/client/package.json
[core-manifest]: https://github.com/modelcontextprotocol/typescript-sdk/blob/7b9b8834192ef135aa3441192c13cb35b92a961d/packages/core/package.json
[node-entry]: https://github.com/modelcontextprotocol/typescript-sdk/blob/7b9b8834192ef135aa3441192c13cb35b92a961d/packages/middleware/node/src/index.ts
[express-entry]: https://github.com/modelcontextprotocol/typescript-sdk/blob/7b9b8834192ef135aa3441192c13cb35b92a961d/packages/middleware/express/src/index.ts
[fastify-entry]: https://github.com/modelcontextprotocol/typescript-sdk/blob/7b9b8834192ef135aa3441192c13cb35b92a961d/packages/middleware/fastify/src/index.ts
[hono-entry]: https://github.com/modelcontextprotocol/typescript-sdk/blob/7b9b8834192ef135aa3441192c13cb35b92a961d/packages/middleware/hono/src/index.ts
[dispatch]: ../../../src/mcp/dispatcher.ts
[v9protocol]: ../../../src/mcp/protocol.ts
[tool]: ../../../src/mcp/registry.ts
[v9http]: ../../../src/mcp/http.ts
[v9stdio]: ../../../src/mcp/stdio.ts
[v9push]: ../../../src/mcp/task-subscriptions.ts
[v9tasks]: ../../../src/mcp/tasks.ts
[origin]: ../../../src/server/origin.ts
[logs]: ../../../docs/logging.md
[schemas]: ../../../docs/schemas.md
[relay]: ../../../docs/mcp.md#local-mirror-and-relay
