import { eq } from "drizzle-orm";
import { db } from "../db/index.ts";
import { krsEntries } from "../db/schema/krs.ts";
import { courses, rooms } from "../db/schema/master.ts";
import { masterSchedules, scheduleSlots } from "../db/schema/schedules.ts";
import { buildBlackoutMask } from "../domain/invariants/blackout.ts";
import type { Session } from "../domain/invariants/sks-splitter.ts";
import {
  type Assignment,
  type KRS,
  type Room,
  runOrbitSolver,
  type Course as SolverCourse,
} from "../domain/solver/csp-solver.ts";

export async function generateSchedule(
  scheduleId: string,
  seed: number,
): Promise<{ assigned: Assignment[]; unassigned: Session[]; isOptimal: boolean }> {
  // 1. Muat ruangan dari tabel rooms.
  const roomRows = await db.select().from(rooms);
  const solverRooms: Room[] = roomRows.map((r) => ({
    id: r.kode_ruang ?? "",
    type: (r.tipe_ruang ?? "TEORI") as "TEORI" | "LAB",
    capacity: r.kapasitas ?? 0,
  }));

  // 2. Muat matakuliah_kelas + NIM terdaftar (join dengan krs_entries).
  const courseRows = await db.select().from(courses);
  const krsRows = await db
    .select({
      nim: krsEntries.nim,
      kode_mk: krsEntries.kode_mk,
      nama_kelas: krsEntries.nama_kelas,
    })
    .from(krsEntries);

  const nimByClass = new Map<string, string[]>();
  for (const k of krsRows) {
    const key = `${k.kode_mk}|${k.nama_kelas}`;
    const bucket = nimByClass.get(key);
    if (!bucket) {
      nimByClass.set(key, [k.nim]);
      continue;
    }
    bucket.push(k.nim);
  }

  const solverCourses: SolverCourse[] = courseRows.map((c) => {
    const classId = `${c.kode_mk}|${c.nama_kelas}`;
    return {
      id: classId,
      sks: c.sks ?? 0,
      isLab: c.tipe_mk === "LAB",
      lecturerId: c.nip_dosen ?? "",
      enrolledNIMs: nimByClass.get(classId) ?? [],
    };
  });

  // 3. Entri KRS.
  const solverKrs: KRS[] = krsRows.map((k) => ({
    nim: k.nim,
    courseId: `${k.kode_mk}|${k.nama_kelas}`,
    className: k.nama_kelas,
  }));

  // 4. Masker blackout (base only; belum ada tabel blackout di schema).
  const blackoutMask = buildBlackoutMask();

  // 5. Jalankan ORBIT solver.
  const result = runOrbitSolver(solverCourses, solverRooms, solverKrs, blackoutMask, seed);

  // 6. Persist setiap assignment sebagai baris schedule_slots.
  //    tick = 5 menit => startMinute = startTick * 5, durationMinutes = durationTicks * 5.
  const slotRows = result.assigned.map((a) => ({
    scheduleId,
    sessionId: a.sessionId,
    roomId: a.roomId,
    dayOfWeek: a.day,
    startMinute: a.startTick * 5,
    durationMinutes: a.durationTicks * 5,
  }));

  // 7. Tandai jadwal siap draft + simpan seed (secara atomic).
  await db.transaction(async (tx) => {
    if (slotRows.length > 0) {
      await tx.insert(scheduleSlots).values(slotRows);
    }
    await tx
      .update(masterSchedules)
      .set({ status: "DRAFT_READY", randomSeed: seed })
      .where(eq(masterSchedules.id, scheduleId));
  });

  return {
    assigned: result.assigned,
    unassigned: result.unassigned,
    isOptimal: result.isOptimal,
  };
}
