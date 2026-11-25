// @impl:FR-SCHED-10
import { and, eq } from "drizzle-orm";
import { Elysia, t } from "elysia";
import { db } from "../db/index.ts";
import { auditLogs } from "../db/schema/audit.ts";
import { krsEntries } from "../db/schema/krs.ts";
import { courses, rooms } from "../db/schema/master.ts";
import { masterSchedules, scheduleSlots } from "../db/schema/schedules.ts";
import { rescheduleTickets, swapTickets } from "../db/schema/tickets.ts";
import { buildBlackoutMask } from "../domain/invariants/blackout.ts";
import {
  createRoomReservationMask,
  createTimeMask,
  TICKS_PER_DAY,
  type WeekBitmask,
} from "../domain/solver/bitmask.ts";
import { authMacro } from "./auth.macro.ts";
import { publish } from "./events-bus.ts";

type TicketKind = "RESCHEDULE" | "SWAP";
type TicketTable = typeof rescheduleTickets | typeof swapTickets;

// Optimistic-lock update: only touches the row when id and current version match.
// Returns affected row count (0 => version mismatch or ticket missing).
async function updateTicketStatus(
  table: TicketTable,
  ticketId: string,
  version: number,
  status: string,
): Promise<number> {
  const [header] = await db
    .update(table)
    .set({ status, version: version + 1 })
    .where(and(eq(table.id, ticketId), eq(table.version, version)));
  return header.affectedRows ?? 0;
}

function resolveTable(kind: TicketKind): TicketTable {
  return kind === "RESCHEDULE" ? rescheduleTickets : swapTickets;
}

// sessionId berbentuk "${kode_mk}|${nama_kelas}#p${partIndex}"
// (domain/invariants/sks-splitter.ts). Duplikasi sengaja kecil dari
// reschedule.service.ts/swap.service.ts agar rute override tidak bergantung
// pada helper yang tidak diekspor.
// ponytail: diekspor dari satu modul util jika rute lain perlu logika sama.
function courseIdFromSessionId(sessionId: string): string | null {
  const idx = sessionId.lastIndexOf("#p");
  if (idx === -1) {
    return null;
  }
  return sessionId.slice(0, idx);
}

type OccupancyMaps = {
  room: Map<string, WeekBitmask>;
  lecturer: Map<string, WeekBitmask>;
  student: Map<string, WeekBitmask>;
};

type PublishedContext = OccupancyMaps & {
  courseById: Map<string, (typeof courses)["$inferSelect"]>;
  nimByCourse: Map<string, string[]>;
  roomById: Map<string, (typeof rooms)["$inferSelect"]>;
};

// Bangun occupancy mask dari schedule_slots yang terhubung dengan
// master_schedules berstatus PUBLISHED. Slot yang ada di excludeSlotIds
// diabaikan sehingga memindahkan slot tiket itu sendiri tidak self-clash.
async function buildPublishedContext(excludeSlotIds: Set<string>): Promise<PublishedContext> {
  const [masterRows, slotRows, roomRows, courseRows, krsRows] = await Promise.all([
    db.select().from(masterSchedules),
    db.select().from(scheduleSlots),
    db.select().from(rooms),
    db.select().from(courses),
    db
      .select({
        nim: krsEntries.nim,
        kode_mk: krsEntries.kode_mk,
        nama_kelas: krsEntries.nama_kelas,
      })
      .from(krsEntries),
  ]);

  const publishedScheduleIds = new Set(
    masterRows.filter((m) => m.status === "PUBLISHED").map((m) => m.id),
  );

  const courseById = new Map<string, (typeof courseRows)[number]>();
  for (const c of courseRows) {
    courseById.set(`${c.kode_mk}|${c.nama_kelas}`, c);
  }

  const nimByCourse = new Map<string, string[]>();
  for (const k of krsRows) {
    const key = `${k.kode_mk}|${k.nama_kelas}`;
    const bucket = nimByCourse.get(key) ?? [];
    bucket.push(k.nim);
    nimByCourse.set(key, bucket);
  }

  const roomById = new Map<string, (typeof roomRows)[number]>();
  for (const r of roomRows) {
    const kode = r.kode_ruang;
    if (kode) {
      roomById.set(kode, r);
    }
  }

  const room: OccupancyMaps["room"] = new Map();
  const lecturer: OccupancyMaps["lecturer"] = new Map();
  const student: OccupancyMaps["student"] = new Map();

  for (const s of slotRows) {
    if (!publishedScheduleIds.has(s.scheduleId)) {
      continue;
    }
    if (excludeSlotIds.has(s.id)) {
      continue;
    }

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

    // Room reservation mencakup buffer 15 menit.
    const roomKey = s.roomId ?? "";
    room.set(roomKey, (room.get(roomKey) ?? 0n) | roomMask);

    // Lecturer / NIM occupancy derived from session -> course (tanpa buffer).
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
      lecturer.set(lecturerId, (lecturer.get(lecturerId) ?? 0n) | sessionMask);
    }

    const nims = nimByCourse.get(courseId);
    if (nims) {
      for (const nim of nims) {
        student.set(nim, (student.get(nim) ?? 0n) | sessionMask);
      }
    }
  }

  return { room, lecturer, student, courseById, nimByCourse, roomById };
}

