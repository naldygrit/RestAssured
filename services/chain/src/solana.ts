/**
 * Solana anchoring — writes a Merkle root to the Solana Memo program.
 *
 * Session 20. The root is recorded as a memo on a low-cost public ledger so the
 * audit batch is independently verifiable. ERC-4337 / heir smart accounts are
 * out of scope here.
 *
 * Real mode  (SOLANA_RPC_URL set AND SOLANA_SECRET_KEY a valid keypair JSON):
 *   sends a Memo-program transaction containing the root, returns the signature.
 * Mock mode  (either env var missing/invalid):
 *   returns MOCK-SOLANA-{uuid}, no network call.
 *
 * SOLANA_SECRET_KEY is the Solana-CLI keypair file format (a JSON array of
 * 64 bytes). It is never logged and never returned in any response.
 */
import crypto from "crypto";
import {
  Connection,
  Keypair,
  PublicKey,
  Transaction,
  TransactionInstruction,
} from "@solana/web3.js";

const MEMO_PROGRAM_ID = new PublicKey("MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr");

export interface SolanaAnchorResult {
  tx_signature: string;
  chain: string; // "solana-devnet" | "solana-mainnet-beta" | "mock"
  slot: number | null;
  anchored_at: number; // unix seconds
}

function loadKeypair(): Keypair | null {
  const secret = process.env.SOLANA_SECRET_KEY;
  if (!secret) return null;
  try {
    const arr = JSON.parse(secret) as number[];
    return Keypair.fromSecretKey(Uint8Array.from(arr));
  } catch {
    return null;
  }
}

export function solanaMode(): "real" | "mock" {
  return process.env.SOLANA_RPC_URL && loadKeypair() ? "real" : "mock";
}

export async function anchorOnSolana(merkleRoot: string): Promise<SolanaAnchorResult> {
  const rpc = process.env.SOLANA_RPC_URL;
  const keypair = loadKeypair();
  const nowSec = Math.floor(Date.now() / 1000);

  if (!rpc || !keypair) {
    const sig = `MOCK-SOLANA-${crypto.randomUUID()}`;
    console.warn(`[chain-sidecar] Solana mock mode — root=${merkleRoot} sig=${sig}`);
    return { tx_signature: sig, chain: "mock", slot: null, anchored_at: nowSec };
  }

  const connection = new Connection(rpc, "confirmed");
  const memo = `restassured:audit-anchor:${merkleRoot}`;
  const ix = new TransactionInstruction({
    keys: [{ pubkey: keypair.publicKey, isSigner: true, isWritable: true }],
    programId: MEMO_PROGRAM_ID,
    data: Buffer.from(memo, "utf-8"),
  });
  const tx = new Transaction().add(ix);
  const signature = await connection.sendTransaction(tx, [keypair]);
  await connection.confirmTransaction(signature, "confirmed");
  const status = await connection.getSignatureStatus(signature);
  const cluster = process.env.SOLANA_CLUSTER ?? "devnet";
  return {
    tx_signature: signature,
    chain: `solana-${cluster}`,
    slot: status?.value?.slot ?? null,
    anchored_at: nowSec,
  };
}
