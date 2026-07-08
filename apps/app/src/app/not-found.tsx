import Link from "next/link";

export default function RootNotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-6 bg-ra-parchment px-4 py-16 text-center">
      <h1
        className="text-2xl font-medium text-ra-forest"
        style={{ fontFamily: "Georgia, serif" }}
      >
        Page introuvable
      </h1>
      <p className="max-w-sm text-sm text-ra-forest/70">
        Cette page n&apos;existe pas ou plus.
      </p>
      <Link
        href="/"
        className="rounded bg-ra-forest px-5 py-2.5 text-sm font-semibold text-ra-ivory hover:opacity-90"
      >
        Retour à l&apos;accueil
      </Link>
    </main>
  );
}
