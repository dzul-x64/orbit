# MASTER PRODUCT REQUIREMENTS DOCUMENT (PRD)
## ORBIT: Operational Rescheduling & Batch Instruction Timetabling

| Document Attribute | Specification Detail |
| :--- | :--- |
| **Document Code** | `GL01-ORBIT-PRD-v1.1` |
| **Status** | REVISED BASELINE — FDD decisions agreed; document reconciliation for review, not yet verified against implementation |
| **Unified Context** | 1. Software Engineering Final Project (Informatics Engineering - ITERA)<br>2. GDGOC ITB Stack 2026 (*Case 1: Smarter Campus and Learning*) |
| **SDLC Methodology** | Hybrid Scrum / Extreme Programming (XP) |
| **Official Tech Stack** | Bun v1.4+, TypeScript Strict, ElysiaJS v1.4+, TypeBox, Drizzle ORM v0.45+, MariaDB 13.x (InnoDB), SolidJS v1.9+, Panda CSS v2.x, Vite v6.x, Biome v2.x |

---

## 0. Revision History and Authority

v1.1 reconciles PRD v1.0 with FDD v1.0 §11 (R-01–R-19). Old IDs retained; FR-SCHED-11–13 added for cross-role needs. PRD is the source of business rules, FDD source of user experience, TDD source of technical contracts. Business requirements not revised remain in force. New technical details in TDD still need review; no feature claim has been implemented. If v1.0 tech stack still states TTL SOFT_LOCK 15 minutes, that provision does not apply to waiting tickets.

---

## 1. Executive Summary & Product Vision

### 1.1 Problem Statement
Course schedule preparation and management in the higher education environment (especially Institut Teknologi Sumatera / ITERA) remains fragmented across separate Google Spreadsheet links between the Joint Preparation Stage (TPB), General Courses (MKU), Faculties, and Study Programs. This disconnection triggers three critical problems:
1. **Undetected Schedule Conflicts:** Manual edits to one *spreadsheet* do not validate student schedules across levels or students retaking prerequisite courses (*retaking courses*).
2. **Discrete Academic Rule Non-Compliance:** SKS duration allocation errors (50 minutes theory vs. 170 minutes practicum), ignoring room transition buffer time (15 minutes), and violation of worship/break windows (*blackout window*).
3. **Mid-Semester *Reschedule* Chaos:** Substitute schedule or lecturer-to-lecturer swap requests are handled informally via short messages, taking days to verify, and often resulting in room grabbing (*double-booking*) or sudden changes on H-day.

### 1.2 Product Vision & Solution
**ORBIT** is a centralized web course scheduling platform that combines **deterministic discrete-constraint mathematical scheduling optimization computation** with **dynamic schedule change orchestration (*reschedule* & *direct swap*) during the ongoing semester**. ORBIT guarantees **0% conflict tolerance (*Hard Constraint*)** down to the individual Student ID (NIM) level and cuts schedule change approval time from days to hours with automatic H-1 cancellation.

### 1.3 Release Scope Strategy
This document covers two target scales:
* **MVP Scope (*Initial Release / GDGOC Stack 2026*):** Measurably limited to **1 Study Program (Informatics Engineering)** and **10 Physical Rooms (Lab & Classroom/GKU)** with full cycle from atomic import to H-1 *worker*.
* **Full Scope (*Enterprise Campus Scale / SKPL ITERA*):** Supports multiple study programs, cross-unit GKU general lecture building *blackout* quota management, up to capacity of $\le 300$ classes per solver execution ($\le 60$ seconds) and $\le 500$ concurrent users.

---

## 2. User Characteristics & Authorization Matrix (RBAC)

All users access the system via **Dual JWT (12-hour Access Token & 3-day Refresh Token)** authentication with passwords *hashed* using **Native Bun Argon2id**.

| Role (*Role Code*) | Actor Description | Main Access Rights |
| :--- | :--- | :--- |
| **Admin BAAK / Operator** (`BAAK`) | Academic administration staff managing master schedule and shared rooms. | - Manage master data & GKU room *blackout* quota.<br>- Upload integrated `.xlsx` file atomically.<br>- Run deterministic solver with *Fixed Random Seed*.<br>- Adjust `UNASSIGNED` classes via *drag-and-drop*.<br>- Execute *Emergency Override (Force Approve)* on H-day. |
| **Head of Study Program** (`KAPRODI`) | Highest authorizer of academic schedule policy at study program level. | - Review load distribution and approve/reject master schedule draft.<br>- Approve or reject *Reschedule* and *Direct Swap* tickets before H-1 cutoff. |
| **Course Lecturer** (`DOSEN`) | Teaching staff for theory or practicum courses. | - Fill out unavailability/preference time form before locking.<br>- View personal teaching calendar (16 weeks).<br>- Submit *Reschedule* (Incidental/Permanent) with slot recommendation feature.<br>- Submit *Direct Swap* and give mutual consent. |
| **Student** (`MAHASISWA`) | Active semester 1 (TPB/Rombel) or upper semester (Regular/Retaking) students. | - Login required using NIM credentials.<br>- View personal 16-week course schedule based on KRS.<br>- Receive *real-time* (SSE) notifications on changes to attended classes. |

