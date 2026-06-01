import { FlagDebug } from "@/components/FlagDebug";

export default function HomePage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 p-8">
      <h1 className="text-4xl font-bold tracking-tight">RestAssured</h1>
      <p className="text-lg text-zinc-600">
        Espace coffre-fort — interface construite à partir de la Session 5.
      </p>
      <a
        href="/connexion"
        className="mt-4 rounded-full bg-zinc-900 px-6 py-3 text-sm font-medium text-white hover:bg-zinc-700 transition-colors"
      >
        Se connecter
      </a>
      <FlagDebug />
    </main>
  );
}
