# TECHNICAL DESIGN DOCUMENT (TDD)
## ORBIT: Operational Rescheduling & Batch Instruction Timetabling

| Atribut Dokumen | Detail |
| :--- | :--- |
| **Kode Dokumen** | `GL01-ORBIT-TDD-v1.1` |
| **Status** | REVISED DESIGN — untuk review; implementasi revisi belum diverifikasi |
| **Acuan** | PRD v1.1, FDD v1.0, tech stack v1.0 §10–§11 (ketentuan konflik disupersesi di §4), pseudo code.md |
| **Metodologi** | Hybrid Scrum/XP (5 Sprint) |

---

## 0. Kontrak revisi

Pertahankan arsitektur FC/IS, 4-ring frontend, stack dan ID task v1.0. Bagian §4 merekonsiliasi seluruh R-01–R-19 FDD; §5 adalah backlog perubahan inkremental, bukan pengulangan seluruh lima sprint. Rincian endpoint, field, transaksi dan metode yang baru diusulkan adalah **PROPOSED**, bukan fakta source code. PRD v1.1 mengatur bisnis; FDD mengatur UX. Tidak ada migrasi atau pengujian yang dijalankan dalam revisi dokumen ini.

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

@design:SSE-AUTH: Endpoint penerbitan short-lived SSE token terpisah (POST /api/events/sse-token). Transport kandidat: fetch-stream SSE dengan Authorization header short-lived token; tidak di query string. Kontrak §4 R-17.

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

@design:SOFT-LOCK: SOFT_LOCK diambil atomik saat submit; bertahan sepanjang waiting, tanpa TTL 15 menit. Release atomik pada approve/reject/cancel/expire. Lihat §4 R-01.

@design:SLA-WORKER: Cron setiap menit; tiket WAITING_PEER_CONSENT/WAITING_KAPRODI_APPROVAL yang mencapai/melewati cutoff 00.00 WIB H-0 → AUTO_EXPIRED + lepas soft lock + notifikasi SSE.

@design:IDEMPOTENCY: Idempotency-Key SHA-256 24h TTL. Cleanup bisa digabung SLA worker.

## 1.5 Traceability Design Entries (FR-SCHED)

@design:FR-SCHED-01: Master data, blackout GKU, dan kunci preferensi dosen. Modul: master.service.ts, preferences. Validasi 403 selama terkunci; reopen eksplisit sebelum publikasi sesuai R-03.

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
- Acceptance: RBAC BAAK; terima seed; status DRAFT→GENERATING→DRAFT_READY atau UNASSIGNED_PENDING; status pekerjaan dapat dipantau.
- Verify: `bun test apps/api/tests/integration/solver-route.test.ts`.

### Sprint 3 — Dynamic Engine (Reschedule & Swap)

**T3.1** Reschedule slot recommender
- File: `apps/api/src/services/reschedule.service.ts`
- Symbol: `recommendSlots(classId, week, duration)`
- Acceptance: bitwise OR seluruh NIM kelas + dosen + blackout + ruangan; hasil bebas bentrok; ≤2.0 detik; rekomendasi read-only, semua minggu terdampak diperiksa; lock hanya saat submit.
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
- Acceptance: validasi bentrok lokal tanpa round-trip jaringan; warna AVAILABLE/CLASH_DANGER.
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
- Acceptance: state AVAILABLE/OCCUPIED/SOFT_LOCKED/BLACKOUT/CLASH_DANGER; min tap target 44×44 CSS px pada kontrol, bukan tick; status tidak hanya warna.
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
- Acceptance: status REVIEW_KAPRODI → PUBLISHED/ DRAFT_REVISION; gate valid dan lengkap pada submit/publish; optimistic lock version+1; notifikasi SSE.
- Verify: `bun test apps/api/tests/integration/approval.test.ts`.

**T5.2** SLA worker (H-1 auto-expired)
- File: `apps/api/src/services/sla-worker.service.ts`
- Symbol: `runSlaWorker()` cron setiap menit
- Acceptance: tiket WAITING mencapai/melewati cutoff 00.00 WIB H-0 → AUTO_EXPIRED + lepas soft lock + notifikasi SSE.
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
- Acceptance: PDF/Excel snapshot resmi terotorisasi; palet ORBIT MVP, kop ITERA enterprise; scope minggu/semester dan filter administratif.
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

