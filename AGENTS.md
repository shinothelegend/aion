# AGENTS.md

Aion: endowment-funded permanent Soroban state. **Stellar testnet only.**

## Run

```bash
scripts/test-contracts.sh     # cargo test for the workspace (run in WSL on Windows)
scripts/build-contracts.sh    # stellar contract build -> aion.wasm, blend_adapter.wasm
```

Requires Rust + `wasm32v1-none`, stellar-cli >= 30, soroban-sdk 30.0.0 (pinned).

## Rules for changes

- Test first. Chain-touching tests use the real testnet; the only stand-in is the `TestYield` venue in `contracts/aion/src/test.rs`, for our own `YieldSource` interface, with the real Blend adapter exercised on testnet.
- Never commit secrets. Keys live in the `stellar` CLI keystore or a gitignored `.env`.
- Do not claim mainnet use, or "perpetual" without a real yield source. Say what is unfinished.
- Deployment addresses and tx hashes go in `DEPLOYMENTS.md`.
