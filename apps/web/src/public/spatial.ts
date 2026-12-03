import { AmbientLight, DirectionalLight, Euler, PerspectiveCamera, Scene, Vector3, WebGLRenderer, MeshPhongMaterial } from "three";
import { destinations, type PublicPath } from "./orbit";
import {
  type BakedGlobe, bakeGlobeSurface, bodyEuler, CARA_KERJA_LAYERS, CARA_KERJA_LAYER_TILT,
  coreRadius, disposeArt, EKOSISTEM_RING_TILT, EKOSISTEM_ROLE_RINGS, makeArt, orbitPosition, orbits, tau,
  WORKSPACE_RING_TILT, WORKSPACE_ROLE_RINGS,
} from "./spatial-art";

export type SceneFrame = {
  elapsed: number;
  offsets?: Partial<Record<PublicPath, number>>;
  aim: readonly [number, number];
  zoom?: number;
  selected?: PublicPath;
  dive: number;
  motion: boolean;
  stageLayer?: 1 | 2 | 3 | 4;
  // Retarget continuity: interpolate from the evaluated pose at retarget start
  // (t=0, exact, no teleport) toward the frame's evaluated target (t=1).
  fromPose?: EvaluatedPose;
  poseBlend?: number;
};
export type SceneNode = { path: PublicPath; x: number; y: number; radius: number; visible: boolean };

const clamp = (n: number) => Math.max(0, Math.min(1, n));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const ease = (n: number) => { const t = clamp(n); return t * t * (3 - 2 * t); };

// One true evaluated world: world transforms for every body plus the shared
// camera (eye, focus, view offset). Both renderers only project this state;
// no trajectory or camera logic is duplicated inside a renderer.
export type EvaluatedBody = { path: PublicPath; position: Vector3; orbitRadius: number; };
export type EvaluatedPose = {
  eye: Vector3;
  focus: Vector3;
  cx: number;
  cy: number;
  dive: number;
  approach: number;
  bodies: readonly EvaluatedBody[];
  gateway?: { position: Vector3; radius: number };
};
export type EvaluatedWorld = EvaluatedPose & {
  aspect: number;
  portrait: number;
  elapsed: number;
  selectedIndex: number;
};
export type PoseBlend = {
  from: EvaluatedPose;
  to: EvaluatedPose;
  velocity: { eye: Vector3; focus: Vector3 };
  at: (t: number) => EvaluatedPose;
};

function lerpVec(a: Vector3, b: Vector3, k: number): Vector3 {
  return new Vector3(a.x + (b.x - a.x) * k, a.y + (b.y - a.y) * k, a.z + (b.z - a.z) * k);
}

// Evaluate the canonical scene state for a frame: orbital body positions and
// the shared camera. Pure in (frame, aspect); deterministic and side-effect free.
export function evaluateWorld(frame: SceneFrame, aspect: number): EvaluatedWorld {
  const portrait = 1 - ease((aspect - .97) / .61);
  const elapsed = frame.elapsed;
  const selectedIndex = destinations.findIndex(({ path }) => path === frame.selected);
  const dive = frame.selected && frame.motion ? clamp(frame.dive) : 0;
  const approach = ease(dive * 1.2);
  const bodies: EvaluatedBody[] = destinations.map((target, i) => {
    const orbit = orbits[i]!;
    const t = mix(orbit[4], orbit[5], portrait) + (elapsed + (frame.offsets?.[target.path] ?? 0)) / (target.period * 2350) * tau;
    const position = orbitPosition(orbit, t + orbit[3] * Math.sin(t), new Vector3());
    return { path: target.path, position, orbitRadius: orbit[6] };
  });
  const anchor = bodies[selectedIndex >= 0 ? selectedIndex : 0]!.position;
  const { eye, focus, cx, cy } = computeView(frame, aspect, anchor, selectedIndex, portrait, dive, approach, bodies);
  const gateway = selectedIndex === 3 && dive > 0 ? { position: anchor.clone().add(new Vector3(0, 0, .92)), radius: .62 } : undefined;
  return { aspect, portrait, elapsed, dive, approach, selectedIndex, eye, focus, cx, cy, bodies, ...(gateway ? { gateway } : {}) };
}

// Evaluate the pose (camera + world positions) for a frame, honoring retarget
// continuity: when fromPose + poseBlend are supplied the result is blended from
// the retarget pose (t=0, exact) to the frame target (t=1, exact).
export function evaluatePose(frame: SceneFrame, aspect: number): EvaluatedPose {
  const world = evaluateWorld(frame, aspect);
  const fromPose = frame.fromPose;
  const blend = frame.poseBlend;
  if (fromPose && blend !== undefined) return blendPoses(fromPose, world, clamp(blend));
  return world;
}

