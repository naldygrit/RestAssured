import { getTranslations, setRequestLocale } from "next-intl/server";
import Link from "next/link";
import type { Metadata } from "next";
import { HeroHeadline } from "@/components/sections/HeroHeadline";
import { VaultDashboard } from "@/components/sections/VaultDashboard";

export const metadata: Metadata = { title: "Hero lab — centered", robots: { index: false } };

// Variant B (Wayflyer-faithful): centered headline, dashboard PEEKS at the fold and
// reveals fully on scroll, bottom edge faded so it dissolves into the hero.
export default async function HeroLabCenteredPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("home");
  const th = await getTranslations("hero");

  return (
    <section className="relative overflow-hidden bg-ra-forest text-ra-ivory">
      <div className="relative z-10 mx-auto w-full max-w-5xl px-4 sm:px-6">
        {/* Headline block — sized so the dashboard peeks at the fold (~18vh) */}
        <div className="flex min-h-[82vh] flex-col items-center justify-center text-center">
          <p className="mb-4 text-xs font-semibold uppercase tracking-widest text-ra-amber">{t("eyebrow")}</p>
          <HeroHeadline line1={th("line1")} name={th("name")} line3={th("line3")} />
          <p
            className="mx-auto mt-4 max-w-2xl text-lg leading-relaxed sm:text-xl"
            style={{ fontFamily: "var(--font-cormorant), Georgia, serif", color: "rgba(232,217,176,0.75)" }}
          >
            {t("heroSub")}
          </p>
          <p className="mx-auto mt-5 max-w-2xl text-xs" style={{ color: "rgba(232,217,176,0.5)", letterSpacing: "0.02em" }}>{t("badge")}</p>
          <div className="mt-7 flex flex-wrap items-center justify-center gap-x-6 gap-y-3">
            <a
              href="https://app.restassured.fr"
              className="rounded bg-ra-amber px-5 py-2.5 text-sm font-bold text-ra-forest tracking-wide transition-[transform,opacity] duration-100 hover:opacity-90 active:scale-[0.97]"
            >
              {t("cta1")}
            </a>
            <Link
              href="/notaires"
              className="rounded border px-5 py-2.5 text-sm font-semibold transition-[transform,colors] duration-100 hover:border-ra-ivory/40 hover:text-ra-ivory active:scale-[0.97]"
              style={{ color: "rgba(232,217,176,0.6)", borderColor: "rgba(232,217,176,0.35)" }}
            >
              {t("cta2")}
            </Link>
          </div>
        </div>

        {/* Dashboard — peeks at the fold, full reveal on scroll, faded bottom */}
        <div className="relative pb-28">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute left-1/2 top-0 h-[70%] w-[85%] -translate-x-1/2"
            style={{ background: "radial-gradient(50% 50% at 50% 30%, rgba(196,160,80,0.18), transparent 70%)" }}
          />
          <div
            className="relative z-10 mx-auto w-full max-w-5xl overflow-hidden rounded-t-2xl"
            style={{
              border: "1px solid rgba(196,160,80,0.28)",
              borderBottom: "none",
              boxShadow: "0 40px 90px -30px rgba(0,0,0,0.7)",
              maskImage: "linear-gradient(to bottom, #000 86%, transparent)",
              WebkitMaskImage: "linear-gradient(to bottom, #000 86%, transparent)",
            }}
          >
            <VaultDashboard />
          </div>
        </div>
      </div>
    </section>
  );
}
