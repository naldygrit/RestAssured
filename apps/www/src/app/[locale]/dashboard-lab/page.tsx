import { getTranslations, setRequestLocale } from "next-intl/server";
import Link from "next/link";
import type { Metadata } from "next";
import { HeroHeadline } from "@/components/sections/HeroHeadline";
import { VaultDashboardHybrid } from "@/components/sections/VaultDashboardHybrid";
import { FadeUp } from "@/components/motion/FadeUp";

export const metadata: Metadata = { title: "Dashboard lab", robots: { index: false } };

// Same hero as the live homepage (flush-left, side-bleed) — but the dashboard is the
// HYBRID Tableau de bord (state + next step + files) instead of the files-list view.
// For side-by-side comparison against / (the live "here are your files" version).
export default async function DashboardLabPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("home");
  const th = await getTranslations("hero");

  return (
    <section className="relative overflow-hidden bg-ra-forest text-ra-ivory min-h-[100dvh] flex items-center">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute right-0 top-1/2 h-[90%] w-[55%] -translate-y-1/2"
        style={{ background: "radial-gradient(55% 50% at 55% 50%, rgba(196,160,80,0.16), transparent 70%)" }}
      />
      <div className="relative z-10 grid w-full grid-cols-1 items-center gap-12 px-6 py-20 sm:px-10 lg:grid-cols-[minmax(0,34rem)_1fr] lg:gap-12 lg:px-16">
        <div>
          <FadeUp>
            <p className="mb-4 text-xs font-semibold uppercase tracking-widest text-ra-amber">{t("eyebrow")}</p>
          </FadeUp>
          <HeroHeadline line1={th("line1")} name={th("name")} line3={th("line3")} />
          <FadeUp delay={0.35}>
            <p className="mb-6 mt-4 max-w-md text-lg leading-relaxed sm:text-xl" style={{ fontFamily: "var(--font-cormorant), Georgia, serif", color: "rgba(232,217,176,0.75)" }}>
              {t("heroSub")}
            </p>
            <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
              <a href="https://app.restassured.fr" className="rounded bg-ra-amber px-5 py-2.5 text-sm font-bold text-ra-forest tracking-wide transition-[transform,opacity] duration-100 hover:opacity-90 active:scale-[0.97]">{t("cta1")}</a>
              <Link href="/notaires" className="text-sm font-semibold transition-colors duration-100 hover:text-ra-ivory active:scale-[0.97]" style={{ color: "rgba(232,217,176,0.6)" }}>{t("cta2")}</Link>
            </div>
            <p className="mt-5 text-xs" style={{ color: "rgba(232,217,176,0.5)", letterSpacing: "0.02em" }}>{t("badge")}</p>
          </FadeUp>
        </div>

        <div className="relative hidden lg:block" style={{ minHeight: "540px" }}>
          <div
            className="absolute left-0 w-[840px] max-w-none overflow-hidden rounded-l-2xl"
            style={{
              top: "50%",
              transform: "translateY(calc(-50% + 20px))",
              border: "1px solid rgba(196,160,80,0.28)",
              borderRight: "none",
              boxShadow: "0 40px 90px -30px rgba(0,0,0,0.7)",
              maskImage: "linear-gradient(to right, #000 72%, transparent 97%)",
              WebkitMaskImage: "linear-gradient(to right, #000 72%, transparent 97%)",
            }}
          >
            <VaultDashboardHybrid />
          </div>
        </div>
      </div>
    </section>
  );
}
