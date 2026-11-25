import { For, type JSX } from "solid-js";
import { css, cx } from "../../../styled-system/css";
import { ROLES } from "../domain/data";
import type { DemoStore } from "../services/demo-store";
import { Mono, OrbitButton } from "../ui/primitives";
import { Logo } from "./Chrome";

const top = css({
  height: "78px",
  borderBottom: "1px solid #c0a14627",
  background: "#15110eea",
  padding: "0 clamp(20px,5vw,80px)",
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
});

const pageEnter = css({ animation: "enter 0.4s ease-out" });

const hero = css({
  position: "relative",
  isolation: "isolate",
  overflow: "hidden",
  minHeight: "680px",
  background: "radial-gradient(ellipse at 76% 44%,#443419 0%,#231b14 27%,#15110e 65%)",
  borderBottom: "1px solid #c0a14650",
});

const starfield = css({
  position: "absolute",
  inset: 0,
  overflow: "hidden",
  pointerEvents: "none",
});

const star = css({ position: "absolute" });

const solar = css({
  position: "absolute",
  inset: 0,
  width: "100%",
  height: "100%",
  display: "block",
  pointerEvents: "none",
});

const orbitalLabel = css({
  fontSize: "11px",
  letterSpacing: ".09em",
  textTransform: "uppercase",
  color: "orbit.muted",
});

const monoStyle = css({
  fontFamily: "body",
  fontSize: "11px",
  lineHeight: "1.4",
  letterSpacing: ".09em",
  textTransform: "uppercase",
  fontWeight: 700,
});

const eyebrow = css({
  fontSize: "11px",
  letterSpacing: ".09em",
  textTransform: "uppercase",
  color: "orbit.muted",
  marginBottom: "8px",
});

const copy = css({ maxWidth: "730px", position: "relative", zIndex: 2 });

const heading = css({
  fontFamily: "display",
  fontWeight: 800,
  fontSize: "clamp(48px, 7.1vw, 105px)",
  lineHeight: 0.86,
  letterSpacing: "-0.065em",
  textTransform: "uppercase",
  transform: "rotate(-4deg)",
});

const headline = css({
  display: "table",
  padding: "6px 48px 10px 10px",
  bg: "orbit.paper",
  color: "orbit.ink",
  clipPath: "polygon(0 3%,100% 0,95% 100%,1% 97%)",
  animation: "slam .65s",
});

const second = css({
  bg: "orbit.gold",
  clipPath: "polygon(1% 0,100% 5%,94% 100%,0 94%)",
  animationDelay: "0.10s",
});

const slash = css({
  width: "210px",
  height: "12px",
  bg: "orbit.red",
  transform: "skew(-35deg) rotate(-4deg)",
  margin: "18px 0 28px 4px",
});

const lede = css({ maxWidth: "460px", fontSize: "17px", lineHeight: 1.75, color: "#e0d4be" });

const actions = css({ display: "flex", gap: "12px", flexWrap: "wrap", marginTop: "16px" });

const secondaryLink = css({ color: "orbit.gold", fontWeight: 700, textDecoration: "underline" });

const heroFoot = css({
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  gap: "12px",
  color: "orbit.muted",
  fontSize: "11px",
  fontFamily: "body",
  marginTop: "24px",
});

const strip = css({
  bg: "orbit.gold",
  color: "orbit.ink",
  display: "grid",
  gridTemplateColumns: "repeat(3, 1fr)",
  gap: "12px",
  padding: "22px clamp(20px,5vw,80px)",
});

const section = css({
  padding: "64px clamp(20px,5vw,80px)",
  maxWidth: "1600px",
  margin: "0 auto",
});

const sectionTitle = css({
  display: "flex",
  flexDirection: "column",
  gap: "8px",
  marginBottom: "28px",
});

const goldText = css({ color: "orbit.gold" });

const roles = css({ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "12px" });

