# System Architecture

This document explains how the **Veloce Agentic E-Commerce Admin & Inventory Management System** is structured and how data flows between the frontend, backend, database, prompt layer, agentic JSON API, and MCP server.

## Architecture Diagram

```mermaid
flowchart LR
    U[Human Admin / Manager / Analyst] -->|HTTPS / React UI| FE[Frontend: React + Vite + Tailwind]
    FE -->|JWT Bearer Token| API[Backend: Express + TypeScript]

    subgraph Backend Layers
        API --> AUTH[Auth & RBAC Middleware]
        AUTH --> CRUD[Products / Inventory / Sales / Excel]
        AUTH --> PROMPT[Prompt Engine: LLM or Deterministic Fallback]
        AUTH --> SETUP[Brand Setup & Shopify Export]
        AGENT_AUTH[Agent API Key Middleware] --> AGENT_JSON[Agentic JSON API: /api/agent/*]
    end

    CRUD --> PRISMA[Prisma ORM]
    PROMPT --> PRISMA
    SETUP --> PRISMA
    AGENT_JSON --> PRISMA
    PRISMA --> DB[(Neon PostgreSQL)]

    EXT_AGENT[External AI Agent] -->|x-api-key| AGENT_JSON
    MCP_CLIENT[MCP Client / Claude / Cursor] -->|Streamable HTTP + x-api-key| MCP[MCP Server: @modelcontextprotocol/sdk]
    MCP -->|x-api-key| AGENT_JSON
```

## Component Responsibilities

1. **Frontend (`frontend/`)**
   - Built with React, Vite, TypeScript, Tailwind CSS, and Recharts.
   - Authenticates humans via `POST /api/auth/login` and stores the JWT token in `localStorage`.
   - Provides 8 pages: Overview, Products, Inventory, Sales & Analytics, Excel Import/Export, AI Assistant, Agent Management, and Settings (Brand Setup).

2. **Backend (`backend/`)**
   - Express + TypeScript REST server with Zod input validation, Helmet security headers, and CORS protection.
   - **Human Routes (`/api/products`, `/api/inventory`, `/api/sales`, `/api/excel`, `/api/prompts`, `/api/agents`, `/api/setup`)**: Protected by JWT (`authenticateUser`) and role checks (`requireRole`).
   - **Agentic JSON Routes (`/api/agent/*`)**: Protected by API key hashing (`authenticateAgent`) and permission checks (`requireAgentPermission`).
   - **Prompt Engine (`/api/prompts/execute`)**: Uses an OpenAI-compatible LLM when `LLM_API_KEY` is configured, or falls back to a safe deterministic intent parser. Never executes raw SQL.

3. **Database (`Neon PostgreSQL` + `Prisma ORM`)**
   - Stores `users`, `products`, `inventory_movements`, `sales`, and `agents`.
   - Uses database transactions (`prisma.$transaction`) for stock adjustments, sales recording, and Excel bulk imports so inventory counts and movement logs stay consistent.

4. **MCP Server (`mcp-server/`)**
   - Built with the official `@modelcontextprotocol/sdk` using `StreamableHTTPServerTransport` on `POST /mcp`.
   - Extracts the caller's `x-api-key` or `Authorization: Bearer` token, forwards requests to `/api/agent/*`, and exposes 8 typed MCP tools.
