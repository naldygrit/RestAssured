import type { Metadata } from "next";
import { APP_URL } from "@/lib/appUrl";
import Link from "next/link";
import Image from "next/image";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { HeroHeadline }      from "@/components/sections/HeroHeadline";
import { VaultDashboardHybrid } from "@/components/sections/VaultDashboardHybrid";
import { HowItWorksCards }   from "@/components/sections/HowItWorksCards";
import { TimelineSection }   from "@/components/sections/TimelineSection";
import { VaultCardsSection } from "@/components/sections/VaultCardsSection";
import { HeartbeatSection }  from "@/components/sections/HeartbeatSection";
import { ShamirKeySection }  from "@/components/sections/ShamirKeySection";
import { FaqAccordion }      from "@/components/sections/FaqAccordion";
import { TrustSection }      from "@/components/sections/TrustSection";
import { TrustStrip }        from "@/components/sections/TrustStrip";
import { AudienceSection }   from "@/components/sections/AudienceSection";
import { BeneficiarySection } from "@/components/sections/BeneficiarySection";
import { FadeUp }            from "@/components/motion/FadeUp";

export const metadata: Metadata = {
  title: "RestAssured | Coffre-fort testamentaire intelligent",
  description:
    "Protégez ce que vous avez construit. Créez votre coffre-fort testamentaire en ligne, ancré dans le notariat français.",
};

type Step = { n: string; title: string; body: string; tag: string; tagType: "sky" | "amber" };
type Vault = {
  tier: string; name: string; hideName?: boolean; cta?: string;
  pricePrefix?: string; price: string; priceSub?: string; extra: string;
  addOns?: readonly string[]; desc: string; urgent: false; isMjpm?: boolean;
};
type FaqItem = { q: string; a: string };

