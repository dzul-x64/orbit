// @impl:FR-SCHED-08
import { eq } from "drizzle-orm";
import { db } from "../db/index.ts";
import { krsEntries } from "../db/schema/krs.ts";
import { courses, rooms } from "../db/schema/master.ts";
import { masterSchedules, scheduleSlots } from "../db/schema/schedules.ts";
import { swapTickets } from "../db/schema/tickets.ts";
import { createTimeMask, type WeekBitmask } from "../domain/solver/bitmask.ts";
import { lockSlot, unlockSlot } from "./soft-lock.service.ts";

export interface SwapRequestParams {
  slotAId: string;
  slotBId: string;
  lecturerAId: string;
  lecturerBId: string;
  type: "INCIDENTAL" | "PERMANENT";
  durationTicksA: number;
  durationTicksB: number;
  targetDate: Date;
}

export interface SwapResult {
  ok: boolean;
  ticketId?: string;
  status?: string;
  error?: string;
}

/**
 * Propose direct schedule swap (Direct Swap) with Mutual Consent.
 * Hard requirement: identical session duration. (FR-SCHED-08)
 */
export async function requestSwap(params: SwapRequestParams): Promise<SwapResult> {
  // 1. SKS duration must be identical.
  if (params.durationTicksA !== params.durationTicksB) {
    return { ok: false, error: "Duration mismatch: sessions must have identical duration" };
  }

  // 2. Load both slots to swap.
  const [slotA] = await db.select().from(scheduleSlots).where(eq(scheduleSlots.id, params.slotAId));
  const [slotB] = await db.select().from(scheduleSlots).where(eq(scheduleSlots.id, params.slotBId));

  if (!slotA || !slotB) {
    return { ok: false, error: "Slot not found" };
  }

  // 3. Build occupancy map per NIM/lecturer from all schedule_slots linked to
  //    PUBLISHED master_schedules (cross-KRS).
  const ctx = await buildSwapContext();
  const durationTicks = Math.trunc(slotA.durationMinutes / 5);

  // Decode sessionId "${kode_mk}|${nama_kelas}#p${partIndex}" -> class id.
  const classACourseId = courseIdFromSessionId(slotA.sessionId);
  const classBCourseId = courseIdFromSessionId(slotB.sessionId);
  const courseA = classACourseId === null ? undefined : ctx.courseById.get(classACourseId);
  const courseB = classBCourseId === null ? undefined : ctx.courseById.get(classBCourseId);
  const classANIMs = classACourseId === null ? [] : (ctx.nimByCourse.get(classACourseId) ?? []);
  const classBNIMs = classBCourseId === null ? [] : (ctx.nimByCourse.get(classBCourseId) ?? []);
  const lecturerA = courseA?.nip_dosen ?? "";
  const lecturerB = courseB?.nip_dosen ?? "";

  // Mask each class's session at its original time. Both classes move
  // simultaneously, so each class's own session is removed from occupancy when
  // checking for conflicts at target time (avoid false-positives for NIM/lecturer
  // studying/teaching both classes).
  const classASessionMask = createTimeMask(
    slotA.dayOfWeek,
    Math.trunc(Math.trunc(slotA.startMinute / 5)),
    durationTicks,
  );
  const classBSessionMask = createTimeMask(
    slotB.dayOfWeek,
    Math.trunc(Math.trunc(slotB.startMinute / 5)),
    durationTicks,
  );
  const excludeMask = classASessionMask | classBSessionMask;
  const targetMaskA = classBSessionMask; // Class A moved to Class B time
  const targetMaskB = classASessionMask; // Class B moved to Class A time

  // 4. Class A -> Class B time.
  // 4a. Room B capacity >= Class A size.
  const roomB = ctx.roomById.get(slotB.roomId);
  if (!roomB || (roomB.kapasitas ?? 0) < classANIMs.length) {
    return {
      ok: false,
      error: `Room B capacity (${roomB?.kapasitas ?? 0}) insufficient for Class A (${classANIMs.length} students)`,
    };
  }
  // 4b. Every Class A NIM free of conflicts at Class B time.
  for (const nim of classANIMs) {
    if ((ctx.student.get(nim) ?? 0n) & ~excludeMask & targetMaskA) {
      return { ok: false, error: `NIM ${nim} (Class A) has KRS conflict at Class B time slot` };
    }
  }
  // 4c. Lecturer A free at Class B time.
  if (lecturerA && (ctx.lecturer.get(lecturerA) ?? 0n) & ~excludeMask & targetMaskA) {
    return {
      ok: false,
      error: `Lecturer A (${lecturerA}) has schedule conflict at Class B time slot`,
    };
  }

  // 5. Mirror: Class B -> Class A time.
  const roomA = ctx.roomById.get(slotA.roomId);
  if (!roomA || (roomA.kapasitas ?? 0) < classBNIMs.length) {
    return {
      ok: false,
      error: `Room A capacity (${roomA?.kapasitas ?? 0}) insufficient for Class B (${classBNIMs.length} students)`,
    };
  }
  for (const nim of classBNIMs) {
    if ((ctx.student.get(nim) ?? 0n) & ~excludeMask & targetMaskB) {
      return { ok: false, error: `NIM ${nim} (Class B) has KRS conflict at Class A time slot` };
    }
  }
  if (lecturerB && (ctx.lecturer.get(lecturerB) ?? 0n) & ~excludeMask & targetMaskB) {
    return {
      ok: false,
      error: `Lecturer B (${lecturerB}) has schedule conflict at Class A time slot`,
    };
  }

  // 6. SOFT_LOCK both slots (only after cross-KRS validation passes).
  await lockSlot(slotA.roomId, slotA.dayOfWeek, Math.trunc(slotA.startMinute / 5), "");
  await lockSlot(slotB.roomId, slotB.dayOfWeek, Math.trunc(slotB.startMinute / 5), "");

  // 7. Create swap ticket.
  const [inserted] = await db
    .insert(swapTickets)
    .values({
      slotAId: params.slotAId,
      slotBId: params.slotBId,
      lecturerAId: params.lecturerAId,
      lecturerBId: params.lecturerBId,
      type: params.type,
      targetDate: params.targetDate,
      status: "WAITING_PEER_CONSENT",
    })
    .$returningId();

  if (!inserted) {
    await unlockSlot(slotA.roomId, slotA.dayOfWeek, Math.trunc(slotA.startMinute / 5));
    await unlockSlot(slotB.roomId, slotB.dayOfWeek, Math.trunc(slotB.startMinute / 5));
    return { ok: false, error: "Failed to create swap ticket" };
  }

  return { ok: true, ticketId: inserted.id, status: "WAITING_PEER_CONSENT" };
}

