# FRONTEND DESIGN DOCUMENT (FDD)
## ORBIT — Operational Rescheduling & Batch Instruction Timetabling

| Attribute | Value |
|---|---|
| Document code | `GL01-ORBIT-FDD-v1.0` |
| Status | DESIGN BASELINE — exploration decisions agreed; technical sync and empirical validation not yet completed |
| Reference | `PRD.md` v1.0; `TDD.md` v1.0; `tech stack.md` v1.0-PROD; frontend exploration decisions 01–08 |
| Scope | MVP: Computer Science, 10 rooms; campus expansion per PRD |
| UI language | Standard Indonesian, WIB time |

## 0. Document contract

FDD is the primary source of frontend experience and presentation specification. PRD has authority over business rules; TDD has authority over implementation and technical contracts; `tech stack.md` has authority over technology. Exploration decisions that change the PRD/TDD baseline are recorded in §11 and **are not considered implemented**. If there is a conflict, reconcile before coding; do not silently change business rules.

- **BASELINE**: agreed design decisions.
- **CANDIDATE**: token values/numeric targets agreed as initial design, but not yet validated.
- **DEPENDENCY**: required backend contract or technical decision; presence in code not yet verified.
- **OUT OF SCOPE**: intentionally excluded from MVP.

All following specifications are BASELINE unless stated otherwise. Display examples and data are illustrative. This document does not claim WCAG, usability, performance, or integration audits have passed. FDD ID naming and section structure are a new documentation convention to ease traceability, not an additional architecture requirement.

## 1. Human Design

### FDD-01 — Goal-oriented Hybrid Interface

| Role | Goal | Entry point |
|---|---|---|
| `BAAK` | Manage scheduling lifecycle | Operational home |
| `KAPRODI` | Review and make decisions | Approval center |
| `DOSEN` | View and manage teaching schedule | Teaching calendar |
| `MAHASISWA` | Understand personal schedule based on KRS | Class calendar |

One shared application shell, one base component design, and workspace composition suited to role goals. Each account has exactly one role; role is detected automatically from the account. No role switcher or role picker. Final authentication and authorization remain on the server.

### FDD-02 — Mobile First, Immersive

Design starts from small screens for all roles, then expands composition for tablet/desktop. Not merely shrinking desktop. All essential activities are available without mouse or drag-and-drop. Persona 5 × Orbit Planet identity is immersive but adaptive to activity: expressive on landing/login/dashboard/navigation, controlled on calendar, minimal on forms and critical decisions. Dark mode only.

## 2. Information Architecture

### FDD-03 — Sitemap and navigation

| Role | Main navigation (mobile) | Subfeatures |
|---|---|---|
| BAAK | Home | Lifecycle, readiness, pending work |
| | Data | Master entities, import, blackout |
| | Schedule | Generator, editor, UNASSIGNED, requests, calendar |
| | Other | Emergency override, audit log, profile |
| Kaprodi | Approval | Master schedule, reschedule, swap |
| | Schedule | Inspection calendar and filter |
| | Statistics | Room occupancy, teaching load, distribution |
| | Other | Decision history, profile |
| Dosen | Schedule | Teaching calendar, contextual actions |
| | Requests | Active, inbox, history |
| | Preferences | Teaching unavailability |
| | Other | Contextual export, profile |
| Mahasiswa | Schedule | Personal calendar and agenda |
| | Changes | Schedule change history |
| | Other | Contextual export, profile |

Shared shell: header (identity, page context), notification center, profile, connectivity indicator, navigation and main workspace. Mobile uses bottom bar for primary activities and drawer/menu Other for secondary; large screens adapt to sidebar. Header can shrink on scroll; bottom bar remains visible during normal activity and may be hidden in focus mode. Back/done control and keyboard focus remain available.

Active semester is displayed on administrative context that needs it; calendar week is local context. Public landing page is entry point for unauthenticated users; authenticated users can go directly to workspace. Deep link must pass session and permission checks.

### FDD-04 — Progressive Disclosure

Primary information is always visible, secondary appears according to context, details via Adaptive Panel (bottom sheet on mobile, side panel on large screens). Full page for complex work; dialog for short or critical decisions. Adaptive density: compact, default, expanded. Not all features need a standalone page.

Compact CourseCard: course name, time, room, class. Details can add course code, credits, type, meeting, lecturer, status and actions per role. Participant personal information is not provided to unauthorized roles.

### FDD-05 — State persistence

| State | Storage/behavior |
|---|---|
| Notifications and read state | Database, across sessions |
| Calendar mode, density, motion, ambience | Database, cross-device account preferences |
| Week/day and calendar filters | Session persistence |
| Unsent input, local editor changes | Retain during session, securely and isolated per account |
| Hover, focus, drag position, loading, panel | Reactive state |
| Schedule, tickets, access rights | Server as source of truth; resync |

Do not mix local state with commit results. If session ends, private data must not be visible to other accounts; secure mechanism to retain input during reauthentication must be specified by TDD. System reduced-motion overrides account animation preferences.

## 3. Activity Design

### FDD-06 — Hybrid Interaction and Adaptive Workflow

