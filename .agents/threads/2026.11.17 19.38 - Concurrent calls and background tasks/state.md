# State — Concurrent calls and background tasks

The existing Argsbarg thread now has a separate v9 implementation plan. B0 is a bootstrap handoff; the lead accepts it, merges independent evidence and owns dispatch.

## Planned follow-up

Resume [E1: Argsbarg v10](../../epics/E1__argsbarg_v10/README.md) on `v10`. The six-plan roadmap supersedes the single M4 handoff. P1 is the plugin MVP; P2 owns SDK-only Tasks. Use the epic for current gates and the original records below for evidence, not release conditions.

[P1 verification](../../epics/E1__argsbarg_v10/plans/P1__plugin_mvp/verification.md) records the locally verified implementation. The alpha remains a separate publication decision.

### Historical v10 handoff

- [Argsbarg v10 workflow](../../plans/argsbarg-v10/workflow.md): M1 pinned
  `design-r6`. The [modern public SDK checklist](../../plans/argsbarg-v10/sdk-capabilities.md)
  cover client and server; every required row gates release and legacy is inventory only.
  Working Tasks polling/push on both transports also gate release;
  the pinned MCP `2026-07-28` profile has the narrow D5 listen error exception.
  M2 can read public sources and run a disposable local SDK experiment, with
  pinned official npm dependencies if needed. No v10 swarm execution, repo install, fork, paid/live host run
  or product edits authorized. This work does not close the open v9 host checks.
  Active local branch `v10` starts at fixture pin `d6818a0`. The [draft catalog](../../plans/argsbarg-v10/requirements.md)
  remains unverified against v10. The [E1a receipt](../../plans/argsbarg-v10/research.md#e1a-released-sdk-feasibility)
  ruled out the stock entries on both transports. The authorized [E1b probe](../../plans/argsbarg-v10/research.md#e1b-unmodified-listen-pr-feasibility)
  confirmed synthetic push on both transports at the unmodified PR pin, not
  protocol conformance. The missing-capability error is a documented deviation,
  and v10 push does not invoke or require `mcp.guard`. Apps own push access and
  tools/polling keep their guards. Neither listen gap blocks v10; actual app
  integration and packaging are unverified. The [provider spike](../../plans/argsbarg-v10/research.md#e1c-app-shaped-provider-lifecycle)
  delivered events on both transports but left one watcher per provider on stdio.
  [Two upstream comments](../../plans/argsbarg-v10/research.md#draft-upstream-comments)
  are drafted, not posted. No extension without upstream agreement and separate
  product-owner authorization. The [clause ledger](../../plans/argsbarg-v10/tasks-conformance.md#candidate-evidence-ledger)
  tracks HTTP SSE and stdio evidence separately. The SDK checklist tracks
  implementation completion, not publication. [Delivery](../../plans/argsbarg-v10/delivery-spec.md),
  [architecture and previews](../../plans/argsbarg-v10/interfaces.md),
  and [named tests](../../plans/argsbarg-v10/capability-tests.md) define the
  implementation path without routine approval checkpoints. The
  [mixed-tool probe](../../plans/argsbarg-v10/research.md#e1d-mixed-native-tool-registrations)
  proved coexistence with a task handle only when the task tool lacks an ordinary
  output schema. The product owner selected SDK-only Tasks exposure; first-party
  gap-filling is out of scope for this plan. All consumer MCP access goes
  through Argsbarg; direct SDK previews are superseded. Keep declarative tool
  authoring, prefer SDK behavior, and review consequential v9 differences.
  Remove keyed child app
  composition across all surfaces; do not revive the runtime gateway.
  Keep local `mcp call` and one-shot `--relay`.
  v10 does not guarantee continuity for v9-issued handles or require a drain.
  Other consumer interfaces and migrations remain open.
  No required capability
  has passed on a candidate yet. The [v9 security guide](../../../docs/security.md)
  exists in `1136775`; update it for v10 under R-U03. Do not start M4.

### Separate v9 follow-up

- [MCP Tasks push and v9 closeout](plans/2026.11.21%20-%20MCP%20Tasks%20push%20and%20v9%20closeout.md):
  Phase 1 released on [GitHub](https://github.com/bdombro/argsbarg/releases/tag/v9.2.0)
  and [npm](https://www.npmjs.com/package/argsbarg/v/9.2.0) as v9.2.0
  (`789eab4`). It includes Tasks push, polling hardening, the agreed shared Origin
  policy, and strict MCP headers. Phase 2 listener, relay, and docs changes shipped
  in [v9.3.0](https://github.com/bdombro/argsbarg/releases/tag/v9.3.0) (`bba9ae0`).
  The [live checklist](reports/2026.11.21%20-%20v9%20closeout%20checklist.md)
  records the Copilot CLI 1.0.88 stdio smoke: discovery, listing, and a tool call
  passed on MCP `2026-07-28`; the host did not declare Tasks. Four closeout rows
  remain unverified. See the
  [v10 handoff](plans/2026.11.21%20-%20MCP%20Tasks%20push%20and%20v9%20closeout.md#out-of-scope-for-v9-and-handoff-to-v10)
  for deferred OAuth, upstream sign-in, broader interoperability, and Tasks
  parity during the SDK migration.

## Completed plans

- [MCP Tasks polling gaps](plans/2026.11.21%20-%20Close%20MCP%20Tasks%20polling%20gaps.md):
  implemented and locally verified; released in v9.2.0. The checklist records
  the verification and exclusions.
- [v9 implementation](plans/v9-implementation/map.md): completed and released as
  `argsbarg@9.0.0` from commit `89fdf1d`, tag `v9.0.0`.

## Runtime setup

- Workspace: [workspace.md](workspace.md); analysis root, cwd and repository root are the Argsbarg workspace (`.`).
- Mode: Full under the user's pragmatic workflow authorization (2026-11-19 UTC); shared contracts and open API decisions warrant independent refinement.
- Model chain:
  - coordinator/scribe/helper/brief-author/executor/refiner/reviewer `mai-code-2` medium
  - decider `mai-code-2` high
  - lead = current chat configuration (host cannot switch it mid-session)
  - User selected this delegated-role chain (2026-11-19 UTC); launch verification is pending.
- Bus: [bus.db](bus.db); use `scripts/bus.mjs` only. B0 sender: `brief-bootstrap`; handoff recipient: `lead`. Lead owns its listener and verified launch attribution. B0 starts no listeners or watchers.
- Helpers: lead assigns independent plan-doc refinement, a Full-mode coordinator when parallel work is active, and short milestone scribes. No ownership transfers are implied by this draft.
- Workspace trees: unlimited by user authorization (2026-11-19 UTC), subject to measured capacity and cleanup contracts, and not a parallelism target. B0 made none; an existing detached checkout was observed and is not authorized for reuse. Lead counts live trees, checks capacity when assigning one and gives each tree an owner and cleanup contract.
- Estimate: B0, 6 minutes; checkpoint at the six Markdown files and bus. Use B0 bus timestamps for observed activity; no phase-wide estimate or task launches recorded here.
- Instruction loading: host provenance identified repository `AGENTS.md` in this context only; global directives were visible here, but inheritance in later workers is unverified. B0 explicitly read role/host guidance, scoped swarm reference and templates, repo `AGENTS.md` and `README.md`, relevant `docs/` sections and the seed. Repeat the provenance check if the host/context changes. The user explicitly waived and prohibited `thread-memory` recall for this swarm (2026-11-19 UTC); workers must not load, call or substitute for it.

## Authorizations

The user authorized the following workflow (2026-11-19 UTC):

- Branch: use the current branch for swarm work.
- Commit and push: authorized. Tag, version bump, publish, release or deploy: initially no;
  the user later explicitly requested the v9 release, which completed at task 106.
- Installs: authorized after an actual missing-dependency failure; do not install speculatively. No privileged changes or outside services.
- CI and host smoke tests were originally excluded. The later “do smoke test”
  request authorized one isolated Copilot CLI stdio run under a 30-credit cap.
  Other hosts, transports, and live issuer checks were not authorized.
- Source work: B0 has none. Lead may assign in-scope local edits after applicable decision, instruction and refinement gates. No scope or permission expansion without authorization.

## Boundaries

B0 owns this state, the workspace brief, the new bus and the four new plan docs only. Preserve the seed, sibling plans and the lead's existing dirty files (including docs, examples, the justfiles, changelog and thread index). No cleanup, checkout, restore or bulk formatter may overwrite them. Serialize shared-file writes; use explicit handoffs and do not assume a worktree contains uncommitted inputs.

## Decisions

- Firmness: settled seed decisions bind v9; open technical choices remain open. Disposition: keep the seed unchanged as design reference (user, 2026-11-19 UTC). [Architecture](plans/v9-implementation/architecture.md) and [conventions](plans/v9-implementation/conventions.md) absorb the worker-facing contract.

## Closeout

- Final validation task 105 passed: 346/346 core tests, 32/32 template tests, all four
  `create --check` runs, build, package audit and public-symbol parity.
- Release task 106 completed at 2026-11-20 with commit `89fdf1d`, tag and GitHub release
  `v9.0.0`, and npm `argsbarg@9.0.0`.
- Tasks 39 and 78 remain `dropped` as superseded historical work. No task remains active.
- Remaining `.agents/` worktree changes are intentionally outside the release commit.

## B0 checkpoint

- Ready for lead review; the six Markdown files and bus were newly created with no collisions. Compared read-only Git status before and after: all pre-existing dirty paths remained, and only the B0 artifacts appeared. No source edits or worktree creation.
- `node <skill>/scripts/bus.mjs --db <thread>/bus.db log B0 brief-bootstrap …` initialized the bus and recorded timestamped intent. Both `node <skill>/scripts/render-map.mjs <map.md>` and its `--check` variant exited 0 with no problems. A read-only local check found all 31 relative link targets. No task/launch gate, build, product suite or host smoke test was run.

## Historical open items at closeout

- Model, evidence, refinement and launch issues were resolved during execution and are retained
  in accepted task evidence; no closeout action remains.
- Technical choices and blocked external verification: see [architecture](plans/v9-implementation/architecture.md) and [conventions](plans/v9-implementation/conventions.md).
