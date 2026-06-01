/**
 * @restassured/crypto — Session 4 builds this package.
 *
 * Planned contents (SPEC §3.4–§3.6, §7.1):
 *   - WebCrypto AES-GCM envelope encryption
 *   - Argon2id KDF via @noble/hashes
 *   - Shamir 2-of-3 Secret Sharing via audited Privy shamir-secret-sharing
 *     (Cure53 + Zellic audited). NEVER replaced with a custom implementation.
 *   - Pedersen commitments via @noble/curves (ZK metadata commitments)
 *
 * SECURITY CONSTRAINT: this package is the only place in the monorepo that
 * may import cryptographic libraries. All crypto operations are performed
 * here. No other package writes crypto code. See CLAUDE.md §Security.
 *
 * Run /ultrareview before any commit that touches this package.
 */
export const CRYPTO_STUBS_ONLY = true;
