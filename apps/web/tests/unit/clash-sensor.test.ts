// @test:FR-SCHED-04
import { describe, expect, it } from "bun:test";
import { TICKS_PER_DAY } from "../../src/domain/constants";
import { evaluateSlot } from "../../src/services/clash-sensor";

const bit = (n: number): bigint => 1n << BigInt(n);

const base = (): Parameters<typeof evaluateSlot>[0] => ({
  day: 0,
  startTick: 0,
  durationTicks: 1,
  roomCapacity: 40,
  classSize: 30,
  roomOccupancyMask: 0n,
  lecturerMask: 0n,
  studentMasks: [],
  blackoutMask: 0n,
});

describe("evaluateSlot", () => {
  it("returns AVAILABLE when there is no clash", () => {
    expect(evaluateSlot(base())).toEqual({ state: "AVAILABLE" });
  });

  it("returns CLASH_DANGER blackout when slot intersects blackout", () => {
    const p = base();
    p.blackoutMask = bit(0);
    expect(evaluateSlot(p)).toEqual({
      state: "CLASH_DANGER",
      reason: "blackout",
    });
  });

  it("returns CLASH_DANGER room_capacity when room too small", () => {
    const p = base();
    p.roomCapacity = 20;
    p.classSize = 30;
    expect(evaluateSlot(p)).toEqual({
      state: "CLASH_DANGER",
      reason: "room_capacity",
    });
  });

  it("returns CLASH_DANGER room_occupied when slot intersects room mask", () => {
    const p = base();
    p.roomOccupancyMask = bit(0);
    expect(evaluateSlot(p)).toEqual({
      state: "CLASH_DANGER",
      reason: "room_occupied",
    });
  });

  it("returns CLASH_DANGER lecturer_occupied when slot intersects lecturer mask", () => {
    const p = base();
    p.lecturerMask = bit(0);
    expect(evaluateSlot(p)).toEqual({
      state: "CLASH_DANGER",
      reason: "lecturer_occupied",
    });
  });

  it("returns CLASH_DANGER student_occupied when slot intersects a student mask", () => {
    const p = base();
    p.studentMasks = [bit(0)];
    expect(evaluateSlot(p)).toEqual({
      state: "CLASH_DANGER",
      reason: "student_occupied",
    });
  });

  it("uses bufferRoomMask when provided", () => {
    const p = base();
    p.roomOccupancyMask = bit(0); // tidak bentrok dengan slot
    p.bufferRoomMask = bit(0); // buffer bentrok
    expect(evaluateSlot(p)).toEqual({
      state: "CLASH_DANGER",
      reason: "room_occupied",
    });
  });

  it("respects day offset against weekly masks", () => {
    const p = base();
    p.day = 1;
    p.startTick = 0;
    p.durationTicks = 1;
    // slot pada hari 1 tick 0 = absolute tick TICKS_PER_DAY
    p.roomOccupancyMask = bit(TICKS_PER_DAY);
    expect(evaluateSlot(p)).toEqual({
      state: "CLASH_DANGER",
      reason: "room_occupied",
    });
  });
});
