# Aion

[![CI](https://github.com/shinothelegend/aion/actions/workflows/ci.yml/badge.svg)](https://github.com/shinothelegend/aion/actions/workflows/ci.yml)

**Pay once, and your Soroban data lives on. The deposit earns yield in a real Blend pool, the yield pays whoever renews the rent, and the principal is never spent.**
Aion (Greek αἰών, "an age; endless time") is an endowment vault for Soroban state: Arweave's endowment model applied to Soroban rent. **Stellar testnet only. Not audited. No mainnet transaction has been made.**

**Live site:** https://shinothelegend.github.io/aion/ · **One demo command:** `scripts/demo.sh` (fresh vault, about 12 minutes, [what it asserts](#one-demo-command)) · **How to run everything:** [How to run](#how-to-run) · [AGENTS.md](AGENTS.md)

## Deployed (Stellar testnet)

| | Contract | Proof |
|---|---|---|
| **Main vault** (real cadence: renew every ~144 days) | [`CD6FSFI5…YAUK`](https://stellar.expert/explorer/testnet/contract/CD6FSFI5KJAAPVP4LSVR2AMRTZEJZ7N6ILTGNXL7SG27CNDLEEIBYAUK) | pin of a 36-byte record: [`44df7102…3cab`](https://stellar.expert/explorer/testnet/tx/44df7102cfccbecf7c43c5221deb729ab49bc8caebaa470fdb4e9e6b37103cab), quote 28.7065 XLM |
| **DEMO CADENCE vault** (a record is due every 100 ledgers, about 8 minutes; **keeper fee not reimbursed, op_fee 0**) | [`CD6ZDPTD…WQNHG`](https://stellar.expert/explorer/testnet/contract/CD6ZDPTDOYSDRAPQVO64QP7Y72XJYHCMOW3BCUNC2PBONKCT3SGWQNHG) | paid touches by a running keeper bot: [`deployments/keeper-log.jsonl`](deployments/keeper-log.jsonl), one explorer link per line |
| Blend v2 testnet pool (real) | [`CCEBVDYM…4HGF`](https://stellar.expert/explorer/testnet/contract/CCEBVDYM32YNYCVNRXQKDFFPISJJCV557CDZEIRBEE4NCV4KHPQ44HGF) | supply and withdraw in [DEPLOYMENTS.md](DEPLOYMENTS.md) |

Every address, transaction hash and what each one proves: [DEPLOYMENTS.md](DEPLOYMENTS.md). Earlier deployments are kept and labelled superseded.

## One demo command

`scripts/demo.sh` deploys a fresh DEMO CADENCE vault and runs the whole cycle on testnet, asserting every step and exiting non-zero on the first failure: quote, pin (deposit into the real Blend pool), early touch refused (`NotDue`), wait until due, touch with no surplus refused (`NoSurplus`, principal untouched), `set_rent` past its cap refused (`OutOfBounds`), paid touch (TTL moves, keeper paid from surplus only, value stays above principal), unpin (deposit returned). Every tx hash is printed and the run is written to `deployments/demo-run-<date>.log`.

## How Aion compares

Closest prior art is **Soroban Immortalizer** (an endowment contract with admin-authorised keepers; its repositories were created on 12 Dec 2026, before this event). TTL keeper networks such as **SoroCron** are crowded. Facts below were read from each project's own README on 15 Dec 2026; anything not confirmed there is marked "not checked". Corrections welcome.

| | **Aion** | Soroban Immortalizer ([source](https://github.com/soroban-immortalizer/immortalizer-contracts)) | TTL keeper networks, e.g. SoroCron ([source](https://github.com/sorocon-labs/sorocron)) |
|---|---|---|---|
| Who can call the extension | **Anyone**, no registration (`touch`) | Keepers the admin has authorised, or the sponsor (`claim_bump_bounty` fails with `UnauthorizedKeeper` otherwise) | An open set of keepers who stake (1 XLM minimum on its testnet) |
| Is payment atomic with the extension | **Yes**: the TTL extension happens inside the paid call | No: the keeper extends the target on Soroban, then claims the bounty by attesting a `new_live_until_ledger` | Fee is paid in the same `execute` call that runs the job through its executor; whether the TTL job is atomic in code: not checked |
| Is rent measured or fixed | **Measured** on testnet, then admin-set within bounds (+-20 % per call, hard cap on `op_fee`, cooldown) | A fixed `bounty_per_bump` chosen by the sponsor | A fixed fee per run chosen by the job owner |
| Is the yield source real | **Real Blend v2 pool on testnet** (supply and withdraw txs in DEPLOYMENTS.md). Testnet yield is not a forecast | Optional `YieldVault` adapter; its tests use a mock vault; a real venue: not checked | No yield: prepaid fees |
| What it protects | **Records stored in the vault itself** (registries, deeds, attestations) | Other contracts' instance and code TTL | Other contracts' instance and code TTL (a "TTL Guardian" job) |
| What is trusted | The admin's bounded rent prices; **no trusted keeper**, nothing is attested | The admin's keeper whitelist; keepers' claims about the new TTL | Registry admin and upgrades (announced and delayed per its README); rest: not checked |

What this means: Aion is not "another keeper". Its claim is narrower: **prepay once, the yield pays, and the renewal is permissionless and atomic**, for data that lives in the vault. It does not protect arbitrary contracts, and it has less automation than a keeper network.

## Honest limits

- **Testnet only.** No mainnet use is claimed. "Perpetual" holds only while the yield covers rent; the Blend testnet pool's yield (utilisation about 97.5 %) is **not** a forecast, so sizing assumes a conservative 4 %. If yield falls below rent, touches are refused with `NoSurplus` and the pin lapses until the owner tops up (see [docs/ECONOMICS.md](docs/ECONOMICS.md)); archived entries can be restored.
- **Trust assumption:** an admin sets the rent prices. They are bounded (+-20 % per call, a hard cap on `op_fee` fixed at deploy, a cooldown between calls, all tested), but there is no oracle yet.
- **DEMO CADENCE is not the real economics:** its `op_fee` is 0, so keepers are not reimbursed the ~17.8k-stroop network fee there. The main vault charges 20,000 stroops.
- The wallet-signed write path on the website (pin, renew, unpin through Stellar Wallets Kit) has not been exercised end to end; the read pages are verified against the live RPC. See [TESTING.md](TESTING.md).
- No users, no adoption: a hackathon prototype.

## Who needs it, and what it costs

Registries, attestations, deeds and membership lists that must stay readable on-chain for years without anyone remembering to renew them. A 36-byte record is quoted at **28.7 XLM once** (a 1 KB record about 108.6 XLM, [docs/ECONOMICS.md](docs/ECONOMICS.md)). At the measured testnet rent a 344-byte entry costs about 0.69 XLM a year, so the deposit is roughly 40 years of rent at today's price, but unlike a fee it is **returned** when the owner unpins; what it really costs is the yield forgone (about 1.15 XLM a year at the 4 % sizing yield). There are no users or adoption to report: this is a hackathon prototype on testnet.

## What is built

| Part | State |
|---|---|
| `contracts/aion` vault: quote, pin, top_up, status, touch, unpin, bounded set_rent | done, 19 unit tests (local Soroban test environment, `TestYield` stand-in for our own interface) |
| `contracts/blend-adapter`: `YieldSource` over a Blend v2 pool | done, 3 unit tests; Supply/Withdraw proven against the real testnet pool |
| `packages/keeper`: bot that renews due pins, logs each paid touch, prints an invariant report | done, 13 unit tests; testnet integration test (skipped unless `AION_IT=1`) |
| `packages/web`: animated site to quote, pin, read, renew and unpin | done, 16 tests; live on GitHub Pages |
| CI: contracts (fmt, clippy, tests), keeper, web | [green on `main`](https://github.com/shinothelegend/aion/actions/workflows/ci.yml) |
| Screenshots | [docs/screens/](docs/screens/) |

Design notes: [specs/aion.md](specs/aion.md). Day-1 feasibility spike: [judging/aion-idea.md](judging/aion-idea.md), [spike/README.md](spike/README.md). Tests and fixtures: [TESTING.md](TESTING.md). Event rules: [docs/RULES.md](docs/RULES.md).

## How to run

Requirements: Rust with the `wasm32v1-none` target, [stellar-cli](https://github.com/stellar/stellar-cli) 30 or later (soroban-sdk 30 needs it), bash. On Windows, use WSL.

```bash
scripts/test-contracts.sh        # run the contract unit tests (22 tests)
scripts/build-contracts.sh       # build aion.wasm and blend_adapter.wasm
```

The web app and the keeper bot need Node 22.12 or later:

```bash
cd packages/web && npm ci && npm run dev                 # site at http://localhost:5173
node --env-file=.env packages/keeper/src/main.ts --once  # one keeper pass (needs .env, see below)
```

To deploy and exercise a vault on testnet you need a funded testnet identity named `aion-deployer` (and `aion-owner`, `aion-keeper`); create them with `spike/make-identities.sh`.

```bash
scripts/deploy-testnet.sh <name> <extend_to> <threshold>
scripts/pin-testnet.sh   <name> "<record text>"
scripts/touch-testnet.sh <name> <pin id hex>
scripts/unpin-testnet.sh <vault id> <pin id hex>
```

Environment variables are listed in [.env.example](.env.example); secrets are never committed.

## AI disclosure

This project is built with Claude Code (Anthropic). The contract design was drafted with AI assistance before the hackathon window and was re-created and tested in this repository during the submission period; the git history shows the work in order. Prior art is credited in [judging/aion-idea.md](judging/aion-idea.md); Arweave's endowment model is the inspiration.

## License

MIT. The LICENSE file is **not added yet**: the copyright holder name is still to be supplied by the repository owner.
