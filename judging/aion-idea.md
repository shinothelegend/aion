# Aion — idea judging and Day-1 spike

Status: **spike done (15 Dec 2026)**; `/idea-judge` rounds 1–5 still to run once the skill is installed.
All chain evidence below is **Stellar testnet**.

## Day-1 feasibility spike (section J)

### J.2 Network limits (read first, because J.1 depends on them)

Command: `stellar network settings --network testnet` (stellar 30.0.1), 15 Dec 2026 ~06:55 UTC.

| Setting | Value | Meaning |
|---|---|---|
| `max_entry_ttl` | **3,110,400 ledgers** | ≈ 180 days at 5 s. `extend_to` must be below this |
| `min_persistent_ttl` | 120,960 ledgers | ≈ 7 days; a new persistent entry starts with this (confirmed: probe entry was written at ledger ~6,258,760 with `liveUntil` 6,379,691) |
| `persistent_rent_rate_denominator` | 1215 | |
| `ledger_target_close_time_milliseconds` | 5000 | 5 s ledgers on testnet today, so `LEDGERS_PER_YEAR = 6,307,200` holds; read it from config instead of hard-coding, because Protocol 28 made ledgers faster on some networks |

**Decision:** `extend_to` for production = 3,000,000 ledgers (≈ 174 days, under the cap). A demo deployment uses a small `extend_to`/`threshold` and says so.

### J.1 Measured rent

Throwaway contract `spike/rent-probe` (one persistent entry under symbol `blob`) deployed on testnet:

- probe contract `CC7GXGKQGULUDGBVPENFWXCQ56EO6AZVWHWXDETY553G7WN54OVBW3M2`
- upload tx `50390f6b8d1fdf1737fbbcf548a87a75e99fea20dd9ebcb0b83d66724a06c664`, deploy tx `80df0caf0c9f4284d099422c2e49af099ce0e9fea813443aac8923289aa6841b`
- `put(1024)` tx `4501e2ff2a0752cf829351c1d946d57d4bb9d94c69303a03c097556070c89ed0`, `put(64)` tx `dd17dffe7583d3b50494d2dc09f870ae57f116aaa097f33d10b514e23c76dbdc`

`spike/rent-measure/measure.mjs` simulates an `ExtendFootprintTtlOp` (nothing submitted) for five `extend_to` values and takes the slope of `minResourceFee`, which removes the fixed per-operation part. Raw output: `spike/rent-measure/result-1024B.jsonl`, `result-64B.jsonl`.

| Entry | XDR size | Rent (stroops / ledger) | Rent per year (5 s) | Fixed part per extend op |
|---|---|---|---|---|
| 1 KB payload | 1,092 B | **3.419** | 2.157 XLM | ≈ 7,400 stroops |
| 64 B payload | 132 B | **0.435** | 0.274 XLM | ≈ 7,400 stroops |

Rent is close to linear in bytes (≈ 3.2 stroops per ledger per KB, with a small floor).

**Quote** with the prompt's sizing (4 % yield, 10 % bounty, 50 % safety), counting the record's data entry plus a ~150 B meta entry (≈ 0.47 stroops/ledger):

| Record | Rent / ledger (data + meta) | Endowment needed |
|---|---|---|
| 64 B (hash, deed pointer, attestation) | ≈ 0.9 stroops | **≈ 23 XLM** |
| 256 B | ≈ 1.3 stroops | ≈ 34 XLM |
| 1 KB | ≈ 3.9 stroops | **≈ 101 XLM** |

**Kill criterion (> ~50 XLM for one record): triggered for a 1 KB record, not for small records.** Following J.1, the pitch changes:
1. **Price by size.** `rent_per_ledger` becomes a per-byte rate (stroops per byte per million ledgers, so integer math keeps precision — the real rate is below 1 stroop/ledger for small entries, which the reference `i128` per-ledger field cannot express). The quote is computed for the actual record size.
2. **One entry per pin.** Store meta and data together in one persistent entry, so each pin pays one floor instead of two.
3. **Bundle pinning.** Many small records in one pinned bundle share one entry; the headline demo record is a ≤ 256 B record (≈ 34 XLM at the conservative 4 % sizing yield).

### J.3 Blend on testnet

Source of addresses: https://github.com/blend-capital/blend-utils/blob/main/testnet.contracts.json (linked from https://docs.blend.capital/mainnet-deployments). Saved as `spike/blend-testnet.contracts.json`.

- Pool `TestnetV2` `CCEBVDYM32YNYCVNRXQKDFFPISJJCV557CDZEIRBEE4NCV4KHPQ44HGF`: `get_config` status 0 (active), oracle is Blend's mock oracle.
- Reserve list includes native XLM SAC `CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC` (reserve index 0, enabled, 7 decimals).
- `b_rate` is readable: `3,303,748,426,216` → 12-decimal fixed point (≈ 3.3037 XLM per bToken). Adapter `index()` = `b_rate / 1000` to get the 1e9 scale. **Verify the 1e12 scale in the pool source before the adapter ships.**
- Request types read from `blend-contracts-v2/pool/src/pool/actions.rs`: `Supply = 0`, `Withdraw = 1` (`SupplyCollateral = 2`, `WithdrawCollateral = 3`). `submit(from, spender, to, requests: Vec<Request{request_type, address, amount}>)`.
- **Real round trip** from the throwaway account `GAXDCD4KVDVYB533YAFU5ESJN7RAG745YIZA5PF4UGQXST2TIENTXVD3`:
  - supply 100 XLM → 302,685,656 bTokens: tx `b9929f862b8daf27a678bc95dd24754970b479dd60708f6901a1fa51adb0b88a`
  - withdraw all ≈ 2 minutes later → **100.0002348 XLM** back: tx `f5d56ab7cc92da1e0ef79241c439be25e3a3e6c7232249305d8a4bab12b17d73`
  - Log: `spike/blend-roundtrip.log`