| Activity | Mobile interaction | Large-screen interaction | Workflow |
|---|---|---|---|
| Class placement | Select class → select slot → review | Drag-drop + guided | Guided/progressive |
| Preferences | Select day and time range | Drag selection + range picker | Simple form |
| Reschedule | Guided slot picker | Guided list/calendar | Progressive |
| Direct swap | Guided selection/comparison | Guided selection/comparison | Progressive |
| Approval | Action buttons | Action buttons | Review → decision |
| Import | Select file, validate, review | Same | Sequential if strict prerequisites |

Single-page form for simple activities; progressive disclosure for interdependent steps; wizard if prerequisites must be sequential. Changes to previous steps invalidate derived results that are no longer valid.

### FDD-07 — Context-dependent Commit

| Activity | Model |
|---|---|
| Filter/navigation, display settings | Immediate |
| Lecturer preferences, requests, approval | Explicit |
| BAAK multi-session editing | Staged, atomic batch commit |
| Emergency override and publication | Explicit + consequence confirmation |

Editor has local command history for undo/redo of unsaved changes. After commit, changes are no longer locally undoable; corrective action is a new validated transaction. When leaving work with dirty state, offer return, discard changes, or save if valid. Avoid confirmation dialogs for routine actions without impact.

### FDD-08 — Productivity and Error Prevention

- Contextual actions: start reschedule/swap from session, access conflict details directly from slot, export from calendar.
- Intelligent defaults: active week/day on login (except saved session context); selected session; original duration locked; nearest valid recommendation chronologically; active semester on export.
- Search/filter/sort per workspace, not global search. Filter per entity and access rights; clear filters explicitly.
- Batch for import, placement edit, blackout range and preferences. Approval and override reviewed individually on MVP.
- Three-layer validation: invalid option restriction → local contextual validation → server validation at commit. Invalid but still relevant options are shown disabled with reason; recommendation list contains only valid candidates.
- Low-risk actions immediate, drafts can be undone, requests/approval use summary, publication/override use explicit confirmation. Avoid confirmation fatigue.

## 4. System Design

### FDD-09 — Feedback Protocol

| Category | Example | Representation |
|---|---|---|
| Informational | Schedule updated | Info, label, toast |
| Processing | Finding slot | Spinner/progress + text |
| Success | Request submitted | Short confirmation |
| Warning | 3 sessions unallocated | Banner/contextual indicator |
| Error | Slot conflict | Message: cause, consequence, recovery |

Adaptive Feedback Granularity: L0 familiar symbol with accessible name; L1 label; L2 sentence; L3 cause and consequence; L4 structured report. Choose depth based on complexity and impact, additional details via progressive disclosure. Three notification channels complement each other: transient toast, persistent Notification Center, contextual marker on object. Do not use toast as the sole source of important errors.

### FDD-10 — Responsiveness Protocol

CANDIDATE — initial response target ≤100 ms; at 100–1,000 ms use micro-feedback if needed, 1–10 seconds loading indicator, >10 seconds job status or progress. Threshold is not a performance guarantee.

Spinner for short work; skeleton for page structure; indeterminate when progress unknown; determinate only if real progress can be computed; background task for long work that need not block workspace. Solver may use orbital loading and actual stages if telemetry available; do not fabricate percentages or status. During commit, prevent double-submission, but keep safe navigation/recovery.

### FDD-11 — Predictability and Recoverability

Behavioral Consistency, State Visibility, Consequence Preview, Temporal Transparency. All dates/times displayed in WIB, preview explains before/after, week coverage, impact, old schedule status and relevant deadlines. Time remaining based on server deadline, not client clock as authority.

Recovery: Detect → Preserve → Explain → Recover → Verify.

| Condition | Expected behavior |
|---|---|
| Input validation | Retain input; show field and cause |
| HTTP 409 (version conflict) | Fetch latest data, retain intent, review differences, revalidate, confirm |
| HTTP 409 (idempotency mismatch) | Do not retry different payload with old key; explain conflict and reconciliation |
| HTTP 401 | Refresh or reauthenticate; safely restore draft |
| HTTP 403 | Explain access limit/status, block action |
| HTTP 500 / timeout | If commit result uncertain, verify first; retry same operation with same idempotency key and identical payload per contract |
| SSE disconnected | Last data readable with stale marker; reconnect then latest snapshot before synced status |
| SSE duplicate/late | Dedup/version check; do not roll back snapshot |
| Import failed | Report sheet/row/column and 0 new data saved |
| Partial solver | Show UNASSIGNED, not total solver failure message |
| Ticket expired at review | Sync, block approval, show current result |
| Preferences locked during edit | Retain temporary input, block commit |
| Export concurrent with changes | Consistent server snapshot |

Mutation requires current server, authorization validation, version and constraints. No offline mutation queue. SSE connection status differs from HTTP request success status.

## 5. Visual Design System

### FDD-12 — Visual language

