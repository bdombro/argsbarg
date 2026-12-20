---
id: example-api
name: example-api
description: Operates the example-api CLI and HTTP MCP server. Use for workspace CRUD, JSON and shape commands, workspace prompts and guides, or the MCP Tasks demo.
enabled: true
---

# example-api

Argsbarg schema-first npm template (Zod schemas, typed commands, REST CRUD)

## Execution

Invoke via shell:

```bash
example-api <subcommand> [options] [args]
```

## Options & Help Discovery

- Run `example-api <subcommand> --help` to inspect flags, choices, and positional arguments before running unfamiliar subcommands.
- Run `example-api --help` at the root for top-level options and command routing.

## Commands

- **`example-api echo`** — Echo a message (MCP-friendly command).
- **`example-api render-json`** — Echo a JSON message (schema-first JSON command demo).
- **`example-api shape-area`** — Compute a circle or rectangle's area from JSON.
- **`example-api status`** — Show app version.
- **`example-api workspaces :id delete`** — Delete a workspace.
- **`example-api workspaces :id get`** — Get one workspace.
- **`example-api workspaces :id patch`** — Patch a workspace name.
- **`example-api workspaces :id put`** — Replace a workspace.
- **`example-api workspaces get`** — List workspaces.
- **`example-api workspaces post`** — Create a workspace.

## Workflow & Pitfalls

- Always run `example-api <subcommand> --help` instead of guessing options or reading large doc files.
- Pass `--` before arguments that look like flags.
- Pass `--json` when machine-readable structured output is supported.

## MCP over HTTP

Run `example-api serve` and connect a client using MCP `2026-07-28` to `http://127.0.0.1:3000/mcp`. The same process shares the workspace database across REST and MCP. Run `example-api serve mcp` for MCP alone.

Read `example-api://guide` for tool examples. Use a saved workspace ID with the `review_workspace` prompt and the `example-api://workspaces/{id}/guide` resource template.

From a client that declares Tasks, call `taskProbe` with a `label`. Use the returned `taskId` with `tasks/get`, or send `subscriptions/listen` with `{ "notifications": { "taskIds": ["<taskId>"] } }` to receive `notifications/tasks` updates. Reuse the same `X-Example-Api-Caller` value on follow-up requests if you set it.

## Install location

Copy or symlink `skills/example-api/` into your agent's skill directory.
