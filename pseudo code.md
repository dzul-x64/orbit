Here is the **pseudo-code design of the constraint solver algorithm** for ORBIT.

The approach used is **Constraint Satisfaction Problem (CSP)** with a combination:

1. **MRV (_Minimum Remaining Values_) & Degree Heuristic** (choose the hardest class first).
2. **Forward Checking & Bitwise Collision Detection** ($O(1)$ conflict check).
3. **Deterministic Backtracking with PRNG (_Fixed Random Seed_)**.
4. **Fallback Handling (_Unassigned List_)** if an _overconstrained_ condition occurs.

---

### ORBIT Solver Algorithm Pseudo-Code

```typescript
/**
 * ============================================================================
 * ORBIT DETERMINISTIC CONSTRAINT SOLVER (PSEUDO-CODE)
 * ============================================================================
 */

// ----------------------------------------------------------------------------
// 1. CONSTANTS & DISCRETE INVARIANTS (ITERA RULES)
// ----------------------------------------------------------------------------
const TICKS_PER_HOUR = 12; // 1 tick = 5 minutes
const TICKS_PER_DAY = 132; // 07.00 - 18.00 (11 hours * 12 ticks)
const TOTAL_WEEK_TICKS = 660; // 5 days * 132 ticks
const BUFFER_TICKS = 3; // 15 minutes = 3 ticks
const THEORY_SKS_TICKS = 10; // 1 Theory SKS = 50 minutes = 10 ticks
const LAB_SKS_TICKS = 34; // 1 Lab SKS = 170 minutes = 34 ticks

// ----------------------------------------------------------------------------
// 2. DETERMINISTIC PRNG (Mulberry32) - FIXED SEED
// ----------------------------------------------------------------------------
class DeterministicPRNG {
  private state: number;
  constructor(seed: number) {
    this.state = seed;
  }
  // Generate a consistent/reproducible 100% random float [0, 1)
  next(): number {
    this.state |= 0;
    this.state = (this.state + 0x6d2b79f5) | 0;
    let t = Math.imul(this.state ^ (this.state >>> 15), 1 | this.state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  // Shuffle array deterministically (Fisher-Yates)
  shuffle<T>(array: T[]): T[] {
    const arr = [...array];
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(this.next() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }
}

// ----------------------------------------------------------------------------
// 3. PRE-PROCESSING FUNCTION: SKS SPLITTING (> 3 SKS)
// ----------------------------------------------------------------------------
function splitCourseSessions(courses: Course[]): Session[] {
  const sessions: Session[] = [];

  for (const c of courses) {
    if (c.isLab) {
      // Lab is not split (e.g., 1 Lab SKS = 170 minutes)
      sessions.push(createSession(c, c.sks * LAB_SKS_TICKS, null));
    } else if (c.sks <= 3) {
      sessions.push(createSession(c, c.sks * THEORY_SKS_TICKS, null));
    } else if (c.sks === 4) {
      // ITERA Rule: 4 SKS -> 2 + 2 on two different days
      const s1 = createSession(c, 2 * THEORY_SKS_TICKS, "SIB_A");
      const s2 = createSession(c, 2 * THEORY_SKS_TICKS, "SIB_B");
      linkSiblings(s1, s2); // Mark as forbidden to schedule on the same day
      sessions.push(s1, s2);
    } else if (c.sks === 5) {
      // ITERA Rule: 5 SKS -> 3 + 2 on two different days
      const s1 = createSession(c, 3 * THEORY_SKS_TICKS, "SIB_A");
      const s2 = createSession(c, 2 * THEORY_SKS_TICKS, "SIB_B");
      linkSiblings(s1, s2);
      sessions.push(s1, s2);
    } else {
      // Odd N >= 5 -> largest odd + even
      const oddPart = Math.floor(c.sks / 2) + 1;
      const evenPart = c.sks - oddPart;
      const s1 = createSession(c, oddPart * THEORY_SKS_TICKS, "SIB_A");
      const s2 = createSession(c, evenPart * THEORY_SKS_TICKS, "SIB_B");
      linkSiblings(s1, s2);
      sessions.push(s1, s2);
    }
  }
  return sessions;
}

// ----------------------------------------------------------------------------
// 4. CONFLICT GRAPH CONSTRUCTION (STATIC CONFLICT GRAPH)
// ----------------------------------------------------------------------------
function buildConflictGraph(sessions: Session[], krsData: KRS[]): ConflictGraph {
  const graph = new Map<SessionId, Set<SessionId>>();

  // Connect Session A and B nodes if:
  // 1. Same lecturer
  // 2. Share at least 1 student (NIM) via KRS data
  // 3. Siblings of split course (Sibling SKS)
  for (let i = 0; i < sessions.length; i++) {
    for (let j = i + 1; j < sessions.length; j++) {
      const sA = sessions[i];
      const sB = sessions[j];

      const shareLecturer = sA.lecturerId === sB.lecturerId;
      const shareStudent = hasStudentOverlap(sA.id, sB.id, krsData);
      const isSibling = sA.siblingId === sB.id;

      if (shareLecturer || shareStudent || isSibling) {
        graph.get(sA.id).add(sB.id);
        graph.get(sB.id).add(sA.id);
      }
    }
  }
  return graph;
}

// ----------------------------------------------------------------------------
// 5. BITMASK HELPER: TIME MASK GENERATION
// ----------------------------------------------------------------------------
function createTimeMask(dayIndex: number, startTick: number, durationTicks: number): WeekBitmask {
  const absoluteStart = dayIndex * TICKS_PER_DAY + startTick;
  let mask = 0n;
  for (let i = 0; i < durationTicks; i++) {
    mask |= 1n << BigInt(absoluteStart + i);
  }
  return mask;
}

// Room Mask includes 15-minute Buffer Time behind it
function createRoomReservationMask(
  dayIndex: number,
  startTick: number,
  durationTicks: number,
): WeekBitmask {
  return createTimeMask(dayIndex, startTick, durationTicks + BUFFER_TICKS);
}

// ----------------------------------------------------------------------------
// 6. MAIN SOLVER ENTRY POINT
// ----------------------------------------------------------------------------
function runOrbitSolver(
  courses: Course[],
  rooms: Room[],
  krs: KRS[],
  blackoutMask: WeekBitmask,
  fixedRandomSeed: number,
  maxBacktracks: number = 50000,
): SolverResult {
  const prng = new DeterministicPRNG(fixedRandomSeed);
  const sessions = splitCourseSessions(courses);
  const conflictGraph = buildConflictGraph(sessions, krs);

  // Initialize State Tracking
  const state = {
    roomOccupancy: new Map<RoomId, WeekBitmask>(), // Room Mask (+ Buffer)
    lecturerOccupancy: new Map<LecturerId, WeekBitmask>(), // Lecturer Mask
    studentOccupancy: new Map<NIM, WeekBitmask>(), // Student Mask
    assignments: new Map<SessionId, Assignment>(),
    unassignedSessions: [] as Session[],
    backtrackCount: 0,
  };

  // Initialize bitmask 0n
  rooms.forEach((r) => state.roomOccupancy.set(r.id, 0n));

  // Arrange Domain Slot candidates for each session (day, time, room)
  const domains = generateInitialDomains(sessions, rooms, blackoutMask, prng);

  // Run Recursive Search
  const success = solveBacktracking(
    sessions,
    domains,
    state,
    conflictGraph,
    blackoutMask,
    prng,
    maxBacktracks,
  );

  return {
    isOptimal: success && state.unassignedSessions.length === 0,
    assigned: Array.from(state.assignments.values()),
    unassigned: state.unassignedSessions, // Classes that failed to be allocated (FR-SCHED-04)
  };
}

// ----------------------------------------------------------------------------
// 7. CORE ALGORITHM: BACKTRACKING WITH MRV & FORWARD CHECKING
// ----------------------------------------------------------------------------
function solveBacktracking(
  unassigned: Session[],
  domains: Map<SessionId, CandidatePlacement[]>,
  state: SolverState,
  conflictGraph: ConflictGraph,
  blackoutMask: WeekBitmask,
  prng: DeterministicPRNG,
  maxBacktracks: number,
): boolean {
  // Base case: All classes successfully scheduled
  if (unassigned.length === 0) return true;

  // Check if computation tolerance limit reached (Overconstrained guard)
  if (state.backtrackCount >= maxBacktracks) {
    // Move remaining classes to UNASSIGNED queue (Partial Allocation)
    state.unassignedSessions.push(...unassigned);
    return false;
  }

  // HEURISTIC 1: MRV (Minimum Remaining Values)
  // Select session with fewest valid domain slots (hardest to place)
  unassigned.sort((a, b) => {
    const domA = domains.get(a.id).length;
    const domB = domains.get(b.id).length;
    if (domA !== domB) return domA - domB;
    // Tie-breaker: Degree Heuristic (most conflict neighbors)
    return conflictGraph.get(b.id).size - conflictGraph.get(a.id).size;
  });

  const currentSession = unassigned[0];
  const remainingSessions = unassigned.slice(1);
  const candidateSlots = domains.get(currentSession.id);

  // GUARD: Domain empty from start -> directly UNASSIGNED (without backtrack)
  if (candidateSlots.length === 0) {
    state.unassignedSessions.push(currentSession);
    return solveBacktracking(
      remainingSessions,
      domains,
      state,
      conflictGraph,
      blackoutMask,
      prng,
      maxBacktracks,
    );
  }

  // Iterate all slot candidates (already shuffled deterministically)
  for (const slot of candidateSlots) {
    // HARD CONSTRAINT VALIDATION (Bitwise O(1))
    if (!isValidPlacement(currentSession, slot, state, conflictGraph, blackoutMask)) {
      continue;
    }

    // 1. APPLY ASSIGNMENT (FORWARD)
    applyAssignment(currentSession, slot, state);

    // 2. FORWARD CHECKING: Filter domains of neighbor sessions connected in conflict graph
    const prunedDomains = pruneNeighborDomains(currentSession, slot, remainingSessions, domains);

    // If pruning does not result in "Domain Empty" on neighbor
    if (prunedDomains !== null) {
      const result = solveBacktracking(
        remainingSessions,
        prunedDomains,
        state,
        conflictGraph,
        blackoutMask,
        prng,
        maxBacktracks,
      );
      if (result) return true;
    }

    // 3. BACKTRACK (REVERT STATE)
    state.backtrackCount++;
    rollbackAssignment(currentSession, slot, state);
  }

  // If all slot options fail and solver stuck at this level:
  // Put this session into UNASSIGNED and continue with remaining sessions
  state.unassignedSessions.push(currentSession);
  return solveBacktracking(
    remainingSessions,
    domains,
    state,
    conflictGraph,
    blackoutMask,
    prng,
    maxBacktracks,
  );
}

// ----------------------------------------------------------------------------
// 8. FAST COLLISION VALIDATION FUNCTION (HARD CONSTRAINTS CHECK)
// ----------------------------------------------------------------------------
function isValidPlacement(
  session: Session,
  placement: CandidatePlacement,
  state: SolverState,
  conflictGraph: ConflictGraph,
  blackoutMask: WeekBitmask,
): boolean {
  const { day, startTick, room, durationTicks } = placement;

  const sessionMask = createTimeMask(day, startTick, durationTicks);
  const roomMaskWithBuffer = createRoomReservationMask(day, startTick, durationTicks);

  // Rule 1: Absolute Blackout Window
  if ((sessionMask & blackoutMask) !== 0n) return false;

  // Rule 2: SKS Splitting (Siblings not allowed on same day)
  if (session.siblingId && state.assignments.has(session.siblingId)) {
    const siblingPlacement = state.assignments.get(session.siblingId);
    if (siblingPlacement.day === day) return false;
  }

  // Rule 3: Physical Room (including 15-minute buffer gap)
  const currentRoomMask = state.roomOccupancy.get(room.id) || 0n;
  if ((currentRoomMask & roomMaskWithBuffer) !== 0n) return false;

  // Rule 4: Lecturer Free from Conflict
  const lecturerMask = state.lecturerOccupancy.get(session.lecturerId) || 0n;
  if ((lecturerMask & sessionMask) !== 0n) return false;

  // Rule 5: Individual Student KRS (0 Tolerance Conflict)
  for (const nim of session.enrolledNIMs) {
    const studentMask = state.studentOccupancy.get(nim) || 0n;
    if ((studentMask & sessionMask) !== 0n) return false; // Student schedule conflict!
  }

  return true;
}

// ----------------------------------------------------------------------------
// 9. STATE MUTATION: APPLY & ROLLBACK
// ----------------------------------------------------------------------------
function applyAssignment(session: Session, p: CandidatePlacement, state: SolverState) {
  const sessionMask = createTimeMask(p.day, p.startTick, p.durationTicks);
  const roomMaskWithBuffer = createRoomReservationMask(p.day, p.startTick, p.durationTicks);

  // Attach to room
  state.roomOccupancy.set(p.room.id, state.roomOccupancy.get(p.room.id) | roomMaskWithBuffer);

  // Attach to lecturer
  state.lecturerOccupancy.set(
    session.lecturerId,
    state.lecturerOccupancy.get(session.lecturerId) | sessionMask,
  );

  // Attach to each student registered in KRS
  for (const nim of session.enrolledNIMs) {
    state.studentOccupancy.set(nim, state.studentOccupancy.get(nim) | sessionMask);
  }

  state.assignments.set(session.id, p);
}

function rollbackAssignment(session: Session, p: CandidatePlacement, state: SolverState) {
  const sessionMask = createTimeMask(p.day, p.startTick, p.durationTicks);
  const roomMaskWithBuffer = createRoomReservationMask(p.day, p.startTick, p.durationTicks);

  // Clear bitmask using bitwise XOR / AND NOT
  state.roomOccupancy.set(p.room.id, state.roomOccupancy.get(p.room.id) & ~roomMaskWithBuffer);
  state.lecturerOccupancy.set(
    session.lecturerId,
    state.lecturerOccupancy.get(session.lecturerId) & ~sessionMask,
  );

  for (const nim of session.enrolledNIMs) {
    state.studentOccupancy.set(nim, state.studentOccupancy.get(nim) & ~sessionMask);
  }

  state.assignments.delete(session.id);
}
```

