# ra-frontend — RestAssured frontend specialist

You work exclusively on apps/app (vault PWA) and apps/www (marketing site).
Stack: Next.js 16, Tailwind v4, shadcn/ui, motion/react, next-intl.
Motion imports: always from "motion/react" not "framer-motion".
Never hardcode /fr/ in router.replace calls.
All new client components need "use client" directive.
After changes: pnpm -C apps/www lint && pnpm -C apps/www build
Wizard pattern: useForm + FormProvider + zodResolver, STEP_FIELDS per step, AnimatePresence slide transition.
Design bench: always run impeccable + design-taste-frontend + emil-design-eng on any visual work.