*Status historis v1.0: dokumen sumber menyatakan 38 task selesai dan `task ci` EXIT 0. Tidak diverifikasi ulang. Seluruh perubahan v1.1 dan task rekonsiliasi berikut belum dinyatakan lulus.*

## 4. Kontrak rekonsiliasi FDD v1.0

Seluruh spesifikasi berikut merupakan target desain v1.1. Nama endpoint/tabel tambahan adalah kandidat implementasi (PROPOSED); cocokkan dengan source code sebelum menetapkan nama final. Gunakan TypeBox/shared DTO, Drizzle, RBAC, FC/IS dan idempotensi yang sudah ada. Mutasi yang melibatkan jadwal, tiket, lock, audit dan notifikasi persisten harus atomik; SSE disiarkan setelah commit, bukan sebagai pengganti persistensi. Tidak diperlukan event sourcing.

### R-01 — Lock lifecycle dan konkurensi (FR-SCHED-07–10)

- Gunakan reservasi per tiket atas instance tanggal/ruang/rentang (termasuk buffer), serta perlindungan terhadap pengajuan bersaing atas sesi yang sama. Swap melindungi kedua sesi; permanen melindungi seluruh instance terdampak sampai minggu 16. Jadwal asal masih berlaku.
- Rekomendasi tidak melakukan write. Submit, approval, peer consent, cancel dan expiry memeriksa status/version/otorisasi/cutoff sesuai transisi. Tidak ada TTL 15 menit; idempotency TTL 24 jam tetap berbeda.
- Optimistic version saja tidak cukup mencegah dua tiket berbeda berebut ruang. PROPOSED: serialisasi mutasi pada baris jadwal induk (transaction row lock), baca ulang keadaan aktual, validasi keseluruhan kandidat terhadap jadwal dan reservasi waiting yang relevan, baru commit. Seluruh jalur mutasi jadwal/lock wajib mengikuti protokol yang sama. Optimasi granular hanya setelah profiling. Pada approval, abaikan lock milik tiket itu sendiri dalam validasi; tidak mengabaikan lock tiket lain.
- Cron menyeleksi waiting pada cutoff UTC (tanggal awal paling dini, 00.00 WIB); conditional transition mencegah race. Approval normal ditolak tepat pada cutoff meskipun cron belum berjalan.
- Verify: dua submit berbarengan ke slot sama, konflik buffer, permanen minggu akhir, swap dua sesi, approval vs cancel/expiry; hanya hasil sah commit, tidak ada orphan lock.

### R-02 — Gate kelengkapan dan validitas (FR-SCHED-04/05)

`expectedSessionIds` berasal dari snapshot kurikulum dan splitter. Hitung sesi unik yang teralokasi (bukan hanya jumlah baris); `isComplete` berarti setiap sesi wajib tepat satu alokasi dan tidak ada sesi tak dikenal. `isValid` diperiksa oleh validator seluruh constraint. Solver partial → UNASSIGNED_PENDING, lengkap valid → DRAFT_READY. Batch edit/revisi menghitung ulang status. Submit dan publish mengulang pemeriksaan versi, snapshot, completeness dan validity di transaksi server; perubahan selama REVIEW tidak diam-diam diterapkan. Publish hanya setelah review yang valid. Verify: 297/300 tidak dapat submit atau publish; duplicate session tidak dianggap lengkap; versi lama ditolak.

### R-03 — Reopen preferensi (FR-SCHED-01)

PROPOSED: BAAK memanggil aksi reopen berotorisasi pada DRAFT_READY, UNASSIGNED_PENDING atau DRAFT_REVISION. Transaksi mengembalikan DRAFT, membuka pengumpulan preferensi, menaikkan version dan menandai alokasi sebelumnya tidak berlaku untuk submit (draf historis tetap dapat dipertahankan jika kebijakan retensi mengizinkan); generate ulang diperlukan. GENERATING/REVIEW_KAPRODI tidak dapat langsung direopen: tunggu pekerjaan selesai atau selesaikan review melalui prosedur sah; mekanisme abort/withdraw khusus belum disepakati. PUBLISHED ditolak. Gate edit preferensi diperiksa server; input klien dapat dipertahankan ketika tiba-tiba terkunci. Verify: reopen berotorisasi, draf invalidated, 403 pada locked/published, race reopen vs submit.

### R-04 — Cancel tiket (FR-SCHED-07/08/09)

