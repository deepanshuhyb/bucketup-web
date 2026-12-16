# bucketup-web — Architecture & Iteration Ledger

- **Role:** frontend
- **Stack:** Next.js (App Router), Tailwind CSS, Zustand, TanStack Query, PWA
- **Companion Repo:** https://github.com/deepanshuhyb/bucketup-backend
- **Current Milestone:** M5
- **Latest Iteration:** IT-009
- **Last Updated:** 2026-12-17 01:41

---

## Current Snapshot

### Architecture & Key Modules
<!-- SNAPSHOT_ARCHITECTURE_START -->
- Next.js 16 (App Router) + React 19 + Tailwind CSS v4 + shadcn/ui + Framer Motion (MotionConfig reducedMotion="user") + Plus Jakarta Sans & Fraunces typography
- Espresso-sage Dark & Light theme system (`ThemeToggle`, zero-flash SSR script, `theme-switching` snap guard) + food-app quick-commerce UI inspired by Swiggy, Blinkit, Zomato & NYT Cooking
- Direction-aware 5-step `SetupWizard` choreography, `layoutId` segmented tabs & trip pills, collapsible aisles, basket completion banner, and dark-kitchen `CookModeModal`
- M5 Capacitor 8 `ios/` & `android/` packaging (`src/lib/nativeBridge.ts`)
<!-- SNAPSHOT_ARCHITECTURE_END -->

### Active Contracts, Schemas & Endpoints
<!-- SNAPSHOT_CONTRACTS_START -->
- Consumes `GET /api/v1/regions`, `GET /api/v1/pantry-staples`, `POST /api/v1/plan/generate`, `POST /api/v1/plan/swap` via `src/lib/api.ts` & `src/hooks/usePlannerApi.ts`
<!-- SNAPSHOT_CONTRACTS_END -->

### Run, Build & Test Commands
<!-- SNAPSHOT_MODULES_START -->
- `pnpm dev` — start Next.js dev server on port 3000
- `pnpm typecheck` — TypeScript strict check
- `pnpm build` — production Next.js PWA build
- `pnpm build:mobile` — static Capacitor export (`CAPACITOR_BUILD=1`) + `npx cap sync`
- `pnpm test:e2e` — run Playwright mobile E2E suite
<!-- SNAPSHOT_MODULES_END -->

---

## Iteration Log

<!-- ITERATION_LOG_START -->
### [IT-009] 2026-12-17 01:41 · `major` · `M5` — Fix 18+ UI, validation, mobile layout, US pack unit, and persistence bugs
- **Summary:** Added Step 1 positive budget validation, Step 2 country auto-selection & compact 2-column region list, Step 3 empty search feedback, Step 4 30m default + 0-appliance/no-fridge guards, Step 5 pantry search & non-wrapping badges, Start Fresh reset, US imperial pack-label conversion (formatPackLabel), Price Edit validation, Trip 2 badge/text stack fix, StickyBudgetBar mobile wrap fix + Budget Reality Check callout, and Week 2+ cost/meal math fix.
- **Files:** `src/store/usePlannerStore.ts`, `src/lib/motion.ts`, `src/lib/units.ts`, `src/app/page.tsx`, `src/components/planner/SetupWizard.tsx`, `src/components/planner/StickyBudgetBar.tsx`, `src/components/planner/GroceryChecklist.tsx`, `src/components/planner/CookModeModal.tsx`, `tests/e2e/planner.spec.ts`
- **Cross-Repo Impact:** Paired with bucketup-backend solver fixes for rolling Week 2+ day offsets, batch swaps, and no-fridge safety.
- **Verification:** pnpm typecheck (0 errors); pnpm build (succeeded); pnpm test:e2e (1 passed in 8.0s); live browser regression checks across Wizard Steps 1-5, 30d Week 2 refresh, US imperial Grocery List & Budget Reality Check

