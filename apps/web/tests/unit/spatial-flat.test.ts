import { describe, expect, it } from "bun:test";
import { PerspectiveCamera, Vector3 } from "three";
import { orbitPosition, tau, orbits, coreRadius } from "../../src/public/spatial-art";
import { createFlatProjector, type SceneFrame, type SceneNode } from "../../src/public/spatial";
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

type DrawCall = { op: "arc"; x: number; y: number; r: number } | { op: "ellipse"; args: unknown[] } | { op: string; args: unknown[] };

function mockContext() {
  const calls: DrawCall[] = [];
  const record = (op: string, args: unknown[]) => calls.push({ op, args });
  const ctx = {
    calls,
    save() { record("save", []); },
    restore() { record("restore", []); },
    setTransform(...args: unknown[]) { record("setTransform", args); },
    clearRect(...args: unknown[]) { record("clearRect", args); },
    beginPath() { record("beginPath", []); },
    arc(x: number, y: number, r: number) { record("arc", [x, y, r]); },
    ellipse(...args: unknown[]) { record("ellipse", args); },
    translate(...args: unknown[]) { record("translate", args); },
    moveTo(...args: unknown[]) { record("moveTo", args); },
    lineTo(...args: unknown[]) { record("lineTo", args); },
    closePath() { record("closePath", []); },
    fill() { record("fill", []); },
    stroke() { record("stroke", []); },
    createRadialGradient() { return { addColorStop() {} }; },
    get fillStyle() { return ""; },
    set fillStyle(_: unknown) { record("fillStyle", []); },
    get strokeStyle() { return ""; },
    set strokeStyle(_: unknown) { record("strokeStyle", []); },
    get lineWidth() { return 0; },
    set lineWidth(_: unknown) { record("lineWidth", []); },
  };
  return ctx as unknown as CanvasRenderingContext2D;
}

// Assertion-only mirror of the projector camera; shares three's PerspectiveCamera,
// not an independent approximation.
function screenZ(w: number, h: number, index: number): number {
  const aspect = w / h;
  const portrait = 1 - ease((aspect - .97) / .61);
  const cx = .5, cy = .5;
  const camera = new PerspectiveCamera(35, 1, .023, 65);
  camera.setViewOffset(w, h, (.5 - cx) * w, (.5 - cy) * h, w, h);
  camera.position.set(0, 0, 11.7 * Math.max(1, .79 / aspect));
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld();
  const orbit = orbits[index]!;
  const target = destinations[index]!;
  const t = mix(orbit[4], orbit[5], portrait) + 12000 / (target.period * 2350) * tau;
  const p = orbitPosition(orbit, t + orbit[3] * Math.sin(t), new Vector3());
  return new Vector3().copy(p).project(camera).z;
}

