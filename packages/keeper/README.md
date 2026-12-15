# @aion/keeper

A small bot that keeps Aion pins alive. It reads `Pinned` and `Touched` events from the vault over RPC, asks the vault for each pin's `status`, and calls `touch` when a pin is due and its surplus yield covers the reimbursement. The vault pays the keeper only from surplus, so running one never risks anyone's principal. Anyone can run a keeper; no registration is needed.

```bash
cd packages/keeper && npm install
# .env at the repo root (gitignored): AION_VAULT_ID, KEEPER_SECRET (testnet secret key), optional STELLAR_RPC_URL
node --env-file=../../.env src/main.ts          # loop, one scan every 30 s
node --env-file=../../.env src/main.ts --once   # a single pass
npm test                                         # unit tests (logic, events, config)
```

Each touch is appended to `deployments/keeper-log.jsonl` with its explorer link. A missing `AION_VAULT_ID` or `KEEPER_SECRET` stops the bot with `Setup required: <VAR>`; the secret is never printed.
