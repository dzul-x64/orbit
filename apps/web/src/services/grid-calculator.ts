/**
 * Converts a lesson slot to 1-based CSS grid rows.
 *
 * - 1 row = 5-minute tick.
 * - Day starts at 07:00. `startMinute` is minutes since 07:00.
 * - Row 1 = 07:00-07:05.
 * - `rowEnd` is exclusive (CSS grid semantics).
 */
export function toGridRow(
  startMinute: number,
  durationMinutes: number,
): { rowStart: number; rowEnd: number } {
  const rowStart = startMinute / 5 + 1;
  const rowEnd = rowStart + durationMinutes / 5;
  return { rowStart, rowEnd };
}
