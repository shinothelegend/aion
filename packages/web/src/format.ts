/** Pure display helpers. Units are always spelled out by the caller (XLM, stroops, ledgers). */

const STROOPS = 10_000_000n;

/** Stroops (1e-7 XLM) as XLM, at most 4 decimals, trailing zeros trimmed. Rounding to zero shows "0". */
export function formatXlm(stroops: bigint | string | number): string {
  const v = BigInt(stroops);
  const neg = v < 0n;
  const abs = neg ? -v : v;
  // round half up to 4 decimals = 1e-4 XLM = 1000 stroops
  const units = (abs + 500n) / 1000n;
  if (units === 0n) return "0";
  const whole = units / 10_000n;
  const frac = (units % 10_000n).toString().padStart(4, "0").replace(/0+$/, "");
  return `${neg ? "-" : ""}${whole}${frac ? "." + frac : ""}`;
}

/** First 4 and last 4 characters of a long identifier. */
export function shortId(id: string): string {
  return id.length <= 12 ? id : `${id.slice(0, 4)}…${id.slice(-4)}`;
}

/** Estimated wall-clock time of a ledger, from the latest ledger's time (default 5 s per ledger). */
export function ledgerToDate(ledger: number, latestLedger: number, nowMs: number, secondsPerLedger = 5): Date {
  return new Date(nowMs + (ledger - latestLedger) * secondsPerLedger * 1000);
}

/** "173 days", "4 min", "now": the two largest units are not needed for the UI, one is clearer. */
export function humanDuration(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  if (s < 30) return "now";
  if (s < 3600) return `${Math.max(1, Math.round(s / 60))} min`;
  if (s < 86_400) return `${Math.round(s / 3600)} h`;
  const d = Math.round(s / 86_400);
  return `${d} ${d === 1 ? "day" : "days"}`;
}

export async function pinIdFromText(text: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export function isPinId(s: string): boolean {
  return /^[0-9a-f]{64}$/.test(s);
}

export function hexToBytes(hex: string): Uint8Array {
  return Uint8Array.from(hex.match(/../g) ?? [], (h) => parseInt(h, 16));
}

/** Rent for one ledger of an entry of `entrySize` bytes, micro-stroops (same formula as the vault's rent_micro). */
export function rentMicroPerLedger(rentBaseMicro: bigint, rentByteMicro: bigint, entrySize: number): bigint {
  return rentByteMicro * BigInt(entrySize) + rentBaseMicro;
}

/** How many ledgers of rent the surplus yield already earned would pay for. Zero when there is no surplus. */
export function runwayLedgers(surplusStroops: bigint, rentMicro: bigint): number {
  if (surplusStroops <= 0n || rentMicro <= 0n) return 0;
  return Number((surplusStroops * 1_000_000n) / rentMicro);
}
