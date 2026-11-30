import assert from "node:assert/strict";
import { PerspectiveCamera, Vector3 } from "three";
import { evaluateWorld, projectAnchors, type SceneFrame } from "../../src/public/spatial";
import { coreRadius } from "../../src/public/spatial-art";
import { destinations } from "../../src/public/orbit";

// Re-audit V §9.6 — bounded W1 failure witness CAM-01..03 on FROZEN current source
// (no camera changes). One runnable geometry probe outside production code.
//
// Uses ONLY existing spatial.ts camera/world math (evaluateWorld + three
// PerspectiveCamera projection identical to createFlatProjector/createSpatial)
// plus canonical target bounds from orbit.ts (public field space 1000x720, NOT
// projection pixels). Headless: no browser, no real device pixels, no WebGL.
//
// Columns: projected geometry = logical canvas px from camera.project();
//   actual pixels = logical x device-scale (headless assumption: desktop dpr 1,
//   mobile dpr 2 clamped to 1.5 per public resize code). orbit.ts anchors are
//   field space, reported separately, never mixed with projection pixels.
// No approved numerical thresholds: CAM columns are observed conditions only.

const EPS = 1e-6;
const elapsed = 0;
const aim: [number, number] = [0, 0];
const dives = [0, 0.25, 0.5, 0.75, 1.0]; // 0 = baseline, rest = nonzero phases
const forms: { form: string; W: number; H: number; dpr: number }[] = [
  { form: "desktop", W: 1440, H: 810, dpr: 1 },
  { form: "mobile", W: 360, H: 640, dpr: 2 },
];
// Canonical target bounds (orbit.ts), public field space 1000x720.
const canon: Record<string, { x: number; y: number; r: number }> = {
  "/ekosistem": { x: 691, y: 157, r: 281 },
  "/demo": { x: 691, y: 625, r: 292 },
};

function makeFrame(path: string, dive: number): SceneFrame {
  return { elapsed, aim, dive, motion: dive > 0, selected: path };
}

// Mirror of spatial.ts projectBody camera setup (same three camera, not an
// independent 2D approximation).
function projPoint(eye: Vector3, cam: PerspectiveCamera, right: Vector3, W: number, H: number, position: Vector3, radius: number) {
  const screen = new Vector3().copy(position).project(cam);
  const x = (.5 + screen.x / 2) * W;
  const y = (.5 - screen.y / 2) * H;
  const edge = new Vector3().copy(position).addScaledVector(right, radius).project(cam);
  const r = Math.abs(edge.x - screen.x) * W / 2;
  const z = screen.z;
  const inView = z >= -1 && z <= 1 && x >= 0 && y >= 0 && x <= W && y <= H;
  // Analytic spherical LOS (same as spatial.ts projectBody).
  const toward = new Vector3().copy(position).sub(eye);
  const dist = toward.length();
  const dir = toward.clone().normalize();
  const toClosest = -eye.dot(dir);
  const chordSq = coreRadius * coreRadius - (eye.lengthSq() - toClosest * toClosest);
  const visible = inView && (toClosest <= 0 || chordSq < 0 || toClosest - Math.sqrt(Math.max(0, chordSq)) >= dist - radius);
  return { x, y, r, z, inView, visible };
}

function finite(v: number, where: string): number {
  assert.ok(Number.isFinite(v), `non-finite ${where}: ${v}`);
  return v;
}

const rows: string[] = [];
const check = (label: string, actual: boolean, extra = "") => {
  assert.ok(actual, `INTERNAL CHECK FAILED: ${label} ${extra}`);
  console.log(`[check] ${label}: ${actual} ${extra}`);
};

