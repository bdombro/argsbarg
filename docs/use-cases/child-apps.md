# Migrating keyed child apps

Replace v9 `children` mounts with declarations registered directly in a standalone app.

1. For a CLI such as `myapp billing list`, make `billing` a regular command group and register `list` in its `commands` array.
2. Keep any published REST paths, route IDs, JSON-RPC method names, and MCP tool names by spelling out their full public names in your declarations.
3. Attach each operation's required guard and hooks. Migrate old prefixed environment or header lookups to the explicit name expected by that operation. For workloads that need separate process permissions or independent deployment, launch separate applications.
4. Keep HTTP middleware and lifecycle on the app that owns the listener. If the child used a separate Tasks provider, preserve its ownership in your own retained HTTP provider or deploy it separately with a distinct endpoint. Verify access rules before carrying live work forward.

Construction rejects the old `children` field. See [Nested commands and shared declarations](../cli-program.md#nested-commands-and-shared-declarations).
