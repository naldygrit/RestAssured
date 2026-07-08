/**
 * TrustStrip — CSS-only infinite marquee between hero and how-it-works.
 * Pure @keyframes translateX — zero JS, runs entirely on the GPU compositor.
 * Content duplicated so the loop is seamless.
 * Pauses on hover (animation-play-state: paused).
 */

// Fallback (FR) if no chips are passed — real labels come from the locale's
// `home.trustChips` so the strip reads in the visitor's language.
const FALLBACK_CHIPS = [
  "FCDDV · Fichier Central",
  "Paris & Co Incubateur 2026",
  "Acte notarié",
  "Arweave 200 ans",
  "Audit sécurité · Q3",
  "SAS RestAssured · Paris",
];

function Chip({ label }: { label: string }) {
  return (
    <span
      className="mx-2 inline-flex flex-none items-center rounded px-3 py-1 text-xs font-semibold tracking-wide whitespace-nowrap"
      style={{
        color: "rgba(196,160,80,0.65)",
        border: "0.5px solid rgba(196,160,80,0.22)",
        background: "#0f1a0a",
      }}
    >
      {label}
    </span>
  );
}

export function TrustStrip({ chips }: { chips?: string[] }) {
  const source = chips && chips.length > 0 ? chips : FALLBACK_CHIPS;
  // Duplicate chips so the translateX(-50%) loop is seamless
  const all = [...source, ...source];

  return (
    <div
      className="overflow-hidden bg-ra-forest"
      style={{ borderTop: "0.5px solid rgba(196,160,80,0.15)", borderBottom: "0.5px solid rgba(196,160,80,0.15)" }}
    >
      <style>{`
        @keyframes trust-marquee {
          from { transform: translateX(0); }
          to   { transform: translateX(-50%); }
        }
        .trust-track {
          animation: trust-marquee 30s linear infinite;
          will-change: transform;
        }
        .trust-track:hover {
          animation-play-state: paused;
        }
        @media (prefers-reduced-motion: reduce) {
          .trust-track { animation: none; }
        }
      `}</style>

      <div className="trust-track inline-flex py-3">
        {all.map((label, i) => (
          <Chip key={i} label={label} />
        ))}
      </div>
    </div>
  );
}