Dual Visual Language: angular for activities, instructions, navigation and controls; orbital for time, space, progress and atmosphere. Use visual inspiration, not copying Persona 5 assets. Mixed Geometry: primary button, navigation and dashboard card angular; input and calendar event rectangular; avatar and progress circular/orbital; light angular panel; circular status. Adaptive Composition: asymmetric for landing, login and dashboard, structured for calendar, data, form and approval. Layered + Atmospheric depth; flat for dense data.

Atmospheric Layering:

```text
L4  Interactive content   Information and controls
L3  Functional surface    Panel, card, table
L2  Orbital elements       Planet, rings, glow
L1  Starfield             Texture
L0  Deep space            Background
```

Decorative layers do not capture pointer/focus and are hidden from assistive technology. Glow/parallax must not cover text, shift layout, or reduce performance; continuous decoration can be stopped.

### FDD-13 — Color tokens

Brand remains per TDD §1 and tech stack §11:

| Token | HEX | Meaning |
|---|---|---|
| `orbit.gold` | `#C0A146` | Primary brand |
| `orbit.ink` | `#1F1A17` | Foundation |
| `orbit.red` | `#DA251C` | Accent brand |

Separate semantic aliases (CANDIDATE for additional values; test contrast of all foreground/background pairs before release):

| Token | Initial value | Meaning |
|---|---|---|
| `brand.primary` | orbit.gold | Action/identity |
| `brand.secondary` | orbit.ink | Base |
| `brand.accent` | orbit.red | Decorative accent |
| `feedback.success` | `#34D399` | Success |
| `feedback.warning` | `#FBBF24` | Attention |
| `feedback.danger` | `#F87171` | Error |
| `feedback.info` | `#60A5FA` | Information |
| `calendar.available` | `#34D399` | Available slot (selection mode) |
| `calendar.occupied` | orbit.gold | Scheduled |
| `calendar.softLocked` | `#FBBF24` | Locked by ticket |
| `calendar.blackout` | `#78716C` | Not usable |
| `calendar.clashDanger` | `#F87171` | Constraint violated |

Surface tokens: `surface.background`, `surface.elevated`, `surface.overlay`; prototype uses #171411/#1F1A17/#302922 as examples, not final values for all layers. Use dark text over gold when contrast needed; do not automatically use white like old recipe example. Gold and amber must be distinguishable via label/icon/pattern; red brand does not automatically mean error. Calendar, focus, disabled, hover, pressed and selected require contrast verification. Additional token values and color pairs are not WCAG certified.

### FDD-14 — Spacing and layout

CANDIDATE: 4px-based semantic spacing scale.

| Token | px | Function |
|---|---:|---|
| 2XS | 4 | Close relationship |
| XS | 8 | Icon–label |
| SM | 12 | Internal element |
| MD | 16 | Standard padding |
| LG | 24 | Between components |
| XL | 32 | Between groups |
| 2XL | 48 | Between sections |
| 3XL | 64 | Main area |

| Breakpoint | Minimum | Grid |
|---|---:|---:|
| Base | 0 | 4 |
| Small | 480px | 4 |
| Medium | 768px | 8 |
| Large | 1024px | 12 |
| XL | 1440px | 12 |

Responsive Grid + Container Queries: media query sets shell; container query sets internal composition. No need to force grid on every component. Use available space and support orientation/reflow.

### FDD-15 — Functional Typography

Oxanium self-hosted for identity, structured headings/labels and numbers; Inter self-hosted for body, long Indonesian text and functional labels requiring readability. WOFF2/subset if possible; fluid heading, stable body supporting text scaling.

| Role | Initial size (px) | Weight |
|---|---:|---:|
| Display | 40 | 700 |
| H1 | 32 | 700 |
| H2 | 24 | 600 |
| H3 | 20 | 600 |
| Body | 16 | 400 |
| Label | 14 | 500 |
| Caption | 12 | 400 |

CANDIDATE: initial scale; use relative units in implementation so zoom/text scaling works. Full caps limited to short headings/identity, not paragraphs. Visual hierarchy does not replace semantic HTML headings.

### FDD-16 — Iconography & motion

Hybrid Iconography: Lucide/outline for navigation and actions, filled or highlighted outline for active, standard semantic symbols for feedback, custom angular/orbital only for identity. Library must be SolidJS-compatible; final selection not yet audited.

| Motion token (CANDIDATE) | Duration | Usage |
|---|---:|---|
| Instant | 0ms | Precision |
| Fast | 100ms | Press |
| Normal | 200ms | Focus/selection/hover |
| Moderate | 300ms | Panel/dialog/drawer |
| Slow | 450ms | Page transition |
| Ambient | 2–30 s | Non-blocking atmosphere |

Semantic Motion + Adaptive Motion Intensity: directional slide for navigation; light highlight/scale for selection; orbital rotation for processing; brief emphasis for success; static emphasis for error; position tracking for drag; subtle transition for data update. CSS transform/opacity animation; reduced-motion required; decorative motion can be disabled. Do not block interaction until animation completes.

## 6. Component System

### FDD-17 — Architecture and anatomy

Headless primitives + custom domain components. Native/headless primitives for dialog, select, dropdown, keyboard navigation and focus management. Styling type-safe Panda CSS `cva`. Do not rebuild standard behavior without need. Headless library selection not yet determined.

