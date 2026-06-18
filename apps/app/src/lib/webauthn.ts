/**
 * webauthn — WebAuthn PRF extension helpers for DAK derivation.
 *
 * The PRF extension (WebAuthn Level 3) allows a passkey to produce a
 * deterministic 32-byte output bound to the credential, which is used as
 * input key material for HKDF → DAK derivation in ceremony.ts.
 *
 * PRF support: Chromium 116+, Firefox 119+. Falls back to Argon2id KDF
 * (derive()) when PRF is unavailable — ceremony.ts handles the routing.
 *
 * Security: the raw PRF output is never used directly as an AES key.
 * It is always passed through HKDF via deriveDakFromPrf().
 */

/** Deterministic eval input for PRF — domain-separates the DAK from other uses. */
export const PRF_EVAL_INPUT: Uint8Array = new TextEncoder().encode('restassured-dak-v1');

/**
 * Best-effort check for WebAuthn PRF extension availability.
 *
 * True PRF detection requires a registration attempt with the PRF extension.
 * This function returns true when the platform reports a UVPA is available
 * (roughly correlates with Chromium 116+ and Firefox 138+, but Firefox on
 * macOS had open PRF issues as of late 2025 — treat this as a hint only).
 * The ceremony must always be prepared for a null PRF result and fall back
 * to the Argon2id path.
 */
export async function isPrfSupported(): Promise<boolean> {
  if (typeof navigator === 'undefined' || !navigator.credentials) return false;
  if (typeof PublicKeyCredential === 'undefined') return false;
  try {
    return await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
  } catch {
    return false;
  }
}

interface PrfResults {
  first?: ArrayBuffer;
  second?: ArrayBuffer;
}

interface PrfExtensionOutputs {
  prf?: {
    enabled?: boolean;
    results?: PrfResults;
  };
}

// PRF support matrix (June 2026 — verified against Bugzilla + Corbado):
// Chrome 132+ / Chromium-based: ✅ solid, PRF-on-create default from Chrome 147
// Safari 18+ / macOS + iOS:     ✅ platform passkeys (iCloud Keychain)
//                                ⚠️  cross-device value mismatch fixed in 18.4
// Firefox 148+ / Windows:       ✅ (Windows 11 25H2, WEBAUTHN_API_VERSION_8)
// Firefox / macOS:               ❌ PRF silently skipped — no error, no output
//                                   (Bugzilla #1985777, unresolved as of June 2026)
// Firefox / Linux:               ✅
// iOS / roaming authenticators:  ❌ platform-level block (YubiKey etc.)
//
// CONSEQUENCE: PBKDF2 fallback is NOT an edge case. It is the production
// path for Firefox/macOS users. Never assume PRF succeeded without
// checking results.first !== undefined. DakMaterial discriminated union
// must be respected at every callsite.
export async function getPrfOutput(
  credentialId: Uint8Array | null,
  evalFirstInput: Uint8Array = PRF_EVAL_INPUT,
): Promise<Uint8Array | null> {
  const challenge = crypto.getRandomValues(new Uint8Array(32));

  // Materialise an owned ArrayBuffer — Uint8Array.buffer can be SharedArrayBuffer
  const toBuffer = (u8: Uint8Array): ArrayBuffer =>
    u8.buffer.slice(u8.byteOffset, u8.byteOffset + u8.byteLength) as ArrayBuffer;

  const publicKeyOptions: PublicKeyCredentialRequestOptions = {
    challenge: toBuffer(challenge),
    allowCredentials: credentialId
      ? [{ id: toBuffer(credentialId), type: 'public-key' }]
      : [],
    // prf is a non-standard extension not yet in @types/dom — cast to suppress TS error
    extensions: { prf: { eval: { first: toBuffer(evalFirstInput) } } } as AuthenticationExtensionsClientInputs,
    userVerification: 'required',
  };

  let credential: PublicKeyCredential | null;
  try {
    credential = (await navigator.credentials.get({ publicKey: publicKeyOptions })) as PublicKeyCredential | null;
  } catch {
    // User cancelled or authenticator error
    return null;
  }

  if (!credential) return null;

  const extensions = credential.getClientExtensionResults() as PrfExtensionOutputs;
  const first = extensions?.prf?.results?.first;
  if (!first) return null;

  return new Uint8Array(first);
}