type TargetGeometry = {
  targetRoomId: string;
  targetStartMinute: number;
  targetDate: Date;
  originalSlotId: string;
  excludeSlotIds: Set<string>;
};

type TargetErr = { kind: "err"; status: number; error: string };
type TargetOk = { kind: "ok"; geo: TargetGeometry };
type TargetResult = TargetOk | TargetErr;

async function loadRescheduleTarget(ticketId: string): Promise<TargetResult> {
  const [t] = await db.select().from(rescheduleTickets).where(eq(rescheduleTickets.id, ticketId));
  if (!t) {
    return { kind: "err", status: 409, error: "Ticket not found" };
  }
  return {
    kind: "ok",
    geo: {
      targetRoomId: t.targetRoomId,
      targetStartMinute: t.targetStartMinute,
      targetDate: t.targetDate,
      originalSlotId: t.slotId,
      excludeSlotIds: new Set([t.slotId]),
    },
  };
}

async function loadSwapTarget(ticketId: string): Promise<TargetResult> {
  const [t] = await db.select().from(swapTickets).where(eq(swapTickets.id, ticketId));
  if (!t) {
    return { kind: "err", status: 409, error: "Ticket not found" };
  }
  // SWAP: Kelas A dipindahkan ke waktu+ruang slot B.
  const [slotB] = await db.select().from(scheduleSlots).where(eq(scheduleSlots.id, t.slotBId));
  if (!slotB) {
    return { kind: "err", status: 409, error: "Target slot not found" };
  }
  return {
    kind: "ok",
    geo: {
      targetRoomId: slotB.roomId,
      targetStartMinute: slotB.startMinute,
      targetDate: t.targetDate,
      originalSlotId: t.slotAId,
      excludeSlotIds: new Set([t.slotAId, t.slotBId]),
    },
  };
}

