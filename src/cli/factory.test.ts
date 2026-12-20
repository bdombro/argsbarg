/*
Factory-level tests for generated REST, JSON-RPC, and MCP local and relay commands.
They prove exact selectors, explicit relays, native presentation, and no local fallback.
*/

import assert from "node:assert/strict";
import test from "node:test";
import { parse as parseYaml } from "yaml";
import { z } from "zod";
import { allow } from "../core/invocation.ts";
import { type AllowedOrigins, command } from "../core/types.ts";
import { route } from "../http/routes.ts";
import { method } from "../json-rpc/declaration.ts";
import { createMcpRegistry, registerMcpTool, tool } from "../mcp/registry.ts";
import { argsbarg } from "../runtime/cli.ts";
import { compileGuardPlan } from "../runtime/invoke.ts";
import type { HttpMount } from "../server/listener.ts";

test("REST and MCP share the Origin policy and reject before admission", async () => {
  const trusted = "https://browser.example";
  const untrusted = "https://other.example";
  const warnings: string[] = [];
  const admitted: string[] = [];
  const rest = route()({
    id: "originProbe",
    method: "GET",
    path: "/origin-probe",
    description: "Checks browser admission.",
    outputSchema: z.object({ ok: z.boolean() }),
    handler: () => ({ ok: true }),
  });

  /** Builds both mounts with identical settings through the app factory. */
  function mounts(allowedOrigins?: AllowedOrigins): readonly HttpMount[] {
    const originConfig = allowedOrigins === undefined ? {} : { allowedOrigins };
    const app = argsbarg({
      key: "origin-probe",
      version: "1.0.0",
      description: "Origin policy probe.",
      commands: [],
      http: {
        routes: [rest],
        ...originConfig,
        hooks: { onRequest: () => { admitted.push("/api"); } },
      },
      mcp: {
        transport: "http",
        tools: [tool()({
          name: "origin_probe",
          description: "Checks browser admission.",
          inputSchema: z.object({}),
          handler: () => ({ ok: true }),
        })],
        http: {
          ...originConfig,
          middleware: () => {
            admitted.push("/mcp");
            return { kind: "next", locals: {} };
          },
        },
      },
    });
    const internals = app as unknown as {
      createNativeHttpMounts(selected: undefined, onOriginRejected: (message: string) => void): readonly HttpMount[];
    };
    return internals.createNativeHttpMounts(undefined, (message) => { warnings.push(message); });
  }

  /** Sends a normal REST or MCP request with an optional browser Origin. */
  async function send(mount: HttpMount, path: "/api" | "/mcp", origin?: string, preflight = false): Promise<Response> {
    const request = path === "/api"
      ? new Request("http://localhost/api/origin-probe", preflight
          ? { method: "OPTIONS", headers: { "access-control-request-method": "GET" } }
          : undefined)
      : new Request("http://localhost/mcp", {
          method: "POST",
          headers: {
            "content-type": "application/json",
            accept: "application/json, text/event-stream",
            "mcp-method": "tools/list",
            "mcp-protocol-version": "2026-07-28",
          },
          body: JSON.stringify({
            jsonrpc: "2.0", id: 1, method: "tools/list",
            params: { _meta: {
              "io.modelcontextprotocol/protocolVersion": "2026-07-28",
              "io.modelcontextprotocol/clientCapabilities": {},
            } },
          }),
        });
    if (origin !== undefined) request.headers.set("Origin", origin);
    return mount.handle(request, { signal: request.signal });
  }

  for (const path of ["/api", "/mcp"] as const) {
    const setting = path === "/api" ? "http.allowedOrigins" : "mcp.http.allowedOrigins";
    const initialCount = admitted.length;
    const defaultMount = mounts().find((mount) => mount.claims.some((claim) => claim.path === path));
    assert.ok(defaultMount);
    const response = await send(defaultMount, path, untrusted);
    assert.equal(response.status, 403);
    const { error } = await response.json();
    assert.equal(error.code, "ORIGIN_NOT_ALLOWED");
    assert.ok(error.message.includes(`Origin "${untrusted}"`));
    assert.ok(error.message.includes(setting));
    assert.equal(warnings.at(-1), error.message);
    const malformed = await send(defaultMount, path, "https://identity:secret@other.example");
    assert.equal(malformed.status, 403);
    assert.doesNotMatch(await malformed.text(), /secret/);
    assert.doesNotMatch(warnings.at(-1) ?? "", /secret/);
    assert.equal(admitted.length, initialCount);
    assert.equal((await send(defaultMount, path)).status, 200);

    const configured = mounts([trusted]).find((mount) => mount.claims.some((claim) => claim.path === path));
    assert.ok(configured);
    const allowed = await send(configured, path, trusted);
    assert.equal(allowed.status, 200);
    if (path === "/api") assert.equal(allowed.headers.get("access-control-allow-origin"), "*");
    assert.equal((await send(configured, path, untrusted)).status, 403);

    const wildcard = mounts("*").find((mount) => mount.claims.some((claim) => claim.path === path));
    assert.ok(wildcard);
    assert.equal((await send(wildcard, path, untrusted)).status, 200);
    assert.deepEqual(admitted.slice(initialCount), [path, path, path]);

    if (path === "/api") {
      assert.equal((await send(configured, path, untrusted, true)).status, 403);
      const preflight = await send(configured, path, trusted, true);
      assert.equal(preflight.status, 204);
      assert.equal(preflight.headers.get("access-control-allow-origin"), "*");
    }
  }
  assert.throws(() => mounts(["*"]), /must be "\*" or a list of exact HTTP\(S\) origins/);
});

