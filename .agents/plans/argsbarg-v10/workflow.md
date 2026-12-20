# Argsbarg v10 release workflow

> Historical M1–M3 record. [E1 and its six plans](../../epics/E1__argsbarg_v10/README.md) supersede the M4 handoff and delivery order below. Use the plan-local design gates, not this workflow, to resume.

Revision: `workflow-r11` · Design input: [`design-r7`](design.md). Current delivery: [architecture and previews](interfaces.md), [delivery slices](delivery-spec.md), [capability tests](capability-tests.md). Product baseline `v9.3.0` (`bba9ae0ca1cb223a036b6632273733f7ccf9d1c4`); distinct fixture baseline `d6818a08ad80af81f844f83bb7f5f0fa42abd6cd`; local branch `v10` was created at the fixture pin.

Authority: the lead owns acceptance and the product owner owns scope changes. Repository, cwd and effective analysis root are the Argsbarg checkout; M1–M3 artifacts live under `.agents/plans/argsbarg-v10/`. Reuse the [Concurrent calls and background tasks workspace](../../threads/2026.11.17%2019.38%20-%20Concurrent%20calls%20and%20background%20tasks/workspace.md) for handoff. The product owner authorized the local `v10` branch separately and asked to advance the workflow without starting the swarm phase. M2 may read public sources and run disposable local prototypes using pinned unmodified official dependencies, synthetic data and local transports. No product edits, repo installs, paid or live host runs, CI, further branch changes, SDK patches/fork creation, commits, pushes, releases, memory or global settings changes. No live map, bus or listeners. Sanitize artifacts and results: omit secrets, sensitive personal data, raw private transcripts and confidential source. Surface unexpected issues on handoff.

## Contents

