// Reproduces the vault's required_endowment() (contracts/aion/src/lib.rs) in BigInt, to tabulate the
// endowment for several record sizes and yields. Run: node scripts/economics.mjs
// The 36 B / 4 % cell must equal the on-chain quote of the main vault (DEPLOYMENTS.md): 287,064,690 stroops.
const BPS = 10_000n, MICRO = 1_000_000n, OVERHEAD = 308n;
const cd = (a, b) => (a + b - 1n) / b;

export function required(c, dataLen) {
  const size = BigInt(dataLen) + OVERHEAD;
  const rentMicro = c.rentByte * size + c.rentBase;
  const rentYear = cd(rentMicro * c.ledgersPerYear, MICRO);
  const touches = cd(c.ledgersPerYear, c.extendTo - c.threshold);
  const cost = rentYear + touches * c.opFee;
  const base = cd(cost * (BPS + c.bounty), c.yieldBps);
  return cd(base * (BPS + c.safety), BPS);
}

// main vault (DEPLOYMENTS.md)
export const main = { rentBase: 24_700n, rentByte: 3_108n, opFee: 20_000n, ledgersPerYear: 6_307_200n,
  extendTo: 3_000_000n, threshold: 500_000n, bounty: 1_000n, safety: 5_000n, yieldBps: 400n };

const xlm = (s) => (Number(s) / 1e7).toFixed(2);
if (process.argv[1]?.endsWith("economics.mjs")) {
  console.log("| record | yield 2% | yield 4% | yield 8% |\n|---|---|---|---|");
  for (const len of [36, 256, 1024]) {
    const cells = [200n, 400n, 800n].map((y) => `${xlm(required({ ...main, yieldBps: y }, len))} XLM`);
    console.log(`| ${len} B (entry ${len + 308} B) | ${cells.join(" | ")} |`);
  }
  console.log(`\ncheck: 36 B at 4% = ${required(main, 36)} stroops (on-chain quote: 287064690)`);
}
