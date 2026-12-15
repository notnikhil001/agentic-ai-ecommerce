# 01 — Start Here

Welcome! This guide explains what this project is and the exact order to follow the guides so you can run, test, and deploy everything smoothly — even if this is your first full-stack project.

## What This Project Does

This is an **Agentic E-Commerce Admin & Inventory Management System** built for a Direct-to-Consumer (D2C) sportswear brand (**Veloce Athletics**). It lets:

1. **Human staff** (Admins, Inventory Managers, Analysts) manage products, track stock, record sales, import/export Excel sheets, and run natural-language commands/dashboards.
2. **External AI agents** read and update store data securely through **Agentic JSON APIs** (`/api/agent/*`).
3. **MCP-compatible AI clients** (like Claude Desktop or Cursor) connect to a real **MCP Server** (`mcp-server/`) and call 8 store tools.

## Technologies Used

- **Frontend (`frontend/`):** React, TypeScript, Vite, Tailwind CSS, Recharts (charts), Lucide icons.
- **Backend (`backend/`):** Node.js, Express, TypeScript, Prisma ORM, Zod validation, ExcelJS, JWT & bcrypt.
- **Database:** PostgreSQL (hosted free on **Neon**).
- **MCP Server (`mcp-server/`):** Official `@modelcontextprotocol/sdk` using Streamable HTTP.

## What Needs to Be Installed

- **Node.js** (version 20 or higher — we tested with v24)
- **Git** (for pushing to GitHub)
- **VS Code** (recommended code editor)

## Free Accounts You Will Need (for Database & Deployment)

1. **GitHub** (github.com) — to store your code
2. **Neon** (neon.tech) — free PostgreSQL database
3. **Render** (render.com) — free hosting for Backend and MCP Server
4. **Vercel** (vercel.com) — free hosting for Frontend

## Folder Overview

- `frontend/` — The web admin dashboard you open in your browser
- `backend/` — The API server that talks to PostgreSQL
- `mcp-server/` — The Model Context Protocol server for AI tools
- `sample-data/` — Ready-to-upload `.xlsx` and `.csv` files
- `docs/` — Technical architecture, RBAC, setup prompt, and demo script
- `guides/` — These step-by-step beginner guides

## Correct Order to Follow

1. `guides/02-LOCAL-SETUP.md` — Install Node.js and project packages
2. `guides/03-DATABASE-SETUP.md` — Create your free Neon PostgreSQL database
3. `guides/04-ENVIRONMENT-VARIABLES.md` — Create your `.env` files safely
4. `guides/05-RUNNING-AND-TESTING.md` — Run all 3 servers and test every feature
5. `guides/07-MCP-CONNECTION-GUIDE.md` — Connect and test the MCP server
6. `guides/06-DEPLOYMENT-GUIDE.md` — Deploy live to Neon, Render, and Vercel
7. `guides/09-GITHUB-AND-SUBMISSION.md` — Push to GitHub and record your 5-minute demo
8. `guides/08-TROUBLESHOOTING.md` — Check here anytime you hit an error
