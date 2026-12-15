/** Read-only access to the vault over testnet RPC. Every call hits the real network; failures are thrown, never faked. */
import { Account, BASE_FEE, Contract, Networks, TransactionBuilder, nativeToScVal, rpc, scValToNative, xdr } from "@stellar/stellar-sdk";
import { RPC_URL, VAULT_ID } from "./config.ts";
import { hexToBytes } from "./format.ts";
import { parseConfig, parseEvent, parseStatus, type PinEvent, type PinStatus, type VaultConfig } from "./parse.ts";

export const server = new rpc.Server(RPC_URL);
const vault = new Contract(VAULT_ID);
// Read-only simulation needs no funded account: any valid public key and a throwaway sequence number.
const READER = "GAAZ2A5EUGZ3TM5SQXXG6NJ2L74FKMHIP24LVQDV6QAWTSPCVZPAKNQB";

export type { VaultConfig, PinStatus, PinEvent } from "./parse.ts";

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
  return parseConfig(await read<Record<string, any>>("config"));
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
    return parseStatus(id, await read<Record<string, any>>("status", idArg(id)));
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
    for (const raw of r.events) {
      const e = parseEvent(raw);
      if (e) out.push(e);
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
