/**
 * Tests for @restassured/crypto.
 *
 * These exercise our *wrappers* around audited SDKs (shamir-secret-sharing,
 * @noble/hashes, WebCrypto) — round-trips, threshold enforcement, IV freshness,
 * KDF determinism, and tamper detection. We do not re-test the primitives
 * themselves; we test the contract our code exposes.
 */

import { describe, it, expect } from 'vitest';
import { randomBytes, split, combine, derive, encrypt, decrypt } from '../index.js';

const SECRET = new Uint8Array(32).fill(7); // deterministic 32-byte vault key

/** Byte-equality for Uint8Array (avoids a Node Buffer / @types/node dependency). */
function eq(a: Uint8Array, b: Uint8Array): boolean {
  return a.length === b.length && a.every((v, i) => v === b[i]);
}

describe('randomBytes', () => {
  it('returns the requested length', () => {
    expect(randomBytes(12).length).toBe(12);
    expect(randomBytes(32).length).toBe(32);
  });

  it('is not constant between calls', () => {
    expect(eq(randomBytes(32), randomBytes(32))).toBe(false);
  });
});

describe('Shamir 2-of-3', () => {
  it('splits into 3 shares', async () => {
    const shares = await split(SECRET, 3, 2);
    expect(shares).toHaveLength(3);
  });

  it('reconstructs from any 2 of 3 shares', async () => {
    const [a, b, c] = await split(SECRET, 3, 2);
    for (const pair of [[a, b], [a, c], [b, c]]) {
      const recovered = await combine(pair);
      expect(eq(recovered, SECRET)).toBe(true);
    }
  });

  it('rejects a threshold below 2', async () => {
    await expect(split(SECRET, 3, 1)).rejects.toThrow(RangeError);
  });

  it('rejects totalShares below threshold', async () => {
    await expect(split(SECRET, 2, 3)).rejects.toThrow(RangeError);
  });

  it('combine rejects fewer than 2 shares', async () => {
    const [a] = await split(SECRET, 3, 2);
    await expect(combine([a])).rejects.toThrow(RangeError);
  });
});

describe('derive (Argon2id KDF)', () => {
  // The production defaults (m=64 MiB) are deliberately expensive (~seconds per call).
  // Test the wrapper contract with light params for speed, plus one default-param run.
  const fast = { t: 1, m: 256, p: 1 } as const;

  it('is deterministic for the same password + salt', () => {
    const salt = new Uint8Array(16).fill(1);
    const k1 = derive('correct horse battery staple', salt, fast);
    const k2 = derive('correct horse battery staple', salt, fast);
    expect(eq(k1, k2)).toBe(true);
  });

  it('produces different keys for different salts', () => {
    const k1 = derive('pw', new Uint8Array(16).fill(1), fast);
    const k2 = derive('pw', new Uint8Array(16).fill(2), fast);
    expect(eq(k1, k2)).toBe(false);
  });

  it('honours the requested key length', () => {
    const salt = new Uint8Array(16).fill(1);
    expect(derive('pw', salt, { ...fast, dkLen: 32 }).length).toBe(32);
    expect(derive('pw', salt, { ...fast, dkLen: 16 }).length).toBe(16);
  });

  it('works with the production defaults (m=64 MiB)', () => {
    const salt = new Uint8Array(16).fill(9);
    expect(derive('production password', salt).length).toBe(32);
  }, 30_000);
});

describe('AES-256-GCM envelope encryption', () => {
  it('round-trips plaintext', async () => {
    const key = randomBytes(32);
    const plaintext = new TextEncoder().encode('dernières volontés');
    const blob = await encrypt(key, plaintext);
    const out = await decrypt(key, blob);
    expect(eq(out, plaintext)).toBe(true);
  });

  it('uses a fresh 12-byte IV per call', async () => {
    const key = randomBytes(32);
    const pt = new TextEncoder().encode('same plaintext');
    const a = await encrypt(key, pt);
    const b = await encrypt(key, pt);
    expect(a.iv.length).toBe(12);
    expect(eq(a.iv, b.iv)).toBe(false);
    expect(eq(a.ciphertext, b.ciphertext)).toBe(false);
  });

  it('fails authentication on a tampered ciphertext', async () => {
    const key = randomBytes(32);
    const blob = await encrypt(key, new TextEncoder().encode('integrity'));
    blob.ciphertext[0] ^= 0xff; // flip a byte
    await expect(decrypt(key, blob)).rejects.toThrow();
  });

  it('fails to decrypt with the wrong key', async () => {
    const blob = await encrypt(randomBytes(32), new TextEncoder().encode('secret'));
    await expect(decrypt(randomBytes(32), blob)).rejects.toThrow();
  });

  it('end-to-end: vault key split, reconstructed, then decrypts the blob', async () => {
    const vaultKey = randomBytes(32);
    const plaintext = new TextEncoder().encode('testament');
    const blob = await encrypt(vaultKey, plaintext);

    const [shardA, shardB, shardC] = await split(vaultKey, 3, 2);
    void shardA; // user device share unused in this path — server + notaire reconstruct
    const reconstructed = await combine([shardB, shardC]);

    const out = await decrypt(reconstructed, blob);
    expect(eq(out, plaintext)).toBe(true);
  });
});
