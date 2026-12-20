# example-cli

Argsbarg npm CLI template with flag-based commands, a REST API, JSON-RPC methods, and an MCP stdio server.

## Installation

Requires Node 22.18.0 or later.

Once the package is published to npm, try it without installing.

```bash
npx example-cli --help
```

Or install it globally.

```bash
npm install -g example-cli
```

For shell completions, see `example-cli completion zsh --help`. Bash and fish are also supported.

## Commands

- `example-cli echo` — Echo text back to stdout or inspect flags.
- `example-cli status` — Show application version with optional `--json`.

### Built-in commands

- `example-cli completion` — Print shell tab-completion scripts (bash, zsh, fish).
- `example-cli serve` — Start the REST and JSON-RPC HTTP mounts.
- `example-cli serve http` — Start only the REST HTTP mount.
- `example-cli serve rpc` — Start only the JSON-RPC HTTP mount.
- `example-cli serve mcp --stdio` — Start the MCP stdio server.
- `example-cli version` — Display version information.

## Usage

```bash
example-cli echo --message "Hello, world!"
example-cli status --json
example-cli serve
example-cli serve mcp --stdio
```

## MCP and agent skills

Configure a client using MCP `2026-07-28` to launch the installed CLI over stdio.

```json
{ "command": "example-cli", "args": ["serve", "mcp", "--stdio"] }
```

For a published npm package, you can use `npx` as the command with `["-y", "example-cli", "serve", "mcp", "--stdio"]` as the arguments.

Copy the [example agent skill](skills/example-cli/SKILL.md) into your agent's skill directory for CLI usage guidance.


## Development

Development requires Node 22.18.0 or later and [just](https://just.systems).

```bash
just setup             # npm install
just test              # Biome, tsc, node --test
just run --help        # from source
just build             # tsc → dist/
just release patch --dry-run
```
