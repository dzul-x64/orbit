Berikut adalah dokumen **Perencanaan Tech Stack & Arsitektur Sistem Lengkap** untuk proyek **ORBIT (_Operational Rescheduling & Batch Instruction Timetabling_)**, yang telah diselaraskan sepenuhnya dengan _Golden Standard_, aturan akademik ITERA, serta integrasi **Panda CSS** untuk _type-safety_ murni.

---

# BLUEPRINT ARSITEKTUR & TECH STACK: SISTEM ORBIT

**Versi:** 1.0-PROD  
**Dokumen Acuan:** SKPL GL01 ITERA, Golden Standard TypeScript Engineering  
**Pola Arsitektur:** Functional Core, Imperative Shell (FC/IS) & Clean Architecture 4-Ring Model

---

## 1. Prinsip Desain & Rekayasa Inti

1. **Zero-Tolerance Invariant Enforcement:** Seluruh batasan akademik (_hard constraints_: bentrok 0%, SKS diskrit 50m/170m, buffer ruangan 15m, blackout windows, dan pemecahan SKS >3) dikunci di level komputasi bitwise sebelum menyentuh basis data.
2. **Functional Core, Imperative Shell (FC/IS):** Logika solver deterministik dan kalkulator bentrok 100% murni (_pure mathematical functions_, 0 I/O, tanpa dependensi framework/DB). Seluruh I/O, transaksi basis data, dan HTTP berada di _Imperative Shell_.
3. **End-to-End Type-Safety Tanpa String Literals:** Validasi runtime backend menggunakan **TypeBox**, query basis data menggunakan **Drizzle ORM**, dan styling frontend menggunakan **Panda CSS** (berbasis _codegen_ TypeScript murni, tanpa string class tak bertipe).
4. **Defensive Concurrency & Non-Blocking Reactivity:**
   - Backend: _Optimistic Locking_ (`version` integer) + _SHA-256 Idempotency Engine_.
   - Frontend: _Fine-Grained Reactivity_ SolidJS (_Zero Virtual DOM_) dengan _Signal Isolation_ (`untrack()`, `on({ defer: true })`).
5. **Guard Clauses Only (Biome Standard):** Kontrol alur kode datar (_flat control flow_), zero `if-else`, zero _unawaited_ `forEach`, dan zero _parameter mutation_.

---

## 2. Spesifikasi Matriks Tech Stack Terpadu

```
+--------------------------------------------------------------------------------------------------+
|                                    ORBIT FULL-STACK TIERS                                        |
+---------------------+-------------------------------+--------------------------------------------+
| TIER                | TEKNOLOGI                     | PERAN & KARAKTERISTIK TEKNIS               |
+---------------------+-------------------------------+--------------------------------------------+
| Runtime Engine      | Bun v1.4+                     | Native TS execution, sub-ms test runner,   |
|                     |                               | native Argon2id & Web Crypto primitives.   |
+---------------------+-------------------------------+--------------------------------------------+
| Bahasa & Kompiler   | TypeScript v5.x/6.x           | Super-strict tier (noUncheckedIndexedAccess|
|                     |                               | exactOptionalPropertyTypes, zero any).     |
+---------------------+-------------------------------+--------------------------------------------+
| Backend Framework   | ElysiaJS v1.4+                | High-throughput HTTP API, RBAC macro guard,|
|                     |                               | Server-Sent Events (SSE) notification.     |
+---------------------+-------------------------------+--------------------------------------------+
| Schema Validation   | TypeBox v0.34+                | Single Source of Truth DTO & payload SSE.  |
+---------------------+-------------------------------+--------------------------------------------+
| Basis Data Relasional| MariaDB v12.x / v13.x        | InnoDB Engine, ACID, Row-Level Locking,    |
|                     | (Rolling Stable GA)           | utf8mb4_unicode_ci collation.             |
+---------------------+-------------------------------+--------------------------------------------+
| ORM & Migrasi       | Drizzle ORM v0.45+            | Type-safe SQL builder, connection pool via |
|                     | Drizzle Kit v0.31+            | mysql2/promise, ON DELETE RESTRICT schema. |
+---------------------+-------------------------------+--------------------------------------------+
| Frontend UI Engine  | SolidJS v1.9+                 | Zero-VDOM, fine-grained DOM compilation,   |
|                     |                               | 0 ms reconciliation overhead.              |
+---------------------+-------------------------------+--------------------------------------------+
| Styling & Design    | Panda CSS v2.x (Latest)       | Zero-runtime CSS-in-JS, compile-time type- |
|                     | (@pandacss/vite, jsx: solid)  | safe tokens & recipes (cva), Biome-ready.  |
+---------------------+-------------------------------+--------------------------------------------+
| Build Tool & Client | Vite v6.x                     | ESM Bundler, relative pathing (base: './') |
+---------------------+-------------------------------+--------------------------------------------+
| Linter & Formatter  | Biome v2.x                    | Rust-based sub-100ms linter, anti-race     |
|                     |                               | condition, guard-clause enforcement.       |
+---------------------+-------------------------------+--------------------------------------------+
| Task Runner & CI    | Task (Taskfile.yml) 3.x       | 2-Way CI Bridge (5-Gate Master Pipeline).  |
+---------------------+-------------------------------+--------------------------------------------+
| Container Engine    | OCI (Podman / Docker)         | Multi-stage non-root container runner.     |
+--------------------------------------------------------------------------------------------------+
```

