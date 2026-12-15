/** Thin testnet client: read events and pin status, submit `touch`. Talks to the real RPC, no stand-ins. */
import { Account, BASE_FEE, Contract, Keypair, Networks, TransactionBuilder, nativeToScVal, rpc, scValToNative } from "@stellar/stellar-sdk";
import { parseEvent, type PinEvent } from "./events.ts";
import type { PinView } from "./logic.ts";

export interface ChainConfig {
  rpcUrl: string;
  vaultId: string;
  /** Testnet keeper secret key (S...). Read from the environment only; never logged. */
  keeperSecret: string;
}

export interface VaultConfig {
  threshold: number;
  extendTo: number;
}

export class Chain {
  readonly server: rpc.Server;
  readonly keeper: Keypair;
  readonly vault: Contract;

  readonly cfg: ChainConfig;

  constructor(cfg: ChainConfig) {
    this.cfg = cfg;
    this.server = new rpc.Server(cfg.rpcUrl);
    this.keeper = Keypair.fromSecret(cfg.keeperSecret);
    this.vault = new Contract(cfg.vaultId);
  }

  get keeperAddress(): string {
    return this.keeper.publicKey();
  }

  async latestLedger(): Promise<number> {
    return (await this.server.getLatestLedger()).sequence;
  }

  /** Pinned/Touched events from `startLedger` on, following RPC pagination. Plain JSON-RPC: the JSON event form is what parseEvent reads. */
  async events(startLedger: number): Promise<{ events: PinEvent[]; latestLedger: number }> {
    const out: PinEvent[] = [];
    let cursor: string | undefined;
    let latestLedger = startLedger;
    let pages = 0;
    for (;;) {
      const params: Record<string, unknown> = {
        filters: [{ type: "contract", contractIds: [this.cfg.vaultId] }],
        pagination: cursor ? { cursor, limit: 200 } : { limit: 200 },
        xdrFormat: "json",
      };
      if (!cursor) params.startLedger = startLedger;
      const res = await fetch(this.cfg.rpcUrl, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "getEvents", params }),
      });
      const body = (await res.json()) as { result?: { events: any[]; cursor?: string; latestLedger: number }; error?: { message: string } };
      if (!body.result) throw new Error(`getEvents failed: ${body.error?.message ?? res.status}`);
      latestLedger = body.result.latestLedger;
      for (const raw of body.result.events) {
        const e = parseEvent(raw);
        if (e) out.push(e);
      }
      // RPC may scan a bounded range per request and return no events with a cursor to continue from.
      // Stop when the cursor stops advancing (nothing left up to the latest ledger).
      if (!body.result.cursor || body.result.cursor === cursor || ++pages > 500) break;
      cursor = body.result.cursor;
    }
    return { events: out, latestLedger };
  }

  private async simulateRead(method: string, ...args: ReturnType<typeof nativeToScVal>[]): Promise<unknown> {
    // Read-only simulation does not need a funded account; a throwaway sequence number is enough.
    const account = new Account(this.keeperAddress, "0");
    const tx = new TransactionBuilder(account, { fee: BASE_FEE, networkPassphrase: Networks.TESTNET })
      .addOperation(this.vault.call(method, ...args))
      .setTimeout(30)
      .build();
    const sim = await this.server.simulateTransaction(tx);
    if (rpc.Api.isSimulationError(sim)) throw new Error(`${method} simulation failed: ${sim.error}`);
    if (!sim.result) throw new Error(`${method} returned nothing`);
    return scValToNative(sim.result.retval);
  }

  async config(): Promise<VaultConfig> {
    const c = (await this.simulateRead("config")) as { threshold: number; extend_to: number };
    return { threshold: c.threshold, extendTo: c.extend_to };
  }

  /** The vault's own view of one pin; undefined when it was unpinned. */
  async status(id: string): Promise<PinView | undefined> {
    try {
      const s = (await this.simulateRead("status", nativeToScVal(Buffer.from(id, "hex")))) as {
        live_until: number; surplus: bigint; payout: bigint;
      };
      return { id, liveUntil: s.live_until, surplus: BigInt(s.surplus), payout: BigInt(s.payout) };
    } catch (e) {
      if (String(e).includes("Error(Contract, #4)")) return undefined; // NotFound
      throw e;
    }
  }

  /** The vault's whole view of one pin (for reports). undefined when it was unpinned. */
  async fullStatus(id: string): Promise<{ principal: bigint; value: bigint; surplus: bigint; liveUntil: number; due: boolean } | undefined> {
    try {
      const s = (await this.simulateRead("status", nativeToScVal(Buffer.from(id, "hex")))) as {
        principal: bigint; value: bigint; surplus: bigint; live_until: number; due: boolean;
      };
      return { principal: BigInt(s.principal), value: BigInt(s.value), surplus: BigInt(s.surplus), liveUntil: s.live_until, due: s.due };
    } catch (e) {
      if (String(e).includes("Error(Contract, #4)")) return undefined;
      throw e;
    }
  }

  /** Submits `touch` and waits for the result. Returns the tx hash and what the vault paid the keeper (stroops). */
  async touch(id: string): Promise<{ txHash: string; paid: bigint }> {
    const account = await this.server.getAccount(this.keeperAddress);
    const built = new TransactionBuilder(account, { fee: BASE_FEE, networkPassphrase: Networks.TESTNET })
      .addOperation(this.vault.call("touch", nativeToScVal(this.keeperAddress, { type: "address" }), nativeToScVal(Buffer.from(id, "hex"))))
      .setTimeout(60)
      .build();
    // prepareTransaction adds the footprint and fee from a simulation.
    const prepared = await this.server.prepareTransaction(built);
    prepared.sign(this.keeper);
    const sent = await this.server.sendTransaction(prepared);
    if (sent.status === "ERROR") throw new Error(`touch rejected: ${JSON.stringify(sent.errorResult ?? sent.status)}`);
    const done = await this.server.pollTransaction(sent.hash, { attempts: 30 });
    if (done.status !== rpc.Api.GetTransactionStatus.SUCCESS) throw new Error(`touch failed on-chain: ${sent.hash} (${done.status})`);
    return { txHash: sent.hash, paid: BigInt(scValToNative(done.returnValue!)) };
  }
}
