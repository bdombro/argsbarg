<!-- Rule: This is a technical contract design spec. Follow design/reference.md. Omit unused examples and optional sections. -->
# D1: Plugin MVP Technical Design

<!-- Design IDs frozen -->

## Overview

**Problem:** Migrating from v8 must not strand the plugins' CLI callers or make agents depend on checkout files for instructions.

**Recommendation:** Ship the tool and resource paths used by the eight plugins before expanding the SDK surface.

**Scope:** Explicit tools, stdio, guidance, hooks, CLI, packaging and retained non-MCP behavior. No v9 plugin port, hosted MCP rollout, Tasks or full client API.

**Complexity:** High — the same executable serves script callers and concurrent MCP requests.

## Current State

**Behavior:** v8 derives tools from commands. Six Node plugins explicitly register Markdown resources using the [v8 resource pattern](https://github.com/bdombro/argsbarg/blob/v8.3.0/docs/mcp.md#custom-resources). The miner invokes other plugins with JSON arguments. Toolway lists and calls tools; it does not include each source's instructions in the gateway handshake.

**Shortcoming:** v9 accepts server instructions as a string in `mcp.instructions` but has no equivalent resource registry. Toolway's v1 client sends `initialize`, which a modern-only server rejects.

**Evidence:** Compare [v9 registration](../../../../../../src/mcp/registry.ts) and the [guarded tool experiment](../../../../../plans/argsbarg-v10/research.md#e1e-guarded-declarations-alongside-native-tools). The `fafc80c` stdio handshake changes are not SDK adoption or a compatibility promise. A Toolway source connection needs its own modern-capable client; passing an SDK fixture cannot establish that connection.

## Proposed Design

### Proposed behavior

Authors share Zod schemas and handlers between independently declared CLI commands and tools. They can supply a short plain-text instruction string and explicitly register longer guides when useful. Agents find a guide from a tool description and read it by URI without shell access. Existing scripts can still invoke the CLI directly.

### Proposed architecture

The official SDK owns protocol framing and dispatch. Argsbarg owns declarations, invocation context, lifecycle and packaging. Use the same app-declared resource entries for the native catalog and tool-facing reader. The app chooses how to supply content. Keep tool schemas in code. Expose only Argsbarg imports to plugin authors.

### Technical Previews

#### Technical Preview 1: One source for two readers (R2)

A shop app sets its instructions to `Read shop-assistant://sites/demo before using the demo site.` It explicitly registers that URI as `text/plain` with content from a bundled string. A resource-aware client calls `resources/read` with the URI. A tool-only client calls `mcp_resource_read` and gets the same text. The app could supply Markdown instead without changing how the agent reads it.

#### Technical Preview 2: Preserve a script boundary (R3)

A caller sends `messages` and a single JSON argument to the Messenger executable. It reads the same JSON page as before. The CLI declaration does not publish unrelated maintenance commands as MCP tools.

## Key Decisions

### KD1: Let apps supply instructions and resources explicitly — approved

<a id="KD1"></a>

**Decision:** Keep `mcp.instructions` as a string and restore explicit resource registration with app-chosen URIs and content. Inline text is enough for the minimal example. Apps can load or bundle files if they want; Argsbarg does not scan directories, reserve filenames or require Markdown. Reject duplicate registrations.

Use standard MCP [`resources/list` and `resources/read`](https://modelcontextprotocol.io/specification/2026-07-28/server/resources#protocol-messages) as the primary API. When resources exist, expose the Argsbarg `mcp_resource_read` tool as a fallback over the same registry, not as a protocol method.

**Why:** v8 apps already choose their guide URIs and content explicitly. Native methods serve resource-aware clients; the fallback lets agents read guides through gateways that only forward tool calls, such as Toolway today.

**Why not:** Automatic discovery saves registration code for apps with many guides, but adds a folder convention and packaging rules to the framework. Apps that want discovery can generate their own registrations.

**Complexity: Low** — no new discovery or file-packaging mechanism.

## Requirements

<!-- Number R, children, technical previews and KD in reading order until sign-off, then freeze.
🟡 Proposed = user-directed draft; 💡 Suggested = additional scope; ✅ Approved = agreed.
Children inherit unless marked. Keep explicit child drafts when approving a parent.
Only study-backed requirements need a Feasibility block; see design/reference.md. -->

### R1: Declare and invoke tools through Argsbarg — ✅ Approved

<a id="R1"></a>

Preserve public names, descriptions, annotations, Zod-derived input/output schemas, structured and rich results, errors and CLI-only exclusions. Serve `2026-07-28` over stdio without opening a listener.

#### Acceptance

From an installed consumer, use `2026-07-28` to discover, list and call a declared tool. Confirm the expected typed result, single dispatch, no handler call on invalid input or denial, no CLI-only tools and no diagnostics on protocol stdout.

### R2: Read guidance without the checkout — ✅ Approved

<a id="R2"></a>

Keep instructions separate from listed documents. Expose the same URI catalog to native clients and tool-only clients. Put searchable terms and guide pointers early in tool descriptions.

#### Acceptance

Launch the agent-plugin example bundle from another directory. Verify the configured instructions appear in discovery, not the resource list. Check that `resources/list` shows an explicitly registered URI and that `resources/read` and the fallback tool return the same guide. An unknown URI cannot read arbitrary files. Reject duplicate URIs rather than serving an ambiguous guide. The minimal stdio path needs no resource setup. Confirm the fallback tool's description carries an early, searchable guide pointer.

### R3: Preserve script and request behavior — ✅ Approved

<a id="R3"></a>

Keep JSON CLI invocation, flags, exit status, invocation-aware hooks, readiness, per-call locals, cancellation and error reporting. Retain ordinary nested commands; remove keyed child composition per [D13](../../../../../plans/argsbarg-v10/design.md#current-authority-and-human-choices).

#### Acceptance

Use the CLI example to verify JSON output and failure exits. Run overlapping calls with different locals; abort one and verify only its operation stops. Verify a readiness failure is visible and a failed invocation reaches the configured reporter. Existing REST and JSON-RPC apps work without opting into MCP; retired child configuration fails explicitly.

### R4: Demonstrate and test the MVP with shipped examples — ✅ Approved

<a id="R4"></a>

Use the shipped [agent-plugin](../../../../../../examples/agent-plugin/README.md) and [CLI](../../../../../../examples/cli/README.md) examples as both runnable authoring guides and test fixtures. The plugin use cases below inform coverage; they do not require eight ports, separate fixtures or a per-plugin report. Actual migrations and Toolway validation remain separate.

#### Acceptance

Run the relevant example tests for R1–R3 and add focused assertions to existing tests where coverage is missing. Install the packed candidate in a clean copy of the agent-plugin example and launch its bundle with the manifest's arguments from outside the checkout. Discover the server, call a tool and read a packaged guide without direct SDK imports in the example or Tasks enabled. The same example documents the path; this smoke check proves the package and bundle, not live plugin parity.

| Consumer | Additional case that must survive |
| --- | --- |
| Facebook Messenger | JSON `messages` page consumed by the miner |
| Brave History | Read-only tool call without a guide directory |
| Obsidian | CLI JSON result and conventions URI |
| Google Workspace | Contacts guide and abortable child invocation |
| Google Places | Injected request context and cancellation |
| gdocsmith | Invocation-specific artifact workspace |
| Personal Log | Database readiness, hook isolation and shared todo policy |
| Shop Assistant | Nested site/category guides and CLI-only session commands |

## Change Footprint

| Path | Action | Requirements | What changes and why |
| --- | --- | --- | --- |
| `package.json` | Modify | R1, R4 | Declare the selected, consumer-resolvable SDK packages. |
| `src/core/types.ts` | Modify | R1–R3 | Define app-owned declarations and context. |
| `src/mcp/stdio.ts` | Modify | R1, R3 | Use SDK dispatch and close owned resources. |
| `src/mcp/registry.ts` | Modify | R1, R2 | Bind declared tools and both resource access paths. |
| `src/runtime/invoke.ts` | Modify | R3 | Preserve hook, failure and cancellation behavior. |
| `src/runtime/children.ts` | Remove keyed composition | R3 | Keep normal command nesting distinct. |
| `examples/agent-plugin/src/app.ts` | Modify | R2, R4 | Show explicit instructions and a bundled resource without direct SDK imports. |
| `docs/mcp.md` | Modify | R1–R4 | Document minimal launch, guidance and compatibility limits. |
