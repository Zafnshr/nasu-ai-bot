---
name: graphify-sync
description: >
  Build, update, or re-sync a project's local Graphify knowledge graph (graphify-out/graph.json)
  and update local MCP target paths. Activate when initializing Graphify on a new project,
  after major code changes/commits/merges, or when graph results appear stale.
---

# Graphify Sync — Index Refresh & Workspace Switching

Initializes or incrementally refreshes a workspace's local Tree-sitter AST graph (`graphify-out/graph.json`) with zero LLM cost and prompt-cache protection.

## Helper Script
Run [sync-graphify.ps1](./scripts/sync-graphify.ps1):
```powershell
# Current repo (incremental update if graph exists, else full --code-only AST extract)
powershell -ExecutionPolicy Bypass -File "C:\Users\abdal\.gemini\config\skills\graphify-sync\scripts\sync-graphify.ps1" -WorkspacePath "<ABS_WORKSPACE_PATH>"

# Switch workspace AND update global MCP target path
powershell -ExecutionPolicy Bypass -File "C:\Users\abdal\.gemini\config\skills\graphify-sync\scripts\sync-graphify.ps1" -WorkspacePath "<ABS_WORKSPACE_PATH>" -UpdateMcp

# Force overwrite after refactors that deleted lots of code
powershell -ExecutionPolicy Bypass -File "C:\Users\abdal\.gemini\config\skills\graphify-sync\scripts\sync-graphify.ps1" -WorkspacePath "<ABS_WORKSPACE_PATH>" -Force
```

## What the Script Enforces
1. Creates `.graphifyignore` (excluding `node_modules/`, `dist/`, `.wrangler/`, media/PDF binaries, `graphify-out/`).
2. Appends `graphify-out/` and `graph.json` to `.ignore` (protects LLM prompt caches from invalidation).
3. Appends `graphify-out/`, `.graphifyignore`, and `.ignore` to `.git/info/exclude` (keeps `git status` clean without touching tracked `.gitignore`).
4. Runs `graphify.exe update <path>` if `graphify-out/graph.json` exists, else `graphify.exe extract <path> --code-only`.
5. With `-UpdateMcp`, safely merges the new workspace's `graph.json` path into `C:\Users\abdal\.gemini\config\mcp_config.json` without removing other MCP servers.

## In-Memory MCP Snapshot Caveat
`graphify-mcp.exe` loads `graph.json` once at process startup. Immediately after syncing mid-session:
- Either reload MCP servers in Antigravity (`Additional Options (...) > MCP Servers`), **or**
- Query the refreshed `graphify-out/graph.json` directly via `graphify.exe query/def/callers/outline` CLI for instant up-to-date results.

## Optional Git Hook (Only If User Explicitly Requests)
```powershell
& "C:\Users\abdal\.local\bin\graphify.exe" hook install
```
Do not install Git hooks automatically unless asked.
