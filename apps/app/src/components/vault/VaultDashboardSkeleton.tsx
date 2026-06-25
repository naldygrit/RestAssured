// Loading placeholder for the vault dashboard.
// Mirrors VaultDashboard's structure (sidebar, topbar, status card, metric
// tiles, document grid, list sections) so the eye builds the right mental
// model before data arrives. Skeleton screens read as ~50% faster than
// spinners for content-rich pages (NN/g, Facebook studies).
//
// a11y: the container is aria-busy and carries a polite live region; every
// shimmer block is decorative (aria-hidden via the parent's aria-busy).
// The shimmer itself is disabled under prefers-reduced-motion (see globals.css).

import { useTranslations } from "next-intl";

const PANEL = "#f1ece1";

function Bar({ className = "", style }: { className?: string; style?: React.CSSProperties }) {
  return <div className={`ra-skeleton rounded ${className}`} style={style} aria-hidden="true" />;
}

export function VaultDashboardSkeleton() {
  const t = useTranslations("dashboard");
  return (
    <div className="flex min-h-screen w-full bg-ra-parchment" aria-busy="true">
      <span role="status" className="sr-only">
        {t("loading")}
      </span>

      {/* Sidebar — desktop only */}
      <aside
        className="hidden w-56 flex-shrink-0 flex-col gap-1.5 p-4 lg:flex"
        style={{ background: PANEL, borderRight: "1px solid rgba(15,26,10,0.07)" }}
      >
        <Bar className="mb-5 ml-2 h-4 w-28" />
        {Array.from({ length: 7 }).map((_, i) => (
          <Bar key={i} className="h-8 w-full" />
        ))}
      </aside>

      {/* Main column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Topbar */}
        <header
          className="flex items-center justify-between gap-3 px-4 py-3 sm:px-6"
          style={{ borderBottom: "1px solid rgba(15,26,10,0.07)", background: "#faf8f2" }}
        >
          <Bar className="h-8 flex-1 lg:max-w-sm" />
          <div className="flex flex-shrink-0 items-center gap-4">
            <Bar className="h-4 w-4 rounded-full" />
            <Bar className="h-7 w-7 rounded-full" />
          </div>
        </header>

        {/* Content */}
        <div className="mx-auto w-full max-w-4xl flex-1 px-4 py-6 sm:px-6">
          {/* Status card */}
          <div className="rounded-xl p-5" style={{ background: PANEL }}>
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <Bar className="h-5 w-48" />
                <Bar className="mt-2 h-3 w-64 max-w-full" />
              </div>
              <Bar className="h-6 w-24 flex-shrink-0 rounded-md" />
            </div>
            <Bar className="mt-4 h-1.5 w-full rounded-full" />
          </div>

          {/* Metric tiles */}
          <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="rounded-xl p-3.5" style={{ background: PANEL }}>
                <Bar className="mx-auto h-4 w-4 rounded-full" />
                <Bar className="mx-auto mt-2 h-5 w-10" />
                <Bar className="mx-auto mt-1.5 h-2 w-14" />
              </div>
            ))}
          </div>

          {/* Documents */}
          <div className="mt-7">
            <Bar className="h-2.5 w-24" />
            <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <div
                  key={i}
                  className="rounded-lg p-3.5"
                  style={{ background: "#fff", border: "0.5px solid rgba(196,160,80,0.2)" }}
                >
                  <div className="mb-3 flex items-start justify-between">
                    <Bar className="h-4 w-4 rounded-full" />
                    <Bar className="h-3.5 w-12 rounded" />
                  </div>
                  <Bar className="h-3.5 w-full" />
                  <Bar className="mt-2 h-2.5 w-20" />
                </div>
              ))}
            </div>
          </div>

          {/* Two list sections (Patrimoine, Bénéficiaires) */}
          {Array.from({ length: 2 }).map((_, s) => (
            <div key={s} className="mt-7">
              <Bar className="h-2.5 w-28" />
              <div className="mt-3 space-y-2">
                {Array.from({ length: 3 }).map((_, i) => (
                  <div
                    key={i}
                    className="flex items-center gap-3 rounded-lg px-4 py-3.5"
                    style={{ background: "#fff", border: "0.5px solid rgba(196,160,80,0.2)" }}
                  >
                    <Bar className="h-7 w-7 flex-shrink-0 rounded-full" />
                    <Bar className="h-3.5 flex-1" style={{ maxWidth: "60%" }} />
                    <Bar className="ml-auto h-3 w-16 flex-shrink-0" />
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
