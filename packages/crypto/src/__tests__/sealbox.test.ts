/**
 * Tests for the Shard C sealed-box primitive (GATE-0).
 *
 * These exercise our wrappers around libsodium's anonymous sealed box
 * (crypto_box_seal/_open) — round-trip, wrong-key rejection, tamper rejection,
 * non-determinism, input guards, public-key fingerprinting — plus an end-to-end
 * with Shamir to prove a sealed-then-opened Shard C still reconstructs the vault
 * key. We do not re-test libsodium itself; we test the contract our code exposes.
 *
 * Scope note: these tests cover confidentiality + integrity of Shard C at rest.
 * They do NOT (and cannot) cover client-integrity (B5) or A+C delivery (B6) —
 * those are open design problems tracked in docs/gate-0-shard-c-custody.md.
 */

import { describe, it, expect } from 'vitest';
import {
  generateNotaireKeypair,
  sealToNotaire,
  openFromNotaire,
  fingerprintPublicKey,
  split,
  combine,
  randomBytes,
} from '../index.js';

/** Byte-equality for Uint8Array (avoids a Node Buffer / @types/node dependency). */
function eq(a: Uint8Array, b: Uint8Array): boolean {
  return a.length === b.length && a.every((v, i) => v === b[i]);
}

const SHARD_C = new Uint8Array(33).fill(0xc); // a plausible Shamir shard payload

describe('generateNotaireKeypair', () => {
  it('returns 32-byte X25519 public and private keys', async () => {
    const kp = await generateNotaireKeypair();
    expect(kp.publicKey.length).toBe(32);
    expect(kp.privateKey.length).toBe(32);
  });

  it('is non-deterministic across calls', async () => {
    const a = await generateNotaireKeypair();
    const b = await generateNotaireKeypair();
    expect(eq(a.publicKey, b.publicKey)).toBe(false);
    expect(eq(a.privateKey, b.privateKey)).toBe(false);
  });
});