test("factory registers native REST, RPC, and MCP generated commands with local parity", async () => {
  const input = z.strictObject({ value: z.string() });
  const rest = route()({
    id: "echoRest",
    method: "POST",
    path: "/echo",
    description: "Echo.",
    body: input,
    outputSchema: input,
    handler: ({ inputs }) => inputs,
  });
  const rpc = method()({
    name: "echoRpc",
    description: "Echo.",
    inputSchema: input,
    handler: ({ inputs }) => inputs,
  });
  const mcpDeclaration = {
    inputSchema: input,
    guardPlan: compileGuardPlan<z.output<typeof input>, object>()({}),
    handler: ({ inputs }: { readonly inputs: z.output<typeof input> }) => inputs,
  };
  const tool = registerMcpTool({
    name: "echoMcp",
    description: "Echo.",
    inputSchema: { type: "object" },
    declaration: mcpDeclaration,
  } as Parameters<typeof registerMcpTool>[0]);
  assert.equal(createMcpRegistry([tool]).lookup("echoMcp")?.name, "echoMcp");

  const app = argsbarg({
    key: "factory",
    version: "1.0.0",
    description: "Factory.",
    commands: [],
    http: { routes: [rest] },
    jsonRpc: { methods: [rpc] },
    mcp: { tools: [tool] },
  });

  const restResult = await app.invoke(["api", "post", "/api/echo"], {
    stdin: '{"value":"rest"}',
  });
  const rpcResult = await app.invoke(["rpc", "echoRpc"], { stdin: '{"value":"rpc"}' });
  const mcpResult = await app.invoke(["mcp", "call", "echoMcp"], { stdin: '{"value":"mcp"}' });
  assert.equal(restResult.exitCode, 0);
  assert.deepEqual(JSON.parse(restResult.stdout), { value: "rest" });
  assert.equal(rpcResult.stdout, '{"value":"rpc"}\n');
  assert.equal(JSON.parse(mcpResult.stdout).structuredContent.value, "mcp");

  const yamlRest = await app.invoke(["api", "POST", "/api/echo", "--yaml"], { stdin: "value: rest" });
  const yamlRpc = await app.invoke(["rpc", "echoRpc", "--yaml"], { stdin: "value: rpc" });
  const yamlMcp = await app.invoke(["mcp", "call", "echoMcp", "--yaml"], { stdin: "value: mcp" });
  assert.equal(yamlRest.exitCode, 0);
  assert.deepEqual(parseYaml(yamlRest.stdout), { value: "rest" });
  assert.equal(yamlRpc.exitCode, 0);
  assert.deepEqual(parseYaml(yamlRpc.stdout), { value: "rpc" });
  assert.equal(yamlMcp.exitCode, 0);
  assert.equal(parseYaml(yamlMcp.stdout).structuredContent.value, "mcp");
  const malformed = await app.invoke(["api", "POST", "/api/echo", "--yaml"], { stdin: "value: [" });
  assert.equal(malformed.exitCode, 1);
  assert.match(malformed.stderr, /^INVALID_YAML:/);

  const yamlRelay = await app.invoke(["api", "POST", "/api/echo", "--yaml", "--relay", "https://relay.example"], {
    stdin: "value: relay",
    fetch: async (_url, init) => {
      const headers = new Headers(init?.headers);
      assert.equal(headers.get("accept"), "application/yaml");
      assert.equal(headers.get("content-type"), "application/yaml; charset=utf-8");
      assert.deepEqual(parseYaml(String(init?.body)), { value: "relay" });
      return new Response("value: remote\n", { headers: { "content-type": "application/yaml" } });
    },
  });
  assert.equal(yamlRelay.exitCode, 0);
  assert.equal(yamlRelay.stdout, "value: remote\n");

  const help = await app.invoke(["--help"]);
  assert.match(help.stdout, /\n {2}api\s/);
  assert.match(help.stdout, /\n {2}rpc\s/);
  assert.match(help.stdout, /\n {2}mcp\s/);

});

