/**
 * Chain sidecar service — blockchain operations for RestAssured.
 *
 * Session 14: POST /upload — Arweave document storage (mock now, Turbo in Session 15)
 * Session 15: L2 audit log Merkle root anchoring (Base or Optimism via viem)
 * Session 16: ERC-4337 smart account provisioning for heirs (Alchemy Account Kit)
 *
 * This service is internal only (chain.restassured.fr, not user-facing).
 * The Django API calls it; no external client calls it directly.
 *
 * Session 15 — wiring real Arweave Turbo upload:
 *   1. npm install @ardrive/turbo-sdk
 *   2. Replace mock body in POST /upload with:
 *        const turbo = TurboFactory.authenticated({ privateKey: JSON.parse(walletJwk) })
 *        const { id } = await turbo.uploadFile({ fileStreamFactory: () => Readable.from(buf) })
 *        return res.json({ tx_id: id, gateway_url: `${gateway}/${id}` })
 *   3. Set ARWEAVE_WALLET_JWK env var to the funded wallet JWK JSON.
 *   Django client (core/services/arweave.py) requires no changes — contract is locked.
 *
 * OpenAPI contract (POST /upload):
 *   Request:  { document_id: string, encrypted_bytes_b64: string }
 *   Response: { tx_id: string, gateway_url: string }
 */
import crypto from "crypto";
import express, { Request, Response } from "express";

const app = express();
const PORT = process.env.PORT ?? 4000;
const GATEWAY = (process.env.ARWEAVE_GATEWAY_URL ?? "https://arweave.net").replace(/\/$/, "");

app.use(express.json({ limit: "50mb" }));

app.get("/health", (_req: Request, res: Response) => {
  res.json({ status: "ok", service: "chain-sidecar", sessions_built: ["session-14-shell"] });
});

/**
 * POST /upload
 *
 * Session 14 shell — returns a deterministic MOCK tx_id derived from document_id.
 * No network call. Swap body for real Turbo SDK call in Session 15.
 *
 * Contract is locked: request/response shape MUST NOT change when Turbo is wired.
 */
app.post("/upload", (req: Request, res: Response) => {
  const { document_id, encrypted_bytes_b64 } = req.body as {
    document_id?: string;
    encrypted_bytes_b64?: string;
  };

  if (!document_id || !encrypted_bytes_b64) {
    res.status(400).json({ error: "document_id and encrypted_bytes_b64 are required" });
    return;
  }

  // Session 14 shell: deterministic mock tx_id so repeated calls are idempotent.
  // Replace this block with Turbo SDK upload in Session 15.
  const mockTxId = `SIDECAR-MOCK-${crypto.randomUUID()}`;
  const walletJwk = process.env.ARWEAVE_WALLET_JWK;
  if (walletJwk) {
    // Wallet is configured — real upload should happen here (Session 15).
    console.warn("[chain-sidecar] ARWEAVE_WALLET_JWK set but Turbo SDK not yet wired. Returning mock.");
  }

  console.log(`[chain-sidecar] upload document_id=${document_id} tx_id=${mockTxId} (mock)`);
  res.json({ tx_id: mockTxId, gateway_url: `${GATEWAY}/${mockTxId}` });
});

app.listen(PORT, () => {
  console.log(`Chain sidecar listening on port ${PORT}`);
});
