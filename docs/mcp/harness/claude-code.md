# Claude Code

Pass the Argsbarg app executable and its stdio arguments after `--` in the [Claude Code MCP command](https://code.claude.com/docs/en/mcp#option-3-add-a-local-stdio-server).

```bash
claude mcp add --transport stdio myapp -- myapp serve mcp --stdio
```

The [example plugin manifest](../../../examples/agent-plugin/.claude-plugin/plugin.json) passes the same arguments to a bundled executable.
