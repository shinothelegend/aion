import { test } from "node:test";
import assert from "node:assert/strict";
import { isDue, shouldTouch, nextCheckLedger, type PinView } from "../src/logic.ts";

const THRESHOLD = 500_000;
const pin = (over: Partial<PinView> = {}): PinView => ({
  id: "aa",
  liveUntil: 9_259_196,
  surplus: 1_000_000n,
  payout: 600_000n,
  ...over,
});

test("a pin is due once live_until - latest <= threshold (boundary included)", () => {
  assert.equal(isDue(pin(), 9_259_196 - THRESHOLD - 1, THRESHOLD), false);
  assert.equal(isDue(pin(), 9_259_196 - THRESHOLD, THRESHOLD), true);
  assert.equal(isDue(pin(), 9_259_196 + 10, THRESHOLD), true);
});

test("touch only when due AND surplus covers the payout", () => {
  const due = 9_259_196 - THRESHOLD;
  assert.equal(shouldTouch(pin(), due, THRESHOLD), true);
  assert.equal(shouldTouch(pin({ surplus: 599_999n }), due, THRESHOLD), false);
  assert.equal(shouldTouch(pin({ surplus: 600_000n }), due, THRESHOLD), true);
  assert.equal(shouldTouch(pin(), due - 1, THRESHOLD), false);
});

test("a negative surplus (rounding below principal) never triggers a touch", () => {
  assert.equal(shouldTouch(pin({ surplus: -3n, payout: 0n }), 9_259_196, THRESHOLD), false);
});

test("nextCheckLedger is the earliest moment any pin becomes due", () => {
  const pins = [pin({ liveUntil: 9_000_000 }), pin({ liveUntil: 8_700_000 }), pin({ liveUntil: 9_500_000 })];
  assert.equal(nextCheckLedger(pins, THRESHOLD), 8_700_000 - THRESHOLD);
  assert.equal(nextCheckLedger([], THRESHOLD), null);
});
