import { CanvasTexture, SRGBColorSpace } from "three";

// Original, repeatable globe plates: periodic erosion, lathed seams, and ink stipple.
type RGB = readonly [number, number, number];
const plates: readonly { dark: RGB; light: RGB; seams: number; grain: number }[] = [
  { dark: [51, 25, 10], light: [247, 190, 92], seams: 1, grain: .13 }, // chiseled gold
  { dark: [91, 46, 21], light: [237, 185, 106], seams: .45, grain: .09 }, // atmospheric brass
  { dark: [109, 96, 71], light: [245, 230, 187], seams: .65, grain: .08 }, // chalk ivory
  { dark: [63, 21, 14], light: [233, 127, 79], seams: 0, grain: .16 }, // iron oxide
  { dark: [47, 10, 12], light: [223, 62, 49], seams: .25, grain: .13 }, // red alloy
];

function hash(x: number, y: number, seed: number) {
  let n = Math.imul(x + seed * 159, 374761393) + Math.imul(y, 668265263);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

const fade = (x: number) => x * x * (3 - 2 * x);
function noise(u: number, v: number, cells: number, seed: number) {
  const x = u * cells;
  const y = v * cells * .52;
  const a = Math.floor(x);
  const b = Math.floor(y);
  const i = (a % cells + cells) % cells;
  const j = (i + 1) % cells;
  const tx = fade(x - a);
  const ty = fade(y - b);
  const left = hash(i, b, seed) * (1 - ty) + hash(i, b + 1, seed) * ty;
  const right = hash(j, b, seed) * (1 - ty) + hash(j, b + 1, seed) * ty;
  return left * (1 - tx) + right * tx;
}

const equator = [
  [.222, .0014], [.307, .003], [.319, .0008], [.406, .0015], [.493, .0035],
  [.504, .0012], [.520, .0023], [.611, .0018], [.689, .0037], [.703, .0011], [.786, .0014],
] as const;

export function planetTexture(body: number, size: number, aniso: number) {
  const plate = plates[body] ?? plates[0]!;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size / 2;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("ORBIT texture canvas unavailable");
  // Mineral relief is low-frequency; only machined seams and stipple need output resolution.
  const grid = Math.min(128, size >> 2);
  const relief = new Float32Array(grid * (grid / 2 + 1));
  const drift = new Float32Array(relief.length);
  const pixels = ctx.createImageData(canvas.width, canvas.height);
  const seed = body * 7 + 23;
  for (let y = 0; y <= grid / 2; y++) {
    const v = y * 2 / grid;
    for (let x = 0; x < grid; x++) {
      const u = x / grid;
      const warp = noise(u, v, 6, seed + 4) - .5;
      const slope = noise(u + warp * .09, v, 13, seed + 7) - .5;
      const rock = noise(u + warp * .037, v + slope * .035, 40, seed + 2) - .5;
      relief[y * grid + x] = warp * .34 + slope * .43 + rock * .25;
      drift[y * grid + x] = warp * .020 + slope * .006;
    }
  }
  const groove = new Float32Array(4096);
  for (let i = 0; i < groove.length; i++) {
    const v = i / groove.length;
    let mark = Math.sin(v * 69) * .038;
    for (const [line, width] of equator) {
      const d = v - line;
      if (d > -width * 2 && d < width) mark += d < -width * .53 ? .15 : -.24;
    }
    groove[i] = mark * plate.seams;
  }
  const sample = (field: Float32Array, i: number, j: number, tx: number, ty: number) =>
    (field[i]! * (1 - tx) + field[j]! * tx) * (1 - ty) +
    (field[i + grid]! * (1 - tx) + field[j + grid]! * tx) * ty;

  for (let y = 0; y < canvas.height; y++) {
    const v = (y + .5) / canvas.height;
    const polar = Math.sin(v * Math.PI);
    const gy = v * grid / 2;
    const row = Math.floor(gy) * grid;
    const ty = gy % 1;
    const meridianRow = Math.sin(v * 490) > -.26;
    const tickRow = (v > .508 && v < .513) || (v > .314 && v < .316) || (v > .695 && v < .698);
    for (let x = 0; x < size; x++) {
      const u = (x + .5) / size;
      const gx = u * grid;
      const column = Math.floor(gx);
      const left = row + column;
      const right = row + (column + 1) % grid;
      const tx = gx % 1;
      const grain = hash(x, y, seed + 1) - .5;
      const stone = sample(relief, left, right, tx, ty);
      let shade = .63 + polar * stone + grain * plate.grain;

      if (plate.seams) {
        const lat = v + polar * sample(drift, left, right, tx, ty);
        shade += groove[Math.floor(lat * groove.length)]!;
        if (body === 0) {
          if (tickRow && (u * 144) % 1 < .27) shade -= .27;
          if (meridianRow && (u * 24 + .5) % 1 < .018) shade -= .08 * polar;
        }
      } else if (stone < -.13) {
        shade -= .135;
      }

      const i = (y * size + x) * 4;
      pixels.data[i] = plate.dark[0] + (plate.light[0] - plate.dark[0]) * shade;
      pixels.data[i + 1] = plate.dark[1] + (plate.light[1] - plate.dark[1]) * shade;
      pixels.data[i + 2] = plate.dark[2] + (plate.light[2] - plate.dark[2]) * shade;
      pixels.data[i + 3] = 255;
    }
  }
  ctx.putImageData(pixels, 0, 0);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = aniso;
  return texture;
}
