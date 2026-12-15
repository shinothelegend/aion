# Stellar Hacks: Full Orbit — rules as read from the live pages

Read on **15 Dec 2026, ~06:50 UTC** in a real browser (no login). The live pages win over anything in the build prompt.

Sources:
- Details: https://dorahacks.io/hackathon/stellar-hacks-full-orbit/detail
- Official rules (last updated 9 Dec 2026): https://dorahacks.io/hackathon/stellar-hacks-full-orbit/rules
- Resources: https://dorahacks.io/hackathon/stellar-hacks-full-orbit/resources
- Ideas: https://dorahacks.io/hackathon/stellar-hacks-full-orbit/ideas

## Confirmed facts

| Item | Live page says | Prompt's listing said | Match |
|---|---|---|---|
| Organiser | Sponsor: Stellar Development Foundation. Organizer: Stellar Hacks team. Platform: DoraHacks (not a sponsor) | SDF on DoraHacks | yes |
| Submissions open | 2026/12/14 20:00 (UTC+4) = **14 Dec 2026 16:00 UTC** | 14 Dec 16:00 UTC | yes |
| Deadline | 2026/12/30 00:00 (UTC+4) = **29 Dec 2026 20:00 UTC = 30 Dec 00:00 Asia/Dubai**. "The DoraHacks countdown is the official clock. Late submissions are not accepted." | 29 Dec 20:00 UTC | yes |
| Working deadline (ours) | **27 Dec 2026 20:00 UTC = 28 Dec 00:00 Asia/Dubai** | — | — |
| Theme / tracks | None. "No required theme, no required tech." | none | yes |
| Prize pool | $10,000, paid in XLM at a public market rate on the day sent; one prize per project | same | yes |
| Split | 1st $3,000 · 2nd $2,000 · 3rd $1,250 · 4th $1,000 · 5th $750 · 6th–10th $400 each. Fewer than ten eligible → rest not awarded | same | yes |
| Rubric (/100) | Working product 30 · Innovation 25 · Market fit 25 · Code quality 20. Ties → higher Working product | same | yes |
| Must-haves | Public GitHub/GitLab/Bitbucket repo with full source and a clear README (what, who for, how to run); runs on Stellar testnet or mainnet with **contract IDs or tx hashes**; a **"How to run"** section (or `AGENTS.md`) with setup steps, env vars (no secrets) and **the one command that starts the demo**, or a live link. Demo video **optional** | similar | yes, plus the "one command" / AGENTS.md detail |
| In-window rule | "Only work done during the submission period is scored. Your repository as it stood at the deadline is what gets judged." | same | yes |
| Honesty | "If something is unfinished or mocked, say so." "Anything the judges can't confirm counts as not done." | — | new |
| Disqualifiers | Gaming the judging, incl. **hidden or misleading content meant to influence evaluation**, fake or borrowed on-chain evidence, several accounts | — | new |
| Eligibility | 18+ and age of majority; not in/resident of Cuba, Iran, North Korea, Syria, Russian-controlled Ukraine, other comprehensively sanctioned places; not on SDN/UN/EU/UK lists; crypto legal where you live; not SDF staff/judge/family | same | yes |
| Winners (human-only) | Payee passes **Didit** ID + selfie + watchlist check; gives a Stellar address they control; W-9 or W-8BEN; all within **14 days** of notice | same | yes |
| License | You keep ownership; SDF gets a non-exclusive licence to show the submission | — | new |

## Versions the organiser says to build against (Resources tab)

- Mainnet and testnet run **Protocol 30 "Bell"**.
- **Stellar CLI 30.0.1**, **Soroban Rust SDK 30.0.0**, **JS SDK 17.4.0** (Node ≥ 22.12). Matches the prompt's pins.
- Protocol 26 "Yardstick" added "precise TTL control" — check in the spike whether this changes the "contract cannot read TTL" assumption in section G.
- Freighter is now **Varial**; wallet kit: Stellar Wallets Kit (https://stellarwalletskit.dev).
- Blend shipped **v2.1**; deployments: https://docs.blend.capital/mainnet-deployments
- RPC `queryEvents` (beta) exists alongside `getEvents`.
- Ecosystem DB for prior art: https://github.com/lumenloop/stellar-ecosystem-db

## Ideas tab: what is crowded

"Already built (a lot)": shielded pools and mixers, x402 paywalls, agent registries and marketplaces, ZK KYC gates, proof-of-reserves demos, Battleship or poker clones. Aion (endowment-funded state rent) is not in that list and not among the suggested ideas.

## What this changes for the build

1. Add a README **"How to run"** section with the single demo command (and an `AGENTS.md`).
2. Nothing hidden aimed at judges or AI graders, ever (disqualifier).
3. Video is optional: still worth making, but it is not on the critical path.
