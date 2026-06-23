import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { FadeUp } from "@/components/motion/FadeUp";
import { Link } from "@/i18n/navigation";

export const metadata: Metadata = {
  title: "RestAssured | Mandataires judiciaires à la protection des majeurs",
  description:
    "Un coffre chiffré et auditable pour chaque majeur protégé sous votre mandat. Tutelle, curatelle, sauvegarde de justice, MAJ. Accès activé par votre notaire partenaire.",
};

type Stat = { value: string; label: string; note: string };
type Feature = { title: string; body: string };
type Step = { n: string; title: string; body: string };

const serif = { fontFamily: "var(--font-playfair), Georgia, serif" } as const;
const goldHair = "0.5px solid rgba(196,160,80,0.2)";
const ivoryMuted = "rgba(232,217,176,0.6)";

// Server-renderable inline icons (Lucide, 24-grid; no client component, no hydration cost)
const icons: Record<string, React.ReactNode> = {
  file: (
    <path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z M14 2v4a2 2 0 0 0 2 2h4 M10 9H8 M16 13H8 M16 17H8" />
  ),
  scale: (
    <path d="m16 16 3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1Z M2 16l3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1Z M7 21h10 M12 3v18 M3 7h2c2 0 5-1 7-2 2 1 5 2 7 2h2" />
  ),
  key: (
    <path d="M2.586 17.414A2 2 0 0 0 2 18.828V21a1 1 0 0 0 1 1h3a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h1a1 1 0 0 1 1-1v-1a1 1 0 0 1 1-1h.172a2 2 0 0 0 1.414-.586l.814-.814a6.5 6.5 0 1 0-4-4z M16.5 7.5h.01" />
  ),
  users: (
    <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2 M9 7a4 4 0 1 0 0 8 4 4 0 0 0 0-8Z M22 21v-2a4 4 0 0 0-3-3.87 M16 3.13a4 4 0 0 1 0 7.75" />
  ),
};
const featureIcons = ["file", "scale", "key", "users"];

function Eyebrow({ children, dark = false }: { children: React.ReactNode; dark?: boolean }) {
  return (
    <p
      className="mb-3 text-xs font-semibold uppercase tracking-widest"
      style={{ color: dark ? "var(--ra-amber)" : "#b08a2e", letterSpacing: "0.18em" }}
    >
      {children}
    </p>
  );
}

