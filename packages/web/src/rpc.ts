/** Read-only access to the vault over testnet RPC. Every call hits the real network; failures are thrown, never faked. */
import { Account, BASE_FEE, Contract, Networks, TransactionBuilder, nativeToScVal, rpc, scValToNative, xdr } from "@stellar/stellar-sdk";
import { RPC_URL, VAULT_ID } from "./config.ts";
import { hexToBytes } from "./format.ts";

export const server = new rpc.Server(RPC_URL);
const vault = new Contract(VAULT_ID);
// Read-only simulation needs no funded account: any valid public key and a throwaway sequence number.
const READER = "GAAZ2A5EUGZ3TM5SQXXG6NJ2L74FKMHIP24LVQDV6QAWTSPCVZPAKNQB";

export interface VaultConfig {
  threshold: number; extendTo: number; yieldBps: number; safetyBps: number; bountyBps: number;
  rentBaseMicro: bigint; rentByteMicro: bigint; opFee: bigint; ledgersPerYear: number; maxData: number;
}
export interface PinStatus {
  id: string; owner: string; size: number; value: bigint; principal: bigint; surplus: bigint;
  liveUntil: number; due: boolean; payout: bigint;
}
export interface PinEvent { kind: "pinned" | "touched"; id: string; ledger: number; txHash: string; at: string; liveUntil: number; amount: bigint; actor: string }

async function read<T>(method: string, ...args: xdr.ScVal[]): Promise<T> {
  const tx = new TransactionBuilder(new Account(READER, "0"), { fee: BASE_FEE, networkPassphrase: Networks.TESTNET })
    .addOperation(vault.call(method, ...args)).setTimeout(30).build();
  const sim = await server.simulateTransaction(tx);
  if (rpc.Api.isSimulationError(sim)) throw new Error(`${method}: ${sim.error}`);
  if (!sim.result) throw new Error(`${method}: empty result`);
  return scValToNative(sim.result.retval) as T;
}

const idArg = (id: string) => nativeToScVal(hexToBytes(id) as unknown as Buffer);

export async function latestLedger(): Promise<number> {
  return (await server.getLatestLedger()).sequence;
}

export async function vaultConfig(): Promise<VaultConfig> {
  const c = await read<Record<string, any>>("config");
  return {
    threshold: c.threshold, extendTo: c.extend_to, yieldBps: c.yield_bps, safetyBps: c.safety_bps, bountyBps: c.bounty_bps,
    rentBaseMicro: BigInt(c.rent_base_micro), rentByteMicro: BigInt(c.rent_byte_micro), opFee: BigInt(c.op_fee),
    ledgersPerYear: c.ledgers_per_year, maxData: c.max_data,
  };
}

export async function quote(dataLen: number): Promise<bigint> {
  return BigInt(await read<bigint>("quote", nativeToScVal(dataLen, { type: "u32" })));
}

export async function pinCount(): Promise<number> {
  return Number(await read<number>("count"));
}

/** undefined = the vault has no such pin (never pinned, or unpinned). */
export async function pinStatus(id: string): Promise<PinStatus | undefined> {
  try {
    const s = await read<Record<string, any>>("status", idArg(id));
    return { id, owner: String(s.owner), size: s.size, value: BigInt(s.value), principal: BigInt(s.principal), surplus: BigInt(s.surplus), liveUntil: s.live_until, due: s.due, payout: BigInt(s.payout) };
  } catch (e) {
    if (String(e).includes("Error(Contract, #4)")) return undefined;
    throw e;
  }
}

export async function readRecord(id: string): Promise<string | undefined> {
  const b = await read<Uint8Array | undefined>("read", idArg(id));
  return b ? new TextDecoder().decode(b) : undefined;
}

/** Pinned/Touched events since `startLedger`. RPC keeps about 7 days; older history is not available here. */
export async function events(startLedger: number): Promise<{ events: PinEvent[]; oldestLedger: number }> {
  const health = await rpcCall<{ oldestLedger: number }>("getHealth", {});
  const out: PinEvent[] = [];
  let cursor: string | undefined;
  for (let pages = 0; pages < 100; pages++) {
    const params: Record<string, unknown> = {
      filters: [{ type: "contract", contractIds: [VAULT_ID] }],
      pagination: cursor ? { cursor, limit: 200 } : { limit: 200 },
      xdrFormat: "json",
    };
    if (!cursor) params.startLedger = Math.max(startLedger, health.oldestLedger);
    const r = await rpcCall<{ events: any[]; cursor?: string }>("getEvents", params);
    for (const e of r.events) {
      const kind = e.topicJson?.[0]?.symbol;
      if (kind !== "pinned" && kind !== "touched") continue;
      const m = new Map<string, any>((e.valueJson?.map ?? []).map((x: any) => [x.key.symbol, x.val]));
      out.push({
        kind, id: e.topicJson[1].bytes, ledger: e.ledger, txHash: e.txHash, at: e.ledgerClosedAt,
        liveUntil: m.get("live_until")?.u32 ?? 0, amount: BigInt(m.get("paid")?.i128 ?? m.get("principal")?.i128 ?? 0),
        actor: e.topicJson[2]?.address ?? "",
      });
    }
    if (!r.cursor || r.cursor === cursor) break;
    cursor = r.cursor;
  }
  return { events: out, oldestLedger: health.oldestLedger };
}

async function rpcCall<T>(method: string, params: unknown): Promise<T> {
  const res = await fetch(RPC_URL, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }) });
  const body = (await res.json()) as { result?: T; error?: { message: string } };
  if (!body.result) throw new Error(`${method} failed: ${body.error?.message ?? res.status}`);
  return body.result;
}