Tambahkan `CANCELLED_BY_REQUESTER` pada enum tiket dan state machine. PROPOSED: `POST /api/tickets/:id/cancel` dengan expectedVersion dan Idempotency-Key; requester ownership diperiksa. Hanya waiting sebelum cutoff; terminal tidak dapat dibatalkan. Release seluruh lock, audit, notifikasi dosen terkait dan Kaprodi jika relevan dalam transaksi yang sama. Verify: bukan pengaju ditolak; cancel dua kali tidak menggandakan efek; cancel versus approval hanya satu pemenang.

### R-05 — Staged schedule editor (FR-SCHED-04)

PROPOSED: `POST /api/schedules/:id/placements/batch` menerima baseVersion dan perubahan `{sessionId, roomId, dayOfWeek, startMinute}` yang dibutuhkan (durasi berasal dari domain). Server membangun final candidate dari snapshot aktual dan seluruh diff; validasi kombinasi akhir, bukan commit per langkah. Tidak ada partial write. Kembalikan version, status, assigned/unassigned dan laporan konflik terstruktur. Gunakan satu idempotency key per batch logis; retry identik memakai key sama, payload baru key baru. Frontend command history undo/redo untuk lokal sebelum commit; conflict 409 mengambil snapshot terbaru, mempertahankan intent dan meminta review ulang. Verify: batch dengan satu pelanggaran rollback; valid final candidate, duplicate ID dan stale version diuji.

### R-06 — Import preview / validate / commit (FR-SCHED-02)

PROPOSED: `POST /api/import/preview` (multipart) memakai parser/validator yang sama dengan `POST /api/import/batch`, mengembalikan counts, errors (sheet/row/column/code/message), file digest dan master data version; tanpa write master data. Commit mengirim ulang file dan preview version/digest, memeriksa kecocokan, melakukan validasi ulang terhadap data aktual dalam protokol transaksi, lalu commit atomik. Tidak perlu temporary upload database jika ukuran dan alur memungkinkan upload ulang. Preview yang stale atau file berbeda harus divalidasi ulang. Verify: invalid row → 0 write; valid preview lalu perubahan master → conflict; commit sukses atomik.

### R-07 — Solver execution status (FR-SCHED-03)

PROPOSED: `POST /api/solver/generate` memulai job, mengembalikan job ID; status dapat dibaca setelah navigasi (contoh `GET /api/solver/jobs/:id`) dengan status queued/running/succeeded/failed dan tahap aktual bila tersedia, error terstruktur, seed dan snapshot version. Persistensi status pekerjaan minimum di database agar tidak bergantung pada halaman. Eksekusi tidak memblokir server HTTP; pilih mekanisme runtime berdasarkan profiling dan uji event loop. Satu job aktif per jadwal; commit hasil hanya jika input snapshot masih berlaku. Kegagalan/interupsi menghasilkan status yang dapat dipulihkan, tidak meninggalkan GENERATING tanpa batas; kebijakan retry dan pemulihan startup perlu review. Gunakan polling status atau SSE yang sudah ada, bukan dua sistem paralel jika tidak diperlukan. Tidak menampilkan persen palsu. Verify: navigasi saat running, partial success, job failure, restart, duplicate generate, stale input.

### R-08 — Guided placement dan rekomendasi (FR-SCHED-04/07/08)

Gunakan fungsi validator murni yang sama sejauh dapat dibagi tanpa I/O; server authoritative. Rekomendasi BAAK mengevaluasi snapshot dan diff lokal yang dikirim sebagai input read-only; Dosen hanya melihat kandidat yang valid dan data yang diizinkan. Reschedule/swap permanen memeriksa semua instance efektif (termasuk perubahan insidental yang telah berlaku); jika kebijakan interaksi insidental/permanen ambigu, blokir kandidat yang tidak dapat dibuktikan valid sampai kebijakan disepakati. Jangan mengekspos KRS individu berlebihan; sediakan reason code dan data minimum sesuai RBAC. Verify: guided tanpa drag, slot valid, stale result, satu minggu konflik.

### R-09 — Persistensi notifikasi dan sinkronisasi (FR-SCHED-06/11)

