// @test:FR-SCHED-01 @test:TEST-01
import { describe, expect, it } from "bun:test";
import { db } from "../../db/index.ts";
import { lecturers } from "../../db/schema/master.ts";
import { masterSchedules } from "../../db/schema/schedules.ts";
import { createPreferencesRoutes } from "../../routes/preferences.routes.ts";
import { bearerHeaders } from "../helpers/auth.ts";

function headers(role: string) {
  return { ...bearerHeaders(role), "content-type": "application/json" };
}

const MASK = "18446744073709551615";
// Seed schedules in the near future so they are always the "latest" regardless
// of rows left by other integration test files (test isolation, TEST-01).
// JS Date values are written in UTC while defaultNow() uses the DB session
// timezone (WIB, UTC+7). Use a +9h offset so seeded rows are unambiguously
// the newest regardless of timezone representation.
let clock = Date.now() + 9 * 60 * 60 * 1000;

async function seed(suffix: string, status: string) {
  clock += 1000;
  const nip = `PL${suffix}`;
  const schedId = `PS${suffix}`;
  await db.insert(lecturers).values({ nip, nama_dosen: "Dosen Preferensi", email: `${nip}@x.com` });
  await db.insert(masterSchedules).values({
    id: schedId,
    academicYear: "2026/2027",
    semester: "GANJIL",
    randomSeed: 1,
    status,
    createdAt: new Date(clock),
  });
  return nip;
}

describe("PUT/GET /api/preferences/:nip (integration)", () => {
  it("DRAFT -> PUT 200, GET returns saved mask", async () => {
    const suffix = crypto.randomUUID().slice(0, 8);
    const nip = await seed(suffix, "DRAFT");

    const app = createPreferencesRoutes();
    let res = await app.handle(
      new Request(`http://localhost/api/preferences/${nip}`, {
        method: "PUT",
        headers: headers("DOSEN"),
        body: JSON.stringify({ unavailableMask: MASK }),
      }),
    );
    expect(res.status).toBe(200);

    res = await app.handle(
      new Request(`http://localhost/api/preferences/${nip}`, {
        method: "GET",
        headers: headers("DOSEN"),
      }),
    );
    expect(res.status).toBe(200);
    const body = (await res.json()) as { unavailableMask: string };
    expect(body.unavailableMask).toBe(MASK);
  });

  it('default GET -> "0" when no preference saved', async () => {
    const suffix = crypto.randomUUID().slice(0, 8);
    const nip = await seed(suffix, "DRAFT");

    const app = createPreferencesRoutes();
    const res = await app.handle(
      new Request(`http://localhost/api/preferences/${nip}`, {
        method: "GET",
        headers: headers("DOSEN"),
      }),
    );
    expect(res.status).toBe(200);
    const body = (await res.json()) as { unavailableMask: string };
    expect(body.unavailableMask).toBe("0");
  });

  it.each(["GENERATING", "REVIEW_KAPRODI", "PUBLISHED", "DRAFT_READY"] as const)(
    "status %s -> PUT 403",
    async (status) => {
      const suffix = crypto.randomUUID().slice(0, 8);
      const nip = await seed(suffix, status);

      const app = createPreferencesRoutes();
      const res = await app.handle(
        new Request(`http://localhost/api/preferences/${nip}`, {
          method: "PUT",
          headers: headers("DOSEN"),
          body: JSON.stringify({ unavailableMask: MASK }),
        }),
      );
      expect(res.status).toBe(403);
    },
  );

  it("BAAK allowed when DRAFT; non-DOSEN/BAAK -> 403", async () => {
    const suffix = crypto.randomUUID().slice(0, 8);
    const nip = await seed(suffix, "DRAFT");

    const app = createPreferencesRoutes();

    let res = await app.handle(
      new Request(`http://localhost/api/preferences/${nip}`, {
        method: "PUT",
        headers: headers("BAAK"),
        body: JSON.stringify({ unavailableMask: MASK }),
      }),
    );
    expect(res.status).toBe(200);

    res = await app.handle(
      new Request(`http://localhost/api/preferences/${nip}`, {
        method: "PUT",
        headers: headers("MAHASISWA"),
        body: JSON.stringify({ unavailableMask: MASK }),
      }),
    );
    expect(res.status).toBe(403);
  });

  it("upsert replaces previous mask", async () => {
    const suffix = crypto.randomUUID().slice(0, 8);
    const nip = await seed(suffix, "DRAFT");

    const app = createPreferencesRoutes();
    await app.handle(
      new Request(`http://localhost/api/preferences/${nip}`, {
        method: "PUT",
        headers: headers("DOSEN"),
        body: JSON.stringify({ unavailableMask: "5" }),
      }),
    );
    const res = await app.handle(
      new Request(`http://localhost/api/preferences/${nip}`, {
        method: "PUT",
        headers: headers("DOSEN"),
        body: JSON.stringify({ unavailableMask: "9" }),
      }),
    );
    expect(res.status).toBe(200);

    const get = await app.handle(
      new Request(`http://localhost/api/preferences/${nip}`, {
        method: "GET",
        headers: headers("DOSEN"),
      }),
    );
    const body = (await get.json()) as { unavailableMask: string };
    expect(body.unavailableMask).toBe("9");
  });
});
