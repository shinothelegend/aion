# Deployments (Stellar **testnet** only)

Machine-readable copies with every transaction hash: `deployments/testnet-*.json`; raw CLI logs: `deployments/testnet-*.log`.
Explorer: `https://stellar.expert/explorer/testnet/contract/<ID>` and `/tx/<HASH>`.
Nothing here is mainnet.

## Current deployments (bounded `set_rent` contract)

| Name | Purpose | Vault | Blend adapter | extend_to / threshold | op_fee |
|---|---|---|---|---|---|
| **main** | real parameters: a renewal about every 145 days, TTL about 174 days | `CD6FSFI5KJAAPVP4LSVR2AMRTZEJZ7N6ILTGNXL7SG27CNDLEEIBYAUK` | `CAO75NPYCZW6YGEYJCG3O7ZL7I6Y45XSB4FW7P3LBR3PU5KOXICA7Y6Y` | 3,000,000 / 500,000 | 20,000 stroops (measured network fee 17,827 + margin) |
| **DEMO CADENCE** | a record is due every 100 ledgers (about 8 minutes) so the bot can be watched. **The keeper's network fee is not reimbursed here (op_fee 0).** | `CD6ZDPTDOYSDRAPQVO64QP7Y72XJYHCMOW3BCUNC2PBONKCT3SGWQNHG` | `CATCZIIPVUU6BTXGBLPHLLX5R3MLHSGLAIG2325V6JQ22M7XNYNOUMMK` | 130,000 / 129,900 | 0 |

Shared by all: Blend v2 testnet pool `CCEBVDYM32YNYCVNRXQKDFFPISJJCV557CDZEIRBEE4NCV4KHPQ44HGF`, token = native XLM SAC `CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC`, admin `GAAZ2A5EUGZ3TM5SQXXG6NJ2L74FKMHIP24LVQDV6QAWTSPCVZPAKNQB`, sizing yield 4 %, safety 50 %, bounty 10 %, `rent_step_bps` 2000 (+-20 % per `set_rent`), `max_op_fee` 100,000 stroops, `rent_cooldown` 100,000 ledgers (main) / 5 (demo).

### What is pinned and what the vault says about it

