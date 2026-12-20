---
id: consumer
parent: null
requirements: [D1/R3, D1/R4]
status: complete
---

# Standalone apps and package acceptance

<a id="A1"></a>A1: Retire keyed mounts and retain each standalone surface

Reject a supplied `children` field at app construction before composing or running any declarations. Remove keyed child merging, provider routing and prefixed credential views from the launch path. Drop the public child types. Keep ordinary nested commands and standalone CLI, REST and JSON-RPC behavior. Shared implementations can still export individual declarations. Preserve the existing local `mcp call` and one-shot relay, including local and remote policy separation.

<a id="A2"></a>A2: Prove the installed executable with shipped examples

Keep the CLI example as the script contract and replace the agent-plugin's provider and task probe with an ordinary tool and an explicitly registered bundled guide. Preserve the example's other standalone operations and equivalent protection for configured callers. Use existing manifests and build recipe for the two launch forms. Add a repository-side smoke harness that installs the packed Argsbarg candidate in a clean example copy, builds it, and launches the bundle from a different directory using the manifest arguments. The harness lives outside the shipped example, can use the SDK client, and explicitly selects modern negotiation.

Distinguish source checks from the installed artifact. Run the packed bundle and compiled executable on the Node 22.18.0 consumer floor, check the installed graph, and verify fixture tests on the maintainer runtime. Rebuild the tracked example bundle from the same source. Document the removed child config, SDK stdio and shutdown behavior, resource exposure, mixed-era compatibility scope, and Tasks handoff to P2. Record package hash and exact runtime and SDK versions with the evidence.

## Evidence

The [agent-plugin bundle recipe](../../../../../../../examples/agent-plugin/justfile) and [CLI example](../../../../../../../examples/cli/README.md) already supply the launch contracts. [C08–C10](../../../../../../plans/argsbarg-v10/verification.md) describe independent surface, local mirror and install evidence. The packed probe measures interoperability with the pinned SDK client. Toolway and the eight actual plugin ports remain separate.

## Requirements covered

[D1/R3](../../design/D1_plugin_mvp.md#R3) uses A1 for retained surface behavior and explicit rejection. [D1/R4](../../design/D1_plugin_mvp.md#R4) uses A2 for executable examples, package verification, and documentation. See the [coverage ledger](../requirements.yaml).