- Caveats found: (a) utilisation of the XLM reserve is ≈ 97.5 % (above its 95 % `max_util`), so testnet supply yield is very high and **not** representative; sizing keeps a conservative 4 % and the UI must say testnet yield is not a forecast. (b) A first withdraw failed with `ResourceLimitExceeded` by 7 instructions because interest accrued between simulation and submission; the keeper and web client must add instruction leeway (tx in the log, fee 11,278 stroops).

**Result: Blend works on testnet for XLM. No need for the finite-endowment fallback.**

### J.4 Prior art (re-run 15 Dec 2026, GitHub repository search API; raw list in `spike/prior-art-github.md`)

| Query | Hits |
|---|---|
| `soroban ttl keeper` | 13 repos, incl. SoroCron TTL Guardian, Torch, Archguard, ledgerkeep, Lazarus keeper, rent-keeper-labs (404 now), soroban-ttl-sentinel, soroban-nexus |
| `state archival endowment` | **1: soroban-immortalizer/immortalizer-terminal** |
| `soroban rent endowment`, `soroban extend ttl bot`, `soroban state expiration service`, `soroban ttl extension automation`, `stellar archival restore keeper`, `soroban perpetual storage` | 0 |

**Closest prior art: Soroban Immortalizer** (repos created 12 Dec 2026, i.e. before this event's window):
https://github.com/soroban-immortalizer/immortalizer-contracts — "Forever Endowment" contract: sponsors lock principal per target contract, an optional `YieldVault` adapter, yield-first keeper bounties, `INFINITE ∞` runway when yield ≥ rent. Differences from Aion, from its README:
- Its keepers are **admin-authorised** and **attest** a `new_live_until_ledger`; the contract pays on that claim. Aion's `touch` performs the extension **inside the paid call**, so payment and extension are one atomic, permissionless transaction (no trusted keeper, nothing to attest).
- It protects other contracts' instance/code; Aion holds the **records themselves** (registries, deeds, attestations).
- Its bounty is a fixed amount per bump; Aion sizes the endowment from **measured rent** and reimburses rent + bounty.
- Its yield routing is optional with a "local simulation mode"; Aion's only venue is a **real Blend pool** (proven above).

Keeper networks for TTL are **crowded** (SoroCron's TTL Guardian is the most complete). Aion must not pitch "a TTL keeper"; it must pitch "pay once, the yield pays the rent, the extension is trustless".

DoraHacks gallery for this event: **not searchable** — the Builds tab (126 builds) shows "Submissions are set private by the hackathon organizer" (checked 15 Dec 2026). X: not searched yet (idea-judge round 2).

### J.5 idea-judge round 2: prior-art search repeated (15 Dec 2026, GitHub repository search API)

Same queries as J.4 plus two new ones. Counts are unchanged from Day 1. Repositories not named in J.4 (Biokes/StateGuard, Torch-App, immortalizer-radar, Lazarus web) are keeper, monitor or dashboard tools; none holds an endowment. The only repository that combines an endowment with a keeper bounty is still Soroban Immortalizer, whose README I read in full for the comparison table in the README.

- query "state archival endowment" - 1 repos
- query "soroban rent endowment" - 0 repos
- query "soroban perpetual storage" - 0 repos
- query "soroban endowment yield ttl" - 0 repos
- query "stellar permanent storage endowment" - 0 repos

Repositories returned (links only):
- https://github.com/Biokes/StateGuard
- https://github.com/Guardaora/archguard-app
- https://github.com/LazarusProtocol/keeper
- https://github.com/LazarusProtocol/web
- https://github.com/PinoyQ8/soroban-nexus
- https://github.com/Pythagoras-x/soroban-ttl-sentinel
- https://github.com/T-O-R-C-H/Torch-App
- https://github.com/T-O-R-C-H/Torch-contract
- https://github.com/ledgerkeep/ledgerkeep-cli
- https://github.com/rent-keeper-labs/soroban-keeper-contracts
- https://github.com/soroban-immortalizer/immortalizer-contracts
- https://github.com/soroban-immortalizer/immortalizer-radar
- https://github.com/soroban-immortalizer/immortalizer-terminal
- https://github.com/sorocon-labs/sorocron

README facts used (read 15 Dec 2026): Immortalizer README: keepers must be authorised by the admin or be the sponsor, attest new_live_until_ledger, bounty is a fixed bounty_per_bump paid from yield first, YieldVault adapter is optional and its tests use a mock vault. SoroCron README: open keepers who stake, owner prepays a fee per run, TTL Guardian is an ordinary scheduled job. X and the private DoraHacks gallery: not searched (gallery is private).
