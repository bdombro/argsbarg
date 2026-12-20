# OpenCode

In OpenCode V2, add the app under `mcp.servers` in `opencode.json`. See the [OpenCode MCP configuration reference](https://opencode.ai/docs/mcp-servers).

```json
{
  "mcp": {
    "servers": {
      "myapp": {
        "type": "local",
        "command": ["myapp", "serve", "mcp", "--stdio"]
      }
    }
  }
}
```
