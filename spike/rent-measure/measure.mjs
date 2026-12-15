// Day-1 spike: measure Soroban rent for ONE ~1 KB persistent entry on TESTNET.
// Simulates ExtendFootprintTtlOp for several extend_to values (nothing is submitted),
// reads the current live_until via getLedgerEntries, and derives rent per ledger.
// Usage: node measure.mjs <PROBE_CONTRACT_ID> <SOURCE_PUBLIC_KEY>
import { rpc, xdr, SorobanDataBuilder, Address, TransactionBuilder, Operation, Networks, BASE_FEE, nativeToScVal } from "@stellar/stellar-sdk";

const RPC_URL = process.env.STELLAR_RPC_URL ?? "https://soroban-testnet.stellar.org";
const [contractId, source] = process.argv.slice(2);
if (!contractId || !source) { console.error("usage: node measure.mjs <CONTRACT_ID> <SOURCE_G...>"); process.exit(2); }

const server = new rpc.Server(RPC_URL);
const key = xdr.LedgerKey.contractData(new xdr.LedgerKeyContractData({
  contract: new Address(contractId).toScAddress(),
  key: nativeToScVal("blob", { type: "symbol" }),
  durability: xdr.ContractDataDurability.persistent, // SDK 17: enum members are static values
}));

const latest = await server.getLatestLedger();
const { entries } = await server.getLedgerEntries(key);
if (!entries.length) throw new Error("probe entry not found: run deploy.sh first");
const liveUntil = entries[0].liveUntilLedgerSeq;
const entryBytes = entries[0].val.toXDR().length;
console.log(JSON.stringify({ rpc: RPC_URL, latestLedger: latest.sequence, liveUntil, entryXdrBytes: entryBytes }));

const account = await server.getAccount(source);
const rows = [];
for (const extendTo of [200_000, 500_000, 1_000_000, 2_000_000, 3_000_000]) {
  const tx = new TransactionBuilder(account, { fee: BASE_FEE, networkPassphrase: Networks.TESTNET })
    .setSorobanData(new SorobanDataBuilder().setReadOnly([key]).build())
    .addOperation(Operation.extendFootprintTtl({ extendTo }))
    .setTimeout(60).build();
  const sim = await server.simulateTransaction(tx);
  if (rpc.Api.isSimulationError(sim)) throw new Error(`simulation failed for ${extendTo}: ${sim.error}`);
  const newLiveUntil = latest.sequence + extendTo;
  rows.push({ extendTo, ledgersBought: newLiveUntil - liveUntil, minResourceFee: Number(sim.minResourceFee) });
}
// Marginal rent: slope between the largest and smallest extension (removes the fixed per-op part).
const a = rows[0], b = rows[rows.length - 1];
const perLedger = (b.minResourceFee - a.minResourceFee) / (b.ledgersBought - a.ledgersBought);
for (const r of rows) console.log(JSON.stringify(r));
console.log(JSON.stringify({ rentStroopsPerLedger: perLedger, rentStroopsPerYear_5s: perLedger * 6_307_200 }));
