/** Prints the principal-is-safe invariant for every live pin of the vault in AION_VAULT_ID, plus paid touches from the keeper log.
 *  node --env-file=../../.env src/report-main.ts */
import { readFileSync, existsSync } from "node:fs";
import { Chain } from "./chain.ts";
import { loadConfig } from "./config.ts";
import { formatReport, summariseLog, type ReportRow } from "./report.ts";

const cfg = loadConfig();
const chain = new Chain(cfg);
const latest = await chain.latestLedger();
const { events } = await chain.events(Math.max(latest - 100_000, 1));
const ids = [...new Set(events.map((e) => e.id))];
const log = existsSync(cfg.logPath) ? summariseLog(readFileSync(cfg.logPath, "utf8"), cfg.vaultId) : { total: 0, byId: new Map() };

const rows: ReportRow[] = [];
for (const id of ids) {
  const s = await chain.fullStatus(id);
  if (!s) continue;
  const l = log.byId.get(id) ?? { touches: 0, paid: 0n };
  rows.push({ id, ...s, touches: l.touches, paid: l.paid });
}
console.log(`vault ${cfg.vaultId} at ledger ${latest}: ${rows.length} live pins, ${log.total} paid touches in ${cfg.logPath}\n`);
console.log(formatReport(rows));
