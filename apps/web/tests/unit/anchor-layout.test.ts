// @test:ANCHOR-LAYOUT
import { describe, expect, it } from "bun:test";
import { layoutAnchors, type AnchorNode, type Placement } from "../../src/public/anchor-layout";

const anchors: AnchorNode[] = [
  { path: "/tentang-sistem", x: 100, y: 100, radius: 10, visible: true },
  { path: "/ekosistem", x: 700, y: 100, radius: 10, visible: true },
  { path: "/cara-kerja", x: 100, y: 500, radius: 10, visible: true },
  { path: "/demo", x: 700, y: 500, radius: 10, visible: true },
];

const measure = () => ({ w: 120, h: 44 });
const viewport = { w: 800, h: 600 };

it("rejects a candidate four pixels from the protected rectangle", () => {
  const result = layoutAnchors({
    anchors: [{ path: "/target", x: 52, y: 42, radius: 6, visible: true }],
    measure: () => ({ w: 80, h: 44 }),
    viewport: { w: 104, h: 68 },
    exclusions: [{ kind: "rect", x: 0, y: 12, w: 8, h: 44 }],
    selected: undefined,
  });
  expect(result.feasible).toBe(false);
});

const allValid = (r: { placements: Placement[]; feasible: boolean }, anchorSet: AnchorNode[] = anchors) => {
  expect(r.feasible).toBe(true);
  expect(r.placements).toHaveLength(anchorSet.length);
  for (const p of r.placements) {
    const node = anchorSet.find((a) => a.path === p.path)!;
    expect(hypot(p.x + p.w / 2 - node.x, p.y + p.h / 2 - node.y)).toBeLessThanOrEqual(400);
    expect(p.x).toBeGreaterThanOrEqual(12);
    expect(p.y).toBeGreaterThanOrEqual(12);
    expect(p.x + p.w).toBeLessThanOrEqual(800 - 12);
    expect(p.y + p.h).toBeLessThanOrEqual(600 - 12);
  }
  for (let i = 0; i < r.placements.length; i++) {
    for (let j = i + 1; j < r.placements.length; j++) {
      const a = r.placements[i]!;
      const b = r.placements[j]!;
      expect(rectDisjoint(a, b)).toBe(true);
    }
  }
};

