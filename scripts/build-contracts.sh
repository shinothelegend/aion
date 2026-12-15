#!/usr/bin/env bash
# Builds every contract to wasm32v1-none with stellar-cli (>= 30, required by soroban-sdk 30).
set -euo pipefail
cd "$(dirname "$0")/.."
export CARGO_TARGET_DIR="$HOME/.cache/aion-target/workspace"
stellar contract build "$@" 2>&1 | grep -Ev '^ℹ️ +(CARGO|cargo rustc)' || true
ls -l "$CARGO_TARGET_DIR"/wasm32v1-none/release/*.wasm
