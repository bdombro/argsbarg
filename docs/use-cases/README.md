# Use cases

Argsbarg owns declarations, validation, guarded invocation, discovery, encoding, and local serving. Apps own business policy, storage, credentials, durable work, and upstream clients.

| Goal | Argsbarg role | App role |
| --- | --- | --- |
| Small typed CLI | `command()` and completions | Handler and cleanup |
| REST service | Explicit `route()` catalog | Data access and responses |
| JSON-RPC | Explicit `method()` catalog | Method behavior |
| MCP | `tool()`, `prompt()`, and async resource readers | Tool behavior, prompt messages, resource text, and auth |
| Auth | Guards and structured denial | Token verification and policy |
| Settings | `resolveConfigDir()` | File format, load, and storage |
| Durable jobs | MCP Tasks polling and optional status push over stdio or HTTP | Queue, provider, ownership, state |
| Multiple apps | Standalone declarations and ordinary CLI groups | Shared handlers and deployment |
| External API gateway | Native declarations and upstream-agnostic handlers | Curated contracts and clients |

Register operations explicitly. See [MCP authoring](../mcp.md), [settings](settings.md),
[gateways](gateway.md), [keyed child migration](child-apps.md), and
[durable MCP work](tasks.md).
