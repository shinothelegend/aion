import { test } from "node:test";
import assert from "node:assert/strict";
import { loadConfig } from "../src/config.ts";

test("missing vault id or keeper secret fails loudly with the variable name", () => {
  assert.throws(() => loadConfig({ KEEPER_SECRET: "S" }), /Setup required: AION_VAULT_ID/);
  assert.throws(() => loadConfig({ AION_VAULT_ID: "C" }), /Setup required: KEEPER_SECRET/);
});

test("defaults point at public testnet RPC and a 30 s poll", () => {
  const c = loadConfig({ AION_VAULT_ID: "C", KEEPER_SECRET: "S" });
  assert.equal(c.rpcUrl, "https://soroban-testnet.stellar.org");
  assert.equal(c.pollSeconds, 30);
  assert.equal(c.logPath, "deployments/keeper-log.jsonl");
});
