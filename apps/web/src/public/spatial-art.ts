import {
  BufferAttribute, BufferGeometry, CanvasTexture, Color, DodecahedronGeometry, DoubleSide,
  Float32BufferAttribute, Group, LineBasicMaterial, LineLoop, LineSegments, Mesh, MeshBasicMaterial,
  MeshPhongMaterial, Points, PointsMaterial, RingGeometry, ShaderMaterial, SphereGeometry,
  SRGBColorSpace, Vector3,
} from "three";
import { planetTexture } from "./planet-texture";
import { destinations } from "./orbit";

export const tau = Math.PI * 2;
export const coreRadius = 2.19;
// Inclination, ascending node, semi-major axis, eccentricity, desktop and portrait anomaly, body radius.
export const orbits = [
  [.77, -.33, 3.72, .07, 2.54, 1.74, .39],
  [1.04, .31, 4.12, .04, .10, .91, .32],
  [1.06, .62, 3.61, .11, 3.11, 3.83, .29],
  [.91, -.40, 4.01, .04, 5.75, 5.49, .36],
] as const;

// 4 cincin peran Ekosistem (01 BAAK, 02 Kaprodi, 03 Dosen, 04 Mahasiswa):
// sabuk debu/es ala Saturnus + sub-satelit gembala pada tiap cincin.
export const EKOSISTEM_RING_TILT = { x: .49, y: .12, z: -.49 } as const;
export const EKOSISTEM_ROLE_RINGS = [
  { inner: .405, outer: .440, color: 0xe8ba62, rgba: "rgba(232, 186, 98, 0.34)", dustRgba: "rgba(244, 210, 134, 0.72)", opacity: .66, moonColor: 0xf4cf80, moonRadius: .022, speed: .00056, phase: .45 },
  { inner: .456, outer: .496, color: 0xf8e9c6, rgba: "rgba(248, 233, 198, 0.44)", dustRgba: "rgba(255, 246, 224, 0.80)", opacity: .78, moonColor: 0xfff3d6, moonRadius: .026, speed: .00044, phase: 2.05 },
  { inner: .512, outer: .550, color: 0xd9995a, rgba: "rgba(217, 153, 90, 0.32)", dustRgba: "rgba(236, 178, 118, 0.68)", opacity: .62, moonColor: 0xe6aa6c, moonRadius: .021, speed: .00035, phase: 3.72 },
  { inner: .568, outer: .608, color: 0xcfc7b8, rgba: "rgba(207, 199, 184, 0.30)", dustRgba: "rgba(226, 220, 208, 0.65)", opacity: .60, moonColor: 0xdcd6ca, moonRadius: .020, speed: .00028, phase: 5.18 },
] as const;

// 4 sabuk asteroid berbatu Workspace (Satelit 4 — 4 peran: Dosen, Kaprodi, BAAK, Mahasiswa):
// aliran bongkahan batuan & magnetit bara dengan asteroid kecil bersudut (berbeda dari sabuk es Saturnus Satelit 2).
export const WORKSPACE_RING_TILT = { x: .78, y: .18, z: .42 } as const;
export const WORKSPACE_ROLE_RINGS = [
  { radius: .460, spread: .018, color: 0xdf5b42, strokeRgba: "rgba(223, 91, 66, 0.28)", rockRgba: "rgba(244, 128, 94, 0.84)", shardColor: 0xff8a6b, shardSize: .028, speed: -.00052, phase: .9 },
  { radius: .522, spread: .020, color: 0xe8ba62, strokeRgba: "rgba(232, 186, 98, 0.30)", rockRgba: "rgba(245, 208, 128, 0.86)", shardColor: 0xf7d488, shardSize: .031, speed: -.00040, phase: 2.5 },
  { radius: .586, spread: .018, color: 0xc97b52, strokeRgba: "rgba(201, 123, 82, 0.26)", rockRgba: "rgba(224, 152, 108, 0.80)", shardColor: 0xdba07a, shardSize: .026, speed: -.00031, phase: 4.1 },
  { radius: .650, spread: .022, color: 0x9e9285, strokeRgba: "rgba(176, 164, 150, 0.24)", rockRgba: "rgba(208, 196, 180, 0.78)", shardColor: 0xc8bdb0, shardSize: .025, speed: -.00024, phase: 5.5 },
] as const;