Shared core, specialized composition: `TimeGrid`, `CourseCard`, `SlotPicker`, `ScheduleComparison`, `TicketCard`, `ConflictReport`, `DataTable`, `AdaptivePanel` reused per access. Avoid duplicating four calendars or one mega-component filled with role branching.

Composable Anatomy: temporal context, primary identity, metadata, location, domain state, contextual actions. Only needed parts are displayed. Independent variant dimensions (density, size, intent, state, domain); do not add unused combinations.

| State dimension | Example |
|---|---|
| Interaction | hover, focus, pressed, selected |
| Operational | idle, loading, disabled, error |
| Domain | available, occupied, softLocked, blackout, clashDanger |
| Synchronization | synced, dirty, stale, conflict |

Orthogonal State Model: states can coexist; example occupied + selected + dirty. Use different indicators, not one combined enum. Permissions and validity are not derived solely from color or visual state.

| Category | Initial inventory |
|---|---|
| Input | Button, TextField, Select, Checkbox, DatePicker, FileUpload |
| Navigation | AppHeader, BottomBar, Sidebar, Drawer, Tabs |
| Information | Card, DataTable, Badge, Tooltip, Statistic |
| Overlay | Dialog, BottomSheet, SidePanel, Popover, AdaptivePanel |
| Feedback | Toast, Banner, Skeleton, Progress, EmptyState, ErrorState |
| Domain | TimeGrid, CourseCard, SlotPicker, UnassignedTray, TicketCard, ConflictReport, SemesterNavigator, ScheduleComparison |

Inventory is requirement-driven, not a component count target. Existing folders refer to tech stack §5, §8: `domain/`, `services/`, `infrastructure/`, `presentation/`. FDD does not replace clean architecture 4-ring. Domain and service math independent of UI; API/SSE/storage on infrastructure; views, components and recipes on presentation.

## 7. Calendar and Domain Interaction

### FDD-18 — TimeGrid contract

PRD §3: Monday–Friday, 07.00–18.00 WIB; 5-minute resolution (132 ticks per day, 660 per week); 1 theory SKS 50 minutes, 1 practicum SKS 170 minutes; room buffer 15 minutes (not student/lecturer buffer); blackout Mon–Thu 12.00–13.00, Fri 11.30–13.30 and GKU blackout; split and sibling per PRD; all constraints must be met.

| Layer | Resolution |
|---|---|
| Computational | 5 minutes, bitmask |
| Visual | Hour lines as default |
| Interaction | Snap 5 minutes; alternative time precision input |
| Information | Actual start–end time label |

Use CSS Grid/time-coordinate math; event height follows duration, not 44px per tick. Tap target ≥44×44 CSS px on interactive controls; small events must be accessible via adequate alternative without distorting time data. Render events and lines, not every tick as interactive DOM. Mobile default daily, tablet/desktop weekly; Agenda alternative for all devices. 16-week navigation for published calendar; master draft is weekly pattern, not single-instance change. Admin/Kaprodi filter covers rooms, lecturers, semester, classes. For placement involving a room, target room context must be explicit.

Client clash sensor evaluates slots without network round-trip. Green/red colors accompanied by reason and symbol; invalid drop blocked. Server revalidates at storage, including batch changes and all hard constraints. Stale data must not be considered verified. NIM identity needed for conflict reports is only disclosed per authority and need; do not over-distribute individual KRS.

### FDD-19 — Domain lifecycle and gates

```mermaid
flowchart TD
  D[DRAFT] --> G[GENERATING]
  G -->|Partial| U[UNASSIGNED_PENDING]
  G -->|Complete and valid| R[DRAFT_READY]
  U -->|All sessions allocated and valid| R
  R -->|Submit| K[REVIEW_KAPRODI]
  K -->|Reject with note| V[DRAFT_REVISION]
  V -->|Valid and complete revision| R
  K -->|Approve after revalidation| P[PUBLISHED]
```

Diagram is design baseline for PRD reconciliation, not evidence state machine has changed. Schedule must be **valid and complete** for submit and publish (`isValid && isComplete`); no path from UNASSIGNED_PENDING to publication. Preferences locked at generate and remain locked during revision unless explicitly opened by BAAK. Reopening must specify invalidation and draft regeneration; final technical behavior not yet determined. Do not implicitly change PUBLISHED schedule preferences.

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

`SOFT_LOCK` appears when submit succeeds, not when selecting a recommendation. For swap, both slots are locked; for permanent change, affected target scope must be protected per backend contract. Lock lasts throughout waiting status until decision, cancellation, or SLA; remove 15-minute TTL for waiting tickets. On approval, schedule changes and lock is released atomically; on reject/cancel/expire, lock is released without schedule change. Old schedule remains valid until approval/override succeeds. Cutoff is 00.00 WIB on the earliest date between original and target session, not 24 hours before class time; UI does not allow approval after cutoff even if cron has not updated status. BAAK-only override bypasses normal approval procedure, not constraints.

## 8. Screen Design

Every screen uses shared shell and protocols §2–6, except public pages. The following table states purpose, information, actions and gate, not pixel-perfect layout. Every screen handles loading, empty, error, restricted and stale when relevant.

