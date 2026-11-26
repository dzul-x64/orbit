Here is the **Complete Tech Stack & System Architecture Plan** document for project **ORBIT (_Operational Rescheduling & Batch Instruction Timetabling_)**, fully aligned with _Golden Standard_, ITERA academic rules, and **Panda CSS** integration for pure _type-safety_.

---

# ARCHITECTURE BLUEPRINT & TECH STACK: ORBIT SYSTEM

**Version:** 1.0-PROD  
**Reference Document:** SKPL GL01 ITERA, Golden Standard TypeScript Engineering  
**Architecture Pattern:** Functional Core, Imperative Shell (FC/IS) & Clean Architecture 4-Ring Model

---

## 1. Core Design & Engineering Principles

1. **Zero-Tolerance Invariant Enforcement:** All academic constraints (_hard constraints_: 0% conflict, discrete SKS 50m/170m, 15m room buffer, blackout windows, and SKS >3 splitting) are locked at bitwise compute level before touching the database.
2. **Functional Core, Imperative Shell (FC/IS):** Deterministic solver logic and 100% pure conflict calculator (_pure mathematical functions_, 0 I/O, without framework/DB dependencies). All I/O, database transactions, and HTTP reside in the _Imperative Shell_.
3. **End-to-End Type-Safety Without String Literals:** Backend runtime validation uses **TypeBox**, database queries use **Drizzle ORM**, and frontend styling uses **Panda CSS** (pure TypeScript-based _codegen_, without untyped string classes).
4. **Defensive Concurrency & Non-Blocking Reactivity:**
   - Backend: _Optimistic Locking_ (`version` integer) + _SHA-256 Idempotency Engine_.
   - Frontend: _Fine-Grained Reactivity_ SolidJS (_Zero Virtual DOM_) with _Signal Isolation_ (`untrack()`, `on({ defer: true })`).
5. **Guard Clauses Only (Biome Standard):** Flat code control flow (_flat control flow_), zero `if-else`, zero _unawaited_ `forEach`, and zero _parameter mutation_.

---

## 2. Integrated Tech Stack Matrix Specification

```
+--------------------------------------------------------------------------------------------------+
|                                    ORBIT FULL-STACK TIERS                                        |
+---------------------+-------------------------------+--------------------------------------------+
| TIER                | TECHNOLOGY                  | ROLE & TECHNICAL CHARACTERISTICS           |
+---------------------+-------------------------------+--------------------------------------------+
| Runtime Engine      | Bun v1.4+                   | Native TS execution, sub-ms test runner,   |
|                     |                             | native Argon2id & Web Crypto primitives.   |
+---------------------+-------------------------------+--------------------------------------------+
| Language & Compiler | TypeScript v5.x/6.x         | Super-strict tier (noUncheckedIndexedAccess|
|                     |                             | exactOptionalPropertyTypes, zero any).     |
+---------------------+-------------------------------+--------------------------------------------+
| Backend Framework   | ElysiaJS v1.4+              | High-throughput HTTP API, RBAC macro guard,|
|                     |                             | Server-Sent Events (SSE) notification.     |
+---------------------+-------------------------------+--------------------------------------------+
| Schema Validation   | TypeBox v0.34+              | Single Source of Truth DTO & payload SSE.  |
+---------------------+-------------------------------+--------------------------------------------+
| Relational Database | MariaDB v12.x / v13.x       | InnoDB Engine, ACID, Row-Level Locking,    |
|                     | (Rolling Stable GA)         | utf8mb4_unicode_ci collation.             |
+---------------------+-------------------------------+--------------------------------------------+
| ORM & Migration     | Drizzle ORM v0.45+          | Type-safe SQL builder, connection pool via |
|                     | Drizzle Kit v0.31+          | mysql2/promise, ON DELETE RESTRICT schema. |
+---------------------+-------------------------------+--------------------------------------------+
| Frontend UI Engine  | SolidJS v1.9+               | Zero-VDOM, fine-grained DOM compilation,   |
|                     |                             | 0 ms reconciliation overhead.              |
+---------------------+-------------------------------+--------------------------------------------+
| Styling & Design    | Panda CSS v2.x (Latest)     | Zero-runtime CSS-in-JS, compile-time type- |
|                     | (@pandacss/vite, jsx: solid)| safe tokens & recipes (cva), Biome-ready.  |
+---------------------+-------------------------------+--------------------------------------------+
| Build Tool & Client | Vite v6.x                   | ESM Bundler, relative pathing (base: './') |
+---------------------+-------------------------------+--------------------------------------------+
| Linter & Formatter  | Biome v2.x                  | Rust-based sub-100ms linter, anti-race     |
|                     |                             | condition, guard-clause enforcement.       |
+---------------------+-------------------------------+--------------------------------------------+
| Task Runner & CI    | Task (Taskfile.yml) 3.x     | 2-Way CI Bridge (5-Gate Master Pipeline).  |
+---------------------+-------------------------------+--------------------------------------------+
| Container Engine    | OCI (Podman / Docker)       | Multi-stage non-root container runner.     |
+--------------------------------------------------------------------------------------------------+
```

