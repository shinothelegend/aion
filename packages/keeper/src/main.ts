/** Entry point: `node --env-file=.env src/main.ts`. Never prints the key. */
import { appendFileSync } from "node:fs";
import { Chain } from "./chain.ts";
import { loadConfig } from "./config.ts";
import { runPass, type KeeperState } from "./keeper.ts";

const cfg = loadConfig();
const chain = new Chain(cfg);
const once = process.argv.includes("--once");

const latest = await chain.latestLedger();
// RPC keeps roughly 7 days of events (about 120,000 ledgers); scan from the oldest it will serve.
const state: KeeperState = { known: new Set(), cursor: cfg.startLedger ?? Math.max(latest - 100_000, 1) };
console.log(`keeper ${chain.keeperAddress} watching vault ${cfg.vaultId} from ledger ${state.cursor} (latest ${latest})`);

for (;;) {
  try {
    const r = await runPass(chain, state);
    console.log(`[${new Date().toISOString()}] pins ${r.checked}, touched ${r.touched.length}`);
    for (const s of r.skipped) console.log(`  skipped ${s.id.slice(0, 8)}: ${s.reason}`);
    for (const t of r.touched) {
      appendFileSync(cfg.logPath, JSON.stringify({ ...t, vault: cfg.vaultId }) + "\n");
      console.log(`  touched ${t.id.slice(0, 8)}: paid ${t.paidStroops} stroops ${t.explorer}`);
    }
  } catch (e) {
    console.error(`[${new Date().toISOString()}] pass failed: ${e instanceof Error ? e.message : e}`);
    if (once) process.exit(1);
  }
  if (once) break;
  await new Promise((r) => setTimeout(r, cfg.pollSeconds * 1000));
}
