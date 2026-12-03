import { describe, expect, it } from "bun:test";
import { createDemo, DEMO_ACCOUNTS, DEMO_STORAGE_KEY } from "../../src/demo/index.ts";
import { seedState } from "../../src/demo/seed.ts";
import { effectiveSchedule, evaluatePlacement, recommendations } from "../../src/domain/schedule.ts";
import type { OrbitState } from "../../src/domain/model.ts";

function makeDenseFixture(): OrbitState {
  const base = seedState();
  const rooms = Array.from({ length: 20 }, (_, i) => ({
    id: `R-${i + 1}`,
    name: `Ruang ${i + 1}`,
    building: "GKU",
    kind: (i < 15 ? "THEORY" : "LAB") as "THEORY" | "LAB",
    capacity: 40 + (i % 4) * 20,
  }));
  const sessions = Array.from({ length: 100 }, (_, i) => {
    const kind = (i % 5 === 0 ? "LAB" : "THEORY") as "THEORY" | "LAB";
    return {
      id: `SES-${i + 1}`,
      courseCode: `IF${100 + i}`,
      courseName: `Mata Kuliah ${i + 1}`,
      className: `K-${(i % 4) + 1}`,
      kind,
      sks: kind === "LAB" ? 1 : 2,
      lecturerId: `DSN-${(i % 15) + 1}`,
      lecturerName: `Dosen ${(i % 15) + 1}`,
      base: {
        weekday: (i % 5) + 1,
        start: 420 + (i % 8) * 60,
        roomId: rooms[(i % (kind === "LAB" ? 5 : 15)) + (kind === "LAB" ? 15 : 0)]!.id,
      },
      ...(i % 10 === 0 ? { siblingGroup: `SIB-${Math.floor(i / 20)}` } : {}),
    };
  });
  const krs = Array.from({ length: 400 }, (_, i) => ({
    studentId: `MHS-${(i % 80) + 1}`,
    sessionId: `SES-${(i % 100) + 1}`,
  }));
  return { ...base, rooms, sessions, krs };
}

describe("Wave D measured optimizations", () => {
  it("OPT-10 & OPT-12: dense and no-solution recommendation scans stay under budget and match oracle", () => {
    const dense = makeDenseFixture();
    const now = "2026-09-01T08:00:00+07:00";
    const selection = { sessionId: "SES-2", week: 1, scope: "PERMANENT" as const };

    const t0 = performance.now();
    const okChoices = recommendations(dense, now, selection, 12);
    const okMs = performance.now() - t0;

    expect(okChoices.length).toBe(12);
    expect(okMs).toBeLessThan(200);

    const schedule = effectiveSchedule(dense);
    for (const item of okChoices) {
      const check = evaluatePlacement(dense, now, selection, item.target, { schedule });
      expect(check.ok).toBe(true);
      expect(check.preview).toEqual(item.preview);
    }

    const impossible: OrbitState = {
      ...dense,
      blackouts: [
        ...dense.blackouts,
        ...[1, 2, 3, 4, 5].map((weekday) => ({ weekday, start: 420, end: 1080, label: "Blocked all week" })),
      ],
    };
    const t1 = performance.now();
    const emptyChoices = recommendations(impossible, now, selection, 12);
    const emptyMs = performance.now() - t1;

    expect(emptyChoices).toEqual([]);
    expect(emptyMs).toBeLessThan(200);
  });

  it("OPT-11: compacts resolved receipts beyond retention cap while preserving uncertain receipts", async () => {
    const store = new Map<string, string>();
    const demo = createDemo({
      getItem: (k) => store.get(k) ?? null,
      setItem: (k, v) => { store.set(k, v); },
      removeItem: (k) => { store.delete(k); },
    });
    const dosenAccount = DEMO_ACCOUNTS.find((a) => a.role === "DOSEN")!;
    demo.switchAccount(dosenAccount.id);

    const state = demo.getView();
    let selection: { sessionId: string; week: number; scope: "INCIDENTAL" } | undefined;
    let validTarget: { weekday: number; start: number; roomId: string } | undefined;
    for (const s of state.schedule) {
      const sel = { sessionId: s.sessionId, week: s.week, scope: "INCIDENTAL" as const };
      const rec = demo.recommend(sel, 1);
      if (rec.length > 0) {
        selection = sel;
        validTarget = rec[0]!.target;
        break;
      }
    }
    expect(selection).toBeDefined();
    expect(validTarget).toBeDefined();
    demo.setScenario("uncertain");
    const evalRes = demo.evaluate(selection!, validTarget!);
    const uncertRes = await demo.mutate({
      kind: "submit",
      selection: selection!,
      target: validTarget!,
      expectedVersion: evalRes.version,
      reason: "Test uncertain retention",
    }, { delayMs: 0, operationId: "uncert-op-1" });
    expect(uncertRes.code).toBe("UNCERTAIN");

    demo.setScenario("normal");
    for (let i = 0; i < 120; i++) {
      await demo.mutate({ kind: "read-notice", noticeId: `NOOP-${i}` }, { delayMs: 0, operationId: `op-${i}` });
    }

    const raw = store.get(DEMO_STORAGE_KEY)!;
    const envelope = JSON.parse(raw) as { receipts: { id: string; uncertain: boolean }[] };
    expect(envelope.receipts.length).toBeLessThanOrEqual(101);
    expect(envelope.receipts.some((r) => r.id === "uncert-op-1" && r.uncertain)).toBe(true);
    expect(demo.reconcile("uncert-op-1").ok).toBe(true);
  });
});
