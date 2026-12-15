# @aion/keeper

A small bot that keeps Aion pins alive. It reads `Pinned` and `Touched` events from the vault over RPC, asks the vault for each pin's `status`, and calls `touch` when a pin is due and its surplus yield covers the reimbursement. The vault pays the keeper only from surplus, so running one never risks anyone's principal. Anyone can run a keeper; no registration is needed.

```bash
cd packages/keeper && npm install
# .env at the repo root (gitignored): AION_VAULT_ID, KEEPER_SECRET (testnet secret key), optional AION_RPC_URL
node --env-file=../../.env src/main.ts          # loop, one scan every 30 s
node --env-file=../../.env src/main.ts --once   # a single pass
npm test                                         # unit tests (logic, events, config)
```

Each touch is appended to `deployments/keeper-log.jsonl` with its explorer link. A missing `AION_VAULT_ID` or `KEEPER_SECRET` stops the bot with `Setup required: <VAR>`; the secret is never printed.

## Integration test (real testnet)

`test/integration/cycle.integration.ts` pins a record, waits until it is due, touches it, then reads the pin's **ledger entry** with `getLedgerEntries` and asserts its `liveUntil` moved forward and that `value >= principal`. It unpins at the end, so the deposit comes back.

It is skipped unless `AION_IT=1`, and it needs a short-cadence vault that no keeper bot is watching (otherwise the bot may touch first). The `scripts/demo.sh` run leaves one behind; or deploy one with `scripts/deploy-testnet.sh it 130000 129900`.

```bash
# AION_IT=1, AION_VAULT_ID = that vault; KEEPER_SECRET and OWNER_SECRET = testnet secret keys (never printed, never committed)
# set them in the environment first (PowerShell: $env:AION_IT = "1"; bash: export AION_IT=1)
npm run test:integration        # about 10 minutes
```

Plain `npm test` never runs it.

## Invariant report

```bash
node --env-file=../../.env src/report-main.ts     # or: npm run report (with the env already loaded)
```

Prints, for every live pin of `AION_VAULT_ID`, the vault's own numbers: principal, value in Blend, surplus, and how many paid touches the keeper log holds for it (and what they paid). The last column is the principal-is-safe check, `value >= principal`. A pin that was just made can show a 1 to 2 stroop shortfall from share rounding until yield accrues; the report says so instead of hiding it.
