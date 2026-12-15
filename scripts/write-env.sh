#!/usr/bin/env bash
# Writes the gitignored .env for the keeper from the stellar CLI keystore, WITHOUT printing any secret.
# Usage: scripts/write-env.sh <deployment-name>
set -euo pipefail
cd "$(dirname "$0")/.."
NAME=${1:?deployment}
VAULT=$(grep -o '"vault": "[A-Z0-9]*"' "deployments/testnet-$NAME.json" | cut -d'"' -f4)
umask 077
{
  echo "STELLAR_RPC_URL=https://soroban-testnet.stellar.org"
  echo "AION_VAULT_ID=$VAULT"
  echo "KEEPER_SECRET=$(stellar keys secret aion-keeper)"
} > .env
git check-ignore -q .env && echo ".env written for '$NAME' (gitignored; secret not printed)"
