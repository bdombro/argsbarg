<!-- Inventory of the pinned v10 product obligations and their source dispositions. -->
# Argsbarg v10 requirements

> Shared source catalog for [E1](../../epics/E1__argsbarg_v10/README.md). Historical slice references below preserve traceability. Use the six plans for current delivery boundaries and local acceptance.

Revision: `requirements-r6` · Candidate evidence pending. Inputs: [design](design.md), [workflow](workflow.md#source-index), [SDK capability checklist](sdk-capabilities.md), and [Tasks conformance appendix](tasks-conformance.md). Product: released `v9.3.0` (`bba9ae0ca1cb223a036b6632273733f7ccf9d1c4`); fixture only: `main` at `d6818a08ad80af81f844f83bb7f5f0fa42abd6cd`. The [delivery plan](delivery-spec.md) selects the approach; implementation has not started.

[Requirements](#sdk-and-fixed-profile) · [Scope dispositions](#preferences-unselected-changes-and-non-goals) · [Open questions](#open-questions-and-stop-conditions) · [Interactions](#cross-section-interactions) · [Open v9 rows](#v9-rows-that-remain-open) · [Design coverage](#design-coverage-index) · [Source dispositions](#source-dispositions)

## How to update this catalog

- `R-*` rows are candidate obligations unless superseded or identified below as v9 transfer rows. `P-*`, `Q1`–`Q4`, and `X-*` are preferences/options, research questions, and exclusions. Keep IDs stable; append IDs and retain supersession pointers rather than renumbering.
- `U` = unverified on a v10 candidate. Update each status/evidence cell directly (`U`, `blocked`, `failed`, `verified`, or `retired`/`superseded` with authority). For any result record exact candidate/artifact, environment/transport, case and evidence pointer; retain separate outcomes for each applicable transport, variant, or host. Leave a row unverified if any required variant lacks evidence. A conditional row without its trigger stays unverified and is not a gate for unrelated local work.
- Use the [delivery crosswalk](delivery-spec.md#trace-to-verification) and transfer baseline assertions as direct, translated, equivalently replaced (with rationale), retired (with authority), or unresolved. Keep old evidence attached to its own revision. Reopen stale, missing, changed, or failing evidence in candidate reconciliation. A test name, aggregate pass, task acceptance, server frame, or old v9 receipt cannot mark a v10 row verified by itself.
- The [Tasks conformance appendix](tasks-conformance.md#candidate-evidence-ledger) is the clause-level subledger for R-T34/R-T35. Record each applicable variant there, then link its exact receipts from the catalog. No umbrella row may pass while a required subcheck is missing or unresolved.
- `G`, `B`, `S`, and `D` below refer to the exact IDs in the [design coverage index](#design-coverage-index); `I` refers to [source dispositions](#source-dispositions). Linked docs refine the shipped baseline where incorporated, not an independent authorization to expand scope.

## SDK and fixed profile

| ID | Source | Required observation or boundary | Status / evidence |
| --- | --- | --- | --- |
| R-SDK01 | G1, D1, S1, I5 migration gate | The official TypeScript MCP SDK owns server wire mechanics in v10. Identify the selected official version and demonstrate what framing, dispatch, and transport duties it actually owns; justify any retained first-party boundary. Passing wire journeys alone cannot prove this. | U |
| R-SDK02 | G1, D1/D3, Q2 | For every deliberate wire deviation in the claimed profile, document the app-interface or flexibility benefit and interoperability cost; distinguish standard, deviating, and unsupported behavior. No scope loss as an incidental SDK choice. | U |
| R-SDK03 | G1/D6/D8, S8, [SDK checklist](sdk-capabilities.md) | Every modern public client and server capability in the adopted artifact is usable through Argsbarg's installed API without consumer SDK imports or direct SDK calls, and passes its [named behavioral tests](capability-tests.md) in each applicable variant. Reconcile exports, options and modern protocol/extension behavior; legacy is tracked but not required. No partial, blocked, or missing required row can pass. | U |
| R-SDK04 | G1/D6/D8, S8, [interface previews](interfaces.md) | Document the Argsbarg entry point for each capability without hiding upstream options, types, results, errors, lifecycle or defaults. Provide runnable examples and migration guidance for replaced or retired MCP interfaces. | U |
| R-W01 | D3, B1, S1, I6 §7.13 | On HTTP and stdio `server/discover` reports the shipped `2026-07-28` profile and matching enabled capabilities. No added revision implied. | U |
| R-W02 | D3/D6, I6 §7.13, I3 [MCP launch][mcp-launch] | Preserve stateless per-request protocol/capability metadata on the modern path; verify the installed SDK's configured negotiation and document unsupported versions. Legacy fallback is not a gate or a substitute for proving the modern path. | U |
| R-W03 | D3, I3 [MCP launch][mcp-launch], [pinned core spec][snapshot] L8420–8441 | `/mcp` HTTP POST requires the matching `MCP-Protocol-Version: 2026-07-28`. Valid clients advertise both JSON and SSE via `Accept`; the cited text does not mandate rejecting a request missing either. Record v9 and candidate handling of missing/incompatible `Accept` separately; any stricter server admission is a compatibility change, not automatic parity. | U |
| R-W04 | D3, I3 [MCP launch][mcp-launch], [Tasks][mcp-tasks] | HTTP routing headers match the body: `Mcp-Method`, `Mcp-Name` for tool and task selectors; `subscriptions/listen` omits `Mcp-Name`. Mismatch fails rather than dispatching from an inconsistent selector. | U |
| R-W05 | B1, D3, I6 §7.13 | Keep native MCP `resultType` envelopes and applicable cache metadata (`ttlMs`, `cacheScope` for cacheable results), independent of how the SDK models the reply. | U |
| R-W06 | B2, S2, I3 [MCP results][mcp-results], I5 | Inline MCP progress follows the protocol and correlates to its invocation; task status notifications are a separate stream (R-T22–R-T24). | U |
| R-W07 | B2, S2, I3 [MCP launch and results][mcp-launch] | Stdio stdout stays protocol-only under normal calls, progress, and errors; framework diagnostics go to stderr. | U |

## Declarations, admission and exact ownership

**Transfer rule:** D9 preserves declarative MCP tool authoring, not exact v9 config or runtime parity. For MCP-specific v9 catalog, validation, hook, guard, and denial behavior below, record the v9 baseline and candidate behavior separately. Prefer SDK defaults and review consequential differences before making them requirements or retiring them. Binding invariants include explicit registration, one handler invocation per allowed call, no handler execution on invalid or denied calls, request isolation and no remote-to-local execution. D12 retains local mirrors and relay. D13 retires R-C01–R-C06 and R-T06–R-T08. Non-MCP behavior and SDK-only Tasks scope are unchanged.

| ID | Source | Required observation or boundary | Status / evidence |
| --- | --- | --- | --- |
| R-A01 | G2, B1/B6, S1/S7, I6 §§7.1/7.5 | CLI, REST, JSON-RPC, and MCP are optional, author-declared surfaces; enabling one does not infer a callable on another. An ordinary CLI command never becomes a tool. | U |
| R-A02 | G2, B1, S1, I3 [MCP][mcp], I6 §§7.6/7.22 | On both transports discovery/listing and calls resolve the same deterministic, immutable startup registry and exact public names; unsupported/hidden entries do not accidentally become discoverable. | U |
| R-A03 | G2, B1, S1, I3 [schemas][schemas] | Declared Zod schemas drive discovery and typed invocation. Preserve MCP object-root adaptation for bare inputs/outputs without forcing wrappers into handler values. | U |
| R-A04 | B1, S1, I3 [CLI hooks][cli-hooks], I6 §7.16 | Native bind produces raw inputs; the applicable pre-hook may update only locals, then one Zod parse supplies typed inputs. Invalid input never runs the handler. | U |
| R-A05 | B1/B2, S1, I3 [invocation decision][invoke] | A valid, allowed operation runs its handler once; adapter and migration plumbing do not double-dispatch it. | U |
| R-A06 | B1, S1, I3 [MCP results][mcp-results] | MCP success and failure retain native values and errors, not a generic cross-surface envelope. | U |
| R-A07 | B2, S2, I3 [REST wire][rest-wire], I5 Phase 1 | On REST and MCP HTTP, check Origin before app admission (REST preflight included). No Origin continues to normal policy, not unconditional authorization. | U |
| R-A08 | B2, S2, I3 [MCP launch][mcp-launch], I5 Phase 1 | A supplied Origin not exactly allowed produces an actionable `403` before middleware. | U |
| R-A09 | B2, I3 [MCP launch][mcp-launch], I5 Phase 1 | An exact allowed Origin or explicit `*` opt-out proceeds to normal admission; `*` is not proof of safe deployment. | U |
| R-A10 | B2, S2, I3 [MCP caller seeds][mcp-guards] | Configured `/mcp` admission can return its native response before body decode, dispatch or streaming. An invalid admission return fails internally, not as permission to proceed. | U |
| R-A11 | B2, I3 [MCP caller seeds][mcp-guards] | The admitted request's fresh verified seed and linked signal reach normal guards and, where applicable, the provider. Middleware is mount-local, not a general app hook or a replacement for framework progress. | U |
| R-A12 | B2, S2/S7, I3 [invocation decision][invoke] | HTTP context exposes only that request's case-insensitive header view; no environment fallback. | U |
| R-A13 | B2, S1/S2, I3 [MCP caller seeds][mcp-guards] | Stdio and in-process mirrors expose only local environment and fresh framework locals; no HTTP seed hook or header fallback. Protected calls still derive the caller through policy. | U |
| R-A14 | B1/B2, S2, I3 [CLI guards][cli-guards] | A declaration guard supplements the surface default in order; an override replaces only that default and `public` removes only that default. Neither bypasses HTTP admission. | U |
| R-A15 | B2, S2, I3 [MCP caller seeds][mcp-guards] | Guard denial precedes handler/provider side effects and progress. Denials with HTTP/challenge metadata return native HTTP denial before SSE; other MCP denials retain native tool errors. | U |
| R-A16 | B2, I3 [MCP caller seeds][mcp-guards] | `/mcp` discovery and list still go through configured middleware. A readable catalog is not authorization to call a tool. | U |
| R-A17 | B2/B6, S2/S7, I6 §§7.4/7.19 | Overlapping async calls can progress independently, including on one MCP connection; an awaiting call does not block the call that unblocks it. No `process.chdir` during overlapping MCP work. | U |
| R-A18 | B2, S2, I3 [MCP results][mcp-results] | Overlaps preserve request-local callers, locals, captured output, and progress correlation; no neighbor receives a different invocation's data. | U |
| R-A19 | B2, S2, I3 [MCP results][mcp-results] | Inline request cancellation/disconnect affects its own signal and leaves a neighboring allowed call able to finish. This is not job cancellation. | U |
| R-A20 | G2, S2, I3 [server logging][logging], I6 invocation reference | Framework logging/serialization does not expose raw credentials, headers, body or private locals. Rejection diagnostics identify the setting without reflecting an unsafe Origin. | U |
| R-A21 | B2, I3 [MCP caller seeds][mcp-guards] | Catalog reads run no tool guard, including when a listed tool would deny that caller. | U |
| R-C01–R-C06 | [v9 child composition][child-names] | Historical child exposure, names, collisions, scoped credentials, policy and lifecycle. Standalone collision and isolation checks still apply. | Retired (D13) |
| R-M01 | B1, D12, S1, I3 [CLI mirrors][cli-mirrors], I6 §7.3 | Preserve MCP and non-MCP local mirrors: named target/stdin, no listener and target policy for explicitly declared operations. | U |
| R-M02 | B1, D12, S1, I3 [MCP relay][mcp-relay], I4 `V9-P1` | Retain one-shot MCP relay. Send one tool request; the destination owns policy. | U |
| R-M03 | B1, D12, S1, I3 [MCP relay][mcp-relay], I4 `V9-P1` | Relay returns the terminal tool result from JSON. | U |
| R-M04 | B1, D12, S1, I3 [MCP relay][mcp-relay], I4 `V9-P1` | Relay returns the correlated SSE terminal result, distinct from interim notifications, and fails on a missing or malformed terminal reply. | U |
| R-M05 | B1, S1, I3 [CLI mirrors][cli-mirrors], [MCP relay][mcp-relay] | Relay failure or abort never falls back to local execution; outbound headers are explicit, not relayed ambient credentials. | U |

## Durable Tasks on HTTP SSE and stdio

R-T01–R-T35 are a Tasks inventory, not blanket v9 parity. Apply the relevant checks to available public SDK capabilities, and apply D5 to push if shipped. Mark missing upstream support separately from a failed Argsbarg integration check; neither is a pass. Keep the baseline and unselected combined scenarios for comparison.

The same applicable `R-T*` observations need separate HTTP and stdio results. Polling-only is a supported **provider** variant, not permission to drop push from either transport.

| ID | Source | Required observation or boundary | Status / evidence |
| --- | --- | --- | --- |
| R-T01 | G3, B3, S4, I3 [Tasks][mcp-tasks], I6 §7.20 | Invocation availability requires a provider for that exact app and the client's per-request declaration of `io.modelcontextprotocol/tasks`. No provider means no Tasks operations for that app. | U |
| R-T02 | B3, S4, I3 [durable work][durable] | With client capability absent or the target provider absent, the app takes its inline or Tasks-required path **before** creating durable work; it does not return a reference. Check both absence cases independently. | U |
| R-T03 | B3, S4, I3 [Tasks][mcp-tasks] | When the tool requires Tasks and the client did not declare it, return `-32021`. Do not assume that code for every missing-provider condition. | U |
| R-T04 | B3, S3, I3 [Tasks][mcp-tasks], I5 gate | Tool commits work before returning an invocation-bound native flat `resultType: "task"` reference, without state-specific payloads. An immediate authorized get can find the job. | U |
| R-T05 | G2–G3, B3–B4, I3 [durable work][durable], I6 §§7.8/7.9/7.20 | The app owns inline/background choice, job execution, authorization, IDs, persistence, pending input, expiry, terminal cleanup and cancellation policy. Admin/reporting is explicitly app-authored, not a framework service. | U |
| R-T06–R-T08 | [v9 Tasks][mcp-tasks] | Historical child ID namespacing, prefix stripping, and provider selection. Standalone authorization still applies. | Retired (D13) |
| R-T09 | B2–B4, D5, S2–S4, I3 [Tasks][mcp-tasks] | For `tasks/get/update/cancel`, re-establish the caller with fresh locals, signal, guard, hooks and source; pass the current protocol version and capabilities. Push does not invoke `mcp.guard`; no Tasks guard option or guard prerequisite. Document the break and the app-owned access boundary. Do not claim equivalent push locals or caller binding. | U |
| R-T10 | B3, S2, I3 [Tasks][mcp-tasks] | Missing, expired and inaccessible task IDs return `-32602` without disclosure (exercise each class); unknown IDs are not resolved by probing another store. | U |
| R-T11 | B3, I3 [Tasks][mcp-tasks] | Unexpected provider faults use `-32603` without exposing private detail. | U |
| R-T12 | B3–B4, S3–S4, I3 [Tasks][mcp-tasks] | Authorized `tasks/get` returns the committed snapshot within its lifetime, with `taskId`, `createdAt`, `lastUpdatedAt`, `ttlMs`, and correct status. Polling follow-ups do not emit inline progress. | U |
| R-T13 | B3, S4, I3 [Tasks][mcp-tasks], [durable work][durable] | A valid `tasks/update` matches lifetime-unique outstanding keys and app validation of values in the authorized mutation; valid input can advance the job. Update's empty complete acknowledgment is not state readback. | U |
| R-T14 | B3, S4, I3 [durable work][durable] | Stale or invalid input does not apply; updating terminal work does not reopen it. Task-bound input is not a general continuation mechanism. | U |
| R-T15 | B3–B4, S3–S4, I3 [durable work][durable] | `completed` carries the original MCP `tools/call` result, including structured payload where supplied; app validates original output before storing and the native implementation validates the wire result. `isError` on a completed tool result does not make the task `failed`. | U |
| R-T16 | B3–B4, S4, I3 [durable work][durable] | A `failed` task carries the original operation's JSON-RPC error, rather than a completed result with a tool error. | U |
| R-T17 | B4, S4, I3 [Tasks][mcp-tasks] | Explicit `tasks/cancel` invokes cooperative owner cancellation. The empty complete acknowledgment is not a terminal snapshot or proof cancellation won. | U |
| R-T18 | B4, S4, I3 [durable work][durable] | Race cancellation against an already committed terminal outcome: provider state/readback is authoritative, and an acknowledgment cannot replace or hide the committed result. | U |
| R-T19 | B4, S4, D6, I5 Phase 1 | Observation is optional per provider; polling, input and cancellation work without a configured event source. A push-enabled provider publishes real committed changes. Document how to migrate v9 `watch` if it is replaced; do not make a per-listen iterator a required interface. | U |
| R-T20 | B4, D5, S2–S3, I3 [push][push] | A Tasks-capable client can subscribe to watchable IDs on both transports, including with a configured MCP surface guard. No SDK guard API prerequisite. A deployment that uses an access policy applies it at its app/provider boundary before acknowledgment, not inside a lazy iterator after acknowledgment. | U |
| R-T21 | B4, D5, S2–S3, I3 [Tasks][mcp-tasks] | Acknowledge only requested, watchable IDs accepted within the app/provider scope, before task notifications. Do not broaden app scope, infer wildcard or route to a different owner. No claim that Argsbarg evaluates a caller policy for push. | U |
| R-T22 | B4, S3, I3 [Tasks][mcp-tasks], I5 Phase 1 | Connected observers get a working snapshot through `notifications/tasks` with the correct subscription ID and public task identity; coalescing intermediate working updates is allowed. | U |
| R-T23 | B4, S3, I3 [push][push], I5 Phase 1 | A connected observer gets the committed terminal notification with the same public payload as `tasks/get`, not polling as a substitute for push. | U |
| R-T24 | B4, S3, I3 [Tasks][mcp-tasks], I5 Phase 1 | Reconcile read and pushed snapshots by `lastUpdatedAt`. An older observation cannot overwrite a newer committed outcome. | U |
| R-T25 | B4, S3, I5 Phase 1 | Closing an HTTP SSE watch releases its resources without cancelling the job. | U |
| R-T26 | B4, S3, I3 [Tasks][mcp-tasks], I5 Phase 1 | Explicit stdio stop (`notifications/cancelled` for its request) releases all listen-owned resources, including active reads/iterators if used, without cancelling the job. A passive connection-owned event sink must not capture listen state or keep per-listen work alive and must detach on close under R-T27. | U |
| R-T27 | B4/B6, S3/S7, I5 Phase 1 | Transport close/shutdown releases observation resources, including pending reads, without cancelling provider-owned durable work. | U |
| R-T28 | G3 priorities, B4, I3 [push][push], I5 Phase 1 | Live watches and pending delivery remain bounded with slow consumers and clean up on stop; no numeric capacity target or obligation to buffer every working state. | U |
| R-T29 | G3, S3, I5 gate | In synthetic mining, the same committed job can finish during the observation gap and be re-subscribed to/read back as `{ "rows": 3 }`; no replacement job or provider substitution. | U |
| R-T30 | B3, S4, I3 [Tasks][mcp-tasks], I6 Tasks ownership reference | Advertise Tasks only when a provider is configured in the exposed MCP surface. Client advertisement and invocation availability are separate from server discovery. | U |
| R-T31 | B3, S4, I3 [Tasks][mcp-tasks] | A poll in `input_required` includes the currently outstanding `inputRequests`, not terminal or stale inputs. | U |
| R-T32 | B4, S4, I3 [Tasks][mcp-tasks] | A provider-confirmed cancellation reads back as `cancelled`, distinct from `failed` or `completed`. | U |
| R-T33 | B4, S3, I3 [Tasks][mcp-tasks], I5 Phase 1 | After initial subscribe and again after reconnect, `tasks/get` returns current committed state even if the change preceded the watch. No replay log is assumed. | U |
| R-T34 | G3, D3/D5/D7, [pinned Tasks and core spec][snapshot] | **Candidate acceptance scenario:** if selected, prove polling and push separately over HTTP SSE and stdio. Cover negotiation, native handles, polling/input/cancel, accepted-subset acknowledgment, correlated working and terminal notifications, stop/reconnect and readback. Record the undeclared-capability listen outcome under D5 instead of requiring its exact error. Do not claim an untested mode or transport. | Scope open |
| R-T35 | G3, D1/D3/D5, [pinned Tasks and core spec][snapshot] | Meet applicable `MUST`/`MUST NOT` and follow `SHOULD`/`SHOULD NOT` unless there is a concrete reason to depart. Track each deviation by clause, rationale, interoperability impact and owner decision. D5 approves only the missing-capability listen error deviation; an exception is not a conformance pass. Other unmet mandatory clauses require separate disposition. | U |

## Launch, non-MCP behavior and adoption

| ID | Source | Required observation or boundary | Status / evidence |
| --- | --- | --- | --- |
| R-L01 | B5–B6, S5/S7, I3 [CLI launch][cli-launch], I6 §§7.7/7.11 | Bare `serve` starts configured HTTP mounts; named surfaces select only those mounts. REST-only, RPC-only and MCP HTTP-only remain possible; shared mounts use one parent-owned HTTP listener. | U |
| R-L02 | B5, S5, I3 [MCP launch][mcp-launch], I6 §7.7 | A process selects one MCP transport. Stdio opens no HTTP listener; combined HTTP+stdio in one process is rejected before I/O, not silently prioritized. Separate processes remain independent. | U |
| R-L03 | B5, S5, I3 [listener settings][listeners], I5 Phase 2 | Preserve default TCP and legacy `http.host`/`http.port` when no explicit set is provided. With explicit TCP, TCP flags override only that enabled endpoint. | U |
| R-L04 | B5, S5, I3 [listener settings][listeners], I5 Phase 2 | Socket-only binds no TCP; dual endpoints serve identical selected mounts and policy. Filesystem access does not replace app guards. | U |
| R-L05 | B5–B6, S5/S7, I3 [listener settings][listeners] | Explicit empty or invalid sets fail. Resolve app-owned listener config lazily only for HTTP serving; bad HTTP settings do not break help, CLI mirrors or stdio. | U |
| R-L06 | B5, S5, I3 [listener settings][listeners], I6 startup reference | If a later bind fails, fail explicitly and roll back earlier endpoints. | U |
| R-L07 | B5, S5, I3 [listener settings][listeners], I5 Phase 2 | Unix socket startup requires a real parent directory owned by the serving user, with mode `0700` under trusted ancestors. Refuse an occupied path. | U |
| R-L08 | B6, S7, I6 §§7.1/7.10–7.11 | Importing server modules binds no listener or global process hook. Ordinary CLI/help/local invocation does not start a service. | U |
| R-L09 | B6, S7, I6 startup reference | On graceful shutdown drain active invocations before freeing owned resources; a stop does not terminate an unrelated request. | U |
| R-L10 | B6, S7, I3 [CLI][cli], I6 startup reference | `app.run()` reports exit status and resolves without forced process exit, allowing app cleanup. | U |
| R-L11 | G2, B6, S7, I3 [CLI][cli] | CLI-only apps retain native option/positional/document binding, help, output and denials without MCP configuration. | U |
| R-L12 | G2, B6, S7, I3 [REST wire and errors][rest-wire], I6 REST reference | REST-only apps keep `/api`, matching OpenAPI/docs and explicitly declared route binding with disjoint path/query/body keys; preserve native statuses, headers and binary/stream bodies. | U |
| R-L13 | G2, B6, S7, I6 §§7.4/7.16 and REST reference | REST bodies and local mirrors can stream incrementally with backpressure; disconnect ends the response/signal rather than buffering the whole result or ending a durable job. | U |
| R-L14 | G2, B6, S7, I6 §§7.5/7.6 and RPC reference | RPC-only apps keep `/rpc` and `/rpc/openrpc.json`, explicit Zod methods, and native JSON-RPC IDs, notifications and errors. Invalid params do not invoke the handler. | U |
| R-L15 | G2, B6, S7, I6 RPC reference | An RPC batch authorizes and executes members independently; denial or error does not affect neighboring replies. No ordering or atomicity guarantee. | U |
| R-L16 | B6, D2, S7, I3 [REST wire][rest-wire], [CLI mirrors][cli-mirrors], I4 `V9-A96` | Keep shipped YAML document support alongside JSON defaults; REST/native body behavior and the differing relay encodings remain documented. The old zero-production-dependency rule does not require deleting YAML. | U |
| R-L17 | G2/G4, D2, I3 [settings][settings], I6 §7.25 | Config-directory lookup/creation is opt-in. An explicit absolute override wins or fails closed; otherwise use the native per-user path. Apps still own settings/config format, data, and migration. | U |
| R-L18 | G2/G4, D2, I3 [templates][templates], I6 §7.23 | Keep the deterministic scaffold, CLI/API/agent-plugin/Homebrew templates, shipped bootstrap/upsert roles, and shared upsert copies in all templates; no redesign implied. | U |
| R-L19 | G4, B5, S5, I3 [packaging][packaging], I6 §§7.10–7.11 | Clean consumer install runs the packaged library and app without a source checkout. One app executable serves enabled modes; local planning files and fixture-only tools are not product payload. | U |
| R-L20 | B5, S5, I3 [MCP packaging][mcp-pack], I4 candidate checks | Plugin and bundle stdio manifests launch the consumer's executable with the selected args; check each supported artifact, not only an in-tree invocation. | U |
| R-L21 | B5, S5, I6 startup reference | Report ready only after all selected binds succeed; no provisional readiness during partial startup. | U |
| R-L22 | B5, S5, I4 listener evidence, I5 Phase 2 | Rollback and shutdown remove only the owned Unix socket identity; a foreign or replaced path remains untouched. | U |
| R-L23 | B6, S7, I6 startup reference | Graceful shutdown leaves borrowed app dependencies open; ownership, not reachability, determines cleanup. | U |
| R-U01 | G4, D2, S5/S7, Q3, I3 [README][product] | Compare package/runtime, the approved Node 22.18.0 v10 minimum and v9’s Node 20 baseline, Zod 4 peer floor, TS declarations/provider API, mounts, policy/config/launch and public IDs. | U |
| R-U02 | G4, D2/D6, Q3 | For each changed or retired MCP interface, document benefit/cost, affected consumers and tested migration/recovery. Non-MCP breaks and extra Tasks conformance exceptions are outside D6. | U |
| R-U03 | G4, D2/D5, B5, S5 | Document first launch (including manifests and `/mcp`), configuration, version pins, capabilities and incompatibilities. Update the existing [v9 security guide](../../../docs/security.md) in place for v10. Keep the README link, explain app-owned push access and the v9 guard migration, and check the stdio and hosted HTTP guidance against the release candidate. | U |
| R-U04 | G4, D2, B5, S5 | Induce startup/upgrade failure and demonstrate returning to a known v9 artifact without silent app data rewrites or replacement jobs. | U |
| R-U05 | G2/G4, D2/D11, S5, I3 [durable work][durable] | Document that v10 does not guarantee continuity for handles issued by v9 or require a drain. Keep rollback and app-owned data preservation separate from handle compatibility. | U |
| R-U06 | B6, D2/Q3 | Characterize startup and dependency impact; do not assume zero impact or invent a performance SLA. | U |

## Evidence and claim conditions

| ID | Source | Required observation or boundary | Status / evidence |
| --- | --- | --- | --- |
| R-E01 | D3 scope, S7, I7 | Deterministic built-server **stdio** smoke runs before and after the migration on pinned inputs; retain discovery, listing, no-job fallback, handle, ack, progress, terminal event and readback assertions. The fixture pin is distinct from the release. | U |
| R-E02 | D3 scope, S2–S4, I5/I7 | Separately prove **HTTP** polling and Tasks SSE including reconnect; stdio cannot supply this evidence. Adapter fixtures and the built stdio recipe are distinct. | U |
| R-E03 | D3 scope, S2–S4, I5/I7 | In addition to the built smoke, prove **stdio** polling, isolation, input/cancel, and observation stop/reconnect cases it does not exercise. | U |
| R-E04 | S5/S7, Q3, I3 [development checks][developing] | Existing framework/template/scaffold and clean-install checks characterize product behavior independently of the Tasks probe. Transfer protected assertions, not just unchanged counts; keep installed/manifest checks distinct from in-tree checks. | U |
| R-H01 | G4, D3, S6, Q4, I4 | Before a host claim, name the exact candidate, host/version, transport and authorized scenario. Report unsupported and untested environments and do not infer them from another transport, a wire fixture or a different version. | U |
| R-H02 | D3, S6, I4 `V9-A110`/`V9-A245` | For a claimed host, record discovery/listing; this does not prove a successful ordinary call or Tasks negotiation. | U |
| R-H03 | D3, S6, I4 `V9-A245`/`V9-P3` | Record the actual client Tasks declaration; without it, positive Tasks negotiation and dependent task behavior remain unverified. If a claimed host supports Tasks, observe the native mining flow rather than the fallback only. | U |
| R-H04 | D3, S6, I4 `V9-A245` | Record cancellation on the claimed host/version/transport separately from ordinary calls and Tasks declaration, distinguishing inline/request stop from job cancellation where applicable. | U |
| R-H05 | D3, S6, I4 `V9-A274` | If reporting external-client parity, show matched tool/policy, source scoping, denial before dispatch and neighboring-call isolation on the transport(s) claimed; local adapter evidence cannot settle the external subcheck. | U |
| R-H06 | G3–G4, D3, S6, I4 `V9-P3` | Measure idle-agent wake-up separately if assessing it. A delivered frame alone is not wake-up evidence; no wake-up guarantee or local wire gate. | U |
| R-H07 | D3, S6, I4 `V9-A110`/`V9-A245` | For a claimed host, record ordinary tool-call success or failure separately from discovery and any Tasks result. | U |
| R-H08 | G3, D3, S6, I4 `V9-P3` | For a host tested with declared Tasks, record whether working/progress notifications are delivered to the host. A server-side emission alone is not receipt. | U |
| R-H09 | G3–G4, D3, S6, I4 `V9-P3` | Record terminal delivery separately from progress and, if assessed, distinguish a host's display from receipt. Neither implies idle-agent wake-up. | U |

## Preferences, unselected changes and non-goals

These are scope dispositions, not candidate test statuses.

| ID | Source | Disposition |
| --- | --- | --- |
| P-01 | G1, D1/D5/D6, Q1 | Prefer raw SDK access and app-owned policy. Add abstraction only for substantial simplicity; no framework push guard or default optional-policy friction. No product latency/throughput/capacity SLA. |
| P-02 | D2/D5/D6, Q3 | D6 allows MCP changes or removals with documented rationale and migration. It does not preselect a floor increase, compatibility shim, coexistence model, non-MCP break, or reduction of D1/D3. |
| P-03 | D4/D6, Q4, I5 hosted OAuth | SDK resource-server auth is required via the native path. A first-party sign-in solution or named host/issuer recipe is optional and has separate evidence; neither is a prerequisite for stdio. |
| P-04 | D4/D6, Q4, I5 upstream sign-in | SDK URL-mode/MRTR access is required. A first-party upstream-account login flow and named host proof are separate, not implied. |
| P-05 | G1, D3/D6, Q2/Q4, I5 interoperability | Modern public SDK coverage, including resources/prompts, is required. Additional profile or broader host claims need evidence; legacy coverage is not required. |
| X-01 | B1, D6, I5 interoperability | No transparent federation, automatic cross-protocol endpoints, or inference from CLI declarations. Native client, subscriptions and dynamic registration are in scope; no obligation to convert the old relay into a client. |
| X-02 | B3–B4, scope, I6 §§7.8/7.9/7.20 | No Argsbarg queue, scheduler, store, worker, retry engine, generic event bus, bundled administration, extra task list/result methods or replay guarantee. |
| X-03 | D3/D6, scope, I6 §7.13 | No custom legacy `initialize` implementation or required legacy revisions. The [P1 legacy stdio check](../../epics/E1__argsbarg_v10/plans/P1__plugin_mvp/README.md#optional-legacy-stdio) is best effort using the SDK. Preserve reachable modern SDK input payloads without using host roots to set the process cwd. |
| X-04 | D2, B5, scope | No engine coexistence, live switching, new launcher, cross-version active-watch sharing, expired-ID recovery, restart survival for in-memory stores or mixed-version support is assumed. |
| X-05 | D4, scope, I5 auth handoff | No framework token issuance/storage, inbound-token forwarding upstream or automatic sibling authorization. Verified caller binding to `/mcp` and authorization for an upstream account are different. |
| X-06 | G4, S6, scope | No full conformance, new Argsbarg UI, host UI/accessibility guarantee or idle-agent wake-up promise. |

## Open questions and stop conditions

| Source ID | Question carried forward, not answered here | Affected work and what can proceed |
| --- | --- | --- |
| Q1 | Which SDK pin and public APIs provide filter/ack/events, exact provider routing, and stop/reconnect on both transports under D5? The PR preview is SDK fixture evidence, not shipped parity. | R-SDK01, R-T19–R-T29/R-T33; use the unmodified public surface. No approved fork or parallel listener. Report any retained behavior the candidate cannot deliver. |
| Q2 | What modern public SDK capabilities exist in the exact artifacts, where are they exposed, and who owns any remaining wire duties? | R-SDK01–04, R-W01–07, [live checklist](sdk-capabilities.md). Catalog mapping does not require host permission. |
| Q3 | Which package/public-API/config/manifest/runtime and active-ID differences affect clean install, failed upgrade and back-out, and which source assertions transfer, translate, need equivalent replacements, or remain unresolved? | R-L18–20, R-U01–06, R-E04, P-02. Specify only a chosen compatible path in M3; no candidate break presumed. |
| Q4 | Which named host versions/capabilities and environments matter and are authorized? If either sign-in flow is considered, how would independent host/issuer and consent/wrong-caller/decline/retry evidence settle it? | R-H01–R-H09, P-03–05. No permission/capability leaves affected claims unverified; local obligations and permitted independent discovery can proceed. |

## Cross-section interactions

| Group | Reconciliation and concrete failure to guard against |
| --- | --- |
| SDK vs Tasks scope | D6/D7 require exposure and tests for available modern public SDK capabilities. No first-party Tasks gap-filling in this plan. A polling-only result is not evidence of push. D5 approves only the listen error deviation and the push guard change, not wider conformance exceptions. |
| Origin, admission, and disclosure | B1/B2 + S1/S2: retain REST policy; in MCP, check the selected native/opt-in policy path (R-A07–R-A16) and document migration. Independently test no tool guard on catalog reads in any retained guarded convenience path (R-A21). HTTP and local credential sources cannot substitute for each other. |
| Request isolation | G2 + B2/B3/B4 + S2/S4: preserve standalone tool caller binding and verify authorization for applicable Tasks follow-ups. D5 assigns push access policy to the app. D13 retires child routing; it does not waive isolation. |
| Commit vs acknowledgment vs observation | B3/B4 terminology + S3/S4: invocation requested ≠ job committed; handle ≠ completion; ack ≠ a snapshot. Push must deliver terminal state while connected; when work finishes during a gap, polling and `lastUpdatedAt` reconciliation recover that same state. Test an older get overtaken by a newer event and the reverse ordering (R-T04, R-T12, R-T21–R-T29/R-T33). No newer state may be replaced by stale data. |
| Three kinds of stop | B2/B4/B6 + S2/S3/S4/S7: inline request cancel, subscription stop and cooperative durable cancel are independent. If closing SSE cancels the job, if an explicit cancel ack overwrites already committed completion, or if cancelling one inline call cancels its neighbor, different rows fail (R-A19, R-T17–R-T18, R-T25–R-T27, R-L09). |
| Upgrade and owner identity | B5/B6/D2 + S5/S7: selecting a new backend cannot authorize changing task ownership. A split launch may be legal in separate processes, but no overlapping endpoint binding or mixing independent providers is implied. A renamed mount that strands a live handle needs explicit disposition and tested recovery rather than silently restarting work (R-L02/R-L06/R-L07, R-U02–R-U05). |
| Wire, fixture, external host | D3/S6 + I4/I7: a built stdio success can coexist with a broken HTTP SSE or a host that never declares Tasks. A terminal wire event can coexist with no user display or agent wake-up. Keep R-E01–R-E03 and R-H01–R-H09 independent. |
| Historical contradictions | Current docs + I4/I5 + D2/D4 supersede the old deferred-Tasks, zero-dependency, and no-migration wording where specified. Historical OAuth/sign-in selections were reopened, not shipped. The v9.1 audit's listener and stale Tasks-doc gaps describe its own baseline; v9.3 carries fixes, not a v10 verification pass. |
| Documented limits | “Callable catalog” does not override documented hidden-but-callable declarations or disabled subtrees where applicable (R-A02/R-C03). Observation is optional **per app**; when configured the integration must honor push on both transports (R-T19–R-T23). No stated rule for equal-timestamp conflicts or chosen capacity/load bounds; do not mint new product semantics here. |

## v9 rows that remain open

[I4 closeout rows][closeout] retain ownership. The only historical host receipt here is Copilot CLI **1.0.88**, stdio, v9.3.0 candidate: discovery, list, ordinary call and no-Tasks fallback without a job; the client did not declare Tasks. No HTTP, newer host, positive Tasks run, task cancellation, terminal delivery or wake-up inference. These rows remain open in v9 even if a future v10 candidate passes an overlap.

| Historical row | Still outstanding in v9 | v10 reconciliation pointer |
| --- | --- | --- |
| `V9-A110` | External startup/invocation verification subcheck; local requirements were exercised. | R-A01/R-A04/R-A05, R-L01/R-L02, R-H01/R-H02/R-H07. |
| `V9-A245` | Positive real-host capability negotiation and cancellation; core stdio success does not exercise them. | R-W01/R-W02, R-A19, R-H01–R-H04/R-H07. |
| `V9-A274` | Real-client transport, policy and isolation subcheck; local fixtures showed parity, guard and isolation. | R-A11–R-A19, R-C04/R-C05, R-T09, R-H05. |
| `V9-P3` | Native mining in a capable authorized host, and separately observed idle-agent wake-up; fallback did not run mining. | R-T20–R-T29/R-T33, R-H03/R-H06/R-H08/R-H09. R-E01–R-E03 are not a substitute. |

## Design coverage index

The inventory covers `design-r6`, including the Tasks gate and the modern SDK checklist. The oracles are not current results.

| Accepted portion | Disposition / catalog references |
| --- | --- |
| [Header and input note](design.md) | Pin, authority, separate product and fixture baselines; no extra product requirement. See [source dispositions](#source-dispositions). |
| [Problem and current experience](design.md#problem-and-current-experience): use journey, observation note, rationale, audiences | Journey maps to R-A01–R-A19, R-C01–R-C06, R-T01–R-T33 and R-L19; observation note is I4 history, not verification. Rationale maps to R-SDK01/P-01; app authors, operators, callers and integrators explain goals. Wider feedback, deployments and relevant host versions are unknown (Q4). |
| [Vision, goals and priorities](design.md#vision-goals-and-priorities) G1 | R-SDK01–04/R-W01–07 and the live SDK checklist; no full-spec inference. |
| G2 | Independence, invocation, policy and ownership: R-A/R-C/R-M, R-T05–R-T11 and R-L01–R-L18. Apply the D6 transfer rule to implementation-specific v9 MCP rows. |
| G3 | R-T01–R-T35, R-E01–R-E03; polling cannot stand in for push. |
| G4 | R-L19/R-L20, R-U01–R-U06, R-H01–R-H09; packaged and recovery evidence distinct from a fixture. |
| Priorities, no-SLA/synthetic note | P-01, R-T28/R-T29, R-U06; characterize limits before claims. |
| [Behavior and constraints](design.md#behavior-and-constraints) B1 | R-A01–R-A06, R-M01–R-M05, R-W01–R-W05. |
| B2 | R-A07–R-A21, R-C04/R-C05, R-W06/R-W07. |
| B3 | R-T01–R-T16/R-T30/R-T31. |
| B4 | R-T17–R-T29 plus R-T09/R-T12/R-T15/R-T16/R-T32/R-T33. |
| B5 | R-L01–R-L07/R-L19–R-L22, R-U03–R-U05, X-04. |
| B6 | R-L08–R-L18/R-L23, R-T27, R-U06. |
| Behavior terminology note | R-T04/R-T12/R-T17/R-T21/R-T23/R-T24, R-H01/R-H06; [interactions](#cross-section-interactions). |
| [Scope and non-goals](design.md#scope-and-non-goals): profile | R-W01–R-W07 and R-E01–R-E03; R-A/R-C/R-T are retained. X-03 and P-05 bound revision/feature scope. |
| Scope: Tasks conformance | R-T34 and R-T35 require clause-level checks and explicit deviation disposition in the pinned profile; no wider conformance or host claim. |
| Scope: adopter boundary | R-U01–R-U05, P-02 and X-04; no cutover path selected. |
| Scope: SDK coverage | R-SDK03–04; P-03–P-05/Q4 distinguish native OAuth/MRTR from app-specific sign-in/host claims. |
| Scope: not committed | X-01–X-06, policy ownership R-T05/R-A11–R-A16; no host UI/accessibility inference. |
| [How we'll know it works](design.md#how-well-know-it-works): oracle note / S1 | Candidate checks rather than recipe. R-SDK01 plus R-A01–R-A06, R-M01–R-M05, R-W01–R-W05 and R-L11–R-L15. |
| S2 | R-A07–R-A21, R-C04–R-C06, R-T06–R-T11/R-T20–R-T21; denied caller and neighbor isolation are separate outcomes. |
| S3 | R-T04, R-T06–R-T12/R-T20–R-T29/R-T33, R-E01–R-E03; connected and gap/reconnect variants, both transports. |
| S4 | R-T01–R-T03, R-T08/R-T12–R-T19/R-T30–R-T32; absent capability/provider, polling-only, valid vs stale input, cancel vs committed outcome. |
| S5 | R-L01–R-L07/R-L19–R-L22 and R-U01–R-U05. |
| S6 | Conditional evidence R-H01–R-H09, Q4/P-03–P-05; no host exercise for this assignment. |
| S7 | R-L08–R-L18/R-L23, R-T27, R-E01/R-E04; templates/non-MCP and built Tasks checks are independent. |
| [Decisions and open questions](design.md#decisions-and-open-questions) | Parent section; all three subsections dispositioned below. |
| [Current authority and human choices](design.md#current-authority-and-human-choices): D1/D7 | R-SDK01–02 and G2; G3 and R-T34/R-T35 describe candidate Tasks scope and verification beyond D6. No workaround or fork selected. |
| D2 | R-U01–R-U06/P-02/X-04; require justification and recovery for MCP changes under D6. |
| D3 | R-W/R-E/R-H groups, X-03; selected profile and evidence-bound host claims. |
| D4 | P-03/P-04/Q4; native auth/MRTR is required under R-SDK03; app-specific sign-in/host claims are separate. |
| D5 | R-T09, R-T19–R-T21, R-T34–R-T35, R-C05, R-U02 and P-01/P-02; push without the framework guard, app-owned access, a documented migration break, and one approved wire exception with separate transport receipts. |
| D6 / S8 | R-SDK03/04 and [SDK checklist](sdk-capabilities.md); exact candidate coverage and native-first documentation. |
| [Prior decision dispositions](design.md#prior-decision-dispositions), introductory notes and reference definitions | I6 is history except explicitly incorporated decisions; I4 owns unresolved rows. Link definitions point to v9 profile, migration and the auth options below; no additional commitments. |
| Prior table §§7.1, 7.5, 7.6, 7.16, 7.22 | Independence and ownership kept; MCP wrapper mechanics are transfer rows. |
| Prior table §7.3 and Phase 2 | R-M01–R-M05 are transfer rows for MCP. Native client required by R-SDK03. |
| Prior table §7.4 | Kept: R-A17–R-A19, R-L13 and shutdown R-L09/R-T27. |
| Prior table §7.7 and Phase 2 | Kept: R-L01–R-L07/R-L21/R-L22, R-W07. |
| Prior table §§7.10–7.11 | Kept as comparison baseline: R-L08–R-L10, R-L18–R-L20/R-L23 and R-U01–R-U06. |
| Prior table §§7.8, 7.9, 7.20 and v9.2 | Kept: all R-T rows and X-02. Deferred-Tasks wording superseded by v9.1/v9.2 releases. |
| Prior table §§7.13, 7.19 | Engine replaced (R-SDK01); modern revision required (R-W), native/opt-in policy under D6, limited host claims (R-H). |
| Prior table §7.12 | 8.x→9.x no-migration decision is history; D2 replaces it for 9.x→10.x (R-U02–R-U05). No shim promise. |
| Prior table opening goal, §§7.23, 7.25 | `V9-A96` supersedes zero dependencies; YAML, authoring and opt-in config kept (R-L16–R-L18). |
| Prior table §§7.21, 7.24 | Native OAuth and URL-mode input are required; app-owned flows and named host proof are separate (P-03/P-04/Q4). |
| [M2 questions and stop conditions](design.md#m2-questions-and-stop-conditions) Q1/Q2/Q3/Q4 | All four carried [above](#open-questions-and-stop-conditions), including how to settle them, conditional stop/authority and independent work. No approach research performed. |

## Source dispositions

This is the bounded inventory, not a new crawl of links contained inside historical documents. Local identities were checked against Git; only `docs/developing.md` differs between the two pins in README/docs (fixture recipe addition), and inspected docs and fixture/test paths matched the fixture pin. Relative source links refer to the nominated local checkout.

| Manifest ID / source | Read and disposition |
| --- | --- |
| I1 · intake and [named example workflow §§2.1–2.2][example] | Intake scope and official SDK/Tasks direction via pinned design and workflow. Explicitly read §§2.1–2.2 at the user-named path, not a home-skill substitute; governs inventory and conflict handling, not product behavior. Its export example is illustrative only. M1/template ranges are referenced history via workflow, not re-inventoried. |
| I2 · [AGENTS.md][repo-rules], [.agents/README.md][agent-index], [thread index][thread-index], role/host and preparation instructions | Explicitly loaded repo rules, agent workspace guide and swarm-mode `roles/common.md`, `roles/brief-author.md`, Copilot host guide, plus app-rewrite `references/prepare-transfer.md`. Thread index entry consulted as a navigation pointer only. Instructions do not create product requirements. Inline contract supersedes runtime scaffolding and restricts writes to this file; other indexes, changelog and sources stay read-only. |
| I3 · [README][product], [design decisions][decisions], [MCP][mcp] | Explicitly read. Shipped product contracts for factory, packaging, source/policy, catalog, wire, task, relay and launch; index against R-A/R-C/R-M, R-W/R-T and R-L/R-U. Old “no compatibility line” describes the 8.x→9.x boundary, not a waiver of D2. Examples ground behavior, not a mandated auth or schema implementation. |
| I3 · [CLI][cli], [REST][rest-wire], [schemas][schemas], [logging][logging] | Explicitly read. Retained native binding/guards/launch, transport/listener variants, exposed schema behavior and safe logs; R-A03–R-A05/R-A07–R-A20, R-C/R-M and R-L01–R-L16. No unrelated logging redesign. |
| I3 · [use-case index][cases], [child apps][child-names], [gateway][gateway], [settings][settings], [durable work][durable] | Explicitly read. Child name table, scoped sources, lifecycle and provider ownership, app settings, curated gateway exclusions and task/state/update/watch rules mapped above. Illustrative examples add no hidden scope. |
| I3 · [development guide][developing] and [MCP harness notes][harness] (index, Claude Code, Copilot CLI, Cursor, OpenCode) | Explicitly read. Development vs consumer floor, packaging/templates/check families and fixture recipe (I7) feed R-L18–R-L20/R-U01/R-E01/R-E04. Host files are launch configuration guidance only (R-H01–R-H09). Workflow's prior focused source-symbol checks remain historical; no new implementation audit. |
| I4 · [v9 closeout rows and receipts][closeout] | Read `V9-A96` and four open rows, candidate/listener/MCP/host receipts and relevant closeout tail. Approved Phase 2 defaults/dispositions retained; historical results never candidate passes; non-incorporated v9 checklist rows not re-audited. |
| I5 · [v9 closeout plan][handoff]: Phase 1, Phase 2, handoff and [migration gate][sdk-gate] | Explicitly read. Bind preserved owner/policy, polling and push/ordering, Origin, routing headers, listeners and one-shot relay (R-SDK/R-A/R-C/R-W/R-T/R-L/R-M). Auth and broader host coverage are deferred candidates; SDK observations and release receipts are historical. The v9 release authorization does not transfer. |
| I6 · [v9 design][v9-design], [audit][v9-audit], [specification snapshot][snapshot] | Original decision index, behavior/verification reference and audit reconciliation are historical inputs. The pinned Tasks/core snapshot and the same-commit stdio chapter referenced by the [Tasks conformance appendix](tasks-conformance.md) are normative sources for the supported profile. Clause/check assignments are drafted; disputed interpretations and final audit remain open. |
| I7 · [smoke recipe][smoke], [built stdio test][smoke-test], [fixture][fixture], [subscription checks][sub-tests] | Confirmed paths at the separate fixture pin and inspected focused assertion bodies for stdio smoke and HTTP/stdio adapter tests. Use as seeds for R-E01–R-E03 and later transfer. No test execution; recipe cannot give host, wake-up, or HTTP pass. |
| I8 · [reused workspace handoff][workspace] and checkpoint references | Disposition from workflow: navigation/history only. Workspace is a pre-v9 description and checkpoint counts precede the final receipts. Not recrawled; no session history, memory or private transcript used. |

## Handoff limits

- Inputs support the pinned design inventory, not a complete audit of every v9 test or the upstream spec. The v9 assertion transfer ledger, chosen SDK artifacts and final checklist reconciliation, host claims, selected MCP changes and active-ID migration/recovery details remain open.
- Author inspection only: compare section/table/note dispositions to the pinned design and its source index; check catalog IDs, status cells and source links. No product behavior exercised, independent acceptance claimed, or runtime work authorized.

[example]: ../../../../terminal-extensions/config-user-home/.agents/skills/swarm-mode/docs/example-workflow.md#21-inventory-the-entire-design
[repo-rules]: ../../../AGENTS.md
[agent-index]: ../../README.md
[thread-index]: ../../threads/README.md
[product]: ../../../README.md
[templates]: ../../../README.md#templates
[cli]: ../../../docs/cli-program.md
[cli-hooks]: ../../../docs/cli-program.md#hooks
[cli-guards]: ../../../docs/cli-program.md#guards
[cli-launch]: ../../../docs/cli-program.md#launch
[cli-mirrors]: ../../../docs/cli-program.md#local-mirrors-and-relays
[decisions]: ../../../docs/decisions.md
[invoke]: ../../../docs/decisions.md#one-guarded-invocation-model
[packaging]: ../../../docs/decisions.md#packaging
[rest-wire]: ../../../docs/http-server.md#wire
[listeners]: ../../../docs/http-server.md#listener-settings
[schemas]: ../../../docs/schemas.md
[logging]: ../../../docs/logging.md
[mcp]: ../../../docs/mcp.md
[mcp-launch]: ../../../docs/mcp.md#launch
[mcp-guards]: ../../../docs/mcp.md#guards-and-caller-seeds
[mcp-results]: ../../../docs/mcp.md#results
[mcp-tasks]: ../../../docs/mcp.md#tasks
[mcp-relay]: ../../../docs/mcp.md#local-mirror-and-relay
[mcp-pack]: ../../../docs/mcp.md#packaging
[harness]: ../../../docs/mcp/harness/README.md
[cases]: ../../../docs/use-cases/README.md
[child-expose]: ../../../docs/use-cases/child-apps.md#descriptor-and-exposure
[child-names]: ../../../docs/use-cases/child-apps.md#public-names
[child-creds]: ../../../docs/use-cases/child-apps.md#scoped-credentials
[child-policy]: ../../../docs/use-cases/child-apps.md#guards-hooks-and-callers
[child-collisions]: ../../../docs/use-cases/child-apps.md#startup-collisions
[child-lifecycle]: ../../../docs/use-cases/child-apps.md#ownership-and-lifecycle
[gateway]: ../../../docs/use-cases/gateway.md
[settings]: ../../../docs/use-cases/settings.md
[durable]: ../../../docs/use-cases/tasks.md
[push]: ../../../docs/use-cases/tasks.md#push-committed-status-changes
[developing]: ../../../docs/developing.md
[smoke]: ../../../docs/developing.md#mcp-tasks-smoke-test
[smoke-test]: ../../../scripts/mcp-tasks-smoke.test.ts
[fixture]: ../../../scripts/mcp-tasks-smoke-fixture.ts
[sub-tests]: ../../../src/mcp/task-subscriptions.test.ts
[closeout]: ../../threads/2026.11.17%2019.38%20-%20Concurrent%20calls%20and%20background%20tasks/reports/2026.11.21%20-%20v9%20closeout%20checklist.md
[handoff]: ../../threads/2026.11.17%2019.38%20-%20Concurrent%20calls%20and%20background%20tasks/plans/2026.11.21%20-%20MCP%20Tasks%20push%20and%20v9%20closeout.md
[sdk-gate]: ../../threads/2026.11.17%2019.38%20-%20Concurrent%20calls%20and%20background%20tasks/plans/2026.11.21%20-%20MCP%20Tasks%20push%20and%20v9%20closeout.md#sdk-migration-gate
[v9-design]: ../../threads/2026.11.17%2019.38%20-%20Concurrent%20calls%20and%20background%20tasks/plans/2026.11.18%20-%20Argsbarg%20next%20major%20design%20decisions.md#design-decisions
[v9-audit]: ../../threads/2026.11.17%2019.38%20-%20Concurrent%20calls%20and%20background%20tasks/reports/2026.11.20%20-%20v9%20design%20compliance.md#catalog
[snapshot]: ../../threads/2026.11.17%2019.38%20-%20Concurrent%20calls%20and%20background%20tasks/specs/2026.11.20%20-%20MCP%202026-07-28%20Tasks%20specification.md
[workspace]: ../../threads/2026.11.17%2019.38%20-%20Concurrent%20calls%20and%20background%20tasks/workspace.md
