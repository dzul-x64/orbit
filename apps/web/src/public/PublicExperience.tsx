import { createEffect, createMemo, createSignal, onCleanup, Show } from "solid-js";
import type { JSX } from "@solidjs/web";
import OrbitalScene, { SatelliteMark, Starfield } from "./OrbitalScene";
import { destinations, type Destination, type Motion, type PublicPath, type Renderer } from "./orbit";
import { PublicContent } from "./PublicContent";
import "./public.css";

type Intent = "satellite" | "compact" | "context";
type Activate = (event: MouseEvent, to: PublicPath, intent: Intent) => void;
type Preferences = { renderer: Renderer; motion: Motion };
const preferenceKey = "orbit.public.presentation.v1";
let instance = 0;

function readPreferences(): Preferences {
  try {
    const saved = JSON.parse(localStorage.getItem(preferenceKey) ?? "null");
    const renderer = saved?.renderer;
    const motion = saved?.motion;
    return {
      renderer: renderer === "2d" || renderer === "static" ? renderer : "3d",
      motion: motion === "compact" || motion === "minimal" || motion === "off" ? motion : "full",
    };
  } catch { return { renderer: "3d", motion: "full" }; }
}

function SiteMark(): JSX.Element {
  return (
    <svg viewBox="0 0 44 44" fill="none" aria-hidden="true">
      <circle cx="22" cy="22" r="11" /><ellipse cx="22" cy="22" rx="20" ry="6" transform="rotate(-35 22 22)" />
      <path d="M22 17v10m-5-5h10" /><circle cx="35" cy="11" r="2" fill="currentColor" />
    </svg>
  );
}

const signatures: Record<PublicPath, Keyframe[]> = {
  "/tentang-sistem": [{ transform: "translateY(-14%) scale(.78)" }, { transform: "translateY(16%) scale(1.55)" }],
  "/ekosistem": [{ transform: "rotate(-38deg) scale(1.14)" }, { transform: "rotate(0deg) scale(.94)" }],
  "/cara-kerja": [{ transform: "translate(-23%, 15%) rotate(-12deg) scale(.9)" }, { transform: "translate(24%, -15%) rotate(11deg) scale(1.08)" }],
  "/demo": [{ transform: "perspective(700px) rotateY(-44deg) scale(.52)" }, { transform: "perspective(700px) rotateY(0) scale(1.8)" }],
  "/": [{ transform: "scale(1.13)" }, { transform: "scale(1)" }],
};

