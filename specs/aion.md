# Aion contract spec (v0.1, 15 Dec 2026)

Changes from the build prompt's reference design, driven by the Day-1 spike (`judging/aion-idea.md`):

1. **Rent is priced by size.** Measured testnet rent is below 1 stroop per ledger for small entries, so a per-ledger `i128` cannot hold it. Config holds a linear model in **micro-stroops per ledger** (1 stroop = 1,000,000 µ):
   `rent_µ(size) = rent_base_micro + rent_byte_micro × (data_len + ENTRY_OVERHEAD)`.
   Spike fit (testnet, 15 Dec): base ≈ 24,700 µ, per byte ≈ 3,108 µ. `ENTRY_OVERHEAD` is a constant for the key and the pin's fixed fields.
2. **One entry per pin.** `Key::Pin(id) → Pin { owner, shares, principal, live_until, data }`. Every pin pays one rent floor, not two.
3. **Reimburse what the network charges.** A touch extends the entry to `now + extend_to`; the rent the keeper paid is for the ledgers added, `new_live_until − old_live_until`, so the reimbursement is `rent(size) × added_ledgers × (1 + bounty)`, plus a fixed `op_fee` (≈ 7,400 stroops measured: the non-rent part of an extend transaction).
4. **Ledgers per year is config**, not a constant (ledger close time can change by protocol upgrade).
5. **Trustless touch.** The extension happens inside `touch`, so payment and extension are atomic. No keeper registry, no attestations.

## Functions

| Function | Auth | Effect |
|---|---|---|
| `init(config)` | admin | one-time |
| `set_rent(base_micro, byte_micro, op_fee)` | admin | trust assumption: admin keeps rent current (future: oracle) |
| `quote(data_len) -> i128` | — | endowment for a record of `data_len` bytes |
| `pin(owner, id, data, endowment)` | owner | rejects underfunded / duplicate / oversize; deposits into the yield source; extends the entry to `now + extend_to` |
| `top_up(from, id, amount)` | from | adds principal (anyone may fund a pin) |
| `status(id) -> Status` | — | value, principal, surplus, live_until, due flag, next payout |
| `touch(keeper, id) -> i128` | keeper | only when due; pays only from surplus; extends; event |
| `unpin(owner, id) -> i128` | owner | returns all value, deletes the record |
| `read(id) -> Option<Bytes>` | — | |
| `config() -> Config` | — | |

Invariant tested everywhere: **after any touch, value ≥ principal.**
