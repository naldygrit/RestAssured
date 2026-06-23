import { getTranslations, setRequestLocale } from "next-intl/server";
import Link from "next/link";
import type { Metadata } from "next";
import { HeroHeadline } from "@/components/sections/HeroHeadline";
import { VaultDashboard } from "@/components/sections/VaultDashboard";

export const metadata: Metadata = { title: "Hero lab", robots: { index: false } };

// Prototype hero (Wayflyer-style): centered headline + the full vault dashboard as a
// large floating panel cropped at the bottom (it bleeds, implying "more inside").
// Dark forest hero, warm glow pooled beneath. Not linked in nav.
export default async function HeroLabPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("home");
  const th = await getTranslations("hero");

  return (
    <section className="relative overflow-hidden bg-ra-forest text-ra-ivory min-h-[100dvh] flex flex-col justify-center">
      <div className="relative z-10 mx-auto w-full max-w-5xl px-4 pt-20 text-center sm:px-6">
        <p className="mb-4 text-xs font-semibold uppercase tracking-widest text-ra-amber">{t("eyebrow")}</p>
        <div className="flex justify-center text-center">
          <HeroHeadline line1={th("line1")} name={th("name")} line3={th("line3")} />
        </div>
        <p
          className="mx-auto mt-4 max-w-2xl text-lg leading-relaxed sm:text-xl"
          style={{ fontFamily: "var(--font-cormorant), Georgia, serif", color: "rgba(232,217,176,0.75)" }}
        >
          {t("heroSub")}
        </p>
        {/* Trust line — above the CTA, Wayflyer-style */}
        <p className="mx-auto mt-5 max-w-2xl text-xs" style={{ color: "rgba(232,217,176,0.5)", letterSpacing: "0.02em" }}>
          {t("badge")}
        </p>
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

      {/* Full vault dashboard — large floating panel, cropped at the bottom, in a warm glow */}
      <div className="relative mt-14 flex justify-center px-4 sm:px-6">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute bottom-0 left-1/2 h-[120%] w-[90%] max-w-5xl -translate-x-1/2"
          style={{ background: "radial-gradient(60% 60% at 50% 60%, rgba(196,160,80,0.20), transparent 70%)" }}
        />
        <div
          className="relative z-10 w-full max-w-5xl overflow-hidden rounded-t-2xl"
          style={{
            border: "1px solid rgba(196,160,80,0.28)",
            borderBottom: "none",
            boxShadow: "0 40px 90px -30px rgba(0,0,0,0.7)",
            maxHeight: "52vh",
          }}
        >
          <VaultDashboard />
        </div>
      </div>
    </section>
  );
}
