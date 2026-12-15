import { SorobanDataBuilder, TransactionBuilder, type FeeBumpTransaction, type Transaction } from "@stellar/stellar-sdk";

/**
 * Simulation under-reports the CPU instructions of calls that go through the Blend pool (a withdraw inside `unpin`
 * ran out of budget on testnet: `resource_limit_exceeded`). This raises the instruction budget by `factor` and
 * the resource fee by the same factor, on a transaction that `prepareTransaction` has already prepared.
 */
export function withHeadroom(tx: Transaction | FeeBumpTransaction, factor = 1.5): Transaction {
  if (factor < 1) throw new Error("headroom factor must be at least 1");
  const inner = "innerTransaction" in tx ? tx.innerTransaction : tx;
  const env = inner.toEnvelope();
  if (env.type !== "envelopeTypeTx") throw new Error("only v1 transactions carry Soroban data");
  const ext = env.v1.tx.ext;
  if (ext.type !== "sorobanData") throw new Error("transaction has no Soroban data to add headroom to");
  const data = ext.sorobanData;
  const oldFee = BigInt(data.resourceFee);
  const newFee = BigInt(Math.ceil(Number(oldFee) * factor));
  const bumped = new SorobanDataBuilder(data)
    .setResources(Math.ceil(data.resources.instructions * factor), data.resources.diskReadBytes, data.resources.writeBytes)
    .setResourceFee(newFee)
    .build();
  return TransactionBuilder.cloneFrom(inner, { fee: String(BigInt(inner.fee) + (newFee - oldFee)), sorobanData: bumped, networkPassphrase: inner.networkPassphrase }).build();
}
