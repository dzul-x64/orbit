import type { PublicPath } from "./orbit";

type Source = { x: number; y: number; radius: number };

const svgNS = "http://www.w3.org/2000/svg";

// Kontrak koordinat (eksplikasi, tidak dicampur):
//  * `source` (parameter): FIXED / viewport. Pemanggil (PublicExperience.commit)
//    mengambil node terakhir yang dicustom di dalam commit dalam KOORDINAT FIELD
//    (relatif pub-field) dan mengkonversi ke fixed DI SINI, sebelum layout tujuan
//    berubah.
//  * `rect` (getBoundingClientRect): FIXED / viewport.
//  * Overlay adalah position:fixed yang menutupi viewport, sehingga source dan
//    target tinggal dalam ruang koordinat yang sama. FIELD dan VIEWPORT tidak
//    dicampur secara implisit.
function isReduced(): boolean {
  return typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;
}

const LANDMARKS: Record<PublicPath, { id: string } | null> = {
  // About: underline milik CSS ::after pada #pub-about-heading, tak ada overlay fixed.
  "/tentang-sistem": null,
  "/ekosistem": null,
  "/cara-kerja": { id: "pub-transfer-revision" },
  "/demo": { id: "pub-gateway-chooser" },
  "/": null,
};

const DURATION = 600;
const OPTS = { duration: DURATION, fill: "both" as const, easing: "ease-out" as const };

function overlaySVG(path: PublicPath): SVGSVGElement {
  const w = window.innerWidth ?? 0;
  const h = window.innerHeight ?? 0;
  const svg = document.createElementNS(svgNS, "svg");
  svg.setAttribute("class", `pub-choreo-overlay pub-${path.slice(1)}-overlay`);
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("viewBox", `0 0 ${w} ${h}`);
  svg.style.position = "fixed";
  svg.style.left = "0";
  svg.style.top = "0";
  svg.style.width = `${w}px`;
  svg.style.height = `${h}px`;
  svg.style.zIndex = "50";
  svg.style.pointerEvents = "none";
  return svg;
}

function setAttrs(el: Element, kv: Record<string, number | string>): void {
  for (const [k, v] of Object.entries(kv)) el.setAttribute(k, String(v));
}

// Animasi atribut SVG (cx/cy/rx/ry, x1/x2, stroke-dashoffset, ...).
// Satu jalur: coba WAAPI, ukur satu frame. Jika atribut tidak berubah (Chromium
// belum menganimasikan atribut SVG via WAAPI), mundur ke rAF native yang memperbarui
// atribut setiap frame hingga selesai. Cleanup membatalkan rAF + animasi.
function svgAnimate(el: Element, from: Record<string, string>, to: Record<string, string>): () => void {
  const keys = Object.keys(from);
  for (const [key, value] of Object.entries(from)) el.setAttribute(key, value);

  let raf = 0;
  let anim: Animation | null = null;
  let stopped = false;

  const stop = () => {
    cancelAnimationFrame(raf);
    if (anim) {
      anim.cancel();
      anim = null;
    }
  };

  function runRaf() {
    const started = performance.now();
    function frame(now: number) {
      if (stopped) return;
      const t = Math.min(1, (now - started) / DURATION);
      for (const k of keys) {
        const f = parseFloat(from[k] ?? "");
        const tgt = parseFloat(to[k] ?? "");
        el.setAttribute(k, String(f + (tgt - f) * t));
      }
      if (t < 1) raf = requestAnimationFrame(frame);
    }
    raf = requestAnimationFrame(frame);
  }

  try {
    anim = el.animate([from, to], OPTS);
  } catch {
    anim = null;
  }

  if (anim) {
    // Ukur satu frame: jika atribut berubah, WAAPI bekerja, biarkan animasi berjalan.
    raf = requestAnimationFrame(() => {
      if (stopped) return;
      let changed = false;
      for (const k of keys) {
        if (el.getAttribute(k) !== from[k]) {
          changed = true;
          break;
        }
      }
      if (changed) return; // WAAPI works.
      stop();
      runRaf(); // WAAPI tidak menganimasikan atribut SVG → rAF native fallback.
    });
  } else {
    runRaf();
  }

  return stop;
}