### [IT-008] 2026-12-17 01:07 · `major` · `M5` — Add Dark/Light theme toggle and per-step food-app motion overhaul
- **Summary:** Implemented a persistent Espresso-Sage Dark/Light theme system with ThemeToggle and zero-flash layout script, directional and staggered Framer Motion choreography across all 5 SetupWizard steps, sliding layoutId segmented workspace tabs, collapsible aisle cards with basket progress, slot-tinted MealPlan cards, and CookMode step progress.
- **Files:** `src/app/globals.css`, `src/app/layout.tsx`, `src/app/providers.tsx`, `src/app/page.tsx`, `src/store/usePlannerStore.ts`, `src/lib/motion.ts`, `src/components/ThemeToggle.tsx`, `src/components/ui/badge.tsx`, `src/components/ui/dialog.tsx`, `src/components/ui/switch.tsx`, `src/components/planner/SetupWizard.tsx`, `src/components/planner/StickyBudgetBar.tsx`, `src/components/planner/GroceryChecklist.tsx`, `src/components/planner/MealPlanView.tsx`, `src/components/planner/CookModeModal.tsx`, `tests/e2e/planner.spec.ts`
- **Cross-Repo Impact:** None (frontend-only UI & theme overhaul; consumes existing bucketup-backend M5 API contracts).
- **Verification:** pnpm typecheck (0 errors); pnpm build (succeeded); pnpm test:e2e (1 passed in 7.5s covering dark toggle reload persistence, back/forward steps, Cook Mode & shuffle); mobile visual audit at 390x844 in Dark and Light modes (0 console errors, 0 horizontal overflow)

### [IT-007] 2026-12-17 00:57 · `major` · `M5` — Add seasonal UI badges, IN/US/EU EUR support, and Capacitor iOS/Android native apps
- **Summary:** Grouped setup regions into India, United States, and European Union with EUR budget presets, added In Season emerald badges across GroceryChecklist and MealPlanView passing plan_month, and packaged Capacitor 8 ios/ and android/ projects with static export config and native KeepAwake/Share bridges.
- **Files:** `capacitor.config.ts`, `next.config.ts`, `package.json`, `pnpm-lock.yaml`, `src/app/manifest.ts`, `src/app/page.tsx`, `src/lib/nativeBridge.ts`, `src/components/planner/CookModeModal.tsx`, `src/components/planner/SetupWizard.tsx`, `src/components/planner/GroceryChecklist.tsx`, `src/components/planner/MealPlanView.tsx`, `ios/`, `android/`
- **Cross-Repo Impact:** Consumes updated ts-rs bindings (GeneratePlanRequest.plan_month, TripGroceryItemDto.is_in_season, PlannedMealDto.is_seasonal_highlight) and 9 regions from bucketup-backend.
- **Verification:** pnpm typecheck (0 errors); pnpm build (succeeded); pnpm test:e2e (1 passed in 6.0s); CAPACITOR_BUILD=1 npx next build && npx cap sync (exit 0); ios_privacy_manifest_check.py (CLEAN); android_release_check.py (CLEAN, targetSdk 37, minSdk 26)

### [IT-006] 2026-12-17 00:53 · `major` · `M4` — Redesign animated food-app UI and ship M4 Cook Mode, Clear My Fridge, Run It Back & Rolling Weeks
- **Summary:** Overhauled UI with warm culinary typography (Fraunces + Plus Jakarta Sans), Framer Motion transitions, color-coded aisle cards, and slot-tinted meal cards; added Hands-Free Cook Mode (Wake Lock + inline timers), Clear My Fridge carryover picker, Run It Back 30% shuffle, and Rolling Week refresh.
- **Files:** `package.json`, `src/app/globals.css`, `src/app/layout.tsx`, `src/app/page.tsx`, `src/lib/api.ts`, `src/hooks/usePlannerApi.ts`, `src/store/usePlannerStore.ts`, `src/components/planner/CookModeModal.tsx`, `src/components/planner/StickyBudgetBar.tsx`, `src/components/planner/GroceryChecklist.tsx`, `src/components/planner/MealPlanView.tsx`, `src/components/planner/SetupWizard.tsx`, `tests/e2e/planner.spec.ts`
- **Cross-Repo Impact:** Wired to bucketup-backend /plan/run-it-back, /plan/refresh-week, and carryover_inventory.
- **Verification:** pnpm typecheck (0 errors), pnpm build (succeeded), pnpm test:e2e (1 passed in 5.5s), mobile visual check at 390x844 (0 overflow, 0 console errors)

