# argsbarg

## Primary goal

Make MCP easier and get out of the way. Least friction by default.

- Make a minimal MCP server easy to ship. Don't disable working features or require extra setup for optional policy. Show the minimal path first in docs and examples.
- Prefer the official SDK's public APIs and native behavior. Don't make apps wait for an Argsbarg wrapper, duplicate validation the SDK already does, or add a restriction without a concrete reason tied to interoperability or correctness.
- Leave access and deployment policy to the app. Don't block a working feature because an optional Argsbarg policy hook is unavailable. Preserve required wire checks and framework guarantees such as request isolation and correct routing. Document compatibility breaks and spec deviations; don't claim conformance where it hasn't been verified.
- Keep hardening opt-in. Prefer deployment recipes that show apps how to use their existing controls over adding presets or a strict mode.

Use [`README.md`](README.md) and the relevant pages in [`docs/`](docs/) for context.

## Versioning

- Never manually update version. It should only be updated via `just release {level}`. And never do that unless I explicitly tell you to.

## Code quality

- Changes must be summarized in CHANGELOG.md under the UNRELEASED section
- When a change affects security behavior, defaults, or what apps and operators are responsible for, update `docs/security.md` in the same change.
- JSDocs: Types, interfaces, functions (exported **and** module-private), objects, object properties, classes, class properties, module-level constants, and not test `describe`/`test` blocks must have a very human-readable JSDoc directly above the symbol. No exceptions in `src/**` or `scripts/**`. When adding JSDoc to functions, favor putting a JSDoc on each arg instead of using `@param`. Skip comments on short test callbacks and pure re-export files.
- All files should start with a `/* {multi-line description} */` of why the file exists and what it does.
- All imports must be ordered alphabetically by their source module path (the `from` clause).
- Cross-module imports under `src/` use relative paths (`../foo/bar.ts`). Same-directory and child imports use `./`. Keep `.ts` extensions on module files.
- Directory barrels: import `../foo/index.ts` or `./foo/index.ts`; keep `.ts` on non-index module files.
- Explicit exports using the `export { ... } from "..."` or `export type { ... } from "..."` syntax must be ordered alphabetically by their source module path and placed at the top of the file, immediately below the imports.
- Avoid needless extraction: keep single-use helpers in the calling file by default. Split only when reused elsewhere, the caller is large or hard to follow, or extraction clarifies a substantial unit. Do not create tiny one-off helpers.
  - ❌ `utils/formatX.ts` — 60-line helper used by one command
  - ✅ inline helper in that command file
- When moving features in/out of import barrels, update importers instead of import+export (re-exporting) from the former barrel

## Examples sync

When changing builtins, capabilities, or schemagen, update the examples that demonstrate the affected behavior. Keep coverage for opt-in capabilities in the appropriate templates or tests; don't require every example to enable them. Use `just example-full-check` for scaffold changes, `just examples-test` for template behavior, and the affected framework tests for runtime changes.

Do not duplicate framework docs here — see [`docs/cli-program.md`](docs/cli-program.md) and consumer [`AGENTS.md`](examples/api/AGENTS.md).

## Agent planning artifacts

When creating, resuming, superseding, or closing work under `.agents/`, keep
`.agents/README.md` and `.agents/threads/README.md` current. The thread index must show
status, outcome, disposition, and direct links to the map, state, memory, and workspace.
Preserve dropped or superseded history with replacement pointers. Keep `.agents/**` out
of release commits and store only sanitized planning facts.
