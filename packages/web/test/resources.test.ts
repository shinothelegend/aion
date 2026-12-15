import { test } from "node:test";
import assert from "node:assert/strict";
import { Account, BASE_FEE, Contract, Networks, SorobanDataBuilder, TransactionBuilder } from "@stellar/stellar-sdk";
import { withHeadroom } from "../src/resources.ts";

const ACCOUNT = "GAAZ2A5EUGZ3TM5SQXXG6NJ2L74FKMHIP24LVQDV6QAWTSPCVZPAKNQB";
const VAULT = "CD6FSFI5KJAAPVP4LSVR2AMRTZEJZ7N6ILTGNXL7SG27CNDLEEIBYAUK";

function prepared() {
  const data = new SorobanDataBuilder().setResources(10_000_000, 1_000, 2_000).setResourceFee(50_000).build();
  return new TransactionBuilder(new Account(ACCOUNT, "1"), { fee: String(100 + 50_000), networkPassphrase: Networks.TESTNET })
    .addOperation(new Contract(VAULT).call("unpin"))
    .setSorobanData(data).setTimeout(30).build();
}

test("withHeadroom raises the instruction budget and the resource fee, and leaves byte limits alone", () => {
  const before = prepared();
  const after = withHeadroom(before, 1.5);
  const env = after.toEnvelope();
  assert.equal(env.type, "envelopeTypeTx");
  if (env.type !== "envelopeTypeTx") return;
  const ext = env.v1.tx.ext;
  assert.equal(ext.type, "sorobanData");
  const d = (ext as { sorobanData: { resources: { instructions: number; diskReadBytes: number; writeBytes: number }; resourceFee: bigint } }).sorobanData;
  assert.equal(d.resources.instructions, 15_000_000);
  assert.equal(d.resources.diskReadBytes, 1_000);
  assert.equal(d.resources.writeBytes, 2_000);
  const fee = BigInt(d.resourceFee);
  assert.ok(fee > 50_000n, "resource fee grows so the larger budget is paid for");
  assert.ok(BigInt(after.fee) >= BigInt(before.fee) + (fee - 50_000n), "the transaction fee covers the larger resource fee");
});

test("withHeadroom rejects a factor below 1 and a transaction without Soroban data", () => {
  assert.throws(() => withHeadroom(prepared(), 0.5));
  const plain = new TransactionBuilder(new Account(ACCOUNT, "1"), { fee: BASE_FEE, networkPassphrase: Networks.TESTNET })
    .addOperation(new Contract(VAULT).call("unpin")).setTimeout(30).build();
  assert.throws(() => withHeadroom(plain, 1.5));
});
