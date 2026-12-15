import { test } from "node:test";
import assert from "node:assert/strict";
import { formatXlm, shortId, ledgerToDate, humanDuration, pinIdFromText, isPinId } from "../src/format.ts";

test("formatXlm shows stroops as XLM with at most 4 decimals, trimmed", () => {
  assert.equal(formatXlm(287_064_690n), "28.7065");
  assert.equal(formatXlm(10_000_000n), "1");
  assert.equal(formatXlm(0n), "0");
  assert.equal(formatXlm(-3n), "0");
  assert.equal(formatXlm(-5_000_000n), "-0.5");
  assert.equal(formatXlm(17_827n), "0.0018");
  assert.equal(formatXlm("1000000000"), "100");
});

test("shortId keeps both ends of a long identifier", () => {
  assert.equal(shortId("GCVLJCDEGGMCRSBGZTJRFJVFM6CZFGLM3L5VVKMHWMSLZTAIEWCKBRPY"), "GCVL…BRPY");
  assert.equal(shortId("abc"), "abc");
});

test("ledgerToDate estimates from the latest ledger at 5 s per ledger", () => {
  const now = Date.UTC(2026, 11, 15, 7, 0, 0);
  const d = ledgerToDate(6_259_196 + 17_280, 6_259_196, now, 5);
  assert.equal(d.toISOString(), "2026-12-16T07:00:00.000Z");
  const past = ledgerToDate(6_259_196 - 12, 6_259_196, now, 5);
  assert.equal(past.toISOString(), "2026-12-15T06:59:00.000Z");
});

test("humanDuration rounds to its largest unit", () => {
  assert.equal(humanDuration(3_000_000 * 5), "174 days");
  assert.equal(humanDuration(50 * 5), "4 min");
  assert.equal(humanDuration(17_280 * 5), "1 day");
  assert.equal(humanDuration(0), "now");
});

test("pinIdFromText is the sha-256 of the text, hex; isPinId validates", async () => {
  const id = await pinIdFromText("deed:lot-42/plan-7/owner-hash:9f2c1a");
  assert.equal(id, "a049580ef198b49f84b9b2a9f7059d0b0f7eeb03a5731bbf06b81d2d42812020");
  assert.equal(isPinId(id), true);
  assert.equal(isPinId("xyz"), false);
  assert.equal(isPinId(id.toUpperCase()), false);
});
