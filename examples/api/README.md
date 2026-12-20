# example-api

Argsbarg npm template for a CLI, REST API, JSON-RPC methods, and an MCP server. It uses Zod schemas and an in-memory SQLite workspace database.

## Run the CLI

Use Node 22.18.0 or later. Once the package is published to npm, try it with `npx` or install it globally.

```bash
npx example-api --help
# or
npm install -g example-api
```

From a source checkout with dependencies installed, use `just run --help`. For shell completions, see `example-api completion zsh --help`. Bash and fish are also supported.

## Commands

- `example-api echo` — Echo text back to stdout or inspect flags.
- `example-api render-json` — Process structured JSON payloads with schema validation.
- `example-api shape-area` — Compute the area of a circle or rectangle from JSON. The MCP tool takes the shape under `input`.
- `example-api status` — Show application version with a Zod output schema (`--json`).
- `example-api workspaces` — Manage workspace resources (REST CRUD with in-memory SQLite).

### Built-in commands

- `example-api completion` — Print shell tab-completion scripts (bash, zsh, fish).
- `example-api serve` — Serve REST, JSON-RPC, and MCP on one listener.
- `example-api serve http` — Serve only the REST routes.
- `example-api serve rpc` — Serve only the JSON-RPC methods.
- `example-api serve mcp` — Serve MCP over HTTP at `/mcp`.
- `example-api version` — Display version information.

## Use REST and MCP together

```bash
# Print a message
example-api echo --message "Hello, world!"

# Inspect JSON status
example-api status --json

example-api serve
```

Create a workspace in another terminal and save the returned `id`.

```bash
curl -fsS http://127.0.0.1:3000/api/workspaces \
  -H 'Content-Type: application/json' \
  -d '{"name":"Demo workspace"}'
```

Connect a Streamable HTTP MCP client using protocol `2026-07-28` to
`http://127.0.0.1:3000/mcp`. Call the `workspaces` tool with `{}` to see the
workspace you just created. REST and MCP share the database in the running
process. Restarting the process clears that data.

- Read `example-api://guide` with `resources/read` for tool examples.
- Get `review_workspace` with `prompts/get`, passing the saved `id` under `arguments`. The prompt points to the workspace's guide.
- Find `example-api://workspaces/{id}/guide` with `resources/templates/list`. Pass the URI with the saved `id` in place of `{id}` to `resources/read` to read the current workspace.
- See the [example agent skill](skills/example-api/SKILL.md) for CLI and MCP usage.

## Try task updates

1. Use a client that declares the MCP Tasks capability and call `taskProbe` with `{ "label": "demo" }`. Save the returned `taskId`.
2. Send `subscriptions/listen` with `{ "notifications": { "taskIds": ["<taskId>"] } }`, substituting your task ID. The stream acknowledges the accepted ID and sends committed snapshots as `notifications/tasks`. The demo job finishes quickly, so the first snapshot may already show `completed`.
3. Use `tasks/get` with `{ "taskId": "<taskId>" }` to read the latest status and result, including after reconnecting.

Closing the stream ends observation. Use `tasks/cancel` to ask the app to stop an
active task. The [example's task store and watch callback](src/app.ts) show how the
app saves each status before publishing it.

If you set the optional `X-Example-Api-Caller` HTTP header, use the same value for
follow-up requests. This header supplies a demo caller label. For app access
control, verify credentials in your own middleware.

## Development

Development requires Node 22.18.0 or later and [just](https://just.systems).

```bash
just setup             # npm install
just test              # Biome, tsc, node --test
just run --help        # from source
just build             # tsc → dist/ (+ SQL migrations)
just release patch --dry-run
```
