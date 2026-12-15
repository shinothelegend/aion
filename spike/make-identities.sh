#!/usr/bin/env bash
# Creates and friendbot-funds the TESTNET identities Aion needs (keys stay in the stellar CLI keystore; only public keys print).
set -euo pipefail
for k in aion-deployer aion-keeper aion-owner; do
  stellar keys ls | grep -qx "$k" || stellar keys generate "$k" --network testnet --fund
  echo "$k $(stellar keys address $k)"
done
