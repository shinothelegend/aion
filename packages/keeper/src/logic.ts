/** Pure keeper decisions. No network, no secrets: everything here is unit-tested. */

/** What the keeper knows about one pin, from the vault's `status(id)` view. */
export interface PinView {
  /** 32-byte pin id, hex. */
  id: string;
  /** Ledger until which the pin's entry is alive (as stored by the vault). */
  liveUntil: number;
  /** value - principal, in stroops. Can be slightly negative from share rounding. */
  surplus: bigint;
  /** What a touch would pay the keeper right now, in stroops. */
  payout: bigint;
}

/** Due once live_until - latest <= threshold, exactly as the contract decides it. */
export function isDue(pin: PinView, latestLedger: number, threshold: number): boolean {
  return pin.liveUntil - latestLedger <= threshold;
}

/** Touch only when due and the yield above principal covers the whole reimbursement. */
export function shouldTouch(pin: PinView, latestLedger: number, threshold: number): boolean {
  return isDue(pin, latestLedger, threshold) && pin.surplus >= pin.payout && pin.surplus > 0n;
}

/** Earliest ledger at which any known pin becomes due, or null when nothing is pinned. */
export function nextCheckLedger(pins: PinView[], threshold: number): number | null {
  if (pins.length === 0) return null;
  return Math.min(...pins.map((p) => p.liveUntil)) - threshold;
}
