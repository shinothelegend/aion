/** One keeper pass: learn pins from events, ask the vault about each, touch what is due and funded. */
import type { Chain } from "./chain.ts";
import { shouldTouch, type PinView } from "./logic.ts";

export interface TouchRecord {
  at: string;
  id: string;
  txHash: string;
  paidStroops: string;
  explorer: string;
}

export interface KeeperState {
  /** Pin ids seen in Pinned events and not yet known to be unpinned. */
  known: Set<string>;
  /** Next ledger to scan events from. */
  cursor: number;
}

export interface PassResult {
  touched: TouchRecord[];
  checked: number;
  skipped: Array<{ id: string; reason: string }>;
}

export async function runPass(chain: Chain, state: KeeperState, now: () => Date = () => new Date()): Promise<PassResult> {
  const { events, latestLedger } = await chain.events(state.cursor);
  for (const e of events) state.known.add(e.id);
  state.cursor = latestLedger;
  const { threshold } = await chain.config();

  const result: PassResult = { touched: [], checked: 0, skipped: [] };
  for (const id of [...state.known]) {
    const pin: PinView | undefined = await chain.status(id);
    if (!pin) { state.known.delete(id); continue; } // unpinned
    result.checked++;
    if (!shouldTouch(pin, latestLedger, threshold)) {
      const due = pin.liveUntil - latestLedger <= threshold;
      if (due) result.skipped.push({ id, reason: `due but surplus ${pin.surplus} < payout ${pin.payout}` });
      continue;
    }
    const { txHash, paid } = await chain.touch(id);
    result.touched.push({
      at: now().toISOString(), id, txHash, paidStroops: paid.toString(),
      explorer: `https://stellar.expert/explorer/testnet/tx/${txHash}`,
    });
  }
  return result;
}
