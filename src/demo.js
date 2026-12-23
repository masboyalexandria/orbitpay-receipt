// One-command end-to-end demo on Stellar testnet:
//   npm run demo
// Creates an agent (payer) + a metered service (recipient), funds both via
// friendbot, issues a payment intent, pays it with the intent hash in the
// memo, then verifies the on-chain receipt against the intent.
import * as StellarSdk from "@stellar/stellar-sdk";
import { writeFileSync } from "node:fs";
import { createIntent } from "./intent.js";
import { checkReceipt, redeemOnce } from "./checker.js";
import { fundTestnetAccount, payIntent, fetchTxAndOps, explorerTxUrl } from "./stellar.js";

const agent = StellarSdk.Keypair.random();
const service = StellarSdk.Keypair.random();
console.log("agent (payer)    :", agent.publicKey());
console.log("service (payee)  :", service.publicKey());

console.log("\nFunding both accounts via friendbot (testnet)...");
await fundTestnetAccount(agent.publicKey());
await fundTestnetAccount(service.publicKey());

// The agent wants one metered API call. Price quoted by the service: 0.25 XLM.
const intent = createIntent({
  service: "metered-api:/v1/summarize",
  amountXlm: "0.25",
  recipient: service.publicKey(),
  payer: agent.publicKey(),
});
console.log("\nPayment intent:");
console.log(JSON.stringify(intent, null, 2));

console.log("\nPaying on testnet (memo = intent hash)...");
const submitted = await payIntent(agent, intent);
console.log("tx hash:", submitted.hash);
console.log("explorer:", explorerTxUrl(submitted.hash));

console.log("\nVerifying receipt from Horizon (independent read)...");
const { tx, operations } = await fetchTxAndOps(submitted.hash);
const verdict = checkReceipt(intent, tx, operations);
console.log(JSON.stringify(verdict, null, 2));

const seen = new Set();
console.log("\nRedeem once:", redeemOnce(intent, seen));
console.log("Replay same receipt:", redeemOnce(intent, seen));

writeFileSync(
  new URL("../examples/last-receipt.json", import.meta.url),
  JSON.stringify({ intent, verdict, explorer: explorerTxUrl(submitted.hash) }, null, 2) + "\n",
);
console.log("\nSaved examples/last-receipt.json");
if (!verdict.ok) process.exit(1);
console.log("DEMO OK — payment is bound to its intent and verified on-chain.");
