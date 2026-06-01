"use client";

import { FLAGS } from "@restassured/types";
import { getFlag } from "@/lib/flags";

/**
 * Dev-only component — visible on the homepage during Session 1 to confirm
 * OpenFeature is wired. Remove once the vault UI is built in Sessions 5–8.
 */
export function FlagDebug() {
  const aisp = getFlag(FLAGS.AISP_LIVING_INVENTORY);

  return (
    <div className="mt-8 rounded-xl border border-zinc-200 bg-zinc-50 p-4 text-sm font-mono">
      <p className="mb-2 text-xs font-sans font-semibold uppercase tracking-widest text-zinc-400">
        OpenFeature — flags (Session 1 smoke test)
      </p>
      <p>
        <span className="text-zinc-500">aisp-living-inventory:</span>{" "}
        <span className={aisp ? "text-green-600" : "text-zinc-400"}>
          {String(aisp)}
        </span>
        <span className="ml-2 text-zinc-400 font-sans">
          {aisp ? "⚠ flag-on" : "— off (expected)"}
        </span>
      </p>
    </div>
  );
}
