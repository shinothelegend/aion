# Credential sweep (names and status only, never values)

Swept 15 Dec 2026. Network: **Stellar testnet only**. No mainnet funds are needed; any mainnet spend needs the human's explicit yes with an amount.

| Needed | For | Who | Status | Where it lives |
|---|---|---|---|---|
| Testnet deployer account `aion-deployer` | deploy contracts | Claude | ✅ created + friendbot-funded (`GAAZ2A5EUGZ3TM5SQXXG6NJ2L74FKMHIP24LVQDV6QAWTSPCVZPAKNQB`) | stellar CLI keystore in WSL; `.env` `DEPLOYER_SECRET` when a script needs it |
| Testnet keeper account `aion-keeper` | keeper bot, demo touches | Claude | ✅ created + funded (`GDO7Z5ZPQPGHZVJ36IMF4I7OCDIOQNHXRMPFFCNB22WHIOUT3BQWJ4T6`) | keystore; `.env` `KEEPER_SECRET` |
| Testnet owner account `aion-owner` | integration test pins | Claude | ✅ created + funded (`GCVLJCDEGGMCRSBGZTJRFJVFM6CZFGLM3L5VVKMHWMSLZTAIEWCKBRPY`) | keystore; `.env` `OWNER_SECRET` |
| Spike account `aion-spike` | Day-1 spike only | Claude | ✅ (`GAXDCD4KVDVYB533YAFU5ESJN7RAG745YIZA5PF4UGQXST2TIENTXVD3`) | keystore |
| Blend testnet pool + XLM reserve | adapter | Claude (public) | ✅ pool `CCEBVDYM32YNYCVNRXQKDFFPISJJCV557CDZEIRBEE4NCV4KHPQ44HGF`, XLM SAC `CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC` | `.env.example` as `BLEND_POOL_ID`, `XLM_SAC_ID` |
| Testnet RPC | everything | public | ✅ `https://soroban-testnet.stellar.org` | `.env.example` `STELLAR_RPC_URL`, `VITE_RPC_URL` |
| GitHub CLI signed in (`gh auth login`) for `GITHUB_OWNER` | private repo, Pages | **human** | ❌ gh installed, **not logged in**; `GITHUB_OWNER` not given yet | `gh auth status` |
| Codex CLI signed in (`codex login`) + `CODEX_MODEL` | code workers | **human** | ❌ codex-cli 0.167.0 installed, **not logged in**; model not given yet | `codex login status` |
| Chrome signed in to ChatGPT, Gemini, Grok; Claude in Chrome bridge | art, 3D, hero clip, Grok sharpen | **human** | ❓ not checked yet | their Chrome; Claude never signs in |
| Browser wallet (Varial, formerly Freighter) on testnet | demo signing on camera | **human** | ❓ not checked yet | their browser |
| `COPYRIGHT_HOLDER` | LICENSE | **human** | ❌ asked 15 Dec | LICENSE |
| Mainnet funds | not needed | n/a | n/a | n/a |
