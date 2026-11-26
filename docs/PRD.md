# MASTER PRODUCT REQUIREMENTS DOCUMENT (PRD)
## ORBIT: Operational Rescheduling & Batch Instruction Timetabling

| Document Attribute | Specification Detail |
| :--- | :--- |
| **Document Code** | `GL01-ORBIT-PRD-v1.0` |
| **Status** | **LOCKED / BASELINE** |
| **Unified Context** | 1. Software Engineering Capstone Project (Informatics - ITERA)<br>2. GDGOC ITB Stack 2026 (*Case 1: Smarter Campus and Learning*) |
| **SDLC Methodology** | Hybrid Scrum / Extreme Programming (XP) |
| **Official Tech Stack** | Bun v1.4+, TypeScript Strict, ElysiaJS v1.4+, TypeBox, Drizzle ORM v0.45+, MariaDB 13.x (InnoDB), SolidJS v1.9+, Panda CSS v2.x, Vite v6.x, Biome v2.x |

---

## 1. Executive Summary & Product Vision

### 1.1 Problem Statement

Preparation and management of class schedules within higher education (especially Institut Teknologi Sumatera / ITERA) remains fragmented across separate Google Spreadsheet links between the Joint Preparation Stage (TPB), General Courses (MKU), Faculties, and Study Programs. This lack of integration triggers three critical problems:

1. **Undetected Schedule Conflict:** Manual editing on one *spreadsheet* does not validate student schedules across levels or students retaking prerequisite courses (*retaking courses*).
2. **Non-compliance with Discrete Academic Rules:** Errors in SKS credit allocation (50 minutes theory vs. 170 minutes practicum), ignoring room-transfer buffer time (15 minutes), and violating worship/break windows (*blackout window*).
3. **Mid-semester *Reschedule* Chaos:** Substitute schedule or swap requests between lecturers are handled informally via short messages, taking days to verify, and often resulting in room grabbing (*double-booking*) or sudden changes on D-day.

### 1.2 Product Vision & Solution

**ORBIT** is a centralized web class scheduling platform that combines **deterministic scheduling computation based on discrete mathematical constraints** with **dynamic schedule change orchestration (*reschedule* & *direct swap*) during an ongoing semester**. ORBIT guarantees **0% conflict tolerance (*Hard Constraint*)** down to the individual Student ID (NIM) level and cuts schedule change approval time from days to hours with automatic H-1 cancellation.

### 1.3 Release Scope Strategy (*Release Scope Strategy*)

This document covers two target scales:
* **MVP Scope (*Initial Release / GDGOC Stack 2026*):** Measurably limited to **1 Study Program (Informatics)** and **10 Physical Rooms (Lab & Class/GKU)** with a full cycle from atomic import to H-1 *worker*.
* **Full Scope (*Enterprise Campus Scale / SKPL ITERA*):** Supports multiple study programs, GKU cross-unit *blackout* quota management, up to capacity $\le 300$ classes per solver execution ($\le 60$ seconds) and $\le 500$ concurrent users.

---

## 2. User Characteristics & Authorization Matrix (RBAC)

All users access the system via **Dual JWT (12-hour Access Token & 3-day Refresh Token)** authentication with passwords hashed using **Native Bun Argon2id**.

| Role Code | Actor Description | Main Access |
| :--- | :--- | :--- |
| **Admin BAAK / Operator** (`BAAK`) | Academic administration staff managing the master schedule and shared rooms. | - Manage master data & GKU room *blackout* quota.<br>- Atomically upload integrated `.xlsx` files.<br>- Run deterministic solver with *Fixed Random Seed*.<br>- Adjust `UNASSIGNED` classes via *drag-and-drop*.<br>- Execute *Emergency Override (Force Approve)* on D-day. |
| **Study Program Head** (`KAPRODI`) | Highest academic scheduling policy authorizer at study program level. | - Review load distribution and approve/reject master schedule draft.<br>- Approve or reject *Reschedule* and *Direct Swap* tickets before H-1 deadline. |
| **Lecturer** (`DOSEN`) | Teaching staff for theory or practicum courses. | - Fill availability/unavailability preferences before locking.<br>- View personal teaching calendar (16 weeks).<br>- Submit *Reschedule* (Incidental/Permanent) with slot recommendation feature.<br>- Submit *Direct Swap* and give reciprocal consent (*Mutual Consent*). |
| **Student** (`MAHASISWA`) | Active semester 1 (TPB/Class Group) or upper semester (Regular/Retaking) students. | - Mandatory login using NIM credentials.<br>- View personal 16-week class schedule based on KRS.<br>- Receive *real-time* notifications (SSE) on changes to classes attended. |

---

## 3. Domain Invariants & Absolute Mathematical Rules (*The Iron Rules*)

All modules in ORBIT must comply with the following 8 business invariants without exception:

1. **Discrete 5-Minute Time Grid (660-Bit Weekly Mask):**
   * Operational days: **Monday through Friday**, **07.00 – 18.00 WIB** (11 hours = 660 minutes/day).
   * Smallest time resolution (*tick*): **5 minutes** $\to 132\text{ tick/day} \to \mathbf{660\text{ tick/week}}$ (represented as `BigInt` 660-bit).
2. **Discrete ITERA SKS Load Conversion:**
   * **1 SKS Lecture Theory** = **50 minutes** ($10\text{ ticks}$).
   * **1 SKS Practicum / Laboratory** = **170 minutes** ($34\text{ ticks}$).
3. **Physical Room Transition Buffer (15 Minutes):**
   * Each session allocation on a physical room automatically locks an additional **15 minutes ($3\text{ ticks}$)** immediately after the session ends on that room's bitmask. Lecturers and students are not burdened by this buffer, but the room is prohibited from being used by another class during the *buffer* period.
