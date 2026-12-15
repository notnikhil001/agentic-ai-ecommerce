# 03 — Database Setup (Neon PostgreSQL + Prisma)

## What Are PostgreSQL and Neon?

- **PostgreSQL** is the database that stores all users, products, inventory movements, sales, and AI agents.
- **Neon** ([https://neon.tech](https://neon.tech)) provides a free cloud PostgreSQL database, so you do **not** need to install PostgreSQL on your Mac.

## Step 1: Create a Free Neon Database

1. Go to [https://neon.tech](https://neon.tech) and click **Sign Up** (you can sign in with GitHub).
2. Click **Create a project**.
3. Give it a name like `veloce-ecommerce` and select a region close to you.
4. Click **Create project**.

## Step 2: Copy Your Connection String

1. On your Neon project dashboard, look for the **Connection string** box.
2. Make sure **Pooled** or **Direct** is selected (either works; if migrations complain, use the Direct connection string).
3. Click **Copy** — it looks like:
   ```text
   postgresql://neondb_owner:AbCdEf123@ep-cool-river-12345.us-east-2.aws.neon.tech/neondb?sslmode=require
   ```

## Step 3: Add `DATABASE_URL` to `backend/.env`

*(See `guides/04-ENVIRONMENT-VARIABLES.md` for full details on `.env` files.)*

Create `backend/.env` (copying from `.env.example`) and paste your Neon connection string into `DATABASE_URL`.

## Step 4: Generate Prisma Client, Run Migrations, and Seed Data

Run these commands from the **project root folder**:

```bash
npm run prisma:generate
npm run prisma:migrate
npm run prisma:seed
```

**Expected output:**
- `prisma:generate`: `Generated Prisma Client`
- `prisma:migrate`: `Applying migration 20260101000000_init` -> `All migrations have been successfully applied.`
- `prisma:seed`: Prints `Seed completed successfully.` along with the demo login credentials.

## Step 5: Verify the Database Works

You can inspect your tables visually anytime by running:
```bash
npm --prefix backend exec prisma studio
```
This opens a browser tab at `http://localhost:5555` showing your seeded `users`, `products`, `sales`, `inventory_movements`, and `agents`.