// 4 lapisan interaktif Satelit 3 (Cara Kerja) dari paling luar ke dalam satelit.
export const CARA_KERJA_LAYER_TILT = { x: .36, y: -.14, z: -.30 } as const;
export const CARA_KERJA_LAYERS = [
  { factor: 1.62, tilt: 0, rgba: "244, 207, 118" },
  { factor: 1.38, tilt: .16, rgba: "235, 208, 136" },
  { factor: 1.15, tilt: -.14, rgba: "255, 223, 142" },
  { factor: .60, tilt: 0, rgba: "255, 233, 166" },
] as const;

export function orbitPosition([inc, node, axis, ecc]: (typeof orbits)[number], angle: number, into = new Vector3()) {
  const x = axis * (Math.cos(angle) - ecc);
  const y = axis * Math.sqrt(1 - ecc * ecc) * Math.sin(angle);
  const ey = y * Math.cos(inc);
  return into.set(x * Math.cos(node) - ey * Math.sin(node), x * Math.sin(node) + ey * Math.cos(node), -y * Math.sin(inc));
}

// Canonical per-body orientation (Euler, radians), single source of truth shared
// by the WebGL tier (createSpatial) and the flat Canvas2D tier so both depict the
// SAME evolving orientation instead of an independent fixed bitmap.
// body 0 = core (ZXY); bodies 1-4 = satellites (XYZ), mirroring createSpatial.
export function bodyEuler(body: number, elapsed: number): { x: number; y: number; z: number; order: "XYZ" | "ZXY" } {
  if (body === 0) return { x: .16, y: -.12 + elapsed * .000093, z: -.28, order: "ZXY" };
  const i = body - 1;
  return { x: .13 + i * .16, y: .22 + elapsed * .00021 / (1 + i * .27), z: -.18, order: "XYZ" };
}

function ring(vertices: Vector3[], color: number, opacity: number) {
  return new LineLoop(new BufferGeometry().setFromPoints(vertices), new LineBasicMaterial({
    color, transparent: true, opacity, depthWrite: false,
  }));
}

function tracks(simple: boolean) {
  const group = new Group();
  const segments = simple ? 64 : 160;
  const ellipse = (orbit: (typeof orbits)[number], scale: number) =>
    Array.from({ length: segments }, (_, j) => orbitPosition(orbit, j * tau / segments).multiplyScalar(scale));
  const colors = [0xf3c17f, 0xf6d9a0, 0xc68b59, 0xb57547];
  orbits.forEach((orbit, i) => group.add(ring(ellipse(orbit, 1), colors[i]!, i === 0 ? .56 : .36)));
  if (simple) return group;

  // Graduations mark the mission track, not the other three orbital planes.
  const points: Vector3[] = [];
  for (let i = 0; i < 124; i++) {
    const p = orbitPosition(orbits[0], i * tau / 124);
    points.push(p.clone().multiplyScalar(1.048), p.multiplyScalar(i % 4 === 0 ? 1.119 : 1.075));
  }
  group.add(new LineSegments(new BufferGeometry().setFromPoints(points), new LineBasicMaterial({
    color: 0xddb36d, transparent: true, opacity: .55, depthWrite: false,
  })));
  for (const factor of [1.035, 1.126]) group.add(ring(ellipse(orbits[0], factor), 0xefc384, .29));
  return group;
}

