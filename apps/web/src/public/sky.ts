// Landing sky: decorative deep-space scenery behind the orbital field.
// Deterministic, dependency-free Canvas2D art. No destinations, actions or
// routes are attached to any sky feature.
const TAU = Math.PI * 2;

// Seeded PRNG: stable output per layer across frames and resizes.
let rngSeed = 1;
function srnd(): number {
  rngSeed = (rngSeed * 1664525 + 1013904223) | 0;
  return (rngSeed >>> 0) / 4294967296;
}
function srndRange(a: number, b: number): number { return a + srnd() * (b - a); }
function seed(s: number) { rngSeed = s >>> 0; }

type SkyLayer = {
  pan: number;     // parallax shift (px per aim unit, pre-scale)
  zoomPow: number; // 0 = fixed size, 1 = scales fully with zoom
  draw(ctx: CanvasRenderingContext2D, w: number, h: number): void;
};

// Stellar clusters: varied groups + scattered faint field stars.
function drawClusters(ctx: CanvasRenderingContext2D, w: number, h: number) {
  seed(11);
  // Deep-space background stars with stellar classification colors (O/B blue, A white, G yellow, M red)
  const colors = ["#b0c8ff", "#ffffff", "#fff4d4", "#ffd2a1", "#ffb594"];
  for (let i = 0; i < 90; i++) {
    const col = colors[Math.floor(srnd() * colors.length)]!;
    ctx.fillStyle = col;
    ctx.globalAlpha = 0.25 + srnd() * 0.7;
    const rad = 0.35 + srnd() * 1.3;
    const x = srndRange(-w / 2, w / 2);
    const y = srndRange(-h / 2, h / 2);
    ctx.beginPath();
    ctx.arc(x, y, rad, 0, TAU);
    ctx.fill();
    // Diffraction cross for brightest stars
    if (rad > 1.3) {
      ctx.strokeStyle = col;
      ctx.globalAlpha = 0.35;
      ctx.lineWidth = 0.6;
      ctx.beginPath();
      ctx.moveTo(x - 5, y); ctx.lineTo(x + 5, y);
      ctx.moveTo(x, y - 5); ctx.lineTo(x, y + 5);
      ctx.stroke();
    }
  }
  const clusters: [number, number, number, number, string[]][] = [
    [-270, -130, 65, 45, ["#b9d5ff", "#e0edff", "#ffffff"]], // Pleiades-style young blue cluster
    [-80, 80, 48, 30, ["#ffe2b8", "#ffd59e", "#ffb67d"]],   // Old globular cluster
    [340, 100, 55, 36, ["#cbe9ff", "#ffffff", "#ffdcb5"]],  // Open galactic cluster
    [-180, 230, 38, 24, ["#dcebff", "#ffffff", "#f5efe4"]], // Compact dwarf cluster
  ];
  for (const [cx, cy, count, spread, palette] of clusters) {
    for (let i = 0; i < count; i++) {
      const a = srnd() * TAU;
      const r = Math.pow(srnd(), 1.5) * spread;
      ctx.fillStyle = palette[Math.floor(srnd() * palette.length)]!;
      ctx.globalAlpha = 0.3 + srnd() * 0.7;
      ctx.beginPath();
      ctx.arc(cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.55, 0.3 + srnd() * 1.1, 0, TAU);
      ctx.fill();
    }
  }
}