---

## 3. System Topology & Data Flow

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
│ FUNCTIONAL CORE (Pure Logic, 0 I/O)  │──Validates────►│ MariaDB (InnoDB Engine) │
│ ├─ 660-bit BigInt Bitmask Engine     │                │ ├─ Master Curriculum    │
│ ├─ Mulberry32 PRNG (Fixed Seed)      │◄──Read/Write───│ ├─ Schedules & Slots    │
│ ├─ Static Conflict Graph (KRS NIMs)  │                │ ├─ Reschedule/Swap (v)  │
│ ├─ SKS Splitter (2+2, 3+2 logic)     │                │ └─ Idempotency Records  │
│ └─ CSP Backtracking + MRV Heuristic  │                └─────────────────────────┘
└──────────────────────────────────────┘
```

---

## 4. Backend Architecture (FC/IS Tier)

### A. Functional Core (`apps/api/src/domain/`)

This module must not import I/O or database modules. All inputs are pure parameters.

- **`solver/bitmask.ts`**:
  - Converts operating hours (Mon–Fri, 07.00–18.00 WIB) into **660 discrete bits** (1 tick = 5 minutes, 132 ticks/day).
  - Conflict operation $O(1)$ at CPU level: `(maskA & maskB) !== 0n`.
  - 15-minute Buffer Invariant: Room reservation automatically adds 3 extra ticks (`durationTicks + 3`).
- **`solver/prng.ts`**:
  - **Mulberry32** algorithm with `seed: number` input to guarantee 100% consistent allocation reproducibility.
- **`solver/graph.ts`**:
  - Builds a binary _Adjacency Conflict Graph_ between class sessions based on lecturer intersection and student KRS (NIM) intersection.
- **`invariants/sks-splitter.ts`**:
  - Automatically splits courses > 3 SKS (4 SKS → 2+2, 5 SKS → 3+2) and embeds `siblingId` tag to prohibit scheduling on the same day.
- **`invariants/blackout.ts`**:
  - Compiles constant `BLACKOUT_MASK` (Mon–Thu 12.00–13.00, Fri 11.30–13.30).

### B. Imperative Shell (`apps/api/src/services/` & `routes/`)

- **`services/import.service.ts`**:
  - Validates spreadsheet via TypeBox.
  - Runs _Strict Atomic Transaction_: If 1 defective row is found, entire commit is rolled back totally (`ROLLBACK`).
- **`services/reschedule.service.ts`**:
  - Calculates empty slot recommendations ($\le 2.0$ s) by performing bitwise OR on bitmasks of all students in the related class.
  - Manages `SOFT_LOCK` with 15-minute TTL to temporarily lock a slot while the lecturer selects a recommendation.
- **`services/sla-worker.service.ts`**:
  - Background worker that evaluates all tickets with status `WAITING_APPROVAL`.
  - Exactly at **00.00 WIB on execution day (H-0)**, tickets not yet approved by the Head of Study Program are automatically changed to `AUTO_EXPIRED`.

---

## 5. Frontend Architecture: 4-Ring Clean Architecture (SolidJS + Panda CSS)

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

- Defines pure types without framework dependencies: `TimeSlot`, `CourseSession`, `Room`, `ClashReport`, `UserRole`.
- Grid size constants: `START_HOUR = 7`, `END_HOUR = 18`, `DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri"]`.

### Ring 1: Services (`apps/web/src/services/`)

- **`clash-sensor.ts`**: Client-side bitmask computation. When the user drags an `UNASSIGNED` class card, this sensor validates conflicts with the target slot locally ($0\text{ ms}$ delay) without calling the HTTP API.
- **`grid-calculator.ts`**: Converts start time and duration in minutes to CSS Grid row coordinates (`grid-row-start`, `grid-row-end`).

### Ring 2: Infrastructure (`apps/web/src/infrastructure/`)