/**
 * Get course id (without part index) from sessionId.
 * sessionId format: "${kode_mk}|${nama_kelas}#p${partIndex}".
 */
function courseIdFromSessionId(sessionId: string): string | null {
  const idx = sessionId.lastIndexOf("#p");
  if (idx === -1) {
    return null;
  }
  return sessionId.slice(0, idx);
}

/**
 * Release soft-lock on both ticket slots if present. Each slot is unlocked
 * independently (one missing does not prevent the other from being unlocked).
 */
async function unlockTicketSlots(ticket: { slotAId: string; slotBId: string }) {
  const [slotA] = await db.select().from(scheduleSlots).where(eq(scheduleSlots.id, ticket.slotAId));
  const [slotB] = await db.select().from(scheduleSlots).where(eq(scheduleSlots.id, ticket.slotBId));
  if (slotA) {
    await unlockSlot(slotA.roomId, slotA.dayOfWeek, Math.trunc(slotA.startMinute / 5));
  }
  if (slotB) {
    await unlockSlot(slotB.roomId, slotB.dayOfWeek, Math.trunc(slotB.startMinute / 5));
  }
}

/**
 * Build occupancy map per NIM and per lecturer from all schedule_slots linked
 * to PUBLISHED master_schedules.
 *
 * Same logic as buildOccupancyMaps in reschedule.service.ts (not exported, so
 * reimplemented here), filtered only to published schedules. Also returns the
 * course/NIM/room indexes needed for swap validation.
 */
