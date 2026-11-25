# TECHNICAL DESIGN DOCUMENT (TDD)
## ORBIT: Operational Rescheduling & Batch Instruction Timetabling

| Atribut Dokumen | Detail |
| :--- | :--- |
| **Kode Dokumen** | `GL01-ORBIT-TDD-v1.0` |
| **Status** | DRAFT — Menunggu Persetujuan |
| **Acuan** | PRD.md (LOCKED), tech stack.md §10–§11, pseudo code.md |
| **Metodologi** | Hybrid Scrum/XP (5 Sprint) |

---

## 1. Design Entries

@design:FC-IS: Functional Core (domain/) dilarang impor I/O/DB/framework; Imperative Shell (services/routes) menangani I/O & transaksi. Seluruh logika solver deterministik & bitmask tinggal di domain/.

@design:BITMASK: Grid waktu 660-bit BigInt. 1 tick = 5 menit, 132 tick/hari, 660 tick/minggu. Bentrok O(1) via `(maskA & maskB) !== 0n`. Buffer ruangan = durationTicks + 3 (15 menit).

@design:PRNG: Mulberry32 dengan seed number; Fisher-Yates shuffle deterministik. Input dataset + seed identik → output identik bit-per-bit.

@design:SKS-SPLIT: Teori ≤3 SKS 1 sesi; 4 SKS → 2+2 hari berbeda; 5 SKS → 3+2; ganjil N≥5 → ganjil terbesar + genap. Praktikum tidak dipecah. Sibling sessions dilarang hari sama (siblingId).

@design:CONFLICT-GRAPH: Graf konflik statis antar sesi jika berbagi dosen / ≥1 NIM mahasiswa / sibling. Dipakai untuk MRV tie-break & forward checking.

@design:CSP: Backtracking dengan MRV + Degree Heuristic. Forward checking prune domain tetangga. maxBacktracks guard → sisa masuk UNASSIGNED. Guard domain kosong → langsung UNASSIGNED.

@design:BLACKOUT: Mask konstan: Senin–Kamis 12.00–13.00 (12 tick), Jumat 11.30–13.30 (24 tick), plus blackout GKU per ruangan.

@design:TIMEZONE: Server UTC; timestamp disimpan UTC; SLA cutoff 00.00 WIB = 17.00 UTC hari sebelumnya. Konversi ke WIB hanya di presentasi.

@design:SSE-AUTH: Endpoint penerbitan short-lived SSE token terpisah (POST /api/events/sse-token). EventSource memakai token tersebut; tidak di query string.

@design:BIGINT-TEXT: Preferensi ketidaktersediaan dosen disimpan sebagai string desimal BigInt di kolom TEXT (dosen_preferences.unavailable_mask). Parse ke BigInt saat load.

@design:REFRESH-TOKENS: Tabel refresh_tokens (id, user_id FK, token_hash, expires_at, revoked_at, created_at) untuk revocation & rotasi. Access 12 jam, refresh 3 hari.

@design:MARIADB: MariaDB 13.x, InnoDB, utf8mb4_unicode_ci. Drizzle ORM mysql2 driver.

@design:IMPORT-ATOMIC: SheetJS (xlsx) baca 4 sheet. Validasi TypeBox + FK + cek kapasitas kelas vs ruangan terbesar di memori penuh sebelum transaksi DB single ACID.

@design:MEMORY: Benchmark heap Bun ≤512 MB pada Sprint 5 sebelum klaim NFR-05.

@design:TEST-DB: Integration test memakai MariaDB nyata via Podman container, bun test, env DATABASE_URL. Tanpa mock.

@design:SOLVER-EDGE: Domain kandidat kosong sejak awal → langsung UNASSIGNED tanpa backtrack (guard clause).

@design:THEME: Palet gold #C0A146 (primary), ink #1F1A17 (secondary), red #DA251C (tertiary). Token Panda: orbit.gold, orbit.ink, orbit.red. Token kontras WCAG AA untuk semua kombinasi.

@design:AESTHETIC: Persona 5 (angular, diagonal slashes, mask motif, bold condensed) + Orbit Planet (deep space, starfield, orbital rings, glow). Dark mode only.

@design:ANIMATION: Banyak animasi (transisi halaman, parallax starfield, rotasi orbital ring, staggered card entrance, drag-drop feedback). Wajib prefers-reduced-motion. Hanya transform/opacity.

@design:FONT: Oxanium (heading/label/angka) + Inter (body/teks panjang Indonesia), self-hosted.

@design:EXPORT-PDF: Template memakai palet gold/ink/red + kosmik. Tidak ada warna brand ITERA. NFR-10 di-scope ke enterprise (MVP pakai tema Persona 5 + Orbit Planet).

@design:CVA: Styling berbasis varian memakai Panda CSS cva (type-safe, tanpa string class).

@design:SOFT-LOCK: SOFT_LOCK TTL 15 menit pada slot & ruangan target saat tiket WAITING. Expired → lepas lock.

@design:SLA-WORKER: Cron setiap menit; tiket WAITING_PEER_CONSENT/WAITING_KAPRODI_APPROVAL yang melewati 00.00 WIB H-0 → AUTO_EXPIRED + lepas soft lock + notifikasi SSE.

@design:IDEMPOTENCY: Idempotency-Key SHA-256 24h TTL. Cleanup bisa digabung SLA worker.

## 1.5 Traceability Design Entries (FR-SCHED)

@design:FR-SCHED-01: Master data, blackout GKU, dan kunci preferensi dosen. Modul: master.service.ts, preferences. Validasi 403 setelah status GENERATING/REVIEW_KAPRODI.

@design:FR-SCHED-02: Impor batch atomik 4-sheet xlsx. Modul: import.service.ts (SheetJS + TypeBox + transaksi ACID).

