# P1: Plugin MVP

[E1 roadmap](../../README.md) · [Approved design](design/README.md) · [Engineering Plan](architecture/README.md) · [Verification](verification.md)

**Status:** Implemented and locally verified on `v10`. Alpha publication awaits a separate decision.

Make the first packed v10 usable by all eight v8 Node plugins. WhatsApp is a separate Go server. Toolway's client upgrade and actual plugin migrations belong to their own repositories.

1. Reconcile the SDK pin, then prove one ordinary CLI and stdio tool from a clean install.
2. Add packaged guidance and request isolation. Use the plugin contracts to select coverage in the shipped examples, not to require a port of each plugin.
3. Run the example tests and smoke-test the agent-plugin example against the packed candidate. Document that same path before proposing the alpha. Hand the working transport and example to [P2](../P2__tasks/README.md).

Use [the original migration recipes](../../../../plans/argsbarg-v10/verification.md) for C01–C03 and C08–C10. Do not wait for hosted MCP, Tasks or the full client API.

## Optional legacy stdio

Only `2026-07-28` is required. Keep the SDK's built-in `2025-11-25` stdio path only if a quick smoke test with a legacy client can connect to the packed example, list and call a tool, and read a guide via `mcp_resource_read`. If that needs a shim or additional investigation, skip it rather than holding the MVP. This is not a release gate or a promise of legacy HTTP/SSE, Tasks or library API compatibility.