export function blendPoses(from: EvaluatedPose, to: EvaluatedPose, k: number): EvaluatedPose {
  if (k === 0) return from;
  if (k === 1) return to;
  const n = Math.min(from.bodies.length, to.bodies.length);
  const bodies: EvaluatedBody[] = [];
  for (let i = 0; i < n; i++) {
    const a = from.bodies[i]!;
    const b = to.bodies[i]!;
    bodies.push({ path: b.path, position: lerpVec(a.position, b.position, k), orbitRadius: b.orbitRadius });
  }
  const gateway = from.gateway && to.gateway
    ? { position: lerpVec(from.gateway.position, to.gateway.position, k), radius: mix(from.gateway.radius, to.gateway.radius, k) }
    : from.gateway ? { ...from.gateway, radius: from.gateway.radius * (1 - k) }
      : to.gateway ? { ...to.gateway, radius: to.gateway.radius * k } : undefined;
  return {
    eye: lerpVec(from.eye, to.eye, k),
    focus: lerpVec(from.focus, to.focus, k),
    cx: mix(from.cx, to.cx, k),
    cy: mix(from.cy, to.cy, k),
    dive: mix(from.dive, to.dive, k),
    approach: mix(from.approach, to.approach, k),
    bodies,
    ...(gateway ? { gateway } : {}),
  };
}

export function blendPose(from: EvaluatedPose, to: EvaluatedPose): PoseBlend {
  const velocity = { eye: to.eye.clone().sub(from.eye), focus: to.focus.clone().sub(from.focus) };
  return { from, to, velocity, at: (t) => blendPoses(from, to, clamp(t)) };
}

// Shared projected cue anchors: screen positions of every body (for labels,
// leader lines and portal cues), identical for both renderers.
export function projectAnchors(
  eye: Vector3,
  camera: PerspectiveCamera,
  right: Vector3,
  width: number,
  height: number,
  bodies: readonly EvaluatedBody[],
): { path: PublicPath; x: number; y: number; z: number; visible: boolean; radius: number }[] {
  return projectBodies(eye, camera, right, width, height, bodies).map(({ node, z }) => ({
    path: node.path, x: node.x, y: node.y, z, visible: node.visible, radius: node.radius,
  }));
}

// Shared view computation: identical perspective camera, eye, focus, and view
// offset for the WebGL renderer and the flat projector. Never an independent
// 2D approximation like orbitPoint.
function computeView(
  frame: SceneFrame,
  aspect: number,
  anchor: Vector3,
  selectedIndex: number,
  _portrait: number,
  dive: number,
  approach: number,
  bodies: readonly EvaluatedBody[],
): { eye: Vector3; focus: Vector3; cx: number; cy: number } {
  const distance = (11.7 / (frame.zoom ?? 1)) * Math.max(1, .79 / aspect);
  const [aimX, aimY] = frame.motion ? frame.aim : [0, 0];
  const yaw = aimX, pitchAngle = -aimY;
  const eye = new Vector3(distance * Math.cos(pitchAngle) * Math.sin(yaw), distance * Math.sin(pitchAngle), distance * Math.cos(pitchAngle) * Math.cos(yaw));
  const focus = new Vector3(0, 0, 0);
  if (dive > 0) {
    const s = ease(dive);
    const scratch = new Vector3();
    const offset = new Vector3();
    if (selectedIndex >= 0) {
      focus.lerp(anchor, ease(dive * 2.22));
      const bodyRadius = bodies[selectedIndex]!.orbitRadius;
      const targetRadius = selectedIndex === 3 ? Math.max(bodyRadius, 0.45) : bodyRadius;
      const aperture = Math.atan(Math.tan(35 * Math.PI / 360) * Math.min(1, aspect) * .39);
      const distance = targetRadius / Math.sin(aperture);
      eye.lerp(scratch.copy(anchor).addScaledVector(offset.set(anchor.z, .18, -anchor.x).normalize(), distance), s);
    }
  }
  const cx = mix(.5, selectedIndex >= 0 ? .75 : .5, approach);
  const cy = mix(.5, selectedIndex >= 0 ? .46 : .5, approach);
  return { eye, focus, cx, cy };
}

function projectBody(
  eye: Vector3,
  camera: PerspectiveCamera,
  right: Vector3,
  width: number,
  height: number,
  position: Vector3,
  orbitRadius: number,
  path: PublicPath,
): { node: SceneNode; z: number } {
  const screen = new Vector3().copy(position).project(camera);
  const x = (.5 + screen.x / 2) * width;
  const y = (.5 - screen.y / 2) * height;
  const edge = new Vector3().copy(position).addScaledVector(right, orbitRadius).project(camera);
  const radius = Math.abs(edge.x - screen.x) * width / 2;
  const inView = screen.z >= -1 && screen.z <= 1 && x >= 0 && y >= 0 && x <= width && y <= height;
  // Analytic spherical LOS avoids four planet mesh traversals per frame.
  const toward = new Vector3().copy(position).sub(eye);
  const distanceToMoon = toward.length();
  const toClosest = -eye.dot(toward.normalize());
  const chordSquared = coreRadius * coreRadius - (eye.lengthSq() - toClosest * toClosest);
  const visible = inView && (toClosest <= 0 || chordSquared < 0 || toClosest - Math.sqrt(chordSquared) >= distanceToMoon - orbitRadius);
  return { node: { path, x, y, radius, visible }, z: screen.z };
}

