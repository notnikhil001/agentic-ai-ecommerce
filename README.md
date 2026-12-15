# Veloce — Agentic E-Commerce Admin & Inventory Management System

A complete, production-structured **Agentic E-Commerce Admin & Inventory Management System** built for a Direct-to-Consumer (D2C) sportswear brand (**Veloce Athletics**). It combines a clean light-theme human admin dashboard with natural-language prompt execution, prompt-generated analytics dashboards, permission-scoped Agentic JSON APIs, a real TypeScript MCP Server, and a reusable brand onboarding & Shopify export workflow.

---

## 1. Project Overview

Modern D2C brands need more than static CRUD tables: operations teams need fast Excel bulk imports and natural-language commands, while external AI assistants and automation agents need secure, permission-checked JSON APIs and Model Context Protocol (MCP) tools. This project delivers all four layers on top of a single PostgreSQL source of truth.

## 2. Problem Statement

Traditional e-commerce admin panels are built solely for manual clicking:
- Bulk inventory updates via spreadsheets lack row-level validation and audit trails.
- Generating ad-hoc sales or low-stock reports requires navigating multiple screens.
- External AI agents cannot safely query or update store inventory without risking unauthenticated access or unrestricted database mutations.

## 3. Proposed Solution

1. **Human Admin & RBAC Layer:** Role-based web app (`ADMIN`, `INVENTORY_MANAGER`, `ANALYST`) backed by JWT authentication and PostgreSQL transactions.
2. **Natural-Language Prompt & Dashboard Layer:** Safe intent-processing engine (optional LLM with deterministic fallback) that executes validated CRUD, inventory, Excel, and Recharts dashboard requests without raw SQL.
3. **Agentic JSON API Layer:** Scoped `/api/agent/*` REST endpoints authenticated with SHA-256 hashed API keys and granular permissions.
4. **MCP Server Layer:** Official `@modelcontextprotocol/sdk` Streamable HTTP server exposing 8 typed tools for AI clients.
5. **Reusable Brand Setup Workflow:** Onboards any brand URL + catalog file into PostgreSQL and exports Shopify-compatible CSVs, Shopify API payloads, and agent/MCP configs.

## 4. Main Features

- **JWT Authentication & Backend RBAC** (`ADMIN`, `INVENTORY_MANAGER`, `ANALYST`)
- **Product CRUD** (search, category/status filters, sorting, pagination, details, delete confirmation)
- **Inventory Management** (stock adjustments, negative-stock prevention, low/out-of-stock alerts, movement audit log)
- **Sales & Analytics** (live Recharts visualizations, top-selling products, order recording with auto stock deduction)
- **Excel/CSV Import & Export** (`.xlsx`/`.csv` validation, preview, row-level error reporting, transactional import, `.xlsx` exports)
- **AI Assistant & Prompt-Generated Dashboards** (natural-language CRUD + confirmation + dynamic Recharts bar/line/pie charts)
- **Agent Management & Agentic JSON APIs** (one-time API key generation, SHA-256 hashing, per-route permission checks, revocation)
- **Real MCP Server** (`@modelcontextprotocol/sdk` Streamable HTTP with 8 tools)
- **Reusable Brand Setup Workflow** (brand URL metadata + catalog normalization + Shopify CSV/API export)

## 5. Technology Stack

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS, React Router, Lucide React, Recharts, Axios
- **Backend:** Node.js, Express, TypeScript, Prisma ORM, PostgreSQL, Zod, JWT (`jsonwebtoken`), `bcryptjs`, ExcelJS, Multer
- **Database:** PostgreSQL (Neon PostgreSQL recommended)
- **MCP Server:** `@modelcontextprotocol/sdk` (Streamable HTTP transport), Express, Zod
- **Deployment Targets:** Frontend on Vercel, Backend & MCP Server on Render, Database on Neon

## 6. Architecture Overview

- **Frontend (`5173`)** communicates with **Backend (`4000`)** via JWT Bearer tokens.
- **External AI Agents** call **`/api/agent/*`** on the Backend using `x-api-key`.
- **MCP Clients** connect to **MCP Server (`4100/mcp`)** over Streamable HTTP with `x-api-key`, which authenticates and proxies tool calls to `/api/agent/*`.
- **Backend** persists all state in **Neon PostgreSQL** via Prisma ORM.

