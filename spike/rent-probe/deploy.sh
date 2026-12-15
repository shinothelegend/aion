#!/usr/bin/env bash
# Day-1 spike: build, deploy and fill the rent probe on TESTNET. Prints only public values.
set -euo pipefail
cd "$(dirname "$0")"
export CARGO_TARGET_DIR="$HOME/.cache/aion-target/rent-probe"
stellar keys ls | grep -qx aion-spike || stellar keys generate aion-spike --network testnet --fund
echo "spike account: $(stellar keys address aion-spike)"
stellar contract build
WASM="$CARGO_TARGET_DIR/wasm32v1-none/release/rent_probe.wasm"
ls -l "$WASM"
ID=$(stellar contract deploy --wasm "$WASM" --source aion-spike --network testnet)
echo "probe contract: $ID"
stellar contract invoke --id "$ID" --source aion-spike --network testnet -- put --n 1024
echo "$ID" > probe-id.txt
