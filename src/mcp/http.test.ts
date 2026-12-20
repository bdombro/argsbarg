/*
Focused tests for the exact MCP HTTP mount boundary.
They cover admission, header routing, status framing, protocol JSON, first-progress SSE, and disconnect isolation.
*/

import { DEFAULT_MAX_REQUEST_BODY_SIZE } from "#mcp-server";
import assert from "node:assert/strict";
import { test } from "node:test";
import { z } from "zod";
import { allow, deny, type InvocationBase } from "../core/invocation.ts";
import { type HttpMountContext, startHttpListener } from "../server/listener.ts";
import { createMcpHttpMount, type McpHttpMiddleware } from "./http.ts";
import { createMcpRegistry, type McpToolRegistration, tool as declareTool } from "./registry.ts";
import { createMcpResources } from "./resources.ts";

/** Stable server identity used by all MCP HTTP fixtures. */
const SERVER_INFO = { name: "fixture-app", version: "1.0.0" } as const;

/** Canonical 2026 request metadata used by every successful fixture. */
const META = {
  "io.modelcontextprotocol/protocolVersion": "2026-07-28",
  "io.modelcontextprotocol/clientCapabilities": {},
} as const;

/** Seed locals available to fixture tools and the adapter's progress callback. */
interface Seed {
  /** Verified caller identity supplied only by admission. */
  readonly caller?: string;
  /** Optional transport-owned progress reporter visible through seed locals. */
  readonly reportProgress?: (progress: number, total?: number, message?: string) => void;
}

/** Manually settled fixture promise for deterministic overlap tests. */
interface Resolvable<T = void> {
  /** Promise released by `resolve`. */
  readonly promise: Promise<T>;
  /** Releases the promise exactly once. */
  resolve(value: T): void;
}

/** Creates a deterministic one-shot promise for test coordination. */
function resolvable<T = void>(): Resolvable<T> {
  let resolveValue: ((value: T) => void) | undefined;
  const promise = new Promise<T>((resolve) => {
    resolveValue = resolve;
  });
  return {
    promise,
    resolve: (value) => {
      resolveValue?.(value);
      resolveValue = undefined;
    },
  };
}

/** Creates a protocol request body with optional progress metadata. */
function requestBody(
  method: string,
  params: Record<string, unknown> = {},
  id: string | number | null = 1,
): Record<string, unknown> {
  return {
    jsonrpc: "2.0",
    ...(id === null ? {} : { id }),
    method,
    params: { ...params, _meta: META },
  };
}

