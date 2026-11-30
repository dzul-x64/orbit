import { describe, expect, it } from "bun:test";
import { bakeCallCount } from "../../src/public/spatial-art";
import { createFlatProjector, type SceneFrame } from "../../src/public/spatial";
import { destinations } from "../../src/public/orbit";

const ease = (n: number) => { const t = Math.max(0, Math.min(1, n)); return t * t * (3 - 2 * t); };
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

const frame = (overrides: Partial<SceneFrame> = {}): SceneFrame => ({
  elapsed: 12000,
  aim: [0, 0],
  dive: 0,
  motion: true,
  ...overrides,
});

type DrawCall = { op: string; args: unknown[] };

function mockContext() {
  const calls: DrawCall[] = [];
  const record = (op: string, args: unknown[]) => calls.push({ op, args });
  const ctx = {
    calls,
    beginPath() { record("beginPath", []); },
    arc(x: number, y: number, r: number) { record("arc", [x, y, r]); },
    ellipse(...args: unknown[]) { record("ellipse", args); },
    moveTo(...args: unknown[]) { record("moveTo", args); },
    lineTo(...args: unknown[]) { record("lineTo", args); },
    fill() { record("fill", []); },
    stroke() { record("stroke", []); },
    drawImage(...args: unknown[]) { record("drawImage", args); },
    createRadialGradient() { record("createRadialGradient", []); return { addColorStop() {} }; },
    setTransform(...args: unknown[]) { record("setTransform", args); },
    clearRect(...args: unknown[]) { record("clearRect", args); },
    get fillStyle() { return ""; },
    set fillStyle(_: unknown) { record("fillStyle", []); },
    get strokeStyle() { return ""; },
    set strokeStyle(_: unknown) { record("strokeStyle", []); },
    get lineWidth() { return 0; },
    set lineWidth(_: unknown) { record("lineWidth", []); },
  };
  return ctx as unknown as CanvasRenderingContext2D;
}

describe("createFlatProjector five-body matched render", () => {
  it("draws all five bodies (core + 4 satellites), none hidden, no gradient skin", () => {
    // Reset bake counter per fresh module state is not possible; assert count only grows by 5.
    const before = bakeCallCount();
    const p = createFlatProjector();
    p.resize(1440, 810);
    const ctx = mockContext();
    const nodes = p.render(frame(), ctx, 1440, 810);
    const calls = ctx.calls;

    const arcs = calls.filter((c): c is { op: "arc"; args: [number, number, number] } => c.op === "arc");
    // Core (drawn via coreProj) + 4 satellites = 5 arcs.
    expect(arcs.length).toBe(5);

    // Returned nodes are the 4 satellites.
    expect(nodes).toHaveLength(4);
    expect(nodes.map((n) => n.path)).toEqual(destinations.map((d) => d.path));
    for (const node of nodes) {
      expect(node.radius).toBeGreaterThan(0);
      expect(node.x).toBeGreaterThanOrEqual(0);
      expect(node.x).toBeLessThanOrEqual(1440);
      expect(node.y).toBeGreaterThanOrEqual(0);
      expect(node.y).toBeLessThanOrEqual(810);
    }

    // No per-body gradient skin is painted anywhere.
    expect(calls.some((c) => c.op === "createRadialGradient")).toBe(false);

    // All five canonical plates attempted a lazy bake (core + 4 satellites).
    expect(bakeCallCount() - before).toBe(5);
  });

  it("is deterministic across repeats", () => {
    const p = createFlatProjector();
    p.resize(1440, 810);
    const a = p.render(frame(), mockContext(), 1440, 810);
    const b = p.render(frame(), mockContext(), 1440, 810);
    expect(a).toEqual(b);
  });

  it("keeps core reported via core() matching the drawn core arc", () => {
    const p = createFlatProjector();
    p.resize(1440, 810);
    const ctx = mockContext();
    p.render(frame(), ctx, 1440, 810);
    const core = p.core();
    expect(core).toBeDefined();
    const arcs = ctx.calls.filter((c): c is { op: "arc"; args: [number, number, number] } => c.op === "arc");
    // Core is the largest arc drawn at the origin projection; at least one arc matches core.
    const match = arcs.find((arc) => Math.hypot(arc.args[0] - core!.x, arc.args[1] - core!.y) < 1 && Math.abs(arc.args[2] - core!.radius) < 1);
    expect(match).toBeDefined();
  });
});
