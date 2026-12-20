# Design decisions

## One factory, independent surfaces

`argsbarg(spec)` owns the process and public package. CLI commands, REST routes, JSON-RPC methods, and MCP tools are optional and independently declared. A command does not silently become every wire operation.

## One guarded invocation model

Native binders produce raw values. `invokeBound` performs one Zod parse, ordered guard evaluation, one handler call, and terminal output capture. Adapters encode native values and errors.

Handlers receive one `InvocationContext`. Local calls expose only environment by name; HTTP calls expose only request headers by name. There is no credential-source fallback.

## CLI and MCP policy

`cli.guard` and `mcp.guard` are surface defaults. A CLI command or MCP tool can supplement its default with a declaration guard, replace it with `{ mode: "override", run }`, or skip it with `"public"`. Local mirror commands use the target declaration's policy. Relay calls run policy at the destination.

REST and MCP over HTTP share a configurable Origin check before app admission. The `mcp.http.middleware` hook receives the request, routing method and name, and a header lookup before the SDK decodes the body. Return `{ kind: "respond", response }` to stop dispatch or `{ kind: "next", locals }` to pass verified caller state to MCP invocations. Stdio and local MCP calls start with fresh framework locals and expose the local environment source. Apps own authentication.

Discovery and listing expose startup metadata. HTTP middleware admits those requests. Tool calls, prompt retrieval, resource reads, and Tasks follow-ups apply invocation guards. For HTTP invocations, Argsbarg releases progress only once the guards allow the handler to start. When the SDK returns a non-streaming response, a denial with HTTP or challenge metadata becomes a native HTTP denial. Otherwise the operation uses its MCP error response.

## Native outcomes

REST handlers may return `Response`, including streams. JSON-RPC and MCP retain their native protocol envelopes. A neutral wire response is not imposed on every surface.

## Fixed discovery catalogs

Discovery and dispatch share immutable startup catalogs. REST uses `/api`, JSON-RPC uses `/rpc`, and MCP uses `/mcp`. There are no generated cross-protocol endpoints.

## Selected service transport

One shared listener owns HTTP mounts across the configured TCP and Unix socket endpoints. An app selects HTTP or stdio for MCP. `serve mcp --stdio` uses MCP stdio and opens no listener. A mismatched launch fails before starting MCP.

## MCP SDK and standalone declarations

The bundled [patched TypeScript SDK 2.6.0](../vendor/mcp-sdk/README.md) handles MCP `2026-07-28` discovery, messaging, and Tasks over stdio or Streamable HTTP. Argsbarg supplies declarations and invocation policy. Apps declare prompts with `prompt()` and resource text with async readers. Native resource reads and the `mcp_resource_read` tool both use the same catalog and MCP guard. Apps that enable Tasks own their provider and job state. The CLI relay sends one remote tool call.

v9 introduced build-time keyed child composition. v10 retires it across all
surfaces and rejects the old configuration at construction. Ordinary CLI groups
and explicitly reused declarations support standalone apps.
See the [migration guide](use-cases/child-apps.md).

## Packaging

One package and one app executable carry every enabled surface. Plugin and bundle manifests launch that executable in selected stdio mode. Zod remains the only peer dependency. The runtime keeps `yaml` for REST and CLI document support; it does not claim zero production dependencies.
