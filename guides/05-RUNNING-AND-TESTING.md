# 05 — Running and Testing Locally

You will run **three** terminals simultaneously: Backend (port 4000), Frontend (port 5173), and MCP Server (port 4100).

## Step 1: Start All Three Services

### Terminal 1 — Backend API
```bash
npm run dev:backend
```
**Expected output:** `Backend API server running on http://localhost:4000`

### Terminal 2 — Frontend Admin UI
```bash
npm run dev:frontend
```
**Expected output:** `VITE ... ready` and `Local: http://localhost:5173/`

### Terminal 3 — MCP Server
```bash
npm run dev:mcp
```
**Expected output:** `Veloce MCP Server (Streamable HTTP) listening on http://localhost:4100/mcp`

## Step 2: Test Human Login & Roles

1. Open [http://localhost:5173](http://localhost:5173) in your browser.
2. Click **Admin** (`admin@veloce.local` / `Admin@123`) and click **Sign in**.
3. Explore **Overview**, **Products**, **Inventory**, **Sales & Analytics**.
4. Sign out and log in as **Analyst** (`analyst@veloce.local` / `Analyst@123`) to verify that Add/Edit/Delete buttons are hidden and backend blocks write requests with `403`.
5. Log back in as **Admin**.

## Step 3: Test Excel Upload & Download

1. Go to **Excel Import/Export**.
2. Click **Choose .xlsx or .csv file** and select `sample-data/sample-inventory.xlsx`.
3. Click **Validate & Preview** -> verify 6 valid rows appear.
4. Click **Confirm & Import 6 Row(s)** -> verify success message and check **Products** for `VEL-FTW-101`.
5. Click **Export All Products** to download a live `.xlsx` file.

## Step 4: Test Natural-Language Prompts & Dashboards

1. Go to **AI Assistant**.
2. Click any example prompt, such as:
   - `Create a sales dashboard for the last 7 days.`
   - `Which are the top 5 selling products?`
   - `Increase stock of SKU VEL-FTW-001 by 20 units.`
   - `Delete product with SKU AM001.` (after creating `AM001`, verify it asks for confirmation first!)

## Step 5: Test Agentic JSON APIs with `curl`

Run in a terminal:
```bash
curl -H "x-api-key: agk_demo_veloce_readonly_2026" http://localhost:4000/api/agent/products
```
**Expected output:** JSON list of products.

Test permission restriction (read-only key trying to write):
```bash
curl -X POST http://localhost:4000/api/agent/inventory/adjust \
  -H "Content-Type: application/json" \
  -H "x-api-key: agk_demo_veloce_readonly_2026" \
  -d '{"sku":"VEL-FTW-001","type":"ADD","quantity":5}'
```
**Expected output:** HTTP `403` with `"error": "Agent \"Veloce Read-Only Demo Agent\" lacks required permission(s): inventory:write"`.
