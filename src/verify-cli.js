// Verify any receipt independently:
//   npm run verify -- <txHash> examples/last-receipt.json
// Re-reads the transaction from Horizon and re-checks it against the intent
// stored in the JSON file. Exit code 0 only if every check passes.
import { readFileSync } from "node:fs";
import { checkReceipt } from "./checker.js";
import { fetchTxAndOps, explorerTxUrl } from "./stellar.js";

const [txHash, intentFile] = process.argv.slice(2);
if (!txHash || !intentFile) {
  console.error("usage: npm run verify -- <txHash> <intent-or-receipt.json>");
  process.exit(2);
}
const parsed = JSON.parse(readFileSync(intentFile, "utf8"));
const intent = parsed.intent || parsed;
const { tx, operations } = await fetchTxAndOps(txHash);
const verdict = checkReceipt(intent, tx, operations);
console.log(JSON.stringify({ ...verdict, explorer: explorerTxUrl(txHash) }, null, 2));
process.exit(verdict.ok ? 0 : 1);
