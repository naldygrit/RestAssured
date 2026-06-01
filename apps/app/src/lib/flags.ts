"use client";

import { OpenFeature } from "@openfeature/web-sdk";
import type { FlagKey } from "@restassured/types";

/**
 * Evaluate a boolean feature flag on the client.
 * All flags default to false — see packages/types/src/feature-flags.ts
 * for activation conditions per SPEC.md §3.7.
 */
export function getFlag(key: FlagKey, defaultValue = false): boolean {
  try {
    const client = OpenFeature.getClient();
    return client.getBooleanValue(key, defaultValue);
  } catch {
    return defaultValue;
  }
}