test("CLI surface and command guards compose once while generated mirrors keep target policy", async () => {
  const previous = process.env.ARGS_BARG_GUARD_CALLER;
  process.env.ARGS_BARG_GUARD_CALLER = "Ada";
  const events: string[] = [];
  const supplement = command({
    key: "supplement",
    description: "Supplement.",
    guard: (ctx) => {
      assert.equal(ctx.source, "local");
      assert.equal(ctx.surface, "cli");
      events.push("operation:supplement");
      return allow({ operationCaller: "supplement" as const });
    },
    handler: ({ locals }) => {
      events.push("handler:supplement");
      return `${String((locals as { readonly surfaceCaller?: string }).surfaceCaller)}:${locals.operationCaller}`;
    },
  });
  const override = command({
    key: "override",
    description: "Override.",
    guard: {
      mode: "override",
      run: (ctx) => {
        assert.equal(ctx.source, "local");
        events.push("operation:override");
        return allow({ operationCaller: "override" as const });
      },
    },
    handler: ({ locals }) => {
      events.push("handler:override");
      return locals.operationCaller;
    },
  });
  const publicCommand = command({
    key: "public",
    description: "Public.",
    guard: "public",
    handler: () => {
      events.push("handler:public");
      return "public";
    },
  });
  const rpc = method()({
    name: "guardTarget",
    description: "Generated target.",
    inputSchema: z.strictObject({}),
    handler: () => {
      events.push("handler:rpc");
      return "rpc";
    },
  });
  try {
    const app = argsbarg({
      key: "guards",
      version: "1.0.0",
      description: "Guards.",
      commands: [supplement, override, publicCommand],
      cli: {
        guard: (ctx) => {
          assert.equal(ctx.source, "local");
          if (ctx.source !== "local") throw new TypeError("CLI guard did not receive the local source");
          events.push("surface");
          return allow({ surfaceCaller: ctx.env.get("ARGS_BARG_GUARD_CALLER") });
        },
      },
      jsonRpc: { methods: [rpc] },
    });

    assert.equal((await app.invoke(["supplement"])).stdout, "Ada:supplement\n");
    assert.deepEqual(events.splice(0), ["surface", "operation:supplement", "handler:supplement"]);
    assert.equal((await app.invoke(["override"])).stdout, "override\n");
    assert.deepEqual(events.splice(0), ["operation:override", "handler:override"]);
    assert.equal((await app.invoke(["public"])).stdout, "public\n");
    assert.deepEqual(events.splice(0), ["handler:public"]);
    assert.equal((await app.invoke(["rpc", "guardTarget"], { stdin: "{}" })).stdout, '"rpc"\n');
    assert.deepEqual(events.splice(0), ["handler:rpc"]);
  } finally {
    if (previous === undefined) delete process.env.ARGS_BARG_GUARD_CALLER;
    else process.env.ARGS_BARG_GUARD_CALLER = previous;
  }
});