- ✅ [1.1 Identify the authoritative inputs](#11-identify-the-authoritative-inputs)
- ✅ [1.2 Recover the problem behind the proposal](#12-recover-the-problem-behind-the-proposal)
- ✅ [1.3 Define goals, priority order, and failure thresholds](#13-define-goals-priority-order-and-failure-thresholds)
- ✅ [1.4 Walk the normal, exceptional, and recovery journeys](#14-walk-the-normal-exceptional-and-recovery-journeys)
- ✅ [1.5 Make boundaries, compatibility, and non-goals explicit](#15-make-boundaries-compatibility-and-non-goals-explicit)
- ✅ [1.6 Iterate with decisions, not a questionnaire](#16-iterate-with-decisions-not-a-questionnaire)
- ✅ [1.7 Describe success before choosing how to build](#17-describe-success-before-choosing-how-to-build)
- ✅ [1.8 Review and pin the design](#18-review-and-pin-the-design)
- [Source index](#source-index) · [Author checks](#author-checks) · [Milestone gates](#milestone-gates)
- [Friction review](#friction-review)

M1 work unit: one SDK-transition product design (app/host core, policy and child ownership, Tasks, adoption). Section receipts carry forward from `design-r1` where unchanged; [1.8](#18-review-and-pin-the-design) records the review and `design-r2` delta. ✅ marks item evidence present, not milestone acceptance. Reopen only affected items when an input changes; keep old evidence with its revision.

## 1.1 Identify the authoritative inputs

Inputs: I1–I8. Owner and gate reviewer: brief author / independent design challenger, then lead.  
Status: ✅ accepted.

- ✅ Record the original ask or a sanitized pointer, the repo/product baseline, and who owns scope.
- ✅ Classify each older design, proposal, ticket, and feedback source as binding, background, or conflicting. Preserve its revision and origin.
- ✅ Identify voices or user groups that might have different needs. If evidence for a group is absent, mark it unknown rather than inventing feedback.
- ✅ Name which choices can be made without asking and which permissions are unavailable. Do not treat agreement to research as permission to build, install, or publish.

Evidence: [source index](#source-index), authority above, and design's [audience and observed behavior](design.md#problem-and-current-experience). Done when a fresh reader can begin within the granted boundary using the named sources.

## 1.2 Recover the problem behind the proposal

Inputs: I1, I3–I7. Owner and gate reviewer: brief author / independent design challenger, then lead.  
Status: ✅ accepted.

- ✅ Describe a concrete current journey and where it fails, slows down, or creates unnecessary work.
- ✅ Separate observed behavior, documented intent, and unverified assumptions. Link observations to a relevant source or receipt.
- ✅ For each proposed mechanism, finish the sentence “we need this so that ...” and write down the outcome. Keep the mechanism only if it is independently binding.
- ✅ Identify behavior users already depend on, even if the request doesn't mention it. Flag disputed behavior for a product decision instead of assuming parity.

Evidence: [current experience](design.md#problem-and-current-experience), I3/I4 and D1–D4. Done when the problem holds even if the first SDK integration approach is rejected.

## 1.3 Define goals, priority order, and failure thresholds

Inputs: I1, I3–I5. Owner and gate reviewer: brief author / independent design challenger, then lead.  
Status: ✅ accepted.

- ✅ Write an outcome for each user-facing goal, including who benefits and how the baseline falls short.
- ✅ Label hard constraints, optimization goals, and tie-breakers. State what wins for the meaningful conflicts.
- ✅ Record a measurable limit where the design supplies one, together with the workload or environment it describes. Do not invent a numeric target to make a vague goal look precise.
- ✅ Write one unacceptable result for each major goal. A reviewer should be able to recognize failure even if implementation proceeded as designed.

Evidence: [G1–G4 and priorities](design.md#vision-goals-and-priorities); no numeric product SLA supplied. Done when conflicting outcomes can be prioritized without guessing.

## 1.4 Walk the normal, exceptional, and recovery journeys

Inputs: I3–I5, I7. Owner and gate reviewer: brief author / independent design challenger, then lead.  
Status: ✅ accepted.

- ✅ For each critical journey, name the actor, starting state, action, visible outcome, and resulting state.
- ✅ Add failure, cancellation, retry, and concurrent cases where they might change the promise. State what may remain partial and what must not.
- ✅ Describe relevant resource and permission limits and what the user sees when they apply. Record how existing data, services, or active work are protected.
- ✅ Compare the journeys for inconsistent terms or states. Decide whether “requested”, “accepted”, “complete”, and “verified” refer to different observations.

Evidence: [B1–B5](design.md#behavior-and-constraints), [S1–S6](design.md#how-well-know-it-works). Done when each advertised action has an outcome or a named open decision.

## 1.5 Make boundaries, compatibility, and non-goals explicit

Inputs: I1, I3–I6. Owner and gate reviewer: brief author / independent design challenger, then lead.  
Status: ✅ accepted.

- ✅ List supported actors, environments, versions, deployment or installation modes, and significant retained interfaces. Identify the first environment to prove if wider support is not promised.
- ✅ Classify each important omission as intentionally out of scope, planned within this release, or proposed later work. Cite the authority for excluding something a user reasonably expects.
- ✅ Name migration, upgrade, coexistence, rollback, and cleanup expectations where relevant. Describe what must survive; leave the procedure to M3.
- ✅ Inspect application-specific obligations: first run, persistence and data loss, accessibility where there is a UI, public interfaces, packaging/deployment, operation, and decommissioning. Record the ones that apply rather than creating speculative requirements.
- ✅ Look for scope disguised as a technical detail: a required new entitlement, incompatible output, forced migration, or a worker needing broader write access.

Evidence: [scope](design.md#scope-and-non-goals), I5, D2–D5. The shipped profile is required subject to D5. D5 approves the push guard migration break and the narrow listen error exception. Sign-in remains uncommitted; no implementation authority follows.

## 1.6 Iterate with decisions, not a questionnaire

Inputs: I1, I3–I7. Owner and gate reviewer: brief author / independent design challenger, then lead; product owner decides scope.  
Status: ✅ accepted; D2/D3 recorded and D4 left open for research.

- ✅ Keep a short record of each behavior-affecting decision: the question, options, recommendation, authority, and affected sections.
- ✅ Ask only about consequential ambiguities the sources or delegated authority cannot settle. Give concrete alternatives and their consequences, and leave the affected promise open while unanswered. The brief records the questions for the lead to route; no answer assumed.
- ✅ For each accepted change, update the behavior, scope, and scenario together; note any earlier wording it supersedes.
- ✅ Send technical questions forward with a decision criterion, not a preferred guess. Name what progress can continue while a decision is open.

Evidence: [D1–D4 and Q1–Q4](design.md#decisions-and-open-questions). The product owner selected justified breaks allowed, shipped profile required, and the bounded local SDK experiment above. A fork is a research candidate, not an accepted delivery strategy.

## 1.7 Describe success before choosing how to build

Inputs: G1–G4, B1–B6, D1–D4 in `design-r4`; I3–I7. Owner and gate reviewer: brief author / independent design challenger, then lead.  
Status: ✅ accepted.

- ✅ Map every major goal and hard constraint to a scenario, a scope decision, or both. Include an end-to-end scenario that exercises more than one component.
- ✅ For every scenario, specify starting conditions, the trigger, positive observations, and a plausible failing outcome.
- ✅ Cover interesting orderings and adjacent failures. Avoid relying on arbitrary waits, invisible internal steps, or success labels as the only oracle.
- ✅ Compare the scenarios to the actual goals. Add an end-to-end scenario if each feature could appear correct in isolation while the experience still fails.

Evidence: [S1–S7](design.md#how-well-know-it-works), including S3's synthetic end-to-end flow, S5's recovery for supported configurations, S7's non-MCP and lifecycle baseline, and S6 conditional on host scope and authorization.

## 1.8 Review and pin the design

Inputs: `design-r1` and `design-r2`, `workflow-r1` and `workflow-r2`, I1–I8, product owner's D2/D3 and experiment selections. Owner and gate reviewer: lead / fresh independent design challenger; lead accepts.  
Status: ✅ `design-r6` scope pinned for M2; see historical changes and D6 below.

- ✅ Before pinning a replacement design, reconcile prior approved decisions against it. In the existing decision section, link each prior decision and mark it **kept**, **replaced** (with rationale and authority), or **reopened** (with owner and what would settle it). A superseded document does not silently supersede all its decisions. Flag missing sources or unclear authority rather than assuming consent.
- ✅ Give a fresh reviewer the draft, original ask, and baseline. Have them reconstruct the problem and flag missing expectations, conflicting requirements, and undocumented exclusions. Ask for one missed expectation, one contradiction, and one proposed mechanism accidentally made mandatory.
- ✅ Resolve findings with the proper authority. Record accepted revisions and any product choice that blocks an affected area.
- ✅ Verify that each binding decision appears in the current text and each deliberately open technical question has a downstream decision to inform.
- ✅ Record the accepted design revision and review evidence in `workflow.md`. Hand M2 the source index and preliminary questions, not a stack mandate beyond the customer's SDK direction.

Evidence: [prior dispositions](design.md#prior-decision-dispositions) and the independent M1.8 read-only challenge of `design-r1`, `workflow-r1`, baseline docs, v9 handoff, and relevant v9 design sections. It found no blocking contradiction; `design-r2` added non-MCP/lifecycle parity, behavior-first admission, explicit engine-ownership evidence, and alternatives if public SDK APIs cannot preserve Tasks. Lead reconciliation for `design-r3` carries those results forward, records D2/D3 across goals, scope, scenarios and prior dispositions, and adds a minimal fork to Q1. Review evidence is for `design-r1`; the lead checked the revisions against the findings and product choices. D4 remains a research candidate, tracked by Q4. The four v9 rows stay with v9 closeout. M2 takes [I1–I8](#source-index) and Q1–Q4 with the authority above; pinning does not authorize product implementation.

Historical `design-r4` targeted working Tasks polling and push on both transports. Current [D7](design.md#current-authority-and-human-choices) selects SDK exposure only; [R-T34 and R-T35](requirements.md#durable-tasks-on-http-sse-and-stdio) preserve the combined scenarios without requiring them as a bundle.

[D8](design.md#current-authority-and-human-choices) supersedes direct SDK use across the consumer-facing plan. Rewrite public interface previews and per-row consumer routes before handoff; leave v9 policy and migration choices open until reviewed. The existing SDK sketches and feasibility receipts remain reference material.

[D9, D12 and D13](design.md#current-authority-and-human-choices) preserve declarative tool authoring, the local mirror and one-shot relay; they remove all keyed child composition and exclude a gateway. Prefer SDK behavior rather than promising exact v9 tool-call parity. Use concrete consumer examples to review consequential differences. Tasks follow-ups remain a separate choice.

[D11](design.md#current-authority-and-human-choices) excludes old-handle continuity and a required drain. Keep a short upgrade limitation and the separate rollback check.

`design-r5` superseded `design-r4` on the two listen issues only: [D5](design.md#current-authority-and-human-choices) makes the v9 surface guard break and exact missing-capability listen error non-blocking. Retain the two-transport push gate and document the app-owned access boundary.

`design-r6` adds D6: all modern public SDK capabilities on both sides are required, not just v9 parity. Legacy is cataloged and outside the gate. Native OAuth and MRTR capabilities are in scope; app-specific sign-in or host claims are not implied. MCP interfaces may change or be removed under the migration contract. This pins scope, not the SDK artifacts, API drafts, or an importable seed.

Current delivery decision: no routine approval checkpoints or separate seed acceptance. Once implementation is authorized, proceed through the [technical dependencies](delivery-spec.md#delivery-order-and-boundaries). Every capability needs a confirming test before its row turns ✅. Failed or unverified capabilities stay open; the checklist neither blocks nor authorizes publishing. No implementation, SDK changes, publication, or swarm startup authorized here.

## Source index

| ID | Loaded source and identity | Authority and limits |
| --- | --- | --- |
| I1 | Intake: “follow the example workflow for v10”; official SDK, broader MCP with deliberate exceptions, and retain shipped Tasks on both transports. [Named example workflow](../../../../terminal-extensions/config-user-home/.agents/skills/swarm-mode/docs/example-workflow.md#m1-write-the-product-design), lines 24–148 and [workflow/design templates](../../../../terminal-extensions/config-user-home/.agents/skills/swarm-mode/docs/example-workflow.md#copyable-templates-and-filled-examples), lines 498–581. | User direction and this bounded work order; no M4 activation or release/host authority. |
| I2 | [AGENTS.md](../../../AGENTS.md), [.agents/README.md](../../README.md), [.agents/threads/README.md](../../threads/README.md); explicitly loaded `~/.agents/skills/swarm-mode/roles/common.md`, `roles/brief-author.md`, and relevant `docs/hosts/copilot/README.md` in that skill; also `~/.agents/skills/app-rewrite/references/prepare-transfer.md`. | Applicable instructions and role scope, not product decisions. `.agents` indexes read-only in this assignment; any later handoff/index updates belong to the owning role. |
| I3 | [README.md](../../../README.md), [docs/decisions.md](../../../docs/decisions.md), [docs/mcp.md](../../../docs/mcp.md), [docs/developing.md](../../../docs/developing.md), [docs/use-cases/tasks.md](../../../docs/use-cases/tasks.md); [CLI](../../../docs/cli-program.md), [HTTP](../../../docs/http-server.md), [schemas](../../../docs/schemas.md), [logging](../../../docs/logging.md), [use-case index](../../../docs/use-cases/README.md), [child apps](../../../docs/use-cases/child-apps.md), [gateways](../../../docs/use-cases/gateway.md), [settings](../../../docs/use-cases/settings.md), and [MCP harness notes](../../../docs/mcp/harness/README.md) with `docs/mcp/harness/{claude-code,copilot-cli,cursor,opencode}.md`. | Current documented contract, not independent evidence for every behavior. Focused source symbol checks in `src/mcp/{dispatcher,registry,http,stdio,mirror,tasks,task-subscriptions}.ts`; not a code, conformance or live harness audit. |
| I4 | [2026.11.21 v9 closeout checklist](../../threads/2026.11.17%2019.38%20-%20Concurrent%20calls%20and%20background%20tasks/reports/2026.11.21%20-%20v9%20closeout%20checklist.md#candidate-checks), selected rows and [intended-host evidence](../../threads/2026.11.17%2019.38%20-%20Concurrent%20calls%20and%20background%20tasks/reports/2026.11.21%20-%20v9%20closeout%20checklist.md#intended-host-evidence). | Historical local/host receipts and approved Phase 2 dispositions. Still open: `V9-A110`, `V9-A245`, `V9-A274`, `V9-P3`. 1.0.88 core stdio with no Tasks declaration; no newer host results. |
| I5 | [2026.11.21 MCP Tasks push and v9 closeout](../../threads/2026.11.17%2019.38%20-%20Concurrent%20calls%20and%20background%20tasks/plans/2026.11.21%20-%20MCP%20Tasks%20push%20and%20v9%20closeout.md#out-of-scope-for-v9-and-handoff-to-v10), including [SDK migration gate](../../threads/2026.11.17%2019.38%20-%20Concurrent%20calls%20and%20background%20tasks/plans/2026.11.21%20-%20MCP%20Tasks%20push%20and%20v9%20closeout.md#sdk-migration-gate). | Approved v10 direction and preservation gate. SDK v2.4.0 observations and linked proposals are historical, not execution or a newly selected SDK. Deferred areas are research candidates. |
| I6 | [2026.11.18 original v9 design](../../threads/2026.11.17%2019.38%20-%20Concurrent%20calls%20and%20background%20tasks/plans/2026.11.18%20-%20Argsbarg%20next%20major%20design%20decisions.md#design-decisions), spot-checked decision index, startup, migration and protocol; [2026.11.20 v9.1.0 design audit](../../threads/2026.11.17%2019.38%20-%20Concurrent%20calls%20and%20background%20tasks/reports/2026.11.20%20-%20v9%20design%20compliance.md#catalog), index and final dispositions; [pinned MCP snapshot](../../threads/2026.11.17%2019.38%20-%20Concurrent%20calls%20and%20background%20tasks/specs/2026.11.20%20-%20MCP%202026-07-28%20Tasks%20specification.md), header and Tasks notification section. | The design and audit are historical. The snapshot pins Tasks `cc9aaac1047a9440b07486e38f37060bbebeef4c` and core `bbc31f8ded5762eae4df115b93942f5e71c8b3a7` as the conformance reference for v10's supported Tasks flows, not a claim that the full spec has been audited. |
| I7 | [Released baseline and fixture recipe](../../../docs/developing.md#mcp-tasks-smoke-test); [fixture](../../../scripts/mcp-tasks-smoke-fixture.ts), [deterministic stdio smoke](../../../scripts/mcp-tasks-smoke.test.ts), [HTTP/stdio subscription checks](../../../src/mcp/task-subscriptions.test.ts). | Local Git confirmed both commit identities, `main` contains the fixture, and committed file names match. Spot-checked stdio test assertions and recipe. Reuse for M2/M3, but stdio smoke is not HTTP, host delivery or wake-up evidence. |
| I8 | [Existing thread workspace](../../threads/2026.11.17%2019.38%20-%20Concurrent%20calls%20and%20background%20tasks/workspace.md); related local checkpoint summaries `004-shared-origin-policy-and-sdk.md`, `005-v9-push-and-closeout.md`, `007-copilot-smoke-launch-blocked.md` for context only. | Reused, not recrawled. Its v9 workspace brief describes a pre-v9 checkout; checkpoint outcome/counts also predate the final receipt. Use released baseline and I4 for product/host facts, not old text or raw logs. |

## Author checks

- Confirmed both full Git identities locally and fixture containment on `main`; inspected the fixture commit file list. No remote tag or npm artifact re-fetch.
- Checked the M1 structure, draft/review state and relative source links; the shorthand `plans/` and `reports/` closeout paths resolve under the nominated thread, not directly under `.agents/`.
- M1 did not run candidate checks. M2 ran [E1a with exact scratch dependencies](research.md#e1a-released-sdk-feasibility), then removed the fixture and its private cache. No Argsbarg build, product suite, template, pack, real host or CI ran. All product/host results remain historical.

## Milestone gates

| Milestone | Input and output revisions | Verdict and gate evidence | Ready next or blocked by |
| --- | --- | --- | --- |
| M1 · Product design | I1–I8 and D6 → `design-r6` | Historical scope record; current authority is [D7](design.md#current-authority-and-human-choices). | SDK coverage required; Tasks gap-filling outside this plan. |
| M2 · Discover and reconcile | [requirements](requirements.md), [research](research.md), [SDK checklist](sdk-capabilities.md), [Tasks clause map](tasks-conformance.md) | 🔄 Source inventory complete at the provisional pin; [E1c](research.md#e1c-app-shaped-provider-lifecycle) failed stdio watch cleanup. | Reconcile against the adopted SDK at V0 and test the publication design at V2. Neither requires a routine sign-off. |
| M3 · Specify delivery and verification | [Architecture and APIs](interfaces.md), [delivery](delivery-spec.md), [verification](verification.md), [named tests](capability-tests.md) | ✅ Planning artifacts written; no v10 capability verified. | Use the plan directly when authorized to implement. |
| M4 · Build and verify | Delivery slices ordered by dependencies | ⏸ Not started; no swarm or new release authorized. | Run focused tests continuously and reconcile every required row on the shipping package. |

The [v9 security guide](../../../docs/security.md) exists in `1136775`, documenting the released v9 behavior. Update it for v10 under R-U03 and verify against the release candidate in C12; the v9 guide itself is not v10 evidence.

### M2 checklist (2.1–2.9)

| Step | Evidence / remaining gate |
| --- | --- |
| 2.1 Inventory | [Modern SDK checklist](sdk-capabilities.md) maps public client/server surfaces from the provisional source. Reconcile package exports and runtime variants again at the adopted pin. Tasks clauses stay separate. |
| 2.2 Reconcile | Added a clause/check crosswalk under R-T34/R-T35; keep disputed wire traces open. `Accept` is a client obligation; extra `content` is schema-permitted on a flat handle. Separately compare the resulting v9/candidate behavior before accepting compatibility. |
| 2.3 Ground | [Versioned source checks and E1a](research.md) ground both entries, core controls, declared output and lower-level results. Consumer floor and optional host claims not proven. |
| 2.4 Generate · 2.5 Sketch | The [option comparison](research.md#fork-decision) preserves earlier alternatives; only the unmodified listen PR is selected for feasibility. No promotion to accepted architecture. |
| 2.6 Plan · 2.7 Run | E1a/E1b and the bounded E1c provider spike complete. D5 applies to two listen limitations; E1c's stdio cleanup is separate and still fails. |
| 2.8 Decide · 2.9 Audit | Native factory is the recommended design, not a frozen API. Verify exact artifact compatibility and, where in scope, stdio event lifetime and client acknowledgment. |

### M3 checklist (3.1–3.9)

| Step | Evidence / remaining gate |
| --- | --- |
| 3.1 Seams · 3.2 Assumptions | Factory, launch/ownership, native client and app policy shown in the [previews](interfaces.md). Expose available native Tasks; no fallback implementation in scope. Existing handles and provider migration remain undecided. |
| 3.3 Delivery · 3.4 Slices | Foundation then separable capability families; V2 early Tasks proofs, V3 regressions/migration, V4 packed release sweep. |
| 3.5 Recipes · 3.6 False greens | Named installed-consumer tests, explicit assertions per capability, and negative controls for shared harness logic. |
| 3.7 Trace | All 42 catalog rows have a named case and a delivery slice. Determine Tasks applicability under D6/D7; reopen affected rows after SDK drift. |
| 3.8 Challenge · 3.9 Seed | No additional review or seed checkpoint required. Validate through runnable examples, capability tests and end-to-end migration checks. |

## Friction review

Source and contract review of the proposed stack and inherited v9 surfaces. Modern public SDK coverage is in implementation scope; specific migration recommendations below remain proposals. Prefer letting a working SDK feature through unchanged over requiring an Argsbarg equivalent.

| Priority / status | Friction found | Recommendation / limit |
| --- | --- | --- |
| 1 · 🔄 SDK features and client versions | [D6](design.md#current-authority-and-human-choices) now makes modern public capabilities required. v9 fixes the revision and the [catalog](../../../docs/decisions.md#fixed-discovery-catalogs) is static. | Use the native composition path for dynamic registration, resources/prompts and the client. No new legacy engine or old-host gate. |
| 2 · ❓ HTTP integration | V9 has fixed mounts, its own Origin policy, and routing header checks. | Keep `/mcp` as a convenience; allow app-owned native mounts and opt-in admission. Preserve REST behavior and necessary wire checks; don't impose an extra MCP `Accept` veto, Origin configuration layer, or header dialect. |
| 3 · 🚫 Credentials when mounting children | v9 scoped credential prefixes made mounted policy harder to reuse. | Superseded by D13: no child routing or credential prefixes in v10. Standalone request isolation remains required. |
| 4 · ❓ Deployment options | [One MCP transport per process](../../../docs/decisions.md#selected-service-transport) rejects combined launch. The [Unix socket contract](../../../docs/http-server.md#listener-settings) mandates a serving-user directory with `0700`, precluding deliberately group-shared sockets. Both are v9 choices, not general MCP requirements. | Keep today's simple launch defaults. Assess explicit composition only for a real deployment; distinguish path ownership, collision rejection, and cleanup from deployment-owned socket permissions. Don't add a new launcher or change safe defaults just to remove a theoretical constraint. |
| 5 · ❓ Schema and dependency friction | [Zod 4](../../../docs/schemas.md) is the convenience path. The preview's high-level SDK path rejected native task handles for tools with an ordinary output schema; the public lower-level path accepted the handle ([E1b](research.md#e1b-unmodified-listen-pr-feasibility)). A narrower transitive Zod range could also change installation behavior. Double validation in integrated v10 is a risk, not an observed result. | Keep useful authored schemas and validate once at the appropriate layer. Don't require a looser schema or second declaration to use Tasks; measure the real packed peer/runtime graph. Let native SDK registration carry native schemas if feasible instead of making Argsbarg support every validator. **Cost:** medium; verify normal and task results independently. |
| 6 · ❓ Carrying custom Tasks mechanics forward | V9 has hard-coded [watch and concurrent subscription caps](../../../src/mcp/tasks.ts#L348) and a [mount namespace reservation](../../../src/mcp/tasks.ts#L747) that can reject a root-provider ID. Those are implementation choices, not MCP requirements. | Preserve cleanup and bounded resource use without automatically copying caps on top of SDK controls. Keep exact routing and issued IDs readable; avoid new constraints on app-local IDs. Revisit namespacing only if there is a migration-safe change with a real benefit. **Cost:** low to avoid redundant caps, high to change persisted IDs. |
| 7 · ❓ Happy path and opt-ins | The [README quickstart](../../../README.md#start) leads with all four surfaces and guard/token code. Tasks already permits polling without `watch`; [relay](../../../docs/cli-program.md#local-mirrors-and-relays) is deliberately one shot. | Show one runnable MCP tool and launch first; put guards, HTTP, children and Tasks in opt-in examples. Keep one-shot relay explicit; don't overload it with hidden discovery or fallback. Use the SDK when an app needs a full client. **Cost:** low for docs. |

Keep the boundaries that directly prevent unintended effects: no implicit publication of CLI commands, no ambiguous provider fallback, no automatic remote-to-local execution, and no job cancellation on stream closure. No SDK/native feature shown in this review is considered verified in Argsbarg.
