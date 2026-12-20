---
id: example-agent-plugin
name: example-agent-plugin
description: Operates the example-agent-plugin CLI (echo, render-json, status, workspaces :id delete, workspaces :id get, and 4 more). Use when the user mentions example-agent-plugin, echo, render-json, status, or related tasks.
enabled: true
---

# example-agent-plugin

Argsbarg MCP plugin template for Cursor and Claude Code marketplaces (Zod schemas, typed commands, REST CRUD)

## MCP tools

Use the `echo`, `renderJson`, `status`, and `workspaces` tools when the MCP server is connected. Read `agent-plugin://guide` for tool guidance. If your client exposes tools without resource reads, call `mcp_resource_read` with that URI.

## Execution

Invoke via shell:

```bash
example-agent-plugin <subcommand> [options] [args]
```

## Options & Help Discovery

- Run `example-agent-plugin <subcommand> --help` to inspect flags, choices, and positional arguments before running unfamiliar subcommands.
- Run `example-agent-plugin --help` at the root for top-level options and command routing.

## Commands

- **`example-agent-plugin echo`** — Echo a message (MCP-friendly command).
- **`example-agent-plugin render-json`** — Echo a JSON message (schema-first JSON command demo).
- **`example-agent-plugin status`** — Show app version.
- **`example-agent-plugin workspaces :id delete`** — Delete a workspace.
- **`example-agent-plugin workspaces :id get`** — Get one workspace.
- **`example-agent-plugin workspaces :id patch`** — Patch a workspace name.
- **`example-agent-plugin workspaces :id put`** — Replace a workspace.
- **`example-agent-plugin workspaces get`** — List workspaces.
- **`example-agent-plugin workspaces post`** — Create a workspace.

## Workflow & Pitfalls

- Always run `example-agent-plugin <subcommand> --help` instead of guessing options or reading large doc files.
- Pass `--` before arguments that look like flags.
- Pass `--json` when machine-readable structured output is supported.

## Install location

- **Agent plugin:** plugins built with `example-agent-plugin mcp bundle` launch `serve mcp --stdio` and ship this skill.
- **Manual:** copy or symlink `skills/example-agent-plugin/` into your agent's skill directory (for example `~/.agents/skills/example-agent-plugin/` or `~/.claude/skills/example-agent-plugin/`).