describe("createFlatProjector", () => {
  it("exposes resize, render, core", () => {
    const p = createFlatProjector();
    expect(typeof p.resize).toBe("function");
    expect(typeof p.render).toBe("function");
    expect(typeof p.core).toBe("function");
    expect(p.core()).toBeUndefined();
  });

  it("renders one node per destination without canvas or WebGL", () => {
    const p = createFlatProjector();
    p.resize(800, 600);
    const ctx = mockContext();
    const nodes = p.render(frame(), ctx, 800, 600);
    expect(nodes).toHaveLength(4);
    expect(nodes.map((node) => node.path)).toEqual(["/tentang-sistem", "/ekosistem", "/cara-kerja", "/demo"]);
    for (const node of nodes) {
      expect(typeof node.x).toBe("number");
      expect(typeof node.y).toBe("number");
      expect(node.radius).toBeGreaterThan(0);
      expect(typeof node.visible).toBe("boolean");
      expect(node.x).toBeGreaterThanOrEqual(0);
      expect(node.x).toBeLessThanOrEqual(800);
      expect(node.y).toBeGreaterThanOrEqual(0);
      expect(node.y).toBeLessThanOrEqual(600);
    }
  });

  it("is deterministic", () => {
    const p = createFlatProjector();
    p.resize(800, 600);
    expect(p.render(frame(), mockContext(), 800, 600)).toEqual(p.render(frame(), mockContext(), 800, 600));
  });

  it("scales positions with the draw surface", () => {
    const p = createFlatProjector();
    p.resize(800, 600);
    const small = p.render(frame(), mockContext(), 800, 600);
    p.resize(1600, 1200);
    const big = p.render(frame(), mockContext(), 1600, 1200);
    for (let i = 0; i < 4; i++) {
      expect(big[i].x).toBeCloseTo(small[i].x * 2, 0);
      expect(big[i].y).toBeCloseTo(small[i].y * 2, 0);
      expect(big[i].radius).toBeCloseTo(small[i].radius * 2, 0);
    }
  });

  it("core is undefined before first render, then reports the projected origin", () => {
    const p = createFlatProjector();
    p.resize(800, 600);
    expect(p.core()).toBeUndefined();
    const ctx = mockContext();
    p.render(frame(), ctx, 800, 600);
    const c = p.core();
    expect(c).toBeDefined();
    expect(c!.x).toBeGreaterThanOrEqual(0);
    expect(c!.x).toBeLessThanOrEqual(800);
    expect(c!.y).toBeGreaterThanOrEqual(0);
    expect(c!.y).toBeLessThanOrEqual(600);
    expect(c!.radius).toBeGreaterThan(0);

    const camera = new PerspectiveCamera(35, 1, .023, 65);
    camera.setViewOffset(800, 600, 0, 0, 800, 600);
    camera.position.set(0, 0, 11.7);
    camera.lookAt(0, 0, 0);
    camera.updateMatrixWorld();
    const screen = new Vector3().set(0, 0, 0).project(camera);
    const right = new Vector3().setFromMatrixColumn(camera.matrixWorld, 0);
    const edge = new Vector3().set(0, 0, 0).addScaledVector(right, coreRadius).project(camera);
    expect(c!.x).toBeCloseTo((.5 + screen.x / 2) * 800, 0);
    expect(c!.y).toBeCloseTo((.5 - screen.y / 2) * 600, 0);
    expect(c!.radius).toBeCloseTo(Math.abs(edge.x - screen.x) * 800 / 2, 0);
  });

  it("draws tracks first, then bodies farthest first", () => {
    const p = createFlatProjector();
    p.resize(800, 600);
    const ctx = mockContext();
    const nodes = p.render(frame(), ctx, 800, 600) as SceneNode[];
    const calls = ctx.calls;
     const trackLines = calls.filter((call) => call.op === "lineTo");
    const arcs = calls.filter((call): call is { op: "arc"; args: [number, number, number] } => call.op === "arc");
     expect(trackLines.length).toBeGreaterThan(100);
     expect(arcs.length).toBe(nodes.filter(node => node.visible).length + 1);
     expect(calls.indexOf(trackLines.at(-1)!)).toBeLessThan(calls.indexOf(arcs[0]));

     const ordered = arcs.flatMap((arc) => {
      const [ax, ay, ar] = arc.args!;
      const hit = nodes.find((node) => Math.hypot(node.x - ax, node.y - ay) < 1 && Math.abs(node.radius - ar) < 1);
       return hit ? [{ z: screenZ(800, 600, destinations.findIndex(({ path }) => path === hit.path)) }] : [];
    });
    for (let i = 1; i < ordered.length; i++) {
      expect(ordered[i - 1].z).toBeGreaterThanOrEqual(ordered[i].z);
    }
  });

  it("handles a dive frame without crashing", () => {
    const p = createFlatProjector();
    p.resize(800, 600);
    const nodes = p.render({ ...frame(), selected: "/tentang-sistem", dive: 0.6 }, mockContext(), 800, 600);
    expect(nodes).toHaveLength(4);
    expect(p.core()!.x).toBeGreaterThanOrEqual(0);
  });
});
