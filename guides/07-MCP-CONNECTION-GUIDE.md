# 07 — MCP Connection Guide

## What Is MCP in Simple Language?

**MCP (Model Context Protocol)** is a standard way for AI assistants (like Claude Desktop, Cursor, or custom AI agents) to discover and call tools on your server — such as checking stock, looking up SKUs, or reading sales reports — without you having to write custom glue code for each AI app.

## What Our MCP Server Does

Located in `mcp-server/`, it runs an official `@modelcontextprotocol/sdk` server over **Streamable HTTP** (`POST /mcp`) and exposes 8 tools:

1. `get_products` (`products:read`)
2. `get_product_by_sku` (`products:read`)
3. `check_inventory` (`inventory:read`)
4. `get_low_stock_products` (`inventory:read`)
5. `update_inventory` (`inventory:write`)
6. `create_product` (`products:write`)
7. `get_sales_report` (`sales:read`)
8. `get_top_selling_products` (`sales:read`)

## Step 1: Start the Backend and MCP Server Locally

Make sure both are running:
```bash
# Terminal 1
npm run dev:backend

# Terminal 2
npm run dev:mcp
```

Verify health:
```bash
curl http://localhost:4100/health
```

## Step 2: Configure `mcp.json`

Look at `mcp-server/mcp.json`:
```json
{
  "mcpServers": {
    "veloce-ecommerce": {
      "url": "http://localhost:4100/mcp",
      "headers": {
        "x-api-key": "YOUR_AGENT_API_KEY_HERE"
      }
    }
  }
}
```

Replace `YOUR_AGENT_API_KEY_HERE` with either:
- The seeded read-only demo key: `agk_demo_veloce_readonly_2026`
- Or a read/write key you created in **Agent Management** inside the Admin UI.

*(For a deployed server, replace `http://localhost:4100/mcp` with `https://your-mcp-server.onrender.com/mcp`.)*

## Step 3: Test MCP Tools Directly with `curl`

### List all 8 MCP tools (`tools/list`):
```bash
curl -X POST http://localhost:4100/mcp \
  -H "Content-Type: application/json" \
  -H "Accept: application/json, text/event-stream" \
  -H "x-api-key: agk_demo_veloce_readonly_2026" \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list","params":{}}'
```

### Call `get_low_stock_products` (`tools/call`):
```bash
curl -X POST http://localhost:4100/mcp \
  -H "Content-Type: application/json" \
  -H "Accept: application/json, text/event-stream" \
  -H "x-api-key: agk_demo_veloce_readonly_2026" \
  -d '{"jsonrpc":"2.0","id":2,"method":"tools/call","params":{"name":"get_low_stock_products","arguments":{}}}'
```

### Call `get_sales_report` (`tools/call`):
```bash
curl -X POST http://localhost:4100/mcp \
  -H "Content-Type: application/json" \
  -H "Accept: application/json, text/event-stream" \
  -H "x-api-key: agk_demo_veloce_readonly_2026" \
  -d '{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"get_sales_report","arguments":{"days":30}}}'
```