function atmosphere(radius: number, simple: boolean) {
  const intensity = { value: 0 };
  const mesh = new Mesh(new SphereGeometry(radius, simple ? 24 : 48, simple ? 12 : 24), new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { intensity, tint: { value: new Color(0xe8aa65) } },
    vertexShader: `
      varying vec3 surfaceNormal;
      varying vec3 toEye;
      void main() {
        vec4 p = modelViewMatrix * vec4(position, 1.0);
        surfaceNormal = normalMatrix * normal;
        toEye = -p.xyz;
        gl_Position = projectionMatrix * p;
      }
    `,
    fragmentShader: `
      uniform float intensity;
      uniform vec3 tint;
      varying vec3 surfaceNormal;
      varying vec3 toEye;
      void main() {
        vec3 n = normalize(surfaceNormal);
        vec3 eye = normalize(toEye);
        float limb = pow(1.0 - clamp(dot(n, eye), 0.0, 1.0), 2.1);
        float light = 0.17 + 0.83 * max(0.0, dot(n,normalize(vec3(-0.8,0.8,0.6))));
        gl_FragColor = vec4(tint, limb * light * intensity * smoothstep(0.04, 0.31, length(toEye)));
        #include <colorspace_fragment>
      }
    `,
  }));
  return { mesh, intensity };
}

// Bake a canonical art plate to an offscreen canvas so the flat (2D) renderer
// can draw the same textured surfaces as the WebGL tier without network/deps.
// Returns undefined when there is no DOM (e.g. unit tests); callers fall back
// to the existing gradient surface.
let bakeCalls = 0;
// Test hook: number of bakeSurface / bakeGlobeSurface invocations. Asserts the
// per-body lazy bake is cached and never rebaked per frame (N09).
export function bakeCallCount(): number { return bakeCalls; }

// Canonical key light matched to the WebGL tier's key light at (-5, 6, 4.1)
// (direction from the core origin). Same terminator in Canvas and WebGL tiers.
const KEY_LIGHT: readonly [number, number, number] = [-0.57, 0.68, 0.46];
const AMBIENT = 0.30;
const GAIN = 1.05;

export type BakedGlobe = {
  canvas: HTMLCanvasElement;
  renderSpin: (yaw: number) => void;
};

// Bake a reusable spherical LUT + equirectangular texture once per body so the
// Canvas 2D tier rotates surface longitudes horizontally/axially (melintang)
// around the body's tilted pole — matching WebGL 3D — instead of spinning the
// whole shaded disc in-plane on Z.
export function bakeGlobeSurface(body: number, size: number): BakedGlobe | undefined {
  bakeCalls++; // Count every invocation: per-body lazy bake, cached per projector instance.
  if (typeof document === "undefined") return undefined; // Headless fallback: no DOM, degraded color disk.

  const texW = body === 0 ? 512 : 256;
  const texH = texW >> 1;
  const texMask = texW - 1;
  const texture = planetTexture(body, texW, 1);
  const source = texture.image as HTMLCanvasElement;
  const albedo = source.getContext("2d")!.getImageData(0, 0, texW, texH).data;
  texture.dispose();

  const disc = document.createElement("canvas");
  disc.width = disc.height = size;
  const ctx = disc.getContext("2d");
  if (!ctx) return undefined;
  const plate = ctx.createImageData(size, size);
  const out = plate.data;

  // Match the static axial tilt of bodyEuler so the planet spins around its
  // own tilted polar axis while KEY_LIGHT remains stationary in world space.
  const tilt = bodyEuler(body, 0);
  const cosX = Math.cos(-tilt.x);
  const sinX = Math.sin(-tilt.x);
  const cosZ = Math.cos(-tilt.z);
  const sinZ = Math.sin(-tilt.z);

  const maxPixels = size * size;
  const dstIdx = new Uint32Array(maxPixels);
  const uCol = new Uint16Array(maxPixels);
  const rowBase = new Uint32Array(maxPixels);
  const keyQ = new Uint16Array(maxPixels);
  let count = 0;

  for (let y = 0; y < size; y++) {
    const ny = 1 - (2 * y + 1) / size;
    for (let x = 0; x < size; x++) {
      const nx = (2 * x + 1) / size - 1;
      const rr = nx * nx + ny * ny;
      if (rr > 1) continue;
      const nz = Math.sqrt(1 - rr);

      // Transform view-space normal by inverse static axial tilt R_x(-rx) * R_z(-rz).
      const x1 = nx * cosZ - ny * sinZ;
      const y1 = nx * sinZ + ny * cosZ;
      const lx = x1;
      const ly = y1 * cosX - nz * sinX;
      const lz = y1 * sinX + nz * cosX;

      // Exact Three.js SphereGeometry UV mapping: front center (+Z) is u = 0.25.
      const u = ((0.25 + Math.atan2(lx, lz) / tau) % 1 + 1) % 1;
      const v = Math.min(0.999999, Math.max(0, 0.5 - Math.asin(Math.max(-1, Math.min(1, ly))) / Math.PI));

      const dot = KEY_LIGHT[0] * nx + KEY_LIGHT[1] * ny + KEY_LIGHT[2] * nz;
      const key = Math.min(1, Math.max(0, AMBIENT + GAIN * Math.max(0, dot)));

      const d = (y * size + x) * 4;
      out[d + 3] = 255;

      dstIdx[count] = d;
      uCol[count] = Math.floor(u * texW) & texMask;
      rowBase[count] = Math.floor(v * texH) * texW;
      keyQ[count] = Math.round(key * 256);
      count++;
    }
  }

  let lastShift = -1;
  function renderSpin(yaw: number) {
    // Rotating the sphere mesh by +yaw around +Y shifts front-facing longitudes toward -u.
    const shift = ((Math.round((-yaw / tau) * texW) % texW) + texW) % texW;
    if (shift === lastShift) return;
    lastShift = shift;
    for (let k = 0; k < count; k++) {
      const src = (rowBase[k]! + ((uCol[k]! + shift) & texMask)) * 4;
      const q = keyQ[k]!;
      const d = dstIdx[k]!;
      out[d] = (albedo[src]! * q) >> 8;
      out[d + 1] = (albedo[src + 1]! * q) >> 8;
      out[d + 2] = (albedo[src + 2]! * q) >> 8;
    }
    ctx!.putImageData(plate, 0, 0);
  }

  renderSpin(tilt.y);
  return { canvas: disc, renderSpin };
}

