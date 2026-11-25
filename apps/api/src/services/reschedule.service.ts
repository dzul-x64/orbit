// @impl:FR-SCHED-07
import { db } from "../db/index.ts";
import { krsEntries } from "../db/schema/krs.ts";
import { courses, rooms } from "../db/schema/master.ts";
import { scheduleSlots } from "../db/schema/schedules.ts";
import { buildBlackoutMask } from "../domain/invariants/blackout.ts";
import {
  createRoomReservationMask,
  createTimeMask,
  TICKS_PER_DAY,
  type WeekBitmask,
} from "../domain/solver/bitmask.ts";
import { isLocked } from "./soft-lock.service.ts";

export type SlotRecommendation = {
  day: number;
  startTick: number;
  roomId: string;
};

type OccupancyMaps = {
  room: Map<string, WeekBitmask>;
  lecturer: Map<string, WeekBitmask>;
  student: Map<string, WeekBitmask>;
};

// schedule_slots.sessionId has the shape "${kode_mk}|${nama_kelas}#p${partIndex}"
// (see domain/invariants/sks-splitter.ts). Decode the course id so we can attribute
// each published slot to its lecturer and enrolled NIMs. MVP placeholder assumption.
function courseIdFromSessionId(sessionId: string): string | null {
  const idx = sessionId.lastIndexOf("#p");
  if (idx === -1) {
    return null;
  }
  return sessionId.slice(0, idx);
}

async function buildOccupancyMaps(): Promise<OccupancyMaps> {
  const roomOccupancy = new Map<string, WeekBitmask>();
  const lecturerOccupancy = new Map<string, WeekBitmask>();
  const studentOccupancy = new Map<string, WeekBitmask>();

  const [slotRows, courseRows, krsRows] = await Promise.all([
    db.select().from(scheduleSlots),
    db.select().from(courses),
    db
      .select({
        nim: krsEntries.nim,
        kode_mk: krsEntries.kode_mk,
        nama_kelas: krsEntries.nama_kelas,
      })
      .from(krsEntries),
  ]);

  const courseById = new Map<string, (typeof courseRows)[number]>();
  for (const c of courseRows) {
    courseById.set(`${c.kode_mk}|${c.nama_kelas}`, c);
  }

  const nimByCourse = new Map<string, string[]>();
  for (const k of krsRows) {
    const key = `${k.kode_mk}|${k.nama_kelas}`;
    const bucket = nimByCourse.get(key);
    if (!bucket) {
      nimByCourse.set(key, [k.nim]);
      continue;
    }
    bucket.push(k.nim);
  }

  for (const s of slotRows) {
    const startTick = Math.trunc(s.startMinute / 5);
    const durationTicks = Math.trunc(s.durationMinutes / 5);
    if (startTick < 0 || durationTicks <= 0) {
      continue;
    }
    if (s.dayOfWeek < 0 || s.dayOfWeek > 4) {
      continue;
    }

    const sessionMask = createTimeMask(s.dayOfWeek, startTick, durationTicks);
    const roomMask = createRoomReservationMask(s.dayOfWeek, startTick, durationTicks);

    // Room reservation includes the 15-minute buffer.
    const roomKey = s.roomId ?? "";
    const curRoom = roomOccupancy.get(roomKey) ?? 0n;
    roomOccupancy.set(roomKey, curRoom | roomMask);

    // Lecturer / student occupancy derived from session -> course (no buffer).
    const courseId = courseIdFromSessionId(s.sessionId);
    if (courseId === null) {
      continue;
    }
    const course = courseById.get(courseId);
    if (!course) {
      continue;
    }

    const lecturerId = course.nip_dosen ?? "";
    if (lecturerId) {
      const cur = lecturerOccupancy.get(lecturerId) ?? 0n;
      lecturerOccupancy.set(lecturerId, cur | sessionMask);
    }

    const nims = nimByCourse.get(courseId);
    if (nims) {
      for (const nim of nims) {
        const cur = studentOccupancy.get(nim) ?? 0n;
        studentOccupancy.set(nim, cur | sessionMask);
      }
    }
  }

  return { room: roomOccupancy, lecturer: lecturerOccupancy, student: studentOccupancy };
}

/**
 * Recommend clash-free slots for a class in a given week.
 *
 * Scans days 0-4 x start ticks x rooms of matching type with enough capacity.
 * A candidate is rejected if it clashes with the blackout mask, room occupancy
 * (with buffer), lecturer occupancy, any enrolled student's occupancy, or is
 * currently SOFT_LOCKed.
 *
 * For MVP the weekly occupancy pattern is identical for every week, so `week`
 * only validates input range.
 */
export async function recommendSlots(
  classId: string,
  week: number,
  durationTicks: number,
): Promise<SlotRecommendation[]> {
  if (!Number.isFinite(week) || week < 0) {
    return [];
  }
  if (!Number.isFinite(durationTicks) || durationTicks <= 0 || durationTicks > TICKS_PER_DAY) {
    return [];
  }

  const courseRows = await db.select().from(courses);
  const course = courseRows.find((c) => `${c.kode_mk}|${c.nama_kelas}` === classId);
  if (!course) {
    return [];
  }

  const lecturerId = course.nip_dosen ?? "";
  const tipe = (course.tipe_mk ?? "TEORI") as "TEORI" | "LAB";

  const krsRows = await db
    .select({ nim: krsEntries.nim, kode_mk: krsEntries.kode_mk, nama_kelas: krsEntries.nama_kelas })
    .from(krsEntries);
  const enrolledNIMs = krsRows
    .filter((k) => `${k.kode_mk}|${k.nama_kelas}` === classId)
    .map((k) => k.nim);

  const roomRows = await db.select().from(rooms);
  const candidateRooms = roomRows.filter(
    (r) => (r.tipe_ruang ?? "TEORI") === tipe && (r.kapasitas ?? 0) >= enrolledNIMs.length,
  );

  const occupancy = await buildOccupancyMaps();
  const blackoutMask = buildBlackoutMask();
  const lecturerMask = occupancy.lecturer.get(lecturerId) ?? 0n;

  const results: SlotRecommendation[] = [];
  for (let day = 0; day < 5; day++) {
    const maxStart = TICKS_PER_DAY - durationTicks;
    for (let startTick = 0; startTick <= maxStart; startTick++) {
      const sessionMask = createTimeMask(day, startTick, durationTicks);
      const roomMask = createRoomReservationMask(day, startTick, durationTicks);

      if ((sessionMask & blackoutMask) !== 0n) {
        continue;
      }

      for (const room of candidateRooms) {
        const roomId = room.kode_ruang ?? "";
        if ((occupancy.room.get(roomId) ?? 0n) & roomMask) {
          continue;
        }
        if ((lecturerMask & sessionMask) !== 0n) {
          continue;
        }

        let studentClash = false;
        for (const nim of enrolledNIMs) {
          if ((occupancy.student.get(nim) ?? 0n) & sessionMask) {
            studentClash = true;
            break;
          }
        }
        if (studentClash) {
          continue;
        }
        if (await isLocked(roomId, day, startTick)) {
          continue;
        }

        results.push({ day, startTick, roomId });
      }
    }
  }

  return results;
}
