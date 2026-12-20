/* App-level schema checks: every input and config object rejects unknown keys (z.strictObject). */

import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { schemaStrictnessWarnings } from "argsbarg";
import { app } from "./app.ts";

describe("mcpPlugin schemas", () => {
  test("input and config schemas are strict", () => {
    assert.deepEqual(schemaStrictnessWarnings(app.spec), []);
  });

  test("public MCP calls remain available without a configured token", async () => {
    const result = await app.invoke(["mcp", "call", "status"], { stdin: "{}" });

    assert.equal(result.exitCode, 0, result.stderr);
    assert.match(result.stdout, /"version":"1\.0\.0"/);
  });

  test("returns the bundled guide through the registered resource reader", async () => {
    const guide = app.spec.mcp?.resources?.[0];
    assert.ok(guide);
    assert.ok(app.spec.mcp?.instructions?.includes(guide.uri));
    assert.ok(app.spec.mcp?.tools.find(({ name }) => name === "echo")?.description.includes(guide.uri));
    const reply = await app.invoke(["mcp", "call", "mcp_resource_read"], {
      stdin: JSON.stringify({ uri: guide.uri }),
    });
    assert.equal(reply.exitCode, 0, reply.stderr);
    assert.equal(
      JSON.parse(reply.stdout).structuredContent.text,
      "Use echo to repeat one message. Use workspaces to list the saved workspaces.",
    );
  });
});
