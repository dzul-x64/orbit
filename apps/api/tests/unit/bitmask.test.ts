import { describe, expect, it } from "bun:test";
import {
  BUFFER_TICKS,
  createRoomReservationMask,
  createTimeMask,
  LAB_SKS_TICKS,
  THEORY_SKS_TICKS,
  TICKS_PER_DAY,
  TICKS_PER_HOUR,
  TOTAL_WEEK_TICKS,
} from "../../src/domain/solver/bitmask";

const hasBit = (mask: bigint, n: number): boolean => (mask & (1n << BigInt(n))) !== 0n;

const bitRange = (start: number, end: number): bigint => {
  let m = 0n;
  for (let i = start; i < end; i++) {
    m |= 1n << BigInt(i);
  }
  return m;
};

describe("bitmask constants", () => {
  it("exports solver tick constants per pseudo-code §5", () => {
    expect(TICKS_PER_HOUR).toBe(12);
    expect(TICKS_PER_DAY).toBe(132);
    expect(TOTAL_WEEK_TICKS).toBe(660);
    expect(BUFFER_TICKS).toBe(3);
    expect(THEORY_SKS_TICKS).toBe(10);
    expect(LAB_SKS_TICKS).toBe(34);
  });
});

describe("createTimeMask", () => {
  it("day 0 tick 0 duration 10 sets bits 0..9", () => {
    const mask = createTimeMask(0, 0, 10);
    expect(mask).toBe(bitRange(0, 10));
    for (let i = 0; i < 10; i++) {
      expect(hasBit(mask, i)).toBe(true);
    }
    expect(hasBit(mask, 10)).toBe(false);
  });

  it("offsets by day index", () => {
    const day0 = createTimeMask(0, 0, 1);
    const day1 = createTimeMask(1, 0, 1);
    expect(hasBit(day0, 0)).toBe(true);
    expect(hasBit(day1, TICKS_PER_DAY)).toBe(true);
  });
});

describe("createRoomReservationMask", () => {
  it("adds buffer bits after duration", () => {
    const mask = createRoomReservationMask(0, 0, 10);
    expect(mask).toBe(bitRange(0, 10 + BUFFER_TICKS));
    for (let i = 10; i < 10 + BUFFER_TICKS; i++) {
      expect(hasBit(mask, i)).toBe(true);
    }
    expect(hasBit(mask, 10 + BUFFER_TICKS)).toBe(false);
  });
});

describe("clash detection (bitwise AND)", () => {
  it("overlapping masks clash", () => {
    const a = createTimeMask(0, 0, 10);
    const b = createTimeMask(0, 5, 10);
    expect((a & b) !== 0n).toBe(true);
  });

  it("adjacent non-overlapping masks do not clash", () => {
    const a = createTimeMask(0, 0, 5);
    const b = createTimeMask(0, 5, 5);
    expect(a & b).toBe(0n);
  });

  it("different days do not overlap", () => {
    const a = createTimeMask(0, 0, TICKS_PER_DAY);
    const b = createTimeMask(1, 0, TICKS_PER_DAY);
    expect(a & b).toBe(0n);
  });
});