4. **Absolute *Blackout* Window (Worship & Rest):**
   * **Monday – Thursday:** **12.00 – 13.00 WIB** ($12\text{ ticks}$) for Break & Dzuhur Prayer.
   * **Friday:** **11.30 – 13.30 WIB** ($24\text{ ticks}$) for Friday Prayer & Break.
   * Plus GKU room quota *Blackout* slots set by Admin BAAK.
5. **Automatic SKS Splitting Rule (> 3 Theory SKS):**
   * Practicum courses are not split.
   * Theory courses $\le 3$ SKS conducted in 1 full session.
   * **4 SKS Theory** $\to$ Split into **2 SKS + 2 SKS** on **two different days**.
   * **5 SKS Theory** $\to$ Split into **3 SKS + 2 SKS** on **two different days**.
   * **Odd $N \ge 5$ SKS Theory** $\to$ Split into **largest odd SKS and the remainder even** on **two different days**.
6. **0% Conflict Tolerance (*Hard Constraints*):**
   * Schedule placement is declared **INVALID** if it violates any of:
     * Physical room conflict (including 15-minute buffer and room seat capacity < class participant count).
     * Active teaching schedule conflict for the same lecturer.
     * **Lecturer Preference / Unavailability Time Violation** (applies as *Hard Constraint*).
     * **Individual Student KRS Conflict (NIM-based)**: Both upper-semester and semester 1 (TPB) students are checked using per-NIM bitmask. No single NIM may have two classes at overlapping times.
7. **Deterministic Reproducibility (*Fixed Random Seed*):**
   * Solver uses Pseudo-Random Number Generator (PRNG) **Mulberry32** with a numeric key (`randomSeed: number`). Same input dataset and *seed* guarantee output schedule that is **100% identical bit-per-bit**.
8. **Real 16-Week Teaching Calendar Projection:**
   * Master Schedule has parameter `tanggalMulaiSemester` (Monday Week 1) and runs for **16 teaching weeks**.
   * Schedule change type **Insidental** only modifies the session instance on the specific date and week selected.
   * Schedule change type **Permanent** modifies the weekly pattern from the application effective date until Week 16.

---

## 4. Functional Requirements Specification (*Functional Requirements*)

<!-- [@req:FR-SCHED-01:MUST] [@criticality:high] -->
### `FR-SCHED-01`: Master Data, GKU Blackout, & Lecturer Preference Management
* **Actor:** Admin BAAK, Lecturer
* **Priority:** High (MVP Core)
* **Description & Business Rules:**
  1. Admin BAAK can manage room data (room code, capacity, type `TEORI` / `LAB`, ownership `PRODI` / `GKU`), lecturer data, courses, classes, and set the active semester date range (16 weeks).
  2. Admin BAAK can set special *blackout* slots on `GKU`-type rooms (marking times when GKU rooms are used by other study programs).
  3. Lecturers can mark unavailability/preference teaching slots on the weekly matrix while the master schedule status is still `DRAFT`.
  4. **Form Locking Invariant:** Once Admin BAAK triggers the *Generate Schedule* process (status switches to `GENERATING` or `REVIEW_KAPRODI`), all lecturer preference forms are absolutely locked (`is_locked = true` / *read-only*).
* **Acceptance Criteria:**
  * *Given* schedule status is `DRAFT`, *When* Lecturer marks Monday 07.00–10.00 as unavailable, *Then* lecturer unavailability bitmask is stored and treated as *Hard Constraint* by the solver.
  * *Given* schedule status changes to `GENERATING` or `REVIEW_KAPRODI`, *When* Lecturer tries to change time preferences, *Then* system rejects the change with HTTP `403 Forbidden` code.

---

<!-- [@req:FR-SCHED-02:MUST] [@criticality:high] -->
### `FR-SCHED-02`: Integrated Atomic Batch Import (Single Multi-Sheet `.xlsx`)
* **Actor:** Admin BAAK
* **Priority:** High (MVP Core)
* **Description & Business Rules:**
  1. Admin BAAK uploads **one integrated `.xlsx` file** that must contain 4 standard sheets:
     * Sheet 1 (`Ruangan`): Room Code, Name, Capacity, Type (`TEORI`/`LAB`), Category (`PRODI`/`GKU`).
     * Sheet 2 (`Dosen`): NIP/NIDN, Full Name, Email, Username.
     * Sheet 3 (`Matakuliah_Kelas`): Course Code, Course Name, SKS, Type (`TEORI`/`LAB`), Semester, Class Name (e.g. `RA`, `RB`), Lecturer in Charge NIP.
     * Sheet 4 (`KRS_Mahasiswa`): NIM, Student Name, Semester, Course Code, Class Name, Retaking Status (`TRUE`/`FALSE`). *(Semester 1 students are still registered per NIM with a uniform class group package).*
  2. **Strict All-or-Nothing Atomic Principle:** System validates the structure of all four sheets using TypeBox schema and verifies referential integrity (*foreign keys*) in memory before writing to the database.
  3. If **at least 1 defective row, invalid duplicate, or unresolved reference** is found on any sheet, the entire database transaction is cancelled completely (100% `ROLLBACK`) and the system returns an error report listing the problematic sheet, row, and column.
* **Acceptance Criteria:**
  * *Given* `.xlsx` file contains 2,000 valid KRS rows but row 1.999 refers to a `Course Code` that does not exist in the `Matakuliah_Kelas` Sheet, *When* Admin BAAK uploads that file, *Then* **0 rows** are stored in MariaDB and the system displays a specific error message pointing to the `KRS_Mahasiswa` Sheet row 1.999.

