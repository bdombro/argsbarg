# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [10.0.1] - 2026-12-20

### Changed

- Lead the README with the CLI scaffold and a runnable MCP example, with links to working examples and the v10 upgrade checklist.

## [10.0.0] - 2026-12-20

### Added

- Register reusable prompts with `prompt()` and `mcp.prompts`. A supporting client can offer them like slash commands, collect the arguments, and load the prompt messages into the conversation. [Prompts](docs/mcp.md#prompts-and-parameterized-resources)
- Register fixed resource addresses and `:param` paths in one `mcp.resources` list. Clients can discover both forms and read a concrete address directly or with `mcp_resource_read`. Both read paths apply the MCP surface guard. [Resource readers](docs/mcp.md#prompts-and-parameterized-resources)
- Return native MCP content, such as images and resource links, by setting `resultMode: "mcp"` and returning a `McpToolResult`. [Tool results](docs/mcp.md#results)
- Verify a clean install of the packed agent-plugin example and a separate HTTP app with `just mcp-plugin-smoke`. [Packed plugin smoke](docs/developing.md#packed-mcp-plugin-smoke)
- Return a resumable task reference from a tool when the client declares Tasks support. The app supplies `get`, `update`, and `cancel` callbacks and owns the job state. Clients can reconnect and poll using the original task ID. [Tasks](docs/mcp.md#tasks)
- Offer live task status updates over HTTP or stdio with a `watch` callback. Clients can stop receiving updates while the job continues. On orderly shutdown, the server sends a cancellation notice and completes each active subscription. [Durable jobs](docs/use-cases/tasks.md)

### Changed

- **Breaking:** Each MCP app selects one transport. Stdio is the default. HTTP apps must set `mcp.transport: "http"` and use `serve mcp`. [Transport setup and HTTP headers](docs/mcp.md#launch)
- **Breaking:** Replace `mcp.resources[].text` with `read: async () => "Guide text"`. Each read calls the app again and awaits a string. [Instructions and guides](docs/mcp.md#instructions-and-guides)
- **Breaking:** Require Node 22.18.0 or later for Argsbarg and its Node templates.
- **Breaking:** Serve MCP revision `2026-07-28` with a patched TypeScript SDK 2.6.0. Clients send protocol metadata with each request and can use `server/discover`. HTTP POSTs use JSON, and resource reads include the concrete URI in `Mcp-Name`. The package includes an optional client tarball for reading acknowledged task IDs. [HTTP launch](docs/mcp.md#launch) · [Patched SDK](vendor/mcp-sdk/README.md)
- The release workflow keeps the package manifest and lockfile versions in sync.
- Add v10 upgrade instructions and refresh the examples, MCP client configuration, and authoring skills. [Upgrade guide](README.md#upgrade-to-v10)

### Removed

- Remove keyed `children` app mounts and the `ChildAppMount` and `ChildSurface` types. Apps using mounted namespaces or credential prefixes must declare the intended names and credential lookups explicitly. [Keyed child migration](docs/use-cases/child-apps.md)

### Fixed

- Update the agent-plugin example's stdio authorization and guide test for v10's invocation context and async resource readers.

### Security

- Update the repository and Homebrew template lockfiles to Zod 4.6.7, which includes the allocation vulnerability fix from 4.6.6. [Security guide](docs/security.md) · [Zod advisory](https://github.com/advisories/GHSA-mrhx-c7xc-m3w5)

## [9.3.0] - 2026-11-21

- **New:** configure the shared REST, JSON-RPC, and MCP HTTP listener with `server.listeners` for TCP, a private Unix socket, or both. Default TCP and existing `http.host`/`http.port` settings are unchanged when `server.listeners` is omitted.
- **Fix:** `mcp call --relay` reads the terminal `tools/call` reply from JSON or SSE without making additional requests.
- **Docs:** describe the shipped MCP Tasks polling and push APIs in the use-case index.

## [9.2.0] - 2026-11-21

- **New:** MCP Tasks providers can supply `watch` to push committed task snapshots over HTTP SSE and stdio. Subscriptions authorize task IDs before acknowledgment and stop observing on disconnect without cancelling app-owned work.
- **Breaking:** REST and MCP-over-HTTP use the same Origin policy. Browser requests now need exact origins in `http.allowedOrigins` or `mcp.http.allowedOrigins`; set the respective option to `"*"` to skip the check. Rejected requests get an actionable `403`. CORS and auth are unchanged.
- **Breaking:** MCP HTTP now enforces protocol-version and routing headers. Send `MCP-Protocol-Version` matching request metadata and `Mcp-Method` matching the body. For task follow-ups, send the public task ID in `Mcp-Name`.
- **Fix:** align MCP Tasks polling with the pinned 2026-07-28 profile: invocation-bound task handles, request-local capability checks, expanded wire validation, and isolated cancellation.
- **Planning:** document why hosted MCP OAuth, URL-mode upstream sign-in, and broad interoperability checks are deferred from v9 to v10 planning. Task push remains planned for v9.

## [9.1.0] - 2026-11-20

- **New:** add MCP 2026 Tasks protocol support through `mcp.tasks`. Apps provide caller-aware `get`, `update`, and `cancel` callbacks; Argsbarg handles capability negotiation, task references, guarded follow-up routing, and wire validation without owning queues or storage. Mounted child providers use exact mount-namespaced task IDs and retain child policy without ancestor fallback.

## [9.0.2] - 2026-11-20

- **Fix:** let bundled CommonJS dependencies such as `yaml` load Node built-ins in the standalone agent-plugin template.

## [9.0.1] - 2026-11-20

- **New:** REST routes accept `application/yaml` bodies and negotiate YAML results and errors through `Accept`. Generated CLI mirrors support `--yaml`; JSON remains the default and the MCP and JSON-RPC HTTP wire formats are unchanged.
- **Docs:** add `.agents/` maintenance guidance and a durable thread index with direct links to completed v9 release state and planning evidence.

## [9.0.0] - 2026-11-20

- **New:** ship intent-first authoring skills for bootstrapping new apps and upserting CLI, REST, JSON-RPC, or MCP capabilities in existing and external apps. All four create templates carry the shared upsert skill, and npm packages both skills.
- **Breaking:** cut the public package to v9. Handlers receive direct invocation contexts; REST, JSON-RPC, and MCP use explicit `route()`, `method()`, and `tool()` declarations. The `CommandContext`/`respond` API, HTTP/MCP `App.invoke` bridge, argv-derived wire adapters, runtime gateway, and legacy server entry points are removed.
- **New:** add `cli.guard` and `mcp.guard`, supplement/override/public operation guards, and one discriminated `mcp.http.middleware` admission result for request-local caller seeding. MCP stdio and local calls continue through fresh local-env-only seeds, relays perform policy at the destination, and HTTP denials with challenge/status metadata complete before progress SSE.
- **New:** compose standalone apps with keyed `children` mounts. Build-time snapshots namespace CLI, REST, JSON-RPC, and MCP declarations, intersect exposure, scope child environment/header lookups by prefix, preserve child guards/hooks, and fail closed on collisions. The parent alone owns transports and lifecycle; OAuth, Tasks, runtime imports, stores, and child processes remain unmerged.
- **Fix:** keep compiled declarations, invocation runners, native discovery encoders, and registry/catalog internals off the package root; export only public v9 authoring, middleware, and child-composition contracts.
- **Changed:** limit Biome to `noUnsafeFinally` and `noGlobalEval` errors; formatting, style and overlapping TypeScript checks are no longer release gates. Intentional cases may use a narrow inline suppression with a reason.
- **Fix:** release automation now excludes `.agents/` from release commits while still staging all product and documentation changes.
- **Fix:** make each app package's `package.json` the canonical version source, including the Homebrew template and its release tooling.
- **Fix:** in MCP mode, app writes to stdout outside a tool call (module-level `console.log`, stray timers) go to stderr instead of corrupting the JSON-RPC wire.
- **Docs:** reconcile v9 docs with the implemented declarations and generated calls. Document CLI/MCP guard and caller-seed composition, keyed child snapshots, bare `serve` versus selected HTTP mounts, and the zsh development prerequisite. Keep host compatibility, OAuth integration, and MCP Tasks explicitly unimplemented or app-owned.
- **Planning (unimplemented):** consider an opt-in OAuth helper for hosted `/mcp`. A future implementation would handle metadata and challenges; apps would supply token verification and authorization policy.
- **Planning (unimplemented):** consider URL-mode elicitation for upstream OAuth sign-in, with a manual sign-in-and-rerun fallback. Neither path would change the tool's JSON Schemas.
- **Planning:** compare input binding and invocation, MCP transport adapters, app-owned task providers, and hosted OAuth integration with matching app sketches and verification criteria.
- **Planning:** select native binding and result encoding with a shared guarded runner. Route guards and handlers receive one typed input object; path, query, and body stay separate on the wire and can't map to the same input key.
- **Planning:** select one MCP transport per process, shared tool declarations, and one `mcp.http.middleware` admission/caller-seed callback.
- **Planning (unimplemented):** consider named `get`, `update`, and `cancel` callbacks for MCP Tasks and an explicit task return. Jobs and app-specific operations stay app-owned.
- **Planning:** compare a surface-neutral factory, operations first, and independent surfaces in the next-major design. Each sketch shows the same command, route, and tool plus startup and cleanup. Common requirements live in the behavior reference. The companion app preview illustrates the factory approach and marks gaps from open decisions. Keep one package and one executable per app; backward compatibility and migration are non-goals. No runtime changes.
- **Planning:** select the surface-neutral factory for the next major. Keep explicit optional CLI, HTTP, MCP, context, listener, lifecycle, and keyed child-composition contracts.
- **Planning (unimplemented):** if gateway-style curation is implemented later, require explicit Zod contracts for validation and discovery. Native external schema import or reflection, live or per-caller catalogs, transparent federation, and merging child runtimes are unsupported.
- **Docs:** move use cases into `docs/use-cases/`, distinguish implemented v9 surfaces from unimplemented design notes, and link to examples and starters.
- **Docs:** cover app-owned terms acceptance, per-user preferences enforced by guards, and owner-controlled startup catalogs for local plugins, Homebrew, and Docker.
- **New:** the package-root `resolveConfigDir(appKey, override?)` helper resolves a native per-user config directory or a complete absolute override, and creates it recursively when explicitly called. Loading and storage remain app-owned. See [Configuration directory](docs/cli-program.md#configuration-directory).
- **Planning:** clarify next-major mirror-first Approach C framing, require `app.run()` to resolve via `process.exitCode` (no `process.exit()`) so app cleanup runs, require `/mcp` guard evaluation before SSE starts so `403 insufficient_scope` still works, and add MCP `2026-07-28` `CacheableResult`, deterministic `tools/list`, and `Mcp-Method`/`Mcp-Name` header details. Add deep-dive notes comparing 8.x gateway bundles vs child mounts and guard composition / caller handoff.
- **Planning:** pivot next-major surfaces to drop auto-generated HTTP-to-JSON-RPC (`/api-rpc`) and MCP-to-HTTP (`/tools/{name}`) mirrors and add a standalone `jsonRpc` surface (`/rpc`, `/rpc/openrpc.json`, `myapp rpc ...`); adopt surface-level default guards (supplementable/overridable per operation), standardized `{app} serve ...` service launch, KISS `resolveConfigDir` directory creation, structured handler errors (`AppError`) plus Web `Response` for non-200 HTTP returns, static custom header forwarding on mounted HTTP/remote-MCP children, and dropping runtime `argsbarg gateway` / `mcpGatewayRegistry`.
- **Docs:** add `docs/mcp/harness/` (`claude-code.md`, `opencode.md`, `cursor.md`, `copilot-cli.md`) for config syntax and host-verification gaps. Local fixtures do not establish per-harness MCP compatibility.
- **Planning:** select async call overlap by default for the next major, without changing idle-host wakeups. Keep validated values in `ctx.inputs`, use separate local env and request header accessors, and allow boolean or structured guard results. Local MCP mirrors run shared guards, not HTTP middleware.
- **Planning:** add `--relay` to REST, JSON-RPC, and MCP CLI mirrors for real requests to a running server. Without the flag, calls stay in-process.
- **Planning:** drop `/mcp-rpc` from the next-major design. MCP tools use `tools/call`; standalone `/rpc` methods remain explicit.
- **Planning:** split v9 implementation into independently testable slices, with shared-interface handoffs and one owner for final factory wiring.
- **Planning:** define intent-first bootstrap and upsert skills that clarify scope before deep discovery and flag relevant published updates without upgrading automatically.
- **Docs:** remove the repository requirement to use `thread-memory` before making changes.

## [8.3.1] - 2026-11-10

- **Fix:** Add npm repository metadata and update the README GitHub link to the renamed `bdombro/argsbarg` repository.

## [8.3.0] - 2026-11-08

- **New:** `argsbarg gateway [alias=]bundle.mjs…` serves several argsbarg MCP plugins from one Node process over stdio, saving one Node runtime per plugin per agent session. Tools are named `<alias>_<tool>`, instructions get one section per plugin, resources merge, and one shared `mcp_resource_read` tool reads any of them. Bundles join unchanged: `app.run()` registers with the gateway when it imports them. Plugins must be built with this version or later. This 8.x gateway is removed by the v9 cutover.
- **New:** `errorReporter` on the app spec, made with `createErrorReporter({ dsn, env })`, sends command failures (CLI, HTTP, MCP) to a Sentry-compatible collector such as Bugsink, with zero dependencies. Input errors, help, unknown routes, cancellations and deliberate `process.exit` calls are not reported. Apps can also call `reportError` / `reportMessage` directly. Each reporter holds its own DSN, so plugins sharing a gateway still report to their own projects. See [Error reporting](docs/logging.md#error-reporting).

- **Fix:** `argsbarg create` writes the template's `.gitignore` when the installed package has none. npm never publishes `.gitignore` files, so projects created from the npm package had no `.gitignore` and their initial commit included `node_modules`.
- **Fix:** `app.run()` now waits for stdout and stderr to drain before exiting. When stdout was a pipe, a handler result over ~64 KB was cut off at the pipe buffer size because the process exited while the write was still queued.

## [8.2.0] - 2026-11-05

### Changed

- MCP negotiation now includes `2025-11-25`, retaining `2025-06-18`, `2024-11-05`, initialization, ping, and once-per-session roots discovery with its five-second fallback.
- Optional `mcpServer.validateOutputs` checks typed MCP results without coercion, defaults, or key stripping. Opted-in typed results and JSON text match the advertised object-rooted schema; default string envelopes and scalar/array wrappers remain compatible. CLI and REST output validation is unchanged.
- MCP handlers receive cooperative cancellation and opted-in progress through `ctx.mcp`. Cancelled queued work is skipped, active abortable children can stop, and tools remain serialized.
- Explicit standard tool annotations are emitted without inferred safety claims. Parse/envelope/metadata failures now return recoverable protocol errors.
- Non-serializable MCP results return tool errors without ending the session. Updated docs and npm examples for a compatible minor; the modern-only rewrite, native media, and Streamable HTTP remain deferred.

## [8.1.0] - 2026-11-05

### Added

- MCP stdio servers automatically select workspace cwd once after client initialization when exactly one usable local root is reported. Child CLIs inherit it without consumer changes. Unsupported, ambiguous, unusable, or failed roots retain launch cwd; unanswered client requests fall back after five seconds.
- Separate MCP follow-up plan covering protocol compatibility, JSON-RPC validation, structured results, cancellation/progress, tool annotations, native content, and optional Streamable HTTP. Future features remain unimplemented.

### Fixed

- MCP stdin keeps reading and routes client responses independently while application requests remain serialized. Wire writes bypass tool output capture, and pending workspace discovery settles on disconnect or write failure.

## [8.0.3] - 2026-11-02

### Added

- `mcp_resource_read` MCP tool: when `mcpServer.resources` is non-empty, `tools/list` gains a tool that returns any resource body by URI (`uri` is an enum of the registered URIs), so hosts that only expose tools to the model (e.g. Copilot) can still read resources. `initialize.instructions` gets a one-line pointer to it when instructions are set, and `.mcpb` manifests list it. A command that already maps to `mcp_resource_read` keeps the name and the built-in is skipped.

### Changed

- `agent-plugin` template: `just release` no longer asks for confirmation and has no `--dry-run`; it tests, bumps, builds, commits all changes, tags, pushes and creates the GitHub release in one go.
- Templates (`api`, `agent-plugin`) define each command's Zod schemas at the top of its `command.ts` instead of a per-command `types.ts`; docs and template `AGENTS.md` now recommend a sibling `schemas.ts` only when a schema is shared or large.

## [8.0.2] - 2026-09-30

### Removed (breaking)

- The `not_ready` `InvokeFailureKind` is gone (nothing produced it once the config readiness checks were removed), and OpenAPI no longer lists a 503 response on user routes. `/health/readiness` still answers 503.
- **App settings are no longer argsbarg's concern.** `appConfig` (config file, env bindings, precedence, setup wizard) and the `configure` built-in (`configure`, `get`, `set`, `install`, `uninstall`, `status`) are removed, along with `ctx.appConfig`, `App.appConfig`, `App.exportAppConfigSchema()`, `appConfig` on `InvokeHookContext` / `ReadinessContext`, and the `missing_config` failure kind. Setting `appConfig` or `configure` on the app root now fails at startup with a pointer here. **Migration:** keep settings in app code (env vars, or your own JSON file) and add your own command if users edit them. `configure` is an ordinary command name again.
- **No MCP or skill install.** argsbarg no longer writes `~/.agents/mcp.json` or Codex / OpenCode / OpenClaw configs, and no longer detects or cleans up `~/.agents/skills/<app>/`. Agent plugins and `.mcpb` bundles (`mcp bundle`) are the supported MCP install path; `docs mcp` now generates plugin and manual client setup (Cursor, Claude Code, Claude Desktop, Codex, OpenCode). Plugin and bundle manifests no longer carry `userConfig` / `variables` / env mappings derived from `appConfig`.
- **No `docs` built-in or docgen.** The `docs` command and config (`docs.topics`, `docs.enabled`), the generated `cli` / `cli-schema` / `mcp` / `http` / `openapi` docs and `--save`, the `<key>://docs/<topic>` and `<key>://schema` MCP resources, and `mcpServer.schemaResourceUri` are removed; setting `docs` on the app root fails at startup. OpenAPI is still served at `GET /openapi.json` and `/swagger`, and `generateOpenApi` / `schemaJson` remain library helpers. `docs` is an ordinary command name again. Removed exports: `DocsConfig`, `DocsTopic`, `defaultDocsTopicResourceUri`, `resolveDocsTopicResourceUri`.
- **No generated agent skill.** `mcp bundle` plugins ship the repository skill (`skills/<key>/` or `mcpServer.bundle.skillsDir`) when present and no skill otherwise; the generated MCP pointer-skill fallback is gone.
- **No managed `AGENTS.md`.** `scripts/merge-agents-md.ts` and the `<!-- argsbarg:managed -->` markers are removed; template `AGENTS.md` files are plain starting points that projects own. The `consumers-*` justfile recipes are removed.
- **No self-update or binary placement** (`configure install --update`, Homebrew/`~/.local/bin` detection). Update through the package manager (`brew upgrade`, npm).
- `GET /health/readiness` reports only the `custom` check (`config_file` and `config_required` are gone).
- A relative `log.file` resolves against the working directory instead of the app config directory.
- **YAML input is gone.** Document-mode arguments, document stdin, and HTTP request bodies accept JSON only (`invalid JSON` / `Invalid JSON body` otherwise). The YAML-style schema sections in help are unchanged.
- **`OptionKind`, `ValueFormat`, `FallbackMode`, and `ParseKind` are `as const` objects plus same-named union types, not TypeScript enums** (so argsbarg runs under Node type stripping). `OptionKind.String` etc. still work and the values are unchanged; code that used them as types (`kind: OptionKind.Presence` in a type position) needs `typeof OptionKind.Presence`.
- **The package no longer ships `src/` or the `bun` export condition.** Every runtime, Bun included, loads the compiled `dist/`. Types are `tsc`-emitted `dist/**/*.d.ts` (with declaration maps) instead of a bundled root `index.d.ts`; dts-bundle-generator is gone, and argsbarg and all four templates use TypeScript 7.
- **`argsbarg create`:** `--class-name`, `--tap`, and `--homepage` are removed. The identity file moved to `src/create-identity.ts` and holds `key`, `releaseRepo`, `desc`, and `template`; the Homebrew template derives the formula class and homepage itself.
- Removed exports: `userHome`, `displayAppConfigPath`, `resolveAppConfigPath`, `AnyAppConfigSnapshot`, `ResolvedConfig`, `AppConfig`, `AppConfigEntry`, `AppConfigResolveContext`, `AppConfigResolveFn`, `ConfigureConfig`, `ConfigureHookContext`, `ConfigureTargets`, `InstallTargetSpec`, `ResolvedInstallTarget`.

### Added

- **npm templates.** `cli` (the default), `api`, and `agent-plugin` are npm projects: `npx <key>`/`npm install -g`, justfile tasks, `tsc` build, `node --test`, a gated `just release` → `npm publish`, and docs read from the package at runtime. `api` uses `node:sqlite`. `create` runs `npm install`/`npm test` for them. `agent-plugin` bundles with esbuild and gains a CHANGELOG and a release confirmation prompt.
- **`homebrew` template:** a minimal Bun-compiled binary with a Homebrew formula, tap, and gated GitHub release. It is the only template that uses Bun.
- **Runs on Node ≥ 20 as well as Bun.** The package ships compiled JS in `dist/`, which every runtime loads, and the `argsbarg` bin is a Node script (`dist/cli-tool/main.js`). The HTTP server uses `node:http`; stdin and subprocesses use `node:` APIs. See "Runtime" in `docs/decisions.md`.

### Fixed

- HTTP and MCP servers now honor `log.enrich` and `log.serialize` (the serve config dropped them, so only direct `LogEmitter` use applied them), and a `log.file` starting with `~/` expands to the home directory instead of creating a literal `~` directory.
- `cli.completions` (`enabled: false` / `hidden: true`) now removes a command from bash, zsh, and fish completions; it was declared but never read.
- With `httpServer`, `mcpServer`, or `completion` off, a root command of that name is an ordinary app command, as documented: it runs (with hooks) instead of failing with "not available for this app". Apps without such a command still get that message.
- `app.run()` now runs app `hooks` for user commands on the CLI (`beforeInvoke`, `afterInvoke`, and `formatError`/`onError` on failure), matching `app.invoke()` on HTTP/MCP. Previously `run()` skipped them, so `beforeInvoke`-attached state (e.g. the template DB) was missing on the CLI.

### Changed

- Internal source reorganized after the removals: `help.ts` and invoke hooks live under `src/runtime/`, completion scripts under `src/builtins/completion/`, and MCP plugin/bundle packing under `src/mcp/pack/`. The hook skip-list no longer treats `configure`/`docs` as built-ins, so hooks now run for app commands with those names. The `argsbarg` bin (`src/cli-tool/`) uses only the public API; the template capability test moved to `src/runtime/`. Unused internals were deleted (`runCreateCommand`, `parseCreateArgv`, `templateDir`, `ecsLevel`, `CliPresentationNode`). Public exports are unchanged.
- **Help is plain text on every output:** no box borders and no color; sections start with a `── Title ───` rule sized to the terminal (80 columns when piped). TTY and piped help are identical except that schema sections show by default only when piped.
- `completion <shell> --help` gives generic setup instructions (current session and shell rc) instead of Homebrew-specific notes.
- Error messages on stderr are no longer colored red.
- The top-level `examples/*.ts` scripts are now type-checked with argsbarg (Node types only, so Bun APIs fail) (`examples/nested.ts` used `Bun.file`; it now uses `node:fs/promises`).

## [8.0.1] - 2026-09-30


## [8.0.0] - 2026-09-30

### Changed (breaking)

- **New naming: an app is built with `argsbarg({ … })` from a spec of `command`s, and the `Cli` prefix is gone.** `argsbarg({ … })` validates the spec and returns the app (`export const app = argsbarg({ … })` in `src/app.ts`, then `await app.run()`); `App` is exported as a type only. Commands either run (`handler`) or group subcommands (`commands`), and both are declared with `command({ … })`. The definition is the **spec**: `app.spec`, `ctx.spec`, and `spec` on hook/runtime contexts; spec helpers (`generateOpenApi`, `schemaStrictnessWarnings`, `mcpSizeReport`, `packMcpBundle`, …) take `app.spec`. Public types drop `Cli` because argsbarg serves HTTP and MCP too; it stays only where it means the CLI surface (`CliExposureConfig`, `cliErrWithHelp`, the `"cli"` invocation). Key renames:

  | 7.x | 8.0 |
  | --- | --- |
  | `const program = { … } satisfies CliProgram; new Cli(program).run()` | `export const app = argsbarg({ … }); await app.run()` |
  | `src/program.ts` | `src/app.ts` |
  | `cli.program` / `ctx.program` / hook `ctx.program` | `app.spec` / `ctx.spec` / hook `ctx.spec` |
  | `CliProgram` / `CliProgramHooks` | `AppSpec` / `AppHooks` |
  | `{ … } satisfies CliLeaf` / `CliRouter` | `command({ … })` |
  | `CliNode` / `CliLeaf` / `CliRouter` | `Command` / `RunnableCommand` / `CommandGroup` |
  | `CliOption` / `CliPositional` / `CliContext` | `CommandOption` / `CommandPositional` / `CommandContext` |
  | `CliOptionKind` / `CliValueFormat` / `CliFallbackMode` | `OptionKind` / `ValueFormat` / `FallbackMode` |
  | `CliSchemaValidationError` / `LeafInputError` / `CliJsonSchema` / `CliLeafInputs` | `SchemaValidationError` / `InputError` / `JsonSchema` / `CommandInputs` |
  | `CliAppConfig` / `CliLocals` / `CliInvocation` | `AppConfig` / `Locals` / `Invocation` |
  | `CliMcpServerConfig` / `CliHttpServerConfig` / `CliDocsConfig` … | `McpServerConfig` / `HttpServerConfig` / `DocsConfig` … |
  | `CliCliExposureConfig` | `CliExposureConfig` |
  | `isDocumentLeaf` / `buildLeafInputSchema` / `leafWireOptions` | `isDocumentCommand` / `buildCommandInputSchema` / `commandWireOptions` |
  | `cliSchemaExport` / `cliSchemaJson` | `schemaExport` / `schemaJson` |

  Validation now happens when `argsbarg()` runs (at import of `src/app.ts`). The docs name the app's own config schema `Settings` so it doesn't clash with argsbarg's `AppConfig` type. `declare module "argsbarg"` augmentations use `Locals` / `ServerState`. User-facing messages say "command" / "command group" / "app root" instead of leaf / router / program root.

- Schemas are authored in Zod 4 (`zod` is now a peer dependency). `inputSchema`, `outputSchema`, `httpServer.errors.errorSchema`, and `mcpServer.errors.errorSchema` take Zod schemas; argsbarg validates with Zod and emits JSON Schema (draft 2020-12) for MCP `tools/list`, OpenAPI, non-TTY help, and `docs cli-schema`. Passing a JSON Schema object fails at startup with a migration error.
- `program.appConfig.jsonSchema` is replaced by `program.appConfig.schema`, which takes a Zod object schema (`z.strictObject` recommended). Without it, argsbarg still synthesizes an all-string schema from `entries`.
- `ctx.inputs` for a leaf with `inputSchema` is now the schema's parsed output: defaults and transforms are applied, and strict schemas reject unknown keys as before.
- Schema validation errors are Zod's messages prefixed by path, polished for agents: missing fields read `name: required`, unknown keys list what is allowed (`$: Unrecognized key: "titel" (allowed: action, doc, title)`), and union/enum mismatches echo the rejected value (`steps.0.kind: Invalid discriminator value. Expected 'alpha' | 'beta' (got "alfa")`). This replaces argsbarg's union-narrowing rewrites.
- Partial config validation (`configure set`, bootstrap) makes top-level keys optional via `.partial()`; nested `required` fields are no longer relaxed.

### Removed (breaking)

- `argsbarg schemagen`, the `/** @sg */` markers, and `__generated__/` artifacts: define schemas in Zod instead. The `ts-json-schema-generator` and `@cfworker/json-schema` dependencies are gone (argsbarg has no runtime dependencies; `zod` is the only peer).
- Subpath exports `argsbarg/cli`, `argsbarg/headless`, `argsbarg/http`, `argsbarg/mcp`, and `argsbarg/schemagen`: import from `"argsbarg"` (everything they exported is on the root).
- JSON Schema draft selection via `$schema` (argsbarg emits draft 2020-12) and the `comma-list` JSON Schema format registration.
- The `consumers-schemagen` recipe; `sqsp-i18n-tools-poc` is no longer a tracked consumer. `consumers-dev` now forces the install, adds `zod`, and removes the nested dev copy of zod; the new `examples-install` recipe reinstalls the in-repo examples.
- `ctx.inputsAs<T>()`: use `ctx.inputs` with `command`.
- The `CliHandler` type export (unused since handlers are typed through `command` / `program`).
- `kind: "json"` leaves, `isJsonLeaf`, and `JSON_LEAF_BODY_KEY`: use `kind: "document"`, `isDocumentCommand`, and `DOCUMENT_LEAF_BODY_KEY`. `kind: "json"` now fails at startup with a migration error.
- `CliSkillConfig` / `program.skill` (it had no effect since skill generation was removed).
- The dedicated startup errors for long-removed `configure` settings (`prefix`, `agentIntegration`, and per-host skill/MCP targets). Unknown target keys still fail with `configure.targets.<key> is not a valid target key`.

### Migration (7 → 8)

1. Add `zod@^4` to your dependencies.
2. Convert each `/** @sg */` type to `export const X = z.strictObject({…})` plus `export type X = z.infer<typeof X>`, copying every JSDoc into `.describe("…")`. Agents read these descriptions, and Zod does not read JSDoc.
3. Pass the Zod schemas to `inputSchema` / `outputSchema` / `errorSchema`, rename `appConfig.jsonSchema` → `appConfig.schema`, build the app with `export const app = argsbarg({…})` in `src/app.ts` (`await app.run()` in `index.ts`), wrap every command in `command({…})`, use `ctx.spec` / `app.spec` where you used `ctx.program` / `cli.program`, replace `ctx.inputsAs<T>()` with `ctx.inputs` (path params: `ctx.pathParams`), change `kind: "json"` to `kind: "document"`, and drop `skill: { … }`.
4. Replace subpath imports with `"argsbarg"`, delete `__generated__/`, and remove the `schemagen` recipes and gitignore rules.
5. Diff `docs cli-schema` output before and after to confirm every description survived. See `docs/developing.md` → "Upgrading consumer apps to 8.0".

### Added

- `command()` infers `ctx.inputs` from `inputSchema` and types the handler return from `outputSchema`. It is now the way to declare leaves; `{ … } satisfies RunnableCommand` is no longer documented or used in the templates (it still compiles, but its handler gets untyped `ctx.inputs`).
- `program()` declares the program root: router roots keep their literal type, and a leaf root (one-command CLI) gets the same `ctx.inputs` inference as `command`. It replaces `satisfies Program` in the docs and templates.
- `command()` also types `ctx.inputs` for leaves without an `inputSchema`, from their own `options` / `positionals` literals: presence flags are `boolean`, numbers `number`, enums their `choices` union, durations `number` (ms), comma-lists `string[]`, and required or defaulted options are non-optional. Types only; runtime parsing is unchanged. `CommandBase.options`, `positionals`, and `CommandOption.choices` accept readonly arrays.
- Leaves can declare `pathParams: z.strictObject({ id: z.string().describe(…) })` for the `:param` segments above them: values are validated before the handler, typed as `ctx.pathParams` with `command`, and described in MCP tool schemas and OpenAPI path parameters. Startup checks that the keys match the route and are not also declared by `inputSchema`. The raw segments stay available as `ctx.rawPathParams`.
- Startup validation emits every schema eagerly, so schemas JSON Schema cannot represent (transforms, `z.date()`, …) fail at startup with the leaf named.
- `schemaStrictnessWarnings(program)` (exported) lists input and config objects that accept unknown keys (`z.object` instead of `z.strictObject`). The schema templates assert it is empty in `src/program.test.ts`, and MCP and HTTP servers log each warning at startup (`schema.strictness`).
- JSON Schema authoring guide rewritten for Zod (`docs/json-schema-subset.md`), and ADR 4 (Zod as the schema layer) supersedes ADR 2.
- The root export now includes every public type that was previously only reachable through the bundled `index.d.ts` (`RunnableCommand`, `CommandGroup`, `Command`, `JsonSchema`, …), plus the HTTP server and Claude/Cursor plugin helpers.

### Fixed

- `PUT` / `PATCH` on `:param` routes (e.g. `/workspaces/:id`) no longer fail with `unknown property "id"` when the leaf's `inputSchema` is strict: path parameters the schema does not declare are left out of validation and merged into `ctx.inputs` (also available as `ctx.pathParams`).
- MCP tools under `:param` routers (e.g. `workspaces :id get`) now list each path parameter as a required argument and route calls to the given value. Previously their input schemas omitted the parameter and calls routed the literal `:id` segment, so agents could not address these routes.
- Document leaves under `:param` routes accept HTTP and MCP calls whose body carries the path parameters (they are validated as path parameters, not body fields).
- OpenAPI request and response schemas no longer embed a root `$schema`.
- The `cli` and `api` templates' `scripts/release.ts` honor `--dry-run` for releases (it previously applied only to `--purge`, so a "dry run" really released) and ask for confirmation unless `--yes` is passed. Both templates now ship a `CHANGELOG.md` (the release script promotes `[Unreleased]`), and all template release scripts read the version from `src/app.ts`.
- The `agent-plugin` template lists `argsbarg` and `zod` under `devDependencies`: they are only needed to build the committed Node bundle, which inlines them (the bundle itself is unchanged).
- Copy templates are renamed and keyed by their directory: `examples/cli` (default; was `full-example`), `examples/api` (was `full-example-json`), and `examples/agent-plugin` (was `mcp-plugin`). `argsbarg create --template cli|api|agent-plugin` (was `cli` / `json` / `plugin`); `create-identity.ts` stores the same key. The example apps inside are `example-cli`, `example-api`, and `example-agent-plugin`. The interactive picker now lists every template (it only offered two), and `create --check` recognizes all three.
- The mcp-plugin example's Node bundle (`dist/mcp-plugin.mjs`, which both plugin manifests run) is tracked in git; the root `.gitignore` had excluded it. `argsbarg create --template plugin` now builds `dist/<key>.mjs` (`just build`) before the initial commit.

## [7.1.4] - 2026-09-30

### Changed

- The MCP plugin example now ships a committed, self-contained Node bundle (`dist/mcp-plugin.mjs`) that both plugin manifests run with `node`, replacing source-only `bun start`. Plugin users need Node >=20 instead of Bun, and startup installs nothing. `just check` rebuilds the bundle, the release script rebuilds it after the version bump, and the optional `docs/node-distro.md` guide is removed.

## [7.1.3] - 2026-09-29

### Added

- MCP tools whose `inputSchema` or `outputSchema` root is not `type: "object"` (e.g. a discriminated-union `anyOf` from `export type Input = A | B`) are now wrapped for MCP as `{ input: <schema> }` / `{ result: <schema> }`, with `definitions` moved to the new root. MCP requires an object root, and the TypeScript SDK rejects anything else; previously these tools shipped schemas clients refused or showed no fields for. `tools/call` unwraps `input` before invoke (handlers and `inputSchema` validation still see the exact union) and wraps `structuredContent` under `result` to match. CLI and HTTP are unchanged. See `docs/mcp.md`.
- Startup validation (MCP enabled only): every exposed MCP tool's served schemas must have resolvable local `$ref`s, and wrapped schemas must not use `$ref: "#"`.
- `full-example-json` gains a `shape-area` union-input leaf demonstrating the MCP wrap.
- `argsbarg create` drops template lines marked `# argsbarg-dev-only` from new projects. The in-repo examples use it for the `just setup` step that repairs `node_modules/.bin/argsbarg` for `file:../..` installs (now in all three templates); scaffolded projects never see it.

### Changed

- Docs now use `bun x` instead of `bunx`, and `create` examples use `bun x argsbarg@latest create` so scaffolding never runs a stale cached argsbarg (old templates, old `^` version in `package.json`). `create --check` examples keep `bun x argsbarg` so they check against the project's installed version.
- The MCP plugin example now defaults to source-only Bun startup with inline Claude and Cursor MCP configuration, updated plugin recipes, unit/integration/agent-E2E guidance, and an optional Node distribution guide.

### Fixed

- schemagen now hoists a root `$ref` (from `export type Input = Inner`, generic aliases like `Box<string>`, or alias chains) to the object definition it names. Previously these roots had no `type: "object"` or `properties`, so MCP rejected the tool schema, `--help` showed no input rows, and Json-option/`properties` checks were skipped.
- schemagen no longer adds `additionalProperties: false` to non-object roots. On a union root it rejected every property, so union-typed inputs never validated.
- JSON Pointer `$ref` resolution (discriminated-union error reporting, OpenAPI dereferencing) now decodes percent-escaped segments such as `#/definitions/Box%3Cstring%3E`.
- The `full-example` and `full-example-json` justfiles derive `tap_parent`/`tap_path` from a literal `tap := "org/repo"` instead of raw `{tapOrg}`/`{tapRepo}` placeholders, which only `create` filled in. Run in-repo, the Homebrew recipes targeted `Taps/{tapOrg}/homebrew-{tapRepo}`, and `create --check` reported drift. A new test runs `create --check` on every in-repo template as part of `just test`.
- The MCP plugin example's release `--dry-run` now prints the planned actions without running checks, changing files, or publishing.

## [7.1.2] - 2026-09-25

### Added

- `mcpServer.instructions` — an optional string returned as `initialize.result.instructions`. Claude Code adds it to the system prompt of every session; Cursor writes it to `mcps/<server>/INSTRUCTIONS.md`.
- MCP protocol version negotiation: `initialize` now echoes a client's `2025-06-18` or `2024-11-05` `protocolVersion`, and answers `2025-06-18` (the newest) when the request omits it or asks for an unsupported version. Previously the server always claimed `2024-11-05` regardless of what the client sent or what fields it actually returned. `tools/list`'s `outputSchema` and `tools/call`'s `structuredContent` — both defined starting in `2025-06-18` — are now only sent for sessions that negotiated that version or later; a `2024-11-05` session no longer receives fields from a spec revision it never agreed to.
- `mcpSizeReport(root)` and `mcpServer.sizeLimits` — measures every MCP tool's `description` length and pretty-printed definition (bytes and lines) against configurable limits approximating two real client behaviors (Claude Code truncates long tool descriptions; Cursor reads each tool's synced definition file in bounded chunks), and returns warnings for anything over. `serveMcp` runs this at startup and writes warnings to stderr before the "MCP ready" line; `docs mcp` now includes a `## Tool sizes` table. Set any limit to `false` to disable that check.
- `mcpTool.notes` (`string | false`) — overrides a leaf's `notes` in the MCP tool description only; CLI `--help` continues to show the leaf's own `notes` unchanged. Useful for a note that only makes sense with `--help` in front of it, or to keep a tool's definition under a size limit.

### Changed

- Discriminated `anyOf`/`oneOf` unions (every branch has a `properties` key with a string `const` or all-string `enum`, and the value sets are disjoint) now report only the branch matching the instance's discriminator value, instead of every branch's unrelated errors at once. A missing, non-string, or unmapped discriminator value collapses to one synthetic message naming the valid choices. Non-discriminated unions are unaffected. Along the way, two cfworker `@cfworker/json-schema` quirks are also cleaned up for every validated schema (not just discriminated unions): a spurious `additionalProperties` + `"False boolean schema."` pair it emits even for a property that's genuinely declared in `properties`, and dropping now-redundant wrapper errors (`$ref`, `properties`, `items`, `anyOf`, `oneOf`, …) once a more specific error survives underneath them. Discriminator detection also resolves each branch through `$ref` before inspecting its `properties` — schema generators such as `ts-json-schema-generator` write every `anyOf` branch as a bare `{ $ref }` into `definitions` rather than inlining it, which previously made every branch look property-less and silently fell back to the noisy full-error listing.

## [7.1.1] - 2026-09-25

### Added

- **`argsbarg create --template plugin`** — support `"plugin"` choice for scaffolding agent MCP plugins with in-repo Cursor and Claude manifests.

### Changed

- **AGENTS.md** — updated Memory section to use `thread-memory` MCP plugin (`recall`/`feedback`) backed by centralized SQLite store.

### Fixed

- Headless tool failures (MCP `tools/call` and HTTP JSON `{ "error" }`) now return the full error message (ANSI stripped, newlines preserved) instead of collapsing to the first line.
- `packClaudePlugin`, `packCursorPlugin`, and `packMcpBundle` staged the compiled binary via `cpSync(src, dest, { mode: 0o755 })` — but `cpSync`'s `mode` option is a bitmask of copy-behavior flags (`COPYFILE_EXCL`/`FICLONE`/`FICLONE_FORCE`, valid range 0–7), not a POSIX file permission mode. `0o755` (493) was always out of range; a stricter Bun `fs.cpSync` validation now throws on it instead of silently ignoring it. Fixed by dropping the bogus `mode` option and calling `chmodSync(dest, 0o755)` after the copy, which is what the code actually intended.

## [7.1.0] - 2026-09-18

### Changed

- Updated copy-template READMEs (`full-example`, `full-example-json`) to be user-facing (Homebrew install via tap and simplified formula install, CLI commands, usage examples, agent/MCP integration, and documentation links) rather than template contributor guides.
- Copy-template justfiles use hardcoded CLI/tap literals (substituted by `argsbarg create`); removed `scripts/print-identity.ts` and runtime `bun` indirection. `{tapOrg}` / `{tapRepo}` remain only for Homebrew tap paths. Comment documents `set shell`.
- Inverted `AGENTS.md` hierarchy in copy templates and consumer sync: argsbarg managed framework baseline sits at the top (under the app title) with an explicit precedence note, and all app-specific sections (`## Tooling`, `## Documentation`, `## App conventions`, custom sections) live below `<!-- /argsbarg:managed -->` so project-specific rules override framework defaults. `merge-agents-md` automatically migrates legacy sandwich layouts to the new structure.

### Added

- **`mcp-plugin` copy template** (`examples/mcp-plugin/`) — Agent MCP plugin template for Cursor and Claude Code marketplaces, featuring in-repo manifests (`.cursor-plugin/plugin.json`, `mcp.json`, `.claude-plugin/plugin.json`, `.mcp.json`), a standalone bundled Node script (`scripts/mcp.mjs`), and an in-memory datastore with `@sg` schemagen.
- Cross-runtime MCP stdio loop using `process.stdin` in `mcpServeStdioLoop` to support standalone bundled execution under Node.js as well as Bun.
- bunfig.toml to examples so bun will auto-install deps on run
- **`mcpServer.cursorPlugin`** — opt-in Cursor plugin zip packaging (`dist/cursor-plugin/<name>.zip`) via `mcp bundle`, generating `.cursor-plugin/plugin.json`, `mcp.json` with `${CURSOR_PLUGIN_ROOT}`, and preservation of repository skills.
- **Plugin skill preservation** — `mcp bundle` (`claudePlugin` and `cursorPlugin`) copies repository skills (`skills/<key>/`) when present in the project, falling back to generated MCP routing stubs when absent.
- **Extended bundle metadata** — `CliMcpBundleConfig` supports `displayName`, `homepage`, `repository`, `license`, and `skillsDir` overrides for plugin manifests.

## [7.0.11] - 2026-09-16

### Fixed

- **Help table box sizing and wrapping** — fixed an off-by-two sizing bug in TTY help rendering where table rows wrapped their description column based on `hw - 2` instead of the inner content width `hw - 4`. This caused long table lines to exceed the terminal width and the box borders by up to 2 columns, resulting in the trailing border character `│` wrapping onto a new line in terminals matching `stdout.columns`.

## [7.0.10] - 2026-09-16

### Added

- **Canonical wire input schema generation (`buildLeafInputSchema`)** — unified wire input schema generation across MCP tools, OpenAPI request bodies, and CLI schema export into a single canonical helper. Synthesizes a complete JSON Schema (types, formats, enums, required properties, and positionals) from leaf-local options when `inputSchema` is not explicitly defined.
- **Leaf `inputSchema` in `docs cli-schema`** — `cliSchemaExport` now includes `inputSchema` for every leaf command in the machine-readable command tree (and `<app>://schema` MCP resource), giving programmatic and agent callers a unified JSON Schema input specification for both flag-based and document-based commands.
- **`buildLeafInputSchema` and `leafWireOptions` exports** — exported from framework root, CLI runtime export, and MCP tools module.

## [7.0.9] - 2026-09-16

### Added

- **`kind: "document"` leaf commands with YAML and JSON support** — introduced `kind: "document"` as the primary naming for structured payload leaves, while retaining `kind: "json"` and `isJsonLeaf` as fully backward-compatible aliases. Both `"document"` and `"json"` leaves now accept YAML input in addition to JSON via command positional arguments and piped stdin.
- **YAML request body support in HTTP server** — the HTTP API server now accepts YAML request bodies in addition to JSON for structured document endpoints.
- **`isDocumentLeaf` and `parseDocumentText` exports** — exported `isDocumentLeaf` type guard and `parseDocumentText` utility from framework root and CLI exports.

### Changed

- **Help rendering for document leaves** — usage lines for `kind: "document"` leaves render `[DOCUMENT]` (retaining `[JSON]` for legacy `kind: "json"` leaves) and describe inputs as `"Pass a JSON or YAML document as an argument or pipe to stdin."`

### Added

- **Non-TTY in-band schema discovery in `--help`** — when `--help` is invoked in non-TTY environments (such as pipes, scripts, and AI agent subprocesses), argsbarg automatically outputs full, untruncated YAML `Output Schema` (and `Input Schema` on `kind: "json"` commands) below command options and arguments. Enables zero-drift contract discovery for AI agents in a single turn without reading external documentation.
- **Unboxed plain-text help in non-TTY** — strips Unicode box borders, vertical bars, and trailing whitespace padding when output is not a TTY, outputting clean, indented plain text that optimizes token usage and prevents parsing artifacts in automated tooling. TTY sessions retain compact, rounded UTF-8 boxes without schema bloat by default.
- **`schemaToYamlLines` helper** — exported utility converting JSON Schema definitions (with `$ref` resolution, property JSDoc comments, optional `?` markers, and enums) into clean, human- and agent-readable YAML representation.

## [7.0.7] - 2026-09-15

### Removed

- **Removed all skill generation features** — completely removed the `docs skill` (and `docs skill --save`) built-in subcommands from the CLI runtime. Skill files are no longer generated from code or schemas. Skills are purely authored starter templates located at `skills/<app>/SKILL.md` (conforming to the open https://dotagentsprotocol.com standard), included with examples and scaffolded via `argsbarg create`. Removed skill bundle generation from `configure install` (uninstall continues to clean up legacy `~/.agents/skills/<key>/` directories). Deprecated `program.skill`.

### Changed

- **Consumer AGENTS.md scoped to app authors** — adjusted instructions in `AGENTS.md` copy templates and consumer checkouts. Removed consumer-facing discovery instructions (`--help` discovery belongs in `SKILL.md` for end-user agents) and added guidance for authoring agents to maintain `skills/<key>/SKILL.md` when adding or modifying commands.
- **Omit skill from consumer docgen** — in consumer copy templates, `just docgen` omits skill generation so author customizations in `skills/<app>/SKILL.md` are not overwritten. Skills are included with examples and scaffolded via `argsbarg create`.

## [7.0.6] - 2026-09-15

### Changed

- **Repository skill convention (`skills/<app>/SKILL.md`)** — `docs skill --save` now writes to `./skills/<app>/SKILL.md` instead of `./docs/skill.md`, aligning with the open skill repository standard. Automatically removes legacy `./docs/skill.md` when saving. Updated `argsbarg create` to scaffold `skills/<app>/SKILL.md`.
- **Intent-based agent skill router** — `skill.md` / `SKILL.md` is now an intent-based router directing agents to specific subcommands and guiding them to use `<subcommand> --help` for JIT option and positional discovery. Dropped `reference.md` generation and install, preventing agent context window bloat and outdated flag hallucinations. `cliSkillInstall` automatically cleans up legacy `reference.md` when refreshing.
- **Consumer agent instructions** — updated `AGENTS.md` managed template to instruct coding agents to use `<cli> <subcommand> --help` instead of reading large API markdown documentation files.

## [7.0.5] - 2026-09-15

### Added

- **Interleaved options between positionals** — options (presence flags and value options) can now be placed anywhere between bounded or optional positional arguments (e.g. `cmd file1 --force file2`), matching varargs tail behavior rather than requiring all options to precede or follow all bounded positionals.

## [7.0.4] - 2026-08-17

### Changed

- **Breaking: leaf-local options only** — options apply on the command node where they are declared (routing groups cannot declare options; program root still may). MCP, OpenAPI, HTTP, and skill wire schemas expose leaf-local options only. `tools/list` is sorted alphabetically by tool name. MCP auto-injects `--yes` for mutating tools; `json`, `yes`, and `verbose` are omitted from MCP/HTTP wire schemas.

## [7.0.3] - 2026-08-13

### Fixed

- **Partial config validation** — skip attaching empty `definitions` / `$defs` companion schemas (fixes `Duplicate schema URI "https://github.com/cfworker"` when schemagen emits `"definitions": {}`).

## [7.0.2] - 2026-08-13


## [7.0.1] - 2026-08-13

### Fixed

- **`configure install` / `uninstall` / `status`** — skip the global required-`appConfig` gate so these subcommands reach their handlers (e.g. `configure uninstall` when config is incomplete).

## [7.0.0] - 2026-08-13

### Changed

- **Breaking: `configure` subcommands** — replace flag modes with `configure install`, `configure uninstall`, and `configure status`. Bare `configure` shows help. Removed `--refresh`, `--remove-all`, `--remove-config`, and `--dry`. `--json` is only on `status` and `get`/`set`. `--yes` only on `uninstall` (skip TTY confirm).
- **Breaking: configure hooks** — rename `afterRefresh` → `afterInstall`, `beforeRemoveAll` → `beforeUninstall` (no aliases).
- **Breaking: Homebrew agent-artifact lifecycle** — drop formula `post_install` and `def uninstall` hooks (sandboxed / unsupported). Generated formulae use `caveats` with `configure install` and `configure uninstall`. `just install-local` runs install after brew; `just uninstall` runs uninstall first. New `just refresh` recipe in copy templates.
- **MCP install idempotency** — `configure install` skips when an existing MCP entry matches; warns and skips on conflict (no overwrite).
- **Configure output** — leaf install/uninstall functions print one line each; removed mutation summaries and progress noise.
- **Capability-aware configure copy** — help text and caveats gate on `skill.enabled`, `mcpServer.enabled`, and non-empty `appConfig.entries`.
- **Copy-template `argsbarg` bin shim** — `just setup` and `just consumers-dev` run `ln -sf` to fix Bun’s broken `node_modules/.bin/argsbarg` link for `file:` deps so `argsbarg schemagen` works.
- **`argsbarg create` (json)** — post-create schemagen prepends the new project’s `node_modules/.bin` to `PATH` so it does not pick up a broken global `argsbarg`.

## [6.3.2] - 2026-08-07


## [6.3.1] - 2026-08-07


## [6.3.0] - 2026-08-07

### Added

- **Cursor `stop` hook** — `.cursor/hooks.json` runs `just test` after agent edits to `justfile` or `*.{ts,tsx,js,jsx}` (excluding `node_modules/`, `dist/`, `.cursor/`); test failures auto-submit up to 20 follow-ups. Shipped in copy templates and argsbarg repo root (Cursor-only; not in `AGENTS.md`).
- **`configure` lifecycle hooks** — `program.configure.afterRefresh` and `program.configure.beforeRemoveAll` for app-specific agent artifact setup/teardown around `configure --refresh` and `configure --remove-all`.

### Fixed

- **`userHome()`** — resolve home from `TEST_USER_HOME` (tests) or platform defaults (`/Users/$USER`, `/home/$USER`, `USERPROFILE`). Never reads `$HOME`, fixing skills/MCP installing or failing to remove under Homebrew's `post_install` / `uninstall` sandbox.

### Changed

- **Breaking: `configure --sync` → `configure --refresh`** — renames the non-interactive agent-artifact refresh flag (skills, MCP, config bootstrap). No `--sync` alias. Copy-template justfiles no longer ship a `refresh-artifacts` recipe; run `configure --refresh --yes` directly.
- **Copy-template justfiles** — `install-local` depends on `uninstall` then `build`. Brew recipes prefix `HOMEBREW_NO_ASK=1`.

## [6.2.2] - 2026-08-07

### Changed

- **Agent instructions (`AGENTS.md`)** — replace `.cursor/rules/*.mdc` with inlined `AGENTS.md` + `CLAUDE.md` (`@AGENTS.md`) in copy templates and consumer sync. `scripts/merge-agents-md.ts` replaces `merge-cli-program-rule.ts` and `merge-code-rule.ts`. Argsbarg maintainer repo uses root `AGENTS.md`.

## [6.2.1] - 2026-08-07

Chore

## [6.2.0] - 2026-07-30

### Changed

- **Breaking: two `argsbarg create` templates** — default `cli` template (`examples/full-example`) is CLI-centric (MCP, HTTP, configure, skills; no schemagen). Schema-first template (`examples/full-example-json`) keeps `@sg` schemagen, `inputSchema`/`outputSchema`, REST CRUD, and in-memory SQLite. Interactive create shows an A/B template picker; `--template cli|json` for non-interactive use. `create-identity.ts` records `template` for `--check` drift detection.
- **Experimental: agent skill install** — single opt-in target via `program.skill: { enabled: true }` installs to `~/.agents/skills/<key>/` (no per-host skill targets). Brew `post_install` sync installs the skill when enabled. Removed `configure.agentIntegration` and per-host skill keys (`cursorSkill`, etc.).
- **Experimental: .agents protocol–only agent install** — MCP configure install writes only `~/.agents/mcp.json` when `mcpServer.enabled` (included in `configure --sync` automatically, parallel to `skill.enabled`). Removed vendor MCP auto-install (Cursor, Claude, Codex, OpenCode, OpenClaw, ChatGPT). Removed `configure.targets.*Mcp`; use `mcpServer.enabled`. Skill bundle adds protocol `skill.md` (+ `SKILL.md` compatibility copy). Docs and generated `docs mcp` document manual Cursor/Claude/Desktop MCP setup and Claude Code skill symlink.

## [6.1.10] - 2026-07-29

### Changed

- Update docs

## [6.1.9] - 2026-07-27

### Added

- **ECS Logging–compatible JSON logs** — default JSON output includes `ecs.version`, nested `labels`, canonical HTTP fields (`http.request.method`, `url.path`, `http.response.status_code`, `event.duration` in nanoseconds), and W3C `trace.id` / `span.id` when `traceparent` is present on HTTP requests.
- **`program.log.enrich`** — additive hook for custom JSON fields (cannot override ECS baseline keys).
- **`program.log.serialize`** — optional full-line JSON formatter that bypasses the built-in ECS formatter.

### Changed

- **HTTP trace propagation** — parses incoming `traceparent`, logs trace/span ids, and echoes an updated `traceparent` on responses.
- **CLI log-format help** — describes JSON as ECS Logging, not generic ECS.
- **Docs** — add server logging documentation for `program.log`, `enrich`, `serialize`, and examples; the current v9 guide is [Server logging](docs/logging.md).

## [6.1.8] - 2026-07-27

### Changed

- **JSON Schema validation** — `inputSchema` and `program.appConfig` validation uses `@cfworker/json-schema`; draft is resolved from each schema’s `$schema` (default Draft-07). Hand-written schemas may opt into 2019-09 or 2020-12 (`$defs` supported). Docs updated for multi-draft and Zod interop.

## [6.1.7] - 2026-07-24

### Changed

- **Internal imports** — argsbarg `src/` uses relative paths instead of the `~/` tsconfig alias, so the published package resolves correctly from `node_modules` without a consumer-side tsconfig workaround.

## [6.1.6] - 2026-07-24


## [6.1.5] - 2026-07-24

### Changed

- **`httpServer.pathPrefix`** — configurable URL prefix for user routes (default `""`; routes at server root, e.g. `/workspaces`). Set `"/api"` for prefixed paths.
- **Health probes** — removed `GET /health` liveness alias; use `GET /health/liveness`. OpenAPI descriptions clarify liveness (online) vs readiness (online + checks passed).

## [6.1.4] - 2026-07-24

### Changed

- **`GET /swagger`** — Swagger UI API reference (replaces `GET /openapi-browser` and Scalar).
- **`GET /openapi.json`** — documents `/health/liveness` and `/health/readiness` probe endpoints under a **Health** tag.
- **OpenAPI tags** — user `/api/*` routes are grouped by top-level command key (router `description` becomes the tag description).
- **Health probe paths** — `GET /health/liveness` and `GET /health/readiness` replace `/health/live` and `/health/ready`.
- **`httpServer.pathPrefix`** — configurable URL prefix for user routes (default `""`; routes at server root, e.g. `/workspaces`). Set `"/api"` for prefixed paths.

## [6.1.3] - 2026-07-24

### Added

- **HTTP REST API** — nested `/api/...` routes from the command tree; `:param` routers; query/body binding; verb inference (`get`/`post`/…); default success statuses (POST **201**, DELETE **204**).
- **Per-surface exposure** — `cli`, `http`, and `mcpTool` blocks replace global `hidden` (`enabled` / `hidden` per surface; `cli.enabled` cascades).
- **Invoke hooks and error pipeline** — `program.hooks` (`beforeInvoke`, `afterInvoke`, `formatError`, `onError`), `failureKind` on `CliInvokeResult`, and HTTP/MCP status mapping (`validation`/`help` → 400, `unexpected` → 500, `missing_config`/`not_ready` → 503).
- **Server runtime and observability** — `ServerRuntime`, ECS logging (`program.log`), `serveHttp(overrides?)` / `serveMcp(overrides?)`, `GET /health/live` and `GET /health/ready`, soft config validation at server start, HTTP/MCP wire hooks, CLI flags on `http` / `mcp serve`.
- **`pathParams`** on parse results and `ctx.inputs`; `:param` shell completion fallback.
- **Schema export** — `outputContentType` on leaves without `outputSchema`; program `errorSchema` from server error config.
- **Export subpaths** — `argsbarg/cli`, `argsbarg/http`, `argsbarg/mcp`, `argsbarg/headless` (root barrel unchanged). These 8.x subpaths are no longer part of the v9 package surface.
- **`docs/json-schema-subset.md`** — documents the custom JSON Schema validator used for `appConfig` and `inputSchema`.
- **`src/help.test.ts`** — label unit tests and help render regressions (migrated from `parse.test.ts`).
- **Compact skill `reference.md`** — `generateCliGuideBody({ compact: true })` omits inline `outputSchema` JSON; pointers to `docs cli-schema` / OpenAPI.
- **`examples/full-example` `render-json` command** — `kind: "json"` leaf with schemagen `inputSchema`, `ctx.inputsAs`, and HTTP invoke test.
- **`examples/full-example` `workspaces` command** — REST CRUD demo with `:id` router, hooks, readiness, layered in-memory SQLite (`db/`, `store/workspaces`), and versioned migrations.
- **`scripts/merge-code-rule.ts`** — merge full-example `code.mdc` into consumer repos (preserves app convention footer).
- **`just consumers-schemagen`** — run schemagen across local `consumer_apps` paths.

### Changed

- **Breaking: `@sg` schemagen** — role exports (`configType` / `inputType` / `outputType`) removed. Mark types with `/** @sg */` immediately above `export interface` / `export type`; import `{TypeName}Schema` from colocated `__generated__/`.
- **Breaking: `McpToolDef.apiName` / `apiToolName()` removed** — HTTP uses REST `/api/...` routes only.
- **Breaking: `loadLeafInputs` and `CliHttpResponseConfig` unexported** from the root barrel (use `ctx.inputs` / `ctx.inputsAs`; leaf `http.successContentType`).
- **Framework-owned `ctx.locals.requestId`** — seeded before `beforeInvoke` on every invocation (wire HTTP/MCP id when present, else `randomUUID()`).
- **`examples/full-example` simplified** — no default `appConfig`; commands use `@sg` named schemas; minimal `program.ts`.
- **Internal refactor** — needless single-use extractions inlined across `src/` per `.cursor/rules/code.mdc`.
- **Internal: `src/` layout** — `src/core/`, `src/runtime/`, `src/headless/routing.ts`, shared/integration tests → `src/test/`; cross-module imports use `~/` (`tsconfig` `paths`). Public exports unchanged.
- **Internal: import paths** — directory barrels omit `/index.ts` (`~/configure`, `./__generated__`, `~/index` for the package root).
- **Breaking: removed `POST /tools/*`** — use `/api/*` REST routes; OpenAPI paths updated.
- **Breaking: `leaf.apiResponse` removed** — use `http.successContentType` / `http.contentDisposition`.
- **Breaking: global `hidden` removed** — use per-surface `cli.hidden`, `http.hidden`, `mcpTool.hidden`.
- **Breaking: HTTP rename (`api` → `http`)** — `apiServer` → `httpServer`, `Cli.serveApi()` → `serveHttp()`, builtin `myapp api` → `myapp http`, `ctx.invocation: "http"`, `capabilities.http`, `src/api/` → `src/http/`, reserved command `http`. OpenAPI generator names unchanged (`generateOpenApi`).
- **Breaking: docs topic `api` → `cli`** — `docs api` → `docs cli`, saved `docs/cli.md`, `src/docs/cli-guide.ts`. Reserved docs topic key `cli`.
- **Breaking: removed deprecated input reads** — `readLeafInputs`, `readLeafInputsAsync`, `ctx.readLeafInputs()`, `ctx.readLeafInputsAsync()`. Use `ctx.inputs` / `ctx.inputsAs<T>()`.
- **Breaking: removed `mcpTool.outputSchema`** — use leaf `outputSchema` only.
- **Breaking: `src/install/` → `src/configure/artifacts/`** — configure artifact modules colocated under configure; deprecated install stubs removed.
- **`docs` built-in default-on** — built-in subcommands (`cli-schema`, `cli`, `skill`, conditional `mcp`/`http`/`openapi`) work with no `docs` config block.
- **`docs.topics` optional** — add `topics` only when bundling consumer markdown.
- **Experimental callouts** — blockquotes in `docs/mcp.md`, `docs/ai-skills.md`, `docs/configure.md`; `@experimental` JSDoc on MCP/configure bundle types.

### Removed

- **Breaking: bare `myapp docs` auto-print** — shows router help; `defaultTopic` removed.
- **Breaking: user `docs` command** — reserved by default; opt out with `docs: { enabled: false }`.

### Migration (6.1.2)

| Before | After |
| --- | --- |
| `POST /tools/:name` | `/api/...` REST (see `openapi.json`) |
| `hidden: true` on node | `cli.hidden`, `http.hidden`, or `mcpTool.hidden` |
| `apiResponse.contentType` | `http.successContentType` |
| `apiServer` | `httpServer` |
| `myapp api` | `myapp http` |
| `invocation: "api"` | `invocation: "http"` |
| `docs api` / `docs/api.md` | `docs cli` / `docs/cli.md` |
| `ctx.readLeafInputs()` | `ctx.inputs` or `ctx.inputsAs<T>()` |
| `mcpTool.outputSchema` | `outputSchema` on the leaf |
| `from "argsbarg/install/..."` | `from "argsbarg/configure/artifacts/..."` (internal) |

Regenerate saved docs (`just docgen`) and run `argsbarg schemagen` after upgrading.

## [6.1.2] - 2026-07-23

### Added

- **`kind: "json"` on `CliLeaf`** — pure JSON body leaves with no CLI flags. Requires `inputSchema`; forbids `options` and `positionals`. CLI accepts one JSON positional or piped stdin; MCP/HTTP use the tool args object directly. **`isJsonLeaf()`** helper exported.

## [6.1.1] - 2026-07-23

### Added

- **`ctx.inputs`** — coerced, pre-validated leaf inputs (getter; preferred over `readLeafInputs()`).
- **`ctx.inputsAs<T>()`** — `ctx.inputs` cast to a schemagen or app input type (`T` unconstrained; consumer-asserted).

### Changed

- **`leaf.inputSchema` validation** — runs before the leaf handler in `Cli.run()` and `Cli.invoke()` (same JSON Schema subset as `program.appConfig`). `LeafInputError` prints contextual help on CLI. `ctx.inputs` returns the cached, pre-validated result.
- **`ctx.readLeafInputs()`** — deprecated; use `ctx.inputs` or `ctx.inputsAs()`.

## [6.1.0] - 2026-07-22

### Added

- **`CliOptionKind.Json`** and **`pipable`** — JSON object options with CLI `--name '<json>'` or piped stdin when the flag is omitted (flag wins if set). MCP/API values merge from `toolArgs`.
- **`ctx.jsonOpt(name)`** — parsed Json option from flag, preloaded stdin, or MCP/API `toolArgs`.
- **`ctx.readLeafInputs()`** — all coerced inputs; validates against `leaf.inputSchema` when set (stdin preloaded before handler).
- **`ctx.readLeafInputsAsync()`** — deprecated alias for sync `readLeafInputs()`.

### Changed

- **Schemagen discovery** — role exports (`configType` / `inputType` / `outputType`) live in `src/**/types.ts` instead of thin `schema.ts` manifests.

## [6.0.2] - 2026-07-22

### Added

- **`argsbarg schemagen`** — centralized JSON Schema generation from thin `src/**/schema.ts` manifests into colocated `__generated__/` directories. Follows role aliases (`configType` / `inputType` / `outputType`) to types in sibling modules (typically `types.ts`).
- **`argsbarg/schemagen`** export — `runSchemagen`, `discoverSchemaRoots`, and naming helpers (`src/cli-tool/schemagen/`).

### Changed

- **Schemagen convention** — replace per-repo `scripts/schemagen*` copies and `schema-types.ts` bindings with `schema.ts` + gitignored `__generated__/`. Run via `just schemagen` (`argsbarg schemagen` with `node_modules/.bin` on `PATH`).

## [6.0.1] - 2026-07-22

### Added

- **OpenAPI schema dereferencing** — inline internal `$ref` pointers when building OpenAPI documents so API reference UIs show nested request shapes.

### Changed

- **Colocated schemagen** — `*.schema.json` beside each `schema-types.ts`; exports `configSchema` / `inputSchema` / `outputSchema` (replaces central `*Schemas.ts` bridges).
- **HTTP tool errors** — return a plain `{ "error": "..." }` JSON body without ANSI color codes or appended CLI help text.
- **`cliErrWithHelp`** — on `api` / `mcp` invocations, throws a plain error instead of printing contextual help.
- **`GET /openapi-browser`** — Scalar config preserves schema property order from the OpenAPI document (`orderSchemaPropertiesBy: "preserve"`).

## [6.0.0] - 2026-07-22

### Added

- **`apiServer`** — opt-in HTTP tool server (`myapp api`). Exposes leaf commands over `GET /health`, `GET /openapi.json`, `GET /openapi-browser`, and `POST /tools/:name`. Defaults to `127.0.0.1:3000`. Independent of `mcpServer`.
- **`ctx.respond()`** — set machine-readable responses for API/MCP; polymorphic CLI stdout printing.
- **Implicit handler return values** — non-undefined return values become JSON responses for headless invocations.
- **`apiResponse`** leaf metadata — default HTTP `Content-Type` and `Content-Disposition`.
- **`generateOpenApi(program)`** — hand-built OpenAPI 3.1 document; served at `GET /openapi.json`.
- **`GET /openapi-browser`** — Scalar API reference UI (CDN). Replaces `GET /docs`.
- **`ctx.toolArgs`** — original flat tool JSON for API/MCP handlers with custom `inputSchema`.
- **Wide-open CORS** — `Access-Control-Allow-Origin: *` on all API responses.
- **`docs http`** — auto-generated HTTP API guide when `docs` and `apiServer` are both enabled.
- **`docs openapi`** — print OpenAPI 3.1 JSON (`myapp docs openapi`); save with `--save` to `./docs/openapi.json` when `apiServer` is enabled.
- **`Cli.invoke(argv, { invocation, toolArgs })`** — optional invocation source (`"mcp"` default, `"api"` for HTTP).
- **`ctx.invocation === "api"`** — headless helpers treat API like MCP.

### Changed

- **HTTP success responses** — raw body (JSON/HTML/PDF bytes); no `{ ok, stdout, stderr }` envelope.
- **MCP/API tool handlers** — must `ctx.respond()` or return a value; stdout is not part of success payloads.
- **MCP binary** — `Uint8Array` responses encoded as base64 in `structuredContent`.
- **Removed `POST /tools`** — MCP-shaped invoke endpoint; use `POST /tools/:name` only.
- **HTTP API tool names** — hyphen-joined command paths (e.g. `render-invoice`, `stat-owner-lookup`); MCP keeps underscore-sanitized names (`render_invoice`, `stat_owner_lookup`).
- **Removed `GET /docs`** — use **`GET /openapi-browser`** for the Scalar API reference UI.
- **Removed `GET /schema`** from the HTTP API — use `myapp docs cli-schema`, MCP `://schema`, or `GET /openapi.json` / `docs openapi` instead.
- **Removed `GET /tools`** from the HTTP API — use `GET /openapi.json` for tool discovery.
- **Renamed `docs schema` → `docs cli-schema`** — saved file is `./docs/cli-schema.json` (disambiguates CLI tree JSON from OpenAPI and JSON Schema artifacts).
- **Custom `inputSchema`** on leaves is used for MCP/HTTP tool metadata when set.

## [5.1.16] - 2026-07-07


## [5.1.15] - 2026-07-06


## [5.1.14] - 2026-07-06


## [5.1.13] - 2026-07-06

### Fixed

- **`configure --remove-all`** — skill uninstall actions no longer reinstall skills after printing "Removing …".
- **Interactive `configure`** — choosing `n` on an installed skill now removes the skill directory (same bug as `--remove-all`, different code path).
- **Configure closing summary** — counts artifacts (not per-file paths) and uses Removed/Installed/Synced instead of always "Updated N file(s)."
- **Interactive `configure` app config** — re-prompts every config entry; Enter keeps the current value.

### Changed

- **Homebrew formula `uninstall`** — generated formulae run `{key} configure --remove-all --yes` (skills, MCP, and app config).

### Changed

- **`scripts/dev-formula.ts`** — `install` stages a `file://` dev formula; `reset` restores the release formula. `just install-local` orchestrates stage → `brew install` → reset.

## [5.1.11] - 2026-07-05


## [5.1.10] - 2026-07-05

### Added

- **Zip release assets** — Homebrew formulae download `{key}.zip` from GitHub Releases; `buildReleaseArchive` in `formula-shared.ts`; `just release --purge` to delete stale releases.

### Changed

- **Release workflow** — `scripts/release.ts` uploads a zip archive (smaller download) instead of a bare Mach-O binary; formula `sha256` pins the archive.

## [5.1.9] - 2026-07-05

### Added

- **`configure --sync` config bootstrap** — creates `~/.local/lib/<key>/config.json` as `{}` when missing (all apps; Homebrew `post_install`).
- **`_bindings` metadata** — per-key intent (`env` | `file` | `skip`) in config file; wizard persists env/skip choices; `configure set --from-env`.
- **`ctx.appConfig` unsafe I/O** — `getUnsafe`, `setUnsafe`, `readUnsafe` for raw file access (works without `program.appConfig`).

### Changed

- **App config detection** — `appConfigInstalled` / `--status` use file existence only (not directory-only).
- **Configure wizard** — skips addressed keys; Enter at env prompt persists `_bindings`; accurate write messaging.
- **`configure --status`** — binding hints on required keys (`set (env)`, etc.).
- **Partial config validation** — single-key / bindings-only writes skip required-property checks.
- biome lineLength=120

## [5.1.8] - 2026-07-05


## [5.1.7] - 2026-07-05

### Changed

- **Homebrew install docs** — private taps: `brew install gh` and `gh auth login` only; removed legacy token env-var setup from docs and justfiles (template + consumers).
- **App config array input** — interactive `configure` and `configure set` parse homogeneous primitive arrays from comma-separated values or JSON literals; objects and nested arrays still require `--json`.
- **Homebrew formula `uninstall`** — generated formulae run `{key} configure --remove-config --yes` before the keg is removed (template + docs).

## [5.1.6] - 2026-07-05


## [5.1.5] - 2026-07-05

### Changed

- **`just install-local`** — back up release `Formula/{key}.rb`, write dev formula for `brew install`, then restore (`scripts/with-dev-formula.ts`; dropped `gen-dev-formula.ts` / `dev-formula.ts`).

## [5.1.4] - 2026-07-04

### Changed

- **Template justfile** — removed `scripts/ensure-brew-github-token.sh` and `HOMEBREW_NO_*` suppress vars.

## [5.1.3] - 2026-07-04

## [5.1.2] - 2026-07-04

### Changed

- **Private GitHub release installs** — release formulae use `GitHubPrivateReleaseDownloadStrategy` (GitHub API + `GitHub::API.credentials`); documented in `docs/distribution-homebrew.md`.
- **Homebrew install docs** — README template and consumer READMEs document private-tap install; `configure` CLI notes stay post-install only.

## [5.1.1] - 2026-07-04

### Fixed

- **Configure without MCP** — skill-only apps (`mcpServer` unset) no longer prompt for MCP host config during interactive `configure`; MCP install targets default to disabled unless `mcpServer.enabled` is true.

### Changed

- **Internal DRY refactors** — shared bash/zsh completion simulate emitters, module-level `errorResult()` in the parser, unified configure stdin prompt via `readPromptLine`, and a shared `mcpServerRequiredForArtifact` predicate linking install defaults with schema validation.

## [5.1.0] - 2026-07-04

### Changed

- **Breaking: `config get`/`set` → `configure get`/`set`** — top-level `config` removed; app config introspection lives under the `configure` built-in.

## [5.0.3] - 2026-07-04

### Changed

- **JSDoc style** — short `test()` callbacks no longer carry redundant one-liners; `describe` blocks still documented. `requireYesInNonTty` uses per-parameter JSDoc instead of `@param`. Pure re-export barrels stay comment-free.

## [5.0.2] - 2026-07-04

### Changed

- **JSDoc style** — every `describe` block in `src/**/*.test.ts` now has a human-readable JSDoc; `configure` modules brought in line with file headers and symbol docs.

## [5.0.1] - 2026-07-04


## [5.0.0] - 2026-07-03

### Added

- **Top-level `configure` built-in** — interactive per-target wizard (TTY required); non-interactive `--sync --yes` (replaces `install --reinstall`), `--remove-all --yes`, `--remove-config --yes`, and `--status`.
- **`configure --remove-config --yes`** — config-only removal without touching skills/MCP.

### Changed

- **Breaking: `install` and `uninstall` removed** — use `configure` and its flags; no redirects or deprecated aliases.
- **Breaking: `program.install` → `program.configure`** — `CliConfigureConfig`, `CliConfigureTargets`, `caps.configure`.
- **Breaking: `completion` hidden** from help and exported schema; still callable for Homebrew `generate_completions_from_executable`.
- **Breaking: skill install hint** — `Generated by … configure` (was `install --skill`).
- **Formula `post_install`** — `configure --sync --yes` (was `install --reinstall --yes`).
- **Just recipes** — `sync-artifacts`, `configure --remove-all --yes`, `configure --remove-config --yes`.
- **Docs** — replace the former `docs/install.md` guide with installation and configuration guidance in the templates.

### Removed

- Top-level **`install`** and **`uninstall`** commands and all scoped install/uninstall flags (`--all`, `--skill`, `--mcp`, `--reinstall`, …).

## [4.1.1] - 2026-07-03

### Added

- **`argsbarg create`** — interactive bootstrap from `examples/full-example`; copies template with substitutions; post-create runs `bun install`, schemagen, Cursor rule merge, `bun test`, and git init when appropriate.

### Changed

- **Breaking: `bunx argsbarg scaffold homebrew` → `bunx argsbarg create`** — single template in `examples/full-example/`; removed `docs/templates/homebrew/`.
- **`examples/full-example/`** — `src/index.ts`, per-command modules, Biome, `.cursor/rules/` (`cli-program.mdc`, `code.mdc`).

### Removed

- **`argsbarg scaffold`** subcommands and **`docs/templates/homebrew/`**.

### Added

- **`CliAppConfigEntry.resolve`** — optional per-key fallback resolver after file (e.g. `gh auth token`); return `undefined` to fall back to `entry.env` and defaults. Resolution order: env → file → `resolve` → env → default.
- **Install `--mcp` / `--skill` / `--configure` combined** — scoped flags compose (configure no longer blocks skill/MCP plan); configure wizard runs after install when combined.
- **Top-level `uninstall` command** — sibling of `install` for removing agent artifacts; bare `uninstall` defaults to `--all`.
- **Homebrew-first distribution** — tap-from-repo formula pattern; current template guidance lives in [Homebrew distribution](examples/homebrew/docs/distribution.md).
- **Homebrew dev just recipes** — `install-local`, `reinstall-local`, `install-production` (+ `install` / `reinstall` aliases); `uninstall`, `uninstall-config`, `uninstall-release`, `uninstall-release-tap`, `test-release` in full-example template.
- **CLI bin split** — `argsbarg` package bin points to `src/cli-tool/main.ts`; library API remains `import from "argsbarg"`.
- **Config path exports** — `resolveAppConfigPath`, `displayAppConfigPath` exported from `argsbarg`.
- **`--reinstall` greenfield fallback** — when no artifacts detected, `--reinstall` runs full `--all` plan (fresh `brew install` post_install).

### Changed

- **`mcpServer.shellEnv` default on** — login-shell env is captured at MCP startup unless `shellEnv: false`. PATH is merged; other vars fill gaps in host env.
- **`CliAppConfigEntry.resolve` must be synchronous** — returning a Promise is ignored with a stderr warning; use `Bun.spawnSync` with piped stdout for subprocess resolvers (e.g. `gh auth token`).

- **Breaking: `examples/consumer-app/` → `examples/full-example/`** — expanded justfile (dev/build/test/schemagen + Homebrew); CLI key `full-example`; removed redundant `examples/config-app/`.

- **Breaking: `install --uninstall` removed** — use `<key> uninstall` instead (`install --uninstall` exits with a redirect message).
- **Breaking: Homebrew-only install model** — drop self-install to `~/.local/bin`, `install --app`, `install --update` / `updateGetLatest`, home-dir completion installer (`install --completions`), bare-argv install bootstrap.
- **Breaking: configure opt-in** — `configure` target excluded from `--all`; no post-install wizard; run `install --configure` explicitly.
- **Install `--all` / `--reinstall`** — skills and MCP only (binary + completions via Homebrew formula).
- **Completion built-in notes** — Homebrew installs completions; link to Shell-Completion docs.

### Removed

- **`examples/config-app/`** — superseded by `full-example` (`program.appConfig`, schemagen, and `config get`/`set` covered there).
- **`install --update`**, **`updateGetLatest`**, **`ghReleaseUpdateGetLatest`** usage in install flow.
- **Completion installer** — `install/targets/completions.ts`, home-dir completion paths.
- **Install bootstrap** — bare argv no longer rewrites to `install`.

## [4.1.0] - 2026-07-01

### Added

- **Install bootstrap** — bare `myapp` (empty argv, TTY, binary not on PATH) rewrites to `myapp install`.
- **Interactive install banner** — TTY install/uninstall prints `{app} Setup` before the numbered plan; config wizard uses `Configuration Setup`.
- **Config file** — path is `~/.local/lib/<sanitized-key>/config.json`. Configure wizard writes accepted values (including Enter to copy from env) to the file.
- **`install.targets`** — `InstallTargetSpec` per artifact; `install.agentIntegration` for MCP vs skill defaults.
- **Agent install targets** — `codexSkill`, `opencodeSkill`, `openclawSkill`, `openclawMcp`.
- **Install status JSON** — `install --status --json` includes `agentIntegration` and `effective` target preview.
- **`mcpServer.mcpd`** — opt-in Claude Desktop `.mcpb` from `mcp bundle` (default off).
- **`mcpServer.claudePlugin`** — opt-in Claude Code plugin zip from `mcp bundle` (default off).

### Changed

- **Sensitive config prompts** — `sensitive: true` entries disable terminal echo (raw-mode read with `*` feedback); Ctrl+C exits as usual.
- **Breaking: `install --all`** — includes agent targets per `agentIntegration` (skills when MCP off, MCP when `mcpServer.enabled`); not both for the same host unless `both`.
- **Scoped `--skill` / `--mcp`** — install only targets enabled by `agentIntegration` + `install.targets`, not every host in the category.
- **Breaking: `--config` removed** — use **`--configure`** (install = wizard; uninstall = remove config directory).
- **Breaking: `program.appConfig.path` removed** — config file is always `~/.local/lib/<sanitized-key>/config.json`.
- **Breaking: `--quiet` removed** from `install`.
- **Breaking: `--prefix` removed** — app always installs to `~/.local/bin/<key>`.
- **Breaking: `install.prefix` and `INSTALL_PREFIX` removed** — custom install locations are not supported.
- **Breaking: `--reinstall` / `--update`** — refresh detected artifacts in effective target scope (not bin-only).
- **Breaking: `mcp bundle`** — writes artifacts only when `mcpServer.mcpd` and/or `mcpServer.claudePlugin` is true (both default off).
- **Breaking: bare `install --uninstall`** — equivalent to `--uninstall --all` (removes all detected artifacts; ignores `install.targets`).
- **Claude plugin zip** — `plugin.json` includes `"mcpServers": ".mcp.json"` so Claude Desktop/Code load the bundled MCP server; `bin/<key>` retains executable permissions in the zip.

## [4.0.4] - 2026-06-25

### Added

- **MCP docs topic resources** — when `docs.enabled` and `mcpServer.enabled`, each user `docs.topics` key is auto-exposed as `<mcpId>://docs/<topicKey>` (`text/markdown`, same body as `myapp docs <topic>`). Built-in `docs schema` / `api` / `skill` / `mcp` are not auto-exposed.

### Changed

- **Claude Code plugin skill** — `mcp bundle` plugin zip includes an MCP routing `SKILL.md` only (no shell catalog, no `reference.md`). `install --skill` unchanged.
- **Validation** — `mcpServer.resources` URIs that collide with auto docs topic resources are rejected at schema validation time.

## [4.0.3] - 2026-06-24


## [4.0.2] - 2026-06-24


## [4.0.1] - 2026-06-24


## [4.0.0] - 2026-06-24

### Added

- **`Cli` class** — single runtime entry: eager `cliValidateProgram` + `Object.freeze(program)` in constructor; `run()`, `invoke()`, `serveMcp()`; lazy `cli.appConfig` getter (refreshed on dispatch); `exportCommandSchema()` and `exportAppConfigSchema()`.
- **`program.appConfig` + `CliAppConfig` / `CliAppConfigEntry`** — config-first model: flat JSON file, block `jsonSchema` (or all-string fallback), metadata overlay per key (`entries`), strict load (reject unknown keys), `ctx.appConfig` (`get`, `require`, `set`, `read`), built-in `config get`/`set`, zero-deps draft-07 subset validation.
- **`docs/config-schema.md`** — recommended TypeScript → JSON Schema codegen for `program.appConfig.jsonSchema` (parallel to output-schema guide).
- **`examples/consumer-app/`** — kitchen-sink copy template: all builtins, schemagen discovery, `outputSchema`, `from "argsbarg"`.
- **`mcp bundle` Claude Code plugin** — writes `dist/<key>-plugin/` (`.claude-plugin/plugin.json`, `.mcp.json`, `bin/<key>`, skills) alongside `dist/<key>.mcpb`.

### Changed

- **Breaking:** **`cliRun`, `cliInvoke`, `cliMcpServeStdio` removed** — use `new Cli(program).run()`, `.invoke(argv)`, `.serveMcp()` instead.
- **Breaking:** **`program.config` → `program.appConfig`**, **`schema` → `entries`**, **`CliConfig` → `CliAppConfig`**, **`ctx.config` → `ctx.appConfig`**.
- **Breaking:** **`program.env` + `CliEnvVarConfig` removed** — use `program.appConfig.entries`; root `configFile` → `appConfig.path`; nested env bag → flat schema keys; no extra file keys / `raw()`.
- **Breaking:** Handler config access — prefer `ctx.appConfig.get/require` over `process.env` for app config (env export remains for subprocesses).
- **`mcp bundle`** — stdout prints both `.mcpb` and plugin directory paths (one line each).
- **MCP config enforcement** — required keys from `program.appConfig` checked at `tools/call` (MCP) or before leaf dispatch (CLI).

### Removed

- **`mcpTool.requiresEnv`** — use `program.appConfig` schema entries with `env` instead.
- **`mcpServer.envFile`** — use `program.appConfig` + JSON config file instead.
- **`loadAppConfigEnv`, `ensureProgramEnv`** — replaced internally by `ensureAppConfig`, `exportConfigToEnv`.

## [3.6.4] - 2026-06-23

### Added

- **`docs/output-schema.md`** — recommended TypeScript → JSON Schema codegen for leaf `outputSchema`: `JSON payload` JSDoc discovery in `src/**/types.ts`, auto-generated `outputSchemas.ts` bridge, naming suffixes, JSDoc quality bar, narrowing, CI.

### Changed

- **`docs/README.md`**, **`cli-program.md`**, **`bundled-docs.md`**, Cursor rule template — cross-links to output-schema guide.

## [3.6.3] - 2026-06-23

### Added

- **`docs/README.md`** — documentation map (framework vs consumer docgen).
- **`docs/developing.md`** — maintainer workflow (`consumer-dev`, `consumers-sync`, npm `files`).
- **`examples/formats.ts`** — `CliValueFormat`, `default`, and `readLeafInputs()` demo.

### Changed

- **`cli-program.md`** — `CliLeafInputs` / `readLeafInputs()` semantics, upgrading to 3.6+, read-once-resolve-once cross-links.
- **`bundled-docs.md`** — framework docs vs consumer docgen.
- **`docs/mcp.md`** — varargs JSON array only (fixes stale comma-string guidance).
- **`consumers-dev` / `consumers-sync`** — refresh consumer `.cursor/rules/cli-program.mdc` from template via `scripts/merge-cli-program-rule.ts`.

## [3.6.2] - 2026-06-23

### Added

- **`cli-program.md`** — “Read flags once, resolve once” pattern for multi-surface leaves (`read*Flags` + `resolve*Input`).

## [3.6.1] - 2026-06-23

### Fixed

- **npm package** — `package.json` `files` whitelist so publish no longer ships `.cursor/`, `.private/`, `.github/`, or other dev-only paths (npm does not honor `.gitignore`).

## [3.6.0] - 2026-06-23

### Added

- **`CliValueFormat`** — optional `format` on string options: `duration`, `comma-list`, `date`, `date-time`; optional `default` and `pattern` (mutually exclusive with `format`).
- **`CliContext`** — `durationOpt`, `commaListOpt`, `dateOpt`, `dateTimeOpt`, and `readLeafInputs()` for schema-driven handler reads.
- **`formats` exports** — `parseDurationMs`, `parseCommaList`, `parseDate`, `parseDateTime` for reuse outside handlers.

### Changed

- **Post-parse validation** — applies option `default` values and validates `format` / `pattern` before handlers run.
- **MCP varargs** — `tools/call` positional arrays must be JSON arrays (comma-separated strings no longer accepted).
- **MCP comma-list options** — `format: comma-list` accepts string or array in `tools/call`.
- **`docs mcp`**, **`docs api`**, and **`docs/cli-program.md`** — document value formats and varargs policy.
- **Cursor rule template** (`docs/templates/cursor/rules/cli-program.mdc`) — thin tripwire that directs agents to read `node_modules/argsbarg/docs/cli-program.md` instead of duplicating authoring guidance.

## [3.5.0] - 2026-06-22

### Added

- **`install --mcp`** — OpenCode: merges local MCP entry into `~/.config/opencode` config (`mcp` key, OpenCode `type: "local"` format).
- **`install --mcp`** — Codex: runs `codex mcp add` when `codex` is on PATH.
- **`install --mcp`** — ChatGPT desktop: merges into `chatgpt_mcp_config.json` when ChatGPT app data exists.

### Changed

- **`docs mcp`** — Codex/ChatGPT guidance: Connectors for web (remote MCP); gated desktop JSON auto-install.

## [3.4.2] - 2026-06-22

### Added

- **`install --mcp`** — also merges into Claude Desktop `claude_desktop_config.json` when Claude Desktop app data is present (macOS, Windows, Linux paths).

### Changed

- **`docs mcp`** — generated guide documents Cursor, Claude Code, and Claude Desktop install targets and platform config paths.
- **`mcp bundle`** — no longer macOS-only; packs `.mcpb` on any platform when the compiled binary exists.

## [3.4.1] - 2026-06-22


## [3.4.0] - 2026-06-22

### Added

- **`hidden`** — boolean on commands and options; omitted from help listings, `docs schema` / `docs api`, shell completions, and MCP `tools/list`, but still parseable and invocable. Direct `-h` on a hidden command still works.
- **`mcp bundle`** — built-in subcommand when `mcpServer.enabled` (macOS-only v1). Runs `myapp mcp bundle` to pack `dist/<key>.mcpb` from `dist/<key>`. Bare `myapp mcp` still starts the stdio server.
- **`mcpServer.bundle`** — optional author, icon, and `longDescription` for MCP Bundle metadata.
- **Leaf `outputSchema`** — optional JSON Schema for structured stdout; exported in `docs schema`, `docs api`, skill `reference.md`, and MCP `tools/list` (stdout not validated at runtime yet). Legacy `mcpTool.outputSchema` still works.
- **MCP tool descriptions** — leaf `notes` are appended to `tools/list` descriptions (`{argsbarg:program}` resolved).

## [3.3.14] - 2026-06-21

### Changed

- **Generated notes** — deduplicated agent, docs, MCP, and completion help; each topic owns its guidance in one place.

## [3.3.13] - 2026-06-21

### Changed

- **Agent skills** — `SKILL.md` is a compact command index; `reference.md` holds the full `docs api` guide. `docs skill` notes recommend `install --skill` for the optimized persisted bundle.

## [3.3.12] - 2026-06-21

### Changed

- **Agent skills** — `SKILL.md` embeds the `docs api` command reference (body only) instead of a separate `## Commands` bullet catalog.

## [3.3.11] - 2026-06-21

### Added

- **Root help agent hint** — when `docs` is enabled, top-level `-h` includes a Notes line: `Agents: run \`myapp docs skill\` to learn how to use this app`. Root help also renders `program.notes`.

## [3.3.10] - 2026-06-21

### Changed

- **`install` help copy** — `--update` and `--quiet` option descriptions match behavior; `install --update` error message clarified.
- **`docs/install.md`** — quick-start and `--yes` flag docs aligned with install notes.

## [3.3.9] - 2026-06-21

### Changed

- **`install` notes** — `install --update` is under "Upgrade to latest release" (not "Refresh after upgrading"); shown only when `install.updateGetLatest` is set.

## [3.3.8] - 2026-06-21

### Changed

- **`install --update`** — downloads the latest release and reinstalls installed artifacts when `install.updateGetLatest` is set. Replaces the top-level `update` command and the old `--update` alias for `--reinstall`.

### Removed

- **`update` built-in** — use `myapp install --update` instead.

## [3.3.7] - 2026-06-21

### Changed

- **`docs mcp`** — intro copy is user-facing (`exposes an MCP server with features similar to the CLI`) instead of describing argsbarg internals.

## [3.3.6] - 2026-06-21

### Added

- **`install --skill`** — installed `SKILL.md` and `reference.md` include a `Generated by … install --skill` HTML comment (after SKILL.md frontmatter).

## [3.3.5] - 2026-06-21

### Changed

- **`notes` placeholders** — use `{argsbarg:program}` for the root program key in consumer `notes`. Built-in copy (e.g. `install` notes) interpolates the program key directly.

### Removed

- **`{app}` notes placeholder** — use `{argsbarg:program}` instead.

### Fixed

- **`docs schema` / `docs api` / MCP schema resource** — `{argsbarg:program}` in `notes` is resolved to the program key (same as help). Schema export uses the root program key for built-in subtrees on nested leaves.

## [3.3.4] - 2026-06-21


## [3.3.3] - 2026-06-21

### Added

- **`docs --save`** — write one docs subcommand to `./docs/`; argsbarg-generated markdown (`mcp`, `api`, `skill`) is prefixed with a `Generated by … docs … --save` HTML comment.

### Removed

- **`docs all`** — use individual subcommands (`docs readme`, `docs schema`, `docs api`, …) or `--save` per topic.

## [3.3.2] - 2026-06-21

### Changed

- **`install --uninstall`** — symmetric with install: requires `--all` or scoped flags; `--uninstall --all` removes everything argsbarg installed; empty scope succeeds without error.

## [3.3.1] - 2026-06-21

### Added

- **`docs/cli-program.md`** — authoring guide for `CliProgram` and leaves (MCP-free defaults); **headless-capable handlers** and **inline schema by default**.
- **`docs/templates/cursor/rules/cli-program.mdc`** — concise copy-paste Cursor rule for consumer apps.

### Removed

- **`mcpToolSchemaHints`** — redundant with MCP `inputSchema` option descriptions.
- **`wantsDryRun`** — use `ctx.hasFlag("dry-run")` instead.

## [3.3.0] - 2026-06-21

### Added

- **Headless helpers** — `shouldRunHeadless`, `shouldRunHeadlessWithPositionals`, `shouldRunHeadlessWithYes`, `wantsExplicitJson`, `requireYesInNonTty`, `formatDryRunMessage` for Ink/MCP CLIs.
- **`ghReleaseUpdateGetLatest`** — optional `install.updateGetLatest` factory for GitHub releases via `gh`.
- **`createGhVersionCheck`** — version-check cache, update notices, and background refresh helpers.

## [3.2.0] - 2026-06-20

### Added

- **`docs schema`** — print the full command tree as JSON (`myapp docs schema`). Replaces root `--schema` (requires `docs.enabled`).
- **`docs api`** — print the command tree as markdown (`myapp docs api`). Human-readable companion to `docs schema`.
- **`docs skill`** — print generated Cursor `SKILL.md` content to stdout (`myapp docs skill`).
- **`update` built-in** — when `install.updateGetLatest` is set, `myapp update` downloads the latest binary and reinstalls installed artifacts.
- **`install --reinstall`** — replaces `--update` (still accepted as a deprecated alias). Optional `--from <path>` for the binary source.

### Changed

- **Breaking:** root **`--schema`** removed — use **`docs schema`** when `docs.enabled` is `true`.
- **Breaking:** **`install --update`** renamed to **`install --reinstall`**.

## [3.1.0] - 2026-06-20

### Added

- **`docs` built-in** — v8-era opt-in bundled markdown command. The v9 cutover removes this built-in and publishes the Markdown package docs directly.

### Changed

- **Agent skills** — `SKILL.md` is shell-only (removed MCP setup, `mcp.json`, and `tools/call` content). Use `docs mcp` or MCP tools for agent execution guidance.

## [3.0.0] - 2026-06-20

### Added

- **`version` built-in** — `myapp version` prints `CliProgram.version` (always available; reserved command name).

### Changed

- **`CliProgram.version`** (required) — single source of truth for the `version` built-in and MCP `serverInfo.version`. Removed `mcpServer.version` and automatic `package.json` lookup.
- **MCP opt-in** — `mcpServer: { enabled: true }` enables MCP; omit `mcpServer` to disable. Empty `mcpServer: {}` is rejected at validation.
- **MCP identity from `key`** — removed `mcpServer.name`. MCP `serverInfo.name`, schema URI, and `mcp.json` entry keys use `sanitizeToolSegment(root.key)` (e.g. `nested.ts` → `nested_ts://schema`). Shell `command` stays the raw `key`.

## [2.1.1] - 2026-06-20

### Changed

- **`install` built-in** — no longer gated on compiled binaries; available whenever `install.enabled !== false` (default on). Removed `isCompiledExecutable()` and `src/install/compiled.ts`.

## [2.1.0] - 2026-06-20


## [2.0.1] - 2026-06-20

### Removed

- **`CliContext.schema`** — use `ctx.program` (removed alias; `program` is the only field).

## [2.0.0] - 2026-06-20

### Changed (breaking)

- **`CliCommand` removed** — use `CliProgram` as the schema type passed to `cliRun` / `cliInvoke`. The runtime object shape is unchanged; only the type name and how you annotate it differ.

```typescript
// 1.x
import { type CliCommand } from "argsbarg";
const cli: CliCommand = { ... };
// 2.0
import { type CliProgram } from "argsbarg";
const cli = { ... } satisfies CliProgram;  // or : CliProgram
```

- **Internal type split** — `CliNode` / `CliLeaf` / `CliRouter` model the user command tree; `CliProgram` adds root-only `mcpServer` and `install`. These are not exported from the public API.
- **Capabilities resolver** — reserved built-in names (`completion`, `install`, `mcp`) are derived from program config and runtime (compiled binary), not from user-declared commands.

### Added

- **`ctx.program`** — alias for `ctx.schema` on `CliContext` (same `CliProgram` value).

## [1.5.0] - 2026-06-20

### Added

- **`install` built-in** (compiled binaries only) — install binary, bash/zsh/fish completions, Cursor/Claude skills, and MCP config (`install --all --yes`, `--update`, `--status`, `--uninstall`).
- **`completion fish`** — fish tab-completion script generation.
- Root **`install`** config (`{ enabled?: boolean, prefix?: string }`).

### Changed (breaking)

- **Removed `ai` command group** — no more `ai mcp` or `ai skill`.
- **Restored top-level `mcp`** — `myapp mcp` (reserved only when `mcpServer` is set).
- **Removed `aiSkill` config** — skill directory name defaults to sanitized root `key`; use `install --skill` instead of `ai skill`.

## [1.4.3] - 2026-06-19

### Added

- **`ai` built-in group** — `myapp ai skill cursor` and `myapp ai skill claude` install Agent Skills (`SKILL.md` + `reference.md`) to project or global skill directories.
- **`aiSkill`** root config to opt out of skill install (`{ enabled: false }`).

### Changed (breaking)

- **`myapp mcp`** → **`myapp ai mcp`**
- Reserved top-level command **`mcp`** → **`ai`** (user commands may now be named `mcp`)

## [1.4.2] - 2026-06-19

### Added

- **`fallbackCommand` / `fallbackMode` on any routing node** — nested routers can define default subcommand routing, not just the program root.
- **`ctx.positional(name)`** — named positional lookup; varargs return `string[]`, single slots return `string | undefined`.
- **MCP varargs coercion** — agents may pass `"a,b"` or `"a"` where `string[]` is expected.

### Fixed

- **Known options after varargs positionals** — `--flag` tokens after a varargs tail parse as options instead of being consumed as positional arguments.

## [1.4.1] - 2026-06-19

### Added

- **`ctx.invocation`** (`"cli"` or `"mcp"`) on `CliContext` for handler branching.
- **`cliInvoke`** and `CliInvokeResult` exported from the public API.
- **`CliOptionKind.Enum`** with `choices` — JSON Schema `enum`, shell completions, parse validation, help labels.
- **`mcpTool.description`** — per-leaf MCP tool description override.
- **`mcpTool.requiresEnv`** — env requirements in auto-generated descriptions; enforced at `tools/call` (empty string counts as absent).
- **`mcpServer.resources`** — pluggable `CliMcpResource` items in `resources/list` and `resources/read`.
- **`mcpServer.shellEnv`** — login-shell env captured at MCP server start; `PATH` always merged, other vars fill gaps in host env.
- **`mcpServer.envFile`** — `.env` file loaded into `process.env` after `shellEnv` (warns on stderr if missing).

## [1.4.0] - 2026-06-19

### Added

- **Opt-in MCP** — set `mcpServer: {}` on the program root to enable `myapp mcp`, a stdio MCP server (tools + `argsbarg://schema` resource). Hand-rolled JSON-RPC; zero new dependencies.
- **MCP tool descriptions** — `tools/list` descriptions include the CLI path (e.g. `stat owner lookup — Resolve owner info.`).
- **`mcpTool` leaf opt-out** — set `mcpTool: { enabled: false }` on a leaf to omit it from MCP tools while keeping it in the CLI and `--schema`.
- **MCP stderr on success** — successful tool calls return a second content block when the handler wrote to stderr.
- **MCP `structuredContent`** — when handler stdout is valid JSON, tool results include parsed `structuredContent` alongside text content.

### Fixed

- **Parent-scoped options before positionals** — nested commands accept flags from ancestor nodes when options appear before positional arguments (required for MCP tool argv layout).

## [1.3.1] - 2026-06-19

### Fixed

- **`--schema` discoverability** — list the flag in root help and offer it in shell completions at the program root (same pattern as `--help`).
- **Leaf root help** — show the reserved `completion` command in root help and `--schema` output (routing CLIs already did).

## [1.3.0] - 2026-06-18

### Added

- **`--schema`** — prints the full CLI tree as JSON to stdout (exit 0). Handlers are omitted; the injected `completion` subtree is excluded. Option name `schema` is reserved.

## [1.2.1] - 2026-06-18

### Changed

- **Trailing options** — when a leaf command has only bounded positionals (`argMax !== 0`), options may appear after positional arguments (e.g. `cmd ./file --verbose`). Commands with a varargs tail (`argMax: 0`) keep the previous behavior.
- **`examples/nested.ts`** — `stat` accepts `--json`; `stat owner lookup` prints JSON when the flag is set.

## [1.2.0] - 2026-04-24

### Added

- **`CliOption.required`** — makes an option required when parsing
- **`isInteractiveTty`** - a computed boolean of whether the app is running in an interactive tty
- **Single-command CLI support** - You can now define a `handler` directly on the root of your CLI configuration to quickly build single-command apps without nesting them in subcommands.

### Changed

- **`CliCommand` Strict Union** - (Breaking TS Change) `CliCommand` is now a Discriminated Union type. A command must be *either* a Router (with `commands`) or a Leaf (with `handler`), but not both. This catches structural mistakes at compile time.

## [1.1.1] - 2026-04-23

### Changed

- fix exports in package.json

## [1.1.0] - 2026-04-23

### Changed

- gen index.d.ts with `dts-bundle-generator` so that consumers don't typecheck the source files

## [1.0.1] - 2026-04-22

### Changed

- **`CliPositional`** — `argMin` and `argMax` are optional. When omitted, they behave as `argMin: 1` and `argMax: 1` (one required word). Set `argMax: 0` for an unbounded varargs tail.
- **Release** — `just release <major|minor|patch>` runs `just test` first, then `scripts/release.ts`, which no longer runs typecheck, lint, or tests itself. The release commit uses `git add -A` so all local changes in the repo are included, not only `package.json` and `CHANGELOG.md`.

## [1.0.0] - 2026-04-22

### Added

- `scripts/release.ts` — release automation (`just release <major|minor|patch>`): lint, typecheck, tests, semver bump, CHANGELOG promotion, commit, tag, push, GitHub release, npm publish.
- `CliPositional` type for entries in `CliCommand.positionals` (name, description, kind, argMin, argMax).
- `cliPositionalLabel()` for help-style labels of positional slots (exported alongside `cliOptionLabel()`).

### Changed

- **`CliCommand.children` → `CliCommand.commands`** — nested subcommands are declared under `commands` everywhere (schema, parser, validation, help, completion, runtime).
- **Development tasks** — former `package.json` scripts live in the repo `justfile` (e.g. `just test`, `just lint`). `package.json` no longer defines a `scripts` block.
- **Public barrel (`src/index.ts`)** — re-exports are limited to schema types and enums, `CliSchemaValidationError`, `CliContext`, `cliRun`, and `cliErrWithHelp`. Parsing (`parse`, `postParseValidate`, …), completion script helpers, help renderers, `cliValidateRoot`, and `utils` number helpers are no longer re-exported from the package entry (import from `src/*.ts` paths in this repo, or depend on internal modules if you fork).

### Removed

- **`createOption()`** — options and positionals are plain object literals; there is no factory helper.
- **`CliOptionDef`** — replaced by distinct types (see below).

### Breaking

- **`CliOption`** is only for named flags and value options (`options`). It no longer includes `positional`, `argMin`, or `argMax`. Use **`CliPositional`** on `positionals` for ordered arguments and varargs tails.
- **`CliCommand.positionals`** is now `CliPositional[]`, not `CliOption[]`.
- Migrate schemas: rename every `children` property to **`commands`**; move positional definitions to **`CliPositional`** objects on `positionals` and strip `positional` / `argMin` / `argMax` from flag definitions under `options` (flags only carry `name`, `description`, `kind`, and optional `shortName`).
- Imports: use `CliPositional` where needed; replace `CliOptionDef` with `CliOption` or `CliPositional` as appropriate.

[Unreleased]: https://github.com/bdombro/argsbarg/compare/v10.0.1...HEAD
[10.0.1]: https://github.com/bdombro/argsbarg/releases/tag/v10.0.1
[10.0.0]: https://github.com/bdombro/argsbarg/releases/tag/v10.0.0
[9.3.0]: https://github.com/bdombro/argsbarg/releases/tag/v9.3.0
[9.2.0]: https://github.com/bdombro/argsbarg/releases/tag/v9.2.0
[9.1.0]: https://github.com/bdombro/argsbarg/releases/tag/v9.1.0
[9.0.2]: https://github.com/bdombro/argsbarg/releases/tag/v9.0.2
[9.0.1]: https://github.com/bdombro/argsbarg/releases/tag/v9.0.1
[9.0.0]: https://github.com/bdombro/argsbarg/releases/tag/v9.0.0
[8.3.1]: https://github.com/bdombro/argsbarg/releases/tag/v8.3.1
[8.3.0]: https://github.com/bdombro/argsbarg/releases/tag/v8.3.0
[8.2.0]: https://github.com/bdombro/argsbarg/releases/tag/v8.2.0
[8.1.0]: https://github.com/bdombro/argsbarg/releases/tag/v8.1.0
[8.0.3]: https://github.com/bdombro/argsbarg/releases/tag/v8.0.3
[8.0.2]: https://github.com/bdombro/argsbarg/releases/tag/v8.0.2
[8.0.1]: https://github.com/bdombro/argsbarg/releases/tag/v8.0.1
[8.0.0]: https://github.com/bdombro/argsbarg/releases/tag/v8.0.0
[7.1.4]: https://github.com/bdombro/argsbarg/releases/tag/v7.1.4
[7.1.3]: https://github.com/bdombro/argsbarg/releases/tag/v7.1.3
[7.1.2]: https://github.com/bdombro/argsbarg/releases/tag/v7.1.2
[7.1.1]: https://github.com/bdombro/argsbarg/releases/tag/v7.1.1
[7.1.0]: https://github.com/bdombro/argsbarg/releases/tag/v7.1.0
[7.0.11]: https://github.com/bdombro/argsbarg/releases/tag/v7.0.11
[7.0.10]: https://github.com/bdombro/argsbarg/releases/tag/v7.0.10
[7.0.9]: https://github.com/bdombro/argsbarg/releases/tag/v7.0.9
[7.0.7]: https://github.com/bdombro/argsbarg/releases/tag/v7.0.7
[7.0.6]: https://github.com/bdombro/argsbarg/releases/tag/v7.0.6
[7.0.5]: https://github.com/bdombro/argsbarg/releases/tag/v7.0.5
[7.0.4]: https://github.com/bdombro/argsbarg/releases/tag/v7.0.4
[7.0.3]: https://github.com/bdombro/argsbarg/releases/tag/v7.0.3
[7.0.2]: https://github.com/bdombro/argsbarg/releases/tag/v7.0.2
[7.0.1]: https://github.com/bdombro/argsbarg/releases/tag/v7.0.1
[7.0.0]: https://github.com/bdombro/argsbarg/releases/tag/v7.0.0
[6.3.2]: https://github.com/bdombro/argsbarg/releases/tag/v6.3.2
[6.3.1]: https://github.com/bdombro/argsbarg/releases/tag/v6.3.1
[6.3.0]: https://github.com/bdombro/argsbarg/releases/tag/v6.3.0
[6.2.2]: https://github.com/bdombro/argsbarg/releases/tag/v6.2.2
[6.2.1]: https://github.com/bdombro/argsbarg/releases/tag/v6.2.1
[6.2.0]: https://github.com/bdombro/argsbarg/releases/tag/v6.2.0
[6.1.10]: https://github.com/bdombro/argsbarg/releases/tag/v6.1.10
[6.1.9]: https://github.com/bdombro/argsbarg/releases/tag/v6.1.9
[6.1.8]: https://github.com/bdombro/argsbarg/releases/tag/v6.1.8
[6.1.7]: https://github.com/bdombro/argsbarg/releases/tag/v6.1.7
[6.1.6]: https://github.com/bdombro/argsbarg/releases/tag/v6.1.6
[6.1.5]: https://github.com/bdombro/argsbarg/releases/tag/v6.1.5
[6.1.4]: https://github.com/bdombro/argsbarg/releases/tag/v6.1.4
[6.1.3]: https://github.com/bdombro/argsbarg/releases/tag/v6.1.3
[6.1.2]: https://github.com/bdombro/argsbarg/releases/tag/v6.1.2
[6.1.1]: https://github.com/bdombro/argsbarg/releases/tag/v6.1.1
[6.1.0]: https://github.com/bdombro/argsbarg/releases/tag/v6.1.0
[6.0.2]: https://github.com/bdombro/argsbarg/releases/tag/v6.0.2
[6.0.1]: https://github.com/bdombro/argsbarg/releases/tag/v6.0.1
[6.0.0]: https://github.com/bdombro/argsbarg/releases/tag/v6.0.0
[5.1.16]: https://github.com/bdombro/argsbarg/releases/tag/v5.1.16
[5.1.15]: https://github.com/bdombro/argsbarg/releases/tag/v5.1.15
[5.1.14]: https://github.com/bdombro/argsbarg/releases/tag/v5.1.14
[5.1.13]: https://github.com/bdombro/argsbarg/releases/tag/v5.1.13
[5.1.11]: https://github.com/bdombro/argsbarg/releases/tag/v5.1.11
[5.1.10]: https://github.com/bdombro/argsbarg/releases/tag/v5.1.10
[5.1.9]: https://github.com/bdombro/argsbarg/releases/tag/v5.1.9
[5.1.8]: https://github.com/bdombro/argsbarg/releases/tag/v5.1.8
[5.1.7]: https://github.com/bdombro/argsbarg/releases/tag/v5.1.7
[5.1.6]: https://github.com/bdombro/argsbarg/releases/tag/v5.1.6
[5.1.5]: https://github.com/bdombro/argsbarg/releases/tag/v5.1.5
[5.1.4]: https://github.com/bdombro/argsbarg/releases/tag/v5.1.4
[5.1.3]: https://github.com/bdombro/argsbarg/releases/tag/v5.1.3
[5.1.2]: https://github.com/bdombro/argsbarg/releases/tag/v5.1.2
[5.1.1]: https://github.com/bdombro/argsbarg/releases/tag/v5.1.1
[5.1.0]: https://github.com/bdombro/argsbarg/releases/tag/v5.1.0
[5.0.3]: https://github.com/bdombro/argsbarg/releases/tag/v5.0.3
[5.0.2]: https://github.com/bdombro/argsbarg/releases/tag/v5.0.2
[5.0.1]: https://github.com/bdombro/argsbarg/releases/tag/v5.0.1
[5.0.0]: https://github.com/bdombro/argsbarg/releases/tag/v5.0.0
[4.1.1]: https://github.com/bdombro/argsbarg/releases/tag/v4.1.1
[4.1.0]: https://github.com/bdombro/argsbarg/releases/tag/v4.1.0
[4.0.4]: https://github.com/bdombro/argsbarg/releases/tag/v4.0.4
[4.0.3]: https://github.com/bdombro/argsbarg/releases/tag/v4.0.3
[4.0.2]: https://github.com/bdombro/argsbarg/releases/tag/v4.0.2
[4.0.1]: https://github.com/bdombro/argsbarg/releases/tag/v4.0.1
[4.0.0]: https://github.com/bdombro/argsbarg/releases/tag/v4.0.0
[3.6.4]: https://github.com/bdombro/argsbarg/releases/tag/v3.6.4
[3.6.3]: https://github.com/bdombro/argsbarg/releases/tag/v3.6.3
[3.6.2]: https://github.com/bdombro/argsbarg/releases/tag/v3.6.2
[3.6.1]: https://github.com/bdombro/argsbarg/releases/tag/v3.6.1
[3.6.0]: https://github.com/bdombro/argsbarg/releases/tag/v3.6.0
[3.5.0]: https://github.com/bdombro/argsbarg/releases/tag/v3.5.0
[3.4.2]: https://github.com/bdombro/argsbarg/releases/tag/v3.4.2
[3.4.1]: https://github.com/bdombro/argsbarg/releases/tag/v3.4.1
[3.4.0]: https://github.com/bdombro/argsbarg/releases/tag/v3.4.0
[3.3.14]: https://github.com/bdombro/argsbarg/releases/tag/v3.3.14
[3.3.13]: https://github.com/bdombro/argsbarg/releases/tag/v3.3.13
[3.3.12]: https://github.com/bdombro/argsbarg/releases/tag/v3.3.12
[3.3.11]: https://github.com/bdombro/argsbarg/releases/tag/v3.3.11
[3.3.10]: https://github.com/bdombro/argsbarg/releases/tag/v3.3.10
[3.3.9]: https://github.com/bdombro/argsbarg/releases/tag/v3.3.9
[3.3.8]: https://github.com/bdombro/argsbarg/releases/tag/v3.3.8
[3.3.7]: https://github.com/bdombro/argsbarg/releases/tag/v3.3.7
[3.3.6]: https://github.com/bdombro/argsbarg/releases/tag/v3.3.6
[3.3.5]: https://github.com/bdombro/argsbarg/releases/tag/v3.3.5
[3.3.4]: https://github.com/bdombro/argsbarg/releases/tag/v3.3.4
[3.3.3]: https://github.com/bdombro/argsbarg/releases/tag/v3.3.3
[3.3.2]: https://github.com/bdombro/argsbarg/releases/tag/v3.3.2
[3.3.1]: https://github.com/bdombro/argsbarg/releases/tag/v3.3.1
[3.3.0]: https://github.com/bdombro/argsbarg/releases/tag/v3.3.0
[3.2.0]: https://github.com/bdombro/argsbarg/releases/tag/v3.2.0
[3.1.0]: https://github.com/bdombro/argsbarg/releases/tag/v3.1.0
[3.0.0]: https://github.com/bdombro/argsbarg/releases/tag/v3.0.0
[2.1.1]: https://github.com/bdombro/argsbarg/releases/tag/v2.1.1
[2.1.0]: https://github.com/bdombro/argsbarg/releases/tag/v2.1.0
[2.0.1]: https://github.com/bdombro/argsbarg/releases/tag/v2.0.1
[2.0.0]: https://github.com/bdombro/argsbarg/releases/tag/v2.0.0
[1.5.0]: https://github.com/bdombro/argsbarg/releases/tag/v1.5.0
[1.4.3]: https://github.com/bdombro/argsbarg/releases/tag/v1.4.3
[1.4.2]: https://github.com/bdombro/argsbarg/releases/tag/v1.4.2
[1.4.1]: https://github.com/bdombro/argsbarg/releases/tag/v1.4.1
[1.4.0]: https://github.com/bdombro/argsbarg/releases/tag/v1.4.0
[1.3.1]: https://github.com/bdombro/argsbarg/releases/tag/v1.3.1
[1.3.0]: https://github.com/bdombro/argsbarg/releases/tag/v1.3.0
[1.2.1]: https://github.com/bdombro/argsbarg/releases/tag/v1.2.1
[1.2.0]: https://github.com/bdombro/argsbarg/releases/tag/v1.2.0
[1.1.1]: https://github.com/bdombro/argsbarg/releases/tag/v1.1.1
[1.1.0]: https://github.com/bdombro/argsbarg/releases/tag/v1.1.0
[1.0.1]: https://github.com/bdombro/argsbarg/releases/tag/v1.0.1
[1.0.0]: https://github.com/bdombro/argsbarg/releases/tag/v1.0.0
