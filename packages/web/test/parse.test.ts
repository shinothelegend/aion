import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { scValToNative, xdr } from "@stellar/stellar-sdk";
import { parseConfig, parseEvent, parseStatus } from "../src/parse.ts";

const events = JSON.parse(readFileSync(new URL("./fixtures/events-old-demo-vault.json", import.meta.url), "utf8")).events as any[];
const fx = JSON.parse(readFileSync(new URL("./fixtures/status-and-config-main.json", import.meta.url), "utf8"));
const native = (b64: string) => scValToNative(xdr.ScVal.fromXDR(b64, "base64"));

test("a real `pinned` event parses to id, owner, live_until, principal", () => {
  const raw = events.find((e) => e.topicJson[0].symbol === "pinned");
  const e = parseEvent(raw)!;
  assert.equal(e.kind, "pinned");
  assert.match(e.id, /^[0-9a-f]{64}$/);
  assert.match(e.actor, /^G[A-Z2-7]{55}$/);
  assert.ok(e.liveUntil > 6_000_000);
  assert.ok(e.amount > 0n, "pinned amount is the principal");
  assert.equal(e.txHash, raw.txHash);
  assert.equal(e.ledger, raw.ledger);
});

test("a real `touched` event parses to the keeper and the amount paid", () => {
  const raw = events.find((e) => e.topicJson[0].symbol === "touched");
  const e = parseEvent(raw)!;
  assert.equal(e.kind, "touched");
  assert.match(e.actor, /^G[A-Z2-7]{55}$/);
  assert.ok(e.amount > 0n && e.amount < 100_000n, "demo cadence pays a few hundred stroops");
  assert.ok(e.liveUntil > raw.ledger);
});

test("events that are not pinned/touched, or are malformed, are skipped", () => {
  assert.equal(parseEvent({ ...events[0], topicJson: [{ symbol: "unpinned" }, { bytes: "00" }] }), undefined);
  assert.equal(parseEvent({ ledger: 1, txHash: "x", ledgerClosedAt: "t", topicJson: [], valueJson: null }), undefined);
});

test("status simulation result (real XDR) parses to the numbers the Record page shows", () => {
  const s = parseStatus(fx.id, native(fx.statusRetvalXdr));
  assert.equal(s.id, fx.id);
  assert.equal(s.principal, 287_064_690n);
  assert.equal(s.size, 344);
  assert.equal(typeof s.value, "bigint");
  assert.equal(s.surplus, s.value - s.principal);
  assert.equal(typeof s.due, "boolean");
  assert.match(s.owner, /^G[A-Z2-7]{55}$/);
});

test("config simulation result (real XDR) parses to the vault's real parameters", () => {
  const c = parseConfig(native(fx.configRetvalXdr));
  assert.equal(c.extendTo, 3_000_000);
  assert.equal(c.threshold, 500_000);
  assert.equal(c.bountyBps, 1000);
  assert.equal(c.opFee, 20_000n);
  assert.equal(c.rentBaseMicro, 24_700n);
  assert.equal(c.rentByteMicro, 3_108n);
  assert.equal(c.maxData, 4096);
});
