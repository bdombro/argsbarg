# Patched MCP TypeScript SDK

Argsbarg v10 includes the MCP TypeScript SDK server based on upstream release
[`v2.6.0`](https://github.com/modelcontextprotocol/typescript-sdk/releases/tag/v2.6.0)
at commit `fae78de4b96fac9a5999e8dbbaf089750e60461f`. The SDK files retain their
[Apache 2.0 license](LICENSE).

The server patch adds routing for task subscriptions, checks access to the
requested tasks, and returns JSON-RPC `-32021` when the client omits the Tasks
capability. It releases watchers when a client stops listening and completes
active subscriptions during orderly shutdown. The client patch preserves the
task IDs the server accepts in `honoredFilter.taskIds` on the subscription
returned by `client.listen()`. Both artifacts were built from commit
`24d077b` in the Argsbarg patch branch. [Patch file](argsbarg-2.6.0.patch) · [SDK PR #3203](https://github.com/modelcontextprotocol/typescript-sdk/pull/3203)

Argsbarg resolves the bundled server from `server/`. The server shares the app's
Zod dependency and uses the published SDK core at 2.6.0. The optional patched
client uses the same core.

## Use the patched client

The published SDK client can poll Tasks and receive task notifications. Use the
patched client when your code needs to know which task IDs the server accepted.
With Argsbarg installed, copy the tarball into the client project and install it
from there. This keeps the lockfile path relative to the project.

```sh
mkdir -p vendor
cp node_modules/argsbarg/vendor/mcp-sdk/modelcontextprotocol-client-2.6.0.tgz vendor/
npm install ./vendor/modelcontextprotocol-client-2.6.0.tgz
```

Add `TasksClientExtension` from `@modelcontextprotocol/client/ext/tasks` to the
SDK client's `extensions` array before connecting. Register a handler for
`notifications/tasks` before listening. For a task ID your client already has,
start the subscription with `await client.listen({ taskIds: [taskId] })`.
Read `subscription.honoredFilter.taskIds ?? []` for the IDs the server accepted.
Call `await subscription.close()` when you're done receiving updates. [Tasks guide](../../docs/use-cases/tasks.md)

## Rebuild the artifacts

Check out the upstream commit above in a separate SDK worktree. Run these
commands there with the pnpm version pinned in the SDK's `package.json`.
Replace the patch path with the path in your Argsbarg checkout.

```sh
git apply /path/to/argsbarg/vendor/mcp-sdk/argsbarg-2.6.0.patch
pnpm --filter @modelcontextprotocol/server... --filter @modelcontextprotocol/client... install --frozen-lockfile --ignore-scripts
pnpm --filter @modelcontextprotocol/server --filter @modelcontextprotocol/client run build
pnpm --dir packages/server pack
pnpm --dir packages/client pack
```

Replace `server/` with the unpacked server archive, including its
`package.json` and license. Save the client tarball next to this file and refresh
Argsbarg's npm lockfile. Run `just mcp-tasks-smoke` and `just mcp-plugin-smoke`.
