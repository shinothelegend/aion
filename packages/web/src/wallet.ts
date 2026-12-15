/** Wallet connection and the four write calls (pin, touch, top_up, unpin). The wallet signs; the browser never holds a key. */
import { StellarWalletsKit } from "@creit.tech/stellar-wallets-kit/sdk";
import { defaultModules } from "@creit.tech/stellar-wallets-kit/modules/utils";
import { Networks as KitNetworks } from "@creit.tech/stellar-wallets-kit/types";
import { Address, BASE_FEE, Contract, Networks, TransactionBuilder, nativeToScVal, rpc, scValToNative, xdr } from "@stellar/stellar-sdk";
import { NETWORK_PASSPHRASE, VAULT_ID } from "./config.ts";
import { hexToBytes } from "./format.ts";
import { withHeadroom } from "./resources.ts";
import { server } from "./rpc.ts";

let started = false;
let current: string | undefined;
const listeners = new Set<(a: string | undefined) => void>();

function start() {
  if (started) return;
  StellarWalletsKit.init({ modules: defaultModules(), network: KitNetworks.TESTNET });
  started = true;
}

export const address = () => current;
export const onWallet = (fn: (a: string | undefined) => void) => { listeners.add(fn); return () => listeners.delete(fn); };
const emit = () => listeners.forEach((f) => f(current));

export async function connect(): Promise<string> {
  start();
  const { address } = await StellarWalletsKit.authModal();
  current = address;
  emit();
  return address;
}

export async function disconnect(): Promise<void> {
  if (started) await StellarWalletsKit.disconnect();
  current = undefined;
  emit();
}

export interface TxResult { hash: string; returnValue: unknown }

async function submit(method: string, args: xdr.ScVal[]): Promise<TxResult> {
  start();
  if (!current) throw new Error("Connect a testnet wallet first.");
  const account = await server.getAccount(current).catch(() => {
    throw new Error("This account does not exist on testnet yet. Fund it with Friendbot (friendbot.stellar.org) and try again.");
  });
  const raw = new TransactionBuilder(account, { fee: BASE_FEE, networkPassphrase: Networks.TESTNET })
    .addOperation(new Contract(VAULT_ID).call(method, ...args)).setTimeout(120).build();
  // simulates, adds footprint, resources and auth; then adds CPU headroom, because a Blend withdraw inside unpin ran out of budget on testnet
  const prepared = withHeadroom(await server.prepareTransaction(raw));
  const { signedTxXdr } = await StellarWalletsKit.signTransaction(prepared.toXDR(), { networkPassphrase: NETWORK_PASSPHRASE, address: current });
  const tx = TransactionBuilder.fromXDR(signedTxXdr, NETWORK_PASSPHRASE);
  const sent = await server.sendTransaction(tx);
  if (sent.status === "ERROR") throw new Error(`The network rejected the transaction (${sent.errorResult?.toXDR("base64") ?? "no detail"}).`);
  let res = await server.pollTransaction(sent.hash, { attempts: 30 });
  if (res.status !== rpc.Api.GetTransactionStatus.SUCCESS) throw new Error(`Transaction ${sent.hash} ended as ${res.status}.`);
  const rv = (res as rpc.Api.GetSuccessfulTransactionResponse).returnValue;
  return { hash: sent.hash, returnValue: rv ? scValToNative(rv) : undefined };
}

const addr = (a: string) => new Address(a).toScVal();
const id32 = (id: string) => nativeToScVal(hexToBytes(id) as unknown as Buffer);

export function pin(id: string, data: Uint8Array, endowment: bigint) {
  return submit("pin", [addr(current!), id32(id), nativeToScVal(data as unknown as Buffer), nativeToScVal(endowment, { type: "i128" })]);
}
export const touch = (id: string) => submit("touch", [addr(current!), id32(id)]);
export const unpin = (id: string) => submit("unpin", [addr(current!), id32(id)]);
export const topUp = (id: string, amount: bigint) => submit("top_up", [addr(current!), id32(id), nativeToScVal(amount, { type: "i128" })]);
