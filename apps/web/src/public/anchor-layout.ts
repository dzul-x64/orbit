export type AnchorNode = { path: string; x: number; y: number; radius: number; visible: boolean };

type RectExclusion = { kind: "rect"; x: number; y: number; w: number; h: number };
type CircleExclusion = { kind: "circle"; cx: number; cy: number; r: number };
export type Exclusion = RectExclusion | CircleExclusion;

export type Placement = {
  path: string;
  x: number;   // label top-left, field space
  y: number;
  w: number;
  h: number;
  anchorX: number;
  anchorY: number;
};

export type MissingDestination = { path: string; reason: string };

export type AnchorLayoutResult = {
  placements: Placement[];
  feasible: boolean; // false => complete placement impossible; caller hides labels / uses compact nav
  cost?: number;     // objective cost of the returned subset (full assignment when feasible)
  missing?: MissingDestination[]; // per-ID destinations that could not be placed and why; empty when feasible
};

// Caller contract: when `feasible` is false, `placements` holds the maximal
// locally valid subset and `missing` lists each destination that could not be
// placed with its reason. Expose per-destination: place result.placements by
// path, render each entry in result.missing as an occluded/edge proxy instead
// of collapsing the whole navigation. Do not treat !feasible as "place nothing".

const PAD = 6; // hard separation between labels and protected bodies / UI
const EDGE = 12; // viewport edge margin for labels
const PREV_WEIGHT = 0.5; // how strongly previous placement pulls (stability)
const MAX_CANDIDATES = 8; // per-label candidate bound keeps the search small
const MAX_NODES = 5000; // deterministic node budget for the bounded subset search

const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(n, hi));
const hypot = (dx: number, dy: number) => Math.hypot(dx, dy);

function rectOverlaps(a: { x: number; y: number; w: number; h: number }, b: { x: number; y: number; w: number; h: number }, pad = 0): boolean {
  // True when the rects intersect with `pad` of clearance required between them.
  return !(a.x >= b.x + b.w + pad || a.x + a.w + pad <= b.x || a.y >= b.y + b.h + pad || a.y + a.h + pad <= b.y);
}

function rectOverlapsCircle(rx: number, ry: number, rw: number, rh: number, cx: number, cy: number, r: number, pad = 0): boolean {
  const cx2 = Math.max(rx, Math.min(cx, rx + rw));
  const cy2 = Math.max(ry, Math.min(cy, ry + rh));
  return hypot(cx2 - cx, cy2 - cy) <= r + pad;
}

// Closest point on label rect to the anchor, then the leader segment from anchor
// to that closest point. A leader is invalid if it passes through another body's
// circle or through another label's rect.
function leaderCrossesBody(ax: number, ay: number, lx: number, ly: number, lw: number, lh: number, body: { x: number; y: number; radius: number }, pad = 0): boolean {
  const px = clamp(ax, lx, lx + lw);
  const py = clamp(ay, ly, ly + lh);
  // Distance from body centre to the segment anchor->(px,py).
  const dx = px - ax;
  const dy = py - ay;
  const len2 = dx * dx + dy * dy;
  if (len2 === 0) return hypot(ax - body.x, ay - body.y) <= body.radius + pad;
  const t = ((body.x - ax) * dx + (body.y - ay) * dy) / len2;
  const tt = clamp(t, 0, 1);
  const qx = ax + tt * dx;
  const qy = ay + tt * dy;
  return hypot(qx - body.x, qy - body.y) <= body.radius + pad;
}

type Candidate = { x: number; y: number; anchorX: number; anchorY: number; score: number };

type Point = readonly [number, number];
type Segment = readonly [Point, Point];
const leader = (p: Placement): Segment => [[p.anchorX, p.anchorY], [clamp(p.anchorX, p.x, p.x + p.w), clamp(p.anchorY, p.y, p.y + p.h)]];

function crosses([a, b]: Segment, [c, d]: Segment): boolean {
  const side = (p: Point, q: Point, r: Point) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
  return [0, 1].every(i => Math.max(Math.min(a[i]!, b[i]!), Math.min(c[i]!, d[i]!)) <= Math.min(Math.max(a[i]!, b[i]!), Math.max(c[i]!, d[i]!))) &&
    side(a, b, c) * side(a, b, d) <= 0 && side(c, d, a) * side(c, d, b) <= 0;
}

