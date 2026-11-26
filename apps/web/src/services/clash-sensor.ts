// @impl:FR-SCHED-04
import { TICKS_PER_DAY } from "../domain/constants";

type EvaluateSlotParams = {
  day: number;
  startTick: number;
  durationTicks: number;
  roomCapacity: number;
  classSize: number;
  roomOccupancyMask: bigint;
  lecturerMask: bigint;
  studentMasks: bigint[];
  blackoutMask: bigint;
  bufferRoomMask?: bigint;
};

type EvaluateSlotResult = {
  state: "AVAILABLE" | "CLASH_DANGER";
  reason?: string;
};

export function evaluateSlot(params: EvaluateSlotParams): EvaluateSlotResult {
  const {
    day,
    startTick,
    durationTicks,
    roomCapacity,
    classSize,
    roomOccupancyMask,
    lecturerMask,
    studentMasks,
    blackoutMask,
    bufferRoomMask,
  } = params;

  // bitmask for slot [startTick, startTick + durationTicks) on `day`
  // masks are weekly bitmasks, so the slot is shifted by day * TICKS_PER_DAY.
  const start = BigInt(day * TICKS_PER_DAY + startTick);
  const len = BigInt(durationTicks);
  const slotMask = ((1n << len) - 1n) << start;

  // 1. blackout
  if ((slotMask & blackoutMask) !== 0n) {
    return { state: "CLASH_DANGER", reason: "blackout" };
  }

  // 2. kapasitas ruangan
  if (roomCapacity < classSize) {
    return { state: "CLASH_DANGER", reason: "room_capacity" };
  }

  // 3. room occupancy (with buffer if provided)
  const roomMask = bufferRoomMask ?? roomOccupancyMask;
  if ((slotMask & roomMask) !== 0n) {
    return { state: "CLASH_DANGER", reason: "room_occupied" };
  }

  // 4. lecturer
  if ((slotMask & lecturerMask) !== 0n) {
    return { state: "CLASH_DANGER", reason: "lecturer_occupied" };
  }

  // 5. each student
  for (const studentMask of studentMasks) {
    if ((slotMask & studentMask) !== 0n) {
      return { state: "CLASH_DANGER", reason: "student_occupied" };
    }
  }

  return { state: "AVAILABLE" };
}
