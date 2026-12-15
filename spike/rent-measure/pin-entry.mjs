// Reads a pin's real ledger entry on TESTNET: XDR size and liveUntilLedgerSeq (checks ENTRY_OVERHEAD and TTL).
// Usage: node pin-entry.mjs <VAULT_ID> <PIN_ID_HEX>
import { rpc, xdr, Address, nativeToScVal } from "@stellar/stellar-sdk";
const [vault, idHex] = process.argv.slice(2);
const server = new rpc.Server(process.env.STELLAR_RPC_URL ?? "https://soroban-testnet.stellar.org");
const key = xdr.LedgerKey.contractData(new xdr.LedgerKeyContractData({
  contract: new Address(vault).toScAddress(),
  key: xdr.ScVal.scvVec([nativeToScVal("Pin", { type: "symbol" }), nativeToScVal(Buffer.from(idHex, "hex"))]),
  durability: xdr.ContractDataDurability.persistent,
}));
const latest = await server.getLatestLedger();
const { entries } = await server.getLedgerEntries(key);
if (!entries.length) throw new Error("pin entry not found");
const e = entries[0];
console.log(JSON.stringify({ latestLedger: latest.sequence, liveUntil: e.liveUntilLedgerSeq, ttl: e.liveUntilLedgerSeq - latest.sequence, entryXdrBytes: e.val.toXDR().length }));