export default function PublicExperience(props: { path: string; navigate: (path: string) => void; children?: JSX.Element }): JSX.Element {
  const id = `orbit-public-${++instance}`;
  const [preference, setPreference] = createSignal(readPreferences());
  const [reduced, setReduced] = createSignal(typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches);
  const [visible, setVisible] = createSignal(typeof document === "undefined" || !document.hidden);
  const [capable, setCapable] = createSignal(false);
  const [focusLock, setFocusLock] = createSignal<Destination["path"]>();
  const [pointerLock, setPointerLock] = createSignal<Destination["path"]>();
  const [travel, setTravel] = createSignal<PublicPath>();
  const current = createMemo(() => destinations.find((target) => target.path === props.path));
  const route = () => current()?.path ?? "/";
  const renderer = (): Renderer => preference().renderer === "3d" && !capable() ? "2d" : preference().renderer;
  const settledMotion = (): Motion => reduced() ? "off" : preference().motion;
  const motion = (): Motion => locked() && settledMotion() === "full" ? "compact" : settledMotion();
  const locked = () => focusLock() ?? pointerLock();
  const sceneLinks: Partial<Record<PublicPath, HTMLAnchorElement>> = {};
  let main: HTMLElement | undefined;
  let pulse: HTMLDivElement | undefined;
  let running: Animation | undefined;
  let pending: { to: PublicPath; intent: Intent } | undefined;
  let lastRoute: PublicPath | undefined;
  let origin: Destination["path"] | undefined;
  let restoreOrigin = false;
  let aim: [number, number] = [0, 0];

  const setDisplay = (value: Partial<Preferences>) => {
    const next = { ...preference(), ...value };
    setPreference(next);
    try { localStorage.setItem(preferenceKey, JSON.stringify(next)); } catch { /* Storage may be disabled. */ }
  };

  createEffect(() => true, () => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const updateMotion = () => setReduced(media.matches);
    const updateVisibility = () => setVisible(!document.hidden);
    setCapable(typeof SVGElement !== "undefined" && typeof requestAnimationFrame === "function");
    media.addEventListener("change", updateMotion);
    document.addEventListener("visibilitychange", updateVisibility);
    return () => {
      media.removeEventListener("change", updateMotion);
      document.removeEventListener("visibilitychange", updateVisibility);
    };
  });

  const stopTravel = () => { running?.cancel(); running = undefined; setTravel(undefined); };
  createEffect(() => ({ motion: settledMotion(), renderer: renderer(), visible: visible() }), ({ motion, renderer, visible }) => {
    if (motion === "off" || !visible || renderer === "static") stopTravel();
  });
  onCleanup(() => running?.cancel());

  const activate: Activate = (event, to, intent) => {
    if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (route() === to) return;
    pending = { to, intent };
    if (route() === "/") {
      origin = intent === "satellite" && to !== "/" ? to : undefined;
      restoreOrigin = !!origin && document.activeElement === sceneLinks[origin];
    }
    props.navigate(to);
  };

  createEffect(route, (to) => {
    const previous = lastRoute;
    lastRoute = to;
    document.title = `${destinations.find((target) => target.path === to)?.label ?? "Penjadwalan akademik"} | ORBIT`;
    if (!previous || previous === to) return;
    const old = running && pulse && typeof getComputedStyle !== "undefined" ? getComputedStyle(pulse).transform : undefined;
    stopTravel();
    const intent = pending?.to === to ? pending.intent : undefined;
    pending = undefined;
    setPointerLock(undefined);
    setFocusLock(undefined);
    aim = [0, 0];
    window.scrollTo(0, 0);
    const target = to === "/" && restoreOrigin && origin ? sceneLinks[origin] : undefined;
    (target ?? main?.querySelector<HTMLElement>("h1"))?.focus({ preventScroll: true });
    if (to === "/") { origin = undefined; restoreOrigin = false; }

    const mode = settledMotion();
    if (!intent || (old && intent === "compact") || !pulse?.animate || !visible() || mode === "off" || renderer() === "static") return;
    const frames = signatures[to];
    const full = intent === "satellite" && mode === "full";
    const minimal = mode === "minimal";
    setTravel(to);
    const animation = pulse.animate([
      { transform: old ?? (minimal ? "none" : frames[0]?.transform ?? "none"), opacity: 0 },
      { opacity: full ? .83 : .49, offset: .33 },
      { transform: minimal ? "none" : frames[1]?.transform ?? "none", opacity: 0 },
    ], { duration: full ? 610 : minimal ? 145 : 270, easing: "cubic-bezier(.19,.68,.25,1)" });
    running = animation;
    animation.onfinish = () => { if (running === animation) { running = undefined; setTravel(undefined); } };
  });

  return (
    <div class="pub" data-renderer={renderer()} data-motion={settledMotion()} data-visible={visible() ? "true" : "false"}>
      <a class="pub-skip" href={`#${id}-main`} onClick={(event) => { event.preventDefault(); main?.focus(); }}>Lewati ke konten</a>
      <header class="pub-header">
        <div class="pub-header-inner">
          <a class="pub-brand" href="/" onClick={(event) => activate(event, "/", "compact")} aria-label="ORBIT, beranda">
            <SiteMark /><span>ORBIT</span><small>Penjadwalan<br />akademik</small>
          </a>
          <nav class="pub-compact" aria-label="Navigasi utama">
            {destinations.map((target) => (
              <a href={target.path} onClick={(event) => activate(event, target.path, "compact")} aria-current={route() === target.path ? "page" : undefined}>
                <span aria-hidden="true">{target.number}</span>{target.label}
              </a>
            ))}
          </nav>
          <details class="pub-display">
            <summary>Tampilan</summary>
            <div class="pub-display-body">
              <label for={`${id}-renderer`}>Visual orbit</label>
              <select id={`${id}-renderer`} value={preference().renderer} onChange={(event) => setDisplay({ renderer: event.currentTarget.value as Renderer })}>
                <option value="3d">Perspektif 3D sederhana</option><option value="2d">Orbital 2D</option><option value="static">Statis</option>
              </select>
              <label for={`${id}-motion`}>Intensitas gerak</label>
              <select id={`${id}-motion`} value={settledMotion()} disabled={reduced()} onChange={(event) => setDisplay({ motion: event.currentTarget.value as Motion })}>
                <option value="full">Penuh</option><option value="compact">Ringkas</option><option value="minimal">Minimal</option><option value="off">Tanpa gerak</option>
              </select>
              <Show when={reduced()}><p role="status">Gerak nonaktif mengikuti preferensi perangkat.</p></Show>
              <Show when={renderer() === "static" && !reduced()}><p>Visual statis menghentikan seluruh gerak orbit.</p></Show>
            </div>
          </details>
        </div>
      </header>

      <main ref={main} id={`${id}-main`} tabindex={-1}>
        <Show when={route() === "/"}>
          <section class="pub-hero" aria-labelledby={`${id}-title`}>
            <Starfield />
            <div class="pub-hero-inner">
              <div class="pub-intro">
                <p class="pub-kicker"><span /> Penjadwalan akademik</p>
                <h1 id={`${id}-title`} tabindex={-1}>Satu orbit.<br />{" "}<em>Jadwal selaras.</em></h1>
                <span class="pub-slash" aria-hidden="true" />
                <p class="pub-intro-text">Susun, tinjau, dan ubah jadwal perkuliahan dengan satu alur yang bisa diikuti, dari ruang kelas hingga agenda pribadi.</p>
                <a class="pub-cta" href="/demo" onClick={(event) => activate(event, "/demo", "context")}>Coba demo <span aria-hidden="true">↗</span></a>
                <p class="pub-caption">Prototipe interaktif <span aria-hidden="true">/</span> Data simulasi</p>
              </div>
              <div class="pub-chart" onPointerMove={(event) => {
                if (event.pointerType !== "mouse") return;
                const rect = event.currentTarget.getBoundingClientRect();
                aim = [((event.clientX - rect.left) / rect.width - .5) * .36, ((event.clientY - rect.top) / rect.height - .5) * .23];
              }} onPointerLeave={() => { aim = [0, 0]; setPointerLock(undefined); }}>
                <div class="pub-map-caption" aria-hidden="true"><span>Peta orbit</span><span>01 – 04</span></div>
                <OrbitalScene id={id} tier={renderer()} motion={motion()} visible={visible()} locked={locked()} aim={() => aim} />
                <nav class="pub-satellites" aria-label="Jelajahi empat satelit">
                  {destinations.map((target) => (
                    <a ref={(link) => { sceneLinks[target.path] = link; }} class="pub-satellite" href={target.path} data-satellite={target.number}
                      onPointerEnter={(event) => { if (event.pointerType === "mouse" || event.pointerType === "pen") setPointerLock(target.path); }}
                      onPointerLeave={() => setPointerLock(undefined)} onFocus={() => setFocusLock(target.path)} onBlur={() => setFocusLock(undefined)}
                      onClick={(event) => activate(event, target.path, "satellite")}>
                      <span class="pub-satellite-symbol"><SatelliteMark number={target.number} /></span>
                      <span><small aria-hidden="true">{target.number} / {target.cue}</small><strong>{target.label}</strong></span>
                      <span class="pub-satellite-arrow" aria-hidden="true">{target.path === "/demo" ? "↗" : "↘"}</span>
                    </a>
                  ))}
                </nav>
              </div>
            </div>
            <div class="pub-hero-band" aria-label="Cakupan sistem">
              <span><b>04</b> Peran terhubung</span><span><b>16</b> Minggu perkuliahan</span><span><b>01</b> Jadwal aktif per semester</span>
            </div>
          </section>
          <section class="pub-home-note pub-shell" aria-labelledby={`${id}-mission`}>
            <div><p class="pub-kicker"><span /> Misi ORBIT</p><h2 id={`${id}-mission`}>Satu acuan saat rencana berubah.</h2></div>
            <p>Jadwal yang sudah terbit tetap berlaku selama usulan perubahan diperiksa. Setelah disetujui, perubahan tampil di jadwal pihak yang terdampak.</p>
            <a href="/cara-kerja" class="pub-inline" onClick={(event) => activate(event, "/cara-kerja", "context")}>Lihat alur perubahan <span aria-hidden="true">↗</span></a>
          </section>
        </Show>
        <Show when={current()} keyed>{(target) => <PublicContent target={target} activate={activate} chooser={() => props.children} />}</Show>
      </main>
      <footer class="pub-footer">
        <span>ORBIT / Prototipe penjadwalan akademik</span>
        <span>Data simulasi. Bukan sistem akademik aktif.</span>
      </footer>

      <div ref={pulse} class="pub-travel" data-signature={travel()} aria-hidden="true">
        <svg viewBox="0 0 1000 660" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
          <g class="pub-travel-descent"><ellipse cx="560" cy="460" rx="454" ry="208" /><ellipse cx="560" cy="446" rx="454" ry="208" /><ellipse cx="560" cy="430" rx="454" ry="208" /></g>
          <g class="pub-travel-sync"><ellipse cx="590" cy="330" rx="370" ry="110" transform="rotate(-26 590 330)" /><ellipse cx="590" cy="330" rx="370" ry="110" transform="rotate(26 590 330)" /><ellipse cx="590" cy="330" rx="370" ry="110" /><circle cx="590" cy="330" r="15" /></g>
          <g class="pub-travel-transfer"><path d="M40 595C410 590 466 177 934 175m-894 440C430 612 477 195 936 198M473 350c123-19 212 40 292 128" /></g>
          <g class="pub-travel-gateway"><path d="m384 497 43-294 351-53-48 293zM407 471l39-249 303-45-40 245zM436 439l34-194 247-34-26 181z" /></g>
          <g class="pub-travel-return"><ellipse cx="580" cy="330" rx="370" ry="118" transform="rotate(-26 580 330)" /></g>
        </svg>
      </div>
    </div>
  );
}
