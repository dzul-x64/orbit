// @impl:QUAL-01
// @impl:FR-SCHED-03
import { type Session, splitCourseSessions } from "../invariants/sks-splitter";
import {
  createRoomReservationMask,
  createTimeMask,
  TICKS_PER_DAY,
  type WeekBitmask,
} from "./bitmask";
import { buildConflictGraph } from "./graph";
import { DeterministicPRNG } from "./prng";

export interface Course {
  id: string;
  sks: number;
  isLab: boolean;
  lecturerId: string;
  enrolledNIMs?: string[];
}

export interface Room {
  id: string;
  type: "TEORI" | "LAB";
  capacity: number;
}

export interface KRS {
  nim: string;
  courseId: string;
  className: string;
}

export interface CandidatePlacement {
  day: number;
  startTick: number;
  room: Room;
  durationTicks: number;
}

export interface Assignment {
  sessionId: string;
  roomId: string;
  day: number;
  startTick: number;
  durationTicks: number;
}

export interface SolverResult {
  isOptimal: boolean;
  assigned: Assignment[];
  unassigned: Session[];
}

interface SolverState {
  roomOccupancy: Map<string, WeekBitmask>;
  lecturerOccupancy: Map<string, WeekBitmask>;
  studentOccupancy: Map<string, WeekBitmask>;
  assignments: Map<string, CandidatePlacement>;
  unassignedSessions: Session[];
  backtrackCount: number;
}

/**
 * ORBIT deterministic CSP solver (pseudo-code.md §6-9).
 *
 * Same courses/rooms/krs/blackout/seed => identical assigned+unassigned.
 * 0 bentrok by construction (hard constraints validated on every placement).
 */
export function runOrbitSolver(
  courses: Course[],
  rooms: Room[],
  krs: KRS[],
  blackoutMask: WeekBitmask,
  fixedRandomSeed: number,
  maxBacktracks: number = 50000,
): SolverResult {
  const prng = new DeterministicPRNG(fixedRandomSeed);
  const sessions = splitCourseSessions(
    courses.map((c) => ({
      courseId: c.id,
      lecturerId: c.lecturerId,
      isLab: c.isLab,
      sks: c.sks,
      enrolledNIMs: c.enrolledNIMs ?? [],
    })),
  );
  const conflictGraph = buildConflictGraph(sessions, krs);

  const state: SolverState = {
    roomOccupancy: new Map<string, WeekBitmask>(),
    lecturerOccupancy: new Map<string, WeekBitmask>(),
    studentOccupancy: new Map<string, WeekBitmask>(),
    assignments: new Map<string, CandidatePlacement>(),
    unassignedSessions: [],
    backtrackCount: 0,
  };
  for (const room of rooms) {
    state.roomOccupancy.set(room.id, 0n);
  }

  const domains = generateInitialDomains(sessions, rooms, blackoutMask, prng);

  const success = solveBacktracking(
    sessions,
    domains,
    state,
    conflictGraph,
    blackoutMask,
    maxBacktracks,
  );

  const assigned: Assignment[] = [];
  for (const [sessionId, placement] of state.assignments) {
    assigned.push({
      sessionId,
      roomId: placement.room.id,
      day: placement.day,
      startTick: placement.startTick,
      durationTicks: placement.durationTicks,
    });
  }

  return {
    isOptimal: success && state.unassignedSessions.length === 0,
    assigned,
    unassigned: state.unassignedSessions,
  };
}

function generateInitialDomains(
  sessions: Session[],
  rooms: Room[],
  blackoutMask: WeekBitmask,
  prng: DeterministicPRNG,
): Map<string, CandidatePlacement[]> {
  const domains = new Map<string, CandidatePlacement[]>();

  for (const session of sessions) {
    const candidateRooms = session.isLab
      ? rooms.filter((r) => r.type === "LAB")
      : rooms.filter((r) => r.type === "TEORI");
    const enrolledCount = session.enrolledNIMs.length;
    const placements: CandidatePlacement[] = [];

    for (const room of candidateRooms) {
      if (room.capacity < enrolledCount) {
        continue;
      }
      const maxStart = TICKS_PER_DAY - session.durationTicks;
      for (let day = 0; day < 5; day++) {
        for (let startTick = 0; startTick <= maxStart; startTick++) {
          const sessionMask = createTimeMask(day, startTick, session.durationTicks);
          if ((sessionMask & blackoutMask) !== 0n) {
            continue;
          }
          placements.push({
            day,
            startTick,
            room,
            durationTicks: session.durationTicks,
          });
        }
      }
    }

    domains.set(session.sessionId, prng.shuffle(placements));
  }

  return domains;
}

