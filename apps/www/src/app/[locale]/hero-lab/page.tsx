import { getTranslations, setRequestLocale } from "next-intl/server";
import Link from "next/link";
import type { Metadata } from "next";
import { HeroHeadline } from "@/components/sections/HeroHeadline";
import { LaptopFrame } from "@/components/sections/LaptopFrame";
import { VaultDashboard } from "@/components/sections/VaultDashboard";

export const metadata: Metadata = { title: "Hero lab", robots: { index: false } };

// Prototype hero (Wayflyer-style): centered headline + the full vault dashboard on
// a laptop, as the product centerpiece, on the dark forest hero. Not linked in nav.
export default async function HeroLabPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("home");
  const th = await getTranslations("hero");

  return (
    <section className="relative overflow-hidden bg-ra-forest text-ra-ivory min-h-[100dvh] flex flex-col justify-center">
      <div className="relative z-10 mx-auto w-full max-w-5xl px-4 py-20 text-center sm:px-6">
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

        {/* Laptop + full vault dashboard, pooled in a warm glow */}
        <div className="relative mt-16">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute left-1/2 top-1/2 -z-0 h-[120%] w-[120%] -translate-x-1/2 -translate-y-1/2"
            style={{ background: "radial-gradient(50% 45% at 50% 42%, rgba(196,160,80,0.20), transparent 70%)" }}
          />
          <div className="relative z-10">
            <LaptopFrame>
              <VaultDashboard />
            </LaptopFrame>
          </div>
        </div>

        <p className="mt-5 text-xs" style={{ color: "rgba(232,217,176,0.5)" }}>{t("badge")}</p>
      </div>
    </section>
  );
}