### FDD-20 — Public and Global

| Screen | Information | Actions / behavior |
|---|---|---|
| Landing | Hero, problem, solution, capabilities per role, how it works, entry, footer | Sign-in CTA; immersive identity; does not claim untested usage/performance statistics |
| Login | User identity (student NIM or username), password | Show/hide password, submit, recovery guidance; automatic redirect by role |
| Shared shell | ORBIT, local context, notification, connection, profile | Adaptive navigation, focus indicator, safe return |
| Access denied / session expired | Cause and access limit | Relogin or return to permitted page |

### FDD-21 — Student Workspace

| Screen | Main information | Behavior |
|---|---|---|
| My Schedule | Week/day, personal calendar from KRS, next session, time/room/class | Daily/weekly/agenda, 16-week navigation, Adaptive Panel detail |
| Session detail | Actual time, location, metadata, changes if any | Read-only, before/after in detail if changed |
| Changes | Personal schedule change history | Latest publication time order, filter week/course/type |

Temporal awareness B+C: session has passed, ongoing per time, next, countdown to next session. Do not infer attendance or actual class execution. Change-aware calendar shows only latest applicable schedule; change indicators on card and history show before/after. Contextual empty states distinguish day without session, unpublished, semester finished, no active semester, and unsynced. Does not disclose other students' schedules.

### FDD-22 — Lecturer Workspace

**Action-oriented Calendar:** personal teaching calendar, next session, active ticket summary and response requests; change/swap schedule action on cards meeting gate (PUBLISHED, access, deadline). Class detail can display number of students.

**Range-based Preference Editor:** day selection, start/end time (snap 5 minutes), matrix and blackout, range edit; desktop drag selection, mobile range picker, explicit save. Read-only when locked with reason. Reopening only by BAAK per §7.

**Reschedule (progressive):**

1. Select lecturer-owned session on PUBLISHED schedule.
2. Select incidental (one meeting) or permanent (selected weeks up to 16).
3. Select conflict-free time/room recommendation; hybrid picker (list default mobile, calendar alternative). Chronological order; validate all affected weeks if permanent.
4. Review before/after, meeting count/coverage, deadline and old schedule status.
5. Explicit submit; server validation + atomic lock; show ticket and timeline.

**Direct Swap (comparative):** select origin session, coverage, partner session candidate with identical duration and hard constraints met; compare both sessions before/after, room, capacity, lecturer, KRS, coverage; submit to WAITING_PEER_CONSENT. Partner lecturer sees same comparison and chooses accept/reject. Only after consent does ticket enter Kaprodi queue. All affected weeks checked for permanent change.

**Action-oriented Ticket Center:** tab Active (own requests), Inbox (partner requests), History (terminal); show status, type, deadline, timeline per state machine, decision reason, old schedule remains valid while waiting. Requester can cancel own ticket during waiting; cancel action atomic, release lock and notify related parties. Cannot cancel approved or terminal ticket.

### FDD-23 — Kaprodi Workspace

**Decision-oriented Approval Center:** queue summary, waiting count and approaching SLA; separate group master schedule. Hybrid queue: change ticket closest deadline first, request time as tie-break; oldest-first option and type/status filter. No complex urgency scoring or batch approval.

**Evidence-based Master Review:** allocation completeness, violation count, matrix and filter, class/day distribution statistics, lecturer load, room occupancy. Review completeness and validity before approve. Non-ideal distribution can be reason for revision even if conflict-free. Kaprodi does not edit slots. Request revision with mandatory note; approval with publication confirmation and optional note.

**Purpose-driven Statistics:** room occupancy heatmap over time, session/day distribution bar chart, horizontal lecturer load bar chart, progress for completeness, DataTable for precise numbers and chart alternative. Occupancy denominator definition, aggregation period, and contract data not yet determined; blackout and buffer must not be mixed as teaching hours without definition. All charts have labels and value alternatives.

**Impact-oriented Ticket Review:** before/after, incidental/permanent, effective weeks, number of affected participants, time/room, consent status for swap, deadline, latest validation result. Backend revalidates on decision. Approve with optional note; reject with mandatory reason. Does not unilaterally change request. Decision history records who, when, decision, and note (Accountable Decision Protocol).

### FDD-24 — BAAK Workspace

**Lifecycle-aware Dashboard:**

| Status | Focus | Main action |
|---|---|---|
| DRAFT | Master, semester, preference readiness | Complete data / generate |
| GENERATING | Actual process | Monitor job |
| UNASSIGNED_PENDING | Assigned/total, unallocated count, conflict | Open editor |
| DRAFT_READY | Completeness and validity | Review / submit |
| REVIEW_KAPRODI | Approval status | Monitor |
| DRAFT_REVISION | Revision notes | Revise draft |
| PUBLISHED | Active calendar operations | Monitor / override if emergency |

**Entity-oriented Master Data:** rooms, lecturers, courses, classes, KRS, semester period and GKU blackout per PRD; mobile Card List, desktop DataTable, shared data and actions. Local search/filter/sort; Adaptive Panel shows relevant relations (e.g., room → capacity, type, blackout, schedule). Do not extend student KRS entry/enrollment access. CRUD must follow constraints, permissions and backend relations.

