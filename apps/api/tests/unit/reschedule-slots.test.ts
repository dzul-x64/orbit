// @test:FR-SCHED-07
import { describe, expect, it } from "bun:test";
import { recommendSlots } from "../../src/services/reschedule.service.ts";
import { isLocked, lockSlot, unlockSlot } from "../../src/services/soft-lock.service.ts";

describe("reschedule soft-lock overlay (DB-backed, TTL 15 min)", () => {
  it("lock -> isLocked -> unlock", async () => {
    const roomId = `RT${crypto.randomUUID().slice(0, 6)}`;
    const day = 0;
    const startTick = 10;
    expect(await isLocked(roomId, day, startTick)).toBe(false);
    await lockSlot(roomId, day, startTick, "t1");
    expect(await isLocked(roomId, day, startTick)).toBe(true);
    await unlockSlot(roomId, day, startTick);
    expect(await isLocked(roomId, day, startTick)).toBe(false);
  });

  it("keys are independent", async () => {
    const roomId = `RT${crypto.randomUUID().slice(0, 6)}`;
    await lockSlot(roomId, 0, 10, "t2");
    expect(await isLocked(roomId, 0, 10)).toBe(true);
    expect(await isLocked(`${roomId}X`, 0, 10)).toBe(false);
    expect(await isLocked(roomId, 1, 10)).toBe(false);
  });
});

describe("recommendSlots", () => {
  it("module exports recommendSlots as a function", () => {
    expect(typeof recommendSlots).toBe("function");
  });

  it("returns [] for an unknown classId without crashing", async () => {
    const result = await recommendSlots("KODE-XXXX|KELAS-XXX", 1, 2);
    expect(Array.isArray(result)).toBe(true);
    expect(result).toEqual([]);
  });
});