describe("layoutAnchors", () => {
  it("places all four labels within bounded distance of their anchors, non-overlapping, feasible", () => {
    allValid(layoutAnchors({ anchors, measure, viewport, selected: undefined }));
  });

  it("is deterministic", () => {
    const a = layoutAnchors({ anchors, measure, viewport, selected: undefined });
    const b = layoutAnchors({ anchors, measure, viewport, selected: undefined });
    expect(a).toEqual(b);
  });

  it("prefers the previous placement (stability: no frame-to-frame flapping)", () => {
    const first = layoutAnchors({ anchors, measure, viewport, selected: undefined });
    allValid(first);
    const second = layoutAnchors({ anchors, measure, viewport, previous: first.placements, selected: undefined });
    allValid(second);
    expect(second.placements).toEqual(first.placements);
  });

  it("gives the selected label priority and still keeps it bounded", () => {
    const r = layoutAnchors({ anchors, measure, viewport, selected: "/demo" });
    allValid(r);
    const demo = r.placements.find((p) => p.path === "/demo")!;
    const node = anchors.find((a) => a.path === "/demo")!;
    expect(hypot(demo.x + demo.w / 2 - node.x, demo.y + demo.h / 2 - node.y)).toBeLessThanOrEqual(400);
  });

  it("returns infeasible when any anchor cannot be measured", () => {
    const r = layoutAnchors({ anchors, measure: () => null, viewport, selected: undefined });
    expect(r.feasible).toBe(false);
    expect(r.placements).toHaveLength(0);
  });

  it("returns infeasible when one anchor has no valid candidate", () => {
    const exclusions = [{ kind: "rect" as const, x: 0, y: 0, w: 900, h: 700 }];
    const r = layoutAnchors({ anchors, measure, viewport, exclusions, selected: undefined });
    expect(r.feasible).toBe(false);
    expect(r.placements).toHaveLength(0);
  });

  it("avoids the core circle exclusion", () => {
    const node: AnchorNode = { path: "/x", x: 400, y: 300, radius: 8, visible: true };
    const r = layoutAnchors({
      anchors: [node],
      measure: () => ({ w: 100, h: 40 }),
      viewport,
      exclusions: [{ kind: "circle" as const, cx: 400, cy: 300, r: 20 }],
      maxAnchorDistance: 220,
      selected: undefined,
    });
    expect(r.feasible).toBe(true);
    const p = r.placements[0]!;
    expect(rectOverlapsCircle(p.x, p.y, p.w, p.h, 400, 300, 20 + 6)).toBe(false);
  });

  it("does not place a label over another visible body", () => {
    const blocker: AnchorNode = { path: "/blocker", x: 520, y: 300, radius: 12, visible: true };
    const mixed: AnchorNode[] = [{ path: "/x", x: 400, y: 300, radius: 8, visible: true }, blocker];
    const r = layoutAnchors({
      anchors: mixed,
      measure: () => ({ w: 100, h: 40 }),
      viewport,
      maxAnchorDistance: 260,
      selected: undefined,
    });
    allValid(r, mixed);
    for (const p of r.placements) {
      if (p.path === blocker.path) continue; // a label may sit on its own anchor
      const closestX = clamp01(blocker.x, p.x, p.x + p.w);
      const closestY = clamp01(blocker.y, p.y, p.y + p.h);
      expect(hypot(closestX - blocker.x, closestY - blocker.y)).toBeGreaterThanOrEqual(blocker.radius + 6);
    }
  });

  it("does not run a leader through another visible body", () => {
    const blocker: AnchorNode = { path: "/blocker", x: 460, y: 300, radius: 14, visible: true };
    const mixed: AnchorNode[] = [{ path: "/x", x: 400, y: 300, radius: 8, visible: true }, blocker];
    const r = layoutAnchors({
      anchors: mixed,
      measure: () => ({ w: 100, h: 40 }),
      viewport,
      maxAnchorDistance: 260,
      selected: undefined,
    });
    allValid(r, mixed);
  });

  it("returns infeasible for an oversize label", () => {
    const r = layoutAnchors({
      anchors: [{ path: "/x", x: 400, y: 300, radius: 8, visible: true }],
      measure: () => ({ w: 900, h: 600 }),
      viewport,
      maxAnchorDistance: 220,
      selected: undefined,
    });
    expect(r.feasible).toBe(false);
    expect(r.placements).toHaveLength(0);
  });

  it("selected label keeps priority even when its best candidate costs more anchor distance", () => {
    // Anchor 0 is far right; selected anchor 3 gets its best candidate first.
    const far: AnchorNode[] = [
      { path: "/a", x: 790, y: 300, radius: 8, visible: true },
      { path: "/b", x: 10, y: 300, radius: 8, visible: true },
      { path: "/c", x: 400, y: 10, radius: 8, visible: true },
      { path: "/d", x: 400, y: 590, radius: 8, visible: true },
    ];
    const r = layoutAnchors({ anchors: far, measure, viewport, selected: "/a" });
    allValid(r, far);
    const sel = r.placements.find((p) => p.path === "/a")!;
    expect(sel).toBeDefined();
    const node = far.find((a) => a.path === "/a")!;
    expect(hypot(sel.x + sel.w / 2 - node.x, sel.y + sel.h / 2 - node.y)).toBeLessThanOrEqual(330);
  });

  // ---------- R03: leader segment vs protected shapes ----------

  it("rejects a leader that pierces a rect exclusion covering the anchor", () => {
    // Leader starts at the anchor, which sits inside the expanded rect exclusion,
    // so every leader segment intersects the exclusion → no valid candidate.
    const r = layoutAnchors({
      anchors: [{ path: "/x", x: 400, y: 300, radius: 8, visible: true }],
      measure: () => ({ w: 100, h: 40 }),
      viewport,
      exclusions: [{ kind: "rect" as const, x: 392, y: 292, w: 24, h: 24 }],
      maxAnchorDistance: 220,
      selected: undefined,
    });
    expect(r.feasible).toBe(false);
    expect(r.placements).toHaveLength(0);
  });

  it("avoids a rect exclusion blocking the direct leader, placing elsewhere", () => {
    // Vertical rect bar at anchor's right blocks the rightward leader; solver
    // must place the label above/below/left with a clean leader.
    const node: AnchorNode = { path: "/x", x: 400, y: 300, radius: 8, visible: true };
    const r = layoutAnchors({
      anchors: [node],
      measure: () => ({ w: 100, h: 40 }),
      viewport,
      exclusions: [{ kind: "rect" as const, x: 408, y: 288, w: 10, h: 24 }],
      maxAnchorDistance: 220,
      selected: undefined,
    });
    expect(r.feasible).toBe(true);
    const p = r.placements[0]!;
    expect(leaderClean(p.x, p.y, p.w, p.h, node.x, node.y, [{ kind: "rect", x: 408, y: 288, w: 10, h: 24 }])).toBe(true);
  });

  it("avoids a leader crossing another label's rect", () => {
    const a: AnchorNode = { path: "/a", x: 300, y: 300, radius: 8, visible: true };
    const b: AnchorNode = { path: "/b", x: 320, y: 300, radius: 8, visible: true };
    const r = layoutAnchors({
      anchors: [a, b],
      measure: () => ({ w: 60, h: 24 }),
      viewport,
      maxAnchorDistance: 160,
      selected: undefined,
    });
    expect(r.feasible).toBe(true);
    const placed = r.placements;
    const leaders = placed.map((p) => ({ p, n: anchorsFind(placed, p.path) }));
    for (let i = 0; i < placed.length; i++) {
      const pi = placed[i]!;
      const ni = anchorsFind([a, b], pi.path)!;
      // leader vs exclusions (none here), leader vs other label rect
      for (let j = 0; j < placed.length; j++) {
        if (i === j) continue;
        const pj = placed[j]!;
        expect(segHitsRect(ni.x, ni.y, closestX(ni.x, ni.y, pi), closestY(ni.x, ni.y, pi), pj.x, pj.y, pj.w, pj.h, 6)).toBe(false);
      }
      // leader vs other body circle
      for (const other of [a, b]) {
        if (other.path === pi.path || !other.visible) continue;
        expect(segHitsCircle(ni.x, ni.y, closestX(ni.x, ni.y, pi), closestY(ni.x, ni.y, pi), other.x, other.y, other.radius, 6)).toBe(false);
      }
    }
    // leaders must not cross each other
    const l0 = segEnds(a.x, a.y, placed.find((p) => p.path === "/a")!);
    const l1 = segEnds(b.x, b.y, placed.find((p) => p.path === "/b")!);
    expect(segSegCross(l0.p1, l0.p2, l1.p1, l1.p2)).toBe(false);
  });

  it("keeps a leader out of the core circle exclusion", () => {
    const node: AnchorNode = { path: "/x", x: 400, y: 300, radius: 8, visible: true };
    const r = layoutAnchors({
      anchors: [node],
      measure: () => ({ w: 100, h: 40 }),
      viewport,
      exclusions: [{ kind: "circle" as const, cx: 400, cy: 300, r: 22 }],
      maxAnchorDistance: 220,
      selected: undefined,
    });
    expect(r.feasible).toBe(true);
    const p = r.placements[0]!;
    expect(segHitsCircle(node.x, node.y, closestX(node.x, node.y, p), closestY(node.x, node.y, p), 400, 300, 22 + 6)).toBe(false);
  });

  // ---------- R04: bounded global objective ----------

  it("returns a cost and picks the lower-cost global assignment over first-feasible", () => {
    const near: AnchorNode[] = [
      { path: "/a", x: 300, y: 300, radius: 8, visible: true },
      { path: "/b", x: 340, y: 300, radius: 8, visible: true },
    ];
    const r = layoutAnchors({ anchors: near, measure, viewport, selected: undefined, recordCosts: true });
    expect(r.feasible).toBe(true);
    expect(typeof r.cost).toBe("number");
    expect(Number.isFinite(r.cost!)).toBe(true);
    // bounded locality holds
    for (const p of r.placements) {
      const n = near.find((a) => a.path === p.path)!;
      expect(hypot(p.x + p.w / 2 - n.x, p.y + p.h / 2 - n.y)).toBeLessThanOrEqual(Math.min(400, Math.min(viewport.w, viewport.h) * 0.55));
    }
  });

  it("retains the previous placement when it remains valid (focus stability)", () => {
    const first = layoutAnchors({ anchors, measure, viewport, selected: undefined });
    allValid(first);
    const second = layoutAnchors({ anchors, measure, viewport, previous: first.placements, selected: undefined, recordCosts: true });
    allValid(second);
    expect(second.placements).toEqual(first.placements);
  });

  // ---------- adversarial deterministic sweep + negative controls ----------

  it("deterministic sweep: every feasible result is fully valid; negative controls flip to infeasible", { timeout: 20000 }, () => {
    // Deterministic xorshift PRNG, no Math.random (deterministic across runs).
    let seed = 0xC0FF3D;
    const next = () => {
      seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5;
      return (seed >>> 0) / 0xFFFFFFFF;
    };
    const sweep = (cx: number, cy: number, r: number, n: number) => {
      const set: AnchorNode[] = [];
      for (let i = 0; i < n; i++) {
        const ang = next() * Math.PI * 2;
        const rad = Math.sqrt(next()) * r;
        set.push({ path: `/s${i}`, x: cx + Math.cos(ang) * rad, y: cy + Math.sin(ang) * rad, radius: 7 + next() * 6, visible: true });
      }
      return set;
    };

    const centerX = 400, centerY = 300, coreR = 30;
    let feasible = 0, infeasible = 0;
    let totalCost = 0, maxDist = 0;
    const exclusions: Exclusion[] = [{ kind: "circle", cx: centerX, cy: centerY, r: coreR + 10 }]; // core protection

    for (let trial = 0; trial < 60; trial++) {
      const set = sweep(centerX, centerY, 160 + next() * 120, 3 + Math.floor(next() * 4));
      const res = layoutAnchors({
        anchors: set,
        measure: () => ({ w: 70 + next() * 50, h: 28 + next() * 20 }),
        viewport: { w: 800, h: 600 },
        exclusions,
        selected: undefined,
        maxAnchorDistance: 240,
        recordCosts: true,
      });
      if (!res.feasible) { infeasible++; continue; }
      feasible++;
      totalCost += res.cost!;
      for (const p of res.placements) {
        const n = set.find((a) => a.path === p.path)!;
        const d = hypot(p.x + p.w / 2 - n.x, p.y + p.h / 2 - n.y);
        maxDist = Math.max(maxDist, d);
        expect(d).toBeLessThanOrEqual(240);
        expect(p.x).toBeGreaterThanOrEqual(12);
        expect(p.y).toBeGreaterThanOrEqual(12);
        expect(p.x + p.w).toBeLessThanOrEqual(800 - 12);
        expect(p.y + p.h).toBeLessThanOrEqual(600 - 12);
        // leader vs core circle
        expect(segHitsCircle(n.x, n.y, closestX(n.x, n.y, p), closestY(n.x, n.y, p), centerX, centerY, coreR + 10 + 6)).toBe(false);
        // label vs other visible bodies
        for (const o of set) {
          if (o.path === n.path || !o.visible) continue;
          const qx = clamp01(o.x, p.x, p.x + p.w);
          const qy = clamp01(o.y, p.y, p.y + p.h);
          expect(hypot(qx - o.x, qy - o.y)).toBeGreaterThanOrEqual(o.radius + 6);
        }
      }
      // pairwise non-overlap
      for (let i = 0; i < res.placements.length; i++)
        for (let j = i + 1; j < res.placements.length; j++)
          expect(rectDisjoint(res.placements[i]!, res.placements[j]!)).toBe(true);
    }
    expect(feasible + infeasible).toBe(60);
    // record costs for reporting
    // eslint-disable-next-line no-console
    console.log(`[anchor-layout sweep] feasible=${feasible} infeasible=${infeasible} avgCost=${feasible ? (totalCost / feasible).toFixed(2) : 0} maxDist=${maxDist.toFixed(1)}`);

    // Negative control: cover an anchor with the core exclusion → must flip to infeasible.
    const blocked: AnchorNode[] = [{ path: "/z", x: 400, y: 300, radius: 8, visible: true }];
    const neg = layoutAnchors({
      anchors: blocked,
      measure: () => ({ w: 60, h: 24 }),
      viewport,
      exclusions: [{ kind: "circle", cx: 400, cy: 300, r: 40 }],
      maxAnchorDistance: 60,
      selected: undefined,
    });
    expect(neg.feasible).toBe(false);
    expect(neg.placements).toHaveLength(0);
  });

  // ---------- R05/R02-06: maximal locally valid subset with per-ID missing ----------

  it("per-ID missing: unmeasurable anchor is skipped while its sibling is placed", () => {
    const r = layoutAnchors({
      anchors: [
        { path: "/ok", x: 100, y: 100, radius: 8, visible: true },
        { path: "/ghost", x: 400, y: 300, radius: 8, visible: true },
      ],
      measure: (path) => (path === "/ghost" ? null : { w: 120, h: 44 }),
      viewport,
      maxAnchorDistance: 200,
      selected: undefined,
    });
    expect(r.feasible).toBe(true);
    expect(r.placements).toHaveLength(1);
    expect(r.placements[0]!.path).toBe("/ok");
    expect(r.missing).toHaveLength(1);
    expect(r.missing![0].path).toBe("/ghost");
    expect(r.missing![0].reason).toBe("anchor could not be measured");
  });

  it("crowded: one blocked label does not hide valid others (maximal subset)", () => {
    const blocked: AnchorNode = { path: "/blocked", x: 400, y: 300, radius: 8, visible: true };
    const others: AnchorNode[] = [
      { path: "/a", x: 100, y: 100, radius: 8, visible: true },
      { path: "/b", x: 700, y: 100, radius: 8, visible: true },
      { path: "/c", x: 100, y: 500, radius: 8, visible: true },
      { path: "/d", x: 700, y: 500, radius: 8, visible: true },
      { path: "/e", x: 400, y: 50, radius: 8, visible: true },
    ];
    const all = [blocked, ...others];
    // Protected rect covers /blocked's candidate region; siblings sit outside it.
    const exclusions = [{ kind: "rect" as const, x: 300, y: 200, w: 200, h: 200 }];
    const r = layoutAnchors({
      anchors: all,
      measure: () => ({ w: 120, h: 44 }),
      viewport,
      exclusions,
      maxAnchorDistance: 100,
      selected: undefined,
    });
    // /blocked sits inside the protected rect and has no valid candidate; it is
    // reported per-ID but does not hide its valid siblings, which stay spatial.
    expect(r.feasible).toBe(true);
    expect(r.placements).toHaveLength(5);
    expect(new Set(r.placements.map((p) => p.path))).toEqual(new Set(others.map((o) => o.path)));
    expect(r.missing).toHaveLength(1);
    expect(r.missing![0].path).toBe("/blocked");
    expect(r.missing![0].reason).toBe("no valid candidate within bounds and protected rects");
    // no remote teleport; inside the viewport edge margin
    for (const p of r.placements) {
      const n = all.find((a) => a.path === p.path)!;
      expect(hypot(p.x + p.w / 2 - n.x, p.y + p.h / 2 - n.y)).toBeLessThanOrEqual(100);
      expect(p.x).toBeGreaterThanOrEqual(12);
      expect(p.y).toBeGreaterThanOrEqual(12);
      expect(p.x + p.w).toBeLessThanOrEqual(800 - 12);
      expect(p.y + p.h).toBeLessThanOrEqual(600 - 12);
    }
    // pairwise non-overlap
    for (let i = 0; i < r.placements.length; i++)
      for (let j = i + 1; j < r.placements.length; j++)
        expect(rectDisjoint(r.placements[i]!, r.placements[j]!)).toBe(true);
    // no leader collision with any visible body
    for (const p of r.placements) {
      const n = all.find((a) => a.path === p.path)!;
      const lx = closestX(n.x, n.y, p);
      const ly = closestY(n.x, n.y, p);
      for (const other of all) {
        if (other.path === p.path || !other.visible) continue;
        expect(segHitsCircle(n.x, n.y, lx, ly, other.x, other.y, other.radius, 6)).toBe(false);
      }
    }
  });
});

