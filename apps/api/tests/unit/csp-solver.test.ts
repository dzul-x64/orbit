// @test:QUAL-01
// @test:FR-SCHED-03
import { describe, expect, it } from "bun:test";
import { buildBlackoutMask } from "../../src/domain/invariants/blackout";
import { createRoomReservationMask, createTimeMask } from "../../src/domain/solver/bitmask";
import {
  type Course,
  type KRS,
  type Room,
  runOrbitSolver,
  type SolverResult,
} from "../../src/domain/solver/csp-solver";

const blackoutMask = buildBlackoutMask();

function collidesWithBlackout(day: number, startTick: number, durationTicks: number): boolean {
  const slot = createTimeMask(day, startTick, durationTicks);
  return (slot & blackoutMask) !== 0n;
}

/**
 * Observable-only validation (sessionId/lecturer/NIMs are not exposed on
 * Assignment). Covers blackout and same-room overlap, which are the
 * constraints checkable from the public result shape.
 */
function validateOutput(result: SolverResult): void {
  const assigned = result.assigned;
  for (let i = 0; i < assigned.length; i++) {
    const a = assigned[i]!;
    expect(collidesWithBlackout(a.day, a.startTick, a.durationTicks)).toBe(false);
    const aRoom = createRoomReservationMask(a.day, a.startTick, a.durationTicks);
    for (let j = i + 1; j < assigned.length; j++) {
      const b = assigned[j]!;
      if (a.roomId !== b.roomId) {
        continue;
      }
      const bRoom = createRoomReservationMask(b.day, b.startTick, b.durationTicks);
      expect((aRoom & bRoom) !== 0n).toBe(false);
    }
  }
}

function placementSignature(r: SolverResult): string {
  return r.assigned
    .map((a) => `${a.roomId}|${a.day}|${a.startTick}|${a.durationTicks}`)
    .sort()
    .join(",");
}

describe("runOrbitSolver", () => {
  const mkCourse = (
    id: string,
    sks: number,
    lecturerId: string,
    isLab = false,
    nims: string[] = [],
  ): Course => ({ id, sks, isLab, lecturerId, enrolledNIMs: nims });
  const mkRoom = (id: string, type: Room["type"], capacity: number): Room => ({
    id,
    type,
    capacity,
  });
  const mkKrs = (nim: string, courseId: string, className: string): KRS => ({
    nim,
    courseId,
    className,
  });

  it("deterministic: same seed => identical placement signature", () => {
    const courses: Course[] = [
      mkCourse("MK1", 2, "D1", false, ["N1", "N2"]),
      mkCourse("MK2", 3, "D2", false, ["N3"]),
      mkCourse("MK3", 4, "D1", false, ["N4"]),
    ];
    const rooms: Room[] = [mkRoom("R1", "TEORI", 50), mkRoom("R2", "TEORI", 50)];
    const krs: KRS[] = [
      mkKrs("N1", "MK1", "A"),
      mkKrs("N2", "MK1", "A"),
      mkKrs("N3", "MK2", "B"),
      mkKrs("N4", "MK3", "C"),
    ];

    const a = runOrbitSolver(courses, rooms, krs, blackoutMask, 2026);
    const b = runOrbitSolver(courses, rooms, krs, blackoutMask, 2026);

    expect(placementSignature(a)).toBe(placementSignature(b));
    expect(a.unassigned.length).toBe(b.unassigned.length);
    expect(a.isOptimal).toBe(b.isOptimal);
    validateOutput(a);
    validateOutput(b);
  });

  it("0 clashes: 2 rooms, 2 courses, no shared students => all assigned", () => {
    const courses: Course[] = [
      mkCourse("MK1", 2, "D1", false, ["N1", "N2"]),
      mkCourse("MK2", 2, "D2", false, ["N3", "N4"]),
    ];
    const rooms: Room[] = [mkRoom("R1", "TEORI", 10), mkRoom("R2", "TEORI", 10)];
    const krs: KRS[] = [
      mkKrs("N1", "MK1", "A"),
      mkKrs("N2", "MK1", "A"),
      mkKrs("N3", "MK2", "B"),
      mkKrs("N4", "MK2", "B"),
    ];

    const result = runOrbitSolver(courses, rooms, krs, blackoutMask, 7);

    expect(result.unassigned).toHaveLength(0);
    expect(result.isOptimal).toBe(true);
    expect(result.assigned).toHaveLength(2);
    validateOutput(result);
  });

  it("unassigned fallback: overconstrained => some unassigned, no crash", () => {
    const courses: Course[] = [
      mkCourse("MK1", 2, "D1", false, ["N1"]),
      mkCourse("MK2", 2, "D1", false, ["N2"]),
      mkCourse("MK3", 2, "D1", false, ["N3"]),
    ];
    const rooms: Room[] = [mkRoom("R1", "TEORI", 10)];
    const krs: KRS[] = [mkKrs("N1", "MK1", "A"), mkKrs("N2", "MK2", "B"), mkKrs("N3", "MK3", "C")];

    // maxBacktracks = 0 triggers the overconstrained guard immediately.
    const result = runOrbitSolver(courses, rooms, krs, blackoutMask, 99, 0);

    expect(result.unassigned.length).toBeGreaterThan(0);
    expect(result.isOptimal).toBe(false);
    expect(() => validateOutput(result)).not.toThrow();
    expect(result.assigned.length + result.unassigned.length).toBe(3);
  });

  it("sibling different day: 4 SKS course => two sessions on different days", () => {
    const courses: Course[] = [mkCourse("MK1", 4, "D1", false, ["N1"])];
    const rooms: Room[] = [mkRoom("R1", "TEORI", 10)];
    const krs: KRS[] = [mkKrs("N1", "MK1", "A")];

    const result = runOrbitSolver(courses, rooms, krs, blackoutMask, 5);

    expect(result.unassigned).toHaveLength(0);
    expect(result.isOptimal).toBe(true);
    expect(result.assigned).toHaveLength(2);
    // Only one course exists, so every assignment is a sibling of MK1.
    expect(result.assigned[0]?.day).not.toBe(result.assigned[1]?.day);
    validateOutput(result);
  });
});