// --- internal consistency: determinism + finiteness + projector parity ---
const probeCase = (path: string, form: { W: number; H: number; dpr: number }, dive: number) => {
  const { W, H, dpr } = form;
  const aspect = W / H;
  const frame = makeFrame(path, dive);
  const w1 = evaluateWorld(frame, aspect);
  const w2 = evaluateWorld(frame, aspect);
  assert.ok(w1.eye.x === w2.eye.x && w1.eye.y === w2.eye.y && w1.eye.z === w2.eye.z, "evaluateWorld not deterministic");
  const selIdx = destinations.findIndex((d) => d.path === path);
  const anchor = w1.bodies[selIdx]!.position;
  const cam = new PerspectiveCamera(35, aspect, 0.023, 65);
  cam.setViewOffset(W, H, (.5 - w1.cx) * W, (.5 - w1.cy) * H, W, H);
  cam.position.copy(w1.eye);
  cam.lookAt(w1.focus);
  cam.updateMatrixWorld();
  const right = new Vector3().setFromMatrixColumn(cam.matrixWorld, 0);
  // Parity: manual projection must equal exported projectAnchors.
  const exported = projectAnchors(w1.eye, cam, right, W, H, w1.bodies);
  for (let i = 0; i < w1.bodies.length; i++) {
    const manual = projPoint(w1.eye, cam, right, W, H, w1.bodies[i]!.position, w1.bodies[i]!.orbitRadius);
    const exp = exported[i]!;
    const ok = Math.abs(manual.x - exp.x) < EPS && Math.abs(manual.y - exp.y) < EPS && Math.abs(manual.r - exp.radius) < EPS && Math.abs(manual.z - exp.z) < EPS;
    if (!ok) console.log(`[parity-debug] ${path} ${form.form} dive ${dive} body ${i} manual=${manual.x.toFixed(3)},${manual.y.toFixed(3)},${manual.r.toFixed(3)},${manual.z.toFixed(3)} export=${exp.x.toFixed(3)},${exp.y.toFixed(3)},${exp.radius.toFixed(3)},${exp.z.toFixed(3)}`);
    assert.ok(ok, `projector parity mismatch ${path} ${form.form} body ${i} dive ${dive}`);
  }
  const scale = Math.min(dpr, 1.5);
  const sel = w1.bodies[selIdx]!;
  const pSel = projPoint(w1.eye, cam, right, W, H, sel.position, sel.orbitRadius);
  const standoffSel = finite(w1.eye.distanceTo(anchor), "standoff_sel");
  const marginSel = finite(standoffSel - sel.orbitRadius, "margin_sel");
  const cam01 = marginSel < 0; // camera inside selected body
  let gStandoff = 0, gRadius = 0, gMargin = 0, gInside = false, gPx = 0, gPy = 0, gPr = 0, gPz = 0, gInView = false, gZin = false;
  let cam03 = false;
  if (w1.gateway) {
    const g = projPoint(w1.eye, cam, right, W, H, w1.gateway.position, w1.gateway.radius);
    gStandoff = finite(w1.eye.distanceTo(w1.gateway.position), "gateway_standoff");
    gRadius = w1.gateway.radius;
    gMargin = finite(gStandoff - gRadius, "gateway_margin");
    gInside = gStandoff < gRadius;
    gPx = g.x; gPy = g.y; gPr = g.r; gPz = g.z; gInView = g.inView; gZin = g.z >= -1 && g.z <= 1;
    cam03 = gInside || !gInView || !gZin; // eye inside gateway ring or projected gateway clips
  }
  const actualPx = (v: number) => v * scale;
  rows.push([
    path, form.form, aspect.toFixed(4), W, H, dive, selIdx, finite(w1.approach, "approach"),
    finite(w1.eye.x), finite(w1.eye.y), finite(w1.eye.z), standoffSel, finite(sel.orbitRadius, "bodyR"), marginSel, pSel.visible ? 1 : 0, cam01 ? 1 : 0,
    finite(pSel.x), finite(pSel.y), finite(pSel.r), finite(pSel.z), pSel.inView ? 1 : 0, pSel.z >= -1 && pSel.z <= 1 ? 1 : 0, actualPx(pSel.r).toFixed(3),
    gStandoff.toFixed(4), gRadius.toFixed(4), gMargin.toFixed(4), gInside ? 1 : 0, cam03 ? 1 : 0,
    finite(gPx), finite(gPy), finite(gPr), finite(gPz), gInView ? 1 : 0, gZin ? 1 : 0, actualPx(gPr).toFixed(3),
    canon[path].x, canon[path].y, canon[path].r, scale.toFixed(2),
  ].join("\t"));
  return { path, form: form.form, dive, standoffSel, marginSel, cam01, cam03, gInside, gInView, gZin, pSel };
};

