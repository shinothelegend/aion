#!/usr/bin/env bash
# Deploys one Aion vault + Blend adapter pair to TESTNET and initialises both.
# Usage: scripts/deploy-testnet.sh <name> <extend_to> <threshold>
#   name: label for this deployment (e.g. "main" or "demo"), written to deployments/testnet-<name>.json
# Optional env: OP_FEE, YIELD_BPS, RENT_BASE_MICRO, RENT_BYTE_MICRO, and the set_rent bounds RENT_STEP_BPS (default 2000 = +-20% per call),
#   MAX_OP_FEE (default 100000 stroops, a hard cap) and RENT_COOLDOWN (default 100000 ledgers between set_rent calls).
# Keys stay in the stellar CLI keystore (identity aion-deployer); only public values are printed.
set -euo pipefail
cd "$(dirname "$0")/.."
NAME=${1:?name}; EXTEND_TO=${2:?extend_to}; THRESHOLD=${3:?threshold}
NET=testnet
POOL=${BLEND_POOL_ID:-CCEBVDYM32YNYCVNRXQKDFFPISJJCV557CDZEIRBEE4NCV4KHPQ44HGF}
XLM=${XLM_SAC_ID:-CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC}
RENT_BASE=${RENT_BASE_MICRO:-24700}; RENT_BYTE=${RENT_BYTE_MICRO:-3108}; OP_FEE=${OP_FEE:-7400}
ADMIN=$(stellar keys address aion-deployer)
W="$HOME/.cache/aion-target/workspace/wasm32v1-none/release"
LOG="deployments/testnet-$NAME.log"; mkdir -p deployments; : > "$LOG"

run() { "$@" 2>&1 | tee -a "$LOG" | grep -v '^ℹ️' ; }
txs() { grep -o 'tx/[0-9a-f]\{64\}' "$LOG" | sed 's|tx/||'; }

scripts/build-contracts.sh >/dev/null
ADAPTER=$(stellar contract deploy --wasm "$W/blend_adapter.wasm" --source aion-deployer --network $NET 2>>"$LOG" | tail -1)
VAULT=$(stellar contract deploy --wasm "$W/aion.wasm" --source aion-deployer --network $NET 2>>"$LOG" | tail -1)
echo "adapter $ADAPTER"; echo "vault   $VAULT"
run stellar contract invoke --id "$ADAPTER" --source aion-deployer --network $NET -- init --vault "$VAULT" --pool "$POOL" --asset "$XLM"
CONFIG=$(cat <<JSON
{"admin":"$ADMIN","token":"$XLM","yield_src":"$ADAPTER","rent_base_micro":"$RENT_BASE","rent_byte_micro":"$RENT_BYTE","op_fee":"$OP_FEE","ledgers_per_year":6307200,"yield_bps":${YIELD_BPS:-400},"safety_bps":5000,"bounty_bps":1000,"extend_to":$EXTEND_TO,"threshold":$THRESHOLD,"max_data":4096,"rent_step_bps":${RENT_STEP_BPS:-2000},"max_op_fee":"${MAX_OP_FEE:-100000}","rent_cooldown":${RENT_COOLDOWN:-100000}}
JSON
)
run stellar contract invoke --id "$VAULT" --source aion-deployer --network $NET -- init --config "$CONFIG"
cat > "deployments/testnet-$NAME.json" <<JSON
{
  "network": "testnet",
  "name": "$NAME",
  "vault": "$VAULT",
  "adapter": "$ADAPTER",
  "blend_pool": "$POOL",
  "token": "$XLM",
  "admin": "$ADMIN",
  "extend_to": $EXTEND_TO,
  "threshold": $THRESHOLD,
  "deployed_at": "$(date -u +%Y-%m-%dT%H:%M:%SZ)",
  "txs": [$(txs | sed 's/.*/"&"/' | paste -sd,)]
}
JSON
cat "deployments/testnet-$NAME.json"
