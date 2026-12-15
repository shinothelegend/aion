#!/usr/bin/env bash
# Day-1 spike: withdraw the whole spike position (amount above the position is clamped by Blend v2).
# --instruction-leeway: interest accrues between simulation and submission, so the simulated budget can be a few instructions short.
set -euo pipefail
POOL=CCEBVDYM32YNYCVNRXQKDFFPISJJCV557CDZEIRBEE4NCV4KHPQ44HGF
XLM=CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC
ME=$(stellar keys address aion-spike)
inv() { stellar contract invoke --id "$POOL" --source aion-spike --network testnet "$@"; }
echo "== withdraw all"
inv --instruction-leeway 200000 -- submit --from "$ME" --spender "$ME" --to "$ME" --requests "[{\"request_type\":1,\"address\":\"$XLM\",\"amount\":\"2000000000\"}]"
echo "== positions after"; inv --send no -- get_positions --address "$ME"
echo "balance after: $(stellar contract invoke --id "$XLM" --source aion-spike --network testnet --send no -- balance --id "$ME")"
echo "== reserve b_rate now"; inv --send no -- get_reserve --asset "$XLM" | grep -o '"b_rate":"[0-9]*"'
