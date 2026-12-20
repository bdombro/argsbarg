# example-agent-plugin

Argsbarg MCP plugin template with a bundled CLI, an agent skill, and Cursor and Claude Code manifests.

## Quick start

The shipped executable requires Node 22.18.0 or later on your PATH. Its dependencies are included in the bundle.

```sh
./dist/example-agent-plugin.mjs render-json '{"message":"hello"}'
```

## MCP and agent skills

The [Cursor manifest](.cursor-plugin/plugin.json) and the [Claude Code manifest](.claude-plugin/plugin.json) both launch `dist/example-agent-plugin.mjs serve mcp --stdio`. For manual configuration, use the absolute path to the executable and pass the same arguments.

Use an MCP client that speaks `2026-07-28`. Try the `echo` tool with
`{ "message": "hello" }`. Read `agent-plugin://guide` with `resources/read`,
or call `mcp_resource_read` with `{ "uri": "agent-plugin://guide" }` and read
`structuredContent.text`. The resource reader uses bundled text, so the launch
directory can vary. The [example agent skill](skills/example-agent-plugin/SKILL.md) lists the available tools and CLI commands.

## Try the plugin locally

Run `just setup` from this directory, then run the recipe for your host. Both host recipes rebuild the bundle.

```sh
just plugin-cursor-upsert
just plugin-claude-install
```

The Cursor recipe links this directory under `~/.cursor/plugins/local/`. The
Claude Code recipe registers this directory as a local marketplace and installs
`example-agent-plugin@example-agent-plugin` using the plugin and marketplace
names in the [marketplace manifest](.claude-plugin/marketplace.json).

When distributing a standalone copy, use the directory containing the manifests
as the plugin root. If you copy it out of the Argsbarg checkout manually, replace
the `file:../..` dependency on Argsbarg and regenerate the lockfile.

## Commands

- `example-agent-plugin echo` — Echo text back to stdout or inspect flags.
- `example-agent-plugin render-json` — Process structured JSON payloads with schema validation.
- `example-agent-plugin status` — Show application version with a Zod output schema (`--json`).
- `example-agent-plugin workspaces` — Manage workspace resources (REST CRUD with in-memory SQLite).

### Built-in commands

- `example-agent-plugin completion` — Print shell tab-completion scripts (bash, zsh, fish).
- `example-agent-plugin serve mcp --stdio` — Start the Model Context Protocol (stdio) server for AI coding agents.
- `example-agent-plugin version` — Display version information.

## Development

Development requires Node 22.18.0 or later, npm, and [just](https://just.systems).

```sh
just setup
just test
just build
just run --help
```

Run `just build` after source changes and commit the rebuilt
`dist/example-agent-plugin.mjs`. The build also writes the ignored
`dist/example-agent-plugin` executable for MCP packaging.
`just release <major|minor|patch>` commits all changes, tags, pushes, and creates
a GitHub release without a confirmation prompt.