---

## 3. Topologi Sistem & Aliran Data

```
[ BROWSER CLIENT: Desktop / Tablet / Smartphone ]
       │
       │ HTTPS / TLS 1.3 (JSON REST API + SSE)
       ▼
┌─────────────────────────────────────────────────────────────────────────────────┐
│ ELYSIAJS HTTP & SSE GATEWAY (Port 3000)                                         │
│ ├─ CORS & Security Headers (TLS 1.3)                                            │
│ ├─ Dual JWT Authentication (12h Access / 3d Refresh)                            │
│ ├─ Idempotency Engine (SHA-256 Payload Hash + Cache TTL)                       │
│ └─ RBAC Macro Guards: [BAAK, KAPRODI, DOSEN, MAHASISWA]                         │
└────────┬────────────────────────────────────────────────────────┬───────────────┘
         │                                                        │
         ▼ (Data Ingestion & Solver Requests)                     ▼ (Schedule Updates)
┌──────────────────────────────────────┐                ┌─────────────────────────┐
│ IMPERATIVE SHELL                     │                │ REAL-TIME EVENT STREAM  │
│ ├─ Atomic Importer (SheetJS)         │                │ └─ SSE Channel via      │
│ ├─ Reschedule & Soft-Lock Manager    │                │    ElysiaJS EventStream │
│ ├─ Direct Swap (Mutual Consent SM)   │                └───────────▲─────────────┘
│ └─ Background SLA Worker (H-1 Cron)  │                            │
└────────┬─────────────────────────────┘                            │ Broadcast
         │ Calls                                                    │ Trigger
         ▼                                                          │
┌──────────────────────────────────────┐                ┌───────────┴─────────────┐
│ FUNCTIONAL CORE (Pure Logic, 0 I/O)  │                │ PERSISTENCE LAYER       │
│ ├─ 660-bit BigInt Bitmask Engine     │──Validates────►│ MariaDB (InnoDB Engine) │
│ ├─ Mulberry32 PRNG (Fixed Seed)      │                │ ├─ Master Curriculum    │
│ ├─ Static Conflict Graph (KRS NIMs)  │◄──Read/Write───│ ├─ Schedules & Slots    │
│ ├─ SKS Splitter (2+2, 3+2 logic)     │                │ ├─ Reschedule/Swap (v)  │
│ └─ CSP Backtracking + MRV Heuristic  │                │ └─ Idempotency Records  │
└──────────────────────────────────────┘                └─────────────────────────┘
```

---

## 4. Arsitektur Backend (FC/IS Tier)

### A. Functional Core (`apps/api/src/domain/`)

Modul ini dilarang keras mengimpor I/O atau basis data. Semua input adalah parameter murni.

- **`solver/bitmask.ts`**:
  - Mengonversi waktu operasional (Senin–Jumat, 07.00–18.00 WIB) ke dalam **660 bit diskrit** (1 tick = 5 menit, 132 tick/hari).
  - Operasi bentrok $O(1)$ di level CPU: `(maskA & maskB) !== 0n`.
  - Invarian Buffer 15 menit: Reservasi ruangan otomatis menambahkan 3 tick ekstra (`durationTicks + 3`).
