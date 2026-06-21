/**
 * Chain sidecar service — blockchain operations for RestAssured.
 *
 * Session 14: POST /upload shell (mock)
 * Session 16: Arweave Turbo SDK wired — real uploads active when ARWEAVE_WALLET_JWK is set
 * Session 17: L2 audit log Merkle root anchoring (Base or Optimism via viem)
 * Session 18: ERC-4337 smart account provisioning for heirs (Alchemy Account Kit)
 *
 * This service is internal only (chain.restassured.fr, not user-facing).
 * The Django API calls it; no external client calls it directly.
 *
 * OpenAPI contract (POST /upload):
 *   Request:  { document_id: string, encrypted_bytes_b64: string }
 *   Response: { tx_id: string, gateway_url: string }
 *
 * Security:
 *   ARWEAVE_WALLET_JWK is never logged, never returned in any response.
 *   Only encrypted bytes are uploaded to Arweave — plaintext never leaves the client.
 *   tx_id is public by design (Arweave is a public ledger); unreadable without vault key.
 */
import "dotenv/config";
import crypto from "crypto";
import { Readable } from "stream";
import express, { Request, Response, NextFunction } from "express";
import { TurboFactory } from "@ardrive/turbo-sdk";
import { computeMerkleRoot, AnchorEntry } from "./merkle";
import { anchorEvent, anchorOnSolana, solanaMode } from "./solana";
import { anchorOnL2, l2Mode, l2ChainName } from "./l2";

const app = express();
const PORT = process.env.PORT ?? 4000;
const GATEWAY = (process.env.ARWEAVE_GATEWAY_URL ?? "https://arweave.net").replace(/\/$/, "");

app.use(express.json({ limit: "50mb" }));

// Shared-secret auth. Django sends X-Internal-Auth: $CHAIN_SIDECAR_AUTH_TOKEN.
// Missing token in production = fail-closed (all non-health requests rejected).
// Missing token in dev = warn + skip auth.
const SIDECAR_AUTH_TOKEN = process.env.SIDECAR_AUTH_TOKEN ?? "";
const IS_PROD = process.env.NODE_ENV === "production";

if (SIDECAR_AUTH_TOKEN) {
  console.log("[chain-sidecar] Auth enforced via X-Internal-Auth header");
} else if (IS_PROD) {
  console.error(
    "[chain-sidecar] SIDECAR_AUTH_TOKEN not set in production — " +
    "all non-health requests will be rejected",
  );
} else {
  console.warn("[chain-sidecar] SIDECAR_AUTH_TOKEN not set — auth skipped (dev mode)");
}

app.use((req: Request, res: Response, next: NextFunction) => {
  // GET /health is exempt — used by orchestration health checks.
  if (req.path === "/health" && req.method === "GET") return next();
  if (!SIDECAR_AUTH_TOKEN) {
    if (IS_PROD) {
      res.status(401).json({ error: "unauthorized" });
      return;
    }
    return next(); // dev: skip auth
  }
  const provided = String(req.headers["x-internal-auth"] ?? "");
  // Constant-time compare — prevents timing oracle on the token.
  const a = Buffer.from(provided, "utf8");
  const b = Buffer.from(SIDECAR_AUTH_TOKEN, "utf8");
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    res.status(401).json({ error: "unauthorized" });
    return;
  }
  next();
});

// Initialise Turbo client once at startup. TurboFactory.authenticated() is synchronous.
// If wallet is absent or malformed, fall back to mock mode rather than crashing.
let turbo: ReturnType<typeof TurboFactory.authenticated> | null = null;
const walletJwk = process.env.ARWEAVE_WALLET_JWK;
if (walletJwk) {
  try {
    turbo = TurboFactory.authenticated({ privateKey: JSON.parse(walletJwk) });
    console.log("[chain-sidecar] Turbo client initialised — real uploads active");
  } catch (err) {
    console.error("[chain-sidecar] Turbo init failed — falling back to mock mode:", err);
  }
} else {
  console.warn("[chain-sidecar] ARWEAVE_WALLET_JWK not set — mock mode active");
}

