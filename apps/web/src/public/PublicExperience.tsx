import { createEffect, createMemo, createSignal, onCleanup, Show } from "solid-js";
import type { JSX } from "@solidjs/web";
import { Orbit } from "@lucide/solid";
import { SatelliteMark, Starfield } from "./OrbitalScene";
import { destinations, type Motion, type PublicPath } from "./orbit";
import { createFlatProjector, createSpatial, type EvaluatedPose, type SceneFrame, type SceneNode } from "./spatial";
import { renderSky } from "./sky";
import {
  clamp,
  durationFor,
  endpointAnchorId,
  mix,
  poseFor,
  rest,
  stageFor,
  type Intent,
  type Pose,
} from "./journey";
import { layoutAnchors, type Exclusion, type Placement } from "./anchor-layout";
import { PublicContent } from "./PublicContent";
import { choreograph } from "./choreography";
import "./public.css";

type Tier = "3d" | "simple" | "2d" | "static";
type Evidence = { phase?: number; time?: number; frame?: SceneFrame; nodes?: readonly SceneNode[]; sample?: (time: number) => void };
declare global { interface Window { __orbitEvidence?: Evidence } }
const preferenceKey = "orbit.public.presentation.v1";
const about = "/tentang-sistem";
type Travel = { to: PublicPath; anchor: PublicPath; duration: number; time: number; from: Pose; fromPose?: EvaluatedPose; committed: boolean };
let serial = 0;
let choreoCleanup: (() => void) | undefined;
let choreoRAF = 0;
// Choreo source sampled from the last painted node inside `commit` (field
// coordinates relative to pub-field), not from activation. Converted to fixed
// viewport coordinates at the call site before being handed to choreograph().
let choreoSource: { x: number; y: number; radius: number } | undefined;
// Statis engages the existing pause clock (freeze at last displayed phase,
// never zeroing phase/aim/camera/orientation); tracked separately from manual
// pause so deselecting Statis resumes smoothly without clobbering a manual pause.
let staticEngaged = false;

// Renderer switch crossfade decision. Kept off when motion is disabled,
// reduced motion is requested, either side is static, or the tier is unchanged.
export function wantsXfade(motion: string, reduced: boolean, current: Tier, requested: Tier): boolean {
  return motion !== "off" && !reduced && requested !== "static" && current !== "static" && requested !== current;
}

// Snapshot the currently painted canvas so its pixels survive a renderer swap.
export function snapshotCanvas(el: HTMLCanvasElement): HTMLImageElement | null {
  try {
    const img = new Image();
    img.src = el.toDataURL();
    return img;
  } catch { return null; }
}

// Disposable crossfade overlay: holds the previous scene's pixels while the
// requested renderer starts, then crossfades into its first real paint.
// `begin` arms it (overlay shown, new canvas hidden behind it); `commit`
// starts the crossfade once the new renderer has painted; `cancel` removes
// every handle (overlay, rAF, inline opacity).
export function makeCanvasXfade({
  field,
  size,
  now = performance.now,
  raf = requestAnimationFrame,
  cancelRaf = cancelAnimationFrame,
}: {
  field: () => HTMLElement;
  size: () => [number, number];
  now?: () => number;
  raf?: typeof requestAnimationFrame;
  cancelRaf?: typeof cancelAnimationFrame;
}) {
  const DUR = 350;
  let overlay: HTMLElement | null = null;
  let target: HTMLCanvasElement | null = null;
  let handle = 0;
  let armed = false;
  let started = false;
  let startTime = 0;

  const clear = () => {
    cancelRaf(handle);
    handle = 0;
    started = false; armed = false;
    if (target) { target.style.opacity = ""; target = null; }
    if (overlay) { overlay.remove(); overlay = null; }
  };

  function begin(img: HTMLImageElement | null, targetCanvas: HTMLCanvasElement) {
    clear();
    const f = field();
    const [w, h] = size();
    overlay = document.createElement("div");
    overlay.className = "pub-xfade";
    overlay.style.position = "absolute";
    overlay.style.inset = "0";
    overlay.style.width = Math.max(0, w) + "px";
    overlay.style.height = Math.max(0, h) + "px";
    overlay.style.zIndex = "6";
    overlay.style.opacity = "1";
    if (img) {
      img.style.display = "block";
      img.style.width = "100%";
      img.style.height = "100%";
      img.style.objectFit = "contain";
      overlay.appendChild(img);
    }
    f.appendChild(overlay);
    target = targetCanvas;
    target.style.opacity = "0";
    armed = true;
  }

  function commit() {
    if (!armed || !target || !overlay) return;
    armed = false; started = true;
    startTime = now();
    const tick = (t: number) => {
      if (!started) return;
      const k = Math.min(1, (t - startTime) / DUR);
      overlay!.style.opacity = String(Math.max(0, 1 - k));
      target!.style.opacity = String(k);
      if (k >= 1) { clear(); return; }
      handle = raf(tick);
    };
    handle = raf(tick);
  }

  return { begin, commit, cancel: clear };
}