- **`solver/prng.ts`**:
  - Algoritma **Mulberry32** dengan input `seed: number` untuk menjamin reproduktifitas alokasi 100% konsisten.
- **`solver/graph.ts`**:
  - Membangun _Adjacency Conflict Graph_ biner antara sesi kuliah berdasarkan irisan dosen dan irisan KRS mahasiswa (NIM).
- **`invariants/sks-splitter.ts`**:
  - Memecah mata kuliah > 3 SKS secara otomatis (4 SKS $\to$ 2+2, 5 SKS $\to$ 3+2) dan menyematkan tag `siblingId` agar dilarang dijadwalkan pada hari yang sama.
- **`invariants/blackout.ts`**:
  - Mengompilasi `BLACKOUT_MASK` konstan (Senin–Kamis 12.00–13.00, Jumat 11.30–13.30).

### B. Imperative Shell (`apps/api/src/services/` & `routes/`)

- **`services/import.service.ts`**:
  - Memvalidasi spreadsheet via TypeBox.
  - Menjalankan _Strict Atomic Transaction_: Jika ditemukan 1 baris cacat, seluruh commit dibatalkan total (`ROLLBACK`).
- **`services/reschedule.service.ts`**:
  - Menghitung rekomendasi slot kosong ($\le 2.0$ detik) dengan melakukan bitwise OR terhadap bitmask seluruh mahasiswa di kelas terkait.
  - Mengelola `SOFT_LOCK` dengan TTL 15 menit untuk mengunci slot sementara saat dosen memilih rekomendasi.
- **`services/sla-worker.service.ts`**:
  - Background worker yang mengevaluasi seluruh tiket berstatus `WAITING_APPROVAL`.
  - Tepat pukul **00.00 WIB pada hari pelaksanaan (H-0)**, tiket yang belum disetujui Kaprodi diubah otomatis menjadi `AUTO_EXPIRED`.

---

## 5. Arsitektur Frontend: 4-Ring Clean Architecture (SolidJS + Panda CSS)

```
        +------------------------------------------------------------+
        | RING 3: PRESENTATION (SolidJS Views, Components, Recipes)  |
        +-----------------------------+------------------------------+
                                      |
        +-----------------------------v------------------------------+
        | RING 2: INFRASTRUCTURE (API Client, SSE Adapter, Storage)  |
        +-----------------------------+------------------------------+
                                      |
        +-----------------------------v------------------------------+
        | RING 1: SERVICES (Headless Clash Sensor, Grid Math)        |
        +-----------------------------+------------------------------+
                                      |
        +-----------------------------v------------------------------+
        | RING 0: DOMAIN (Contracts, Grid Constants, SKS Types)      |
        +------------------------------------------------------------+
```

### Ring 0: Domain (`apps/web/src/domain/`)

- Mendefinisikan tipe murni tanpa ketergantungan framework: `TimeSlot`, `CourseSession`, `Room`, `ClashReport`, `UserRole`.
- Konstanta ukuran grid: `START_HOUR = 7`, `END_HOUR = 18`, `DAYS = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat"]`.

### Ring 1: Services (`apps/web/src/services/`)

- **`clash-sensor.ts`**: Komputasi bitmask di sisi client. Saat pengguna men-_drag_ kartu kelas `UNASSIGNED`, sensor ini memvalidasi bentrok ke slot target secara lokal ($0\text{ ms}$ delay) tanpa menembak HTTP API.
- **`grid-calculator.ts`**: Mengonversi jam mulai dan durasi menit ke dalam koordinat baris CSS Grid (`grid-row-start`, `grid-row-end`).

### Ring 2: Infrastructure (`apps/web/src/infrastructure/`)

- **`api-client.ts`**: Wrapper fetch dengan injeksi otomatis token JWT dan header `Idempotency-Key` (UUIDv4) pada setiap mutasi POST/PUT.
- **`sse-client.ts`**: Adapter `EventSource` dengan _auto-reconnect_ dan _exponential backoff_ untuk menangkap siaran perubahan jadwal.

### Ring 3: Presentation (`apps/web/src/presentation/`)

- **Komponen Kalender Matriks (`TimeGrid.tsx`)**:
  - Menggunakan CSS Grid murni via Panda CSS.
  - **Signal Hygiene**: Menggunakan `untrack()` pada posisi drag dan `on(..., { defer: true })` agar pembaruan visual tidak memicu re-render pada seluruh 660 sel kalender.
