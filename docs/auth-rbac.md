# Authentication & Role-Based Access Control (RBAC)

Security is enforced on the **backend** on every request. The frontend hides restricted buttons for convenience, but the backend always validates tokens and permissions independently.

## 1. Human Authentication (JWT)

1. A human user logs in via `POST /api/auth/login` with email and password.
2. The backend verifies the password against the `bcryptjs` hash stored in PostgreSQL (`users.passwordHash`).
3. On success, the backend signs a JWT using `JWT_SECRET` containing `{ sub, email, role }`.
4. Protected routes run `authenticateUser`, which verifies the JWT and confirms the user is still active in the database.

## 2. Human Roles & Permissions

| Capability | `ADMIN` | `INVENTORY_MANAGER` | `ANALYST` |
| --- | :---: | :---: | :---: |
| View dashboard, products, inventory, sales | Yes | Yes | Yes |
| Download Excel reports | Yes | Yes | Yes |
| Create / Edit products | Yes | Yes | No (403) |
| Delete products | Yes | No (403) | No (403) |
| Adjust inventory & record sales | Yes | Yes | No (403) |
| Upload & import Excel/CSV files | Yes | Yes | No (403) |
| Natural-language read queries & charts | Yes | Yes | Yes |
| Natural-language write/delete commands | Yes | Write only (no delete) | No (403) |
| Manage users, AI agents, & Brand Setup | Yes | No (403) | No (403) |

## 3. Agent Authentication & Permissions

1. An `ADMIN` creates an agent in **Agent Management** (`POST /api/agents`).
2. The backend generates a random key (`agk_<48_hex_chars>`), hashes it with SHA-256 (`hashAgentApiKey` using `AGENT_API_SECRET`), and stores only `keyHash` and `keyPrefix` in PostgreSQL.
3. The plaintext key is returned **once** at creation time.
4. External agents authenticate by passing `x-api-key: <key>` or `Authorization: Bearer <key>`.
5. Every `/api/agent/*` endpoint checks `requireAgentPermission(...)` against the agent's assigned permissions:
   - `products:read`
   - `products:write`
   - `inventory:read`
   - `inventory:write`
   - `sales:read`
   - `dashboard:read`

## 4. MCP Server Authentication

1. Every `POST /mcp` request passes through `requireMcpAuth`, which rejects requests missing `x-api-key` or `Authorization: Bearer <key>` with HTTP `401`.
2. The MCP server forwards that key to `/api/agent/*`, so revoked keys or missing permissions (e.g., a read-only agent calling `update_inventory` or `create_product`) are blocked with `403 Forbidden` and returned as an MCP tool error.