async function buildSwapContext() {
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
  const publishedSlots = slotRows.filter((s) => publishedScheduleIds.has(s.scheduleId));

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

  const student = new Map<string, WeekBitmask>();
  const lecturer = new Map<string, WeekBitmask>();

  for (const s of publishedSlots) {
    const startTick = Math.trunc(s.startMinute / 5);
    const durationTicks = Math.trunc(s.durationMinutes / 5);
    if (startTick < 0 || durationTicks <= 0) {
      continue;
    }
    if (s.dayOfWeek < 0 || s.dayOfWeek > 4) {
      continue;
    }

    const sessionMask = createTimeMask(s.dayOfWeek, startTick, durationTicks);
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
      const cur = lecturer.get(lecturerId) ?? 0n;
      lecturer.set(lecturerId, cur | sessionMask);
    }

    const nims = nimByCourse.get(courseId);
    if (nims) {
      for (const nim of nims) {
        const cur = student.get(nim) ?? 0n;
        student.set(nim, cur | sessionMask);
      }
    }
  }

  return { student, lecturer, courseById, nimByCourse, roomById };
}

/**
 * Reciprocal consent from partner lecturer (Lecturer B).
 */
export async function peerConsent(ticketId: string, consent: boolean): Promise<SwapResult> {
  const [ticket] = await db.select().from(swapTickets).where(eq(swapTickets.id, ticketId));

  if (!ticket) {
    return { ok: false, error: "Ticket not found" };
  }

  if (!consent) {
    await db
      .update(swapTickets)
      .set({ status: "REJECTED_BY_PEER" })
      .where(eq(swapTickets.id, ticketId));

    await unlockTicketSlots(ticket);

    return { ok: true, ticketId, status: "REJECTED_BY_PEER" };
  }

  await db
    .update(swapTickets)
    .set({ status: "WAITING_KAPRODI_APPROVAL" })
    .where(eq(swapTickets.id, ticketId));

  return { ok: true, ticketId, status: "WAITING_KAPRODI_APPROVAL" };
}

/**
 * Final approval from the Head of Study Program.
 */
export async function kaprodiApprove(ticketId: string, approve: boolean): Promise<SwapResult> {
  const [ticket] = await db.select().from(swapTickets).where(eq(swapTickets.id, ticketId));

  if (!ticket) {
    return { ok: false, error: "Ticket not found" };
  }

  if (!approve) {
    await db
      .update(swapTickets)
      .set({ status: "REJECTED_BY_KAPRODI" })
      .where(eq(swapTickets.id, ticketId));

    await unlockTicketSlots(ticket);

    return { ok: true, ticketId, status: "REJECTED_BY_KAPRODI" };
  }

  // APPROVED: release soft lock (permanent swap applied by another service).
  await db.update(swapTickets).set({ status: "APPROVED" }).where(eq(swapTickets.id, ticketId));

  const [slotA] = await db.select().from(scheduleSlots).where(eq(scheduleSlots.id, ticket.slotAId));
  const [slotB] = await db.select().from(scheduleSlots).where(eq(scheduleSlots.id, ticket.slotBId));
  if (slotA) {
    await unlockSlot(slotA.roomId, slotA.dayOfWeek, Math.trunc(slotA.startMinute / 5));
  }
  if (slotB) {
    await unlockSlot(slotB.roomId, slotB.dayOfWeek, Math.trunc(slotB.startMinute / 5));
  }

  return { ok: true, ticketId, status: "APPROVED" };
}