function solveBacktracking(
  unassigned: Session[],
  domains: Map<string, CandidatePlacement[]>,
  state: SolverState,
  conflictGraph: Map<string, Set<string>>,
  blackoutMask: WeekBitmask,
  maxBacktracks: number,
): boolean {
  if (unassigned.length === 0) {
    return true;
  }

  if (state.backtrackCount >= maxBacktracks) {
    state.unassignedSessions.push(...unassigned);
    return false;
  }

  unassigned.sort((a, b) => {
    const da = domains.get(a.sessionId)!.length;
    const db = domains.get(b.sessionId)!.length;
    if (da !== db) {
      return da - db;
    }
    return conflictGraph.get(b.sessionId)!.size - conflictGraph.get(a.sessionId)!.size;
  });

  const currentSession = unassigned[0]!;
  const remainingSessions = unassigned.slice(1);
  const candidateSlots = domains.get(currentSession.sessionId)!;

  if (candidateSlots.length === 0) {
    state.unassignedSessions.push(currentSession);
    return solveBacktracking(
      remainingSessions,
      domains,
      state,
      conflictGraph,
      blackoutMask,
      maxBacktracks,
    );
  }

  for (const slot of candidateSlots) {
    if (!isValidPlacement(currentSession, slot, state, blackoutMask)) {
      continue;
    }

    applyAssignment(currentSession, slot, state);

    const pruned = pruneNeighborDomains(
      currentSession,
      slot,
      remainingSessions,
      domains,
      conflictGraph,
    );

    if (
      pruned !== null &&
      solveBacktracking(
        remainingSessions,
        pruned,
        state,
        conflictGraph,
        blackoutMask,
        maxBacktracks,
      )
    ) {
      return true; // keep assignment, propagate solution
    }

    state.backtrackCount++;
    rollbackAssignment(currentSession, slot, state);
  }

  state.unassignedSessions.push(currentSession);
  return solveBacktracking(
    remainingSessions,
    domains,
    state,
    conflictGraph,
    blackoutMask,
    maxBacktracks,
  );
}

function isValidPlacement(
  session: Session,
  placement: CandidatePlacement,
  state: SolverState,
  blackoutMask: WeekBitmask,
): boolean {
  const { day, startTick, room, durationTicks } = placement;
  const sessionMask = createTimeMask(day, startTick, durationTicks);
  const roomMaskWithBuffer = createRoomReservationMask(day, startTick, durationTicks);

  // Rule 1: blackout window (absolute)
  if ((sessionMask & blackoutMask) !== 0n) {
    return false;
  }

  // Rule 2: sibling sessions must not share a day
  if (
    session.siblingId &&
    state.assignments.has(session.siblingId) &&
    state.assignments.get(session.siblingId)!.day === day
  ) {
    return false;
  }

  // Rule 3: room occupancy incl. 15 min buffer
  const currentRoomMask = state.roomOccupancy.get(room.id) ?? 0n;
  if ((currentRoomMask & roomMaskWithBuffer) !== 0n) {
    return false;
  }

  // Rule 4: lecturer occupancy
  const lecturerMask = state.lecturerOccupancy.get(session.lecturerId) ?? 0n;
  if ((lecturerMask & sessionMask) !== 0n) {
    return false;
  }

  // Rule 5: per-NIM student occupancy (0 tolerance)
  for (const nim of session.enrolledNIMs) {
    const studentMask = state.studentOccupancy.get(nim) ?? 0n;
    if ((studentMask & sessionMask) !== 0n) {
      return false;
    }
  }

  return true;
}

