# Five-Minute Evaluation Demo Script

Follow this sequence to demonstrate every major requirement in ~5 minutes:

1. **Human Login & RBAC (0:00 – 0:45)**
   - Open `http://localhost:5173/login`.
   - Click **Admin** (`admin@veloce.local` / `Admin@123`) and sign in.
   - Show the **Overview** dashboard (real KPIs, monthly revenue chart, category donut chart, low-stock alerts).

2. **Excel Inventory Import (0:45 – 1:30)**
   - Navigate to **Excel Import/Export**.
   - Upload `sample-data/sample-inventory.xlsx` and click **Validate & Preview**.
   - Show the `CREATE` / `UPDATE` preview table and click **Confirm & Import**.
   - Open **Products** to verify the newly imported SKUs (`VEL-FTW-101`, etc.) appear in PostgreSQL.

3. **Natural-Language CRUD Prompt (1:30 – 2:30)**
   - Navigate to **AI Assistant**.
   - Run: `Add a new product called Air Max with SKU AM001 and price 5999.`
   - Run: `Increase stock of SKU AM001 by 20 units.`
   - Run: `Delete product with SKU AM001.` -> show the **Confirm & Execute** safety prompt, then confirm.

4. **Prompt-Generated Dashboards (2:30 – 3:15)**
   - In **AI Assistant**, run: `Create a sales dashboard for the last 7 days.`
   - Run: `Which are the top 5 selling products?`
   - Point out the live Recharts visualizations and tables.

5. **Agentic JSON API & Permissions (3:15 – 4:00)**
   - Navigate to **Agent Management** and show the seeded read-only demo agent (`agk_demo_veloce_readonly_2026`).
   - Run in terminal:
     ```bash
     curl -H "x-api-key: agk_demo_veloce_readonly_2026" http://localhost:4000/api/agent/products
     ```
   - Show that a write attempt with the read-only key returns `403 Forbidden`.

6. **MCP Server Tool Call & Docs (4:00 – 5:00)**
   - Run an MCP `tools/list` or `get_low_stock_products` request against `http://localhost:4100/mcp`.
   - Briefly show **Settings -> Brand Setup Workflow** (Shopify CSV export) and the `docs/` + `guides/` folders in the GitHub repository.
