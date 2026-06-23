import { getTranslations, setRequestLocale } from "next-intl/server";
import Link from "next/link";
import type { Metadata } from "next";
import { HeroHeadline } from "@/components/sections/HeroHeadline";
import { VaultDashboard } from "@/components/sections/VaultDashboard";

export const metadata: Metadata = { title: "Hero lab", robots: { index: false } };

// Prototype hero: split layout (copy left), with the FULL vault dashboard anchored
// on the right and bleeding off the right edge — big and detailed, yet side-by-side
// and above the fold. Dark forest hero, warm glow behind the dashboard. Not in nav.
export default async function HeroLabPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("home");
  const th = await getTranslations("hero");

  return (
    <section className="relative overflow-hidden bg-ra-forest text-ra-ivory min-h-[100dvh] flex items-center">
      {/* warm glow behind the dashboard, right side */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute right-0 top-1/2 h-[90%] w-[55%] -translate-y-1/2"
        style={{ background: "radial-gradient(55% 50% at 55% 50%, rgba(196,160,80,0.16), transparent 70%)" }}
      />
      <div className="relative z-10 mx-auto grid w-full max-w-6xl grid-cols-1 items-center gap-12 px-4 py-20 sm:px-6 lg:grid-cols-2 lg:gap-8">
        {/* Left — copy */}
        <div>
          <p className="mb-4 text-xs font-semibold uppercase tracking-widest text-ra-amber">{t("eyebrow")}</p>
          <HeroHeadline line1={th("line1")} name={th("name")} line3={th("line3")} />
          <p
            className="mb-6 mt-4 max-w-md text-lg leading-relaxed sm:text-xl"
            style={{ fontFamily: "var(--font-cormorant), Georgia, serif", color: "rgba(232,217,176,0.75)" }}
          >
            {t("heroSub")}
          </p>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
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
          <p className="mt-5 text-xs" style={{ color: "rgba(232,217,176,0.5)", letterSpacing: "0.02em" }}>{t("badge")}</p>
        </div>

        {/* Right — full dashboard, anchored left of its cell, bleeding off the right edge */}
        <div className="relative hidden lg:block" style={{ minHeight: "540px" }}>
          <div
            className="absolute left-0 top-1/2 w-[840px] max-w-none -translate-y-1/2 overflow-hidden rounded-l-2xl"
            style={{
              border: "1px solid rgba(196,160,80,0.28)",
              borderRight: "none",
              boxShadow: "0 40px 90px -30px rgba(0,0,0,0.7)",
              maskImage: "linear-gradient(to right, #000 72%, transparent 97%)",
              WebkitMaskImage: "linear-gradient(to right, #000 72%, transparent 97%)",
            }}
          >
            <VaultDashboard />
          </div>
        </div>
      </div>
    </section>
  );
}