export function bakeSurface(body: number, size: number): HTMLCanvasElement | undefined {
  return bakeGlobeSurface(body, size)?.canvas;
}

function ringDustTexture(colorHex: number, seed: number): CanvasTexture | null {
  if (typeof document === "undefined") return null;
  const w = 128;
  const h = 32;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  const color = new Color(colorHex);
  const r0 = Math.round(color.r * 255);
  const g0 = Math.round(color.g * 255);
  const b0 = Math.round(color.b * 255);
  const data = ctx.createImageData(w, h);
  for (let y = 0; y < h; y++) {
    const radial = (y + .5) / h;
    const envelope = Math.sin(radial * Math.PI);
    const fineBand = .55 + .45 * Math.sin(radial * 25 + seed * 1.9) * Math.cos(radial * 11 - seed);
    for (let x = 0; x < w; x++) {
      const ang = (x / w) * tau;
      const clump = .72 + .28 * Math.sin(ang * 3 + seed * 2.1 + radial * 4) * Math.cos(ang * 7 - seed);
      const grain = Math.sin((x * 19 + y * 53 + seed * 37) * 12.9898) * 43758.5453;
      const frac = grain - Math.floor(grain);
      const density = Math.min(1, Math.max(0, envelope * (.45 + .55 * fineBand) * clump * (.75 + .45 * frac)));
      const idx = (y * w + x) * 4;
      data.data[idx] = Math.min(255, Math.round(r0 * (.88 + .2 * frac)));
      data.data[idx + 1] = Math.min(255, Math.round(g0 * (.88 + .2 * frac)));
      data.data[idx + 2] = Math.min(255, Math.round(b0 * (.88 + .2 * frac)));
      data.data[idx + 3] = Math.round(density * 235);
    }
  }
  ctx.putImageData(data, 0, 0);
  const tex = new CanvasTexture(canvas);
  tex.colorSpace = SRGBColorSpace;
  return tex;
}

