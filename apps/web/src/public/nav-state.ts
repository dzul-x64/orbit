import { destinations, type Motion, type PublicPath } from "./orbit";
import type { Tier } from "./device-tier";

export type FallbackReason =
  | "context_lost"
  | "webgl_unavailable"
  | "canvas_unavailable"
  | "auto_downgrade";

export type PublicNavInput = {
  route: PublicPath;
  motion: Motion;
  placedPaths: readonly PublicPath[];
  traveling: boolean;
};

export type PublicNavState = {
  spatialNav: boolean;
  showCompactFallback: boolean;
  missingTargets: typeof destinations[number][];
  compactTargets: readonly typeof destinations[number][];
};

/**
 * Pure navigation representation derivation for the public landing orbital map.
 * Guarantee (PUB-01 / INV-01): on idle landing ("/"), every destination has
 * either a placed spatial satellite link or a compact fallback link—even when
 * zero spatial labels fit (placedPaths is empty) or the renderer falls back.
 */
export function derivePublicNavState(input: PublicNavInput): PublicNavState {
  const { route, motion, placedPaths, traveling } = input;
  const placedSet = new Set<PublicPath>(placedPaths);
  const missingTargets = destinations.filter((d) => !placedSet.has(d.path));

  if (route !== "/" || traveling) {
    return {
      spatialNav: false,
      showCompactFallback: false,
      missingTargets,
      compactTargets: [],
    };
  }

  if (motion === "off") {
    return {
      spatialNav: false,
      showCompactFallback: true,
      missingTargets,
      compactTargets: destinations,
    };
  }

  return {
    spatialNav: placedPaths.length > 0,
    showCompactFallback: missingTargets.length > 0,
    missingTargets,
    compactTargets: missingTargets,
  };
}

const tierLabels: Record<Tier, string> = {
  "3d": "3D Penuh",
  simple: "Simple (3D Ringan)",
  "2d": "2D Halus",
  static: "Statis",
};

const reasonLabels: Record<FallbackReason, string> = {
  context_lost: "konteks 3D hilang",
  webgl_unavailable: "WebGL2 tidak tersedia",
  canvas_unavailable: "kanvas 2D tidak tersedia",
  auto_downgrade: "penyesuaian performa perangkat",
};

export function rendererStatusSummary(
  requested: Tier,
  effective: Tier,
  reason: FallbackReason | undefined,
): string {
  const active = `Mode aktif: ${tierLabels[effective]}`;
  if (effective === requested && !reason) {
    return `${active}.`;
  }
  const detail = reason ? reasonLabels[reason] : `diminta ${tierLabels[requested]}`;
  return `${active} (fallback dari ${tierLabels[requested]}: ${detail}).`;
}