test("retired keyed app configuration fails before executing any declarations", () => {
  const spec = {
    key: "retired",
    description: "Retired composition",
    version: "1.0.0",
    commands: [],
    get children(): never {
      throw new Error("Construction should reject the retired field without reading its contents");
    },
  };
  assert.throws(() => argsbarg(spec), /Keyed child apps are no longer supported/);
});

test("relay uses one explicit request and never falls back to local work", async () => {
  let localCalls = 0;
  const methodDef = method()({
    name: "sideEffect",
    description: "Side effect.",
    inputSchema: z.strictObject({}),
    handler: () => {
      localCalls += 1;
      return { ok: true };
    },
  });
  const app = argsbarg({
    key: "relay",
    version: "1.0.0",
    description: "Relay.",
    commands: [],
    jsonRpc: { methods: [methodDef] },
  });
  let fetchCalls = 0;
  const result = await app.invoke(
    ["rpc", "sideEffect", "--relay", "https://relay.example/rpc", "--header", "X-Key: explicit", "--header", "Accept: application/json"],
    {
      stdin: "{}",
      fetch: async (url, init) => {
        fetchCalls += 1;
        assert.equal(String(url), "https://relay.example/rpc");
        assert.equal(new Headers(init?.headers).get("x-key"), "explicit");
        assert.equal(new Headers(init?.headers).get("accept"), "application/json");
        return new Response(JSON.stringify({ jsonrpc: "2.0", id: 999, result: { ok: true } }), { status: 200 });
      },
    },
  );
  assert.equal(fetchCalls, 1);
  assert.equal(localCalls, 0);
  assert.equal(result.exitCode, 1);
  assert.match(result.stderr, /CALL_PROTOCOL_ERROR/);
});

