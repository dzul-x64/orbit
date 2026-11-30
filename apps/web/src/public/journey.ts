import type { Motion, PublicPath } from "./orbit";
export type Intent = "satellite" | "compact" | "context";

export type Pose = { dive: number; planes: number; cue: number };
export type Stage = "acknowledge" | "acquire" | "descent" | "transform" | "reveal" | "settle" | "reintegrate";

export const clamp = (n: number, lo = 0, hi = 1): number => Math.max(lo, Math.min(n, hi));
export const ease = (n: number): number => { const t = clamp(n); return t * t * (3 - 2 * t); };
export const mix = (a: number, b: number, t: number): number => a + (b - a) * t;

export const rest = (path: PublicPath): Pose => ({
  dive: path === "/" ? 0 : 1,
  planes: 0,
  cue: 0,
});

export function stageFor(to: PublicPath, t: number): Stage | undefined {
  if (to === "/") return "reintegrate";
  if (to === "/tentang-sistem") {
    return t < 0.10 ? "acknowledge"
      : t < 0.34 ? "acquire"
      : t < 0.60 ? "descent"
      : t < 0.87 ? "reveal"
      : "settle";
  }
  return t < 0.33 ? "acquire"
    : t < 0.66 ? "transform"
    : "reveal";
}

export function poseFor(to: PublicPath, from: Pose, t: number, origin?: PublicPath): Pose {
  if (to === '/') {
    const orig = origin && origin !== '/' ? origin : '/tentang-sistem';
    const reverse = poseFor(orig, rest('/'), 1 - t);
    return { dive: from.dive * reverse.dive, planes: mix(from.planes, reverse.planes, ease(t * 5)), cue: mix(from.cue, reverse.cue, ease(t * 5)) };
  }
  return {
    dive: mix(from.dive, 1, 0.32 * ease((t - 0.10) / 0.33) + 0.68 * ease((t - 0.33) / 0.64)),
    planes: mix(from.planes, 1, ease((t - 0.34) / 0.23)) * (1 - ease((t - 0.65) / 0.35)),
    cue: mix(from.cue, 1, ease(t / 0.10)) * (1 - ease((t - 0.26) / 0.28)),
  };
}

// Semantic endpoint anchors consumed by the scene→DOM handoff. Identity is the
// destination order (01→04) mapped to the four Ekosistem role anchors; commit
// never reorders or swaps identities.
export const endpointAnchorId: Record<Exclude<PublicPath, "/">, string> = {
  "/tentang-sistem": "pub-role-anchor-baak",
  "/ekosistem": "pub-role-anchor-kaprodi",
  "/cara-kerja": "pub-role-anchor-dosen",
  "/demo": "pub-role-anchor-mahasiswa",
};

// ponytail: These timings are candidates until runtime review on target devices.
const fullSatelliteTimings: Record<Exclude<PublicPath, "/">, number> = {
  "/tentang-sistem": 800,
  "/ekosistem": 940,
  "/cara-kerja": 1080,
  "/demo": 870,
};

export function durationFor(to: PublicPath, intent: Intent, motion: Motion): number {
  if (motion === "minimal") return 220;
  if (to === "/") return intent === "context" ? 750 : 350;
  if (intent === "satellite" && motion === "full") return fullSatelliteTimings[to];
  return 420;
}