export default async function HomePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);

  const th = await getTranslations("hero");
  const t  = await getTranslations("home");

  const how:            readonly Step[]          = t.raw("how") as Step[];
  const vaultsRaw:      Vault[]                  = t.raw("vaults") as Vault[];
  const faq:            readonly FaqItem[]       = t.raw("faq") as FaqItem[];

  // urgent is a non-content UI flag — always false in homepage pricing.
  // Homepage shows light teasers: drop the add-on breakdown (full detail lives on /coffres).
  const vaults = vaultsRaw.map((v) => ({ ...v, urgent: false as const, addOns: undefined }));

  return (
    <>
      {/* 1. Hero */}
      <section className="relative overflow-hidden bg-ra-forest text-ra-ivory min-h-[100dvh] flex items-center">
        {/* warm glow behind the dashboard, right side */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute right-0 top-1/2 h-[90%] w-[55%] -translate-y-1/2"
          style={{ background: "radial-gradient(55% 50% at 55% 50%, rgba(196,160,80,0.16), transparent 70%)" }}
        />
        <div className="relative z-10 grid w-full grid-cols-1 items-center gap-12 px-6 py-20 sm:px-10 lg:grid-cols-[minmax(0,34rem)_1fr] lg:gap-12 lg:px-16">
            {/* Left — copy */}
            <div>
              <FadeUp>
                <p className="mb-4 text-xs font-semibold uppercase tracking-widest text-ra-amber">
                  {t("eyebrow")}
                </p>
              </FadeUp>
              <HeroHeadline line1={th("line1")} name={th("name")} line3={th("line3")} />
              <FadeUp delay={0.35}>
                <p
                  className="mb-6 mt-4 max-w-md text-lg leading-relaxed sm:text-xl"
                  style={{ fontFamily: "var(--font-cormorant), Georgia, serif", color: "rgba(232,217,176,0.75)" }}
                >
                  {t("heroSub")}
                </p>
                <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
                  <a href={`${APP_URL}/commencer`}
                    className="rounded bg-ra-amber px-5 py-2.5 text-sm font-bold text-ra-forest tracking-wide transition-[transform,opacity] duration-100 hover:opacity-90 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ra-amber focus-visible:ring-offset-2 focus-visible:ring-offset-ra-forest"
                  >
                    {t("cta1")}
                  </a>
                  <Link href="/notaires"
                    className="text-sm font-semibold transition-colors duration-100 hover:text-ra-ivory active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ra-amber focus-visible:ring-offset-2 focus-visible:ring-offset-ra-forest"
                    style={{ color: "rgba(232,217,176,0.6)" }}
                  >
                    {t("cta2")}
                  </Link>
                </div>
                <p className="mt-5 text-xs" style={{ color: "rgba(232,217,176,0.5)", letterSpacing: "0.02em" }}>
                  {t("badge")}
                </p>
              </FadeUp>
            </div>

            {/* Right — full vault dashboard, fully visible (no right bleed), bottom fades */}
            <div className="hidden lg:block">
              <div
                className="w-full overflow-hidden rounded-xl"
                style={{
                  maxHeight: "82vh",
                  border: "1px solid rgba(196,160,80,0.28)",
                  boxShadow: "0 40px 90px -30px rgba(0,0,0,0.7)",
                }}
              >
                <VaultDashboardHybrid />
              </div>
            </div>
          </div>
      </section>

      {/* 1b. Authority strip — real, verifiable credentials directly under the hero */}
      <TrustStrip chips={t.raw("trustChips") as string[]} />

      {/* 2. How It Works */}
      <section
        id="comment-ca-marche"
        className="bg-ra-parchment py-20 sm:py-28"
        style={{ borderTop: "0.5px solid rgba(196,160,80,0.15)" }}
      >
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <h2
            className="text-section font-medium tracking-tight text-ra-forest"
            style={{ fontFamily: "var(--font-playfair), Georgia, serif" }}
          >
            {t("howTitle")}
          </h2>
          <p className="mt-3 max-w-md text-base leading-relaxed text-slate-600">
            {t("howSub")}
          </p>
          <HowItWorksCards steps={how} />
        </div>
      </section>

      {/* 2b. Shamir key — concrete 2-of-3 mechanism, notaire as legal guarantor */}
      <ShamirKeySection />

      {/* 2c. Audience parity — Familles / Notaires toggle (default Familles) */}
      <AudienceSection locale={locale} />

      {/* 3. Couple split */}
      <section
        className="overflow-hidden grid grid-cols-1 lg:grid-cols-2"
        style={{ borderTop: "0.5px solid rgba(196,160,80,0.2)" }}
      >
        <div
          className="flex flex-col justify-center px-8 py-16 sm:px-12 sm:py-20"
          style={{ background: "#0f1a0a" }}
        >
          <p className="mb-3 text-xs font-bold uppercase tracking-widest" style={{ color: "rgba(196,160,80,0.55)", letterSpacing: "0.08em" }}>
            {t("coupleEyebrow")}
          </p>
          <h2
            className="text-display font-semibold tracking-tight text-ra-ivory"
            style={{ fontFamily: "var(--font-playfair), Georgia, serif", lineHeight: "1.1" }}
          >
            {t("coupleHeading")}
          </h2>
          <p className="mt-4 max-w-sm text-sm leading-relaxed" style={{ color: "rgba(232,217,176,0.5)" }}>
            {t("coupleBody")}
          </p>
          <a href={`${APP_URL}/commencer`}
            className="mt-8 rounded bg-ra-ivory px-5 py-3 text-sm font-bold text-ra-forest tracking-tight transition-[transform,opacity] duration-100 hover:opacity-90 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ra-amber focus-visible:ring-offset-2 focus-visible:ring-offset-[#0f1a0a]"
            style={{ width: "fit-content" }}
          >
            {t("coupleCta")}
          </a>
        </div>
        <div
          className="relative flex min-h-96 items-center justify-center lg:min-h-0 overflow-hidden"
          style={{ background: "var(--ra-parchment)" }}
        >
          <Image
            src="/images/couple-notaire.jpg"
            alt="Un couple prépare sa transmission chez le notaire"
            fill
            className="object-cover"
            style={{ objectPosition: "center 70%", opacity: 0.65 }}
            sizes="(max-width: 1024px) 100vw, 50vw"
          />
          <div className="relative z-10 w-52 p-5 rounded-xl mt-8" style={{ background: "var(--ra-forest)", border: "0.5px solid rgba(196,160,80,0.2)" }}>
            <div className="mb-3.5 flex items-center gap-2.5">
              <div className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full text-xs font-bold text-ra-forest" style={{ background: "#c4a050" }}>
                SB
              </div>
              <div>
                <p className="text-xs font-semibold text-ra-ivory">Sophie &amp; Bruno Bertin</p>
                <p className="text-xs" style={{ color: "rgba(232,217,176,0.4)" }}>{t("coupleCardSub")}</p>
              </div>
            </div>
            <div className="mb-2 h-px" style={{ background: "rgba(196,160,80,0.15)" }} />
            {(t.raw("coupleCardRows") as { k: string; v: string; status: boolean }[]).map(({ k, v, status }, i, arr) => (
              <div
                key={k}
                className="flex items-center justify-between py-1.5 text-xs"
                style={{ borderBottom: i < arr.length - 1 ? "0.5px solid rgba(196,160,80,0.1)" : "none" }}
              >
                <span style={{ color: "rgba(232,217,176,0.35)" }}>{k}</span>
                {status
                  ? <span className="rounded px-1.5 py-0.5 text-[10px] font-bold" style={{ background: "rgba(196,160,80,0.15)", color: "#c4a050", letterSpacing: "0.3px" }}>{v}</span>
                  : <span className="font-semibold text-ra-ivory">{v}</span>
                }
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 3b. Beneficiary-led entry — speak to the adult child organizing for a parent */}
      <BeneficiarySection locale={locale} />

      {/* 4. Timeline */}
      <TimelineSection />

      {/* 5. Heartbeat */}
      <HeartbeatSection />

      {/* 6. Trust */}
      <TrustSection />

      {/* 7. Pricing */}
      <section
        className="bg-white py-20 sm:py-28"
        style={{ borderTop: "0.5px solid rgba(196,160,80,0.15)" }}
      >
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <p className="mb-2 text-xs font-semibold uppercase tracking-widest text-slate-500">
            {t("pricingEyebrow")}
          </p>
          <h2
            className="text-section font-medium tracking-tight text-ra-forest"
            style={{ fontFamily: "var(--font-playfair), Georgia, serif" }}
          >
            {t("pricingTitle")}
          </h2>
          <VaultCardsSection vaults={vaults} cols={2} teaser />
        </div>
      </section>

      {/* 8. FAQ */}
      <section
        className="bg-ra-parchment py-20 sm:py-28"
        style={{ borderTop: "0.5px solid rgba(196,160,80,0.15)" }}
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="mb-12 flex flex-col gap-6 sm:mb-16 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="mb-3 text-xs uppercase tracking-widest text-ra-gold-ink">
                {t("faqLabel")}
              </p>
              <h2
                className="text-section font-medium tracking-tight text-ra-forest"
                style={{ fontFamily: "var(--font-playfair), Georgia, serif" }}
              >
                {t("faqTitle")}
              </h2>
            </div>
            <div className="flex shrink-0 items-center gap-1.5 self-start rounded-sm border border-ra-forest/15 px-3 py-1.5 text-xs text-ra-forest sm:self-auto">
              <span className="text-ra-gold-ink">{faq.length}</span>
              <span className="text-ra-forest/50">questions</span>
            </div>
          </div>
          <FaqAccordion items={faq} />
        </div>
      </section>

      {/* 9. Conversion close */}
      <section
        className="bg-ra-forest py-14 sm:py-16"
        style={{ borderTop: "0.5px solid rgba(196,160,80,0.2)" }}
      >
        <div className="mx-auto max-w-4xl px-4 sm:px-6 text-center">
          <p
            className="text-section-sm font-medium text-ra-ivory"
            style={{ fontFamily: "var(--font-playfair), Georgia, serif" }}
          >
            {t("closeText")}{" "}
            <span style={{ color: "#c4a050" }}>{t("closeAccent")}</span>
          </p>
          <a href={`${APP_URL}/commencer`}
            className="mt-6 inline-block rounded bg-ra-amber px-6 py-3 text-sm font-bold text-ra-forest tracking-wide transition-[transform,opacity] duration-100 hover:opacity-90 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ra-amber focus-visible:ring-offset-2 focus-visible:ring-offset-ra-forest"
          >
            {t("closeCta")}
          </a>
        </div>
      </section>
    </>
  );
}
