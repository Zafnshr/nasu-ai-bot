---
name: graphify
description: >
  Query the local Graphify AST knowledge graph before using grep or reading multiple raw files.
  Activate whenever exploring codebase architecture, tracing callers/callees, analyzing dependencies,
  finding entry points, or checking change impact.
---

# Graphify — Graph-First Structural Code Intelligence

Query `graphify-out/graph.json` FIRST before running broad grep/ripgrep scans or reading full files. Saves 60–90% tokens while improving multi-hop accuracy.

## 1. Graph-First Routing Rule
- Architecture, multi-file flow, caller/callee, dependency, or change-impact questions → **query Graphify FIRST**.
- Never dump whole directories or scan giant files blindly when the graph already maps symbols and edges.
- If `graphify-out/graph.json` does not exist in the current workspace, trigger the `graphify-sync` skill first.

## 2. MCP Tools & CLI Playbook
Binary paths on this machine:
- CLI: `C:\Users\abdal\.local\bin\graphify.exe`
- MCP: `C:\Users\abdal\.local\bin\graphify-mcp.exe`

### Local MCP Tools (when connected)
Use `graphify` MCP tools when available:
- `query_graph` — BFS/DFS subgraph search for a concept or question
- `get_node` / `get_neighbors` — inspect exact symbol node and edges
- `shortest_path` — trace hop-by-hop link between two symbols
- `affected` — reverse dependency impact analysis before editing
- `god_nodes` — identify top architectural hub files/symbols
- `import_cycles` — detect circular file dependencies
- `graph_stats` — node/edge/community overview

### Instant CLI Fallback (always works, even after mid-session rebuilds)
```powershell
& "C:\Users\abdal\.local\bin\graphify.exe" query "<question>" --budget 1200 --depth 2
& "C:\Users\abdal\.local\bin\graphify.exe" def "<SymbolName>"
& "C:\Users\abdal\.local\bin\graphify.exe" callers "<SymbolName>" --depth 2
& "C:\Users\abdal\.local\bin\graphify.exe" callees "<SymbolName>"
& "C:\Users\abdal\.local\bin\graphify.exe" path "<NodeA>" "<NodeB>"
& "C:\Users\abdal\.local\bin\graphify.exe" affected "<SymbolName>" --depth 2
& "C:\Users\abdal\.local\bin\graphify.exe" outline "<relative/path/file.ts>"
& "C:\Users\abdal\.local\bin\graphify.exe" god-nodes --top 10
& "C:\Users\abdal\.local\bin\graphify.exe" cycles
```
Add `--graph "<ABS_PATH>/graphify-out/graph.json"` when querying outside the workspace root. Read `graphify-out/GRAPH_REPORT.md` only for a quick high-level overview.

## 3. Targeted File Reading
After Graphify identifies exact file paths and line numbers (`def`, `outline`, `callers`, `query`), call `read_file` with narrow `StartLine`–`EndLine` windows only to verify implementation details before editing.

## 4. Feedback & Caveat
- After a mid-session `graphify-sync`, `graphify-mcp` keeps its startup snapshot in memory — either reload MCP servers in Antigravity or use the `graphify.exe` CLI above for instant fresh results.
