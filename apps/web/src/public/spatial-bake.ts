import { bakePlanetCanvas } from "./planet-canvas";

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

export function orbitPositionInto<T extends { set(x: number, y: number, z: number): unknown }>(
  [inc, node, axis, ecc]: (typeof orbits)[number],
  angle: number,
  into: T,
): T {
  const x = axis * (Math.cos(angle) - ecc);
  const y = axis * Math.sqrt(1 - ecc * ecc) * Math.sin(angle);
  const ey = y * Math.cos(inc);
  into.set(x * Math.cos(node) - ey * Math.sin(node), x * Math.sin(node) + ey * Math.cos(node), -y * Math.sin(inc));
  return into;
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

let bakeCalls = 0;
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

export function bakeGlobeSurface(body: number, size: number): BakedGlobe | undefined {
  bakeCalls++;
  if (typeof document === "undefined") return undefined;

  const texW = body === 0 ? 512 : 256;
  const texH = texW >> 1;
  const texMask = texW - 1;
  const source = bakePlanetCanvas(body, texW);
  const albedo = source.getContext("2d")!.getImageData(0, 0, texW, texH).data;

  const disc = document.createElement("canvas");
  disc.width = disc.height = size;
  const ctx = disc.getContext("2d");
  if (!ctx) return undefined;
  const plate = ctx.createImageData(size, size);
  const out = plate.data;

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

      const x1 = nx * cosZ - ny * sinZ;
      const y1 = nx * sinZ + ny * cosZ;
      const lx = x1;
      const ly = y1 * cosX - nz * sinX;
      const lz = y1 * sinX + nz * cosX;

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
