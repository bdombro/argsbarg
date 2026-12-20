# Developing Argsbarg

## Prerequisites

- Node 22.18.0 or later
- npm
- just
- zsh for the repository and template `justfile` recipes
- Bun only for the Homebrew template

## Checks

```bash
npm ci
just lint
just build
just example-full-check
npm pack --dry-run --json
```

For the full suite, install the example dependencies from the current checkout
first. This step uses Bun for the Homebrew example.

```bash
just examples-install
just test
just examples-test
```

`just build` replaces `dist/`. The release recipe is the only version-bump path; do not edit package versions manually.

### Packed MCP plugin smoke

Run `just mcp-plugin-smoke` to test what ships on npm. It builds and packs
Argsbarg, installs the tarball in a fresh copy of the agent-plugin example, and
starts the bundle from another directory using the shipped manifest arguments.
The SDK client checks discovery, a tool call, and reads through both
`resources/read` and `mcp_resource_read`. The same install serves a separate
HTTP app. It also checks Tasks subscriptions on both transports using the
included client tarball, covering subscription errors, all five task states,
watcher cleanup, and orderly shutdown.

Set `ARGSBARG_SMOKE_NODE` to an absolute path to the Node 22.18.0 executable to
verify the minimum supported runtime. To save the generated plugin bundle, set
`ARGSBARG_P1_BUNDLE_OUT` to an absolute path ending in `example-agent-plugin.mjs`.

Run `just mcp-tasks-smoke` to start a saved job over SDK stdio and read its result
after a server restart. The test runner advances the job while the server is down.
This command also runs the HTTP and stdio push checks against the local build.
The [vendored SDK record](../vendor/mcp-sdk/README.md) lists the patch, the optional
client install and how to rebuild both artifacts.

### Tasks conformance harness

The official HTTP harness at `@modelcontextprotocol/conformance@0.2.0` passed 41
of 42 checks across eight Tasks scenarios. The local suite above verifies
subscription delivery and cleanup separately.

Expect one failure when rerunning the unmodified harness at that version. In
`tasks-dispatch-and-envelope`, the
`tasks-result-type-complete-on-non-task-responses` check sends
`inputResponses: { "unknown-key": { ignored: true } }` and expects a successful
`tasks/update` acknowledgment. The value falls outside the published
`InputResponse` schema, so Argsbarg returns JSON-RPC `-32602`.
[Pinned harness fixture](https://github.com/modelcontextprotocol/conformance/blob/42652fa94e5797dab97380c765564ecb2d4ccbbe/src/scenarios/server/tasks/dispatch.ts#L394-L399) · [Published response schema](https://github.com/modelcontextprotocol/ext-tasks/blob/main/schema/2026-07-28/spec.types.ts#L545-L576)

The same harness check passed with a schema-valid elicitation response under the
unknown key. The [provider regression](../src/mcp/tasks.test.ts) checks that the
malformed response fails, the valid unknown key receives a completion
acknowledgment, and the original approval request stays pending. The exception
applies only to that version, check ID and malformed payload. Recheck it when
the harness version changes.

## Structure

- `src/core/` — invocation, errors, Zod, CLI declarations, config directory
- `src/cli/` — native CLI bind/encode and mirror calls
- `src/http/` — explicit route catalog, REST dispatch, OpenAPI, local/relay mirror
- `src/json-rpc/` — explicit method catalog, JSON-RPC dispatch, OpenRPC, mirror
- `src/mcp/` — tool registry, dispatcher, stdio/HTTP adapters, mirrors, package builders
- `src/server/` — shared listener and bind lifecycle
- `src/runtime/` — `argsbarg()` factory, guarded invocation, startup
- `src/cli-tool/` — the package scaffold command

The library's public entry point is `src/index.ts`. Use relative `.ts` paths for imports across modules in `src/`. Follow the repository's JSDoc and file header conventions when editing `src/` or `scripts/`. [Repository instructions](../AGENTS.md)

## Templates

`examples/cli`, `examples/api`, `examples/agent-plugin`, and `examples/homebrew` are copy templates or distribution examples. Keep each example focused on its use case and cover opt-in capabilities in the appropriate template or test.

The package ships `skills/argsbarg-bootstrap/` for intent-first new-app creation and `skills/argsbarg-upsert/` for changes to existing or external apps. Every template contains an identical copy of the upsert skill; the template-specific operation skill remains separate. Keep the copies identical and verify `argsbarg create` includes both app-specific and shared skills.

Use `just example-full-check` for scaffold changes, `just examples-test` for template behavior, and the affected framework tests for runtime changes.

Refresh installed template copies with `just examples-install` when validating declaration changes against packaged types.

## Packaging

The npm package includes the compiled code, docs, examples, authoring skills, and
vendored SDK. It exposes one library entry point and the `argsbarg` scaffold
executable. Plugin and bundle configs launch the app's own executable with
`serve mcp --stdio`.

## Release

Only an explicitly requested `just release <level>` may bump version, promote the changelog, commit, tag, or publish. Integration work keeps the current version unchanged and records changes under `[Unreleased]`.
