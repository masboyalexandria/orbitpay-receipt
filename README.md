# OrbitPay Receipt — agent payments on Stellar, bound to their intent

**Demo (one command):** `npm install && npm run demo`
**Proof tx (Stellar testnet):** https://stellar.expert/explorer/testnet/tx/2046450efdb6f1fde7fc7ae19e7a9ecdb891d5a959a2d784d0a74b279d2bf447
**Verify that receipt yourself:**
`npm run verify -- 2046450efdb6f1fde7fc7ae19e7a9ecdb891d5a959a2d784d0a74b279d2bf447 examples/last-receipt.json`

An AI agent paying for a metered API call needs more than "a payment
happened". The service needs to know the payment matches the exact quote:
this service, this amount, this recipient, this payer, before expiry — and
that the same receipt can't be replayed for a second call.

OrbitPay Receipt binds the payment to its promise:

1. **Intent** — `{service, amountXlm, recipient, payer, nonce, issuedAt, expiresAt}`,
   hashed with SHA-256 over canonical JSON (`src/intent.js`).
2. **Pay** — a native XLM payment on Stellar testnet whose memo is
   `Memo.hash(intentHash)` (`src/stellar.js`). The binding is on-chain.
3. **Check** — a deterministic checker (`src/checker.js`) re-reads the
   transaction from Horizon and returns one boolean per rule: intent hash
   valid, tx successful, memo binds intent, native XLM, amount matches,
   recipient matches, payer matches, paid after issue and before expiry.
   Same inputs, same verdict — no clock, no network inside the checker.
4. **Redeem once** — the intent nonce can be redeemed exactly once per
   service, so a receipt can't be replayed.

## How to run

```bash
npm install
npm run demo     # end-to-end on testnet: fund, intent, pay, verify, replay-guard
npm test         # 7 unit tests incl. tampered amount/recipient/memo/expiry
npm run verify -- <txHash> examples/last-receipt.json
```

No environment variables, no secrets, no real funds: accounts are generated
per run and funded by friendbot on Stellar testnet.

## Who it is for

Metered API/tool providers selling to agents, and agent frameworks that need
an auditable receipt for every paid call. It is the receipt layer that
x402-style agent payments on Stellar still need: quote → pay → prove.

## Honest scope

Testnet only. Native XLM only (no trustlines/assets yet). The replay store
in the demo is an in-memory `Set`; production would persist it. Built during
Stellar Hacks: Full Orbit (Dec 2026).
