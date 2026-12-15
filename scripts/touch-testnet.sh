#!/usr/bin/env bash
# Keeper touch on TESTNET as identity aion-keeper: shows status, touches, then prints the fee the network charged.
# Usage: scripts/touch-testnet.sh <deployment-name> <PIN_ID_HEX>
set -euo pipefail
cd "$(dirname "$0")/.."
NAME=${1:?deployment}; ID=${2:?id}
VAULT=$(grep -o '"vault": "[A-Z0-9]*"' "deployments/testnet-$NAME.json" | cut -d'"' -f4)
KEEPER=$(stellar keys address aion-keeper)
inv() { stellar contract invoke --id "$VAULT" --source aion-keeper --network testnet "$@"; }
echo "before: $(inv --send no -- status --id "$ID" 2>/dev/null)"
OUT=$(inv --instruction-leeway 300000 -- touch --keeper "$KEEPER" --id "$ID" 2>&1) || { echo "$OUT" | grep -E 'rror|Contract, #' | head -5; exit 1; }
echo "$OUT" | grep -E 'tx/|^"?[0-9]' | tee -a "deployments/testnet-$NAME.log"
TX=$(echo "$OUT" | grep -o 'tx/[0-9a-f]\{64\}' | head -1 | cut -d/ -f2)
echo "after:  $(inv --send no -- status --id "$ID" 2>/dev/null)"
curl -s -X POST https://soroban-testnet.stellar.org -H 'Content-Type: application/json' \
  -d "{\"jsonrpc\":\"2.0\",\"id\":1,\"method\":\"getTransaction\",\"params\":{\"hash\":\"$TX\",\"xdrFormat\":\"json\"}}" \
  | grep -o '"fee_charged":"\?[0-9]*' | head -1