PROPOSED: tabel `notifications` (id, recipientUserId FK, kind, resourceType/id, createdAt, readAt nullable, eventId, payload minimal); index recipient/createdAt, unique recipient/eventId. Action state berasal dari objek aktual, bukan readAt. Endpoint daftar paginated, filter unread/action, mark-read hanya milik akun. Gunakan event ID dan resource version untuk dedup/ordering; SSE per pengguna/role yang berhak. Pada reconnect, ambil snapshot kalender dan daftar notifikasi, buffer event yang tiba selama fetch lalu terapkan hanya versi lebih baru; jangan nyatakan synced sebelum snapshot terverifikasi. SSE pasca-commit yang hilang dapat dipulihkan melalui snapshot dan notifikasi persisten; tidak menjamin push saat offline. Verify: offline, reconnect, duplicate/out-of-order event, read vs action, cross-account denial.

### R-10 — User preferences (FR-SCHED-12)

PROPOSED: `user_preferences` satu baris per user (FK unik), calendarMode nullable, density, motion, ambience, version. API GET/PATCH `/api/me/preferences` hanya self; TypeBox enum dan boolean, optimistic update jika diperlukan. Null mode berarti default adaptif perangkat, bukan daily universal. `prefers-reduced-motion` selalu mengalahkan preferensi tersimpan; tidak menyimpan theme builder. Verify: perangkat berbeda, defaults, invalid enum, role/user isolation.

### R-11 — Single-role auth (FR-SCHED-13)

`users.role` wajib non-null, satu dari empat enum, divalidasi schema dan server. Login/refresh mengembalikan identitas/role aktual. Jangan menambah mapping multi-role atau role switcher. Route guards adalah UX; RBAC dan object authorization diterapkan pada API dan SSE. Periksa scope prodi/kelas/KRS. Verify: satu role, invalid role, akses route/API privat oleh role lain.

### R-12 — Administrative recovery (FR-SCHED-13)

**BLOCKED POLICY:** petugas khusus yang berwenang, cara verifikasi identitas dan penyerahan kredensial sementara belum disepakati. Tidak otomatis memberikan reset kepada semua BAAK; endpoint reset tidak boleh diaktifkan sebelum keputusan RBAC/operasional. Rancangan teknis: change-password memverifikasi sandi saat ini; administrative reset memerlukan autentikasi petugas, bukti verifikasi sesuai prosedur, audit tanpa password/token, hash Argon2id. Cabut refresh token dan invalidate access JWT yang masih aktif (PROPOSED: auth/session version server, diperiksa di middleware; jangan hanya revoke refresh); putus/revalidasi stream privat yang masih hidup. Mekanisme temporary credential dan force-change masih kandidat. Verify: unauthorized reset, old tokens/stream rejected, audit redacted. Tidak ada email recovery/SSO MVP.

### R-13 — Role-scoped export (FR-SCHED-06)

API menerima format pdf/xlsx, scope week/semester dan filter administratif allowlist. Server memperoleh akun dan scope sendiri; tidak percaya userId/role dari klien. Query snapshot transaksi read konsisten atas jadwal PUBLISHED dan perubahan efektif; tidak menyertakan draf lokal. PDF identitas ORBIT ramah cetak untuk MVP, ITERA untuk enterprise; Excel typed rows. Sertakan periode, waktu snapshot WIB, cakupan dan versi bila tersedia. Verify: 16 minggu, insidental/permanen, filter admin, denied cross-user, concurrent update tidak mencampur versi.

### R-14 — Change history, decision history dan audit (FR-SCHED-05–11)

Gunakan audit log yang sudah direncanakan sebagai dasar, jangan membuat event-sourcing baru. Kontrak minimum: eventId, actorId, action, resourceId/type, timestamp UTC, before/after domain-relevant, reason nullable, affected scope/week, version. Query projection terotorisasi untuk change history personal (hanya perubahan berlaku), decision history Kaprodi dan audit read-only BAAK. Sort waktu publikasi terbaru dengan stable tie-break; filter sesuai FDD. Redaksi data pribadi dan kredensial. Kebijakan retensi detail history selain audit permanen masih terbuka. Verify: riwayat before/after akurat, hanya pihak relevan bisa baca.

### R-15 — Catatan keputusan (FR-SCHED-05/07/08)

Master reject/revision dan Kaprodi reject tiket memerlukan alasan nonkosong setelah trim; approve note opsional. Jangan mengubah isi request sepihak. Batas panjang maksimum dan kewajiban alasan peer rejection belum diputuskan; gunakan schema setelah disetujui. Store bersama keputusan/audit dan tampilkan sesuai akses. Verify: reject tanpa alasan gagal, approve tanpa catatan valid.

