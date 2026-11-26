# TECHNICAL DESIGN DOCUMENT (TDD)
## ORBIT: Operational Rescheduling & Batch Instruction Timetabling

| Document Attribute | Detail |
| :--- | :--- |
| **Document Code** | `GL01-ORBIT-TDD-v1.1` |
| **Status** | REVISED DESIGN — for review; revision implementation not yet verified |
| **Reference** | PRD v1.1, FDD v1.0, tech stack v1.0 §10–§11 (conflict provisions superseded in §4), pseudo code.md |
| **Methodology** | Hybrid Scrum/XP (5 Sprint) |

---

## 0. Revision Contract

Maintain FC/IS architecture, 4-ring frontend, stack, and v1.0 task IDs. Section §4 reconciles all R-01–R-19 FDD; §5 is an incremental change backlog, not a repetition of all five sprints. Newly proposed endpoint, field, transaction, and method details are **PROPOSED**, not source code facts. PRD v1.1 governs business; FDD governs UX. No migration or testing is run in this document revision.

---

## 1. Design Entries

@design:FC-IS: Functional Core (domain/) forbidden to import I/O/DB/framework; Imperative Shell (services/routes) handles I/O & transactions. All solver logic deterministic & bitmask stays in domain/.

@design:BITMASK: Time grid 660-bit BigInt. 1 tick = 5 minutes, 132 ticks/day, 660 ticks/week. Conflict O(1) via `(maskA & maskB) !== 0n`. Room buffer = durationTicks + 3 (15 minutes).

@design:PRNG: Mulberry32 with number seed; deterministic Fisher-Yates shuffle. Same input dataset + seed → bit-per-bit identical output.

@design:SKS-SPLIT: Theory ≤3 credits 1 session; 4 credits → 2+2 different days; 5 credits → 3+2; odd N≥5 → largest odd + even. Practical classes not split. Sibling sessions forbidden same day (siblingId).

@design:CONFLICT-GRAPH: Static conflict graph between sessions if sharing lecturer / ≥1 student NIM / sibling. Used for MRV tie-break & forward checking.

@design:CSP: Backtracking with MRV + Degree Heuristic. Forward checking prunes neighbor domain. maxBacktracks guard → remainder goes UNASSIGNED. Empty domain guard → directly UNASSIGNED.

@design:BLACKOUT: Constant mask: Mon–Thu 12.00–13.00 (12 ticks), Fri 11.30–13.30 (24 ticks), plus GKU blackout per room.

@design:TIMEZONE: Server UTC; timestamps stored UTC; SLA cutoff 00.00 WIB = 17.00 UTC previous day. WIB conversion only in presentation.

@design:SSE-AUTH: Separate short-lived SSE token issuance endpoint (POST /api/events/sse-token). Candidate transport: fetch-stream SSE with Authorization header short-lived token; not in query string. Contract §4 R-17.

@design:BIGINT-TEXT: Lecturer unavailability preference stored as decimal BigInt string in TEXT column (dosen_preferences.unavailable_mask). Parse to BigInt on load.

@design:REFRESH-TOKENS: refresh_tokens table (id, user_id FK, token_hash, expires_at, revoked_at, created_at) for revocation & rotation. Access 12 hours, refresh 3 days.

@design:MARIADB: MariaDB 13.x, InnoDB, utf8mb4_unicode_ci. Drizzle ORM mysql2 driver.

@design:IMPORT-ATOMIC: SheetJS (xlsx) reads 4 sheets. TypeBox + FK validation + class capacity vs largest room check in full memory before single ACID DB transaction.

@design:MEMORY: Benchmark Bun heap ≤512 MB on Sprint 5 before claiming NFR-05.

@design:TEST-DB: Integration test uses real MariaDB via Podman container, bun test, env DATABASE_URL. No mock.

@design:SOLVER-EDGE: Empty candidate domain from start → directly UNASSIGNED without backtracking (guard clause).

@design:THEME: Gold #C0A146 (primary), ink #1F1A17 (secondary), red #DA251C (tertiary) palette. Panda tokens: orbit.gold, orbit.ink, orbit.red. WCAG AA contrast tokens for all combinations.