function polarRingGeometry(inner: number, outer: number, segments: number) {
  const geom = new RingGeometry(inner, outer, segments, 1);
  const pos = geom.attributes.position as BufferAttribute;
  const uv = geom.attributes.uv as BufferAttribute;
  const span = Math.max(.0001, outer - inner);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const r = Math.hypot(x, y);
    const u = (Math.atan2(y, x) / tau + 1) % 1;
    const v = Math.max(0, Math.min(1, (r - inner) / span));
    uv.setXY(i, u, v);
  }
  uv.needsUpdate = true;
  return geom;
}

function beltDust(simple: boolean): Points {
  const perRing = simple ? 42 : 96;
  const total = EKOSISTEM_ROLE_RINGS.length * perRing;
  const positions = new Float32Array(total * 3);
  const colors = new Float32Array(total * 3);
  let k = 0;
  EKOSISTEM_ROLE_RINGS.forEach((spec, rIdx) => {
    const c = new Color(spec.color);
    for (let i = 0; i < perRing; i++) {
      const h1 = Math.sin((rIdx * 97 + i * 31 + 7) * 12.9898) * 43758.5453;
      const f1 = h1 - Math.floor(h1);
      const h2 = Math.sin((rIdx * 53 + i * 71 + 19) * 78.233) * 43758.5453;
      const f2 = h2 - Math.floor(h2);
      const ang = (i / perRing) * tau + f1 * .24;
      const rad = spec.inner + (.12 + .76 * f2) * (spec.outer - spec.inner);
      positions[k * 3] = Math.cos(ang) * rad;
      positions[k * 3 + 1] = (f1 - .5) * .014;
      positions[k * 3 + 2] = Math.sin(ang) * rad;
      const lum = .78 + .35 * f2;
      colors[k * 3] = Math.min(1, c.r * lum);
      colors[k * 3 + 1] = Math.min(1, c.g * lum);
      colors[k * 3 + 2] = Math.min(1, c.b * lum);
      k++;
    }
  });
  const geom = new BufferGeometry();
  geom.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geom.setAttribute("color", new Float32BufferAttribute(colors, 3));
  return new Points(geom, new PointsMaterial({
    size: simple ? .018 : .014,
    sizeAttenuation: true,
    vertexColors: true,
    transparent: true,
    opacity: .84,
    depthWrite: false,
  }));
}

export function disposeArt(group: Group) {
  group.traverse((item) => {
    if (item instanceof Mesh || item instanceof LineLoop || item instanceof LineSegments || item instanceof Points) {
      if (item.material instanceof MeshPhongMaterial || item.material instanceof MeshBasicMaterial) {
        item.material.map?.dispose();
      }
      item.material.dispose();
      item.geometry.dispose();
    }
  });
  group.clear();
}