**Atomic Import — Preview → Validate → Commit:** select `.xlsx`, check four sheets `Ruangan`, `Dosen`, `Matakuliah_Kelas`, `KRS_Mahasiswa` per PRD §7; show row count, structure result, relations, duplicates, capacity. One error cancels entire import; report sheet/row/column and cause; 0 new rows saved. Preview is not commit, and preview validation result is not a guarantee of successful transaction; server revalidates version/dataset at commit. Needs preview/commit backend contract; no partial import.

**Readiness-gated Generator:** checklist dataset, KRS relations, rooms, preferences, semester period; seed can be filled or system-generated and displayed; explain locked preferences. Does not expose internal solver parameters (MRV, degree, maxBacktracks) as MVP setting. Loading per actual telemetry; result shows assigned/total, unassigned, violation count, seed. Same input, seed and solver configuration produce deterministic output per PRD.

**Adaptive Editing Workspace:**

```text
Mobile:  [Calendar / Filter] → [UNASSIGNED bottom sheet]
         → Select session → Select valid slot → Review → Stage
         [Toolbar: Undo | Redo | Changes | Save]

Desktop: [Filter rooms / lecturers / classes / semester]
         [UNASSIGNED side panel] [TimeGrid] [Contextual detail]
         [Toolbar: Undo | Redo | Changes | Save]
```

Editor supports unallocated classes and repositioning of placed classes, local clash sensor, guided slot picker, conflict reason validation, staged changes and command history. Local validation against combined draft (not initial snapshot only). Review diff before atomic commit; failure does not remove local work. Every action includes version identity; publish/submit remains blocked when dirty, incomplete, or invalid. Conflict reasons include KRS, lecturer, preferences, room/capacity/buffer, blackout, sibling per PRD. Manual candidate recommendation requires appropriate endpoint or local logic given safe data; technical decision not yet final.

**Submission:** completeness, validity, latest result summary; submit to Kaprodi only if valid, complete and saved; show review status and revision notes when rejected.

**Emergency Override:** BAAK access on execution day, select AUTO_EXPIRED ticket or session that must be moved, select valid target, show before/after and impact, mandatory reason ≥15 characters, explicit confirmation, validate all hard constraints, permanent audit and notification. No batch override; no decision-disturbing decoration.

**Traceable Activity History:** read-only audit, filter actor, action, period, object; detail who, what, when, before, after, reason if any. Access rights follow backend. Do not replace audit log with local UI history.

### FDD-25 — Shared Workspace

| Screen / surface | Contract |
|---|---|
| Notification Center | Database + SSE, group by date, latest first, filter All/Unread/Needs action, authorized deep link; read state independent of action state; action state follows current object |
| Profile | Identity and one active role, account info, security, settings, logout; no switcher |
| Account security | Change password, administrative recovery guidance, logout; no self-service email/SSO on MVP |
| Export Adaptive Panel | PDF/Excel format, selected week or active semester coverage, existing administrative filters; preview coverage and result status |
| Settings | Daily/weekly/agenda mode; adaptive/compact/expanded density; full/reduced/minimal motion; ambience on/off; save cross-device in database; dark mode only |

**Role-scoped Export:** Mahasiswa/Dosen only personal schedule based on permission; BAAK/Kaprodi official schedule and administrative filters. Weekly and 16-week available for all entitled roles; export uses applicable schedule snapshot, including validated changes, not local draft. Print-friendly PDF with ORBIT identity and MVP palette (ITERA branding deferred per PRD NFR-10); structured Excel for processing. Custom report builder not included in MVP.

**Administrative Recovery:** authorized officer verifies identity before reset; old password cannot be viewed; audit reset and old session revocation. Officer role, verification procedure, temporary credential delivery mechanism and reauthentication need backend/operational contract. Do not assume all BAAK automatically have reset right without RBAC amendment.

## 9. Validation and Acceptance

### FDD-26 — Accessibility acceptance

- [ ] Normal text contrast ≥4.5:1, large text ≥3:1; essential controls and indicators ≥3:1 per relevant WCAG AA provisions.
- [ ] ORBIT minimum tap target 44×44 CSS px; adequate alternative available for small events.
- [ ] All essential functions usable via keyboard; focus visible, logical order, dialog manages and returns focus.
- [ ] All important statuses have text/icon/pattern, not color only; icons have accessible names.
- [ ] Drag-drop has guided alternative; conflict feedback accessible without hover.
- [ ] Screen reader understands structure, fields, errors, status, and important changes without spam.
- [ ] `prefers-reduced-motion` respected; continuous decorative animation can be stopped.
- [ ] Zoom, reflow, text scaling, screen orientation do not cut off information/controls; calendar has alternative agenda.
- [ ] Charts provide labels/values and accessible tables.

This checklist is an acceptance target, not test results. Manual keyboard/touch and screen reader testing in addition to automated checks.

### FDD-27 — Performance budget