function applyAssignment(
  session: Session,
  placement: CandidatePlacement,
  state: SolverState,
): void {
  const { day, startTick, room, durationTicks } = placement;
  const sessionMask = createTimeMask(day, startTick, durationTicks);
  const roomMaskWithBuffer = createRoomReservationMask(day, startTick, durationTicks);

  state.roomOccupancy.set(room.id, (state.roomOccupancy.get(room.id) ?? 0n) | roomMaskWithBuffer);
  state.lecturerOccupancy.set(
    session.lecturerId,
    (state.lecturerOccupancy.get(session.lecturerId) ?? 0n) | sessionMask,
  );
  for (const nim of session.enrolledNIMs) {
    state.studentOccupancy.set(nim, (state.studentOccupancy.get(nim) ?? 0n) | sessionMask);
  }
  state.assignments.set(session.sessionId, placement);
}

function rollbackAssignment(
  session: Session,
  placement: CandidatePlacement,
  state: SolverState,
): void {
  const { day, startTick, room, durationTicks } = placement;
  const sessionMask = createTimeMask(day, startTick, durationTicks);
  const roomMaskWithBuffer = createRoomReservationMask(day, startTick, durationTicks);

  state.roomOccupancy.set(room.id, (state.roomOccupancy.get(room.id) ?? 0n) & ~roomMaskWithBuffer);
  state.lecturerOccupancy.set(
    session.lecturerId,
    (state.lecturerOccupancy.get(session.lecturerId) ?? 0n) & ~sessionMask,
  );
  for (const nim of session.enrolledNIMs) {
    state.studentOccupancy.set(nim, (state.studentOccupancy.get(nim) ?? 0n) & ~sessionMask);
  }
  state.assignments.delete(session.sessionId);
}

function pruneNeighborDomains(
  assignedSession: Session,
  assignedPlacement: CandidatePlacement,
  remainingSessions: Session[],
  domains: Map<string, CandidatePlacement[]>,
  conflictGraph: Map<string, Set<string>>,
): Map<string, CandidatePlacement[]> | null {
  const pruned = new Map<string, CandidatePlacement[]>(domains);

  const assignedMask = createTimeMask(
    assignedPlacement.day,
    assignedPlacement.startTick,
    assignedPlacement.durationTicks,
  );
  const assignedRoomMask = createRoomReservationMask(
    assignedPlacement.day,
    assignedPlacement.startTick,
    assignedPlacement.durationTicks,
  );
  const assignedNims = new Set(assignedSession.enrolledNIMs);

  const remainingById = new Map<string, Session>();
  for (const s of remainingSessions) {
    remainingById.set(s.sessionId, s);
  }

  const neighbors = conflictGraph.get(assignedSession.sessionId);
  if (!neighbors) {
    return pruned;
  }

  for (const neighborId of neighbors) {
    const neighbor = remainingById.get(neighborId);
    if (!neighbor) {
      continue;
    }
    const original = domains.get(neighborId)!;
    const filtered = original.filter(
      (cp) =>
        !clashes(
          assignedSession,
          assignedPlacement,
          assignedMask,
          assignedRoomMask,
          assignedNims,
          neighbor,
          cp,
        ),
    );
    if (filtered.length === 0) {
      return null;
    }
    pruned.set(neighborId, filtered);
  }

  return pruned;
}

function clashes(
  aSession: Session,
  aPlacement: CandidatePlacement,
  aMask: WeekBitmask,
  aRoomMask: WeekBitmask,
  aNims: Set<string>,
  bSession: Session,
  bPlacement: CandidatePlacement,
): boolean {
  const bMask = createTimeMask(bPlacement.day, bPlacement.startTick, bPlacement.durationTicks);
  const bRoomMask = createRoomReservationMask(
    bPlacement.day,
    bPlacement.startTick,
    bPlacement.durationTicks,
  );

  if (aPlacement.room.id === bPlacement.room.id && (aRoomMask & bRoomMask) !== 0n) {
    return true;
  }
  if (aSession.lecturerId === bSession.lecturerId && (aMask & bMask) !== 0n) {
    return true;
  }
  if ((aMask & bMask) !== 0n && bSession.enrolledNIMs.some((nim) => aNims.has(nim))) {
    return true;
  }
  if (
    (aSession.siblingId === bSession.sessionId || bSession.siblingId === aSession.sessionId) &&
    aPlacement.day === bPlacement.day
  ) {
    return true;
  }
  return false;
}
