# spike/: Day-1 feasibility work (14 to 15 Dec 2026)

Throw-away scripts that answered "can Aion work on testnet at all?" before any contract was written. They are kept because the numbers in the contract (`ENTRY_OVERHEAD`, the rent model) and in [judging/aion-idea.md](../judging/aion-idea.md) come from them. Run them from WSL with the stellar CLI and the testnet identities from `make-identities.sh`.

| File | What it proved |
|---|---|
| `make-identities.sh` | Creates and friendbot-funds the testnet identities (`aion-deployer`, `aion-owner`, `aion-keeper`). Keys stay in the stellar CLI keystore. |
| `rent-probe/` | A tiny contract that stores a persistent entry of a chosen size, so rent could be measured. Deployed on testnet (id in `judging/aion-idea.md`). |
| `rent-measure/measure.mjs`, `pin-entry.mjs` | Measured the rent of a persistent entry by size: 1 KB = 3.419 stroops/ledger, 64 B = 0.435 (results in `result-1024B.jsonl`, `result-64B.jsonl`). This is why Aion prices by size, not a flat fee. |
| `blend-interface.sh`, `blend-pool-interface.rs`, `blend-probe.sh` | Read the Blend v2 testnet pool's interface and reserves; found the native XLM reserve and the pool's ~97.5 % utilisation. |
| `blend-roundtrip.sh`, `blend-roundtrip.log`, `blend-withdraw.sh` | Real supply and withdraw of 100 XLM against the testnet pool: 100.0002348 XLM back. Found that withdraw needs `--instruction-leeway`. |
| `blend-testnet.contracts.json` | Pool, token and reserve ids used. |
| `prior-art-github.md` | The raw GitHub search results for prior art (day 1). Round 2 is in `judging/aion-idea.md`. |

Nothing in `spike/` is imported by the contracts, the keeper or the web app.