test("app hooks wrap every native and local-mirror invocation once", async () => {
  const seen: string[] = [];
  const input = z.strictObject({ value: z.string() });
  const hooks = {
    beforeInvoke: (context: { readonly surface: string }) => {
      seen.push(`before:${context.surface}`);
    },
    afterInvoke: (context: { readonly surface: string }) => {
      seen.push(`after:${context.surface}`);
    },
  };
  const rest = route()({
    id: "hookRest",
    method: "POST",
    path: "/hook",
    description: "Hook.",
    body: input,
    outputSchema: input,
    handler: ({ inputs, surface }) => {
      seen.push(`handler:${surface}`);
      return inputs;
    },
  });
  const rpc = method()({
    name: "hookRpc",
    description: "Hook.",
    inputSchema: input,
    handler: ({ inputs, surface }) => {
      seen.push(`handler:${surface}`);
      return inputs;
    },
  });
  const declaration = {
    inputSchema: input,
    guardPlan: compileGuardPlan<z.output<typeof input>, object>()({}),
    handler: ({ inputs, surface }: { readonly inputs: z.output<typeof input>; readonly surface: string }) => {
      seen.push(`handler:${surface}`);
      return inputs;
    },
  };
  const tool = registerMcpTool({
    name: "hookMcp",
    description: "Hook.",
    inputSchema: { type: "object" },
    declaration,
  } as Parameters<typeof registerMcpTool>[0]);
  const app = argsbarg({
    key: "hooks",
    version: "1.0.0",
    description: "Hooks.",
    commands: [],
    hooks,
    http: { routes: [rest] },
    jsonRpc: { methods: [rpc] },
    mcp: { transport: "http", tools: [tool] },
  });

  assert.equal((await app.invoke(["api", "POST", "/api/hook"], { stdin: '{"value":"rest"}' })).exitCode, 0);
  assert.equal((await app.invoke(["rpc", "hookRpc"], { stdin: '{"value":"rpc"}' })).exitCode, 0);
  assert.equal((await app.invoke(["mcp", "call", "hookMcp"], { stdin: '{"value":"mcp"}' })).exitCode, 0);

  const internals = app as unknown as {
    createNativeHttpMounts(selected?: readonly string[]): readonly HttpMount[];
  };
  const mounts = internals.createNativeHttpMounts();
  const restMount = mounts.find((mount) => mount.claims.some((claim) => claim.path === "/api"));
  const rpcMount = mounts.find((mount) => mount.claims.some((claim) => claim.path === "/rpc"));
  const mcpMount = mounts.find((mount) => mount.claims.some((claim) => claim.path === "/mcp"));
  assert.ok(restMount);
  assert.ok(rpcMount);
  assert.ok(mcpMount);
  const restRequest = new Request("http://localhost/api/hook", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: '{"value":"wire-rest"}',
  });
  assert.equal(
    (await restMount.handle(restRequest, { signal: restRequest.signal })).status,
    201,
  );
  const rpcRequest = new Request("http://localhost/rpc", {
    method: "POST",
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "hookRpc", params: { value: "wire-rpc" } }),
  });
  assert.equal(
    (await rpcMount.handle(rpcRequest, { signal: rpcRequest.signal })).status,
    200,
  );
  const mcpRequest = new Request("http://localhost/mcp", {
    method: "POST",
    headers: {
      accept: "application/json, text/event-stream",
      "content-type": "application/json",
      "mcp-method": "tools/call",
      "mcp-name": "hookMcp",
      "mcp-protocol-version": "2026-07-28",
    },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      method: "tools/call",
      params: {
        name: "hookMcp",
        arguments: { value: "wire-mcp" },
        _meta: {
          "io.modelcontextprotocol/protocolVersion": "2026-07-28",
          "io.modelcontextprotocol/clientCapabilities": {},
        },
      },
    }),
  });
  const mcpResponse = await mcpMount.handle(mcpRequest, { signal: mcpRequest.signal });
  const mcpBody = await mcpResponse.text();
  assert.equal(mcpResponse.status, 200, mcpBody);
  assert.equal((JSON.parse(mcpBody) as { result?: { isError?: boolean } }).result?.isError, false, mcpBody);

  for (const surface of ["http", "jsonRpc", "mcp"]) {
    assert.equal(seen.filter((event) => event === `before:${surface}`).length, 2, `${surface}: ${seen.join(",")}`);
    assert.equal(seen.filter((event) => event === `handler:${surface}`).length, 2, `${surface}: ${seen.join(",")}`);
    assert.equal(seen.filter((event) => event === `after:${surface}`).length, 2, `${surface}: ${seen.join(",")}`);
  }
});

test("native error reporting skips Zod invalid outcomes but covers MCP with no app hooks", async () => {
  const reports: unknown[] = [];
  const errorReporter = {
    async reportError(error: unknown) {
      reports.push(error);
    },
    async reportMessage() {},
  };
  const input = z.strictObject({ value: z.string() });
  const rest = route()({
    id: "validated",
    method: "POST",
    path: "/validated",
    description: "Validated.",
    body: input,
    outputSchema: input,
    handler: ({ inputs }) => inputs,
  });
  const declaration = {
    inputSchema: input,
    guardPlan: compileGuardPlan<z.output<typeof input>, object>()({}),
    handler: () => {
      throw new Error("MCP exploded");
    },
  };
  const tool = registerMcpTool({
    name: "explodes",
    description: "Explodes.",
    inputSchema: { type: "object" },
    declaration,
  } as Parameters<typeof registerMcpTool>[0]);
  const app = argsbarg({
    key: "reporting",
    version: "1.0.0",
    description: "Reporting.",
    commands: [],
    errorReporter,
    http: { routes: [rest] },
    mcp: { tools: [tool] },
  });

  assert.equal((await app.invoke(["api", "POST", "/api/validated"], { stdin: '{"value":1}' })).exitCode, 1);
  assert.equal(reports.length, 0);
  assert.equal((await app.invoke(["mcp", "call", "explodes"], { stdin: '{"value":"ok"}' })).exitCode, 1);
  assert.equal(reports.length, 1);
  assert.equal((reports[0] as Error).message, "MCP exploded");
});
