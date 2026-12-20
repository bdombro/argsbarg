/*
Proves the packed Argsbarg candidate by installing and launching the shipped
agent-plugin example outside its checkout with a pinned modern MCP client.
*/

import { Client } from "@modelcontextprotocol/client";
import { getDefaultEnvironment, StdioClientTransport } from "@modelcontextprotocol/client/stdio";
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { copyFile, cp, mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, delimiter, dirname, isAbsolute, join, relative, resolve } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";

/** Command runner that reports failed child diagnostics through node:test. */
const run = promisify(execFile);

/** Root containing the compiled package and template. */
const root = fileURLToPath(new URL("../", import.meta.url));

/** Modern protocol revision accepted by the P1 server. */
const revision = "2026-07-28";

/** Bundled example guide read through both standard and tool-only clients. */
const guideUri = "agent-plugin://guide";

/** Resolves the build output path and launch args from a shipped manifest. */
async function launchFromManifest(
  /** Scratch plugin directory containing both shipped manifests. */
  plugin: string,
  /** A manifest's path from the plugin directory. */
  manifestPath: string,
  /** Expected plugin-root placeholder in that manifest. */
  placeholder: string,
): Promise<{ command: string; args: string[] }> {
  const manifest = JSON.parse(await readFile(join(plugin, manifestPath), "utf8"));
  const launch = manifest.mcpServers["example-agent-plugin"];
  assert.ok(launch.command.startsWith(`${placeholder}/`));
  assert.deepEqual(launch.args, ["serve", "mcp", "--stdio"]);
  return { command: join(plugin, launch.command.slice(placeholder.length + 1)), args: launch.args };
}