- **`api-client.ts`**: Fetch wrapper with automatic JWT token injection and `Idempotency-Key` header (UUIDv4) on every POST/PUT mutation.
- **`sse-client.ts`**: `EventSource` adapter with _auto-reconnect_ and _exponential backoff_ to receive schedule change broadcasts.

### Ring 3: Presentation (`apps/web/src/presentation/`)

- **Matrix Calendar Component (`TimeGrid.tsx`)**:
  - Uses pure CSS Grid via Panda CSS.
  - **Signal Hygiene**: Uses `untrack()` on drag position and `on(..., { defer: true })` so visual updates do not trigger re-render across all 660 calendar cells.
- **Panda CSS Type-Safe Recipes (`slot.recipe.ts`)**:
  - Manages calendar component visual states with _zero-runtime overhead_.

```typescript
// apps/web/src/presentation/components/calendar/slot.recipe.ts
import { cva } from "@/styled-system/css";

export const slotRecipe = cva({
  base: {
    minHeight: "44px", // Accessibility: Minimum mobile tap target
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

## 6. Relational Database Schema & Persistence (Drizzle ORM)

The MariaDB relational schema is configured with **Optimistic Locking** (`version`), strict deletion (`ON DELETE RESTRICT`), and idempotency tables.

```typescript
// apps/api/src/db/schema/schedules.ts
import { mysqlTable, varchar, int, timestamp, text, uniqueIndex } from "drizzle-orm/mysql-core";
import { sql } from "drizzle-orm";

// 1. Master Class Schedule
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

// 2. Class Session Slot Allocation
export const scheduleSlots = mysqlTable("schedule_slots", {
  id: varchar("id", { length: 36 })
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  scheduleId: varchar("schedule_id", { length: 36 })
    .notNull()
    .references(() => masterSchedules.id, { onDelete: "restrict" }),
  sessionId: varchar("session_id", { length: 36 }).notNull(),
  roomId: varchar("room_id", { length: 36 }).notNull(),
  dayOfWeek: int("day_of_week").notNull(), // 0 = Mon, ..., 4 = Fri
  startMinute: int("start_minute").notNull(), // Minutes from 07.00
  durationMinutes: int("duration_minutes").notNull(),
  version: int("version").notNull().default(1),
});

// 3. Dynamic Reschedule Tickets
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

// 4. Idempotency Table (Anti Double-Submission)
export const idempotencyKeys = mysqlTable("idempotency_keys", {
  key: varchar("key", { length: 64 }).primaryKey(),
  requestHash: varchar("request_hash", { length: 64 }).notNull(),
  responseStatus: int("response_status").notNull(),
  responseBody: text("response_body").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});
```

---

## 7. Concurrency & Security Patterns

### A. Optimistic Locking Flow (Slot Contention Prevention)

Every schedule mutation (Head of Study Program approval, swap execution) validates the `version` column:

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

  // Guard Clause: Throw 409 if version does not match (already modified by another transaction)
  if (result.affectedRows === 0) {
    throw new AppError(
      "CONFLICT",
      "Data has been modified by another process. Please reload.",
      409,
    );
  }
}
```

### B. 24-Hour Idempotency Flow (SHA-256)

Every frontend mutation must include the `Idempotency-Key` header:

1. Compute SHA-256 of `METHOD + PATH + BODY`.
2. Check database:
   - Key found & hash matches → Return stored response (_cached response_) instantly.
   - Key found & hash differs → Throw HTTP 409 Conflict.
   - New key → Execute mutation and store response in `idempotency_keys` table within a single ACID transaction boundary.

---

## 8. Complete Monorepo Project Directory Structure

