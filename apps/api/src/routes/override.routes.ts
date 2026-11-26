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

// sessionId is "${kode_mk}|${nama_kelas}#p${partIndex}"
// (domain/invariants/sks-splitter.ts). Small intentional duplication from
// reschedule.service.ts/swap.service.ts so override route does not depend
// on unexported helpers.
// ponytail: export from one util module if other routes need same logic.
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

// Build occupancy mask from schedule_slots linked to master_schedules with
// PUBLISHED status. Slot ids in excludeSlotIds are skipped so moving the
// ticket's own slot does not self-clash.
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

    // Room reservation includes 15-minute buffer.
    const roomKey = s.roomId ?? "";
    room.set(roomKey, (room.get(roomKey) ?? 0n) | roomMask);

    // Lecturer / NIM occupancy derived from session -> course (no buffer).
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
  // SWAP: Class A moved to slot B's time+room.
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

      // Load ticket + target slot geometry (guard clause: no ticket/slot => 409).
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

      // Day from targetDate (UTC): 0=Mon .. 4=Fri; out-of-range rejected.
      const dayIndex = targetDate.getUTCDay() - 1;
      if (dayIndex < 0 || dayIndex > 4) {
        set.status = 409;
        return { ok: false, error: "Target date outside Monday-Friday" };
      }

      const startTick = Math.trunc(targetStartMinute / 5);
      const durationTicks = Math.trunc(originalSlot.durationMinutes / 5);
      if (startTick < 0 || durationTicks <= 0 || startTick + durationTicks > TICKS_PER_DAY) {
        set.status = 409;
        return { ok: false, error: "Invalid target time" };
      }

      const targetSessionMask = createTimeMask(dayIndex, startTick, durationTicks);
      const targetRoomMask = createRoomReservationMask(dayIndex, startTick, durationTicks);

      // Occupancy from PUBLISHED schedule, except this ticket's original slot.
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

      // 2. Target room is occupied (including the 15-minute buffer).
      if (((ctx.room.get(targetRoomId) ?? 0n) & targetRoomMask) !== 0n) {
        set.status = 409;
        return { ok: false, error: "Target room is already occupied at that time" };
      }

      // 3. Target room capacity vs class size.
      const targetRoom = ctx.roomById.get(targetRoomId);
      if (!targetRoom || (targetRoom.kapasitas ?? 0) < enrolledNIMs.length) {
        set.status = 409;
        return { ok: false, error: "Target room capacity insufficient for the class" };
      }

      // 4. Lecturer free at target time.
      if (lecturerId !== "" && ((ctx.lecturer.get(lecturerId) ?? 0n) & targetSessionMask) !== 0n) {
        set.status = 409;
        return { ok: false, error: "Lecturer is already occupied at target time" };
      }

      // 5. Every enrolled NIM free from KRS clash at target time.
      for (const nim of enrolledNIMs) {
        if (((ctx.student.get(nim) ?? 0n) & targetSessionMask) !== 0n) {
          set.status = 409;
          return { ok: false, error: `NIM ${nim} has a schedule clash at target time` };
        }
      }

      // Hard constraints passed: optimistic-lock update + audit + publish.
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