---

<!-- [@req:FR-SCHED-03:MUST] [@criticality:high] -->
### `FR-SCHED-03`: Automatic Deterministic Master Schedule Generator
* **Actor:** Admin BAAK
* **Priority:** High (MVP Core)
* **Description & Business Rules:**
  1. Admin BAAK enters a `fixedRandomSeed` number (or uses a *seed* generated and displayed by the system) then triggers solver execution.
  2. Solver splits courses $> 3$ SKS according to invariant rules, builds a *Static Conflict Graph* based on lecturer and student KRS NIM intersections, and executes a *Backtracking CSP* algorithm with *Minimum Remaining Values* (MRV) heuristic and *Degree Heuristic*.
  3. All *Hard Constraint* rules (Room + 15m Buffer, Active Lecturer, Lecturer Unavailability Preference, Student KRS NIM, *Blackout* Window, and same-day prohibition for SKS split *sibling*) must be met 100%.
* **Acceptance Criteria:**
  * *Given* identical curriculum and KRS dataset and `randomSeed = 20261018`, *When* solver is run repeatedly, *Then* generated schedule placement and the list of `UNASSIGNED` classes produced are 100% identical.
  * *Given* schedule allocation result from solver, *When* tested using invariant validator, *Then* there are exactly **0 conflicts** in room, lecturer, lecturer preference, blackout, or student KRS.

---

<!-- [@req:FR-SCHED-04:MUST] [@criticality:high] -->
### `FR-SCHED-04`: Partial Allocation (`UNASSIGNED`) & Semi-Automatic Adjustment
* **Actor:** Admin BAAK
* **Priority:** High (MVP Core)
* **Description & Business Rules:**
  1. If *overconstrained* condition occurs (room/time insufficient to accommodate all classes without violating *Hard Constraint* after reaching `maxBacktracks` limit), the system must not fail/hang, but saves successfully scheduled classes and places the rest in the `UNASSIGNED` bin.
  2. Admin BAAK can drag (*drag-and-drop*) class cards from the `UNASSIGNED` bin (or move already-plotted classes) into the calendar matrix.
  3. **Instant Visual Conflict Sensor ($0\text{ ms}$ Client-Side):** While a card is being *dragged*, the interface immediately calculates the bitmask locally and colors calendar slots:
     * **Green (`AVAILABLE`):** Safe slot, no conflict, room capacity sufficient.
     * **Red (`CLASH_DANGER`):** Slot violates *Hard Constraint* (accompanied by specific *tooltip* reason: student NIM X conflict, lecturer unavailable, hits 15-minute buffer, or room too small).
  4. System rejects saving (*drop*) on red slots.
* **Acceptance Criteria:**
  * *Given* there are 3 classes in the `UNASSIGNED` list, *When* Admin BAAK *drags* one class to a slot conflicting with 1 retaking student's KRS, *Then* the slot turns red and the system blocks the *drop* action on that slot.

---

<!-- [@req:FR-SCHED-05:MUST] [@criticality:high] -->
### `FR-SCHED-05`: Master Schedule Verification & Approval Flow by Study Program Head
* **Actor:** Admin BAAK, Study Program Head
* **Priority:** High (MVP Core)
* **Description & Business Rules:**
  1. After the draft schedule is ready, Admin BAAK submits the schedule to the Study Program Head (schedule status switches to `REVIEW_KAPRODI`).
  2. Study Program Head reviews the master schedule matrix, room fill statistics, and lecturer teaching load.
  3. Study Program Head can choose:
     * **Approve (`APPROVE`):** Schedule status switches to `PUBLISHED`, 16-week calendar projection is formed, and SSE notification is sent to all lecturers and students.
     * **Reject / Revise (`REJECT`):** Study Program Head must fill in revision notes, schedule status returns to `DRAFT_REVISION`, and notification is sent to Admin BAAK.
* **Acceptance Criteria:**
  * *Given* schedule status is `REVIEW_KAPRODI`, *When* Study Program Head presses the Approve button, *Then* schedule changes to `PUBLISHED` with *Optimistic Locking* (`version + 1`) and can be viewed by students.

---

<!-- [@req:FR-SCHED-06:MUST] [@criticality:high] -->
### `FR-SCHED-06`: 16-Week Calendar Projection, SSE Notification, & Official Schedule Export
* **Actor:** Student, Lecturer, Study Program Head, Admin BAAK
* **Priority:** High (MVP Core)
* **Description & Business Rules:**
  1. All logged-in users can view class schedules in a navigable time-grid view per week (**Week 1 to Week 16**).
  2. Students only see classes contracted on their KRS; Lecturers see their personal teaching schedule; Admin BAAK & Study Program Head can filter by room, lecturer, semester, or class.
  3. **Real-Time SSE Stream:** When a new schedule is approved, *reschedule* approved, or *direct swap* occurs, the server sends an event via *Server-Sent Events* (`/api/events/stream`) so the user's screen calendar is updated immediately without reloading the page (*page refresh*).
  4. Users can export the official schedule to **PDF** (complete with letterhead and official ITERA visual identity) and **Excel (`.xlsx`)**.
* **Acceptance Criteria:**
  * *Given* Student is viewing Week 4 calendar page, *When* Study Program Head approves a *reschedule* ticket for one of the student's classes in Week 4, *Then* the schedule card on the student's screen moves to the new slot in *real-time* within $\le 1$ second accompanied by a *toast notification*.

---

