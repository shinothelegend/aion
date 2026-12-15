/**
 * Real-testnet integration test: pin, wait until due, touch, then read the ledger entry itself.
 *
 * Skipped unless AION_IT=1. It spends testnet XLM (the deposit is returned by unpin at the end).
 * Needs a SHORT-CADENCE vault that no keeper bot is watching (deploy one: scripts/deploy-testnet.sh it 130000 129900),
 * and in the environment: AION_VAULT_ID, KEEPER_SECRET, OWNER_SECRET (testnet secret keys, never printed).
 *
 *   AION_IT=1 node --env-file=../../.env --test test/integration/cycle.integration.ts
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { Address, BASE_FEE, Contract, Keypair, Networks, TransactionBuilder, nativeToScVal, rpc, scValToNative, xdr } from "@stellar/stellar-sdk";
import { Chain } from "../../src/chain.ts";
import { withHeadroom } from "../../src/resources.ts";

const on = process.env.AION_IT === "1";
const skip = on ? false : "set AION_IT=1 (and AION_VAULT_ID, KEEPER_SECRET, OWNER_SECRET) to run against testnet";
const need = (n: string) => { const v = process.env[n]; if (!v) throw new Error(`Setup required: ${n}`); return v; };

async function liveUntil(server: rpc.Server, vaultId: string, id: Buffer): Promise<number> {
  const key = xdr.LedgerKey.contractData(new xdr.LedgerKeyContractData({
    contract: new Address(vaultId).toScAddress(),
    key: xdr.ScVal.scvVec([xdr.ScVal.scvSymbol("Pin"), xdr.ScVal.scvBytes(id)]),
    durability: xdr.ContractDataDurability.persistent,
  }));
  const r = await server.getLedgerEntries(key);
  const e = r.entries[0];
  assert.ok(e, "the pin's ledger entry exists");
  assert.ok(e.liveUntilLedgerSeq !== undefined, "entry has a live-until ledger");
  return e.liveUntilLedgerSeq!;
}

async function send(server: rpc.Server, signer: Keypair, vault: Contract, method: string, ...args: xdr.ScVal[]) {
  const acct = await server.getAccount(signer.publicKey());
  const tx = new TransactionBuilder(acct, { fee: BASE_FEE, networkPassphrase: Networks.TESTNET }).addOperation(vault.call(method, ...args)).setTimeout(60).build();
  const prepared = withHeadroom(await server.prepareTransaction(tx));
  prepared.sign(signer);
  const sent = await server.sendTransaction(prepared);
  assert.notEqual(sent.status, "ERROR", `${method} rejected`);
  const done = await server.pollTransaction(sent.hash, { attempts: 30 });
  assert.equal(done.status, rpc.Api.GetTransactionStatus.SUCCESS, `${method} ${sent.hash}`);
  return { hash: sent.hash, ret: done.returnValue ? scValToNative(done.returnValue) : undefined };
}

test("pin -> due -> touch moves the real ledger entry's liveUntil and keeps value >= principal", { skip, timeout: 20 * 60_000 }, async () => {
  const vaultId = need("AION_VAULT_ID");
  const owner = Keypair.fromSecret(need("OWNER_SECRET"));
  const keeperSecret = need("KEEPER_SECRET");
  const chain = new Chain({ rpcUrl: process.env.AION_RPC_URL ?? "https://soroban-testnet.stellar.org", vaultId, keeperSecret });
  const { server } = chain;
  const vault = new Contract(vaultId);

  const cfg = await chain.config();
  assert.ok(cfg.extendTo - cfg.threshold <= 1000, `this vault renews every ${cfg.extendTo - cfg.threshold} ledgers; use a short-cadence vault (<= 1000)`);

  const text = `integration:${Date.now()}`;
  const data = Buffer.from(text);
  const id = createHash("sha256").update(text).digest();
  const idHex = id.toString("hex");
  const sim = async (m: string, ...a: xdr.ScVal[]) => {
    const tx = new TransactionBuilder(await server.getAccount(owner.publicKey()), { fee: BASE_FEE, networkPassphrase: Networks.TESTNET }).addOperation(vault.call(m, ...a)).setTimeout(30).build();
    const s = await server.simulateTransaction(tx);
    if (rpc.Api.isSimulationError(s)) throw new Error(`${m}: ${s.error}`);
    return scValToNative(s.result!.retval);
  };

  const quote = BigInt(await sim("quote", nativeToScVal(data.length, { type: "u32" })));
  await send(server, owner, vault, "pin", new Address(owner.publicKey()).toScVal(), nativeToScVal(id), nativeToScVal(data), nativeToScVal(quote, { type: "i128" }));
  try {
    const before = await liveUntil(server, vaultId, id);

    // wait until the vault says it is due
    let due = false;
    for (let i = 0; i < 90 && !due; i++) {
      due = (await sim("status", nativeToScVal(id))).due === true;
      if (!due) await new Promise((r) => setTimeout(r, 15_000));
    }
    assert.ok(due, "pin became due within ~22 minutes");

    const touched = await chain.touch(idHex).catch((e) => { throw new Error(`touch failed (is another keeper watching this vault?): ${e.message}`); });
    assert.ok(touched.paid > 0n, "keeper was paid");

    const after = await liveUntil(server, vaultId, id);
    assert.ok(after > before, `liveUntil moved forward on the ledger entry (${before} -> ${after})`);

    const s = await sim("status", nativeToScVal(id));
    assert.ok(BigInt(s.value) >= BigInt(s.principal), `value ${s.value} >= principal ${s.principal}`);
  } finally {
    await send(server, owner, vault, "unpin", new Address(owner.publicKey()).toScVal(), nativeToScVal(id)); // returns the deposit
  }
});
