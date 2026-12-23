---
name: rtk
description: >
  Compress verbose shell command outputs (git status/diff/log, test runners, build logs,
  directory listings, grep) by 60–90% using the local RTK (Rust Token Killer) CLI proxy.
  Activate whenever running noisy terminal commands to preserve context window and tokens.
---

# RTK (Rust Token Killer) — Shell Output Filter

Filter noisy CLI output locally BEFORE it enters the LLM context window.
Binary path on this machine: `rtk` (in updated PATH) or `C:\Users\abdal\AppData\Local\Microsoft\WinGet\Packages\rtk-ai.rtk_Microsoft.Winget.Source_8wekyb3d8bbwe\rtk.exe`.

## Usage
Prefix noisy shell commands with `rtk` when supported:
- `rtk git status` / `rtk git diff` / `rtk git log -n 10`
- `rtk ls` / `rtk find` / `rtk grep`
- `rtk npm test` / `rtk tsc` / `rtk pytest` / `rtk cargo test` (check `rtk --help` for installed filters)
- `rtk gain` — inspect cumulative token savings dashboard

## Accuracy Rule (Never Lose Signal)
- If a compressed command fails or hides a line number, stack trace, or exact error needed for debugging, re-run the **narrow targeted raw command** (never guess).
- Verify installation with `rtk --version` and `rtk gain` (confirms Rust Token Killer, not Rust Type Kit).
