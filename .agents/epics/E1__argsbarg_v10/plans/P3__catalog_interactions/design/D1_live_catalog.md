<!-- Rule: This is a technical contract design spec. Follow design/reference.md. Omit unused examples and optional sections. -->
# D1: Live Catalog Technical Design

## Overview

**Problem:** Static files cannot describe every parameterized document, reusable prompt or changing tool set.

**Recommendation:** Expose SDK registration, completion and change events through Argsbarg alongside static guidance.

**Scope:** Server catalog operations, subscriptions and cache hints. Not task status or client-side caching.

**Complexity:** High — listing, invocation and notifications must agree as entries change.

## Current State

**Behavior:** The v9 registry lists a startup set of tools. P1 adds packaged Markdown.

**Shortcoming:** Neither a fixed tool list nor a file per guide represents a live resource template.

**Evidence:** The [registration sketches](../../../../../plans/argsbarg-v10/interfaces.md#registration-and-composition) show upstream mechanisms, not an approved consumer API.

## Proposed Design

### Proposed behavior

An app publishes a prompt and a document family. The caller completes arguments, reads a document and watches just that URI. Disabling a registration removes it from discovery and prevents subsequent calls.

### Proposed architecture

Argsbarg exposes SDK registration handles and filters through its own interfaces. Keep static entries available without a watcher. Use the SDK's change notifications and cache metadata rather than a second catalog or cache service.

### Technical Previews

#### Technical Preview 1: Complete and follow one document (R1, R2)

`guide://topics/{slug}` offers `setup` for `se`. A caller reads `guide://topics/setup`, then receives its update but not an update for `guide://topics/backup`. A `summarize` prompt can complete the same slug and return messages for it.

## Requirements

<!-- Number R, children, technical previews and KD in reading order until sign-off, then freeze.
🟡 Proposed = user-directed draft; 💡 Suggested = additional scope; ✅ Approved = agreed.
Children inherit unless marked. Keep explicit child drafts when approving a parent.
Only study-backed requirements need a Feasibility block; see design/reference.md. -->

### R1: Resolve templates and prompts — 🟡 Proposed

<a id="R1"></a>

Callers can discover both families, complete arguments and receive native resource contents or prompt messages. Packaged guides retain their original URIs.

#### Acceptance

List each family, complete the preview prefix and resolve the selected value. Reject an invalid prompt argument and an unknown resource without invoking an unrelated handler. Read a P1 static document unchanged.

### R2: Observe only active registrations — 🟡 Proposed

<a id="R2"></a>

Expose add, update, disable, enable and removal. A listener sees only accepted filters. Preserve configured server and resource cache hints.

#### Acceptance

Track list and call behavior through each transition. Check acknowledgment before changes, one URI-specific update and no unrelated notification. Stop and disconnect independently; neither should retain a listener. Compare default and per-resource cache metadata without requiring an Argsbarg cache.

## Change Footprint

| Path | Action | Requirements | What changes and why |
| --- | --- | --- | --- |
| `src/mcp/registry.ts` | Modify | R1, R2 | Connect static and dynamic registrations to one catalog. |
| `src/core/types.ts` | Modify | R1, R2 | Expose registration and completion contracts. |
| `src/mcp/registry.test.ts` | Modify | R1, R2 | Exercise mutations alongside static documents. |
| `docs/mcp.md` | Modify | R1, R2 | Show completion, scoped notifications and stop. |