/** Creates a POST Request with fixture routing headers. */
function post(body: unknown, method: string, name?: string): Request {
  const headers = new Headers({
    "content-type": "application/json",
    "Mcp-Method": method,
    "MCP-Protocol-Version": "2026-07-28",
    ...(name === undefined ? {} : { "Mcp-Name": name }),
  });
  return new Request("http://fixture.test/mcp", {
    method: "POST",
    headers,
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

/** Returns one active request context tied to the caller-supplied controller. */
function mountContext(controller = new AbortController()): HttpMountContext {
  return { signal: controller.signal };
}

/** Registers an ordinary Argsbarg tool to exercise native SDK dispatch. */
function tool(
  name: string,
  handler: (context: InvocationBase<Seed>) => unknown,
): McpToolRegistration<Seed> {
  return declareTool<Seed>()({
    name,
    description: `Run ${name}.`,
    inputSchema: z.strictObject({}),
    handler,
  });
}

/** Builds the focused mount with a fixture admission callback. */
function fixtureMount(
  entries: readonly McpToolRegistration<Seed>[] = [],
  middleware: McpHttpMiddleware<Seed> = () => ({ kind: "next", locals: { caller: "ada" } }),
) {
  return createMcpHttpMount({
    registry: createMcpRegistry(entries),
    resources: createMcpResources([]),
    serverInfo: SERVER_INFO,
    instructions: "Fixture instructions.",
    middleware,
  });
}

test("claims exact /mcp and rejects unsupported methods before admission", async () => {
  let admissionCalls = 0;
  const mount = fixtureMount([], () => {
    admissionCalls += 1;
    return { kind: "next", locals: {} };
  });
  assert.deepEqual(mount.claims, [{ kind: "exact", path: "/mcp" }]);

  const response = await mount.handle(new Request("http://fixture.test/mcp"), mountContext());
  assert.equal(response.status, 405);
  assert.equal(response.headers.get("allow"), "POST");
  assert.equal(await response.text(), "");
  assert.equal(admissionCalls, 0);
});

test("requires routing headers before admission and preserves native admission responses", async () => {
  let admissionCalls = 0;
  const mount = fixtureMount([], () => {
    admissionCalls += 1;
    return {
      kind: "respond",
      response: new Response("challenge", {
        status: 401,
        headers: { "www-authenticate": 'Bearer error="invalid_token"' },
      }),
    };
  });
  const missing = new Request("http://fixture.test/mcp", {
    method: "POST",
    body: JSON.stringify(requestBody("server/discover")),
  });
  const missingResponse = await mount.handle(missing, mountContext());
  assert.equal(missingResponse.status, 400);
  assert.match(await missingResponse.text(), /Mcp-Method/);
  assert.equal(admissionCalls, 0);

  const challenge = await mount.handle(post(requestBody("server/discover"), "server/discover"), mountContext());
  assert.equal(challenge.status, 401);
  assert.equal(challenge.headers.get("www-authenticate"), 'Bearer error="invalid_token"');
  assert.equal(await challenge.text(), "challenge");
  assert.equal(admissionCalls, 1);
});

test("admits before body parsing and returns 4xx for malformed JSON or header/body mismatches", async () => {
  let admissionCalls = 0;
  const mount = fixtureMount([], () => {
    admissionCalls += 1;
    return { kind: "next", locals: {} };
  });

  const malformed = await mount.handle(post("{", "tools/list"), mountContext());
  assert.equal(malformed.status, 400);
  assert.equal(admissionCalls, 1);

  const wrongContentType = post(requestBody("tools/list"), "tools/list");
  wrongContentType.headers.set("content-type", "text/plain");
  assert.equal((await mount.handle(wrongContentType, mountContext())).status, 415);
  assert.equal(admissionCalls, 2);

  const mismatch = await mount.handle(
    post(requestBody("tools/call", { name: "echo", arguments: {} }), "tools/list"),
    mountContext(),
  );
  assert.equal(mismatch.status, 400);
  assert.match(await mismatch.text(), /Mcp-Method/);

  const missingName = await mount.handle(
    post(requestBody("tools/call", { name: "echo", arguments: {} }), "tools/call"),
    mountContext(),
  );
  assert.equal(missingName.status, 400);
  assert.match(await missingName.text(), /Mcp-Name/);

  const conflict = await mount.handle(post(requestBody("tools/list"), "tools/list", "unexpected"), mountContext());
  assert.equal(conflict.status, 400);
  assert.match(await conflict.text(), /Mcp-Name/);
});

test("uses appropriate HTTP statuses for protocol failures and accepted notifications", async () => {
  const mount = fixtureMount();
  const invalidMeta = requestBody("tools/list");
  (invalidMeta.params as Record<string, unknown>)._meta = {};
  const protocol = await mount.handle(post(invalidMeta, "tools/list"), mountContext());
  assert.equal(protocol.status, 400);
  assert.equal(protocol.headers.get("content-type"), "application/json");
  assert.equal((await protocol.json()).error.code, -32_602);
  const unknown = await mount.handle(post(requestBody("unimplemented"), "unimplemented"), mountContext());
  assert.equal(unknown.status, 404);
  assert.equal((await unknown.json()).error.code, -32_601);

  const notification = await mount.handle(post(requestBody("tools/list", {}, null), "tools/list"), mountContext());
  assert.equal(notification.status, 202);
  assert.equal(await notification.text(), "");
});

test("passes only HTTP header source and admission locals to tool dispatch without scraping denials", async () => {
  let calls = 0;
  let seenHeaders: InvocationBase<Seed>["headers"] | undefined;
  let seenLocals: Seed | undefined;
  const mount = fixtureMount(
    [
      declareTool<Seed>()({
        name: "denied",
        description: "Requires access.",
        inputSchema: z.strictObject({}),
        guard: (base) => {
          calls += 1;
          seenHeaders = base.headers;
          seenLocals = base.locals;
          assert.equal(base.source, "http");
          assert.equal(base.env, undefined);
          return deny({
            code: "FORBIDDEN",
            message: "No access",
            http: { status: 403, headers: { "x-internal": "never-http" } },
          });
        },
        handler: () => assert.fail("Denied tool ran"),
      }),
    ],
    (request, context) => {
      assert.equal(context.headers.get("x-caller"), "authenticated");
      assert.equal(context.method, "tools/call");
      assert.equal(context.name, "denied");
      assert.ok(request instanceof Request);
      request.headers.set("X-Caller", "changed-by-middleware");
      return { kind: "next", locals: { caller: context.headers.get("x-caller") } };
    },
  );
  const request = post(requestBody("tools/call", { name: "denied", arguments: {} }), "tools/call", "denied");
  request.headers.set("X-Caller", "authenticated");
  const response = await mount.handle(request, mountContext());

  assert.equal(response.status, 403);
  assert.equal(calls, 1);
  assert.equal(seenHeaders?.get("x-CALLER"), "authenticated");
  assert.equal("env" in (seenLocals as unknown as object), false);
  assert.equal(seenLocals?.caller, "authenticated");
  assert.equal(response.headers.get("x-internal"), "never-http");
  const body = (await response.json()) as { error: { code: string; message: string } };
  assert.deepEqual(body.error, { code: "FORBIDDEN", message: "No access" });
});

test("returns HTTP/challenge denials before SSE even when a guard reports progress", async () => {
  let handlerCalls = 0;
  const registry = createMcpRegistry(
    [
      declareTool<Seed>()({
        name: "protected",
        description: "Protected.",
        inputSchema: z.strictObject({}),
        handler: () => {
          handlerCalls += 1;
          return { ok: true };
        },
      }),
    ],
    {
      guard: ({ locals }) => {
        locals.reportProgress?.(1, 1, "must not open SSE");
        return deny({
          code: "AUTH_REQUIRED",
          message: "Authentication is required.",
          http: { status: 401, headers: { "x-auth": "required" } },
          challenge: { scheme: "bearer", error: "invalid_token", scopes: ["reports.read"] },
        });
      },
    },
  );
  const mount = createMcpHttpMount({
    registry,
    resources: createMcpResources([]),
    serverInfo: SERVER_INFO,
    middleware: (_request, context) => ({
      kind: "next",
      locals: { caller: context.headers.get("x-caller") },
    }),
  });
  const body = requestBody("tools/call", { name: "protected", arguments: {} });
  (body.params as Record<string, unknown>)._meta = { ...META, progressToken: "auth" };
  const response = await mount.handle(post(body, "tools/call", "protected"), mountContext());

  assert.equal(response.status, 401);
  assert.equal(response.headers.get("content-type"), "application/json");
  assert.equal(response.headers.get("x-auth"), "required");
  assert.equal(
    response.headers.get("www-authenticate"),
    'Bearer error="invalid_token", scope="reports.read"',
  );
  assert.deepEqual(await response.json(), {
    error: { code: "AUTH_REQUIRED", message: "Authentication is required." },
  });
  assert.equal(handlerCalls, 0);
});

test("rejects bare middleware seeds and non-Response respond branches", async () => {
  const bare = createMcpHttpMount({
    registry: createMcpRegistry<Seed>([]),
    resources: createMcpResources([]),
    serverInfo: SERVER_INFO,
    middleware: (() => ({ caller: "bare" })) as never,
  });
  const invalidRespond = createMcpHttpMount({
    registry: createMcpRegistry<Seed>([]),
    resources: createMcpResources([]),
    serverInfo: SERVER_INFO,
    middleware: (() => ({ kind: "respond", response: { status: 401 } })) as never,
  });
  assert.equal(
    (await bare.handle(post(requestBody("tools/list"), "tools/list"), mountContext())).status,
    500,
  );
  assert.equal(
    (await invalidRespond.handle(post(requestBody("tools/list"), "tools/list"), mountContext())).status,
    500,
  );
});

test("returns ordinary JSON when dispatch completes before optional first progress", async () => {
  const mount = fixtureMount([
    tool("echo", (base) => ({ caller: base.locals.caller })),
  ]);
  const response = await mount.handle(
    post(requestBody("tools/call", { name: "echo", arguments: {} }), "tools/call", "echo"),
    mountContext(),
  );
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("content-type"), "application/json");
  assert.equal((await response.json()).result.structuredContent.caller, "ada");
});

test("upgrades to SSE on first progress and emits subsequent progress plus one terminal result", async () => {
  const release = resolvable();
  const mount = fixtureMount([
    tool("slow", async (base) => {
      base.locals.reportProgress?.(1, 2, "started");
      base.locals.reportProgress?.(2, 2, "finished");
      await release.promise;
      return { done: true };
    }),
  ]);
  const body = requestBody("tools/call", { name: "slow", arguments: {} });
  (body.params as Record<string, unknown>)._meta = { ...META, progressToken: 7 };
  const response = await mount.handle(post(body, "tools/call", "slow"), mountContext());

  assert.equal(response.headers.get("content-type"), "text/event-stream");
  release.resolve();
  const text = await response.text();
  const events = text
    .trim()
    .split("\n")
    .filter((line) => line.startsWith("data: "))
    .map((line) => JSON.parse(line.slice("data: ".length)) as Record<string, unknown>);
  assert.equal(events.length, 3);
  assert.equal((events[0].params as { progress: number }).progress, 1);
  assert.equal((events[1].params as { progress: number }).progress, 2);
  assert.equal((events[2].result as { resultType: string }).resultType, "complete");
});

test("cancelling a progress stream aborts only that request controller", async () => {
  const started = resolvable();
  const aborted = resolvable();
  const transport = new AbortController();
  const mount = fixtureMount([
    tool("stream", async (base) => {
      base.locals.reportProgress?.(1);
      started.resolve();
      await new Promise<void>((resolve) => base.signal.addEventListener("abort", () => resolve(), { once: true }));
      aborted.resolve();
      return "cancelled";
    }),
  ]);
  const body = requestBody("tools/call", { name: "stream", arguments: {} });
  (body.params as Record<string, unknown>)._meta = { ...META, progressToken: "stream-token" };
  const response = await mount.handle(post(body, "tools/call", "stream"), mountContext(transport));
  await started.promise;
  assert.equal(response.headers.get("content-type"), "text/event-stream");

  await response.body?.cancel("client disconnected");
  await aborted.promise;
  assert.equal(transport.signal.aborted, false);
});

test("isolates caller locals and cancellation for concurrent loopback requests with the same MCP ID", {
  timeout: 5_000,
}, async () => {
  const startedA = resolvable();
  const startedB = resolvable();
  const abortedA = resolvable();
  const releaseB = resolvable();
  const controllerA = new AbortController();
  const mount = fixtureMount([
    tool("wait", async (base) => {
      const caller = base.locals.caller;
      assert.equal(base.headers?.get("X-CALLER"), caller);
      if (caller === "a") {
        startedA.resolve();
        await new Promise<void>((resolve) => base.signal.addEventListener("abort", () => resolve(), { once: true }));
        abortedA.resolve();
      } else {
        assert.equal(caller, "b");
        startedB.resolve();
        await releaseB.promise;
        assert.equal(base.signal.aborted, false);
      }
      return { caller };
    }),
  ], (_request, context) => ({ kind: "next", locals: { caller: context.headers.get("x-caller") } }));
  const listener = await startHttpListener({ mounts: [mount], targets: [{ kind: "tcp", host: "127.0.0.1", port: 0 }] });
  try {
    const address = listener.addresses[0];
    assert.equal(address?.kind, "tcp");
    const request = post(requestBody("tools/call", { name: "wait", arguments: {} }, "same"), "tools/call", "wait");
    const body = await request.text();
    const responseA = fetch(`${address.url}/mcp`, {
      method: "POST",
      body,
      headers: { ...Object.fromEntries(request.headers), "x-caller": "a" },
      signal: controllerA.signal,
    });
    const checkA = assert.rejects(responseA, { name: "AbortError" });
    const responseB = fetch(`${address.url}/mcp`, {
      method: "POST",
      body,
      headers: { ...Object.fromEntries(request.headers), "x-caller": "b" },
    });

    await Promise.all([startedA.promise, startedB.promise]);
    controllerA.abort();
    await Promise.all([checkA, abortedA.promise]);
    releaseB.resolve();
    const settledB = await responseB;
    assert.equal(settledB.status, 200);
    assert.deepEqual((await settledB.json()).result.structuredContent, { caller: "b" });
  } finally {
    controllerA.abort();
    releaseB.resolve();
    await listener.stop({ forceAfterMs: 100 });
  }
});

test("discovers tools and gates both resource read paths on the loopback mount", { timeout: 5_000 }, async () => {
  const uri = "guide://http-fixture/start";
  const resources = createMcpResources<Seed>([{ uri, name: "Start", read: async () => "# Start", mimeType: "text/markdown" }]);
  const registry = createMcpRegistry<Seed>([tool("echo", (base) => ({ caller: base.locals.caller }))], {
    resources,
    guard: ({ locals }) => locals.caller === "reader" ? allow() : deny({
      code: "AUTH_REQUIRED",
      message: "Reader required",
      http: { status: 401 },
    }),
  });
  const mount = createMcpHttpMount({
    registry,
    resources,
    serverInfo: SERVER_INFO,
    allowedOrigins: ["https://trusted.example"],
    middleware: (_request, context) => ({ kind: "next", locals: { caller: context.headers.get("x-caller") } }),
  });
  const listener = await startHttpListener({ mounts: [mount], targets: [{ kind: "tcp", host: "127.0.0.1", port: 0 }] });
  try {
    const address = listener.addresses[0];
    assert.equal(address?.kind, "tcp");
    const { url } = address;
    /** Sends MCP through the shared Node listener with optional call-specific headers. */
    async function send(
      method: string,
      params?: Record<string, unknown>,
      name?: string,
      headers?: Record<string, string>,
    ): Promise<Response> {
      const fixtureRequest = post(requestBody(method, params), method, name);
      return fetch(`${url}/mcp`, {
        method: "POST",
        headers: { ...Object.fromEntries(fixtureRequest.headers), ...headers },
        body: await fixtureRequest.text(),
      });
    }

    assert.equal((await fetch(`${url}/mcp/extra`)).status, 404);
    assert.equal((await send("server/discover", {}, undefined, { Origin: "https://other.example" })).status, 403);
    const discovery = await (await send("server/discover", {}, undefined, { Origin: "https://trusted.example" })).json();
    assert.equal(discovery.result._meta["io.modelcontextprotocol/serverInfo"].name, SERVER_INFO.name);
    assert.equal(discovery.result.capabilities.extensions?.["io.modelcontextprotocol/tasks"], undefined);
    const listing = await (await send("tools/list")).json();
    assert.deepEqual(listing.result.tools.map((entry: { name: string }) => entry.name).sort(), ["echo", "mcp_resource_read"]);
    const echoed = await (await send("tools/call", { name: "echo" }, "echo", { "x-caller": "reader" })).json();
    assert.deepEqual(echoed.result.structuredContent, { caller: "reader" });
    const nativeListed = await (await send("resources/list")).json();
    assert.equal(nativeListed.result.resources[0].uri, uri);

    assert.equal((await send("resources/read", { uri }, uri)).status, 401);
    const calledWithoutAccess = await send("tools/call", { name: "mcp_resource_read", arguments: { uri } }, "mcp_resource_read");
    assert.equal(calledWithoutAccess.status, 401);
    const nativeRead = await (await send("resources/read", { uri }, uri, { "x-caller": "reader" })).json();
    assert.deepEqual(nativeRead.result.contents, [{ uri, text: "# Start", mimeType: "text/markdown" }]);
  } finally {
    await listener.stop({ forceAfterMs: 100 });
  }
});

test("bounds declared and streamed request bodies and closes the rejected connection on stop", {
  timeout: 5_000,
}, async () => {
  let calls = 0;
  let admitted = 0;
  const mount = fixtureMount([
    tool("echo", () => { calls += 1; }),
  ], () => {
    admitted += 1;
    return { kind: "next", locals: {} };
  });

  const sized = post(requestBody("tools/call", { name: "echo" }), "tools/call", "echo");
  sized.headers.set("content-length", String(DEFAULT_MAX_REQUEST_BODY_SIZE + 1));
  assert.equal((await mount.handle(sized, mountContext())).status, 413);

  const listener = await startHttpListener({ mounts: [mount], targets: [{ kind: "tcp", host: "127.0.0.1", port: 0 }] });
  try {
    const address = listener.addresses[0];
    assert.equal(address?.kind, "tcp");
    const headers = post("", "tools/call", "echo").headers;
    const block = new Uint8Array(DEFAULT_MAX_REQUEST_BODY_SIZE / 4).fill(32);
    let sent = 0;
    const body = new ReadableStream<Uint8Array>({
      pull(controller) {
        if (sent > DEFAULT_MAX_REQUEST_BODY_SIZE) {
          controller.close();
        } else {
          sent += block.byteLength;
          controller.enqueue(block);
        }
      },
    });
    const options: RequestInit & { duplex: "half" } = { method: "POST", headers, body, duplex: "half" };
    const rejected = await fetch(`${address.url}/mcp`, options);
    assert.equal(rejected.status, 413);
    assert.match(await rejected.text(), /request body must not exceed/i);
  } finally {
    await listener.stop({ forceAfterMs: 100 });
  }

  assert.equal(admitted, 2);
  assert.equal(calls, 0);
  assert.equal(listener.state, "closed");
});

test("sanitizes unexpected admission and dispatch failures", async () => {
  const admissionFailure = fixtureMount([], () => {
    throw new Error("secret admission");
  });
  const denied = await admissionFailure.handle(post(requestBody("server/discover"), "server/discover"), mountContext());
  assert.equal(denied.status, 500);
  assert.equal(await denied.text(), '{"error":"Internal server error"}');

  const dispatchFailure = fixtureMount([
    tool("throw", async () => {
      throw new Error("secret dispatch");
    }),
  ]);
  const failed = await dispatchFailure.handle(
    post(requestBody("tools/call", { name: "throw", arguments: {} }), "tools/call", "throw"),
    mountContext(),
  );
  assert.equal(failed.status, 200);
  const failureBody = await failed.text();
  assert.equal(JSON.parse(failureBody).result.isError, true);
  assert.doesNotMatch(failureBody, /secret/);
});
