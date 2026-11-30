// @test:SCENE-STATE
import { describe, expect, it } from "bun:test";
import { PerspectiveCamera, Vector3 } from "three";
import {
  evaluateWorld,
  evaluatePose,
  blendPose,
  type EvaluatedPose,
  type PoseBlend,
  type SceneFrame,
} from "../../src/public/spatial";
import { destinations } from "../../src/public/orbit";
import { createFlatProjector, type SceneNode } from "../../src/public/spatial";
import { orbits } from "../../src/public/spatial-art";

const ease = (n: number) => { const t = Math.max(0, Math.min(1, n)); return t * t * (3 - 2 * t); };
const mix = (a: number, b: number, t: number): number => a + (b - a) * t;

const frame = (overrides: Partial<SceneFrame> = {}): SceneFrame => ({
  elapsed: 12000,
  aim: [0, 0],
  dive: 0,
  motion: true,
  ...overrides,
});

function mockContext() {
  const calls: unknown[][] = [];
  const ctx = {
    calls,
    save() { calls.push(["save"]); },
    restore() { calls.push(["restore"]); },
    setTransform(...args: unknown[]) { calls.push(["setTransform", args]); },
    clearRect(...args: unknown[]) { calls.push(["clearRect", args]); },
    beginPath() { calls.push(["beginPath"]); },
    arc(x: number, y: number, r: number) { calls.push(["arc", x, y, r]); },
    ellipse(...args: unknown[]) { calls.push(["ellipse", args]); },
    translate(...args: unknown[]) { calls.push(["translate", args]); },
    moveTo(...args: unknown[]) { calls.push(["moveTo", args]); },
    lineTo(...args: unknown[]) { calls.push(["lineTo", args]); },
    closePath() { calls.push(["closePath"]); },
    fill() { calls.push(["fill"]); },
    stroke() { calls.push(["stroke"]); },
    createRadialGradient() { return { addColorStop() {} }; },
    createPattern() { return null; },
    get fillStyle() { return ""; },
    set fillStyle(_: unknown) { calls.push(["fillStyle", _]); },
    get strokeStyle() { return ""; },
    set strokeStyle(_: unknown) { calls.push(["strokeStyle", _]); },
    get lineWidth() { return 0; },
    set lineWidth(_: unknown) { calls.push(["lineWidth", _]); },
  };
  return ctx as unknown as CanvasRenderingContext2D;
}

function poseJson(p: EvaluatedPose) {
  return {
    eye: [p.eye.x, p.eye.y, p.eye.z],
    focus: [p.focus.x, p.focus.y, p.focus.z],
    cx: p.cx, cy: p.cy, dive: p.dive, approach: p.approach,
    bodies: p.bodies.map((b) => [b.path, b.position.x, b.position.y, b.position.z, b.orbitRadius]),
  };
}

function expectPoseClose(actual: EvaluatedPose, expected: EvaluatedPose) {
  expect(actual.eye.x).toBeCloseTo(expected.eye.x, 4);
  expect(actual.eye.y).toBeCloseTo(expected.eye.y, 4);
  expect(actual.eye.z).toBeCloseTo(expected.eye.z, 4);
  expect(actual.focus.x).toBeCloseTo(expected.focus.x, 4);
  expect(actual.focus.y).toBeCloseTo(expected.focus.y, 4);
  expect(actual.focus.z).toBeCloseTo(expected.focus.z, 4);
  expect(actual.dive).toBeCloseTo(expected.dive, 4);
  expect(actual.bodies).toHaveLength(expected.bodies.length);
  for (let i = 0; i < actual.bodies.length; i++) {
    const a = actual.bodies[i]!;
    const e = expected.bodies[i]!;
    expect(a.position.x).toBeCloseTo(e.position.x, 4);
    expect(a.position.y).toBeCloseTo(e.position.y, 4);
    expect(a.position.z).toBeCloseTo(e.position.z, 4);
  }
}

describe("scene state evaluator (one true world)", () => {
  it("evaluates a single world shared by both renderers", () => {
    const world = evaluateWorld(frame(), 800 / 600);
    expect(world.bodies).toHaveLength(4);
    expect(world.bodies.map((b) => b.path)).toEqual(destinations.map((d) => d.path));
    for (const b of world.bodies) {
      expect(Number.isFinite(b.position.x)).toBe(true);
      expect(Number.isFinite(b.position.y)).toBe(true);
      expect(Number.isFinite(b.position.z)).toBe(true);
      expect(b.orbitRadius).toBeGreaterThan(0);
    }
    expect(Number.isFinite(world.eye.x)).toBe(true);
    expect(Number.isFinite(world.focus.x)).toBe(true);
    expect(typeof world.cx).toBe("number");
    expect(typeof world.cy).toBe("number");
  });

  it("is deterministic for identical input", () => {
    expect(poseJson(evaluateWorld(frame(), 1))).toEqual(poseJson(evaluateWorld(frame(), 1)));
  });

  it("single camera source: idle eye sits on the view axis, focus at origin", () => {
    const world = evaluateWorld(frame(), 800 / 600);
    expect(world.focus).toEqual(new Vector3(0, 0, 0));
    expect(world.eye.x).toBeCloseTo(0, 0);
    expect(world.eye.y).toBeCloseTo(0, 0);
    expect(world.eye.z).toBeGreaterThan(0);
  });
});

