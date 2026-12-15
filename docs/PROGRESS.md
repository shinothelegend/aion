# Progress against the finishing brief

One line per priority: what changed, the commit, the evidence.


- **P0** (c9910ac, 56e560f): README accurate and reordered, CI badge, gitleaks over full history clean (allowlist for the public XLM token id, `docs/SKILLS-CHECK.md`), CI green, repo public with About box and topics. **Not done: LICENSE**, the copyright holder name has not been supplied.
- **P1** (e630113, d0ebcaa, 90375b2, 7dd781e): `scripts/demo.sh` passes on testnet, last run `deployments/demo-run-2026-12-15.log` (NotDue, NoSurplus, OutOfBounds refused; paid touch moved `live_until` 6,390,349 to 6,390,455; unpin returned 278,940,928 for 278,929,365). Two earlier attempts failed at unpin and are kept as logs. Keeper bot running on the DEMO CADENCE vault, many paid touches in `deployments/keeper-log.jsonl`. Real-testnet integration test written; see TESTING.md for its recorded result. `npm run report` prints principal/value/surplus per pin; numbers are in DEPLOYMENTS.md.
- **P2** (d3c75b7, 0b7632d, 9431d9b, 2022ddd): `set_rent` bounded (+-20 % per call, `op_fee` cap fixed at init, cooldown) with 6 new tests and redeployed; comparison table with sources and "not checked"; `docs/ECONOMICS.md`; market-fit paragraph with numbers; runway line on the Record page with tested helpers.
- **P3** (529661d, 011d15b, 22884c0, 8c95bca, a290765): `cargo fmt --check` and `cargo clippy -D warnings` clean and in CI; `tsc` clean; web parser tests use real saved testnet responses; AGENTS.md and README agree; `spike/README.md`; `TESTING.md`; old deployments labelled superseded; integration test as a manual workflow.
- **P4** (02e55c1, 56e560f): screenshots of home, Pin, Record, Keeper board at 1440 and 375 (2x) in `docs/screens/`; 95-second screen recording of the live site as a release asset (website only, no terminal footage); README top order done; `docs/SUBMISSION.md`.
- **UI override** (3dc6d86, b719bfd): original animated SVG and CSS artwork (flipping hourglass with orbiting satellites, sand gauge, step cards that draw in, count-up numbers, sand bars). Nothing copied from the Dribbble library. Reduced motion is respected.
