import type { ReactNode } from "react";

// A clean, minimal laptop device frame (not photorealistic): thin dark bezel with
// a 16:10 screen, plus an aluminium base/deck. Children render on the screen.
export function LaptopFrame({ children }: { children: ReactNode }) {
  return (
    <div className="mx-auto w-full max-w-4xl">
      {/* Screen */}
      <div
        className="relative rounded-t-2xl p-2.5"
        style={{ background: "#0c0e0b", border: "1px solid rgba(196,160,80,0.22)", boxShadow: "0 50px 90px -35px rgba(0,0,0,0.85)" }}
      >
        <div className="absolute left-1/2 top-1 h-1 w-1 -translate-x-1/2 rounded-full" style={{ background: "rgba(196,160,80,0.35)" }} aria-hidden="true" />
        <div className="overflow-hidden rounded-lg" style={{ aspectRatio: "16 / 10" }}>
          {children}
        </div>
      </div>
      {/* Base / deck */}
      <div className="relative mx-auto" style={{ width: "112%", marginLeft: "-6%" }}>
        <div className="h-3 rounded-b-xl" style={{ background: "linear-gradient(to bottom, #cfcabf, #a29c8e)" }} />
        <div className="absolute left-1/2 top-0 h-1.5 w-28 -translate-x-1/2 rounded-b-lg" style={{ background: "rgba(0,0,0,0.16)" }} aria-hidden="true" />
      </div>
    </div>
  );
}
