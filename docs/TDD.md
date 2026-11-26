# TECHNICAL DESIGN DOCUMENT (TDD)
## ORBIT: Operational Rescheduling & Batch Instruction Timetabling

| Document Attribute | Detail |
| :--- | :--- |
| **Document Code** | `GL01-ORBIT-TDD-v1.0` |
| **Status** | DRAFT — Pending Approval |
| **Reference** | PRD.md (LOCKED), tech stack.md §10–§11, pseudo code.md |
| **Methodology** | Hybrid Scrum/XP (5 sprints) |

---

## 1. Design Entries

@design:FC-IS: Functional Core (domain/) must not import I/O/DB/framework; Imperative Shell (services/routes) handles I/O & transactions. All solver logic & bitmask stays in domain/.

@design:BITMASK: Time grid 660-bit BigInt. 1 tick = 5 minutes, 132 ticks/day, 660 ticks/week. Conflict O(1) via `(maskA & maskB) !== 0n`. Room buffer = durationTicks + 3 (15 minutes).

@design:PRNG: Mulberry32 with seed number; deterministic Fisher-Yates shuffle. Same input dataset + seed → identical bit-for-bit output.

@design:SKS-SPLIT: Theory ≤3 SKS 1 session; 4 SKS → 2+2 on different days; 5 SKS → 3+2; odd N≥5 → largest odd + even. Practicum not split. Sibling sessions forbidden same day (siblingId).

@design:CONFLICT-GRAPH: Static conflict graph between sessions if sharing lecturer / ≥1 student NIM / sibling. Used for MRV tie-break & forward checking.

@design:CSP: Backtracking with MRV + Degree Heuristic. Forward checking prunes neighbor domain. maxBacktracks guard → remainder goes UNASSIGNED. Empty domain guard → directly UNASSIGNED.

@design:BLACKOUT: Constant mask: Mon–Thu 12.00–13.00 (12 ticks), Fri 11.30–13.30 (24 ticks), plus GKU blackout per room.

@design:TIMEZONE: Server UTC; timestamps stored UTC; SLA cutoff 00.00 WIB = 17.00 UTC previous day. WIB conversion only in presentation.

@design:SSE-AUTH: Separate short-lived SSE token issuance endpoint (POST /api/events/sse-token). EventSource uses that token; not in query string.

@design:BIGINT-TEXT: Lecturer unavailability preference stored as decimal BigInt string in TEXT column (dosen_preferences.unavailable_mask). Parse to BigInt on load.

@design:REFRESH-TOKENS: refresh_tokens table (id, user_id FK, token_hash, expires_at, revoked_at, created_at) for revocation & rotation. Access 12 hours, refresh 3 days.

@design:MARIADB: MariaDB 13.x, InnoDB, utf8mb4_unicode_ci. Drizzle ORM mysql2 driver.

@design:IMPORT-ATOMIC: SheetJS (xlsx) reads 4 sheets. TypeBox + FK validation + class capacity vs largest room check in full memory before single ACID DB transaction.

@design:MEMORY: Benchmark Bun heap ≤512 MB in Sprint 5 before claiming NFR-05.

@design:TEST-DB: Integration test uses real MariaDB via Podman container, bun test, env DATABASE_URL. No mock.

@design:SOLVER-EDGE: Empty candidate domain from start → directly UNASSIGNED without backtrack (guard clause).

@design:THEME: Palette gold #C0A146 (primary), ink #1F1A17 (secondary), red #DA251C (tertiary). Panda tokens: orbit.gold, orbit.ink, orbit.red. WCAG AA contrast tokens for all combinations.

@design:AESTHETIC: Persona 5 (angular, diagonal slashes, mask motif, bold condensed) + Orbit Planet (deep space, starfield, orbital rings, glow). Dark mode only.

@design:ANIMATION: Many animations (page transitions, parallax starfield, orbital ring rotation, staggered card entrance, drag-drop feedback). Requires prefers-reduced-motion. Only transform/opacity.

@design:FONT: Oxanium (heading/label/numbers) + Inter (body/long Indonesian text), self-hosted.

@design:EXPORT-PDF: Template uses gold/ink/red palette + cosmic. No ITERA brand colors. NFR-10 scoped to enterprise (MVP uses Persona 5 + Orbit Planet theme).

@design:CVA: Variant-based styling using Panda CSS cva (type-safe, no string classes).

@design:SOFT-LOCK: SOFT_LOCK TTL 15 minutes on target slot & room while ticket WAITING. Expired → release lock.

@design:SLA-WORKER: Cron every minute; WAITING_PEER_CONSENT/WAITING_KAPRODI_APPROVAL tickets past 00.00 WIB H-0 → AUTO_EXPIRED + release soft lock + SSE notification.

@design:IDEMPOTENCY: Idempotency-Key SHA-256 24h TTL. Cleanup can be combined with SLA worker.

## 1.5 Traceability Design Entries (FR-SCHED)

@design:FR-SCHED-01: Master data, GKU blackout, and lecturer preference locks. Module: master.service.ts, preferences. 403 validation after GENERATING/REVIEW_KAPRODI status.

@design:FR-SCHED-02: Atomic batch import of 4-sheet xlsx. Module: import.service.ts (SheetJS + TypeBox + ACID transaction).

