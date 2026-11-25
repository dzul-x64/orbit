// Memory benchmark for ORBIT solver (NFR-05: heap <= 512 MB for 300 classes).

import { buildBlackoutMask } from "../apps/api/src/domain/invariants/blackout.ts";
import { runOrbitSolver } from "../apps/api/src/domain/solver/csp-solver.ts";

function makeData(n: number) {
  const rooms = Array.from({ length: 10 }, (_, i) => ({
    id: `R${i}`,
    type: (i % 2 === 0 ? "TEORI" : "LAB") as "TEORI" | "LAB",
    capacity: 60,
  }));
  const courses = Array.from({ length: n }, (_, i) => ({
    id: `C${i}`,
    sks: 1,
    isLab: false,
    lecturerId: `L${i % 150}`,
    enrolledNIMs: [`N${i}`],
  }));
  const krs = courses.map((c) => ({ nim: c.enrolledNIMs[0]!, courseId: c.id, className: "RA" }));
  return { rooms, courses, krs };
}

const { rooms, courses, krs } = makeData(300);
const blackoutMask = buildBlackoutMask();

const before = process.memoryUsage().heapUsed;
const result = runOrbitSolver(courses, rooms, krs, blackoutMask, 20261018, 50000);
const after = process.memoryUsage().heapUsed;
const usedMB = (after - before) / 1024 / 1024;

console.log(
  JSON.stringify(
    {
      classes: courses.length,
      assigned: result.assigned.length,
      unassigned: result.unassigned.length,
      isOptimal: result.isOptimal,
      heapDeltaMB: usedMB.toFixed(2),
      heapTotalMB: (after / 1024 / 1024).toFixed(2),
    },
    null,
    2,
  ),
);

if (after / 1024 / 1024 > 512) {
  console.error("FAIL: heap exceeds 512 MB");
  process.exit(1);
}
console.log("OK: heap within 512 MB budget");
