#!/usr/bin/env bash
# Day-1 spike: read-only checks against the live Blend v2 testnet pool (simulation only, nothing sent).
set -uo pipefail
POOL=CCEBVDYM32YNYCVNRXQKDFFPISJJCV557CDZEIRBEE4NCV4KHPQ44HGF
XLM=CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC
inv() { stellar contract invoke --id "$POOL" --source aion-spike --network testnet --send no -- "$@"; }
echo "== get_config";       inv get_config
echo "== get_reserve_list"; inv get_reserve_list
echo "== get_reserve XLM";  inv get_reserve --asset "$XLM"
echo "== pool fn list"; stellar contract info interface --id "$POOL" --network testnet --output rust 2>/dev/null | grep -E 'fn |pub struct Request|request_type|pub struct ReserveData|b_rate|pub [a-z_]+:' | head -80
