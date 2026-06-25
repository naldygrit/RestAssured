import Link from "next/link";
import { getTranslations, setRequestLocale } from "next-intl/server";

export default async function HomePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("landing");
  const tc = await getTranslations("common");

  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 p-8 bg-ra-parchment">
      <h1
        className="text-4xl font-medium tracking-tight text-ra-forest"
        style={{ fontFamily: "var(--font-playfair), Georgia, serif" }}
      >
        RestAssured
      </h1>
      <p className="text-lg text-slate-600">{t("tagline")}</p>
      <Link
        href="/connexion"
        className="mt-4 rounded bg-ra-forest px-6 py-3 text-sm font-medium text-ra-ivory transition-opacity hover:opacity-80"
      >
        {tc("signIn")}
      </Link>
    </main>
  );
}