See [`docs/architecture.md`](docs/architecture.md) for the full Mermaid diagram and data flow.

## 7. Complete Repository Structure

```text
veloce-agentic-ecommerce-admin/
├── frontend/                  # React + Vite + Tailwind CSS Admin UI
├── backend/                   # Express + TypeScript + Prisma API Server
│   ├── prisma/                # schema.prisma, migrations/, seed.ts
│   └── src/                   # routes/, middleware/, lib/, scripts/
├── mcp-server/                # Official TypeScript MCP SDK Server + mcp.json
├── sample-data/               # sample-inventory.xlsx/.csv, sample-sales.xlsx/.csv
├── docs/                      # architecture.md, auth-rbac.md, setup-prompt.md, demo-script.md
├── guides/                    # 01-START-HERE.md through 09-GITHUB-AND-SUBMISSION.md
├── .env.example               # Complete environment variable template (no secrets)
├── .gitignore
├── package.json               # Root convenience scripts
└── README.md
```

## 8. Live Deployed Links

*(Replace these placeholders after following [`guides/06-DEPLOYMENT-GUIDE.md`](guides/06-DEPLOYMENT-GUIDE.md).)*

- **Admin App URL (Vercel):** `https://<YOUR_VERCEL_APP>.vercel.app`
- **Backend API URL (Render):** `https://<YOUR_BACKEND_SERVICE>.onrender.com`
- **Agentic JSON Base URL:** `https://<YOUR_BACKEND_SERVICE>.onrender.com/api/agent`
- **MCP Server URL (Render):** `https://<YOUR_MCP_SERVICE>.onrender.com/mcp`

## 9. Step-by-Step Local Setup Instructions

```bash
# 1. Clone the repository
git clone <YOUR_GITHUB_REPO_URL>
cd <YOUR_REPO_FOLDER>

# 2. Install dependencies for backend, frontend, and mcp-server
npm run install:all
```

## 10. Database Setup Instructions

