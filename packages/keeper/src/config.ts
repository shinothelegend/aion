/** Reads settings from the environment. A missing variable fails loudly: `Setup required: <VAR>`. */
import type { ChainConfig } from "./chain.ts";

export interface KeeperConfig extends ChainConfig {
  /** Seconds between scans. */
  pollSeconds: number;
  /** Where every touch transaction is appended, one JSON object per line. */
  logPath: string;
  /** First ledger to scan for events when starting fresh (events older than ~7 days are not retained by RPC). */
  startLedger?: number;
}

export function loadConfig(env: Record<string, string | undefined> = process.env): KeeperConfig {
  const need = (name: string): string => {
    const v = env[name];
    if (!v) throw new Error(`Setup required: ${name}`);
    return v;
  };
  return {
    rpcUrl: env.STELLAR_RPC_URL ?? "https://soroban-testnet.stellar.org",
    vaultId: need("AION_VAULT_ID"),
    keeperSecret: need("KEEPER_SECRET"),
    pollSeconds: Number(env.KEEPER_POLL_SECONDS ?? 30),
    logPath: env.KEEPER_LOG ?? "deployments/keeper-log.jsonl",
    startLedger: env.KEEPER_START_LEDGER ? Number(env.KEEPER_START_LEDGER) : undefined,
  };
}
