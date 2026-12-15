/** Pure parsers for what the vault and RPC return. No network, so they are tested against real saved responses. */

export interface VaultConfig {
  threshold: number; extendTo: number; yieldBps: number; safetyBps: number; bountyBps: number;
  rentBaseMicro: bigint; rentByteMicro: bigint; opFee: bigint; ledgersPerYear: number; maxData: number;
}
export interface PinStatus {
  id: string; owner: string; size: number; value: bigint; principal: bigint; surplus: bigint;
  liveUntil: number; due: boolean; payout: bigint;
}
export interface PinEvent { kind: "pinned" | "touched"; id: string; ledger: number; txHash: string; at: string; liveUntil: number; amount: bigint; actor: string }

/** `config()` result after scValToNative. */
export function parseConfig(c: Record<string, any>): VaultConfig {
  return {
    threshold: c.threshold, extendTo: c.extend_to, yieldBps: c.yield_bps, safetyBps: c.safety_bps, bountyBps: c.bounty_bps,
    rentBaseMicro: BigInt(c.rent_base_micro), rentByteMicro: BigInt(c.rent_byte_micro), opFee: BigInt(c.op_fee),
    ledgersPerYear: c.ledgers_per_year, maxData: c.max_data,
  };
}

/** `status()` result after scValToNative. */
export function parseStatus(id: string, s: Record<string, any>): PinStatus {
  return { id, owner: String(s.owner), size: s.size, value: BigInt(s.value), principal: BigInt(s.principal), surplus: BigInt(s.surplus), liveUntil: s.live_until, due: s.due, payout: BigInt(s.payout) };
}

interface RawEvent {
  ledger: number; txHash: string; ledgerClosedAt: string;
  topicJson?: Array<Record<string, any>>; valueJson?: { map?: Array<{ key: { symbol?: string }; val: Record<string, any> }> } | null;
}

/** One RPC `getEvents` entry (xdrFormat "json"). Anything that is not a well-formed pinned/touched event gives undefined. */
export function parseEvent(e: RawEvent): PinEvent | undefined {
  const kind = e.topicJson?.[0]?.symbol;
  if (kind !== "pinned" && kind !== "touched") return undefined;
  const id = e.topicJson?.[1]?.bytes;
  const map = new Map<string, any>((e.valueJson?.map ?? []).map((x) => [x.key.symbol ?? "", x.val]));
  const liveUntil = map.get("live_until")?.u32;
  if (typeof id !== "string" || typeof liveUntil !== "number") return undefined;
  return {
    kind, id, ledger: e.ledger, txHash: e.txHash, at: e.ledgerClosedAt, liveUntil,
    amount: BigInt(map.get("paid")?.i128 ?? map.get("principal")?.i128 ?? 0),
    actor: e.topicJson?.[2]?.address ?? "",
  };
}
