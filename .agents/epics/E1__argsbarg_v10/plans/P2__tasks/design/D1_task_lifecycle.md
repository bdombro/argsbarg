<!-- Rule: This is a technical contract design spec. Follow design/reference.md. Omit unused examples and optional sections. -->
# D1: Streamable HTTP and Task Lifecycle Technical Design

**Design Feasibility: 🛑 blocked**

## Overview

**Problem:** Long-running calls need durable identity and observable progress without confusing a closed connection with a cancelled job.

**Recommendation:** Ship basic Streamable HTTP first, then expose the adopted SDK's available Tasks capabilities through Argsbarg. Report unsupported variants rather than building a second engine.

**Scope:** Basic modern Streamable HTTP, then task submission, progress, polling, input, cancellation and push as supported. No legacy transport, framework job store, general-purpose client or new push guard. P5 owns broader hosting and authentication.

**Complexity:** High — provider state outlives the listener.

## Current State

**Behavior:** v9 has custom Tasks dispatch. A preview delivered synthetic events over HTTP SSE and stdio.

**Shortcoming:** The preview retained watchers after stdio cancellation. An ordinary output schema also rejected the tested task handle.

**Evidence:** [E1c and E1d](../../../../../plans/argsbarg-v10/research.md#e1c-app-shaped-provider-lifecycle) describe the exact experiments. Neither established a supported shipping SDK version.

## Proposed Design

### Proposed behavior

An HTTP client finds and calls the same tools and reads the same guides as a stdio client, without configuring Tasks. With Tasks available, a caller starts work once, follows its ID and can stop watching without stopping the job. Explicit cancellation targets the job.

### Proposed architecture

Argsbarg serves the same declarations through the SDK's managed Streamable HTTP entry or the P1 stdio launch. The provider owns commitment, lookup and durable results. Keep tool and polling policy separate from app-owned push access. Use [D5, D7 and D11](../../../../../plans/argsbarg-v10/design.md#current-authority-and-human-choices) for exceptions, unsupported operations and old handles.

### Technical Previews

#### Technical Preview 1: The same app over Streamable HTTP (R4)

Launch the packed example in HTTP mode on loopback. A modern client discovers the service, lists and calls the example tool, and reads the same guide served over stdio. No task provider participates.

#### Technical Preview 2: Disconnect while work continues (R1, R2)

One call yields a handle. A listener receives an acknowledgment and a working snapshot, then detaches. The provider finishes while nobody listens. A new caller reads the terminal state using the same handle, not another submission.

## Requirements

<!-- Number R, children, technical previews and KD in reading order until sign-off, then freeze.
🟡 Proposed = user-directed draft; 💡 Suggested = additional scope; ✅ Approved = agreed.
Children inherit unless marked. Keep explicit child drafts when approving a parent.
Only study-backed requirements need a Feasibility block; see design/reference.md. -->

### R1: Address committed work exactly once — 🟡 Proposed

<a id="R1"></a>

Expose supported handle, polling, progress, input update and cancellation paths. Reject a task-only request without negotiated support before creating work.

#### Acceptance

Exercise ordinary and task calls together on both transports. For each supported operation, confirm one commit, immediate lookup, isolation between providers, explicit cancellation and terminal readback. Denied calls and stale updates must not create or mutate another job. Test ordinary output validation independently of handle recognition.

### R2: Stop observing without cancelling work — 🟡 Proposed

<a id="R2"></a>

Where the SDK supports push, correlate updates to the accepted subscription. Free listener-owned state on stop and disconnect.

#### Acceptance

On HTTP SSE and stdio separately, acknowledge only accepted IDs before events, stop during active work and require zero residual watchers. Complete the same job and confirm reconnect or polling observes its terminal result. Polling alone is not push evidence.

**🛑 Feasibility — blocked**

Remaining gap: Stop an active stdio watch with zero retained provider watchers, then read the same job's terminal result.

- [F1/O1](feasibility/F1__watch_cleanup.md#O1) — Stdio stop detaches the tested provider watchers: disproved

**How it satisfies**

[F1/O1](feasibility/F1__watch_cleanup.md#O1) rules out the tested stdio wiring. Recheck the adopted SDK before claiming a replacement works.

### R3: Describe the actual SDK boundary — 🟡 Proposed

<a id="R3"></a>

Identify supported operations by artifact and transport. App-owned push access does not call `mcp.guard`. No guarantee applies to handles issued by v9; no pre-upgrade drain is required.

#### Acceptance — Required

Map each SDK T01–T04 variant to evidence or a documented gap. Show that tool and polling denials still precede effects. Do not count the D5 listen exception as conformant or extend it to other methods.

#### Acceptance — Diagnostic

Record actual responses to a listen request missing the Tasks capability on both transports, including HTTP status where applicable, error data and acknowledged subset.

### R4: Serve ordinary tools and resources over Streamable HTTP — 🟡 Proposed

<a id="R4"></a>

Expose the SDK's modern Streamable HTTP through Argsbarg. Support ordinary JSON and SSE responses without enabling Tasks. This checkpoint does not require a passing Tasks push experiment.

#### Acceptance

Launch the packed P1 example on a loopback HTTP endpoint with no Tasks provider. Use a `2026-07-28` client to discover the server, list and call a tool, and list and read a guide. Exercise an SSE result and disconnect during a separate active stream. Verify the latter releases the request's resources and leaves another tool call able to finish. Reuse the packed stdio example's expected tool and resource results.

## Change Footprint

| Path | Action | Requirements | What changes and why |
| --- | --- | --- | --- |
| `src/mcp/tasks.ts` | Modify | R1 | Route supported operations to the owning provider. |
| `src/mcp/task-subscriptions.ts` | Modify if push supported | R2 | Tie listener cleanup to observation, not job lifetime. |
| `src/mcp/http.ts` | Modify | R1, R2, R4 | Supply managed Streamable HTTP before adding Tasks over SSE. |
| `src/mcp/http.test.ts` | Modify | R4 | Verify ordinary discovery, calls, resource reads and stream cleanup. |
| `src/mcp/stdio.ts` | Modify | R1, R2 | Separate request, observation and job cancellation. |
| `docs/mcp.md` | Modify | R4 | Show the minimal modern Streamable HTTP launch. |
| `docs/use-cases/tasks.md` | Modify | R1–R3 | Show supported operations and limits. |
| `docs/security.md` | Modify | R3 | Document push access responsibility and deviations. |
