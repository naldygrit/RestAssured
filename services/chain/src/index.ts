/**
 * Chain sidecar service — blockchain operations for RestAssured.
 *
 * Sessions 14–16 build this service:
 *   Session 14: Arweave encrypted document storage (ArFS + Backblaze B2 cache)
 *   Session 15: L2 audit log Merkle root anchoring (Base or Optimism via viem)
 *   Session 16: ERC-4337 smart account provisioning for heirs (Alchemy Account Kit)
 *
 * This service is internal only (chain.restassured.fr, not user-facing).
 * The Django API calls it; no external client calls it directly.
 *
 * Libraries to add in Sessions 14–16 (DO NOT add speculatively):
 *   arweave, ardrive-core-js (Session 14)
 *   viem (Session 15)
 *   @alchemy/aa-core, @alchemy/aa-accounts (Session 16)
 */
import express from "express";

const app = express();
const PORT = process.env.PORT ?? 4000;

app.use(express.json());

app.get("/health", (_req, res) => {
  res.json({ status: "ok", service: "chain-sidecar", sessions_built: [] });
});

app.listen(PORT, () => {
  console.log(`Chain sidecar listening on port ${PORT}`);
});
