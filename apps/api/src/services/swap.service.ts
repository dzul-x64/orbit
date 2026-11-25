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
 * Ajukan pertukaran jadwal langsung (Direct Swap) dengan Mutual Consent.
 * Syarat mutlak: durasi sesi identik. (FR-SCHED-08)
 */
export async function requestSwap(params: SwapRequestParams): Promise<SwapResult> {
  // 1. Durasi SKS wajib identik.
  if (params.durationTicksA !== params.durationTicksB) {
    return { ok: false, error: "Duration mismatch: sessions must have identical duration" };
  }

  // 2. Muat kedua slot yang akan ditukar.
  const [slotA] = await db.select().from(scheduleSlots).where(eq(scheduleSlots.id, params.slotAId));
  const [slotB] = await db.select().from(scheduleSlots).where(eq(scheduleSlots.id, params.slotBId));

  if (!slotA || !slotB) {
    return { ok: false, error: "Slot not found" };
  }

  // 3. Bangun occupancy map per NIM/dosen dari semua schedule_slots yang
  //    terhubung dengan master_schedules berstatus PUBLISHED (cross-KRS).
  const ctx = await buildSwapContext();
  const durationTicks = Math.trunc(slotA.durationMinutes / 5);

  // Decode sessionId "${kode_mk}|${nama_kelas}#p${partIndex}" -> id kelas.
  const classACourseId = courseIdFromSessionId(slotA.sessionId);
  const classBCourseId = courseIdFromSessionId(slotB.sessionId);
  const courseA = classACourseId === null ? undefined : ctx.courseById.get(classACourseId);
  const courseB = classBCourseId === null ? undefined : ctx.courseById.get(classBCourseId);
  const classANIMs = classACourseId === null ? [] : (ctx.nimByCourse.get(classACourseId) ?? []);
  const classBNIMs = classBCourseId === null ? [] : (ctx.nimByCourse.get(classBCourseId) ?? []);
  const lecturerA = courseA?.nip_dosen ?? "";
  const lecturerB = courseB?.nip_dosen ?? "";

  // Mask sesi masing-masing kelas di waktu aslinya. Kedua kelas pindah secara
  // bersamaan, jadi sesi milik kelas itu sendiri dibuang dari occupancy saat
  // mengecek bentrok di waktu tujuan (hindari false-positive pada NIM/dosen
  // yang kuliah/mengajar di kedua kelas).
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
  const targetMaskA = classBSessionMask; // Kelas A dipindahkan ke waktu Kelas B
  const targetMaskB = classASessionMask; // Kelas B dipindahkan ke waktu Kelas A

  // 4. Kelas A -> waktu Kelas B.
  // 4a. Kapasitas ruang B >= ukuran Kelas A.
  const roomB = ctx.roomById.get(slotB.roomId);
  if (!roomB || (roomB.kapasitas ?? 0) < classANIMs.length) {
    return {
      ok: false,
      error: `Kapasitas ruang B (${roomB?.kapasitas ?? 0}) tidak cukup untuk Kelas A (${classANIMs.length} mahasiswa)`,
    };
  }
  // 4b. Setiap NIM Kelas A bebas bentrok di waktu Kelas B.
  for (const nim of classANIMs) {
    if ((ctx.student.get(nim) ?? 0n) & ~excludeMask & targetMaskA) {
      return { ok: false, error: `NIM ${nim} (Kelas A) bentrok KRS di slot waktu Kelas B` };
    }
  }
  // 4c. Dosen A bebas di waktu Kelas B.
  if (lecturerA && (ctx.lecturer.get(lecturerA) ?? 0n) & ~excludeMask & targetMaskA) {
    return { ok: false, error: `Dosen A (${lecturerA}) bentrok jadwal di slot waktu Kelas B` };
  }

  // 5. Mirror: Kelas B -> waktu Kelas A.
  const roomA = ctx.roomById.get(slotA.roomId);
  if (!roomA || (roomA.kapasitas ?? 0) < classBNIMs.length) {
    return {
      ok: false,
      error: `Kapasitas ruang A (${roomA?.kapasitas ?? 0}) tidak cukup untuk Kelas B (${classBNIMs.length} mahasiswa)`,
    };
  }
  for (const nim of classBNIMs) {
    if ((ctx.student.get(nim) ?? 0n) & ~excludeMask & targetMaskB) {
      return { ok: false, error: `NIM ${nim} (Kelas B) bentrok KRS di slot waktu Kelas A` };
    }
  }
  if (lecturerB && (ctx.lecturer.get(lecturerB) ?? 0n) & ~excludeMask & targetMaskB) {
    return { ok: false, error: `Dosen B (${lecturerB}) bentrok jadwal di slot waktu Kelas A` };
  }

  // 6. SOFT_LOCK kedua slot (hanya setelah validasi cross-KRS lolos).
  await lockSlot(slotA.roomId, slotA.dayOfWeek, Math.trunc(slotA.startMinute / 5), "");
  await lockSlot(slotB.roomId, slotB.dayOfWeek, Math.trunc(slotB.startMinute / 5), "");

  // 7. Buat tiket swap.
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
 * Ambil id mata kuliah (tanpa part indeks) dari sessionId.
 * sessionId berbentuk "${kode_mk}|${nama_kelas}#p${partIndex}".
 */
function courseIdFromSessionId(sessionId: string): string | null {
  const idx = sessionId.lastIndexOf("#p");
  if (idx === -1) {
    return null;
  }
  return sessionId.slice(0, idx);
}

/**
 * Lepas soft-lock pada kedua slot tiket jika ada. Setiap slot dibuka
 * independen (satu tidak ada tidak mencegah yang lain dibuka).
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
 * Bangun map occupancy per NIM dan per dosen dari semua schedule_slots yang
 * terhubung dengan master_schedules berstatus PUBLISHED.
 *
 * Sama logika dengan buildOccupancyMaps di reschedule.service.ts (tidak
 * diekspor, jadi diimplementasikan ulang di sini), difilter hanya ke jadwal
 * yang sudah dipublikasikan. Mengembalikan juga indeks course/NIM/ruangan yang
 * dibutuhkan validasi swap.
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
 * Persetujuan timbal balik dari dosen mitra (Dosen B).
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
 * Persetujuan akhir dari Kaprodi.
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

  // APPROVED: lepas soft lock (swap permanen diterapkan oleh service lain).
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
