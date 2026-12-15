#!/usr/bin/env bash
# Admin: updates the rent model of a TESTNET deployment, then prints the new quote for a 36-byte record.
# Usage: scripts/set-rent-testnet.sh <deployment-name> <rent_base_micro> <rent_byte_micro> <op_fee_stroops>
set -euo pipefail
cd "$(dirname "$0")/.."
NAME=${1:?deployment}
VAULT=$(grep -o '"vault": "[A-Z0-9]*"' "deployments/testnet-$NAME.json" | cut -d'"' -f4)
stellar contract invoke --id "$VAULT" --source aion-deployer --network testnet -- set_rent \
  --rent_base_micro "${2:?base}" --rent_byte_micro "${3:?byte}" --op_fee "${4:?op_fee}" 2>&1 | grep -E 'tx/|rror' | tee -a "deployments/testnet-$NAME.log"
echo "quote(36 B) = $(stellar contract invoke --id "$VAULT" --source aion-deployer --network testnet --send no -- quote --data_len 36 2>/dev/null)"