- **Panda CSS Type-Safe Recipes (`slot.recipe.ts`)**:
  - Mengatur status visual komponen kalender dengan _zero-runtime overhead_.

```typescript
// apps/web/src/presentation/components/calendar/slot.recipe.ts
import { cva } from "@/styled-system/css";

export const slotRecipe = cva({
  base: {
    minHeight: "44px", // Aksesibilitas: Minimum mobile tap target
    position: "relative",
    borderRadius: "sm",
    transition: "background-color 0.15s ease, border-color 0.15s ease",
  },
  variants: {
    state: {
      AVAILABLE: {
        bg: "neutral.50",
        border: "1px dashed",
        borderColor: "neutral.200",
        _hover: { bg: "emerald.50", borderColor: "emerald.400" },
      },
      OCCUPIED: {
        bg: "orbit.gold",
        color: "white",
        boxShadow: "sm",
      },
      SOFT_LOCKED: {
        bg: "amber.100",
        color: "amber.900",
        border: "1px dashed",
        borderColor: "amber.500",
      },
      BLACKOUT: {
        bg: "neutral.200",
        cursor: "not-allowed",
        opacity: 0.5,
      },
      CLASH_DANGER: {
        bg: "red.100",
        color: "red.900",
        border: "2px solid",
        borderColor: "red.600",
      },
    },
  },
  defaultVariants: {
    state: "AVAILABLE",
  },
});
```

---

## 6. Skema Basis Data Relasional & Persistensi (Drizzle ORM)

Skema relasional MariaDB dikonfigurasi dengan **Optimistic Locking** (`version`), penghapusan ketat (`ON DELETE RESTRICT`), dan tabel idempotensi.

```typescript
// apps/api/src/db/schema/schedules.ts
import { mysqlTable, varchar, int, timestamp, text, uniqueIndex } from "drizzle-orm/mysql-core";
import { sql } from "drizzle-orm";

// 1. Master Jadwal Perkuliahan
export const masterSchedules = mysqlTable("master_schedules", {
  id: varchar("id", { length: 36 })
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  academicYear: varchar("academic_year", { length: 9 }).notNull(), // e.g. "2026/2027"
  semester: varchar("semester", { length: 6 }).notNull(), // "GANJIL" | "GENAP"
  status: varchar("status", { length: 20 }).notNull().default("DRAFT"), // DRAFT, REVIEW_KAPRODI, PUBLISHED
  randomSeed: int("random_seed").notNull(),
  version: int("version").notNull().default(1), // Optimistic Lock
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// 2. Alokasi Slot Sesi Kuliah
export const scheduleSlots = mysqlTable("schedule_slots", {
  id: varchar("id", { length: 36 })
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  scheduleId: varchar("schedule_id", { length: 36 })
    .notNull()
    .references(() => masterSchedules.id, { onDelete: "restrict" }),
  sessionId: varchar("session_id", { length: 36 }).notNull(),
  roomId: varchar("room_id", { length: 36 }).notNull(),
  dayOfWeek: int("day_of_week").notNull(), // 0 = Senin, ..., 4 = Jumat
  startMinute: int("start_minute").notNull(), // Menit dari 07.00
  durationMinutes: int("duration_minutes").notNull(),
  version: int("version").notNull().default(1),
});

// 3. Tiket Dynamic Reschedule
export const rescheduleTickets = mysqlTable("reschedule_tickets", {
  id: varchar("id", { length: 36 })
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  slotId: varchar("slot_id", { length: 36 })
    .notNull()
    .references(() => scheduleSlots.id, { onDelete: "restrict" }),
  lecturerId: varchar("lecturer_id", { length: 36 }).notNull(),
  type: varchar("type", { length: 15 }).notNull(), // "INCIDENTAL" | "PERMANENT"
  targetRoomId: varchar("target_room_id", { length: 36 }).notNull(),
  targetDate: timestamp("target_date").notNull(),
  targetStartMinute: int("target_start_minute").notNull(),
  status: varchar("status", { length: 25 }).notNull().default("WAITING_KAPRODI_APPROVAL"),
  version: int("version").notNull().default(1),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// 4. Tabel Idempotensi (Anti Double-Submission)
export const idempotencyKeys = mysqlTable("idempotency_keys", {
  key: varchar("key", { length: 64 }).primaryKey(),
  requestHash: varchar("request_hash", { length: 64 }).notNull(),
  responseStatus: int("response_status").notNull(),
  responseBody: text("response_body").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});
```

