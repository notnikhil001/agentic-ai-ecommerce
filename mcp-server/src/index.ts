import 'dotenv/config';
import express, { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import { z } from 'zod';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';

const PORT = Number(process.env.MCP_PORT) || Number(process.env.PORT) || 4100;
const BACKEND_URL = (process.env.MCP_BACKEND_URL || 'http://localhost:4000').replace(/\/$/, '');

const app = express();
app.use(cors());
app.use(express.json());

function extractApiKey(req: Request): string | null {
  const headerKey = req.headers['x-api-key'];
  if (typeof headerKey === 'string' && headerKey.trim()) {
    return headerKey.trim();
  }
  const auth = req.headers.authorization;
  if (typeof auth === 'string' && auth.startsWith('Bearer ')) {
    return auth.slice(7).trim();
  }
  return null;
}

// Authentication middleware for all /mcp requests
function requireMcpAuth(req: Request, res: Response, next: NextFunction): void {
  const apiKey = extractApiKey(req);
  if (!apiKey) {
    res.status(401).json({
      jsonrpc: '2.0',
      error: {
        code: -32001,
        message: 'Unauthorized: Provide your Agent API key via x-api-key or Authorization: Bearer <key>.',
      },
      id: null,
    });
    return;
  }
  (req as Request & { agentApiKey: string }).agentApiKey = apiKey;
  next();
}

async function callBackendAgentApi(
  apiKey: string,
  path: string,
  options: { method?: string; body?: unknown } = {}
): Promise<unknown> {
  const res = await fetch(`${BACKEND_URL}/api/agent${path}`, {
    method: options.method || 'GET',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': apiKey,
    },
    body: options.body ? JSON.stringify(options.body) : undefined,
  });

  const data = (await res.json()) as { success?: boolean; error?: string };
  if (!res.ok) {
    throw new Error(data.error || `Backend API returned HTTP ${res.status}`);
  }
  return data;
}

function registerTool(
  server: McpServer,
  name: string,
  description: string,
  schema: Record<string, z.ZodTypeAny>,
  handler: (args: Record<string, any>) => Promise<{
    isError?: boolean;
    content: Array<{ type: 'text'; text: string }>;
  }>
) {
  // Cast avoids TypeScript TS2589/OOM on deep @modelcontextprotocol/sdk ZodRawShape inference
  (server as unknown as {
    tool: (
      n: string,
      d: string,
      s: Record<string, z.ZodTypeAny>,
      h: typeof handler
    ) => void;
  }).tool(name, description, schema, handler);
}