function projectBodies(
  eye: Vector3,
  camera: PerspectiveCamera,
  right: Vector3,
  width: number,
  height: number,
  bodies: readonly EvaluatedBody[],
) {
  return bodies.map(({ position, orbitRadius, path }) => projectBody(eye, camera, right, width, height, position, orbitRadius, path));
}

// Common projected screen hit / depth rule shared by both renderers.
// A click hits a body when it falls inside the body's projected screen radius.
// Among hits the nearest body to the camera (smaller projected z) wins, so a
// nearer body occludes a farther one regardless of registry order. A click on
// the central core blocks bodies sitting behind it; bodies in front of the
// core remain pickable. Core occlusion for bodies is also retained through
// the analytic LOS `visible` flag computed in projectBody.
export type PickCandidate = { path: PublicPath; x: number; y: number; radius: number; visible: boolean; z: number };

export function pickBody(
  candidates: readonly PickCandidate[],
  core: { x: number; y: number; radius: number; z: number } | undefined,
  x: number,
  y: number,
): PublicPath | undefined {
  let coreZ: number | undefined;
  let coreClick = false;
  if (core && Math.hypot(core.x - x, core.y - y) <= core.radius) {
    coreClick = true;
    coreZ = core.z;
  }
  let best: PickCandidate | undefined;
  for (const c of candidates) {
    if (!c.visible || c.radius <= 0) continue;
    if (Math.hypot(c.x - x, c.y - y) >= c.radius) continue;
    // A body behind the central core on the same screen ray is occluded.
    if (coreClick && coreZ !== undefined && c.z >= coreZ) continue;
    // Nearest to camera wins; ties keep registry order (deterministic).
    if (!best || c.z < best.z) best = c;
  }
  return best?.path;
}