export function createOverrideRoutes() {
  const app = new Elysia({ prefix: "/api/override" });

  authMacro(app, { roles: ["BAAK"] }).post(
    "/force-approve",
    async ({ body, set }) => {
      if (body.type !== "RESCHEDULE" && body.type !== "SWAP") {
        set.status = 400;
        return { ok: false, error: "Invalid type: expected RESCHEDULE or SWAP" };
      }

      const table = resolveTable(body.type as TicketKind);

      // Muat tiket + geometri slot target (guard clause: tidak ada tiket/slot => 409).
      const result = await (body.type === "RESCHEDULE"
        ? loadRescheduleTarget(body.ticketId)
        : loadSwapTarget(body.ticketId));
      if (result.kind === "err") {
        set.status = result.status;
        return { ok: false, error: result.error };
      }
      const { targetRoomId, targetStartMinute, targetDate, originalSlotId, excludeSlotIds } =
        result.geo;

      const [originalSlot] = await db
        .select()
        .from(scheduleSlots)
        .where(eq(scheduleSlots.id, originalSlotId));
      if (!originalSlot) {
        set.status = 409;
        return { ok: false, error: "Original slot not found" };
      }

      // Hari dari targetDate (UTC): 0=Senin .. 4=Jumat; di luar range ditolak.
      const dayIndex = targetDate.getUTCDay() - 1;
      if (dayIndex < 0 || dayIndex > 4) {
        set.status = 409;
        return { ok: false, error: "Target date outside Senin-Jumat" };
      }

      const startTick = Math.trunc(targetStartMinute / 5);
      const durationTicks = Math.trunc(originalSlot.durationMinutes / 5);
      if (startTick < 0 || durationTicks <= 0 || startTick + durationTicks > TICKS_PER_DAY) {
        set.status = 409;
        return { ok: false, error: "Invalid target time" };
      }

      const targetSessionMask = createTimeMask(dayIndex, startTick, durationTicks);
      const targetRoomMask = createRoomReservationMask(dayIndex, startTick, durationTicks);

      // Occupancy dari jadwal PUBLISHED, kecuali slot asli tiket ini.
      const ctx = await buildPublishedContext(excludeSlotIds);

      const courseId = courseIdFromSessionId(originalSlot.sessionId);
      const course = courseId === null ? undefined : ctx.courseById.get(courseId);
      const lecturerId = course?.nip_dosen ?? "";
      const enrolledNIMs = courseId === null ? [] : (ctx.nimByCourse.get(courseId) ?? []);

      // 1. Blackout window.
      if ((targetSessionMask & buildBlackoutMask()) !== 0n) {
        set.status = 409;
        return { ok: false, error: "Target slot falls in a blackout window" };
      }

      // 2. Ruang target sudah terisi (termasuk buffer 15 menit).
      if (((ctx.room.get(targetRoomId) ?? 0n) & targetRoomMask) !== 0n) {
        set.status = 409;
        return { ok: false, error: "Target room is already occupied at that time" };
      }

      // 3. Kapasitas ruang target vs ukuran kelas.
      const targetRoom = ctx.roomById.get(targetRoomId);
      if (!targetRoom || (targetRoom.kapasitas ?? 0) < enrolledNIMs.length) {
        set.status = 409;
        return { ok: false, error: "Target room capacity insufficient for the class" };
      }

      // 4. Dosen pengampu bebas di waktu target.
      if (lecturerId !== "" && ((ctx.lecturer.get(lecturerId) ?? 0n) & targetSessionMask) !== 0n) {
        set.status = 409;
        return { ok: false, error: "Lecturer is already occupied at target time" };
      }

      // 5. Setiap NIM terdaftar bebas dari bentrok KRS di waktu target.
      for (const nim of enrolledNIMs) {
        if (((ctx.student.get(nim) ?? 0n) & targetSessionMask) !== 0n) {
          set.status = 409;
          return { ok: false, error: `NIM ${nim} has a schedule clash at target time` };
        }
      }

      // Hard constraint lolos: optimistic-lock update + audit + publish.
      const affected = await updateTicketStatus(
        table,
        body.ticketId,
        body.version,
        "OVERRIDE_APPROVED",
      );
      if (affected === 0) {
        set.status = 409;
        return { ok: false, error: "Version mismatch or ticket not found" };
      }

      await db.insert(auditLogs).values({
        ticketId: body.ticketId,
        ticketType: body.type,
        action: "EMERGENCY_OVERRIDE",
        reason: body.reason,
      });

      set.status = 200;
      await publish("override:approved", {
        ticketId: body.ticketId,
        type: body.type,
        status: "OVERRIDE_APPROVED",
      });
      return {
        ok: true,
        ticketId: body.ticketId,
        type: body.type,
        status: "OVERRIDE_APPROVED",
        version: body.version + 1,
      };
    },
    {
      body: t.Object({
        ticketId: t.String(),
        type: t.String(),
        reason: t.String({ minLength: 15 }),
        version: t.Number(),
      }),
    },
  );

  return app;
}

export const overrideRoutes = createOverrideRoutes();