<!-- [@req:FR-SCHED-07:MUST] [@criticality:high] -->
### `FR-SCHED-07`: Dynamic Class Reschedule + Slot Recommendation & Soft Lock
* **Actor:** Lecturer, Study Program Head
* **Priority:** High (MVP Core)
* **Description & Business Rules:**
  1. On `PUBLISHED` schedule, Lecturer can select one of their teaching sessions to propose a schedule change by choosing type:
     * **Insidental (`INCIDENTAL`):** Changes only 1 meeting on a specific week/date.
     * **Permanent (`PERMANENT`):** Changes the schedule of that session from the selected week until Week 16.
  2. **H-1 Submission Deadline Validation:** Submission must be made at least H-1 before the original session date or target session date (before 00.00 WIB on the execution date).
  3. **Empty Slot Recommendation Engine ($\le 2.0$ seconds):** System performs bitwise OR operation on the schedule of all students (NIM) in that class, the lecturer in charge schedule, *blackout* window, and room schedule for the related week to present a list of empty time slots & rooms that are 100% conflict-free.
  4. **`SOFT_LOCK` Mechanism:** When a lecturer submits an application on a selected recommended slot, the system sets `SOFT_LOCK` status on the target slot & room so it cannot be selected by other lecturer applications while the ticket is still `WAITING_KAPRODI_APPROVAL`.
  5. Ticket is forwarded to the Study Program Head dashboard to be approved or rejected.
* **Acceptance Criteria:**
  * *Given* Lecturer submits *Insidental Reschedule* for Week 5 meeting, *When* system scans empty slots, *Then* within $\le 2.0$ seconds system only displays slots and rooms free from conflicts of the entire class's student KRS, 15-minute buffer satisfied, and outside *blackout* hours.
  * *Given* Slot X in Room GK1-101 has been proposed by Lecturer A (status `SOFT_LOCK`), *When* Lecturer B searches for recommended slot at the same time, *Then* Room GK1-101 at Slot X does not appear as available.

---

<!-- [@req:FR-SCHED-08:MUST] [@criticality:high] -->
### `FR-SCHED-08`: Direct Schedule Swap (*Direct Swap*) with *Mutual Consent*
* **Actor:** Requesting Lecturer (Lecturer A), Partner Lecturer (Lecturer B), Study Program Head
* **Priority:** High (MVP Core)
* **Description & Business Rules:**
  1. Lecturer A can propose a schedule and room swap with a session belonging to Lecturer B with the absolute requirement:
     * **Session Duration / SKS Weight Must Be Identical:** Swapped sessions must have exactly the same duration (e.g. a 2 SKS Theory session [100 minutes] can only be swapped with a 2 SKS Theory session [100 minutes]).
     * **Swap Type:** Can be selected **Insidental** (1 meeting on a specific week) or **Permanent** (rest of semester).
     * **Cross-validation of KRS & Capacity with 0% Conflict:** System validates that:
       * All Class A students do not experience KRS conflict if moved to Lecturer B's time slot, and Room B capacity $\ge$ Class A student count.
       * All Class B students do not experience KRS conflict if moved to Lecturer A's time slot, and Room A capacity $\ge$ Class B student count.
       * Lecturer A and Lecturer B both do not conflict at the destination slot and do not violate *Hard Constraint* preference.
  2. **Reciprocal Consent Protocol (*Mutual Consent*):**
     * When proposed by Lecturer A, ticket status is `WAITING_PEER_CONSENT` and both slots are `SOFT_LOCK`.
     * Lecturer B receives notification and can choose **Approve** or **Reject**.
     * If Lecturer B **Rejects**, ticket becomes `REJECTED_BY_PEER` and `SOFT_LOCK` is released.
     * If Lecturer B **Approves**, ticket status switches to `WAITING_KAPRODI_APPROVAL` and only then enters the Study Program Head verification queue.
* **Acceptance Criteria:**
  * *Given* Lecturer A (2 SKS session) tries to submit *Direct Swap* with Lecturer B's session (3 SKS), *Then* system immediately rejects the application because session durations are not identical.
  * *Given* Lecturer A submits a valid *Direct Swap* to Lecturer B, *When* Lecturer B has not yet approved the ticket, *Then* the ticket **does not appear** in the Study Program Head approval list.

---

<!-- [@req:FR-SCHED-09:MUST] [@criticality:high] -->
### `FR-SCHED-09`: Automatic Expiry Management & H-1 SLA Timeout (`AUTO_EXPIRED`)
* **Actor:** Background Worker (System Cron)
* **Priority:** High (MVP Core)
* **Description & Business Rules:**
  1. Background *Cron Worker* runs every minute to check all *Reschedule* and *Direct Swap* tickets still pending (`WAITING_PEER_CONSENT` or `WAITING_KAPRODI_APPROVAL`).
  2. If server time has passed **00.00 WIB on the class session execution date (H-0)**—whichever comes first between the original session date or target session date—and the ticket is not yet `APPROVED`:
     * System atomically changes ticket status to **`AUTO_EXPIRED`**.
     * All `SOFT_LOCK` on related slots are immediately released.
     * System sends SSE notification to the requesting lecturer (and partner lecturer) that the request has automatically expired due to exceeding H-1 SLA.
* **Acceptance Criteria:**
  * *Given* a *Reschedule* ticket for Wednesday, October 21, 2026 still `WAITING_KAPRODI_APPROVAL` on Tuesday night at 23.59 WIB, *When* server clock touches 00.00.00 WIB on October 21, 2026, *Then* ticket status automatically changes to `AUTO_EXPIRED` and `SOFT_LOCK` is removed.

---