@design:FR-SCHED-03: Deterministic schedule generator. Module: domain/solver/* (bitmask, prng, graph, csp-solver) + solver.service.ts.

@design:FR-SCHED-04: Partial UNASSIGNED allocation + drag-drop + client-side clash sensor. Module: csp-solver (unassigned) + web clash-sensor + TimeGrid.

@design:FR-SCHED-05: Head of Study Program verification & approval flow. Module: approval.routes.ts + optimistic lock version.

@design:FR-SCHED-06: 16-week calendar, SSE, PDF/Excel export. Module: events.routes.ts, export.service.ts, web views.

@design:FR-SCHED-07: Dynamic reschedule + slot recommendation + soft lock. Module: reschedule.service.ts + routes.

@design:FR-SCHED-08: Direct equal-SKS swap + mutual consent. Module: swap.service.ts + routes.

@design:FR-SCHED-09: Expiry & SLA H-1 timeout management. Module: sla-worker.service.ts.

@design:FR-SCHED-10: Administrative emergency override BAAK. Module: override.routes.ts + audit_logs.

## 2. Ordered Implementation Plan

Each task = one file/symbol. Order follows dependencies. Per-task verification must be green before proceeding.

### Sprint 1 — Foundation & Data

**T1.1** Scaffolding monorepo
- File: `package.json`, `Taskfile.yml`, `biome.json`, `compose.yaml`, `apps/api/`, `apps/web/`
- Symbol: workspace root
- Acceptance: `bun install` succeeds; directory structure per tech stack §8.
- Verify: `bun install && bun x tsc --noEmit` (root) + `podman compose up -d mariadb`.

**T1.2** MariaDB 13.x compose service
- File: `compose.yaml`
- Symbol: service `mariadb`
- Acceptance: mariadb:13 container running, healthcheck ok, DB `orbit` created.
- Verify: `podman compose up -d mariadb && podman compose ps`.

**T1.3** Drizzle config & connection pool
- File: `apps/api/drizzle.config.ts`, `apps/api/src/db/index.ts`
- Symbol: `db` client (mysql2 pool)
- Acceptance: MariaDB connection via env DATABASE_URL; pool ready.
- Verify: `bun run apps/api/src/db/ping.ts` (small script) → "connected".

**T1.4** Master schema (rooms, courses, lecturers, students)
- File: `apps/api/src/db/schema/master.ts`
- Symbol: `rooms`, `courses`, `lecturers`, `students`
- Acceptance: tables created via drizzle-kit migrate; ON DELETE RESTRICT; utf8mb4.
- Verify: `bun x drizzle-kit push` + `mysql -e "SHOW TABLES"`.

**T1.5** Schedules schema (master_schedules, schedule_slots)
- File: `apps/api/src/db/schema/schedules.ts`
- Symbol: `masterSchedules`, `scheduleSlots`
- Acceptance: version column (optimistic lock), FK restrict.
- Verify: `bun x drizzle-kit push`.

**T1.6** Tickets schema (reschedule_tickets, swap_tickets, refresh_tokens)
- File: `apps/api/src/db/schema/tickets.ts`, `apps/api/src/db/schema/auth.ts`
- Symbol: `rescheduleTickets`, `swapTickets`, `refreshTokens`
- Acceptance: status enum string, version column, refresh_tokens table.
- Verify: `bun x drizzle-kit push`.

**T1.7** Idempotency schema
- File: `apps/api/src/db/schema/idempotency.ts`
- Symbol: `idempotencyKeys`
- Acceptance: PK key, request_hash, response_status, response_body, created_at.
- Verify: `bun x drizzle-kit push`.

**T1.8** TypeBox sheet schema (4 sheet)
- File: `apps/api/src/domain/parser/sheet-schema.ts`
- Symbol: `RoomSheetSchema`, `DosenSheetSchema`, `MatakuliahKelasSheetSchema`, `KrsMahasiswaSheetSchema`
- Acceptance: column & type validation per PRD §7; FK & capacity checked in service.
- Verify: `bun test apps/api/tests/unit/sheet-schema.test.ts`.

**T1.9** Atomic import service
- File: `apps/api/src/services/import.service.ts`
- Symbol: `importBatchAtomic(filePath)`
- Acceptance: SheetJS reads 4 sheets; full validation in memory; single transaction; total rollback if 1 defective row; error points to sheet+row+column.
- Verify: `bun test apps/api/tests/integration/atomic-import.test.ts`.

**T1.10** Import route
- File: `apps/api/src/routes/import.routes.ts`
- Symbol: `POST /api/import/batch`
- Acceptance: RBAC BAAK; multipart upload; idempotency key.
- Verify: `bun test apps/api/tests/integration/import-route.test.ts`.

### Sprint 2 — Functional Core (Solver)

**T2.1** Bitmask module
- File: `apps/api/src/domain/solver/bitmask.ts`
- Symbol: `TICKS_PER_DAY`, `TOTAL_WEEK_TICKS`, `createTimeMask`, `createRoomReservationMask`
- Acceptance: 660-bit BigInt; buffer +3 tick; O(1) operation.
- Verify: `bun test apps/api/tests/unit/bitmask.test.ts`.

**T2.2** PRNG Mulberry32
- File: `apps/api/src/domain/solver/prng.ts`
- Symbol: `DeterministicPRNG` (next, shuffle)
- Acceptance: identical output for same seed; deterministic Fisher-Yates.
- Verify: `bun test apps/api/tests/unit/prng.test.ts`.

**T2.3** Blackout mask
- File: `apps/api/src/domain/invariants/blackout.ts`
- Symbol: `buildBlackoutMask(blackoutSlots?)`
- Acceptance: Mon–Thu 12.00–13.00, Fri 11.30–13.30; plus GKU blackout.
- Verify: `bun test apps/api/tests/unit/blackout.test.ts`.

**T2.4** SKS splitter
- File: `apps/api/src/domain/invariants/sks-splitter.ts`
- Symbol: `splitCourseSessions(courses)`
- Acceptance: 4→2+2, 5→3+2, odd N≥5 → largest odd+even; practicum not split; siblingId linked.
- Verify: `bun test apps/api/tests/unit/sks-splitter.test.ts`.

**T2.5** Conflict graph
- File: `apps/api/src/domain/solver/graph.ts`
- Symbol: `buildConflictGraph(sessions, krs)`
- Acceptance: edge if sharing lecturer / ≥1 NIM / sibling.
- Verify: `bun test apps/api/tests/unit/graph.test.ts`.

**T2.6** CSP solver (backtracking + MRV + forward checking + unassigned)
- File: `apps/api/src/domain/solver/csp-solver.ts`
- Symbol: `runOrbitSolver(...)`, `solveBacktracking(...)`, `isValidPlacement(...)`
- Acceptance: 0 conflicts (room+lecturer+preference+blackout+KRS NIM+sibling same-day); maxBacktracks guard; empty domain → directly UNASSIGNED; deterministic bit-per-bit for same seed.
- Verify: `bun test apps/api/tests/unit/csp-solver.test.ts`.

**T2.7** Solver service (DB load + orchestrate + persist draft)
- File: `apps/api/src/services/solver.service.ts`
- Symbol: `generateSchedule(scheduleId, seed)`
- Acceptance: load courses/rooms/krs/blackout from DB; call runOrbitSolver; save assigned to schedule_slots; unassigned returned.
- Verify: `bun test apps/api/tests/integration/solver-service.test.ts`.

**T2.8** Solver route
- File: `apps/api/src/routes/solver.routes.ts`
- Symbol: `POST /api/solver/generate`
- Acceptance: RBAC BAAK; accept seed; status DRAFT→GENERATING→DRAFT_READY.
- Verify: `bun test apps/api/tests/integration/solver-route.test.ts`.

### Sprint 3 — Dynamic Engine (Reschedule & Swap)

**T3.1** Reschedule slot recommender
- File: `apps/api/src/services/reschedule.service.ts`
- Symbol: `recommendSlots(classId, week, duration)`
- Acceptance: bitwise OR of all class NIM + lecturer + blackout + room; result conflict-free; ≤2.0 seconds; SOFT_LOCK TTL 15 minutes.
- Verify: `bun test apps/api/tests/unit/reschedule-slots.test.ts`.

**T3.2** Reschedule route
- File: `apps/api/src/routes/reschedule.routes.ts`
- Symbol: `POST /api/reschedule/request`
- Acceptance: H-1 validation; SOFT_LOCK; RBAC DOSEN.
- Verify: `bun test apps/api/tests/integration/reschedule-route.test.ts`.

**T3.3** Direct swap state machine
- File: `apps/api/src/services/swap.service.ts`
- Symbol: `requestSwap(...)`, `peerConsent(...)`, `kaprodiApprove(...)`
- Acceptance: identical duration required; KRS & capacity cross-validation; mutual consent flow; SOFT_LOCK.
- Verify: `bun test apps/api/tests/integration/direct-swap.test.ts`.

**T3.4** Swap route
- File: `apps/api/src/routes/swap.routes.ts`
- Symbol: `POST /api/swap/request`, `POST /api/swap/peer-consent`
- Acceptance: RBAC DOSEN; status transitions.
- Verify: `bun test apps/api/tests/integration/swap-route.test.ts`.

### Sprint 4 — Frontend (SolidJS + Panda CSS)

**T4.1** Panda config & codegen
- File: `apps/web/panda.config.ts`, `apps/web/styled-system/`
- Symbol: theme tokens orbit.gold/ink/red + cva recipes
- Acceptance: `bun x panda codegen` succeeds; WCAG AA contrast tokens.
- Verify: `cd apps/web && bun x panda codegen && bun x tsc --noEmit`.

**T4.2** Clash sensor (client-side bitmask)
- File: `apps/web/src/services/clash-sensor.ts`
- Symbol: `evaluateSlot(...)`
- Acceptance: local clash validation 0 ms; AVAILABLE/CLASH_DANGER colors.
- Verify: `bun test apps/web/tests/unit/clash-sensor.test.ts`.

**T4.3** Grid calculator
- File: `apps/web/src/services/grid-calculator.ts`
- Symbol: `toGridRow(startMinute, durationMinutes)`
- Acceptance: time/duration to grid-row CSS conversion.
- Verify: `bun test apps/web/tests/unit/grid-calculator.test.ts`.

**T4.4** TimeGrid component
- File: `apps/web/src/presentation/components/calendar/TimeGrid.tsx`
- Symbol: `TimeGrid`
- Acceptance: pure CSS Grid; signal hygiene (untrack, on defer).
- Verify: `cd apps/web && bun run build`.

**T4.5** Slot recipe
- File: `apps/web/src/presentation/components/calendar/slot.recipe.ts`
- Symbol: `slotRecipe` (cva)
- Acceptance: state AVAILABLE/OCCUPIED/SOFT_LOCKED/BLACKOUT/CLASH_DANGER; min tap target 44px.
- Verify: `cd apps/web && bun x panda codegen`.

**T4.6** SSE client
- File: `apps/web/src/infrastructure/sse-client.ts`
- Symbol: `SSEClient` (auto-reconnect, exponential backoff)
- Acceptance: consume /api/events/stream with short-lived token.
- Verify: `bun test apps/web/tests/unit/sse-client.test.ts`.

**T4.7** Auth context & storage
- File: `apps/web/src/presentation/context/AuthContext.tsx`, `apps/web/src/infrastructure/storage.ts`
- Symbol: `AuthProvider`, token storage
- Acceptance: dual JWT; refresh rotation.
- Verify: `cd apps/web && bun run build`.

**T4.8** Views (Admin/Head of Study Program/Lecturer/Student)
- File: `apps/web/src/presentation/views/*.tsx`
- Symbol: `AdminView`, `KaprodiView`, `LecturerView`, `StudentView`
- Acceptance: per-role filter; 16-week calendar navigation.
- Verify: `cd apps/web && bun run build`.

### Sprint 5 — Head of Study Program, SLA, Hardening

**T5.1** Approval flow
- File: `apps/api/src/routes/approval.routes.ts`
- Symbol: `POST /api/approval/approve`, `reject`
- Acceptance: status REVIEW_KAPRODI → PUBLISHED/ DRAFT_REVISION; optimistic lock version+1; SSE notification.
- Verify: `bun test apps/api/tests/integration/approval.test.ts`.

**T5.2** SLA worker (H-1 auto-expired)
- File: `apps/api/src/services/sla-worker.service.ts`
- Symbol: `runSlaWorker()` cron every minute
- Acceptance: WAITING ticket past 00.00 WIB H-0 → AUTO_EXPIRED + release soft lock + SSE notification.
- Verify: `bun test apps/api/tests/unit/sla-worker.test.ts`.

**T5.3** Emergency override
- File: `apps/api/src/routes/override.routes.ts` (or within approval)
- Symbol: `POST /api/override/force-approve`
- Acceptance: reason ≥15 chars; real-time hard constraint validation; audit_logs EMERGENCY_OVERRIDE; SSE notification.
- Verify: `bun test apps/api/tests/integration/override.test.ts`.

**T5.4** Auth dual JWT + Argon2id
- File: `apps/api/src/routes/auth.routes.ts`
- Symbol: `POST /api/auth/login`, `refresh`
- Acceptance: Argon2id hash; access 12h/refresh 3d; refresh_tokens table.
- Verify: `bun test apps/api/tests/integration/auth.test.ts`.

**T5.5** SSE events route
- File: `apps/api/src/routes/events.routes.ts`
- Symbol: `GET /api/events/stream`, `POST /api/events/sse-token`
- Acceptance: short-lived token; broadcast schedule changes.
- Verify: `bun test apps/api/tests/integration/sse.test.ts`.

**T5.6** Export PDF/Excel
- File: `apps/api/src/services/export.service.ts`
- Symbol: `exportSchedulePdf`, `exportScheduleXlsx`
- Acceptance: PDF letterhead/identity; Excel; gold/ink/red + cosmic palette.
- Verify: `bun test apps/api/tests/integration/export.test.ts`.

**T5.7** Memory benchmark
- File: `scripts/benchmark-memory.ts`
- Symbol: `benchmarkSolverMemory()`
- Acceptance: Bun heap ≤512 MB for 300 classes.
- Verify: `bun run scripts/benchmark-memory.ts`.

**T5.8** CI gates
- File: `Taskfile.yml` (finalize)
- Symbol: typecheck, lint, test, build, docs:verify
- Acceptance: `task ci` green.
- Verify: `task ci`.

---

## 3. Execution Notes

- Each task completed one unit per execution (one file/symbol), with acceptance criteria & verification command above.
- Executor does not edit PRD/TDD.
- After each task: inspect diff, run verify, submit to judge.

---

*Status: 38 tasks complete; `task ci` EXIT 0.*

---

## 4. Addendum A — Prototype Port Design & Plan v1.2 (Option A)

Status: DRAFT — pending user approval. Source: `orbit-v1.2.zip` (`index.html` 45 lines / 60 KB, `WCAG-AUDIT.md`, `WCAG-MATRIX.md`). Sections §1–§3 unchanged.

### 4.1 Design Entries

@design:PORT-01: Landing → login → workspace without backend, mock/localStorage state, render root at `apps/web/src/index.tsx` with a single `createDemoStore()`.

@design:PORT-02: Four workspaces with nav exactly like prototype, rendered by `AppShell` (`Chrome.tsx`) with `aria-current`.

@design:PORT-03: 16-week calendar, daily/weekly/agenda mode, blackout and 7 courses in `CalendarView.tsx`.

@design:PORT-04: Lecturer/Head of Study Program/preference simulation flow (reschedule, swap, ticket, decision, notification, settings) in `sheets.tsx`.

@design:PORT-05: BAAK simulation flow (generator 297, stage/undo/redo/commit, submit, publish, import, CSV) in `demo-store.ts`.

@design:PORT-06: Panda tokens gold/ink/red/paper/muted/line/surface/green/warn/danger/info, display/body fonts, keyframes, dark mode in `panda.config.ts`.

@design:PORT-07: Skip-link, `main#main`, inert dialog + focus trap + restore, toast `aria-live`, error `role="alert"`, 44px target in `Overlay.tsx` & `Chrome.tsx`.

@design:PORT-08: SolidJS signals + Panda `css`/`cva` implementation, old presentation removed, `demo-store.test.ts` test & green gate.

@design:PORT-FEATURE: Entire port stays in feature slice `apps/web/src/prototype/` (domain, infrastructure, services, ui, components). Bootstrap `apps/web/src/index.tsx` only renders root prototype. Old presentation (`views/*.tsx`, `TimeGrid.tsx`, `slot.recipe.ts`, `AuthContext.tsx`) removed; `services/clash-sensor.ts` and `services/grid-calculator.ts` along with their tests retained.

@design:PORT-STATE: One store `createDemoStore()` containing Solid signals for `role`, `page`, `week`, `day`, `mode`, `tickets`, `allocated`, `staged`, `redo`, `committed`, `notesRead`, `job`, `review`, `published`, `pref`, `pending`. All transitions (including `handle(a)` from prototype) are pure functions in `services/demo-store.ts`; components only call store actions. No router — page change = `page` signal change, exactly like prototype.

@design:PORT-DATA: `domain/data.ts` loads `ROLES`, `SYMBOLS`, `DAYS`, `COURSES`, `INITIAL_STATE` with values identical to prototype (7 courses, seed 20261018, allocated 297, 1 initial ticket). `domain/models.ts` contains pure types without framework.

@design:PORT-TOKENS: `panda.config.ts` defines tokens `orbit.gold/ink/red`, `paper`, `muted`, `line`, `surface`, `green`, `warn`, `danger`, `info`, `display`/`body` fonts, `globalCss` for dark mode, reduced-motion, focus-visible, and print. All component styles use `css()`/`cva()` from `styled-system/css`; `@font-face` and custom keyframes only in `src/styles/fonts.css` + config.

@design:PORT-NO-IO: No `api-client`, `fetch`, `EventSource`, or DB connection in feature prototype. Motion/ambience preferences stored via `localStorage` keys `orbit-motion` and `orbit-ambient` through `infrastructure/preferences.ts`. CSV export uses `Blob` + `URL.createObjectURL` like prototype.

@design:PORT-A11Y: `AppShell` contains skip-link, `<main id="main" tabindex="-1">`, and focus manager; `Dialog` applies `inert` to `#app`, focus trap, Escape, and focus restore; `Toast` uses `role="status" aria-live="polite"`; error uses `role="alert"` + `aria-invalid`. Minimum 44px interactive target.

@design:PORT-VISUAL: Landing uses SVG `SolarArt` + deterministic starfield (`i*73.117 % 100`, `i*39.173 % 100`), angular headline `clip-path` and `slam`/`wipe`/`enter`/`revolve` animations. Dashboard `OrbitMetric` uses SVG circle with stroke-dasharray `${v/100*358} 358`.

@design:PORT-VERIFY: Each task verified with `cd apps/web && bun x panda codegen && bun x tsc --noEmit`; task state with `bun test apps/web/tests/unit/demo-store.test.ts`; final gate `bun run build` then `asep check --rigor T2` and `task ci`.

### 4.2 Ordered Implementation Plan

Each task = one file/symbol. Order follows dependencies. Verification must be green before proceeding. Executor does not edit PRD/TDD.

**T-P1** Token & global style Panda
- File: `apps/web/panda.config.ts`
- Symbol: `theme.tokens.colors`, `theme.fontTokens`, `globalCss`, `theme.keyframes`
- Acceptance: 11 colors + font display/body registered; dark mode & reduced-motion in `globalCss`; `bun x panda codegen` generates `styled-system/tokens`.
- Verify: `cd apps/web && bun x panda codegen && bun x tsc --noEmit`.

**T-P2** Prototype domain types
- File: `apps/web/src/prototype/domain/models.ts`
- Symbol: `Role`, `DemoPage`, `Course`, `Ticket`, `DemoState`, `DemoCommand`
- Acceptance: no framework/IO import; all prototype state fields represented.
- Verify: `cd apps/web && bun x tsc --noEmit`.

**T-P3** Simulation data
- File: `apps/web/src/prototype/domain/data.ts`
- Symbol: `ROLES`, `SYMBOLS`, `DAYS`, `COURSES`, `INITIAL_STATE`
- Acceptance: 4 roles + nav per PRD PORT-02; 7 courses with codes IF201/IF203/IF205/IF204/IF206/IF207/IF101; `allocated=297`; 1 initial ticket `Basis Data — RA`.
- Verify: `cd apps/web && bun x tsc --noEmit`.

**T-P4** Local preferences adapter
- File: `apps/web/src/prototype/infrastructure/preferences.ts`
- Symbol: `getPref`, `setPref`
- Acceptance: `orbit-motion`/`orbit-ambient` key pair; silently fails when `localStorage` unavailable.
- Verify: `cd apps/web && bun x tsc --noEmit`.

**T-P5** Simulation store state
- File: `apps/web/src/prototype/services/demo-store.ts`
- Symbol: `createDemoStore`, `DemoStore`
- Acceptance: transitions `home/login/demo/nav/prev/next/mode/day/course/reschedule/swap/preview/send/decision/cancel/preference/notifications/read/settings/saveSettings/export/print/csv/generator/generate/place/stage/undo/redo/saveDraft/commitDraft/submitMaster/masterReview/publish/revision/import/validateImport/importCommit/entity` per `handle(a)` prototype.
- Verify: `cd apps/web && bun x tsc --noEmit`.

**T-P6** State test
- File: `apps/web/tests/unit/demo-store.test.ts`
- Symbol: `describe("demo store")`
- Acceptance: test invalid login, reject without reason, invalid preference range, undo/redo, generator →297, stage/commit →300.
- Verify: `bun test apps/web/tests/unit/demo-store.test.ts`.

**T-P7** UI primitives
- File: `apps/web/src/prototype/ui/primitives.tsx`
- Symbol: `OrbitButton`, `Panel`, `Metric`, `ListRow`, `Pill`, `Field`, `IconButton`
- Acceptance: all use `css()`/`cva()` with Panda tokens; minimum 44px; visible focus.
- Verify: `cd apps/web && bun x panda codegen && bun x tsc --noEmit`.

**T-P7A** `data-action` action bridge
- File: `apps/web/src/prototype/services/action-bridge.ts`
- Symbol: `runAction(store, action)`
- Acceptance: parses `cmd:x:y` into `dispatch(cmd, payload)`; reads form values from DOM like prototype (`#username`, `#scope`, `#target`, `#reason`, `#from`, `#to`, `#prefday`, `#motionSetting`, `#ambientSetting`, `#unassigned`, `#placeSlot`, `#seed`); no network.
- Verify: `cd apps/web && bun x tsc --noEmit`.

**T-P8A** Header & sidebar workspace
- File: `apps/web/src/prototype/components/Chrome.tsx`
- Symbol: `Logo`, `AppShell`
- Acceptance: header/sidebar/main, `aria-current`, skip-link, motion/notification/profile buttons with `data-action` exactly like prototype; reactive via `props.store.state()` (no prop destructuring).
- Verify: `cd apps/web && bun x panda codegen && bun x tsc --noEmit`.

**T-P8B** Overlay dialog & toast
- File: `apps/web/src/prototype/components/Overlay.tsx`
- Symbol: `Dialog`, `Toast`
- Acceptance: `role="dialog" aria-modal`, title from sheet, `inert` on `#app` when open, focus to sheet & restore on close, toast `role="status" aria-live="polite"`.
- Verify: `cd apps/web && bun x panda codegen && bun x tsc --noEmit`.

**T-P8C** Global action delegation & focus
- File: `apps/web/src/prototype/components/FocusManager.tsx`
- Symbol: `FocusManager`
- Acceptance: click listener on `[data-action]` → `runAction`, input → `clearError`, Enter on `#username`, Escape closes sheet, focus trap Tab, sync motion label & `document.title`; no network.
- Verify: `cd apps/web && bun x panda codegen && bun x tsc --noEmit`.

**T-P9** Landing + cosmic art
- File: `apps/web/src/prototype/components/Landing.tsx`
- Symbol: `Landing`, `SolarArt`, `Starfield`, `RoleCards`
- Acceptance: headline, strip 0/16/04, Ecosystem & Cycle section, footer; decorative SVG `aria-hidden` + `focusable=false`.
- Verify: `cd apps/web && bun x panda codegen && bun x tsc --noEmit`.

**T-P10** Login demo
- File: `apps/web/src/prototype/components/Login.tsx`
- Symbol: `Login`
- Acceptance: `username` input + inline error; Enter triggers `demoLogin`; 4 simulated account buttons.
- Verify: `cd apps/web && bun x panda codegen && bun x tsc --noEmit`.

**T-P11** Prototype calendar
- File: `apps/web/src/prototype/components/CalendarView.tsx`
- Symbol: `CalendarView`, `gridCalendar`, `BlackoutBand`
- Acceptance: daily/weekly/agenda mode; week 1–16 control; blackout by time; event button opens detail sheet.
- Verify: `cd apps/web && bun x panda codegen && bun x tsc --noEmit`.

**T-P12** Sheet/detail collection
- File: `apps/web/src/prototype/components/sheets.tsx`
- Symbol: `SheetContent`, `CourseSheet`, `ProposalSheet`, `TicketSheet`, `SettingsSheet`, `ExportSheet`, `GeneratorSheet`, `GeneratingSheet`, `PlaceSheet`, `SaveDraftSheet`, `UnsavedSheet`, `ImportSheet`, `ValidateImportSheet`, `EntitySheet`, `NotificationSheet`, `ProfileSheet`, `MasterReviewSheet`, `HistorySheet`
- Acceptance: content and labels exactly like prototype; reason required when rejecting; generator 2,2 dtk; 4-sheet import simulation; `SheetContent` selects component based on `store.sheet()?.kind`.
- Verify: `cd apps/web && bun x panda codegen && bun x tsc --noEmit`.

**T-P13** Workspace pages
- File: `apps/web/src/prototype/components/Workspace.tsx`
- Symbol: `Workspace`, `OrbitMetric`
- Acceptance: all `page` (Home, Data, Schedule, Approval, Statistics, Preferences, Submissions, Changes, Others) rendered per role; status DRAFT_READY/UNASSIGNED_PENDING/REVIEW_KAPRODI/PUBLISHED correct.
- Verify: `cd apps/web && bun x panda codegen && bun x tsc --noEmit`.

**T-P14** Bootstrap root
- File: `apps/web/src/index.tsx`
- Symbol: `render App`
- Acceptance: landing first; no import/API call to backend; `document.title` follows page title; `SyncMotion` applies `no-motion` from `localStorage` & `matchMedia`.
- Verify: `cd apps/web && bun run build`.

**T-P14B** HTML root document
- File: `apps/web/index.html`
- Symbol: `<html lang="id">`, `<title>ORBIT — Setiap jadwal. Satu orbit.</title>`
- Acceptance: document language Indonesian (NFR-09); title per prototype; `#app` remains.
- Verify: `cd apps/web && bun run build`.

**T-P7B** Field error id fix
- File: `apps/web/src/prototype/ui/primitives.tsx`
- Symbol: `Field` — error `<p role="alert">` given `id={`${props.id}-error`}`
- Acceptance: `aria-describedby="username-error"` in Login references real element; without changing Field API.
- Verify: `cd apps/web && bun x tsc --noEmit`.

**T-P15** Remove replaced old presentation
- File: `apps/web/src/presentation/views/{AdminView,KaprodiView,LecturerView,StudentView}.tsx`, `apps/web/src/presentation/components/calendar/{TimeGrid.tsx,slot.recipe.ts}`, `apps/web/src/presentation/context/AuthContext.tsx`
- Symbol: dangling imports = 0
- Acceptance: no file imports removed modules; `clash-sensor.ts`/`grid-calculator.ts` & their tests intact.
- Verify: `cd apps/web && bun x tsc --noEmit && bun test tests/unit`.

**T-P16** Final gate
- File: `Taskfile.yml` (verify only)
- Symbol: `ci`
- Acceptance: `asep check --rigor T2` green, then `asep_accept_scoped` with exact commit; `task ci` EXIT 0.
- Verify: `asep check --rigor T2 && task ci`.

**T-P1B** Panda font token fix
- File: `apps/web/panda.config.ts`
- Symbol: `theme.tokens.fonts` (replacing `theme.fontTokens` which is not a Panda key)
- Acceptance: `bun x panda codegen` produces `fonts.display` and `fonts.body` entries in `styled-system/tokens/index.mjs`.
- Verify: `cd apps/web && bun x panda codegen && grep -c 'fonts.display' styled-system/tokens/index.mjs`.

**T-P2B** `DemoPage` fix for prototype initial state
- File: `apps/web/src/prototype/domain/models.ts`
- Symbol: `DemoPage` (add literal `'landing' | 'login'`)
- Acceptance: prototype initial state (`page='landing'`, `page='login'`) can be represented; 9 workspace pages remain.
- Verify: `cd apps/web && bun x tsc --noEmit`.

### 4.3 Notes

- No architecture decision made by executor; each task only implements design entries above.
- After each task: inspect diff → run verify → submit to judge (max 2 fix rounds).

---

## 5. Addendum B — DB Migration Design & Plan + Traceability (Policy A)

Status: DRAFT — pending user approval. Sections §1–§4 unchanged.

### 5.1 Design Entries

@design:DB-01: Schema sync via `drizzle-kit push` using `apps/api/drizzle.config.ts` (schema glob `src/db/schema/*.ts`, MariaDB `orbit`). `db:sync` task in `Taskfile.yml` makes process idempotent and rerunnable before tests.

@design:FR-SCHED-11: `notifications` table (id, recipientUserId FK, kind, resourceType, resourceId, eventId unique per recipient, payload, createdAt, readAt nullable) + `audit_logs` as single source of history. Endpoint at `notifications.routes.ts`; pure service at `notification.service.ts`. Action state comes from actual object, not readAt.

@design:FR-SCHED-12: `user_preferences` table (userId unique FK, calendarMode nullable, density, motion, ambience, version). `/api/me/preferences` endpoint self-only; server does not accept userId from client. Device reduced-motion still overrides client preference (frontend already complies).

@design:FR-SCHED-13: Policy A — second BAAK verifier, reason ≥15 chars, redacted audit. `users.authVersion` incremented on reset; `signToken` includes `ver`; `authMacro.resolveRole` becomes async and compares `ver` with DB so old access token and SSE rejected 401. Refresh tokens massively revoked.

@design:NOTIF-01: `GET /api/me/notifications?filter=unread|action`, `POST /api/me/notifications/:id/read`, `GET /api/me/history`, `GET /api/admin/audit` (BAAK only).

@design:PREF-01: `GET /api/me/preferences`, `PATCH /api/me/preferences` with TypeBox enum; default if row not yet exists.

@design:SEC-01: `POST /api/me/change-password`, `POST /api/admin/users/:id/reset-password`; audit records only actorId, verifierId, targetUserId, reason, timestamp — without password/token.

### 5.2 Ordered Implementation Plan

Each task = one file/symbol. Verification must be green before proceeding. Executor does not edit PRD/TDD.

**T-DB1** Explicit SQL migration (revision approach)
- File: `apps/api/drizzle/0002_add_missing_tables.sql`, `Taskfile.yml`
- Symbol: `db:sync`
- Acceptance: `CREATE TABLE IF NOT EXISTS` for `users`, `audit_logs`, `sse_events`, `krs_entries`, `soft_locks`, `notifications`, `user_preferences`; `ALTER TABLE users ADD COLUMN IF NOT EXISTS auth_version`; NO `TRUNCATE`/`DROP`/type change. `task db:sync` applies file via `mariadb` and idempotent. (`drizzle-kit push` approach rejected because it tries to truncate `master_schedules` blocked by FK.)
- Verify: `task db:sync && mariadb -u orbit -porbit_dev -h 127.0.0.1 -e 'SHOW TABLES' orbit`.

**T-DB2** Notification schema
- File: `apps/api/src/db/schema/notifications.ts`
- Symbol: `notifications`
- Acceptance: columns id, recipientUserId, kind, resourceType, resourceId, eventId, payload, createdAt, readAt; unique (recipientUserId,eventId).
- Verify: `cd apps/api && bun x tsc --noEmit`.

**T-DB3** User preference schema
- File: `apps/api/src/db/schema/preferences.ts`
- Symbol: `userPreferences` (additional, `user_preferences`)
- Acceptance: userId unique FK, calendarMode nullable, density, motion, ambience, version.
- Verify: `cd apps/api && bun x tsc --noEmit`.

**T-DB4** Session version on users
- File: `apps/api/src/db/schema/auth.ts`
- Symbol: `users.authVersion` (int default 0)
- Acceptance: new column without changing existing columns.
- Verify: `cd apps/api && bun x tsc --noEmit`.

**T-DB5** Apply schema & DB regression test
- File: `apps/api/drizzle/` (generated, via `task db:sync`)
- Symbol: 16 active tables
- Acceptance: `SHOW TABLES` = 16; `soft_locks`, `atomic-import`, `approval`, `events`, `preferences` tests pass.
- Verify: `task db:sync && task test`.

**T-N1** Notification & history service
- File: `apps/api/src/services/notification.service.ts`
- Symbol: `listNotifications`, `markNotificationRead`, `listHistory`, `listAudit`
- Acceptance: unread/action filter, per-user isolation, BAAK read-only audit, mark-read does not change ticket.
- Verify: `cd apps/api && bun x tsc --noEmit`.

**T-N2** Notification route
- File: `apps/api/src/routes/notifications.routes.ts`
- Symbol: `createNotificationRoutes`
- Acceptance: `GET /api/me/notifications`, `POST /api/me/notifications/:id/read`, `GET /api/me/history`, `GET /api/admin/audit`; guard per role; tag `@impl:FR-SCHED-11 @impl:NOTIF-01`.
- Verify: `cd apps/api && bun x tsc --noEmit`.

**T-N3** Notification test
- File: `apps/api/src/tests/integration/notifications-route.test.ts`
- Symbol: `describe("notification center")`
- Acceptance: account isolation, mark-read does not change ticket, audit 403 for DOSEN; tag `@test:FR-SCHED-11 @test:NOTIF-01`.
- Verify: `bun test apps/api/src/tests/integration/notifications-route.test.ts`.

**T-P1B** User preference service
- File: `apps/api/src/services/user-preferences.service.ts`
- Symbol: `getUserPreferences`, `patchUserPreferences`
- Acceptance: one row per user, default when empty, enum validation.
- Verify: `cd apps/api && bun x tsc --noEmit`.

**T-P2B** User preference route
- File: `apps/api/src/routes/me-preferences.routes.ts`
- Symbol: `createMePreferencesRoutes`
- Acceptance: `GET`/`PATCH /api/me/preferences`, self-only, TypeBox enum; tag `@impl:FR-SCHED-12 @impl:PREF-01`.
- Verify: `cd apps/api && bun x tsc --noEmit`.

**T-P3B** User preference test
- File: `apps/api/src/tests/integration/me-preferences-route.test.ts`
- Symbol: `describe("user preferences")`
- Acceptance: cross-session, user B isolation, invalid enum 400; tag `@test:FR-SCHED-12 @test:PREF-01`.
- Verify: `bun test apps/api/src/tests/integration/me-preferences-route.test.ts`.

**T-S1** Token with session version
- File: `apps/api/src/domain/auth/token.ts`
- Symbol: `AccessTokenPayload.ver`, `signToken` (ver optional), `verifyAccessToken`
- Acceptance: old token without `ver` still verified by pure helper, but middleware rejects it (T-S2).
- Verify: `cd apps/api && bun x tsc --noEmit`.

**T-S2** Version-aware auth guard
- File: `apps/api/src/routes/auth.macro.ts`
- Symbol: `resolveRole` (async), `authMacro`
- Acceptance: compare `payload.ver` with `users.authVersion`; reject 401 if different; remove existing 8 `noExplicitAny` warnings.
- Verify: `cd apps/api && bun x tsc --noEmit && cd .. && bun x biome check apps/api/src/routes/auth.macro.ts`.

**T-S3** Account security service
- File: `apps/api/src/services/security.service.ts`
- Symbol: `changePassword`, `resetPasswordByAdmin`
- Acceptance: verify current password; reset only BAAK + another BAAK verifier + reason ≥15; increment authVersion; revoke refresh tokens; redacted audit.
- Verify: `cd apps/api && bun x tsc --noEmit`.

**T-S4** Account security route
- File: `apps/api/src/routes/security.routes.ts`
- Symbol: `createSecurityRoutes`
- Acceptance: `POST /api/me/change-password`, `POST /api/admin/users/:id/reset-password`; tag `@impl:FR-SCHED-13 @impl:SEC-01`.
- Verify: `cd apps/api && bun x tsc --noEmit`.

**T-S5** Account security test
- File: `apps/api/src/tests/integration/security-route.test.ts`
- Symbol: `describe("account security")`
- Acceptance: DOSEN 403, reason <15 / verifier not BAAK 400, old token 401 after reset, audit without password/token; tag `@test:FR-SCHED-13 @test:SEC-01`.
- Verify: `bun test apps/api/src/tests/integration/security-route.test.ts`.

**T-W1** Route registration on server
- File: `apps/api/src/index.ts`
- Symbol: registration `createNotificationRoutes`, `createMePreferencesRoutes`, `createSecurityRoutes`
- Acceptance: endpoints active without changing old endpoints.
- Verify: `cd apps/api && bun x tsc --noEmit && bun run dev` smoke (or `bun test`).

**T-G1** Final gate
- File: `Taskfile.yml` (verify only)
- Symbol: `ci`, `asep check --rigor T2`
- Acceptance: `task ci` EXIT 0; `asep check --rigor T2` passed=true; `asep_accept_scoped <commit>` by trusted runner.
- Verify: `asep check --rigor T2 && task ci`.

### 5.3 Notes

- FR-SCHED-11/12/13 from `docs/PRD revisi.md` fulfilled by actual implementation above, not frontend simulation.
- Reset policy (Policy A) applies only to this addendum; does not open self-service email/SSO.
- After each task: inspect diff → verify → judge (max 2 fix rounds).

---

## 6. Addendum C — Green Gate Plan

@design:QUAL-01: Guard-clause refactor per file (no `else`, `if` depth ≤1, remove `----------` banner). File list and violation count from `asep check --rigor T2 --verbose`: `import.service.ts` 15, `swap.service.ts` 5, `csp-solver.ts` 5, `demo-store.ts` 4, `user-preferences.service.ts` 4, `sks-splitter.ts` 4, `override.routes.ts` 3, `import.routes.ts` 2, `sse-client.ts` 1, `solver.service.ts` 1, `reschedule.service.ts` 1, `auth.macro.ts` 1.

@design:TEST-01: `preferences-route.test.ts` uses future `createdAt` (`Date.now() + 60000 + i*1000`) so seeded schedule always becomes `latest`; `Taskfile.yml` runs integration test with `--parallel=1` to eliminate interleaving between files.

**Q1..Q12** — one task per file in `@design:QUAL-01` list; symbol = all functions containing violation; acceptance = identical behavior (related tests still pass), file violation = 0; verify = `bun test <related file> && cd apps/api && bun x tsc --noEmit && asep check --rigor T2 --verbose | grep '<file>'` (must be empty).

**Q13** — `apps/api/src/tests/integration/preferences-route.test.ts`; symbol `seed`; acceptance = 8/8 pass in full suite; verify `bun test`.

**Q14** — `Taskfile.yml`; symbol `test:integration`; acceptance = `bun test --parallel=1`; verify `task test`.

**Q15** — final gate; verify `asep check --rigor T2` passed=true then `asep_accept_scoped <commit>` by trusted runner.

---

## 7. Addendum D — English Translation Plan (B)

@design:I18N-01: Translate per file, one unit per file. `@req/@design/@impl/@test` tags and code identifiers preserved exactly. Generated files (`docs/api-reference/**`, `apps/web/styled-system/**`, `dist/**`) not translated. Day names in `DAYS` become `Monday..Friday` and all test assertions follow.

**I1..I28** — one task per target file: `README.md`, `SDLC.md`, `tech stack.md`, `pseudo code.md`, `docs/PRD.md`, `docs/TDD.md`, `docs/TRACEABILITY.md`, `docs/PRD revisi.md`, `docs/TDD revisi.md`, `docs/FDD.md`, and source files with Indonesian strings/comments (`apps/web/src/prototype/**`, `apps/api/src/**`, `Taskfile.yml`, related tests).
Verify each task: `grep` finds no Indonesian sentence in that file + `bun x tsc --noEmit` + related `bun test`.
Final gate: `asep check --rigor T2 && task ci`.
