# Common implementation context

P1 makes the shipped agent-plugin example a packed Argsbarg consumer of modern SDK-backed stdio. Follow [D1](../design/D1_plugin_mvp.md), [MCP decisions](topics/mcp.md), and the [coverage ledger](requirements.yaml). P2 owns SDK Streamable HTTP and modern Tasks.

## Entry points

- `argsbarg(spec)` builds standalone catalogs and preserves app-specific guards and hooks. Untyped keyed child config fails explicitly before any declaration runs.
- `app.run()` with `serve mcp --stdio` calls `serveMcpStdio`, which mounts the internal SDK server. Apps keep importing only Argsbarg and Zod.
- `tools/call` and native resource reads use the same registry invocation boundary. The fallback runs as an ordinary tool. CLI commands remain independently declared.
- The existing builtins retain local `mcp call` and one-shot relay. Old HTTP resource fallback visibility follows its tool catalog, middleware and guard. Native resource methods in P1 are on SDK stdio.
- The package proof launches the built `examples/agent-plugin` executable via the launch args from the existing manifests rather than through an example-only server.

## Cross-file contracts

| Owner | Contract |
| --- | --- |
| T002, T003, T004 | Public `McpResource` is a static text declaration with exact URI, name, optional description and optional MIME type. `mcp.resources` is optional and consumes these declarations. Internally, `createMcpResources` returns the snapshot with `list()` and `lookup(uri)`. |
| T003, T005, T006 | The Argsbarg public `McpToolResult` aliases SDK `CallToolResult`. `tool()` accepts opt-in `resultMode: "mcp"` for this return type and carries it through its registry entry. T006 exposes a shared payload invocation seam so T007 consumes the result without sending a handcrafted envelope. |
| T005, T007, T010 | The existing registry contains the generated `mcp_resource_read` entry for nonempty resources, using `{ uri: string }` input and `{ uri: string, text: string, mimeType?: string }` structured output. Native reads call the same guarded entry. Catalog metadata can be listed before the read guard runs. |
| T007, T008, T009, T010 | The SDK factory takes Argsbarg registry, guide snapshot, instructions, server identity and a per-request seed callback. The stdio owner wires the real process streams and the raw writer. A request signal is never shared with another request. T010 is the only caller wiring app lifecycle and the stdio entry point. |
| T018, T019, T025, T026 | The agent-plugin example declares `agent-plugin://guide` and an ordinary `echo` tool. T025 handles pack, scratch install and bundle smoke. T019 owns the generated tracked file. T026 adds `just mcp-plugin-smoke` without modifying release behavior. |

## Guard and output invariants

Keep the existing invocation context and source separation. Invalid inputs and guard denial must reach no application handler. Cancellation applies to the selected invocation. Tools and native reads do not disclose handler diagnostics or guard details through transport errors. Keep protocol stdout exclusive and preserve CLI failure exit codes and captured diagnostics. Reuse SDK validation for its wire structures and Argsbarg Zod for authored input without re-parsing the same declaration.

Apply repository JSDoc and import rules. Verification uses the published runtime dependency graph and the compiled executable. Keep package version managed by the explicit release workflow. The plan does not authorize publication.

## Retired paths

Retire `AppSpecFields.children`, `ChildAppMount`, `ChildSurface`, `src/runtime/children.ts`, and the child-specific validators, calls, tests and docs identified in the change plan. No replacement child API is planned. Use ordinary nested CLI groups or share individual declarations across standalone apps.
