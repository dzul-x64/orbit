import { describe, expect, it } from "bun:test";
import { PerspectiveCamera, Vector3 } from "three";
import { evaluateWorld, type SceneFrame } from "../../src/public/spatial";
import { destinations } from "../../src/public/orbit";

const DESKTOP = { w: 800, h: 600 };
const MOBILE = { w: 375, h: 812 };
// Nonzero world-elapsed phases (orbital positions), not dive values.
const PHASES = [1000, 5000, 9000, 13000];
const SETTLE_DIVE = 1;
const JUST_BEFORE_SETTLE = 0.99;
// Continuity threshold: old `if (dive >= 1)` branch snapped eye/focus at dive=1
// (eye jump ~15+ units). Continuous late-approach blend keeps just-before vs
// at-settle well under 1 unit, so 1.5 cleanly separates red (old) from green (new).
const CONTINUITY = 1.5;

function frame(selected: string, elapsed: number, dive: number): SceneFrame {
  return { elapsed, aim: [0, 0], dive, motion: true, selected };
}

function cameraFor(w: number, h: number, eye: Vector3, focus: Vector3, cx: number, cy: number) {
  const camera = new PerspectiveCamera(35, w / h, 0.023, 65);
  camera.setViewOffset(w, h, (0.5 - cx) * w, (0.5 - cy) * h, w, h);
  camera.position.copy(eye);
  camera.lookAt(focus);
  camera.updateMatrixWorld();
  return camera;
}

function project(
  w: number,
  h: number,
  eye: Vector3,
  focus: Vector3,
  cx: number,
  cy: number,
  point: Vector3,
) {
  const camera = cameraFor(w, h, eye, focus, cx, cy);
  const screen = new Vector3().copy(point).project(camera);
  const x = (0.5 + screen.x / 2) * w;
  const y = (0.5 - screen.y / 2) * h;
  return { x, y, z: screen.z };
}

function inRange(v: number) {
  return v >= -1 && v <= 1;
}

function onScreen(w: number, h: number, p: { x: number; y: number; z: number }) {
  return inRange(p.z) && p.x >= 0 && p.x <= w && p.y >= 0 && p.y <= h;
}

describe("shared camera fit (all four satellites)", () => {
  it("frames all four satellites close and clear of the reading column at arrival", () => {
    for (const [route, index] of [["/tentang-sistem", 0], ["/ekosistem", 1], ["/cara-kerja", 2], ["/demo", 3]] as const) {
      for (const [w, h] of [[1440, 760], [360, 240]]) {
        for (const elapsed of PHASES) {
          const pose = evaluateWorld(frame(route, elapsed, 1), w / h);
          const body = pose.bodies[index]!;
          const camera = cameraFor(w, h, pose.eye, pose.focus, pose.cx, pose.cy);
          const center = body.position.clone().project(camera);
          const distance = pose.eye.distanceTo(body.position);
          expect(distance).toBeGreaterThan(body.orbitRadius);
          const radius = (h / 2) * body.orbitRadius / Math.sqrt(distance ** 2 - body.orbitRadius ** 2) / Math.tan((35 * Math.PI) / 360);
          expect((1 + center.x) * w / 2 - radius).toBeGreaterThan(w * .50);
          expect((1 + center.x) * w / 2 + radius).toBeLessThan(w);
        }
      }
    }
  });

  it("ekosistem (02) approaches body continuously and stays outside body", () => {
    for (const size of [DESKTOP, MOBILE]) {
      for (const elapsed of PHASES) {
        const aspect = size.w / size.h;
        const idle = evaluateWorld(frame("/ekosistem", elapsed, 0), aspect);
        const acq = evaluateWorld(frame("/ekosistem", elapsed, 0.5), aspect);
        const abody = acq.bodies[1]!;
        const idleBody = idle.bodies[1]!;
        expect(acq.eye.distanceTo(abody.position)).toBeLessThan(idle.eye.distanceTo(idleBody.position));
        expect(acq.eye.distanceTo(abody.position)).toBeGreaterThan(abody.orbitRadius);

        const before = evaluateWorld(frame("/ekosistem", elapsed, JUST_BEFORE_SETTLE), aspect);
        const at = evaluateWorld(frame("/ekosistem", elapsed, SETTLE_DIVE), aspect);
        expect(before.eye.distanceTo(at.eye)).toBeLessThan(CONTINUITY);
        expect(before.focus.distanceTo(at.focus)).toBeLessThan(CONTINUITY);
      }
    }
  });

  it("demo gateway keeps eye outside the oriented ring and ring+body in frame, desktop + mobile", () => {
    for (const size of [DESKTOP, MOBILE]) {
      for (const elapsed of PHASES) {
        const world = evaluateWorld(frame("/demo", elapsed, 1), size.w / size.h);
        expect(world.gateway).toBeDefined();
        const gw = world.gateway!;
        expect(world.eye.distanceTo(gw.position)).toBeGreaterThan(gw.radius);
        const pg = project(size.w, size.h, world.eye, world.focus, world.cx, world.cy, gw.position);
        expect(onScreen(size.w, size.h, pg)).toBe(true);
        const body = world.bodies[3]!;
        const pb = project(size.w, size.h, world.eye, world.focus, world.cx, world.cy, body.position);
        expect(onScreen(size.w, size.h, pb)).toBe(true);
      }
    }
  });
});
