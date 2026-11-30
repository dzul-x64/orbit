import {
  BufferGeometry, Color, Group, LineBasicMaterial, LineLoop, LineSegments, Mesh,
  MeshPhongMaterial, ShaderMaterial, SphereGeometry, Vector3,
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
// Test hook: number of bakeSurface invocations. Asserts the per-body lazy bake
// is cached and never rebaked per frame (N09).
export function bakeCallCount(): number { return bakeCalls; }

export function bakeSurface(body: number, size: number): HTMLCanvasElement | undefined {
  bakeCalls++; // Count every invocation: per-body lazy bake, cached per projector instance (never rebaked per frame).
  if (typeof document === "undefined") return undefined; // Headless fallback: no DOM, no texture, degraded color disk.
  const texture = planetTexture(body, size * 2, 1);
  const source = texture.image as HTMLCanvasElement;
  const colors = source.getContext("2d")!.getImageData(0, 0, source.width, source.height).data;
  texture.dispose();
  const disc = document.createElement("canvas");
  disc.width = disc.height = size;
  const ctx = disc.getContext("2d");
  if (!ctx) return undefined;
  const plate = ctx.createImageData(size, size);
  // Canonical key light matched to the WebGL tier's key light at (-5, 6, 4.1)
  // (direction from the core origin). Same terminator in Canvas and WebGL tiers.
  // Ambient floor ~ WebGL AmbientLight (.28); gain bounded so output never exceeds
  // the source texture (no blown-out yellow on the 2D tier).
  const KEY_LIGHT: readonly [number, number, number] = [-0.57, 0.68, 0.46];
  const AMBIENT = 0.30;
  const GAIN = 1.05;
  // ponytail: Canvas2D cannot reproduce WebGL Phong multi-light + bump + rotation;
  // ceiling is terminator-aligned key light. Upgrade path: offline/atlas baked
  // Three.js view (R10 correction). One baked view per body; engraved bands come
  // straight from planetTexture, so both tiers keep the same grooves/seams.
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const nx = (2 * x + 1) / size - 1, ny = 1 - (2 * y + 1) / size;
    const rr = nx * nx + ny * ny;
    if (rr > 1) continue;
    const nz = Math.sqrt(1 - rr);
    const u = (.42 + Math.atan2(nx, nz) / tau) * source.width;
    const v = (.5 - Math.asin(ny) / Math.PI) * source.height;
    const from = (Math.floor(v) * source.width + Math.floor(u)) * 4;
    const to = (y * size + x) * 4;
    const dot = KEY_LIGHT[0] * nx + KEY_LIGHT[1] * ny + KEY_LIGHT[2] * nz;
    const key = Math.min(1, Math.max(0, AMBIENT + GAIN * Math.max(0, dot)));
    for (let c = 0; c < 3; c++) plate.data[to + c] = colors[from + c]! * key;
    plate.data[to + 3] = 255;
  }
  ctx.putImageData(plate, 0, 0);
  return disc;
}

export function disposeArt(group: Group) {
  group.traverse((item) => {
    if (item instanceof Mesh || item instanceof LineLoop || item instanceof LineSegments) {
      if (item.material instanceof MeshPhongMaterial) item.material.map?.dispose();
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
      const size = simple ? (i === 0 ? 384 : 128) : i === 0 ? 768 : i === 1 ? 512 : 256;
      const map = planetTexture(i, size, simple ? 1 : aniso);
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
    belt.rotation.set(.49, .12, -.49);
    for (const radius of simple ? [.495] : [.495, .452]) {
      const count = simple ? 40 : 68;
      belt.add(ring(Array.from({ length: count }, (_, i) => {
        const a = i * tau / count;
        return new Vector3(radius * Math.cos(a), 0, radius * Math.sin(a));
      }), 0xf7deb0, radius > .46 ? .84 : .38));
    }
    const shells = (simple ? [.55] : [.465, .54, .65]).map(r => atmosphere(r, simple));
    root.add(tracks(simple), belt, ...shells.map(({ mesh }) => mesh));
    if (!simple) {
      const rim = atmosphere(coreRadius * 1.012, false);
      rim.intensity.value = .27;
      root.add(rim.mesh);
    }
    return { root, core, satellites, belt, shells };
  } catch (error) {
    disposeArt(root);
    throw error;
  }
}
