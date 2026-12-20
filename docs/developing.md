# Developing argsbarg

## Prerequisites

- Node 22.18.0 or later
- npm
- just
- zsh; the repository and template `justfile` recipes use `zsh -eu -o pipefail`
- Bun only for the Homebrew template

## Checks

```bash
just test
just example-full-check
just examples-test
just build
npm pack --dry-run --json
git diff --check
```

`just build` replaces `dist/`. The release recipe is the only version-bump path; do not edit package versions manually.

### Packed MCP plugin smoke

Run `just mcp-plugin-smoke` to build Argsbarg, pack it, install it in a fresh copy
of the agent-plugin example, and launch the bundle with the published manifest
arguments from an unrelated directory. The pinned SDK client verifies modern
discovery, an ordinary tool call, and a resource read through both APIs.

Set `ARGSBARG_SMOKE_NODE` to an absolute path to the Node 22.18.0 executable to
verify the minimum supported runtime. Set `ARGSBARG_P1_BUNDLE_OUT` to an absolute
path ending in `example-agent-plugin.mjs` to save the bundle generated from the
packed install.

The v9 `mcp-tasks-smoke` scripts remain as compatibility and migration evidence.
Run the old stdio smoke on a v9 checkout. SDK-backed Tasks verification follows
basic SDK Streamable HTTP.

## Structure

- `src/core/` — invocation, errors, Zod, CLI declarations, config directory
- `src/cli/` — native CLI bind/encode and mirror calls
- `src/http/` — explicit route catalog, REST dispatch, OpenAPI, local/relay mirror
- `src/json-rpc/` — explicit method catalog, JSON-RPC dispatch, OpenRPC, mirror
- `src/mcp/` — tool registry, dispatcher, stdio/HTTP adapters, mirrors, package builders
- `src/server/` — shared listener and bind lifecycle
- `src/runtime/` — `argsbarg()` factory, guarded invocation, startup
- `src/cli-tool/` — the package scaffold command

The package has one public entry point: `src/index.ts`. Cross-module `src/` imports are relative `.ts` paths. Every changed `src/` or `scripts/` file and symbol follows the repository JSDoc/file-header rules.

## Templates

`examples/cli`, `examples/api`, `examples/agent-plugin`, and `examples/homebrew` are copy templates or distribution examples. Keep each example focused on its use case and cover opt-in capabilities in the appropriate template or test.

The package ships `skills/argsbarg-bootstrap/` for intent-first new-app creation and `skills/argsbarg-upsert/` for changes to existing or external apps. Every template contains an identical copy of the upsert skill; the template-specific operation skill remains separate. Keep the copies identical and verify `argsbarg create` includes both app-specific and shared skills.

Use `just example-full-check` for scaffold changes, `just examples-test` for template behavior, and the affected framework tests for runtime changes.

Refresh installed template copies with `just examples-install` when validating declaration changes against packaged types.

## Packaging

`package.json.files` includes `dist`, docs, examples, README, license, and changelog. The npm package has one library export and one `argsbarg` scaffold executable. Plugin and bundle configs launch the consumer's own executable with `serve mcp --stdio`.

## Release

Only an explicitly requested `just release <level>` may bump version, promote the changelog, commit, tag, or publish. Integration work keeps the current version unchanged and records changes under `[Unreleased]`.
