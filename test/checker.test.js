import { test } from "node:test";
import assert from "node:assert/strict";
import { createIntent, intentHash } from "../src/intent.js";
import { checkReceipt, redeemOnce } from "../src/checker.js";

const PAYER = "G" + "A".repeat(55);
const PAYEE = "G" + "B".repeat(55);

function fixture() {
  const intent = createIntent({
    service: "metered-api:/v1/summarize",
    amountXlm: "0.25",
    recipient: PAYEE,
    payer: PAYER,
  });
  const tx = {
    hash: "f".repeat(64),
    successful: true,
    memo_type: "hash",
    memo: Buffer.from(intent.intentHash, "hex").toString("base64"),
    source_account: PAYER,
    ledger: 12345,
    created_at: new Date((intent.issuedAt + 30) * 1000).toISOString(),
  };
  const ops = [
    { type: "payment", asset_type: "native", amount: "0.2500000", from: PAYER, to: PAYEE },
  ];
  return { intent, tx, ops };
}

test("valid receipt passes every check", () => {
  const { intent, tx, ops } = fixture();
  const v = checkReceipt(intent, tx, ops);
  assert.equal(v.ok, true);
  assert.equal(v.verdict, "PAID_AND_BOUND");
});

test("tampered amount is rejected", () => {
  const { intent, tx, ops } = fixture();
  ops[0].amount = "0.0100000";
  const v = checkReceipt(intent, tx, ops);
  assert.equal(v.ok, false);
  assert.equal(v.checks.amountMatches, false);
});

test("payment to someone else is rejected", () => {
  const { intent, tx, ops } = fixture();
  ops[0].to = "G" + "C".repeat(55);
  assert.equal(checkReceipt(intent, tx, ops).checks.recipientMatches, false);
});

test("memo not bound to the intent is rejected", () => {
  const { intent, tx, ops } = fixture();
  tx.memo = Buffer.alloc(32, 7).toString("base64");
  assert.equal(checkReceipt(intent, tx, ops).checks.memoBindsIntent, false);
});

test("edited intent breaks its own hash", () => {
  const { intent, tx, ops } = fixture();
  intent.amountXlm = "9.0000000"; // hash no longer matches content
  assert.notEqual(intent.intentHash, intentHash(intent));
  assert.equal(checkReceipt(intent, tx, ops).checks.intentHashValid, false);
});

test("late payment after expiry is rejected", () => {
  const { intent, tx, ops } = fixture();
  tx.created_at = new Date((intent.expiresAt + 60) * 1000).toISOString();
  assert.equal(checkReceipt(intent, tx, ops).checks.paidBeforeExpiry, false);
});

test("nonce redeems exactly once (replay guard)", () => {
  const { intent } = fixture();
  const seen = new Set();
  assert.equal(redeemOnce(intent, seen).ok, true);
  assert.equal(redeemOnce(intent, seen).ok, false);
});
