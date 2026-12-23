// Deterministic receipt checker.
// Input: an intent + the Horizon transaction record + its operations.
// Output: a verdict with one boolean per check. No network, no clock of its
// own (ledger time comes from the tx), so the same inputs always agree.
import { intentHash } from "./intent.js";

function memoHashHex(tx) {
  if (tx.memo_type !== "hash" || !tx.memo) return null;
  // Horizon returns hash memos base64-encoded.
  return Buffer.from(tx.memo, "base64").toString("hex");
}

export function checkReceipt(intent, tx, operations) {
  const checks = {};
  checks.intentHashValid = intent.intentHash === intentHash(intent);
  checks.txSuccessful = tx.successful === true;
  checks.memoBindsIntent = memoHashHex(tx) === intent.intentHash;

  const payment = (operations || []).find((op) => op.type === "payment");
  checks.hasPayment = Boolean(payment);
  checks.assetIsNativeXlm = payment?.asset_type === "native";
  checks.amountMatches = payment
    ? Number(payment.amount).toFixed(7) === Number(intent.amountXlm).toFixed(7)
    : false;
  checks.recipientMatches = payment?.to === intent.recipient;
  checks.payerMatches = (payment?.from || tx.source_account) === intent.payer;

  const ledgerTime = Math.floor(new Date(tx.created_at).getTime() / 1000);
  checks.paidBeforeExpiry = ledgerTime <= intent.expiresAt;
  checks.paidAfterIssue = ledgerTime >= intent.issuedAt - 60; // 60s clock skew

  const ok = Object.values(checks).every(Boolean);
  return {
    ok,
    verdict: ok ? "PAID_AND_BOUND" : "REJECTED",
    checks,
    txHash: tx.hash,
    ledger: tx.ledger ?? tx.ledger_attr ?? null,
    paidAt: tx.created_at,
  };
}

// Replay guard: an intent nonce may be redeemed exactly once per service.
// `seen` is a Set the caller persists (file/db); this stays pure.
export function redeemOnce(intent, seen) {
  const key = `${intent.service}:${intent.nonce}`;
  if (seen.has(key)) return { ok: false, reason: "nonce already redeemed (replay)" };
  seen.add(key);
  return { ok: true, key };
}
