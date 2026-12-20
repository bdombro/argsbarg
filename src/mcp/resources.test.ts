/*
Checks MCP resource declaration validation and the boundaries of path matching.
Exercises invalid callback results through the same generated reader used by MCP.
*/

import assert from "node:assert/strict";
import { test } from "node:test";
import { createMcpRegistry, MCP_RESOURCE_READ } from "./registry.ts";
import { createMcpResources, type McpResource } from "./resources.ts";

/** A valid resource declaration shared by tests that only change the address or reader. */
const guide: McpResource = {
  name: "Project guide",
  uri: "project://workspace/:projectId/guide",
  /** Returns a valid asynchronous resource body. */
  read: async () => "Guide text",
};

test("matches complete URI path segments and decodes each capture once", () => {
  const resources = createMcpResources([
    { ...guide, uri: "project://workspace:123/docs/:projectId/:section?view=full#current" },
    { ...guide, uri: "project://workspace/brief/:projectId" },
  ]);
  const uri = "project://workspace:123/docs/two%20words/%252F?view=full#current";
  const match = resources.lookup(uri);
  assert.equal(match?.uri, uri);
  assert.deepEqual({ ...match?.params }, { projectId: "two words", section: "%2F" });
  for (const outside of [
    "project://elsewhere:123/docs/two%20words/intro?view=full#current",
    "project://workspace:123/docs/two%20words/intro?view=full",
    "project://workspace:123/docs/two%20words/intro?view=full#old",
    "project://workspace:123/docs/two%20words/?view=full#current",
    "project://workspace:123/docs/two/words/intro?view=full#current",
    "project://workspace:123/docs/other/../docs/intro?view=full#current",
    "project://workspace:123/docs/%GG/intro?view=full#current",
    "project://workspace/brief/docs?view=full",
    "project://workspace/brief/docs#current",
  ]) {
    assert.equal(resources.lookup(outside), undefined, outside);
  }
});

test("rejects malformed, repeated, and equivalent path parameter declarations", () => {
  for (const uri of ["project://workspace/:/guide", "project://workspace/:one/:one", "project://workspace/:one/{other}"]) {
    assert.throws(() => createMcpResources([{ ...guide, uri }]), /MCP resource/);
  }
  assert.throws(
    () => createMcpResources([guide, { ...guide, uri: "project://workspace/:differentName/guide" }]),
    /Duplicate MCP resource template path/,
  );
});

test("rejects a legacy text declaration even if it supplies a reader", () => {
  const legacy = { ...guide, text: "Old guide text" };
  assert.throws(() => createMcpResources([legacy]), /Replace text with read/);
});

test("rejects non-Promise and non-string reader results", async () => {
  for (const [read, message] of [
    [() => "Synchronous text", "MCP resource read must return a Promise<string>"],
    [async () => ({ text: "Structured text" }), "MCP resource read must resolve to a string"],
  ] as const) {
    const resources = createMcpResources([{ ...guide, read: read as unknown as McpResource["read"] }]);
    const reader = createMcpRegistry([], { resources }).lookup(MCP_RESOURCE_READ);
    assert.ok(reader);
    const outcome = await reader.invoke({ uri: "project://workspace/docs/guide" }, {
      source: "local",
      surface: "mcp",
      locals: {},
      signal: new AbortController().signal,
      env: { get: () => undefined },
    });
    assert.equal(outcome.kind, "error");
    assert.ok(outcome.error instanceof TypeError);
    assert.equal(outcome.error.message, message);
  }
});