const rolecard = css({
  minHeight: "210px",
  padding: "22px",
  bg: "#29231e",
  borderTopWidth: "3px",
  borderTopStyle: "solid",
  borderTopColor: "orbit.gold",
  clipPath: "polygon(0 0,100% 0,100% 91%,92% 100%,0 100%)",
  "&:hover": { bg: "#413426", transform: "translateY(-5px)" },
});

const num = css({
  fontFamily: "display",
  fontWeight: 800,
  fontSize: "56px",
  lineHeight: 1,
  color: "orbit.gold",
});

const arrow = css({ color: "orbit.gold", fontWeight: 700 });

const flow = css({ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "16px" });

const footer = css({
  borderTopWidth: "1px",
  borderTopStyle: "solid",
  borderTopColor: "orbit.line",
  padding: "24px clamp(20px,5vw,80px)",
  color: "orbit.muted",
  fontSize: "12px",
  display: "flex",
  justifyContent: "space-between",
  gap: "12px",
});

const flowItems: [string, string][] = [
  ["Impor data", "Relasi akademik yang konsisten"],
  ["Hasilkan jadwal", "Alokasi berbasis hard constraint"],
  ["Tinjau & terbitkan", "Keputusan Kaprodi"],
  ["Operasikan semester", "Reschedule dan swap"],
];

const flare = css({ animation: "breathe 6s ease-in-out infinite" });

const scan = css({ animation: "revolve 28s linear infinite" });

const orbit = css({ animation: "planetRevolve var(--speed) linear infinite" });

const orbitReverse = css({
  animation: "planetRevolve var(--speed) linear infinite",
  animationDirection: "reverse",
});

export function Landing(props: { store: DemoStore }): JSX.Element {
  void props.store;
  return (
    <>
      <header class={top}>
        <Logo />
        <nav aria-label="Navigasi publik">
          <a href="#system">Sistem</a>
          <a href="#roles">Workspace</a>
          <OrbitButton label="MASUK ↗" action="login" />
        </nav>
      </header>
      <main id="main" tabIndex={-1} class={pageEnter}>
        <section class={hero}>
          <Starfield />
          <SolarArt />
          <div class={cx(orbitalLabel, monoStyle)}>GL01 / ORBIT / ACADEMIC SYSTEM</div>
          <div class={copy}>
            <div class={cx(eyebrow, monoStyle)}>Penjadwalan akademik · 01 / 04</div>
            <h1 class={heading}>
              <span class={headline}>SETIAP JADWAL.</span>
              <span class={cx(headline, second)}>SATU ORBIT.</span>
            </h1>
            <div class={slash} />
            <p class={lede}>
              Satu sistem untuk menyusun, menyelaraskan, dan mengubah jadwal perkuliahan. Dari ruang
              kelas hingga kalender personal.
            </p>
            <div class={actions}>
              <OrbitButton label="MASUK KE ORBIT ↗" action="login" />
              <a class={secondaryLink} href="#roles">
                Jelajahi demo ↓
              </a>
            </div>
          </div>
          <div class={heroFoot}>
            <span>SIMULASI SISTEM / 01</span>
            <button type="button" data-action="motion">
              Jeda gerak
            </button>
          </div>
        </section>
        <div class={strip}>
          three cells: <strong>0</strong>
          <span>Toleransi bentrok · target</span>; <strong>16</strong>
          <span>Minggu perkuliahan</span>; <strong>04</strong>
          <span>Workspace terintegrasi</span>
        </div>
        <section class={section} id="roles">
          <div class={sectionTitle}>
            <div>
              <Mono class={goldText}>01 / Ekosistem</Mono>
              <h2>Empat peran. Satu sistem.</h2>
            </div>
            <p>Jelajahi empat akun simulasi terpisah. Setiap akun memiliki satu peran.</p>
          </div>
          <RoleCards />
        </section>
        <section class={section} id="system">
          <div class={sectionTitle}>
            <div>
              <Mono class={goldText}>02 / Siklus penjadwalan</Mono>
              <h2>Dari data ke jadwal.</h2>
            </div>
            <p>
              Impor atomik, optimasi deterministik, verifikasi, dan perubahan jadwal dalam satu
              alur.
            </p>
          </div>
          <div class={flow}>
            <For each={flowItems}>
              {([t, sub], i) => (
                <div>
                  <Mono class={goldText}>0{i() + 1}</Mono>
                  <strong>{t}</strong>
                  <small>{sub}</small>
                </div>
              )}
            </For>
          </div>
        </section>
      </main>
      <footer class={footer}>
        <span>ORBIT / Prototipe desain interaktif</span>
        <span>Data simulasi · Bukan sistem akademik aktif</span>
      </footer>
    </>
  );
}

