/**
 * Tests for @restassured/crypto.
 *
 * These exercise our *wrappers* around audited SDKs (shamir-secret-sharing,
 * @noble/hashes, WebCrypto) — round-trips, threshold enforcement, IV freshness,
 * KDF determinism, and tamper detection. We do not re-test the primitives
 * themselves; we test the contract our code exposes.
 */

import { describe, it, expect } from 'vitest';
import { randomBytes, split, combine, derive, encrypt, decrypt, sha256, hkdf, deriveDakFromPrf } from '../index.js';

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

describe('sha256', () => {
  it('returns 32 bytes', async () => {
    expect((await sha256(new Uint8Array(64))).length).toBe(32);
  });

  it('is deterministic', async () => {
    const data = new TextEncoder().encode('shard-content');
    expect(eq(await sha256(data), await sha256(data))).toBe(true);
  });

  it('differs for different inputs', async () => {
    const a = await sha256(new Uint8Array([1]));
    const b = await sha256(new Uint8Array([2]));
    expect(eq(a, b)).toBe(false);
  });

  it('produces correct 64-char hex (ShareEscrow format)', async () => {
    const hash = await sha256(new TextEncoder().encode('test'));
    const hex = Array.from(hash).map(b => b.toString(16).padStart(2, '0')).join('');
    expect(hex).toHaveLength(64);
    expect(/^[0-9a-f]{64}$/.test(hex)).toBe(true);
  });

  it('matches NIST FIPS 180-4 known vector for "test"', async () => {
    const hash = await sha256(new TextEncoder().encode('test'));
    const hex = [...hash]
      .map(b => b.toString(16).padStart(2, '0'))
      .join('');
    expect(hex).toBe(
      '9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08',
    );
  });
});

describe('hkdf', () => {
  it('returns the requested length', async () => {
    const ikm = randomBytes(32);
    const salt = new Uint8Array(32);
    expect((await hkdf(ikm, salt, 'test-info', 32)).length).toBe(32);
    expect((await hkdf(ikm, salt, 'test-info', 16)).length).toBe(16);
  });

  it('is deterministic for same inputs', async () => {
    const ikm = randomBytes(32);
    const salt = new Uint8Array(16).fill(3);
    const k1 = await hkdf(ikm, salt, 'restassured-dak-v1');
    const k2 = await hkdf(ikm, salt, 'restassured-dak-v1');
    expect(eq(k1, k2)).toBe(true);
  });

  it('produces different keys for different info strings (domain separation)', async () => {
    const ikm = randomBytes(32);
    // Salt: 32 zero bytes (empty salt breaks Safari ≤ 15.3)
    const salt = new Uint8Array(32);
    const k1 = await hkdf(ikm, salt, 'purpose-a');
    const k2 = await hkdf(ikm, salt, 'purpose-b');
    expect(eq(k1, k2)).toBe(false);
  });

  it('produces different keys for different IKM', async () => {
    // Salt: 32 zero bytes (empty salt breaks Safari ≤ 15.3)
    const salt = new Uint8Array(32);
    const k1 = await hkdf(randomBytes(32), salt, 'info');
    const k2 = await hkdf(randomBytes(32), salt, 'info');
    expect(eq(k1, k2)).toBe(false);
  });
});

describe('deriveDakFromPrf', () => {
  it('returns 32 bytes', async () => {
    const prfOutput = randomBytes(32);
    expect((await deriveDakFromPrf(prfOutput)).length).toBe(32);
  });

  it('is deterministic for the same PRF output', async () => {
    const prf = randomBytes(32);
    const k1 = await deriveDakFromPrf(prf);
    const k2 = await deriveDakFromPrf(prf);
    expect(eq(k1, k2)).toBe(true);
  });

  it('differs from the raw PRF output (HKDF domain separation is applied)', async () => {
    const prf = randomBytes(32);
    const dak = await deriveDakFromPrf(prf);
    expect(eq(dak, prf)).toBe(false);
  });

  it('rejects PRF output that is not exactly 32 bytes', async () => {
    await expect(deriveDakFromPrf(new Uint8Array(31))).rejects.toThrow(RangeError);
    await expect(deriveDakFromPrf(new Uint8Array(33))).rejects.toThrow(RangeError);
  });

  it('produces a key usable for AES-256-GCM round-trip', async () => {
    const prf = randomBytes(32);
    const dak = await deriveDakFromPrf(prf);
    const plaintext = new TextEncoder().encode('shard-A-content');
    const blob = await encrypt(dak, plaintext);
    const out = await decrypt(dak, blob);
    expect(eq(out, plaintext)).toBe(true);
  });
});
