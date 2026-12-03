// Landing sky: physically modeled deep-space scenery behind the orbital field.
// Deterministic, dependency-free Canvas2D astrophysics approximations cached per
// camera state. No destinations, actions, or routes are attached to any sky feature.
const TAU = Math.PI * 2;

// Seeded PRNG (LCG): stable output across frames and resizes.
let rngSeed = 1;
function srnd(): number {
  rngSeed = (rngSeed * 1664525 + 1013904223) | 0;
  return (rngSeed >>> 0) / 4294967296;
}
function srndRange(a: number, b: number): number { return a + srnd() * (b - a); }
function srndGauss(): number {
  const u1 = Math.max(1e-6, srnd());
  const u2 = srnd();
  return Math.sqrt(-2 * Math.log(u1)) * Math.cos(TAU * u2);
}
function seed(s: number) { rngSeed = s >>> 0; }

// Approximate Planck blackbody locus RGB [0..255] from effective temperature T (1,500K - 28,000K).
function blackbodyRGB(kelvin: number): readonly [number, number, number] {
  const t = Math.max(15, Math.min(280, kelvin / 100));
  let r: number;
  let g: number;
  let b: number;

  if (t <= 66) {
    r = 255;
    g = 99.4708025861 * Math.log(Math.max(1, t)) - 161.1195681661;
    b = t <= 19 ? 0 : 138.5177312231 * Math.log(t - 10) - 305.0447927307;
  } else {
    r = 329.698727446 * Math.pow(t - 60, -0.1332047592);
    g = 288.1221695283 * Math.pow(t - 60, -0.0755148492);
    b = 255;
  }
  return [
    Math.max(0, Math.min(255, Math.round(r))),
    Math.max(0, Math.min(255, Math.round(g))),
    Math.max(0, Math.min(255, Math.round(b))),
  ];
}

// Smooth value noise + 3-octave FBM for turbulent interstellar medium filaments.
function hash2(ix: number, iy: number): number {
  let n = Math.imul(ix, 374761393) + Math.imul(iy, 668265263);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}
function fbm(x: number, y: number): number {
  let amp = 0.5;
  let sum = 0;
  let freq = 1;
  for (let o = 0; o < 3; o++) {
    const fx = x * freq;
    const fy = y * freq;
    const ix = Math.floor(fx);
    const iy = Math.floor(fy);
    const tx = fx - ix;
    const ty = fy - iy;
    const sx = tx * tx * (3 - 2 * tx);
    const sy = ty * ty * (3 - 2 * ty);
    const n0 = hash2(ix, iy) * (1 - sx) + hash2(ix + 1, iy) * sx;
    const n1 = hash2(ix, iy + 1) * (1 - sx) + hash2(ix + 1, iy + 1) * sx;
    sum += (n0 * (1 - sy) + n1 * sy) * amp;
    freq *= 2.05;
    amp *= 0.5;
  }
  return sum;
}

type SkyLayer = {
  pan: number;
  zoomPow: number;
  draw(ctx: CanvasRenderingContext2D, w: number, h: number, elapsed: number): void;
};

