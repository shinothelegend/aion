#!/usr/bin/env bash
# Runs the contract tests in WSL with the target dir on the Linux filesystem (fast builds).
set -euo pipefail
cd "$(dirname "$0")/.."
export CARGO_TARGET_DIR="$HOME/.cache/aion-target/workspace"
cargo test --quiet "$@" 2>&1
