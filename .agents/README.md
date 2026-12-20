# Agent workspace

`.agents/` contains local planning and durable execution evidence. It is not product
documentation, is not packaged, and must stay out of release commits.

Start with [E1: Argsbarg v10](epics/E1__argsbarg_v10/README.md) for the current six-plan roadmap.
The [P1 Plugin MVP](epics/E1__argsbarg_v10/plans/P1__plugin_mvp/verification.md) is implemented and locally verified on `v10`.
Use [threads/README.md](threads/README.md) for active and completed thread
outcomes. Open a thread's `state.md` only after its status and objective match the task.

## Layout

- [epics/](epics/README.md): shared plans, branch ownership and phase status
- `threads/<date HH.MM - title>/state.md`: resume state, authorizations, disposition
- `threads/<date HH.MM - title>/memory.md`: dense durable facts and decisions
- `threads/<date HH.MM - title>/workspace.md`: workspace and checkout facts
- `threads/<date HH.MM - title>/plans/`: standalone plans or plan directories with a `map.md` status surface
- `plans/<plan>/`: earlier planning records, including the shared v10 research and evidence

The [v10 roadmap](epics/E1__argsbarg_v10/README.md#coverage-ownership) tracks
[modern public SDK coverage](plans/argsbarg-v10/sdk-capabilities.md) as implementation scope, not a publication decision.
All consumer MCP access goes [through Argsbarg](plans/argsbarg-v10/design.md#current-authority-and-human-choices); direct SDK consumer previews are superseded.
Declarative tool authoring carries forward; exact v9 syntax and behavior are not required. Keyed child apps are removed across all surfaces; gateway functionality stays out.
Local `mcp call` and one-shot `--relay` carry forward.
v9-issued task handles have no v10 compatibility guarantee or required drain.
[Tasks conformance](plans/argsbarg-v10/tasks-conformance.md) tracks applicable checks
for the [SDK-only Tasks scope](plans/argsbarg-v10/design.md#current-authority-and-human-choices). See the
[API previews](plans/argsbarg-v10/interfaces.md), [original slice definitions](plans/argsbarg-v10/delivery-spec.md)
and [test matrix](plans/argsbarg-v10/capability-tests.md). The
[mixed-tool feasibility probe](plans/argsbarg-v10/research.md#e1d-mixed-native-tool-registrations)
ran on both transports; it did not verify polling or push.
The [guarded-tool probe](plans/argsbarg-v10/research.md#e1e-guarded-declarations-alongside-native-tools)
showed declarative and native tools can coexist; the v9 MCP migration options remain proposals.
The [SDK research](plans/argsbarg-v10/research.md) records successful synthetic push,
the approved listen exceptions, and the tested stdio watch cleanup failure. The
updated [security guide](../docs/security.md) covers SDK stdio and the retained HTTP boundary.
SDK Streamable HTTP and modern Tasks are tracked in the [P2 design](epics/E1__argsbarg_v10/plans/P2__tasks/design/README.md).

## Maintenance

- Keep thread and plan status current with the same terminal state: done, paused,
  abandoned, or superseded.
- Distinguish locally verified changes awaiting release authorization from
  published changes.
- Link the map, state, memory, workspace, and historical decision docs from the
  thread index; do not make future agents infer the thread's outcome.
- Record superseded or skipped work with its replacement pointer instead of deleting
  the history.
- Store only sanitized facts. Never put secrets, credentials, private transcripts,
  or confidential source content in `.agents/`.
