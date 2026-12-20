<!-- Rule: This is a technical contract design spec. Follow design/reference.md. Omit unused examples and optional sections. -->
# D1: MCP Client Technical Design

## Overview

**Problem:** A one-shot CLI relay cannot drive a sequence of discovery, calls and follow-up requests.

**Recommendation:** Provide a programmatic client through Argsbarg while keeping the relay a single remote operation.

**Scope:** Modern negotiation, HTTP and stdio, catalogs, subscriptions, request options, cache controls and multi-round-trip input. No gateway, full client CLI or legacy compatibility promise.

**Complexity:** High — sessions, pending requests and application callbacks have distinct lifetimes.

## Current State

**Behavior:** [Local calls and relay](../../../../../../docs/mcp.md#local-mirror-and-relay) invoke a named target locally or remotely.

**Shortcoming:** There is no general client for reading a paged catalog, handling input or retaining subscriptions.

**Evidence:** [Client preview](../../../../../plans/argsbarg-v10/interfaces.md#native-client-and-portable-options) and [D8/D12](../../../../../plans/argsbarg-v10/design.md#current-authority-and-human-choices). Direct SDK imports in sketches are not the public interface.

## Proposed Design

### Proposed behavior

An app chooses a transport, inspects negotiated server capabilities, reads a catalog and calls a tool. It can supply additional input, cancel a request or close the connection. One-shot CLI users need no new client setup.

### Proposed architecture

Use SDK negotiation and codecs internally. Argsbarg exposes options, callbacks and typed results; the app controls consent and cache storage. Coordinate with P3 on catalog events and P5 on authenticated fetch. Never set the process working directory from a peer's roots.

### Technical Previews

#### Technical Preview 1: A call paused for input (R1, R3)

A document tool requests a selection. In manual mode the app sees the request and returns the chosen value with continuation state. In automatic mode a configured callback supplies it. A refusal does not silently select a document.

## Requirements

<!-- Number R, children, technical previews and KD in reading order until sign-off, then freeze.
🟡 Proposed = user-directed draft; 💡 Suggested = additional scope; ✅ Approved = agreed.
Children inherit unless marked. Keep explicit child drafts when approving a parent.
Only study-backed requirements need a Feasibility block; see design/reference.md. -->

### R1: Negotiate and close independent clients — 🟡 Proposed

<a id="R1"></a>

Expose modern pinning and automatic negotiation, server metadata, transport configuration, callbacks, progress, timeout and cancellation. Keep CLI local and remote dispatch distinct.

#### Acceptance

Use controlled stdio and HTTP peers. Record negotiated identity, call a typed tool and reject an unsupported pin. Abort one concurrent call and complete its neighbor. Close owned connections and children. For `mcp call`, prove local policy without a listener and one-shot relay without local fallback on remote failure.

### R2: Consume catalogs and updates — 🟡 Proposed

<a id="R2"></a>

Expose paging, resource and prompt reads, completion, native results, custom operations, filtered notifications and optional response caching.

#### Acceptance

Read two pages without omissions, resolve a template, retrieve prompt messages and reject invalid tool output. Exercise a custom request and notification. With caching enabled, invalidate a changed entry, isolate different callers and stop delivery after unsubscribe. With caching disabled, observe a fresh read.

### R3: Finish multi-round-trip requests — 🟡 Proposed

<a id="R3"></a>

Expose server and client continuation handling for form and URL elicitation, embedded sampling and roots. Preserve app control over manual versus callback-driven responses.

#### Acceptance

Drive both modes to one terminal result with a controlled peer. Cover refusal, cancellation and mismatched continuation state. Verify supplied sampling and roots reach only their request and leave the process working directory unchanged.

## Change Footprint

| Path | Action | Requirements | What changes and why |
| --- | --- | --- | --- |
| `src/mcp/client.ts` | Add, provisional | R1–R3 | Give consumers a client without direct SDK calls. |
| `src/index.ts` | Modify | R1–R3 | Export the public client contracts. |
| `src/mcp/mirror.ts` | Modify if sharing transport | R1 | Preserve one-shot semantics. |
| `src/mcp/client.test.ts` | Add, provisional | R1–R3 | Exercise controlled peers and cleanup. |
| `docs/mcp.md` | Modify | R1–R3 | Contrast the client, mirror and relay. |
