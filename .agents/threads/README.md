# Threads

Progress: ⬜ not started · 🔄 active · ⏸️ paused · ✅ done · 🚫 abandoned

## 🔄 2026.11.17 19.38 - Concurrent calls and background tasks

Argsbarg v9 implementation completed and released as `9.0.0` from commit `89fdf1d`.
The plan replaced 8.x adapter coupling with native CLI, REST, JSON-RPC, and MCP
declarations, local mirrors, guarded invocation, and build-time child composition.

- [Implementation map](./2026.11.17%2019.38%20-%20Concurrent%20calls%20and%20background%20tasks/plans/v9-implementation/map.md)
- [Thread state and release evidence](./2026.11.17%2019.38%20-%20Concurrent%20calls%20and%20background%20tasks/state.md)
- [Durable memory](./2026.11.17%2019.38%20-%20Concurrent%20calls%20and%20background%20tasks/memory.md)
- [Workspace brief](./2026.11.17%2019.38%20-%20Concurrent%20calls%20and%20background%20tasks/workspace.md)

Planned follow-up:

- 🔄 [E1: Argsbarg v10](../epics/E1__argsbarg_v10/README.md) replaces the [single delivery workflow](../plans/argsbarg-v10/workflow.md). [P1 Plugin MVP](../epics/E1__argsbarg_v10/plans/P1__plugin_mvp/verification.md) is locally verified and awaits a publication decision. The [Engineering Plan](../epics/E1__argsbarg_v10/plans/P1__plugin_mvp/architecture/architecture.md) and [implementation state](../epics/E1__argsbarg_v10/plans/P1__plugin_mvp/implementation/state.yaml) contain the work map and check receipts. [P2 Tasks](../epics/E1__argsbarg_v10/plans/P2__tasks/README.md) delivers basic Streamable HTTP first. v9 closeout remains separate.
- 🛑 [MCP Tasks push and v9 closeout](./2026.11.17%2019.38%20-%20Concurrent%20calls%20and%20background%20tasks/plans/2026.11.21%20-%20MCP%20Tasks%20push%20and%20v9%20closeout.md): Phase 1 shipped in [v9.2.0](https://github.com/bdombro/argsbarg/releases/tag/v9.2.0) (`789eab4`); Phase 2 changes shipped in [v9.3.0](https://github.com/bdombro/argsbarg/releases/tag/v9.3.0) (`bba9ae0`). Copilot CLI 1.0.88 passed core stdio but did not declare Tasks; host Tasks evidence remains open. See the [live checklist](./2026.11.17%2019.38%20-%20Concurrent%20calls%20and%20background%20tasks/reports/2026.11.21%20-%20v9%20closeout%20checklist.md) and [v10 handoff](./2026.11.17%2019.38%20-%20Concurrent%20calls%20and%20background%20tasks/plans/2026.11.21%20-%20MCP%20Tasks%20push%20and%20v9%20closeout.md#out-of-scope-for-v9-and-handoff-to-v10).

Completed follow-up:

- ✅ [MCP Tasks support](./2026.11.17%2019.38%20-%20Concurrent%20calls%20and%20background%20tasks/plans/2026.11.20%20-%20MCP%20Tasks%20support.md): released in `9.1.0`; implementation, gates, and post-release audit complete
- [Pinned MCP Tasks specification](./2026.11.17%2019.38%20-%20Concurrent%20calls%20and%20background%20tasks/specs/2026.11.20%20-%20MCP%202026-07-28%20Tasks%20specification.md): complete official source snapshot at the pinned extension/core commits
- [MCP Tasks compliance audit](./2026.11.17%2019.38%20-%20Concurrent%20calls%20and%20background%20tasks/reports/2026.11.20%20-%20MCP%20Tasks%20spec%20compliance.md): requirement-by-requirement satisfied/not-satisfied catalog
- [v9 design compliance audit](./2026.11.17%2019.38%20-%20Concurrent%20calls%20and%20background%20tasks/reports/2026.11.20%20-%20v9%20design%20compliance.md): design-document decision catalog

- ✅ [Close MCP Tasks polling gaps](./2026.11.17%2019.38%20-%20Concurrent%20calls%20and%20background%20tasks/plans/2026.11.21%20-%20Close%20MCP%20Tasks%20polling%20gaps.md): [architecture](./2026.11.17%2019.38%20-%20Concurrent%20calls%20and%20background%20tasks/plans/2026.11.20%20-%20MCP%20Tasks%20compliance%20architecture.md) implemented, locally verified, and released in v9.2.0

Disposition: the v9.0 implementation map is closed and released. Task 39 was
superseded by 39.1; task 78 was superseded by narrower public reviews. The
documents below remain historical design evidence rather than active plans.

### Historical design record

- [Experiment and initial plan](./2026.11.17%2019.38%20-%20Concurrent%20calls%20and%20background%20tasks/plans/2026.11.17%20-%20Concurrent%20calls%20and%20background%20tasks.md)
- [Next-major design decisions](./2026.11.17%2019.38%20-%20Concurrent%20calls%20and%20background%20tasks/plans/2026.11.18%20-%20Argsbarg%20next%20major%20design%20decisions.md)
- [Next-major app preview](./2026.11.17%2019.38%20-%20Concurrent%20calls%20and%20background%20tasks/plans/2026.11.18%20-%20Argsbarg%20next%20major%20app%20preview.md)
- [8.x gateway bundles vs child mounts](./2026.11.17%2019.38%20-%20Concurrent%20calls%20and%20background%20tasks/plans/2026.11.19%20-%20Gateway%20bundles%20vs%20child%20mounts.md)
- [Guard composition and caller handoff](./2026.11.17%2019.38%20-%20Concurrent%20calls%20and%20background%20tasks/plans/2026.11.19%20-%20Guard%20composition%20and%20caller%20handoff.md)

## Index

| Thread | Meta | Overview |
| --- | --- | --- |
| [server-instructions](e38fc459-0aca-44c0-a653-0e8f6242d51f/)<br>`e38fc459-0aca-44c0-a653-0e8f6242d51f`<br>last: `2026-12-20 11:56:45 GMT` | `2026-12-20 11:56:48 GMT`<br>39 rounds · ~7k tok | Standardized MCP guidance across plugins and chose the v10 migration approach. Runtime guidance and the mcp-resources convention were established, Toolway compatibility was assessed, and Argsbarg v10 work was split into six Epic/Plan phase… |
