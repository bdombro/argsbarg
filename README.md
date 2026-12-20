```
                          ___.
_____ _______  ____  _____\_ |__ _____ _______  ____
\__  \\_  __ \/ ___\/  ___/| __ \\__  \\_  __ \/ ___\
 / __ \|  | \/ /_/  >___ \ | \_\ \/ __ \|  | \/ /_/>
(____  /__|  \___  /____  >|___  (____  /__|  \___  /
     \/     /_____/     \/     \/     \/     \/____/
```

[GitHub](https://github.com/bdombro/argsbarg) · [npm](https://www.npmjs.com/package/argsbarg) · MIT

Argsbarg lets you build a CLI, REST API, JSON-RPC server, or MCP server. Declare the operations each interface exposes and share handlers where they do the same work. One executable can serve all the interfaces you configure.

Use Node 22.18.0 or later and Zod 4.

## Start

```bash
npm install argsbarg 'zod@^4'
```

Save a standalone MCP server as `myapp.mjs`.

```javascript
import { argsbarg, tool } from "argsbarg";
import { z } from "zod";

await argsbarg({
  commands: [],
  description: "Greeting tools",
  key: "myapp",
  mcp: {
    tools: [
      tool()({
        name: "greet",
        description: "Greet someone.",
        inputSchema: z.strictObject({ name: z.string() }),
        handler: ({ inputs }) => ({ message: `Hello ${inputs.name}` }),
      }),
    ],
  },
  version: "1.0.0",
}).run();
```

Try the tool locally first.

```bash
printf '%s\n' '{"name":"Ada"}' | node myapp.mjs mcp call greet
```

The result includes `structuredContent: { "message": "Hello Ada" }`.

In an MCP client that supports revision `2026-07-28`, register a local server with this launch command. Use the absolute path to the file so the client can start it from any directory.

```json
{
  "command": "node",
  "args": ["/absolute/path/to/myapp.mjs", "serve", "mcp", "--stdio"]
}
```

## Multiple surfaces

This app exposes a greeting through the CLI, REST, JSON-RPC, and MCP over HTTP. Supply your own guard and token verification functions for your application's access policy.

```typescript
import { argsbarg, command, method, route, tool } from "argsbarg";
import { z } from "zod";

const Input = z.strictObject({ name: z.string() });
const app = argsbarg({
  cli: {
    guard: requireLocalCaller,
  },
  commands: [
    command({
      key: "greet",
      description: "Greet someone.",
      guard: "public",
      inputSchema: Input,
      kind: "document",
      handler: ({ inputs }) => `hello ${inputs.name}`,
    }),
  ],
  description: "Greeting tools.",
  http: {
    routes: [
      route()({
        id: "greet",
        method: "POST",
        path: "/greet",
        description: "Greet someone.",
        body: Input,
        outputSchema: z.string(),
        handler: ({ inputs }) => `hello ${inputs.name}`,
      }),
    ],
  },
  jsonRpc: {
    methods: [
      method()({
        name: "greet",
        description: "Greet someone.",
        inputSchema: Input,
        outputSchema: z.string(),
        handler: ({ inputs }) => `hello ${inputs.name}`,
      }),
    ],
  },
  key: "hello",
  mcp: {
    transport: "http",
    guard: requireMcpCaller,
    http: {
      middleware: async (_request, { headers }) => {
        const token = headers.get("Authorization");
        return token
          ? { kind: "next", locals: { caller: await verifyToken(token) } }
          : { kind: "respond", response: new Response(null, { status: 401 }) };
      },
    },
    tools: [
      tool()({
        name: "greet",
        description: "Greet someone.",
        guard: requireGreetingScope,
        inputSchema: Input,
        outputSchema: z.string(),
        handler: ({ inputs }) => `hello ${inputs.name}`,
      }),
    ],
  },
  version: "1.0.0",
});

await app.run();
```

Handlers receive `ctx.inputs`, `ctx.locals`, `ctx.signal`, `ctx.surface`, and exactly one credential source (`ctx.env` or `ctx.headers`). They return values or a native Web `Response`.

```bash
hello greet '{"name":"Ada"}'
hello serve                  # all configured HTTP mounts
hello serve http
hello serve rpc
hello serve mcp
printf '%s\n' '{"name":"Ada"}' | hello api POST /api/greet
printf '%s\n' '{"name":"Ada"}' | hello rpc greet
printf '%s\n' '{"name":"Ada"}' | hello mcp call greet
```

Bare `serve` starts every configured HTTP mount. Name a surface, such as `serve http`, to start only that mount. An app chooses one MCP transport. The default is stdio, launched with `serve mcp --stdio`. Set `mcp.transport: "http"` and run `serve mcp` to serve MCP at `/mcp`. Both use MCP `2026-07-28` and support [instructions and guides](docs/mcp.md#instructions-and-guides).

`api`, `rpc`, and `mcp call` execute locally and read an optional JSON document from stdin. Add `--yaml` for YAML input and structured output, or `--relay <url>` for one explicit request. A relay never falls back to local execution.

## Composition and policy

`cli.guard` protects user-authored commands. `mcp.guard` protects tool calls, prompt retrieval, resource reads, and Task operations. An operation `guard` adds to its surface default. Use `{ mode: "override", run }` to replace that default or `"public"` to remove it. Generated `api`, `rpc`, and `mcp call` commands apply the target surface's policy.

For MCP over HTTP, `mcp.http.middleware` runs after the Origin check. Return `{ kind: "respond", response }` to end the request or `{ kind: "next", locals }` to pass verified caller information to the guards. For stdio and local `mcp call`, guards can use the local environment to verify the caller. [MCP request policy](docs/mcp.md#guards-and-caller-seeds)

Use ordinary command groups to nest CLI commands. Multiple apps can share declarations and handlers.

## Upgrade to v10

- **MCP clients.** Use a client that supports the `2026-07-28` revision. HTTP requests include the protocol version and routing headers. [Transport setup](docs/mcp.md#launch)
- **MCP server configuration.** Set `mcp.transport: "http"` for an HTTP app. Stdio remains the default. If you ship both, use an app declaration for each transport. [Transport setup](docs/mcp.md#launch)
- **MCP resources.** Replace `text` with `read: async () => "Guide text"`. Use a `:param` segment in the URI when one reader serves multiple addresses. [Resource readers and prompts](docs/mcp.md#prompts-and-parameterized-resources)
- **Keyed child apps.** Register operations directly on the app or use ordinary CLI groups. [Migrating keyed child apps](docs/use-cases/child-apps.md)
- **Durable jobs.** Apps retain control of the job and its state. Add a `watch` callback to offer status updates over the app's selected transport. [Tasks and client support](docs/use-cases/tasks.md)

## Templates

```bash
npx argsbarg@latest create my-app
npx argsbarg@latest create my-app --template api --key my-app --release-repo your-org/my-app --yes
```

The package includes `cli`, `api`, `agent-plugin`, and `homebrew` templates plus single-file examples.

The package also ships two authoring skills. Use `argsbarg-bootstrap` to create an app and `argsbarg-upsert` to change or upgrade an existing app. All four templates include `argsbarg-upsert`.

## Documentation

- [Authoring CLI, guards, and invocation](docs/cli-program.md)
- [Zod schemas](docs/schemas.md)
- [REST](docs/http-server.md)
- [MCP](docs/mcp.md)
- [Security](docs/security.md)
- [Server logging](docs/logging.md)
- [Use cases](docs/use-cases/README.md)
- [Development](docs/developing.md)
- [Design decisions](docs/decisions.md)