**Account policy:** exactly one role of the four codes above per account; role determined by server, no role selection or transfer. Access is checked per resource and data scope, not just menu. Credential recovery follows FR-SCHED-13; not all BAAK are automatically authorized to reset passwords.

---

## 3. Domain Invariants & Absolute Mathematical Rules (*The Iron Rules*)

All modules in ORBIT must comply with the following 8 business invariants without exception:

1. **Discrete 5-Minute Time Grid (660-Bit Weekly Mask):**
   * Operational days: **Monday to Friday**, **07.00 – 18.00 WIB** (11 hours = 660 minutes/day).
   * Smallest time resolution (*tick*): **5 minutes** $\to 132\text{ ticks/day} \to \mathbf{660\text{ ticks/week}}$ (represented as 660-bit `BigInt`).
2. **Discrete ITERA SKS Load Conversion:**
   * **1 Theory Course SKS** = **50 minutes** ($10\text{ ticks}$).
   * **1 Practicum/Laboratory SKS** = **170 minutes** ($34\text{ ticks}$).
3. **Physical Room Transition Buffer (15 Minutes):**
   * Each session allocation on a physical room automatically locks an additional **15 minutes ($3\text{ ticks}$)** immediately after the session ends on that room's bitmask. Lecturers and students are not burdened by this buffer, but the room is prohibited from being used by another class during the *buffer* period.
4. **Absolute *Blackout* Window (Worship & Break):**
   * **Monday – Thursday:** **12.00 – 13.00 WIB** ($12\text{ ticks}$) for Break & Dzuhur Prayer.
   * **Friday:** **11.30 – 13.30 WIB** ($24\text{ ticks}$) for Friday Prayer & Break.
   * Plus GKU room quota *blackout* slots set by Admin BAAK.
5. **Automatic SKS Splitting Rule (> 3 Theory SKS):**
   * Practicum courses are not split.
   * Theory courses $\le 3$ SKS conducted in 1 full session.
   * **4 Theory SKS** $\to$ Split into **2 SKS + 2 SKS** on **two different days**.
   * **5 Theory SKS** $\to$ Split into **3 SKS + 2 SKS** on **two different days**.
   * **Odd $N \ge 5$ Theory SKS** $\to$ Split into **largest odd SKS and the remainder even** on **two different days**.
6. **0% Conflict Tolerance (*Hard Constraints*):**
   * Schedule placement is declared **INVALID** if it violates any of:
   * Physical room conflict (including 15-minute *buffer* and room seat capacity $<$ number of class participants).
   * Same lecturer active teaching schedule conflict.
   * **Lecturer Preference/Unavailability Violation** (applies as *Hard Constraint*).
   * **Individual Student KRS Conflict (NIM-based)**: Both upper-semester and semester 1 (TPB) students are checked using per-NIM bitmask. No single NIM may have two classes in overlapping time.
7. **Deterministic Reproducibility (*Fixed Random Seed*):**
   * Solver uses **Mulberry32** *Pseudo-Random Number Generator* (PRNG) with numeric key (`randomSeed: number`). Same input dataset and *seed* are guaranteed to produce **100% bit-per-bit identical** schedule output.
8. **Real 16-Week Academic Calendar Projection:**
   * Master Schedule has parameter `tanggalMulaiSemester` (Week 1 Monday) and lasts for **16 academic weeks**.
   * **Incidental** type schedule change only modifies the session *instance* on the specific selected date and week.
   * **Permanent** type schedule change modifies the weekly pattern from the effective submission date until Week 16.

---

## 4. Functional Requirements Specification (*Functional Requirements*)

<!-- [@req:FR-SCHED-01:MUST] [@criticality:high] -->
### `FR-SCHED-01`: Master Data, GKU Blackout, & Lecturer Preference Management
* **Actor:** Admin BAAK, Lecturer
* **Priority:** High (MVP Core)
* **Description & Business Rules:**
  1. Admin BAAK can manage room data (room code, capacity, type `TEORI` / `LAB`, ownership `PRODI` / `GKU`), lecturer data, courses, classes, and set active semester date range (16 weeks).
  2. Admin BAAK can set special *blackout* slots on `GKU`-type rooms (marking hours when GKU room is used by other study programs).
  3. Lecturers can mark unavailability/preference teaching time slots on the weekly matrix while master schedule status is still `DRAFT`.
  4. **Form Locking Invariant:** Once Admin BAAK triggers *Generate Schedule* process (status switches to `GENERATING` or `REVIEW_KAPRODI`), all lecturer preference forms are automatically absolutely locked (`is_locked = true` / *read-only*).
  5. Preferences remain locked after generate, including during `DRAFT_REVISION`. BAAK can explicitly reopen preference collection before publication; previous drafts become ineligible for submission until regenerated. `PUBLISHED` schedules cannot be reopened through this function.
