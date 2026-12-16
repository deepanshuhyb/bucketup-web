# bucketup-web — Architecture & Iteration Ledger

- **Role:** frontend
- **Stack:** Next.js (App Router), Tailwind CSS, Zustand, TanStack Query, PWA
- **Companion Repo:** https://github.com/deepanshuhyb/bucketup-backend
- **Current Milestone:** M1
- **Latest Iteration:** IT-003
- **Last Updated:** 2026-12-17 00:35

---

## Current Snapshot

### Architecture & Key Modules
<!-- SNAPSHOT_ARCHITECTURE_START -->
- Next.js 16 (App Router) + React 19 + Tailwind CSS v4 + TanStack Query + Zustand + IndexedDB (`idb-keyval`)
- Domain formatters: `src/lib/currency.ts` (minor-unit currency) & `src/lib/units.ts` (metric/US customary)
- Persistent client store: `src/store/usePlannerStore.ts` (schemaVersion 1)
- Typed API hooks: `src/hooks/usePlannerApi.ts`
- Live M1 Solver Preview workbench in `src/app/page.tsx`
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
<!-- SNAPSHOT_MODULES_END -->

---

## Iteration Log

<!-- ITERATION_LOG_START -->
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