---

## 7. Pola Konkurensi & Keamanan

### A. Alur Optimistic Locking (Pencegahan Rebutan Slot)

Setiap mutasi jadwal (approval Kaprodi, eksekusi swap) memvalidasi kolom `version`:

```typescript
export async function approveTicketAtomic(
  tx: Transaction,
  ticketId: string,
  currentVersion: number,
) {
  const [result] = await tx
    .update(rescheduleTickets)
    .set({
      status: "APPROVED",
      version: sql`${rescheduleTickets.version} + 1`,
      updatedAt: new Date(),
    })
    .where(and(eq(rescheduleTickets.id, ticketId), eq(rescheduleTickets.version, currentVersion)));

  // Guard Clause: Lempar 409 jika versi tidak cocok (sudah diubah transaksi lain)
  if (result.affectedRows === 0) {
    throw new AppError(
      "CONFLICT",
      "Data telah dimodifikasi oleh proses lain. Silakan muat ulang.",
      409,
    );
  }
}
```

### B. Alur Idempotensi 24 Jam (SHA-256)

Setiap mutasi dari frontend wajib menyertakan header `Idempotency-Key`:

1. Hitung SHA-256 dari `METHOD + PATH + BODY`.
2. Periksa basis data:
   - Kunci ditemukan & hash cocok $\to$ Kembalikan respons tersimpan (_cached response_) secara instan.
   - Kunci ditemukan & hash beda $\to$ Lempar HTTP 409 Conflict.
   - Kunci baru $\to$ Jalankan mutasi dan simpan respons di tabel `idempotency_keys` dalam satu batas transaksi ACID.

---

## 8. Struktur Direktori Proyek Monorepo Lengkap

