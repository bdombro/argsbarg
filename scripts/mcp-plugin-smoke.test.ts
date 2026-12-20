/*
Proves the packed Argsbarg candidate through the shipped stdio plugin and a
separate minimal HTTP app using a pinned modern MCP client.
*/

import { Client, StreamableHTTPClientTransport } from "@modelcontextprotocol/client";
import { getDefaultEnvironment, StdioClientTransport } from "@modelcontextprotocol/client/stdio";
import assert from "node:assert/strict";
import { execFile, spawn } from "node:child_process";
import { once } from "node:events";
import { copyFile, cp, mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { basename, delimiter, dirname, isAbsolute, join, relative, resolve } from "node:path";
import { test } from "node:test";
import { setTimeout as delay } from "node:timers/promises";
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

test("the packed package serves separate stdio and HTTP apps over modern MCP", { timeout: 120_000 }, async (t) => {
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
    assert.ok(packed.files.some(({ path }: { path: string }) => path === "vendor/mcp-sdk/server/dist/index.mjs"));
    assert.ok(packed.files.every(({ path }: { path: string }) => !path.startsWith(".agents/")));

    const examplePath = "package/examples/agent-plugin";
    const sdkClientPath = "package/vendor/mcp-sdk/modelcontextprotocol-client-2.6.0.tgz";
    await run("tar", ["-xzf", tarball, "-C", scratch, examplePath, sdkClientPath], { cwd, signal: t.signal });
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
    manifest.devDependencies["@modelcontextprotocol/client"] = `file:${join(scratch, sdkClientPath)}`;
    await writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
    await run("npm", ["install", "--no-audit", "--no-fund"], { cwd: plugin, signal: t.signal });
    const { stdout: graph } = await run("npm", ["ls", "argsbarg", "@modelcontextprotocol/core", "@modelcontextprotocol/client", "zod"], {
      cwd: plugin, signal: t.signal,
    });
    // esbuild can embed package metadata. Keep the temporary install URI out of the shipped bundle.
    await writeFile(manifestPath, sourceManifest);
    await run("just", ["build"], { cwd: plugin, signal: t.signal });
    const { stdout: version } = await run(node, ["--version"], { cwd, env, signal: t.signal });
    const compiledCli = join(plugin, "node_modules", "argsbarg", "dist", "cli-tool", "main.js");
    const installedApp = join(plugin, "node_modules", "argsbarg");
    const consumerRequire = createRequire(manifestPath);
    const sdkRequire = createRequire(join(installedApp, "vendor", "mcp-sdk", "server", "package.json"));
    assert.equal(sdkRequire.resolve("zod"), consumerRequire.resolve("zod"));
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

    await t.test("the same package serves a separate HTTP-only app", async (httpTest) => {
      const fixture = join(plugin, "http-smoke.mjs");
      await writeFile(fixture, `
        import { argsbarg, prompt, tool } from "argsbarg";
        import { z } from "zod";
        let promptRuns = 0;
        await argsbarg({
          commands: [],
          key: "http-smoke",
          description: "Packed HTTP smoke",
          version: "1.0.0",
          mcp: {
            transport: "http",
            tools: [tool()({
              name: "echo",
              description: "Echo a message",
              inputSchema: z.strictObject({ message: z.string() }),
              handler: ({ inputs }) => inputs.message,
            })],
            prompts: [prompt()({
              name: "review_project",
              description: "Start a project review.",
              inputSchema: z.object({ project: z.string().min(1) }),
              handler: ({ inputs }) => {
                promptRuns++;
                return {
                  messages: [{
                    role: "user",
                    content: { type: "text", text: "Review " + inputs.project + " (run " + promptRuns + ")." },
                  }],
                };
              },
            })],
            resources: [
              { uri: "http-smoke://guide", name: "Guide", read: async () => "Call echo." },
              {
                uri: "http-smoke://projects/:project/guide",
                name: "Project guide",
                read: async ({ params }) => "Guide for " + params.project + ".",
              },
            ],
          },
        }).run();
      `);
      const probe = createServer().listen(0, "127.0.0.1");
      await once(probe, "listening");
      const address = probe.address();
      assert.ok(address && typeof address !== "string");
      await new Promise<void>((done, fail) => probe.close((error) => error ? fail(error) : done()));
      const child = spawn(node, [fixture, "serve", "mcp", "--host", "127.0.0.1", "--port", String(address.port)], {
        cwd, env, stdio: ["ignore", "ignore", "pipe"],
      });
      let diagnostics = "";
      child.stderr.on("data", (chunk: Buffer) => { diagnostics += chunk.toString("utf8"); });
      const closed = once(child, "close");
      const url = new URL(`http://127.0.0.1:${address.port}/mcp`);
      const httpClient = new Client({ name: "packed-http-smoke", version: "1.0.0" }, {
        versionNegotiation: { mode: { pin: revision } },
      });
      const signal = AbortSignal.any([httpTest.signal, AbortSignal.timeout(10_000)]);
      try {
        while (true) {
          assert.equal(child.exitCode, null, diagnostics);
          const ready = await fetch(new URL("/health/readiness", url), { signal })
            .then(async (response) => {
              await response.body?.cancel();
              return response.ok;
            }, () => false);
          if (ready) break;
          await delay(25, undefined, { signal });
        }
        await httpClient.connect(new StreamableHTTPClientTransport(url), { signal });
        assert.ok((await httpClient.listTools()).tools.some(({ name }) => name === "echo"));
        assert.deepEqual(
          (await httpClient.callTool({ name: "echo", arguments: { message: "through HTTP" } })).content,
          [{ type: "text", text: "through HTTP" }],
        );
        assert.deepEqual(
          (await httpClient.readResource({ uri: "http-smoke://guide" })).contents,
          [{ uri: "http-smoke://guide", text: "Call echo." }],
        );
        assert.deepEqual((await httpClient.listResources()).resources.map(({ uri }) => uri), ["http-smoke://guide"]);
        assert.deepEqual((await httpClient.listResourceTemplates()).resourceTemplates.map(({ uriTemplate }) => uriTemplate), [
          "http-smoke://projects/{project}/guide",
        ]);
        assert.deepEqual(
          (await httpClient.readResource({ uri: "http-smoke://projects/docs/guide" })).contents,
          [{ uri: "http-smoke://projects/docs/guide", text: "Guide for docs." }],
        );

        assert.ok(httpClient.getServerCapabilities()?.prompts);
        const { prompts } = await httpClient.listPrompts();
        assert.equal(prompts[0]?.name, "review_project");
        assert.equal(prompts[0]?.description, "Start a project review.");
        assert.deepEqual(prompts[0]?.arguments, [{ name: "project", required: true }]);
        await assert.rejects(httpClient.getPrompt({ name: "review_project" }));
        await assert.rejects(httpClient.getPrompt({ name: "review_project", arguments: { project: "" } }));
        assert.deepEqual(
          (await httpClient.getPrompt({ name: "review_project", arguments: { project: "docs" } })).messages,
          [{ role: "user", content: { type: "text", text: "Review docs (run 1)." } }],
        );
      } finally {
        child.kill("SIGTERM");
        await httpClient.close();
        await closed;
      }
    });
    await t.test("the packed SDK delivers task push and graceful shutdown", async (pushTest) => {
      const smokePath = join(plugin, "mcp-task-push-smoke.test.ts");
      await copyFile(join(root, "scripts", basename(smokePath)), smokePath);
      const fixtureName = "mcp-task-push-smoke-fixture.ts";
      await copyFile(join(root, "scripts", fixtureName), join(plugin, fixtureName));
      await run(node, ["--test", smokePath], {
        cwd,
        env: {
          ...env,
          ARGSBARG_TASK_PUSH_SMOKE_ENTRY: join(installedApp, "dist", "index.js"),
        },
        signal: pushTest.signal,
      });
    });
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