export function choreograph(path: PublicPath, source: Source): () => void {
  const spec = LANDMARKS[path];
  if (!spec) return () => {};
  const target = document.getElementById(spec.id);
  if (!target) return () => {};
  if (isReduced()) return () => {}; // reduced / off / direct: konten statis saja, tanpa overlay

  const svg = overlaySVG(path);
  let cleanup: () => void = () => {};

  if (path === "/cara-kerja") {
    // Workflow: jejak melalui submission, review, cabang mundur kembali ke
    // submission, lalu berhenti di revision. Teks tahapan domain aktual:
    // submission = "Persiapan data", review = "Peninjauan Kaprodi" (bukan
    // "Penyusunan dan validasi" yang bukan review).
    const sub = document.getElementById("pub-stage-persiapan-data")!;
    const rev = document.getElementById("pub-stage-peninjauan-kaprodi")!;
    const rvs = document.getElementById(spec.id)!;
    const sr = sub.getBoundingClientRect();
    const rr = rev.getBoundingClientRect();
    const vr = rvs.getBoundingClientRect();
    const scx = sr.left + sr.width / 2;
    const scy = sr.top + sr.height / 2;
    const rcx = rr.left + rr.width / 2;
    const rcy = rr.top + rr.height / 2;
    const vcx = vr.left + vr.width / 2;
    const vcy = vr.top + vr.height / 2;
    const d = `M${scx} ${scy}L${rcx} ${rcy}L${scx} ${scy}L${vcx} ${vcy}`;
    const len = Math.hypot(rcx - scx, rcy - scy) * 2 + Math.hypot(vcx - scx, vcy - scy);
    const p = document.createElementNS(svgNS, "path");
    p.setAttribute("aria-hidden", "true");
    p.setAttribute("stroke", "#da251c");
    p.setAttribute("stroke-width", "2");
    p.setAttribute("fill", "none");
    p.setAttribute("d", d);
    svg.appendChild(p);
    cleanup = svgAnimate(p, { "stroke-dashoffset": `${len}` }, { "stroke-dashoffset": "0" });
  } else if (path === "/demo") {
    // Demo: elips terpantul melewati lubang konsentrik dan mendarat di sekitar
    // pintu masuk chooser.
    const chooser = document.getElementById(spec.id)!;
    const cr = chooser.getBoundingClientRect();
    const ccx = cr.left + cr.width / 2;
    const ccy = cr.top + cr.height / 2;
    const ellipse = document.createElementNS(svgNS, "ellipse");
    ellipse.setAttribute("aria-hidden", "true");
    ellipse.setAttribute("stroke", "#c0a146");
    ellipse.setAttribute("stroke-width", "2");
    ellipse.setAttribute("fill", "none");
    setAttrs(ellipse, { cx: `${source.x}`, cy: `${source.y}`, rx: `${source.radius}`, ry: `${source.radius}` });
    svg.appendChild(ellipse);
    for (const r of [40, 80]) {
      const ring = document.createElementNS(svgNS, "circle");
      ring.setAttribute("aria-hidden", "true");
      ring.setAttribute("cx", `${ccx}`);
      ring.setAttribute("cy", `${ccy}`);
      ring.setAttribute("r", `${r}`);
      ring.setAttribute("fill", "none");
      ring.setAttribute("stroke", "#c0a146");
      ring.setAttribute("opacity", "0.35");
      svg.appendChild(ring);
    }
    cleanup = svgAnimate(
      ellipse,
      { cx: `${source.x}`, cy: `${source.y}`, rx: `${source.radius}`, ry: `${source.radius}` },
      { cx: `${ccx}`, cy: `${ccy}`, rx: `${cr.width / 2 + 24}`, ry: `${cr.height / 2 + 24}` },
    );
  } else {
    svg.remove();
    return () => {};
  }

  document.body.appendChild(svg);
  // Fade transient visual guide smoothly out after animation settles so red paths
  // on /cara-kerja and ring guides on /demo do not stay frozen over readable content.
  const fadeTimer = typeof setTimeout === "function"
    ? setTimeout(() => {
        svg.style.transition = "opacity 260ms ease-out";
        svg.style.opacity = "0";
      }, DURATION + 140)
    : undefined;
  return () => {
    if (fadeTimer !== undefined) clearTimeout(fadeTimer);
    cleanup();
    svg.remove();
  };
}