* **Acceptance Criteria:**
  * *Given* schedule status is `DRAFT`, *When* Lecturer marks Monday 07.00–10.00 as unavailable, *Then* lecturer unavailability bitmask is stored and will be treated as *Hard Constraint* by the solver.
  * *Given* schedule status changes to `GENERATING` or `REVIEW_KAPRODI`, *When* Lecturer attempts to change time preference, *Then* system rejects change with HTTP `403 Forbidden` code.
  * *Given* draft has been generated but not yet published, *When* BAAK opens preference collection, *Then* old draft cannot be submitted and preference changes require regeneration.

---

<!-- [@req:FR-SCHED-02:MUST] [@criticality:high] -->
### `FR-SCHED-02`: Integrated Atomic Batch Data Import (Single Multi-Sheet `.xlsx`)
* **Actor:** Admin BAAK
* **Priority:** High (MVP Core)
* **Description & Business Rules:**
  1. Admin BAAK uploads **one integrated `.xlsx` file** that must contain 4 standard *sheets*:
     * Sheet 1 (`Ruangan`): Room Code, Name, Capacity, Type (`TEORI`/`LAB`), Category (`PRODI`/`GKU`).
     * Sheet 2 (`Dosen`): NIP/NIDN, Full Name, Email, Username.
     * Sheet 3 (`Matakuliah_Kelas`): Course Code, Course Name, SKS, Type (`TEORI`/`LAB`), Semester, Class Name (e.g. `RA`, `RB`), Lecturer NIP.
     * Sheet 4 (`KRS_Mahasiswa`): NIM, Student Name, Semester, Course Code, Class Name, Retake Status (`TRUE`/`FALSE`). *(Semester 1 students are still registered per NIM with a uniform class bundle.)*
  2. **Strict Atomic All-or-Nothing Principle:** System validates the structure of all four *sheets* using TypeBox schema and verifies relationship (*foreign key*) integrity in memory before writing to database.
  3. If **at least 1 defective row, invalid duplicate, or missing reference** is found on any *sheet*, the entire database transaction is cancelled completely (`ROLLBACK` 100%) and the system returns an error report listing the problematic *sheet* number, row, and column.
  4. Import flow is Preview → Validate → Commit. Preview/validation does not save master data; commit requires confirmation and re-validation against actual data. Stale validation results must not be used to overwrite other changes.
* **Acceptance Criteria:**
  * *Given* `.xlsx` file contains 2,000 valid KRS rows but row 1.999 refers to a `Course Code` not present in Sheet `Matakuliah_Kelas`, *When* Admin BAAK uploads the file, *Then* **0 rows** are saved to MariaDB and the system displays a specific error message pointing to Sheet `KRS_Mahasiswa` row 1.999.
  * *Given* preview valid, *When* data changes or file differs before commit, *Then* system requires re-validation; no partial commit.

---

<!-- [@req:FR-SCHED-03:MUST] [@criticality:high] -->
### `FR-SCHED-03`: Automatic Deterministic Master Schedule Generator
* **Actor:** Admin BAAK
* **Priority:** High (MVP Core)
* **Description & Business Rules:**
  1. Admin BAAK enters `fixedRandomSeed` number (or uses *seed* generated and displayed by system) then triggers solver execution.
  2. Solver splits courses $> 3$ SKS per invariant rules, builds *Static Conflict Graph* based on lecturer and student KRS NIM intersection, and executes *Backtracking CSP* algorithm with *Minimum Remaining Values* (MRV) and *Degree Heuristic* heuristics.
  3. All *Hard Constraint* rules (Room + 15m Buffer, Active Lecturer, Lecturer Unavailability Preference, Student KRS NIM, *Blackout* Window, plus same-day prohibition for SKS *sibling* splits) must be met 100%.
  4. Generate is only available when master data, semester period, and required configuration are ready. User can monitor actual job status after changing pages; progress must not be fabricated. Partial result is not total failure.
* **Acceptance Criteria:**
  * *Given* identical curriculum and KRS datasets and `randomSeed = 20261018`, *When* solver is run repeatedly, *Then* schedule placement result and `UNASSIGNED` class list produced are 100% identical.
  * *Given* schedule allocation result from solver, *When* tested using invariant validator, *Then* there are exactly **0 conflicts** of room, lecturer, lecturer preference, blackout, or student KRS.
  * *Given* solver finishes with unallocated sessions, *Then* status becomes `UNASSIGNED_PENDING`; complete and valid result becomes `DRAFT_READY`.

---

