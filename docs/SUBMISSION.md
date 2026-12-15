# DoraHacks submission text (Stellar Hacks: Full Orbit)

Copy each block into the matching field of the form. The human submits it.

**Project name:** Aion

**One-line pitch:** Pay once, and your Soroban data stays alive: the deposit earns yield in a real Blend pool, the yield pays whoever renews the rent, and the principal is never spent.

**Track:** none. The listings say any project built on Stellar testnet or mainnet qualifies; choose the general entry. (Unconfirmed against the live rules page: see docs/RULES.md.)

**Repository (public):** https://github.com/shinothelegend/aion
**Live site:** https://shinothelegend.github.io/aion/
**Video:** https://github.com/shinothelegend/aion/releases/tag/demo-video-v1 (95-second recording of the live site; the terminal run is `deployments/demo-run-2026-12-15.log`)

**Network and contracts (Stellar testnet only, no mainnet):**
- Main vault `CD6FSFI5KJAAPVP4LSVR2AMRTZEJZ7N6ILTGNXL7SG27CNDLEEIBYAUK`, pin tx `44df7102cfccbecf7c43c5221deb729ab49bc8caebaa470fdb4e9e6b37103cab`
- DEMO CADENCE vault `CD6ZDPTDOYSDRAPQVO64QP7Y72XJYHCMOW3BCUNC2PBONKCT3SGWQNHG` (record due every ~8 minutes; keeper fee not reimbursed there)
- Real Blend v2 testnet pool `CCEBVDYM32YNYCVNRXQKDFFPISJJCV557CDZEIRBEE4NCV4KHPQ44HGF`
- Demo run, paid touch tx `1488ad7373291c5d945fa4ba1ea9c187308c196af3654a81f04b4c180ac53dda`
- All hashes and what each proves: DEPLOYMENTS.md

**Description:** Soroban storage is rented; entries are archived when their TTL runs out, and nothing renews them. Aion turns "someone must keep paying" into one prepaid deposit, as Arweave's endowment does for storage. The vault prices a record by its measured rent, puts the deposit into a real Blend lending pool, and lets anyone call `touch` when the record is due. The TTL extension happens inside that call and the caller is paid only from yield above the principal; with no surplus the call is refused. The owner can unpin at any time and gets the principal back. Rent prices are admin-set but bounded (+-20 % per call, hard cap on the fee, cooldown).

**How to run / verify:** README "How to run", AGENTS.md; `scripts/demo.sh` runs the whole cycle on a fresh testnet vault in about 12 minutes and asserts every step; `scripts/test-contracts.sh` runs the 22 contract tests.

**Honest limits:** testnet only; not audited; the Blend testnet pool's yield is not a forecast; the admin sets rent prices within bounds (no oracle); the wallet-signed write path on the website has not been exercised end to end; no users.

**AI disclosure:** The code was written with Claude Code (Anthropic), test first, in this repository's git history inside the submission window. The reference design was drafted by an AI assistant on 14 Dec 2026 and re-created from scratch here. Design inspiration from public Dribbble screenshots was reference only; no third-party images are used, all artwork is original SVG and CSS.
