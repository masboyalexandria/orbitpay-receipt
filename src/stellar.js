// Thin Stellar testnet layer: friendbot funding, intent-bound payment,
// Horizon reads. Testnet only — no real funds anywhere in this project.
import * as StellarSdk from "@stellar/stellar-sdk";

export const HORIZON = "https://horizon-testnet.stellar.org";
export const server = new StellarSdk.Horizon.Server(HORIZON);

export async function fundTestnetAccount(publicKey) {
  const res = await fetch(`https://friendbot.stellar.org?addr=${encodeURIComponent(publicKey)}`);
  if (!res.ok) throw new Error(`friendbot failed: HTTP ${res.status}`);
  return res.json();
}

export async function payIntent(payerKeypair, intent) {
  const account = await server.loadAccount(payerKeypair.publicKey());
  const tx = new StellarSdk.TransactionBuilder(account, {
    fee: StellarSdk.BASE_FEE,
    networkPassphrase: StellarSdk.Networks.TESTNET,
  })
    .addOperation(
      StellarSdk.Operation.payment({
        destination: intent.recipient,
        asset: StellarSdk.Asset.native(),
        amount: intent.amountXlm,
      }),
    )
    // Bind the payment to the exact intent: memo = sha256(intent).
    .addMemo(StellarSdk.Memo.hash(Buffer.from(intent.intentHash, "hex")))
    .setTimeout(180)
    .build();
  tx.sign(payerKeypair);
  let lastErr;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      return await server.submitTransaction(tx);
    } catch (err) {
      lastErr = err;
      // A 400 with result codes is a real rejection — do not retry those.
      if (err?.response?.status === 400) throw err;
      await new Promise((r) => setTimeout(r, 2000 * attempt));
    }
  }
  throw lastErr;
}

async function withRetry(fn, attempts = 4) {
  let lastErr;
  for (let i = 1; i <= attempts; i++) {
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
      await new Promise((r) => setTimeout(r, 1500 * i));
    }
  }
  throw lastErr;
}

export async function fetchTxAndOps(txHash) {
  const tx = await withRetry(() => server.transactions().transaction(txHash).call());
  const ops = await withRetry(() => server.operations().forTransaction(txHash).call());
  return { tx, operations: ops.records };
}

export const explorerTxUrl = (hash) => `https://stellar.expert/explorer/testnet/tx/${hash}`;
