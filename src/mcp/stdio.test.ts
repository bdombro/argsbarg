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
const guide = { name: "Guide", uri: "example://guide", read: async () => "Read this guide.", mimeType: "text/plain" };

/** Adapter locals with a distinct ID generated afresh for each request. */
type Seed = { /** Distinguishes overlapping requests. */ request: string | number };

/** Standard control for raw frames and startup options. */
function openWire(
  /** Fixture tool declarations. */
  tools: readonly McpToolRegistration<Seed & McpProgressLocals>[],
  /** Fixture resource declarations, omitted for a tools-only app. */
  guides: readonly McpResource<Seed>[] = [],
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
      outputSchema: z.object({ color: z.string(), style: z.string().default("flat") }),
      resultMode: "mcp",
      handler: ({ inputs }) => {
        invocations++;
        console.log("captured tool output");
        return {
          content: [{ type: "image", data: "YQ==", mimeType: "image/png" }],
          structuredContent: { ...inputs, internal: "discard" },
        };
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
    assert.deepEqual(rich.structuredContent, { color: "red", style: "flat" });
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

test("native registration validates wrapped values with raw hooks and scoped transforms", { timeout: 5000 }, async () => {
  const stages: unknown[] = [];
  const peer = openWire([
    tool<Seed & McpProgressLocals>()({
      name: "constructor",
      description: "Convert a string to its length.",
      inputSchema: z.string().transform((value) => {
        console.log("captured schema output");
        stages.push(["transform", value]);
        return `${value}!`;
      }),
      outputSchema: z.number().refine((value) => {
        if (value === 13) throw new Error("private output refinement details");
        return true;
      }),
      guard: ({ inputs }) => {
        stages.push(["guard", inputs]);
        return true;
      },
      handler: ({ inputs }) => {
        stages.push(["handler", inputs]);
        if (inputs === "bad!") return Number.NaN;
        if (inputs === "explode!") return 13;
        return inputs.length;
      },
    }),
    tool<Seed & McpProgressLocals>()({
      name: "defaults",
      description: "Fill in a default message.",
      inputSchema: z.object({}),
      outputSchema: z.object({ message: z.string().default("hello") }),
      handler: () => ({ internal: "discard" }) as unknown as { message: string },
    }),
  ], [], {
    decorateInvoke: async (name, invoke, rawInputs, base, tasks) => {
      if (name !== "constructor") return invoke(rawInputs, base, tasks);
      stages.push(["hook", rawInputs]);
      const outcome = await invoke(rawInputs, base, tasks);
      assert.equal(outcome.stdout, "captured schema output\n");
      stages.push(["outcome", outcome.kind]);
      return outcome;
    },
  });
  try {
    peer.write(1, "tools/list");
    const listing = (await peer.next()).result.tools;
    assert.equal(listing[0].name, "constructor");
    assert.equal(listing[0].inputSchema.properties.input.type, "string");
    assert.equal(listing[0].outputSchema.properties.result.type, "number");

    peer.write(2, "tools/call", { name: "constructor", arguments: { input: "ok" } });
    assert.deepEqual((await peer.next()).result.structuredContent, { result: 3 });
    assert.deepEqual(stages, [["hook", "ok"], ["transform", "ok"], ["guard", "ok!"], ["handler", "ok!"], ["outcome", "ok"]]);

    peer.write(3, "tools/call", { name: "constructor", arguments: { input: "bad" } });
    assert.deepEqual((await peer.next()).result.structuredContent.error, {
      code: "INVALID_OUTPUT",
      message: "Invalid tool structured content",
    });
    assert.deepEqual(stages.slice(5), [["hook", "bad"], ["transform", "bad"], ["guard", "bad!"], ["handler", "bad!"], ["outcome", "error"]]);

    peer.write(4, "tools/call", { name: "constructor", arguments: { input: "explode" } });
    const failed = (await peer.next()).result;
    assert.equal(failed.structuredContent.error.code, "INVALID_OUTPUT");
    assert.doesNotMatch(JSON.stringify(failed), /private output refinement details/);

    peer.write(5, "tools/call", { name: "defaults", arguments: {} });
    const normalized = (await peer.next()).result;
    assert.deepEqual(normalized.structuredContent, { message: "hello" });
    assert.deepEqual(normalized.content, [{ type: "text", text: '{"message":"hello"}' }]);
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

test("resource templates read live text and fixed resource addresses take precedence", { timeout: 5000 }, async () => {
  const fixedUri = "project://workspace/overview/guide";
  const docsUri = "project://workspace/docs/guide";
  const calls: unknown[] = [];
  let docsText = "First draft";
  const peer = openWire([], [
    { uri: fixedUri, name: "Overview", read: async () => "Fixed overview" },
    {
      uri: "project://workspace/:projectId/guide",
      name: "Project guide",
      mimeType: "text/markdown",
      /** Captures the matched ID with its fresh request locals and returns the current text. */
      async read({ uri, params, locals }) {
        await Promise.resolve();
        calls.push([uri, params.projectId, locals.request]);
        return docsText;
      },
    },
  ]);
  try {
    peer.write(1, "resources/list");
    assert.deepEqual((await peer.next()).result.resources, [{ uri: fixedUri, name: "Overview" }]);
    peer.write(2, "resources/templates/list");
    assert.deepEqual((await peer.next()).result.resourceTemplates, [{
      uriTemplate: "project://workspace/{projectId}/guide", name: "Project guide", mimeType: "text/markdown",
    }]);
    peer.write(3, "resources/read", { uri: docsUri });
    assert.deepEqual((await peer.next()).result.contents, [
      { uri: docsUri, text: "First draft", mimeType: "text/markdown" },
    ]);
    docsText = "Updated draft";
    peer.write(4, "tools/call", { name: "mcp_resource_read", arguments: { uri: docsUri } });
    assert.deepEqual((await peer.next()).result.structuredContent, {
      uri: docsUri, text: "Updated draft", mimeType: "text/markdown",
    });
    peer.write(5, "resources/read", { uri: fixedUri });
    assert.deepEqual((await peer.next()).result.contents, [{ uri: fixedUri, text: "Fixed overview" }]);
    peer.write(6, "resources/read", { uri: "project://workspace/docs/notes" });
    assert.equal((await peer.next()).error.code, -32602);
    assert.deepEqual(calls, [[docsUri, "docs", 3], [docsUri, "docs", 4]]);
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