<!-- [@req:FR-SCHED-04:MUST] [@criticality:high] -->
### `FR-SCHED-04`: Partial Allocation (`UNASSIGNED`) & Semi-Automatic Adjustment
* **Actor:** Admin BAAK
* **Priority:** High (MVP Core)
* **Description & Business Rules:**
  1. If *overconstrained* condition occurs (room/time insufficient to accommodate all classes without violating *Hard Constraint* after reaching `maxBacktracks` limit), system must not fail/hang, but saves successfully scheduled classes and puts the rest into **`UNASSIGNED`** tray.
  2. Admin BAAK can drag (*drag-and-drop*) class card from `UNASSIGNED` tray (or move already-plotted class) into calendar matrix.
  3. **Instant Visual Conflict Sensor ($0\text{ ms}$ Client-Side):** While card is being *dragged*, interface immediately computes bitmask locally and colors calendar slot:
     * **Green (`AVAILABLE`):** Safe slot, conflict-free, room capacity sufficient.
     * **Red (`CLASH_DANGER`):** Slot violates *Hard Constraint* (with specific reason *tooltip*: student NIM X conflict, lecturer unavailable, hits 15-minute *buffer*, or room too small).
  4. System rejects saving (*drop*) on red-colored slot.
  5. Placement can also be done without drag-and-drop via session and valid slot selection. Editor changes are held as local draft with undo/redo before commit; server validates entire batch atomically with version and idempotency.
  6. Valid but incomplete schedule remains `UNASSIGNED_PENDING`; submission and publication are only allowed if all required sessions are allocated and all hard constraints are met.
* **Acceptance Criteria:**
  * *Given* there are 3 classes in the `UNASSIGNED` list, *When* Admin BAAK *drags* one class to a slot conflicting with KRS of 1 retaking student, *Then* slot turns red and system blocks *drop* action on that slot.
  * *Given* one batch placement is invalid or version stale, *Then* no changes are saved; if UNASSIGNED remains, server rejects submit/publish.

---

<!-- [@req:FR-SCHED-05:MUST] [@criticality:high] -->
### `FR-SCHED-05`: Master Schedule Verification & Approval Flow by Kaprodi
* **Actor:** Admin BAAK, Kaprodi
* **Priority:** High (MVP Core)
* **Description & Business Rules:**
  1. After schedule draft is ready, Admin BAAK submits schedule to Kaprodi (schedule status switches to `REVIEW_KAPRODI`).
  2. Kaprodi reviews master schedule matrix, room occupancy statistics, and lecturer teaching load.
  3. Kaprodi can choose:
     * **Approve (`APPROVE`):** Schedule status switches to `PUBLISHED`, 16-week calendar projection is formed, and SSE notification is sent to all lecturers and students.
     * **Reject / Revision (`REJECT`):** Kaprodi must fill revision note, schedule status returns to `DRAFT_REVISION`, and notification is sent to Admin BAAK.
  4. Server re-validates completeness, hard constraint, status and version on both submit and approve. Kaprodi does not edit draft content unilaterally. Review includes session distribution per day, room occupancy and lecturer load; decision is recorded with actor, time and note (required for revision, optional for approval).
* **Acceptance Criteria:**
  * *Given* schedule status is `REVIEW_KAPRODI`, *When* Kaprodi presses Approve button, *Then* schedule changes to `PUBLISHED` with *Optimistic Locking* (`version + 1`) and can be viewed by students.
  * *Given* there are unallocated sessions or constraint violation, *When* submit/approve is requested, *Then* transition is rejected without publication.

---

<!-- [@req:FR-SCHED-06:MUST] [@criticality:high] -->
### `FR-SCHED-06`: 16-Week Calendar Projection, SSE Notification, & Official Schedule Export
* **Actor:** Student, Lecturer, Kaprodi, Admin BAAK
* **Priority:** High (MVP Core)
* **Description & Business Rules:**
  1. All logged-in users can view course schedule in time matrix (*time-grid*) view navigable per week (**Week 1 to Week 16**).
  2. Students only see classes contracted on their KRS; Lecturers see their personal teaching schedule; Admin BAAK & Kaprodi can filter per room, lecturer, semester, or class.
  3. **Real-Time SSE Stream:** When new schedule confirmation, *reschedule* approval, or *direct swap* occurs, server sends event via *Server-Sent Events* (`/api/events/stream`) so user screen calendar is updated immediately without page reload (*page refresh*).
  4. Users can export official schedule to **PDF** format (ORBIT identity on MVP; letterhead and ITERA identity on enterprise per NFR-10) and **Excel (`.xlsx`)**.
  5. Relevant notifications are stored in database and distributed via SSE; status is read independently of action need. Users only see notifications and history they are authorized for. Change history stores before/after and publication time.
  6. PDF/Excel export supports selected week or entire active semester. Student/Lecturer only personal schedule; BAAK/Kaprodi official schedule with available administrative filter. Official export comes from consistent `PUBLISHED` snapshot, including valid changes, not local draft.
* **Acceptance Criteria:**
  * *Given* Student is opening Week 4 calendar page, *When* Kaprodi approves *reschedule* ticket for one of student's classes in Week 4, *Then* schedule card on student screen moves to new slot *real-time* within $\le 1$ second with *toast notification*.
  * *Given* SSE connection is disconnected, *When* user comes back online, *Then* relevant notifications remain available and calendar is synchronized; export does not mix two data versions.

---

