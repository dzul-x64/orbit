import { createEffect, onCleanup } from "solid-js";
import type { JSX } from "@solidjs/web";
import { destinations, epoch, orbitPoint, type Destination, type Motion, type Renderer } from "./orbit";

// Adapted from prototype/components/Landing.tsx: preserve chart geometry, solar bands, and deterministic stars.
// Keep this extraction independent of legacy Solid 1 demo state and its animated satellite set.
const stars = Array.from({ length: 100 }, (_, i) => ({
  x: (i * 73.117) % 1000, y: (i * 39.173) % 720, opacity: .15 + i % 7 * .1, r: i % 9 === 0 ? 1.35 : .55,
}));

export function Starfield(): JSX.Element {
  return (
    <svg class="pub-stars" viewBox="0 0 1000 720" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      {stars.map((star) => <circle cx={star.x} cy={star.y} r={star.r} opacity={star.opacity} />)}
    </svg>
  );
}

export function SatelliteMark(props: { number: Destination["number"] }): JSX.Element {
  return (
    <svg viewBox="0 0 40 40" fill="none" aria-hidden="true">
      {props.number === "01" && <><path d="M20 5 32 20 20 35 8 20Z" /><path d="M8 20h24M20 5v30" opacity=".45" /></>}
      {props.number === "02" && <><circle cx="20" cy="20" r="12" /><ellipse cx="20" cy="20" rx="18" ry="5.5" transform="rotate(-32 20 20)" /><circle cx="20" cy="20" r="2" /></>}
      {props.number === "03" && <><path d="m5 26 29-14-10 20-5-11-14 5Zm14-5 15-9M10 14h8M6 32h10" /></>}
      {props.number === "04" && <><path d="m7 31 3-22 23-3-3 24L7 31Z" /><path d="m13 25 2-11 12-2-2 12-12 1Z" /><path d="m20 21 15-15" /></>}
    </svg>
  );
}

type Lock = Destination["path"] | undefined;

