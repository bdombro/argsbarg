# F1: Does stopping a stdio watch release provider state?

<!-- Rule: Follow docs/document-authoring.md. Link shared setup and prior evidence instead of repeating it. -->

## Study metadata

| Field | Value |
| --- | --- |
| ID | F1 |
| Status | not feasible |
| Outcome | disproved |
| Requirements | D1/R2 |
| Evidence kind | experiment |
| Presentation | pending by user — rich, outcome-centered report review |

## Scope

This carries forward the E1c result for **the tested wiring only**. It is not a new run or a verdict on later SDK versions.

## Outcomes

<!-- Rule: Add one O<n> subsection per independently provable claim. O IDs are stable within this study. -->

| ID | Outcome | Result |
| --- | --- | --- |
| [O1](#O1) | 🛑 Stdio stop detaches the tested provider watchers | `disproved` |

### O1: Stdio stop detaches the tested provider watchers

<a id="O1"></a>

#### Required outcome

Explicitly stopping a subscription releases all its provider watchers.

#### Acceptance conditions

Zero active watchers per provider after stop. Any remaining watcher fails the experiment.

#### Method

The [E1b environment](../../../../../../plans/argsbarg-v10/research.md#e1b-unmodified-listen-pr-feasibility) used the unmodified `7b9b883` preview on macOS arm64 and Node 26.13.1. E1c followed two synthetic providers with distinct namespaces through acknowledgment, notifications and stop. HTTP SSE was the comparison for private stdio streams.

#### Evidence

[E1c receipt, including the fixture fingerprint](../../../../../../plans/argsbarg-v10/research.md#e1c-app-shaped-provider-lifecycle): exit `1`; HTTP SSE retained zero watchers, stdio retained one per provider.

#### Findings

The stdio helper consumed cancellation without exposing teardown to the tested extension. Event delivery did not establish cleanup.

#### Result

🛑 **Result: disproved**

Both stdio providers retained work owned by the stopped listener.

#### Scope and limitations

No packed Argsbarg app, adopted SDK candidate or live host was tested. HTTP success cannot substitute for stdio.

## Overall result

Status: not feasible Outcome: disproved

Remaining gap: Demonstrate public stdio teardown during active work and subsequent terminal readback without a second submission.

## Recommendation

Run another study against the adopted SDK before selecting a push implementation.

## Decision impact

Do not reuse this wiring as proof for [D1/R2](../D1_task_lifecycle.md#R2). If the SDK lacks a supported route, record that gap under D7; no private patch or new engine.

## Reusable artifacts

Reuse the [original provider scenario](../../../../../../plans/argsbarg-v10/research.md#e1c-app-shaped-provider-lifecycle). The disposable fixture was removed.

## Invalidators

A different SDK artifact, transport helper or watcher ownership model requires separate evidence. Preserve O1 as the historical result.

## Requirements satisfied

D1/R2 remains blocked by F1/O1 for the tested path.