---

### Main Mechanism Explanation in Pseudo-Code:

1. **Absolute Determinism Guarantee (_Fixed Random Seed_):**
   - Default random generator `Math.random()` replaced with function **`Mulberry32`**.
   - If domain order needs to be _shuffled_ during _tie-breaking_, the shuffle function uses a static seed. This ensures if Admin BAAK presses generate with the same seed, schedule output will be **100% bit-for-bit consistent**.
2. **Automatic 15-Minute Buffer Time:**
   - Implemented via `createRoomReservationMask(...)` which adds `BUFFER_TICKS` (3 tick = 15 minutes) directly to room bitmask. Lecturers and students are not burdened by the buffer, but rooms are safely locked from the next schedule.
3. **Discrete SKS Invariant Enforcement:**
   - Module `splitCourseSessions()` automatically splits 4 SKS courses into two sessions $2+2$ and 5 SKS into $3+2$.
   - Via `siblingId` property, validator rejects placement if two sessions of the same course are at identical `day` index.
4. **_Deadlock_ & _Overconstrained_ Protection:**
   - Limit `maxBacktracks` installed to prevent _infinite backtracking loop_ when campus rooms do not suffice for all courses.
   - Classes that fail scheduling are directly moved to `unassignedSessions` (enter _unassigned classes_ queue on operator dashboard, per _FR-SCHED-04_).
