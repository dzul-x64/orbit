This is the implementation design document for **SDLC Hybrid: Scrum / Extreme Programming (XP)** designed specifically for developing software **ORBIT (_Operational Rescheduling & Batch Instruction Timetabling_)**.

This document combines **Scrum at the project governance level** and **Extreme Programming (XP) at the code engineering level (_technical excellence_)**.

---

# SDLC Hybrid Framework (Scrum / XP)

### ORBIT System: _Operational Rescheduling & Batch Instruction Timetabling_

---

## 1. Philosophy & Rationale for Hybrid Model

ORBIT System faces two distinct challenge sides:

1. **Functional & Multi-Actor Side (Fit for Scrum):** There is a tiered approval bureaucracy workflow (_workflow approval_ Kaprodi, _mutual consent_ lecturer, H-1 SLA limit) that requires adaptation to user _feedback_ regularly through gradual functional demonstration.
2. **Algorithmic & _Zero-Tolerance_ Side (XP Mandatory):** Deterministic _solver_ engine, 660-bit bitmask memory manipulation, and discrete academic rules (_invariants_) demand **0% logic defects**. Absence of strict code discipline will trigger fatal _regression bug_ for class schedules.

```
+-------------------------------------------------------------------------+
|                         SCRUM (PROJECT GOVERNANCE)                      |
|   Product Backlog  -->  Sprint Planning  -->  Sprint (1-2 Weeks)       |
|                                                     |                   |
|   +-------------------------------------------------+---------------+   |
|   |                 EXTREME PROGRAMMING (TECHNICAL EXECUTION)        |   |
|   |  - Test-Driven Development (TDD)    - Collective Code Ownership |   |
|   |  - Pair Programming (Solver Core)   - Continuous Integration    |   |
|   |  - Coding Standards (TypeBox/TS)    - Merciless Refactoring     |   |
|   +-------------------------------------------------+---------------+   |
|                                                     |                   |
|   Sprint Review (Demo to Stakeholder)  <--  Release-Ready Increment (DoD)  |
|   Sprint Retrospective (Process Improvement)                               |
+-------------------------------------------------------------------------+
```

---

## 2. Team Structure & Role Division

Based on the development team (6 members):

| Formal Scrum Role                                  | XP Practice                     | Responsibility in ORBIT Case                                                                                                                          |
| :-------------------------------------------------- | :----------------------------- | :-------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Product Owner (PO)** _(Proxy: Team Leader / Lecturer)_ | _Customer Representative_      | Prioritizes _Product Backlog Items_ (PBI), clarifies ITERA invariant rules (discrete SKS, _blackout_ windows), and validates feature acceptance. |
| **Scrum Master (SM)**                               | _Process Coach_                | Maintains Sprint _time-box_ rhythm, facilitates Scrum ceremonies, and removes team work blockers (_impediments_).                                       |
| **Core Engine Pair (2 Dev)**                        | _Pair Programming_             | Pairing to build algorithm _solver_ architecture (bitmask, Mulberry32 PRNG seed, _backtracking tree_, conflict graph, and _memory heap audit_).           |
| **Backend & Integration Pair (2 Dev)**              | _TDD & Continuous Integration_ | Builds ElysiaJS endpoints, atomic Drizzle ORM transactions, Excel SheetJS parser, SSE _real-time_, and _background worker_ H-1 timeout.                    |
| **Frontend & UX Specialist (2 Dev)**                | _Simple Design & Usability_    | Develops responsive interactive matrix calendar (_time-grid_), visual-conflict-sensing _drag-and-drop_ control, and Kaprodi verification portal.       |

---

## 3. Integrating Scrum Ceremonies with XP Practices

Each standard Scrum ceremony is injected with XP technical discipline:

### A. Sprint Planning (Planning)

- **Scrum Activity:** Selecting _User Story_ from _Product Backlog_ to _Sprint Backlog_ and estimating _story points_.
- **XP Activity:**
  - Breaking down _User Story_ into a list of specific unit tests (**Test List Formulation**).
  - Determining whether a feature requires a _Spike Solution_ (fast research based on exploratory code), especially for bitmask optimization algorithm or SSE integration.

