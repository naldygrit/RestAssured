import { redirect } from "next/navigation";
import Link from "next/link";

const API = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

export default async function VerifyEmailPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token } = await searchParams;

  if (!token) {
    return <VerifyResult ok={false} message="Lien invalide ou expiré." />;
  }

  let ok = false;
  let message = "";

  try {
    const res = await fetch(`${API}/api/v1/auth/verify-email/?token=${encodeURIComponent(token)}`, {
      cache: "no-store",
    });
    if (res.ok) {
      ok = true;
      message = "Adresse e-mail vérifiée. Vous pouvez maintenant vous connecter.";
    } else {
      const body = await res.json().catch(() => ({}));
      message = (body as { detail?: string }).detail ?? "Lien invalide ou expiré.";
    }
  } catch {
    message = "Impossible de joindre le serveur. Réessayez dans quelques instants.";
  }

  if (ok) {
    redirect("/connexion?verified=1");
  }

  return <VerifyResult ok={false} message={message} />;
}

function VerifyResult({ ok, message }: { ok: boolean; message: string }) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-ra-parchment px-4">
      <div
        className="w-full max-w-sm rounded-sm p-8 text-center"
        style={{ background: "#fff", border: "0.5px solid rgba(196,160,80,0.2)" }}
      >
        <p
          className="mb-2 text-xl font-medium"
          style={{ fontFamily: "var(--font-playfair), Georgia, serif", color: ok ? "#1a2410" : "#b91c1c" }}
        >
          {ok ? "Compte activé" : "Erreur de vérification"}
        </p>
        <p className="text-sm text-ra-forest/70">{message}</p>
        {!ok && (
          <Link
            href="/connexion"
            className="mt-6 inline-block rounded bg-ra-amber px-5 py-2.5 text-sm font-bold text-ra-forest"
          >
            Retour à la connexion
          </Link>
        )}
      </div>
    </div>
  );
}
