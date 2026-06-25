"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";

const MINUTES_AFTER = 28;

// Deterministic thousands separator. Using toLocaleString("fr-FR") here caused a
// hydration mismatch: Node's ICU and the browser's ICU can emit different group
// separators (narrow no-break space U+202F vs others), and the mismatched text
// node aborted hydration of this client island, freezing the sliders. A fixed
// string literal renders identically on server and client.
function formatEuros(n: number): string {
  return Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, " ");
}

export function RoiCalculator() {
  const t = useTranslations("roiCalc");
  const [dossiers, setDossiers] = useState(5);
  const [hoursBefore, setHours] = useState(4.5);
  const [rate, setRate] = useState(200);

  const minutesBefore = hoursBefore * 60;
  const savedMinutes  = (minutesBefore - MINUTES_AFTER) * dossiers;
  const savedHours    = savedMinutes / 60;
  const savedEuros    = savedHours * rate;

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
      <h3 className="text-lg font-semibold text-ra-navy">{t("title")}</h3>
      <p className="mt-1 text-sm text-slate-500">{t("sub")}</p>

      <div className="mt-8 space-y-6">
        <div>
          <div className="flex justify-between text-sm">
            <label htmlFor="roi-dossiers" className="font-medium text-ra-navy">{t("dossiersLabel")}</label>
            <span className="font-semibold text-ra-navy">{dossiers}</span>
          </div>
          <input
            id="roi-dossiers"
            type="range" min={1} max={30} step={1}
            value={dossiers}
            onChange={(e) => setDossiers(Number(e.target.value))}
            className="mt-2 w-full accent-ra-sky focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ra-forest focus-visible:ring-offset-2 rounded"
          />
          <div className="flex justify-between text-xs text-slate-400">
            <span>1</span><span>30</span>
          </div>
        </div>

        <div>
          <div className="flex justify-between text-sm">
            <label htmlFor="roi-hours" className="font-medium text-ra-navy">{t("hoursLabel")}</label>
            <span className="font-semibold text-ra-navy">{hoursBefore} h</span>
          </div>
          <input
            id="roi-hours"
            type="range" min={1} max={8} step={0.5}
            value={hoursBefore}
            onChange={(e) => setHours(Number(e.target.value))}
            className="mt-2 w-full accent-ra-sky focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ra-forest focus-visible:ring-offset-2 rounded"
          />
          <div className="flex justify-between text-xs text-slate-400">
            <span>1 h</span><span>8 h</span>
          </div>
        </div>

        <div>
          <div className="flex justify-between text-sm">
            <label htmlFor="roi-rate" className="font-medium text-ra-navy">{t("rateLabel")}</label>
            <span className="font-semibold text-ra-navy">{rate} €/h</span>
          </div>
          <input
            id="roi-rate"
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

      <div className="mt-8 grid grid-cols-2 gap-4 rounded-xl bg-ra-navy p-6 text-white">
        <div>
          <p className="text-3xl font-bold text-ra-sky-ink">{savedHours.toFixed(1)} h</p>
          <p className="mt-1 text-sm text-slate-400">{t("savedHours")}</p>
        </div>
        <div>
          <p className="text-3xl font-bold text-ra-sky-ink">
            {formatEuros(savedEuros)} €
          </p>
          <p className="mt-1 text-sm text-slate-400">{t("savedValue")}</p>
        </div>
      </div>

      <p className="mt-3 text-xs text-slate-400">
        {t("calcNote", { minutes: MINUTES_AFTER, hours: hoursBefore })}
      </p>
    </div>
  );
}