function readPreferences(): { renderer: Tier; motion: Motion } {
  try {
    const { motion } = JSON.parse(localStorage.getItem(preferenceKey) ?? "{}");
    return {
      renderer: "3d",
      motion: motion === "compact" || motion === "minimal" || motion === "off" || motion === "static" ? motion : "full",
    };
  } catch { return { renderer: "3d", motion: "full" }; }
}

export default function PublicExperience(props: { path: string; navigate: (path: string) => void; children?: JSX.Element }): JSX.Element {
  const id = `orbit-public-${++serial}`;
  const evidence = import.meta.env.MODE === "evidence" ? (window.__orbitEvidence ??= {}) : undefined;
  const media = window.matchMedia("(prefers-reduced-motion: reduce)");
  const [prefs, setPrefs] = createSignal(readPreferences());
  const [reduced, setReduced] = createSignal(media.matches);
  const [visible, setVisible] = createSignal(!document.hidden);
  const [tier, setTier] = createSignal<Tier>("static");
  const [zoom, setZoom] = createSignal(1);
  const [focus, setFocus] = createSignal<PublicPath>();
  const [hover, setHover] = createSignal<PublicPath>();
  const [signature, setSignature] = createSignal<Pick<Travel, "to" | "duration">>();
  const [stage, setStage] = createSignal<string>();
  const [, setFeasible] = createSignal(false);
  const [placedPaths, setPlacedPaths] = createSignal<PublicPath[]>([]);
  const [paused, setPaused] = createSignal(false);
  const [, setFallbackReason] = createSignal("");
  const current = createMemo(() => destinations.find((target) => target.path === props.path));
  const route = (): PublicPath => current()?.path ?? "/";
  const motion = () => reduced() ? "off" : prefs().motion;
  // Label satelit adalah representasi tunggal setiap tujuan; tidak ada daftar
  // tujuan sekunder yang selalu terlihat. Fallback navigasi hanya muncul lewat
  // pembuka lokal saat label tidak dapat ditampilkan.
  const spatialNav = () => route() === "/" && placedPaths().length > 0 && !signature() && tier() !== "static" && motion() !== "off";
  const canSteer = () => route() === "/" && motion() === "full" && tier() !== "static" && !paused() && !signature();
  const locked = () => focus() ?? hover();
  const links: Partial<Record<PublicPath, HTMLAnchorElement>> = {};
  const traces: Partial<Record<PublicPath, SVGPathElement>> = {};
  const sizes = new Map<PublicPath, readonly [number, number]>();
  let syncLayer: HTMLElement | undefined;
  const syncAnims = new Map<PublicPath, Animation>();
  const [syncPending, setSyncPending] = createSignal<{ pairs: { path: PublicPath; from: [number, number]; radius: number }[] }>();
  let main!: HTMLElement, golden!: HTMLDivElement, field!: HTMLDivElement;
  let canvas!: HTMLCanvasElement, flat!: HTMLCanvasElement, ring!: SVGCircleElement, sky!: HTMLCanvasElement;
  let skyCtx: CanvasRenderingContext2D | null = null;
  // WebGL context attributes are immutable per canvas; track which tier's
  // attributes the canvas currently holds so a simple<->3d switch gets a
  // truthful context (fresh canvas/context when they differ).
  let contextTier: Tier | undefined;
  let canvasLost = false;
  let menuButton!: HTMLButtonElement, displayPanel!: HTMLDivElement;
  let spatial: ReturnType<typeof createSpatial> | undefined;
  const projector = createFlatProjector();
  let fallback: CanvasRenderingContext2D | null = null;
  let width = 0, height = 0, raf = 0, last = 0, phase = 0;
  const orbitEpoch = performance.now();
  let pausedAt: number | undefined;
  let pausedDuration = 0;
  let poor = 0, measured = 0, poorWindows = 0;
  let aim: [number, number] = [0, 0], look: [number, number] = [0, 0];
  let nodes: SceneNode[] = [];
  let prevPlacements: Placement[] = [];
  // Bounded drag state (click vs drag separated by threshold).
  let dragStart: [number, number] | null = null;
  let dragPointer: number | undefined;
  let dragStartAim: [number, number] = [0, 0];
  let dragged = false;
  let suppressClick = false;
  // Bounded exploration limits (yaw/pitch in aim units).
  const DRAG_LIMIT: [number, number] = [0.32, 0.24];
  const DRAG_THRESHOLD = 4;
  let pose = rest(route()), travel: Travel | undefined, expected: PublicPath | undefined;
  let previousRoute: PublicPath | undefined, origin: PublicPath | undefined;
  let feasibleSince = -Infinity;
  const focusCompact = (path?: PublicPath) => queueMicrotask(() => {
    const nav = document.getElementById(`${id}-fallback`);
    if (nav && !nav.hidden) (path ? [...nav.querySelectorAll("a")].find(a => a.getAttribute("href") === path) ?? nav : nav).focus({ preventScroll: true });
    else menuButton?.focus({ preventScroll: true });
  });

  function savePreference(change: Partial<ReturnType<typeof readPreferences>>) {
    const next = { ...prefs(), ...change };
    setPrefs(next);
    try { localStorage.setItem(preferenceKey, JSON.stringify(next)); } catch { /* Storage can be denied. */ }
  }

  // Statis freezes the orbit at the last displayed phase by reusing the pause
  // clock (pausedAt / pausedDuration). Deselecting resumes smoothly from that
  // frozen phase — no zero reset of phase, aim, camera or orientation.
  function handleMotionChange(next: Motion) {
    const now = performance.now();
    const currentlyStatic = motion() === "static";
    if (next === "static" && !currentlyStatic) {
      if (pausedAt === undefined) { pausedAt = now; staticEngaged = true; }
      setPaused(true);
    } else if (currentlyStatic && next !== "static" && staticEngaged) {
      pausedAt = undefined; staticEngaged = false;
      setPaused(false);
    }
    savePreference({ motion: next });
  }

  function requestPaint() {
    if (!raf && visible()) raf = requestAnimationFrame(paint);
  }

  function resize() {
    const rect = field.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    if (rect.width !== width || rect.height !== height) {
      width = rect.width; height = rect.height;
      spatial?.resize(width, height);
      projector.resize(width, height);
      const scale = Math.min(devicePixelRatio, 1.5);
      flat.width = Math.round(width * scale); flat.height = Math.round(height * scale);
      sky.width = width; sky.height = height;
      try { skyCtx = sky.getContext("2d"); } catch { skyCtx = null; }
    }
    sizes.clear(); requestPaint();
  }

  function useFallback(next: "2d" | "static") {
    spatial?.dispose(); spatial = undefined;
    canvas.hidden = true;
    try { fallback ??= flat.getContext("2d"); } catch { fallback = null; }
    field.toggleAttribute("data-unpainted", !fallback);
    setTier(fallback ? next : "static"); requestPaint();
  }

  // WebGL context attributes (esp. antialias) are immutable per canvas, so a
  // simple<->3d switch cannot change quality on the same canvas. When the
  // requested tier's attributes differ (or the context was lost), swap the
  // canvas element for a fresh one, keeping Solid DOM ownership of the tree.
  function refreshCanvas(requested: Tier) {
    if (canvasLost || (contextTier !== undefined && contextTier !== requested)) {
      const fresh = document.createElement("canvas");
      fresh.className = "pub-space-canvas";
      canvas.parentElement?.replaceChild(fresh, canvas);
      canvas = fresh;
      canvasLost = false;
      contextTier = undefined;
    }
  }

  function configure(requested: Tier) {
    poor = measured = poorWindows = 0;
    setFallbackReason("");
    if (requested === "2d" || requested === "static") { useFallback(requested); return; }
    try {
      spatial?.dispose(); spatial = undefined;
      refreshCanvas(requested);
      spatial = createSpatial(canvas, requested, () => {
        canvasLost = true; contextTier = undefined;
        useFallback("2d"); setFallbackReason("Koneksi grafis terputus.");
      });
      contextTier = requested;
      spatial.resize(width, height);
      canvas.hidden = false;
      field.removeAttribute("data-unpainted"); setTier(requested); requestPaint();
    } catch { useFallback("2d"); setFallbackReason("WebGL 2 tidak tersedia."); }
  }

  function measure(delta: number, drawMs: number) {
    // Two consecutive two-second windows below ~30fps; never count idle time.
    measured += delta;
    if (delta > 34 || drawMs > 27) poor += delta;
    if (measured < 2000) return;
    poorWindows = poor > measured * .65 ? poorWindows + 1 : 0;
    poor = measured = 0;
    if (poorWindows === 2) { configure(tier() === "3d" ? "simple" : tier() === "simple" ? "2d" : "static"); setFallbackReason("Tampilan disederhanakan agar kontrol tetap responsif."); }
  }

  function paintFlat(frame: SceneFrame): SceneNode[] {
    return fallback ? projector.render(frame, fallback, flat.width, flat.height) : [];
  }

  function measureLink(path: string): { w: number; h: number } | null {
    const link = links[path as PublicPath];
    if (!link) return null;
    const size = sizes.get(path as PublicPath) ?? [link.offsetWidth, link.offsetHeight] as const;
    sizes.set(path as PublicPath, size);
    return { w: size[0], h: size[1] };
  }

  function exclusionRect(el: HTMLElement | undefined): Exclusion | undefined {
    if (!el) return undefined;
    const r = el.getBoundingClientRect();
    const f = field.getBoundingClientRect();
    return { kind: "rect", x: r.left - f.left, y: r.top - f.top, w: r.width, h: r.height };
  }

  function placeLabels(selected: PublicPath | undefined) {
    if (route() !== "/") return;
    if (signature() || tier() === "static") return;
    const exclusions: Exclusion[] = [exclusionRect(menuButton), displayPanel.matches(':popover-open') ? exclusionRect(displayPanel) : undefined].filter((e): e is Exclusion => Boolean(e));
    const core = spatial?.core() ?? projector.core();
    if (core) exclusions.push({ kind: "circle", cx: core.x, cy: core.y, r: core.radius + 8 });
    const result = layoutAnchors({
      anchors: nodes,
      measure: measureLink,
      viewport: { w: width, h: height },
      exclusions,
      selected,
      previous: prevPlacements,
      maxAnchorDistance: Math.min(190, width * .38),
    });
    // Maximal locally valid subset: placed labels stay spatial, unresolved IDs
    // remain reachable via the compact nav links. prevPlacements keeps the
    // subset for handoff stability; no focus is moved here (no focus loss).
    prevPlacements = result.placements;
    const paths = result.placements.map((p) => p.path) as PublicPath[];
    setPlacedPaths((previous) => previous.length === paths.length && paths.every((path, i) => path === previous[i]) ? previous : paths);
    const now = performance.now();
    if (result.feasible && result.placements.length === destinations.length) {
      if (!Number.isFinite(feasibleSince)) feasibleSince = now;
      if (motion() === "off" || now - feasibleSince >= 180 || Number.isFinite(evidence?.phase) || motion() === "minimal") {
        if (!document.activeElement?.closest(".pub-compact")) setFeasible(true);
      }
    } else {
      feasibleSince = -Infinity;
      setFeasible(false);
    }
    // Tangkap elemen aktif + href SEBELUM mutasi inert/visibility, karena
    // menyetel inert pada elemen yang difokuskan memicu blur segera.
    const preActive = document.activeElement as HTMLElement | null;
    let preHref: string | undefined;
    if (preActive && preActive.closest(".pub-satellites")) {
      preHref = preActive.getAttribute("href") ?? undefined;
    }
    const byPath = new Map(result.placements.map((p) => [p.path, p]));
    for (const { path } of destinations) {
      const link = links[path];
      if (!link) continue;
      const node = nodes.find((n) => n.path === path);
      const p = byPath.get(path);
      if (p && node) {
        // Tautan yang diletakkan spatial tetap terlihat, tidak inert, bisa difokuskan.
        // Diperhatikan: jangan set `hidden` (display:none) karena itu memadatkan
        // offsetWidth ke 0 dan mengunci pengukuran/recovery pada resize berikutnya.
        link.inert = false;
        link.style.visibility = "";
        link.style.transform = `translate(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px)`;
        const endX = clamp(node.x, p.x, p.x + p.w);
        const endY = clamp(node.y, p.y, p.y + p.h);
        traces[path]?.setAttribute("d", `M${node.x} ${node.y}L${endX} ${endY}`);
      } else {
        // Tidak dapat diletakkan: sembunyikan dari satelit agar tidak ada duplikat dan
        // fokus tidak tertinggal di link tersembunyi; tautan tetap ada di menu kompakt.
        // Diperhatikan: pakai `inert` + `visibility`, jangan `hidden` (display:none)
        // agar offsetWidth tetap terukur saat label kembali ke ukuran muat (recovery).
        link.inert = true;
        link.style.visibility = "hidden";
        link.style.transform = "";
        traces[path]?.setAttribute("d", "");
      }
    }
    // Setelah commit DOM: bila tautan aktif hilang dari spatial, pindah fokus ke
    // representasi terlihat dengan href sama di menu kompakt; selain itu, jangan
    // memindahkan fokus (tidak pernah mencuri fokus).
    // Fokus migrasi: bila tautan spatial yang difokuskan hilang dari penampakan,
    // pindahkan fokus ke representasi kompakt dengan href sama. Gunakan placed set
    // segera ini (result.placements/byPath), bukan compactPaths() signal, karena
    // sinyal tersebut bisa belum segar dalam satu paint sinkron (Solid batching),
    // terutama saat loop repaint berhenti (evidence fase tetap).
    const compactNow = tier() === "static" || motion() === "off"
      ? destinations.map((d) => d.path)
      : destinations.filter((d) => !byPath.has(d.path)).map((d) => d.path);
    if (preHref && !byPath.has(preHref as PublicPath) && compactNow.some(path => path === preHref)) {
      const nav = document.getElementById(`${id}-destinations`);
      const compactLink = nav?.querySelector<HTMLAnchorElement>(`a[href="${preHref}"]`);
      if (compactLink && nav && !nav.hidden) {
        compactLink.hidden = false; // cocok render reaktif yang akan segera menjalani
        compactLink.focus({ preventScroll: true });
      }
    }
    // Jika ada setidaknya satu penempatan, section satelit tetap terlihat dan
    // non-inert meski feasible penuh belum tercapai (subset); navigasi kompakt
    // tetap bertanggung jawab atas ID yang belum diletakkan.
    const satellitesNav = document.querySelector<HTMLElement>(".pub-satellites");
    if (satellitesNav) {
      // Gerak mati (off) menyembunyikan satelit sepenuhnya: semua tujuan pindah
      // ke navigasi kompakt (empat tautan). Hanya saat gerak aktif dan ada
      // penempatan yang section satelit tetap terlihat.
      const show = result.placements.length > 0 && motion() !== "off";
      satellitesNav.inert = !show;
      satellitesNav.style.visibility = show ? "visible" : "hidden";
    }
    const anchor = nodes.find((node) => node.path === selected && node.visible);
    ring.setAttribute("visibility", anchor ? "visible" : "hidden");
    if (anchor) {
      ring.setAttribute("cx", String(anchor.x)); ring.setAttribute("cy", String(anchor.y));
      ring.setAttribute("r", String(clamp(anchor.radius + 8, 12, 95)));
    }
  }

  function writePose() {
    golden.style.setProperty("--orbit-dive", String(pose.dive));
    golden.style.setProperty("--orbit-planes", String(pose.planes));
    golden.style.setProperty("--orbit-cue", String(pose.cue));
  }

  function stop(path: PublicPath) {
    travel = undefined; pose = rest(path);
    setSignature(undefined); setStage(undefined); writePose();
  }

  function clearSync() {
    for (const anim of syncAnims.values()) anim.cancel();
    syncAnims.clear();
    if (syncLayer) syncLayer.innerHTML = "";
  }

  function captureSyncPending() {
    const byPath = new Map(nodes.map((node) => [node.path, node]));
    const pairs: { path: PublicPath; from: [number, number]; radius: number }[] = [];
    for (const d of destinations.slice(0, 4)) {
      const node = byPath.get(d.path);
      if (node) pairs.push({ path: d.path, from: [node.x, node.y] as [number, number], radius: node.radius });
    }
    // Four projected bodies, four role anchors, fixed identity: never swap.
    // Capture each actually painted body's projected center + radius (same
    // frame geometry both renderers project) so dots are body-sized silhouettes,
    // not generic dots. Color stays the shared gold (no palette recolors).
    setSyncPending(pairs.length === 4 ? { pairs } : undefined);
  }

  function startSync() {
    const pending = syncPending();
    if (!pending || route() !== "/ekosistem") return;
    const root = golden;
    if (!root) return;
    clearSync();
    let layer = syncLayer;
    if (!layer) {
      layer = document.createElement("div");
      layer.className = "pub-sync-layer";
      root.appendChild(layer);
      syncLayer = layer;
    }
    for (const { path, from, radius } of pending.pairs) {
      const anchor = document.getElementById(endpointAnchorId[path as keyof typeof endpointAnchorId]);
      if (!anchor) continue;
      const grect = root.getBoundingClientRect();
      const r = anchor.getBoundingClientRect();
      // Body-sized silhouette: diameter from the painted body's projected
      // radius, clamped so it never collapses or overflows the anchor target.
      const size = Math.max(8, Math.min(40, Math.round(radius * 2)));
      const half = size / 2;
      const sx = from[0] - half;
      const sy = from[1] - half;
      const tx = r.left - grect.left + r.width / 2 - half;
      const ty = r.top - grect.top + r.height / 2 - half;
      const dot = document.createElement("div");
      dot.className = "pub-sync-dot";
      dot.setAttribute("aria-hidden", "true");
      dot.dataset.satellite = destinations.find((d) => d.path === path)!.number;
      dot.style.width = size + "px";
      dot.style.height = size + "px";
      dot.style.left = sx + "px";
      dot.style.top = sy + "px";
      layer.appendChild(dot);
      const anim = dot.animate([{ left: sx + "px", top: sy + "px" }, { left: tx + "px", top: ty + "px" }], {
        duration: 700,
        fill: "both",
        easing: "ease-out",
      });
      syncAnims.set(path, anim);
      anim.onfinish = () => {
        syncAnims.delete(path);
        dot.remove();
      };
    }
  }

  function commit(to: PublicPath) {
    clearSync();
    if (route() === to) return;
    expected = to;
    // Source sampled from the last painted node inside commit (field coords),
    // not from activation. Direct/immediate navigation keeps existing static
    // content: no overlay source is produced when there is no active travel.
    choreoSource = undefined;
    if (travel && travel.to === to) {
      const painted = nodes.find((n) => n.path === to);
      if (painted) choreoSource = { x: painted.x, y: painted.y, radius: painted.radius };
    }
    if (to === "/ekosistem" && motion() !== "off" && tier() !== "static") captureSyncPending();
    props.navigate(to);
  }

  function step(active: Travel, delta: number) {
    const { to, from, duration } = active;
    active.time = Number.isFinite(evidence?.time) ? clamp(evidence!.time!, 0, duration) : Math.min(duration, active.time + delta);
    const t = active.time / duration;
    pose = poseFor(to, from, t, active.anchor);
    setStage(stageFor(to, t));
    if (t >= 0.50 && !active.committed) {
      active.committed = true;
      commit(to);
    }
    if (t === 1) stop(to);
  }

  function paint(now: number) {
    raf = 0;
    if (!visible() || !width || !height) { last = 0; return; }
    const delta = last ? Math.min(100, now - last) : 0;
    last = now;
    const moving = !paused() && tier() !== "static" && (motion() === "full" || motion() === "compact");
    const active = travel;
    const orbit = moving && !active;
    const fixedPhase = evidence?.phase;
    if (active) step(active, delta);
    const selected = active?.anchor ?? (route() === "/" ? locked() : route());
    phase = Number.isFinite(fixedPhase) ? Math.max(0, fixedPhase!) : Math.max(0, (pausedAt ?? now) - orbitEpoch - pausedDuration);
    const steering = canSteer() && !Number.isFinite(fixedPhase);
    if (!active && route() === "/" && !locked()) {
      const inertia = delta ? 1 - Math.exp(-delta / 100) : 1;
      look = steering ? [mix(look[0], aim[0], inertia), mix(look[1], aim[1], inertia)] : look;
    }
    const progress = active ? active.time / active.duration : 1;
    // Travel veil progress keyed to CSS (edge-to-edge diagonal polygon in
    // public.css); drives retire/reveal of outgoing/incoming groups in the
    // same timeline. Commit happens while covered (t=.60), not after t=1.
    if (active) { golden.setAttribute("data-travel", ""); golden.style.setProperty("--orbit-travel", String(progress)); }
    else { golden.removeAttribute("data-travel"); golden.style.removeProperty("--orbit-travel"); }
    const frame: SceneFrame = {
      elapsed: tier() === "static" || motion() === "off" || motion() === "minimal" ? 0 : phase,
      aim: look, zoom: zoom(), dive: pose.dive, motion: tier() !== "static" && motion() !== "off" || pose.dive > 0,
      ...(active?.fromPose ? { fromPose: active.fromPose, poseBlend: progress * progress * (3 - 2 * progress) } : {}),
      ...(selected ? { selected } : {}),
    };
    if (evidence) evidence.frame = frame;
    const start = performance.now();
    try { nodes = spatial ? spatial.render(frame) : paintFlat(frame); }
    catch {
      if (spatial) { useFallback("2d"); setFallbackReason("Perender 3D berhenti."); }
      try { nodes = paintFlat(frame); } catch { fallback = null; useFallback("static"); nodes = []; }
    }
    // Langit dekoratif di belakang bidang orbital; di-cache saat kamera sama.
    if (skyCtx) renderSky(skyCtx, width, height, look, zoom());
    // Evidence-only observation: expose the current paint's projected nodes
    // (object transforms) next to the frame pose. Gated by MODE=evidence; no
    // production impact.
    if (evidence) evidence.nodes = nodes;
    writePose(); placeLabels(selected);
    if (!evidence && (orbit || active) && delta) measure(delta, performance.now() - start);
    else if (!orbit && !active) poor = measured = poorWindows = 0;
    if ((travel && !Number.isFinite(evidence?.time)) || (orbit && !Number.isFinite(fixedPhase)) || (active && !travel)) requestPaint();
    else last = 0;
  }

  function activate(event: MouseEvent, to: PublicPath, intent: Intent) {
    if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    const currentTarget = event.currentTarget as Element | null;
    let src: { x: number; y: number; radius: number } | undefined;
    if (currentTarget) {
      const r = currentTarget.getBoundingClientRect();
      src = { x: r.left + r.width / 2, y: r.top + r.height / 2, radius: Math.min(r.width, r.height) / 2 };
    }
    choreoSource = src;
    displayPanel.hidePopover();
    const from = route();
    if (travel?.to === to || (!travel && from === to)) return;
    if (!travel && from === "/" && to !== "/") origin = intent === "satellite" && document.activeElement === links[to] ? to : undefined;
    if (motion() !== "off" && !paused() && tier() !== "static" && visible()) {
      const anchor = to === "/" ? travel?.anchor ?? from : to;
      const duration = to === '/' ? 750 : durationFor(to, intent, motion());
      const fromPose = spatial?.pose() ?? projector.pose();
      travel = { to, anchor, duration, time: 0, from: pose, ...(fromPose ? { fromPose } : {}), committed: false };
      last = 0;
      if (document.activeElement?.closest(".pub-satellites")) focusCompact();
      setSignature({ to, duration }); setStage(stageFor(to, 0));
      resize();
      requestPaint();
    } else { stop(to); commit(to); requestPaint(); }
  }

  // Zoom eksplorasi manual pada landing; tidak memaksa orbit melanjutkan.
  function zoomTo(next: number) {
    if (route() !== "/" || signature() || travel || tier() === "static") return;
    const clamped = clamp(next, 0.25, 4);
    if (clamped !== zoom()) { setZoom(clamped); requestPaint(); }
  }

  function pick(event: MouseEvent): PublicPath | undefined {
    const rect = field.getBoundingClientRect();
    const x = event.clientX - rect.left, y = event.clientY - rect.top;
    return spatial ? spatial.pick(x, y) : projector.pick(x, y);
  }

  createEffect(() => true, () => {
    const reducedChange = () => setReduced(media.matches);
    const visibilityChange = () => { last = 0; setVisible(!document.hidden); };
    const zoomKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey || route() !== '/' || signature() || (event.target as Element | null)?.closest('input, select, textarea, button, [contenteditable], [popover]')) return;
      if (!['+', '=', '-'].includes(event.key)) return;
      event.preventDefault();
      zoomTo(zoom() * (event.key === '-' ? 1 / 1.2 : 1.2));
    };
    window.addEventListener('keydown', zoomKey);
    const historyChange = () => { expected = undefined; stop(route()); requestPaint(); };
    const observer = new ResizeObserver(resize);
    observer.observe(field); resize();
    media.addEventListener("change", reducedChange);
    document.addEventListener("visibilitychange", visibilityChange);
    window.addEventListener("popstate", historyChange);
    void document.fonts.ready.then(() => { if (field.isConnected) resize(); });
    if (evidence) evidence.sample = (time) => { evidence.time = Number.isFinite(time) ? Math.max(0, time) : 0; requestPaint(); };
    return () => {
      observer.disconnect(); media.removeEventListener("change", reducedChange);
      document.removeEventListener("visibilitychange", visibilityChange);
      window.removeEventListener('keydown', zoomKey);
      window.removeEventListener("popstate", historyChange);
      if (evidence) delete evidence.sample;
    };
  });
  createEffect(() => prefs().renderer, configure);
  createEffect(() => [motion(), tier(), visible(), locked()] as const, ([mode, renderer, shown]) => {
    if (!shown) { cancelAnimationFrame(raf); raf = last = 0; return; }
    if (travel && (mode === "off" || mode === "static" || renderer === "static")) { const to = travel.to; stop(to); commit(to); }
    requestPaint();
  });
  createEffect(route, (to) => {
    displayPanel?.hidePopover();
    cancelAnimationFrame(choreoRAF); choreoRAF = 0;
    choreoCleanup?.(); choreoCleanup = undefined;
    if (expected !== to || travel?.to !== to) stop(to);
    expected = undefined;
    document.title = `${destinations.find((target) => target.path === to)?.label ?? "Penjadwalan akademik"} | ORBIT`;
    resize();
    const prev = previousRoute;
    previousRoute = to;
    if (!prev || prev === to) return;
    setHover(undefined); setFocus(undefined);
    window.scrollTo(0, 0);
    let anchor: HTMLElement | undefined;
    if (to === "/") {
      anchor = spatialNav() && origin && links[origin]?.isConnected ? links[origin] : undefined;
      origin = undefined;
      if (!anchor) { focusCompact(); return; }
    }
    (anchor ?? main.querySelector<HTMLElement>("h1"))?.focus({ preventScroll: true });
    const next = choreoSource;
    choreoSource = undefined;
    if (next && to !== "/") {
      // Source dikumpulkan di commit dalam KOORDINAT FIELD (relatif pub-field).
      // Konversi ke viewport (fixed) SEBELUM layout tujuan berubah, lalu panggil
      // choreograph dalam rAF yang dibatalkan saat retarget / unmount.
      choreoRAF = requestAnimationFrame(() => {
        choreoRAF = 0;
        const frect = field.getBoundingClientRect();
        const fixed = { x: next.x + frect.left, y: next.y + frect.top, radius: next.radius };
        choreoCleanup = choreograph(to, fixed);
      });
    }
  });
  createEffect(() => route(), (to) => {
    if (to !== "/ekosistem") return;
    requestAnimationFrame(() => startSync());
  });
  onCleanup(() => { cancelAnimationFrame(raf); cancelAnimationFrame(choreoRAF); raf = last = choreoRAF = 0; clearSync(); choreoCleanup?.(); spatial?.dispose(); });

  // Reload: re-apply persisted static freeze (reuse handleMotionChange pause
  // clock at the last-displayed phase, no zero reset) and validate the
  // last-displayed pose is finite; runs once per mount.
  let restored = false;
  createEffect(() => true, () => {
    if (restored) return;
    const m = motion();
    if (m === "static" && !staticEngaged && pausedAt === undefined) {
      pausedAt = performance.now();
      staticEngaged = true;
      setPaused(true);
    }
    if (!Number.isFinite(pose.dive) || !Number.isFinite(pose.planes) || !Number.isFinite(pose.cue)) {
      pose = rest(route());
      writePose();
    }
    restored = true;
  });

  // Compact fallback di luar panel: hanya target yang belum terpasang spasial
  // (tidak ada duplikat normal saat semua terpasang). Inisialisasi kosong pada
  // mount sehingga tidak berkedip sebelum placeLabels melengkapkan placedPaths.
  const missingTargets = createMemo(() => destinations.filter((d) => !placedPaths().includes(d.path)));
  const showCompactFallback = createMemo(() => route() === "/" && tier() !== "static" && placedPaths().length > 0 && missingTargets().length > 0);

  return (
    <div class="pub" data-golden={route() === "/" ? "orbit" : route() === about ? "about" : undefined} data-renderer={tier()} data-motion={motion()} data-visible={String(visible())}>
      <a class="pub-skip" href={`#${id}-main`} onClick={(event) => { event.preventDefault(); main.focus(); }}>Lewati ke konten</a>
      <button ref={menuButton} class="pub-mode-trigger" type="button" popovertarget={`${id}-mode`} aria-label="Preferensi gerak" title="Preferensi gerak"><Orbit width={23} height={23} aria-hidden="true" /></button>
      <div ref={displayPanel} class="pub-mode-panel" popover="auto" id={`${id}-mode`} onToggle={() => { requestPaint(); }}>
          <strong>Preferensi gerak</strong>
          <div class="pub-mode-motion">
            <select id={`${id}-motion`} value={motion()} disabled={reduced()} aria-label="Preferensi gerak" onChange={(event) => handleMotionChange(event.currentTarget.value as Motion)}>
              <option value="full">Penuh</option>
              <option value="compact">Ringkas</option>
              <option value="minimal">Minimal</option>
              <option value="off">Tanpa gerak</option>
              <option value="static">Statis</option>
            </select>
          </div>
          <Show when={reduced()}><p role="status">Gerak nonaktif mengikuti preferensi perangkat.</p></Show>
          <Show when={motion() === "static" && !reduced()}><p>Visual statis menghentikan seluruh gerak orbit di posisi terakhir.</p></Show>
      </div>
      <main ref={main} id={`${id}-main`} tabindex={-1}>
        <Show when={showCompactFallback()}>
          <nav id={`${id}-destinations`} class="pub-compact" tabindex={-1} aria-label="Navigasi utama" onFocusOut={() => requestPaint()}>
            {missingTargets().map((target) => <a href={target.path} onClick={(event) => activate(event, target.path, "compact")} aria-current={route() === target.path ? "page" : undefined}>
              <span aria-hidden="true">{target.number}</span>{target.label}
            </a>)}
          </nav>
        </Show>
        <div ref={golden} class="pub-golden" data-signature={signature()?.to} data-duration={signature()?.duration} data-stage={stage()}>
          <div ref={field} class="pub-field" aria-hidden="true" onPointerDown={(event) => {
            if (!event.isPrimary || event.button !== 0 || !canSteer()) return;
            dragPointer = event.pointerId;
            const rect = field.getBoundingClientRect();
            dragStart = [event.clientX - rect.left, event.clientY - rect.top];
            dragStartAim = aim;
            dragged = false;
            suppressClick = false;
            field.setPointerCapture(event.pointerId);
            requestPaint();
          }} onPointerMove={(event) => {
            if (route() !== "/" || travel || (dragPointer !== undefined && event.pointerId !== dragPointer)) return;
            const hit = !dragStart && event.pointerType === "mouse" ? pick(event) : undefined;
            field.classList.toggle("pub-field-pick", !!hit); setHover(hit);
            const rect = field.getBoundingClientRect();
            if (dragStart) {
              const dx = (event.clientX - rect.left - dragStart[0]) / width;
              const dy = (event.clientY - rect.top - dragStart[1]) / height;
              if (!dragged && Math.hypot(dx * width, dy * height) > DRAG_THRESHOLD) dragged = true;
              if (!dragged) return;
              aim = [clamp(dragStartAim[0] + dx * 1.6, -DRAG_LIMIT[0], DRAG_LIMIT[0]), clamp(dragStartAim[1] + dy * 1.2, -DRAG_LIMIT[1], DRAG_LIMIT[1])];
              requestPaint();
              return;
            }
            requestPaint();
          }} onPointerUp={(event) => {
            if (event.pointerId !== dragPointer) return;
            if (dragStart && dragged) suppressClick = true;
            dragStart = null;
            dragPointer = undefined;
            try { field.releasePointerCapture(event.pointerId); } catch { /* pointer may already be released. */ }
            requestPaint();
          }} onPointerCancel={() => { dragStart = null; dragPointer = undefined; suppressClick = true; }}
          onPointerLeave={() => { setHover(undefined); requestPaint(); }} onWheel={(event) => {
            if (event.ctrlKey || event.metaKey) return;
            if (route() !== "/" || signature() || travel || tier() === "static") return;
            event.preventDefault();
            zoomTo(zoom() * Math.exp(-event.deltaY * 0.002));
          }} onClick={(event) => {
            if (suppressClick) { suppressClick = false; return; }
            const hit = route() === "/" ? pick(event) : undefined;
            if (hit) activate(event, hit, "satellite");
          }}>
            <canvas ref={sky} class="pub-sky-canvas" aria-hidden="true" />
            <Starfield />
            <canvas ref={canvas} class="pub-space-canvas" hidden={tier() !== "3d" && tier() !== "simple"} />
            <canvas ref={flat} class="pub-space-canvas" hidden={tier() === "3d" || tier() === "simple"} />
          </div>
          <Show when={route() === "/"}>
            <section class="pub-landing" aria-label="Peta orbit">
              <svg class="pub-leaders" visibility={spatialNav() ? "visible" : "hidden"} aria-hidden="true">
                {destinations.map(({ path, number }) => <path ref={(node) => { traces[path] = node; }} data-satellite={number} data-locked={locked() === path || signature()?.to === path ? "true" : undefined} />)}
                <circle ref={ring} class="pub-pick-ring" visibility="hidden" />
              </svg>
              <nav class="pub-satellites" inert={!spatialNav()} style={{ visibility: spatialNav() ? "visible" : "hidden" }} aria-label="Jelajahi empat satelit">
                {destinations.map((target) => <a ref={(link) => { links[target.path] = link; }} class="pub-satellite" href={target.path} data-satellite={target.number}
                  data-locked={locked() === target.path || signature()?.to === target.path ? "true" : undefined}
                  onPointerEnter={(event) => { if (event.pointerType !== "touch") setHover(target.path); }} onPointerLeave={() => setHover(undefined)}
                  onFocus={() => setFocus(target.path)} onBlur={() => setFocus(undefined)} onClick={(event) => activate(event, target.path, "satellite")}>
                  <span class="pub-satellite-symbol"><SatelliteMark number={target.number} /></span>
                  <span><small aria-hidden="true">{target.number} / {target.cue}</small><strong>{target.label}</strong></span>
                </a>)}
              </nav>
            </section>
          </Show>
          <Show when={current()} keyed>{(target) => <PublicContent target={target} activate={activate} chooser={() => props.children} />}</Show>
          <div class="pub-atmosphere" aria-hidden="true"><i /><i /><i /></div>
        </div>
      </main>
    </div>
  );
}
