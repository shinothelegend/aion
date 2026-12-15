# Aion economics

Every number below is reproducible: `node scripts/economics.mjs` re-implements the vault's `required_endowment` and its 36-byte / 4 % cell equals the live on-chain quote (287,064,690 stroops, [DEPLOYMENTS.md](../DEPLOYMENTS.md)).

## What one record costs, once

The deposit `P` is sized so that yield alone pays rent, with a margin:

```
P = yearly_cost × (1 + bounty) / yield × (1 + safety)
yearly_cost = rent for a year (per-ledger rent × 6,307,200) + touches per year × op_fee
```

Main vault parameters: measured rent model (base 24,700 + 3,108 × entry bytes, micro-stroops per ledger), a record is a 308-byte overhead plus its data, one renewal every 2.5 million ledgers (about 145 days), op_fee 20,000 stroops, bounty 10 %, safety 50 %.

| Record | Entry on ledger | Yield 2 % | Yield 4 % (used for the quote) | Yield 8 % |
|---|---|---|---|---|
| 36 B | 344 B | 57.41 XLM | **28.71 XLM** | 14.35 XLM |
| 256 B | 564 B | 92.99 XLM | 46.50 XLM | 23.25 XLM |
| 1 KB | 1,332 B | 217.20 XLM | 108.60 XLM | 54.30 XLM |

The deposit is **not spent**. The owner can `unpin` at any time and receives principal plus whatever yield is left (proven on testnet: see the unpin rows in DEPLOYMENTS.md). What it costs is the yield forgone: at the 4 % sizing yield, a 36-byte record ties up 28.71 XLM and gives up about 1.15 XLM a year, which pays about 0.69 XLM of rent plus the keeper margin.

Rent here is the **measured** testnet price (spike: a 1 KB entry costs 3.419 stroops per ledger, a 64 B entry 0.435; [judging/aion-idea.md](../judging/aion-idea.md)), not a forecast of mainnet fees.

## If real yield falls below rent

The sizing assumes 4 %. If a venue pays less, nothing breaks silently:

- `touch` pays the keeper **only from surplus** (value above principal). When surplus cannot cover a payout the call is refused with `NoSurplus` and the principal is untouched. The unit test `touch_without_surplus_is_refused_and_principal_is_never_spent` and the demo step "touch with no surplus" show it.
- The record then stops being renewed (so it can lapse) until someone adds funds: **`top_up`** raises the principal, and anyone may call it for any pin.
- `status` shows it before it happens: `surplus` and `payout` are visible to anyone, and the web Record page prints how many days of rent the accrued surplus already covers.
- The owner can always `unpin` and take everything back.

So the failure mode is "stops being extended and warns first", never "principal spent".

## The testnet yield is not representative

The Blend testnet XLM reserve runs at about 97.5 % utilisation (above its configured max), so its supply rate is very high. Measured here: the main vault's first pin deposited 287,064,690 stroops at ledger 6,259,196 and was unpinned at ledger 6,260,020 (68.7 minutes later) for 287,157,322, i.e. +92,632 stroops, which annualises to roughly 250 % a year. **That is a testnet artefact, not a forecast.** It is also why the demo vault's keeper can be paid from surplus every few minutes. Sizing keeps the conservative 4 %, and no claim of perpetual operation is made for a real yield source beyond the arithmetic above.

## Demo cadence is a different economy

The short-cadence demo vault renews every 100 ledgers (about 8 minutes) with `op_fee` 0 so that a keeper can be watched working within minutes. At that cadence a real network fee (about 17,800 stroops per touch, measured) would exceed the payout, so a demo keeper is **not** reimbursed its fee. The main vault prices the fee into both the quote and every payout. Demo vaults are labelled `DEMO CADENCE` wherever they appear.