function hitsRect(s: Segment, { x, y, w, h }: Pick<Placement, "x" | "y" | "w" | "h">): boolean {
  const corners: Point[] = [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
  return s.some(([px, py]) => px >= x && px <= x + w && py >= y && py <= y + h) || corners.some((p, i) => crosses(s, [p, corners[(i + 1) % 4]!]));
}

function candidatesFor(node: AnchorNode, w: number, h: number, viewport: { w: number; h: number }, maxAnchorDistance: number): Candidate[] {
  // Oversize label can never fit inside the viewport with the edge margin.
  if (w > viewport.w - 2 * EDGE || h > viewport.h - 2 * EDGE) return [];
  const gap = node.radius + 14;
  const cx = node.x;
  const cy = node.y;
  const ring1 = gap;
  const ring2 = gap * 2.95;
  const ring3 = gap * 4.25;
  const base: [number, number][] = [
    [cx + ring1, cy], // right
    [cx - ring1 - w, cy], // left
    [cx, cy + ring1], // below
    [cx, cy - ring1 - h], // above
    [cx + ring1, cy + ring1], // below-right
    [cx - ring1 - w, cy + ring1], // below-left
    [cx + ring1, cy - ring1 - h], // above-right
    [cx - ring1 - w, cy - ring1 - h], // above-left
    [cx - w / 2, cy], // centred on anchor
    // Outer concentric escape ring when two satellites pass near each other or near core
    [cx + ring2, cy - h * 0.5],
    [cx - ring2 - w, cy - h * 0.5],
    [cx - w * 0.5, cy + ring2],
    [cx - w * 0.5, cy - ring2 - h],
    [cx + ring2, cy + ring2 * 0.75],
    [cx - ring2 - w, cy + ring2 * 0.75],
    [cx + ring2, cy - ring2 * 0.75 - h],
    [cx - ring2 - w, cy - ring2 * 0.75 - h],
    [cx + ring3, cy - h * 0.5],
    [cx - ring3 - w, cy - h * 0.5],
    [cx - w * 0.5, cy + ring3],
    [cx - w * 0.5, cy - ring3 - h],
  ];
  const seen = new Set<string>();
  const out: Candidate[] = [];
  for (const [lx, ly] of base) {
    const x = clamp(lx, EDGE, viewport.w - EDGE - w);
    const y = clamp(ly, EDGE, viewport.h - EDGE - h);
    const key = `${x.toFixed(1)},${y.toFixed(1)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    // Bounded locality: label centre must stay within maxAnchorDistance of its anchor.
    if (hypot(x + w / 2 - cx, y + h / 2 - cy) > maxAnchorDistance) continue;
    out.push({ x, y, anchorX: cx, anchorY: cy, score: 0 });
  }
  return out;
}

function candidateValid(c: Candidate, w: number, h: number, node: AnchorNode, others: AnchorNode[], exclusions: Exclusion[]): boolean {
  const label = { x: c.x, y: c.y, w, h };
  const line = leader({ ...label, path: node.path, anchorX: node.x, anchorY: node.y });
  for (const ex of exclusions) {
    if (ex.kind === "rect") {
      if (rectOverlaps(label, ex, PAD) || hitsRect(line, ex)) return false;
    } else {
      if (rectOverlapsCircle(c.x, c.y, w, h, ex.cx, ex.cy, ex.r, PAD)) return false;
      // A near-side moon may project over the core. Its leader can exit its silhouette, not cross it from outside.
      if (hypot(node.x - ex.cx, node.y - ex.cy) > ex.r && leaderCrossesBody(node.x, node.y, c.x, c.y, w, h, { x: ex.cx, y: ex.cy, radius: ex.r })) return false;
    }
  }
  // Must not cover another visible body (decorative occlusion); own anchor is allowed.
  for (const other of others) {
    if (other.path === node.path || !other.visible) continue;
    const closestX = clamp(other.x, c.x, c.x + w);
    const closestY = clamp(other.y, c.y, c.y + h);
    if (hypot(closestX - other.x, closestY - other.y) < other.radius + PAD) return false;
  }
  return true;
}

function individualScore(c: Candidate, w: number, h: number, selected: boolean, previous: { x: number; y: number } | undefined): number {
  const dAnchor = hypot(c.x + w / 2 - c.anchorX, c.y + h / 2 - c.anchorY);
  let score = dAnchor + .6 * hypot(clamp(c.anchorX, c.x, c.x + w) - c.anchorX, clamp(c.anchorY, c.y, c.y + h) - c.anchorY);
  if (previous) score += hypot(c.x - previous.x, c.y - previous.y) * (selected ? 3 : PREV_WEIGHT);
  return score;
}

export function layoutAnchors({
  anchors,
  measure,
  viewport,
  exclusions = [],
  selected,
  previous,
  maxAnchorDistance = Math.min(400, Math.min(viewport.w, viewport.h) * 0.55),
}: {
  anchors: AnchorNode[];
  measure: (path: string) => { w: number; h: number } | null;
  viewport: { w: number; h: number };
  exclusions?: Exclusion[];
  selected: string | undefined;
  previous?: readonly Placement[];
  maxAnchorDistance?: number;
}): AnchorLayoutResult {
  const prevByPath = new Map<string, { x: number; y: number }>();
  for (const p of previous ?? []) prevByPath.set(p.path, { x: p.x, y: p.y });
  const nodeByPath = new Map<string, AnchorNode>();
  for (const n of anchors) nodeByPath.set(n.path, n);

  // Per-label valid candidates (hard validity, ignoring other labels). An anchor
  // that cannot be measured, or that has no valid candidate within bounds and
  // protected rects, can never be placed: record it as missing and keep placing
  // the rest instead of killing the whole assignment (the old all-or-nothing).
  const placeable: { path: string; w: number; h: number; selected: boolean; candidates: Candidate[] }[] = [];
  const missing: MissingDestination[] = [];
  for (const node of anchors) {
    // Invisible anchors are not placed; they are reported per-ID so the caller
    // can render an equivalent reachable link instead of collapsing navigation.
    if (!node.visible) {
      missing.push({ path: node.path, reason: "anchor not visible" });
      continue;
    }
    const m = measure(node.path);
    if (!m || m.w <= 0 || m.h <= 0) {
      missing.push({ path: node.path, reason: "anchor could not be measured" });
      continue;
    }
    const cands = candidatesFor(node, m.w, m.h, viewport, maxAnchorDistance)
      .filter((c) => candidateValid(c, m.w, m.h, node, anchors, exclusions));
    if (cands.length === 0) {
      missing.push({ path: node.path, reason: "no valid candidate within bounds and protected rects" });
      continue;
    }
    const nodePrev = prevByPath.get(node.path);
    for (const c of cands) {
      c.score = individualScore(c, m.w, m.h, selected === node.path, nodePrev);
    }
    cands.sort((a, b) => a.score - b.score || (a.x - b.x) || (a.y - b.y));
    placeable.push({ path: node.path, w: m.w, h: m.h, selected: selected === node.path, candidates: cands.slice(0, MAX_CANDIDATES) });
  }

  // Selected destination first (priority), then most-constrained first so the
  // bounded search places as many labels as possible before the node budget runs out.
  placeable.sort((a, b) => {
    if (a.selected && !b.selected) return -1;
    if (!a.selected && b.selected) return 1;
    return a.candidates.length - b.candidates.length || (a.path < b.path ? -1 : a.path > b.path ? 1 : 0);
  });

  const count = placeable.length;
  const bestPlacements: Placement[] = [];
  let bestCount = -1;
  let bestCost = Infinity;
  let remaining = MAX_NODES;

  const conflicts = (cand: Placement, prev: Placement): boolean =>
    rectOverlaps(cand, prev, PAD)
    || hitsRect(leader(cand), prev)
    || hitsRect(leader(prev), cand)
    || crosses(leader(cand), leader(prev));

  const leaderOk = (cand: Placement, node: AnchorNode): boolean => {
    for (const other of anchors) {
      if (other.path === node.path || !other.visible) continue;
      if (leaderCrossesBody(node.x, node.y, cand.x, cand.y, cand.w, cand.h, other, PAD)) return false;
    }
    return true;
  };

  // Bounded subset search. At each label we either place a compatible candidate
  // or skip it (recorded as missing). Objective: maximise placed count, then
  // minimise cost. A skipped destination never hides a valid sibling.
  // ponytail: exact maximum-subset branch-and-bound over skips when destinations
  // exceed ~12 or MAX_NODES is routinely exhausted; ceiling is MAX_NODES.
  const enumerate = (i: number, score: number, placedCount: number, placed: Placement[]): void => {
    if (remaining-- <= 0) return;
    if (placedCount + (count - i) < bestCount) return;
    if (i === count) {
      if (placedCount > bestCount || (placedCount === bestCount && score < bestCost)) {
        bestCount = placedCount;
        bestCost = score;
        bestPlacements.length = 0;
        bestPlacements.push(...placed);
      }
      return;
    }
    const entry = placeable[i]!;
    const node = nodeByPath.get(entry.path)!;
    for (let k = 0; k < entry.candidates.length; k++) {
      const c = entry.candidates[k]!;
      const cand: Placement = { path: entry.path, x: c.x, y: c.y, w: entry.w, h: entry.h, anchorX: c.anchorX, anchorY: c.anchorY };
      if (placed.some((p) => conflicts(cand, p))) continue;
      if (!leaderOk(cand, node)) continue;
      enumerate(i + 1, score + c.score, placedCount + 1, [...placed, cand]);
    }
    // skip: this destination stays missing; it does not hide other destinations
    enumerate(i + 1, score, placedCount, placed);
  };

  enumerate(0, 0, 0, []);

  const placedPaths = new Set(bestPlacements.map((p) => p.path));
  for (const entry of placeable) {
    if (!placedPaths.has(entry.path)) {
      missing.push({ path: entry.path, reason: "no compatible candidate without colliding with placed labels or protected rects" });
    }
  }

  // Complete placement means every placeable (visible + measurable + candidate)
  // anchor is placed, and at least one label is placed when anchors exist.
  // Invisible / unmeasurable / no-candidate anchors are listed in `missing` but
  // do not defeat feasibility: the caller renders the placed subset spatially
  // and unresolved IDs via equivalent reachable links. A lone anchor with no
  // valid candidate is still infeasible (empty placements).
  const allPlaced = placeable.every((entry) => placedPaths.has(entry.path));
  const feasible = allPlaced && (anchors.length === 0 || bestPlacements.length > 0);
  const result: AnchorLayoutResult = {
    placements: bestPlacements,
    feasible,
    missing,
  };
  if (feasible) result.cost = bestCost;
  return result;
}