export default function OrbitalScene(props: { id: string; tier: Renderer; motion: Motion; visible: boolean; locked: Lock; aim: () => [number, number] }): JSX.Element {
  const key = (part: string) => `${props.id}-${part}`;
  const paint = (part: string) => `url(#${key(part)})`;
  const front: SVGGElement[] = [];
  const back: SVGGElement[] = [];
  const traces: SVGPathElement[] = [];
  const locks = new Map<Lock, number>();
  const offsets = new Map<Lock, number>();
  let latitudes: SVGGElement | undefined;
  let elapsed = 0;
  let previous = Number.NaN;
  let lookX = 0;
  let lookY = 0;

  createEffect(
    () => ({ tier: props.tier, motion: props.motion, visible: props.visible, locked: props.locked }),
    ({ tier, motion, visible, locked }) => {
      if (!visible) return;
      const moving = tier !== "static" && (motion === "full" || motion === "compact") && typeof requestAnimationFrame === "function";
      if (moving && !Number.isFinite(previous)) elapsed = performance.now() - epoch;
      if (locked && !locks.has(locked)) locks.set(locked, elapsed + (offsets.get(locked) ?? 0));
      for (const [path, at] of locks) {
        if (path === locked) continue;
        offsets.set(path, at - elapsed);
        locks.delete(path);
      }

      const paintScene = (now: number) => {
        if (moving) elapsed += Number.isFinite(previous) ? now - previous : 0;
        previous = now;
        const [x, y] = motion === "full" && tier === "3d" && !locked ? props.aim() : [0, 0];
        if (moving && !locked) {
          lookX += (x - lookX) * .12;
          lookY += (y - lookY) * .12;
        } else if (!moving) { lookX = 0; lookY = 0; }
        const phase = moving ? elapsed : 0;
        latitudes?.setAttribute("transform", `translate(${Math.sin(phase / 7600) * 18} 0)`);
        destinations.forEach((sat, i) => {
          const at = moving ? locks.get(sat.path) ?? phase + (offsets.get(sat.path) ?? 0) : 0;
          const p = orbitPoint(sat, at, tier, lookX, lookY);
          const near = tier === "3d" ? p.depth >= 0 : p.y >= 360;
          const foreground = front[i];
          const background = back[i];
          const current = near ? foreground : background;
          const other = near ? background : foreground;
          current?.setAttribute("visibility", "visible");
          other?.setAttribute("visibility", "hidden");
          current?.setAttribute("transform", `translate(${p.x.toFixed(2)} ${p.y.toFixed(2)}) scale(${p.scale.toFixed(3)})`);
          const [ax, ay] = sat.anchor;
          const bend = ax + (ax < 400 ? 42 : -42);
          traces[i]?.setAttribute("d", `M${ax} ${ay}H${bend}L${p.x.toFixed(2)} ${p.y.toFixed(2)}`);
        });
      };

      paintScene(performance.now());
      if (!moving) { previous = Number.NaN; return; }
      let frame = 0;
      const tick = (now: number) => {
        if (now - previous >= (motion === "full" ? 31 : 49)) paintScene(now);
        frame = requestAnimationFrame(tick);
      };
      frame = requestAnimationFrame(tick);
      return () => cancelAnimationFrame(frame);
    },
  );
  onCleanup(() => { locks.clear(); offsets.clear(); });

  const nodes = (side: SVGGElement[]) => destinations.map((sat, i) => (
    <g ref={(node) => { side[i] = node; }} class="pub-orbiter" data-satellite={sat.number} data-locked={props.locked === sat.path ? "true" : undefined} visibility="hidden">
      <circle r="26" class="pub-orbiter-ring" />
      <circle r="18" fill={paint("moon")} stroke="#f0d689" stroke-width=".75" />
      <use href={`#${key(`mark-${sat.number}`)}`} x="-15" y="-15" width="30" height="30" />
    </g>
  ));

  return (
    <svg class="pub-solar" viewBox="0 0 800 720" aria-hidden="true">
      <defs>
        <radialGradient id={key("halo")}>
          <stop stop-color="#e6b853" stop-opacity=".35" /><stop offset=".54" stop-color="#b48232" stop-opacity=".14" /><stop offset="1" stop-color="#b48232" stop-opacity="0" />
        </radialGradient>
        <radialGradient id={key("planet")} cx="30%" cy="23%" r="75%">
          <stop stop-color="#fff3c7" /><stop offset=".24" stop-color="#e2b755" /><stop offset=".51" stop-color="#ae742a" /><stop offset=".77" stop-color="#56351b" /><stop offset="1" stop-color="#160f0a" />
        </radialGradient>
        <linearGradient id={key("rim")} x1="0" y1="0" x2="83%" y2="100%">
          <stop stop-color="#fdf1bc" /><stop offset=".47" stop-color="#af7734" stop-opacity=".5" /><stop offset="1" stop-color="#1c120a" stop-opacity="0" />
        </linearGradient>
        <linearGradient id={key("ring")} x1="0" y1="40%" x2="100%" y2="60%">
          <stop stop-color="#b78035" stop-opacity=".57" /><stop offset=".38" stop-color="#f4d68b" /><stop offset=".7" stop-color="#dec47e" stop-opacity=".8" /><stop offset="1" stop-color="#a77036" stop-opacity=".17" />
        </linearGradient>
        <radialGradient id={key("moon")} cx="25%" cy="25%">
          <stop stop-color="#9f7941" /><stop offset="1" stop-color="#25170d" />
        </radialGradient>
        <clipPath id={key("globe")}><circle cx="400" cy="360" r="185" /></clipPath>
        <pattern id={key("dots")} width="5" height="5" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r=".55" fill="#1f1a17" opacity=".5" /></pattern>
        <filter id={key("grain")} x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency=".09 .31" numOctaves="2" seed="16" stitchTiles="stitch" />
          <feColorMatrix type="saturate" values="0" />
        </filter>
        {destinations.map((sat) => <symbol id={key(`mark-${sat.number}`)} viewBox="0 0 40 40"><SatelliteMark number={sat.number} /></symbol>)}
      </defs>
      <circle cx="400" cy="360" r="348" fill={paint("halo")} />
      <g fill="none" stroke="#c0a146">
        <circle cx="400" cy="360" r="247" opacity=".22" stroke-dasharray="2 7" />
        <circle cx="400" cy="360" r="305" opacity=".27" />
        <circle cx="400" cy="360" r="342" opacity=".22" stroke-dasharray="1 5" />
        <path d="M400 12v696M47 360h706" opacity=".23" stroke-dasharray="2 8" />
        <path d="M400 17v18m0 650v18M58 360h19m646 0h19M400 18A342 342 0 0 1 706 207" opacity=".54" />
        <path d="M400 16l-4 9h8z" fill="#ead39b" />
      </g>
      <g fill="none" stroke="#c0a146" opacity=".28" aria-hidden="true">
        {destinations.map((sat, i) => <path ref={(node) => { traces[i] = node; }} data-locked={props.locked === sat.path ? "true" : undefined} />)}
      </g>
      <g>{nodes(back)}</g>
      <g fill="none" transform="rotate(-30 400 360)" stroke={paint("ring")}>
        <ellipse cx="400" cy="360" rx="309" ry="70" stroke-width="18" opacity=".18" />
        <ellipse cx="400" cy="360" rx="320" ry="76" opacity=".47" />
        <ellipse cx="400" cy="360" rx="300" ry="64" opacity=".54" />
      </g>
      <circle cx="400" cy="360" r="185" fill={paint("planet")} />
      <g clip-path={paint("globe")}>
        <g ref={latitudes} transform="translate(0 0)">
          <g transform="translate(-227 -196) scale(1.57) rotate(-7 400 360)">
            <path d="M219 288Q405 360 581 252M214 323Q400 390 583 296M214 365Q402 421 586 350M215 403Q405 471 581 390M215 438Q410 501 581 428" stroke="#462411" stroke-width="18" fill="none" opacity=".24" />
            <path d="M211 302Q400 366 590 281M214 369Q400 422 586 345M214 427Q400 486 585 405" stroke="#ffe2a3" stroke-width="5" fill="none" opacity=".22" />
          </g>
        </g>
        <circle cx="400" cy="360" r="185" fill={paint("dots")} opacity=".76" />
        <circle class="pub-grain" cx="400" cy="360" r="185" filter={paint("grain")} opacity=".27" />
        <circle cx="400" cy="360" r="184" fill="none" stroke={paint("rim")} stroke-width="3" />
      </g>
      <g fill="none" transform="rotate(-30 400 360)" stroke={paint("ring")}>
        <path d="M91 360a309 70 0 0 0 618 0" opacity=".36" stroke-width="19" />
        <path d="M81 360a319 76 0 0 0 638 0" opacity=".85" />
        <path d="M95 360a305 69 0 0 0 610 0" opacity=".9" stroke-width="2" />
        <path d="M102 360a298 61 0 0 0 596 0" opacity=".85" stroke-width="3" />
      </g>
      <g>{nodes(front)}</g>
      <path d="M488 194l39-43h82M283 540l-42 44h-62" fill="none" stroke="#ead39b" opacity=".58" />
    </svg>
  );
}
