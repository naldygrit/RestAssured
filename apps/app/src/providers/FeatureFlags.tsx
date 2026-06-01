"use client";

import { OpenFeature, InMemoryProvider } from "@openfeature/web-sdk";
import { FLAGS } from "@restassured/types";
import { useEffect, type ReactNode } from "react";

// All deferred-integration flags default false at v1 launch.
// Flip to true only when the external dependency is ready per SPEC.md §3.7.
const FLAG_DEFAULTS: Record<string, boolean> = {
  [FLAGS.AISP_LIVING_INVENTORY]: false,
  [FLAGS.FRANCE_CONNECT]: false,
  [FLAGS.CAPACITOR_WRAPPERS]: false,
  [FLAGS.REAL_CICLADE]: false,
  [FLAGS.GENAPI_API_PUSH]: false,
  [FLAGS.LEMONWAY_LIVE_ESCROW]: false,
  [FLAGS.FRANCE_CONNECT_KYC]: false,
  [FLAGS.MEMORY_CAPSULE_SKU]: false,
};

// Bootstrap once at module load — idempotent.
OpenFeature.setProvider(
  new InMemoryProvider(
    Object.fromEntries(
      Object.entries(FLAG_DEFAULTS).map(([key, defaultValue]) => [
        key,
        { defaultVariant: "off", variants: { on: true, off: false }, disabled: !defaultValue },
      ])
    )
  )
);

interface FeatureFlagsProviderProps {
  children: ReactNode;
}

/**
 * Wraps the app tree with the OpenFeature context.
 * In v1 this uses the in-memory provider. When Flagsmith or Unleash is
 * onboarded (post-traction), replace InMemoryProvider with the remote provider
 * here and in api/core/flags.py — no other changes needed.
 */
export function FeatureFlagsProvider({ children }: FeatureFlagsProviderProps) {
  return <>{children}</>;
}
