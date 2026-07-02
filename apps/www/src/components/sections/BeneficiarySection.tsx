/**
 * BeneficiarySection — beneficiary-led entry (mid-page).
 *
 * Speaks to the adult child (30-50) who will be the one piecing everything
 * together at transmission, and invites them to set the vault up WITH their
 * parent now. Complements the testator-facing hero + AudienceSection.
 * Voice: calm, honest, no overclaim. Copy reconciled to the B10 register.
 */
import { APP_URL } from "@/lib/appUrl";
import { FadeUp } from "@/components/motion/FadeUp";

type Copy = {
  eyebrow: string;
  title: string;
  body: string;
  points: string[];
  cta: string;
  reassure: string;
};

const FR: Copy = {
  eyebrow: "Pour celles et ceux qui veillent",
  title: "Le jour venu, c'est vous qui devrez tout retrouver.",
  body: "Les papiers, les comptes, les dernières volontés : aujourd'hui éparpillés. Un jour, il faudra les réunir, au pire moment pour le faire. Installez le coffre avec vos parents tant qu'il est temps. Vous saurez où tout se trouve, et la transmission s'ouvrira proprement.",
  points: [
    "Ils gardent la main. Vous les accompagnez.",
    "Rien ne s'ouvre de leur vivant. Vous préparez ensemble, sans rien précipiter.",
  ],
  cta: "Organiser avec mes parents",
  reassure: "Gratuit pour vos proches. Sans engagement.",
};

const EN: Copy = {
  eyebrow: "For the ones who look out",
  title: "One day, you're the one who'll have to find it all.",
  body: "The papers, the accounts, the last wishes: scattered today. One day someone has to gather them, at the worst possible time. Set the vault up with your parents while there's time. You'll know where everything is, and the handover opens cleanly.",
  points: [
    "They stay in control. You walk them through it.",
    "Nothing opens while they're alive. You prepare it together, no rush.",
  ],
  cta: "Set it up with my parents",
  reassure: "Free for your loved ones. No commitment.",
};

const serif = { fontFamily: "var(--font-playfair), Georgia, serif" } as const;
const gold = "#c4a050";

export function BeneficiarySection({ locale }: { locale: string }) {
  const c = locale === "en" ? EN : FR;

  return (
    <section
      className="py-20 sm:py-28"
      style={{ background: "#0f1a0a", borderTop: "0.5px solid rgba(196,160,80,0.15)" }}
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <FadeUp>
          <div className="max-w-3xl">
            <p className="font-mono text-[11px] uppercase tracking-widest" style={{ color: "rgba(196,160,80,0.7)" }}>
              {c.eyebrow}
            </p>
            <h2
              className="mt-3 text-3xl font-medium leading-tight tracking-tight text-balance sm:text-4xl"
              style={{ ...serif, color: "#f2ead4" }}
            >
              {c.title}
            </h2>
            <p className="mt-5 max-w-2xl text-base leading-relaxed" style={{ color: "rgba(232,217,176,0.75)" }}>
              {c.body}
            </p>
          </div>
        </FadeUp>

        <FadeUp delay={0.08}>
          <div className="mt-9 grid gap-4 sm:grid-cols-2 sm:gap-8 lg:max-w-3xl">
            {c.points.map((p) => (
              <div
                key={p}
                className="flex gap-3 rounded-xl p-4"
                style={{ background: "rgba(196,160,80,0.06)", border: "0.5px solid rgba(196,160,80,0.16)" }}
              >
                <span aria-hidden className="mt-0.5 font-bold" style={{ color: gold }}>
                  →
                </span>
                <p className="text-sm leading-relaxed" style={{ color: "rgba(232,217,176,0.9)" }}>
                  {p}
                </p>
              </div>
            ))}
          </div>
        </FadeUp>

        <FadeUp delay={0.16}>
          <div className="mt-9 flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-5">
            <a
              href={`${APP_URL}/commencer`}
              className="inline-block w-fit rounded bg-ra-amber px-5 py-2.5 text-sm font-bold text-ra-forest transition-[transform,opacity] duration-100 hover:opacity-90 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ra-amber focus-visible:ring-offset-2 focus-visible:ring-offset-[#0f1a0a]"
            >
              {c.cta}
            </a>
            <span className="font-mono text-[11px] uppercase tracking-widest" style={{ color: "rgba(232,217,176,0.7)" }}>
              {c.reassure}
            </span>
          </div>
        </FadeUp>
      </div>
    </section>
  );
}
