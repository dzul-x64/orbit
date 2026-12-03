import { createEffect, createMemo, createSignal, onCleanup, Show } from "solid-js";
import type { JSX } from "@solidjs/web";
import { Orbit } from "@lucide/solid";
import { SatelliteMark, Starfield } from "./OrbitalScene";
import { destinations, type Motion, type PublicPath } from "./orbit";
import { detectDeviceTier, type RendererPreference, type Tier } from "./device-tier";
import { derivePublicNavState, rendererStatusSummary, type FallbackReason } from "./nav-state";
import {
  type AmbienceLayer,
  type AmbiencePrefs,
  createSpaceAmbience,
  defaultAmbiencePrefs,
} from "./space-audio";
import { createFlatProjector, type EvaluatedPose, type SceneFrame, type SceneNode } from "./spatial";
import type { createSpatial } from "./spatial-webgl";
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
import { cx } from "../../styled-system/css";
import { MEDIA_QUERIES } from "../styles/breakpoints";
import { clearCssVar, cssVars, deg, percent, px, scalar, setCssVar } from "../styles/runtime-bridge";
import {
  pubAtmosphere,
  pubAudioSvg,
  pubAudioTrigger,
  pubCompact,
  pubField,
  pubFieldPick,
  pubGolden,
  pubInline,
  pubLanding,
  pubLeaders,
  pubModeAudio,
  pubModeCheckRow,
  pubModeLayers,
  pubModeMotion,
  pubModeNote,
  pubModePanel,
  pubModeRetry,
  pubModeSlider,
  pubModeSublabel,
  pubModeTrigger,
  pubNotFound,
  pubOrbitSpin,
  pubPickRing,
  pubRoot,
  pubRouteLinks,
  pubSatellite,
  pubSatellites,
  pubSatelliteSymbol,
  pubSkip,
  pubSkyCanvas,
  pubSpaceCanvas,
  pubSrOnly,
  pubSyncDot,
  pubSyncLayer,
} from "../styles/public.styles";

type Evidence = { phase?: number; time?: number; frame?: SceneFrame; nodes?: readonly SceneNode[]; sample?: (time: number) => void };
declare global { interface Window { __orbitEvidence?: Evidence } }
const preferenceKey = "orbit.public.presentation.v1";
const about = "/tentang-sistem";
type Travel = { to: PublicPath; anchor: PublicPath; duration: number; time: number; from: Pose; fromPose?: EvaluatedPose; committed: boolean };
let serial = 0;

const AMBIENCE_LAYER_LABELS: readonly { key: AmbienceLayer; label: string }[] = [
  { key: "space", label: "Ruang angkasa" },
  { key: "planet", label: "Planet inti" },
  { key: "orbit", label: "Orbit" },
  { key: "satellite", label: "Satelit" },
  { key: "celestial", label: "Benda langit" },
];

// Geometri path cubic Bezier untuk morphing halus VolumeX (t=0) <-> Volume2 (t=1).
const WAVE1_X = [16, 9, 18, 11, 20, 13, 22, 15] as const;
const WAVE1_ON = [16, 9, 17.6, 10.7, 17.6, 13.3, 16, 15] as const;
const WAVE2_X = [22, 9, 20, 11, 18, 13, 16, 15] as const;
const WAVE2_ON = [19.364, 5.636, 22.88, 9.15, 22.88, 14.85, 19.364, 18.364] as const;

function lerpCubic(a: readonly number[], b: readonly number[], t: number): string {
  const n = (i: number) => (a[i]! + (b[i]! - a[i]!) * t).toFixed(2);
  return `M${n(0)} ${n(1)}C${n(2)} ${n(3)} ${n(4)} ${n(5)} ${n(6)} ${n(7)}`;
}

