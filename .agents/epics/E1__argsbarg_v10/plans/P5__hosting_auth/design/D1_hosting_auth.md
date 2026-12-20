<!-- Rule: This is a technical contract design spec. Follow design/reference.md. Omit unused examples and optional sections. -->
# D1: Hosting and Authentication Technical Design

## Overview

**Problem:** Hosted apps need SDK HTTP behavior without delegating deployment or identity policy to Argsbarg.

**Recommendation:** Support managed HTTP and application-owned adapters with optional admission and client authentication.

**Scope:** HTTP serving, host integration, OAuth and request middleware. No Argsbarg identity service, required sign-in or live provider enrollment.

**Complexity:** High — HTTP rejection, streaming and shutdown must respect request and resource ownership.

## Current State

**Behavior:** v9 mounts `/mcp`, checks Origin and supplies request-local state to handlers.

**Shortcoming:** Existing middleware and error behavior cannot be assumed to transfer unchanged to SDK adapters.

**Evidence:** Compare [v9 deployment guidance](../../../../../../docs/security.md) with the [host adapter sketches](../../../../../plans/argsbarg-v10/interfaces.md#auth-and-framework-adapters). Neither proves an installed v10 integration.

## Proposed Design

### Proposed behavior

A local app runs without credentials. A hosted app selects a mount, applies its existing policy and supplies caller context to allowed operations. Its client can handle a challenge through a configured provider.

### Proposed architecture

Argsbarg connects SDK request handling to managed listeners or the host's middleware. The host owns policy and borrowed dependencies. Keep HTTP context out of local invocations; use separate request state even when requests overlap. P2's push exception does not change ordinary tool or polling admission.

### Technical Previews

#### Technical Preview 1: Same tool, two deployments (R1, R2)

The local process serves stdio without an HTTP listener. At a hosted mount the same declaration receives an admitted caller, while a rejected request returns the host's challenge before invocation. Stopping the mount leaves the parent app running.

## Requirements

<!-- Number R, children, technical previews and KD in reading order until sign-off, then freeze.
🟡 Proposed = user-directed draft; 💡 Suggested = additional scope; ✅ Approved = agreed.
Children inherit unless marked. Keep explicit child drafts when approving a parent.
Only study-backed requirements need a Feasibility block; see design/reference.md. -->

### R1: Serve managed and embedded HTTP — 🟡 Proposed

<a id="R1"></a>

Expose modern per-request handling, routing, body limits, JSON and SSE through supported Node, Express, Fastify and Hono paths. Preserve the distinction between owned and borrowed resources.

#### Acceptance

On each supported adapter, discover and invoke a tool. Compare a valid response with mismatched routing metadata and oversized input. Abort a stream without disrupting another caller. On partial bind failure report no readiness and release only owned endpoints.

### R2: Apply app-selected admission before dispatch — 🟡 Proposed

<a id="R2"></a>

Expose Host and Origin validation, Bearer challenges, scope checks and middleware without imposing a second mandatory policy. Document responsibility and any changed default.

#### Acceptance

With a configured policy, compare an allowed request, rejected origin, missing authorization and insufficient scope. Verify the expected challenge or denial, zero handler effects on denial and isolated context across two callers. Run the minimal local path without a provider.

### R3: Use optional client authentication — 🟡 Proposed

<a id="R3"></a>

Preserve SDK-supported discovery, registration, code exchange, refresh, grant variants and fetch middleware options through Argsbarg.

#### Acceptance

Use a local issuer and synthetic credentials. Exercise each available [CL12–CL14 variant](../../../../../plans/argsbarg-v10/sdk-capabilities.md#client), including rejection and refresh. Confirm typed failures, request customization, and no credential or private context in framework logs.

## Change Footprint

| Path | Action | Requirements | What changes and why |
| --- | --- | --- | --- |
| `src/mcp/http.ts` | Modify | R1, R2 | Integrate modern HTTP handling and middleware. |
| `src/server/listener.ts` | Modify if ownership changes | R1 | Keep cleanup local to the owning listener. |
| `src/mcp/client.ts` | Coordinate with P4, provisional | R3 | Expose SDK provider and fetch options. |
| `src/mcp/http.test.ts` | Modify | R1, R2 | Compare controlled host behavior and errors. |
| `docs/security.md` | Modify | R2, R3 | Explain policy responsibilities and deviations. |
| `docs/mcp.md` | Modify | R1–R3 | Show minimal and hosted configurations. |