| Metric | Target | Status |
|---|---|---|
| LCP | ≤2,5 s | CANDIDATE |
| INP | ≤200 ms | CANDIDATE |
| CLS | ≤0,1 | CANDIDATE |
| Frame budget 60 FPS | ≈16,7 ms | CANDIDATE |
| Initial feedback | ≤100 ms | CANDIDATE |
| Calendar SSE | ≤1 s | PRD FR-SCHED-06 |
| Reschedule recommendation | ≤2 s | PRD NFR-06 |
| Personal query | ≤150 ms p95 on ≤500 concurrent users | PRD NFR-06; enterprise scale |
| Solver | ≤60 s for ≤300 classes | PRD NFR-06; enterprise scale |

Use fine-grained SolidJS signals, reactive drag state isolation, pure position calculation, large dataset pagination, per-workspace lazy loading, self-hosted font, one SSE per app instance, CSS transform/opacity, ambience reduction as needed. Virtualization, Web Worker, Canvas, WebGL only after profiling shows need. Do not claim 0 ms compute latency; local sensor target is **0 ms network latency**. Measure on representative mobile device and dataset per scope; methodology and network conditions must be documented before declaring target passed.

### FDD-28 — Functional acceptance scenarios

| ID | Given / When | Then |
|---|---|---|
| AC-01 | Account login | Exactly one workspace per role, illegal access rejected by server |
| AC-02 | Small screen, operator without drag | Valid placement can be completed via guided picker |
| AC-03 | Solver produces 297/300 | Three unassigned visible, submit/publish blocked |
| AC-04 | Drop violates constraint | Rejected locally with reason; API also rejects |
| AC-05 | Batch editor fails version/constraint | No partial commit; intent retained |
| AC-06 | Import one defective row | Entire transaction fails, error location and 0 new rows shown |
| AC-07 | Preferences locked during edit | Input retained temporarily, commit rejected |
| AC-08 | Reschedule ticket still waiting | Target slot unavailable for other tickets, old schedule remains valid |
| AC-09 | Swap without partner consent | Does not enter Kaprodi queue |
| AC-10 | Permanent weeks 5–16 | 12 meetings affected; all weeks checked |
| AC-11 | Cancel/reject/expire before approval | Lock released atomically; status and notification consistent |
| AC-12 | Approval at or after cutoff | Rejected; only qualifying override can proceed |
| AC-13 | Override with reason under 15 characters or conflicting | Rejected, no schedule change |
| AC-14 | SSE disconnected then reconnect | Stale marker until new snapshot; old events do not overwrite new data |
| AC-15 | Mutation timeout after server may have committed | Result verified; no duplicate ticket created |
| AC-16 | Student calendar changes | Active card moves, relevant notification, before/after in history |
| AC-17 | Export while data changes | Consistent snapshot, only authorized data |
| AC-18 | User reads swap request | Read state changes, consent does not change |
| AC-19 | Login on different device | Account preferences available, device reduced-motion prioritized |
| AC-20 | Admin password reset | Identity verified, audit, old sessions revoked per contract |
| AC-21 | User leaves dirty draft | Recovery options without silently losing data |
| AC-22 | Day without class vs unpublished schedule vs stale data | Different empty states and not misleading |
| AC-23 | Valid and complete schedule publication | PUBLISHED status after server validation; all roles get data per permission |

These scenarios are for frontend/integration acceptance testing, not a replacement for TDD unit/integration tests. No scenario is declared passed without execution.

## 10. Traceability

| PRD | Related FDD | Screen / workflow |
|---|---|---|
| FR-SCHED-01 | 07, 08, 18, 19, 22, 24 | Master data, blackout, preference editor |
| FR-SCHED-02 | 06, 09, 11, 24 | Atomic import |
| FR-SCHED-03 | 10, 19, 24 | Generator, operational dashboard |
| FR-SCHED-04 | 06–08, 17–19, 24 | Schedule editor, UNASSIGNED |
| FR-SCHED-05 | 07, 11, 19, 23, 24 | Submission, master review |
| FR-SCHED-06 | 03–05, 09–11, 18, 21–25 | Calendar, notifications, export |
| FR-SCHED-07 | 06–11, 18–19, 22–23 | Reschedule, ticket review |
| FR-SCHED-08 | 06–11, 18–19, 22–23 | Direct swap, mutual consent |
| FR-SCHED-09 | 11, 19, 22–25 | SLA, ticket status, notifications |
| FR-SCHED-10 | 07–11, 19, 24 | Emergency override, audit |
| NFR-02/03/04 | 02, 06–08, 13–18, 26 | Validity, ergonomics, responsiveness |
| NFR-06/08 | 05, 10–11, 19, 25, 27–28 | Performance, consistency, security |
| NFR-09/10 | 01, 11–16, 20–25 | Indonesian UI, WIB, MVP branding |

Numbers in FDD column refer to ID `FDD-xx`. NFR-01, NFR-05 remain system/backend benchmark responsibility; NFR-07 adds no frontend feature. TDD §1.5 and §2 Sprint 4 are the starting point for implementation exploration, not replaced by this document.

## 11. Reconciliation register (not yet applied to source documents)

