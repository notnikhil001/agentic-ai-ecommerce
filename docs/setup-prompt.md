# Reusable Brand Setup Prompt & Workflow

This document contains the reusable setup prompt and automated backend workflow (`POST /api/setup/run`) used to onboard any D2C brand from a website URL and an uploaded product catalog (`.xlsx` or `.csv`).

## Exact Reusable Setup Prompt

```text
You are an E-Commerce Onboarding & Catalog Normalization Agent.

Inputs:
1. Brand Website URL: {{BRAND_URL}}
2. Brand Name Override (optional): {{BRAND_NAME}}
3. Uploaded Product Catalog (XLSX or CSV): {{CATALOG_FILE}}
4. Shopify Publishing Flag: {{PUBLISH_TO_SHOPIFY}} (true/false)

Workflow:
1. Fetch publicly accessible metadata (<title> and meta description) from {{BRAND_URL}} when reachable.
2. Parse {{CATALOG_FILE}} (or load the existing PostgreSQL catalog if no file is provided).
3. Normalize every row into:
   - name, sku (UPPERCASE), brand, category, description, price, costPrice, availableQuantity, reorderLevel, status
4. Validate:
   - Reject missing required columns (name, sku, category, price, availableQuantity)
   - Reject negative quantities or prices <= 0
   - Reject duplicate SKUs within the uploaded file
5. Persist valid products into PostgreSQL inside a single database transaction and record InventoryMovement entries.
6. Generate:
   - Shopify-compatible Product Import CSV (Handle, Title, Body (HTML), Vendor, Type, Variant SKU, Variant Inventory Qty, Variant Price, Cost per item, Status)
   - Shopify Admin REST API JSON payloads (/admin/api/2025-01/products.json)
   - Agentic JSON API endpoint configuration (/api/agent/*)
   - MCP client configuration (mcp.json)
7. If {{PUBLISH_TO_SHOPIFY}} is true AND SHOPIFY_STORE_DOMAIN + SHOPIFY_ADMIN_ACCESS_TOKEN are configured in backend environment variables, publish products via the official Shopify Admin API and report the exact API status. Otherwise, return the export package without claiming live store creation.
```

## Implementation in This Project

- **Backend endpoint:** `POST /api/setup/run` in `backend/src/routes/setup.routes.ts`
- **Frontend UI:** **Settings -> Reusable Brand Setup & Shopify Export Workflow** (`frontend/src/pages/SettingsPage.tsx`)

## Inputs & Outputs

### Inputs
- `brandUrl` (required): e.g. `https://www.nike.com` or `https://www.blackberrys.com`
- `brandName` (optional): overrides the inferred brand name
- `file` (optional): `.xlsx` or `.csv` catalog file
- `publishToShopify` (optional boolean): `false` by default

### Outputs
1. **Setup Summary:** Brand metadata, total catalog count, created/updated counts, and Shopify status.
2. **Shopify Product Import CSV:** Ready to upload directly in **Shopify Admin -> Products -> Import**.
3. **Shopify Admin API Payloads:** JSON array formatted for `POST /admin/api/2025-01/products.json`.
4. **Agentic JSON API & MCP Configs:** Ready-to-use `baseUrl` and `mcp.json` snippet.

## Shopify Integration Requirements & Limitations

- **With Credentials:** Set `SHOPIFY_STORE_DOMAIN` and `SHOPIFY_ADMIN_ACCESS_TOKEN` in `backend/.env` (never in `frontend/.env`).
- **Without Credentials:** The workflow still generates a complete Shopify-compatible CSV and API payload package, and explicitly reports `export_only`.
- **Limitation:** Public brand URL metadata scraping respects network availability and site bot protections; if a site blocks automated requests, the workflow gracefully continues using the uploaded catalog.