<!-- [@req:FR-SCHED-07:MUST] [@criticality:high] -->
### `FR-SCHED-07`: Dynamic Course Reschedule + Slot Recommendation & Soft Lock
* **Actor:** Lecturer, Kaprodi
* **Priority:** High (MVP Core)
* **Description & Business Rules:**
  1. On schedule with `PUBLISHED` status, Lecturer can select one of their teaching sessions to propose schedule change by choosing type:
     * **Incidental (`INCIDENTAL`):** Only changes 1 meeting on specific week/date.
     * **Permanent (`PERMANENT`):** Changes that session schedule from selected week until Week 16.
  2. **H-1 Submission Limit Validation:** Submission must be made at least H-1 before original session date or target session date (before 00.00 WIB on execution day).
  3. **Empty Slot Recommendation Engine ($\le 2.0$ seconds):** System performs bitwise OR operation on entire student (NIM) schedule of that class, lecturer schedule, *blackout* window, and room schedule for related week to present list of empty time slots & rooms that are 100% conflict-free.
  4. **`SOFT_LOCK` Mechanism:** When lecturer submits proposal on selected recommended slot, system places `SOFT_LOCK` status on target slot & room so it cannot be selected by other lecturer proposals while ticket is still `WAITING_KAPRODI_APPROVAL` status.
  5. Ticket is forwarded to Kaprodi dashboard to be approved or rejected.
  6. Recommendation selection does not lock slot; submit re-validates and takes lock atomically. Lock has no 15-minute TTL: lasts until decision, cancel or SLA; original schedule remains valid during waiting. Permanent change checks and protects all affected weeks.
  7. Requester can cancel their own ticket during waiting (`CANCELLED_BY_REQUESTER`). Kaprodi rejection requires reason; review displays before/after, scope, number of affected participants, deadline and validation result.
* **Acceptance Criteria:**
  * *Given* Lecturer submits *Incidental Reschedule* for Week 5 meeting, *When* system scans empty slots, *Then* within $\le 2.0$ seconds system only shows slots and rooms free from conflict of KRS of all class students, 15-minute *buffer* met, and outside *blackout* hours.
  * *Given* Slot X at Room GK1-101 has been proposed by Lecturer A (status `SOFT_LOCK`), *When* Lecturer B searches for recommended slot at the same time, *Then* Room GK1-101 at Slot X does not appear as available.
  * *Given* requester cancels waiting ticket, *Then* lock is released atomically, old schedule remains valid, audit and notification are recorded.

---

<!-- [@req:FR-SCHED-08:MUST] [@criticality:high] -->
### `FR-SCHED-08`: Direct Schedule Swap (*Direct Swap*) with *Mutual Consent*
* **Actor:** Requesting Lecturer (Lecturer A), Partner Lecturer (Lecturer B), Kaprodi
* **Priority:** High (MVP Core)
* **Description & Business Rules:**
  1. Lecturer A can propose schedule and room swap with session owned by Lecturer B with absolute condition:
     * **Session Duration/SKS Weight Must Be Identical:** Swapped session must have exactly the same time duration (e.g. 2 SKS Theory session [100 minutes] can only be swapped with 2 SKS Theory session [100 minutes]).
     * **Swap Type:** Can choose **Incidental** (1 meeting on specific week) or **Permanent** (remainder of semester).
     * **KRS & Capacity 0% Conflict Cross-Validation:** System validates that:
        * All Class A students do not experience KRS conflict if moved to Lecturer B's time slot, and Room B capacity $\ge$ number of Class A students.
        * All Class B students do not experience KRS conflict if moved to Lecturer A's time slot, and Room A capacity $\ge$ number of Class B students.
        * Lecturer A and Lecturer B both do not conflict at target slot and do not violate *Hard Constraint* preference.
  2. **Mutual Consent Protocol:**
     * When proposed by Lecturer A, ticket status is `WAITING_PEER_CONSENT` and both slots are `SOFT_LOCK`ed.
     * Lecturer B receives notification and can choose **Approve** or **Reject**.
     * If Lecturer B **Rejects**, ticket becomes `REJECTED_BY_PEER` and `SOFT_LOCK` is released.
     * If Lecturer B **Approves**, ticket status switches to `WAITING_KAPRODI_APPROVAL` and only then enters Kaprodi verification queue.
  3. Swap candidates only contain valid sessions; permanent scope is checked on all affected weeks. Both slots and all related instances are protected throughout waiting, without 15-minute TTL. Requester can cancel before approval; all decisions and lock releases follow §5.2. Kaprodi rejection must include reason; partner rejection reason requirement still needs decision (see §10).
* **Acceptance Criteria:**
  * *Given* Lecturer A (2 SKS session) attempts to submit *Direct Swap* with Lecturer B session (3 SKS), *Then* system immediately rejects proposal because session duration is not identical.
  * *Given* Lecturer A submits valid *Direct Swap* to Lecturer B, *When* Lecturer B has not approved the ticket, *Then* ticket **does not appear** in Kaprodi approval list.
  * *Given* one week in permanent swap is invalid, *Then* candidate is rejected; cancel/reject/expire does not change active schedule.

---