```text
orbit/
├── Taskfile.yml                         # 2-Way CI Bridge (5-Gate Engine)
├── biome.json                           # Biome rules (guard clauses, noDelete, noForEach)
├── typedoc.json                         # API code documentation integrity validation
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
│   │       │   │   ├── sks-splitter.ts  # SKS splitting (>3 SKS)
│   │       │   │   └── blackout.ts      # Blackout windows (Dzuhur & Friday Prayer)
│   │       │   └── parser/
│   │       │       └── sheet-schema.ts  # TypeBox schema for spreadsheet files
│   │       ├── services/                # IMPERATIVE SHELL
│   │       │   ├── solver.service.ts    # DB loader, solver orchestrator, draft storage
│   │       │   ├── import.service.ts    # SheetJS parser with atomic all-or-nothing transaction
│   │       │   ├── reschedule.service.ts# Conflict-free slot recommendation & soft-lock
│   │       │   ├── swap.service.ts      # Mutual Consent state machine
│   │       │   └── sla-worker.service.ts# H-1 background worker (AUTO_EXPIRED cron)
│   │       ├── db/                      # PERSISTENCE LAYER
│   │       │   ├── index.ts             # mysql2 connection pool & Drizzle client
│   │       │   ├── migrate.ts           # Drizzle migration runner
│   │       │   ├── seed.ts              # Initial test data seeder
│   │       │   └── schema/              # Drizzle ORM table definitions
│   │       │       ├── master.ts        # rooms, courses, lecturers, students
│   │       │       ├── schedules.ts     # master_schedules, schedule_slots
│   │       │       ├── tickets.ts       # reschedule_tickets, swap_tickets
│   │       │       └── idempotency.ts   # idempotency_keys
│   │       └── routes/                  # TRANSPORT & RBAC
│   │           ├── auth.routes.ts       # Dual JWT, Argon2id
│   │           ├── solver.routes.ts     # Generate & unassigned allocation
│   │           ├── import.routes.ts     # Upload & parse Excel/CSV
│   │           ├── reschedule.routes.ts # Makeup class requests
│   │           ├── swap.routes.ts       # Lecturer schedule swap
│   │           ├── approval.routes.ts   # Head of Study Program verification dashboard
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
│           │   ├── models.ts            # Pure interface types
│           │   └── constants.ts         # Calendar dimensions, day labels
│           ├── services/                # RING 1: SERVICES LAYER
│           │   ├── clash-sensor.ts      # Client-side 660-bit bitmask evaluator
│           │   ├── grid-calculator.ts   # CSS Grid time-grid coordinates
│           │   └── time-formatter.ts    # Discrete SKS formatter
│           ├── infrastructure/          # RING 2: INFRASTRUCTURE LAYER
│           │   ├── api-client.ts        # Fetch client with Idempotency-Key
│           │   ├── sse-client.ts        # EventSource consumer
│           │   └── storage.ts           # Token storage
│           └── presentation/            # RING 3: PRESENTATION LAYER
│               ├── components/
│               │   ├── calendar/
│               │   │   ├── TimeGrid.tsx # Responsive calendar grid
│               │   │   ├── GridCell.tsx # Time slot
│               │   │   ├── slot.recipe.ts # Panda CSS CVA recipe
│               │   │   └── Card.tsx     # Draggable session card
│               │   ├── unassigned/
│               │   │   └── Drawer.tsx   # Unassigned class drawer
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

## 9. Master Verification Automation (`Taskfile.yml`)

The **2-Way CI Bridge** implementation unifies local verification and _cloud runner_ (GitHub Actions) without command disparity:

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
    desc: "Master Verification Pipeline (Running all 5 Gates)"
    cmds:
      - task: typecheck
      - task: lint
      - task: test
      - task: build
      - task: docs:verify
```

---

## 10. Confirmed Backend Decisions (Addendum)

The following technical decisions are agreed upon and **must be followed** by all backend implementations (superseding ambiguities in previous documents):

| #   | Topic                                  | Decision                                                                                                                                                                             | Implementation Impact                                                                    |
| :-- | :------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | :------------------------------------------------------------------------------------- |
| 1   | Server time zone                       | Server runs on **UTC**; all timestamps stored in UTC. Conversion to WIB (UTC+7) only at presentation/SLA boundary. SLA cron evaluates `00.00 WIB` = `17.00 UTC previous day`. | `sla-worker.service.ts` computes cutoff in UTC; `target_date` column stored in UTC. |
| 2   | SSE Authentication                     | Use a separate **short-lived SSE token issuance endpoint** (`POST /api/events/sse-token`, short TTL) instead of token in query string. `EventSource` uses that token.              | `events.routes.ts` + `sse-client.ts`; token does not enter access logs.                     |
| 3   | Lecturer preference persistence (660-bit) | Store as **decimal BigInt string in `TEXT` column** (`lecturer_preferences.unavailable_mask TEXT`). Parsed to `BigInt` on load for O(1) bitwise operations.                      | Drizzle schema adds `TEXT` column; service parses/stringifies.                      |
| 4   | Refresh token                          | Table **`refresh_tokens`** (id, user_id FK, token_hash, expires_at, revoked_at, created_at) for revocation & rotation. Access token 12 hours, refresh 3 days.                           | Drizzle schema `refresh_tokens`; auth service rotates + revokes.                          |
| 5   | MariaDB version                        | Pin **MariaDB 13.x** (rolling stable) for dev & production; InnoDB, `utf8mb4_unicode_ci`.                                                                                             | `compose.yaml` image `mariadb:13`; Drizzle mysql2 driver.                              |
| 6   | Spreadsheet parser                     | Use **SheetJS (`xlsx`)** to read 4 sheets. TypeBox + FK + class capacity vs largest room check fully in memory before DB transaction.                      | `import.service.ts` dep `xlsx`; single ACID transaction.                                 |
| 7   | Solver — empty domain                  | If session candidate domain is empty from the start, **directly insert into `UNASSIGNED`** without backtracking (guard clause before candidate loop).                                              | `csp-solver.ts` guard clause.                                                          |
| 8   | Memory budget                          | Bun heap benchmark (`≤512 MB`) performed in Sprint 5 before NFR-05 claim; not blocked now.                                                                                 | Task `benchmark:memory` added in Sprint 5.                                       |
| 9   | Database testing                       | Integration tests use **real MariaDB via Podman container**, run with `bun test` and `DATABASE_URL` env. No mocks used.                                         | `Containerfile` + `compose.yaml`; CI starts DB service.                            |

