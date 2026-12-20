# Cursor

Add the entry to `.cursor/mcp.json` in your project. See the [MCP configuration reference](https://cursor.com/docs/context/mcp).

```json
{
  "mcpServers": {
    "myapp": {
      "type": "stdio",
      "command": "myapp",
      "args": ["serve", "mcp", "--stdio"]
    }
  }
}
```

The [example plugin manifest](../../../examples/agent-plugin/.cursor-plugin/plugin.json) passes the same arguments to a bundled executable.
