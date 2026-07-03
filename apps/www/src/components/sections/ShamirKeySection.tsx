import { getTranslations } from "next-intl/server";

type Shard = { badge: string; title: string; body: string; accent: "forest" | "amber" };

// The A/B/C cards are content-driven: the 2-of-3 model is inherently three
// fragments, each with a distinct custodian. Not a generic three-card grid.
export async function ShamirKeySection() {
  const t = await getTranslations("home");
  const shards = t.raw("shamirShards") as Shard[];

  return (
    <section
      className="bg-white py-20 sm:py-28"
      style={{ borderTop: "0.5px solid rgba(196,160,80,0.15)" }}
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <h2
          className="max-w-3xl text-section font-medium tracking-tight text-ra-forest"
          style={{ fontFamily: "var(--font-playfair), Georgia, serif" }}
        >
          {t("transmissionTitle")}
        </h2>
        <p className="mt-4 max-w-2xl text-base leading-relaxed text-slate-600">
          {t("transmissionSub")}
        </p>

        <h3
          className="mt-14 text-xl font-medium text-ra-forest"
          style={{ fontFamily: "var(--font-playfair), Georgia, serif" }}
        >
          {t("shamirTitle")}
        </h3>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-slate-600">
          {t("shamirSub")}
        </p>

        <div className="mt-8 grid grid-cols-1 gap-5 md:grid-cols-3">
          {shards.map(({ badge, title, body, accent }) => (
            <div
              key={badge}
              className="flex flex-col rounded-xl border border-ra-amber/20 p-6 shadow-sm transition-colors hover:border-ra-amber/40"
              style={{ background: "#faf8f1" }}
            >
              <span
                className="inline-flex h-9 w-9 items-center justify-center rounded-md text-sm font-bold text-ra-ivory"
                style={{ background: accent === "amber" ? "#b45309" : "#1b4332" }}
                aria-hidden="true"
              >
                {badge}
              </span>
              <h4
                className="mt-4 text-base font-semibold text-ra-forest"
                style={{ fontFamily: "var(--font-playfair), Georgia, serif" }}
              >
                {title}
              </h4>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">{body}</p>
            </div>
          ))}
        </div>

        <div
          className="mt-6 inline-flex flex-wrap items-center gap-x-4 gap-y-1 rounded-md px-5 py-3"
          style={{ background: "#1b4332" }}
        >
          <span
            className="text-[0.62rem] font-semibold uppercase tracking-widest text-ra-amber"
            style={{ fontFamily: "var(--font-geist-mono), 'Courier New', monospace" }}
          >
            {t("shamirRuleLabel")}
          </span>
          <span
            className="text-sm text-ra-ivory"
            style={{ fontFamily: "var(--font-geist-mono), 'Courier New', monospace" }}
          >
            {t("shamirRule")}
          </span>
        </div>
      </div>
    </section>
  );
}