Printed by `npm run report` in `packages/keeper` (the vault's own `status` view) at ledger 6,260,466 to 6,260,468 on 15 Dec 2026. Principal is the deposit, never spent; "value" is what the pin's shares are worth in Blend; surplus = value - principal is the only money a keeper can be paid from.

Main vault:

| pin | principal (stroops) | value | surplus | paid touches | value >= principal |
|---|---|---|---|---|---|
| `a049580e…2020` (`deed:lot-42/plan-7/owner-hash:9f2c1a`, 344 B) | 287,064,690 | 287,113,830 | 49,140 | 0 (not due for ~174 days) | yes |

DEMO CADENCE vault (the keeper bot is running against it):

| pin | principal | value | surplus | paid touches (stroops paid) | value >= principal |
|---|---|---|---|---|---|
| `d83fb7f4…` | 282,972,443 | 283,019,485 | 47,042 | 3 (378) | yes |
| `41abd0ee…` | 282,972,443 | 283,019,257 | 46,814 | 3 (378) | yes |
| `2dcc11d1…` | 282,972,443 | 283,019,154 | 46,711 | 3 (395) | yes |

Right after a pin, surplus is -1 to -3 stroops from share rounding until the pool accrues interest; that is why the report prints the shortfall instead of hiding it. The Blend testnet pool runs at about 97.5 % utilisation, so these yields are **not** a forecast.

## Transactions and what each proves

| Tx | Vault | What it proves |
|---|---|---|
| pin [`44df7102…3cab`](https://stellar.expert/explorer/testnet/tx/44df7102cfccbecf7c43c5221deb729ab49bc8caebaa470fdb4e9e6b37103cab) | main | a 36-byte record is pinned for the quoted 28.7065 XLM, deposited into the real Blend pool; `live_until` 9,260,030 |
| pins [`d61897e4…`](https://stellar.expert/explorer/testnet/tx/d61897e4729d3892e119430e966ef44669192f4ad787a14bc67b37ee89247a35), [`1bde8d0f…`](https://stellar.expert/explorer/testnet/tx/1bde8d0f58cf5a0be141798f3a1e2fc41b5fbed4929816c79fa013086eb33a34), [`e30033a0…`](https://stellar.expert/explorer/testnet/tx/e30033a0af526eea3b27016b135dba524955643df6b9940fafeaa5c15b19f0b3) | demo | three DEMO CADENCE records for the keeper bot |
| paid touches by the bot | demo | every line of [`deployments/keeper-log.jsonl`](deployments/keeper-log.jsonl) is one real paid touch with its explorer link (the bot runs continuously; lines that carry no `vault` field come from earlier vaults) |
| **`scripts/demo.sh` run**, log [`deployments/demo-run-2026-12-15.log`](deployments/demo-run-2026-12-15.log) | fresh vault `CBJOSXPEGHYH3HCRMQHICOGH5XASHBUINEKEGTTJKFYN6TEKP54B4LOR` | the whole cycle with every assertion passing (below) |

The demo run (quote 278,929,365 stroops for a 29-byte record):

| Step | Tx | Proves |
|---|---|---|
| pin | [`4db2366c…`](https://stellar.expert/explorer/testnet/tx/4db2366c19d22a23810c945629e9984d240ddb80f101e1beb4eaee72539171d8) | deposit exactly the quote into Blend |
| early touch | none (refused in simulation) | `NotDue` (#5): nobody can renew before the threshold |
| `set_rent` op_fee to the cap | [`8d630509…`](https://stellar.expert/explorer/testnet/tx/8d630509bad918d69c69c82e3530333485d079c68c05a003ad2d245d7a8ca652) | the admin can move the fee only within its cap |
| touch with no surplus | none (refused) | `NoSurplus` (#9): a payout larger than the yield is refused, principal untouched |
| `set_rent` op_fee 100,001 | none (refused) | `OutOfBounds` (#12): the hard cap holds |
| restore op_fee | [`085b80d9…`](https://stellar.expert/explorer/testnet/tx/085b80d9e02392cc9ee91f4c30716961e613df03d786b9ba8922b40e273c0129) | |
| **paid touch** | [`1488ad73…`](https://stellar.expert/explorer/testnet/tx/1488ad7373291c5d945fa4ba1ea9c187308c196af3654a81f04b4c180ac53dda) | TTL `live_until` 6,390,349 to 6,390,455; keeper paid 125 stroops, at most the surplus (11,470); value 278,940,818 stays above principal 278,929,365 |
| unpin | [`4dc4949d…`](https://stellar.expert/explorer/testnet/tx/4dc4949d2e3045aebfb09c8a62158e0121d3da9454266d6b6aa4c36d8b7e5cda) | 278,940,928 stroops returned for a deposit of 278,929,365 |

Two earlier attempts of this run (logs `deployments/demo-run-2026-12-15-attempt1.log` and `-attempt2.log`) passed steps 1 to 8 and failed at unpin; I fixed the script (instruction headroom for the Blend withdraw, and a loud failure on early exit) and kept the logs. Their deposits were returned by hand (txs `89384ead…`, in the attempt logs).

### Unpins that returned the deposit plus yield (retired vaults)

| Pin | Tx | Returned for deposit |
|---|---|---|
| old main record | `c3190009fcb1069ffb1668ab8e9636f67a3efd12e0870aa35262088b515716be` | 287,157,322 for 287,064,690 (ledgers 6,259,196 to 6,260,020) |
| old demo records | `fc8ccb82…`, `279bfa8f…`, `dda8ccc4…` | 282,989,053 / 282,989,047 / 282,988,930 for 282,972,443 each |

## Superseded and measurement-only deployments (kept for the record, not in use)

| Name | Why it exists | Vault | Status |
|---|---|---|---|
| main-v1 | first long-lived vault; `set_rent` was **unbounded** | `CDU6JEEM36RUYBDEXJG5TWAVLV4PS3ILTTJE3R2OX7X4WXWWUUR3SQZ2` | superseded; its pin was unpinned |
| demo-v1 | first DEMO CADENCE vault, unbounded `set_rent` | `CA6XXX5SVS56DQ6VNTRYLZLNUIDZLPHKMOWP4ROBUXLETE3QDYGUCKTU` | superseded; pins unpinned |
| feeprobe | measured the real network fee of one `touch`: **17,827 stroops** (tx `7ab1e5c7fa043557693700516389ffd26fc3d436bebfe3319b44cf9d786a72c8`) | `CCMGJVC4ZHXYF5GMNDQV2Z7HGKRXTEBKRFRPHYUMCXBFIV2VDCQZFK7M` | **measurement only** |
| v0 | first deploy, entry overhead under-priced (tx `e9a8a147…0dcb`) | `CDLFHGNOIOR4YK2NPMQMB42PLCKR6G3YKNMRAWNOHSQHL7LGGYOP63SQ` | superseded; unpinned |
| demo-run-<stamp> | vaults deployed by `scripts/demo.sh` runs (`deployments/testnet-demo-run-*.json`) | one per run | throwaway; deposits returned |

Note on frequent renewal: every touch costs about 0.0018 XLM in network fees, which the endowment must also fund. That is why the quote rises steeply for short renewal cadences, and why `main` renews only every ~145 days.
