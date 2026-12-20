# P2: Tasks

[E1 roadmap](../../README.md) · Design · [Review and feasibility](design/README.md)

Build on [P1's packed example](../P1__plugin_mvp/design/D1_plugin_mvp.md#R4). Both checkpoints require `2026-07-28`.

1. **Basic Streamable HTTP:** Satisfy [R4](design/D1_task_lifecycle.md#R4) with ordinary tools, resources and stream cleanup. No Tasks provider, hosted adapters or auth setup is needed in the fixture.
2. **Tasks:** Pair an ordinary tool and a task-capable tool in one installed consumer. Prove start, handle and polling first on stdio and Streamable HTTP, then supported input, cancellation and push. Keep unsupported SDK operations as documented gaps under D7.

HTTP acceptance does not depend on Tasks push. If the push feasibility blocker still holds the plan's design gate open, explicitly defer the blocked variant in a reviewed Design scope before freezing the HTTP checkpoint. Preserve the failed evidence and do not claim push works.

## Tasks feasibility study

Use a disposable local fixture against the exact published SDK version being considered. Inventory T01–T04, then check whether a modern task call returns a handle that can be polled to completion. Where push is exposed, start a watch, detach it while the task is active, count remaining watchers, and read the same terminal result without submitting another job. Record SDK versions and outcomes separately for stdio and HTTP SSE; the [prior stdio failure](design/feasibility/F1__watch_cleanup.md#O1) remains evidence against that wiring. No private SDK patches or live sources. This study is proposed, not run.

Use [C04–C07](../../../../plans/argsbarg-v10/verification.md) and the separate [Tasks clause ledger](../../../../plans/argsbarg-v10/tasks-conformance.md). Document supported variants and migration limits with this plan.
