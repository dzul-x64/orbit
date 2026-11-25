import { describe, expect, it } from "bun:test";
import { buildBlackoutMask } from "../../domain/invariants/blackout";
import { createTimeMask } from "../../domain/solver/bitmask";

function collidesWithBlackout(dayIndex: number, startTick: number, durationTicks: number): boolean {
  const mask = buildBlackoutMask();
  const slotMask = createTimeMask(dayIndex, startTick, durationTicks);
  return (slotMask & mask) !== 0n;
}

describe("buildBlackoutMask", () => {
  it("rejects Monday noon slot (12:00–13:00)", () => {
    expect(collidesWithBlackout(0, 60, 12)).toBe(true);
  });

  it("rejects Friday 11:30 slot", () => {
    expect(collidesWithBlackout(4, 54, 12)).toBe(true);
  });

  it("allows Friday 13:30 slot (blackout ends exactly at 13:30)", () => {
    expect(collidesWithBlackout(4, 78, 12)).toBe(false);
  });

  it("allows Monday 13:00 slot (blackout ends exactly at 13:00)", () => {
    expect(collidesWithBlackout(0, 72, 12)).toBe(false);
  });
});
