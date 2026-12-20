# example-agent-plugin

Argsbarg MCP plugin template for Cursor and Claude Code marketplaces (Zod schemas, typed commands, in-repo manifests).

## Quick start

Run the shipped executable with Node 22.18.0 or later on your PATH.

```sh
./dist/example-agent-plugin.mjs render-json '{"message":"hello"}'
./dist/example-agent-plugin.mjs serve mcp --stdio
```

Cursor and Claude Code manifests use the same executable and stdio arguments.
The client needs MCP `2026-07-28` support. Try the `echo` tool with
`{ "message": "hello" }`. Read `agent-plugin://guide` using `resources/read`,
or call `mcp_resource_read` with `{ "uri": "agent-plugin://guide" }` and look
in `structuredContent.text`. The app bundles the guide as a string, so it
works when the client launches the executable from another directory.

Maintainers develop with Node ≥22.18, npm, esbuild, and [just](https://just.systems).
The bundle runs without a dependency install.

## Installation

The in-repo example retains its `argsbarg: file:../..` development dependency. Before distributing a standalone copy, resolve that dependency for the destination repository and regenerate its lockfile; the parent-checkout path is not portable.

### Cursor

Recommended: import directly from GitHub — Cursor Dashboard → **Settings → Plugins → Team Marketplaces → Import**, then enter `https://github.com/bdombro/bun-argsbarg` (subdirectory `examples/agent-plugin` once copied to its own repo). Once published to the [official marketplace](https://cursor.com/marketplace/publish), install via `/add-plugin example-agent-plugin` or the Customize sidebar.

### Claude Code

Recommended: add the GitHub repo as a marketplace, then install:

```bash
/plugin marketplace add <owner>/<repo>
/plugin install example-agent-plugin@example-agent-plugin
```

The marketplace name comes from `.claude-plugin/marketplace.json`, not the repository name.

Once merged into [anthropics/claude-plugins-official](https://github.com/anthropics/claude-plugins-official), install via `/plugin install example-agent-plugin@claude-plugins-official`.

## Commands

- `example-agent-plugin echo` — Echo text back to stdout or inspect flags.
- `example-agent-plugin render-json` — Process structured JSON payloads with schema validation.
- `example-agent-plugin status` — Show application version with a Zod output schema (`--json`).
- `example-agent-plugin workspaces` — Manage workspace resources (REST CRUD with in-memory SQLite).

### Built-in commands

- `example-agent-plugin completion` — Print shell tab-completion scripts (bash, zsh, fish).
- `example-agent-plugin serve mcp --stdio` — Start the Model Context Protocol (stdio) server for AI coding agents.
- `example-agent-plugin version` — Display version information.

## Contributing / Local Development

```bash
git clone https://github.com/bdombro/bun-argsbarg.git
cd bun-argsbarg/examples/agent-plugin

just setup
just test

# Rebuild the committed Node bundle and run the MCP server from it
just build
./dist/example-agent-plugin.mjs serve mcp --stdio

# Link into local Cursor plugins for live testing
just plugin-cursor-upsert

# Register this checkout as a marketplace and install in Claude Code
just plugin-claude-install
```

Restart Claude Code after installing. Use `node src/index.ts <command>` for CLI commands from source. Commit the executable `dist/example-agent-plugin.mjs` and packaging copy `dist/example-agent-plugin` whenever source changes (`just build`). Release with `just release <major|minor|patch>` (no prompt; commits all changes, tags, pushes and creates the GitHub release).

