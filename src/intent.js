// Payment intent: the exact promise an agent makes before paying.
// The intent hash is bound into the Stellar transaction memo (Memo.hash),
// so a receipt can be checked against the promise, not just "some payment".
import { createHash, randomBytes } from "node:crypto";

export function createIntent({ service, amountXlm, recipient, payer, ttlSeconds = 900 }) {
  if (!service || !recipient || !payer) throw new Error("service, recipient, payer required");
  const amount = Number(amountXlm);
  if (!Number.isFinite(amount) || amount <= 0) throw new Error("amountXlm must be > 0");
  const now = Math.floor(Date.now() / 1000);
  const intent = {
    v: 1,
    service: String(service),
    amountXlm: amount.toFixed(7),
    recipient: String(recipient),
    payer: String(payer),
    nonce: randomBytes(16).toString("hex"),
    issuedAt: now,
    expiresAt: now + ttlSeconds,
  };
  intent.intentHash = intentHash(intent);
  return intent;
}

// Canonical JSON: sorted keys, hash field excluded. Deterministic across runs.
export function canonicalIntent(intent) {
  const { intentHash: _drop, ...rest } = intent;
  const sorted = Object.fromEntries(Object.entries(rest).sort(([a], [b]) => a.localeCompare(b)));
  return JSON.stringify(sorted);
}

export function intentHash(intent) {
  return createHash("sha256").update(canonicalIntent(intent)).digest("hex");
}
