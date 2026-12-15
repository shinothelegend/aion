/** Pure helpers for the on-chain invariant report: principal, value and surplus per pin, and what keepers were paid. */

export interface ReportRow {
  id: string;
  principal: bigint;
  value: bigint;
  surplus: bigint;
  liveUntil: number;
  due: boolean;
  touches: number;
  paid: bigint;
}

/** Markdown table. "Value >= principal" is the principal-is-safe invariant; share rounding can leave it 1 to 2 stroops short. */
export function formatReport(rows: ReportRow[]): string {
  const head = "| pin | principal | value | surplus | paid touches | paid (stroops) | value >= principal |\n|---|---|---|---|---|---|---|";
  const lines = rows.map((r) => {
    const ok = r.value >= r.principal ? "yes" : `no (rounding: ${r.principal - r.value} stroops)`;
    return `| ${r.id.slice(0, 8)}… | ${r.principal} | ${r.value} | ${r.surplus} | ${r.touches} | ${r.paid} | ${ok} |`;
  });
  return [head, ...lines].join("\n");
}

export interface LogSummary { total: number; byId: Map<string, { touches: number; paid: bigint }> }

/** Reads keeper-log.jsonl text. Only lines that name `vault` count; older lines without a vault are ignored. */
export function summariseLog(jsonl: string, vault: string): LogSummary {
  const byId = new Map<string, { touches: number; paid: bigint }>();
  let total = 0;
  for (const line of jsonl.split("\n")) {
    if (!line.trim()) continue;
    let l: { id?: string; vault?: string; paidStroops?: string };
    try { l = JSON.parse(line); } catch { continue; }
    if (l.vault !== vault || !l.id) continue;
    const cur = byId.get(l.id) ?? { touches: 0, paid: 0n };
    cur.touches++; cur.paid += BigInt(l.paidStroops ?? "0");
    byId.set(l.id, cur); total++;
  }
  return { total, byId };
}