### [IT-005] 2026-12-17 00:46 · `major` · `M3` — Add WhatsApp export, offline PWA Service Worker, PostHog funnel, Vercel config, and Playwright E2E
- **Summary:** Implemented WhatsApp markdown trip export (Copy & Share), 192/512 PNG PWA icons + Service Worker (public/sw.js), zero-PII PostHog funnel events, vercel.json PWA headers, and Playwright mobile E2E tests.
- **Files:** `public/sw.js`, `public/icons/icon-192.png`, `public/icons/icon-512.png`, `src/app/manifest.ts`, `src/app/layout.tsx`, `src/components/ServiceWorkerRegistrar.tsx`, `src/lib/exportWhatsapp.ts`, `src/lib/analytics.ts`, `src/components/planner/GroceryChecklist.tsx`, `src/components/planner/SetupWizard.tsx`, `src/app/page.tsx`, `vercel.json`, `playwright.config.ts`, `tests/e2e/planner.spec.ts`, `package.json`, `.env.example`, `.gitignore`
- **Cross-Repo Impact:** Tested end-to-end against live bucketup-backend (:8080).
- **Verification:** pnpm typecheck (0 errors), pnpm build (succeeded), pnpm test:e2e (1 passed in 2.6s)

### [IT-004] 2026-12-17 00:42 · `major` · `M2` — Build Zero-Signup Mobile-First Web MVP with shadcn/ui
- **Summary:** Replaced M1 prototype UI with a production-grade shadcn/ui mobile-first interface: 5-step Setup Wizard + Saved My Kitchen quick mode, Sticky Live Budget Bar + Budget Reality Check dialog, multi-trip aisle-grouped Grocery Checklist with inline price overrides, and Meal Plan with Lock, 1-Tap Swap, and Scaled Recipe Reader.
- **Files:** `components.json`, `package.json`, `src/app/globals.css`, `src/app/page.tsx`, `src/lib/utils.ts`, `src/lib/api.ts`, `src/hooks/usePlannerApi.ts`, `src/store/usePlannerStore.ts`, `src/components/ui/*`, `src/components/planner/SetupWizard.tsx`, `src/components/planner/StickyBudgetBar.tsx`, `src/components/planner/GroceryChecklist.tsx`, `src/components/planner/MealPlanView.tsx`
- **Cross-Repo Impact:** Wired to bucketup-backend GET /api/v1/ingredients and passes client price_overrides on generate/swap.
- **Verification:** pnpm typecheck (0 errors), pnpm build (succeeded), design-qa finish_lint.py (0 blockers, 0 high), mobile browser E2E at 390x844 (0 overflow, 0 console errors)

### [IT-003] 2026-12-17 00:35 · `major` · `M1` — Add currency/unit formatters, IndexedDB Zustand store, TanStack Query hooks, and live M1 preview
- **Summary:** Implemented minor-unit currency formatting, metric/US customary unit conversion, versioned IndexedDB Zustand store, TanStack Query API hooks, and an interactive M1 solver workbench on /.
- **Files:** `src/lib/currency.ts`, `src/lib/units.ts`, `src/store/usePlannerStore.ts`, `src/hooks/usePlannerApi.ts`, `src/app/page.tsx`
- **Cross-Repo Impact:** Wired directly to bucketup-backend POST /api/v1/plan/generate and /api/v1/plan/swap.
- **Verification:** pnpm typecheck (0 errors), pnpm build (compiled & static prerendered)

### [IT-002] 2026-12-17 00:29 · `major` · `M0` — Scaffold Next.js PWA shell, typed API client, CI, and 5 mobile wireframes
- **Summary:** Initialized Next.js 16 App Router PWA with Tailwind CSS v4, TanStack Query, PWA manifest, typed API client consuming ts-rs bindings, GitHub Actions CI, and 5 V1 mobile wireframes.
- **Files:** `package.json`, `tsconfig.json`, `next.config.ts`, `src/app/layout.tsx`, `src/app/page.tsx`, `src/app/manifest.ts`, `src/lib/api.ts`, `src/types/generated/index.ts`, `docs/wireframes/v1-mobile-wireframes.md`, `.github/workflows/ci.yml`
- **Cross-Repo Impact:** Consumes ts-rs DTOs synced from bucketup-backend/bindings/.
- **Verification:** pnpm typecheck (0 errors), pnpm build (compiled & prerendered / and /manifest.webmanifest)

### [IT-001] 2026-12-17 00:19 · `major` · `M0` — Initialize repository & iteration ledger
- **Summary:** Created `ITERATIONS.md` living architecture and iteration log for `bucketup-web`.
- **Files:** `ITERATIONS.md`, `AGENTS.md`
- **Cross-Repo Impact:** Linked companion repo: `https://github.com/deepanshuhyb/bucketup-backend`.
- **Verification:** `iteration_log.py check --repo .` (passed)
