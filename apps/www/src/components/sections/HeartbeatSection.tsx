"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { motion, useReducedMotion } from "motion/react";
import { FingerprintIcon, CheckIcon } from "@phosphor-icons/react";

export function HeartbeatSection() {
  const t = useTranslations("heartbeat");
  const [verified, setVerified] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const reducedMotion = useReducedMotion();

  function handleTap() {
    if (verified || verifying) return;
    setVerifying(true);
    setTimeout(() => {
      setVerifying(false);
      setVerified(true);
    }, 1200);
  }

  const statusText = verified
    ? t("statusVerified")
    : verifying
    ? t("statusVerifying")
    : t("statusPending");

  const statusMsg = verified
    ? t("msgVerified")
    : verifying
    ? t("msgVerifying")
    : t("msgPending");

  return (
    <section
      className="bg-ra-parchment py-20 sm:py-28"
      style={{ borderTop: "0.5px solid rgba(196,160,80,0.35)" }}
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <h2
          className="mb-6 text-section-sm font-medium text-ra-forest"
          style={{ fontFamily: "var(--font-playfair), Georgia, serif" }}
        >
          {t("heading")}
        </h2>

        <div className="flex items-center gap-6 sm:gap-10">
          <motion.button
            onClick={handleTap}
            aria-label={`${t("tapLine1")} ${t("tapLine2")}`}
            className="flex h-36 w-24 flex-shrink-0 flex-col items-center justify-center gap-2 rounded-2xl sm:h-44 sm:w-28 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ra-forest focus-visible:ring-offset-2"
            whileTap={{ scale: 0.97 }}
            style={{
              background: "#0f1a0a",
              border: verified ? "0.5px solid #c4a050" : "0.5px solid rgba(196,160,80,0.25)",
              transition: "border-color 0.4s ease",
            }}
            animate={
              reducedMotion
                ? { scale: 1 }
                : verifying
                ? {
                    scale: [1, 1.08, 1, 1.08, 1, 1.08, 1],
                    transition: { duration: 1.2, ease: "easeInOut" },
                  }
                : verified
                ? { scale: [1, 1.06, 1], transition: { duration: 0.4 } }
                : {
                    scale: [1, 1.04, 1],
                    transition: { duration: 2.4, ease: "easeInOut", repeat: Infinity },
                  }
            }
          >
            <FingerprintIcon size={44} weight="thin" color="#c4a050" aria-hidden="true" />
            <span className="text-center text-xs leading-tight" style={{ color: "rgba(196,160,80,0.55)" }}>
              {t("tapLine1")}
              <br />
              {t("tapLine2")}
            </span>
          </motion.button>

          <div>
            <motion.p
              key={statusText}
              className="text-base font-medium text-slate-700 sm:text-lg"
              initial={reducedMotion ? false : { opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3 }}
            >
              {statusText}
            </motion.p>
            <motion.p
              key={statusMsg}
              className="mt-1 text-sm leading-relaxed text-slate-500"
              initial={reducedMotion ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.4, delay: 0.1 }}
            >
              {statusMsg}
            </motion.p>
          </div>
        </div>

        <ul className="mt-8 flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:gap-x-8 sm:gap-y-2">
          {(t.raw("benefits") as string[]).map((b) => (
            <li key={b} className="flex items-center gap-2 text-sm text-slate-600">
              <CheckIcon size={14} weight="bold" color="#c4a050" aria-hidden="true" className="flex-shrink-0" />
              {b}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
