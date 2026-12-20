/*
Exercises Argsbarg's real SDK stdio adapter with an in-memory wire peer.
It keeps malformed, overlapping and cancelled frames observable at the boundary.
*/

import assert from "node:assert/strict";
import { once } from "node:events";
import { createInterface } from "node:readline";
import { PassThrough, Writable } from "node:stream";
import { test } from "node:test";
import { z } from "zod";
import { deny } from "../core/invocation.ts";
import { createMcpRegistry, type McpToolRegistration, tool } from "./registry.ts";
import { createMcpResources, type McpResource } from "./resources.ts";
import { type McpProgressLocals, serveMcpStdio } from "./stdio.ts";

/** Each request carries the modern protocol claim and client capabilities. */
const meta = {
  "io.modelcontextprotocol/protocolVersion": "2026-07-28",
  "io.modelcontextprotocol/clientCapabilities": {},
};

/** Fixture guide with a URI that must never be treated as a path. */
const guide = { name: "Guide", uri: "example://guide", text: "Read this guide.", mimeType: "text/plain" };

/** Adapter locals with a distinct ID generated afresh for each request. */
type Seed = { /** Distinguishes overlapping requests. */ request: string | number };

/** Standard control for raw frames and startup options. */
function openWire(
  /** Fixture tool declarations. */
  tools: readonly McpToolRegistration<Seed & McpProgressLocals>[],
  /** Fixture resource declarations, omitted for a tools-only app. */
  guides: readonly McpResource[] = [],
  /** Custom registry guard used to prove consistent authorization. */
  guard?: Parameters<typeof createMcpRegistry<Seed & McpProgressLocals>>[1],
) {
  const stdin = new PassThrough();
  const stdout = new PassThrough();
  const lines = createInterface({ input: stdout });
  const reader = lines[Symbol.asyncIterator]();
  const resources = createMcpResources(guides);
  const registry = createMcpRegistry(tools, { ...guard, resources });
  const serving = serveMcpStdio({
    stdin,
    stdout,
    registry,
    resources,
    serverInfo: { name: "fixture", version: "1.0.0" },
    instructions: "Follow the example guide.",
    createSeedLocals: ({ mcpReq }) => ({ request: mcpReq.id }),
  });
  return {
    /** Sends exactly one newline-delimited SDK request. */
    write(id: number, method: string, params: Record<string, unknown> = {}) {
      stdin.write(`${JSON.stringify({ jsonrpc: "2.0", id, method, params: { _meta: meta, ...params } })}\n`);
    },
    /** Sends one raw frame, including an optional malformed string. */
    raw(frame: string) {
      stdin.write(`${frame}\n`);
    },
    /** Reads one complete response or notification. */
    async next() {
      const row = await reader.next();
      assert.equal(row.done, false);
      return JSON.parse(row.value);
    },
    /** Stops at EOF and disposes the fixture readers. */
    async close() {
      stdin.end();
      try {
        await serving;
      } finally {
        lines.close();
        stdout.destroy();
      }
    },
  };
}

test("SDK discovery, rich results, and resource reads share Argsbarg declarations", { timeout: 5000 }, async () => {
  let invocations = 0;
  const peer = openWire([
    tool<Seed & McpProgressLocals>()({
      name: "paint",
      description: "Paint a sample.",
      annotations: { readOnlyHint: true },
      inputSchema: z.strictObject({ color: z.string() }),
      outputSchema: z.strictObject({ color: z.string() }),
      resultMode: "mcp",
      handler: ({ inputs }) => {
        invocations++;
        console.log("captured tool output");
        return { content: [{ type: "image", data: "YQ==", mimeType: "image/png" }], structuredContent: inputs };
      },
    }),
  ], [guide]);
  try {
    peer.write(1, "server/discover");
    const discovery = (await peer.next()).result;
    assert.equal(discovery.instructions, "Follow the example guide.");
    assert.ok(discovery.capabilities.resources);
    assert.equal(discovery.capabilities.extensions?.["io.modelcontextprotocol/tasks"], undefined);

    peer.write(2, "tools/list");
    const { tools } = (await peer.next()).result;
    assert.deepEqual(tools.map((entry: { name: string }) => entry.name), ["mcp_resource_read", "paint"]);
    assert.match(tools[0].description, /example:\/\/guide/);
    assert.equal(tools[1].inputSchema.properties.color.type, "string");
    assert.equal(tools[1].annotations.readOnlyHint, true);

    peer.write(3, "tools/call", { name: "paint", arguments: { color: "red" } });
    const rich = (await peer.next()).result;
    assert.deepEqual(rich.structuredContent, { color: "red" });
    assert.equal(rich.content[0].type, "image");

    peer.write(4, "tools/call", { name: "paint", arguments: { color: false } });
    assert.equal((await peer.next()).result.isError, true);
    assert.equal(invocations, 1);

    peer.write(5, "resources/list");
    assert.deepEqual((await peer.next()).result.resources, [{ uri: guide.uri, name: guide.name, mimeType: guide.mimeType }]);
    peer.write(6, "resources/read", { uri: guide.uri });
    const contents = (await peer.next()).result.contents;
    peer.write(7, "tools/call", { name: "mcp_resource_read", arguments: { uri: guide.uri } });
    assert.deepEqual(contents, [(await peer.next()).result.structuredContent]);

    peer.write(8, "resources/read", { uri: "file:///tmp/not-an-argsbarg-resource" });
    assert.equal((await peer.next()).error.code, -32602);
  } finally {
    await peer.close();
  }
});