app.get("/health", (_req: Request, res: Response) => {
  res.json({
    status: "ok",
    service: "chain-sidecar",
    mode: turbo ? "real" : "mock",
    solana: solanaMode(),
    solana_event_mode: solanaMode(),
    l2: l2Mode(),
    l2_chain: l2ChainName(),
    sessions_built: [
      "session-14-shell",
      "session-16-turbo",
      "session-20-solana-anchor",
      "session-21-l2-anchor",
      "session-24-solana-per-event",
    ],
  });
});

/**
 * Validate and coerce a request body of audit-log entries into AnchorEntry[].
 * Shared by POST /anchor (Solana) and POST /anchor-l2 (Session 21).
 * Returns null with the entries unset when the body is malformed.
 */
function parseEntries(body: unknown): AnchorEntry[] | null {
  const entries = (body as { entries?: unknown })?.entries;
  if (!Array.isArray(entries) || entries.length === 0) return null;
  for (const e of entries) {
    if (!e || typeof e !== "object") return null;
    const r = e as Record<string, unknown>;
    if (typeof r.id !== "string" || typeof r.action !== "string" || typeof r.timestamp !== "string") {
      return null;
    }
  }
  return entries as AnchorEntry[];
}

/**
 * POST /anchor — Solana memo anchoring (Session 20).
 *
 * Body:  { entries: [{ id, action, timestamp, user_id, vault_id, metadata }] }
 * Computes the Merkle root, writes it to Solana (or mock), returns:
 *   { tx_signature, chain, merkle_root, batch_size, slot, anchored_at }
 */
app.post("/anchor", async (req: Request, res: Response) => {
  const entries = parseEntries(req.body);
  if (!entries) {
    res.status(400).json({ error: "entries must be a non-empty array of {id, action, timestamp, ...}" });
    return;
  }

  const merkleRoot = computeMerkleRoot(entries);
  try {
    const result = await anchorOnSolana(merkleRoot);
    res.json({
      tx_signature: result.tx_signature,
      chain: result.chain,
      merkle_root: merkleRoot,
      batch_size: entries.length,
      slot: result.slot,
      anchored_at: result.anchored_at,
    });
  } catch (err) {
    console.error("[chain-sidecar] Solana anchor failed:", err);
    res.status(503).json({ error: "solana_unavailable" });
  }
});

/**
 * POST /anchor-l2 — L2 (Base) anchoring (Session 21).
 *
 * Body:  { entries: [{ id, action, timestamp, user_id, vault_id, metadata }] }
 * Computes the SAME Merkle root as POST /anchor, writes it to the AuditAnchor
 * contract (or mock), returns:
 *   { tx_hash, chain, contract_address, merkle_root, batch_size,
 *     sequence_number, anchored_at }
 */
app.post("/anchor-l2", async (req: Request, res: Response) => {
  const entries = parseEntries(req.body);
  if (!entries) {
    res.status(400).json({ error: "entries must be a non-empty array of {id, action, timestamp, ...}" });
    return;
  }

  const merkleRoot = computeMerkleRoot(entries);
  try {
    const result = await anchorOnL2(merkleRoot, entries.length);
    res.json({
      tx_hash: result.tx_hash,
      chain: result.chain,
      contract_address: result.contract_address,
      merkle_root: merkleRoot,
      batch_size: entries.length,
      sequence_number: result.sequence_number,
      anchored_at: result.anchored_at,
    });
  } catch (err) {
    console.error("[chain-sidecar] L2 anchor failed:", err);
    res.status(503).json({ error: "l2_rpc_unavailable" });
  }
});