@design:FR-SCHED-03: Generator jadwal deterministik. Modul: domain/solver/* (bitmask, prng, graph, csp-solver) + solver.service.ts.

@design:FR-SCHED-04: Alokasi parsial UNASSIGNED + drag-drop + sensor bentrok client-side. Modul: csp-solver (unassigned) + web clash-sensor + TimeGrid.

@design:FR-SCHED-05: Alur verifikasi & approval Kaprodi. Modul: approval.routes.ts + optimistic lock version.

@design:FR-SCHED-06: Kalender 16 minggu, SSE, ekspor PDF/Excel. Modul: events.routes.ts, export.service.ts, web views.

@design:FR-SCHED-07: Reschedule dinamis + rekomendasi slot + soft lock. Modul: reschedule.service.ts + routes.

@design:FR-SCHED-08: Direct swap setara SKS + mutual consent. Modul: swap.service.ts + routes.

@design:FR-SCHED-09: Manajemen kedaluwarsa & SLA timeout H-1. Modul: sla-worker.service.ts.

@design:FR-SCHED-10: Administrative emergency override BAAK. Modul: override.routes.ts + audit_logs.

## 2. Ordered Implementation Plan

Setiap task = satu file/simbol. Urutan mengikuti dependensi. Verifikasi per task wajib hijau sebelum lanjut.

### Sprint 1 — Fondasi & Data

**T1.1** Scaffolding monorepo
- File: `package.json`, `Taskfile.yml`, `biome.json`, `compose.yaml`, `apps/api/`, `apps/web/`
- Symbol: workspace root
- Acceptance: `bun install` sukses; struktur direktori sesuai tech stack §8.
- Verify: `bun install && bun x tsc --noEmit` (root) + `podman compose up -d mariadb`.

**T1.2** MariaDB 13.x compose service
- File: `compose.yaml`
- Symbol: service `mariadb`
- Acceptance: container mariadb:13 running, healthcheck ok, DB `orbit` dibuat.
- Verify: `podman compose up -d mariadb && podman compose ps`.

**T1.3** Drizzle config & connection pool
- File: `apps/api/drizzle.config.ts`, `apps/api/src/db/index.ts`
- Symbol: `db` client (mysql2 pool)
- Acceptance: koneksi ke MariaDB via env DATABASE_URL; pool siap.
- Verify: `bun run apps/api/src/db/ping.ts` (script kecil) → "connected".

**T1.4** Skema master (rooms, courses, lecturers, students)
- File: `apps/api/src/db/schema/master.ts`
- Symbol: `rooms`, `courses`, `lecturers`, `students`
- Acceptance: tabel terbuat via drizzle-kit migrate; ON DELETE RESTRICT; utf8mb4.
- Verify: `bun x drizzle-kit push` + `mysql -e "SHOW TABLES"`.

**T1.5** Skema schedules (master_schedules, schedule_slots)
- File: `apps/api/src/db/schema/schedules.ts`
- Symbol: `masterSchedules`, `scheduleSlots`
- Acceptance: version column (optimistic lock), FK restrict.
- Verify: `bun x drizzle-kit push`.

**T1.6** Skema tickets (reschedule_tickets, swap_tickets, refresh_tokens)
- File: `apps/api/src/db/schema/tickets.ts`, `apps/api/src/db/schema/auth.ts`
- Symbol: `rescheduleTickets`, `swapTickets`, `refreshTokens`
- Acceptance: status enum string, version column, refresh_tokens tabel.
- Verify: `bun x drizzle-kit push`.

**T1.7** Skema idempotency
- File: `apps/api/src/db/schema/idempotency.ts`
- Symbol: `idempotencyKeys`
- Acceptance: PK key, request_hash, response_status, response_body, created_at.
- Verify: `bun x drizzle-kit push`.

**T1.8** TypeBox sheet schema (4 sheet)
- File: `apps/api/src/domain/parser/sheet-schema.ts`
- Symbol: `RoomSheetSchema`, `DosenSheetSchema`, `MatakuliahKelasSheetSchema`, `KrsMahasiswaSheetSchema`
- Acceptance: validasi kolom & tipe sesuai PRD §7; FK & kapasitas dicek di service.
- Verify: `bun test apps/api/tests/unit/sheet-schema.test.ts`.

**T1.9** Import service atomik
- File: `apps/api/src/services/import.service.ts`
- Symbol: `importBatchAtomic(filePath)`
- Acceptance: SheetJS baca 4 sheet; validasi penuh di memori; single transaction; rollback total jika 1 baris cacat; error menunjuk sheet+baris+kolom.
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
- Acceptance: 660-bit BigInt; buffer +3 tick; operasi O(1).
- Verify: `bun test apps/api/tests/unit/bitmask.test.ts`.

**T2.2** PRNG Mulberry32
- File: `apps/api/src/domain/solver/prng.ts`
- Symbol: `DeterministicPRNG` (next, shuffle)
- Acceptance: output identik untuk seed sama; Fisher-Yates deterministik.
- Verify: `bun test apps/api/tests/unit/prng.test.ts`.

**T2.3** Blackout mask
- File: `apps/api/src/domain/invariants/blackout.ts`
- Symbol: `buildBlackoutMask(blackoutSlots?)`
- Acceptance: Senin–Kamis 12.00–13.00, Jumat 11.30–13.30; plus GKU blackout.
- Verify: `bun test apps/api/tests/unit/blackout.test.ts`.

**T2.4** SKS splitter
- File: `apps/api/src/domain/invariants/sks-splitter.ts`
- Symbol: `splitCourseSessions(courses)`
- Acceptance: 4→2+2, 5→3+2, ganjil N≥5 → ganjil terbesar+genap; praktikum tidak dipecah; siblingId ditautkan.
- Verify: `bun test apps/api/tests/unit/sks-splitter.test.ts`.

**T2.5** Conflict graph
- File: `apps/api/src/domain/solver/graph.ts`
- Symbol: `buildConflictGraph(sessions, krs)`
- Acceptance: edge jika berbagi dosen / ≥1 NIM / sibling.
- Verify: `bun test apps/api/tests/unit/graph.test.ts`.

**T2.6** CSP solver (backtracking + MRV + forward checking + unassigned)
- File: `apps/api/src/domain/solver/csp-solver.ts`
- Symbol: `runOrbitSolver(...)`, `solveBacktracking(...)`, `isValidPlacement(...)`
- Acceptance: 0 bentrok (ruang+dosen+preferensi+blackout+KRS NIM+sibling hari); maxBacktracks guard; domain kosong → langsung UNASSIGNED; deterministik bit-per-bit untuk seed sama.
- Verify: `bun test apps/api/tests/unit/csp-solver.test.ts`.

**T2.7** Solver service (DB load + orchestrate + persist draft)
- File: `apps/api/src/services/solver.service.ts`
- Symbol: `generateSchedule(scheduleId, seed)`
- Acceptance: load courses/rooms/krs/blackout dari DB; panggil runOrbitSolver; simpan assigned ke schedule_slots; unassigned dikembalikan.
- Verify: `bun test apps/api/tests/integration/solver-service.test.ts`.

**T2.8** Solver route
- File: `apps/api/src/routes/solver.routes.ts`
- Symbol: `POST /api/solver/generate`
- Acceptance: RBAC BAAK; terima seed; status DRAFT→GENERATING→DRAFT_READY.
- Verify: `bun test apps/api/tests/integration/solver-route.test.ts`.

### Sprint 3 — Dynamic Engine (Reschedule & Swap)

**T3.1** Reschedule slot recommender
- File: `apps/api/src/services/reschedule.service.ts`
- Symbol: `recommendSlots(classId, week, duration)`
- Acceptance: bitwise OR seluruh NIM kelas + dosen + blackout + ruangan; hasil bebas bentrok; ≤2.0 detik; SOFT_LOCK TTL 15 menit.
- Verify: `bun test apps/api/tests/unit/reschedule-slots.test.ts`.

**T3.2** Reschedule route
- File: `apps/api/src/routes/reschedule.routes.ts`
- Symbol: `POST /api/reschedule/request`
- Acceptance: validasi H-1; SOFT_LOCK; RBAC DOSEN.
- Verify: `bun test apps/api/tests/integration/reschedule-route.test.ts`.

**T3.3** Direct swap state machine
- File: `apps/api/src/services/swap.service.ts`
- Symbol: `requestSwap(...)`, `peerConsent(...)`, `kaprodiApprove(...)`
- Acceptance: durasi identik wajib; validasi silang KRS & kapasitas; mutual consent flow; SOFT_LOCK.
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
- Acceptance: `bun x panda codegen` sukses; token kontras WCAG AA.
- Verify: `cd apps/web && bun x panda codegen && bun x tsc --noEmit`.

**T4.2** Clash sensor (client-side bitmask)
- File: `apps/web/src/services/clash-sensor.ts`
- Symbol: `evaluateSlot(...)`
- Acceptance: validasi bentrok lokal 0 ms; warna AVAILABLE/CLASH_DANGER.
- Verify: `bun test apps/web/tests/unit/clash-sensor.test.ts`.

**T4.3** Grid calculator
- File: `apps/web/src/services/grid-calculator.ts`
- Symbol: `toGridRow(startMinute, durationMinutes)`
- Acceptance: konversi jam/durasi ke grid-row CSS.
- Verify: `bun test apps/web/tests/unit/grid-calculator.test.ts`.

**T4.4** TimeGrid component
- File: `apps/web/src/presentation/components/calendar/TimeGrid.tsx`
- Symbol: `TimeGrid`
- Acceptance: CSS Grid murni; signal hygiene (untrack, on defer).
- Verify: `cd apps/web && bun run build`.

**T4.5** Slot recipe
- File: `apps/web/src/presentation/components/calendar/slot.recipe.ts`
- Symbol: `slotRecipe` (cva)
- Acceptance: state AVAILABLE/OCCUPIED/SOFT_LOCKED/BLACKOUT/CLASH_DANGER; min tap target 44px.
- Verify: `cd apps/web && bun x panda codegen`.

**T4.6** SSE client
- File: `apps/web/src/infrastructure/sse-client.ts`
- Symbol: `SSEClient` (auto-reconnect, exponential backoff)
- Acceptance: konsumsi /api/events/stream dengan short-lived token.
- Verify: `bun test apps/web/tests/unit/sse-client.test.ts`.

**T4.7** Auth context & storage
- File: `apps/web/src/presentation/context/AuthContext.tsx`, `apps/web/src/infrastructure/storage.ts`
- Symbol: `AuthProvider`, token storage
- Acceptance: dual JWT; refresh rotation.
- Verify: `cd apps/web && bun run build`.

**T4.8** Views (Admin/Kaprodi/Lecturer/Student)
- File: `apps/web/src/presentation/views/*.tsx`
- Symbol: `AdminView`, `KaprodiView`, `LecturerView`, `StudentView`
- Acceptance: filter per role; kalender 16 minggu navigasi.
- Verify: `cd apps/web && bun run build`.

### Sprint 5 — Kaprodi, SLA, Hardening

**T5.1** Approval flow
- File: `apps/api/src/routes/approval.routes.ts`
- Symbol: `POST /api/approval/approve`, `reject`
- Acceptance: status REVIEW_KAPRODI → PUBLISHED/ DRAFT_REVISION; optimistic lock version+1; notifikasi SSE.
- Verify: `bun test apps/api/tests/integration/approval.test.ts`.

**T5.2** SLA worker (H-1 auto-expired)
- File: `apps/api/src/services/sla-worker.service.ts`
- Symbol: `runSlaWorker()` cron setiap menit
- Acceptance: tiket WAITING melewati 00.00 WIB H-0 → AUTO_EXPIRED + lepas soft lock + notifikasi SSE.
- Verify: `bun test apps/api/tests/unit/sla-worker.test.ts`.

**T5.3** Emergency override
- File: `apps/api/src/routes/override.routes.ts` (atau dalam approval)
- Symbol: `POST /api/override/force-approve`
- Acceptance: alasan ≥15 char; validasi hard constraint real-time; audit_logs EMERGENCY_OVERRIDE; notifikasi SSE.
- Verify: `bun test apps/api/tests/integration/override.test.ts`.

**T5.4** Auth dual JWT + Argon2id
- File: `apps/api/src/routes/auth.routes.ts`
- Symbol: `POST /api/auth/login`, `refresh`
- Acceptance: Argon2id hash; access 12h/refresh 3d; refresh_tokens tabel.
- Verify: `bun test apps/api/tests/integration/auth.test.ts`.

**T5.5** SSE events route
- File: `apps/api/src/routes/events.routes.ts`
- Symbol: `GET /api/events/stream`, `POST /api/events/sse-token`
- Acceptance: short-lived token; broadcast jadwal changes.
- Verify: `bun test apps/api/tests/integration/sse.test.ts`.

**T5.6** Export PDF/Excel
- File: `apps/api/src/services/export.service.ts`
- Symbol: `exportSchedulePdf`, `exportScheduleXlsx`
- Acceptance: PDF kop/identitas; Excel; palet gold/ink/red + kosmik.
- Verify: `bun test apps/api/tests/integration/export.test.ts`.

**T5.7** Memory benchmark
- File: `scripts/benchmark-memory.ts`
- Symbol: `benchmarkSolverMemory()`
- Acceptance: heap Bun ≤512 MB untuk 300 kelas.
- Verify: `bun run scripts/benchmark-memory.ts`.

**T5.8** CI gates
- File: `Taskfile.yml` (finalize)
- Symbol: typecheck, lint, test, build, docs:verify
- Acceptance: `task ci` hijau.
- Verify: `task ci`.

---

## 3. Catatan Pelaksanaan

- Setiap task dikerjakan satu unit per eksekusi (satu file/simbol), dengan acceptance criteria & verification command di atas.
- Executor tidak mengedit PRD/TDD.
- Setelah setiap task: inspect diff, jalankan verify, kirim ke judge.

---

*Status: Implementasi 38 task selesai; `task ci` EXIT 0.*

---

## 4. Addendum A — Rancangan & Rencana Port Prototipe v1.2 (Opsi A)

Status: DRAFT — menunggu persetujuan pengguna. Sumber: `orbit-v1.2.zip` (`index.html` 45 baris / 60 KB, `WCAG-AUDIT.md`, `WCAG-MATRIX.md`). Bagian §1–§3 tidak diubah.

### 4.1 Design Entries

@design:PORT-01: Landing → login → workspace tanpa backend, state mock/localStorage, render root di `apps/web/src/index.tsx` dengan satu `createDemoStore()`.

@design:PORT-02: Empat workspace dengan nav persis prototype, dirender oleh `AppShell` (`Chrome.tsx`) dengan `aria-current`.

@design:PORT-03: Kalender 16 minggu, mode daily/weekly/agenda, blackout dan 7 course di `CalendarView.tsx`.

@design:PORT-04: Alur simulasi dosen/kaprodi/preferensi (reschedule, swap, tiket, keputusan, notifikasi, pengaturan) di `sheets.tsx`.

@design:PORT-05: Alur simulasi BAAK (generator 297, stage/undo/redo/commit, submit, publish, import, CSV) di `demo-store.ts`.

@design:PORT-06: Token Panda gold/ink/red/paper/muted/line/surface/green/warn/danger/info, font display/body, keyframes, dark mode di `panda.config.ts`.

@design:PORT-07: Skip-link, `main#main`, inert dialog + focus trap + restore, toast `aria-live`, error `role="alert"`, target 44px di `Overlay.tsx` & `Chrome.tsx`.

@design:PORT-08: Implementasi SolidJS signals + Panda `css`/`cva`, presentasi lama dihapus, tes `demo-store.test.ts` & gate hijau.

@design:PORT-FEATURE: Seluruh port tinggal di feature slice `apps/web/src/prototype/` (domain, infrastructure, services, ui, components). Bootstrap `apps/web/src/index.tsx` hanya merender root prototype. Presentasi lama (`views/*.tsx`, `TimeGrid.tsx`, `slot.recipe.ts`, `AuthContext.tsx`) dihapus; `services/clash-sensor.ts` dan `services/grid-calculator.ts` beserta tesnya tetap dipertahankan.

@design:PORT-STATE: Satu store `createDemoStore()` berisi Solid signals untuk `role`, `page`, `week`, `day`, `mode`, `tickets`, `allocated`, `staged`, `redo`, `committed`, `notesRead`, `job`, `review`, `published`, `pref`, `pending`. Semua transisi (including `handle(a)` dari prototype) berupa fungsi murni di `services/demo-store.ts`; komponen hanya memanggil aksi store. Tanpa router — perpindahan halaman = perubahan signal `page`, persis seperti prototipe.

@design:PORT-DATA: `domain/data.ts` memuat `ROLES`, `SYMBOLS`, `DAYS`, `COURSES`, `INITIAL_STATE` dengan nilai identik prototipe (7 course, seed 20261018, allocated 297, 1 tiket awal). `domain/models.ts` berisi tipe murni tanpa framework.

@design:PORT-TOKENS: `panda.config.ts` mendefinisikan token `orbit.gold/ink/red`, `paper`, `muted`, `line`, `surface`, `green`, `warn`, `danger`, `info`, font `display`/`body`, `globalCss` untuk dark mode, reduced-motion, focus-visible, dan print. Semua gaya komponen memakai `css()`/`cva()` dari `styled-system/css`; `@font-face` dan keyframes khusus hanya di `src/styles/fonts.css` + config.

@design:PORT-NO-IO: Tidak ada `api-client`, `fetch`, `EventSource`, atau koneksi DB di feature prototype. Preferensi motion/ambient disimpan via `localStorage` keys `orbit-motion` dan `orbit-ambient` melalui `infrastructure/preferences.ts`. Ekspor CSV memakai `Blob` + `URL.createObjectURL` seperti prototipe.

@design:PORT-A11Y: `AppShell` memuat skip-link, `<main id="main" tabindex="-1">`, dan pengelola fokus; `Dialog` menerapkan `inert` pada `#app`, focus trap, Escape, dan focus restore; `Toast` memakai `role="status" aria-live="polite"`; error memakai `role="alert"` + `aria-invalid`. Target interaktif minimum 44px.

@design:PORT-VISUAL: Landing memakai SVG `SolarArt` + starfield deterministik (`i*73.117 % 100`, `i*39.173 % 100`), headline `clip-path` angular dan animasi `slam`/`wipe`/`enter`/`revolve`. Dashboard `OrbitMetric` memakai SVG lingkaran dengan stroke-dasharray `${v/100*358} 358`.

@design:PORT-VERIFY: Tiap task diverifikasi dengan `cd apps/web && bun x panda codegen && bun x tsc --noEmit`; task state dengan `bun test apps/web/tests/unit/demo-store.test.ts`; gate akhir `bun run build` lalu `asep check --rigor T2` dan `task ci`.

### 4.2 Ordered Implementation Plan

Satu task = satu file/simbol. Urutan mengikuti dependensi. Verifikasi wajib hijau sebelum lanjut. Executor tidak mengedit PRD/TDD.

**T-P1** Token & global style Panda
- File: `apps/web/panda.config.ts`
- Symbol: `theme.tokens.colors`, `theme.fontTokens`, `globalCss`, `theme.keyframes`
- Acceptance: 11 warna + font display/body terdaftar; dark mode & reduced-motion di `globalCss`; `bun x panda codegen` menghasilkan `styled-system/tokens`.
- Verify: `cd apps/web && bun x panda codegen && bun x tsc --noEmit`.

**T-P2** Tipe domain prototipe
- File: `apps/web/src/prototype/domain/models.ts`
- Symbol: `Role`, `DemoPage`, `Course`, `Ticket`, `DemoState`, `DemoCommand`
- Acceptance: tidak ada import framework/IO; semua field state prototipe terwakili.
- Verify: `cd apps/web && bun x tsc --noEmit`.

**T-P3** Data simulasi
- File: `apps/web/src/prototype/domain/data.ts`
- Symbol: `ROLES`, `SYMBOLS`, `DAYS`, `COURSES`, `INITIAL_STATE`
- Acceptance: 4 peran + nav sesuai PRD PORT-02; 7 course dengan kode IF201/IF203/IF205/IF204/IF206/IF207/IF101; `allocated=297`; 1 tiket awal `Basis Data — RA`.
- Verify: `cd apps/web && bun x tsc --noEmit`.

**T-P4** Adapter preferensi lokal
- File: `apps/web/src/prototype/infrastructure/preferences.ts`
- Symbol: `getPref`, `setPref`
- Acceptance: pasangan kunci `orbit-motion`/`orbit-ambient`; gagal senyap saat `localStorage` tidak tersedia.
- Verify: `cd apps/web && bun x tsc --noEmit`.

**T-P5** Store state simulasi
- File: `apps/web/src/prototype/services/demo-store.ts`
- Symbol: `createDemoStore`, `DemoStore`
- Acceptance: transisi `home/login/demo/nav/prev/next/mode/day/course/reschedule/swap/preview/send/decision/cancel/preference/notifications/read/settings/saveSettings/export/print/csv/generator/generate/place/stage/undo/redo/saveDraft/commitDraft/submitMaster/masterReview/publish/revision/import/validateImport/importCommit/entity` sesuai `handle(a)` prototipe.
- Verify: `cd apps/web && bun x tsc --noEmit`.

**T-P6** Tes state
- File: `apps/web/tests/unit/demo-store.test.ts`
- Symbol: `describe("demo store")`
- Acceptance: uji login invalid, tolak tanpa alasan, rentang preferensi invalid, undo/redo, generator →297, stage/commit →300.
- Verify: `bun test apps/web/tests/unit/demo-store.test.ts`.

**T-P7** Primitif UI
- File: `apps/web/src/prototype/ui/primitives.tsx`
- Symbol: `OrbitButton`, `Panel`, `Metric`, `ListRow`, `Pill`, `Field`, `IconButton`
- Acceptance: semuanya memakai `css()`/`cva()` dengan token Panda; minimum 44px; fokus terlihat.
- Verify: `cd apps/web && bun x panda codegen && bun x tsc --noEmit`.

**T-P7A** Jembatan aksi `data-action`
- File: `apps/web/src/prototype/services/action-bridge.ts`
- Symbol: `runAction(store, action)`
- Acceptance: mengurai `cmd:x:y` menjadi `dispatch(cmd, payload)`; membaca nilai form dari DOM seperti prototype (`#username`, `#scope`, `#target`, `#reason`, `#from`, `#to`, `#prefday`, `#motionSetting`, `#ambientSetting`, `#unassigned`, `#placeSlot`, `#seed`); tanpa network.
- Verify: `cd apps/web && bun x tsc --noEmit`.

**T-P8A** Header & sidebar workspace
- File: `apps/web/src/prototype/components/Chrome.tsx`
- Symbol: `Logo`, `AppShell`
- Acceptance: header/sidebar/main, `aria-current`, skip-link, tombol motion/notifikasi/profil dengan `data-action` persis prototype; reaktif via `props.store.state()` (tanpa destrukturisasi props).
- Verify: `cd apps/web && bun x panda codegen && bun x tsc --noEmit`.

**T-P8B** Overlay dialog & toast
- File: `apps/web/src/prototype/components/Overlay.tsx`
- Symbol: `Dialog`, `Toast`
- Acceptance: `role="dialog" aria-modal`, judul dari sheet, `inert` pada `#app` saat terbuka, fokus ke sheet & restore saat tutup, toast `role="status" aria-live="polite"`.
- Verify: `cd apps/web && bun x panda codegen && bun x tsc --noEmit`.

**T-P8C** Delegasi aksi global & fokus
- File: `apps/web/src/prototype/components/FocusManager.tsx`
- Symbol: `FocusManager`
- Acceptance: listener click `[data-action]` → `runAction`, input → `clearError`, Enter pada `#username`, Escape menutup sheet, focus trap Tab, sinkron label motion & `document.title`; tanpa jaringan.
- Verify: `cd apps/web && bun x panda codegen && bun x tsc --noEmit`.

**T-P9** Landing + seni kosmik
- File: `apps/web/src/prototype/components/Landing.tsx`
- Symbol: `Landing`, `SolarArt`, `Starfield`, `RoleCards`
- Acceptance: headline, strip 0/16/04, seksi Ekosistem & Siklus, footer; SVG dekoratif `aria-hidden` + `focusable=false`.
- Verify: `cd apps/web && bun x panda codegen && bun x tsc --noEmit`.

**T-P10** Login demo
- File: `apps/web/src/prototype/components/Login.tsx`
- Symbol: `Login`
- Acceptance: input `username` + error inline; Enter memicu `demoLogin`; 4 tombol akun simulasi.
- Verify: `cd apps/web && bun x panda codegen && bun x tsc --noEmit`.

**T-P11** Kalender prototipe
- File: `apps/web/src/prototype/components/CalendarView.tsx`
- Symbol: `CalendarView`, `gridCalendar`, `BlackoutBand`
- Acceptance: mode daily/weekly/agenda; kontrol minggu 1–16; blackout sesuai jam; event button membuka sheet detail.
- Verify: `cd apps/web && bun x panda codegen && bun x tsc --noEmit`.

**T-P12** Kumpulan sheet/detail
- File: `apps/web/src/prototype/components/sheets.tsx`
- Symbol: `SheetContent`, `CourseSheet`, `ProposalSheet`, `TicketSheet`, `SettingsSheet`, `ExportSheet`, `GeneratorSheet`, `GeneratingSheet`, `PlaceSheet`, `SaveDraftSheet`, `UnsavedSheet`, `ImportSheet`, `ValidateImportSheet`, `EntitySheet`, `NotificationSheet`, `ProfileSheet`, `MasterReviewSheet`, `HistorySheet`
- Acceptance: konten dan label persis prototipe; alasan wajib saat menolak; generator 2,2 dtk; import 4 sheet simulasi; `SheetContent` memilih komponen berdasarkan `store.sheet()?.kind`.
- Verify: `cd apps/web && bun x panda codegen && bun x tsc --noEmit`.

**T-P13** Halaman workspace
- File: `apps/web/src/prototype/components/Workspace.tsx`
- Symbol: `Workspace`, `OrbitMetric`
- Acceptance: semua `page` (Beranda, Data, Jadwal, Persetujuan, Statistik, Preferensi, Pengajuan, Perubahan, Lainnya) dirender sesuai peran; status DRAFT_READY/UNASSIGNED_PENDING/REVIEW_KAPRODI/PUBLISHED benar.
- Verify: `cd apps/web && bun x panda codegen && bun x tsc --noEmit`.

**T-P14** Bootstrap root
- File: `apps/web/src/index.tsx`
- Symbol: `render App`
- Acceptance: landing pertama; tidak ada import/API call ke backend; `document.title` mengikuti judul halaman; `SyncMotion` memasang `no-motion` dari `localStorage` & `matchMedia`.
- Verify: `cd apps/web && bun run build`.

**T-P14B** Dokumen HTML root
- File: `apps/web/index.html`
- Symbol: `<html lang="id">`, `<title>ORBIT — Setiap jadwal. Satu orbit.</title>`
- Acceptance: bahasa dokumen Bahasa Indonesia (NFR-09); title sesuai prototype; `#app` tetap ada.
- Verify: `cd apps/web && bun run build`.

**T-P7B** Koreksi id error Field
- File: `apps/web/src/prototype/ui/primitives.tsx`
- Symbol: `Field` — error `<p role="alert">` diberi `id={`${props.id}-error`}`
- Acceptance: `aria-describedby="username-error"` di Login merujuk elemen nyata; tanpa mengubah API Field.
- Verify: `cd apps/web && bun x tsc --noEmit`.

**T-P15** Hapus presentasi lama yang tersubstitusi
- File: `apps/web/src/presentation/views/{AdminView,KaprodiView,LecturerView,StudentView}.tsx`, `apps/web/src/presentation/components/calendar/{TimeGrid.tsx,slot.recipe.ts}`, `apps/web/src/presentation/context/AuthContext.tsx`
- Symbol: dangling imports = 0
- Acceptance: tidak ada file yang mengimpor modul yang dihapus; `clash-sensor.ts`/`grid-calculator.ts` & tesnya tetap utuh.
- Verify: `cd apps/web && bun x tsc --noEmit && bun test tests/unit`.

**T-P16** Gate akhir
- File: `Taskfile.yml` (verify only)
- Symbol: `ci`
- Acceptance: `asep check --rigor T2` hijau, lalu `asep_accept_scoped` dengan commit eksak; `task ci` EXIT 0.
- Verify: `asep check --rigor T2 && task ci`.

**T-P1B** Koreksi token font Panda
- File: `apps/web/panda.config.ts`
- Symbol: `theme.tokens.fonts` (menggantikan `theme.fontTokens` yang bukan key Panda)
- Acceptance: `bun x panda codegen` menghasilkan entri `fonts.display` dan `fonts.body` di `styled-system/tokens/index.mjs`.
- Verify: `cd apps/web && bun x panda codegen && grep -c 'fonts.display' styled-system/tokens/index.mjs`.

**T-P2B** Koreksi `DemoPage` untuk state awal prototipe
- File: `apps/web/src/prototype/domain/models.ts`
- Symbol: `DemoPage` (tambah literal `'landing' | 'login'`)
- Acceptance: state awal prototipe (`page='landing'`, `page='login'`) dapat direpresentasikan; 9 halaman workspace tetap ada.
- Verify: `cd apps/web && bun x tsc --noEmit`.

### 4.3 Catatan

- Tidak ada keputusan arsitektur yang diambil executor; setiap task hanya mengimplementasikan design entries di atas.
- Setelah tiap task: inspect diff → jalankan verify → kirim ke judge (maksimal 2 putaran perbaikan).

---

## 5. Addendum B — Rancangan & Rencana Migrasi DB + Traceability (Kebijakan A)

Status: DRAFT — menunggu persetujuan pengguna. Bagian §1–§4 tidak diubah.

### 5.1 Design Entries

@design:DB-01: Sinkronisasi skema via `drizzle-kit push` menggunakan `apps/api/drizzle.config.ts` (schema glob `src/db/schema/*.ts`, MariaDB `orbit`). Task `db:sync` di `Taskfile.yml` membuat proses idempoten dan dapat dijalankan ulang sebelum tes.

@design:FR-SCHED-11: Tabel `notifications` (id, recipientUserId FK, kind, resourceType, resourceId, eventId unik per recipient, payload, createdAt, readAt nullable) + `audit_logs` sebagai satu-satunya sumber riwayat. Endpoint di `notifications.routes.ts`; service murni di `notification.service.ts`. Action state berasal dari objek aktual, bukan readAt.

@design:FR-SCHED-12: Tabel `user_preferences` (userId unik FK, calendarMode nullable, density, motion, ambience, version). Endpoint `/api/me/preferences` self-only; server tidak menerima userId dari klien. Reduced-motion perangkat tetap mengalahkan preferensi di klien (frontend sudah mematuhi).

@design:FR-SCHED-13: Kebijakan A — verifikator BAAK kedua, alasan ≥15 karakter, audit redacted. `users.authVersion` dinaikkan saat reset; `signToken` menyertakan `ver`; `authMacro.resolveRole` menjadi async dan membandingkan `ver` dengan DB sehingga access token lama dan SSE ditolak 401. Refresh token dicabut massal.

@design:NOTIF-01: `GET /api/me/notifications?filter=unread|action`, `POST /api/me/notifications/:id/read`, `GET /api/me/history`, `GET /api/admin/audit` (BAAK only).

@design:PREF-01: `GET /api/me/preferences`, `PATCH /api/me/preferences` dengan TypeBox enum; default bila baris belum ada.

@design:SEC-01: `POST /api/me/change-password`, `POST /api/admin/users/:id/reset-password`; audit hanya mencatat actorId, verifierId, targetUserId, reason, timestamp — tanpa password/token.

### 5.2 Ordered Implementation Plan

Satu task = satu file/simbol. Verifikasi wajib hijau sebelum lanjut. Executor tidak mengedit PRD/TDD.

**T-DB1** Migrasi SQL eksplisit (pendekatan revisi)
- File: `apps/api/drizzle/0002_add_missing_tables.sql`, `Taskfile.yml`
- Symbol: `db:sync`
- Acceptance: `CREATE TABLE IF NOT EXISTS` untuk `users`, `audit_logs`, `sse_events`, `krs_entries`, `soft_locks`, `notifications`, `user_preferences`; `ALTER TABLE users ADD COLUMN IF NOT EXISTS auth_version`; TANPA `TRUNCATE`/`DROP`/perubahan tipe. `task db:sync` menerapkan file via `mariadb` dan idempoten. (Pendekatan `drizzle-kit push` ditolak karena mencoba truncate `master_schedules` yang diblokir FK.)
- Verify: `task db:sync && mariadb -u orbit -porbit_dev -h 127.0.0.1 -e 'SHOW TABLES' orbit`.

**T-DB2** Skema notifikasi
- File: `apps/api/src/db/schema/notifications.ts`
- Symbol: `notifications`
- Acceptance: kolom id, recipientUserId, kind, resourceType, resourceId, eventId, payload, createdAt, readAt; unique (recipientUserId,eventId).
- Verify: `cd apps/api && bun x tsc --noEmit`.

**T-DB3** Skema preferensi pengguna
- File: `apps/api/src/db/schema/preferences.ts`
- Symbol: `userPreferences` (tambahan, `user_preferences`)
- Acceptance: userId unik FK, calendarMode nullable, density, motion, ambience, version.
- Verify: `cd apps/api && bun x tsc --noEmit`.

**T-DB4** Versi sesi pada users
- File: `apps/api/src/db/schema/auth.ts`
- Symbol: `users.authVersion` (int default 0)
- Acceptance: kolom baru tanpa mengubah kolom existing.
- Verify: `cd apps/api && bun x tsc --noEmit`.

**T-DB5** Terapkan skema & regresi tes DB
- File: `apps/api/drizzle/` (generated, via `task db:sync`)
- Symbol: 16 tabel aktif
- Acceptance: `SHOW TABLES` = 16; tes `soft_locks`, `atomic-import`, `approval`, `events`, `preferences` lolos.
- Verify: `task db:sync && task test`.

**T-N1** Service notifikasi & riwayat
- File: `apps/api/src/services/notification.service.ts`
- Symbol: `listNotifications`, `markNotificationRead`, `listHistory`, `listAudit`
- Acceptance: filter unread/action, isolasi per user, audit read-only BAAK, mark-read tidak mengubah tiket.
- Verify: `cd apps/api && bun x tsc --noEmit`.

**T-N2** Route notifikasi
- File: `apps/api/src/routes/notifications.routes.ts`
- Symbol: `createNotificationRoutes`
- Acceptance: `GET /api/me/notifications`, `POST /api/me/notifications/:id/read`, `GET /api/me/history`, `GET /api/admin/audit`; guard per role; tag `@impl:FR-SCHED-11 @impl:NOTIF-01`.
- Verify: `cd apps/api && bun x tsc --noEmit`.

**T-N3** Tes notifikasi
- File: `apps/api/src/tests/integration/notifications-route.test.ts`
- Symbol: `describe("notification center")`
- Acceptance: isolasi akun, mark-read tidak mengubah tiket, audit 403 untuk DOSEN; tag `@test:FR-SCHED-11 @test:NOTIF-01`.
- Verify: `bun test apps/api/src/tests/integration/notifications-route.test.ts`.

**T-P1B** Service preferensi pengguna
- File: `apps/api/src/services/user-preferences.service.ts`
- Symbol: `getUserPreferences`, `patchUserPreferences`
- Acceptance: satu baris per user, default saat kosong, validasi enum.
- Verify: `cd apps/api && bun x tsc --noEmit`.

**T-P2B** Route preferensi pengguna
- File: `apps/api/src/routes/me-preferences.routes.ts`
- Symbol: `createMePreferencesRoutes`
- Acceptance: `GET`/`PATCH /api/me/preferences`, self-only, TypeBox enum; tag `@impl:FR-SCHED-12 @impl:PREF-01`.
- Verify: `cd apps/api && bun x tsc --noEmit`.

**T-P3B** Tes preferensi pengguna
- File: `apps/api/src/tests/integration/me-preferences-route.test.ts`
- Symbol: `describe("user preferences")`
- Acceptance: lintas sesi, isolasi user B, enum invalid 400; tag `@test:FR-SCHED-12 @test:PREF-01`.
- Verify: `bun test apps/api/src/tests/integration/me-preferences-route.test.ts`.

**T-S1** Token dengan session version
- File: `apps/api/src/domain/auth/token.ts`
- Symbol: `AccessTokenPayload.ver`, `signToken` (ver opsional), `verifyAccessToken`
- Acceptance: token lama tanpa `ver` tetap diverifikasi oleh helper murni, tetapi middleware akan menolaknya (T-S2).
- Verify: `cd apps/api && bun x tsc --noEmit`.

**T-S2** Guard auth sadar versi
- File: `apps/api/src/routes/auth.macro.ts`
- Symbol: `resolveRole` (async), `authMacro`
- Acceptance: bandingkan `payload.ver` dengan `users.authVersion`; tolak 401 bila berbeda; hapus 8 warning `noExplicitAny` yang ada.
- Verify: `cd apps/api && bun x tsc --noEmit && cd .. && bun x biome check apps/api/src/routes/auth.macro.ts`.

**T-S3** Service keamanan akun
- File: `apps/api/src/services/security.service.ts`
- Symbol: `changePassword`, `resetPasswordByAdmin`
- Acceptance: verifikasi password saat ini; reset hanya BAAK + verifikator BAAK lain + alasan ≥15; naikkan authVersion; cabut refresh tokens; audit redacted.
- Verify: `cd apps/api && bun x tsc --noEmit`.

**T-S4** Route keamanan akun
- File: `apps/api/src/routes/security.routes.ts`
- Symbol: `createSecurityRoutes`
- Acceptance: `POST /api/me/change-password`, `POST /api/admin/users/:id/reset-password`; tag `@impl:FR-SCHED-13 @impl:SEC-01`.
- Verify: `cd apps/api && bun x tsc --noEmit`.

**T-S5** Tes keamanan akun
- File: `apps/api/src/tests/integration/security-route.test.ts`
- Symbol: `describe("account security")`
- Acceptance: DOSEN 403, alasan <15 / verifikator bukan BAAK 400, token lama 401 setelah reset, audit tanpa password/token; tag `@test:FR-SCHED-13 @test:SEC-01`.
- Verify: `bun test apps/api/src/tests/integration/security-route.test.ts`.

**T-W1** Registrasi route di server
- File: `apps/api/src/index.ts`
- Symbol: registrasi `createNotificationRoutes`, `createMePreferencesRoutes`, `createSecurityRoutes`
- Acceptance: endpoint aktif tanpa mengubah endpoint lama.
- Verify: `cd apps/api && bun x tsc --noEmit && bun run dev` smoke (atau `bun test`).

**T-G1** Gate akhir
- File: `Taskfile.yml` (verify only)
- Symbol: `ci`, `asep check --rigor T2`
- Acceptance: `task ci` EXIT 0; `asep check --rigor T2` passed=true; `asep_accept_scoped <commit>` oleh trusted runner.
- Verify: `asep check --rigor T2 && task ci`.

### 5.3 Catatan

- FR-SCHED-11/12/13 dari `docs/PRD revisi.md` dipenuhi oleh implementasi nyata di atas, bukan oleh simulasi frontend.
- Kebijakan reset (Kebijakan A) hanya berlaku untuk addendum ini; tidak membuka self-service email/SSO.
- Setelah tiap task: inspect diff → verify → judge (maksimal 2 putaran perbaikan).

---

## 6. Addendum C — Rencana Gate Hijau

@design:QUAL-01: Refaktor guard-clause per file (tanpa `else`, kedalaman `if` ≤1, hapus banner `----------`). Daftar file dan jumlah violation diperoleh dari `asep check --rigor T2 --verbose`: `import.service.ts` 15, `swap.service.ts` 5, `csp-solver.ts` 5, `demo-store.ts` 4, `user-preferences.service.ts` 4, `sks-splitter.ts` 4, `override.routes.ts` 3, `import.routes.ts` 2, `sse-client.ts` 1, `solver.service.ts` 1, `reschedule.service.ts` 1, `auth.macro.ts` 1.

@design:TEST-01: `preferences-route.test.ts` menggunakan `createdAt` di masa depan (`Date.now() + 60000 + i*1000`) agar jadwal yang di-seed selalu menjadi `latest`; `Taskfile.yml` menjalankan integration test dengan `--parallel=1` untuk menghilangkan interleaving antar file.

**Q1..Q12** — satu task per file pada daftar `@design:QUAL-01`; symbol = seluruh fungsi yang memuat violation; acceptance = perilaku identik (tes terkait tetap lolos), violation di file = 0; verify = `bun test <file terkait> && cd apps/api && bun x tsc --noEmit && asep check --rigor T2 --verbose | grep '<file>'` (harus kosong).

**Q13** — `apps/api/src/tests/integration/preferences-route.test.ts`; symbol `seed`; acceptance = 8/8 lolos di suite penuh; verify `bun test`.

**Q14** — `Taskfile.yml`; symbol `test:integration`; acceptance = `bun test --parallel=1`; verify `task test`.

**Q15** — gate akhir; verify `asep check --rigor T2` passed=true lalu `asep_accept_scoped <commit>` oleh trusted runner.