export default async function MjpmPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("mjpm");

  const heroStats = t.raw("heroStats") as Stat[];
  const mandateTypes = t.raw("mandateTypes") as string[];
  const features = t.raw("features") as Feature[];
  const steps = t.raw("steps") as Step[];
  const orgFeatures = t.raw("priceOrgFeatures") as string[];
  const wardFeatures = t.raw("priceWardFeatures") as string[];

  return (
    <>
      {/* 1 — Hero */}
      <section className="bg-ra-forest py-16 sm:py-24">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="grid gap-12 lg:grid-cols-[1.1fr_0.9fr] lg:items-center">
            <div>
              <FadeUp>
                <Eyebrow dark>{t("eyebrow")}</Eyebrow>
              </FadeUp>
              <FadeUp delay={0.08}>
                <h1
                  className="text-4xl font-medium leading-[1.08] text-ra-ivory sm:text-5xl"
                  style={{ ...serif, textWrap: "balance" }}
                >
                  {t("heading")}
                </h1>
              </FadeUp>
              <FadeUp delay={0.16}>
                <p className="mt-5 max-w-xl text-sm leading-relaxed" style={{ color: ivoryMuted }}>
                  {t("sub")}
                </p>
              </FadeUp>
              <FadeUp delay={0.24}>
                <div
                  className="mt-8 max-w-xl rounded-sm p-5"
                  style={{ background: "rgba(255,255,255,0.03)", border: goldHair }}
                >
                  <p
                    className="mb-2 text-xs font-semibold uppercase tracking-widest text-ra-amber"
                    style={{ letterSpacing: "0.16em" }}
                  >
                    {t("calloutLabel")}
                  </p>
                  <p className="text-sm leading-relaxed" style={{ color: ivoryMuted }}>
                    {t("callout")}
                  </p>
                </div>
              </FadeUp>
              <FadeUp delay={0.32}>
                <Link
                  href="/notaires"
                  className="mt-8 inline-flex items-center gap-2 rounded bg-ra-amber px-6 py-3 text-sm font-bold text-ra-forest transition-[transform,opacity] duration-100 hover:opacity-90 active:scale-[0.97]"
                >
                  {t("heroCta")} <span aria-hidden="true">→</span>
                </Link>
              </FadeUp>
            </div>

            <FadeUp delay={0.2}>
              <div className="grid grid-cols-2 gap-3">
                {heroStats.map((s) => (
                  <div
                    key={s.label}
                    className="rounded-sm p-5"
                    style={{ background: "rgba(255,255,255,0.03)", border: goldHair }}
                  >
                    <p className="text-3xl font-medium text-ra-amber" style={serif}>
                      {s.value}
                    </p>
                    <p className="mt-3 text-sm font-medium text-ra-ivory">{s.label}</p>
                    <p className="mt-1 text-xs leading-snug" style={{ color: "rgba(232,217,176,0.4)" }}>
                      {s.note}
                    </p>
                  </div>
                ))}
              </div>
            </FadeUp>
          </div>
        </div>
      </section>

      {/* 2 — Measures supported */}
      <section className="bg-ra-ivory py-16 sm:py-20" style={{ borderTop: goldHair }}>
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <FadeUp>
            <Eyebrow>{t("mandateEyebrow")}</Eyebrow>
          </FadeUp>
          <FadeUp delay={0.08}>
            <h2 className="max-w-3xl text-2xl font-medium text-ra-forest sm:text-4xl" style={serif}>
              {t("mandateTitle")}
            </h2>
          </FadeUp>
          <FadeUp delay={0.16}>
            <ul className="mt-8 flex flex-wrap gap-3">
              {mandateTypes.map((m) => (
                <li
                  key={m}
                  className="rounded-sm px-4 py-2 text-sm font-medium text-ra-forest"
                  style={{ background: "#ffffff", border: goldHair }}
                >
                  {m}
                </li>
              ))}
            </ul>
          </FadeUp>
          <FadeUp delay={0.24}>
            <p className="mt-8 max-w-2xl text-sm leading-relaxed text-slate-500">{t("mandateBody")}</p>
          </FadeUp>
        </div>
      </section>

      {/* 3 — What RestAssured brings */}
      <section className="bg-ra-parchment py-16 sm:py-20" style={{ borderTop: goldHair }}>
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <FadeUp>
            <Eyebrow>{t("featuresEyebrow")}</Eyebrow>
          </FadeUp>
          <FadeUp delay={0.08}>
            <h2 className="max-w-2xl text-2xl font-medium text-ra-forest sm:text-4xl" style={serif}>
              {t("featuresTitle")}
            </h2>
          </FadeUp>
          <div className="mt-10 grid gap-x-10 gap-y-10 sm:grid-cols-2">
            {features.map((f, i) => (
              <FadeUp key={f.title} delay={0.1 + i * 0.06}>
                <div>
                  <span
                    className="mb-4 inline-flex h-10 w-10 items-center justify-center rounded-sm"
                    style={{ background: "#ffffff", border: goldHair }}
                    aria-hidden="true"
                  >
                    <svg
                      width="20"
                      height="20"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="var(--ra-forest)"
                      strokeWidth="1.6"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      {icons[featureIcons[i]]}
                    </svg>
                  </span>
                  <h3 className="text-lg font-medium text-ra-forest" style={serif}>
                    {f.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-500">{f.body}</p>
                </div>
              </FadeUp>
            ))}
          </div>
        </div>
      </section>

      {/* 4 — How it works */}
      <section className="bg-ra-ivory py-16 sm:py-20" style={{ borderTop: goldHair }}>
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <FadeUp>
            <Eyebrow>{t("stepsEyebrow")}</Eyebrow>
          </FadeUp>
          <FadeUp delay={0.08}>
            <h2 className="max-w-2xl text-2xl font-medium text-ra-forest sm:text-4xl" style={serif}>
              {t("stepsTitle")}
            </h2>
          </FadeUp>
          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {steps.map((s, i) => (
              <FadeUp key={s.n} delay={0.1 + i * 0.06}>
                <div className="h-full rounded-sm p-5" style={{ background: "#ffffff", border: goldHair }}>
                  <span
                    className="inline-block rounded-sm bg-ra-forest px-2 py-1 text-xs font-bold text-ra-amber"
                    style={{ fontFamily: "var(--font-mono, ui-monospace), monospace" }}
                  >
                    {s.n}
                  </span>
                  <h3 className="mt-4 text-base font-medium text-ra-forest" style={serif}>
                    {s.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-500">{s.body}</p>
                </div>
              </FadeUp>
            ))}
          </div>
        </div>
      </section>

      {/* 5 — Pricing */}
      <section className="bg-ra-parchment py-16 sm:py-20" style={{ borderTop: goldHair }}>
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <FadeUp>
            <Eyebrow>{t("pricingEyebrow")}</Eyebrow>
          </FadeUp>
          <FadeUp delay={0.08}>
            <h2 className="text-2xl font-medium text-ra-forest sm:text-4xl" style={serif}>
              {t("pricingTitle")}
            </h2>
          </FadeUp>
          <div className="mt-10 grid gap-5 lg:grid-cols-2">
            {/* Per office */}
            <FadeUp delay={0.12}>
              <div className="h-full rounded-sm p-7" style={{ background: "#ffffff", border: goldHair }}>
                <p
                  className="text-xs font-semibold uppercase tracking-widest text-slate-400"
                  style={{ letterSpacing: "0.16em" }}
                >
                  {t("priceOrgLabel")}
                </p>
                <p className="mt-4 text-4xl font-medium text-ra-forest" style={serif}>
                  {t("priceOrg")}{" "}
                  <span className="text-base font-normal text-slate-400">{t("priceOrgUnit")}</span>
                </p>
                <ul className="mt-6 space-y-3">
                  {orgFeatures.map((f) => (
                    <li key={f} className="flex items-start gap-2 text-sm text-slate-600">
                      <span className="mt-0.5 text-ra-amber" aria-hidden="true">
                        ✓
                      </span>
                      {f}
                    </li>
                  ))}
                </ul>
              </div>
            </FadeUp>
            {/* Per measure — highlighted */}
            <FadeUp delay={0.18}>
              <div
                className="h-full rounded-sm p-7"
                style={{ background: "var(--ra-forest)", border: "0.5px solid rgba(196,160,80,0.35)" }}
              >
                <p
                  className="text-xs font-semibold uppercase tracking-widest text-ra-amber"
                  style={{ letterSpacing: "0.16em" }}
                >
                  {t("priceWardLabel")}
                </p>
                <p className="mt-4 text-4xl font-medium text-ra-ivory" style={serif}>
                  {t("priceWard")}{" "}
                  <span className="text-base font-normal" style={{ color: ivoryMuted }}>
                    {t("priceWardUnit")}
                  </span>
                </p>
                <ul className="mt-6 space-y-3">
                  {wardFeatures.map((f) => (
                    <li key={f} className="flex items-start gap-2 text-sm" style={{ color: "rgba(232,217,176,0.85)" }}>
                      <span className="mt-0.5 text-ra-amber" aria-hidden="true">
                        ✓
                      </span>
                      {f}
                    </li>
                  ))}
                </ul>
              </div>
            </FadeUp>
          </div>
          <FadeUp delay={0.24}>
            <p className="mt-6 max-w-3xl text-xs leading-relaxed text-slate-400">
              {t("pricingExample")}
              <br />
              {t("pricingBulk")}
            </p>
          </FadeUp>
        </div>
      </section>

      {/* 6 — CTA */}
      <section className="bg-ra-forest py-16 sm:py-24" style={{ borderTop: goldHair }}>
        <div className="mx-auto max-w-3xl px-4 text-center sm:px-6 lg:px-8">
          <FadeUp>
            <Eyebrow dark>{t("ctaEyebrow")}</Eyebrow>
          </FadeUp>
          <FadeUp delay={0.08}>
            <h2 className="text-3xl font-medium text-ra-ivory sm:text-4xl" style={{ ...serif, textWrap: "balance" }}>
              {t("ctaTitle")}
            </h2>
          </FadeUp>
          <FadeUp delay={0.16}>
            <p className="mx-auto mt-4 max-w-xl text-sm leading-relaxed" style={{ color: ivoryMuted }}>
              {t("ctaSub")}
            </p>
          </FadeUp>
          <FadeUp delay={0.24}>
            <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <a
                href={`mailto:${t("ctaEmail")}?subject=Partenariat%20MJPM`}
                className="inline-flex items-center gap-2 rounded bg-ra-amber px-6 py-3 text-sm font-bold text-ra-forest transition-[transform,opacity] duration-100 hover:opacity-90 active:scale-[0.97]"
              >
                {t("ctaButton")} <span aria-hidden="true">→</span>
              </a>
              <Link
                href="/notaires"
                className="inline-flex items-center gap-2 rounded px-6 py-3 text-sm font-semibold text-ra-ivory transition-opacity duration-100 hover:opacity-80"
                style={{ border: "0.5px solid rgba(232,217,176,0.3)" }}
              >
                {t("ctaSecondary")}
              </Link>
            </div>
          </FadeUp>
        </div>
      </section>
    </>
  );
}