describe("blendPose (retarget from evaluated pose)", () => {
  const from: EvaluatedPose = evaluateWorld(frame({ selected: "/" }), 1);
  const to: EvaluatedPose = evaluateWorld(frame({ selected: "/ekosistem", dive: 1 }), 1);
  const blend: PoseBlend = blendPose(from, to);

  it("t=0 is exactly the retarget pose (no teleport)", () => {
    expect(poseJson(blend.at(0))).toEqual(poseJson(from));
  });

  it("t=1 is exactly the target pose", () => {
    expectPoseClose(blend.at(1), to);
  });

  it("t=0.5 is the midpoint between poses", () => {
    const mid = blend.at(0.5);
    expect(mid.eye.x).toBeCloseTo((from.eye.x + to.eye.x) / 2, 4);
    expect(mid.eye.y).toBeCloseTo((from.eye.y + to.eye.y) / 2, 4);
    expect(mid.bodies[0]!.position.x).toBeCloseTo((from.bodies[0]!.position.x + to.bodies[0]!.position.x) / 2, 4);
    expect(mid.bodies[0]!.position.z).toBeCloseTo((from.bodies[0]!.position.z + to.bodies[0]!.position.z) / 2, 4);
  });

  it("velocity is the per-unit eye/focus delta", () => {
    expect(blend.velocity.eye.x).toBeCloseTo(to.eye.x - from.eye.x, 4);
    expect(blend.velocity.eye.z).toBeCloseTo(to.eye.z - from.eye.z, 4);
    expect(blend.velocity.focus.x).toBeCloseTo(to.focus.x - from.focus.x, 4);
  });
});

describe("fromPose / poseBlend retarget continuity (R14)", () => {
  const fromPose: EvaluatedPose = evaluatePose(frame({ selected: "/", dive: 0 }), 1);

  it("poseBlend 0 returns the retarget pose exactly, not the frame target", () => {
    const target = evaluatePose(frame({ selected: "/demo", dive: 1 }), 1);
    const retargeted = evaluatePose({ ...frame({ selected: "/demo", dive: 1 }), fromPose, poseBlend: 0 }, 1);
    expect(poseJson(retargeted)).toEqual(poseJson(fromPose));
    expect(poseJson(retargeted)).not.toEqual(poseJson(target));
  });

  it("poseBlend 1 returns the evaluated frame target", () => {
    const target = evaluatePose(frame({ selected: "/demo", dive: 1 }), 1);
    const blended = evaluatePose({ ...frame({ selected: "/demo", dive: 1 }), fromPose, poseBlend: 1 }, 1);
    expectPoseClose(blended, target);
  });

  it("poseBlend without fromPose evaluates the frame target unchanged", () => {
    const target = evaluatePose(frame({ selected: "/tentang-sistem", dive: 0.6 }), 1);
    const blended = evaluatePose({ ...frame({ selected: "/tentang-sistem", dive: 0.6 }), poseBlend: 0.5 }, 1);
    expectPoseClose(blended, target);
  });
});

describe("createFlatProjector exposes live pose()", () => {
  it("pose() is undefined before render, then reports the evaluated pose", () => {
    const p = createFlatProjector();
    p.resize(800, 600);
    expect(p.pose()).toBeUndefined();
    const ctx = mockContext();
    p.render(frame(), ctx, 800, 600);
    const pose = p.pose();
    expect(pose).toBeDefined();
    expect(pose!.bodies).toHaveLength(4);
    expect(Number.isFinite(pose!.eye.x)).toBe(true);
    expect(Number.isFinite(pose!.focus.x)).toBe(true);
  });

  it("renders projected nodes from the evaluated world", () => {
    const p = createFlatProjector();
    p.resize(800, 600);
    const ctx = mockContext();
    const nodes = p.render(frame(), ctx, 800, 600) as SceneNode[];
    expect(nodes).toHaveLength(4);
    expect(nodes.map((node) => node.path)).toEqual(destinations.map((d) => d.path));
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

  it("is deterministic with no DOM requirement for textures", () => {
    const p = createFlatProjector();
    p.resize(800, 600);
    const ctx = mockContext();
    expect(p.render(frame(), ctx, 800, 600)).toEqual(p.render(frame(), ctx, 800, 600));
  });
});
