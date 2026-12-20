<!-- Defines the implementation slices, dependencies and release checks for Argsbarg v10. -->
# Argsbarg v10 delivery spec

> [E1 coverage ownership](../../epics/E1__argsbarg_v10/README.md#coverage-ownership) replaces this execution order. Keep the V-slices as references for scope and evidence; they are not frozen Engineering Plans.

Revision: `delivery-r7` · **Implementation plan; not started.** Inputs: [design](design.md), [requirements](requirements.md), [research](research.md), [interface previews](interfaces.md), [verification](verification.md), and [named capability tests](capability-tests.md). Product comparison: `v9.3.0` at `bba9ae0ca1cb223a036b6632273733f7ccf9d1c4`; standalone built-stdio fixture at `d6818a08ad80af81f844f83bb7f5f0fa42abd6cd`. Local branch `v10`.

## Firm behavior and open implementation boundary

The official SDK is the default for server wire mechanics. The [unmodified listen preview](research.md#recommended-route-and-what-could-reopen-it) is research, not a shipping pin. Under [D7](design.md#current-authority-and-human-choices), expose modern public SDK capabilities and document missing Tasks behavior without implementing a substitute. D5 applies to push if shipped. The API sketches and v9 migration options are proposals, not authority to change existing contracts.

**D8 changes the delivery boundary:** all capabilities must be usable through Argsbarg, with no consumer SDK imports or calls. Replace the old `mcp.create`/direct-SDK entry sketches before handoff. Keep the slice IDs and coverage targets; native components named below are implementation seams, not public SDK escape hatches.

The following are delivery scenarios. Tasks details apply only to behavior in scope; they do not approve a migration, helper, or gap fix.

- **Admission and dispatch (G1/G2/D6):** Keep non-MCP policy unchanged. Let apps mount SDK-native admission or configure their own without a duplicate required Argsbarg gate. Keep request isolation and configured denial before dispatch. A convenience path for shared guarded declarations is an option, not an approved API. Document any agreed v9 MCP policy migration and compare wire rejections with the SDK.
- **Job commitment and poll (G3):** A declaration can choose inline when Tasks is not available; task-only invocation rejects before job creation. The provider owns job creation and persistence. A committed job can be found immediately via the native handle. Each `get`/`update`/`cancel` resolves the exact public ID and rebuilds scoped caller/provider context. No new framework queue, state store, retries or fallback to another owner. A normal tool output still gets app schema validation; a native task reference follows its own wire schema. Distinguish the cancel/update acknowledgment from the provider's committed state.
- **Observation (G3):** Prefer app-owned publication at commit, not a watcher started by the listen filter. Use exact provider routing and the SDK stream. Push must work without a framework guard even where tool/poll policy is configured. Acknowledge only accepted IDs before correlated snapshots; stop releases observation without touching the job. Reconnect reads current state. Prove the stdio design under V2, and document app-owned access and the exact listen exception.
- **Non-MCP and operation (G2/G4):** Non-MCP entry points keep native binding, validation, results, errors and lifecycle. A stdio-only launch doesn't bind HTTP. Handle partial bind failure before readiness and clean only owned endpoints/connections/dependencies. Do not equate transport close with task cancellation. No new credentials, OAuth/sign-in requirement, or host wake-up claim.

## Delivery order and boundaries

Work continuously once implementation is authorized. The table shows code and evidence dependencies, **not approval checkpoints**. Run focused tests as slices land; continue ready slices if another one fails. Consolidate only when slices touch the same integration boundary. No staged sign-offs, no swarm startup implied, no release without explicit authorization.

| Slice | Needs | Delivers / owned boundary | Acceptance |
| --- | --- | --- | --- |
| V0 · SDK inputs and fixtures | Scoped official SDK route | Identify and record the [development and release artifact paths](#sdk-artifact-path). Reconcile the catalog against the exact graph. Prepare one installed-consumer fixture for the [mixed tool proof](#first-packed-consumer-proof). If development artifacts are unavailable, proceed on separable docs/tests, not private or mixed SDK pins. | C01, C15 setup |
| V1 · Argsbarg launch and client | V0 package/fixture seam; reviewed Argsbarg interface | Connect Argsbarg tool declarations, launch and client to the SDK internally. Prove the ordinary-tool branch, client negotiation, Argsbarg-only imports, SDK handle cleanup and no global side effects. Run focused non-MCP checks. | `S01/S15/S16/S19/S20`, `CL01–CL03`; C01–C03, C08 focused checks, C10 |
| V2a · Mixed tool and Tasks proof | V1 minimal managed transport seam; applicable Tasks APIs | Use available public Tasks APIs alongside an ordinary tool in the [packed-consumer proof](#first-packed-consumer-proof). Keep the [disposable preview result](research.md#e1d-mixed-native-tool-registrations) separate. | Applicable C04/C06 evidence |
| V1a · Catalog and results | V1 factory and transport fixtures | Native tools, prompts, static/dynamic resources, completion, mutable catalog lifecycle, and native client paging/read/call. Document explicit registration and shared app handlers. Verify the adopted SDK's public result families without depending on unresolved Tasks scope. | `S02–S08`, `CL04–CL07` |
| V1b · Events and extensions | V1 native transport; V1a for catalog-dependent tests | Wire native notify/bus, filter and acknowledgment paths; check typed extensions, custom requests, logs/progress, request isolation and tracing. Extend the shared fixture with core subscription tests for local stop, graceful close and disconnect. | `S09/S10/S12/S13/S21`, `CL08/CL09` |
| V1c · Continuations and cache | V1 factory; V1a for original operations; V1b for invalidation | Expose input-required/response helpers, manual/auto client driver and sealed state; confirm form, URL, embedded sampling and roots. Exercise SDK cache hints/store without default Argsbarg cache. | `S11/S14`, `CL10/CL11/CL16` |
| V1d · Auth and host adapters | V1 HTTP native handler seam | Prove web host/Origin/Bearer/scope and native Node/Express/Fastify/Hono composition. Exercise client OAuth, provider variants and fetch middleware against a local issuer. No new required access configuration. | `S17/S18`, `CL12–CL14` |
| V1e · Wire Skills | V1 factory; V1a resource paths | Show installed native skill catalog, memory/Node sources, paging and client content verification. Keep scaffold/authoring skills untouched. | `S22`, `CL15` |
| V2 · Tasks inventory and verification | Exact SDK artifact | Verify available public SDK Tasks capabilities and applicable clauses. Document missing behavior and v9 migration impact; do not implement gap fixes. | `T01–T04` and C03–C07 as applicable |
| V3 · Protect non-MCP and lifecycle | V1 boundary and V2 teardown contract; baseline assertion inventory can be prepared before both | Preserve non-MCP startup, mirrors, and lifecycle. Resolve MCP launch, admission and relay transfer rows one at a time; verify retained behavior or run the documented alternative. | C02–C03, C08–C09, C16 |
| V4 · Package, migrate and reconcile | V1–V3 integrated and a final packed candidate | Run the named tests once more against shipping bits. Verify docs/examples, migrated manifests and v9 upgrade/rollback. Reopen affected rows after any SDK change; only green tested rows count. | C10–C16; no release or paid host authorization implied |

`S`, `CL` and `T` IDs here are [SDK checklist IDs](sdk-capabilities.md), tested by the matching [named cases](capability-tests.md); `C` IDs are [whole-product verification checks](verification.md). Reuse an assertion across slices only where it actually proves both items. A passthrough that passes needs documentation, not another Argsbarg abstraction.

### SDK artifact path

- **Development:** record the unmodified preview's source revision, artifact digests, installed manifests and resolved graph separately from published npm `2.4.0`. An identical version label does not establish identical contents. Keep the preview pin reversible and its results tied to that graph.
- **Consumer packaging:** in V0 identify a reproducible SDK source that a clean consumer can resolve through the packed Argsbarg package, without a local override or special setup. An upstream npm release is preferred, not prescribed. Record any unresolved packaging issue; do not infer approval to distribute preview artifacts. Reconcile exports, graph and tests against the actual candidate in V4.

### First packed-consumer proof

Use one clean installed Argsbarg app over managed HTTP and stdio. Start with an ordinary tool declared through Argsbarg; add Tasks cases supported by the adopted SDK through Argsbarg. Use synthetic jobs and keep the [mixed tool case](capability-tests.md#first-packed-consumer-fixture) separate from full polling and push evidence. Verify lifecycle outcomes without prescribing app wiring. Missing SDK Tasks behavior does not block the ordinary-tool fixture.

### Adoption and rollback

Initial supported comparison is installed v9.3.0 with the same app operations, provider state and mount paths. Use the [v9 migration table](interfaces.md#v9-migration) to adapt declarations, policy and any local mirror. Target clean install and sequential upgrade; don't bind both versions to the same endpoint or share active watches. Preserve the old package/executable pin, launch/config inputs and app-owned persistence. Check the actual installed runtime/peer graph and document any floor change separately.

Rehearse a failed bind/startup on disposable app-owned state; restore v9 and original config, with no silent rewrite or re-enqueue. Document that v9-issued handles are not guaranteed to work in v10 and no drain is required (D11). If v10 supports push, explain that `mcp.guard` no longer runs for it and show where the app owns access.

Update the existing [v9 security guide](../../../docs/security.md) for v10 (R-U03, C12). Keep the minimal stdio path and optional hosted HTTP recipe. Put the push guard change in the upgrade guidance and show an app-owned access boundary supported by the candidate. No preset, new flag, or guard prerequisite.

### Public documentation

| Checklist rows | Publish and verify |
| --- | --- |
| S01–S16, S19–S21 | [README](../../../README.md#start) leads with a single native tool. [MCP guide](../../../docs/mcp.md) follows with low-level and high-level registration, resources/prompts, notifications/MRTR, native HTTP/stdio types/options and conditional imports. |
| S17–S18, CL12–CL14 | [Security guide](../../../docs/security.md) documents app-owned optional HTTP admission and OAuth, with working SDK adapter examples. No blanket requirement to enable auth or middleware. |
| S22, CL01–CL16 | [MCP guide](../../../docs/mcp.md) links to a runnable native SDK client, opt-in client settings, and a wire Skills example distinct from the existing authoring skills. |
| T01–T04 | [Tasks use case](../../../docs/use-cases/tasks.md) shows native handles, both observation transports, provider ownership and reconnect; link the migration/exception from the MCP and security guides. |
| v9 MCP transfer rows | Document the replacement or retirement of each affected declaration, mount, policy, launch form or relay; do not describe draft interfaces as shipped. |

## Trace to verification

Exact ID intervals below are inclusive and refer only to [the catalog](requirements.md). The [checks](verification.md) give the proof and false-pass controls. `R-H*` rows are conditional claims, not baseline local release requirements. The [clause ledger](tasks-conformance.md#candidate-evidence-ledger) refines R-T34/35; reconcile it independently of the family-level mapping.

| Catalog IDs | Delivery slice(s) | Check(s) |
| --- | --- | --- |
| R-SDK01–02 | V0, V1, V4 | C01, C07, C14 |
| R-SDK03–04 | V0, V1/V1a–V1e, V2, V4 | C14–C16 and [named SDK tests](capability-tests.md) |
| R-W01–05 | V1, V2 | C02, C04, C07 |
| R-W06–07 | V1, V3 | C03, C08 |
| R-A01–06 | V1, V3 | C02, C03, C08 |
| R-A07–21 | V1, V2, V3 | C03, C05, C06, C08 |
| D13; retired R-C01–06 and R-T06–08 | V3, V4 | Verify child/gateway removal from public config, exports, help, docs and templates; retain standalone checks. |
| R-M01–05 | V3 | C09 |
| R-T01–05, R-T10–18, R-T30–32 | V2 | C04, C05, C07 |
| R-T06–09, R-T19–29, R-T33 | V2, V4 | C05, C06, C07, C12 |
| R-T34–35 | V0, V2, V4 | C04–C07, C14 |
| R-L01–10, R-L21–23 | V3, V4 | C08, C10, C11 |
| R-L11–18 | V3 | C08–C10 |
| R-L19–20, R-U01–06 | V4 | C10–C12 |
| R-E01–03 | V1, V2, V4 | C04–C07 |
| R-E04 | V3, V4 | C08, C10, C14 |
| R-H01–09 | V4, only for approved claims | C13, C14 |

## Paper handoff and blockers

The [source-backed plan](interfaces.md#decision-and-boundaries) selects the factory shape; preview APIs still need a compiler/runtime test on the adopted SDK. Start the mixed-tool proof as soon as the minimal managed transport seam exists. No required capability is marked done. When implementation is explicitly requested, use this plan directly; do not require a separate seed review or live-map import.