@design:AESTHETIC: Persona 5 (angular, diagonal slashes, mask motif, bold condensed) + Orbit Planet (deep space, starfield, orbital rings, glow). Dark mode only.

@design:ANIMATION: Many animations (page transitions, parallax starfield, orbital ring rotation, staggered card entrance, drag-drop feedback). prefers-reduced-motion required. Only transform/opacity.

@design:FONT: Oxanium (heading/label/numbers) + Inter (body/long Indonesian text), self-hosted.

@design:EXPORT-PDF: Template uses gold/ink/red + cosmic palette. No ITERA brand colors. NFR-10 scoped to enterprise (MVP uses Persona 5 + Orbit Planet theme).

@design:CVA: Variant-based styling using Panda CSS cva (type-safe, no string classes).

@design:SOFT-LOCK: SOFT_LOCK acquired atomically on submit; lasts throughout waiting, no 15-minute TTL. Atomic release on approve/reject/cancel/expire. See §4 R-01.

@design:SLA-WORKER: Cron every minute; WAITING_PEER_CONSENT/WAITING_KAPRODI_APPROVAL tickets reaching/exceeding 00.00 WIB H-0 cutoff → AUTO_EXPIRED + release soft lock + SSE notification.

@design:IDEMPOTENCY: Idempotency-Key SHA-256 24h TTL. Cleanup can be combined with SLA worker.

## 1.5 Traceability Design Entries (FR-SCHED)

@design:FR-SCHED-01: Master data, GKU blackout, and lecturer preference lock. Module: master.service.ts, preferences. 403 validation while locked; explicit reopen before publication per R-03.

@design:FR-SCHED-02: Atomic 4-sheet xlsx batch import. Module: import.service.ts (SheetJS + TypeBox + ACID transaction).

