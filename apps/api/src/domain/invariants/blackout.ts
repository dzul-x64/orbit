import { createTimeMask, type WeekBitmask } from "../solver/bitmask";

export interface ExtraBlackoutSlot {
  dayIndex: number;
  startTick: number;
  durationTicks: number;
}

// Base blackout windows (tick 0 = 07:00 WIB, 1 tick = 5 menit):
// Monday–Thursday 12:00–13:00 (day 0-3, startTick 60, duration 12),
// Friday 11:30–13:30 (day 4, startTick 54, duration 24).
const BASE_BLACKOUT_SLOTS: readonly ExtraBlackoutSlot[] = [
  { dayIndex: 0, startTick: 60, durationTicks: 12 }, // Monday 12:00–13:00
  { dayIndex: 1, startTick: 60, durationTicks: 12 }, // Tuesday 12:00–13:00
  { dayIndex: 2, startTick: 60, durationTicks: 12 }, // Wednesday 12:00–13:00
  { dayIndex: 3, startTick: 60, durationTicks: 12 }, // Thursday 12:00–13:00
  { dayIndex: 4, startTick: 54, durationTicks: 24 }, // Friday 11:30–13:30
];

export function buildBlackoutMask(extraBlackoutSlots?: readonly ExtraBlackoutSlot[]): WeekBitmask {
  let mask = 0n;
  for (const slot of BASE_BLACKOUT_SLOTS) {
    mask |= createTimeMask(slot.dayIndex, slot.startTick, slot.durationTicks);
  }
  for (const slot of extraBlackoutSlots ?? []) {
    mask |= createTimeMask(slot.dayIndex, slot.startTick, slot.durationTicks);
  }
  return mask;
}
