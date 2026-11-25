export type WeekBitmask = bigint;

export const TICKS_PER_HOUR = 12; // 1 tick = 5 menit
export const TICKS_PER_DAY = 132; // 07.00 - 18.00 (11 jam * 12 tick)
export const TOTAL_WEEK_TICKS = 660; // 5 hari * 132 tick
export const BUFFER_TICKS = 3; // 15 menit = 3 tick
export const THEORY_SKS_TICKS = 10; // 1 SKS Teori = 50 menit = 10 tick
export const LAB_SKS_TICKS = 34; // 1 SKS Praktikum = 170 menit = 34 tick

export function createTimeMask(
  dayIndex: number,
  startTick: number,
  durationTicks: number,
): WeekBitmask {
  const absoluteStart = dayIndex * TICKS_PER_DAY + startTick;
  let mask = 0n;
  for (let i = 0; i < durationTicks; i++) {
    mask |= 1n << BigInt(absoluteStart + i);
  }
  return mask;
}

// Masker Ruangan mencakup Buffer Time 15 Menit di belakangnya
export function createRoomReservationMask(
  dayIndex: number,
  startTick: number,
  durationTicks: number,
): WeekBitmask {
  return createTimeMask(dayIndex, startTick, durationTicks + BUFFER_TICKS);
}
