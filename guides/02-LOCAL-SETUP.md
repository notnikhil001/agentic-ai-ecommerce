# 02 — Local Setup (macOS)

This guide walks you through installing Node.js, opening the project in VS Code, and installing all dependencies.

## Step 1: Check if Node.js is Installed

1. Open the **Terminal** app on your Mac (press `Cmd + Space`, type `Terminal`, press `Enter`).
2. Run:
   ```bash
   node -v
   npm -v
   ```
3. **Expected output:** You should see `v20.x.x` (or higher, like `v24.15.0`) and an `npm` version like `10.x.x` or `11.x.x`.
4. If `command not found` appears, download and install the **LTS** version from [https://nodejs.org](https://nodejs.org), then restart Terminal and check again.

## Step 2: Open the Project in VS Code

1. Download VS Code from [https://code.visualstudio.com](https://code.visualstudio.com) if you don't have it.
2. Open VS Code, click **File -> Open Folder...**, and select the project root folder (`nik/`).
3. Open the built-in VS Code terminal by pressing `` Ctrl + ` `` (or menu **Terminal -> New Terminal**).

## Step 3: Install Dependencies

From the **project root folder**, run this single command to install packages for `backend`, `frontend`, and `mcp-server`:

```bash
npm run install:all
```

*(Alternatively, you can run `npm install` inside each of the three folders individually.)*

**Expected output:** npm will download packages into `backend/node_modules`, `frontend/node_modules`, and `mcp-server/node_modules` and finish with `0` errors.

## Next Step

Proceed to `guides/03-DATABASE-SETUP.md` to create your free PostgreSQL database on Neon.
