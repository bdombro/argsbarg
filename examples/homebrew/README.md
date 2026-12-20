# example-homebrew

Argsbarg Homebrew CLI template (Bun-compiled binary, formula, tap).

`bun build --compile` produces one binary. The formula installs it with shell completions, and `scripts/release.ts` publishes it to GitHub Releases.

## Installation

```bash
brew tap bdombro/bun-argsbarg git@github.com:bdombro/bun-argsbarg.git
brew install example-homebrew
```

Homebrew installs shell completions (`generate_completions_from_executable`). Upgrade with `brew upgrade example-homebrew`.

## Commands

- `example-homebrew echo` — Echo text back to stdout or inspect flags.
- `example-homebrew status` — Show application version with optional `--json`.
- `example-homebrew serve` — Start the REST and JSON-RPC HTTP mounts.
- `example-homebrew serve mcp --stdio` — Start the MCP stdio server. Use these launch arguments when configuring a client that speaks MCP `2026-07-28`.

## Development

Development requires [Homebrew](https://brew.sh), [just](https://just.systems), and [Bun](https://bun.sh) 1.3 or later.

```bash
brew install just bun
just setup
just test
just install-local   # build, stage a dev formula, brew install
```

`just release <major|minor|patch>` bumps the version, compiles, uploads the release zip, and updates `Formula/example-homebrew.rb`. It asks for confirmation. Use `--dry-run` to print the plan without changing anything.

The formula class, homepage, and tap come from `src/create-identity.ts` (`key`, `releaseRepo`) via `scripts/formula-shared.ts`; edit them there. See [docs/distribution.md](docs/distribution.md) for public vs private taps, local testing, and the release steps.
