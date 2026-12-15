import { test } from "node:test";
import assert from "node:assert/strict";
import { explainContractError } from "../src/errors.ts";

// Messages are the real shapes RPC simulation returns: "HostError: Error(Contract, #5)" inside a longer string.
const sim = (code: number) => `touch: HostError: Error(Contract, #${code})\n\nEvent log (newest first):\n   0: [Diagnostic Event] topics:[error, Error(Contract, #${code})]`;

test("explainContractError maps every vault error code to a plain sentence", () => {
  const expected: Record<number, RegExp> = {
    2: /deposit.*quote|underfunded|less than/i,
    3: /already/i,
    4: /no such record/i,
    5: /not due/i,
    6: /owner/i,
    7: /parameter|invalid/i,
    9: /no surplus|principal/i,
    10: /too (large|big)|bytes/i,
    12: /limit|bounds/i,
    13: /cooldown|too soon|wait/i,
  };
  for (const [code, re] of Object.entries(expected)) {
    const out = explainContractError(sim(Number(code)));
    assert.match(out, re, `code ${code}: ${out}`);
    assert.doesNotMatch(out, /Event log|HostError/, "no raw diagnostics leak into the UI");
  }
});

test("an unknown code or a non-contract error passes the original text through, trimmed to one line", () => {
  assert.equal(explainContractError("Error(Contract, #99)"), "Error(Contract, #99)");
  assert.equal(explainContractError("fetch failed"), "fetch failed");
  assert.equal(explainContractError("first line\nsecond line"), "first line");
});