@design:FR-SCHED-03: Deterministic schedule generator. Module: domain/solver/* (bitmask, prng, graph, csp-solver) + solver.service.ts.

@design:FR-SCHED-04: Partial UNASSIGNED allocation + drag-drop + client-side clash sensor. Module: csp-solver (unassigned) + web clash-sensor + TimeGrid.

@design:FR-SCHED-05: Head of department verification & approval flow. Module: approval.routes.ts + optimistic lock version.

@design:FR-SCHED-06: 16-week calendar, SSE, PDF/Excel export. Module: events.routes.ts, export.service.ts, web views.

@design:FR-SCHED-07: Dynamic reschedule + slot recommendation + soft lock. Module: reschedule.service.ts + routes.

@design:FR-SCHED-08: Direct equivalent-credit swap + mutual consent. Module: swap.service.ts + routes.

@design:FR-SCHED-09: Expiration & H-1 SLA timeout management. Module: sla-worker.service.ts.

@design:FR-SCHED-10: Administrative emergency override BAAK. Module: override.routes.ts + audit_logs.

## 2. Ordered Implementation Plan

Each task = one file/symbol. Order follows dependencies. Per-task verification must be green before continuing.

### Sprint 1 — Foundation & Data

**T1.1** Scaffolding monorepo
- File: `package.json`, `Taskfile.yml`, `biome.json`, `compose.yaml`, `apps/api/`, `apps/web/`
- Symbol: workspace root
- Acceptance: `bun install` succeeds; directory structure per tech stack §8.
- Verify: `bun install && bun x tsc --noEmit` (root) + `podman compose up -d mariadb`.

**T1.2** MariaDB 13.x compose service
- File: `compose.yaml`
- Symbol: service `mariadb`
- Acceptance: container mariadb:13 running, healthcheck ok, DB `orbit` created.
- Verify: `podman compose up -d mariadb && podman compose ps`.

**T1.3** Drizzle config & connection pool
- File: `apps/api/drizzle.config.ts`, `apps/api/src/db/index.ts`
- Symbol: `db` client (mysql2 pool)
- Acceptance: connection to MariaDB via env DATABASE_URL; pool ready.
- Verify: `bun run apps/api/src/db/ping.ts` (small script) → "connected".

**T1.4** Master schema (rooms, courses, lecturers, students)
- File: `apps/api/src/db/schema/master.ts`
- Symbol: `rooms`, `courses`, `lecturers`, `students`
- Acceptance: tables created via drizzle-kit migrate; ON DELETE RESTRICT; utf8mb4.
- Verify: `bun x drizzle-kit push` + `mysql -e "SHOW TABLES"`.

**T1.5** Schedule schema (master_schedules, schedule_slots)
- File: `apps/api/src/db/schema/schedules.ts`
- Symbol: `masterSchedules`, `scheduleSlots`
- Acceptance: version column (optimistic lock), FK restrict.
- Verify: `bun x drizzle-kit push`.

**T1.6** Ticket schema (reschedule_tickets, swap_tickets, refresh_tokens)
- File: `apps/api/src/db/schema/tickets.ts`, `apps/api/src/db/schema/auth.ts`
- Symbol: `rescheduleTickets`, `swapTickets`, `refreshTokens`
- Acceptance: status enum string, version column, refresh_tokens table.
- Verify: `bun x drizzle-kit push`.

**T1.7** Idempotency schema
- File: `apps/api/src/db/schema/idempotency.ts`
- Symbol: `idempotencyKeys`
- Acceptance: PK key, request_hash, response_status, response_body, created_at.
- Verify: `bun x drizzle-kit push`.

**T1.8** TypeBox sheet schema (4 sheets)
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
- Acceptance: BAAK RBAC; multipart upload; idempotency key.
- Verify: `bun test apps/api/tests/integration/import-route.test.ts`.

### Sprint 2 — Functional Core (Solver)

**T2.1** Bitmask module
- File: `apps/api/src/domain/solver/bitmask.ts`
- Symbol: `TICKS_PER_DAY`, `TOTAL_WEEK_TICKS`, `createTimeMask`, `createRoomReservationMask`
- Acceptance: 660-bit BigInt; +3 tick buffer; O(1) operation.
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
- Acceptance: 4→2+2, 5→3+2, odd N≥5 → largest odd + even; practical classes not split; siblingId linked.
- Verify: `bun test apps/api/tests/unit/sks-splitter.test.ts`.

**T2.5** Conflict graph
- File: `apps/api/src/domain/solver/graph.ts`
- Symbol: `buildConflictGraph(sessions, krs)`
- Acceptance: edge if sharing lecturer / ≥1 NIM / sibling.
- Verify: `bun test apps/api/tests/unit/graph.test.ts`.

**T2.6** CSP solver (backtracking + MRV + forward checking + unassigned)
- File: `apps/api/src/domain/solver/csp-solver.ts`
- Symbol: `runOrbitSolver(...)`, `solveBacktracking(...)`, `isValidPlacement(...)`
- Acceptance: 0 conflicts (room+lecturer+preference+blackout+KRS NIM+sibling same-day); maxBacktracks guard; empty domain → directly UNASSIGNED; bit-per-bit deterministic for same seed.
- Verify: `bun test apps/api/tests/unit/csp-solver.test.ts`.

**T2.7** Solver service (DB load + orchestrate + persist draft)
- File: `apps/api/src/services/solver.service.ts`
- Symbol: `generateSchedule(scheduleId, seed)`
- Acceptance: load courses/rooms/krs/blackout from DB; call runOrbitSolver; save assigned to schedule_slots; unassigned returned.
- Verify: `bun test apps/api/tests/integration/solver-service.test.ts`.

**T2.8** Solver route
- File: `apps/api/src/routes/solver.routes.ts`
- Symbol: `POST /api/solver/generate`
- Acceptance: BAAK RBAC; accepts seed; status DRAFT→GENERATING→DRAFT_READY or UNASSIGNED_PENDING; job status monitorable.
- Verify: `bun test apps/api/tests/integration/solver-route.test.ts`.

### Sprint 3 — Dynamic Engine (Reschedule & Swap)

**T3.1** Reschedule slot recommender
- File: `apps/api/src/services/reschedule.service.ts`
- Symbol: `recommendSlots(classId, week, duration)`
- Acceptance: bitwise OR all class NIMs + lecturer + blackout + room; conflict-free result; ≤2.0 seconds; read-only recommendation, all affected weeks checked; lock only on submit.
- Verify: `bun test apps/api/tests/unit/reschedule-slots.test.ts`.

**T3.2** Reschedule route
- File: `apps/api/src/routes/reschedule.routes.ts`
- Symbol: `POST /api/reschedule/request`
- Acceptance: H-1 validation; SOFT_LOCK; LECTURER RBAC.
- Verify: `bun test apps/api/tests/integration/reschedule-route.test.ts`.

**T3.3** Direct swap state machine
- File: `apps/api/src/services/swap.service.ts`
- Symbol: `requestSwap(...)`, `peerConsent(...)`, `kaprodiApprove(...)`
- Acceptance: identical duration required; cross KRS & capacity validation; mutual consent flow; SOFT_LOCK.
- Verify: `bun test apps/api/tests/integration/direct-swap.test.ts`.

**T3.4** Swap route
- File: `apps/api/src/routes/swap.routes.ts`
- Symbol: `POST /api/swap/request`, `POST /api/swap/peer-consent`
- Acceptance: LECTURER RBAC; status transitions.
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
- Acceptance: local conflict validation without network round-trip; AVAILABLE/CLASH_DANGER colors.
- Verify: `bun test apps/web/tests/unit/clash-sensor.test.ts`.

**T4.3** Grid calculator
- File: `apps/web/src/services/grid-calculator.ts`
- Symbol: `toGridRow(startMinute, durationMinutes)`
- Acceptance: time/duration conversion to CSS grid row.
- Verify: `bun test apps/web/tests/unit/grid-calculator.test.ts`.

**T4.4** TimeGrid component
- File: `apps/web/src/presentation/components/calendar/TimeGrid.tsx`
- Symbol: `TimeGrid`
- Acceptance: pure CSS Grid; signal hygiene (untrack, on defer).
- Verify: `cd apps/web && bun run build`.

**T4.5** Slot recipe
- File: `apps/web/src/presentation/components/calendar/slot.recipe.ts`
- Symbol: `slotRecipe` (cva)
- Acceptance: state AVAILABLE/OCCUPIED/SOFT_LOCKED/BLACKOUT/CLASH_DANGER; min tap target 44×44 CSS px on control, not tick; status not color only.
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

**T4.8** Views (Admin/Kaprodi/Lecturer/Student)
- File: `apps/web/src/presentation/views/*.tsx`
- Symbol: `AdminView`, `KaprodiView`, `LecturerView`, `StudentView`
- Acceptance: role filter; 16-week calendar navigation.
- Verify: `cd apps/web && bun run build`.

### Sprint 5 — Head of Department, SLA, Hardening

**T5.1** Approval flow
- File: `apps/api/src/routes/approval.routes.ts`
- Symbol: `POST /api/approval/approve`, `reject`
- Acceptance: status REVIEW_KAPRODI → PUBLISHED/ DRAFT_REVISION; valid and complete gate on submit/publish; optimistic lock version+1; SSE notification.
- Verify: `bun test apps/api/tests/integration/approval.test.ts`.

**T5.2** SLA worker (H-1 auto-expired)
- File: `apps/api/src/services/sla-worker.service.ts`
- Symbol: `runSlaWorker()` cron every minute
- Acceptance: WAITING tickets reaching/exceeding 00.00 WIB H-0 cutoff → AUTO_EXPIRED + release soft lock + SSE notification.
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
- Acceptance: authorized official PDF/Excel snapshot; ORBIT MVP palette, ITERA letterhead enterprise; week/semester scope and administrative filter.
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

- Each task worked one unit per execution (one file/symbol), with acceptance criteria & verification command above.
- Executor does not edit PRD/TDD.
- After each task: inspect diff, run verify, send to judge.

---

*Historical v1.0 status: source document states 38 tasks completed and `task ci` EXIT 0. Not re-verified. All v1.1 changes and following reconciliation tasks not declared passed.*

## 4. FDD v1.0 Reconciliation Contract

All specifications below are v1.1 design targets. Additional endpoint/table names are implementation candidates (PROPOSED); match with source code before setting final name. Use existing TypeBox/shared DTO, Drizzle, RBAC, FC/IS and idempotency. Mutations involving schedule, ticket, lock, audit and notification persistence must be atomic; SSE broadcast after commit, not as persistence substitute. Event sourcing not required.

### R-01 — Lock lifecycle and concurrency (FR-SCHED-07–10)

- Use per-ticket reservation on date/room/range instance (including buffer), plus protection against competing submissions for same session. Swap protects both sessions; permanent protects all affected instances through week 16. Original schedule still applies.
- Recommendation performs no write. Submit, approval, peer consent, cancel and expiry check status/version/authorization/cutoff per transition. No 15-minute TTL; idempotency TTL 24h remains separate.
- Optimistic version alone insufficient to prevent two different tickets competing for room. PROPOSED: serialize mutation on parent schedule row (transaction row lock), re-read actual state, validate entire candidate against schedule and relevant waiting reservations, then commit. All schedule/lock mutation paths must follow same protocol. Granular optimization only after profiling. On approval, ignore own ticket lock in validation; do not ignore other ticket locks.
- Cron selects waiting at UTC cutoff (earliest start date, 00.00 WIB); conditional transition prevents race. Normal approval rejected exactly at cutoff even if cron not yet run.
- Verify: two concurrent submits to same slot, buffer conflict, permanent end-of-week, two-session swap, approval vs cancel/expiry; only valid result commits, no orphan lock.

### R-02 — Completeness and validity gate (FR-SCHED-04/05)

`expectedSessionIds` comes from curriculum snapshot and splitter. Count unique allocated sessions (not just row count); `isComplete` means every session must have exactly one allocation and no unknown sessions. `isValid` checked by all-constraints validator. Solver partial → UNASSIGNED_PENDING, complete valid → DRAFT_READY. Batch edit/revision recalculates status. Submit and publish repeat version, snapshot, completeness and validity checks in server transaction; changes during REVIEW are not silently applied. Publish only after valid review. Verify: 297/300 cannot submit or publish; duplicate session not considered complete; old version rejected.

### R-03 — Preference reopen (FR-SCHED-01)

PROPOSED: BAAK calls authorized reopen action on DRAFT_READY, UNASSIGNED_PENDING or DRAFT_REVISION. Transaction returns to DRAFT, opens preference collection, increments version and marks previous allocation invalid for submit (historical drafts may be retained if retention policy allows); regeneration required. GENERATING/REVIEW_KAPRODI cannot be directly reopened: wait for job completion or complete review via proper procedure; special abort/withdraw mechanism not yet agreed. PUBLISHED rejected. Preference edit gate checked server-side; client input may be retained when suddenly locked. Verify: authorized reopen, draft invalidated, 403 on locked/published, reopen vs submit race.

### R-04 — Ticket cancel (FR-SCHED-07/08/09)

Add `CANCELLED_BY_REQUESTER` to ticket enum and state machine. PROPOSED: `POST /api/tickets/:id/cancel` with expectedVersion and Idempotency-Key; requester ownership checked. Only waiting before cutoff; terminal cannot be cancelled. Release all locks, audit, notification to related lecturer and Head of Department if relevant in same transaction. Verify: non-requester rejected; double cancel does not duplicate effect; cancel vs approval only one winner.

### R-05 — Staged schedule editor (FR-SCHED-04)

PROPOSED: `POST /api/schedules/:id/placements/batch` accepts baseVersion and needed changes `{sessionId, roomId, dayOfWeek, startMinute}` (duration from domain). Server builds final candidate from actual snapshot and entire diff; validates final combination, not per-step commit. No partial write. Return version, status, assigned/unassigned and structured conflict report. Use one idempotency key per logical batch; identical retry uses same key, new payload new key. Frontend command history undo/redo for local before commit; conflict 409 takes latest snapshot, retains intent, requests re-review. Verify: batch with one violation rolls back; valid final candidate, duplicate ID and stale version tested.

### R-06 — Import preview / validate / commit (FR-SCHED-02)

PROPOSED: `POST /api/import/preview` (multipart) uses same parser/validator as `POST /api/import/batch`, returns counts, errors (sheet/row/column/code/message), file digest and master data version; no master data write. Commit resends file and preview version/digest, checks match, re-validates against actual data within transaction protocol, then commits atomically. No temporary upload database needed if size and flow allow re-upload. Stale preview or different file must be re-validated. Verify: invalid row → 0 write; valid preview then master change → conflict; commit succeeds atomically.

### R-07 — Solver execution status (FR-SCHED-03)

PROPOSED: `POST /api/solver/generate` starts job, returns job ID; status readable after navigation (e.g. `GET /api/solver/jobs/:id`) with queued/running/succeeded/failed status and actual stage if available, structured error, seed and snapshot version. Job status persisted minimum in database so not page-dependent. Execution does not block HTTP server; choose runtime mechanism based on profiling and event loop test. One active job per schedule; commit result only if input snapshot still valid. Failure/interruption yields recoverable status, does not leave GENERATING indefinitely; retry policy and startup recovery need review. Use status polling or existing SSE, not two parallel systems if unnecessary. No fake percentage display. Verify: navigation while running, partial success, job failure, restart, duplicate generate, stale input.

### R-08 — Guided placement and recommendation (FR-SCHED-04/07/08)

Use same pure validator function as far as shareable without I/O; server authoritative. Recommendation BAAK evaluates snapshot and local diff sent as read-only input; Lecturer only sees valid candidates and permitted data. Permanent reschedule/swap checks all effective instances (including incidental changes already applied); if incidental/permanent interaction policy ambiguous, block candidates that cannot be proven valid until policy agreed. Do not overexpose individual KRS; provide reason code and minimum data per RBAC. Verify: guided without drag, valid slot, stale result, one-week conflict.

### R-09 — Notification persistence and synchronization (FR-SCHED-06/11)

PROPOSED: `notifications` table (id, recipientUserId FK, kind, resourceType/id, createdAt, readAt nullable, eventId, minimal payload); index recipient/createdAt, unique recipient/eventId. Action state comes from actual object, not readAt. List endpoint paginated, filter unread/action, mark-read account-owned only. Use event ID and resource version for dedup/ordering; SSE per authorized user/role. On reconnect, fetch calendar snapshot and notification list, buffer events arriving during fetch then apply only newer versions; do not declare synced before snapshot verified. Missed post-commit SSE recoverable via snapshot and persistent notifications; no push guarantee while offline. Verify: offline, reconnect, duplicate/out-of-order event, read vs action, cross-account denial.

### R-10 — User preferences (FR-SCHED-12)

PROPOSED: `user_preferences` one row per user (unique FK), calendarMode nullable, density, motion, ambience, version. GET/PATCH API `/api/me/preferences` self-only; TypeBox enum and boolean, optimistic update if needed. Null mode means device adaptive default, not daily universal. `prefers-reduced-motion` always beats stored preference; no theme builder storage. Verify: different devices, defaults, invalid enum, role/user isolation.

### R-11 — Single-role auth (FR-SCHED-13)

`users.role` required non-null, one of four enums, validated schema and server. Login/refresh returns current identity/role. Do not add multi-role mapping or role switcher. Route guards are UX; RBAC and object authorization enforced on API and SSE. Check program/class/KRS scope. Verify: single role, invalid role, other role access to private route/API.

### R-12 — Administrative recovery (FR-SCHED-13)

**BLOCKED POLICY:** authorized special officer, identity verification method and temporary credential handover not yet agreed. Does not automatically grant reset to all BAAK; reset endpoint must not be enabled before RBAC/operational decision. Technical design: change-password verifies current password; administrative reset requires officer authentication, procedure-compliant verification proof, audit without password/token, Argon2id hash. Revoke refresh token and invalidate still-active access JWT (PROPOSED: server auth/session version, checked in middleware; not just revoke refresh); cut/revalidate still-live private stream. Temporary credential and force-change mechanism still candidates. Verify: unauthorized reset, old tokens/stream rejected, audit redacted. No email recovery/SSO MVP.

### R-13 — Role-scoped export (FR-SCHED-06)

API accepts pdf/xlsx format, week/semester scope and administrative allowlist filter. Server obtains account and scope itself; does not trust userId/role from client. Read-consistent transaction snapshot query on PUBLISHED schedule and effective changes; no local drafts included. Print-friendly ORBIT identity PDF for MVP, ITERA for enterprise; typed Excel rows. Include period, WIB snapshot time, scope and version if available. Verify: 16 weeks, incidental/permanent, admin filter, cross-user denied, concurrent update does not mix versions.

### R-14 — Change history, decision history and audit (FR-SCHED-05–11)

Use planned audit log as basis, do not create new event sourcing. Minimum contract: eventId, actorId, action, resourceId/type, timestamp UTC, before/after domain-relevant, reason nullable, affected scope/week, version. Authorized query projection for personal change history (effective changes only), Head of Department decision history and BAAK read-only audit. Sort by latest publication time with stable tie-break; filter per FDD. Redact personal data and credentials. Retention policy for history detail besides permanent audit still open. Verify: accurate before/after history, only relevant parties can read.

### R-15 — Decision notes (FR-SCHED-05/07/08)

Master reject/revision and Head of Department ticket reject require non-empty reason after trim; approve note optional. Do not unilaterally change request content. Max length and peer rejection reason obligation not yet decided; use schema after approved. Stored with decision/audit and displayed per access. Verify: reject without reason fails, approve without note valid.

### R-16 — Statistics and impact preview (FR-SCHED-05/07/08)

Provide aggregation DTO for same period/version as review, counts per day, per room, per lecturer, completeness, violation count, impact before/after and affected weeks. PROPOSED definition (needs review): room occupancy = room reservation minutes (including capacity-consuming buffer) in usable operating time / usable operating minutes after blackout; separate teaching minutes and buffer, denominator 0 → N/A. Teaching load = teaching session minutes (without buffer), not SKS sum as hours; affected participants = distinct NIMs from affected sessions (union for swap), meetings = number of changed instances. Report period and denominator, do not judge distribution as new hard constraint. Verify: zero blackout/buffer/denominator, distinct participant, weeks 5–16, consistent snapshot. Final definition not yet agreed.

### R-17 — SSE transport and auth (FR-SCHED-06/11/13)

Old contract states native EventSource + short-lived token not query string, but does not specify token delivery method; native EventSource does not support arbitrary Authorization header. PROPOSED: keep `POST /api/events/sse-token` endpoint, use fetch-stream SSE adapter with Authorization header, TLS, user scope, expiry and auth/session version validation. Adapter manages SSE framing, abort on logout, reconnect/backoff, token update and snapshot recovery. No token logging to log or URL. Same-origin secure HttpOnly cookie alternative may be chosen at review; do not implement both methods without need. Verify: expired/revoked token, parser chunk boundaries, reconnect, auth isolation. Method decision still candidate.

### R-18 — UI tokens, state, accessibility and CI (FDD-12–19/26–28)

- Panda cva: separate brand/surface/feedback/calendar tokens; use FDD values as candidates, test WCAG AA contrast before freeze. Do not use white-on-gold without verification. Calendar domain, interaction, operational and synchronization state orthogonal.
- CSS grid coordinate 5 minutes, visual line per hour, precise event position; 44×44 CSS px only on interactive target, not each tick height. Guided/keyboard alternative; render sessions and lines, no need for 660 interactive elements.
- One calendar core, shell, shared primitive; role-specific composition, mobile-first/container queries, adaptive panels, semantic motion and reduced-motion. Headless library and browser runner chosen after compatibility/accessibility testing. Do not introduce speculative abstractions.
- Add frontend unit suite to `task test:unit` previously API-only; browser acceptance suite for FDD AC-01–23, keyboard/touch/screen reader checks and contrast. LCP ≤2.5s, INP ≤200ms, CLS ≤0.1 and feedback ≤100ms remain CANDIDATE, not pass evidence. Record measurement conditions.

### R-19 — Routing, shared shell and session state (FDD-01–11/20–25)

PROPOSED route grouping: `/` landing, `/login`, private workspace per role, shared notification/profile/settings routes and contextual export. Redirect authenticated user per role; deep link bypasses session/authorization guard. One responsive shell with bottom bar/drawer or sidebar; FDD determines sitemap and screen composition. Session state isolated per account; week/filter and non-credential drafts persisted during session. PROPOSED store private draft in app memory for in-place reauth, restore only if same account; delete on logout/account change; no recovery promise after browser closed or full reload. Do not store password or token in draft; if cross-reload persistence needed, review threat model first. HTTP 409 distinguishes version conflict vs idempotency mismatch; timeout verify result and identical retry with same key. 401 refresh/reauth, 403 explain, SSE stale ≠ HTTP offline. No offline mutation queue. Verify: role entry, deep link, auth expiry, cross-account draft leakage, dirty navigation, state recovery.

## 5. Ordered reconciliation backlog (after baseline 5 sprint)

Following order is work package; break each package into one file/symbol task per §3 rules before execution. New test paths not confirmed and following test names are scenario targets, not claims already done. Open policy dependencies must not be considered done by executor.

| Package | Dependency | Register | Main work / acceptance |
|---|---|---|---|
| RC-01 | — | R-11, R-01, R-04, R-09, R-10, R-14 | Audit current source/schema; migrate enum, role, reservation, notification, preference and audit that truly do not exist; integration test DB/rollback. |
| RC-02 | RC-01 | R-01, R-04, R-15 | Implement ticket lifecycle transaction, cutoff, cancel, revalidation, audit; concurrency tests. |
| RC-03 | RC-01 | R-02, R-03, R-05, R-06 | Submit/publish gate, reopen, batch editor, preview import; stale version and atomic rollback tests. |
| RC-04 | RC-03 | R-07, R-08 | Solver job status, guided/recommendation validation; partial/failure/reconnect tests. |
| RC-05 | RC-01, RC-02 | R-09, R-10, R-14, R-16 | Notification, preferences, history, stats and impact queries; review stats definition before freeze; RBAC tests. |
| RC-06 | RC-01, reset policy and transport approved | R-11, R-12, R-17 | Auth/recovery/SSE auth, revocation, reconnect; if reset policy not ready, separate reset feature as blocked. |
| RC-07 | RC-02, RC-03 | R-13 | Role-scoped official snapshot export; integration tests format, scope and consistency. |
| RC-08 | RC-03–07 per feature | R-18, R-19, R-05, R-08 | Shared shell/calendar/components and entire workspace FDD; gradual implementation, guided interactions, state recovery. |
| RC-09 | RC-08 | R-01–R-19 | Frontend CI unit + browser acceptance, WCAG audit, usability/performance and security/concurrency; record actual results. |

### 5.1 Additional traceability

| Requirement | Design / register | Main acceptance |
|---|---|---|
| FR-SCHED-11 | R-09, R-14, R-17 | FDD AC-14/16/18; offline notification and RBAC history |
| FR-SCHED-12 | R-10, R-18 | FDD AC-19; cross-device preferences, reduced-motion |
| FR-SCHED-13 | R-11, R-12, R-17, R-19 | FDD AC-01/20; single role, reset, revocation |

FR-SCHED-01–10 retains traceability §1.5 and gains additional acceptance per R-01–R-19 and FDD §10. Green CI for v1.0 does not prove revision acceptance.

## 6. Document conflict, scope and open decisions

- `tech stack.md` v1.0 not changed in this PRD/TDD package: §4 SOFT_LOCK 15-minute TTL superseded by R-01; §5/§10 EventSource transport needs alignment after R-17 chosen; §5 minHeight 44px on slot and color/state must follow R-18/FDD. Additional directory structure follows actual need; no new project created.
- FDD v1.0 remains UX baseline; §11 historical register points to reconciliation need. Register mapped in this TDD, but not all ready for implementation.
- OPEN: reset authority/procedure, peer rejection reason, stats definition, draft/history retention detail, reopen during active job/review, incidental/permanent change interaction, SSE transport choice, headless library, browser test runner, contrast tokens and profiling results. Do not hide these decisions as final implementation.
- No change to main stack, core solver algorithm, academic scope or hard constraint obligation. Candidate details must not expand features outside FDD/PRD.
- v1.1 status: written specification reconciliation complete for all 19 registers; technical review, source audit, migration, test execution and empirical validation not yet done.
