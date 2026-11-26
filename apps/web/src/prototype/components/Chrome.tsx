// @impl:PORT-02

import { For, type JSX, Show } from "solid-js";
import { css, cx } from "../../../styled-system/css";
import { ROLES, SYMBOLS } from "../domain/data";
import type { DemoStore } from "../services/demo-store";

const svgFocusable = { focusable: "false" };

const shell = css({ position: "relative" });

const skipLink = css({
  position: "fixed",
  top: "8px",
  left: "8px",
  zIndex: 200,
  bg: "orbit.gold",
  color: "orbit.ink",
  fontWeight: 700,
  padding: "12px 16px",
  transform: "translateY(-160%)",
  "&:focus": { transform: "none" },
});

const appHeader = css({
  position: "sticky",
  top: 0,
  zIndex: 8,
  bg: "#191512f5",
  borderBottom: "1px solid var(--orbit-colors-orbit-line)",
  height: "68px",
  padding: "0 24px",
  display: "flex",
  justifyContent: "space-between",
  alignItems: "center",
  gap: "12px",
});

const headTools = css({ display: "flex", alignItems: "center", gap: "12px" });

const status = css({
  fontSize: "11px",
  color: "orbit.green",
  display: "flex",
  alignItems: "center",
  gap: "6px",
});

const dot = css({
  width: "7px",
  height: "7px",
  borderRadius: "full",
  backgroundColor: "currentColor",
  display: "inline-block",
});

const ghost = css({
  bg: "transparent",
  padding: "10px 14px",
  color: "orbit.muted",
  minHeight: "44px",
});

const motionControl = css({});

const symbol = css({ fontSize: "18px", lineHeight: 1 });

const sidebar = css({
  position: "fixed",
  top: "68px",
  bottom: 0,
  width: "230px",
  bg: "orbit.ink",
  borderRight: "1px solid var(--orbit-colors-orbit-line)",
  padding: "28px 12px",
  zIndex: 5,
  display: "flex",
  flexDirection: "column",
  gap: "6px",
});

const roleLabel = css({ color: "orbit.paper", fontWeight: "750" });

const mono = css({
  fontFamily: "body",
  fontSize: "11px",
  lineHeight: "1.4",
  letterSpacing: ".09em",
  textTransform: "uppercase",
  fontWeight: "700",
});

const navBtn = css({
  bg: "transparent",
  textAlign: "left",
  padding: "13px 15px",
  fontWeight: "750",
  display: "flex",
  gap: "10px",
  alignItems: "center",
  color: "orbit.muted",
  minHeight: "44px",
});

const activeNav = css({
  bg: "orbit.gold",
  color: "orbit.ink",
  clipPath: "polygon(0 0,100% 0,94% 100%,0 100%)",
});

const exit = css({ marginTop: "auto" });

const main = css({
  marginLeft: "230px",
  padding: "28px clamp(20px,4vw,56px) 64px",
  maxWidth: "1600px",
});

const pageEnter = css({ animation: "enter 0.4s ease-out" });

const logo = css({
  fontStyle: "italic",
  fontWeight: 800,
  fontSize: "33px",
  fontFamily: "display",
  letterSpacing: "-0.10em",
  transform: "skew(-5deg)",
  display: "inline-flex",
  alignItems: "center",
  gap: "10px",
  minHeight: "44px",
});

export function Logo(props: { class?: string }): JSX.Element {
  return (
    <a class={cx(logo, props.class)} data-action="home" aria-label="ORBIT home" href="#main">
      <svg viewBox="0 0 48 48" aria-hidden="true" {...svgFocusable}>
        <circle cx="24" cy="24" r="13" fill="#c0a146" />
        <ellipse
          cx="24"
          cy="24"
          rx="23"
          ry="8"
          transform="rotate(-35 24 24)"
          stroke="#f3ead6"
          stroke-width="2.5"
          fill="none"
        />
        <circle cx="42" cy="10" r="3.5" fill="#da251c" />
      </svg>
      ORBIT
    </a>
  );
}

export function AppShell(props: { store: DemoStore; children: JSX.Element }): JSX.Element {
  return (
    <div class={shell}>
      <a class={skipLink} href="#main">
        Skip to main content
      </a>
      <header class={appHeader}>
        <Logo />
        <div class={headTools}>
          <span class={status}>
            <span class={dot} /> Local demo
          </span>
          <button type="button" class={cx(ghost, motionControl)} data-action="motion">
            {props.store.motionOff() ? "Resume motion" : "Pause motion"}
          </button>
          <button
            type="button"
            class={ghost}
            aria-label="Notifications"
            data-action="notifications"
          >
            ♧ {props.store.state().notesRead ? "" : "1"}
          </button>
          <button type="button" class={ghost} aria-label="Profile" data-action="profile">
            ◉
          </button>
        </div>
      </header>
      <Show when={props.store.state().role}>
        {(role) => {
          const roleInfo = ROLES[role()]!;
          return (
            <nav class={sidebar} aria-label="Navigasi utama">
              <div class={cx(roleLabel, mono)}>
                {roleInfo.name}
                <br />
                <small>Workspace / demo</small>
              </div>
              <For each={ROLES[role()]!.nav}>
                {(n) => (
                  <button
                    type="button"
                    class={cx(navBtn, props.store.state().page === n && activeNav)}
                    data-action={`nav:${n}`}
                    {...(props.store.state().page === n ? { "aria-current": "page" } : {})}
                  >
                    <span class={symbol} aria-hidden="true">
                      {SYMBOLS[n as keyof typeof SYMBOLS]}
                    </span>
                    {n}
                  </button>
                )}
              </For>
              <button type="button" class={cx(navBtn, exit)} data-action="home">
                ↗ Exit demo
              </button>
            </nav>
          );
        }}
      </Show>
      <main class={cx(main, pageEnter)} id="main" tabIndex={-1}>
        {props.children}
      </main>
    </div>
  );
}