<!-- [@req:FR-SCHED-10:MUST] [@criticality:high] -->
### `FR-SCHED-10`: Administrative Emergency Override Execution (*Force Approve*)
* **Actor:** Admin BAAK
* **Priority:** Medium-High (MVP Core)
* **Description & Business Rules:**
  1. In critical/emergency conditions on execution day (H-0)—e.g. lab power suddenly out or lecturer experiences medical emergency so ticket is already `AUTO_EXPIRED` or change must be made on D-day—Admin BAAK has authority to execute **Emergency Override (*Force Approve*)**.
  2. Admin BAAK can reactivate an `AUTO_EXPIRED` ticket or move a class session on D-day with the requirement:
     * **Mandatory Emergency Justification Reason (*Mandatory Audit Reason*):** Minimum 15 characters.
     * **Still Passes Real-Time Hard Constraint Validator:** System still runs bitmask check to ensure the emergency move **does not hit** a room in use or student KRS schedule. If conflict, *override* is still rejected.
  3. Transaction is stored in the permanent `audit_logs` table with `EMERGENCY_OVERRIDE` marker and immediately broadcasts emergency notification via SSE to related lecturers and students.
* **Acceptance Criteria:**
  * *Given* a ticket with `AUTO_EXPIRED` status on D-day, *When* Admin BAAK executes *Force Approve* by filling in an emergency reason and the target slot is still conflict-free, *Then* ticket status becomes `OVERRIDE_APPROVED`, schedule is updated, audit log is recorded, and SSE notification is sent.

---

## 5. Status Lifecycles (*State Machines*)

### 5.1 Master Schedule Status Lifecycle (`master_schedules.status`)
```
[ DRAFT ] ──(Admin Trigger Solver)──► [ GENERATING ]
    ▲                                       │
    │                                       ▼
    │                        [ DRAFT_READY / UNASSIGNED_PENDING ]
    │                                       │
    │                             (Admin Submit to Kaprodi)
    │                                       ▼
[ DRAFT_REVISION ] ◄──(Kaprodi Reject)── [ REVIEW_KAPRODI ]
                                             │
                                    (Kaprodi Approve)
                                             ▼
                                       [ PUBLISHED ] (Lecturer Preference Forms Locked Permanently)
```

### 5.2 Reschedule & Direct Swap Ticket Status Lifecycle (`tickets.status`)
```
(Specific to Direct Swap)
[ WAITING_PEER_CONSENT ] ──(Partner Lecturer Reject)──► [ REJECTED_BY_PEER ]
            │
   (Partner Lecturer Approves)
            ▼
[ WAITING_KAPRODI_APPROVAL ] ──(Kaprodi Reject)──────► [ REJECTED_BY_KAPRODI ]
            │                 ──(Kaprodi Approves)─────► [ APPROVED ]
            │
   (Passes 00.00 WIB H-0)
            ▼
      [ AUTO_EXPIRED ] ──(Admin BAAK Force Override + Audit Reason)──► [ OVERRIDE_APPROVED ]
```

---

## 6. Non-Functional Requirements Specification (*Non-Functional Requirements*)

| ID | Parameter | Target Specification & Testable Metric |
| :--- | :--- | :--- |
| **NFR-01** | **Availability** | System availability minimum **99.5%** during the active teaching semester. |
| **NFR-02** | **Reliability & Zero-Clash** | *Hard Constraint* violation tolerance (room conflict, 15m buffer, active lecturer, lecturer preference, student KRS NIM, blackout window, SKS sibling) is **EXACTLY 0% (Zero)**. Import and mutation transactions must be **ACID Atomic**. |
| **NFR-03** | **Ergonomics & Visual UI** | Calendar matrix interface (*time-grid*) uses **SolidJS (Zero Virtual DOM)** and **Panda CSS** with instant color visual sensor ($0\text{ ms}$ network latency during *drag-and-drop*) and minimum **44px** tap target for accessibility. |
| **NFR-04** | **Portability** | Based on modern web standards (HTML5/CSS Layers/ES2024) responsive on desktop, laptop, tablet, and smartphone across OS. |
| **NFR-05** | **Memory Budget** | Bun runtime *heap memory* consumption during solver computation limited to maximum **$\le 512\text{ MB}$** with **0 memory leak**. |
| **NFR-06** | **Response Time** | - Automatic master schedule solver execution completes within **$\le 60$ seconds** for load $\le 300$ classes.<br>- Empty slot search for *reschedule* recommendation completes within **$\le 2.0$ seconds**.<br>- Student personal schedule query completes within **$\le 150\text{ ms}$ (p95)** under load $\le 500$ concurrent users. |
| **NFR-07** | **Safety** | *Not Applicable (N/A)* — Pure information system without hazardous hardware instrument control. |
| **NFR-08** | **Security, Concurrency & Audit** | - Passwords hashed with **Native Bun Argon2id**.<br>- Authentication **Dual JWT** + authorization **Elysia RBAC Macro**.<br>- *Race condition* protection using **Optimistic Locking (`version`)** and **Idempotency-Key (SHA-256, 24h TTL)**.<br>- SQL Injection protection via **Drizzle ORM** and **`ON DELETE RESTRICT`** relations.<br>- Permanent `audit_logs` recording for every schedule change. |
| **NFR-09** | **Language** | All UI labels, date/time formats (WIB), error messages, and export documents use **standard Indonesian**. |
| **NFR-10** | **Branding Compliance** | UI theme (Panda CSS color tokens) and exported PDF documents must contain official visual identity, letterhead, and logo of **Institut Teknologi Sumatera (ITERA)**. *(Scope note MVP/hackathon: ITERA visual identity deferred to enterprise release; MVP uses Persona 5 + Orbit Planet theme with gold/ink/red palette. This amendment is recorded in tech stack.md §11.)* |

---

## 7. Atomic Import File Structure Specification (`.xlsx`)

To fulfill `FR-SCHED-02`, the spreadsheet uploaded to endpoint `POST /api/import/batch` must have exactly 4 sheets with the following names and columns:

### Sheet 1: `Ruangan`
| Column | Data Type | Example | TypeBox Validation Rule |
| :--- | :--- | :--- | :--- |
| `kode_ruang` | String (PK) | `GK1-302` | Must be unique, length 3–20 characters, alphanumeric & hyphen. |
| `nama_ruang` | String | `Ruang Kelas GKU 1 Lt. 3` | Required, max 100 characters. |
| `kapasitas` | Integer | `60` | Positive integer $\ge 10$ and $\le 500$. |
| `tipe_ruang` | Enum | `TEORI` | Must be `TEORI` or `LAB`. |
| `kategori` | Enum | `GKU` | Must be `PRODI` or `GKU`. |

### Sheet 2: `Dosen`
| Column | Data Type | Example | TypeBox Validation Rule |
| :--- | :--- | :--- | :--- |
| `nip` | String (PK) | `199008152019031012` | Must be unique, numeric/alphanumeric 5–30 characters. |
| `nama_dosen` | String | `Dr. Budi Santoso, S.Kom., M.T.` | Required, max 120 characters. |
| `email` | String | `budi.santoso@if.itera.ac.id` | Valid and unique email format. |

### Sheet 3: `Matakuliah_Kelas`
| Column | Data Type | Example | TypeBox Validation Rule |
| :--- | :--- | :--- | :--- |
| `kode_mk` | String | `IF2104` | Course code, 4–15 characters. |
| `nama_mk` | String | `Dasar Rekayasa Perangkat Lunak` | Required, max 120 characters. |
| `sks` | Integer | `3` | Integer between `1` and `6`. |
| `tipe_mk` | Enum | `TEORI` | Must be `TEORI` or `LAB`. |
| `semester_mk`| Integer | `3` | Curriculum semester between `1` and `8`. |
| `nama_kelas` | String | `RA` | Class parallel code (combination `kode_mk` + `nama_kelas` must be unique). |
| `nip_dosen` | String (FK) | `199008152019031012` | Must refer to existing `nip` in Sheet `Dosen`. |

### Sheet 4: `KRS_Mahasiswa`
| Column | Data Type | Example | TypeBox Validation Rule |
| :--- | :--- | :--- | :--- |
| `nim` | String | `125140075` | Student NIM (8–15 digits). |
| `nama_mhs` | String | `Dzulkifli Anwar` | Required, max 120 characters. |
| `semester_mhs`| Integer | `3` | Active student semester (`1` to `14`). |
| `kode_mk` | String (FK) | `IF2104` | Must refer to combination `kode_mk` + `nama_kelas` in Sheet 3. |
| `nama_kelas` | String (FK) | `RA` | Must refer to combination `kode_mk` + `nama_kelas` in Sheet 3. |
| `mengulang` | Boolean | `FALSE` | Must be `TRUE` or `FALSE` (or `1`/`0`). |

*(Additional Validation Note: When processing Sheet 4, the system calculates the total students per class. If the number of students in a class exceeds the capacity of the largest matching-type room in Sheet 1, the transaction is immediately rejected during initial validation.)*

---

## 8. Scope Limitations (*Out of Scope*)

To maintain system engineering focus, ORBIT explicitly **DOES NOT cover**:
1. KRS filling, registration, or Kartu Rencana Studi changes by students (ORBIT receives final KRS results via atomic import).
2. Recording student daily class attendance / presence and daily teaching minutes.
3. UKT tuition payment management or academic grade index (IPK/KHS) management.

---

## 9. Traceability Matrix

| Requirement ID | Requirement Name | Design Artifact (SKPL) | Target Sprint (SDLC) | Test Gate (XP TDD) |
| :--- | :--- | :--- | :--- | :--- |
| **FR-SCHED-01** | Master Data, GKU Blackout, & Preference Lock | UC-1, AD-1, CD-1 | Sprint 1 | `tests/unit/preferences.test.ts` |
| **FR-SCHED-02** | Atomic Batch Import (`.xlsx` 4-Sheet) | UC-1, AD-1, SD-1 | Sprint 1 | `tests/integration/atomic-import.test.ts` |
| **FR-SCHED-03** | Deterministic Schedule Generator (Fixed Seed) | UC-1, AD-1, SD-2 | Sprint 2 | `tests/unit/csp-solver.test.ts` |
| **FR-SCHED-04** | Partial Allocation (`UNASSIGNED`) & Drag-Drop | UC-1, AD-1, SD-2 | Sprint 2 & 4 | `tests/unit/clash-sensor.test.ts` |
| **FR-SCHED-05** | Verification & Approval Flow by Head of Study Program | UC-1, AD-1, SD-3 | Sprint 5 | `tests/integration/approval.test.ts` |
| **FR-SCHED-06** | 16-Week Calendar, SSE, & PDF/Excel Export | UC-1, AD-1, SD-6 | Sprint 4 | `tests/integration/sse-export.test.ts` |
| **FR-SCHED-07** | Dynamic Reschedule + Recommendation & Soft Lock | UC-1, AD-3, SD-4 | Sprint 3 | `tests/unit/reschedule-slots.test.ts` |
| **FR-SCHED-08** | Direct Swap Equivalent SKS + Mutual Consent | UC-1, AD-2, SD-5 | Sprint 3 | `tests/integration/direct-swap.test.ts` |
| **FR-SCHED-09** | Expiry Management & H-1 SLA Timeout | UC-1, AD-3, AD-4 | Sprint 5 | `tests/unit/sla-worker.test.ts` |
| **FR-SCHED-10** | Administrative Emergency Override BAAK | UC-1, AD-4 | Sprint 5 | `tests/integration/override.test.ts` |