test("registered guide reads use the same surface guard and reject duplicate URIs", { timeout: 5000 }, async () => {
  assert.throws(() => createMcpResources([guide, { ...guide, name: "Collision" }]), /Duplicate MCP resource URI/);
  const conflictingTool = tool()({
    name: "mcp_resource_read",
    description: "Conflicts with the generated guide reader.",
    inputSchema: z.strictObject({}),
    handler: () => "unused",
  });
  assert.throws(
    () => createMcpRegistry([conflictingTool], { resources: createMcpResources([guide]) }),
    /Duplicate MCP tool name: mcp_resource_read/,
  );
  let guardCalls = 0;
  const peer = openWire([], [guide], {
    guard: () => {
      guardCalls++;
      return deny({ code: "DENIED", message: "No access" });
    },
  });
  try {
    peer.write(1, "server/discover");
    await peer.next();
    peer.write(2, "resources/read", { uri: guide.uri });
    assert.equal((await peer.next()).error.code, -32602);
    peer.write(3, "tools/call", { name: "mcp_resource_read", arguments: { uri: guide.uri } });
    assert.equal((await peer.next()).result.structuredContent.error.code, "DENIED");
    assert.equal(guardCalls, 2);
  } finally {
    await peer.close();
  }
});

test("overlapping SDK calls keep cancellation, progress and stdout isolated", { timeout: 5000 }, async () => {
  const aborted: Array<string | number> = [];
  const releases = new Map<string | number, () => void>();
  const peer = openWire([
    tool<Seed & McpProgressLocals>()({
      name: "wait",
      description: "Wait for the peer.",
      inputSchema: z.strictObject({}),
      handler: async ({ locals, signal }) => {
        assert.throws(() => process.chdir(process.cwd()), /concurrently/);
        console.log(`output for ${locals.request}`);
        locals.reportProgress(1, 2);
        await new Promise<void>((resolve) => {
          releases.set(locals.request, resolve);
          signal.addEventListener("abort", () => {
            aborted.push(locals.request);
            resolve();
          }, { once: true });
        });
        return { request: locals.request };
      },
    }),
  ]);
  try {
    peer.write(1, "server/discover");
    assert.equal((await peer.next()).result.capabilities.resources, undefined);
    for (const id of [2, 3]) {
      peer.write(id, "tools/call", { name: "wait", _meta: { ...meta, progressToken: id } });
      assert.equal((await peer.next()).params.progressToken, id);
    }
    peer.write(2, "tools/call", { name: "wait" });
    assert.equal((await peer.next()).error.code, -32600);
    peer.raw(JSON.stringify({ jsonrpc: "2.0", method: "notifications/cancelled", params: { requestId: 2 } }));
    peer.write(4, "tools/list");
    assert.equal((await peer.next()).id, 4);
    releases.get(3)?.();
    assert.deepEqual((await peer.next()).result.structuredContent, { request: 3 });
    assert.deepEqual(aborted, [2]);
  } finally {
    await peer.close();
  }
});

test("SDK stdio aborts an in-flight invocation at EOF", { timeout: 5000 }, async () => {
  const started = new PassThrough();
  let wasAborted = false;
  const peer = openWire([
    tool<Seed & McpProgressLocals>()({
      name: "wait",
      description: "Wait for cancellation.",
      inputSchema: z.strictObject({}),
      handler: async ({ signal }) => {
        await new Promise<void>((resolve) => {
          signal.addEventListener("abort", () => { wasAborted = true; resolve(); }, { once: true });
          started.write("started");
        });
        return "closed";
      },
    }),
  ]);
  peer.write(1, "server/discover");
  await peer.next();
  const entered = once(started, "data");
  peer.write(2, "tools/call", { name: "wait" });
  await entered;
  await peer.close();
  assert.equal(wasAborted, true);
});

test("SDK accepts a new modern request after a malformed or legacy opening", { timeout: 5000 }, async () => {
  const peer = openWire([]);
  try {
    peer.raw("{bad frame");
    peer.raw(JSON.stringify({
      jsonrpc: "2.0", id: 1, method: "initialize",
      params: { protocolVersion: "2025-11-25", capabilities: {}, clientInfo: { name: "old", version: "1" } },
    }));
    assert.equal((await peer.next()).error.code, -32022);
    peer.write(2, "server/discover");
    assert.equal((await peer.next()).id, 2);
  } finally {
    await peer.close();
  }
});

test("fatal protocol output failures close SDK stdio and reject the launcher", { timeout: 5000 }, async () => {
  const stdin = new PassThrough();
  const stdout = new Writable({
    /** Rejects the SDK's first response write. */
    write(_chunk, _encoding, done) { done(new Error("broken protocol output")); },
  });
  const serving = serveMcpStdio({
    stdin, stdout, resources: createMcpResources([]), registry: createMcpRegistry([]),
    serverInfo: { name: "failure", version: "1" }, createSeedLocals: () => ({}),
  });
  stdin.write(`${JSON.stringify({ jsonrpc: "2.0", id: 1, method: "server/discover", params: { _meta: meta } })}\n`);
  try {
    await assert.rejects(serving, /broken protocol output/);
  } finally {
    stdin.destroy();
  }
});
