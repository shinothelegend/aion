#!/usr/bin/env bash
# Owner exit on TESTNET: unpins <id> from <vault> as identity aion-owner and prints the amount returned.
# Usage: scripts/unpin-testnet.sh <VAULT_ID> <PIN_ID_HEX>
set -euo pipefail
VAULT=${1:?vault}; ID=${2:?id}
OWNER=$(stellar keys address aion-owner)
stellar contract invoke --id "$VAULT" --source aion-owner --network testnet --instruction-leeway 300000 -- unpin --owner "$OWNER" --id "$ID" 2>&1 | grep -E 'tx/|^"?[0-9]|rror'
