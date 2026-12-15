import { test } from "node:test";
import assert from "node:assert/strict";
import { formatReport, summariseLog, type ReportRow } from "../src/report.ts";

const rows: ReportRow[] = [
  { id: "d83fb7f4aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa", principal: 282_972_443n, value: 282_989_053n, surplus: 16_610n, liveUntil: 6_390_300, due: false, touches: 5, paid: 700n },
  { id: "41abd0eeaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa", principal: 282_972_443n, value: 282_972_441n, surplus: -2n, liveUntil: 6_390_041, due: true, touches: 0, paid: 0n },
];

test("formatReport prints principal, value, surplus and whether value >= principal, per pin", () => {
  const out = formatReport(rows);
  assert.match(out, /\| d83fb7f4… \| 282972443 \| 282989053 \| 16610 \| 5 \| 700 \| yes \|/);
  assert.match(out, /\| 41abd0ee… \| 282972443 \| 282972441 \| -2 \| 0 \| 0 \| no \(rounding: 2 stroops\) \|/);
  assert.equal(out.split("\n").length, 4, "header, separator, one line per pin");
});

test("summariseLog counts paid touches and sums what was paid per vault and pin", () => {
  const lines = [
    { id: "aa", vault: "V1", paidStroops: "120", txHash: "t1" },
    { id: "aa", vault: "V1", paidStroops: "130", txHash: "t2" },
    { id: "bb", vault: "V1", paidStroops: "140", txHash: "t3" },
    { id: "aa", vault: "V2", paidStroops: "999", txHash: "t4" },
    { id: "cc", paidStroops: "191", txHash: "t5" }, // old lines carry no vault
  ].map((l) => JSON.stringify(l)).join("\n") + "\n";
  const s = summariseLog(lines, "V1");
  assert.equal(s.total, 3);
  assert.deepEqual(s.byId.get("aa"), { touches: 2, paid: 250n });
  assert.deepEqual(s.byId.get("bb"), { touches: 1, paid: 140n });
  assert.equal(s.byId.get("cc"), undefined);
});