```text
orbit/
├── Taskfile.yml                         # 2-Way CI Bridge (5-Gate Engine)
├── biome.json                           # Aturan Biome (guard clauses, noDelete, noForEach)
├── typedoc.json                         # Validasi integritas dokumentasi kode API
├── compose.yaml                         # Multi-container local compose (MariaDB + API + Web)
├── package.json                         # Workspace monorepo definition
│
├── apps/
│   ├── api/                             # BACKEND SERVICE (Bun + ElysiaJS + Drizzle)
│   │   ├── Containerfile                # Multi-stage runner (non-root bun)
│   │   ├── docker-entrypoint.sh         # DB ping loop -> migrate -> seed -> exec bun
│   │   ├── drizzle.config.ts            # Drizzle Kit config
│   │   ├── tsconfig.json                # TypeScript strict config (bun-types)
│   │   └── src/
│   │       ├── index.ts                 # Server entry point & OpenAPI config
│   │       ├── domain/                  # FUNCTIONAL CORE (Pure Logic, 0 I/O)
│   │       │   ├── solver/
│   │       │   │   ├── bitmask.ts       # 660-bit BigInt manipulation & buffer 15m
│   │       │   │   ├── prng.ts          # Mulberry32 deterministic PRNG
│   │       │   │   ├── graph.ts         # Static conflict graph builder
│   │       │   │   └── csp-solver.ts    # Backtracking, MRV heuristic, forward checking
│   │       │   ├── invariants/
│   │       │   │   ├── sks-splitter.ts  # Pemecahan SKS (>3 SKS)
│   │       │   │   └── blackout.ts      # Jendela blackout (Dzuhur & Sholat Jumat)
│   │       │   └── parser/
│   │       │       └── sheet-schema.ts  # TypeBox schema untuk file spreadsheet
│   │       ├── services/                # IMPERATIVE SHELL
│   │       │   ├── solver.service.ts    # Pemuat DB, orkestrator solver, penyimpan draft
│   │       │   ├── import.service.ts    # SheetJS parser dengan transaksi atomik all-or-nothing
│   │       │   ├── reschedule.service.ts# Rekomendasi slot bebas bentrok & soft-lock
│   │       │   ├── swap.service.ts      # Mutual Consent state machine
│   │       │   └── sla-worker.service.ts# H-1 background worker (AUTO_EXPIRED cron)
│   │       ├── db/                      # PERSISTENCE LAYER
│   │       │   ├── index.ts             # mysql2 connection pool & Drizzle client
│   │       │   ├── migrate.ts           # Runner migrasi Drizzle
│   │       │   ├── seed.ts              # Seeder data pengujian awal
│   │       │   └── schema/              # Definisi tabel Drizzle ORM
│   │       │       ├── master.ts        # rooms, courses, lecturers, students
│   │       │       ├── schedules.ts     # master_schedules, schedule_slots
│   │       │       ├── tickets.ts       # reschedule_tickets, swap_tickets
│   │       │       └── idempotency.ts   # idempotency_keys
│   │       └── routes/                  # TRANSPORT & RBAC
│   │           ├── auth.routes.ts       # Dual JWT, Argon2id
│   │           ├── solver.routes.ts     # Generate & unassigned allocation
│   │           ├── import.routes.ts     # Upload & parse Excel/CSV
│   │           ├── reschedule.routes.ts # Permohonan kuliah pengganti
│   │           ├── swap.routes.ts       # Pertukaran jadwal dosen
│   │           ├── approval.routes.ts   # Dasbor verifikasi Kaprodi
│   │           └── events.routes.ts     # SSE stream (/events/stream)
│   │
│   └── web/                             # FRONTEND CLIENT (SolidJS + Panda CSS + Vite)
│       ├── Containerfile                # Multi-stage runner (Nginx unprivileged)
│       ├── vite.config.ts               # Vite 6 + @pandacss/vite + solidPlugin
│       ├── panda.config.ts              # Panda CSS config (jsxFramework: 'solid')
│       ├── tsconfig.json                # TypeScript frontend strict config
│       ├── index.html
│       ├── styled-system/               # GENERATED: Panda CSS typed artifacts
│       └── src/
│           ├── index.tsx                # Bootstrap & root router
│           ├── index.css                # @layer preflight, base, tokens, recipes
│           ├── domain/                  # RING 0: DOMAIN LAYER
│           │   ├── models.ts            # Tipe antarmuka murni
│           │   └── constants.ts         # Dimensi kalender, label hari
│           ├── services/                # RING 1: SERVICES LAYER
│           │   ├── clash-sensor.ts      # Client-side 660-bit bitmask evaluator
│           │   ├── grid-calculator.ts   # Koordinat CSS Grid time-grid
│           │   └── time-formatter.ts    # Formatter SKS diskrit
│           ├── infrastructure/          # RING 2: INFRASTRUCTURE LAYER
│           │   ├── api-client.ts        # Fetch client dengan Idempotency-Key
│           │   ├── sse-client.ts        # EventSource consumer
│           │   └── storage.ts           # Token storage
│           └── presentation/            # RING 3: PRESENTATION LAYER
│               ├── components/
│               │   ├── calendar/
│               │   │   ├── TimeGrid.tsx # Grid kalender responsif
│               │   │   ├── GridCell.tsx # Slot waktu
│               │   │   ├── slot.recipe.ts # Panda CSS CVA recipe
│               │   │   └── Card.tsx     # Kartu sesi draggable
│               │   ├── unassigned/
│               │   │   └── Drawer.tsx   # Laci kelas unassigned
│               │   └── modals/
│               │       ├── Reschedule.tsx
│               │       └── DirectSwap.tsx
│               ├── context/
│               │   ├── AuthContext.tsx
│               │   └── ScheduleContext.tsx
│               └── views/
│                   ├── AdminView.tsx
│                   ├── KaprodiView.tsx
│                   ├── LecturerView.tsx
│                   └── StudentView.tsx
```

---

## 9. Automasi Verifikasi Master (`Taskfile.yml`)

Implementasi **2-Way CI Bridge** yang menyatukan verifikasi lokal dan _cloud runner_ (GitHub Actions) tanpa disparitas perintah:

