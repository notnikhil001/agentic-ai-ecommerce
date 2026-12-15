# 09 — GitHub & Final Submission Checklist

## Step 1: Create a GitHub Repository

1. Go to [https://github.com/new](https://github.com/new).
2. Name the repository `veloce-agentic-ecommerce-admin`.
3. Choose **Public** or **Private** as required by your evaluator.
4. Do **not** check "Add a README" (we already have one).
5. Click **Create repository**.

## Step 2: Initialize Git and Verify No Secrets Are Included

Run these commands from the **project root folder**:

```bash
git init
git status
```

> **CRITICAL CHECK:** Look carefully at `git status`. Confirm that `.env`, `backend/.env`, `frontend/.env`, and `mcp-server/.env` do **NOT** appear. Only `.env.example` should be listed.

## Step 3: Commit and Push

```bash
git add .
git commit -m "Initial commit: Agentic E-Commerce Admin & Inventory System"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/veloce-agentic-ecommerce-admin.git
git push -u origin main
```

## Step 4: Add Live URLs to `README.md`

After deploying to Neon, Render, and Vercel (`guides/06-DEPLOYMENT-GUIDE.md`), replace the placeholder URLs in `README.md` with your live links, then commit and push:

```bash
git add README.md
git commit -m "docs: add live deployed URLs"
git push
```

## Step 5: Record Your 5-Minute Demo Video

Follow `docs/demo-script.md` to record a concise 5-minute walkthrough showing:
1. Human login + Admin dashboard
2. Uploading `sample-data/sample-inventory.xlsx`
3. Natural-language CRUD prompt + confirmation
4. Prompt-generated Recharts dashboard
5. Authenticated `curl` request to `/api/agent/products`
6. MCP tool call to `/mcp`
7. Quick tour of the GitHub repository and `guides/`