/**
 * POST /anchor-event — per-event Solana emission (Session 24).
 *
 * Body:
 *   {
 *     vault_id_hash: string,   // SHA-256(vault_id) hex, 64 chars
 *     action: string,          // AuditLog action enum value
 *     chain_hash: string,      // HMAC chain_hash from Session 23, 64 chars
 *     sequence_number: number, // positive integer
 *     timestamp: number,       // Unix seconds, positive integer
 *   }
 *
 * Emits a Solana memo transaction with the payload as JSON in the memo field.
 * No PII. No raw content. Hash only.
 *
 * Response:
 *   {
 *     tx_signature: string,
 *     slot: number | null,
 *     cluster: string,
 *     mock: boolean,
 *     emitted_at: number,   // Unix seconds
 *   }
 *
 * Mock mode (SOLANA_RPC_URL or SOLANA_SECRET_KEY unset):
 *   returns MOCK-EVENT-{uuid}, mock: true.
 */
app.post("/anchor-event", async (req: Request, res: Response) => {
  const body = req.body as Record<string, unknown>;
  const { vault_id_hash, action, chain_hash, sequence_number, timestamp } = body;

  if (
    typeof vault_id_hash !== "string" || vault_id_hash.length !== 64 ||
    typeof action !== "string" || action.length === 0 ||
    typeof chain_hash !== "string" || chain_hash.length !== 64 ||
    typeof sequence_number !== "number" || !Number.isInteger(sequence_number) || sequence_number < 1 ||
    typeof timestamp !== "number" || !Number.isInteger(timestamp) || timestamp < 1
  ) {
    res.status(400).json({
      error: "vault_id_hash (64 chars), action, chain_hash (64 chars), sequence_number (pos int), timestamp (pos int) are required",
    });
    return;
  }

  try {
    const result = await anchorEvent({
      vault_id_hash,
      action,
      chain_hash,
      sequence_number,
      timestamp,
    });
    res.json(result);
  } catch (err) {
    console.error("[chain-sidecar] anchor-event failed:", err);
    res.status(503).json({ error: "solana_unavailable" });
  }
});

/**
 * POST /upload
 *
 * Real mode (ARWEAVE_WALLET_JWK set): uploads via ArDrive Turbo SDK, returns real tx_id.
 * Mock mode (no wallet): returns SIDECAR-MOCK-{uuid}, no network call.
 * Files under 100 KiB are free on Turbo — test payloads will not consume credits.
 */
app.post("/upload", async (req: Request, res: Response) => {
  const { document_id, encrypted_bytes_b64 } = req.body as {
    document_id?: string;
    encrypted_bytes_b64?: string;
  };

  if (!document_id || !encrypted_bytes_b64) {
    res.status(400).json({ error: "document_id and encrypted_bytes_b64 are required" });
    return;
  }

  // Validate the alphabet AND that the length is a multiple of 4 — Buffer.from
  // silently truncates malformed-length base64 rather than throwing, so the
  // regex alone would let corrupt ciphertext through.
  if (
    encrypted_bytes_b64.length % 4 !== 0 ||
    !/^[A-Za-z0-9+/]*={0,2}$/.test(encrypted_bytes_b64)
  ) {
    res.status(400).json({ error: "encrypted_bytes_b64 is not valid base64" });
    return;
  }

  if (!turbo) {
    const mockTxId = `SIDECAR-MOCK-${crypto.randomUUID()}`;
    console.log(`[chain-sidecar] mock upload document_id=${document_id} tx_id=${mockTxId}`);
    res.json({ tx_id: mockTxId, gateway_url: `${GATEWAY}/${mockTxId}` });
    return;
  }

  try {
    const buffer = Buffer.from(encrypted_bytes_b64, "base64");
    const result = await turbo.uploadFile({
      fileStreamFactory: () => Readable.from(buffer),
      fileSizeFactory: () => buffer.length,
    });
    const tx_id = result.id;
    const gateway_url = `${GATEWAY}/${tx_id}`;
    console.log(`[chain-sidecar] uploaded document_id=${document_id} tx_id=${tx_id}`);
    res.json({ tx_id, gateway_url });
  } catch (err) {
    console.error(`[chain-sidecar] upload failed document_id=${document_id}:`, err);
    res.status(500).json({ error: "Arweave upload failed", detail: String(err) });
  }
});

app.listen(PORT, () => {
  console.log(`Chain sidecar listening on port ${PORT}`);
});
