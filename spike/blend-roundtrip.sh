#!/usr/bin/env bash
# Day-1 spike: real Supply (type 0) and Withdraw (type 1) of 100 XLM on the Blend v2 TESTNET pool
# from the throwaway spike account. Prints tx links and the resulting positions.
set -euo pipefail
POOL=CCEBVDYM32YNYCVNRXQKDFFPISJJCV557CDZEIRBEE4NCV4KHPQ44HGF
XLM=CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC
ME=$(stellar keys address aion-spike)
AMT=1000000000 # 100 XLM in stroops
inv() { stellar contract invoke --id "$POOL" --source aion-spike --network testnet "$@"; }
bal() { stellar contract invoke --id "$XLM" --source aion-spike --network testnet --send no -- balance --id "$ME"; }
echo "balance before: $(bal)"
echo "== supply 100 XLM"
inv -- submit --from "$ME" --spender "$ME" --to "$ME" --requests "[{\"request_type\":0,\"address\":\"$XLM\",\"amount\":\"$AMT\"}]"
echo "== positions"; inv --send no -- get_positions --address "$ME"
echo "== withdraw 100 XLM"
inv -- submit --from "$ME" --spender "$ME" --to "$ME" --requests "[{\"request_type\":1,\"address\":\"$XLM\",\"amount\":\"$AMT\"}]"
echo "== positions after"; inv --send no -- get_positions --address "$ME"
echo "balance after: $(bal)"