// Nebula: layered emission (H-alpha & O-III) and sharp absorption dust pillars.
function drawNebula(ctx: CanvasRenderingContext2D, _w: number, _h: number) {
  seed(42);
  // Multi-frequency emission clouds: O-III teal and H-alpha magenta/amber
  const clouds: [number, number, number, number, string, string][] = [
    [-340, -100, 320, 180, "rgba(22, 105, 122, 0.18)", "rgba(10, 45, 55, 0.05)"],
    [-310, -80, 260, 150, "rgba(165, 48, 88, 0.16)", "rgba(75, 18, 38, 0.04)"],
    [220, -170, 360, 220, "rgba(40, 95, 145, 0.16)", "rgba(15, 35, 65, 0.04)"],
    [250, -150, 280, 170, "rgba(185, 75, 55, 0.14)", "rgba(95, 32, 20, 0.04)"],
    [80, 240, 270, 140, "rgba(65, 45, 115, 0.16)", "rgba(25, 15, 55, 0.04)"],
  ];
  for (const [x, y, rx, ry, colInner, colMid] of clouds) {
    const g = ctx.createRadialGradient(x, y, ry * 0.1, x, y, ry);
    g.addColorStop(0, colInner);
    g.addColorStop(0.5, colMid);
    g.addColorStop(1, "rgba(4, 3, 2, 0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, srnd() * 0.5 - 0.25, 0, TAU);
    ctx.fill();
  }

  // Dark absorption dust pillars (like Pillars of Creation silhouettes)
  ctx.save();
  ctx.fillStyle = "rgba(7, 5, 8, 0.88)";
  const pillars: [number, number, number, number][] = [
    [-350, -60, 35, 110],
    [-320, -45, 28, 90],
    [-290, -70, 22, 75],
    [210, -120, 30, 95],
  ];
  for (const [px, py, pw, ph] of pillars) {
    ctx.beginPath();
    ctx.moveTo(px, py + ph);
    ctx.bezierCurveTo(px + pw * 0.2, py + ph * 0.6, px - pw * 0.3, py + ph * 0.3, px, py);
    ctx.bezierCurveTo(px + pw * 0.4, py - ph * 0.1, px + pw * 0.9, py + ph * 0.2, px + pw, py + ph * 0.5);
    ctx.bezierCurveTo(px + pw * 1.2, py + ph * 0.7, px + pw * 0.8, py + ph * 0.9, px + pw, py + ph);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

// Inclined spiral galaxy: logarithmic arms, bright nucleus, dust lanes, and H-II knots.
function drawGalaxy(ctx: CanvasRenderingContext2D, _w: number, _h: number) {
  seed(7);
  const gx = 160, gy = -115;
  ctx.save();
  ctx.translate(gx, gy);
  ctx.rotate(-0.58);
  ctx.scale(1, 0.42);

  // Outer galactic halo glow
  const halo = ctx.createRadialGradient(0, 0, 10, 0, 0, 95);
  halo.addColorStop(0, "rgba(255, 238, 200, 0.45)");
  halo.addColorStop(0.25, "rgba(180, 155, 120, 0.22)");
  halo.addColorStop(0.65, "rgba(100, 125, 165, 0.12)");
  halo.addColorStop(1, "rgba(0, 0, 0, 0)");
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(0, 0, 95, 0, TAU);
  ctx.fill();

  // Dense, luminous central galactic bulge
  const bulge = ctx.createRadialGradient(0, 0, 0, 0, 0, 22);
  bulge.addColorStop(0, "rgba(255, 255, 245, 0.95)");
  bulge.addColorStop(0.35, "rgba(255, 225, 160, 0.75)");
  bulge.addColorStop(0.8, "rgba(215, 170, 105, 0.3)");
  bulge.addColorStop(1, "rgba(180, 130, 75, 0)");
  ctx.fillStyle = bulge;
  ctx.beginPath();
  ctx.arc(0, 0, 22, 0, TAU);
  ctx.fill();

  // Logarithmic spiral arms (r = a * exp(b * theta)) with young blue star clusters & dark dust lanes
  for (let arm = 0; arm < 2; arm++) {
    const baseAngle = (arm / 2) * TAU;

    // Glowing stellar backbone of the arm
    ctx.beginPath();
    let first = true;
    for (let t = 0; t <= TAU * 2.1; t += 0.08) {
      const r = 10 * Math.exp(0.32 * t);
      const ang = baseAngle + t;
      const x = Math.cos(ang) * r;
      const y = Math.sin(ang) * r;
      if (first) { ctx.moveTo(x, y); first = false; } else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = "rgba(165, 195, 245, 0.38)";
    ctx.lineWidth = 6;
    ctx.lineCap = "round";
    ctx.stroke();

    // Dark interstellar dust lane along the inner concavity of the arm
    ctx.beginPath();
    first = true;
    for (let t = 0.2; t <= TAU * 2.0; t += 0.08) {
      const r = 9 * Math.exp(0.32 * t);
      const ang = baseAngle + t - 0.12;
      const x = Math.cos(ang) * r;
      const y = Math.sin(ang) * r;
      if (first) { ctx.moveTo(x, y); first = false; } else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = "rgba(12, 9, 14, 0.7)";
    ctx.lineWidth = 2.4;
    ctx.stroke();

    // Star-forming knots (blue OB associations) & pink H-II emission nebulae along the arm
    for (let t = 0.3; t <= TAU * 2.1; t += 0.14) {
      const r = 10 * Math.exp(0.32 * t) + (srnd() * 4 - 2);
      const ang = baseAngle + t + (srnd() * 0.1 - 0.05);
      const x = Math.cos(ang) * r;
      const y = Math.sin(ang) * r;
      // Blue star knots
      ctx.fillStyle = srnd() > 0.3 ? "rgba(195, 225, 255, 0.85)" : "rgba(255, 140, 185, 0.8)";
      ctx.beginPath();
      ctx.arc(x, y, 0.5 + srnd() * 1.1, 0, TAU);
      ctx.fill();
    }
  }
  ctx.restore();
}

// Supermassive Black Hole with Relativistic Gravitational Lensing & Accretion Disc (Gargantua optics):
// - Upper and lower gravitational lensing arcs (light from behind the hole bent over/under the shadow)
// - Equatorial accretion disc crossing in front
// - Doppler beaming asymmetry (approaching left side is blazing white/cyan, receding right is dim orange/red)
// - Photon sphere ring at 1.5x Schwarzschild radius
// - Deep, absolute event horizon shadow
function drawAccretionDisc(ctx: CanvasRenderingContext2D, _w: number, _h: number) {
  const bx = 245, by = 135;
  const shadowR = 19; // Radius of event horizon shadow
  ctx.save();
  ctx.translate(bx, by);
  ctx.rotate(-0.25); // Orbital inclination

  // 1. UPPER GRAVITATIONAL LENSING ARCH (bent disc light over the top)
  ctx.save();
  ctx.scale(1, 0.85);
  const upperLensing = ctx.createLinearGradient(-55, 0, 55, 0);
  upperLensing.addColorStop(0, "rgba(215, 245, 255, 0.85)"); // Doppler boosted
  upperLensing.addColorStop(0.35, "rgba(255, 215, 140, 0.75)");
  upperLensing.addColorStop(0.7, "rgba(235, 140, 50, 0.45)");
  upperLensing.addColorStop(1, "rgba(140, 50, 20, 0.15)"); // Redshifted
  ctx.strokeStyle = upperLensing;
  ctx.lineWidth = 11;
  ctx.beginPath();
  ctx.arc(0, 0, shadowR * 1.75, Math.PI, TAU);
  ctx.stroke();
  ctx.restore();

  // 2. LOWER GRAVITATIONAL LENSING ARCH (smaller bent disc light under the bottom)
  ctx.save();
  ctx.scale(1, 0.45);
  const lowerLensing = ctx.createLinearGradient(-45, 0, 45, 0);
  lowerLensing.addColorStop(0, "rgba(215, 240, 255, 0.65)");
  lowerLensing.addColorStop(0.4, "rgba(255, 200, 110, 0.45)");
  lowerLensing.addColorStop(1, "rgba(150, 50, 20, 0.1)");
  ctx.strokeStyle = lowerLensing;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(0, 0, shadowR * 1.55, 0, Math.PI);
  ctx.stroke();
  ctx.restore();

  // 3. FRONT EQUATORIAL ACCRETION DISC (inclined plasma disc)
  ctx.save();
  ctx.scale(1, 0.32);
  const rx = 88;
  const discGrad = ctx.createLinearGradient(-rx, 0, rx, 0);
  discGrad.addColorStop(0, "rgba(240, 250, 255, 0.95)");  // Intense Doppler-beamed approaching plasma
  discGrad.addColorStop(0.2, "rgba(255, 235, 175, 0.85)");
  discGrad.addColorStop(0.45, "rgba(255, 185, 95, 0.7)");
  discGrad.addColorStop(0.75, "rgba(220, 110, 40, 0.45)");
  discGrad.addColorStop(1, "rgba(145, 45, 15, 0.12)");    // Redshifted receding plasma
  ctx.fillStyle = discGrad;
  ctx.beginPath();
  ctx.arc(0, 0, rx, 0, TAU);
  ctx.fill();

  // Innermost Stable Circular Orbit (ISCO) gap
  const isco = ctx.createRadialGradient(0, 0, 0, 0, 0, shadowR * 1.25);
  isco.addColorStop(0, "rgba(0, 0, 0, 1)");
  isco.addColorStop(0.85, "rgba(0, 0, 0, 0.9)");
  isco.addColorStop(1, "rgba(0, 0, 0, 0)");
  ctx.fillStyle = isco;
  ctx.beginPath();
  ctx.arc(0, 0, shadowR * 1.25, 0, TAU);
  ctx.fill();
  ctx.restore();

  // 4. EVENT HORIZON (Absolute Black Shadow)
  ctx.fillStyle = "#020101";
  ctx.beginPath();
  ctx.arc(0, 0, shadowR, 0, TAU);
  ctx.fill();

  // 5. PHOTON SPHERE RING (razor-sharp gravitational photon orbit at 1.5 r_s)
  const photonRing = ctx.createLinearGradient(-shadowR, 0, shadowR, 0);
  photonRing.addColorStop(0, "rgba(255, 255, 255, 0.95)");
  photonRing.addColorStop(0.45, "rgba(255, 230, 160, 0.85)");
  photonRing.addColorStop(1, "rgba(255, 150, 70, 0.4)");
  ctx.strokeStyle = photonRing;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(0, 0, shadowR + 0.7, 0, TAU);
  ctx.stroke();

  ctx.restore();
}

// Comet: bright nucleus with dual tails (Type I straight ion tail + Type II curved dust tail).
function drawComet(ctx: CanvasRenderingContext2D, _w: number, _h: number) {
  const hx = -330, hy = -200;
  const dirX = 0.68, dirY = -0.50; // Solar wind direction
  const len = 210;

  // Type II Dust tail (broad, curved by radiation pressure)
  ctx.save();
  const dustTail = ctx.createLinearGradient(hx, hy, hx - dirX * len - 35, hy - dirY * len + 30);
  dustTail.addColorStop(0, "rgba(250, 240, 215, 0.55)");
  dustTail.addColorStop(0.4, "rgba(235, 210, 165, 0.28)");
  dustTail.addColorStop(1, "rgba(180, 140, 95, 0)");
  ctx.fillStyle = dustTail;
  ctx.beginPath();
  ctx.moveTo(hx, hy);
  ctx.bezierCurveTo(
    hx - dirX * len * 0.4 - 15, hy - dirY * len * 0.4 + 10,
    hx - dirX * len * 0.8 - 40, hy - dirY * len * 0.8 + 25,
    hx - dirX * len - 45, hy - dirY * len + 35
  );
  ctx.lineTo(hx - dirX * len + 10, hy - dirY * len + 5);
  ctx.closePath();
  ctx.fill();

  // Type I Ion/Gas tail (narrow, straight, electric blue/cyan)
  const ionTail = ctx.createLinearGradient(hx, hy, hx - dirX * (len * 1.15), hy - dirY * (len * 1.15));
  ionTail.addColorStop(0, "rgba(140, 215, 255, 0.75)");
  ionTail.addColorStop(0.3, "rgba(80, 170, 255, 0.45)");
  ionTail.addColorStop(0.7, "rgba(45, 110, 220, 0.2)");
  ionTail.addColorStop(1, "rgba(20, 60, 160, 0)");
  ctx.strokeStyle = ionTail;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(hx, hy);
  ctx.lineTo(hx - dirX * (len * 1.15), hy - dirY * (len * 1.15));
  ctx.stroke();

  // Coma (vapor cloud around nucleus)
  const coma = ctx.createRadialGradient(hx, hy, 0, hx, hy, 12);
  coma.addColorStop(0, "rgba(255, 255, 255, 0.95)");
  coma.addColorStop(0.25, "rgba(180, 235, 255, 0.7)");
  coma.addColorStop(0.7, "rgba(100, 190, 240, 0.25)");
  coma.addColorStop(1, "rgba(60, 140, 220, 0)");
  ctx.fillStyle = coma;
  ctx.beginPath();
  ctx.arc(hx, hy, 12, 0, TAU);
  ctx.fill();

  // Nucleus point
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.arc(hx, hy, 1.8, 0, TAU);
  ctx.fill();
  ctx.restore();
}

const LAYERS: SkyLayer[] = [
  // Distant clusters: barely move, barely scale.
  { pan: 50, zoomPow: 0.1, draw: drawClusters },
  // Nebula dust lanes: slow parallax, mild zoom.
  { pan: 110, zoomPow: 0.25, draw: drawNebula },
  // Inclined spiral galaxy.
  { pan: 190, zoomPow: 0.4, draw: drawGalaxy },
  // Black hole accretion disc: closer, stronger parallax and zoom.
  { pan: 330, zoomPow: 0.65, draw: drawAccretionDisc },
  // Comet: nearest layer, full parallax and zoom.
  { pan: 520, zoomPow: 1.0, draw: drawComet },
];

// Cache hasil render per kamera (width, height, aim, zoom). Saat kamera
// tidak berubah, blit kanvas cache sebagai gantinya menggambar ulang semua
// lapisan langit. Digambar langsung ke `ctx` ketika tidak ada DOM (tes).
let cache: {
  canvas: HTMLCanvasElement;
  w: number;
  h: number;
  aim: [number, number];
  zoom: number;
} | null = null;

function keyEquals(a: [number, number], b: [number, number]): boolean {
  return a[0] === b[0] && a[1] === b[1];
}

export function renderSky(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  aim: [number, number],
  zoom: number,
): void {
  if (
    cache &&
    cache.w === width &&
    cache.h === height &&
    keyEquals(cache.aim, aim) &&
    cache.zoom === zoom
  ) {
    ctx.drawImage(cache.canvas, 0, 0);
    return;
  }

  const target = ctx;
  let off: HTMLCanvasElement | null = null;
  let octx: CanvasRenderingContext2D;
  if (typeof document !== "undefined" && cache) {
    off = cache.canvas;
    off.width = width;
    off.height = height;
    octx = off.getContext("2d")!;
  } else if (typeof document !== "undefined") {
    off = document.createElement("canvas");
    off.width = width;
    off.height = height;
    octx = off.getContext("2d")!;
  } else {
    octx = target;
  }

  octx.save();
  octx.fillStyle = "#040302";
  octx.fillRect(0, 0, width, height);
  const cx = width / 2;
  const cy = height / 2;
  const z = Math.max(0.05, zoom);
  for (const layer of LAYERS) {
    octx.save();
    octx.translate(cx, cy);
    // Farther layers drift less under aim (parallax); pitch weighted down so
    // vertical drift stays gentle.
    octx.translate(-aim[0] * layer.pan, -aim[1] * layer.pan * 0.55);
    const s = Math.pow(z, layer.zoomPow);
    octx.scale(s, s);
    layer.draw(octx, width, height);
    octx.restore();
  }
  octx.restore();

  if (off) {
    cache = { canvas: off, w: width, h: height, aim: [...aim], zoom };
    target.drawImage(off, 0, 0);
  }
}
