"use client";

import { useRef, useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { CaretDownIcon } from "@phosphor-icons/react";

interface FaqItem {
  q: string;
  a: string;
}

export function FaqAccordion({ items }: { items: readonly FaqItem[] }) {
  const [open, setOpen] = useState<number | null>(null);

  function toggle(i: number) {
    setOpen((cur) => (cur === i ? null : i));
  }

  // Roving keyboard nav across the flattened 0…N-1 trigger sequence (WAI-ARIA
  // accordion pattern): ↑/↓ move by one (clamped), Home/End jump to the ends.
  const triggersRef = useRef<(HTMLButtonElement | null)[]>([]);
  function onTriggerKeyDown(e: React.KeyboardEvent<HTMLButtonElement>, i: number) {
    const n = items.length;
    let next: number;
    switch (e.key) {
      case "ArrowDown": next = Math.min(i + 1, n - 1); break;
      case "ArrowUp":   next = Math.max(i - 1, 0); break;
      case "Home":      next = 0; break;
      case "End":       next = n - 1; break;
      default: return;
    }
    e.preventDefault();
    triggersRef.current[next]?.focus();
  }

  const half = Math.ceil(items.length / 2);
  const columns = [items.slice(0, half), items.slice(half)];

  function row({ q, a }: FaqItem, i: number) {
    return (
      <div key={q}>
        <h3>
          <button
            ref={(el) => {
              triggersRef.current[i] = el;
            }}
            id={`faq-trigger-${i}`}
            aria-controls={`faq-panel-${i}`}
            aria-expanded={open === i}
            onClick={() => toggle(i)}
            onKeyDown={(e) => onTriggerKeyDown(e, i)}
            className="flex w-full items-center justify-between gap-4 py-5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ra-forest focus-visible:ring-offset-2 rounded-sm"
          >
            <span className="text-sm font-medium text-ra-forest">{q}</span>
            <motion.span
              className="flex-shrink-0 text-ra-gold-ink"
              animate={{ rotate: open === i ? 180 : 0 }}
              transition={{ duration: 0.2 }}
              aria-hidden="true"
            >
              <CaretDownIcon size={14} weight="bold" />
            </motion.span>
          </button>
        </h3>

        <AnimatePresence initial={false}>
          {open === i && (
            <motion.div
              key="answer"
              id={`faq-panel-${i}`}
              role="region"
              aria-labelledby={`faq-trigger-${i}`}
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.3, ease: "easeOut" }}
              style={{ overflow: "hidden" }}
            >
              <p className="pb-5 text-sm leading-relaxed text-slate-600">{a}</p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-x-12 lg:grid-cols-2 xl:gap-x-20">
      {columns.map((col, colIdx) => (
        <div
          key={colIdx}
          className="divide-y"
          style={{ borderColor: "rgba(196,160,80,0.2)" }}
        >
          {col.map((item, rowIdx) => row(item, colIdx * half + rowIdx))}
        </div>
      ))}
    </div>
  );
}
