# Design

Review basic Streamable HTTP separately from Tasks behavior and the failed observation cleanup experiment.

<!-- Status sync derives approval, experimental risk, the gate and outstanding items. -->
**Approval:** 4 awaiting review

**Feasibility:** Blocked by experimental evidence

**Design Gate: 🛑 blocked**

<!-- design-review -->
## Needs review

- [D1/R1](D1_task_lifecycle.md#R1) Address committed work exactly once — 🟡 Proposed
- [D1/R2](D1_task_lifecycle.md#R2) Stop observing without cancelling work — 🟡 Proposed
- [D1/R3](D1_task_lifecycle.md#R3) Describe the actual SDK boundary — 🟡 Proposed
- [D1/R4](D1_task_lifecycle.md#R4) Serve ordinary tools and resources over Streamable HTTP — 🟡 Proposed
<!-- /design-review -->

Status key: ⬜ open · 🛑 blocked · ✅ verified

## Documents

| ID | Document | Role |
| --- | --- | --- |
| D1 | [Streamable HTTP and task lifecycle](D1_task_lifecycle.md) | Technical design for the two checkpoints |
| F1 | [Watch cleanup](feasibility/F1__watch_cleanup.md) | Prior experiment; failed stdio stop |
