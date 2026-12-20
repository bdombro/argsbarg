/*
Packs a CLI program into an MCP Bundle (`.mcpb`) for Claude Desktop.
Expects `dist/<program.key>` as the compiled binary input.
*/

import {
  chmodSync,
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { basename, join, resolve } from "node:path";
import type { AppSpec, McpBundleConfig } from "../../core/types.ts";
import { packClaudePlugin } from "./claude.ts";
import { packCursorPlugin } from "./cursor.ts";
import { type ZipFileEntry, zipStore } from "./zip.ts";

const MANIFEST_VERSION = "0.3";
const DIST_DIR = "dist";

/** Resolved paths for `mcp bundle`. */
export interface McpBundlePaths {
  binaryPath: string;
  outPath: string;
  binaryName: string;
}

/** Default `dist/<key>` binary and `dist/<key>.mcpb` output under cwd. */
export function defaultMcpBundlePaths(program: AppSpec, cwd = process.cwd()): McpBundlePaths {
  const binaryName = program.key;
  const dist = join(cwd, DIST_DIR);
  return {
    binaryName,
    binaryPath: join(dist, binaryName),
    outPath: join(dist, `${binaryName}.mcpb`),
  };
}

/** Default author when `mcp.bundle.author` is unset. */
function defaultAuthor(bundle?: McpBundleConfig): {
  name: string;
  email?: string;
  url?: string;
} {
  return bundle?.author ?? { name: "Unknown" };
}

/** Generates MCPB `manifest.json` object from program schema and MCP tools. */
export function generateMcpManifest(program: AppSpec, binaryName: string): Record<string, unknown> {
  const bundle = program.mcp?.bundle;
  const tools = (program.mcp?.tools ?? []).map((t) => ({
    name: t.name,
    description: t.description.split("\n")[0] ?? t.description,
  }));

  const manifest: Record<string, unknown> = {
    manifest_version: MANIFEST_VERSION,
    name: program.key.replace(/[^a-zA-Z0-9]/g, "_"),
    version: program.version,
    description: program.description,
    author: defaultAuthor(bundle),
    server: {
      type: "binary",
      entry_point: binaryName,
      mcp_config: {
        command: `\${__dirname}/${binaryName}`,
        args: ["serve", "mcp", "--stdio"],
      },
    },
    tools,
    tools_generated: false,
    compatibility: {
      claude_desktop: ">=0.10.0",
      platforms: ["darwin"],
    },
  };

  const longDescription = bundle?.longDescription ?? program.description;
  if (longDescription !== program.description) {
    manifest.long_description = longDescription;
  }

  if (bundle?.icon) {
    manifest.icon = basename(bundle.icon);
  }

  return manifest;
}

export interface PackMcpBundleOpts {
  cwd?: string;
  binaryPath?: string;
  outPath?: string;
}

/**
 * Stages manifest + binary (+ optional icon) and writes a `.mcpb` ZIP.
 * Requires the compiled binary to exist.
 */
export function packMcpBundle(program: AppSpec, opts: PackMcpBundleOpts = {}): string {
  const cwd = opts.cwd ?? process.cwd();
  const defaults = defaultMcpBundlePaths(program, cwd);
  const binaryPath = resolve(cwd, opts.binaryPath ?? defaults.binaryPath);
  const outPath = resolve(cwd, opts.outPath ?? defaults.outPath);
  const binaryName = basename(binaryPath);

  if (!existsSync(binaryPath)) {
    throw new Error(`Binary not found: ${binaryPath}. Build with compile first (expected dist/${program.key}).`);
  }

  const staging = mkdtempSync(join(tmpdir(), "mcpb-"));
  try {
    const stagedBinary = join(staging, binaryName);
    cpSync(binaryPath, stagedBinary);
    chmodSync(stagedBinary, 0o755);

    const manifest = generateMcpManifest(program, binaryName);
    const files: ZipFileEntry[] = [
      {
        name: "manifest.json",
        data: Buffer.from(`${JSON.stringify(manifest, null, 2)}\n`, "utf8"),
      },
      { name: binaryName, data: readFileSync(stagedBinary), unixMode: statSync(stagedBinary).mode },
    ];

    const iconRel = program.mcp?.bundle?.icon;
    if (iconRel) {
      const iconSrc = resolve(cwd, iconRel);
      if (!existsSync(iconSrc)) {
        throw new Error(`Bundle icon not found: ${iconRel}`);
      }
      const iconName = basename(iconRel);
      files.push({ name: iconName, data: readFileSync(iconSrc) });
    }

    mkdirSync(join(outPath, ".."), { recursive: true });
    writeFileSync(outPath, zipStore(files));
    return outPath;
  } finally {
    rmSync(staging, { recursive: true, force: true });
  }
}

/** Runs `mcp bundle`: writes enabled dist artifacts; prints one path per line. */
export function runMcpBundle(
  /** CLI program schema. */
  program: AppSpec,
): void {
  const mcp = program.mcp;
  if (mcp?.transport === "http") {
    throw new Error('mcp bundle packages stdio servers. This app sets mcp.transport: "http".');
  }
  if (!mcp?.mcpd && !mcp?.claudePlugin && !mcp?.cursorPlugin) {
    throw new Error(
      "mcp bundle: enable mcp.mcpd, mcp.claudePlugin, and/or mcp.cursorPlugin on the app root.",
    );
  }

  const lines: string[] = [];
  if (mcp.mcpd) {
    lines.push(packMcpBundle(program));
  }
  if (mcp.claudePlugin) {
    lines.push(packClaudePlugin(program));
  }
  if (mcp.cursorPlugin) {
    lines.push(packCursorPlugin(program));
  }
  process.stdout.write(`${lines.join("\n")}\n`);
}
