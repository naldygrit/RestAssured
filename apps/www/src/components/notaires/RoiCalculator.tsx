"use client";

import { useState } from "react";

/* -------------------------------------------------------------------------
   ROI Calculator — live, no form submit, no backend.
   Pre-seeded values from SPEC §1:
     4-6h per dossier → < 30 min = ~80 % time reduction.
   Notaire billing rate range: €100-400/h (conservative for advisory work).
   ------------------------------------------------------------------------- */

const MINUTES_AFTER = 28; // RestAssured target per SPEC §1

export function RoiCalculator() {
  const [dossiers, setDossiers]   = useState(5);
  const [hoursBefore, setHours]   = useState(4.5);
  const [rate, setRate]           = useState(200);

  const minutesBefore = hoursBefore * 60;
  const savedMinutes  = (minutesBefore - MINUTES_AFTER) * dossiers;
  const savedHours    = savedMinutes / 60;
  const savedEuros    = savedHours * rate;

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
      <h3 className="text-lg font-semibold text-ra-navy">
        Calculez votre gain de temps
      </h3>
      <p className="mt-1 text-sm text-slate-500">
        Temps de collecte de documents avant RestAssured : 4 à 6 h par dossier.
        Avec RestAssured : moins de 30 minutes.
      </p>

      <div className="mt-8 space-y-6">
        {/* Dossiers */}
        <div>
          <div className="flex justify-between text-sm">
            <label className="font-medium text-ra-navy">
              Dossiers de succession par mois
            </label>
            <span className="font-semibold text-ra-navy">{dossiers}</span>
          </div>
          <input
            type="range" min={1} max={30} step={1}
            value={dossiers}
            onChange={(e) => setDossiers(Number(e.target.value))}
            className="mt-2 w-full accent-ra-sky focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ra-forest focus-visible:ring-offset-2 rounded"
          />
          <div className="flex justify-between text-xs text-slate-400">
            <span>1</span><span>30</span>
          </div>
        </div>

        {/* Hours per dossier */}
        <div>
          <div className="flex justify-between text-sm">
            <label className="font-medium text-ra-navy">
              Heures de collecte par dossier (aujourd'hui)
            </label>
            <span className="font-semibold text-ra-navy">{hoursBefore} h</span>
          </div>
          <input
            type="range" min={1} max={8} step={0.5}
            value={hoursBefore}
            onChange={(e) => setHours(Number(e.target.value))}
            className="mt-2 w-full accent-ra-sky focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ra-forest focus-visible:ring-offset-2 rounded"
          />
          <div className="flex justify-between text-xs text-slate-400">
            <span>1 h</span><span>8 h</span>
          </div>
        </div>

        {/* Hourly rate */}
        <div>
          <div className="flex justify-between text-sm">
            <label className="font-medium text-ra-navy">
              Taux horaire de votre étude (€/h)
            </label>
            <span className="font-semibold text-ra-navy">{rate} €/h</span>
          </div>
          <input
            type="range" min={100} max={400} step={10}
            value={rate}
            onChange={(e) => setRate(Number(e.target.value))}
            className="mt-2 w-full accent-ra-sky focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ra-forest focus-visible:ring-offset-2 rounded"
          />
          <div className="flex justify-between text-xs text-slate-400">
            <span>100 €</span><span>400 €</span>
          </div>
        </div>
      </div>

      {/* Results */}
      <div className="mt-8 grid grid-cols-2 gap-4 rounded-xl bg-ra-navy p-6 text-white">
        <div>
          <p className="text-3xl font-bold text-ra-sky">
            {savedHours.toFixed(1)} h
          </p>
          <p className="mt-1 text-sm text-slate-400">économisées par mois</p>
        </div>
        <div>
          <p className="text-3xl font-bold text-ra-sky">
            {savedEuros.toLocaleString("fr-FR", { maximumFractionDigits: 0 })} €
          </p>
          <p className="mt-1 text-sm text-slate-400">de valeur temps récupérée</p>
        </div>
      </div>

      <p className="mt-3 text-xs text-slate-400">
        Calcul indicatif basé sur {MINUTES_AFTER} min de traitement par dossier avec
        RestAssured vs {hoursBefore} h aujourd'hui.
      </p>
    </div>
  );
}
