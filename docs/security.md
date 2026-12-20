# Security in Argsbarg

This guide covers SDK stdio in the v10 plugin MVP and the retained v9-style HTTP compatibility path.

Argsbarg exposes the operations you declare, validates requests, routes calls to their exact owner, and runs configured guards. Your app decides who can call a tool or access a resource. Argsbarg does not provide an identity service, issue tokens, or sandbox handlers.

Use a current Zod 4 patch version in app installs. Zod 4.6.6 fixes an
[allocation vulnerability affecting older versions](https://github.com/advisories/GHSA-mrhx-c7xc-m3w5).

## Local use and stdio

`myapp serve mcp --stdio` opens no HTTP listener. Run it from a host you trust, with only the environment variables and OS permissions the app needs. The invocation context exposes environment variables by name, not HTTP headers. Use a [guard](cli-program.md#guards) when the process boundary alone is not enough for your app. Keep diagnostics off stdout; it carries the MCP protocol.

## Shared guides

Publish guide text deliberately. Server instructions and resource metadata are
visible during discovery and listing as applicable. Keep secrets out of guide
names, descriptions, and URIs. The configured MCP surface guard applies to reads
through both native `resources/read` and `mcp_resource_read`. Argsbarg resolves
only exact registered URIs. Apps control the content and its access policy.

Each stdio invocation gets fresh locals and its own cancellation signal. The
protocol uses stdout. Send deployment and process diagnostics to stderr.

## Hosted MCP over HTTP

1. **Expose only the intended mount.** Run `myapp serve mcp`; bare `serve` starts all configured HTTP mounts. Put `/mcp` behind a trusted HTTPS ingress and keep the Argsbarg listener private. The default TCP bind is `127.0.0.1:3000`; a [Unix socket](http-server.md#listener-settings) is another option.
2. **Choose where to authenticate.** Use the ingress or [`mcp.http.middleware`](mcp.md#guards-and-caller-seeds) for admission, including discovery, tool listing, and subscriptions. If the ingress supplies verified identity in a header, strip client-supplied values at the ingress and block direct access to the listener. Use guards or provider checks for operation-specific access. Tool guards alone don't cover discovery or tool listing.
3. **Configure browser origins separately.** Set `mcp.http.allowedOrigins` to the exact browser origins you serve. With no allowlist, requests that send `Origin` get `403`; requests without the header still go through normal admission. Origin checks are not authentication or CORS. Use `"*"` only if a trusted ingress validates Origin and clients cannot bypass it. REST has its own `http.allowedOrigins` setting.
4. **Keep streaming in mind.** Set request-size and concurrency limits where you operate the service. Turn off proxy buffering for SSE and choose timeouts that allow expected quiet periods. Check that permitted clients can receive updates and that unauthenticated requests are denied if the service is private.

## Durable Tasks

On the retained HTTP path, `tasks/get`, `tasks/update`, `tasks/cancel`, and `watch` setup run the applicable MCP **surface guard** when configured. A tool-specific guard on the call that created the job does not carry over. The app-owned provider must check access to the exact task on each follow-up. Use unguessable task IDs, but don't treat knowing an ID as authorization.

For push, check access in `watch` **before** returning the async iterable, not in the body of a lazy generator. The subscription acknowledgment lists only accepted task IDs, so waiting until the first snapshot is too late. Stop reading on abort; closing a stream stops observation, not the job. See [Durable MCP work](use-cases/tasks.md#push-committed-status-changes) for an example.

## Standalone apps, relays, and logs

- Apps migrating from keyed mounts must explicitly attach each operation's required guards and credential lookup. See [Migrating keyed child apps](use-cases/child-apps.md).
- [Relays](cli-program.md#local-mirrors-and-relays) don't forward ambient credentials and never fall back to local execution. Send explicit credentials only to a trusted destination. Keep tokens out of shell history and deployment logs.
- [Built-in access logs](logging.md) omit request bodies, headers, credentials, and locals. Keep secrets out of URLs, custom log fields, and error reports too.
