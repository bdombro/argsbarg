# P1 verification

P1 is locally verified on `v10`. The shipped example bundle was regenerated from the packed template and matched a second clean rebuild byte for byte. The two installed-consumer runs used the same Argsbarg tarball.

- Packed integrity `sha512-oV+4CXmoSVoe2yra+BcMFtw37YzsY+jS3v3UM1xr+jSBd3X1AzqFk7CYecEm7vO8F5UsZT6jUpXdGQvw5e4Kug==`.
- SDK server, core and test client 2.6.0. Zod 4.6.7. The root and Homebrew lockfiles resolve the patched Zod version within their existing declared range. The production dependency audit reported zero advisories.
- 374 framework tests and 34 example tests passed. All four scaffold checks, lint, typechecking, the build and the package file inspection passed.
- Node 22.18.0 and 26.13.1 launched the compiled CLI and the bundled agent-plugin example from an unrelated directory. The pinned client observed `2026-07-28` negotiation, server instructions, the declared tools, one typed tool call, native resource listing and reading, and matching guide text through the fallback. An unknown URI failed on both read paths.
- The in-memory SDK stdio tests covered modern and legacy opening behavior, rich image content, guarded guide reads, duplicate names and URIs, invalid input, progress, overlapping cancellation, EOF and broken output. Standalone surface, local mirror, and retained HTTP regression tests passed.
- P1 chooses modern-only SDK stdio. SDK Streamable HTTP and modern Tasks remain P2 work. The eight plugin migrations and live Toolway interoperability remain separate.

The [run state](implementation/state.yaml) records the exact verification commands. The [coverage inventory](../../../../plans/argsbarg-v10/sdk-capabilities.md) retains the broader SDK variants for later verification.
