---
id: mcp
parent: null
requirements: [D1/R1, D1/R2, D1/R3]
status: complete
---

# SDK server and invocation

## Scope

Modern stdio, explicit static guides, and the invocation boundary shared with the existing local tool path.

## Decisions

<a id="A1"></a>A1: Pin the public SDK packages and give the SDK ownership of stdio

Use `@modelcontextprotocol/server@2.6.0` as a runtime dependency and `@modelcontextprotocol/client@2.6.0` as a development dependency for the external peer. Import the SDK only in Argsbarg and its test harness. Build autonomous servers from Argsbarg's immutable catalog using public `Server` and the built-in method overload of `setRequestHandler`. Use `serveStdio` and the SDK `StdioServerTransport` for negotiation, framing and connection lifetime. Use `legacy: "reject"` for this candidate. An optional legacy claim needs the separately described packed-client probe in the [P1 scope](../../README.md#optional-legacy-stdio).

The SDK owns parsing and emitting the envelope, including discovery metadata. Argsbarg awaits SDK close and preserves stderr diagnostics and the Node write callback on its raw stdout bridge. On EOF the SDK cancels pending requests. Document that clients keep stdin open until expected responses arrive. Retain the existing v9-style MCP HTTP compatibility path and the one-shot relay during the stdio cutover. P2 owns SDK Streamable HTTP and the Tasks migration.

<a id="A2"></a>A2: Bind SDK handlers to existing Argsbarg invocation

Reuse the compiled registry, its guard plan, the existing invocation wrapper, and public names, annotations and JSON Schema. The SDK validates the MCP method envelope. The bound declaration parses Zod arguments and runs application policy once. Feed the SDK request signal and fresh tool locals into that boundary. Forward progress through the public SDK request context only while the request is live. Keep the existing AsyncLocalStorage and current-directory isolation.

Extract the MCP tool payload from the existing invocation/result boundary so stdio can return it to the SDK without round-tripping through handwritten JSON-RPC envelopes. Preserve normal return wrapping and failure mapping. For rich content, make the return mode explicit on the tool declaration (`resultMode: "mcp"`) and expose an Argsbarg type alias for the SDK's `CallToolResult`. Pass rich content through the same invocation and SDK result validation. Keep ordinary returned objects structural data even if they contain keys such as `content`. For rich tools, the declared output schema describes `structuredContent`; report malformed output as a tool failure and preserve the original error reporter path for failed invocations. Apply the result mapping to local calls and the retained HTTP adapter as well.

<a id="A3"></a>A3: Use one explicit resource catalog and one read boundary

Add `mcp.resources?: readonly McpResource[]`. The P1 type has readonly `uri`, `name`, and `text` strings with optional `description` and `mimeType`. Build a static snapshot at app construction using exact URI keys. List resource metadata with SDK `resources/list`. Provide an empty `resources/templates/list` while the static resources capability is advertised. Read through the generated `mcp_resource_read` entry for both SDK native reads and tool calls, so the same app surface guard and invocation hooks apply to the body read. Resource metadata follows catalog visibility. Instructions remain in SDK discovery. Use the same registered URI and text in native contents and tool structured content. The fallback's short description names the read operation and includes a registered guide URI early.

Reject duplicate URIs and a conflicting user tool named `mcp_resource_read` only when generating the fallback. Refuse unregistered URIs as resource-not-found for native reads and as tool failures for fallback calls. Use the SDK error for native reads without echoing private validation, credentials, or hook diagnostics. With no resources, omit both the resources capability and generated fallback. No registered content requires filesystem or network access in Argsbarg.

## Evidence

- The published [server](https://www.npmjs.com/package/@modelcontextprotocol/server/v/2.6.0) and [client](https://www.npmjs.com/package/@modelcontextprotocol/client/v/2.6.0) packages both declare Node >=20. Their metadata and public declarations establish the dependency and API choices.
- The [SDK stdio API](https://ts.sdk.modelcontextprotocol.io/v2/api/@modelcontextprotocol/server/server/serveStdio.html) gives the SDK ownership of connection version selection and transport close. The exact published types export `StdioServerTransport`, `serveStdio`, and `StdioServerHandle.close()`.
- The [guarded declaration study](../../../../../../plans/argsbarg-v10/research.md#e1e-guarded-declarations-alongside-native-tools) used 2.4.0. It informs the shared guard boundary. The installed 2.6.0 checks still have to prove actual Argsbarg behavior.

## Requirements covered

[D1/R1](../../design/D1_plugin_mvp.md#R1) uses A1 and A2. [D1/R2 and KD1](../../design/D1_plugin_mvp.md#KD1) use A3. [D1/R3](../../design/D1_plugin_mvp.md#R3) uses A2 for hooks, cancellation and output isolation. Task checks are recorded in the [coverage ledger](../requirements.yaml).
