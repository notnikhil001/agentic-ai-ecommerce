# 06 — Deployment Guide (Baby Steps: GitHub + Neon + Render + Vercel)

Follow these steps **in exact order**. Do not skip a step. Every URL you copy in one step will be pasted into a later step — this guide tells you **exactly which URL goes where**.

---

## Overview of Your 4 Live Services

When you finish, you will have:
1. **Neon** — PostgreSQL Database *(already created if you followed Guide 03)*
2. **Render (Service 1)** — Backend API (`https://veloce-backend.onrender.com`)
3. **Render (Service 2)** — MCP Server (`https://veloce-mcp-server.onrender.com`)
4. **Vercel** — Frontend Admin Website (`https://veloce-admin.vercel.app`)

*(Your exact URLs will depend on the names you choose.)*

---

## Step 1: Push Your Code to GitHub

1. Go to [https://github.com/new](https://github.com/new), sign in, and create a new repository (for example: `veloce-ecommerce-admin`).
   - Do **not** check "Add a README file".
   - Click **Create repository**.
2. Open Terminal in your project folder (`/Users/naman/Documents/nik`) and run:
   ```bash
   git init
   git status
   ```
3. **Safety Check:** Look at the `git status` output. Make sure `backend/.env`, `frontend/.env`, and `mcp-server/.env` are **NOT** listed. Only `.env.example` should be there.
4. Run:
   ```bash
   git add .
   git commit -m "Initial commit: Veloce Agentic E-Commerce Admin"
   git branch -M main
   git remote add origin https://github.com/YOUR_GITHUB_USERNAME/veloce-ecommerce-admin.git
   git push -u origin main
   ```
5. Refresh your GitHub repository page in the browser and confirm you can see `frontend/`, `backend/`, `mcp-server/`, `docs/`, `guides/`, and `sample-data/`.

---

## Step 2: Prepare Your Neon `DATABASE_URL`

1. Go to [https://console.neon.tech](https://console.neon.tech) and open your project.
2. Copy your PostgreSQL connection string.
3. **Important Prisma Fix:** Make sure the end of your `DATABASE_URL` looks like this (remove `channel_binding=require` if present, and add the pooler + timeout options):
   ```text
   postgresql://USER:PASSWORD@YOUR-NEON-HOST/neondb?sslmode=require&pgbouncer=true&connection_limit=5&pool_timeout=30&connect_timeout=30
   ```
   Keep this URL in a temporary note — you will paste it into Render in Step 3.

---

## Step 3: Deploy the Backend API to Render

1. Go to [https://dashboard.render.com](https://dashboard.render.com) and sign in with **GitHub**.
2. Click **New +** (top right) -> **Web Service**.
3. Find your GitHub repository (`veloce-ecommerce-admin`) and click **Connect**.
4. Fill in these exact fields:
   - **Name:** `veloce-backend` *(or any unique name)*
   - **Region:** Pick the one closest to you (e.g., Singapore)
   - **Branch:** `main`
   - **Root Directory:** `backend`
   - **Runtime:** `Node`
   - **Build Command:**
     ```bash
     npm install && npx prisma generate && npm run build
     ```
   - **Start Command:**
     ```bash
     npx prisma migrate deploy && npm start
     ```
   - **Instance Type:** `Free`
5. Scroll down to **Environment Variables** and click **Add Environment Variable** for each of these:

   | Key | Value | Notes |
   | --- | --- | --- |
   | `DATABASE_URL` | *(Paste your Neon URL from Step 2)* | Must include `?sslmode=require&pgbouncer=true&connection_limit=5&pool_timeout=30&connect_timeout=30` |
   | `NODE_ENV` | `production` | Required |
   | `JWT_SECRET` | *(Any random 32+ character text, e.g. `veloce-prod-jwt-secret-key-2026-998877`)* | Required |
   | `AGENT_API_SECRET` | *(Any random text, e.g. `veloce-agent-pepper-2026`)* | Required |
   | `FRONTEND_URL` | `http://localhost:5173` | **Temporary** — we will replace this with your Vercel URL in Step 6! |

6. Click **Deploy Web Service** (or **Create Web Service**).
7. Wait 2–4 minutes for the logs to say `Backend API server running on http://localhost:10000` (or `Your service is live`).
8. **Copy your Backend URL** from the top-left of the Render page (example: `https://veloce-backend.onrender.com`).
9. **Verify it works:** Open `https://veloce-backend.onrender.com/api/health` in your browser.
   - **Expected result:** `{"success":true,"service":"veloce-ecommerce-backend","timestamp":"..."}`

*(Note: If you already ran `npm run prisma:seed` locally against the same Neon database, your demo users, products, sales, and demo agent are already in Neon! If not, run `npm run prisma:seed` once from your Mac with `backend/.env` pointing to that Neon `DATABASE_URL`.)*

---

## Step 4: Deploy the MCP Server to Render

1. Go back to [https://dashboard.render.com](https://dashboard.render.com).
2. Click **New +** -> **Web Service** and connect the **same** GitHub repository (`veloce-ecommerce-admin`).
3. Fill in these exact fields:
   - **Name:** `veloce-mcp-server`
   - **Region:** Same region as your backend
   - **Branch:** `main`
   - **Root Directory:** `mcp-server`
   - **Runtime:** `Node`
   - **Build Command:**
     ```bash
     npm install && npm run build
     ```
   - **Start Command:**
     ```bash
     npm start
     ```
   - **Instance Type:** `Free`
4. Add **one** Environment Variable:

   | Key | Value | Notes |
   | --- | --- | --- |
   | `MCP_BACKEND_URL` | `https://veloce-backend.onrender.com` | **Use YOUR Backend URL from Step 3. Do NOT add `/api` and do NOT add a trailing `/`!** |

   *(Do **not** add `MCP_PORT` — Render sets `PORT` automatically and our server uses it. You also do **not** need any MCP key here.)*

5. Click **Deploy Web Service**.
6. Wait for it to go live, then **copy your MCP URL** (example: `https://veloce-mcp-server.onrender.com`).
7. **Verify it works:** Open `https://veloce-mcp-server.onrender.com/health` in your browser.
   - **Expected result:** `{"success":true,"service":"veloce-mcp-server","transport":"streamable-http","endpoint":"/mcp",...}`

---

## Step 5: Deploy the Frontend to Vercel

1. Go to [https://vercel.com](https://vercel.com) and sign in with **GitHub**.
2. Click **Add New...** -> **Project**.
3. Find `veloce-ecommerce-admin` and click **Import**.
4. Configure these exact settings:
   - **Root Directory:** Click **Edit**, choose `frontend`, and click **Continue**.
   - **Framework Preset:** `Vite`
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
5. Open the **Environment Variables** section and add:

   | Name | Value | Notes |
   | --- | --- | --- |
   | `VITE_API_URL` | `https://veloce-backend.onrender.com/api` | **Use YOUR Backend URL from Step 3 and MUST end with `/api`!** |

6. Click **Deploy** and wait ~1 minute.
7. **Copy your Frontend URL** (example: `https://veloce-admin.vercel.app`).

---

## Step 6: Connect Frontend & Backend (Update CORS on Render)

Right now, your Render backend only trusts `http://localhost:5173`. Let's tell it to trust your live Vercel URL:

1. Go to [https://dashboard.render.com](https://dashboard.render.com) -> click your **Backend** service (`veloce-backend`).
2. Click **Environment** in the left menu.
3. Update / add these variables:
   - `FRONTEND_URL` = `https://veloce-admin.vercel.app` *(YOUR Vercel URL from Step 5, **no trailing `/`**)*
   - `BACKEND_URL` = `https://veloce-backend.onrender.com` *(YOUR Backend URL from Step 3)*
   - `MCP_SERVER_URL` = `https://veloce-mcp-server.onrender.com` *(YOUR MCP URL from Step 4)*
4. Click **Save Changes**. Render will automatically redeploy in ~1 minute.

---

## Step 7: Test Your Live Deployed App

1. Open your Vercel URL (`https://veloce-admin.vercel.app`).
2. Sign in with `admin@veloce.local` / `Admin@123`.
   - *Tip:* On Render's free plan, services go to sleep after 15 minutes of inactivity. The very first request after sleep takes **30–50 seconds** to wake up — wait patiently and click Sign in once more if needed.
3. Test uploading `sample-data/test-simple-3-items.xlsx` in **Excel Import/Export**.
4. Test a prompt in **AI Assistant** (e.g. `Create a sales dashboard for the last 7 days.`).
5. Test your live **Agentic JSON API** from Terminal:
   ```bash
   curl -H "x-api-key: agk_demo_veloce_readonly_2026" \
     https://veloce-backend.onrender.com/api/agent/products
   ```
6. Test your live **MCP Server** from Terminal:
   ```bash
   curl -X POST https://veloce-mcp-server.onrender.com/mcp \
     -H "Content-Type: application/json" \
     -H "Accept: application/json, text/event-stream" \
     -H "x-api-key: agk_demo_veloce_readonly_2026" \
     -d '{"jsonrpc":"2.0","id":1,"method":"tools/list","params":{}}'
   ```

---

## Step 8: Add Live URLs to `README.md`

1. Open `README.md` in VS Code and find **Section 8: Live Deployed Links**.
2. Replace the placeholders with your actual Vercel and Render URLs.
3. Commit and push to GitHub:
   ```bash
   git add README.md
   git commit -m "docs: add live deployed URLs"
   git push
   ```
