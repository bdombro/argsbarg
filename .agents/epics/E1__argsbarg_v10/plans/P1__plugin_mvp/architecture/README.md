# Engineering Plan

Status: ✅ complete
**Engineering Plan Gate: ✅ verified**

The [change plan](architecture.md) groups the work for review. The [coverage ledger](requirements.yaml), [gate](gate.yaml), and [task contracts](tasks/) define the implementation handoff.

- [SDK server and invocation](topics/mcp.md)
- [Standalone apps and package acceptance](topics/consumer.md)
- [Common context](common-context.md)

## Verification commands

Run the following on the integrated candidate in implementation Phase 3. Use a disposable candidate tree because the repository and example test recipes can format source. Resolve any resulting diff and record evidence against the final packed candidate.

```sh
npm ci
just examples-install
just lint
just test
just example-full-check
just examples-test
just build
npm pack --dry-run --json
npm ls @modelcontextprotocol/server @modelcontextprotocol/client @modelcontextprotocol/core zod
node --test scripts/mcp-plugin-smoke.test.ts
argsbarg_min_node="$(npm exec --yes --package=node@22.18.0 -- node -p 'process.execPath')"
ARGSBARG_SMOKE_NODE="$argsbarg_min_node" node --test scripts/mcp-plugin-smoke.test.ts
git diff --check
```

Record the package hash, SDK version, resolved dependency graph, maintainer and installed runtime versions, and the individual outcomes for discovery, tools, resources, CLI, cancellation and authorization. Compare the packed file list with package.json. Run the existing focused mirror, invocation, lifecycle and Tasks-compatibility tests as part of the full suite. Track individual P1 SDK checklist rows against the evidence. Verify the installed floor with the packed executables and the default run against the maintainer runtime.

During integration, run the harness once with `ARGSBARG_P1_BUNDLE_OUT="$PWD/examples/agent-plugin/dist/example-agent-plugin.mjs"` to save the bundle from the scratch install. Rerun the packed check after saving it so the package evidence includes the final tracked bytes. The SDK v2 client is test-only. Toolway and actual plugin installs remain separate.

## Review

Review the dependency edges into T019 and the manifest/lockfile exception for T001 in the [change plan](architecture.md#approval-items). The lifecycle gate records those decisions before implementation.
