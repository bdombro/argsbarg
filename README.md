```
                          ___.
_____ _______  ____  _____\_ |__ _____ _______  ____
\__  \\_  __ \/ ___\/  ___/| __ \\__  \\_  __ \/ ___\
 / __ \|  | \/ /_/  >___ \ | \_\ \/ __ \|  | \/ /_/>
(____  /__|  \___  /____  >|___  (____  /__|  \___  /
     \/     /_____/     \/     \/     \/     \/____/
```

# Argsbarg

Build MCP servers, CLIs, REST APIs, and JSON-RPC services in JavaScript or TypeScript. One app can offer all four. You choose which operations to expose on each interface and where to reuse the same code.

Every MCP tool you define gets a local `mcp call` command. You can try it from your terminal before you connect an AI assistant or start a server.

[GitHub](https://github.com/bdombro/argsbarg) · [npm](https://www.npmjs.com/package/argsbarg) · [Upgrade to v10](#upgrade-to-v10) · [Changelog](CHANGELOG.md) · [MIT](LICENSE)

## Start with the CLI template

Use Node.js 22.18.0 or later and Git. This creates a TypeScript app, installs dependencies, and makes a local Git commit. You can leave `your-org/my-app` as a placeholder for future releases.

```bash
npx -y argsbarg@10 create my-app --template cli --key my-app \
  --release-repo your-org/my-app --yes
cd my-app
node src/index.ts echo --message "Hello, world!"
```

You should see `Hello, world!`. The template also exposes `echo` as an MCP tool. Give it the same message as JSON.

```bash
printf '%s\n' '{"message":"Hello, world!"}' | node src/index.ts mcp call echo
```

Look for `"structuredContent":"Hello, world!"` in the reply. Open [`src/app.ts`](examples/cli/src/app.ts) to see how the app registers its commands, tools, routes, and methods.

## Or, start from scratch

To build an MCP server in one file, install Argsbarg and Zod 4 in a new or existing Node.js project.

```bash
npm install argsbarg@10 'zod@^4'
```

Save this as `myapp.mjs`. The Zod schema tells the client what to send and validates the input before your handler runs.

```javascript
import { argsbarg, tool } from "argsbarg";
import { z } from "zod";

const greet = tool()({
  name: "greet",
  description: "Greet someone by name.",
  inputSchema: z.strictObject({ name: z.string().min(1) }),
  handler: ({ inputs }) => ({ message: `Hello ${inputs.name}` }),
});

await argsbarg({
  key: "myapp",
  description: "Greeting tools",
  version: "1.0.0",
  commands: [],
  mcp: { tools: [greet] },
}).run();
```

Try `greet` from your terminal. Even with `commands: []`, you can call the tool directly.

```bash
printf '%s\n' '{"name":"Ada"}' | node myapp.mjs mcp call greet
```

The reply includes `"structuredContent": { "message": "Hello Ada" }`.

### Connect a client

In an [MCP client](docs/mcp/harness/README.md) that supports revision `2026-07-28`, add a local server. Give the client the absolute path to your file so it can launch the server from any directory.

```json
{
  "command": "node",
  "args": ["/absolute/path/to/myapp.mjs", "serve", "mcp", "--stdio"]
}
```

The client starts Node and talks to it over stdio. Ask your assistant to **use the `greet` tool to say hello to Ada**. To connect the CLI template instead, replace the file path with the absolute path to `my-app/src/index.ts` and try `echo`.

For [Streamable HTTP](docs/mcp.md#launch), change the example to `mcp: { transport: "http", tools: [greet] }`. Run `node myapp.mjs serve mcp` and connect to `http://127.0.0.1:3000/mcp`. Each app uses one MCP transport.

## One app, four ways to call it

The [CLI template](examples/cli/README.md) reports its version through four interfaces. Run these commands from `my-app` to try each one locally.

| Interface | What you declare | Try it in the template |
| --- | --- | --- |
| CLI | [`command()`](docs/cli-program.md#cli) | `node src/index.ts status --json` |
| MCP | [`tool()`](docs/mcp.md) | `node src/index.ts mcp call status` |
| REST | [`route()`](docs/http-server.md) | `node src/index.ts api GET /api/status` |
| JSON-RPC | [`method()`](examples/cli/src/app.ts) | `echo '{}' \| node src/index.ts rpc status` |

Run `node src/index.ts serve` to start REST and JSON-RPC together. Open `http://127.0.0.1:3000/api/docs` to explore the REST routes. The CLI template uses stdio for MCP, so your MCP client starts it separately.

If you want REST and MCP to share live data, try the [API template walkthrough](examples/api/README.md#use-rest-and-mcp-together). You create a workspace with `curl`, then ask an MCP tool to list it. Both calls reach the same running app and SQLite database.

## MCP prompts, resources, and tasks

- [**Prompts**](docs/mcp.md#prompts-and-parameterized-resources) save instructions you use often. A client with slash-command autocomplete can suggest `review_project`, show its description, ask for the project name, and insert your review instructions into the chat.
- [**Resources**](docs/mcp.md#prompts-and-parameterized-resources) give live content a stable address. Register `project://workspace/:projectId/guide` once. When a client opens `project://workspace/docs/guide`, your `read` function loads the current guide for `docs`.
- [**Tasks**](docs/use-cases/tasks.md) let a tool return a result immediately or give the client a task ID for a longer job, such as exporting a report. Your app runs the job. The client can subscribe to updates or reconnect later to fetch the report.

## Templates

Choose a template with the `--template` flag in the [quick start](#start-with-the-cli-template).

| Template | What you get |
| --- | --- |
| [`cli`](examples/cli/README.md) | A TypeScript CLI with flags, REST, JSON-RPC, and MCP over stdio |
| [`api`](examples/api/README.md) | A SQLite workspace app with REST, JSON-RPC, and MCP over HTTP |
| [`agent-plugin`](examples/agent-plugin/README.md) | A bundled MCP server, an agent skill, and plugin manifests for Claude Code and Cursor |
| [`homebrew`](examples/homebrew/README.md) | A standalone binary built with Bun and a Homebrew formula |

Use the shipped [bootstrap skill](skills/argsbarg-bootstrap/SKILL.md) to create an app or the [upsert skill](skills/argsbarg-upsert/SKILL.md) to change an existing app.

## Upgrade to v10

- Upgrade to Node.js 22.18.0 or later. For MCP, use a client that supports `2026-07-28`. Check the [required HTTP headers](docs/mcp.md#launch) if you send requests directly.
- Set `mcp.transport` to `"http"` to serve MCP over HTTP. Stdio is the default. If you ship both, use a separate app declaration for each.
- Replace `text: "Guide text"` with [`read: async () => "Guide text"`](docs/mcp.md#instructions-and-guides) on every MCP resource.
- Replace [`children` mounts](docs/use-cases/child-apps.md) with CLI groups and register tools, routes, and methods directly on the app.
- Before upgrading with jobs in progress, check that your app can still look up [task IDs issued by v9](docs/mcp.md#upgrade-to-v10).

## Documentation

- **Build an app** · [CLI commands](docs/cli-program.md) · [Zod schemas](docs/schemas.md) · [MCP](docs/mcp.md) · [REST](docs/http-server.md) · [Use cases](docs/use-cases/README.md)
- **Run an app** · [Access rules and security](docs/security.md) · [Local calls and relays](docs/cli-program.md#local-mirrors-and-relays) · [Server logging](docs/logging.md)
- **Work on Argsbarg** · [Development](docs/developing.md) · [Design decisions](docs/decisions.md)