### B. Daily Standup (Daily Sync - Max 15 Minutes)

- Besides answering the 3 classic Scrum questions (what was done yesterday, what is being worked on today, what are the obstacles), the team synchronizes:
  - **Pairing Roster:** Determining who will pair (_pairing_) today for high-risk modules.
  - **Build & Test Status:** Ensuring local integration status and _Continuous Integration_ (CI) remain **GREEN** (_passing_).

### C. Sprint Review & Demo

- Demonstrating software functions that have met **Definition of Done (DoD)** to stakeholders (lab assistant / Kaprodi).
- Including automatic load test (_load test_) results report and 0% conflict test report.

### D. Sprint Retrospective

- Team evaluates work process: _pairing_ effectiveness, `bun test` execution speed, and code areas identified with _code smell_ to be scheduled for _refactoring_.

---

## 4. XP Software Engineering Discipline

### A. Test-Driven Development (TDD)

Feature development always follows strict cycle: **Write Failing Test (Red) $\rightarrow$ Write Minimal Passing Code (Green) $\rightarrow$ Optimize Code (Refactor)**.

```typescript
// Example TDD Cycle for Blackout Window Invariant (tests/blackout.test.ts)
import { describe, expect, it } from "bun:test";
import { isTimeSlotAllowed } from "../src/solver/validator";

describe("ITERA Blackout Windows Invariant", () => {
  it("must reject session in Dhuhr Mon-Thu range (12.00 - 13.00)", () => {
    // RED: Test written before validator function is fully implemented
    const mondayNoonSlot = { day: 1, startMinute: 720, duration: 50 }; // 12:00
    const result = isTimeSlotAllowed(mondayNoonSlot);
    expect(result).toBe(false);
  });

  it("must reject session in Friday Prayer range (11.30 - 13.30)", () => {
    const fridayPrayerSlot = { day: 4, startMinute: 690, duration: 50 }; // 11:30
    const result = isTimeSlotAllowed(fridayPrayerSlot);
    expect(result).toBe(false);
  });
});
```

### B. Pair Programming (Dynamic Rotation Rules)

- **When Is Pairing Mandatory?**
  1. Writing 660-bit bitmask computation functions, _heuristic forward checking_, and recovery functions (_backtracking stack_).
  2. Implementation of atomic database transactions _all-or-nothing_ when reading curriculum spreadsheet and KRS files.
- **Format:** _Driver_ types code and controls keyboard; _Navigator_ thinks about _edge cases_, checks memory leaks (_memory leak_), and ensures alignment with SKPL mathematical constraints.

### C. Continuous Integration & Pre-Commit Gates

Using Git Hooks (Husky) on local repository before developer is allowed to do `git push`:

```bash
#!/bin/sh
# .husky/pre-commit
echo "=== [XP Quality Gate: Checking Code Discipline] ==="

# 1. Strict Type Check (TypeScript Strict Mode)
bun x tsc --noEmit || { echo "❌ TypeScript Error: Type Safety Violates Rules!"; exit 1; }

# 2. Linter & Formatting Check (Biome / ESLint)
bun x biome check . || { echo "❌ Linting Error: Code Standards Not Met!"; exit 1; }

# 3. Unit Test Suite Execution
bun test || { echo "❌ Unit Test Failed: Some Invariants Broken!"; exit 1; }

echo "✅ All XP Quality Gates Passed! Proceeding with Commit..."
```

### D. Collective Code Ownership

- No "private code ownership" over _solver_ or _workflow_ modules.
- Entire team must understand how bitmask and Drizzle ORM relation tables work through cross _code review_ on every _Pull Request_ (min 1 _approval_ from non-code-author member).

---

## 5. NFR SKPL-Based Definition of Done (DoD)

A _Product Backlog Item_ (PBI) may only be moved to **DONE** status if and only if:

1. **Functional Invariant Passed:** Passes 100% academic invariant unit tests (15-minute Buffer, _Blackout_ Window, SKS Solving > 3, conflict tolerance exactly 0%).
2. **Strict Typing Compliance:** No use of `any` type, all ElysiaJS interfaces validated using TypeBox schema.
3. **Reproducibility Guarantee:** Solver execution with same _random seed_ produces 100% identical schedule _hash_.
4. **Performance Budgets (Per NFR SKPL):**
   - Bun runtime heap memory usage remains **$\le 512$ MB** (_NFR-05_).
   - Student schedule search query completes within **$\le 150$ ms** (_NFR-06_).
5. **Atomic Consistency:** Data import feature guarantees total database _rollback_ if 1 invalid row is found (_Strict Atomic All-or-Nothing_).

---

## 6. Sprint Roadmap (5 Development Iterations)

5 Sprint work plan mapping SKPL requirements and competition/assistance action plan:

```
[Sprint 1: Foundation & Data] -> [Sprint 2: Core Solver Engine] -> [Sprint 3: Dynamic Engine & Swap]
                                                                         |
                                [Sprint 5: Kaprodi & Hardening] <- [Sprint 4: UI Calendar & SSE]
```

### Sprint 1: Data Foundation & Atomic Spreadsheet Validation

- **Target PBI:** FR-SCHED-01, FR-SCHED-02.
- **XP Activity:**
  - TDD for SheetJS parser (testing corrupted input data variations, empty columns, and wrong data types).
  - MariaDB schema configuration using Drizzle ORM (ACID support & _Row-level locking_).
  - Drafting _Strict Atomic Transaction_ module (commit/rollback).

### Sprint 2: Core Deterministic Solver Engine (Spike & TDD)

- **Target PBI:** FR-SCHED-03, FR-SCHED-04.
- **XP Activity:**
  - Intensive _Pair Programming_ for Time-Tick Bitmask implementation (660-bit `BigInt`).
  - Implementation of Mulberry32 PRNG generator (_Fixed Random Seed_).
  - Implementation of MRV heuristic, _Degree Heuristic_, and _Backtracking_.
  - Creating automatic tests to verify 0% conflict and excess class transfer to `UNASSIGNED` list.

### Sprint 3: Dynamic Reschedule & Direct Swap Engine

- **Target PBI:** FR-SCHED-07, FR-SCHED-08.
- **XP Activity:**
  - TDD on empty slot recommendation search algorithm ($\le 2.0$ seconds).
  - Implementation of _Mutual Consent_ protocol (Lecturer A $\leftrightarrow$ Lecturer B) using _State Machine Pattern_.
  - Implementation of temporary _Soft-Locking_ on calendar slots to prevent _race condition_.

### Sprint 4: Visual Time-Grid & Real-Time SSE

- **Target PBI:** FR-SCHED-06, NFR-03, NFR-04.
- **XP Activity:**
  - Creating responsive interactive calendar based on CSS Grid.
  - _Pairing_ for _drag-and-drop_ interface integration with instant visual conflict sensor (consuming bitmask from backend).
  - Implementation of Server-Sent Events (SSE) path via ElysiaJS for schedule update notification.

### Sprint 5: Kaprodi Portal, SLA Worker, & NFR Hardening

- **Target PBI:** FR-SCHED-05, FR-SCHED-09, NFR-01 through NFR-10.
- **XP Activity:**
  - Creating _background cron worker_ for SLA Timeout H-1 (`AUTO_EXPIRED` at 00.00 H-0).
  - Implementation of _Administrative Emergency Override_ flow for BAAK.
  - Final load test (_benchmarking_ memory $\le 512$ MB and solver execution $\le 60$ seconds for 300 classes).
  - Code cleanup (_merciless refactoring_) before official demonstration.

---

## 7. Application Advantages for Academic Assessment & Competition

1. **System Stability Guarantee:** With TDD and CI, every new feature built in Sprint 3 and 4 is guaranteed not to disrupt stability of _solver_ engine built in Sprint 2 (_no regression_).
2. **Accountability & Traceability:** Every line of automatic test becomes direct validation artifact against SKPL document (Traceability Matrix chapter 3.6).
3. **Team Load Efficiency:** Pairing (_Pair Programming_) on critical modules prevents knowledge _deadlock_ if a team member is absent.
