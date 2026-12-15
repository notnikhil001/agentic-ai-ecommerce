# 08 — Troubleshooting

Common problems and exact fixes.

## 1. `node: command not found` or `npm: command not found`
- Install Node.js LTS from [https://nodejs.org](https://nodejs.org) and restart your Terminal.

## 2. Dependency installation errors (`npm run install:all`)
- Clear npm cache and retry:
  ```bash
  npm cache clean --force
  npm run install:all
  ```

## 3. Port already in use (`EADDRINUSE: address already in use :::4000`)
- Find and stop the process using port 4000, 4100, or 5173 on macOS:
  ```bash
  lsof -ti:4000 | xargs kill -9
  ```

## 4. Database connection errors (`P1001: Can't reach database server`)
- Check that `backend/.env` exists and has your exact Neon `DATABASE_URL` with `?sslmode=require`.
- Make sure your Neon project is not paused (Neon wakes up automatically on the first request; retry once).

## 5. Prisma migration or client errors (`@prisma/client did not initialize yet`)
- Run:
  ```bash
  npm run prisma:generate
  npm run prisma:migrate
  ```

## 6. Login failures (`Invalid email or password`)
- Make sure you ran the seed script:
  ```bash
  npm run prisma:seed
  ```
- Demo Admin: `admin@veloce.local` / `Admin@123`.

## 7. CORS errors in the browser console
- Ensure `FRONTEND_URL` in `backend/.env` (or Render environment variables) matches your exact browser origin (e.g. `http://localhost:5173` or `https://your-app.vercel.app`) with **no trailing slash**.

## 8. Excel upload errors
- Ensure your file is `.xlsx` or `.csv` and has the required header columns: `name`, `sku`, `category`, `price`, `availableQuantity`.
- Test with `sample-data/sample-inventory.xlsx` first.

## 9. Agent API `401` or `403` errors
- `401`: Missing or invalid `x-api-key` header.
- `403`: The agent is revoked or lacks the required permission (e.g. `inventory:write`). Check **Agent Management** in the Admin UI.

## 10. MCP connection errors
- Make sure both `backend` (port 4000) and `mcp-server` (port 4100) are running.
- Remember that Streamable HTTP requires `Accept: application/json, text/event-stream` when testing with `curl`.
