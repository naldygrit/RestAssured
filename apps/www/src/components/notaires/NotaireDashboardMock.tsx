"use client";

import { useLocale } from "next-intl";
import { CheckCircleIcon, CircleIcon, FolderOpenIcon, SealCheckIcon } from "@phosphor-icons/react";

const GOLD_DEEP = "#8a6a1c";
const FOREST = "#0f1a0a";
const PANEL = "#f1ece1";
const DONE = "#5a7d3c"; // calm green for completed items, distinct from the gold accent
const PENDING = "rgba(15,26,10,0.28)";

type Item = { label: string; done: boolean };

const COPY = {
  fr: {
    dossier: "Dossier · Camille Mercier",
    notaire: "Maître Leroux, notaire · Bordeaux",
    docTitle: "Documents du bilan",
    regTitle: "Enregistrement",
    documents: [
      { label: "Pièce d'identité", done: true },
      { label: "Contrat de mariage", done: true },
      { label: "Titre de propriété", done: true },
      { label: "Relevés de comptes", done: false },
      { label: "Contrats d'assurance-vie", done: true },
      { label: "Clause bénéficiaire (assurance-vie)", done: false },
      { label: "Donations antérieures", done: false },
      { label: "Testament existant", done: true },
      { label: "Actes notariés existants", done: false },
    ] as Item[],
    registration: [
      { label: "Coffre créé", done: true },
      { label: "Notaire confirmé", done: true },
      { label: "Fragment de clé reçu", done: true },
      { label: "Bénéficiaires désignés", done: true },
      { label: "Bilan patrimonial planifié", done: false },
      { label: "Enregistrement FCDDV", done: false },
    ] as Item[],
  },
  en: {
    dossier: "File · Camille Mercier",
    notaire: "Maître Leroux, notaire · Bordeaux",
    docTitle: "Bilan documents",
    regTitle: "Registration",
    documents: [
      { label: "Identity document", done: true },
      { label: "Marriage contract", done: true },
      { label: "Property deed", done: true },
      { label: "Account statements", done: false },
      { label: "Life-insurance contracts", done: true },
      { label: "Beneficiary clause (life insurance)", done: false },
      { label: "Prior gifts", done: false },
      { label: "Existing will", done: true },
      { label: "Existing notarial acts", done: false },
    ] as Item[],
    registration: [
      { label: "Vault created", done: true },
      { label: "Notaire confirmed", done: true },
      { label: "Key shard received", done: true },
      { label: "Beneficiaries designated", done: true },
      { label: "Bilan patrimonial scheduled", done: false },
      { label: "FCDDV registration", done: false },
    ] as Item[],
  },
} as const;

function Checklist({ title, items }: { title: string; items: readonly Item[] }) {
  const done = items.filter((i) => i.done).length;
  return (
    <div className="rounded-lg p-4" style={{ background: PANEL }}>
      <div className="mb-3 flex items-baseline justify-between">
        <span
          className="text-sm font-semibold"
          style={{ fontFamily: "var(--font-playfair), Georgia, serif", color: FOREST }}
        >
          {title}
        </span>
        <span
          className="rounded-md px-2 py-0.5 text-xs font-bold"
          style={{ background: "rgba(196,160,80,0.18)", color: GOLD_DEEP }}
        >
          {done} / {items.length}
        </span>
      </div>
      <ul className="space-y-2">
        {items.map((item) => (
          <li key={item.label} className="flex items-center gap-2.5">
            {item.done ? (
              <CheckCircleIcon size={16} weight="fill" color={DONE} aria-hidden="true" className="flex-shrink-0" />
            ) : (
              <CircleIcon size={16} color={PENDING} aria-hidden="true" className="flex-shrink-0" />
            )}
            <span
              className="text-xs leading-snug"
              style={{ color: item.done ? "rgba(15,26,10,0.78)" : "rgba(15,26,10,0.5)" }}
            >
              {item.label}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

// Marketing mock — a notaire's view of a client dossier, focused on the two
// checklists they work from: the bilan documents and the registration steps.
// Production-accurate styling; static illustration, no live data.
export function NotaireDashboardMock() {
  const locale = useLocale() === "en" ? "en" : "fr";
  const c = COPY[locale];

  return (
    <div
      className="overflow-hidden rounded-xl"
      style={{ background: "#faf8f2", border: "1px solid rgba(196,160,80,0.25)" }}
    >
      {/* header */}
      <div
        className="flex items-center justify-between gap-3 px-5 py-3.5"
        style={{ borderBottom: "1px solid rgba(15,26,10,0.07)" }}
      >
        <div className="flex items-center gap-2.5">
          <FolderOpenIcon size={18} weight="fill" color={GOLD_DEEP} aria-hidden="true" />
          <span
            className="text-sm font-semibold"
            style={{ fontFamily: "var(--font-playfair), Georgia, serif", color: FOREST }}
          >
            {c.dossier}
          </span>
        </div>
        <div className="hidden items-center gap-1.5 text-xs sm:flex" style={{ color: GOLD_DEEP }}>
          <SealCheckIcon size={14} weight="fill" aria-hidden="true" />
          {c.notaire}
        </div>
      </div>

      {/* two checklists */}
      <div className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-2">
        <Checklist title={c.docTitle} items={c.documents} />
        <Checklist title={c.regTitle} items={c.registration} />
      </div>
    </div>
  );
}
