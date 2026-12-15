#!/usr/bin/env bash
# One command, whole cycle, on Stellar TESTNET. Deploys a FRESH vault with DEMO CADENCE (a record is due
# every 100 ledgers, about 8 minutes, instead of every ~144 days) so the cycle can be watched in one sitting.
#
#   quote -> pin -> early touch (must be refused: NotDue) -> wait until due
#   -> touch with no surplus (must be refused: NoSurplus; set_rent beyond its cap refused: OutOfBounds) -> touch (paid from surplus only, TTL moves) -> unpin
#
# Prints every tx hash, asserts each step, exits non-zero on the first failed assertion.
# Needs the stellar CLI >= 30 and funded testnet identities aion-deployer, aion-owner, aion-keeper
# (spike/make-identities.sh). Takes about 12 minutes. Costs nothing lasting: the deposit is returned by unpin.
set -euo pipefail
cd "$(dirname "$0")/.."
export CARGO_TARGET_DIR="${CARGO_TARGET_DIR:-$HOME/.cache/aion-target/workspace}"
STAMP=$(date -u +%Y%m%d-%H%M)
NAME="demo-run-$STAMP"
LOG="deployments/demo-run-$(date -u +%Y-%m-%d).log"
mkdir -p deployments
exec > >(tee -a "$LOG") 2>&1

NET=testnet
step() { echo; echo "== $*"; }
DONE=""
fail() { DONE=1; echo "ASSERTION FAILED: $*"; exit 1; }
# Any early end (a command failing under set -e, a killed pipe) must not look like success.
trap 'rc=$?; if [ -z "$DONE" ]; then echo "ASSERTION FAILED: the script ended early (exit $rc) before the last step"; exit 1; fi' EXIT
txof() { grep -o 'tx/[0-9a-f]\{64\}' | tail -1 | sed 's|tx/||'; }
explorer() { echo "   tx https://stellar.expert/explorer/testnet/tx/$1"; }
# status field from the JSON the vault prints (values are quoted integers or plain numbers/booleans)
field() { echo "$1" | grep -o "\"$2\":\"\?[^,}\"]*" | head -1 | sed 's/.*://; s/"//g'; }

echo "Aion demo run $STAMP on Stellar $NET. DEMO CADENCE: extend_to 130000, threshold 129900 (due every 100 ledgers), op_fee 0."
echo "This is a short-cadence demo vault, not the main vault's ~144-day cadence."

step "1. Deploy a fresh vault + Blend adapter (DEMO CADENCE)"
# DEMO CADENCE: op_fee 0, set_rent may be called every 5 ledgers (the main vault: once per 100000), op_fee capped at 100000.
OP_FEE=0 MAX_OP_FEE=100000 RENT_COOLDOWN=5 scripts/deploy-testnet.sh "$NAME" 130000 129900 >/dev/null
VAULT=$(grep -o '"vault": "[A-Z0-9]*"' "deployments/testnet-$NAME.json" | cut -d'"' -f4)
echo "   vault $VAULT"
inv()  { stellar contract invoke --id "$VAULT" --network $NET "$@"; }

OWNER=$(stellar keys address aion-owner); KEEPER=$(stellar keys address aion-keeper)
TEXT="demo-run:$STAMP:record"
HEX=$(printf '%s' "$TEXT" | xxd -p | tr -d '\n'); ID=$(printf '%s' "$TEXT" | sha256sum | cut -d' ' -f1); LEN=$(printf '%s' "$TEXT" | wc -c)

step "2. Quote for a $LEN-byte record"
Q=$(inv --source aion-owner --send no -- quote --data_len "$LEN" 2>/dev/null | tr -d '"')
echo "   quote $Q stroops"; [ "$Q" -gt 0 ] || fail "quote must be positive"

step "3. Pin (deposit exactly the quote into the real Blend pool)"
OUT=$(inv --source aion-owner -- pin --owner "$OWNER" --id "$ID" --data "$HEX" --endowment "$Q" 2>&1); echo "$OUT" | grep -E 'tx/' || true
explorer "$(echo "$OUT" | txof)"
S0=$(inv --source aion-owner --send no -- status --id "$ID" 2>/dev/null)
echo "   status $S0"
LIVE0=$(field "$S0" live_until); PRINCIPAL=$(field "$S0" principal)
[ "$PRINCIPAL" = "$Q" ] || fail "principal $PRINCIPAL != quote $Q"

step "4. Early touch must be refused with NotDue (Error #5)"
if OUT=$(inv --source aion-keeper -- touch --keeper "$KEEPER" --id "$ID" 2>&1); then fail "early touch succeeded"; fi
echo "$OUT" | grep -q '#5' || fail "expected Error(Contract, #5) NotDue, got: $OUT"
echo "   refused as expected: NotDue"