export function makeArt(simple: boolean, aniso: number) {
  const root = new Group();
  try {
    const makeBody = (radius: number, i: number, fullSegments: number) => {
      const size = simple ? (i === 0 ? 512 : 256) : i === 0 ? 768 : i === 1 ? 512 : 256;
      const map = planetTexture(i, size, simple ? Math.min(2, aniso) : aniso);
      const segments = simple ? 40 : Math.max(64, fullSegments);
      const body = new Mesh(new SphereGeometry(radius, segments, Math.ceil(segments * .66)), new MeshPhongMaterial({
        map,
        bumpMap: simple ? null : map,
        bumpScale: i === 0 ? .038 : .015,
        specular: i === 2 ? 0x383530 : 0x653714,
        shininess: i === 0 ? 18 : 12,
      }));
      root.add(body);
      return body;
    };
    const core = makeBody(coreRadius, 0, 96);
    const satellites = orbits.map((orbit, i) => ({
      orbit, target: destinations[i]!, mesh: makeBody(orbit[6], i + 1, [48, 44, 36, 18][i]!),
    }));
    const belt = new Group();
    belt.rotation.set(EKOSISTEM_RING_TILT.x, EKOSISTEM_RING_TILT.y, EKOSISTEM_RING_TILT.z);
    const ringSegments = simple ? 44 : 80;
    const moonlets: { mesh: Mesh; midRadius: number; speed: number; phase: number }[] = [];
    EKOSISTEM_ROLE_RINGS.forEach((spec, idx) => {
      const tex = ringDustTexture(spec.color, idx + 1);
      const band = new Mesh(
        polarRingGeometry(spec.inner, spec.outer, ringSegments),
        new MeshBasicMaterial({
          map: tex,
          color: tex ? 0xffffff : spec.color,
          side: DoubleSide,
          transparent: true,
          opacity: spec.opacity,
          depthWrite: false,
        }),
      );
      band.rotation.x = -Math.PI / 2;
      belt.add(band);

      const moonlet = new Mesh(
        new SphereGeometry(spec.moonRadius, simple ? 10 : 16, simple ? 8 : 12),
        new MeshPhongMaterial({
          color: spec.moonColor,
          emissive: spec.moonColor,
          emissiveIntensity: .22,
          shininess: 24,
        }),
      );
      belt.add(moonlet);
      moonlets.push({
        mesh: moonlet,
        midRadius: (spec.inner + spec.outer) * .5,
        speed: spec.speed,
        phase: spec.phase,
      });
    });
    belt.add(beltDust(simple));

    // 4 sabuk asteroid berbatu Satelit 4 (Workspace): filamen magnetit tipis + sebaran batu asteroid + 4 pecahan asteroid bersudut.
    const workspaceBelt = new Group();
    workspaceBelt.rotation.set(WORKSPACE_RING_TILT.x, WORKSPACE_RING_TILT.y, WORKSPACE_RING_TILT.z);
    const asteroidShards: { mesh: Mesh; radius: number; speed: number; phase: number }[] = [];
    const rockCountPerRing = simple ? 30 : 68;
    const rockPositions = new Float32Array(WORKSPACE_ROLE_RINGS.length * rockCountPerRing * 3);
    const rockColors = new Float32Array(WORKSPACE_ROLE_RINGS.length * rockCountPerRing * 3);
    let rCursor = 0;
    WORKSPACE_ROLE_RINGS.forEach((spec, rIdx) => {
      // Segmented rocky arc dashes along each asteroid orbit (different from Ekosistem's icy sheet).
      const dashSegs = simple ? 24 : 36;
      const dashPts: Vector3[] = [];
      for (let d = 0; d < dashSegs; d++) {
        if (d % 2 === 1) continue;
        const a0 = (d / dashSegs) * tau;
        const a1 = ((d + .72) / dashSegs) * tau;
        dashPts.push(
          new Vector3(spec.radius * Math.cos(a0), 0, spec.radius * Math.sin(a0)),
          new Vector3(spec.radius * Math.cos(a1), 0, spec.radius * Math.sin(a1)),
        );
      }
      workspaceBelt.add(new LineSegments(
        new BufferGeometry().setFromPoints(dashPts),
        new LineBasicMaterial({ color: spec.color, transparent: true, opacity: .38, depthWrite: false }),
      ));

      const rc = new Color(spec.color);
      for (let j = 0; j < rockCountPerRing; j++) {
        const h1 = Math.sin((rIdx * 131 + j * 43 + 11) * 12.9898) * 43758.5453;
        const f1 = h1 - Math.floor(h1);
        const h2 = Math.sin((rIdx * 67 + j * 89 + 23) * 78.233) * 43758.5453;
        const f2 = h2 - Math.floor(h2);
        const ang = (j / rockCountPerRing) * tau + f1 * .45;
        const rr = spec.radius + (f2 - .5) * 2 * spec.spread;
        rockPositions[rCursor * 3] = Math.cos(ang) * rr;
        rockPositions[rCursor * 3 + 1] = (f1 - .5) * .026;
        rockPositions[rCursor * 3 + 2] = Math.sin(ang) * rr;
        const lum = .75 + .45 * f2;
        rockColors[rCursor * 3] = Math.min(1, rc.r * lum);
        rockColors[rCursor * 3 + 1] = Math.min(1, rc.g * lum);
        rockColors[rCursor * 3 + 2] = Math.min(1, rc.b * lum);
        rCursor++;
      }

      const shard = new Mesh(
        new DodecahedronGeometry(spec.shardSize, 0),
        new MeshPhongMaterial({
          color: spec.shardColor,
          emissive: spec.color,
          emissiveIntensity: .18,
          flatShading: true,
          shininess: 14,
        }),
      );
      shard.scale.set(1.28, .74, .95);
      workspaceBelt.add(shard);
      asteroidShards.push({ mesh: shard, radius: spec.radius, speed: spec.speed, phase: spec.phase });
    });
    const rockGeom = new BufferGeometry();
    rockGeom.setAttribute("position", new Float32BufferAttribute(rockPositions, 3));
    rockGeom.setAttribute("color", new Float32BufferAttribute(rockColors, 3));
    workspaceBelt.add(new Points(rockGeom, new PointsMaterial({
      size: simple ? .026 : .021,
      sizeAttenuation: true,
      vertexColors: true,
      transparent: true,
      opacity: .92,
      depthWrite: false,
    })));

    // 4 lapisan interaktif Satelit 3 (Cara Kerja): dari paling luar (tahap 01) hingga inti dalam satelit (tahap 04).
    const workflowGroup = new Group();
    workflowGroup.visible = false;
    const workflowLayers = CARA_KERJA_LAYERS.map((spec, idx) => {
      const layerRadius = orbits[2][6] * spec.factor;
      const layer = new Group();
      layer.rotation.set(CARA_KERJA_LAYER_TILT.x + spec.tilt, CARA_KERJA_LAYER_TILT.y, CARA_KERJA_LAYER_TILT.z);
      const pts = Array.from({ length: simple ? 48 : 72 }, (_, i) => {
        const a = (i / (simple ? 48 : 72)) * tau;
        return new Vector3(layerRadius * Math.cos(a), 0, layerRadius * Math.sin(a));
      });
      const loopMat = new LineBasicMaterial({ color: 0xf4d27c, transparent: true, opacity: .35, depthWrite: false });
      const loop = new LineLoop(new BufferGeometry().setFromPoints(pts), loopMat);
      layer.add(loop);

      let meridianMat: LineBasicMaterial | undefined;
      let coreMat: MeshBasicMaterial | undefined;
      let halo: { mesh: Mesh; intensity: { value: number } } | undefined;

      if (idx < 3) {
        const meridianPts = pts.map((p) => new Vector3(p.x, p.z, 0));
        meridianMat = new LineBasicMaterial({ color: 0xe7c777, transparent: true, opacity: .18, depthWrite: false });
        layer.add(new LineLoop(new BufferGeometry().setFromPoints(meridianPts), meridianMat));
        halo = atmosphere(layerRadius, simple);
        halo.intensity.value = 0;
        layer.add(halo.mesh);
      } else {
        coreMat = new MeshBasicMaterial({ color: 0xffe59c, transparent: true, opacity: .3, depthWrite: false });
        const nucleus = new Mesh(new SphereGeometry(layerRadius, simple ? 18 : 28, simple ? 12 : 18), coreMat);
        layer.add(nucleus);
      }

      workflowGroup.add(layer);
      return { layer, loopMat, meridianMat, coreMat, halo };
    });

    const shells = (simple ? [.55] : [.465, .54, .65]).map(r => atmosphere(r, simple));
    root.add(tracks(simple), belt, workspaceBelt, workflowGroup, ...shells.map(({ mesh }) => mesh));
    if (!simple) {
      const rim = atmosphere(coreRadius * 1.012, false);
      rim.intensity.value = .27;
      root.add(rim.mesh);
    }
    return { root, core, satellites, belt, moonlets, workspaceBelt, asteroidShards, workflowGroup, workflowLayers, shells };
  } catch (error) {
    disposeArt(root);
    throw error;
  }
}