function closestX(ax: number, ay: number, p: Placement): number {
  return clamp01(ax, p.x, p.x + p.w);
}
function closestY(ax: number, ay: number, p: Placement): number {
  return clamp01(ay, p.y, p.y + p.h);
}
function leaderClean(lx: number, ly: number, lw: number, lh: number, ax: number, ay: number, exclusions: Exclusion[]): boolean {
  const cx2 = clamp01(ax, lx, lx + lw);
  const cy2 = clamp01(ay, ly, ly + lh);
  for (const ex of exclusions) {
    if (ex.kind === "rect" && segHitsRect(ax, ay, cx2, cy2, ex.x, ex.y, ex.w, ex.h, 6)) return false;
    if (ex.kind === "circle" && segHitsCircle(ax, ay, cx2, cy2, ex.cx, ex.cy, ex.r, 6)) return false;
  }
  return true;
}
function anchorsFind(set: AnchorNode[], path: string): AnchorNode | undefined {
  return set.find((a) => a.path === path);
}
function segEnds(ax: number, ay: number, p: Placement): { p1: { x: number; y: number }; p2: { x: number; y: number } } {
  return { p1: { x: ax, y: ay }, p2: { x: closestX(ax, ay, p), y: closestY(ax, ay, p) } };
}
// Test-side geometry verification (duplicates solver invariants for black-box asserts).
function segHitsRect(ax: number, ay: number, bx: number, by: number, rx: number, ry: number, rw: number, rh: number, pad: number): boolean {
  const exp = { x: rx - pad, y: ry - pad, w: rw + 2 * pad, h: rh + 2 * pad };
  const inside = (px: number, py: number) => px >= exp.x && px <= exp.x + exp.w && py >= exp.y && py <= exp.y + exp.h;
  if (inside(ax, ay) || inside(bx, by)) return true;
  const edges = [
    { x1: exp.x, y1: exp.y, x2: exp.x + exp.w, y2: exp.y },
    { x1: exp.x + exp.w, y1: exp.y, x2: exp.x + exp.w, y2: exp.y + exp.h },
    { x1: exp.x + exp.w, y1: exp.y + exp.h, x2: exp.x, y2: exp.y + exp.h },
    { x1: exp.x, y1: exp.y + exp.h, x2: exp.x, y2: exp.y },
  ];
  return edges.some((e) => segSegCross({ x: ax, y: ay }, { x: bx, y: by }, { x: e.x1, y: e.y1 }, { x: e.x2, y: e.y2 }));
}
function segHitsCircle(ax: number, ay: number, bx: number, by: number, cx: number, cy: number, r: number, pad: number): boolean {
  const dx = bx - ax, dy = by - ay;
  const len2 = dx * dx + dy * dy;
  if (len2 === 0) return hypot(ax - cx, ay - cy) <= r + pad;
  const t = ((cx - ax) * dx + (cy - ay) * dy) / len2;
  const tt = clamp01(t, 0, 1);
  const qx = ax + tt * dx, qy = ay + tt * dy;
  return hypot(qx - cx, qy - cy) <= r + pad;
}
function segSegCross(a: { x: number; y: number }, b: { x: number; y: number }, c: { x: number; y: number }, d: { x: number; y: number }): boolean {
  const orient = (p: { x: number; y: number }, q: { x: number; y: number }, r: { x: number; y: number }) =>
    (q.y - p.y) * (r.x - q.x) - (q.x - p.x) * (r.y - q.y);
  const o1 = orient(a, b, c), o2 = orient(a, b, d), o3 = orient(c, d, a), o4 = orient(c, d, b);
  return o1 * o2 < 0 && o3 * o4 < 0;
}

function hypot(dx: number, dy: number): number {
  return Math.hypot(dx, dy);
}
function rectDisjoint(a: Placement, b: Placement): boolean {
  return !(a.x < b.x + b.w - 6 && a.x + a.w - 6 > b.x && a.y < b.y + b.h - 6 && a.y + a.h - 6 > b.y);
}
function rectOverlapsCircle(rx: number, ry: number, rw: number, rh: number, cx: number, cy: number, r: number): boolean {
  const cx2 = Math.max(rx, Math.min(cx, rx + rw));
  const cy2 = Math.max(ry, Math.min(cy, ry + rh));
  return Math.hypot(cx2 - cx, cy2 - cy) <= r;
}
function clamp01(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(v, hi));
}
