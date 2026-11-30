import { AmbientLight, DirectionalLight, PerspectiveCamera, Scene, Vector3, WebGLRenderer, BufferGeometry, LineBasicMaterial, LineLoop } from "three";
import { destinations, type PublicPath } from "./orbit";
import { bakeSurface, bodyEuler, coreRadius, disposeArt, makeArt, orbitPosition, orbits, tau } from "./spatial-art";

export type SceneFrame = {
  elapsed: number;
  offsets?: Partial<Record<PublicPath, number>>;
  aim: readonly [number, number];
  zoom?: number;
  selected?: PublicPath;
  dive: number;
  motion: boolean;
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

  // Lazily baked canonical surfaces, shared with the WebGL tier via planetTexture.
  const surfaces: (HTMLCanvasElement | undefined)[] = [];
  const tried: boolean[] = [];
  function surfaceFor(i: number): HTMLCanvasElement | undefined {
    if (tried[i]) return surfaces[i];
    tried[i] = true;
    try { surfaces[i] = bakeSurface(i, i === 0 ? 384 : 128); } catch { surfaces[i] = undefined; }
    return surfaces[i];
  }

  function render(frame: SceneFrame, context: CanvasRenderingContext2D, drawWidth: number, drawHeight: number): SceneNode[] {
    if (!width || !height || !context) return [];
    const aspect = width / height;
    const pose = evaluatePose(frame, aspect);
    const { eye, focus, cx, cy, bodies, gateway } = pose;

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
    const ordered = [
      { ...coreProj, core: true, bodyIndex: 0, surface: surfaceFor(0) },
      ...projections.map((p, i) => ({ ...p, core: false, bodyIndex: i + 1, surface: p.surface })),
    ].sort((a, b) => b.z - a.z);
    // Degraded no-DOM fallback palette (plate light colors). Only used when bakeSurface is
    // unavailable (no DOM); body is never hidden. Not a 2.5D skin; no parity claim when baked.
    const DEGRADED = ["#f7be5c", "#edb96a", "#f5e6bb", "#e97f4f", "#df3e31"];
    // Canvas2D disks track the SAME evolving orientation as the canonical Three
    // bodies (bodyEuler, shared with createSpatial) instead of a fixed bitmap.
    // Each surface is baked once per body (lazy, cached via surfaceFor) and only
    // re-projected at draw time by a screen-space spin about the disk center --
    // no per-pixel rebake per frame. Limit: in-plane spin about the view axis
    // only; bump/parallax/pole-tilt of a rotating sphere cannot be reproduced on
    // a flat disk (see bakeSurface ponytail ceiling).
    for (const { node, core, z, surface, bodyIndex } of ordered) {
      if (!(core || node.visible) || z < -1 || z > 1 || node.radius <= 0) continue;
      context.beginPath();
      context.arc(node.x, node.y, node.radius, 0, tau);
      if (surface) {
        // Spin the baked disk by the canonical orientation's yaw component so
        // the surface features rotate with the body's evolving orientation.
        const spin = bodyEuler(bodyIndex, frame.elapsed).y;
        context.save();
        context.translate(node.x, node.y);
        context.rotate(spin);
        context.drawImage(surface, -node.radius, -node.radius, node.radius * 2, node.radius * 2);
        context.restore();
      } else {
        context.fillStyle = DEGRADED[bodyIndex]!;
        context.fill();
      }
    }

    // Portal cue: the Workspace gateway ring, projected from the shared anchor while diving.
    if (gateway) {
      const portal = projectBody(eye, camera, right, width, height, gateway.position, gateway.radius, "/demo").node;
      context.beginPath();
      context.arc(portal.x, portal.y, portal.radius, 0, tau);
      context.strokeStyle = "#f3c17f";
      context.lineWidth = 2;
      context.stroke();
    }

    const belt = projections[1]?.node;
    if (belt?.visible) {
      context.beginPath();
      context.ellipse(belt.x, belt.y, belt.radius * 1.55, belt.radius * .50, -.49, 0, tau);
      context.strokeStyle = "#e7c794";
      context.lineWidth = 1;
      context.stroke();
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
  let gatewayRing: LineLoop<BufferGeometry, LineBasicMaterial> | undefined;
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
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, simple ? 1 : 1.6));
    renderer.setSize(width, height, false);
  }

  function ensureGatewayRing() {
    if (gatewayRing) return gatewayRing;
    const count = 32;
    const points = Array.from({ length: count }, (_, j) => {
      const a = (j / count) * tau;
      return new Vector3(Math.cos(a), Math.sin(a), 0);
    });
    const ring = new LineLoop(new BufferGeometry().setFromPoints(points), new LineBasicMaterial({
      color: 0xf3c17f, transparent: true, opacity: 0.55, depthWrite: false,
    }));
    scene.add(ring);
    gatewayRing = ring;
    return ring;
  }

  function render(frame: SceneFrame): SceneNode[] {
    if (dead || unavailable || !width || !height) return [];
    const aspect = width / height;
    const world = evaluatePose(frame, aspect);
    const { cx, cy, bodies, dive, gateway } = world;
    const selectedIndex = destinations.findIndex(({ path }) => path === frame.selected);
    const elapsed = frame.elapsed;
    const anchor = bodies[selectedIndex >= 0 ? selectedIndex : 0]!.position;

    if (gatewayRing) gatewayRing.visible = false;

    const coreEuler = bodyEuler(0, elapsed);
    art.core.rotation.set(coreEuler.x, coreEuler.y, coreEuler.z, coreEuler.order);
    art.satellites.forEach(({ mesh: moon, target }, i) => {
      const body = bodies[i]!;
      moon.position.copy(body.position);
      const satEuler = bodyEuler(i + 1, elapsed);
      moon.rotation.set(satEuler.x, satEuler.y, satEuler.z, satEuler.order);
      moon.material.emissive.setHex(target.path === frame.selected ? 0x361c09 : 0);
    });

    if (gateway) {
      const ring = ensureGatewayRing();
      ring.position.copy(gateway.position);
      ring.scale.setScalar(gateway.radius);
      ring.visible = true;
    }

    // Idle belt stays coupled to the canonical anchor (incl. during sync) and is never
    // repurposed as the gateway approach.
    art.belt.position.copy(bodies[1]!.position);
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
      if (gatewayRing) {
        scene.remove(gatewayRing);
        gatewayRing.geometry.dispose();
        gatewayRing.material.dispose();
      }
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
