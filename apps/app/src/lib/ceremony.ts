/**
 * ceremony — browser-side Shamir key ceremony for RestAssured vault creation.
 *
 * Full flow (SPEC §3.4–§3.6):
 *   1. Generate 32-byte MEK (Master Encryption Key) via WebCrypto CSPRNG
 *   2. Split MEK into 3 Shamir shares (threshold 2)
 *   3. Derive DAK (Data Access Key) — PRF path: deriveDakFromPrf(prfOutput)
 *      or Argon2id fallback: derive(password, salt)
 *   4. Encrypt Shard A with DAK → store in IndexedDB (device shard)
 *   5. POST Shard B with SHA-256 hash → server escrow (ShareEscrow)
 *   6. POST Shard C with SHA-256 hash → pending notaire push (ShareEscrow)
 *   7. Zeroize sensitive byte arrays (MEK, DAK, shards) — best-effort
 *
 * reconstruct flow:
 *   Retrieve Shard A from IndexedDB, decrypt with DAK, combine with Shard B → MEK
 *
 * Security: packages/crypto/ is the only place in the monorepo that imports
 * cryptographic libraries. This module consumes those exports.
 */

import {
  combine,
  decrypt,
  deriveDakFromPrf,
  derive,
  encrypt,
  randomBytes,
  sha256,
  split,
} from '@restassured/crypto';
import { apiFetch } from './api';
import { retrieveShardA, storeShardA, type ShardARecord } from './shardStore';

// ---------------------------------------------------------------------------
// Internal helpers
// ---------------------------------------------------------------------------

function toBase64(u8: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < u8.length; i++) {
    binary += String.fromCharCode(u8[i]);
  }
  return btoa(binary);
}

function fromBase64(b64: string): Uint8Array {
  return Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
}

function toHex(u8: Uint8Array): string {
  return Array.from(u8)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

// ---------------------------------------------------------------------------
// Public API — types
// ---------------------------------------------------------------------------

/** DakMaterial for the initial ceremony — salt required for argon2id (gets stored in IndexedDB). */
export type DakMaterial =
  | { kind: 'prf'; prfOutput: Uint8Array }
  | { kind: 'argon2id'; password: string; salt: Uint8Array };

/** DakMaterial for reconstruction — salt is read from the IndexedDB record, not required. */
export type ReconstructDakMaterial =
  | { kind: 'prf'; prfOutput: Uint8Array }
  | { kind: 'argon2id'; password: string };

export interface CeremonyParams {
  vaultId: string;
  dak: DakMaterial;
  /** Base URL prefix for the API, without trailing slash. Default: '/api/v1' */
  apiBase?: string;
}

export interface CeremonyResult {
  shardBHash: string;  // lowercase hex SHA-256
  shardCHash: string;
  /**
   * Shard C (base64) — the NOTAIRE's shard. Returned to the caller for
   * OUT-OF-BAND delivery to the notaire (QR/file hand-off, SPEC §3.4). It is
   * NEVER sent to the RA server (only its hash is). The caller must surface it
   * for hand-off and then discard it — RA must not hold a decryptable C.
   */
  shardCB64: string;
  shardBStatus: string;
  shardCStatus: string;
}

// ---------------------------------------------------------------------------
// runKeyCeremony
// ---------------------------------------------------------------------------

/**
 * Execute the Shamir key ceremony for a vault.
 *
 * Throws on any step failure. Shards and MEK are zeroized in the `finally`
 * block as a best-effort defence (GC may retain copies; this reduces window).
 */
export async function runKeyCeremony(params: CeremonyParams): Promise<CeremonyResult> {
  const apiBase = params.apiBase ?? '/api/v1';
  const mek = randomBytes(32);

  try {
    const [shardA, shardB, shardC] = await split(mek, 3, 2);

    let dak: Uint8Array;
    if (params.dak.kind === 'prf') {
      dak = await deriveDakFromPrf(params.dak.prfOutput);
    } else {
      dak = derive(params.dak.password, params.dak.salt);
    }

    try {
      // Encrypt Shard A and persist to IndexedDB.
      // For the argon2id path the salt is stored alongside the ciphertext so
      // reconstructVaultKey can rebuild the DAK without the caller re-supplying it.
      const encryptedA = await encrypt(dak, shardA);
      const record: ShardARecord = {
        iv: toBase64(encryptedA.iv),
        ciphertext: toBase64(encryptedA.ciphertext),
        ...(params.dak.kind === 'argon2id' && { salt: toBase64(params.dak.salt) }),
      };
      await storeShardA(params.vaultId, record);

      // POST Shard B to server escrow
      const shardBHash = toHex(await sha256(shardB));
      const respB = await apiFetch(`${apiBase}/vaults/${params.vaultId}/shards/B/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ shard_b64: toBase64(shardB), shard_hash: shardBHash }),
      });
      if (!respB.ok) throw new Error(`Shard B escrow failed: HTTP ${respB.status}`);
      const dataB = (await respB.json()) as { status: string };

      // Shard C is the NOTAIRE's shard (SPEC §3.4). RA must NEVER receive it —
      // holding a decryptable Shard B *and* C would give RA a 2-of-3 quorum and
      // break "neither party alone can access". Send the HASH ONLY; the shard
      // bytes are handed to the notaire out-of-band (QR/file). Capture C for that
      // hand-off BEFORE the finally-block zeroizes the buffer.
      const shardCHash = toHex(await sha256(shardC));
      const shardCB64 = toBase64(shardC);
      const respC = await apiFetch(`${apiBase}/vaults/${params.vaultId}/shards/C/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ shard_hash: shardCHash }),
      });
      if (!respC.ok) throw new Error(`Shard C recording failed: HTTP ${respC.status}`);
      const dataC = (await respC.json()) as { status: string };

      return {
        shardBHash,
        shardCHash,
        shardCB64,
        shardBStatus: dataB.status,
        shardCStatus: dataC.status,
      };
    } finally {
      dak.fill(0);
      shardA.fill(0);
      shardB.fill(0);
      shardC.fill(0);
    }
  } finally {
    mek.fill(0);
  }
}

// ---------------------------------------------------------------------------
// reconstructVaultKey
// ---------------------------------------------------------------------------

/**
 * Reconstruct the MEK from Shard A (IndexedDB) + Shard B (provided by caller).
 *
 * Shard B is retrieved from the server by the caller (via ShardBReleaseView)
 * and passed directly. Shard A is decrypted from IndexedDB using the provided
 * DAK material.
 *
 * The reconstructed MEK is returned raw — callers must zeroize after use.
 */
export async function reconstructVaultKey(
  vaultId: string,
  dak: ReconstructDakMaterial,
  shardB: Uint8Array,
): Promise<Uint8Array> {
  const stored = await retrieveShardA(vaultId);
  if (!stored) throw new Error('Shard A not found in IndexedDB for this vault');

  let dakKey: Uint8Array;
  if (dak.kind === 'prf') {
    dakKey = await deriveDakFromPrf(dak.prfOutput);
  } else {
    // Salt is stored in the IndexedDB record so the caller only needs the password.
    const saltB64 = stored.salt;
    if (!saltB64) throw new Error('Argon2id salt missing from stored ShardA record');
    dakKey = derive(dak.password, fromBase64(saltB64));
  }

  try {
    const shardA = await decrypt(dakKey, {
      iv: fromBase64(stored.iv),
      ciphertext: fromBase64(stored.ciphertext),
    });
    return combine([shardA, shardB]);
  } finally {
    dakKey.fill(0);
  }
}
