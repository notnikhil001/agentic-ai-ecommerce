# 04 — Environment Variables

## What Are Environment Variables?

Environment variables store configuration values (like database passwords and secret keys) in a `.env` file on your computer instead of hardcoding them in source code.

> **IMPORTANT:** Never commit any `.env` file to GitHub. Our `.gitignore` already ignores `.env`, and `.env.example` contains only safe placeholders.

## Step 1: Create `.env` Files

Run these commands from the **project root folder** to create local `.env` files from `.env.example`:

```bash
cp .env.example backend/.env
cp .env.example mcp-server/.env
cp .env.example frontend/.env
```

## Step 2: Which Variables Matter Where

### 1. `backend/.env`
- `DATABASE_URL` — **Required.** Paste your Neon PostgreSQL connection string.
- `PORT` — `4000` (default).
- `JWT_SECRET` — **Secret.** Replace with any random string of 32+ characters (e.g. `my-super-secret-jwt-key-veloce-2026-xyz`).
- `AGENT_API_SECRET` — **Secret.** Any random string used as extra entropy when hashing agent keys.
- `FRONTEND_URL` — `http://localhost:5173` locally (later your Vercel URL).
- `BACKEND_URL` — `http://localhost:4000` locally (later your Render backend URL).
- `LLM_API_KEY` — **Optional.** Leave empty `""` to use the built-in deterministic prompt engine at zero cost.
- `SHOPIFY_STORE_DOMAIN` & `SHOPIFY_ADMIN_ACCESS_TOKEN` — **Optional.** Leave empty `""` if you only want Shopify CSV/JSON exports.

### 2. `mcp-server/.env`
- `MCP_PORT` — `4100` (default).
- `MCP_BACKEND_URL` — `http://localhost:4000` locally (later your Render backend URL).

### 3. `frontend/.env`
- `VITE_API_URL` — `http://localhost:4000/api` locally (later `https://your-backend.onrender.com/api`).

## How to Verify `.env` Is Ignored by Git

Run:
```bash
git status
```
You should **never** see `backend/.env`, `frontend/.env`, or `mcp-server/.env` listed as untracked files.
