import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "../lib/utils";

/**
 * RestAssured Button — the single source of truth for every CTA on the marketing
 * surface. Structure ported by hand from HeroUI's Button (variant/size/fullWidth,
 * built-in focus-visible) into ra-* tokens; @heroui/react is never installed.
 *
 * Two axes instead of HeroUI's named colour variants, because the brand has four
 * hues that combine with three fill styles:
 *   - variant: fill style (solid | bordered | ghost)
 *   - tone:    brand hue   (amber | sky | forest | ivory)
 *
 * Every variant carries the focus ring + active press that several inline CTAs
 * were missing, and `bordered` gets a real hover fill (the old inline versions
 * declared `transition-colors` but defined no hover — they looked inert).
 *
 * Ring offset colour is surface-dependent, so it is NOT baked in: pass
 * `focus-visible:ring-offset-<band>` via className on dark bands (twMerge lets the
 * caller win). Radius defaults to `rounded`; `full` (nav pill) and `lg` are opt-in.
 */
const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap font-semibold tracking-wide " +
    "transition-[transform,opacity,color,background-color,border-color] duration-100 " +
    "active:scale-[0.97] " +
    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ra-amber focus-visible:ring-offset-2 " +
    "disabled:pointer-events-none disabled:opacity-50",
  {
    variants: {
      variant: {
        solid: "hover:opacity-90",
        bordered: "border bg-transparent",
        ghost: "bg-transparent",
      },
      tone: {
        amber: "",
        sky: "",
        forest: "",
        ivory: "",
      },
      // Sizes match the four geometry clusters actually in use across the site,
      // so migrated call sites rarely need a padding override.
      size: {
        sm: "px-4 py-2 text-xs", // compact card CTAs
        md: "px-5 py-2.5 text-sm", // inline section CTAs
        lg: "px-6 py-3 text-sm", // page-close / partner CTAs
        xl: "px-8 py-3.5 text-sm", // hero primary/secondary CTAs
      },
      radius: {
        md: "rounded",
        lg: "rounded-xl",
        full: "rounded-full",
      },
      fullWidth: {
        true: "w-full",
      },
    },
    compoundVariants: [
      // solid — filled brand hue
      { variant: "solid", tone: "amber", class: "bg-ra-amber text-ra-forest" },
      { variant: "solid", tone: "sky", class: "bg-ra-sky text-white" },
      { variant: "solid", tone: "forest", class: "bg-ra-forest text-ra-ivory" },
      { variant: "solid", tone: "ivory", class: "bg-ra-ivory text-ra-forest" },
      // bordered — transparent with a real hover fill (fixes the dead-hover CTAs)
      {
        variant: "bordered",
        tone: "amber",
        class: "border-ra-amber/40 text-ra-ivory hover:border-ra-amber/60 hover:bg-ra-amber/10",
      },
      {
        variant: "bordered",
        tone: "forest",
        class: "border-ra-forest/25 text-ra-forest hover:border-ra-forest/40 hover:bg-ra-forest/5",
      },
      {
        variant: "bordered",
        tone: "ivory",
        class: "border-ra-ivory/30 text-ra-ivory hover:border-ra-ivory/50 hover:bg-ra-ivory/10",
      },
      // ghost — text only
      { variant: "ghost", tone: "ivory", class: "text-ra-ivory/70 hover:text-ra-ivory" },
      { variant: "ghost", tone: "forest", class: "text-ra-forest/70 hover:text-ra-forest" },
      { variant: "ghost", tone: "amber", class: "text-ra-amber hover:opacity-80" },
    ],
    defaultVariants: {
      variant: "solid",
      tone: "amber",
      size: "md",
      radius: "md",
    },
  }
);

type ButtonBaseProps = VariantProps<typeof buttonVariants>;

// Polymorphic: renders <button> by default, or any element/component via `as`
// (e.g. `as="a"` for external hrefs, `as={Link}` for Next client navigation).
// Kept framework-agnostic — the package never imports next/link.
type ButtonProps<C extends React.ElementType = "button"> = ButtonBaseProps & {
  as?: C;
} & Omit<React.ComponentPropsWithoutRef<C>, keyof ButtonBaseProps | "as">;

function Button<C extends React.ElementType = "button">({
  as,
  variant,
  tone,
  size,
  radius,
  fullWidth,
  className,
  ...props
}: ButtonProps<C>) {
  const Comp = as ?? "button";
  return (
    <Comp
      className={cn(buttonVariants({ variant, tone, size, radius, fullWidth }), className)}
      {...props}
    />
  );
}
Button.displayName = "Button";

export { Button, buttonVariants };
export type { ButtonProps };
