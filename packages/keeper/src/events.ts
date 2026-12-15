/** Parses the vault's contract events as returned by RPC `getEvents` with `xdrFormat: "json"`. */

export interface PinEvent {
  kind: "pinned" | "touched";
  /** 32-byte pin id, hex. */
  id: string;
  ledger: number;
  txHash: string;
  /** The pin's live_until ledger after this event. */
  liveUntil: number;
}

interface RawEvent {
  ledger: number;
  txHash: string;
  topicJson?: Array<Record<string, unknown>>;
  valueJson?: { map?: Array<{ key: { symbol?: string }; val: Record<string, unknown> }> } | null;
}

export function parseEvent(raw: RawEvent): PinEvent | null {
  const topics = raw.topicJson ?? [];
  const name = topics[0]?.symbol;
  if (name !== "pinned" && name !== "touched") return null;
  const id = topics[1]?.bytes;
  if (typeof id !== "string") return null;
  const liveUntil = raw.valueJson?.map?.find((m) => m.key.symbol === "live_until")?.val.u32;
  if (typeof liveUntil !== "number") return null;
  return { kind: name, id, ledger: raw.ledger, txHash: raw.txHash, liveUntil };
}