<!-- [@req:FR-SCHED-09:MUST] [@criticality:high] -->
### `FR-SCHED-09`: Automatic Expiry Management & H-1 SLA Timeout (`AUTO_EXPIRED`)
* **Actor:** Background Worker (System Cron)
* **Priority:** High (MVP Core)
* **Description & Business Rules:**
  1. Background worker (*Background Cron Worker*) runs every minute to check all hanging *Reschedule* and *Direct Swap* tickets (`WAITING_PEER_CONSENT` or `WAITING_KAPRODI_APPROVAL`).
  2. If server time has reached or exceeded **00.00 WIB on the day of the related class session execution (H-0)**—whether the original session date or target session date, whichever arrives first—and ticket is not yet `APPROVED` status:
     * System atomically changes ticket status to **`AUTO_EXPIRED`**.
     * All `SOFT_LOCK` on related slots are immediately released.
     * System sends SSE notification to requesting lecturer (and partner lecturer) that request has automatically expired because it exceeded H-1 SLA limit.
  3. Cutoff is calculated from earliest original or target session date (including both swap sessions). Server rejects normal approval on or after cutoff even if cron hasn't run. Status transition, lock release, audit and notification persistence must be consistent.
* **Acceptance Criteria:**
  * *Given* a *Reschedule* ticket for Wednesday October 21, 2026 is still `WAITING_KAPRODI_APPROVAL` status on Tuesday night at 23.59 WIB, *When* server time reaches 00.00.00 WIB on October 21, 2026, *Then* normal approval is immediately rejected; worker on next cycle changes status to `AUTO_EXPIRED` and releases lock atomically.
  * *Given* approval and expiry compete, *Then* only one valid transition succeeds; no publication after cutoff via normal approval.

---

<!-- [@req:FR-SCHED-10:MUST] [@criticality:high] -->
### `FR-SCHED-10`: *Administrative Emergency Override (Force Approve)* Execution
* **Actor:** Admin BAAK
* **Priority:** Medium-High (MVP Core)
* **Description & Business Rules:**
  1. In harsh/emergency condition on execution day (H-0)—e.g. sudden laboratory power outage or lecturer medical emergency so ticket is already `AUTO_EXPIRED` or change must be made on H-day—Admin BAAK has authority to execute **Emergency Override (*Force Approve*)**.
  2. Admin BAAK can reactivate `AUTO_EXPIRED` ticket or move class session on H-day with condition:
     * **Mandatory Emergency Justification Reason (*Mandatory Audit Reason*):** Minimum 15 characters.
     * **Still Passes Real-Time Hard Constraint Validator:** System still runs bitmask check to ensure emergency move **does not collide** with room in use or student KRS schedule. If conflict, *override* is still rejected.
  3. Transaction is saved to permanent `audit_logs` table with `EMERGENCY_OVERRIDE` mark and immediately broadcasts emergency notification via SSE to related lecturers and students.
  4. Override does not exclude any hard constraint §3. Review displays change, impact, and explicit confirmation; audit stores before/after, actor, time and reason.
* **Acceptance Criteria:**
  * *Given* a ticket with `AUTO_EXPIRED` status on H-day, *When* Admin BAAK executes *Force Approve* by filling emergency reason and target slot is still conflict-free, *Then* ticket status becomes `OVERRIDE_APPROVED`, schedule is updated, audit log is recorded, and SSE notification is sent.
  * *Given* reason less than 15 characters or one hard constraint fails, *Then* override is rejected without schedule mutation.

---

<!-- [@req:FR-SCHED-11:MUST] [@criticality:medium] -->
### `FR-SCHED-11`: Notification Center & Authorized History
* **Actor:** all roles.
* Persistent notifications, read/unread status, action-needed filter, permission-checked deep link. Action need follows actual object status; reading is not approving.
* Student/Lecturer see relevant schedule changes; Kaprodi sees decision history; BAAK sees change audit per permission. Audit stores actor, action, time, before/after, reason if relevant and is read-only.
* **Acceptance:** notifications that occur while user is offline are available after login; reading ticket does not change decision; user cannot read objects outside permission.

---

<!-- [@req:FR-SCHED-12:MUST] [@criticality:medium] -->
### `FR-SCHED-12`: User Experience Preference
* **Actor:** all roles.
* Calendar mode, density, motion intensity and ambience are stored per account in database and available across sessions/devices. Dark mode only; device reduced-motion overrides account preference. Device default is used if preference is not saved.
* **Acceptance:** login on another device restores account preference; reduced-motion is still respected; account cannot access other account's preference.

---

<!-- [@req:FR-SCHED-13:MUST] [@criticality:high] -->
### `FR-SCHED-13`: Account Security & Administrative Recovery
* **Actor:** all users; administrative staff specifically authorized (authority assignment still open, see §10).
* Login detects exactly one role. User can change password after credential verification, logout, and read recovery procedure. Administrative reset only after identity verification, without access to old password; audit and revoke all old sessions including unexpired access. No self-service email or SSO on MVP.
* **Acceptance:** reset by unauthorized party is rejected; after reset old sessions cannot make authorized requests or receive private SSE.

---

## 5. Status Cycle (*State Machines*)