---

## 10. Addendum A — Full Port of ORBIT v1.2 Prototype to Frontend (Option A)

| Attribute | Detail |
| :--- | :--- |
| **Source** | `orbit-v1.2.zip` → `index.html`, `README.md`, `WCAG-AUDIT.md`, `WCAG-MATRIX.md`, `audit-results.json` |
| **User Decision** | **Option A — full behavior simulation port** (UI + demo flow moved as-is; mock data/`localStorage`; no backend) |
| **Status** | PROPOSED — awaiting approval. Baseline §1–§9 unchanged. |

<!-- [@req:PORT-01:MUST] [@criticality:high] -->
### `@req:PORT-01:MUST` — Full port, runs without backend
The application at `apps/web` must open a **landing** with headline `SETIAP JADWAL. SATU ORBIT.`, four role cards (MAHASISWA, DOSEN, KAPRODI, BAAK), `LOGIN ↗` button leading to login screen, and demo account login (e.g. `baak`) leading to that role's workspace. **No `fetch`, XHR, or `EventSource` to `apps/api`**; all state comes from local simulation data and `localStorage`.
- *Observed criterion:* after clicking `LOGIN ↗` and typing `baak`, page displays BAAK sidebar (Home/Data/Schedule/Other) without network request; `↗ Exit demo` button returns to landing.

<!-- [@req:PORT-02:MUST] [@criticality:high] -->
### `@req:PORT-02:MUST` — Four workspaces and navigation per prototype
Each role must have nav exactly: MAHASISWA `[Jadwal, Perubahan, Lainnya]`, DOSEN `[Jadwal, Pengajuan, Preferensi, Lainnya]`, KAPRODI `[Persetujuan, Jadwal, Statistik, Lainnya]`, BAAK `[Beranda, Data, Jadwal, Lainnya]`. Active button marked `aria-current="page"` and gold visual compound.
- *Observed criterion:* switching nav replaces `main` content without changing role; exit demo returns to landing.

<!-- [@req:PORT-03:MUST] [@criticality:high] -->
### `@req:PORT-03:MUST` — 16-week calendar, three modes, and blackout
Calendar must display Weeks `01`–`16` (default `05`), modes `Daily`/`Weekly`/`Agenda`, Monday–Friday 07.00–18.00, 7 example courses, and blackout Monday–Thursday 12.00–13.00 and Friday 11.30–13.30. Clicking event opens detail sheet.
- *Observed criterion:* `‹` button disabled at week 1, `›` button disabled at week 16; weekly mode displays 5 day columns + blackout label; clicking `Basis Data` event opens dialog containing `IF201 / RA` and time `07.00–08.40`.

<!-- [@req:PORT-04:MUST] [@criticality:high] -->
### `@req:PORT-04:MUST` — Lecturer, Head of Study Program, and preference simulation flow
Must provide: reschedule/swap submission with `Insidental`/`Permanent` scope, application review, ticket list, approve/reject decision (rejection **requires** reason), requester cancellation, `Mark as read` notification, profile, motion/ambience settings stored in `localStorage`, and time preference validation 07.00–18.00 at 5-minute intervals.
- *Observed criterion:* rejecting ticket without reason shows inline error `Enter a rejection reason before rejecting the request.`; range `08:33–10:00` rejected with error `Range must be valid: 07.00–18.00, 5-minute intervals, and start before end.` (correction note: `08:30` is a valid 5-minute tick per prototype, so not an invalid example).

<!-- [@req:PORT-05:MUST] [@criticality:high] -->
### `@req:PORT-05:MUST` — BAAK and Head of Study Program simulation flow
Simulation generator must set `allocated = 297` after ±2.2 seconds; BAAK editor must provide `UNASSIGNED` session placement, undo/redo, save draft (local commit), and `Submit to Head of Study Program` button active only if `allocated === 300` and no staged items. Kaprodi must be able to `Publish demo` / `Request demo revision`. Atomic import and CSV export available as simulation.
- *Observed criterion:* before generator, Home displays `297/300`; after generator + 3 `stage` + `commitDraft`, Home displays `300/300` and `Submit to Head of Study Program` button not disabled; `Download sample CSV` produces `orbit-demo.csv`.

<!-- [@req:PORT-06:MUST] [@criticality:medium] -->
### `@req:PORT-06:MUST` — Visual and motion parity via Panda CSS
Colors must use Panda tokens: `orbit.gold #C0A146`, `orbit.ink #1F1A17`, `orbit.red #DA251C`, `paper #F3EAD6`, `muted #B5A99A`, `line #51483B`, `surface #29231E`, `green #34D399`, `warn #FBBF24`, `danger #F87171`, `info #60A5FA`. Typography Oxanium (display) + Inter (body), dark mode, `clip-path` angular, orbit/slam/wipe/slide animation, target ≥44px, and `prefers-reduced-motion: reduce` disables animation.
- *Observed criterion:* `bun x panda codegen` produces tokens in `apps/web/styled-system/tokens`; no new inline `<style>` blocks in components; `Pause motion` button adds/removes `no-motion` class on `body` and persists after reload.

<!-- [@req:PORT-07:MUST] [@criticality:high] -->
### `@req:PORT-07:MUST` — Accessibility equivalent to prototype
Must have skip-link `Skip to main content`, one `<main id="main">`, associated labels on all input/select/textarea, `aria-pressed` on toggle, dialog with background `inert`, focus trap + Escape + focus return to trigger, toast `role="status" aria-live="polite"`, and error inline `role="alert"`.
- *Observed criterion:* Tab from skip-link to `main`; Escape closes sheet and returns focus to trigger button; all visible controls ≥44px.