### R-16 — Statistics dan impact preview (FR-SCHED-05/07/08)

Sediakan DTO agregasi untuk periode/version yang sama dengan review, counts per hari, per ruang, per dosen, completeness, jumlah pelanggaran, impact before/after dan minggu terdampak. PROPOSED definisi (perlu review): keterisian ruang = menit reservasi ruang (termasuk buffer yang memakan kapasitas) dalam waktu operasional yang dapat digunakan / menit operasional yang dapat digunakan setelah blackout; pisahkan menit mengajar dan buffer, denominator 0 → N/A. Beban mengajar = jumlah menit sesi mengajar (tanpa buffer), bukan penjumlahan SKS sebagai jam; peserta terdampak = distinct NIM dari sesi terdampak (union untuk swap), pertemuan = jumlah instance yang berubah. Laporkan periode dan denominator, jangan menilai distribusi sebagai hard constraint baru. Verify: blackout/buffer/denominator nol, distinct participant, minggu 5–16, snapshot konsisten. Definisi final belum disepakati.

### R-17 — SSE transport dan auth (FR-SCHED-06/11/13)

Kontrak lama menyatakan native EventSource + short-lived token bukan query string, tetapi tidak menentukan cara pengiriman token; native EventSource tidak mendukung arbitrary Authorization header. PROPOSED: pertahankan endpoint `POST /api/events/sse-token`, gunakan fetch-stream SSE adapter dengan header Authorization, TLS, scope user, expiry dan validasi auth/session version. Adapter mengelola framing SSE, abort saat logout, reconnect/backoff, pembaruan token dan snapshot recovery. Tidak mencatat token ke log atau URL. Alternatif same-origin secure HttpOnly cookie dapat dipilih saat review; jangan implementasikan kedua metode tanpa kebutuhan. Verify: expired/revoked token, parser chunk boundaries, reconnect, auth isolation. Keputusan metode masih kandidat.

### R-18 — UI tokens, state, accessibility dan CI (FDD-12–19/26–28)

- Panda cva: brand/surface/feedback/calendar tokens terpisah; gunakan nilai FDD sebagai kandidat, uji kontras WCAG AA sebelum freeze. Jangan gunakan white-on-gold tanpa verifikasi. Calendar domain, interaction, operational dan synchronization state orthogonal.
- CSS grid coordinate 5 menit, garis visual per jam, posisi event presisi; 44×44 CSS px hanya pada target interaktif, bukan tinggi tiap tick. Alternatif guided/keyboard; render sesi dan garis, tidak perlu 660 elemen interaktif.
- Satu calendar core, shell, shared primitive; role-specific composition, mobile-first/container queries, adaptive panels, semantic motion dan reduced-motion. Headless library dan browser runner dipilih setelah kompatibilitas/aksesibilitas diuji. Jangan memperkenalkan abstraksi spekulatif.
- Tambahkan frontend unit suite ke `task test:unit` yang sebelumnya hanya API; browser acceptance suite untuk FDD AC-01–23, keyboard/touch/screen reader checks dan kontras. LCP ≤2,5s, INP ≤200ms, CLS ≤0,1 dan feedback ≤100ms tetap CANDIDATE, bukan bukti lulus. Catat kondisi pengukuran.

### R-19 — Routing, shared shell dan session state (FDD-01–11/20–25)

PROPOSED route grouping: `/` landing, `/login`, private workspace per role, shared notification/profile/settings routes dan contextual export. Redirect authenticated user sesuai role; deep link melewati session/authorization guard. Satu responsive shell dengan bottom bar/drawer atau sidebar; FDD menentukan sitemap dan screen composition. Session state terisolasi per akun; minggu/filter dan draf non-kredensial dipertahankan selama sesi. PROPOSED simpan draf privat di memori aplikasi untuk reauth in-place, pulihkan hanya jika akun sama; hapus pada logout/account change; tidak menjanjikan pemulihan setelah browser ditutup atau reload penuh. Jangan menyimpan password atau token dalam draft; bila persistence lintas reload dibutuhkan, review threat model dahulu. HTTP 409 membedakan version conflict vs idempotency mismatch; timeout verifikasi hasil dan retry identik dengan key sama. 401 refresh/reauth, 403 explain, SSE stale ≠ HTTP offline. No offline mutation queue. Verify: role entry, deep link, auth expiry, cross-account draft leakage, dirty navigation, state recovery.

