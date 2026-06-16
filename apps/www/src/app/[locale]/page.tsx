import type { Metadata } from "next";
import { setRequestLocale, getTranslations } from "next-intl/server";
import { HeroHeadline }      from "@/components/sections/HeroHeadline";
import { HowItWorksCards }   from "@/components/sections/HowItWorksCards";
import { TimelineSection }   from "@/components/sections/TimelineSection";
import { VaultCardsSection } from "@/components/sections/VaultCardsSection";
import { HeartbeatSection }  from "@/components/sections/HeartbeatSection";
import { FaqAccordion }      from "@/components/sections/FaqAccordion";
import { FadeUp }            from "@/components/motion/FadeUp";
import { Link }              from "@/i18n/navigation";
import Image                 from "next/image";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  return locale === "en"
    ? { title: "RestAssured | Smart Legacy Vault", description: "Protect what you have built. Create your online legacy vault, anchored in the French notarial system." }
    : { title: "RestAssured | Coffre-fort testamentaire intelligent", description: "Protégez ce que vous avez construit. Créez votre coffre-fort testamentaire en ligne, ancré dans le notariat français." };
}

export default async function HomePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);

  const t = await getTranslations("home");
  const hero = await getTranslations("hero");

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const HOW_IT_WORKS = (t.raw("how") as any[]).map((s) => ({
    n: s.n as string,
    title: s.title as string,
    body: s.body as string,
    tag: s.tag as string,
    tagType: s.tagType as "sky" | "amber",
  }));

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const VAULT_TYPES = (t.raw("vaults") as any[]).map((v) => ({
    tier:        v.tier as string,
    name:        v.name as string,
    hideName:    v.hideName as boolean | undefined,
    cta:         v.cta as string | undefined,
    pricePrefix: v.pricePrefix as string | undefined,
    price:       v.price as string,
    priceSub:    v.priceSub as string | undefined,
    extra:       v.extra as string,
    addOns:      v.addOns as string[] | undefined,
    desc:        v.desc as string,
    urgent:      v.urgent as boolean,
    isMjpm:      v.isMjpm as boolean | undefined,
  }));

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const FAQ = (t.raw("faq") as any[]).map((f) => ({ q: f.q as string, a: f.a as string }));

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const SECURITY_POINTS = (t.raw("security.points") as any[]).map((p) => ({
    title: p.title as string,
    sub:   p.sub as string,
  }));

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const TIMELINE_STEPS = (t.raw("timeline.steps") as any[]).map((s) => ({
    label: s.label as string,
    title: s.title as string,
    desc:  s.desc as string,
  }));

  const HEARTBEAT = {
    title:        t("heartbeat.title"),
    touchLine1:   t("heartbeat.touchLine1"),
    touchLine2:   t("heartbeat.touchLine2"),
    touchLabel:   t("heartbeat.touchLabel"),
    pending:      t("heartbeat.pending"),
    verifying:    t("heartbeat.verifying"),
    verified:     t("heartbeat.verified"),
    pendingMsg:   t("heartbeat.pendingMsg"),
    verifyingMsg: t("heartbeat.verifyingMsg"),
    verifiedMsg:  t("heartbeat.verifiedMsg"),
  };

  return (
    <>
      {/* 1. Hero */}
      <section className="bg-ra-forest text-ra-ivory min-h-[100dvh] flex flex-col justify-center">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:px-8 w-full">
          <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-2 lg:gap-16">
            <div>
              <FadeUp>
                <p className="mb-4 flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-ra-amber">
                  <span className="inline-block h-px w-4 bg-ra-amber" aria-hidden="true" />
                  {t("eyebrow")}
                </p>
              </FadeUp>
              <HeroHeadline
                line1={hero("line1")}
                name={hero("name")}
                line3={hero("line3")}
              />
              <FadeUp delay={0.35}>
                <p
                  className="mb-6 text-lg leading-relaxed sm:text-xl"
                  style={{ fontFamily: "var(--font-cormorant), Georgia, serif", color: "rgba(232,217,176,0.75)" }}
                >
                  {t("sub")}
                </p>
                <div className="flex flex-wrap gap-3">
                  <a href="https://app.restassured.fr"
                    className="rounded bg-ra-amber px-5 py-2.5 text-sm font-bold text-ra-forest tracking-wide transition-[transform,opacity] duration-100 hover:opacity-90 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ra-amber focus-visible:ring-offset-2 focus-visible:ring-offset-ra-forest"
                  >
                    {t("cta1")}
                  </a>
                  <Link href="/coffres"
                    className="rounded border px-5 py-2.5 text-sm font-semibold transition-[transform,colors] duration-100 hover:border-ra-ivory/40 hover:text-ra-ivory active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ra-amber focus-visible:ring-offset-2 focus-visible:ring-offset-ra-forest"
                    style={{ color: "rgba(232,217,176,0.6)", borderColor: "rgba(232,217,176,0.35)" }}
                  >
                    {t("cta2")}
                  </Link>
                </div>
                <p className="mt-5 text-xs" style={{ color: "rgba(232,217,176,0.5)", letterSpacing: "0.02em" }}>
                  {t("trust")}
                </p>
              </FadeUp>
            </div>
            <div className="hidden lg:flex lg:items-center lg:justify-center">
              <svg viewBox="0 0 400 400" fill="none" className="w-full" aria-hidden="true">
                <polygon className="ra-ring ra-ring-1" points="200.0,25.0 351.6,112.5 351.6,287.5 200.0,375.0 48.4,287.5 48.4,112.5"  stroke="rgba(196,160,80,1)" strokeWidth="1"   fill="none"/>
                <polygon className="ra-ring ra-ring-2" points="200.0,60.0 321.2,130.0 321.2,270.0 200.0,340.0 78.8,270.0 78.8,130.0" stroke="rgba(196,160,80,1)" strokeWidth="1"   fill="none"/>
                <polygon className="ra-ring ra-ring-3" points="200.0,95.0 290.9,147.5 290.9,252.5 200.0,305.0 109.1,252.5 109.1,147.5" stroke="rgba(196,160,80,1)" strokeWidth="1.2" fill="none"/>
                <polygon className="ra-ring ra-ring-4" points="200.0,130.0 260.6,165.0 260.6,235.0 200.0,270.0 139.4,235.0 139.4,165.0" stroke="rgba(196,160,80,1)" strokeWidth="1.5" fill="none"/>
                <circle cx="200" cy="200" r="28" stroke="rgba(196,160,80,0.8)" strokeWidth="1.5" fill="none"/>
                <circle cx="200" cy="200" r="17" fill="rgba(196,160,80,0.1)" stroke="rgba(196,160,80,0.4)" strokeWidth="1"/>
                <circle cx="200" cy="200" r="6"  fill="#c4a050"/>
                <circle className="ra-dot ra-dot-1" cx="200.0" cy="25.0" r="4"/>
                <circle className="ra-dot ra-dot-2" cx="351.6" cy="112.5" r="4"/>
                <circle className="ra-dot ra-dot-3" cx="351.6" cy="287.5" r="4"/>
                <circle className="ra-dot ra-dot-4" cx="200.0" cy="375.0" r="4"/>
                <circle className="ra-dot ra-dot-5" cx="48.4" cy="287.5" r="4"/>
                <circle className="ra-dot ra-dot-6" cx="48.4" cy="112.5" r="4"/>
              </svg>
            </div>
          </div>
        </div>
      </section>

      {/* 2. How It Works */}
      <section
        id="comment-ca-marche"
        className="bg-ra-parchment py-20 sm:py-28"
        style={{ borderTop: "0.5px solid rgba(196,160,80,0.15)" }}
      >
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <h2
            className="text-3xl font-medium tracking-tight text-ra-forest sm:text-4xl"
            style={{ fontFamily: "var(--font-playfair), Georgia, serif" }}
          >
            {t("howTitle")}
          </h2>
          <HowItWorksCards steps={HOW_IT_WORKS} />
        </div>
      </section>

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
            {t("couple.eyebrow")}
          </p>
          <h2
            className="text-4xl font-semibold tracking-tight text-ra-ivory sm:text-5xl"
            style={{ fontFamily: "var(--font-playfair), Georgia, serif", lineHeight: "1.1" }}
          >
            {t("couple.heading")}
          </h2>
          <p className="mt-4 max-w-sm text-sm leading-relaxed" style={{ color: "rgba(232,217,176,0.5)" }}>
            {t("couple.body")}
          </p>
          <a href="https://app.restassured.fr"
            className="mt-8 rounded bg-ra-ivory px-5 py-3 text-sm font-bold text-ra-forest tracking-tight transition-[transform,opacity] duration-100 hover:opacity-90 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ra-amber focus-visible:ring-offset-2 focus-visible:ring-offset-[#0f1a0a]"
            style={{ width: "fit-content" }}
          >
            {t("couple.cta")}
          </a>
        </div>
        <div
          className="relative flex min-h-96 items-center justify-center lg:min-h-0 overflow-hidden"
          style={{ background: "var(--ra-parchment)" }}
        >
          <Image
            src="/images/couple-notaire.jpg"
            alt="Un couple signe leur coffre-fort testamentaire chez le notaire"
            fill
            className="object-cover"
            style={{ objectPosition: "center 70%", opacity: 0.65 }}
          />
          <div className="relative z-10 w-52 p-5 rounded-sm mt-8" style={{ background: "var(--ra-forest)", border: "0.5px solid rgba(196,160,80,0.2)" }}>
            <div className="mb-3.5 flex items-center gap-2.5">
              <div className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full text-xs font-bold text-ra-forest" style={{ background: "#c4a050" }}>
                SB
              </div>
              <div>
                <p className="text-xs font-semibold text-ra-ivory">Sophie &amp; Bruno Bertin</p>
                <p className="text-xs" style={{ color: "rgba(232,217,176,0.4)" }}>coffre À deux · Actif</p>
              </div>
            </div>
            <div className="mb-2 h-px" style={{ background: "rgba(196,160,80,0.15)" }} />
            {([
              { k: "Formule",       v: "À deux",     status: false },
              { k: "Notaire",       v: "Me Chabert", status: false },
              { k: "Bénéficiaires", v: "3 désignés", status: false },
              { k: "FCDDV",         v: "Enregistré", status: true  },
            ] as const).map(({ k, v, status }, i, arr) => (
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

      {/* 4. Timeline */}
      <TimelineSection
        heading={t("timeline.title")}
        hint={t("timeline.hint")}
        steps={TIMELINE_STEPS}
      />

      {/* 5. Heartbeat */}
      <HeartbeatSection s={HEARTBEAT} />

      {/* 6. Security */}
      <section
        className="bg-ra-forest py-20 sm:py-28"
        style={{ borderTop: "0.5px solid rgba(196,160,80,0.2)" }}
      >
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="grid gap-12 lg:grid-cols-2 lg:items-start">
            <div>
              <h2
                className="text-3xl font-medium text-ra-ivory sm:text-4xl"
                style={{ fontFamily: "var(--font-playfair), Georgia, serif" }}
              >
                {t("security.title")}
              </h2>
              <p
                className="mt-2 text-lg font-medium"
                style={{ fontFamily: "var(--font-playfair), Georgia, serif", color: "rgba(232,217,176,0.7)" }}
              >
                {t("security.sub")}
              </p>
              <p className="mt-5 text-sm leading-relaxed text-ra-ivory/55 max-w-sm">
                {t("security.body")}
              </p>
            </div>
            <div className="flex flex-col gap-3">
              {SECURITY_POINTS.map(({ title, sub }) => (
                <div key={title} className="rounded-sm p-4 flex items-start gap-3" style={{ background: "#131f0d", border: "0.5px solid rgba(196,160,80,0.18)" }}>
                  <div className="flex-1">
                    <p className="text-sm font-semibold text-ra-ivory">{title}</p>
                    <p className="mt-0.5 text-xs text-ra-ivory/55">{sub}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 7. Pricing */}
      <section
        className="bg-ra-parchment py-20 sm:py-28"
        style={{ borderTop: "0.5px solid rgba(196,160,80,0.15)" }}
      >
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <p className="mb-2 text-xs font-semibold uppercase tracking-widest text-ra-forest/45">
            {t("pricing.eyebrow")}
          </p>
          <h2
            className="text-3xl font-medium tracking-tight text-ra-forest sm:text-4xl"
            style={{ fontFamily: "var(--font-playfair), Georgia, serif" }}
          >
            {t("pricing.title")}
          </h2>
          <p className="mt-2 text-sm text-ra-forest/45">
            {t("pricing.link")}{" "}
            <Link href="/coffres" className="font-medium text-ra-forest hover:underline">{t("pricing.seeAll")}</Link>
          </p>
          <VaultCardsSection vaults={VAULT_TYPES} cols={2} />
        </div>
      </section>

      {/* 8. FAQ */}
      <section
        className="bg-ra-parchment py-20 sm:py-28"
        style={{ borderTop: "0.5px solid rgba(196,160,80,0.15)" }}
      >
        <div className="mx-auto max-w-3xl px-4 sm:px-6">
          <FaqAccordion items={FAQ} />
        </div>
      </section>

      {/* 9. Conversion close */}
      <section
        className="bg-ra-forest py-14 sm:py-16"
        style={{ borderTop: "0.5px solid rgba(196,160,80,0.2)" }}
      >
        <div className="mx-auto max-w-4xl px-4 sm:px-6 text-center">
          <p
            className="text-2xl font-medium text-ra-ivory sm:text-3xl"
            style={{ fontFamily: "var(--font-playfair), Georgia, serif" }}
          >
            {t("cta.heading")}{" "}
            <span style={{ color: "#c4a050" }}>{t("cta.highlight")}</span>
          </p>
          <a href="https://app.restassured.fr"
            className="mt-6 inline-block rounded bg-ra-amber px-6 py-3 text-sm font-bold text-ra-forest tracking-wide transition-[transform,opacity] duration-100 hover:opacity-90 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ra-amber focus-visible:ring-offset-2 focus-visible:ring-offset-ra-forest"
          >
            {t("cta.button")}
          </a>
        </div>
      </section>
    </>
  );
}