<!-- [@req:PORT-08:MUST] [@criticality:medium] -->
### `@req:PORT-08:MUST` — SolidJS + Panda CSS implementation and green gate
Port must be written with SolidJS signals/store and Panda CSS (`css`/`cva`/tokens), not untyped string class. Old substituted presentation modules (`views/*.tsx`, `TimeGrid.tsx`, `slot.recipe.ts`, `AuthContext.tsx`) must be deleted so no dead code remains; old domain services tested (`clash-sensor`, `grid-calculator`) retained.
- *Observed criterion:* `cd apps/web && bun x tsc --noEmit` EXIT 0; `bun run build` EXIT 0; `task ci` EXIT 0.

---

## 11. Addendum B — Schema Migration & Traceability FR-SCHED-11/12/13 (Policy A)

| Attribute | Detail |
| :--- | :--- |
| **Source** | `docs/PRD revisi.md` FR-SCHED-11/12/13, `docs/TDD revisi.md` R-09/R-10/R-11/R-12/R-14/R-17 |
| **User Decision** | **A** — administrative reset policy set in this addendum: only BAAK with another BAAK verifier, reason required ≥15 characters, audit without password/token, and all sessions revoked. |
| **Status** | PROPOSED — awaiting approval. Addendum A (Option A frontend) unchanged. |

<!-- [@req:DB-01:MUST] [@criticality:high] -->
### `@req:DB-01:MUST` — Database schema parity
All 16 tables defined in `apps/api/src/db/schema/*.ts` must be available in MariaDB `orbit`, including `users`, `sse_events`, `audit_logs`, `krs_entries`, and `soft_locks` that currently do not exist. Synchronization process must be repeatable (`idempotent`) without deleting data.
- *Observed criterion:* `SHOW TABLES` displays 16 tables; `soft_locks`, `atomic-import`, `approval`, `events`, `preferences` tests no longer fail due to `ER_NO_SUCH_TABLE`.

<!-- [@req:NOTIF-01:MUST] [@criticality:medium] -->
### `@req:NOTIF-01:MUST` — Notification center & authorized history (FR-SCHED-11)
Persistent notifications stored per account with read/unread status, `unread`/`action` filter, and marking read only for own account. Change history displays before/after from `audit_logs`; audit readable only by BAAK and read-only. Reading notification **does not** change object/ticket status.
- *Observed criterion:* `GET /api/me/notifications` returns logged-in account's notifications; `POST /api/me/notifications/:id/read` rejects another account's notification (403/404); `GET /api/admin/audit` rejected for DOSEN (403); after mark-read ticket status remains unchanged.

<!-- [@req:PREF-01:MUST] [@criticality:medium] -->
### `@req:PREF-01:MUST` — Per-account experience preferences (FR-SCHED-12)
`GET`/`PATCH /api/me/preferences` stores `calendarMode`, `density`, `motion`, `ambience` per user in `user_preferences` table (one row per user). Enum values validated; account cannot read/change another account's preferences; dark mode only; device `prefers-reduced-motion` overrides stored client-side `motion` preference.
- *Observed criterion:* PATCH as user A then GET from another device/session as user A returns same value; GET as user B does not return user A's data; PATCH `calendarMode: "invalid"` rejected 400.

<!-- [@req:SEC-01:MUST] [@criticality:high] -->
### `@req:SEC-01:MUST` — Account security & administrative recovery (FR-SCHED-13, Policy A)
Login rejects accounts without exactly one role from `BAAK|KAPRODI|DOSEN|MAHASISWA`. `POST /api/me/change-password` verifies current password. `POST /api/admin/users/:id/reset-password` only for BAAK, must include `verifierId` which is a **different active BAAK account**, `verificationProof`, and `reason` ≥15 characters; old password not required. Reset increases `users.authVersion`, revokes all `refresh_tokens`, writes `audit_logs` without password/token, and causes all old access tokens (along with private SSE) to be rejected with 401.
- *Observed criterion:* reset request by DOSEN rejected 403; reset without another BAAK verifier or reason <15 characters rejected 400; after successful reset, old access token yields 401 on protected endpoint and SSE; audit entry contains actor/verifier/reason but no password or token.

---

## 12. Addendum C — Green Gate (Anti-Slop & Test Determinism)

<!-- [@req:QUAL-01:MUST] [@criticality:medium] -->
### `@req:QUAL-01:MUST` — Zero anti-slop violations on `asep check --rigor T2`
All source files must be free of `else`, nested `if` >1 level, and decorative banner comments per XP/SDLC rules. Refactoring must be **without behavior change**: existing tests still pass.
- *Observed criterion:* `asep check --rigor T2` reports `anti_slop_violations = 0` and `passed = true`.

<!-- [@req:TEST-01:MUST] [@criticality:medium] -->
### `@req:TEST-01:MUST` — Deterministic integration test
`preferences-route` test must pass in the full suite without depending on file order or leftover `master_schedules` rows from other tests.
- *Observed criterion:* `bun test` (full suite) EXIT 0 with 0 failures.

---

## 13. Addendum D — Content Translation to English (User Decision B)

<!-- [@req:I18N-01:MUST] [@criticality:medium] -->
### `@req:I18N-01:MUST` — All repo content in English
All documentation, code comments, and user-visible strings are translated into English. Mechanical tags (`@req:*`, `@design:*`, `@impl:*`, `@test:*`), identifiers, paths, commands, constant values, and technical message formats remain unchanged. NFR-09 policy (Indonesian for UI) is explicitly overridden by this user decision.
- *Observed criterion:* no Indonesian sentences remain in target files; `asep check --rigor T2` remains `passed=true`; `task ci` remains EXIT 0; tests asserting UI strings updated to English equivalents.
