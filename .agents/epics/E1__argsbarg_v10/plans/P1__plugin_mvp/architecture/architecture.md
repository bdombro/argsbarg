# Engineering Plan

## Change plan

[Approved design](../design/D1_plugin_mvp.md) · [Verification commands](README.md#verification-commands) · [Coverage](requirements.yaml)

The plan pins SDK 2.6.0. It uses public SDK stdio and extends the existing Argsbarg invocation and catalog contracts. Streamable HTTP and modern Tasks follow in P2.

### 1. SDK stdio, tools, and packaged guidance

Install the selected SDK and connect the static Argsbarg declarations to its public server API. Keep application policy and the URI catalog in Argsbarg.

| File | Planned change | Task |
| --- | --- | --- |
| `package.json` | Pin the published SDK | [T001](tasks/T001.md) |
| `package-lock.json` | Pin the published SDK | [T001](tasks/T001.md) |
| `src/core/types.ts` | Declare resource and standalone app config | [T002](tasks/T002.md) |
| `src/index.ts` | Expose the public consumer types | [T003](tasks/T003.md) |
| `src/index.test.ts` | Expose the public consumer types | [T003](tasks/T003.md) |
| `src/mcp/resources.ts` | Build the explicit guide snapshot | [T004](tasks/T004.md) |
| `src/mcp/registry.ts` | Bind tools and the generated resource reader | [T005](tasks/T005.md) |
| `src/mcp/dispatcher.ts` | Share the tool call payload with the SDK | [T006](tasks/T006.md) |
| `src/mcp/sdk-server.ts` | Build the SDK server from Argsbarg declarations | [T007](tasks/T007.md) |
| `src/runtime/invocation-scope.ts` | Route protocol output around invocation capture | [T008](tasks/T008.md) |
| `src/mcp/stdio.ts` | Switch the stdio entry to the SDK | [T009](tasks/T009.md) |
| `src/mcp/stdio.test.ts` | Switch the stdio entry to the SDK | [T009](tasks/T009.md) |

### 2. Standalone entry points and keyed mount retirement

Simplify the composition root and retain normal CLI, REST and JSON-RPC declarations. Keep the existing HTTP and one-shot relay compatibility paths during the stdio change.

| File | Planned change | Task |
| --- | --- | --- |
| `src/runtime/cli.ts` | Wire the standalone runtime and stdio launch | [T010](tasks/T010.md) |
| `src/core/validate.ts` | Validate ordinary command groups only | [T011](tasks/T011.md) |
| `src/runtime/children.ts` | Delete keyed mount implementation | [T012](tasks/T012.md) |
| `src/runtime/children.test.ts` | Remove keyed mount behavioral tests | [T013](tasks/T013.md) |
| `src/cli/factory.test.ts` | Update factory integration coverage | [T014](tasks/T014.md) |
| `src/runtime/serve-lifecycle.test.ts` | Retain standalone lifecycle proofs | [T015](tasks/T015.md) |
| `src/mcp/tasks.test.ts` | Keep retained Tasks regression coverage scoped to old HTTP | [T016](tasks/T016.md) |
| `examples/nested.ts` | Keep the nesting example standalone | [T017](tasks/T017.md) |

### 3. Packed consumer and migration docs

Use the shipped example, the real manifests and a pinned modern client to verify the installed executable. Keep the regenerated bundle and authoring guidance aligned with the candidate.

| File | Planned change | Task |
| --- | --- | --- |
| `examples/agent-plugin/src/app.ts` | Make the agent-plugin example a P1 consumer | [T018](tasks/T018.md) |
| `examples/agent-plugin/src/app.test.ts` | Make the agent-plugin example a P1 consumer | [T018](tasks/T018.md) |
| `examples/agent-plugin/dist/example-agent-plugin.mjs` | Regenerate the tracked plugin executable | [T019](tasks/T019.md) |
| `examples/agent-plugin/README.md` | Author the example quickstart | [T020](tasks/T020.md) |
| `docs/mcp.md` | Document SDK stdio and compatibility | [T021](tasks/T021.md) |
| `docs/security.md` | Document read and invocation security | [T022](tasks/T022.md) |
| `README.md` | Update the root launch and migration guide | [T023](tasks/T023.md) |
| `docs/cli-program.md` | Update the CLI composition guide | [T024](tasks/T024.md) |
| `scripts/mcp-plugin-smoke.test.ts` | Prove packed plugin interoperability | [T025](tasks/T025.md) |
| `justfile` | Reconcile developer smoke entry points | [T026](tasks/T026.md) |
| `docs/developing.md` | Update developer verification instructions | [T027](tasks/T027.md) |
| `docs/decisions.md` | Record the adoption and retirement decisions | [T028](tasks/T028.md) |
| `docs/use-cases/child-apps.md` | Convert the retired mount guide into migration guidance | [T029](tasks/T029.md) |
| `docs/use-cases/README.md` | Refresh the use case index | [T030](tasks/T030.md) |
| `docs/use-cases/tasks.md` | Clarify the Tasks use case version | [T031](tasks/T031.md) |
| `CHANGELOG.md` | Summarize P1 changes for release review | [T032](tasks/T032.md) |

## Boundaries

The [SDK server](topics/mcp.md) owns the protocol exchange, while the existing Argsbarg guards, hooks and handler dispatch own each invocation. The static catalog is immutable for one app instance. The native and tool-facing read operations use the same lookup and application guard. Stdio protocol writes use the raw output bridge. Existing authenticated old HTTP mounts keep their transport admission and standalone provider routing.

## Approval items

- T001 keeps the manifest and lock together because independently landing either would make the installed graph stale.
- T019 needs T018 and T025 because bundle regeneration takes the updated example source and installed-candidate harness output as inputs.
- The plan selects a modern-only P1 stdio candidate. The existing v9-style HTTP and one-shot relay stay as compatibility paths, and normal EOF cancellation follows the SDK. Review the rich-result mode and shared resource-read policy in the [MCP decisions](topics/mcp.md).

## Temporary artifacts

The packed smoke uses a per-run scratch install and bundle. T025 removes them at process exit after recording the package hash and results. There are no rollout-only tracked files.