function AudioMorphIcon(props: { active: boolean; instant: boolean }): JSX.Element {
  const [morph, setMorph] = createSignal(props.active ? 1 : 0);
  let raf = 0;

  createEffect(() => [props.active, props.instant] as const, ([active, instant]) => {
    const target = active ? 1 : 0;
    cancelAnimationFrame(raf);
    raf = 0;
    if (instant || typeof requestAnimationFrame === "undefined") {
      setMorph(target);
      return;
    }
    const startVal = morph();
    if (startVal === target) return;
    const t0 = performance.now();
    const DUR = 280;
    const step = (now: number) => {
      const k = Math.min(1, (now - t0) / DUR);
      const ease = 1 - (1 - k) ** 3;
      setMorph(startVal + (target - startVal) * ease);
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
  });

  onCleanup(() => cancelAnimationFrame(raf));

  return (
    <svg
      class={pubAudioSvg}
      data-audio-svg=""
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
    >
      <path d="M11 4.702a.705.705 0 0 0-1.203-.498L6.413 7.587A1.4 1.4 0 0 1 5.416 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.416a1.4 1.4 0 0 1 .997.413l3.383 3.384A.705.705 0 0 0 11 19.298z" />
      <path d={lerpCubic(WAVE1_X, WAVE1_ON, morph())} />
      <path d={lerpCubic(WAVE2_X, WAVE2_ON, morph())} />
    </svg>
  );
}

type StoredPreferences = {
  rendererPref: RendererPreference;
  renderer: Tier;
  motion: Motion;
  audio: AmbiencePrefs;
};

function sanitizeAudioPrefs(raw: unknown): AmbiencePrefs {
  const base = defaultAmbiencePrefs();
  if (!raw || typeof raw !== "object") return { ...base, enabled: false };
  const obj = raw as Partial<AmbiencePrefs> & { layers?: Partial<Record<AmbienceLayer, unknown>> };
  const layers = { ...base.layers };
  if (obj.layers && typeof obj.layers === "object") {
    for (const { key } of AMBIENCE_LAYER_LABELS) {
      if (typeof obj.layers[key] === "boolean") layers[key] = obj.layers[key] as boolean;
    }
  }
  const volume = typeof obj.volume === "number" && Number.isFinite(obj.volume)
    ? Math.max(0, Math.min(1, obj.volume))
    : base.volume;
  return {
    enabled: typeof obj.enabled === "boolean" ? obj.enabled : false,
    volume,
    layers,
  };
}

function readPreferences(): StoredPreferences {
  try {
    const parsed = JSON.parse(localStorage.getItem(preferenceKey) ?? "{}") as {
      renderer?: unknown;
      motion?: unknown;
      audio?: unknown;
    };
    const explicit = parsed.renderer === "3d" || parsed.renderer === "simple" || parsed.renderer === "2d" || parsed.renderer === "static"
      ? parsed.renderer
      : undefined;
    const rendererPref: RendererPreference = explicit ?? "auto";
    const renderer: Tier = explicit ?? detectDeviceTier();
    const motion: Motion = parsed.motion === "compact" || parsed.motion === "minimal" || parsed.motion === "off" || parsed.motion === "static"
      ? parsed.motion
      : "full";
    return {
      rendererPref,
      renderer,
      motion,
      audio: sanitizeAudioPrefs(parsed.audio),
    };
  } catch {
    return {
      rendererPref: "auto",
      renderer: detectDeviceTier(),
      motion: "full",
      audio: { ...defaultAmbiencePrefs(), enabled: false },
    };
  }
}

export default function PublicExperience(props: { path: string; navigate: (path: string) => void; children?: JSX.Element }): JSX.Element {
  const id = `orbit-public-${++serial}`;
  const evidence = import.meta.env.MODE === "evidence" ? (window.__orbitEvidence ??= {}) : undefined;
  const media = window.matchMedia(MEDIA_QUERIES.reducedMotion);
  const [prefs, setPrefs] = createSignal(readPreferences());
  const [reduced, setReduced] = createSignal(media.matches);
  const [visible, setVisible] = createSignal(!document.hidden);
  const [tier, setTier] = createSignal<Tier>("static");
  const [fallbackReason, setFallbackReason] = createSignal<FallbackReason | undefined>(undefined);
  const requestedTier = () => prefs().renderer;
  const [zoom, setZoom] = createSignal(1);
  const [focus, setFocus] = createSignal<PublicPath>();
  const [hover, setHover] = createSignal<PublicPath>();
  const [signature, setSignature] = createSignal<Pick<Travel, "to" | "anchor" | "duration">>();
  const [stage, setStage] = createSignal<string>();
  const [stageLayer, setStageLayer] = createSignal<1 | 2 | 3 | 4 | undefined>();
  const [, setFeasible] = createSignal(false);
  const [placedPaths, setPlacedPaths] = createSignal<PublicPath[]>([]);
  const [paused, setPaused] = createSignal(false);
  const [orbitDeg, setOrbitDeg] = createSignal(0);
  const [panelOpen, setPanelOpen] = createSignal(false);
  const current = createMemo(() => destinations.find((target) => target.path === props.path));
  const isHome = () => props.path === "/";
  const isUnknown = () => !isHome() && !current();
  const route = (): PublicPath => current()?.path ?? "/";
  const motion = () => reduced() ? "off" : prefs().motion;
  // Label satelit adalah representasi tunggal setiap tujuan; tidak ada daftar
  // tujuan sekunder yang selalu terlihat. Fallback navigasi muncul otomatis
  // saat label terhalang planet/layar, belum ada label spatial, atau saat gerak nonaktif (off).
  const navState = createMemo(() => derivePublicNavState({
    route: isHome() ? "/" : route(),
    motion: motion(),
    placedPaths: placedPaths(),
    traveling: Boolean(signature()),
  }));
  const spatialNav = () => isHome() && navState().spatialNav;
  const canSteer = () => isHome() && motion() === "full" && tier() !== "static" && !paused() && !signature();
  const locked = () => focus() ?? hover();
  const links: Partial<Record<PublicPath, HTMLAnchorElement>> = {};
  const traces: Partial<Record<PublicPath, SVGPathElement>> = {};
  const sizes = new Map<PublicPath, readonly [number, number]>();
  let syncLayer: HTMLElement | undefined;
  const syncAnims = new Map<PublicPath, Animation>();
  let journeyToken = 0;
  let syncRaf = 0;
  const [syncPending, setSyncPending] = createSignal<{ token: number; pairs: { path: PublicPath; from: [number, number]; radius: number }[] }>();
  let main!: HTMLElement, golden!: HTMLDivElement, field!: HTMLDivElement, leadersSvg!: SVGSVGElement;
  let compactNav: HTMLElement | undefined;
  let satellitesNav: HTMLElement | undefined;
  let canvas!: HTMLCanvasElement, flat!: HTMLCanvasElement, ring!: SVGCircleElement, sky!: HTMLCanvasElement;
  let skyCtx: CanvasRenderingContext2D | null = null;
  // WebGL context attributes are immutable per canvas; track which tier's
  // attributes the canvas currently holds so a simple<->3d switch gets a
  // truthful context (fresh canvas/context when they differ).
  let contextTier: Tier | undefined;
  let canvasLost = false;
  let menuButton!: HTMLButtonElement, audioButton!: HTMLButtonElement, displayPanel!: HTMLDivElement;
  let spatial: ReturnType<typeof createSpatial> | undefined;
  let configureToken = 0;
  let disposed = false;
  let loadedWebGLModule: typeof import("./spatial-webgl") | undefined;
  let resizeRaf = 0;
  let geometryDirty = true;
  let cachedGeometry: { ox: number; oy: number; uiExclusions: Exclusion[]; flatDpr: number } = { ox: 0, oy: 0, uiExclusions: [], flatDpr: 0 };
  let lastLayoutSolvedAt = -Infinity;
  let lastLayoutSelected: PublicPath | undefined;
  let lastLayoutMotion: Motion | undefined;
  let lastSolvedNodes: { path: PublicPath; x: number; y: number; visible: boolean }[] = [];
  const writtenLabelX = new Map<PublicPath, string>();
  const writtenLabelY = new Map<PublicPath, string>();
  const writtenTraceD = new Map<PublicPath, string>();
  let wasTravelActive = false;
  let lastDestPaintAt = 0;
  let forcePaint = false;
  const projector = createFlatProjector();
  const ambience = createSpaceAmbience(prefs().audio);
  let fallback: CanvasRenderingContext2D | null = null;
  let width = 0, height = 0, raf = 0, last = 0, phase = 0;
  let orbitPhase = 0;
  let pausedAt: number | undefined;
  let hiddenAt: number | undefined;
  let staticEngaged = false;
  let poor = 0, measured = 0, poorWindows = 0;
  let aim: [number, number] = [0, 0], look: [number, number] = [0, 0];
  let nodes: SceneNode[] = [];
  let prevPlacements: Placement[] = [];
  // Bounded single-pointer drag state (PUB-09).
  let drag: { pointerId: number; startX: number; startY: number; startAim: [number, number]; moved: boolean } | null = null;
  let suppressClickPointerId: number | undefined;
  let pointerPos: { x: number; y: number } | undefined;
  // Bounded exploration limits (yaw/pitch in aim units).
  const DRAG_LIMIT: [number, number] = [0.32, 0.24];
  const DRAG_THRESHOLD = 4;
  let pose = rest(route()), travel: Travel | undefined, expected: PublicPath | undefined;
  let previousRoute: PublicPath | undefined, origin: PublicPath | undefined, pendingReturnOrigin: PublicPath | undefined;
  let feasibleSince = -Infinity;
  const focusLandingFallback = (path?: PublicPath) => {
    const nav = compactNav;
    if (nav && nav.isConnected && !nav.hidden && !nav.inert) {
      const link = path
        ? [...nav.querySelectorAll("a")].find((a) => a.getAttribute("href") === path)
        : nav.querySelector("a");
      if (link && !link.closest("[inert],[hidden]")) {
        link.focus({ preventScroll: true });
        return;
      }
    }
    const heading = main?.querySelector<HTMLElement>("h1");
    if (heading && heading.isConnected) {
      heading.focus({ preventScroll: true });
      return;
    }
    main?.focus({ preventScroll: true });
  };
  const restoreLandingFocus = () => {
    if (route() !== "/" || signature()) return;
    const active = document.activeElement;
    const withinMain = !active || active === document.body || active === document.documentElement || active === main || main?.contains(active);
    if (!withinMain) {
      pendingReturnOrigin = undefined;
      return;
    }
    const targetPath = pendingReturnOrigin;
    pendingReturnOrigin = undefined;
    if (targetPath && spatialNav()) {
      const link = links[targetPath];
      if (link && link.isConnected && !link.inert && link.style.visibility !== "hidden") {
        link.focus({ preventScroll: true });
        return;
      }
    }
    focusLandingFallback(targetPath);
  };
  const focusCompact = (path?: PublicPath) => queueMicrotask(() => { focusLandingFallback(path); });

  function savePreference(change: Partial<StoredPreferences>) {
    const next = { ...prefs(), ...change };
    setPrefs(next);
    try {
      localStorage.setItem(preferenceKey, JSON.stringify({
        renderer: next.rendererPref,
        motion: next.motion,
        audio: next.audio,
      }));
    } catch { /* Storage can be denied. */ }
  }

  function handleRendererChange(choice: RendererPreference) {
    const resolved: Tier = choice === "auto" ? detectDeviceTier() : choice;
    savePreference({ rendererPref: choice, renderer: resolved });
  }

  function updateAudio(change: Partial<AmbiencePrefs>) {
    const prev = prefs().audio;
    const next: AmbiencePrefs = {
      enabled: change.enabled ?? prev.enabled,
      volume: change.volume ?? prev.volume,
      layers: change.layers ?? prev.layers,
    };
    savePreference({ audio: next });
    ambience.setPrefs(next);
    if (next.enabled) ambience.unlock();
  }

  function toggleAudio() {
    updateAudio({ enabled: !prefs().audio.enabled });
  }

  function toggleAudioLayer(layer: AmbienceLayer, active: boolean) {
    const prev = prefs().audio;
    updateAudio({ layers: { ...prev.layers, [layer]: active } });
  }

  function panForPath(path: PublicPath): number {
    if (!width) return 0;
    const hit = nodes.find((n) => n.path === path);
    return hit ? (hit.x / width) * 2 - 1 : 0;
  }

  // Statis (baik dari preferensi gerak maupun kualitas visual) mengunci jam orbit
  // tepat pada fase terakhir tanpa me-reset ke 0, lalu melanjutkan mulus saat dibuka.
  function syncStaticClock(freeze: boolean, now = performance.now()) {
    if (freeze) {
      if (pausedAt === undefined) {
        pausedAt = now;
        staticEngaged = true;
      }
      setPaused(true);
    } else if (staticEngaged) {
      pausedAt = undefined;
      staticEngaged = false;
      setPaused(false);
    }
  }

  function handleMotionChange(next: Motion) {
    savePreference({ motion: next });
    syncStaticClock(next === "static" || tier() === "static");
  }

  function requestPaint() {
    if (!raf && visible()) raf = requestAnimationFrame(paint);
  }

  function resize() {
    const rect = field.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const nextW = rect.width;
    const nextH = rect.height;
    const scale = Math.min(devicePixelRatio || 1, 1.5);
    const nextFlatW = Math.round(nextW * scale);
    const nextFlatH = Math.round(nextH * scale);
    const nextSkyW = Math.round(nextW);
    const nextSkyH = Math.round(nextH);
    const sizeChanged = nextW !== width || nextH !== height;
    const flatChanged = flat.width !== nextFlatW || flat.height !== nextFlatH;
    const skyChanged = sky.width !== nextSkyW || sky.height !== nextSkyH;
    if (sizeChanged || flatChanged || skyChanged) {
      if (Math.abs(nextW - width) > 24 || Math.abs(nextH - height) > 24) {
        cancelSyncPending();
      }
      width = nextW; height = nextH;
      if (sizeChanged) {
        spatial?.resize(width, height);
        projector.resize(width, height);
      } else if (cachedGeometry.flatDpr !== scale) {
        spatial?.resize(width, height);
      }
      cachedGeometry.flatDpr = scale;
      if (flatChanged) { flat.width = nextFlatW; flat.height = nextFlatH; }
      if (skyChanged) {
        sky.width = nextSkyW; sky.height = nextSkyH;
        try { skyCtx = sky.getContext("2d"); } catch { skyCtx = null; }
      }
      sizes.clear();
      geometryDirty = true;
    }
    forcePaint = true;
    requestPaint();
  }

  function scheduleResize() {
    if (resizeRaf || disposed) return;
    resizeRaf = requestAnimationFrame(() => {
      resizeRaf = 0;
      if (!disposed) resize();
    });
  }

  function useFallback(next: "2d" | "static", reason?: FallbackReason) {
    spatial?.dispose(); spatial = undefined;
    canvas.hidden = true;
    try { fallback ??= flat.getContext("2d"); } catch { fallback = null; }
    field.toggleAttribute("data-unpainted", !fallback);
    const effective: Tier = !fallback ? "static" : next;
    setFallbackReason(!fallback ? (reason ?? "canvas_unavailable") : reason);
    setTier(effective);
    syncStaticClock(motion() === "static" || effective === "static");
    requestPaint();
  }

  // WebGL context attributes (esp. antialias) are immutable per canvas, so a
  // simple<->3d switch cannot change quality on the same canvas. When the
  // requested tier's attributes differ (or the context was lost), swap the
  // canvas element for a fresh one, keeping Solid DOM ownership of the tree.
  function refreshCanvas(requested: Tier, forceFresh = false) {
    if (forceFresh || canvasLost || (contextTier !== undefined && contextTier !== requested)) {
      const fresh = document.createElement("canvas");
      fresh.className = canvas.className;
      fresh.hidden = canvas.hidden;
      canvas.parentElement?.replaceChild(fresh, canvas);
      canvas = fresh;
      canvasLost = false;
      contextTier = undefined;
    }
  }

  function configure(requested: Tier, forceFresh = false, explicitReason?: FallbackReason) {
    const token = ++configureToken;
    poor = measured = poorWindows = 0;
    syncStaticClock(requested === "static" || motion() === "static");
    if (requested === "2d" || requested === "static") { useFallback(requested, explicitReason); return; }

    const mountSpatial = (mod: typeof import("./spatial-webgl")) => {
      if (disposed || token !== configureToken) return;
      try {
        spatial?.dispose(); spatial = undefined;
        refreshCanvas(requested, forceFresh);
        spatial = mod.createSpatial(canvas, requested, () => {
          canvasLost = true; contextTier = undefined;
          useFallback("2d", "context_lost");
        });
        contextTier = requested;
        setFallbackReason(explicitReason);
        spatial.resize(width, height);
        canvas.hidden = false;
        field.removeAttribute("data-unpainted"); setTier(requested); requestPaint();
      } catch { useFallback("2d", "webgl_unavailable"); }
    };

    if (loadedWebGLModule) {
      mountSpatial(loadedWebGLModule);
      return;
    }

    // Keep 2D fallback ready immediately while dynamic WebGL bundle loads asynchronously (OPT-05).
    try { fallback ??= flat.getContext("2d"); } catch { fallback = null; }
    field.toggleAttribute("data-unpainted", !fallback);
    canvas.hidden = true;
    requestPaint();

    void import("./spatial-webgl").then((mod) => {
      loadedWebGLModule = mod;
      mountSpatial(mod);
    }).catch(() => {
      if (!disposed && token === configureToken) useFallback("2d", "webgl_unavailable");
    });
  }

  function measure(delta: number, drawMs: number) {
    // Only auto-adjust visual tier when set to "auto"; never override an explicit lock.
    if (prefs().rendererPref !== "auto") {
      poor = measured = poorWindows = 0;
      return;
    }
    // Two consecutive two-second windows below ~30fps; never count idle time.
    measured += delta;
    if (delta > 34 || drawMs > 27) poor += delta;
    if (measured < 2000) return;
    poorWindows = poor > measured * .65 ? poorWindows + 1 : 0;
    poor = measured = 0;
    if (poorWindows === 2) { configure(tier() === "3d" ? "simple" : tier() === "simple" ? "2d" : "static", false, "auto_downgrade"); }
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

  function exclusionRectWithField(el: HTMLElement | undefined, fieldRect: DOMRect): Exclusion | undefined {
    if (!el) return undefined;
    const r = el.getBoundingClientRect();
    if (r.width <= 0 || r.height <= 0) return undefined;
    return { kind: "rect", x: r.left - fieldRect.left, y: r.top - fieldRect.top, w: r.width, h: r.height };
  }

  // Batched geometry snapshot: single read before any DOM writes (OPT-03).
  function getLayoutGeometry(): { ox: number; oy: number; uiExclusions: Exclusion[] } {
    if (!field) return cachedGeometry;
    const popoverOpen = displayPanel?.matches(":popover-open") ?? false;
    if (geometryDirty || popoverOpen) {
      const f = field.getBoundingClientRect();
      const l = leadersSvg?.getBoundingClientRect();
      const uiExclusions: Exclusion[] = [
        exclusionRectWithField(menuButton, f),
        exclusionRectWithField(audioButton, f),
        showCompactFallback() ? exclusionRectWithField(compactNav, f) : undefined,
        popoverOpen ? exclusionRectWithField(displayPanel, f) : undefined,
      ].filter((e): e is Exclusion => Boolean(e));
      cachedGeometry = {
        ox: l ? f.left - l.left : 0,
        oy: l ? f.top - l.top : 0,
        uiExclusions,
        flatDpr: cachedGeometry.flatDpr,
      };
      geometryDirty = false;
    }
    return cachedGeometry;
  }

  function updatePickRing(selected: PublicPath | undefined, ox: number, oy: number) {
    if (!ring) return;
    if (route() !== "/" || motion() === "off" || (travel && travel.to === "/")) {
      if (ring.getAttribute("visibility") !== "hidden") ring.setAttribute("visibility", "hidden");
      return;
    }
    const anchor = selected ? nodes.find((node) => node.path === selected && node.visible) : undefined;
    const nextVis = anchor ? "visible" : "hidden";
    if (ring.getAttribute("visibility") !== nextVis) ring.setAttribute("visibility", nextVis);
    if (anchor) {
      const ringRadius = Math.max(14, anchor.radius + Math.max(8, anchor.radius * 0.14));
      const nextCx = (anchor.x + ox).toFixed(2);
      const nextCy = (anchor.y + oy).toFixed(2);
      const nextR = ringRadius.toFixed(2);
      if (ring.getAttribute("cx") !== nextCx) ring.setAttribute("cx", nextCx);
      if (ring.getAttribute("cy") !== nextCy) ring.setAttribute("cy", nextCy);
      if (ring.getAttribute("r") !== nextR) ring.setAttribute("r", nextR);
    }
  }

  function nodesShiftedUnder(threshold: number): boolean {
    if (lastSolvedNodes.length !== nodes.length) return false;
    for (let i = 0; i < nodes.length; i++) {
      const a = nodes[i]!;
      const b = lastSolvedNodes[i]!;
      if (a.path !== b.path || a.visible !== b.visible) return false;
      if (a.visible && (Math.abs(a.x - b.x) >= threshold || Math.abs(a.y - b.y) >= threshold)) return false;
    }
    return true;
  }

  function placeLabels(selected: PublicPath | undefined, ox: number, oy: number, uiExclusions: Exclusion[]) {
    if (route() !== "/") return;
    if (signature()) return;
    const now = performance.now();
    const deterministic = Number.isFinite(evidence?.phase) || Number.isFinite(evidence?.time);
    const currentMotion = motion();
    const shouldSkipSolve = !deterministic
      && !geometryDirty
      && selected === lastLayoutSelected
      && currentMotion === lastLayoutMotion
      && prevPlacements.length > 0
      && now - lastLayoutSolvedAt < 48
      && nodesShiftedUnder(0.75);

    if (shouldSkipSolve) return;

    const exclusions: Exclusion[] = [...uiExclusions];
    const core = spatial?.core() ?? projector.core();
    if (core) exclusions.push({ kind: "circle", cx: core.x, cy: core.y, r: core.radius + 8 });
    const result = layoutAnchors({
      anchors: nodes,
      measure: measureLink,
      viewport: { w: width, h: height },
      exclusions,
      selected,
      previous: prevPlacements,
      maxAnchorDistance: Math.min(265, Math.max(190, width * .38)),
    });
    lastLayoutSolvedAt = now;
    lastLayoutSelected = selected;
    lastLayoutMotion = currentMotion;
    lastSolvedNodes = nodes.map((n) => ({ path: n.path, x: n.x, y: n.y, visible: n.visible }));
    // Maximal locally valid subset: placed labels stay spatial, unresolved IDs
    // remain reachable via the compact nav links. prevPlacements keeps the
    // subset for handoff stability; no focus is moved here (no focus loss).
    prevPlacements = result.placements;
    const paths = result.placements.map((p) => p.path) as PublicPath[];
    setPlacedPaths((previous) => previous.length === paths.length && paths.every((path, i) => path === previous[i]) ? previous : paths);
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
    // menyetel inert pada elemen yang difokuskan memicu blur segera (PUB-03).
    const preActive = document.activeElement as HTMLElement | null;
    const preSpatialHref = (preActive?.closest(".pub-satellites")?.querySelector(":focus") as HTMLAnchorElement | null ?? (preActive?.closest(".pub-satellites") ? preActive : null))?.getAttribute("href") as PublicPath | null ?? undefined;
    const preCompactHref = (preActive?.closest(".pub-compact") ? preActive : null)?.getAttribute("href") as PublicPath | null ?? undefined;
    const byPath = new Map(result.placements.map((p) => [p.path, p]));
    const showSatellites = isHome() && result.placements.length > 0 && motion() !== "off";
    if (satellitesNav) {
      if (satellitesNav.inert !== !showSatellites) satellitesNav.inert = !showSatellites;
      const nextNavVis = showSatellites ? "visible" : "hidden";
      if (satellitesNav.style.visibility !== nextNavVis) satellitesNav.style.visibility = nextNavVis;
    }
    for (const { path } of destinations) {
      const link = links[path];
      if (!link) continue;
      const node = nodes.find((n) => n.path === path);
      const p = byPath.get(path);
      if (p && node && motion() !== "off") {
        if (link.inert) link.inert = false;
        if (link.style.visibility !== "") link.style.visibility = "";
        const lx = p.x + ox;
        const ly = p.y + oy;
        const nx = node.x + ox;
        const ny = node.y + oy;
        const xVal = px(Number(lx.toFixed(1)));
        const yVal = px(Number(ly.toFixed(1)));
        if (writtenLabelX.get(path) !== xVal) {
          writtenLabelX.set(path, xVal);
          setCssVar(link, "--orbit-label-x", xVal);
        }
        if (writtenLabelY.get(path) !== yVal) {
          writtenLabelY.set(path, yVal);
          setCssVar(link, "--orbit-label-y", yVal);
        }
        const endX = clamp(nx, lx, lx + p.w);
        const endY = clamp(ny, ly, ly + p.h);
        const dVal = `M${nx.toFixed(1)} ${ny.toFixed(1)}L${endX.toFixed(1)} ${endY.toFixed(1)}`;
        if (writtenTraceD.get(path) !== dVal) {
          writtenTraceD.set(path, dVal);
          traces[path]?.setAttribute("d", dVal);
        }
      } else {
        if (preSpatialHref === path) {
          const nav = compactNav;
          const compactLink = nav?.querySelector<HTMLAnchorElement>(`a[href="${path}"]`);
          if (compactLink && nav && !nav.hidden) {
            compactLink.hidden = false;
            compactLink.focus({ preventScroll: true });
          } else {
            queueMicrotask(() => focusLandingFallback(path));
          }
        }
        if (!link.inert) link.inert = true;
        if (link.style.visibility !== "hidden") link.style.visibility = "hidden";
        if (writtenLabelX.has(path)) {
          writtenLabelX.delete(path);
          clearCssVar(link, "--orbit-label-x");
        }
        if (writtenLabelY.has(path)) {
          writtenLabelY.delete(path);
          clearCssVar(link, "--orbit-label-y");
        }
        if (writtenTraceD.get(path) !== "") {
          writtenTraceD.set(path, "");
          traces[path]?.setAttribute("d", "");
        }
      }
    }
    if (preCompactHref && showSatellites && byPath.has(preCompactHref) && result.placements.length === destinations.length) {
      const targetSpatial = links[preCompactHref];
      if (targetSpatial && targetSpatial.isConnected && !targetSpatial.inert) {
        targetSpatial.focus({ preventScroll: true });
      }
    }
    if (pendingReturnOrigin && isHome() && !signature()) {
      queueMicrotask(restoreLandingFocus);
    }
  }

  function writePose() {
    setCssVar(golden, "--orbit-dive", scalar(pose.dive));
    setCssVar(golden, "--orbit-planes", scalar(pose.planes));
    setCssVar(golden, "--orbit-cue", scalar(pose.cue));
  }

  function stop(path: PublicPath) {
    travel = undefined; pose = rest(path);
    setSignature(undefined); setStage(undefined); writePose();
    if (path === "/") {
      queueMicrotask(restoreLandingFocus);
    }
  }

  function clearSync() {
    for (const anim of syncAnims.values()) anim.cancel();
    syncAnims.clear();
    if (syncLayer) syncLayer.innerHTML = "";
  }

  function cancelSyncPending() {
    if (syncRaf) { cancelAnimationFrame(syncRaf); syncRaf = 0; }
    setSyncPending(undefined);
    clearSync();
  }

  function captureSyncPending(token: number) {
    const byPath = new Map(nodes.map((node) => [node.path, node]));
    const pairs: { path: PublicPath; from: [number, number]; radius: number }[] = [];
    for (const d of destinations.slice(0, 4)) {
      const node = byPath.get(d.path);
      if (node) pairs.push({ path: d.path, from: [node.x, node.y] as [number, number], radius: node.radius });
    }
    setSyncPending(pairs.length === 4 ? { token, pairs } : undefined);
  }

  function startSync() {
    syncRaf = 0;
    const pending = syncPending();
    setSyncPending(undefined);
    if (
      !pending ||
      pending.token !== journeyToken ||
      route() !== "/ekosistem" ||
      motion() === "off" ||
      reduced() ||
      tier() === "static" ||
      !visible()
    ) {
      clearSync();
      return;
    }
    const root = golden;
    if (!root) return;
    clearSync();
    let layer = syncLayer;
    if (!layer) {
      layer = document.createElement("div");
      layer.className = cx("pub-sync-layer", pubSyncLayer);
      root.appendChild(layer);
      syncLayer = layer;
    }
    const frect = field.getBoundingClientRect();
    const grect = root.getBoundingClientRect();
    for (const { path, from, radius } of pending.pairs) {
      const anchor = document.getElementById(endpointAnchorId[path as keyof typeof endpointAnchorId]);
      if (!anchor) continue;
      const r = anchor.getBoundingClientRect();
      // Subtle luminous orbital node aligned accurately from field coords to golden coords.
      const size = Math.max(10, Math.min(22, Math.round(radius * 0.85)));
      const half = size / 2;
      const sx = from[0] + (frect.left - grect.left) - half;
      const sy = from[1] + (frect.top - grect.top) - half;
      const tx = r.left - grect.left + r.width / 2 - half;
      const ty = r.top - grect.top + r.height / 2 - half;
      const dot = document.createElement("div");
      dot.className = cx("pub-sync-dot", pubSyncDot);
      dot.setAttribute("aria-hidden", "true");
      dot.dataset.satellite = destinations.find((d) => d.path === path)!.number;
      setCssVar(dot, "--orbit-sync-size", px(size));
      setCssVar(dot, "--orbit-sync-x", px(sx));
      setCssVar(dot, "--orbit-sync-y", px(sy));
      layer.appendChild(dot);
      const anim = dot.animate([
        { left: sx + "px", top: sy + "px", opacity: 0.2 },
        { left: sx + "px", top: sy + "px", opacity: 0.85, offset: 0.18 },
        { left: tx + "px", top: ty + "px", opacity: 0.85, offset: 0.82 },
        { left: tx + "px", top: ty + "px", opacity: 0 },
      ], {
        duration: 620,
        fill: "both",
        easing: "cubic-bezier(0.22, 1, 0.36, 1)",
      });
      syncAnims.set(path, anim);
      anim.onfinish = () => {
        syncAnims.delete(path);
        dot.remove();
      };
    }
  }

  function commit(to: PublicPath) {
    cancelSyncPending();
    if (route() === to && !isUnknown()) return;
    journeyToken += 1;
    expected = to;
    if (to === "/ekosistem" && motion() !== "off" && !reduced() && tier() !== "static") {
      captureSyncPending(journeyToken);
    }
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
    const active = travel;
    const fixedPhase = evidence?.phase;
    const settledDest = !isHome() && !active && !Number.isFinite(fixedPhase) && !Number.isFinite(evidence?.time);
    if (settledDest && !forcePaint && lastDestPaintAt && (now - lastDestPaintAt) < 33) {
      // Destination overlay (~30 fps settled budget, OPT-04) without losing orbital wall-clock speed.
      requestPaint();
      return;
    }
    forcePaint = false;
    if (settledDest) lastDestPaintAt = now;
    const rawDelta = last ? Math.max(0, now - last) : 0;
    const delta = Math.min(100, rawDelta);
    last = now;
    const moving = !paused() && tier() !== "static" && (motion() === "full" || motion() === "compact");
    const orbit = moving && !active;
    if (active) step(active, delta);
    const selected = active?.anchor ?? (isHome() ? locked() : route());
    if (orbit && !Number.isFinite(fixedPhase)) {
      orbitPhase += delta;
    }
    phase = Number.isFinite(fixedPhase) ? Math.max(0, fixedPhase!) : orbitPhase;
    const steering = canSteer() && !Number.isFinite(fixedPhase);
    if (!active && isHome()) {
      const inertia = delta ? 1 - Math.exp(-delta / 100) : 1;
      look = steering ? [mix(look[0], aim[0], inertia), mix(look[1], aim[1], inertia)] : look;
    }
    const progress = active ? active.time / active.duration : 1;
    // Travel veil progress keyed to CSS (edge-to-edge diagonal polygon);
    // drives retire/reveal of outgoing/incoming groups in the same timeline.
    if (active) {
      if (!wasTravelActive) {
        golden.setAttribute("data-travel", "");
        wasTravelActive = true;
      }
      setCssVar(golden, "--orbit-travel", scalar(progress));
    } else if (wasTravelActive) {
      wasTravelActive = false;
      golden.removeAttribute("data-travel");
      clearCssVar(golden, "--orbit-travel");
    }
    const currentStage = route() === "/cara-kerja" ? stageLayer() : undefined;
    const sceneMoving = (tier() !== "static" && motion() !== "off") && (moving || Boolean(active));
    const frame: SceneFrame = {
      elapsed: phase,
      aim: look, zoom: zoom(), dive: pose.dive, motion: sceneMoving,
      ...(currentStage !== undefined ? { stageLayer: currentStage } : {}),
      ...(active?.fromPose ? { fromPose: active.fromPose, poseBlend: progress * progress * (3 - 2 * progress) } : {}),
      ...(selected ? { selected } : {}),
    };
    if (evidence) evidence.frame = frame;
    const start = performance.now();
    try { nodes = spatial ? spatial.render(frame) : paintFlat(frame); }
    catch {
      if (spatial) { useFallback("2d"); }
      try { nodes = paintFlat(frame); } catch { fallback = null; useFallback("static"); nodes = []; }
    }
    // Langit dekoratif bergerak halus mengikuti fase waktu orbit; label fenomena
    // jauh hanya muncul tipis saat kursor hover di luar zona satelit utama ORBIT.
    const skyHover = isHome() && !signature() && !active && !selected && !drag ? pointerPos : undefined;
    if (skyCtx) renderSky(skyCtx, width, height, look, zoom(), frame.elapsed, skyHover);
    ambience.sync({
      phase: frame.elapsed,
      dive: frame.dive,
      motion: moving,
      zoom: zoom(),
      aim: look,
      selected,
      hovered: locked(),
    });
    // Evidence-only observation: expose the current paint's projected nodes
    // (object transforms) next to the frame pose. Gated by MODE=evidence; no
    // production impact.
    if (evidence) evidence.nodes = nodes;
    writePose();
    if (route() === "/") {
      const geom = getLayoutGeometry();
      placeLabels(selected, geom.ox, geom.oy, geom.uiExclusions);
      updatePickRing(selected, geom.ox, geom.oy);
    } else {
      updatePickRing(selected, 0, 0);
    }
    if (!evidence && (orbit || active) && delta) measure(delta, performance.now() - start);
    else if (!orbit && !active) poor = measured = poorWindows = 0;
    if ((travel && !Number.isFinite(evidence?.time)) || (orbit && !Number.isFinite(fixedPhase)) || (active && !travel)) requestPaint();
    else last = 0;
  }

  function activate(event: MouseEvent, to: PublicPath, intent: Intent) {
    if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    ambience.unlock();
    ambience.cueTravel(to, panForPath(to));
    displayPanel.hidePopover();
    const unknownSource = isUnknown();
    const from = route();
    if (!unknownSource && (travel?.to === to || (!travel && from === to))) return;
    if (unknownSource) {
      stop(to);
      commit(to);
      requestPaint();
      return;
    }
    if (!travel && from === "/" && to !== "/") {
      origin = intent === "satellite" || intent === "compact" ? to : undefined;
      pendingReturnOrigin = undefined;
    } else if (to === "/" && from !== "/") {
      pendingReturnOrigin = origin;
      origin = undefined;
    }
    if (motion() !== "off" && !paused() && tier() !== "static" && visible()) {
      const anchor = to === "/" ? travel?.anchor ?? from : to;
      const duration = durationFor(to, intent, motion());
      const fromPose = spatial?.pose() ?? projector.pose();
      travel = { to, anchor, duration, time: 0, from: pose, ...(fromPose ? { fromPose } : {}), committed: false };
      last = 0;
      if (document.activeElement?.closest(".pub-satellites")) main?.focus({ preventScroll: true });
      setSignature({ to, anchor, duration }); setStage(stageFor(to, 0));
      resize();
      requestPaint();
    } else { stop(to); commit(to); requestPaint(); }
  }

  // Zoom eksplorasi manual terbatas agar komposisi tetap terorientasi (PUB-13).
  function zoomTo(next: number) {
    if (!isHome() || signature() || travel || tier() === "static") return;
    const clamped = clamp(next, 0.65, 1.85);
    if (clamped !== zoom()) { setZoom(clamped); requestPaint(); }
  }

  function resetView() {
    if (!isHome() || signature() || travel) return;
    aim = [0, 0];
    setZoom(1);
    requestPaint();
  }

  function pick(event: MouseEvent): PublicPath | undefined {
    const rect = field.getBoundingClientRect();
    const x = event.clientX - rect.left, y = event.clientY - rect.top;
    return spatial ? spatial.pick(x, y) : projector.pick(x, y);
  }

  createEffect(() => true, () => {
    const reducedChange = () => setReduced(media.matches);
    const visibilityChange = () => {
      const now = performance.now();
      const shown = !document.hidden;
      if (!shown) {
        hiddenAt ??= now;
      } else if (hiddenAt !== undefined) {
        hiddenAt = undefined;
      }
      last = 0;
      setVisible(shown);
      ambience.setVisible(shown);
    };
    const unlockOnPointer = () => {
      if (prefs().audio.enabled && !ambience.isRunning()) ambience.unlock();
    };
    const unlockOnKey = (event: KeyboardEvent) => {
      if (event.key === "Tab" || event.key === "Escape" || event.key === "Shift" || event.key === "Control" || event.key === "Alt" || event.key === "Meta") return;
      if (prefs().audio.enabled && !ambience.isRunning()) ambience.unlock();
    };
    window.addEventListener("pointerdown", unlockOnPointer, { passive: true });
    window.addEventListener("keydown", unlockOnKey, { passive: true });
    const zoomKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey || !isHome() || signature() || tier() === "static" || (event.target as Element | null)?.closest('input, select, textarea, button, [contenteditable], [popover]')) return;
      if (event.key === "0") {
        event.preventDefault();
        resetView();
        return;
      }
      if (!['+', '=', '-'].includes(event.key)) return;
      event.preventDefault();
      zoomTo(zoom() * (event.key === '-' ? 1 / 1.2 : 1.2));
    };
    window.addEventListener('keydown', zoomKey);
    const historyChange = () => { expected = undefined; stop(route()); geometryDirty = true; forcePaint = true; requestPaint(); };
    const observer = new ResizeObserver(scheduleResize);
    observer.observe(field); resize();
    media.addEventListener("change", reducedChange);
    document.addEventListener("visibilitychange", visibilityChange);
    window.addEventListener("popstate", historyChange);
    void document.fonts.ready.then(() => { if (field.isConnected) { sizes.clear(); geometryDirty = true; resize(); } });
    if (evidence) evidence.sample = (time) => { evidence.time = Number.isFinite(time) ? Math.max(0, time) : 0; forcePaint = true; requestPaint(); };
    return () => {
      observer.disconnect(); media.removeEventListener("change", reducedChange);
      if (resizeRaf) { cancelAnimationFrame(resizeRaf); resizeRaf = 0; }
      document.removeEventListener("visibilitychange", visibilityChange);
      window.removeEventListener("pointerdown", unlockOnPointer);
      window.removeEventListener("keydown", unlockOnKey);
      window.removeEventListener('keydown', zoomKey);
      window.removeEventListener("popstate", historyChange);
      if (evidence) delete evidence.sample;
    };
  });
  createEffect(() => prefs().renderer, (requested) => configure(requested));
  createEffect(locked, (target) => {
    if (target && isHome() && !signature()) {
      ambience.cueHover(target, panForPath(target));
    }
  });
  createEffect(() => [motion(), tier(), visible(), locked()] as const, ([mode, renderer, shown]) => {
    syncStaticClock(mode === "static" || renderer === "static");
    if (mode === "off" || renderer === "static" || !shown) {
      cancelSyncPending();
    }
    if (!shown) { cancelAnimationFrame(raf); raf = last = 0; return; }
    if (travel && (mode === "off" || mode === "static" || renderer === "static")) { const to = travel.to; stop(to); commit(to); }
    requestPaint();
  });
  createEffect(() => canSteer(), (steerable) => {
    if (!steerable) { drag = null; suppressClickPointerId = undefined; }
  });
  createEffect(() => [route(), isUnknown()] as const, ([to, unknown]) => {
    geometryDirty = true;
    forcePaint = true;
    drag = null;
    suppressClickPointerId = undefined;
    pointerPos = undefined;
    displayPanel?.hidePopover();
    if (expected !== to || travel?.to !== to) stop(to);
    expected = undefined;
    document.title = unknown
      ? "Halaman tidak ditemukan | ORBIT"
      : `${destinations.find((target) => target.path === to)?.label ?? "Penjadwalan akademik"} | ORBIT`;
    resize();
    const prev = previousRoute;
    previousRoute = to;
    if (!prev || prev === to) return;
    if (to !== "/ekosistem") cancelSyncPending();
    setHover(undefined); setFocus(undefined); setStageLayer(undefined);
    window.scrollTo(0, 0);
    if (to === "/" && !unknown) {
      if (!signature()) {
        if (motion() === "off") {
          pendingReturnOrigin = origin ?? pendingReturnOrigin;
          origin = undefined;
          focusCompact(pendingReturnOrigin);
          pendingReturnOrigin = undefined;
        } else {
          pendingReturnOrigin = origin ?? pendingReturnOrigin;
          origin = undefined;
          requestPaint();
        }
      }
      return;
    }
    origin = undefined;
    main.querySelector<HTMLElement>("h1")?.focus({ preventScroll: true });
  });
  createEffect(() => route(), (to) => {
    if (to !== "/ekosistem") return;
    if (syncRaf) cancelAnimationFrame(syncRaf);
    syncRaf = requestAnimationFrame(() => startSync());
  });
  onCleanup(() => { disposed = true; configureToken++; cancelAnimationFrame(raf); raf = last = 0; cancelSyncPending(); ambience.dispose(); spatial?.dispose(); });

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

  // Compact fallback di luar panel: target yang belum terpasang spasial
  // (atau seluruh 4 tujuan saat gerak mati/minimal tanpa posisi spasial).
  const showCompactFallback = () => navState().showCompactFallback;
  const compactTargets = () => navState().compactTargets;
  createEffect(() => [showCompactFallback(), compactTargets().length] as const, () => {
    geometryDirty = true;
    forcePaint = true;
  });

  return (
    <div class={cx("pub", pubRoot)} data-golden={route() === "/" ? "orbit" : route() === about ? "about" : undefined} data-renderer={tier()} data-motion={motion()} data-visible={String(visible())}>
      <a class={pubSkip} href={`#${id}-main`} onClick={(event) => { event.preventDefault(); main.focus(); }}>Lewati ke konten</a>
      <button
        ref={audioButton}
        class={cx("pub-audio-trigger", pubAudioTrigger)}
        type="button"
        aria-pressed={prefs().audio.enabled ? "true" : "false"}
        aria-label={prefs().audio.enabled ? "Bisukan ambience ruang angkasa" : "Aktifkan ambience ruang angkasa"}
        title={prefs().audio.enabled ? "Ambience ruang angkasa aktif" : "Ambience ruang angkasa bisu"}
        onClick={toggleAudio}
      >
        <AudioMorphIcon active={prefs().audio.enabled} instant={motion() === "off"} />
      </button>
      <button ref={menuButton} class={cx("pub-mode-trigger", pubModeTrigger)} type="button" popovertarget={`${id}-mode`} aria-label="Preferensi gerak" title="Preferensi gerak"><span class={pubOrbitSpin} style={cssVars({ "--orbit-spin-deg": deg(orbitDeg()) })}><Orbit width={23} height={23} aria-hidden="true" /></span></button>
      <div
        ref={displayPanel}
        class={cx("pub-mode-panel", pubModePanel)}
        popover="auto"
        id={`${id}-mode`}
        onToggle={(event) => {
          const nextOpen = (event as unknown as ToggleEvent).newState === "open";
          if (nextOpen !== panelOpen()) {
            setPanelOpen(nextOpen);
            setOrbitDeg((d) => d + 180);
          }
          requestPaint();
        }}
      >
          <strong>Preferensi gerak</strong>
          <div class={pubModeMotion}>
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

          <strong>Kualitas visual</strong>
          <div class={pubModeMotion}>
            <select id={`${id}-renderer`} value={prefs().rendererPref} aria-label="Visual orbit" onChange={(event) => handleRendererChange(event.currentTarget.value as RendererPreference)}>
              <option value="auto">Otomatis (Perangkat)</option>
              <option value="3d">3D Penuh</option>
              <option value="simple">Simple (3D Ringan)</option>
              <option value="2d">2D Halus</option>
              <option value="static">Statis</option>
            </select>
          </div>
          <p class={pubModeNote} role="status" data-renderer-status={tier()}>{rendererStatusSummary(requestedTier(), tier(), fallbackReason())}</p>
          <Show when={tier() !== requestedTier()}>
            <button type="button" class={pubModeRetry} onClick={() => configure(requestedTier(), true)}>Coba mode pilihan</button>
          </Show>

          <strong>Ambience</strong>
          <div class={pubModeAudio}>
            <Show when={!ambience.isAvailable()}>
              <p class={pubModeNote} role="status">Audio Web tidak tersedia pada peramban ini.</p>
            </Show>
            <label class={pubModeCheckRow}>
              <input
                type="checkbox"
                checked={prefs().audio.enabled}
                onChange={(event) => updateAudio({ enabled: event.currentTarget.checked })}
              />
              <span>Aktifkan audio</span>
            </label>
            <label class={pubModeSlider}>
              <span>Volume ({Math.round(prefs().audio.volume * 100)}%)</span>
              <input
                type="range"
                min="0"
                max="100"
                value={Math.round(prefs().audio.volume * 100)}
                style={cssVars({ "--vol": percent(Math.round(prefs().audio.volume * 100)) })}
                aria-label="Volume ambience"
                onInput={(event) => updateAudio({ volume: Number(event.currentTarget.value) / 100 })}
              />
            </label>
            <div class={pubModeSublabel}>Lapisan suara</div>
            <div class={pubModeLayers}>
              {AMBIENCE_LAYER_LABELS.map(({ key, label }) => (
                <label class={pubModeCheckRow}>
                  <input
                    type="checkbox"
                    checked={prefs().audio.layers[key]}
                    onChange={(event) => toggleAudioLayer(key, event.currentTarget.checked)}
                  />
                  <span>{label}</span>
                </label>
              ))}
            </div>
          </div>
      </div>
      <main ref={main} id={`${id}-main`} tabindex={-1}>
        <Show when={showCompactFallback()}>
          <nav ref={compactNav} id={`${id}-destinations`} class={cx("pub-compact", pubCompact)} tabindex={-1} aria-label="Navigasi utama" onFocusOut={() => requestPaint()}>
            {compactTargets().map((target) => <a href={target.path} onClick={(event) => activate(event, target.path, "compact")} aria-current={route() === target.path ? "page" : undefined}>
              <span aria-hidden="true">{target.number}</span>{target.label}
            </a>)}
          </nav>
        </Show>
        <div
          ref={golden}
          class={cx("pub-golden", pubGolden)}
          data-signature={signature()?.to}
          data-travel-anchor={destinations.find((d) => d.path === signature()?.anchor)?.number}
          data-travel-dir={signature() ? (signature()!.to === "/" ? "out" : "in") : undefined}
          data-duration={signature()?.duration}
          data-stage={stage()}
        >
          <div ref={field} class={cx("pub-field", pubField)} aria-hidden="true" onPointerDown={(event) => {
            suppressClickPointerId = undefined;
            if (!event.isPrimary || event.button !== 0 || !canSteer()) return;
            const rect = field.getBoundingClientRect();
            drag = {
              pointerId: event.pointerId,
              startX: event.clientX - rect.left,
              startY: event.clientY - rect.top,
              startAim: aim,
              moved: false,
            };
            field.setPointerCapture(event.pointerId);
            requestPaint();
          }} onPointerMove={(event) => {
            if (!isHome() || travel || (drag && event.pointerId !== drag.pointerId)) return;
            const rect = field.getBoundingClientRect();
            const px = event.clientX - rect.left;
            const py = event.clientY - rect.top;
            pointerPos = !drag && event.pointerType === "mouse" ? { x: px, y: py } : undefined;
            const hit = !drag && event.pointerType === "mouse" ? pick(event) : undefined;
            field.classList.toggle("pub-field-pick", !!hit);
            field.classList.toggle(pubFieldPick, !!hit);
            setHover(hit);
            if (drag) {
              const dx = (px - drag.startX) / width;
              const dy = (py - drag.startY) / height;
              if (!drag.moved && Math.hypot(dx * width, dy * height) > DRAG_THRESHOLD) drag.moved = true;
              if (!drag.moved) return;
              aim = [clamp(drag.startAim[0] + dx * 1.6, -DRAG_LIMIT[0], DRAG_LIMIT[0]), clamp(drag.startAim[1] + dy * 1.2, -DRAG_LIMIT[1], DRAG_LIMIT[1])];
              requestPaint();
              return;
            }
            requestPaint();
          }} onPointerUp={(event) => {
            if (!drag || event.pointerId !== drag.pointerId) return;
            if (drag.moved) suppressClickPointerId = event.pointerId;
            drag = null;
            try { field.releasePointerCapture(event.pointerId); } catch { /* pointer may already be released. */ }
            requestPaint();
          }} onPointerCancel={(event) => {
            if (drag && event.pointerId === drag.pointerId) {
              if (drag.moved) suppressClickPointerId = event.pointerId;
              drag = null;
            }
            pointerPos = undefined;
            requestPaint();
          }} onLostPointerCapture={(event) => {
            if (drag && event.pointerId === drag.pointerId) {
              if (drag.moved) suppressClickPointerId = event.pointerId;
              drag = null;
            }
            requestPaint();
          }} onPointerLeave={() => { pointerPos = undefined; setHover(undefined); requestPaint(); }} onWheel={(event) => {
            if (event.ctrlKey || event.metaKey) return;
            if (!isHome() || signature() || travel || tier() === "static") return;
            const unitScale = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? 400 : 1;
            const dy = event.deltaY * unitScale;
            if (!Number.isFinite(dy) || dy === 0) return;
            event.preventDefault();
            zoomTo(zoom() * Math.exp(-dy * 0.002));
          }} onClick={(event) => {
            if (suppressClickPointerId !== undefined) { suppressClickPointerId = undefined; return; }
            const hit = isHome() ? pick(event) : undefined;
            if (hit) activate(event, hit, "satellite");
          }}>
            <canvas ref={sky} class={cx("pub-sky-canvas", pubSkyCanvas)} aria-hidden="true" />
            <Starfield />
            <canvas ref={canvas} class={cx("pub-space-canvas", pubSpaceCanvas)} hidden={tier() !== "3d" && tier() !== "simple"} />
            <canvas ref={flat} class={cx("pub-space-canvas", pubSpaceCanvas)} hidden={tier() === "3d" || tier() === "simple"} />
          </div>
          <Show when={isHome()}>
            <section class={cx("pub-landing", pubLanding)} aria-label="Peta orbit empat tujuan ORBIT">
              <h1 class={pubSrOnly} tabindex={-1}>Penjadwalan akademik</h1>
              <p class={pubSrOnly}>ORBIT menyatukan penyusunan jadwal, peninjauan, dan perubahan kelas. Pilih salah satu dari empat tujuan pada peta orbit.</p>
              <svg
                ref={leadersSvg}
                class={cx("pub-leaders", pubLeaders)}
                visibility={(spatialNav() || Boolean(signature() && travel?.to !== "/")) && motion() !== "off" ? "visible" : "hidden"}
                aria-hidden="true"
              >
                {destinations.map(({ path, number }) => <path ref={(node) => { traces[path] = node; }} data-satellite={number} data-locked={locked() === path || signature()?.to === path ? "true" : undefined} />)}
                <circle ref={ring} class={cx("pub-pick-ring", pubPickRing)} visibility="hidden" />
              </svg>
              <nav ref={satellitesNav} class={cx("pub-satellites", pubSatellites)} inert={!spatialNav()} style={{ visibility: spatialNav() ? "visible" : "hidden" }} aria-label="Jelajahi empat satelit">
                {destinations.map((target) => <a ref={(link) => { links[target.path] = link; }} class={cx("pub-satellite", pubSatellite)} href={target.path} data-satellite={target.number}
                  data-locked={locked() === target.path || signature()?.to === target.path ? "true" : undefined}
                  onPointerEnter={(event) => { if (event.pointerType !== "touch") { pointerPos = undefined; setHover(target.path); } }} onPointerLeave={() => setHover(undefined)}
                  onFocus={() => setFocus(target.path)} onBlur={() => setFocus(undefined)} onClick={(event) => activate(event, target.path, "satellite")}>
                  <span class={pubSatelliteSymbol}><SatelliteMark number={target.number} /></span>
                  <span><small aria-hidden="true">{target.number} / {target.cue}</small><strong>{target.label}</strong></span>
                </a>)}
              </nav>
            </section>
          </Show>
          <Show when={isUnknown()}>
            <section class={pubNotFound} aria-label="Halaman tidak ditemukan">
              <h1 tabindex={-1}>Halaman tidak ditemukan</h1>
              <p>Jalur <code>{props.path}</code> tidak dikenal. Pilih salah satu dari empat tujuan utama ORBIT.</p>
              <nav class={pubRouteLinks} aria-label="Kembali ke orbit">
                <a class={cx("pub-inline", pubInline)} href="/" onClick={(event) => activate(event, "/", "context")}>Kembali ke orbit</a>
              </nav>
            </section>
          </Show>
          <Show when={current()} keyed>{(target) => <PublicContent target={target} activate={activate} chooser={() => props.children} stageLayer={stageLayer()} onStageLayer={(layer) => { setStageLayer(layer); requestPaint(); }} />}</Show>
          <div class={cx("pub-atmosphere", pubAtmosphere)} aria-hidden="true"><i /><i /><i /></div>
        </div>
      </main>
    </div>
  );
}
