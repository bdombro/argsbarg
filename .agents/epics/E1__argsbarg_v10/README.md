# E1: Argsbarg v10

Branch: `v10`

Start with [P1: Plugin MVP](plans/P1__plugin_mvp/README.md). The aim is to move the eight Node plugins directly from v8 to an SDK-backed v10 without waiting for full SDK coverage. **Tasks is P2**, not a prerequisite for the plugin alpha.

## Plans

The six scopes and their order are agreed. Targets are provisional, not release or implementation authorization. Each plan owns its tests, examples, documentation and evidence. A later plan must not turn an unverified feature into an earlier release claim.

| Plan | Target | Can start from | Deliverable |
| --- | --- | --- | --- |
| [P1 Plugin MVP](plans/P1__plugin_mvp/README.md) | `10.0.0-alpha.1` | v8 consumer contracts and v9 baseline | Tools, modern stdio, instructions, resources and CLI parity for plugins |
| [P2 Tasks](plans/P2__tasks/README.md) | `alpha.2` | P1 | Basic Streamable HTTP first, then modern SDK-supported Tasks |
| [P3 Catalog and interactions](plans/P3__catalog_interactions/README.md) | `alpha.3` | P1 | Mutable catalogs, resource templates, prompts, completions, subscriptions and cache hints |
| [P4 MCP client](plans/P4__mcp_client/README.md) | `alpha.4` | P1 | Client negotiation, transports, operations and multi-round-trip input |
| [P5 Hosting and authentication](plans/P5__hosting_auth/README.md) | `alpha.5` | P1 | Hosted HTTP, authorization and host adapters |
| [P6 SDK completeness and stabilization](plans/P6__completeness/README.md) | `beta.1` | Integrated P1–P5 | Wire Skills, remaining public API gaps, migration and final package evidence |

[Legacy stdio](plans/P1__plugin_mvp/README.md#optional-legacy-stdio) is best effort and does not gate P1 or P2. P3–P5 can proceed independently using controlled peers. Reuse P2's HTTP and observation work where present; agree on shared transport ownership before parallel edits. Pair P3/P4 catalog tests and P4/P5 authenticated-client tests when both sides exist. P2 must not depend on completing the general client, catalog or hosting plans.

## Review and handoff

P1 is [implemented and locally verified](plans/P1__plugin_mvp/verification.md). P2–P6 are in **Design**. Review each plan's `design/README.md` for outstanding outcomes and experimental blockers. The [prior decisions](../../plans/argsbarg-v10/design.md#current-authority-and-human-choices) govern SDK scope, Tasks, and compatibility. Historical decision D1–D13 and verification C01–C16 are separate from plan-local design and task IDs. Publication awaits separate authorization.

Use the `aw-epic` lifecycle (migrated against 4.0.6): Design → Engineering Plan → Implementation. After design approval, freeze design IDs; map each plan's D/R outcomes to A decisions and T/C checks in its Engineering Plan before implementation. No Engineering Plan, implementation state or passing candidate is implied by the old delivery sketches. A plan's acceptance applies to **its** scope; full reconciliation belongs to P6.

## Coverage ownership

Use the [SDK checklist](../../plans/argsbarg-v10/sdk-capabilities.md) for status and the [named tests](../../plans/argsbarg-v10/capability-tests.md) for proof. Each row has one final owner below. Earlier plans own the portions they need, not every variant of a row. Track unverified variants explicitly. Reconcile the preview inventory against the adopted public packages in P1 and again at P6.

| Owner | SDK rows | Earlier delivery slices and checks to reuse |
| --- | --- | --- |
| P1 | S01–S04, S16 | V0, V1 launch, static V1a, V3; C01–C03, C08–C10 on plugin paths. Include cancellation and Zod behavior now. |
| P2 | T01–T04 | Baseline modern Streamable HTTP from S15 and C01–C02 first. V2a, V2 and C04–C07 for Tasks. |
| P3 | S05–S09, S14 | V1a, catalog parts of V1b/V1c; C02, C15. |
| P4 | S11, CL01–CL11, CL16 | V1 client and V1b/V1c client behavior; C02, C09, C15. |
| P5 | S15, S17–S18, CL12–CL14 | Complete S15 on P2's managed HTTP foundation; V1d and C01–C03, C08, C15 for hosted variants. |
| P6 | S10, S12–S13, S19–S22, CL15 | Remaining V1b, V1e, V3/V4; rerun applicable C01–C16 on the packed candidate. C13 requires separate host authorization. |

### Original requirement IDs

Use this routing table alongside the [source catalog](../../plans/argsbarg-v10/requirements.md). Carry each applicable assertion into the owning Engineering Plan; preserve the catalog's retired and conditional entries. A plan-local `R1` does not renumber an existing `R-*` row.

| Source | Route |
| --- | --- |
| R-SDK01–04 | P1 establishes SDK ownership; each owner above supplies its consumer path; P6 reconciles the installed graph. |
| R-W01–07, R-A01–21 | P1 owns declaration and stdio behavior, P2 baseline HTTP and task-specific progress, P3 registration changes and P5 hosted HTTP/admission variants. Compare static and mutable behavior explicitly rather than assuming v9 registry parity. |
| R-T01–35, R-E01–03 | P2 under D5/D7; retain separate HTTP SSE and stdio evidence. R-T06–08 and R-C01–06 stay retired under D13. |
| R-M01–05 | P1 protects CLI consumers; P4 verifies the local mirror and one-shot relay. |
| R-L01–23 | P1 standalone lifecycle, non-MCP regressions, CLI and packaging; P5 listener variants; P6 integrated rerun. |
| R-U01–06, R-E04, R-H01–09 | P2 owns old-handle disclosure; P6 owns adoption, recovery and conditional host claims. Each plan documents changes as they land. |

## Shared records

Keep stable links and evidence in the original directory. This index replaces the [old workflow](../../plans/argsbarg-v10/workflow.md) and [slice order](../../plans/argsbarg-v10/delivery-spec.md) for sequencing, not their historical results.

- [Product decisions](../../plans/argsbarg-v10/design.md) and [requirements catalog](../../plans/argsbarg-v10/requirements.md): preserve dispositions, retired IDs, non-goals and open v9 evidence. The v9 comparator and v8 plugin migration are different exercises.
- [Research](../../plans/argsbarg-v10/research.md) and [API previews](../../plans/argsbarg-v10/interfaces.md): SDK spikes are not packed Argsbarg proofs. Consumers use Argsbarg, not the SDK directly.
- [Tasks clause ledger](../../plans/argsbarg-v10/tasks-conformance.md) and [verification recipes](../../plans/argsbarg-v10/verification.md): preserve failed cases and transport-specific evidence. No preview build is the selected release pin.
- [Thread and prior release history](../../threads/README.md): the v9 closeout stays separate.