export function SolarArt(props: { class?: string }): JSX.Element {
  const svgA11y = { focusable: "false" };
  return (
    <svg viewBox="0 0 800 720" class={cx(solar, props.class)} aria-hidden="true" {...svgA11y}>
      <defs>
        <radialGradient id="halo">
          <stop stop-color="#e6b853" stop-opacity=".36" />
          <stop offset=".5" stop-color="#c0a146" stop-opacity=".12" />
          <stop offset="1" stop-color="#c0a146" stop-opacity="0" />
        </radialGradient>
        <radialGradient id="sun" cx="31%" cy="25%" r="78%">
          <stop stop-color="#fff3c7" />
          <stop offset=".28" stop-color="#e8c76b" />
          <stop offset=".64" stop-color="#bc8a2d" />
          <stop offset=".87" stop-color="#77501b" />
          <stop offset="1" stop-color="#2c2013" />
        </radialGradient>
        <radialGradient id="p1" cx="25%" cy="25%">
          <stop stop-color="#f8e8bb" />
          <stop offset=".55" stop-color="#b79850" />
          <stop offset="1" stop-color="#4e3920" />
        </radialGradient>
        <radialGradient id="p2" cx="22%" cy="22%">
          <stop stop-color="#f39665" />
          <stop offset=".5" stop-color="#b64528" />
          <stop offset="1" stop-color="#381a16" />
        </radialGradient>
        <pattern id="dots" width="6" height="6" patternUnits="userSpaceOnUse">
          <circle cx="2" cy="2" r=".7" fill="#1f1a17" opacity=".42" />
        </pattern>
        <clipPath id="planetclip">
          <circle cx="400" cy="360" r="118" />
        </clipPath>
      </defs>
      <circle class={flare} cx="400" cy="360" r="282" fill="url(#halo)" />
      <g stroke="#c0a146" fill="none">
        <circle cx="400" cy="360" r="145" opacity=".25" stroke-dasharray="2 7" />
        <circle cx="400" cy="360" r="185" opacity=".48" />
        <circle cx="400" cy="360" r="244" opacity=".35" stroke-dasharray="5 6" />
        <circle cx="400" cy="360" r="305" opacity=".42" />
        <circle cx="400" cy="360" r="342" opacity=".20" stroke-dasharray="1 6" />
      </g>
      <g opacity=".5" stroke="#c0a146" fill="none">
        <path d="M400 7V713M47 360H753" stroke-dasharray="2 9" />
        <path d="M400 18v21m0 642v21M58 360h22m640 0h22" stroke-width="3" />
      </g>
      <g class={scan}>
        <path
          d="M400 18A342 342 0 0 1 710 215"
          stroke="#f3ead6"
          opacity=".65"
          stroke-width="2"
          fill="none"
        />
        <path d="M400 18l-8 14h16z" fill="#f3ead6" />
      </g>
      <g class={orbit} style={{ "--speed": "16s", "--angle": "205deg" }}>
        <circle cx="585" cy="360" r="15" fill="url(#p1)" />
        <circle cx="585" cy="360" r="21" stroke="#c0a146" fill="none" opacity=".55" />
      </g>
      <g class={cx(orbit, orbitReverse)} style={{ "--speed": "29s", "--angle": "325deg" }}>
        <circle cx="644" cy="360" r="29" fill="url(#p2)" />
        <ellipse
          cx="644"
          cy="360"
          rx="41"
          ry="11"
          transform="rotate(-27 644 360)"
          stroke="#edb997"
          fill="none"
          opacity=".7"
        />
      </g>
      <g class={orbit} style={{ "--speed": "41s", "--angle": "110deg" }}>
        <circle cx="705" cy="360" r="41" fill="url(#p1)" />
        <ellipse
          cx="705"
          cy="360"
          rx="60"
          ry="13"
          transform="rotate(-38 705 360)"
          stroke="#d8be79"
          fill="none"
          stroke-width="2"
        />
        <circle cx="705" cy="360" r="48" stroke="#c0a146" opacity=".25" fill="none" />
      </g>
      <g class={cx(orbit, orbitReverse)} style={{ "--speed": "53s", "--angle": "250deg" }}>
        <circle cx="742" cy="360" r="9" fill="#e8d5a3" />
        <circle cx="742" cy="360" r="14" stroke="#c0a146" fill="none" />
      </g>
      <circle cx="400" cy="360" r="118" fill="url(#sun)" stroke="#e3c675" stroke-width="1.5" />
      <g clip-path="url(#planetclip)">
        <path
          d="M245 290Q405 360 550 260M245 323Q400 390 553 302M244 365Q402 421 556 353M245 405Q405 470 551 390M245 438Q410 501 555 430"
          stroke="#5d3d18"
          stroke-width="19"
          fill="none"
          opacity=".18"
        />
        <path
          d="M245 310Q400 350 555 290M245 400Q400 449 555 384"
          stroke="#fff0c3"
          stroke-width="7"
          fill="none"
          opacity=".18"
        />
        <circle cx="400" cy="360" r="118" fill="url(#dots)" opacity=".55" />
      </g>
      <g transform="rotate(-30 400 360)" fill="none">
        <ellipse
          cx="400"
          cy="360"
          rx="200"
          ry="44"
          stroke="#f2d790"
          opacity=".18"
          stroke-width="14"
        />
        <path d="M200 360A200 44 0 0 0 600 360" stroke="#f3e3b7" stroke-width="3" opacity=".95" />
        <path d="M210 360A190 35 0 0 0 590 360" stroke="#c0a146" stroke-width="7" opacity=".7" />
      </g>
      <path d="M510 273l35-40h70" fill="none" stroke="#ead39b" opacity=".7" />
      <text x="549" y="225" fill="#ead39b" font-size="10" letter-spacing="2">
        ORBIT / CORE
      </text>
      <path d="M250 510l-40 38h-68" fill="none" stroke="#ead39b" opacity=".6" />
      <text x="142" y="564" fill="#ead39b" font-size="10" letter-spacing="2">
        ACADEMIC SYSTEM
      </text>
    </svg>
  );
}

export function Starfield(): JSX.Element {
  return (
    <div class={starfield} aria-hidden="true">
      <For each={Array.from({ length: 100 }, (_, i) => i)}>
        {(_item, index) => {
          const i = index();
          return (
            <i
              class={star}
              style={{
                left: `${(i * 73.117) % 100}%`,
                top: `${(i * 39.173) % 100}%`,
                width: i % 9 === 0 ? "3px" : "1px",
                height: i % 9 === 0 ? "3px" : "1px",
                opacity: 0.18 + (i % 7) * 0.1,
              }}
            />
          );
        }}
      </For>
    </div>
  );
}

export function RoleCards(): JSX.Element {
  return (
    <div class={roles}>
      <For each={Object.entries(ROLES)}>
        {([key, r], i) => (
          <button type="button" class={rolecard} data-action={`demo:${key}`}>
            <span class={num}>0{i() + 1}</span>
            <div>
              <h3>{r.name}</h3>
              <p>{r.desc}</p>
            </div>
            <span class={arrow}>Buka demo ↗</span>
          </button>
        )}
      </For>
    </div>
  );
}