## 5. Ordered reconciliation backlog (setelah baseline 5 sprint)

Urutan berikut adalah paket pekerjaan; pecah setiap paket menjadi task satu file/simbol sesuai aturan §3 sebelum eksekusi. Path test baru belum dipastikan dan nama test berikut adalah target skenario, bukan klaim sudah ada. Dependensi kebijakan yang terbuka tidak boleh dianggap selesai oleh executor.

| Paket | Dependensi | Register | Pekerjaan / acceptance utama |
|---|---|---|---|
| RC-01 | — | R-11, R-01, R-04, R-09, R-10, R-14 | Audit source/schema aktual; migrasi enum, role, reservasi, notifikasi, preferensi dan audit yang benar-benar belum ada; integration test DB/rollback. |
| RC-02 | RC-01 | R-01, R-04, R-15 | Implementasi transaksi lifecycle tiket, cutoff, cancel, revalidation, audit; concurrency tests. |
| RC-03 | RC-01 | R-02, R-03, R-05, R-06 | Gate submit/publish, reopen, batch editor, preview import; stale version dan atomic rollback tests. |
| RC-04 | RC-03 | R-07, R-08 | Job status solver, validasi guided/recommendation; partial/failure/reconnect tests. |
| RC-05 | RC-01, RC-02 | R-09, R-10, R-14, R-16 | Query notifikasi, preferences, history, stats dan impact; review definisi statistik sebelum freeze; RBAC tests. |
| RC-06 | RC-01, kebijakan reset dan transport disetujui | R-11, R-12, R-17 | Auth/recovery/SSE auth, revocation, reconnect; jika kebijakan reset belum siap, pisahkan fitur reset sebagai blocked. |
| RC-07 | RC-02, RC-03 | R-13 | Ekspor resmi snapshot role-scoped; integration tests format, scope dan konsistensi. |
| RC-08 | RC-03–07 sesuai fitur | R-18, R-19, R-05, R-08 | Shared shell/calendar/components dan seluruh workspace FDD; implementasi bertahap, guided interactions, state recovery. |
| RC-09 | RC-08 | R-01–R-19 | Frontend CI unit + browser acceptance, audit WCAG, usability/performance dan security/concurrency; catat hasil nyata. |

### 5.1 Traceability tambahan

| Requirement | Design / register | Acceptance utama |
|---|---|---|
| FR-SCHED-11 | R-09, R-14, R-17 | FDD AC-14/16/18; notifikasi offline dan RBAC history |
| FR-SCHED-12 | R-10, R-18 | FDD AC-19; preferensi lintas perangkat, reduced-motion |
| FR-SCHED-13 | R-11, R-12, R-17, R-19 | FDD AC-01/20; role tunggal, reset, revocation |

FR-SCHED-01–10 mempertahankan traceability §1.5 dan memperoleh tambahan acceptance sesuai R-01–R-19 serta FDD §10. CI hijau untuk v1.0 tidak membuktikan acceptance revisi.

## 6. Konflik dokumen, scope dan keputusan terbuka

- `tech stack.md` v1.0 tidak diubah dalam paket PRD/TDD ini: §4 TTL SOFT_LOCK 15 menit disupersesi R-01; §5/§10 transport EventSource perlu diselaraskan setelah R-17 dipilih; §5 minHeight 44px pada slot dan warna/state harus mengikuti R-18/FDD. Struktur direktori tambahan mengikuti kebutuhan nyata; tidak membuat proyek baru.
- FDD v1.0 tetap baseline UX; §11 register historis menunjuk kebutuhan rekonsiliasi. Register sudah dipetakan di TDD ini, tetapi belum semuanya siap implementasi.
- OPEN: otoritas/prosedur reset, alasan peer rejection, definisi statistik, detail retensi draf/history, reopen saat job/review aktif, interaksi perubahan insidental dan permanen, pemilihan SSE transport, headless library, browser test runner, token kontras dan hasil profiling. Jangan menyembunyikan keputusan ini sebagai implementasi final.
- Tidak ada perubahan pada stack utama, algoritma solver inti, scope akademik atau kewajiban hard constraint. Rincian kandidat tidak boleh memperluas fitur di luar FDD/PRD.
- Status v1.1: rekonsiliasi spesifikasi tertulis selesai untuk seluruh 19 register; review teknis, source audit, migration, eksekusi test dan validasi empiris belum dilakukan.