The following changes were agreed during exploration, but file changes and implementation require separate review. New endpoint/table names intentionally not forced before TDD reconciliation.

| ID | Decision / requirement | Source to align | Remaining acceptance / technical questions |
|---|---|---|---|
| R-01 | SOFT_LOCK lifecycle, without 15-minute TTL | TDD `@design:SOFT-LOCK`, T3.1; tech stack §4; PRD FR-07/08/09 | Atomic acquire/release, reserve all related slots, expiry/cancel/approval race |
| R-02 | Submit/publish only if complete and valid | PRD §5.1, FR-04/05; TDD T2.8/T5.1 | Server gate and UNASSIGNED_PENDING → DRAFT_READY transition |
| R-03 | Explicit BAAK preference reopening | PRD FR-01, §5.1; TDD | State transition, draft invalidation and regeneration; prohibition on opening published schedule without explicit policy |
| R-04 | CANCELLED_BY_REQUESTER | PRD §5.2, FR-07/08/09; TDD | Requester authorization, atomic release, notification, audit |
| R-05 | Staged editor batch | TDD FR-04/T4.4; tech stack §5 | Atomic batch, optimistic version, idempotency, diff and validation report |
| R-06 | Preview/validate/commit import | PRD FR-02; TDD T1.9/T1.10 | Preview without write, revalidation at commit, version consistency |
| R-07 | Solver telemetry/background task | TDD T2.7/T2.8/T4; tech stack | Actual job status, recovery after navigation, polling/SSE method; indeterminate if no telemetry |
| R-08 | Guided placement/slot picker | TDD FR-04/07/08 | Safe candidate data, combined draft validation and all permanent weeks |
| R-09 | Database notification | PRD FR-06/07/08/09/10; TDD T4.6/T5.5 | Persistence, read state, action state, scope, dedup, reconnect, deep link |
| R-10 | UI preference database | PRD additional; TDD | Per-account CRUD, device defaults, reduced-motion precedence |
| R-11 | Exactly one role per account | PRD §2; TDD auth | Server enforcement and role detection; no switcher |
| R-12 | Administrative password recovery | PRD §2/NFR-08; TDD auth | Authorized officer, identity verification, secure reset, audit, session revocation |
| R-13 | Role-scoped export | PRD FR-06; TDD T5.6 | Week/semester, administrative filters, snapshot, draft vs official policy |
| R-14 | Change history, decision history and audit details | PRD FR-05–10/NFR-08; TDD | Before/after, time, actor, scope, per-role visibility |
| R-15 | Mandatory ticket rejection reason | PRD FR-07/08 and §5.2; TDD | Field validation and reason publication per access; peer rejection reason scope needs clarification |
| R-16 | Statistics and impact preview | PRD FR-05/07/08; TDD | Aggregation definition, denominators, unique participant count, historical data |
| R-17 | SSE authentication/transport | TDD `@design:SSE-AUTH`; tech stack §5/10 | Native EventSource does not accept arbitrary Authorization header; determine non-leaking cookie/token transport or fetch-stream adapter before implementation |
| R-18 | UI token/recipe and tests | TDD `@design:THEME`, T4.1/T4.5; tech stack §5/11 | Contrast, 44px on controls not ticks, visual vs domain states, frontend CI coverage |
| R-19 | Landing page, shared shell, role-specific views | TDD T4.8; tech stack §5/8 | Route contracts, auth guards, navigation, public/private data |

R-17 is an additional technical finding from reading old contracts, not a new authentication method selection. Headless library choice, secure session storage implementation, statistics definition, UI token details, API contracts, and browser testing strategy still need confirmation. No direct changes to `PRD.md`, `TDD.md`, or `tech stack.md` in this consolidation.

## 12. Scope and anti-overengineering

- No multi-role, role switching, global search, custom report builder, theme builder, light mode, email recovery/SSO on MVP, reservation before submit, offline mutation queue, full event sourcing, batch approval, batch emergency override, user solver heuristic configuration, or full custom icon library.
- No student KRS entry/enrollment/changes, attendance, teaching minutes, UKT, IPK/KHS (PRD §8).
- Do not duplicate shell/calendar per role or per breakpoint. Create abstraction when concrete need arises; reuse equivalent solutions; benefit must exceed complexity.
- Database + audit log + SSE sufficient as base design. Optimization and additional libraries based on measurement, not speculation.

## 13. Definition of Done

1. Reconciliation of PRD/TDD/Tech Stack changes and API contracts recorded in §11.
2. Select compatible headless primitives, set contrast-compliant tokens, implement shared shell and core components.
3. Implement workflow per traceability §10; run TDD test gates and acceptance scenarios §9.
4. Test responsiveness, per-role usability, keyboard/touch/screen reader accessibility, concurrency, recovery and performance on representative devices.
5. Record test evidence, deviations, and revision decisions. Pass claim only after verification.

**Final status:** exploration 01–08 and design decisions complete. FDD consolidated as conceptual baseline; document reconciliation, source code verification, additional implementation, and empirical validation not yet done. TDD states 38 tasks complete and `task ci` EXIT 0; that claim comes from source documents and is not re-verified here.