1. Create a free PostgreSQL database on [Neon](https://neon.tech) and copy the connection string.
2. Add it to `DATABASE_URL` in `backend/.env` (see Step 11).
3. Run Prisma generate, migrate, and seed from the project root:
   ```bash
   npm run prisma:generate
   npm run prisma:migrate
   npm run prisma:seed
   ```

## 11. Environment Variable Setup

Copy `.env.example` into each service folder (never commit `.env` files):

```bash
cp .env.example backend/.env
cp .env.example mcp-server/.env
cp .env.example frontend/.env
```

Fill in `DATABASE_URL` and `JWT_SECRET` in `backend/.env`. See [`guides/04-ENVIRONMENT-VARIABLES.md`](guides/04-ENVIRONMENT-VARIABLES.md) for every variable.

## 12. How to Run the Frontend

```bash
npm run dev:frontend
# Opens at http://localhost:5173
```

## 13. How to Run the Backend

```bash
npm run dev:backend
# Runs at http://localhost:4000 (Health check: http://localhost:4000/api/health)
```

## 14. How to Run the MCP Server

```bash
npm run dev:mcp
# Streamable HTTP endpoint at http://localhost:4100/mcp
```

## 15. Human Login Credentials for Testing

Seeded demo accounts (`npm run prisma:seed`):

| Role | Email | Password | Permissions |
| --- | --- | --- | --- |
| **Admin** | `admin@veloce.local` | `Admin@123` | Full access (products, inventory, sales, Excel, agents, setup) |
| **Inventory Manager** | `manager@veloce.local` | `Manager@123` | Products CRUD, inventory adjustments, Excel import/export |
| **Analyst** | `analyst@veloce.local` | `Analyst@123` | Read-only dashboards, analytics, and report downloads |

## 16. Agent Authentication Instructions

- **Demo Read-Only Agent Key:** `agk_demo_veloce_readonly_2026`
  - Permissions: `products:read`, `inventory:read`, `sales:read`, `dashboard:read`
- To create a read/write agent, sign in as **Admin**, open **Agent Management**, click **Create Agent**, select permissions, and copy the one-time API key.
- Pass the key via `x-api-key: <YOUR_AGENT_API_KEY>` or `Authorization: Bearer <YOUR_AGENT_API_KEY>`.

## 17. Example Natural-Language Prompts

Run these in the **AI Assistant** page:
- `Add a new product called Air Max with SKU AM001 and price 5999.`
- `Update the price of product AM001 to 6499.`
- `Increase stock of SKU AM001 by 20 units.`
- `Delete product with SKU AM001.` *(triggers confirmation dialog)*
- `Show all products with stock below 10.`
- `Create a sales dashboard for the last 7 days.`
- `Which are the top 5 selling products?`
- `Compare sales across product categories.`
- `Download the current low-stock report.`

## 18. Example Excel Upload Instructions

1. Open **Excel Import/Export** in the Admin UI.
2. Upload [`sample-data/sample-inventory.xlsx`](sample-data/sample-inventory.xlsx) (or `.csv`).
3. Click **Validate & Preview** to inspect `CREATE` / `UPDATE` rows and any validation errors.
4. Click **Confirm & Import** to save into PostgreSQL inside a transaction.

## 19. Example `curl` Requests for JSON Endpoints

```bash
# List products
curl -H "x-api-key: agk_demo_veloce_readonly_2026" \
  http://localhost:4000/api/agent/products

# Get product by SKU
curl -H "x-api-key: agk_demo_veloce_readonly_2026" \
  http://localhost:4000/api/agent/products/sku/VEL-FTW-001

# Get low-stock products
curl -H "x-api-key: agk_demo_veloce_readonly_2026" \
  http://localhost:4000/api/agent/inventory/low-stock

# Get 30-day sales report
curl -H "x-api-key: agk_demo_veloce_readonly_2026" \
  "http://localhost:4000/api/agent/sales/report?days=30"

# Adjust inventory (requires an agent key with inventory:write permission)
curl -X POST http://localhost:4000/api/agent/inventory/adjust \
  -H "Content-Type: application/json" \
  -H "x-api-key: <YOUR_WRITE_AGENT_KEY>" \
  -d '{"sku":"VEL-FTW-001","type":"ADD","quantity":10,"reason":"Restock"}'
```

## 20. MCP Tool Usage Examples

Sample client config is in [`mcp-server/mcp.json`](mcp-server/mcp.json).

```bash
# List available MCP tools
curl -X POST http://localhost:4100/mcp \
  -H "Content-Type: application/json" \
  -H "Accept: application/json, text/event-stream" \
  -H "x-api-key: agk_demo_veloce_readonly_2026" \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list","params":{}}'

# Call get_low_stock_products
curl -X POST http://localhost:4100/mcp \
  -H "Content-Type: application/json" \
  -H "Accept: application/json, text/event-stream" \
  -H "x-api-key: agk_demo_veloce_readonly_2026" \
  -d '{"jsonrpc":"2.0","id":2,"method":"tools/call","params":{"name":"get_low_stock_products","arguments":{}}}'
```

## 21. Documentation & Beginner Guides

### Technical Docs (`docs/`)
- [`docs/architecture.md`](docs/architecture.md) — System architecture & Mermaid diagram
- [`docs/auth-rbac.md`](docs/auth-rbac.md) — Human JWT, RBAC, Agent keys, and MCP auth
- [`docs/setup-prompt.md`](docs/setup-prompt.md) — Reusable brand setup prompt & Shopify export workflow
- [`docs/demo-script.md`](docs/demo-script.md) — 5-minute evaluation demo sequence

### Beginner Guides (`guides/`)
- [`guides/01-START-HERE.md`](guides/01-START-HERE.md)
- [`guides/02-LOCAL-SETUP.md`](guides/02-LOCAL-SETUP.md)
- [`guides/03-DATABASE-SETUP.md`](guides/03-DATABASE-SETUP.md)
- [`guides/04-ENVIRONMENT-VARIABLES.md`](guides/04-ENVIRONMENT-VARIABLES.md)
- [`guides/05-RUNNING-AND-TESTING.md`](guides/05-RUNNING-AND-TESTING.md)
- [`guides/06-DEPLOYMENT-GUIDE.md`](guides/06-DEPLOYMENT-GUIDE.md)
- [`guides/07-MCP-CONNECTION-GUIDE.md`](guides/07-MCP-CONNECTION-GUIDE.md)
- [`guides/08-TROUBLESHOOTING.md`](guides/08-TROUBLESHOOTING.md)
- [`guides/09-GITHUB-AND-SUBMISSION.md`](guides/09-GITHUB-AND-SUBMISSION.md)
