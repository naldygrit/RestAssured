"use client";

import { motion } from "motion/react";

/** Parent container that staggers its direct children. */
export function StaggerIn({
  children,
  className,
  staggerDelay = 0.1,
}: {
  children: React.ReactNode;
  className?: string;
  staggerDelay?: number;
}) {
  return (
    <motion.div
      initial="hidden"
      animate="show"
      variants={{
        hidden: {},
        show: { transition: { staggerChildren: staggerDelay } },
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

/** Child item used inside <StaggerIn>. */
export function StaggerItem({
  children,
  className,
  duration = 0.6,
}: {
  children: React.ReactNode;
  className?: string;
  duration?: number;
}) {
  return (
    <motion.div
      variants={{
        hidden: { opacity: 0, y: 20 },
        show: {
          opacity: 1,
          y: 0,
          transition: { type: "spring", stiffness: 60, damping: 20, duration },
        },
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}
