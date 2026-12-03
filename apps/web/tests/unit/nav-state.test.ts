import { describe, expect, it } from "bun:test";
import { destinations, type Motion, type PublicPath } from "../../src/public/orbit";
import { derivePublicNavState, rendererStatusSummary } from "../../src/public/nav-state";

const ALL_PATHS = destinations.map((d) => d.path) as readonly Exclude<PublicPath, "/">[];

function allSubsets<T>(items: readonly T[]): T[][] {
  const out: T[][] = [[]];
  for (const item of items) {
    const current = [...out];
    for (const subset of current) {
      out.push([...subset, item]);
    }
  }
  return out;
}

describe("PUB-01 derivePublicNavState (all 16 subsets x modes)", () => {
  const subsets = allSubsets(ALL_PATHS);
  const activeMotions: Motion[] = ["full", "compact", "minimal", "static"];

  it("covers all 16 subsets of placed spatial paths with exact partition on idle landing", () => {
    expect(subsets).toHaveLength(16);

    for (const motion of activeMotions) {
      for (const placedPaths of subsets) {
        const state = derivePublicNavState({
          route: "/",
          motion,
          placedPaths,
          traveling: false,
        });

        const spatialPaths = state.spatialNav ? [...placedPaths] : [];
        const compactPaths = state.showCompactFallback ? state.compactTargets.map((d) => d.path) : [];

        // Zero duplicates between spatial and compact
        const overlap = spatialPaths.filter((p) => compactPaths.includes(p));
        expect(overlap).toEqual([]);

        // Union is ALWAYS all 4 destinations (even when placedPaths is empty!)
        const union = new Set([...spatialPaths, ...compactPaths]);
        expect(union.size).toBe(4);
        for (const expected of ALL_PATHS) {
          expect(union.has(expected)).toBe(true);
        }

        if (placedPaths.length === 0) {
          expect(state.spatialNav).toBe(false);
          expect(state.showCompactFallback).toBe(true);
          expect(compactPaths).toEqual([...ALL_PATHS]);
        }
        if (placedPaths.length === 4) {
          expect(state.spatialNav).toBe(true);
          expect(state.showCompactFallback).toBe(false);
          expect(compactPaths).toEqual([]);
        }
      }
    }
  });

  it("exposes all 4 destinations in compact fallback when motion is off regardless of placedPaths", () => {
    for (const placedPaths of subsets) {
      const state = derivePublicNavState({
        route: "/",
        motion: "off",
        placedPaths,
        traveling: false,
      });
      expect(state.spatialNav).toBe(false);
      expect(state.showCompactFallback).toBe(true);
      expect(state.compactTargets.map((d) => d.path)).toEqual([...ALL_PATHS]);
    }
  });

  it("hides both landing navigations while traveling or on a destination route", () => {
    for (const route of ["/", "/tentang-sistem", "/ekosistem", "/cara-kerja", "/demo"] as PublicPath[]) {
      const state = derivePublicNavState({
        route,
        motion: "full",
        placedPaths: ALL_PATHS,
        traveling: route === "/",
      });
      expect(state.spatialNav).toBe(false);
      expect(state.showCompactFallback).toBe(false);
      expect(state.compactTargets).toEqual([]);
    }
  });
});

describe("PUB-05 rendererStatusSummary", () => {
  it("reports active tier when requested matches effective", () => {
    expect(rendererStatusSummary("3d", "3d", undefined)).toBe("Mode aktif: 3D Penuh.");
  });

  it("reports fallback reason when effective differs from requested", () => {
    expect(rendererStatusSummary("3d", "2d", "context_lost")).toContain("Mode aktif: 2D Halus");
    expect(rendererStatusSummary("3d", "2d", "context_lost")).toContain("konteks 3D hilang");
  });
});