export function createFlatProjector() {
  let width = 0;
  let height = 0;
  let coreX: number | undefined;
  let coreY: number | undefined;
  let coreR: number | undefined;
  const camera = new PerspectiveCamera(35, 1, .023, 65);
  const right = new Vector3();
  let lastPose: EvaluatedPose | undefined;
  let lastCandidates: PickCandidate[] = [];
  let lastCoreZ: number | undefined;

  function resize(w: number, h: number) {
    width = Math.max(0, w);
    height = Math.max(0, h);
    coreX = coreY = coreR = undefined;
  }

  // Lazily baked canonical spherical globes, shared with the WebGL tier via planetTexture.
  const surfaces: (BakedGlobe | undefined)[] = [];
  const tried: boolean[] = [];
  function surfaceFor(i: number): BakedGlobe | undefined {
    if (tried[i]) return surfaces[i];
    tried[i] = true;
    try { surfaces[i] = bakeGlobeSurface(i, i === 0 ? 256 : 128); } catch { surfaces[i] = undefined; }
    return surfaces[i];
  }

  function render(frame: SceneFrame, context: CanvasRenderingContext2D, drawWidth: number, drawHeight: number): SceneNode[] {
    if (!width || !height || !context) return [];
    const aspect = width / height;
    const pose = evaluatePose(frame, aspect);
    const { eye, focus, cx, cy, bodies } = pose;

    camera.setViewOffset(width, height, (.5 - cx) * width, (.5 - cy) * height, width, height);
    camera.position.copy(eye);
    camera.lookAt(focus);
    camera.updateMatrixWorld();
    right.setFromMatrixColumn(camera.matrixWorld, 0);

    const projections = bodies.map((b, i) => {
      const p = projectBody(eye, camera, right, width, height, b.position, b.orbitRadius, b.path);
      return { node: p.node, z: p.z, surface: surfaceFor(i + 1) };
    });

    // Core is the world origin, projected with the core radius.
    const coreProj = projectBody(eye, camera, right, width, height, new Vector3(0, 0, 0), coreRadius, destinations[0]!.path);
    coreX = coreProj.node.x;
    coreY = coreProj.node.y;
    coreR = coreProj.node.radius;

    lastCandidates = projections.map(({ node, z }) => ({
      path: node.path, x: node.x, y: node.y, radius: node.radius, visible: node.visible, z,
    }));
    lastCoreZ = coreProj.z;

    // Canvas draw: logical coords mapped to the draw surface.
    const sx = drawWidth / width;
    const sy = drawHeight / height;
    context.setTransform(sx, 0, 0, sy, 0, 0);
    context.clearRect(0, 0, width, height);

    const track = new Vector3();
    for (let i = 0; i < orbits.length; i++) {
      const orbit = orbits[i]!;
      context.beginPath();
      let drawing = false;
      for (let j = 0; j <= 64; j++) {
        orbitPosition(orbit, j / 64 * tau, track).project(camera);
        if (track.z < -1 || track.z > 1) { drawing = false; continue; }
        const x = (.5 + track.x / 2) * width, y = (.5 - track.y / 2) * height;
        if (drawing) context.lineTo(x, y); else context.moveTo(x, y);
        drawing = true;
      }
      context.strokeStyle = i === 0 ? "#b08a50" : "#594734";
      context.lineWidth = 1;
      context.stroke();
    }

    // Shared projected cue anchors: screen positions of every body (labels, leader lines, portal cues).
    // 5 objects drawn: central core (index 0) + 4 satellites (indices 1-4). Every body uses the
    // same canonical baked texture plate as the WebGL tier; no per-body gradient "skin" is painted.
    const ringEuler = new Euler(EKOSISTEM_RING_TILT.x, EKOSISTEM_RING_TILT.y, EKOSISTEM_RING_TILT.z, "XYZ");
    const ringVec = new Vector3();
    const projectRingPoint = (origin: Vector3, euler: Euler, rx: number, ry: number, rz: number) => {
      ringVec.set(rx, ry, rz).applyEuler(euler).add(origin).project(camera);
      return {
        x: (.5 + ringVec.x / 2) * width,
        y: (.5 - ringVec.y / 2) * height,
        z: ringVec.z,
      };
    };

    const projectCircle2D = (origin: Vector3, euler: Euler, radius: number) => {
      const c = projectRingPoint(origin, euler, 0, 0, 0);
      const pu = projectRingPoint(origin, euler, radius, 0, 0);
      const pv = projectRingPoint(origin, euler, 0, 0, radius);
      const ux = pu.x - c.x, uy = pu.y - c.y, uz = pu.z - c.z;
      const vx = pv.x - c.x, vy = pv.y - c.y, vz = pv.z - c.z;
      const A = ux * ux + uy * uy;
      const B = vx * vx + vy * vy;
      const D = ux * vx + uy * vy;
      const th0 = .5 * Math.atan2(2 * D, A - B);
      const c0 = Math.cos(th0), s0 = Math.sin(th0);
      const mx = ux * c0 + vx * s0;
      const my = uy * c0 + vy * s0;
      const rx = Math.hypot(mx, my);
      const rot = Math.atan2(my, mx);
      const nx = -ux * s0 + vx * c0;
      const ny = -uy * s0 + vy * c0;
      const ry = Math.hypot(nx, ny);
      const perpX = rx > 1e-6 ? -my / rx : 0;
      const perpY = rx > 1e-6 ? mx / rx : 1;
      const sign = nx * perpX + ny * perpY >= 0 ? 1 : -1;
      const thFront = Math.atan2(-vz, -uz);
      const frontA = sign * (thFront - Math.PI * .5 - th0);
      const frontB = sign * (thFront + Math.PI * .5 - th0);
      const rearA = frontB;
      const rearB = frontA + sign * tau;
      return { cx: c.x, cy: c.y, rx, ry, rot, sign, frontA, frontB, rearA, rearB };
    };

    const drawBeltHalf = (pass: "rear" | "front", moonPos: Vector3, moonZ: number, pxPerWorld: number) => {
      for (let rIdx = 0; rIdx < EKOSISTEM_ROLE_RINGS.length; rIdx++) {
        const spec = EKOSISTEM_ROLE_RINGS[rIdx]!;
        const rMid = (spec.inner + spec.outer) * .5;
        const ell = projectCircle2D(moonPos, ringEuler, rMid);
        const startA = pass === "rear" ? ell.rearA : ell.frontA;
        const endA = pass === "rear" ? ell.rearB : ell.frontB;
        const ccw = ell.sign < 0;

        context.lineWidth = Math.max(1.8, (spec.outer - spec.inner) * pxPerWorld);
        context.strokeStyle = spec.rgba;
        context.beginPath();
        context.ellipse(ell.cx, ell.cy, ell.rx, ell.ry, ell.rot, startA, endA, ccw);
        context.stroke();

        // Sharp inner dust filament highlight
        context.lineWidth = 1;
        context.strokeStyle = spec.dustRgba;
        context.beginPath();
        context.ellipse(ell.cx, ell.cy, ell.rx, ell.ry, ell.rot, startA, endA, ccw);
        context.stroke();

        // Granular celestial ice/dust particles distributed across the ring band
        context.fillStyle = spec.dustRgba;
        const grains = 18;
        const dotR = Math.max(.75, pxPerWorld * .006);
        for (let g = 0; g < grains; g++) {
          const h1 = Math.sin((rIdx * 97 + g * 31 + 7) * 12.9898) * 43758.5453;
          const f1 = h1 - Math.floor(h1);
          const h2 = Math.sin((rIdx * 53 + g * 71 + 19) * 78.233) * 43758.5453;
          const f2 = h2 - Math.floor(h2);
          const ang = (g / grains) * tau + f1 * .32 + frame.elapsed * spec.speed * .18;
          const rr = spec.inner + (.1 + .8 * f2) * (spec.outer - spec.inner);
          const pt = projectRingPoint(moonPos, ringEuler, rr * Math.cos(ang), 0, rr * Math.sin(ang));
          if ((pass === "rear") !== (pt.z >= moonZ)) continue;
          context.beginPath();
          context.ellipse(pt.x, pt.y, dotR, dotR, 0, 0, tau);
          context.fill();
        }

        // Orbiting role sub-satellite (shepherd moonlet)
        const moonAng = spec.phase + frame.elapsed * spec.speed;
        const mPos = projectRingPoint(moonPos, ringEuler, rMid * Math.cos(moonAng), 0, rMid * Math.sin(moonAng));
        if ((pass === "rear") === (mPos.z >= moonZ)) {
          const mr = Math.max(1.8, spec.moonRadius * pxPerWorld);
          context.beginPath();
          context.ellipse(mPos.x, mPos.y, mr * 1.45, mr * 1.45, 0, 0, tau);
          context.fillStyle = "rgba(247, 231, 194, 0.22)";
          context.fill();
          context.beginPath();
          context.ellipse(mPos.x, mPos.y, mr, mr, 0, 0, tau);
          context.fillStyle = spec.dustRgba;
          context.fill();
        }
      }
    };

    const wsRingEuler = new Euler(WORKSPACE_RING_TILT.x, WORKSPACE_RING_TILT.y, WORKSPACE_RING_TILT.z, "XYZ");
    const drawWorkspaceBeltHalf = (pass: "rear" | "front", moonPos: Vector3, moonZ: number, pxPerWorld: number) => {
      const dashCount = 14;
      for (let rIdx = 0; rIdx < WORKSPACE_ROLE_RINGS.length; rIdx++) {
        const spec = WORKSPACE_ROLE_RINGS[rIdx]!;
        const ell = projectCircle2D(moonPos, wsRingEuler, spec.radius);
        const ccw = ell.sign < 0;
        const baseA = pass === "rear" ? ell.rearA : ell.frontA;
        const span = pass === "rear" ? (ell.rearB - ell.rearA) : (ell.frontB - ell.frontA);
        const step = span / dashCount;

        // Segmented dashed rocky asteroid stream arcs (distinct from Ekosistem's solid icy sheet)
        context.lineWidth = 1.1;
        context.strokeStyle = spec.strokeRgba;
        for (let d = 0; d < dashCount; d++) {
          const a0 = baseA + d * step;
          const a1 = a0 + step * .58;
          context.beginPath();
          context.ellipse(ell.cx, ell.cy, ell.rx, ell.ry, ell.rot, a0, a1, ccw);
          context.stroke();
        }

        // Elongated rocky rubble fragments scattered across the asteroid belt
        context.fillStyle = spec.rockRgba;
        const rocks = 18;
        const rockSize = Math.max(1.1, pxPerWorld * .010);
        for (let j = 0; j < rocks; j++) {
          const h1 = Math.sin((rIdx * 131 + j * 43 + 11) * 12.9898) * 43758.5453;
          const f1 = h1 - Math.floor(h1);
          const h2 = Math.sin((rIdx * 67 + j * 89 + 23) * 78.233) * 43758.5453;
          const f2 = h2 - Math.floor(h2);
          const ang = (j / rocks) * tau + f1 * .45 + frame.elapsed * spec.speed * .16;
          const rr = spec.radius + (f2 - .5) * 2 * spec.spread;
          const pt = projectRingPoint(moonPos, wsRingEuler, rr * Math.cos(ang), (f1 - .5) * .018, rr * Math.sin(ang));
          if ((pass === "rear") !== (pt.z >= moonZ)) continue;
          const sr = rockSize * (.75 + .6 * f2);
          context.beginPath();
          context.ellipse(pt.x, pt.y, sr * 1.45, sr * .62, ang * 1.3 + f1, 0, tau);
          context.fill();
        }

        // Tumbling irregular dual-faceted asteroid shard per role ring (retrograde orbit)
        const shardAng = spec.phase + frame.elapsed * spec.speed;
        const sPos = projectRingPoint(moonPos, wsRingEuler, spec.radius * Math.cos(shardAng), 0, spec.radius * Math.sin(shardAng));
        if ((pass === "rear") === (sPos.z >= moonZ)) {
          const sr = Math.max(2.3, spec.shardSize * pxPerWorld);
          const spin = shardAng * 2.4;
          context.fillStyle = spec.rockRgba;
          context.beginPath();
          context.ellipse(sPos.x, sPos.y, sr * 1.35, sr * .68, spin, 0, tau);
          context.fill();
          context.beginPath();
          context.ellipse(
            sPos.x + Math.cos(spin + 1.1) * sr * .32,
            sPos.y + Math.sin(spin + 1.1) * sr * .32,
            sr * .85,
            sr * .50,
            spin + .88,
            0,
            tau,
          );
          context.fill();
        }
      }
    };

    const drawWorkflowLayerHalf = (pass: "rear" | "front", moonPos: Vector3, _moonZ: number, moonRadiusPx: number) => {
      const activeLayer = frame.stageLayer;
      const layerEuler = new Euler();
      for (let i = 0; i < 3; i++) {
        const spec = CARA_KERJA_LAYERS[i]!;
        const worldR = orbits[2][6] * spec.factor;
        const isHot = activeLayer === i + 1;
        const alpha = isHot ? .95 : activeLayer ? .22 : .42;
        layerEuler.set(CARA_KERJA_LAYER_TILT.x + spec.tilt, CARA_KERJA_LAYER_TILT.y, CARA_KERJA_LAYER_TILT.z, "XYZ");
        const ell = projectCircle2D(moonPos, layerEuler, worldR);
        const startA = pass === "rear" ? ell.rearA : ell.frontA;
        const endA = pass === "rear" ? ell.rearB : ell.frontB;
        const ccw = ell.sign < 0;

        if (isHot) {
          context.lineWidth = Math.max(5, moonRadiusPx * .11);
          context.strokeStyle = `rgba(${spec.rgba}, 0.24)`;
          context.beginPath();
          context.ellipse(ell.cx, ell.cy, ell.rx, ell.ry, ell.rot, startA, endA, ccw);
          context.stroke();
        }
        context.lineWidth = isHot ? 2.4 : 1.15;
        context.strokeStyle = `rgba(${spec.rgba}, ${alpha})`;
        context.beginPath();
        context.ellipse(ell.cx, ell.cy, ell.rx, ell.ry, ell.rot, startA, endA, ccw);
        context.stroke();
      }
      if (pass === "front") {
        // 4th layer (innermost core nucleus inside Satelit 3)
        const coreHot = activeLayer === 4;
        const innerSpec = CARA_KERJA_LAYERS[3]!;
        const innerR = moonRadiusPx * innerSpec.factor;
        const center = projectRingPoint(moonPos, layerEuler, 0, 0, 0);
        if (coreHot) {
          context.beginPath();
          context.ellipse(center.x, center.y, moonRadiusPx * .96, moonRadiusPx * .96, 0, 0, tau);
          context.fillStyle = "rgba(18, 12, 9, 0.58)";
          context.fill();

          const coreGrad = context.createRadialGradient(
            center.x - innerR * .28, center.y - innerR * .28, innerR * .08,
            center.x, center.y, innerR,
          );
          coreGrad.addColorStop(0, "rgba(255, 248, 220, 0.98)");
          coreGrad.addColorStop(.52, "rgba(235, 196, 102, 0.88)");
          coreGrad.addColorStop(1, "rgba(128, 72, 26, 0.72)");
          context.beginPath();
          context.ellipse(center.x, center.y, innerR, innerR, 0, 0, tau);
          context.fillStyle = coreGrad;
          context.fill();
          context.lineWidth = 2;
          context.strokeStyle = `rgba(${innerSpec.rgba}, 0.95)`;
          context.stroke();

          context.beginPath();
          context.ellipse(center.x, center.y, innerR * .82, innerR * .28, -.32, 0, tau);
          context.lineWidth = 1.25;
          context.strokeStyle = "rgba(255, 244, 206, 0.85)";
          context.stroke();
        } else if (!activeLayer) {
          context.beginPath();
          context.ellipse(center.x, center.y, innerR, innerR, 0, 0, tau);
          context.fillStyle = `rgba(${innerSpec.rgba}, 0.08)`;
          context.fill();
          context.lineWidth = 1;
          context.strokeStyle = `rgba(${innerSpec.rgba}, 0.28)`;
          context.stroke();
        }
      }
    };

    const ordered = [
      { ...coreProj, core: true, bodyIndex: 0, surface: surfaceFor(0) },
      ...projections.map((p, i) => ({ ...p, core: false, bodyIndex: i + 1, surface: p.surface })),
    ].sort((a, b) => b.z - a.z);
    // Degraded no-DOM fallback palette (plate light colors). Only used when bakeSurface is
    // unavailable (no DOM); body is never hidden. Not a 2.5D skin; no parity claim when baked.
    const DEGRADED = ["#f7be5c", "#edb96a", "#f5e6bb", "#e97f4f", "#df3e31"];
    const showWorkflowLayers = frame.selected === "/cara-kerja" && pose.dive > 0;
    // Canvas2D disks update their baked spherical projection along the body's
    // tilted polar axis (bodyEuler.y, shared with createSpatial) so textures spin
    // horizontally/axially (melintang) with stationary world lighting instead of
    // spinning the shaded bitmap in-plane.
    for (const { node, core, z, surface, bodyIndex } of ordered) {
      if (!(core || node.visible) || z < -1 || z > 1 || node.radius <= 0) continue;
      const pxPerWorld = node.radius / (bodyIndex === 0 ? coreRadius : orbits[bodyIndex - 1]![6]);
      if (bodyIndex === 2) drawBeltHalf("rear", bodies[1]!.position, z, pxPerWorld);
      if (bodyIndex === 3 && showWorkflowLayers) drawWorkflowLayerHalf("rear", bodies[2]!.position, z, node.radius);
      if (bodyIndex === 4) drawWorkspaceBeltHalf("rear", bodies[3]!.position, z, pxPerWorld);
      context.beginPath();
      context.arc(node.x, node.y, node.radius, 0, tau);
      if (surface) {
        surface.renderSpin(bodyEuler(bodyIndex, frame.elapsed).y);
        context.drawImage(surface.canvas, node.x - node.radius, node.y - node.radius, node.radius * 2, node.radius * 2);
      } else {
        context.fillStyle = DEGRADED[bodyIndex]!;
        context.fill();
      }
      if (bodyIndex === 2) drawBeltHalf("front", bodies[1]!.position, z, pxPerWorld);
      if (bodyIndex === 3 && showWorkflowLayers) drawWorkflowLayerHalf("front", bodies[2]!.position, z, node.radius);
      if (bodyIndex === 4) drawWorkspaceBeltHalf("front", bodies[3]!.position, z, pxPerWorld);
    }

    lastPose = pose;
    return projections.map(({ node }) => node);
  }

  function core(): { x: number; y: number; radius: number } | undefined {
    if (coreX === undefined || coreY === undefined || coreR === undefined) return undefined;
    return { x: coreX, y: coreY, radius: coreR };
  }

  function pose(): EvaluatedPose | undefined {
    return lastPose;
  }

  function pick(x: number, y: number): PublicPath | undefined {
    if (coreX === undefined || coreY === undefined || coreR === undefined || lastCoreZ === undefined) return undefined;
    return pickBody(lastCandidates, { x: coreX, y: coreY, radius: coreR, z: lastCoreZ }, x, y);
  }

  return { resize, render, core, pose, pick };
}