### 5.1 Master Schedule Status Cycle (`master_schedules.status`)
```mermaid
flowchart TD
  D[DRAFT] --> G[GENERATING]
  G -->|Partial| U[UNASSIGNED_PENDING]
  G -->|Complete and valid| R[DRAFT_READY]
  U -->|All sessions allocated and valid| R
  R -->|Submit| K[REVIEW_KAPRODI]
  K -->|Reject with note| V[DRAFT_REVISION]
  V -->|Valid and complete revision| R
  K -->|Approve after re-validation| P[PUBLISHED]
```

DRAFT_REVISION can return to UNASSIGNED_PENDING if revision leaves sessions. Explicit reopen by BAAK before publication returns process to DRAFT, invalidating previous draft; revision storage/retention mechanism is determined by TDD. During GENERATING or REVIEW_KAPRODI, reopen must not silently change active job/review; safe transition procedure is needed before being allowed. PUBLISHED remains locked.

### 5.2 Reschedule & Direct Swap Ticket Status Cycle (`tickets.status`)
```mermaid
flowchart TD
  RS[Reschedule submit] --> K[WAITING_KAPRODI_APPROVAL]
  SW[Swap submit] --> P[WAITING_PEER_CONSENT]
  P -->|Consent| K
  P -->|Reject| RP[REJECTED_BY_PEER]
  K -->|Reject| RK[REJECTED_BY_KAPRODI]
  K -->|Approve| A[APPROVED]
  P -->|Deadline| E[AUTO_EXPIRED]
  K -->|Deadline| E
  P -->|Requester cancel| C[CANCELLED_BY_REQUESTER]
  K -->|Requester cancel| C
  E -->|BAAK override valid| O[OVERRIDE_APPROVED]
```

All waiting transitions require authorization, current version and cutoff check. Approval/override re-validates all hard constraints. Lock is released atomically on terminal; approval changes schedule, reject/cancel/expiry does not. H-0 override can also be started from active session without expired ticket per FR-SCHED-10. No 15-minute TTL on waiting tickets.

---

## 6. Non-Functional Requirements Specification (*Non-Functional Requirements*)

| ID | Parameter | Target Specification & Test Metric (Testable Metric) |
| :--- | :--- | :--- |
| **NFR-01** | **Availability** | System availability minimum **99.5%** during active academic semester. |
| **NFR-02** | **Reliability & Zero-Clash** | *Hard Constraint* violation tolerance (room conflict, 15m buffer, active lecturer, lecturer preference, student KRS NIM, blackout window, SKS sibling) is **EXACTLY 0% (Zero)**. Import and mutation transactions must be **ACID Atomic**. |
| **NFR-03** | **Ergonomy & Visual UI** | Matrix calendar interface (*time-grid*) uses **SolidJS (Zero Virtual DOM)** and **Panda CSS** with instant visual color sensor ($0\text{ ms}$ network latency during *drag-and-drop*) and minimum *tap target* **44 × 44 CSS px** on controls, not every tick. Mobile first, keyboard access, drag-and-drop alternative, WCAG AA, status not dependent on color only; detail FDD-26. |
| **NFR-04** | **Portability** | Based on modern web standards (HTML5/CSS Layers/ES2024) responsive mobile first on phone, tablet, laptop and desktop across OS. |
| **NFR-05** | **Memory Budget** | Bun runtime *heap memory* consumption during solver computation is limited to maximum **$\le 512\text{ MB}$** with **0 memory leak**. |
| **NFR-06** | **Response Time** | - Automatic master schedule solver execution completes within **$\le 60\text{ seconds}$** for load $\le 300$ classes.<br>- Empty *reschedule* slot recommendation search completes within **$\le 2.0\text{ seconds}$**.<br>- Student personal schedule query completes within **$\le 150\text{ ms}$ (p95)** under load $\le 500$ concurrent users. |
| **NFR-07** | **Safety** | *Not Applicable (N/A)* — Pure information system without hazardous hardware instrument control. |
| **NFR-08** | **Security, Concurrency & Audit** | - Password *hashed* with **Native Bun Argon2id**.<br>- **Dual JWT** authentication + **Elysia RBAC Macro** authorization.<br>- *Race condition* protection using **Optimistic Locking (`version`)** and **Idempotency-Key (SHA-256, 24h TTL)**.<br>- SQL Injection protection via **Drizzle ORM** and **`ON DELETE RESTRICT`** relation.<br>- Permanent `audit_logs` recording for every schedule change and administrative reset; one role per account authorization, data isolation and old session revocation on reset. |
| **NFR-09** | **Language** | All UI labels, date/time format (WIB), error messages, and export documents use standard Indonesian. |
| **NFR-10** | **Branding Compliance** | Interface theme (Panda CSS color tokens) and exported PDF documents must contain official visual identity, letterhead, and logo **Institut Teknologi Sumatera (ITERA)**. *(Scope note MVP/hackathon: ITERA visual identity is postponed to enterprise release; MVP uses Persona 5 + Orbit Planet theme with gold/ink/red palette. This amendment is recorded in tech stack.md §11.)* |

---

## 7. Atomic Import File Structure Contract (`.xlsx`)

To fulfill `FR-SCHED-02`, uploaded spreadsheet file to endpoint `POST /api/import/batch` must have exactly 4 *sheets* with names and columns as follows:

### Sheet 1: `Ruangan`
| Column | Data Type | Example | TypeBox Validation Rule |
| :--- | :--- | :--- | :--- |
| `kode_ruang` | String (PK) | `GK1-302` | Must be unique, 3–20 characters long, alphanumeric & hyphen. |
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
| `nip_dosen` | String (FK) | `199008152019031012` | Must refer to `nip` existing in Sheet `Dosen`. |

### Sheet 4: `KRS_Mahasiswa`
| Column | Data Type | Example | TypeBox Validation Rule |
| :--- | :--- | :--- | :--- |
| `nim` | String | `125140075` | Student NIM (8–15 digits). |
| `nama_mhs` | String | `Dzulkifli Anwar` | Required, max 120 characters. |
| `semester_mhs`| Integer | `3` | Active student semester (`1` to `14`). |
| `kode_mk` | String (FK) | `IF2104` | Must refer to combination `kode_mk` + `nama_kelas` in Sheet 3. |
| `nama_kelas` | String (FK) | `RA` | Must refer to combination `kode_mk` + `nama_kelas` in Sheet 3. |
| `mengulang` | Boolean | `FALSE` | Must be `TRUE` or `FALSE` (or `1`/`0`). |

*(Additional Validation Note: When processing Sheet 4, system calculates total students per class. If number of students in a class exceeds capacity of the largest matching-type room in Sheet 1, transaction is immediately rejected at initial validation).*

---

## 8. Scope Limitation (*Out of Scope*)

To maintain system engineering focus, ORBIT explicitly **DOES NOT cover**:
1. Course Study Plan (KRS) filling, academic advising, or change transactions by students (ORBIT receives final KRS result via atomic import).
2. Recording student daily class attendance / daily attendance and daily teaching report.
3. Single Tuition Payment (UKT) payment management or academic achievement index (IPK/KHS) assessment.

---

## 9. Traceability Matrix (*Traceability Matrix*)

| Requirement ID | Requirement Name | Design Artifact (SKPL) | Target Sprint (SDLC) | Test Gate (XP TDD) |
| :--- | :--- | :--- | :--- | :--- |
| **FR-SCHED-01** | Master Data, GKU Blackout, & Preference Lock | UC-1, AD-1, CD-1 | Sprint 1 | `tests/unit/preferences.test.ts` |
| **FR-SCHED-02** | Atomic Batch Import (`.xlsx` 4-Sheet) | UC-1, AD-1, SD-1 | Sprint 1 | `tests/integration/atomic-import.test.ts` |
| **FR-SCHED-03** | Deterministic Schedule Generator (Fixed Seed) | UC-1, AD-1, SD-2 | Sprint 2 | `tests/unit/csp-solver.test.ts` |
| **FR-SCHED-04** | Partial Allocation (`UNASSIGNED`) & Drag-Drop | UC-1, AD-1, SD-2 | Sprint 2 & 4 | `tests/unit/clash-sensor.test.ts` |
| **FR-SCHED-05** | Kaprodi Verification & Approval Flow | UC-1, AD-1, SD-3 | Sprint 5 | `tests/integration/approval.test.ts` |
| **FR-SCHED-06** | 16-Week Calendar, SSE, & PDF/Excel Export | UC-1, AD-1, SD-6 | Sprint 4 | `tests/integration/sse-export.test.ts` |
| **FR-SCHED-07** | Dynamic Reschedule + Recommendation & Soft Lock | UC-1, AD-3, SD-4 | Sprint 3 | `tests/unit/reschedule-slots.test.ts` |
| **FR-SCHED-08** | SKS-Equivalent Direct Swap + Mutual Consent | UC-1, AD-2, SD-5 | Sprint 3 | `tests/integration/direct-swap.test.ts` |
| **FR-SCHED-09** | Expiry Management & H-1 SLA Timeout | UC-1, AD-3, AD-4 | Sprint 5 | `tests/unit/sla-worker.test.ts` |
| **FR-SCHED-10** | BAAK Administrative Emergency Override | UC-1, AD-4 | Sprint 5 | `tests/integration/override.test.ts` |
| **FR-SCHED-11** | Notification Center & History | FDD-09/21–25 | Reconciliation | TDD R-09/R-14 |
| **FR-SCHED-12** | Experience Preference | FDD-05/25 | Reconciliation | TDD R-10 |
| **FR-SCHED-13** | Account Security & Recovery | FDD-01/20/25 | Reconciliation | TDD R-11/R-12 |

## 10. Revision Limitations and Open Decisions

- Special reset officer authority, identity verification procedure, and temporary credential delivery are not yet chosen; do not enable reset until this policy is approved.
- Partner lecturer rejection reason requirement is not yet enforced; Kaprodi reason is required. Statistic definition, draft/history retention policy and reopen details during active process need TDD review.
- No expansion to attendance, KRS filling, global search, custom report builder, multi-role, SSO or offline mutation queue. FDD regulates visual details; candidate design tokens and additional performance targets are not yet test results.
- Additional technical contracts on TDD v1.1 are drafts; implementation and acceptance test are not yet verified.
