# Deployments (Stellar **testnet** only)

Machine-readable copies with every transaction hash: `deployments/testnet-*.json`, raw CLI logs in `deployments/testnet-*.log`.
Explorer: `https://stellar.expert/explorer/testnet/contract/<ID>` and `/tx/<HASH>`.

| Name | Purpose | Vault | Blend adapter | extend_to / threshold | Status |
|---|---|---|---|---|---|
| main | real parameters: renew every ~144 days, TTL ~174 days | `CDU6JEEM36RUYBDEXJG5TWAVLV4PS3ILTTJE3R2OX7X4WXWWUUR3SQZ2` | `CBL2RDUCW4QQ4OJOM5W7NYISEVXEP2AODLP43J5NPW4FQ2V7NJDVU333` | 3,000,000 / 500,000 | live |
| feeprobe | measures the real fee of one `touch` (op fee set to 0, renews every 50 ledgers) | `CCMGJVC4ZHXYF5GMNDQV2Z7HGKRXTEBKRFRPHYUMCXBFIV2VDCQZFK7M` | `CA4E2UEYMNMEXP5AJ4SFK4O522CWCCTVCFH4QSYRPXYBND4YQJTXWIHK` | 130,000 / 129,950 | measurement only |
| v0 | first deploy (entry overhead under-priced) | `CDLFHGNOIOR4YK2NPMQMB42PLCKR6G3YKNMRAWNOHSQHL7LGGYOP63SQ` | `CDLOSLUTYONN2VWYXT53TLHMPMQBVJUAFUXLJF5MKAY7WL33IB73CKPF` | 3,000,000 / 500,000 | superseded; its one pin was unpinned |

All deployments use: Blend v2 testnet pool `CCEBVDYM32YNYCVNRXQKDFFPISJJCV557CDZEIRBEE4NCV4KHPQ44HGF`, token = native XLM SAC `CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC`, admin `GAAZ2A5EUGZ3TM5SQXXG6NJ2L74FKMHIP24LVQDV6QAWTSPCVZPAKNQB`, sizing yield 4 %, safety 50 %, bounty 10 %.

## On-chain proof so far (15 Dec 2026)

| Step | Deployment | Tx |
|---|---|---|
| pin (36-byte record, quote 21.43 XLM, into Blend) | v0 | `e9a8a147f4f9f0b43e2351dd2800dc18705792fe9d842add8203ac7008e90dcb` |
| real entry measured: 344 B, TTL exactly = stored `live_until` (`spike/rent-measure/pin-entry.mjs`) | v0 | read-only |
| unpin: 214,349,683 back for 214,347,335 in (principal + Blend yield) | v0 | `ea224d7957520a03a2a320a20256e62f58fff0da5084d431d5150e41a64c3ac3` |
| pin | feeprobe | `068331b410a934a7672268cde116ae7943ad9cc3240db5668b334e64e75357f2` |
| touch before due → refused with `NotDue` (#5) in simulation | feeprobe | none (refused before submission) |
| **touch when due**: TTL 6,389,128 → 6,389,187, keeper paid 75 stroops from surplus, surplus still positive after; network fee charged **17,827 stroops** | feeprobe | `7ab1e5c7fa043557693700516389ffd26fc3d436bebfe3319b44cf9d786a72c8` |
| `set_rent` op fee → 20,000 stroops (measured 17,827 + margin); quote for 36 B = 28.71 XLM | main | `7727677ce9c1cfbdd44770046d7d0cbc1b4a22a68a14ac583c67c83426c372c5` |
| pin the long-lived demo record (due ~144 days later; ages for the "forever" proof) | main | `7f1706cf44ac19e21385d47ddc1e2116ca9629b3b5400f4aa3c7377e8825b7d5` |

Note on frequent renewal: every touch costs ~0.0018 XLM in network fees, which the endowment must also fund. That is why the quote rises steeply for short renewal cadences, and why `main` renews only every ~144 days.