```yaml
version: "3"

vars:
  API_DIR: apps/api
  WEB_DIR: apps/web

tasks:
  codegen:css:
    desc: "Generate Panda CSS type-safe system"
    dir: "{{.WEB_DIR}}"
    cmds:
      - bun x panda codegen

  typecheck:
    desc: "Gate 1: Static type checking via TypeScript compiler"
    deps: [codegen:css]
    cmds:
      - bun x tsc --noEmit --project {{.API_DIR}}/tsconfig.json
      - bun x tsc --noEmit --project {{.WEB_DIR}}/tsconfig.json

  lint:
    desc: "Gate 2: Code quality verification via Biome"
    cmds:
      - bun x biome check .

  format:
    desc: "Auto-format codebase via Biome"
    cmds:
      - bun x biome format --write .

  test:unit:
    desc: "Gate 3A: Unit tests (Solver bitmask, PRNG, invariants) - 0ms I/O"
    cmds:
      - bun test {{.API_DIR}}/tests/unit

  test:integration:
    desc: "Gate 3B: Integration tests (Drizzle, Elysia, SSE)"
    cmds:
      - bun test {{.API_DIR}}/tests/integration

  test:
    desc: "Gate 3: Automated test suite execution"
    cmds:
      - task: test:unit
      - task: test:integration

  build:
    desc: "Gate 4: Compile production distribution bundles"
    deps: [codegen:css]
    cmds:
      - bun run --filter api build
      - bun run --filter web build

  docs:verify:
    desc: "Gate 5: Strict TypeDoc & TSDoc validation"
    cmds:
      - bun x typedoc

  ci:
    desc: "Master Verification Pipeline (Menjalankan seluruh 5 Gerbang)"
    cmds:
      - task: typecheck
      - task: lint
      - task: test
      - task: build
      - task: docs:verify
```

---

## 10. Keputusan Backend Terkonfirmasi (Addendum)

Keputusan teknis berikut disepakati dan **wajib dipatuhi** seluruh implementasi backend (menggantikan ambiguitas pada dokumen sebelumnya):

| #   | Topik                                  | Keputusan                                                                                                                                                                             | Dampak Implementasi                                                                    |
| :-- | :------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | :------------------------------------------------------------------------------------- |
| 1   | Zona waktu server                      | Server berjalan di **UTC**; seluruh timestamp disimpan UTC. Konversi ke WIB (UTC+7) hanya pada batas presentasi/SLA. Cron SLA mengevaluasi `00:00 WIB` = `17:00 UTC hari sebelumnya`. | `sla-worker.service.ts` menghitung cutoff dalam UTC; kolom `target_date` disimpan UTC. |
| 2   | Autentikasi SSE                        | Gunakan **endpoint penerbitan short-lived SSE token** terpisah (`POST /api/events/sse-token`, TTL pendek) alih-alih token di query string. `EventSource` memakai token tersebut.      | `events.routes.ts` + `sse-client.ts`; token tidak masuk log akses.                     |
| 3   | Persistensi preferensi dosen (660-bit) | Simpan sebagai **string desimal BigInt di kolom `TEXT`** (`dosen_preferences.unavailable_mask TEXT`). Di-parse ke `BigInt` saat load untuk operasi bitwise O(1).                      | Skema Drizzle menambah kolom `TEXT`; service mem-parse/stringify.                      |
| 4   | Refresh token                          | Tabel **`refresh_tokens`** (id, user_id FK, token_hash, expires_at, revoked_at, created_at) untuk revocation & rotasi. Access token 12 jam, refresh 3 hari.                           | Skema Drizzle `refresh_tokens`; auth service rotasi + revoke.                          |
| 5   | Versi MariaDB                          | Pin **MariaDB 13.x** (rolling stable) untuk dev & produksi; InnoDB, `utf8mb4_unicode_ci`.                                                                                             | `compose.yaml` image `mariadb:13`; Drizzle mysql2 driver.                              |
| 6   | Parser spreadsheet                     | Gunakan **SheetJS (`xlsx`)** untuk baca 4 sheet. Validasi TypeBox + FK + cek kapasitas kelas vs ruangan terbesar dilakukan penuh di memori sebelum transaksi DB.                      | `import.service.ts` dep `xlsx`; transaksi single ACID.                                 |
| 7   | Solver — domain kosong                 | Jika domain kandidat sesi kosong sejak awal, **langsung masukkan ke `UNASSIGNED`** tanpa backtrack (guard clause sebelum loop kandidat).                                              | `csp-solver.ts` guard clause.                                                          |
| 8   | Memory budget                          | Benchmark heap Bun (`≤512 MB`) dilakukan pada Sprint 5 sebelum klaim NFR-05; tidak diblokir sekarang.                                                                                 | Task `benchmark:memory` ditambahkan di Sprint 5.                                       |
| 9   | Testing DB                             | Integration test memakai **MariaDB nyata via Podman container**, dijalankan dengan `bun test` dan env `DATABASE_URL`. Tidak menggunakan mock.                                         | `Containerfile` + `compose.yaml`; CI menyalakan service DB.                            |

