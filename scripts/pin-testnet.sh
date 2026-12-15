#!/usr/bin/env bash
# Pins one record on a TESTNET deployment from identity aion-owner, paying exactly the live quote.
# Usage: scripts/pin-testnet.sh <deployment-name> "<record text>"
set -euo pipefail
cd "$(dirname "$0")/.."
NAME=${1:?deployment}; TEXT=${2:?record}
VAULT=$(grep -o '"vault": "[A-Z0-9]*"' "deployments/testnet-$NAME.json" | cut -d'"' -f4)
OWNER=$(stellar keys address aion-owner)
HEX=$(printf '%s' "$TEXT" | xxd -p | tr -d '\n')
ID=$(printf '%s' "$TEXT" | sha256sum | cut -d' ' -f1)
LEN=$(printf '%s' "$TEXT" | wc -c)
inv() { stellar contract invoke --id "$VAULT" --source aion-owner --network testnet "$@"; }
Q=$(inv --send no -- quote --data_len "$LEN" 2>/dev/null | tr -d '"')
echo "record ${LEN} B  id $ID  quote $Q stroops"
inv -- pin --owner "$OWNER" --id "$ID" --data "$HEX" --endowment "$Q" 2>&1 | grep -E 'tx/|^[0-9]|error|Error' | tee -a "deployments/testnet-$NAME.log"
inv --send no -- status --id "$ID" 2>/dev/null