---

## 11. Confirmed Frontend Decisions (Addendum)

The following frontend design decisions are agreed upon and **must be followed** by all UI implementations (superseding ambiguities in previous documents):

| #   | Topic                   | Decision                                                                                                                                                                                                                            | Implementation Impact                                                                  |
| :-- | :---------------------- | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :----------------------------------------------------------------------------------- |
| 1   | Color palette           | **Primary `#C0A146` (gold)**, **Secondary `#1F1A17` (ink)**, **Tertiary `#DA251C` (red)**. Panda tokens: `orbit.gold`, `orbit.ink`, `orbit.red`.                                                                                      | `panda.config.ts` theme tokens; recipe `cva` uses these tokens.                      |
| 2   | Aesthetic               | Combination of **Persona 5** (sharp angles, diagonal slashes, mask motif, bold condensed typography, dynamic motion) + **Orbit Planet** (deep space, starfield, orbital rings, glow).                                                        | UI components use `clip-path` polygon, angular borders, CSS animations.                |
| 3   | Contrast accessibility  | **WCAG AA tested contrast tokens** for all color combinations including disabled/focus state.                                                                                                                                        | Set contrast tokens in Panda; verify with contrast tool.                          |
| 4   | Animation               | "Many animations" = page transitions, parallax starfield, orbital ring rotation, staggered card entrance, drag-and-drop feedback. **Must respect `prefers-reduced-motion`**. Only `transform`/`opacity`; no heavy animation libraries. | CSS keyframes + SolidJS transitions; media query reduced-motion.                     |
| 5   | Typography              | **Oxanium** (heading/label/numbers) + **Inter** (body/long Indonesian text) self-hosted. Standard Indonesian text (NFR-09) remains readable via Inter body.                                                                           | `index.css` @font-face; bundle size audit.                                           |
| 6   | Theme mode              | **Dark mode only** (cosmic). No light mode.                                                                                                                                                                                   | Single theme; no toggle needed.                                                    |
| 7   | PDF Export              | Template uses **gold/ink/red + cosmic** palette (same as UI). No ITERA brand color (green) because there is no ITERA brand green.                                                                                           | `export.service.ts` template gold/ink/red.                                           |
| 8   | ITERA Branding (NFR-10) | **Postponed to enterprise release** (MVP scope note). Token `itera.forest` **revoked**; slot `OCCUPIED` uses `orbit.gold`. UI theme & PDF export use pure gold/ink/red + cosmic palette.                                           | `panda.config.ts` without `itera.forest`; `slot.recipe.ts` OCCUPIED bg = `orbit.gold`. |
| 9   | Recipe styling          | Use **Panda CSS `cva`** for variant-based styling (type-safe, no string classes).                                                                                                                                           | `slot.recipe.ts` and other recipes use `cva`.                                   |

### Verified Design Properties

1. **Deterministic Logic Core**: Uses a 660-bit bitmask engine in the _Functional Core_, ensuring 0% conflicts and sub-millisecond testing.
2. **Database-to-CSS Type Safety**: Eliminates _string literals_ via **Drizzle ORM**, **TypeBox**, and **Panda CSS**.
3. **Concurrency Safety**: _Optimistic Locking_ and _Idempotency Keys_ prevent schedule swap conflicts during an active semester.
