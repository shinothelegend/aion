#!/usr/bin/env bash
# Saves the live Blend v2 testnet pool interface (Rust form) so the adapter's types can be checked against it.
set -euo pipefail
stellar contract info interface --id CCEBVDYM32YNYCVNRXQKDFFPISJJCV557CDZEIRBEE4NCV4KHPQ44HGF --network testnet --output rust > "$(dirname "$0")/blend-pool-interface.rs"
wc -l "$(dirname "$0")/blend-pool-interface.rs"
