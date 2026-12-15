# Aion

[![CI](https://github.com/shinothelegend/aion/actions/workflows/ci.yml/badge.svg)](https://github.com/shinothelegend/aion/actions/workflows/ci.yml)

**Pay once, and your Soroban data lives on. The deposit earns yield, the yield pays the rent, the principal is never spent.**

Aion (Greek αἰών, "an age; endless time") is an endowment vault for Soroban state. Soroban storage is rented: persistent entries are archived when their TTL runs out, and nothing extends them automatically. Aion turns "someone must keep paying rent" into one prepaid deposit, the way a university endowment pays for a building from interest. The idea is Arweave's endowment model applied to Soroban rent.

**Live site (testnet):** https://shinothelegend.github.io/aion/ · **Check it yourself:** `scripts/test-contracts.sh` runs the 16 contract tests; the one-command testnet demo (`scripts/demo.sh`) is being added and is **not built yet**.

> **Status: work in progress for Stellar Hacks: Full Orbit. Everything runs on Stellar testnet only.** Nothing here is audited. No mainnet transaction has been made.

## How it works

1. **Quote.** The vault prices a record by its size from measured rent, so the endowment is known up front (a 36-byte record needs about 28.7 XLM today).
2. **Pin.** The owner deposits the quote. The vault stores the record and puts the deposit into a real Blend lending pool through the `blend-adapter` contract.
3. **Touch.** When a pin is due, anyone can call `touch`. The TTL extension happens inside that same call, and the caller is reimbursed (rent for the ledgers added, the network fee, a bounty) **only from yield above the principal**. If there is not enough surplus, the call is refused. No trusted keeper, nothing to attest.
4. **Unpin.** The owner can exit at any time and gets everything back, so the principal is never "locked forever".

Honest limits: the rent model is set by an admin (a trust assumption; an oracle is future work), the testnet Blend pool's yield is not a forecast (sizing assumes a conservative 4 %), and a keeper outage lets a pin lapse until someone touches it (archived entries can be restored).

## What is built so far

| Part | State |
|---|---|
| `contracts/aion` vault: quote, pin, top_up, status, touch, unpin, read | done, 13 unit tests (local Soroban test environment) |
| `contracts/blend-adapter`: `YieldSource` over a Blend v2 pool | done, 3 unit tests; Supply/Withdraw proven against the real testnet pool |
| Testnet deployments and transaction proof | see [DEPLOYMENTS.md](DEPLOYMENTS.md) |
| `packages/keeper`: bot that renews due pins and logs each paid touch | done, 9 tests; first real paid touch is in [DEPLOYMENTS.md](DEPLOYMENTS.md) |
| `packages/web`: site to quote, pin, read, renew and unpin (wallet kit, real RPC) | done, 5 tests; live at https://shinothelegend.github.io/aion/ |
| CI: contract, keeper and web jobs on every push | done, [green on `main`](https://github.com/shinothelegend/aion/actions/workflows/ci.yml) |
| Testnet integration test, one-command demo, several paid touches in the keeper log | **not done yet** (the log has one paid touch) |

Design notes: [specs/aion.md](specs/aion.md). Day-1 feasibility spike with measured rent, network limits and prior art: [judging/aion-idea.md](judging/aion-idea.md). Event rules as read from the live page: [docs/RULES.md](docs/RULES.md).

## How to run

Requirements: Rust with the `wasm32v1-none` target, [stellar-cli](https://github.com/stellar/stellar-cli) 30 or later (soroban-sdk 30 needs it), bash. On Windows, use WSL.

```bash
scripts/test-contracts.sh        # run the contract unit tests (16 tests)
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