step "5. Admin raises op_fee to its cap (100000 stroops = 0.01 XLM) so one payout exceeds the few thousand stroops of surplus a pin earns in 8 minutes (shows the NoSurplus guard)"
OUT=$(inv --source aion-deployer -- set_rent --rent_base_micro 24700 --rent_byte_micro 3108 --op_fee 100000 2>&1); explorer "$(echo "$OUT" | txof)"

step "6. Wait until the record is due (up to ~9 minutes)"
for _ in $(seq 1 60); do
  S=$(inv --source aion-owner --send no -- status --id "$ID" 2>/dev/null)
  [ "$(field "$S" due)" = "true" ] && break
  echo "   not due yet (live_until $LIVE0), $(date -u +%H:%M:%S)"; sleep 20
done
[ "$(field "$S" due)" = "true" ] || fail "record never became due"

step "7. Touch with no surplus must be refused with NoSurplus (Error #9); principal stays untouched"
if OUT=$(inv --source aion-keeper -- touch --keeper "$KEEPER" --id "$ID" 2>&1); then fail "touch succeeded without surplus"; fi
echo "$OUT" | grep -q '#9' || fail "expected Error(Contract, #9) NoSurplus, got: $OUT"
echo "   refused as expected: NoSurplus"

step "7b. The admin cannot go past the cap: op_fee 100001 must be refused with OutOfBounds (Error #12)"
if OUT=$(inv --source aion-deployer -- set_rent --rent_base_micro 24700 --rent_byte_micro 3108 --op_fee 100001 2>&1); then fail "set_rent above the cap succeeded"; fi
echo "$OUT" | grep -q '#12' || fail "expected Error(Contract, #12), got: $OUT"
echo "   refused as expected: OutOfBounds"

step "8. Admin restores op_fee to 0, then the keeper's touch is paid from surplus only"
OUT=$(inv --source aion-deployer -- set_rent --rent_base_micro 24700 --rent_byte_micro 3108 --op_fee 0 2>&1); explorer "$(echo "$OUT" | txof)"
SB=$(inv --source aion-owner --send no -- status --id "$ID" 2>/dev/null); SURPLUS_BEFORE=$(field "$SB" surplus)
OUT=$(inv --source aion-keeper -- touch --keeper "$KEEPER" --id "$ID" 2>&1); echo "$OUT" | grep -E 'tx/' || true
TOUCH_TX=$(echo "$OUT" | txof); explorer "$TOUCH_TX"
PAID=$(echo "$OUT" | grep -E '^"?[0-9]+"?$' | tail -1 | tr -d '"')
S1=$(inv --source aion-owner --send no -- status --id "$ID" 2>/dev/null)
echo "   keeper paid $PAID stroops; status $S1"
LIVE1=$(field "$S1" live_until); VALUE1=$(field "$S1" value); SURPLUS1=$(field "$S1" surplus)
[ "${PAID:-0}" -gt 0 ] || fail "keeper was not paid"
[ "$LIVE1" -gt "$LIVE0" ] || fail "TTL did not move ($LIVE0 -> $LIVE1)"
[ "$PAID" -le "$SURPLUS_BEFORE" ] || fail "paid $PAID exceeds surplus $SURPLUS_BEFORE"
[ "$VALUE1" -ge "$PRINCIPAL" ] || fail "value $VALUE1 fell below principal $PRINCIPAL"
echo "   live_until $LIVE0 -> $LIVE1; value $VALUE1 >= principal $PRINCIPAL; paid $PAID <= surplus $SURPLUS_BEFORE"

step "9. Unpin: the owner gets the deposit back"
# Same flag as scripts/unpin-testnet.sh: the Blend withdraw inside unpin needs extra instruction headroom.
OUT=$(inv --source aion-owner --instruction-leeway 300000 -- unpin --owner "$OWNER" --id "$ID" 2>&1) || { echo "$OUT" | grep -E 'rror|panic|limit|budget|exceeded' | head -8; fail "unpin failed"; }
explorer "$(echo "$OUT" | txof)"
RET=$(echo "$OUT" | grep -E '^"?[0-9]+"?$' | tail -1 | tr -d '"')
[ "$RET" -ge "$PRINCIPAL" ] || fail "returned $RET < principal $PRINCIPAL"
echo "   returned $RET stroops for a deposit of $PRINCIPAL"

DONE=1
echo; echo "ALL ASSERTIONS PASSED. Vault $VAULT. Log: $LOG"
