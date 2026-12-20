<!-- Rule: This is a technical contract design spec. Follow design/reference.md. Omit unused examples and optional sections. -->
# D1: SDK Completeness and Stabilization Technical Design

## Overview

**Problem:** Separate prerelease results do not establish that one install supports the claimed SDK surface or a safe upgrade.

**Recommendation:** Complete Wire Skills and remaining SDK coverage, then reconcile every claim against the same packed candidate.

**Scope:** Modern public capabilities, integration, packaging, migration and rollback. No legacy engine, replacement for missing upstream Tasks features, automatic publication or unapproved host sessions.

**Complexity:** High — final package exports, runtime behavior and migration evidence must agree.

## Current State

**Behavior:** The existing catalog compares v9 with an SDK preview. v9 includes scaffolding and authoring skills, not the modern wire extension.

**Shortcoming:** A preview API, a standalone SDK probe or an earlier alpha may differ from the final dependency graph.

**Evidence:** [Coverage inventory](../../../../../plans/argsbarg-v10/sdk-capabilities.md) and [Wire Skills sketch](../../../../../plans/argsbarg-v10/interfaces.md#wire-skills) are planning inputs, not test results.

## Proposed Design

### Proposed behavior

An installed app can publish and consume skills without direct SDK imports. Maintainers can identify what works, what remains unsupported and how to restore the previous version.

### Proposed architecture

Use P3 resource handling and P4 client operations for the SDK Skills extension. Reconcile public exports, options, wire behavior and release documentation with the shared inventory. Keep existing authoring skills distinct from the wire catalog.

### Technical Previews

#### Technical Preview 1: One candidate, two roles (R1, R2)

An installed server exposes a test skill with two files. An installed client lists the skill, reads one file and checks its content. A successful server listing alone leaves the client row open. Changing the SDK pin reopens affected results.

## Requirements

<!-- Number R, children, technical previews and KD in reading order until sign-off, then freeze.
🟡 Proposed = user-directed draft; 💡 Suggested = additional scope; ✅ Approved = agreed.
Children inherit unless marked. Keep explicit child drafts when approving a parent.
Only study-backed requirements need a Feasibility block; see design/reference.md. -->

### R1: Publish and read Wire Skills — 🟡 Proposed

<a id="R1"></a>

Expose SDK-backed skill sources, paging, resource serving and client verification through Argsbarg.

#### Acceptance

List paged in-memory and Node-backed fixtures, read a known file, reject missing content and observe a failed verification for changed bytes. Record independent evidence for S22 and CL15.

### R2: Account for every modern public capability — 🟡 Proposed

<a id="R2"></a>

Complete remaining notification, extension, codec, schema-provider and instrumentation coverage. Compare all plan results with the actual package graph, not just the preview's row count.

#### Acceptance

For each applicable public export and option, identify its Argsbarg entry point, named installed-consumer case and observed result. Cover S10, S12–S13 and S19–S21, including variants used only partially in P1–P5. A direct SDK import, unsupported operation or stale receipt cannot count as a pass. Keep D5 exceptions and D7 limitations visible.

### R3: Demonstrate upgrade and recovery — 🟡 Proposed

<a id="R3"></a>

Preserve standalone CLI, REST, JSON-RPC, local and relay behavior. Explain retired child composition, configuration changes, supported versions and v9 handle limitations.

#### Acceptance

Install the packed candidate in a clean consumer, run the shipped examples and reconcile applicable [C01–C16 checks](../../../../../plans/argsbarg-v10/verification.md#checks-and-disproofs). Reject old keyed-child configuration explicitly. Rehearse a failed startup and restore the original v9 package and config without rewriting provider state or duplicating jobs. Report host evidence only for authorized, exercised combinations.

## Change Footprint

| Path | Action | Requirements | What changes and why |
| --- | --- | --- | --- |
| `src/mcp/skills.ts` | Add, provisional | R1 | Connect public Skills operations to Argsbarg. |
| `src/index.ts` | Modify | R1, R2 | Expose the remaining public capabilities. |
| `src/index.test.ts` | Modify | R1, R2 | Exercise public imports and results. |
| `README.md` | Modify | R2, R3 | Point to verified install and migration paths. |
| `docs/mcp.md` | Modify | R1–R3 | Document supported variants and limitations. |
| `docs/security.md` | Modify | R3 | Reconcile deployment guidance against the candidate. |