export function createSpatial(canvas: HTMLCanvasElement, tier: "3d" | "simple", lost: () => void) {
  const options = { alpha: true, depth: true, stencil: false, antialias: tier === "3d", powerPreference: "low-power" } as const;
  const context = canvas.getContext("webgl2", options as WebGLContextAttributes);
  if (!context || context.isContextLost() || !context.getContextAttributes()?.depth || !context.getParameter(context.DEPTH_BITS)) {
    throw new Error("ORBIT needs WebGL2 with depth");
  }
  const renderer = new WebGLRenderer({ canvas, context, ...options });
  renderer.setClearColor(0x000000, 0);
  const scene = new Scene();
  const camera = new PerspectiveCamera(35, 1, .023, 65);
  scene.add(new AmbientLight(0xe3a268, .28));
  const key = new DirectionalLight(0xffe6ba, 3.58);
  key.position.set(-5, 6, 4.1);
  const rim = new DirectionalLight(0xf89554, 1.08);
  rim.position.set(2.2, -.65, -4);
  const bounce = new DirectionalLight(0xd3ae85, .33);
  bounce.position.set(-2, -3, 4);
  scene.add(key, rim, bounce);

  const aniso = Math.min(4, renderer.capabilities.getMaxAnisotropy());
  let simple = tier === "simple";
  let art: ReturnType<typeof makeArt>;
  try {
    art = makeArt(simple, aniso);
  } catch (error) {
    renderer.dispose();
    throw error;
  }
  scene.add(art.root);
  let width = 0;
  let height = 0;
  let drawn = false;
  let dead = false;
  let unavailable = false;
  let coreX: number | undefined;
  let coreY: number | undefined;
  let coreR: number | undefined;
  let lastPose: EvaluatedPose | undefined;
  let lastCandidates: PickCandidate[] = [];
  let lastCoreZ: number | undefined;
  const handleLoss = (event: Event) => {
    event.preventDefault();
    if (dead || unavailable) return;
    unavailable = true;
    lost();
  };
  canvas.addEventListener("webglcontextlost", handleLoss);

  const eye = new Vector3();
  const focus = new Vector3();
  const right = new Vector3();

  function resize(w: number, h: number) {
    if (dead || unavailable || !Number.isFinite(w) || !Number.isFinite(h)) return;
    width = Math.max(0, w);
    height = Math.max(0, h);
    drawn = false;
    if (!width || !height) return;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, simple ? 1.25 : 1.6));
    renderer.setSize(width, height, false);
  }

  function render(frame: SceneFrame): SceneNode[] {
    if (dead || unavailable || !width || !height) return [];
    const aspect = width / height;
    const world = evaluatePose(frame, aspect);
    const { cx, cy, bodies, dive } = world;
    const selectedIndex = destinations.findIndex(({ path }) => path === frame.selected);
    const elapsed = frame.elapsed;
    const anchor = bodies[selectedIndex >= 0 ? selectedIndex : 0]!.position;

    const coreEuler = bodyEuler(0, elapsed);
    art.core.rotation.set(coreEuler.x, coreEuler.y, coreEuler.z, coreEuler.order);
    art.satellites.forEach(({ mesh: moon, target }, i) => {
      const body = bodies[i]!;
      moon.position.copy(body.position);
      const satEuler = bodyEuler(i + 1, elapsed);
      moon.rotation.set(satEuler.x, satEuler.y, satEuler.z, satEuler.order);
      moon.material.emissive.setHex(target.path === frame.selected ? 0x361c09 : 0);
      if (i === 2) {
        const innerFocus = dive > 0 && selectedIndex === 2 && frame.stageLayer === 4;
        const mat = moon.material as MeshPhongMaterial;
        mat.transparent = innerFocus;
        mat.opacity = innerFocus ? .36 : 1;
        mat.depthWrite = !innerFocus;
      }
    });

    // Idle belt stays coupled to the canonical anchor (incl. during sync) and is never
    // repurposed as the gateway approach; 4 role moonlets orbit inside the 4 dust/ice rings.
    art.belt.position.copy(bodies[1]!.position);
    art.moonlets.forEach(({ mesh, midRadius, speed, phase }) => {
      const ang = phase + elapsed * speed;
      mesh.position.set(midRadius * Math.cos(ang), 0, midRadius * Math.sin(ang));
    });
    // Satelit 4 (Workspace): 4 sabuk asteroid berbatu dengan pecahan asteroid berputar retrograde.
    art.workspaceBelt.position.copy(bodies[3]!.position);
    art.asteroidShards.forEach(({ mesh, radius, speed, phase }, idx) => {
      const ang = phase + elapsed * speed;
      mesh.position.set(radius * Math.cos(ang), 0, radius * Math.sin(ang));
      mesh.rotation.set(elapsed * .0007 + idx, elapsed * .0011, elapsed * .0005);
    });
    art.workflowGroup.position.copy(bodies[2]!.position);
    art.workflowGroup.visible = dive > 0 && selectedIndex === 2;
    if (art.workflowGroup.visible) {
      const activeLayer = frame.stageLayer;
      art.workflowLayers.forEach((entry, idx) => {
        const isHot = activeLayer === idx + 1;
        entry.loopMat.opacity = isHot ? .96 : activeLayer ? .20 : .42;
        if (entry.meridianMat) entry.meridianMat.opacity = isHot ? .55 : activeLayer ? .08 : .18;
        if (entry.halo) entry.halo.intensity.value = ease(dive * 1.5) * (isHot ? .85 : activeLayer ? .08 : .22);
        if (entry.coreMat) {
          entry.coreMat.opacity = isHot ? .94 : activeLayer ? .14 : .28;
        }
      });
    }
    art.shells.forEach(({ mesh, intensity }, i) => {
      mesh.position.copy(anchor);
      mesh.visible = dive > 0 && selectedIndex === 0;
      intensity.value = ease(dive * 1.8) * (.65 - i * .12);
    });

    // Shared view: one evaluated camera for WebGL and the flat projector.
    eye.copy(world.eye);
    focus.copy(world.focus);
    camera.setViewOffset(width, height, (.5 - cx) * width, (.5 - cy) * height, width, height);
    camera.position.copy(eye);
    camera.lookAt(focus);
    camera.updateMatrixWorld();
    renderer.render(scene, camera);
    drawn = true;
    right.setFromMatrixColumn(camera.matrixWorld, 0);

    // Core projected position.
    const coreScreen = new Vector3().copy(art.core.position).project(camera);
    const coreEdge = new Vector3().copy(art.core.position).addScaledVector(right, coreRadius).project(camera);
    coreX = (.5 + coreScreen.x / 2) * width;
    coreY = (.5 - coreScreen.y / 2) * height;
    coreR = Math.abs(coreEdge.x - coreScreen.x) * width / 2;

    const projected = projectBodies(eye, camera, right, width, height, bodies);
    lastCandidates = projected.map(({ node, z }) => ({
      path: node.path, x: node.x, y: node.y, radius: node.radius, visible: node.visible, z,
    }));
    lastCoreZ = coreScreen.z;

    lastPose = world;
    return projected.map(({ node }) => node);
  }

  return {
    resize,
    render,
    pose: () => lastPose,
    pick(x: number, y: number): PublicPath | undefined {
      if (!drawn || dead || unavailable || x < 0 || x > width || y < 0 || y > height) return undefined;
      if (coreX === undefined || coreY === undefined || coreR === undefined || lastCoreZ === undefined) return undefined;
      return pickBody(lastCandidates, { x: coreX, y: coreY, radius: coreR, z: lastCoreZ }, x, y);
    },
    core(): { x: number; y: number; radius: number } | undefined {
      if (coreX === undefined || coreY === undefined || coreR === undefined) return undefined;
      return { x: coreX, y: coreY, radius: coreR };
    },
    dispose() {
      if (dead) return;
      dead = true;
      canvas.removeEventListener("webglcontextlost", handleLoss);
      scene.remove(art.root);
      disposeArt(art.root);
      renderer.dispose();
    },
    simplify() {
      if (simple || dead || unavailable) return;
      const cheaper = makeArt(true, 1);
      scene.remove(art.root);
      disposeArt(art.root);
      art = cheaper;
      scene.add(art.root);
      simple = true;
      resize(width, height);
    },
  };
}
