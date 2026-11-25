// @test:FR-SCHED-05
import { describe, expect, it } from "bun:test";
import { db } from "../../db/index.ts";
import { courses, lecturers, rooms } from "../../db/schema/master.ts";
import { masterSchedules, scheduleSlots } from "../../db/schema/schedules.ts";
import { rescheduleTickets } from "../../db/schema/tickets.ts";
import { createApprovalRoutes } from "../../routes/approval.routes.ts";
import { bearerHeaders } from "../helpers/auth.ts";

function headers(role: string) {
  return { ...bearerHeaders(role), "content-type": "application/json" };
}

describe("POST /api/approval (integration)", () => {
  it("non-KAPRODI -> 403", async () => {
    const app = createApprovalRoutes();
    const res = await app.handle(
      new Request("http://localhost/api/approval/approve", {
        method: "POST",
        headers: headers("DOSEN"),
        body: JSON.stringify({ type: "RESCHEDULE", ticketId: "t1", version: 1 }),
      }),
    );
    expect(res.status).toBe(403);
  });

  it("invalid type -> 400", async () => {
    const app = createApprovalRoutes();
    const res = await app.handle(
      new Request("http://localhost/api/approval/approve", {
        method: "POST",
        headers: headers("KAPRODI"),
        body: JSON.stringify({ type: "INVALID", ticketId: "t1", version: 1 }),
      }),
    );
    expect(res.status).toBe(400);
  });

  it("missing ticket -> 409 (optimistic lock guard)", async () => {
    const app = createApprovalRoutes();
    const res = await app.handle(
      new Request("http://localhost/api/approval/approve", {
        method: "POST",
        headers: headers("KAPRODI"),
        body: JSON.stringify({
          type: "RESCHEDULE",
          ticketId: `missing-${crypto.randomUUID()}`,
          version: 1,
        }),
      }),
    );
    expect(res.status).toBe(409);
  });

  it("happy path approve -> 200 and version increments", async () => {
    const suffix = crypto.randomUUID().slice(0, 8);
    const roomId = `AR${suffix}`;
    const nip = `AL${suffix}`;
    const kode = `AK${suffix}`;
    const schedId = `AS${suffix}`;
    const slotId = `AP${suffix}`;
    const ticketId = `AT${suffix}`;

    await db.insert(rooms).values({
      kode_ruang: roomId,
      nama_ruang: roomId,
      kapasitas: 60,
      tipe_ruang: "TEORI",
      kategori: "PRODI",
    });
    await db.insert(lecturers).values({ nip, nama_dosen: "Dosen", email: `${nip}@x.com` });
    await db.insert(courses).values({
      kode_mk: kode,
      nama_mk: "MK",
      sks: 3,
      tipe_mk: "TEORI",
      semester_mk: 1,
      nama_kelas: "RA",
      nip_dosen: nip,
    });
    await db
      .insert(masterSchedules)
      .values({ id: schedId, academicYear: "2026/2027", semester: "GANJIL", randomSeed: 1 });
    await db.insert(scheduleSlots).values({
      id: slotId,
      scheduleId: schedId,
      sessionId: `${kode}|RA#p0`,
      roomId,
      dayOfWeek: 0,
      startMinute: 0,
      durationMinutes: 30,
    });
    await db.insert(rescheduleTickets).values({
      id: ticketId,
      slotId,
      lecturerId: nip,
      type: "INCIDENTAL",
      targetRoomId: roomId,
      targetDate: new Date("2026-12-01"),
      targetStartMinute: 0,
      status: "WAITING_KAPRODI_APPROVAL",
    });

    const app = createApprovalRoutes();
    const res = await app.handle(
      new Request("http://localhost/api/approval/approve", {
        method: "POST",
        headers: headers("KAPRODI"),
        body: JSON.stringify({ type: "RESCHEDULE", ticketId, version: 1 }),
      }),
    );
    expect(res.status).toBe(200);
    const body = (await res.json()) as { status: string; version: number };
    expect(body.status).toBe("APPROVED");
    expect(body.version).toBe(2);
  });
});
