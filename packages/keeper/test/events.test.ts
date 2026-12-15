import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parseEvent } from "../src/events.ts";

// A real `pinned` event read from the testnet RPC on 15 Dec 2026 (tx 7f1706cf...).
const real = JSON.parse(readFileSync(new URL("./fixtures/pinned-event.json", import.meta.url), "utf8"));

test("parses a real Pinned event from testnet", () => {
  const e = parseEvent(real);
  assert.deepEqual(e, {
    kind: "pinned",
    id: "a049580ef198b49f84b9b2a9f7059d0b0f7eeb03a5731bbf06b81d2d42812020",
    ledger: 6259196,
    txHash: "7f1706cf44ac19e21385d47ddc1e2116ca9629b3b5400f4aa3c7377e8825b7d5",
    liveUntil: 9259196,
  });
});

test("parses a Touched event", () => {
  const e = parseEvent({
    ledger: 6259300,
    txHash: "ab".repeat(32),
    topicJson: [{ symbol: "touched" }, { bytes: "cd".repeat(32) }, { address: "GKEEPER" }],
    valueJson: { map: [{ key: { symbol: "live_until" }, val: { u32: 9259300 } }, { key: { symbol: "paid" }, val: { i128: "585693" } }] },
  });
  assert.equal(e?.kind, "touched");
  assert.equal(e?.liveUntil, 9259300);
  assert.equal(e?.id, "cd".repeat(32));
});

test("ignores events that are not Pinned or Touched", () => {
  assert.equal(parseEvent({ ledger: 1, txHash: "x", topicJson: [{ symbol: "unpinned" }, { bytes: "ee".repeat(32) }], valueJson: { map: [] } }), null);
  assert.equal(parseEvent({ ledger: 1, txHash: "x", topicJson: [], valueJson: null }), null);
});
