"use client";

import { useState } from "react";
import { apiFetch } from "@/lib/api";

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

interface Props {
  vaultId: string;
  onComplete?: () => void;
}

type State = "idle" | "loading" | "opened" | "error";

/**
 * KycVerificationWidget — Stripe Identity verification scaffold.
 *
 * Flow:
 *  1. POST /api/v1/vaults/{vaultId}/kyc/session/ → { client_secret }
 *  2. stripe.verifyIdentity(clientSecret) → modal
 *  3. onComplete() callback when verification returns
 *
 * The Stripe publishable key is read from NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY.
 * Stripe.js is loaded lazily on first interaction, not at module load.
 *
 * Security: the server stores only a SHA-256 hash of the VerificationSession ID
 * in AuditLog — no PII ever enters the RestAssured database.
 */
export function KycVerificationWidget({ vaultId, onComplete }: Props) {
  const [state, setState] = useState<State>("idle");
  const [error, setError] = useState<string | null>(null);

  async function startVerification() {
    setState("loading");
    setError(null);
    try {
      const res = await apiFetch(
        `${API_BASE}/api/v1/vaults/${vaultId}/kyc/session/`,
        { method: "POST" }
      );
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(
          (body as { detail?: string }).detail ?? `Erreur ${res.status}`
        );
      }
      const { client_secret } = (await res.json()) as { client_secret: string };

      const publishableKey = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY;
      if (!publishableKey) throw new Error("Stripe publishable key not configured.");

      const { loadStripe } = await import("@stripe/stripe-js");
      const stripe = await loadStripe(publishableKey);
      if (!stripe) throw new Error("Impossible de charger Stripe.");

      setState("opened");
      const { error: stripeError } = await stripe.verifyIdentity(client_secret);
      if (stripeError) {
        throw new Error(stripeError.message ?? "Vérification annulée.");
      }
      onComplete?.();
    } catch (err: unknown) {
      setState("error");
      setError(err instanceof Error ? err.message : "Une erreur est survenue.");
    }
  }

  return (
    <div>
      {state === "error" && error && (
        <p
          className="mb-3 rounded-sm p-3 text-xs text-red-600"
          style={{
            background: "rgba(239,68,68,0.08)",
            border: "0.5px solid rgba(239,68,68,0.25)",
          }}
        >
          {error}
        </p>
      )}
      <button
        type="button"
        onClick={startVerification}
        disabled={state === "loading" || state === "opened"}
        className="inline-flex items-center gap-2 rounded bg-ra-amber px-6 py-3 text-sm font-bold text-ra-forest transition-[transform,opacity] duration-100 hover:opacity-90 active:scale-[0.97] disabled:opacity-50"
      >
        {state === "loading"
          ? "Chargement…"
          : state === "opened"
          ? "Vérification en cours…"
          : "Vérifier mon identité"}
      </button>
    </div>
  );
}
