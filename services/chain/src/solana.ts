/**
 * Solana anchoring — writes a Merkle root to the Solana Memo program.
 *
 * Session 20. The root is recorded as a memo on a low-cost public ledger so the
 * audit batch is independently verifiable. ERC-4337 / heir smart accounts are
 * out of scope here.
 *
 * Session 24 adds anchorEvent() for per-event emission (one tx per AuditLog
 * entry). The keypair is cached at module load — fixes code review finding #7
 * (solanaMode() previously called loadKeypair() on every invocation, parsing
 * the JSON secret each time).
 *
 * Real mode  (SOLANA_RPC_URL set AND SOLANA_SECRET_KEY a valid keypair JSON):
 *   sends a Memo-program transaction containing the root, returns the signature.
 * Mock mode  (either env var missing/invalid):
 *   returns MOCK-SOLANA-{uuid} / MOCK-EVENT-{uuid}, no network call.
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

// Keypair cached at module load — avoids JSON.parse on every call (fix #7).
const _keypair: Keypair | null = (() => {
  const secret = process.env.SOLANA_SECRET_KEY;
  if (!secret) return null;
  try {
    return Keypair.fromSecretKey(Uint8Array.from(JSON.parse(secret) as number[]));
  } catch {
    return null;
  }
})();

export interface SolanaAnchorResult {
  tx_signature: string;
  chain: string; // "solana-devnet" | "solana-mainnet-beta" | "mock"
  slot: number | null; // null only in mock mode
  anchored_at: number; // unix seconds
}

export interface SolanaEventPayload {
  vault_id_hash: string;
  action: string;
  chain_hash: string;
  sequence_number: number;
  timestamp: number;
}

export interface SolanaEventResult {
  tx_signature: string;
  slot: number | null;
  cluster: string;
  mock: boolean;
  emitted_at: number; // unix seconds
}

export function solanaMode(): "real" | "mock" {
  return process.env.SOLANA_RPC_URL && _keypair ? "real" : "mock";
}

export async function anchorOnSolana(merkleRoot: string): Promise<SolanaAnchorResult> {
  const rpc = process.env.SOLANA_RPC_URL;
  const keypair = _keypair;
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
  const confirm = await connection.confirmTransaction(signature, "confirmed");
  const cluster = process.env.SOLANA_CLUSTER ?? "devnet";
  return {
    tx_signature: signature,
    chain: `solana-${cluster}`,
    // Prefer the tx's actual processed slot; fall back to the confirmation
    // context slot if the status has already aged out (avoids the null race).
    slot: (await connection.getSignatureStatus(signature)).value?.slot ?? confirm.context.slot,
    anchored_at: nowSec,
  };
}

/**
 * Emit a per-event Solana memo transaction (Session 24).
 *
 * Memo content (JSON, no PII, compact keys to stay well under 566-byte limit):
 *   { "ra": "1", "v": vault_id_hash, "a": action, "h": chain_hash,
 *     "s": sequence_number, "t": timestamp }
 *
 * Mock mode (SOLANA_RPC_URL or keypair absent): returns MOCK-EVENT-{uuid},
 * mock: true, no network call.
 */
export async function anchorEvent(payload: SolanaEventPayload): Promise<SolanaEventResult> {
  const rpc = process.env.SOLANA_RPC_URL;
  const keypair = _keypair;
  const emittedAt = Math.floor(Date.now() / 1000);

  if (!rpc || !keypair) {
    const sig = `MOCK-EVENT-${crypto.randomUUID()}`;
    console.warn(
      `[chain-sidecar] Solana event mock mode — action=${payload.action} sig=${sig}`,
    );
    return { tx_signature: sig, slot: null, cluster: "mock", mock: true, emitted_at: emittedAt };
  }

  const cluster = process.env.SOLANA_CLUSTER ?? "devnet";
  const memo = JSON.stringify({
    ra: "1",
    v: payload.vault_id_hash,
    a: payload.action,
    h: payload.chain_hash,
    s: payload.sequence_number,
    t: payload.timestamp,
  });

  const connection = new Connection(rpc, "confirmed");
  const ix = new TransactionInstruction({
    keys: [{ pubkey: keypair.publicKey, isSigner: true, isWritable: true }],
    programId: MEMO_PROGRAM_ID,
    data: Buffer.from(memo, "utf-8"),
  });
  const tx = new Transaction().add(ix);
  const signature = await connection.sendTransaction(tx, [keypair]);
  const confirm = await connection.confirmTransaction(signature, "confirmed");

  return {
    tx_signature: signature,
    // Prefer the tx's actual processed slot; fall back to the confirmation
    // context slot if the status has already aged out (avoids the null race).
    slot: (await connection.getSignatureStatus(signature)).value?.slot ?? confirm.context.slot,
    cluster,
    mock: false,
    emitted_at: emittedAt,
  };
}
