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
import { bytesToHex } from '@noble/hashes/utils.js';
import _sodium from 'libsodium-wrappers';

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
// SHA-256 (WebCrypto)
// ---------------------------------------------------------------------------

/**
 * Compute SHA-256 of data using WebCrypto.
 * Used to compute shard_hash for ShareEscrow integrity verification.
 * Returns 32 bytes (hex-encode for the 64-char shard_hash field).
 */
export async function sha256(data: Uint8Array): Promise<Uint8Array> {
  const buffer = await crypto.subtle.digest('SHA-256', toArrayBuffer(data));
  return new Uint8Array(buffer);
}

// ---------------------------------------------------------------------------
// HKDF-SHA-256 (WebCrypto)
// ---------------------------------------------------------------------------

/**
 * Derive key material using HKDF-SHA-256 (RFC 5869).
 *
 * Use when the input key material (ikm) is already high-entropy
 * (e.g. WebAuthn PRF output, uniformly random bytes). Do NOT use for
 * passwords — use derive() (Argon2id) for low-entropy inputs.
 *
 * @param ikm    Input key material — must be high-entropy
 * @param salt   Random or fixed context salt; may be empty for PRF output
 * @param info   Context string — binds the derived key to a specific purpose (domain separation)
 * @param length Output length in bytes (default: 32)
 */
export async function hkdf(
  ikm: Uint8Array,
  salt: Uint8Array,
  info: string,
  length = 32,
): Promise<Uint8Array> {
  if (!Number.isInteger(length) || length < 1 || length > 8160) {
    throw new RangeError(
      `hkdf: length must be an integer between 1 and 8160, got ${length}`,
    );
  }
  const baseKey = await crypto.subtle.importKey(
    'raw',
    toArrayBuffer(ikm),
    { name: 'HKDF' },
    false,
    ['deriveBits'],
  );
  const bits = await crypto.subtle.deriveBits(
    {
      name: 'HKDF',
      hash: 'SHA-256',
      salt: toArrayBuffer(salt),
      info: new TextEncoder().encode(info),
    },
    baseKey,
    length * 8,
  );
  return new Uint8Array(bits);
}

// ---------------------------------------------------------------------------
// DAK derivation — WebAuthn PRF path
// ---------------------------------------------------------------------------

/**
 * Derive a Data Access Key (DAK) from a WebAuthn PRF output using HKDF-SHA-256.
 *
 * PRF output is 32 bytes of high-entropy key material bound to the passkey
 * credential. HKDF provides domain separation and produces the exact 32-byte
 * output needed for AES-256-GCM key import.
 *
 * IMPORTANT: Do NOT use the raw PRF output directly as an AES key. HKDF
 * domain separation via info="restassured-dak-v1" prevents key reuse across
 * different purposes derived from the same credential.
 *
 * @param prfOutput  32-byte PRF output from credential.getClientExtensionResults().prf.results.first
 */