console.log(["path","form","aspect","W","H","dive","selIdx","approach","eye_x","eye_y","eye_z","standoff_sel","bodyR_sel","margin_sel","eyeInsideBody","CAM01","proj_x","proj_y","proj_r","proj_z","inViewport","zInRange","proj_r_actual","g_standoff","g_radius","g_margin","eyeInsideGateway","CAM03","gproj_x","gproj_y","gproj_r","gproj_z","gInView","gzInRange","gproj_r_actual","canon_x","canon_y","canon_r","scale"].join("\t"));
console.log(rows.join("\n"));
const results: { path: string; form: string; dive: number; standoffSel: number; marginSel: number; cam01: boolean; cam03: boolean; gInside: boolean; gInView: boolean; gZin: boolean }[] = [];
for (const form of forms) {
  for (const path of ["/ekosistem", "/demo"]) {
    for (const dive of dives) results.push(probeCase(path, form, dive));
  }
}

// --- summary: witnessed conditions ---
const cam01Hits = results.filter((r) => r.cam01);
const cam03Hits = results.filter((r) => r.cam03);
console.log("\n# CAM-01 (standoff < selected-body radius => camera inside body):", cam01Hits.length, "hits", cam01Hits.map((r) => `${r.path}/${r.form} dive ${r.dive}`).join(", ") || "none");
const ek = results.filter((r) => r.path === "/ekosistem");
for (const form of ["desktop", "mobile"]) {
  const f = ek.filter((r) => r.form === form);
  const first = f[0]!.standoffSel, last = f[f.length - 1]!.standoffSel;
  const acquire = last < first - EPS;
  console.log(`# CAM-02 /ekosistem ${form}: standoff dive[0,0.25,0.5,0.75,1] = ${f.map((r) => r.standoffSel.toFixed(2)).join(",")} | margin(dive1-radius) = ${f[f.length - 1]!.marginSel.toFixed(3)} | acquisition toward selected 02: ${acquire ? "YES" : "NO (eye idle; focus-only track)"}`);
}
console.log("# CAM-03 (gateway clip: eye inside gateway radius or projected gateway out of frustum/viewport):", cam03Hits.length, "hits", cam03Hits.map((r) => `${r.path}/${r.form} dive ${r.dive} eyeInside=${r.gInside} inView=${r.gInView} zInRange=${r.gZin}`).join(", ") || "none");
const demo1 = results.find((r) => r.path === "/demo" && r.form === "desktop" && r.dive === 1)!;
check("WITNESS-REPRODUCED /demo desktop dive=1 eye inside gateway radius (.62)", demo1.gInside, `standoff ${demo1.standoffSel.toFixed(4)} vs gateway standoff`);
console.log(`\n# LIMITATIONS: headless (no real device pixels / GPU rasterization); actual px assume device-scale ${forms.map((f) => `${f.form} dpr ${f.dpr}->scale ${Math.min(f.dpr, 1.5)}`).join(", ")}; elapsed fixed ${elapsed}; aim ${aim}; no retarget blending; gateway ring treated as disc (thin ring LOS not computed); orbit.ts anchors are field space, not projection pixels; no art edits; no approved thresholds applied; bounded runtime only.`);
console.log("# EXIT", 0);