describe('sealToNotaire / openFromNotaire', () => {
  it('round-trips: the notaire recovers exactly what was sealed', async () => {
    const kp = await generateNotaireKeypair();
    const sealed = await sealToNotaire(kp.publicKey, SHARD_C);
    const opened = await openFromNotaire(kp, sealed);
    expect(eq(opened, SHARD_C)).toBe(true);
  });

  it('produces a blob longer than the plaintext (ephemeral pubkey + tag)', async () => {
    const kp = await generateNotaireKeypair();
    const sealed = await sealToNotaire(kp.publicKey, SHARD_C);
    // crypto_box_SEALBYTES is 48 (32-byte ephemeral pubkey + 16-byte tag).
    expect(sealed.length).toBe(SHARD_C.length + 48);
  });

  it('is non-deterministic: sealing the same plaintext twice differs', async () => {
    const kp = await generateNotaireKeypair();
    const a = await sealToNotaire(kp.publicKey, SHARD_C);
    const b = await sealToNotaire(kp.publicKey, SHARD_C);
    expect(eq(a, b)).toBe(false);
  });

  it('rejects opening with the WRONG keypair', async () => {
    const right = await generateNotaireKeypair();
    const wrong = await generateNotaireKeypair();
    const sealed = await sealToNotaire(right.publicKey, SHARD_C);
    await expect(openFromNotaire(wrong, sealed)).rejects.toThrow(/wrong key or tampered/);
  });

  it('rejects a TAMPERED ciphertext (flipped byte in the body)', async () => {
    const kp = await generateNotaireKeypair();
    const sealed = await sealToNotaire(kp.publicKey, SHARD_C);
    const tampered = sealed.slice();
    tampered[tampered.length - 1] ^= 0x01; // flip a ciphertext bit
    await expect(openFromNotaire(kp, tampered)).rejects.toThrow(/wrong key or tampered/);
  });

  it('rejects a TAMPERED ephemeral public key (flipped byte in the header)', async () => {
    const kp = await generateNotaireKeypair();
    const sealed = await sealToNotaire(kp.publicKey, SHARD_C);
    const tampered = sealed.slice();
    tampered[0] ^= 0x01; // flip a byte in the prepended ephemeral pubkey
    await expect(openFromNotaire(kp, tampered)).rejects.toThrow(/wrong key or tampered/);
  });

  it('rejects a ciphertext too short to be a sealed box', async () => {
    const kp = await generateNotaireKeypair();
    await expect(openFromNotaire(kp, randomBytes(10))).rejects.toThrow(/too short/);
  });

  it('refuses to seal an empty plaintext', async () => {
    const kp = await generateNotaireKeypair();
    await expect(sealToNotaire(kp.publicKey, new Uint8Array(0))).rejects.toThrow(/empty/);
  });

  it('refuses a public key of the wrong length', async () => {
    await expect(sealToNotaire(new Uint8Array(16), SHARD_C)).rejects.toThrow(/32 bytes/);
  });

  it('never leaks plaintext into the stored blob', async () => {
    // Use a high-entropy plaintext so the needle is statistically unique in the
    // blob — a uniform fixture could coincidentally match (or miss a real leak).
    const kp = await generateNotaireKeypair();
    const secret = randomBytes(33);
    const sealed = await sealToNotaire(kp.publicKey, secret);
    const needle = secret.join(',');
    const haystack = sealed.join(',');
    expect(haystack.includes(needle)).toBe(false);
  });

  it('refuses a wrong-length PUBLIC key on open', async () => {
    const kp = await generateNotaireKeypair();
    const sealed = await sealToNotaire(kp.publicKey, SHARD_C);
    await expect(
      openFromNotaire({ publicKey: new Uint8Array(31), privateKey: kp.privateKey }, sealed),
    ).rejects.toThrow(/public key must be 32 bytes/);
  });

  it('refuses a wrong-length PRIVATE key on open', async () => {
    const kp = await generateNotaireKeypair();
    const sealed = await sealToNotaire(kp.publicKey, SHARD_C);
    await expect(
      openFromNotaire({ publicKey: kp.publicKey, privateKey: new Uint8Array(31) }, sealed),
    ).rejects.toThrow(/private key must be/);
  });
});

describe('fingerprintPublicKey', () => {
  it('is a stable 64-char hex digest for a given key', async () => {
    const kp = await generateNotaireKeypair();
    const f1 = await fingerprintPublicKey(kp.publicKey);
    const f2 = await fingerprintPublicKey(kp.publicKey);
    expect(f1).toBe(f2);
    expect(f1).toMatch(/^[0-9a-f]{64}$/);
  });

  it('differs for different keys', async () => {
    const a = await generateNotaireKeypair();
    const b = await generateNotaireKeypair();
    expect(await fingerprintPublicKey(a.publicKey)).not.toBe(await fingerprintPublicKey(b.publicKey));
  });

  it('refuses a public key of the wrong length', async () => {
    await expect(fingerprintPublicKey(new Uint8Array(31))).rejects.toThrow(/32 bytes/);
  });
});

describe('end-to-end with Shamir 2-of-3', () => {
  it('a sealed-then-opened Shard C still reconstructs the vault key', async () => {
    const vaultKey = randomBytes(32);
    const [shardA, shardB, shardC] = await split(vaultKey, 3, 2);

    // Ceremony: seal Shard C to the notaire; RA stores only `sealed`.
    const notaire = await generateNotaireKeypair();
    const sealed = await sealToNotaire(notaire.publicKey, shardC);

    // Notaire dashboard: open Shard C with the notaire keypair.
    const recoveredC = await openFromNotaire(notaire, sealed);
    expect(eq(recoveredC, shardC)).toBe(true);

    // Death path B+C: the opened Shard C + Shard B reconstruct the vault key.
    const reconstructed = await combine([shardB, recoveredC]);
    expect(eq(reconstructed, vaultKey)).toBe(true);

    // Living path A+C also holds.
    const reconstructedAC = await combine([shardA, recoveredC]);
    expect(eq(reconstructedAC, vaultKey)).toBe(true);
  });
});