export async function deriveDakFromPrf(prfOutput: Uint8Array): Promise<Uint8Array> {
  if (prfOutput.length !== 32) throw new RangeError('PRF output must be exactly 32 bytes');
  if (prfOutput.every(b => b === 0)) {
    throw new RangeError(
      'deriveDakFromPrf: PRF output is all zeros — authenticator may have returned a soft failure instead of real key material',
    );
  }
  return hkdf(
    prfOutput,
    // Salt: 32 zero bytes per RFC 5869 §2.2 — empty salt is NOT
    // equivalent to zero-filled salt on Safari ≤ 15.3 (DataError).
    // RFC default (HashLen zeros) only applies when salt is omitted,
    // not when an explicit zero-length buffer is passed.
    new Uint8Array(32),
    'restassured-dak-v1',
    32,
  );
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

// ---------------------------------------------------------------------------
// Sealed-box public-key encryption — Shard C custody (GATE-0, see docs/gate-0-shard-c-custody.md)
// ---------------------------------------------------------------------------
//
// Shard C is sealed to the notaire's X25519 public key on the client, so that
// RestAssured stores only an opaque blob it cannot open. We use libsodium's
// "anonymous sealed box" (crypto_box_seal) — a SINGLE audited primitive, not a
// hand-composed ECIES — honouring the project rule "integrators of audited
// cryptography, never authors". Construction: an ephemeral X25519 sender keypair
// is generated per seal; the shared secret encrypts the message with
// XSalsa20-Poly1305 under a BLAKE2b-derived nonce; the ephemeral public key is
// prepended. See libsodium "Sealed boxes" and X25519 (RFC 7748).
//
// WHAT THIS PROVIDES: confidentiality of Shard C to the notaire public key;
//   tamper-detection (Poly1305); a fresh ephemeral key per seal (ciphertext is
//   non-deterministic, leaks no equality between plaintexts).
// WHAT THIS DOES NOT PROVIDE (handled elsewhere — do NOT assume otherwise):
//   - Sender authentication. Sealed boxes are ANONYMOUS-sender by design. The
//     "who deposited this" attestation is a client WebAuthn signature over
//     (ciphertext_hash ‖ metadata) at the API layer (decision record R2).
//   - Binding the public key to a real notaire identity (blocker B1 — app layer:
//     attest + fingerprint + out-of-band confirm at onboarding).
//   - Any mitigation of client-integrity (B5) or the A+C delivery last-mile (B6).
//     Both remain OPEN design problems per GATE-0; this primitive is orthogonal.

/** X25519 public keys are 32 bytes (libsodium crypto_box_PUBLICKEYBYTES). */
const X25519_PUBLICKEY_BYTES = 32;

/** libsodium loads its WASM asynchronously; resolve the singleton once. */
let _sodiumReady: Promise<typeof _sodium> | null = null;
function sodium(): Promise<typeof _sodium> {
  if (_sodiumReady === null) {
    // On a transient init failure (CSP hiccup, fetch error, OOM during WASM
    // instantiation) clear the cache so a later call can retry — otherwise the
    // rejected promise would be cached for the process/page lifetime.
    _sodiumReady = _sodium.ready.then(() => _sodium).catch((err) => {
      _sodiumReady = null;
      throw err;
    });
  }
  return _sodiumReady;
}

export interface NotaireKeypair {
  /** 32-byte X25519 public key. Sent to RestAssured at onboarding. */
  publicKey: Uint8Array;
  /** 32-byte X25519 private key. NEVER leaves the notaire's control. */
  privateKey: Uint8Array;
}

/**
 * Generate the notaire's X25519 keypair, in the notaire's browser, at onboarding.
 *
 * Only `publicKey` is transmitted to RestAssured. `privateKey` stays with the
 * notaire (device + password-wrapped export held in the étude's own document
 * system, for the pilot — see GATE-0 custody model). RestAssured must never
 * receive, log, or persist the private key.
 */
export async function generateNotaireKeypair(): Promise<NotaireKeypair> {
  const s = await sodium();
  const kp = s.crypto_box_keypair();
  return { publicKey: kp.publicKey, privateKey: kp.privateKey };
}

/**
 * Seal `plaintext` (Shard C) to a notaire public key. Runs on the client at the
 * vault ceremony. The returned blob is what RestAssured stores — it cannot open it.
 *
 * Refuses an empty plaintext (a zero-length shard is always a caller bug) and a
 * public key of the wrong length (guards against a truncated / wrong-curve key
 * slipping through — note this does NOT establish the key belongs to the notaire;
 * that is blocker B1, enforced at the API layer).
 */
export async function sealToNotaire(
  notairePublicKey: Uint8Array,
  plaintext: Uint8Array,
): Promise<Uint8Array> {
  const s = await sodium();
  if (notairePublicKey.length !== s.crypto_box_PUBLICKEYBYTES) {
    throw new RangeError(
      `notaire public key must be ${s.crypto_box_PUBLICKEYBYTES} bytes, got ${notairePublicKey.length}`,
    );
  }
  if (plaintext.length === 0) throw new RangeError('refusing to seal an empty plaintext');
  return s.crypto_box_seal(plaintext, notairePublicKey);
}

/**
 * Open a sealed Shard C with the notaire's keypair. Runs in the notaire dashboard.
 *
 * libsodium's seal-open requires BOTH the public and private key. Throws on a
 * wrong key or tampered ciphertext — the error is normalised so it never echoes
 * key material or libsodium internals. Callers MUST NOT swallow it: a failure
 * means wrong key or tampering, not "empty result".
 */
export async function openFromNotaire(
  notaireKeypair: NotaireKeypair,
  sealed: Uint8Array,
): Promise<Uint8Array> {
  const s = await sodium();
  if (notaireKeypair.publicKey.length !== s.crypto_box_PUBLICKEYBYTES) {
    throw new RangeError(`notaire public key must be ${s.crypto_box_PUBLICKEYBYTES} bytes`);
  }
  if (notaireKeypair.privateKey.length !== s.crypto_box_SECRETKEYBYTES) {
    throw new RangeError(`notaire private key must be ${s.crypto_box_SECRETKEYBYTES} bytes`);
  }
  if (sealed.length <= s.crypto_box_SEALBYTES) {
    // A valid sealed box is SEALBYTES (ephemeral pubkey + tag) plus >=1 plaintext byte.
    throw new Error('sealed box open failed — ciphertext too short');
  }
  try {
    return s.crypto_box_seal_open(sealed, notaireKeypair.publicKey, notaireKeypair.privateKey);
  } catch (err) {
    // libsodium throws "incorrect key pair for the given ciphertext" when the
    // box fails to authenticate (wrong key or tampered). Normalise ONLY that
    // case; rethrow anything else (uninitialised WASM, wrong arg types, internal
    // faults) so a genuine code/runtime bug is not misreported as tampering. The
    // libsodium message carries no key material, so rethrowing it is safe.
    const msg = err instanceof Error ? err.message : String(err);
    if (/incorrect key pair|incorrect (secret|public) key/i.test(msg)) {
      throw new Error('sealed box open failed — wrong key or tampered ciphertext');
    }
    throw err;
  }
}

/**
 * SHA-256 hex fingerprint of an X25519 public key (64 hex chars).
 *
 * Used to bind and display the notaire public key out-of-band at onboarding
 * (blocker B1) and to record which key a Shard C blob was sealed to. A
 * fingerprint is an integrity/identity aid, NOT a secret.
 */
export async function fingerprintPublicKey(publicKey: Uint8Array): Promise<string> {
  // No libsodium needed here — hashing the key is a pure SHA-256-hex operation.
  if (publicKey.length !== X25519_PUBLICKEY_BYTES) {
    throw new RangeError(`public key must be ${X25519_PUBLICKEY_BYTES} bytes`);
  }
  return bytesToHex(await sha256(publicKey));
}
