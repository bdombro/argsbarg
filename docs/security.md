# Security in Argsbarg

An app chooses one way to serve MCP. Stdio is the default, and HTTP is enabled
by setting `mcp.transport: "http"`.

Argsbarg exposes the operations you declare, validates and routes requests, and
runs configured guards. Your app decides who can call a tool, invoke a prompt,
read a resource, or access a task. Your app and deployment own credentials,
token issuance, and handler process permissions.

Use a current Zod 4 patch version in app installs. Zod 4.6.6 fixes an
[allocation vulnerability affecting older versions](https://github.com/advisories/GHSA-mrhx-c7xc-m3w5).

## Local use and stdio

`myapp serve mcp --stdio` uses the host's process environment and OS
permissions. Launch it from a trusted host and pass only the environment
variables and permissions the app needs. Each invocation gets fresh locals
and its own cancellation signal. Use an MCP guard if you need to verify local
credentials. Send diagnostics to stderr and reserve stdout for MCP frames.
[MCP guards](mcp.md#guards-and-caller-seeds)

## Prompts and resources

Server instructions, prompt descriptions and argument metadata, and resource
names and URIs are visible during discovery or listing. Keep secrets out of
that metadata. Use HTTP admission to restrict access to the catalog.

The MCP surface guard applies to `prompts/get` and to both `resources/read` and
`mcp_resource_read`. Prompt handlers and async resource readers run with fresh
request context. A resource URI selects a registered reader. Authorize access
to the requested record before loading data for a prompt or resource.
[Prompts and resource templates](mcp.md#prompts-and-parameterized-resources)

## Hosted MCP over HTTP

1. **Expose the intended mount.** Set `mcp.transport: "http"` and run
   `myapp serve mcp`. Bare `serve` starts every configured HTTP mount. Put
   `/mcp` behind a trusted HTTPS ingress and keep the Argsbarg listener private.
   The default TCP bind is `127.0.0.1:3000`. A Unix socket is another option.
   [Listener settings](http-server.md#listener-settings)
2. **Authenticate at admission.** Use the ingress or `mcp.http.middleware` for
   admission, including discovery and subscriptions. If the ingress supplies
   verified identity in a header, strip client-supplied values at the ingress
   and block direct access to the listener. Guards and providers then check
   permissions for the requested resource, tool, or job. HTTP invocation
   credentials come from the request. Apps own any OAuth integration, including
   token verification, metadata, challenges, and sign-in flows.
   [MCP HTTP middleware](mcp.md#guards-and-caller-seeds)
3. **Configure browser origins.** Set `mcp.http.allowedOrigins` to the exact
   browser origins you serve. By default, requests that send `Origin` get
   `403`. Requests without the header still go through normal admission.
   Configure authentication and any CORS policy separately. Use `"*"` only
   when a trusted ingress validates Origin and blocks direct access to
   Argsbarg. REST has its own `http.allowedOrigins` setting.
4. **Allow SSE through the proxy.** Set request-size and concurrency limits
   where you operate the service. Turn off proxy buffering for call progress
   and long-lived task subscriptions. Set timeouts that allow expected quiet
   periods. Check that authorized clients receive updates and that private
   deployments reject unauthenticated requests.

## Durable Tasks

Both transports run the configured MCP surface guard for `tasks/get`,
`tasks/update`, `tasks/cancel`, and per-task subscription admission. The
provider checks access to the exact task using the caller context for each
request. This includes any permissions imposed by the tool that created the
job. Use unguessable IDs and check permissions even for known IDs.

For a task subscription, Argsbarg calls the guarded provider's `get` and
`watch` before acknowledging an ID. The watcher must release resources when
its signal aborts. The app controls the job's lifetime.
[Durable MCP work](use-cases/tasks.md)

## Standalone apps, relays, and logs

- Apps migrating from keyed mounts must explicitly attach each operation's required guards and credential lookup. [Migrating keyed child apps](use-cases/child-apps.md)
- Relays use credentials supplied explicitly. Send credentials only to a
  trusted destination and keep tokens out of shell history and deployment logs.
  [Local mirrors and relays](cli-program.md#local-mirrors-and-relays)
- Built-in access logs omit request bodies, headers, credentials, and locals.
  Keep secrets out of URLs, custom log fields, and error reports too.
  [Logging](logging.md)
