# Author a v10 app

Declare each surface independently. CLI commands, REST routes, JSON-RPC methods, and MCP handlers can share schemas and domain functions. See the [MCP guide](mcp.md) for tools, prompts, and resources.

## CLI

Wrap every CLI leaf with `command()`:

```typescript
import { argsbarg, command, OptionKind } from "argsbarg";

const app = argsbarg({
  commands: [
    command({
      key: "echo",
      description: "Echo text.",
      options: [{ name: "loud", description: "Uppercase output.", kind: OptionKind.Presence }],
      positionals: [{ name: "text", description: "Text to echo.", kind: OptionKind.String }],
      handler: ({ inputs }) => inputs.loud ? String(inputs.text).toUpperCase() : String(inputs.text),
    }),
  ],
  description: "Example CLI.",
  key: "example",
  version: "1.0.0",
});
```

`ctx.inputs` is the parsed, flat value object. Options and positionals are coerced before one Zod parse. Path captures also merge into `ctx.inputs`. Do not depend on raw `args`, `opts`, `invocation`, `pathParams`, or response helpers.

A handler sees:

- `inputs` — parsed Zod output or inferred option/positional values.
- `locals` — fresh per-call state, optionally extended by guards.
- `surface` — `cli`, `http`, `jsonRpc`, or `mcp`.
- `signal` — the exact cooperative cancellation signal.
- `source: "local"` with `env`, or `source: "http"` with `headers`.

Return a string, JSON value, or `undefined`. CLI text or JSON is encoded after the handler settles. `app.run()` sets `process.exitCode`, flushes stdio, and resolves so app cleanup runs.

## Schemas

Use `inputSchema` for one parsed document or the combined CLI input shape. Use `outputSchema` for typed discovery and return inference. See [schemas.md](schemas.md).

## Guards

Guards run after validation and before side effects:

```typescript
import { allow, deny } from "argsbarg";

const authenticated = (ctx) =>
  ctx.source === "local" && ctx.env.get("TOKEN")
    ? allow({ caller: "local" })
    : deny({ code: "AUTH_REQUIRED", message: "A token is required." });
```

Every user-authored CLI leaf runs `cli.guard` followed by its command guard supplement:

```typescript
const app = argsbarg({
  cli: { guard: requireLocalCaller },
  commands: [
    command({
      key: "report",
      guard: requireReportScope,
      handler: ({ inputs, locals }) => renderReport(inputs, locals.caller),
    }),
  ],
  // ...
});
```

`command.guard: { mode: "override", run }` replaces the CLI default for that command. `command.guard: "public"` skips the CLI default for that command. REST routes, JSON-RPC methods, and MCP tools use the same operation-guard shape with their own surface defaults. MCP prompt retrieval and resource reads use `mcp.guard`.

The one-call `command(spec)` form uses the app's module-augmented `Locals`. Use the extracted `command<Seed>()(spec)` form when a command needs narrower explicit seed additions.

Guards can return `false`, a structured denial, or `allow({ ...locals })`. The CLI source is always `local`; HTTP callers are never available as an environment/header fallback. Generated `api`, `rpc`, and `mcp call` leaves invoke their target declaration and run its surface/operation plan. They do not run `cli.guard`, have their own operation guard, or fall back from a failed relay to a local declaration.

## Hooks

`beforeInvoke` runs after native binding and before the sole Zod parse. It may mutate only `ctx.locals` and must not reinterpret transport data. `afterInvoke`, `formatError`, and `onError` observe the resulting invocation.

## Launch

```bash
myapp --help
myapp serve                  # every configured HTTP mount
myapp serve http             # REST mount only
myapp serve http rpc         # selected HTTP mounts
myapp serve mcp              # for an app that selects MCP over HTTP
myapp serve mcp --stdio      # for an app that selects MCP over stdio
```

Bare `serve` starts every configured HTTP mount on the shared listener. Names select only the corresponding mounts. An app's MCP transport is stdio by default. If you are upgrading an HTTP app, set `mcp.transport: "http"` and keep launching it with `serve mcp`. A launch for the other transport fails before starting MCP. A stdio app can start its REST or RPC services separately. See [MCP launch](mcp.md#launch) for the HTTP client requirements.

Use [`server.listeners`](http-server.md#listener-settings) for TCP, Unix sockets, or both.

## Local mirrors and relays

Generated calls are available only for configured surfaces:

```bash
printf '%s\n' '{"name":"Ada"}' | myapp api POST /api/greet
printf '%s\n' '{"name":"Ada"}' | myapp rpc greet
printf '%s\n' '{"name":"Ada"}' | myapp mcp call greet
```

Use `--relay <url>` to make one remote call to an HTTP(S) destination. For REST, give the origin. For MCP, give the full endpoint, such as `https://example.com/mcp`. Add repeatable `--header name:value` flags to send caller-supplied headers.

Add `--yaml` to `api`, `rpc`, or `mcp call` to read YAML from stdin and present structured results as YAML. JSON is the default. REST relays send and request YAML with this flag; JSON-RPC and MCP relay requests still use their normal protocol formats. Native REST response bodies pass through unchanged.

## Nested commands and shared declarations

Put related commands under a regular `command({ key, description, commands })` group.
Standalone apps can import the same command declarations and handlers. Register any
shared REST routes, JSON-RPC methods, and MCP tools explicitly in each app. Apps that
used the old `children` configuration must migrate before launch.
See [Migrating keyed child apps](use-cases/child-apps.md).

## Configuration directory

`resolveConfigDir(appKey, override?)` resolves an explicit absolute override or a native per-user directory and creates it only when called. Apps own config-file formats, storage, and startup policy.