function createMcpServerForKey(apiKey: string): McpServer {
  const server = new McpServer({
    name: 'veloce-ecommerce-mcp',
    version: '1.0.0',
  });

  // 1. get_products
  registerTool(
    server,
    'get_products',
    'List products from the e-commerce catalog with optional search, category, and pagination.',
    {
      search: z.string().optional().describe('Search term for product name, SKU, or category'),
      category: z.string().optional().describe('Filter by category (e.g. Footwear, Apparel)'),
      page: z.number().int().min(1).optional().describe('Page number (default 1)'),
      limit: z.number().int().min(1).max(100).optional().describe('Items per page (default 25)'),
    },
    async ({ search, category, page, limit }) => {
      try {
        const params = new URLSearchParams();
        if (search) params.set('search', String(search));
        if (category) params.set('category', String(category));
        if (page) params.set('page', String(page));
        if (limit) params.set('limit', String(limit));
        const qs = params.toString() ? `?${params.toString()}` : '';
        const result = await callBackendAgentApi(apiKey, `/products${qs}`);
        return { content: [{ type: 'text', text: JSON.stringify(result, null, 2) }] };
      } catch (err) {
        return {
          isError: true,
          content: [{ type: 'text', text: err instanceof Error ? err.message : 'Failed to fetch products' }],
        };
      }
    }
  );

  // 2. get_product_by_sku
  registerTool(
    server,
    'get_product_by_sku',
    'Fetch full details for a single product by its SKU code.',
    {
      sku: z.string().min(1).describe('Product SKU, e.g. VEL-FTW-001'),
    },
    async ({ sku }) => {
      try {
        const result = await callBackendAgentApi(
          apiKey,
          `/products/sku/${encodeURIComponent(String(sku).trim().toUpperCase())}`
        );
        return { content: [{ type: 'text', text: JSON.stringify(result, null, 2) }] };
      } catch (err) {
        return {
          isError: true,
          content: [{ type: 'text', text: err instanceof Error ? err.message : 'Product lookup failed' }],
        };
      }
    }
  );

  // 3. check_inventory
  registerTool(
    server,
    'check_inventory',
    'Check current inventory levels across all products or a specific product ID.',
    {
      productId: z.string().optional().describe('Optional product ID to inspect movement history'),
    },
    async ({ productId }) => {
      try {
        const path = productId ? `/inventory/${encodeURIComponent(String(productId))}` : '/inventory';
        const result = await callBackendAgentApi(apiKey, path);
        return { content: [{ type: 'text', text: JSON.stringify(result, null, 2) }] };
      } catch (err) {
        return {
          isError: true,
          content: [{ type: 'text', text: err instanceof Error ? err.message : 'Inventory check failed' }],
        };
      }
    }
  );

  // 4. get_low_stock_products
  registerTool(
    server,
    'get_low_stock_products',
    'Get products that are low on stock or out of stock.',
    {
      threshold: z.number().int().min(0).optional().describe('Optional custom stock threshold'),
    },
    async ({ threshold }) => {
      try {
        const qs = threshold !== undefined ? `?threshold=${threshold}` : '';
        const result = await callBackendAgentApi(apiKey, `/inventory/low-stock${qs}`);
        return { content: [{ type: 'text', text: JSON.stringify(result, null, 2) }] };
      } catch (err) {
        return {
          isError: true,
          content: [{ type: 'text', text: err instanceof Error ? err.message : 'Low-stock query failed' }],
        };
      }
    }
  );

  // 5. update_inventory
  registerTool(
    server,
    'update_inventory',
    'Add, reduce, or set stock quantity for a product by SKU or productId (requires inventory:write permission).',
    {
      sku: z.string().optional().describe('Product SKU (e.g. VEL-FTW-001)'),
      productId: z.string().optional().describe('Product ID'),
      type: z.enum(['ADD', 'REDUCE', 'SET']).describe('Adjustment type'),
      quantity: z.number().int().min(0).describe('Quantity to add, reduce, or set'),
      reason: z.string().optional().describe('Reason for stock adjustment'),
    },
    async (args) => {
      try {
        const result = await callBackendAgentApi(apiKey, '/inventory/adjust', {
          method: 'POST',
          body: args,
        });
        return { content: [{ type: 'text', text: JSON.stringify(result, null, 2) }] };
      } catch (err) {
        return {
          isError: true,
          content: [{ type: 'text', text: err instanceof Error ? err.message : 'Inventory update failed' }],
        };
      }
    }
  );

  // 6. create_product
  registerTool(
    server,
    'create_product',
    'Create a new product in the catalog (requires products:write permission).',
    {
      name: z.string().min(2).describe('Product name'),
      sku: z.string().min(2).describe('Unique SKU'),
      category: z.string().min(1).describe('Product category'),
      price: z.number().positive().describe('Selling price'),
      availableQuantity: z.number().int().min(0).optional().describe('Initial stock quantity'),
      brand: z.string().optional().describe('Brand name'),
      description: z.string().optional().describe('Product description'),
    },
    async (args) => {
      try {
        const result = await callBackendAgentApi(apiKey, '/products', {
          method: 'POST',
          body: args,
        });
        return { content: [{ type: 'text', text: JSON.stringify(result, null, 2) }] };
      } catch (err) {
        return {
          isError: true,
          content: [{ type: 'text', text: err instanceof Error ? err.message : 'Create product failed' }],
        };
      }
    }
  );

  // 7. get_sales_report
  registerTool(
    server,
    'get_sales_report',
    'Get aggregated sales report (total orders, units sold, and revenue) for a given number of days.',
    {
      days: z.number().int().min(1).max(365).optional().describe('Lookback window in days (default 30)'),
    },
    async ({ days }) => {
      try {
        const qs = days ? `?days=${days}` : '';
        const result = await callBackendAgentApi(apiKey, `/sales/report${qs}`);
        return { content: [{ type: 'text', text: JSON.stringify(result, null, 2) }] };
      } catch (err) {
        return {
          isError: true,
          content: [{ type: 'text', text: err instanceof Error ? err.message : 'Sales report failed' }],
        };
      }
    }
  );

  // 8. get_top_selling_products
  registerTool(
    server,
    'get_top_selling_products',
    'Get the top-selling products ranked by revenue.',
    {
      limit: z.number().int().min(1).max(20).optional().describe('Number of products to return (default 5)'),
    },
    async ({ limit }) => {
      try {
        const qs = limit ? `?limit=${limit}` : '';
        const result = await callBackendAgentApi(apiKey, `/sales/top-products${qs}`);
        return { content: [{ type: 'text', text: JSON.stringify(result, null, 2) }] };
      } catch (err) {
        return {
          isError: true,
          content: [{ type: 'text', text: err instanceof Error ? err.message : 'Top products query failed' }],
        };
      }
    }
  );

  return server;
}

app.get('/health', (_req, res) => {
  res.json({
    success: true,
    service: 'veloce-mcp-server',
    transport: 'streamable-http',
    endpoint: '/mcp',
    backendUrl: BACKEND_URL,
  });
});

// Streamable HTTP MCP endpoint (stateless per request for clean horizontal/serverless compatibility)
app.post('/mcp', requireMcpAuth, async (req: Request, res: Response) => {
  const apiKey = (req as Request & { agentApiKey: string }).agentApiKey;
  const server = createMcpServerForKey(apiKey);
  const transport = new StreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
  });

  res.on('close', () => {
    transport.close().catch(() => {});
    server.close().catch(() => {});
  });

  try {
    await server.connect(transport);
    await transport.handleRequest(req, res, req.body);
  } catch (err) {
    console.error('MCP request error:', err);
    if (!res.headersSent) {
      res.status(500).json({
        jsonrpc: '2.0',
        error: { code: -32603, message: 'Internal MCP server error' },
        id: null,
      });
    }
  }
});

app.get('/mcp', (_req, res) => {
  res.status(405).json({
    jsonrpc: '2.0',
    error: { code: -32000, message: 'Method not allowed. Use POST /mcp for Streamable HTTP.' },
    id: null,
  });
});

app.listen(PORT, () => {
  console.log(`Veloce MCP Server (Streamable HTTP) listening on http://localhost:${PORT}/mcp`);
});
