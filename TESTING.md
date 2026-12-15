# Testing, and what each test really touches

Nothing here is mocked silently. This file says which tests run in a local environment, which hit the real Stellar testnet, and where each fixture came from.

| Suite | Command | Count | Runs against |
|---|---|---|---|
| Vault contract | `scripts/test-contracts.sh` (or `cargo test --workspace`) | 19 | **Local Soroban test environment** (`soroban-sdk` testutils, in-process). The yield venue is `TestYield`, a stand-in for **our own** `YieldSource` interface so the share index can be moved by hand. It is not a model of Blend. |
| Blend adapter | same command | 3 | Local environment, **maths and access control only** (share-index conversion, vault-only withdraw). It does not call a pool. |
| Keeper bot | `cd packages/keeper && npm test` | 13 | Pure logic, config, event parsing, report, transaction headroom. The event fixture is a real response, see below. |
| Web app | `cd packages/web && npm test` | 16 | Pure helpers: XLM formatting, ledger-to-date, record ids, runway, error-code mapping. No browser, no network. |
| Testnet integration | `cd packages/keeper && npm run test:integration` | 1 | **Real Stellar testnet**: pins, waits until due, touches, then reads the pin's ledger entry with `getLedgerEntries`. Skipped unless `AION_IT=1`; needs three env vars (see the keeper README). Also available as a manual GitHub workflow. |
| Whole cycle | `scripts/demo.sh` | 8 assertions | **Real Stellar testnet**, fresh DEMO CADENCE vault. Writes `deployments/demo-run-<date>.log`. |

## What the contract tests cover

Sizing formula, rent and payout maths, quote growth, pin / top_up / unpin, `touch` refused before due (`NotDue`), refused without surplus (`NoSurplus`) so principal is never spent, keeper paid from yield only with a real TTL extension, years of touches never dipping into principal, and the `set_rent` bounds (negative values, non-admin caller, +-20 % per call, `op_fee` cap, cooldown, init validation).

## Where the real chain is exercised

The vault + the **real Blend pool** are exercised only on testnet, by the transactions in [DEPLOYMENTS.md](DEPLOYMENTS.md): Blend supply and withdraw (spike), pins that deposit into Blend, paid touches, unpins that return principal plus yield. The CI job runs only the local suites; the testnet suites are run by hand or by the manual workflow, because they need funded keys and minutes of wall-clock time.

## Fixtures

- `packages/keeper/test/fixtures/pinned-event.json`: the `pinned` event returned by testnet RPC `getEvents` (`xdrFormat: "json"`) for the first long-lived pin: ledger 6259196, tx `7f1706cf44ac19e21385d47ddc1e2116ca9629b3b5400f4aa3c7377e8825b7d5`, event id `0026883042119286784-0000000004`, from the superseded v1 main vault (`CDU6JEEM…SQZ2`). Saved verbatim.
- `spike/rent-measure/result-*.jsonl`, `spike/blend-roundtrip.log`: raw output of the Day-1 measurements; what each proved is in [spike/README.md](spike/README.md).

## Recorded result of the real-testnet integration test

15 Dec 2026, against vault `CBJOSXPEGHYH3HCRMQHICOGH5XASHBUINEKEGTTJKFYN6TEKP54B4LOR` (DEMO CADENCE, no keeper bot on it): pin, wait until due, touch, read the entry's `liveUntil` from the ledger, unpin. **Pass, 533 s.**
Its first run failed at unpin: the transaction was accepted but failed on chain with `resource_limit_exceeded` (tx `1ba22e2ee88dc01287f16462fd4798d13030337fb86445745d8317ad565bbcd2`), although simulation had passed. The Blend withdraw inside `unpin` needs more CPU than simulation reports. Fix: `withHeadroom` (1.5x instructions and resource fee, unit-tested), now used by the website's wallet calls and by the integration test. The pin left behind by the failed run was unpinned by hand (tx `a60d8041323d08dde695b985e4660aea8a0c1a92e93b1d8b1529f2ef13df0ddb`, 275,723,845 returned for 275,694,912).

## Known gaps

- Wallet-signed pin / renew / unpin from the website (Stellar Wallets Kit) has **not** been exercised: it needs a funded testnet wallet and a human to approve. The read paths are verified against the live RPC.
- No fuzzing, no audit. Do not use with real funds.