// Stellar field & Plummer-sphere star clusters (rho(r) ~ (1 + r^2/a^2)^(-5/2)).
function drawClusters(ctx: CanvasRenderingContext2D, w: number, h: number) {
  seed(17);
  // Salpeter-like stellar temperature mix: mostly K/G/F/A, fewer hot O/B giants.
  const temps = [3400, 4200, 5200, 5800, 6600, 8800, 14500];
  const fieldCount = 210;
  for (let i = 0; i < fieldCount; i++) {
    const temp = temps[Math.min(temps.length - 1, Math.floor(Math.pow(srnd(), 1.65) * temps.length))]!;
    const [r, g, b] = blackbodyRGB(temp);
    // Apparent magnitude spread (power-law faint bias)
    const lum = Math.pow(srnd(), 2.35);
    const rad = 0.34 + lum * 1.5;
    const alpha = 0.24 + lum * 0.72;
    const x = srndRange(-w * 0.68, w * 0.68);
    const y = srndRange(-h * 0.68, h * 0.68);

    if (lum > 0.45) {
      const haloR = rad * 4.5;
      const psf = ctx.createRadialGradient(x, y, 0, x, y, haloR);
      psf.addColorStop(0, `rgba(${r},${g},${b},${(alpha * 0.95).toFixed(2)})`);
      psf.addColorStop(0.28, `rgba(${r},${g},${b},${(alpha * 0.36).toFixed(2)})`);
      psf.addColorStop(1, `rgba(${r},${g},${b},0)`);
      ctx.fillStyle = psf;
      ctx.beginPath();
      ctx.arc(x, y, haloR, 0, TAU);
      ctx.fill();
    }

    ctx.fillStyle = `rgba(${r},${g},${b},${alpha.toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(x, y, rad * 0.75, 0, TAU);
    ctx.fill();

    // Telescope spider diffraction spikes on only the brightest magnitude stars
    if (lum > 0.84) {
      const spikeLen = 6 + lum * 7;
      const gradH = ctx.createLinearGradient(x - spikeLen, y, x + spikeLen, y);
      gradH.addColorStop(0, `rgba(${r},${g},${b},0)`);
      gradH.addColorStop(0.5, `rgba(${r},${g},${b},0.34)`);
      gradH.addColorStop(1, `rgba(${r},${g},${b},0)`);
      ctx.strokeStyle = gradH;
      ctx.lineWidth = 0.7;
      ctx.beginPath();
      ctx.moveTo(x - spikeLen, y); ctx.lineTo(x + spikeLen, y);
      ctx.stroke();

      const gradV = ctx.createLinearGradient(x, y - spikeLen, x, y + spikeLen);
      gradV.addColorStop(0, `rgba(${r},${g},${b},0)`);
      gradV.addColorStop(0.5, `rgba(${r},${g},${b},0.34)`);
      gradV.addColorStop(1, `rgba(${r},${g},${b},0)`);
      ctx.strokeStyle = gradV;
      ctx.beginPath();
      ctx.moveTo(x, y - spikeLen); ctx.lineTo(x, y + spikeLen);
      ctx.stroke();
    }
  }

  // Plummer-model globular / open clusters: r(u) = a / sqrt(u^(-2/3) - 1)
  const clusters: [number, number, number, number, number, number][] = [
    [-380, -185, 76, 11, 13200, 0.75], // Young OB open cluster (Pleiades-like)
    [-210, 235, 88, 7.8, 4700, 0.85],  // Old globular cluster (warm golden core)
    [455, 130, 64, 10, 7400, 0.68],    // Intermediate galactic open cluster
    [515, -225, 58, 9.5, 11200, 0.78], // Outer northeast OB association
    [-545, 70, 68, 8.2, 5400, 0.82],   // Western halo cluster
  ];
  for (const [cx, cy, count, scaleA, meanT, ellip] of clusters) {
    const [cr, cg, cb] = blackbodyRGB(meanT);
    const coreGlow = ctx.createRadialGradient(cx, cy, 0, cx, cy, scaleA * 3.5);
    coreGlow.addColorStop(0, `rgba(${cr},${cg},${cb},0.16)`);
    coreGlow.addColorStop(0.5, `rgba(${cr},${cg},${cb},0.05)`);
    coreGlow.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = coreGlow;
    ctx.beginPath();
    ctx.arc(cx, cy, scaleA * 3.5, 0, TAU);
    ctx.fill();

    for (let i = 0; i < count; i++) {
      const u = Math.max(0.015, Math.min(0.96, srnd()));
      const radius = Math.min(scaleA * 4.2, scaleA / Math.sqrt(Math.pow(u, -2 / 3) - 1));
      const ang = srnd() * TAU;
      const sx = cx + Math.cos(ang) * radius;
      const sy = cy + Math.sin(ang) * radius * ellip;
      const [sr, sg, sb] = blackbodyRGB(meanT + srndGauss() * 1600);
      const starRad = 0.25 + Math.pow(srnd(), 2.2) * 0.95;
      ctx.fillStyle = `rgba(${sr},${sg},${sb},${(0.28 + srnd() * 0.65).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(sx, sy, starRad, 0, TAU);
      ctx.fill();
    }
  }
}

// Galactic plane Milky Way haze + pixel-baked volumetric FBM emission/reflection nebula.
// Baked once into an offscreen pixel buffer using domain-warped FBM turbulence
// so there are zero overlapping-circle edge artifacts or tonal banding.
let nebulaStamp: HTMLCanvasElement | null = null;

function buildNebulaStamp(): HTMLCanvasElement | null {
  if (typeof document === "undefined") return null;
  if (nebulaStamp) return nebulaStamp;

  const W = 420;
  const H = 260;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  const img = ctx.createImageData(W, H);
  const data = img.data;

  for (let py = 0; py < H; py++) {
    const ny = (py / (H - 1)) * 2 - 1;
    for (let px = 0; px < W; px++) {
      const nx = (px / (W - 1)) * 2 - 1;

      // Tilted galactic band envelope along minor diagonal
      const bandU = nx * 0.84 - ny * 0.54;
      const bandV = nx * 0.54 + ny * 0.84;
      const galacticEnv = Math.exp(-bandV * bandV * 2.1) * Math.exp(-bandU * bandU * 0.7);

      // Domain-warped FBM filaments
      const wx = fbm(nx * 2.4 + 4.1, ny * 2.4 + 1.7);
      const wy = fbm(nx * 2.4 + 9.3, ny * 2.4 + 5.2);
      const density = fbm(nx * 3.1 + wx * 1.45, ny * 3.1 + wy * 1.45);
      const dustRift = fbm(nx * 5.2 - wx * 0.9, ny * 5.2 + wy * 0.9);

      // Radial soft corner taper so the rectangular stamp edges always hit zero alpha
      const borderFade = Math.max(0, 1 - Math.pow(Math.max(Math.abs(nx), Math.abs(ny)), 3.2));
      const gas = Math.max(0, density - 0.24) * 1.45 * borderFade;
      const extinction = 1 - Math.max(0, dustRift - 0.52) * 1.1;

      // Upper-left ionized H-alpha / [O III] cloud + lower-right warm reflection cloud
      const hAlphaPeak = Math.exp(-Math.pow(nx + 0.42, 2) * 4.5 - Math.pow(ny + 0.16, 2) * 5.0);
      const oiiiPeak = Math.exp(-Math.pow(nx + 0.54, 2) * 5.2 - Math.pow(ny + 0.04, 2) * 5.8);
      const reflectPeak = Math.exp(-Math.pow(nx - 0.44, 2) * 3.8 - Math.pow(ny - 0.08, 2) * 4.5);

      const bandGlow = galacticEnv * (0.28 + 0.72 * gas) * borderFade;
      const r =
        (38 * bandGlow + 178 * hAlphaPeak * gas + 24 * oiiiPeak * gas + 115 * reflectPeak * gas) *
        extinction;
      const g =
        (46 * bandGlow + 58 * hAlphaPeak * gas + 128 * oiiiPeak * gas + 98 * reflectPeak * gas) *
        extinction;
      const b =
        (72 * bandGlow + 88 * hAlphaPeak * gas + 158 * oiiiPeak * gas + 156 * reflectPeak * gas) *
        extinction;

      const alpha = Math.min(0.42, (bandGlow * 0.22 + (hAlphaPeak + oiiiPeak + reflectPeak) * gas * 0.24) * extinction);
      const idx = (py * W + px) * 4;
      data[idx] = Math.min(255, Math.round(r));
      data[idx + 1] = Math.min(255, Math.round(g));
      data[idx + 2] = Math.min(255, Math.round(b));
      data[idx + 3] = Math.round(alpha * 255);
    }
  }

  ctx.putImageData(img, 0, 0);
  nebulaStamp = canvas;
  return canvas;
}

// Planetary nebula shell + faint background lenticular/elliptical galaxies in outer quadrants.
function drawNebula(ctx: CanvasRenderingContext2D, w: number, h: number) {
  const spanW = Math.max(1280, w * 1.48);
  const spanH = Math.max(760, h * 1.48);
  const stamp = buildNebulaStamp();
  if (stamp) {
    ctx.save();
    ctx.drawImage(stamp, -spanW / 2, -spanH / 2, spanW, spanH);
    ctx.restore();
  }

// Ring / Helix-style ionized planetary nebula shell (lower-left outer quadrant)
  const px = -422;
  const py = 225;
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(0.42);
  ctx.scale(1, 0.74);
  const ringGrad = ctx.createRadialGradient(0, 0, 4, 0, 0, 34);
  ringGrad.addColorStop(0, "rgba(185, 240, 255, 0.04)");
  ringGrad.addColorStop(0.42, "rgba(44, 152, 168, 0.14)");
  ringGrad.addColorStop(0.68, "rgba(188, 66, 94, 0.16)");
  ringGrad.addColorStop(0.85, "rgba(130, 38, 60, 0.05)");
  ringGrad.addColorStop(1, "rgba(0, 0, 0, 0)");
  ctx.fillStyle = ringGrad;
  ctx.beginPath();
  ctx.arc(0, 0, 34, 0, TAU);
  ctx.fill();
  // Central white-dwarf progenitor (T ~ 30,000K)
  ctx.fillStyle = "rgba(218, 238, 255, 0.85)";
  ctx.beginPath();
  ctx.arc(0, 0, 1.3, 0, TAU);
  ctx.fill();
  ctx.restore();

  // Filamentary Vela-style Supernova Remnant bubble (east-northeast quadrant)
  const sx = 535;
  const sy = -135;
  ctx.save();
  ctx.translate(sx, sy);
  const snrGlow = ctx.createRadialGradient(0, 0, 12, 0, 0, 38);
  snrGlow.addColorStop(0, "rgba(40, 130, 175, 0.02)");
  snrGlow.addColorStop(0.58, "rgba(72, 192, 224, 0.10)");
  snrGlow.addColorStop(0.78, "rgba(210, 82, 118, 0.09)");
  snrGlow.addColorStop(1, "rgba(0, 0, 0, 0)");
  ctx.fillStyle = snrGlow;
  ctx.beginPath();
  ctx.arc(0, 0, 38, 0, TAU);
  ctx.fill();

  const filaments: readonly [number, number, number, string, number][] = [
    [25, -0.8, 1.3, "rgba(110, 215, 245, 0.24)", 0.9],
    [28, 1.4, 3.2, "rgba(225, 108, 135, 0.21)", 0.8],
    [22, 2.2, 4.1, "rgba(135, 225, 250, 0.18)", 0.7],
    [30, -2.5, -1.1, "rgba(218, 118, 148, 0.16)", 0.7],
  ];
  for (const [r, a0, a1, col, lw] of filaments) {
    ctx.strokeStyle = col;
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.arc(0, 0, r, a0, a1);
    ctx.stroke();
  }
  ctx.restore();

  // Distant edge-on background galaxies for outer-edge composition balance
  const bgGalaxies: readonly [number, number, number, number, number][] = [
    [500, -265, 30, 0.28, -0.35],
    [-225, -275, 24, 0.34, 0.62],
    [155, 290, 26, 0.3, 0.22],
  ];
  for (const [gx, gy, rx, ratio, tilt] of bgGalaxies) {
    ctx.save();
    ctx.translate(gx, gy);
    ctx.rotate(tilt);
    ctx.scale(1, ratio);
    const gg = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
    gg.addColorStop(0, "rgba(255, 240, 212, 0.55)");
    gg.addColorStop(0.28, "rgba(232, 198, 148, 0.22)");
    gg.addColorStop(0.65, "rgba(145, 168, 210, 0.07)");
    gg.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = gg;
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
}

// Inclined distant spiral galaxy:
// - de Vaucouleurs r^(1/4) bulge intensity profile with warm K/G population
// - Exponential disc + 2 logarithmic spiral density waves r = r0 * exp(t * tan(pitch))
// - Particle-resolved OB star knots, H-II emission pockets & tenuous inner dust extinction
// (Replaces giant cartoonish geometric wire strokes with realistic resolved starfield glow.)
// Cached face-on galaxy sprite so galactic differential rotation is <0.05ms/frame.
let galaxyStamp: HTMLCanvasElement | null = null;

function renderGalaxyBody(ctx: CanvasRenderingContext2D, maxR: number, pitchTan: number) {
  seed(73);

  // Diffuse exponential stellar disc + outer halo
  const halo = ctx.createRadialGradient(0, 0, 4, 0, 0, maxR * 1.15);
  halo.addColorStop(0, "rgba(255, 244, 222, 0.72)");
  halo.addColorStop(0.18, "rgba(245, 214, 158, 0.36)");
  halo.addColorStop(0.48, "rgba(155, 178, 215, 0.14)");
  halo.addColorStop(0.82, "rgba(105, 132, 180, 0.04)");
  halo.addColorStop(1, "rgba(0, 0, 0, 0)");
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(0, 0, maxR * 1.15, 0, TAU);
  ctx.fill();

  // Warm dense galactic bulge (de Vaucouleurs steep inner cusp)
  const bulge = ctx.createRadialGradient(0, 0, 0, 0, 0, 17);
  bulge.addColorStop(0, "rgba(255, 252, 240, 0.96)");
  bulge.addColorStop(0.32, "rgba(255, 224, 162, 0.65)");
  bulge.addColorStop(0.7, "rgba(218, 172, 112, 0.20)");
  bulge.addColorStop(1, "rgba(180, 130, 80, 0)");
  ctx.fillStyle = bulge;
  ctx.beginPath();
  ctx.arc(0, 0, 17, 0, TAU);
  ctx.fill();

  // Fine diffuse spiral-arm luminosity cloud puffs + subtle dust lanes
  for (let arm = 0; arm < 2; arm++) {
    const baseAngle = arm * Math.PI;
    for (let s = 0; s < 58; s++) {
      const f = s / 58;
      const theta = f * Math.PI * 2.15;
      const r = 8 * Math.exp(theta * pitchTan);
      if (r > maxR) break;
      const ang = baseAngle + theta;
      const px = Math.cos(ang) * r;
      const py = Math.sin(ang) * r;
      const falloff = Math.exp(-r / 42);
      const puffR = 4.2 + f * 7.5;

      const puff = ctx.createRadialGradient(px, py, 0, px, py, puffR);
      puff.addColorStop(0, `rgba(182, 210, 252, ${(0.12 * falloff + 0.025).toFixed(3)})`);
      puff.addColorStop(1, "rgba(130, 165, 230, 0)");
      ctx.fillStyle = puff;
      ctx.beginPath();
      ctx.arc(px, py, puffR, 0, TAU);
      ctx.fill();

      if (s > 4 && s % 2 === 0) {
        const dr = r * 0.89;
        const dx = Math.cos(ang - 0.08) * dr;
        const dy = Math.sin(ang - 0.08) * dr;
        const dust = ctx.createRadialGradient(dx, dy, 0, dx, dy, puffR * 0.62);
        dust.addColorStop(0, `rgba(6, 4, 7, ${(0.28 * falloff).toFixed(3)})`);
        dust.addColorStop(1, "rgba(6, 4, 7, 0)");
        ctx.fillStyle = dust;
        ctx.beginPath();
        ctx.arc(dx, dy, puffR * 0.62, 0, TAU);
        ctx.fill();
      }
    }
  }

  // Resolved disc + spiral density-wave star clusters (~900 point sources)
  for (let i = 0; i < 900; i++) {
    const tNorm = Math.pow(srnd(), 0.72);
    const theta = tNorm * Math.PI * 2.45;
    const arm = i % 2;
    const armAngle = arm * Math.PI + theta;
    const armR = 7.5 * Math.exp(theta * pitchTan);
    const spread = (1.6 + armR * 0.14) * (srnd() < 0.78 ? 1 : 2.3);
    const r = Math.min(maxR * 1.05, Math.max(1.5, armR + srndGauss() * spread));
    const phi = armAngle + srndGauss() * (0.14 + 0.08 * tNorm);
    const px = Math.cos(phi) * r;
    const py = Math.sin(phi) * r;

    const coreWeight = Math.exp(-r / 22);
    const isHII = r > 18 && srnd() < 0.045;
    let color: string;
    if (isHII) {
      color = `rgba(248, 128, 174, ${(0.35 + srnd() * 0.45).toFixed(2)})`;
    } else {
      const temp = 4300 + (1 - coreWeight) * 9500 + srndGauss() * 1400;
      const [cr, cg, cb] = blackbodyRGB(temp);
      const alpha = (0.16 + 0.58 * Math.exp(-r / 58)) * (0.5 + srnd() * 0.5);
      color = `rgba(${cr},${cg},${cb},${alpha.toFixed(2)})`;
    }
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(px, py, isHII ? 1.15 : 0.32 + srnd() * 0.52, 0, TAU);
    ctx.fill();
  }
}

function getGalaxyStamp(maxR: number, pitchTan: number): HTMLCanvasElement | null {
  if (typeof document === "undefined") return null;
  if (galaxyStamp) return galaxyStamp;
  const size = Math.ceil(maxR * 2.4);
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  ctx.translate(size / 2, size / 2);
  renderGalaxyBody(ctx, maxR, pitchTan);
  galaxyStamp = canvas;
  return canvas;
}

type ConstellationDef = {
  id: string;
  label: string;
  code: string;
  points: readonly [number, number][];
  edges: readonly [number, number][];
};

const CONSTELLATIONS: readonly ConstellationDef[] = [
  {
    id: "lyra",
    label: "Konstelasi Lira",
    code: "LYR · α VEGA",
    points: [[-300, -242], [-270, -216], [-244, -242], [-272, -264]],
    edges: [[0, 1], [1, 2], [2, 3], [3, 0], [1, 3]],
  },
  {
    id: "cygnus",
    label: "Konstelasi Cygnus",
    code: "CYG · α DENEB",
    points: [[386, -252], [438, -220], [488, -188], [410, -172], [462, -262]],
    edges: [[0, 1], [1, 2], [3, 1], [1, 4]],
  },
  {
    id: "scorpius",
    label: "Konstelasi Scorpius",
    code: "SCO · α ANTARES",
    points: [[-335, 130], [-306, 154], [-288, 184], [-302, 214], [-334, 224]],
    edges: [[0, 1], [1, 2], [2, 3], [3, 4]],
  },
  {
    id: "orion",
    label: "Konstelasi Orion",
    code: "ORI · ALNILAM",
    points: [[275, 246], [302, 234], [328, 222], [284, 196], [320, 272]],
    edges: [[0, 1], [1, 2], [0, 3], [2, 4]],
  },
];

// Hairline J2000 equatorial coordinate graticule (RA meridians + Dec arcs) + dim vector constellations
function drawEquatorialAndConstellations(ctx: CanvasRenderingContext2D, w: number, h: number) {
  const poleX = w * 0.08;
  const poleY = -Math.max(580, h * 0.92);

  ctx.save();
  ctx.strokeStyle = "rgba(218, 192, 138, 0.045)";
  ctx.lineWidth = 0.55;

  // Curved Declination parallels
  const radii = [440, 620, 800, 980, 1160];
  for (const r of radii) {
    ctx.beginPath();
    ctx.arc(poleX, poleY, r, Math.PI * 0.24, Math.PI * 0.76);
    ctx.stroke();
  }

  // Right Ascension hour-angle meridians radiating from tilted north celestial pole
  const hours = [-0.62, -0.44, -0.26, -0.08, 0.1, 0.28, 0.46, 0.64];
  for (const ang of hours) {
    const theta = Math.PI * 0.5 + ang;
    ctx.beginPath();
    ctx.moveTo(poleX + Math.cos(theta) * 340, poleY + Math.sin(theta) * 340);
    ctx.lineTo(poleX + Math.cos(theta) * 1240, poleY + Math.sin(theta) * 1240);
    ctx.stroke();
  }

  // Faint chart coordinate numerals at outer sky fringe
  if (typeof ctx.fillText === "function") {
    ctx.font = "500 9px ui-monospace, SFMono-Regular, Menlo, monospace";
    ctx.fillStyle = "rgba(218, 192, 138, 0.11)";
    const labels: readonly [string, number, number][] = [
      ["06h · RA", -w * 0.42, -h * 0.43],
      ["12h · RA", 24, -h * 0.43],
      ["18h · RA", w * 0.36, -h * 0.43],
      ["+30°", -w * 0.46, -155],
      ["−15°", -w * 0.46, 205],
    ];
    for (const [text, lx, ly] of labels) {
      ctx.fillText(text, lx, ly);
    }
  }

  // Dim outer vector constellations (subtle backdrop, weaker than ORBIT's orbital trace lines)
  ctx.strokeStyle = "rgba(222, 206, 168, 0.085)";
  ctx.lineWidth = 0.65;
  for (const c of CONSTELLATIONS) {
    for (const [a, b] of c.edges) {
      const p0 = c.points[a]!;
      const p1 = c.points[b]!;
      ctx.beginPath();
      ctx.moveTo(p0[0], p0[1]);
      ctx.lineTo(p1[0], p1[1]);
      ctx.stroke();
    }
    ctx.fillStyle = "rgba(235, 224, 196, 0.32)";
    for (const [px, py] of c.points) {
      ctx.beginPath();
      ctx.arc(px, py, 1.35, 0, TAU);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawGalaxy(ctx: CanvasRenderingContext2D, _w: number, _h: number, elapsed: number) {
  const gx = 315;
  const gy = -155;
  const pitchTan = Math.tan((16.5 * Math.PI) / 180);
  const maxR = 84;
  // Prograde galactic rotation synchronized with elapsed scene clock.
  const spinAngle = elapsed * 0.000045;

  ctx.save();
  ctx.translate(gx, gy);
  ctx.rotate(-0.52);
  ctx.scale(1, 0.44);
  ctx.rotate(spinAngle);

  const stamp = getGalaxyStamp(maxR, pitchTan);
  if (stamp) {
    ctx.drawImage(stamp, -stamp.width / 2, -stamp.height / 2);
  } else {
    renderGalaxyBody(ctx, maxR, pitchTan);
  }
  ctx.restore();
}

// Cached relativistic black-hole & Shakura-Sunyaev accretion disc stamp.
// Physics included:
// - Schwarzschild critical photon sphere impact parameter b_c = (3 * sqrt(3) / 2) * r_s
// - ISCO inner edge at r_isco = 3 * r_s
// - Relativistic Doppler beaming + gravitational redshift g^3.6 intensity boost
// - Thin-disc temperature profile T(r) ~ r^(-3/4) shifted by g -> Planck color temperature
// - Gravitationally lensed upper & lower bent halo of the far disc around b_c
let blackHoleStamp: HTMLCanvasElement | null = null;

function buildBlackHoleStamp(): HTMLCanvasElement | null {
  if (typeof document === "undefined") return null;
  if (blackHoleStamp) return blackHoleStamp;

  const W = 216;
  const H = 148;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  const img = ctx.createImageData(W, H);
  const data = img.data;
  const cx = W * 0.5;
  const cy = H * 0.5;

  const rs = 7.2;                    // Schwarzschild radius in px
  const bCrit = 2.598076 * rs;       // Photon capture critical impact parameter ~18.7 px
  const rIsco = 3.0 * rs;            // Innermost Stable Circular Orbit ~21.6 px
  const rOuter = 94.0;
  const inc = (76 * Math.PI) / 180;  // Edge-tilted observer inclination (76 deg)
  const cosInc = Math.cos(inc);
  const sinInc = Math.sin(inc);

  const sampleDiscEmission = (rx: number, ry: number, r: number, boostScale: number) => {
    // Keplerian orbital speed beta = sqrt(r_s / (2r))
    const beta = Math.min(0.68, Math.sqrt((0.5 * rs) / Math.max(rIsco, r)));
    const gamma = 1 / Math.sqrt(1 - beta * beta);
    const cosPhi = -rx / Math.max(1e-4, r); // +left side approaches observer
    const grav = Math.sqrt(Math.max(0.08, 1 - (1.0 * rs) / Math.max(rIsco * 0.72, r)));
    const doppler = 1 / (gamma * (1 - beta * sinInc * cosPhi));
    const g = grav * doppler;

    // Shakura-Sunyaev radial flux: zero torque at ISCO
    const xRatio = rIsco / Math.max(rIsco, r);
    const ssFlux = Math.pow(xRatio, 2.2) * Math.max(0, 1 - Math.sqrt(xRatio) * 0.88);
    // Subtle Keplerian differential shear rings
    const ringWave = 0.78 + 0.22 * Math.sin(Math.log(Math.max(1, r)) * 18 + Math.atan2(ry, rx) * 0.35);
    const outerFade = Math.max(0, 1 - Math.pow(r / rOuter, 2.4));
    const intensity = Math.min(1.6, ssFlux * ringWave * outerFade * Math.pow(g, 3.2) * boostScale);

    // Effective temperature scaled by relativistic shift g (5,600K peak)
    const temp = 2200 + 6200 * Math.pow(xRatio, 0.75) * g;
    const [rgbR, rgbG, rgbB] = blackbodyRGB(temp);
    return { rgbR, rgbG, rgbB, intensity };
  };

  for (let py = 0; py < H; py++) {
    const sy = cy - py; // +sy is up
    for (let px = 0; px < W; px++) {
      const sx = px - cx;
      const b = Math.hypot(sx, sy);

      // 1. Direct equatorial plane intersection (y_disc = sy / cos(inc))
      const dyPlane = sy / cosInc;
      const rPlane = Math.hypot(sx, dyPlane);
      const nearSide = sy <= 0; // Lower screen hemisphere sits in front of the shadow

      let accR = 0;
      let accG = 0;
      let accB = 0;
      let alpha = 0;

      // Shadow absorption from photon capture inside b < bCrit (unless covered by front disc!)
      const shadowOccludes = b < bCrit && !nearSide;

      if (rPlane >= rIsco && rPlane <= rOuter && !shadowOccludes) {
        // Also occlude direct back disc behind photon shadow if b < bCrit
        if (b >= bCrit || nearSide) {
          const e = sampleDiscEmission(sx, dyPlane, rPlane, 5.2);
          const edgeSoft = Math.min(1, (rPlane - rIsco) / 3.5);
          const lum = e.intensity * edgeSoft;
          accR += e.rgbR * lum;
          accG += e.rgbG * lum;
          accB += e.rgbB * lum;
          alpha += Math.min(1, lum * 1.15);
        }
      }

      // 2. Gravitationally lensed secondary halo + razor photon sphere ring at b >= bCrit
      if (b >= bCrit * 0.96) {
        const db = Math.max(0.08, b - bCrit);
        // Strong-field deflection focuses back-side accretion disc rays near b_crit
        const lensedRadius = rIsco + db * 2.15;
        if (lensedRadius <= rOuter * 0.9) {
          // Upper & lower Einstein-ring brightness peaks vertically near |sy| / b
          const haloShape = Math.exp(-db / 7.2) * (0.35 + 0.65 * Math.abs(sy / Math.max(1, b)));
          const e = sampleDiscEmission(sx, sy * 1.1, lensedRadius, 3.6);
          const photonBoost = 1.65 * Math.exp(-Math.pow((b - bCrit) / 1.15, 2));
          const lum = (e.intensity * haloShape + photonBoost * Math.pow(0.75 + 0.35 * (-sx / Math.max(1, b)), 2));
          accR += e.rgbR * lum;
          accG += e.rgbG * lum;
          accB += e.rgbB * lum;
          alpha += Math.min(1, lum * 1.1);
        }
      }

      // Smooth event horizon black core mask strictly inside b < bCrit when NOT crossed by front disc
      const frontDiscMask = nearSide && rPlane >= rIsco && rPlane <= rOuter ? Math.min(1, (rPlane - rIsco) / 2.2) : 0;
      const inShadow = b < bCrit ? Math.max(0, 1 - frontDiscMask) : 0;

      const idx = (py * W + px) * 4;
      if (inShadow > 0.02 && alpha < 0.05) {
        data[idx] = 2;
        data[idx + 1] = 1;
        data[idx + 2] = 2;
        data[idx + 3] = Math.round(inShadow * 245);
      } else if (alpha > 0.005 || inShadow > 0.005) {
        // Tone-map bright relativistic hotspots without clipping colors flat
        const rTone = 255 * (1 - Math.exp(-accR / 255));
        const gTone = 255 * (1 - Math.exp(-accG / 255));
        const bTone = 255 * (1 - Math.exp(-accB / 255));
        const outAlpha = Math.min(1, Math.max(inShadow, alpha));
        data[idx] = Math.round(rTone * (1 - inShadow * 0.95));
        data[idx + 1] = Math.round(gTone * (1 - inShadow * 0.95));
        data[idx + 2] = Math.round(bTone * (1 - inShadow * 0.95));
        data[idx + 3] = Math.round(outAlpha * 255);
      }
    }
  }

  ctx.putImageData(img, 0, 0);
  blackHoleStamp = canvas;
  return canvas;
}

function drawAccretionDisc(ctx: CanvasRenderingContext2D, _w: number, _h: number, elapsed: number) {
  const cosInc = Math.cos((76 * Math.PI) / 180);
  const stamp = buildBlackHoleStamp();

  // Balanced multi-variant relativistic black holes across SE, NW, and SW outer quadrants
  const sites: readonly {
    bx: number;
    by: number;
    tilt: number;
    scale: number;
    ySquash: number;
    alpha: number;
    hasJets: boolean;
  }[] = [
    // Primary Sagittarius-class Schwarzschild BH (SE)
    { bx: 382, by: 185, tilt: -0.24, scale: 0.92, ySquash: 1.0, alpha: 1.0, hasJets: false },
    // Active Microquasar / Blazar BH with Blandford-Znajek polar jets (NW)
    { bx: -420, by: -238, tilt: 0.42, scale: 0.66, ySquash: 1.0, alpha: 0.92, hasJets: true },
    // Edge-on quiescent gravitational-lens BH halo (SW)
    { bx: -492, by: 112, tilt: 0.64, scale: 0.56, ySquash: 0.78, alpha: 0.84, hasJets: false },
  ];

  const plasmaOrbits: readonly [number, number, number, number][] = [
    [25, 0.0018, 0.2, 1.4],
    [34, 0.0011, 2.3, 1.8],
    [45, 0.00072, 4.1, 2.1],
    [58, 0.00049, 1.1, 2.3],
    [72, 0.00035, 3.6, 2.0],
  ];

  for (let idx = 0; idx < sites.length; idx++) {
    const s = sites[idx]!;
    ctx.save();
    ctx.translate(s.bx, s.by);
    ctx.rotate(s.tilt);
    ctx.scale(s.scale, s.scale * s.ySquash);

    // Relativistic Blandford-Znajek collimated polar synchrotron jets (Microquasar variant)
    if (s.hasJets) {
      for (const dir of [-1, 1] as const) {
        const jetLen = 104;
        const tipY = dir * jetLen;
        const jg = ctx.createLinearGradient(0, 0, 0, tipY);
        jg.addColorStop(0, "rgba(182, 224, 255, 0.42)");
        jg.addColorStop(0.35, "rgba(116, 178, 255, 0.20)");
        jg.addColorStop(1, "rgba(65, 110, 210, 0)");
        ctx.fillStyle = jg;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(-9, tipY);
        ctx.lineTo(9, tipY);
        ctx.closePath();
        ctx.fill();

        // Drifting superluminal synchrotron jet knot
        const knotProgress = ((elapsed * 0.00024 + (dir > 0 ? 0.1 : 0.6)) % 1 + 1) % 1;
        const ky = dir * (18 + knotProgress * 76);
        const knotAlpha = Math.sin(knotProgress * Math.PI) * 0.55;
        ctx.fillStyle = `rgba(218, 242, 255, ${knotAlpha.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(0, ky, 2.1, 0, TAU);
        ctx.fill();
      }
    }

    if (stamp) {
      ctx.drawImage(stamp, -stamp.width / 2, -stamp.height / 2);
    } else {
      ctx.fillStyle = "#020101";
      ctx.beginPath();
      ctx.arc(0, 0, 18, 0, TAU);
      ctx.fill();
    }

    // Keplerian sheared plasma arcs
    const speedSign = idx % 2 === 0 ? 1 : -1;
    for (const [r, omega, phase0, arcWidth] of plasmaOrbits) {
      const phi = phase0 + idx * 1.3 + elapsed * omega * speedSign;
      const x = Math.cos(phi) * r;
      const zDepth = Math.sin(phi) * r;
      const y = -zDepth * cosInc;
      if (zDepth < 0 && Math.hypot(x, y) < 18.7) continue;
      const boost = Math.max(0.15, Math.min(1, 0.48 - 0.45 * (x / r)));
      const [pr, pg, pb] = blackbodyRGB((2800 + boost * 5800) * (idx === 1 ? 1.15 : 1.0));
      ctx.strokeStyle = `rgba(${pr},${pg},${pb},${((0.12 + boost * 0.34) * s.alpha).toFixed(2)})`;
      ctx.lineWidth = arcWidth;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.ellipse(0, 0, r, r * cosInc, 0, -phi - 0.18, -phi + 0.18);
      ctx.stroke();
    }

    ctx.restore();
  }
}

type CometPosition = {
  id: string;
  label: string;
  code: string;
  hx: number;
  hy: number;
  activity: number;
  scale: number;
  comaRGB: readonly [number, number, number];
  ionRGB: readonly [number, number, number];
};

function getCometPositions(elapsed: number): CometPosition[] {
  const p1 = ((elapsed * 0.000013 + 0.22) % 1 + 1) % 1;
  const p2 = ((elapsed * 0.00001 + 0.58) % 1 + 1) % 1;
  const p3 = ((elapsed * 0.000011 + 0.36) % 1 + 1) % 1;
  return [
    {
      id: "comet-halley",
      label: "Komet C/2026 Halley-II",
      code: "EKOR ION + DEBU SYNDYNE",
      hx: -290 + p1 * 380,
      hy: -275 + Math.sin(p1 * Math.PI) * 42,
      activity: 0.74 + 0.26 * Math.sin(p1 * Math.PI),
      scale: 0.96,
      comaRGB: [188, 242, 245],
      ionRGB: [145, 222, 255],
    },
    {
      id: "comet-swan",
      label: "Komet Antarbintang 2I",
      code: "EMISI KARBON C₂ SWAN",
      hx: -525 + p2 * 290,
      hy: 252 - Math.sin(p2 * Math.PI) * 32,
      activity: 0.68 + 0.24 * Math.sin(p2 * Math.PI),
      scale: 0.72,
      comaRGB: [132, 245, 198],
      ionRGB: [110, 232, 210],
    },
    {
      id: "comet-kreutz",
      label: "Komet Sabit Kreutz",
      code: "PENYUSUR CORONA · TIPE I",
      hx: 535 - Math.sin(p3 * Math.PI) * 35,
      hy: -215 + p3 * 245,
      activity: 0.66 + 0.26 * Math.sin(p3 * Math.PI),
      scale: 0.64,
      comaRGB: [175, 228, 255],
      ionRGB: [120, 200, 255],
    },
  ];
}

// Comets: Bessel-Bredikhin physical dust syndyne + anti-solar ionized plasma tail
// radiating consistently outward from the central system sun vector over `elapsed`.
function drawComet(ctx: CanvasRenderingContext2D, _w: number, _h: number, elapsed: number) {
  const sunX = 0;
  const sunY = 55;
  const comets = getCometPositions(elapsed);

  for (const c of comets) {
    const dx = c.hx - sunX;
    const dy = c.hy - sunY;
    const sunDist = Math.max(1, Math.hypot(dx, dy));
    const ux = dx / sunDist;
    const uy = dy / sunDist;
    const tx = -uy;
    const ty = ux;
    const sc = c.scale;

    ctx.save();

    for (let band = 0; band < 6; band++) {
      const betaCurve = 0.0014 + band * 0.00042;
      const len = (138 + band * 7) * c.activity * sc;
      const endX = c.hx + ux * len + tx * (betaCurve * len * len);
      const endY = c.hy + uy * len + ty * (betaCurve * len * len);
      const ctrlX = c.hx + ux * len * 0.48 + tx * (betaCurve * len * len * 0.22);
      const ctrlY = c.hy + uy * len * 0.48 + ty * (betaCurve * len * len * 0.22);

      const grad = ctx.createLinearGradient(c.hx, c.hy, endX, endY);
      const alpha = (0.14 - band * 0.015) * c.activity * sc;
      grad.addColorStop(0, `rgba(255, 240, 205, ${alpha.toFixed(3)})`);
      grad.addColorStop(0.45, `rgba(235, 206, 158, ${(alpha * 0.45).toFixed(3)})`);
      grad.addColorStop(1, "rgba(180, 145, 95, 0)");

      ctx.strokeStyle = grad;
      ctx.lineWidth = (4.2 + band * 1.9) * sc;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(c.hx, c.hy);
      ctx.quadraticCurveTo(ctrlX, ctrlY, endX, endY);
      ctx.stroke();
    }

    const [ir, ig, ib] = c.ionRGB;
    for (let ray = -2; ray <= 2; ray++) {
      const spread = ray * 0.022;
      const rx = ux * Math.cos(spread) - uy * Math.sin(spread);
      const ry = ux * Math.sin(spread) + uy * Math.cos(spread);
      const len = (165 - Math.abs(ray) * 20) * c.activity * sc;
      const ex = c.hx + rx * len;
      const ey = c.hy + ry * len;
      const ionGrad = ctx.createLinearGradient(c.hx, c.hy, ex, ey);
      const peak = (ray === 0 ? 0.46 : 0.19) * c.activity;
      ionGrad.addColorStop(0, `rgba(${ir}, ${ig}, ${ib}, ${peak.toFixed(2)})`);
      ionGrad.addColorStop(0.35, `rgba(${Math.round(ir * 0.65)}, ${Math.round(ig * 0.78)}, ${ib}, ${(peak * 0.48).toFixed(2)})`);
      ionGrad.addColorStop(1, "rgba(35, 95, 200, 0)");
      ctx.strokeStyle = ionGrad;
      ctx.lineWidth = (ray === 0 ? 1.7 : 0.85) * sc;
      ctx.beginPath();
      ctx.moveTo(c.hx, c.hy);
      ctx.lineTo(ex, ey);
      ctx.stroke();
    }

    const [cr, cg, cb] = c.comaRGB;
    const comaR = 13 * c.activity * sc;
    const coma = ctx.createRadialGradient(c.hx, c.hy, 0, c.hx, c.hy, comaR);
    coma.addColorStop(0, "rgba(255, 255, 255, 0.96)");
    coma.addColorStop(0.24, `rgba(${cr}, ${cg}, ${cb}, 0.68)`);
    coma.addColorStop(0.58, `rgba(${Math.round(cr * 0.52)}, ${Math.round(cg * 0.82)}, ${cb}, 0.22)`);
    coma.addColorStop(1, "rgba(45, 130, 195, 0)");
    ctx.fillStyle = coma;
    ctx.beginPath();
    ctx.arc(c.hx, c.hy, comaR, 0, TAU);
    ctx.fill();

    ctx.fillStyle = "#fffcf2";
    ctx.beginPath();
    ctx.arc(c.hx, c.hy, 1.45 * Math.max(0.75, sc), 0, TAU);
    ctx.fill();
    ctx.restore();
  }
}

// Orbiting Visual Binary Star System (warm K-giant + blue B-companion) in SE quadrant
function drawBinaryStars(ctx: CanvasRenderingContext2D, _w: number, _h: number, elapsed: number) {
  const bx = 515;
  const by = 245;
  const orbitTheta = elapsed * 0.00055 + 0.9;
  const sep = 11.5;

  const ax = Math.cos(orbitTheta) * (sep * 0.45);
  const ay = Math.sin(orbitTheta) * (sep * 0.45) * 0.62;
  const cx = -Math.cos(orbitTheta) * (sep * 0.72);
  const cy = -Math.sin(orbitTheta) * (sep * 0.72) * 0.62;

  ctx.save();
  ctx.translate(bx, by);

  // Subtle Keplerian binary orbit ellipse
  ctx.strokeStyle = "rgba(215, 196, 152, 0.10)";
  ctx.lineWidth = 0.65;
  ctx.beginPath();
  ctx.ellipse(0, 0, sep * 0.72, sep * 0.72 * 0.62, 0, 0, TAU);
  ctx.stroke();

  const pair: readonly [number, number, number, number][] = [
    [ax, ay, 4100, 7.5],
    [cx, cy, 13200, 6.0],
  ];
  for (const [sx, sy, temp, rGlow] of pair) {
    const [r, g, b] = blackbodyRGB(temp);
    const glow = ctx.createRadialGradient(sx, sy, 0, sx, sy, rGlow);
    glow.addColorStop(0, "rgba(255, 255, 255, 0.95)");
    glow.addColorStop(0.28, `rgba(${r},${g},${b},0.65)`);
    glow.addColorStop(1, `rgba(${r},${g},${b},0)`);
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(sx, sy, rGlow, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

// Subtle stellar scintillation on brightest sky beacons so stars shimmer softly over time.
function drawScintillation(ctx: CanvasRenderingContext2D, w: number, h: number, elapsed: number) {
  seed(313);
  for (let i = 0; i < 24; i++) {
    const x = srndRange(-w * 0.52, w * 0.52);
    const y = srndRange(-h * 0.52, h * 0.52);
    const temp = 4500 + srnd() * 11000;
    const freq = 0.0014 + srnd() * 0.0022;
    const phase = srnd() * TAU;
    const pulse = 0.5 + 0.5 * Math.sin(elapsed * freq + phase);
    const [r, g, b] = blackbodyRGB(temp);
    const rad = 1.6 + pulse * 2.2;
    const glow = ctx.createRadialGradient(x, y, 0, x, y, rad);
    glow.addColorStop(0, `rgba(${r},${g},${b},${(0.25 + pulse * 0.45).toFixed(2)})`);
    glow.addColorStop(1, `rgba(${r},${g},${b},0)`);
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x, y, rad, 0, TAU);
    ctx.fill();
  }
}

// Rotating neutron stars (3 physical pulsar variations spread evenly across outer sky quadrants):
// 1. Millisecond Pulsar + PWN torus (NW)
// 2. Vela-class X-Ray Pulsar + Bow-Shock Guitar Nebula wake (SE)
// 3. Oblique Binary Pulsar + faint K-dwarf companion (NNE)
function drawPulsar(ctx: CanvasRenderingContext2D, _w: number, _h: number, elapsed: number) {
  const pulsars: readonly {
    px: number;
    py: number;
    omega: number;
    phase0: number;
    baseLen: number;
    coneWidth: number;
    rgb: readonly [number, number, number];
    variant: "pwn" | "bowshock" | "binary";
  }[] = [
    { px: -505, py: -108, omega: 0.0021, phase0: 0.55, baseLen: 106, coneWidth: 10.5, rgb: [110, 205, 255], variant: "pwn" },
    { px: 530, py: 92, omega: -0.00105, phase0: 1.9, baseLen: 84, coneWidth: 7.2, rgb: [145, 165, 255], variant: "bowshock" },
    { px: 205, py: -278, omega: 0.00145, phase0: 2.7, baseLen: 74, coneWidth: 8.5, rgb: [168, 232, 245], variant: "binary" },
  ];

  for (const p of pulsars) {
    const beamAngle = p.phase0 + elapsed * p.omega;
    const flare = 0.58 + 0.42 * Math.pow(Math.cos(beamAngle), 2);
    const beamLen = p.baseLen + flare * 24;
    const [br, bg, bb] = p.rgb;

    ctx.save();
    ctx.translate(p.px, p.py);

    if (p.variant === "pwn") {
      ctx.save();
      ctx.rotate(-0.42);
      ctx.scale(1, 0.46);
      const pwn = ctx.createRadialGradient(0, 0, 4, 0, 0, 30);
      pwn.addColorStop(0, "rgba(170, 232, 255, 0.22)");
      pwn.addColorStop(0.45, "rgba(86, 174, 240, 0.10)");
      pwn.addColorStop(1, "rgba(35, 85, 165, 0)");
      ctx.fillStyle = pwn;
      ctx.beginPath();
      ctx.arc(0, 0, 30, 0, TAU);
      ctx.fill();
      ctx.restore();
    } else if (p.variant === "bowshock") {
      // Interstellar supersonic bow-shock Mach cone wake
      ctx.save();
      ctx.rotate(0.65);
      const wakeGrad = ctx.createLinearGradient(-12, 0, 52, 0);
      wakeGrad.addColorStop(0, "rgba(165, 195, 255, 0.20)");
      wakeGrad.addColorStop(1, "rgba(95, 130, 225, 0)");
      ctx.strokeStyle = wakeGrad;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(46, -22);
      ctx.quadraticCurveTo(-18, 0, 46, 22);
      ctx.stroke();
      ctx.restore();
    } else if (p.variant === "binary") {
      // Subtle K-dwarf binary companion orbiting neutron star
      const compAng = elapsed * 0.00042 + 0.8;
      const cx = Math.cos(compAng) * 11;
      const cy = Math.sin(compAng) * 7;
      ctx.fillStyle = "rgba(255, 196, 128, 0.72)";
      ctx.beginPath();
      ctx.arc(cx, cy, 1.35, 0, TAU);
      ctx.fill();
    }

    ctx.rotate(beamAngle);
    for (const dir of [-1, 1] as const) {
      const tipX = dir * beamLen;
      const beamGrad = ctx.createLinearGradient(0, 0, tipX, 0);
      beamGrad.addColorStop(0, `rgba(220, 245, 255, ${(0.38 * flare).toFixed(3)})`);
      beamGrad.addColorStop(0.28, `rgba(${br}, ${bg}, ${bb}, ${(0.20 * flare).toFixed(3)})`);
      beamGrad.addColorStop(1, `rgba(${br}, ${bg}, ${bb}, 0)`);
      ctx.fillStyle = beamGrad;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(tipX, -p.coneWidth);
      ctx.lineTo(tipX, p.coneWidth);
      ctx.closePath();
      ctx.fill();

      const coreGrad = ctx.createLinearGradient(0, 0, tipX * 0.72, 0);
      coreGrad.addColorStop(0, `rgba(255, 255, 255, ${(0.52 * flare).toFixed(3)})`);
      coreGrad.addColorStop(1, `rgba(${br}, ${bg}, ${bb}, 0)`);
      ctx.strokeStyle = coreGrad;
      ctx.lineWidth = 1.0;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(tipX * 0.72, 0);
      ctx.stroke();
    }

    const coreGlow = ctx.createRadialGradient(0, 0, 0, 0, 0, 8.5 * flare);
    coreGlow.addColorStop(0, "rgba(255, 255, 255, 0.96)");
    coreGlow.addColorStop(0.35, `rgba(${br}, ${bg}, ${bb}, 0.56)`);
    coreGlow.addColorStop(1, `rgba(${br}, ${bg}, ${bb}, 0)`);
    ctx.fillStyle = coreGlow;
    ctx.beginPath();
    ctx.arc(0, 0, 8.5 * flare, 0, TAU);
    ctx.fill();

    ctx.fillStyle = "#f4fbff";
    ctx.beginPath();
    ctx.arc(0, 0, 1.45, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
}

const STATIC_LAYERS: SkyLayer[] = [
  { pan: 50, zoomPow: 0.1, draw: (c, w, h) => drawClusters(c, w, h) },
  { pan: 58, zoomPow: 0.12, draw: (c, w, h) => drawEquatorialAndConstellations(c, w, h) },
  { pan: 110, zoomPow: 0.25, draw: (c, w, h) => drawNebula(c, w, h) },
];

const DYNAMIC_LAYERS: SkyLayer[] = [
  { pan: 65, zoomPow: 0.12, draw: drawScintillation },
  { pan: 155, zoomPow: 0.3, draw: drawBinaryStars },
  { pan: 165, zoomPow: 0.32, draw: drawPulsar },
  { pan: 190, zoomPow: 0.4, draw: drawGalaxy },
  { pan: 330, zoomPow: 0.65, draw: drawAccretionDisc },
  { pan: 520, zoomPow: 1.0, draw: drawComet },
];

type SkyTarget = {
  sx: number;
  sy: number;
  hitR: number;
  label: string;
  code: string;
  constellation?: ConstellationDef;
};

function projectToScreen(
  lx: number,
  ly: number,
  w: number,
  h: number,
  aim: [number, number],
  zoom: number,
  pan: number,
  zoomPow: number,
  driftX: number,
): [number, number] {
  const s = Math.pow(Math.max(0.05, zoom), zoomPow);
  const ox = w / 2 - (aim[0] + driftX) * pan;
  const oy = h / 2 - aim[1] * pan * 0.55;
  return [ox + lx * s, oy + ly * s];
}

// Distant-hover-only faint astronomical annotations so deep-sky discovery never
// competes with ORBIT's 4 main destination cards near the central orbital sphere.
function drawSkyHoverAnnotation(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  aim: [number, number],
  zoom: number,
  elapsed: number,
  pointer: { x: number; y: number } | undefined,
) {
  if (!pointer || !Number.isFinite(pointer.x) || !Number.isFinite(pointer.y)) return;
  const cx = w / 2;
  const cy = h / 2;
  // Require distant hover well outside the central ORBIT planet & satellite zone
  if (Math.hypot(pointer.x - cx, pointer.y - cy) < Math.min(w, h) * 0.22) return;

  const driftX = (elapsed * 0.0000018) % 0.04;
  const targets: SkyTarget[] = [];

  // Pulsars (pan: 165, zoomPow: 0.32)
  const pulsarMeta: readonly [number, number, string, string][] = [
    [-505, -108, "Pulsar Milidetik", "PSR J0437−4715 · PWN"],
    [530, 92, "Pulsar Kejutan", "PSR B0833−45 · VELA"],
    [205, -278, "Pulsar Biner", "PSR B1919+21"],
  ];
  for (const [lx, ly, label, code] of pulsarMeta) {
    const [sx, sy] = projectToScreen(lx, ly, w, h, aim, zoom, 165, 0.32, driftX);
    targets.push({ sx, sy, hitR: 46, label, code });
  }

  // Black Holes (pan: 330, zoomPow: 0.65)
  const bhMeta: readonly [number, number, string, string][] = [
    [382, 185, "Lubang Hitam Relativistik", "CAKRAM SHAKURA–SUNYAEV"],
    [-420, -238, "Mikrokuasar Jet Polar", "CYGNUS X-1 · RELATIVISTIK"],
    [-492, 112, "Lensa Gravitasi", "HORIZON SCHWARZSCHILD"],
  ];
  for (const [lx, ly, label, code] of bhMeta) {
    const [sx, sy] = projectToScreen(lx, ly, w, h, aim, zoom, 330, 0.65, driftX);
    targets.push({ sx, sy, hitR: 54, label, code });
  }

  // Comets (pan: 520, zoomPow: 1.0)
  for (const c of getCometPositions(elapsed)) {
    const [sx, sy] = projectToScreen(c.hx, c.hy, w, h, aim, zoom, 520, 1.0, driftX);
    targets.push({ sx, sy, hitR: 48, label: c.label, code: c.code });
  }

  // Spiral galaxy (pan: 190, zoomPow: 0.4) & Binary star (pan: 155, zoomPow: 0.3)
  {
    const [sx, sy] = projectToScreen(315, -155, w, h, aim, zoom, 190, 0.4, driftX);
    targets.push({ sx, sy, hitR: 56, label: "Galaksi Spiral", code: "NGC 4414 · LENGAN LOGARITMIK" });
    const [bx, by] = projectToScreen(515, 245, w, h, aim, zoom, 155, 0.3, driftX);
    targets.push({ sx: bx, sy: by, hitR: 42, label: "Bintang Ganda Visual", code: "SISTEM BINER · K+B" });
  }

  // Nebulae & SNR (pan: 110, zoomPow: 0.25)
  {
    const [nx, ny] = projectToScreen(-422, 225, w, h, aim, zoom, 110, 0.25, 0);
    targets.push({ sx: nx, sy: ny, hitR: 46, label: "Nebula Cincin", code: "M57 · [O III] / Hα" });
    const [vx, vy] = projectToScreen(535, -135, w, h, aim, zoom, 110, 0.25, 0);
    targets.push({ sx: vx, sy: vy, hitR: 46, label: "Sisa Supernova", code: "GELOMBANG KEJUT VELA" });
  }

  // Constellations (pan: 58, zoomPow: 0.12)
  for (const c of CONSTELLATIONS) {
    let sumX = 0;
    let sumY = 0;
    for (const [px, py] of c.points) {
      sumX += px;
      sumY += py;
    }
    const [sx, sy] = projectToScreen(
      sumX / c.points.length,
      sumY / c.points.length,
      w,
      h,
      aim,
      zoom,
      58,
      0.12,
      0,
    );
    targets.push({ sx, sy, hitR: 54, label: c.label, code: c.code, constellation: c });
  }

  let best: SkyTarget | undefined;
  let bestDist = Infinity;
  for (const t of targets) {
    const d = Math.hypot(pointer.x - t.sx, pointer.y - t.sy);
    if (d <= t.hitR && d < bestDist) {
      bestDist = d;
      best = t;
    }
  }
  if (!best) return;

  // Brighten hovered constellation vector gently while remaining subordinate to ORBIT UI
  if (best.constellation) {
    ctx.save();
    ctx.translate(cx - aim[0] * 58, cy - aim[1] * 58 * 0.55);
    const s = Math.pow(Math.max(0.05, zoom), 0.12);
    ctx.scale(s, s);
    ctx.strokeStyle = "rgba(232, 214, 174, 0.22)";
    ctx.lineWidth = 0.85;
    for (const [a, b] of best.constellation.edges) {
      const p0 = best.constellation.points[a]!;
      const p1 = best.constellation.points[b]!;
      ctx.beginPath();
      ctx.moveTo(p0[0], p0[1]);
      ctx.lineTo(p1[0], p1[1]);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Minimal corner-tick plate reticle + faint text label (no box, no button chrome)
  const r = 13;
  const tick = 5;
  ctx.save();
  ctx.strokeStyle = "rgba(226, 204, 152, 0.34)";
  ctx.lineWidth = 0.75;
  for (const [dx, dy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) {
    const x0 = best.sx + dx * r;
    const y0 = best.sy + dy * r;
    ctx.beginPath();
    ctx.moveTo(x0, y0 - dy * tick);
    ctx.lineTo(x0, y0);
    ctx.lineTo(x0 - dx * tick, y0);
    ctx.stroke();
  }

  if (typeof ctx.fillText === "function") {
    // Radiate label radially outward from ORBIT's central ring while keeping margin inside viewport.
    const onLeftHalf = best.sx < cx;
    const placeLeft = onLeftHalf ? best.sx > 120 : best.sx >= w - 120;
    const tx = best.sx + (placeLeft ? -16 : 16);
    const ty = best.sy < cy ? Math.max(24, best.sy - 18) : Math.min(h - 24, best.sy + 18);
    ctx.textAlign = placeLeft ? "right" : "left";
    ctx.font = "600 10px ui-monospace, SFMono-Regular, Menlo, monospace";
    ctx.fillStyle = "rgba(232, 216, 178, 0.54)";
    ctx.fillText(best.label, tx, ty);
    ctx.font = "500 8.5px ui-monospace, SFMono-Regular, Menlo, monospace";
    ctx.fillStyle = "rgba(184, 172, 146, 0.40)";
    ctx.fillText(best.code, tx, ty + 12);
  }
  ctx.restore();
}

let staticCache: {
  canvas: HTMLCanvasElement;
  w: number;
  h: number;
  aim: [number, number];
  zoom: number;
  builtAt: number;
} | null = null;

function keyCloseEnough(a: [number, number], b: [number, number], za: number, zb: number, elapsedMsSinceBuild: number): boolean {
  if (a[0] === b[0] && a[1] === b[1] && za === zb) return true;
  // Cap cache rebuilds to ~20 Hz during continuous easing/drag (OPT-01), snapping
  // cleanly to exact coordinates once elapsedMsSinceBuild >= 50 ms.
  if (elapsedMsSinceBuild < 50) return true;
  return Math.abs(a[0] - b[0]) < 0.0004 && Math.abs(a[1] - b[1]) < 0.0004 && Math.abs(za - zb) < 0.001;
}

function drawLayers(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  aim: [number, number],
  zoom: number,
  elapsed: number,
  layers: readonly SkyLayer[],
) {
  const cx = width / 2;
  const cy = height / 2;
  const z = Math.max(0.05, zoom);
  // Gentle celestial sidereal drift scaled by elapsed
  const driftX = (elapsed * 0.0000018) % 0.04;
  for (const layer of layers) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.translate(-(aim[0] + driftX) * layer.pan, -aim[1] * layer.pan * 0.55);
    const s = Math.pow(z, layer.zoomPow);
    ctx.scale(s, s);
    layer.draw(ctx, width, height, elapsed);
    ctx.restore();
  }
}

export function renderSky(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  aim: [number, number],
  zoom: number,
  elapsed = 0,
  pointer?: { x: number; y: number },
): void {
  if (typeof document === "undefined") {
    ctx.save();
    ctx.fillStyle = "#040302";
    ctx.fillRect(0, 0, width, height);
    drawLayers(ctx, width, height, aim, zoom, elapsed, [...STATIC_LAYERS, ...DYNAMIC_LAYERS]);
    drawSkyHoverAnnotation(ctx, width, height, aim, zoom, elapsed, pointer);
    ctx.restore();
    return;
  }

  const now = typeof performance !== "undefined" ? performance.now() : 0;
  // Static stars & nebula are cached per camera state and blitted quickly each frame.
  if (
    !staticCache ||
    staticCache.w !== width ||
    staticCache.h !== height ||
    !keyCloseEnough(staticCache.aim, aim, staticCache.zoom, zoom, now - staticCache.builtAt)
  ) {
    const off = staticCache?.canvas ?? document.createElement("canvas");
    if (off.width !== width || off.height !== height) {
      off.width = width;
      off.height = height;
    }
    const octx = off.getContext("2d")!;
    octx.save();
    octx.fillStyle = "#040302";
    octx.fillRect(0, 0, width, height);
    const cx = width / 2;
    const cy = height / 2;
    const z = Math.max(0.05, zoom);
    for (const layer of STATIC_LAYERS) {
      octx.save();
      octx.translate(cx, cy);
      octx.translate(-aim[0] * layer.pan, -aim[1] * layer.pan * 0.55);
      const s = Math.pow(z, layer.zoomPow);
      octx.scale(s, s);
      layer.draw(octx, width, height, 0);
      octx.restore();
    }
    octx.restore();
    staticCache = { canvas: off, w: width, h: height, aim: [...aim], zoom, builtAt: now };
  }

  ctx.drawImage(staticCache.canvas, 0, 0);
  drawLayers(ctx, width, height, aim, zoom, elapsed, DYNAMIC_LAYERS);
  drawSkyHoverAnnotation(ctx, width, height, aim, zoom, elapsed, pointer);
}