test("packed agent-plugin launches outside its checkout over modern MCP", { timeout: 120_000 }, async (t) => {
  const scratch = await mkdtemp(join(tmpdir(), "argsbarg-plugin-smoke-"));
  const plugin = join(scratch, "plugin");
  const cwd = join(scratch, "client");
  const node = process.env.ARGSBARG_SMOKE_NODE ?? process.execPath;
  const env = {
    ...getDefaultEnvironment(),
    PATH: [dirname(node), process.env.PATH ?? ""].join(delimiter),
  };
  try {
    await mkdir(cwd);
    const { stdout } = await run("npm", ["pack", "--json", "--pack-destination", scratch], {
      cwd: root, signal: t.signal,
    });
    const [packed] = JSON.parse(stdout);
    const tarball = join(scratch, packed.filename);
    assert.ok(packed.files.some(({ path }: { path: string }) => path === "dist/index.js"));
    assert.ok(packed.files.some(({ path }: { path: string }) =>
      path === "examples/agent-plugin/dist/example-agent-plugin.mjs"),
    );
    assert.ok(packed.files.every(({ path }: { path: string }) => !path.startsWith(".agents/")));

    const examplePath = "package/examples/agent-plugin";
    await run("tar", ["-xzf", tarball, "-C", scratch, examplePath], { cwd, signal: t.signal });
    const template = join(scratch, examplePath);
    await cp(template, plugin, {
      recursive: true,
      filter: (source) =>
        !["node_modules", "dist", "package-lock.json"].includes(relative(template, source)),
    });
    const manifestPath = join(plugin, "package.json");
    const sourceManifest = await readFile(manifestPath, "utf8");
    const manifest = JSON.parse(sourceManifest);
    manifest.devDependencies.argsbarg = `file:${tarball}`;
    await writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
    await run("npm", ["install", "--no-audit", "--no-fund"], { cwd: plugin, signal: t.signal });
    const { stdout: graph } = await run("npm", ["ls", "argsbarg", "@modelcontextprotocol/server", "zod"], {
      cwd: plugin, signal: t.signal,
    });
    // esbuild can embed package metadata. Keep the temporary install URI out of the shipped bundle.
    await writeFile(manifestPath, sourceManifest);
    await run("just", ["build"], { cwd: plugin, signal: t.signal });
    const { stdout: version } = await run(node, ["--version"], { cwd, env, signal: t.signal });
    const compiledCli = join(plugin, "node_modules", "argsbarg", "dist", "cli-tool", "main.js");
    const { stdout: help } = await run(node, [compiledCli, "--help"], { cwd, env, signal: t.signal });
    assert.match(help, /argsbarg/i);

    const launch = await launchFromManifest(plugin, ".cursor-plugin/plugin.json", "${CURSOR_PLUGIN_ROOT}");
    const claude = await launchFromManifest(plugin, ".claude-plugin/plugin.json", "${CLAUDE_PLUGIN_ROOT}");
    assert.deepEqual(claude, launch);
    const bundle = launch.command;
    const { stdout: cli } = await run(bundle, ["render-json", '{"message":"from a script"}'], {
      cwd, env, signal: t.signal,
    });
    assert.deepEqual(JSON.parse(cli), { message: "from a script" });
    await assert.rejects(run(bundle, ["render-json", '{"message":false}'], { cwd, env, signal: t.signal }), {
      code: 1,
    });

    const transport = new StdioClientTransport({ ...launch, cwd, env, stderr: "pipe" });
    let serverStderr = "";
    transport.stderr?.on("data", (chunk: Buffer) => { serverStderr += chunk.toString(); });
    const errors: Error[] = [];
    const client = new Client({ name: "packed-plugin-smoke", version: "1.0.0" }, {
      versionNegotiation: { mode: { pin: revision } },
    });
    client.onerror = (error) => { errors.push(error); };
    try {
      await client.connect(transport, { signal: t.signal });
      assert.equal(client.getNegotiatedProtocolVersion(), revision);
      assert.match(client.getInstructions() ?? "", /agent-plugin:\/\/guide/);
      assert.equal(client.getServerCapabilities()?.extensions?.["io.modelcontextprotocol/tasks"], undefined);
      const { tools } = await client.listTools();
      assert.ok(tools.find(({ name }) => name === "echo")?.description?.includes(guideUri));
      assert.ok(tools.some(({ name }) => name === "mcp_resource_read"));
      assert.ok(tools.every(({ name }) => name !== "taskProbe" && name !== "render-json"));
      const echo = await client.callTool({ name: "echo", arguments: { message: "through the wire" } });
      assert.deepEqual(echo.content, [{ type: "text", text: "through the wire" }]);

      const catalog = await client.listResources();
      assert.deepEqual(catalog.resources.map(({ uri }) => uri), [guideUri]);
      const native = await client.readResource({ uri: guideUri });
      const fallback = await client.callTool({ name: "mcp_resource_read", arguments: { uri: guideUri } });
      assert.deepEqual(native.contents, [fallback.structuredContent]);
      const unknown = await client.callTool({
        name: "mcp_resource_read", arguments: { uri: "file:///missing-unregistered-guide" },
      });
      assert.equal(unknown.isError, true);
      await assert.rejects(client.readResource({ uri: "file:///missing-unregistered-guide" }));
    } finally {
      await client.close();
    }
    assert.deepEqual(errors, [], serverStderr);
    assert.equal(serverStderr, "");
    t.diagnostic(`Packed ${packed.integrity}; tested with ${version.trim()}\n${graph.trim()}`);

    const bundleOut = process.env.ARGSBARG_P1_BUNDLE_OUT;
    if (bundleOut !== undefined) {
      assert.ok(isAbsolute(bundleOut) && basename(bundleOut) === basename(bundle));
      await copyFile(bundle, resolve(bundleOut));
    } else {
      const shippedBundle = await readFile(join(template, "dist", basename(bundle)));
      const rebuiltBundle = await readFile(bundle);
      assert.ok(shippedBundle.equals(rebuiltBundle), "The packed example bundle differs from its clean rebuild");
    }
  } finally {
    await rm(scratch, { recursive: true, force: true });
  }
});
