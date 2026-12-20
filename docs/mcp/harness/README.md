# MCP client configuration

An Argsbarg app selects one MCP transport and serves protocol `2026-07-28`. For stdio, configure the client to launch the app executable. Replace `myapp` with its name on the client's PATH or its absolute path.

```sh
myapp serve mcp --stdio
```

- [Claude Code](claude-code.md)
- [GitHub Copilot CLI](copilot-cli.md)
- [Cursor](cursor.md)
- [OpenCode](opencode.md)

For an app configured for HTTP, run `myapp serve mcp` and supply the endpoint URL to the client. The default is `http://127.0.0.1:3000/mcp`. See [MCP transport and launch configuration](../../mcp.md#launch).

The examples use the hosts' documented configuration formats. Verify protocol negotiation and any capabilities you need with your host version.
