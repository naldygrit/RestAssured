/**
 * @restassured/crypto — Session 4
 *
 * AES-256-GCM envelope encryption (WebCrypto), Argon2id KDF (@noble/hashes),
 * Shamir 2-of-3 Secret Sharing (shamir-secret-sharing, Cure53 + Zellic audited).
 *
 * SECURITY CONSTRAINT: This is the ONLY package in the monorepo that may import
 * cryptographic libraries. No other package writes crypto code.
 * Run /ultrareview before committing any change to this file.
 *
 * Vault key model (SPEC §3.4–§3.6):
 *   vault_key       = randomBytes(32)
 *   [A, B, C]       = split(vault_key, 3, 2)
 *   shard_A         → user device (derived from derive(password, salt), or stored encrypted)
 *   shard_B         → RestAssured server
 *   shard_C         → notaire's étude (Shard C, transmitted at vault creation)
 *   Any 2-of-3 shards reconstruct vault_key.
 */

import { split as shamirSplit, combine as shamirCombine } from 'shamir-secret-sharing';
import { argon2id } from '@noble/hashes/argon2.js';

/**
 * Copy a Uint8Array into a fresh ArrayBuffer.
 * WebCrypto's subtle.importKey/encrypt/decrypt require ArrayBufferView<ArrayBuffer>,
 * but TypeScript infers Uint8Array.buffer as ArrayBufferLike (could be SharedArrayBuffer).
 * This helper materialises a guaranteed ArrayBuffer copy.
 */
function toArrayBuffer(u8: Uint8Array): ArrayBuffer {
  return u8.buffer.slice(u8.byteOffset, u8.byteOffset + u8.byteLength) as ArrayBuffer;
}

// ---------------------------------------------------------------------------
// Random bytes
// ---------------------------------------------------------------------------

/** Generate `n` cryptographically random bytes via WebCrypto. */
export function randomBytes(n: number): Uint8Array {
  return crypto.getRandomValues(new Uint8Array(n));
}

// ---------------------------------------------------------------------------
// Shamir Secret Sharing
// ---------------------------------------------------------------------------

/**
 * Split a secret into `totalShares` shares, any `threshold` of which reconstruct it.
 *
 * For RestAssured vaults: totalShares=3, threshold=2.
 * Threshold below 2 is rejected — 1-of-N is not secret sharing.
 */
export async function split(
  secret: Uint8Array,
  totalShares: number,
  threshold: number,
): Promise<Uint8Array[]> {
  if (threshold < 2) throw new RangeError('threshold must be ≥ 2');
  if (totalShares < threshold) throw new RangeError('totalShares must be ≥ threshold');
  return shamirSplit(secret, totalShares, threshold);
}

/**
 * Reconstruct a secret from `threshold` or more Shamir shares.
 * Passes shares directly to the audited library — do not transform them.
 */
export async function combine(shares: Uint8Array[]): Promise<Uint8Array> {
  if (shares.length < 2) throw new RangeError('at least 2 shares required');
  return shamirCombine(shares);
}

// ---------------------------------------------------------------------------
// Key Derivation — Argon2id
// ---------------------------------------------------------------------------

export interface DeriveOptions {
  /** Argon2id time cost (iterations). Default: 3 */
  t?: number;
  /** Argon2id memory cost in KiB. Default: 65536 (64 MiB — exceeds OWASP 2023 minimum) */
  m?: number;
  /** Parallelism factor. Default: 4 */
  p?: number;
  /** Output key length in bytes. Default: 32 */
  dkLen?: number;
}

/**
 * Derive a key from a password and random salt using Argon2id.
 *
 * Defaults (t=3, m=64 MiB, p=4) exceed OWASP 2023 recommendations.
 * The salt must be a fresh random 16-byte value — never reuse a salt.
 * Generate with: randomBytes(16).
 */
export function derive(
  password: string,
  salt: Uint8Array,
  options: DeriveOptions = {},
): Uint8Array {
  const t = options.t ?? 3;
  const m = options.m ?? 65536;
  const p = options.p ?? 4;
  const dkLen = options.dkLen ?? 32;
  return argon2id(new TextEncoder().encode(password), salt, { t, m, p, dkLen });
}

// ---------------------------------------------------------------------------
// AES-256-GCM Envelope Encryption (WebCrypto)
// ---------------------------------------------------------------------------

export interface EncryptedBlob {
  /** 12-byte random IV generated at encryption time. */
  iv: Uint8Array;
  /** AES-256-GCM authenticated ciphertext (includes 16-byte auth tag). */
  ciphertext: Uint8Array;
}

/**
 * Encrypt plaintext with a 32-byte key using AES-256-GCM (WebCrypto).
 * A fresh random 12-byte IV is generated per call — callers must not supply an IV.
 */
export async function encrypt(
  key: Uint8Array,
  plaintext: Uint8Array,
): Promise<EncryptedBlob> {
  const iv = randomBytes(12);
  const cryptoKey = await crypto.subtle.importKey(
    'raw', toArrayBuffer(key), { name: 'AES-GCM', length: 256 }, false, ['encrypt'],
  );
  const buffer = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: toArrayBuffer(iv) }, cryptoKey, toArrayBuffer(plaintext),
  );
  return { iv, ciphertext: new Uint8Array(buffer) };
}

/**
 * Decrypt an EncryptedBlob produced by `encrypt`.
 * Throws DOMException (OperationError) on authentication tag failure.
 * Do not swallow this exception — it indicates tampering or a wrong key.
 */
export async function decrypt(
  key: Uint8Array,
  blob: EncryptedBlob,
): Promise<Uint8Array> {
  const cryptoKey = await crypto.subtle.importKey(
    'raw', toArrayBuffer(key), { name: 'AES-GCM', length: 256 }, false, ['decrypt'],
  );
  const buffer = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: toArrayBuffer(blob.iv) }, cryptoKey, toArrayBuffer(blob.ciphertext),
  );
  return new Uint8Array(buffer);
}
