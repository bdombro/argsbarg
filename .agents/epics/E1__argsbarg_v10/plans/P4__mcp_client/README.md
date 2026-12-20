# P4: MCP client

[E1 roadmap](../../README.md) · Design review · [Outcomes](design/README.md)

Start from [P1's SDK boundary](../P1__plugin_mvp/design/D1_plugin_mvp.md#R1). A controlled server can stand in for P3 or P5. This is the Argsbarg client API, not a Toolway upgrade.

1. Cover negotiation, transport ownership, cancellation and ordinary calls.
2. Add catalog reads, subscriptions, caching and multi-round-trip interactions. Reuse the [client cases](../../../../plans/argsbarg-v10/capability-tests.md) and retain local mirror/relay checks.
3. Document and verify S11, CL01–CL11 and CL16. P5 owns OAuth and middleware; P6 owns Skills.
