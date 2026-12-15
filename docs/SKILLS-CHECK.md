# Skills and tools check

Checked 15 Dec 2026 on the human's Windows 11 laptop. Rust/Stellar work runs in WSL Ubuntu 26.04; skills, Python, Node and browsers run on Windows.

## Skills (`~/.claude/skills`)

The shared skill folders are being installed by **another session on the same machine** (it junction-linked `~/src/nick-skills/skills/*` and is cloning `dribbble-frontend`). This entry does not touch those shared folders or `~/.claude/settings.json`, to avoid two sessions racing; it only verifies them.

| Skill | Status |
|---|---|
| orchestrate, grok-ideation, idea-farm, idea-judge, chatgpt-assets, 3d-illustrations, gemini-video, judge-skill | ✅ linked (junctions to `~/src/nick-skills`); scripts read: `install-hooks.sh` (adds a Stop hook, backs up settings), `orch.py` runs under Python 3.13 |
| dribbble-frontend (+ library) | ⏳ clone in progress by the other session; `pick.py categories` not run yet |
| orchestrate Stop guard | ⏳ not installed yet (left to the shared install) |
| loom, loom-orchestrate, loom-chain, loom-agents, loom-automation, loom-collaborate, loom-ops, loom-mcp | ⏳ repo cloned to `~/src/loom-skills`, `install.sh` read (copies skills, refuses unmanaged entries); not installed yet. **Loom CLI is not installed** (`loom` not found), so the loom-* skills are skipped for this entry, as the prompt allows |
| hyperframes | ❌ not in any attached repo; `film` task will be blocked per section D |

## Tools

| Tool | Status |
|---|---|
| python3 | ✅ Python 3.13.17 (winget, user scope) + `python3.exe` shim; the Store alias was the only python before |
| Pillow | ✅ 13.0.0 |
| Playwright (Python) | ✅ importable; browsers not yet installed |
| node / npm | ✅ Node 24.19 (Windows); Node also in WSL |
| git | ✅ |
| gh | ✅ 2.106.1 installed; ❌ **not logged in** (human) |
| codex | **Not used.** The human decided on 15 Dec 2026 to skip Codex, so Claude writes all code itself, test-first |
| ffmpeg | ✅ 9.1 (Windows) |
| ImageMagick / cwebp | ❌ not installed; use ffmpeg / Pillow for conversions (`sips` equivalent) |
| Rust | ✅ 1.100.0 in WSL, target `wasm32v1-none` added |
| stellar-cli | ✅ 30.0.1 in WSL (official release binary, sha256 matched the GitHub release digest) |
| Claude in Chrome | ✅ bridge connected ("Browser 1", Windows) |
| gitleaks | ✅ 8.30.1 (winget). `gitleaks detect` over all 31 commits on 15 Dec 2026: 3 generic-api-key hits, all the public native-XLM contract id in the `token` field of `deployments/testnet-*.json`, allow-listed in `.gitleaks.toml`; rescan: no leaks found. A tree scan also flags the gitignored `.env`, which is not in history (`git check-ignore` confirms) |
| `memory_pressure`, `brew`, `sips` (macOS-only) | use `free -h` (WSL), winget, ffmpeg/Pillow |