---

## 11. Keputusan Frontend Terkonfirmasi (Addendum)

Keputusan desain frontend berikut disepakati dan **wajib dipatuhi** seluruh implementasi UI (menggantikan ambiguitas pada dokumen sebelumnya):

| #   | Topik                   | Keputusan                                                                                                                                                                                                                            | Dampak Implementasi                                                                  |
| :-- | :---------------------- | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :----------------------------------------------------------------------------------- |
| 1   | Palet warna             | **Primary `#C0A146` (gold)**, **Secondary `#1F1A17` (ink)**, **Tertiary `#DA251C` (red)**. Token Panda: `orbit.gold`, `orbit.ink`, `orbit.red`.                                                                                      | `panda.config.ts` theme tokens; recipe `cva` memakai token ini.                      |
| 2   | Estetika                | Gabungan **Persona 5** (sudut tajam, diagonal slashes, motif mask, tipografi bold condensed, motion dinamis) + **Orbit Planet** (deep space, starfield, orbital rings, glow).                                                        | Komponen UI memakai `clip-path` polygon, border angular, animasi CSS.                |
| 3   | Aksesibilitas kontras   | **Token kontras teruji (WCAG AA)** untuk semua kombinasi warna termasuk state disabled/focus.                                                                                                                                        | Set token kontras di Panda; verifikasi dengan tool kontras.                          |
| 4   | Animasi                 | "Banyak animasi" = transisi halaman, parallax starfield, rotasi orbital ring, staggered card entrance, drag-and-drop feedback. **Wajib hormati `prefers-reduced-motion`**. Hanya `transform`/`opacity`; tanpa library animasi berat. | CSS keyframes + SolidJS transitions; media query reduced-motion.                     |
| 5   | Tipografi               | **Oxanium** (heading/label/angka) + **Inter** (body/teks panjang Indonesia) self-hosted. Teks Bahasa Indonesia baku (NFR-09) tetap terbaca via Inter body.                                                                           | `index.css` @font-face; bundle size audit.                                           |
| 6   | Mode tema               | **Dark mode only** (cosmic). Tidak ada light mode.                                                                                                                                                                                   | Single theme; tidak perlu toggle.                                                    |
| 7   | Ekspor PDF              | Template memakai palet **gold/ink/red + kosmik** (sama dengan UI). Tidak ada warna brand ITERA (hijau) karena tidak ada brand green ITERA.                                                                                           | `export.service.ts` template gold/ink/red.                                           |
| 8   | Branding ITERA (NFR-10) | **Ditunda ke rilis enterprise** (scope note MVP). Token `itera.forest` **dicabut**; slot `OCCUPIED` memakai `orbit.gold`. UI theme & ekspor PDF memakai palet gold/ink/red + kosmik murni.                                           | `panda.config.ts` tanpa `itera.forest`; `slot.recipe.ts` OCCUPIED bg = `orbit.gold`. |
| 9   | Recipe styling          | Gunakan **Panda CSS `cva`** untuk styling berbasis varian (type-safe, tanpa string class).                                                                                                                                           | `slot.recipe.ts` dan recipe lainnya memakai `cva`.                                   |

### Kesimpulan Perencanaan

Rancangan ini memastikan sistem **ORBIT**:

1. **Memiliki Fondasi Logika yang Sangat Kuat**: Menggunakan mesin bitmask 660-bit deterministik di _Functional Core_, memastikan 0% bentrok dan pengujian sub-milidetik.
2. **Sepenuhnya Type-Safe dari Database hingga CSS**: Mengeliminasi seluruh _string literals_ dengan kombinasi **Drizzle ORM** di database, **TypeBox** di API, dan **Panda CSS** di antarmuka.
3. **Aman dari Concurrency Glitch**: _Optimistic Locking_ dan _Idempotency Keys_ melindungi sistem dari bentrok pertukaran jadwal di tengah semester aktif.
