import type { JSX } from "@solidjs/web";

/**
 * Typed runtime CSS custom-property bridge (STY-05 / INV-15).
 * Continuous runtime geometry, volume, transition progress, and rotation
 * pass through validated finite values here rather than css() or any-casts.
 */

export type Percent = `${number}%`;
export type Px = `${number}px`;
export type Deg = `${number}deg`;

export type AllowedOrbitCssVar =
  | "--orbit-dive"
  | "--orbit-planes"
  | "--orbit-cue"
  | "--orbit-travel"
  | "--orbit-spin-deg"
  | "--orbit-label-x"
  | "--orbit-label-y"
  | "--orbit-sync-size"
  | "--orbit-sync-x"
  | "--orbit-sync-y"
  | "--vol"
  | "--orbit-event-top"
  | "--orbit-event-height"
  | "--orbit-event-left"
  | "--orbit-event-width"
  | "--orbit-hour-top"
  | "--orbit-explore-x"
  | "--orbit-explore-y";

function finiteOrFallback(value: number, fallback: number): number {
  return Number.isFinite(value) ? value : fallback;
}

export function percent(value: number, min = 0, max = 100): Percent {
  const safe = finiteOrFallback(value, min);
  const clamped = Math.max(min, Math.min(max, safe));
  return `${Number(clamped.toFixed(4))}%`;
}

export function px(value: number): Px {
  const safe = finiteOrFallback(value, 0);
  return `${Number(safe.toFixed(2))}px`;
}

export function deg(value: number): Deg {
  const safe = finiteOrFallback(value, 0);
  return `${Number(safe.toFixed(2))}deg`;
}

export function scalar(value: number, min = 0, max = 1): string {
  const safe = finiteOrFallback(value, min);
  return String(Math.max(min, Math.min(max, safe)));
}

export function setCssVar(el: HTMLElement, name: AllowedOrbitCssVar, value: string): void {
  el.style.setProperty(name, value);
}

export function clearCssVar(el: HTMLElement, name: AllowedOrbitCssVar): void {
  el.style.removeProperty(name);
}

export function cssVars(
  vars: Partial<Record<AllowedOrbitCssVar, string>>,
): JSX.CSSProperties {
  return vars;
}
