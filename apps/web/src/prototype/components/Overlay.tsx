// @impl:PORT-07
import { createEffect, type JSX, Show } from "solid-js";
import { css } from "../../../styled-system/css";
import type { DemoStore } from "../services/demo-store";

const overlay = css({
  position: "fixed",
  inset: 0,
  zIndex: 20,
  background: "#0009",
  display: "flex",
  justifyContent: "flex-end",
  alignItems: "stretch",
});

const sheetClass = css({
  background: "#211b17",
  borderLeft: "1px solid var(--orbit-colors-orbit-gold)",
  padding: 24,
  width: "min(460px,100%)",
  overflow: "auto",
  animation: "slide 0.3s ease-out",
});

const sheetHeader = css({
  display: "flex",
  justifyContent: "space-between",
  alignItems: "center",
});

const h2Class = css({
  fontSize: "30px",
  margin: "18px 0",
});

const mono = css({
  fontSize: "11px",
  letterSpacing: "0.09em",
  textTransform: "uppercase",
  color: "orbit.gold",
  fontWeight: 700,
});

const ghost = css({
  background: "transparent",
  minHeight: 44,
  minWidth: 44,
  color: "orbit.muted",
  cursor: "pointer",
});

const toastClass = css({
  position: "fixed",
  zIndex: 40,
  right: 20,
  bottom: 24,
  maxWidth: "min(380px,calc(100% - 40px))",
  padding: 16,
  background: "orbit.surface",
  borderLeft: "4px solid var(--orbit-colors-orbit-green)",
  boxShadow: "0 10px 35px #0008",
  animation: "enter 0.2s",
  pointerEvents: "none",
});

export function Dialog(props: { store: DemoStore; children: JSX.Element }): JSX.Element {
  let wasOpen = false;
  let lastFocus: HTMLElement | null = null;

  createEffect(() => {
    const current = props.store.sheet();
    if (typeof document === "undefined") {
      return;
    }
    if (current && !wasOpen) {
      lastFocus = document.activeElement as HTMLElement;
      const app = document.querySelector("#app") as HTMLElement | null;
      const skip = document.querySelector(".skip-link") as HTMLElement | null;
      if (app) {
        app.inert = true;
      }
      if (skip) {
        skip.inert = true;
      }
      document.body.classList.add("dialog-open");
      queueMicrotask(() => {
        (document.querySelector('#layer [role="dialog"] button') as HTMLElement | null)?.focus({
          preventScroll: true,
        });
      });
    }
    if (!current && wasOpen) {
      const app = document.querySelector("#app") as HTMLElement | null;
      const skip = document.querySelector(".skip-link") as HTMLElement | null;
      if (app) {
        app.inert = false;
      }
      if (skip) {
        skip.inert = false;
      }
      document.body.classList.remove("dialog-open");
      if (lastFocus?.isConnected) {
        lastFocus.focus();
      } else {
        const main = document.querySelector("#main") as HTMLElement | null;
        if (main) {
          main.focus();
        }
      }
      lastFocus = null;
    }
    wasOpen = !!current;
  });

  return (
    <div id="layer">
      <Show when={props.store.sheet()}>
        {(sheet) => (
          <div class={overlay} data-action="backdrop">
            <section
              class={sheetClass}
              role="dialog"
              aria-modal="true"
              aria-labelledby="dialog-title"
            >
              <div class={sheetHeader}>
                <span class={mono}>ORBIT / DETAIL</span>
                <button type="button" class={ghost} data-action="close" aria-label="Tutup">
                  ✕
                </button>
              </div>
              <h2 class={h2Class} id="dialog-title">
                {sheet().title}
              </h2>
              {props.children}
            </section>
          </div>
        )}
      </Show>
    </div>
  );
}

export function Toast(props: { store: DemoStore }): JSX.Element {
  return (
    <div id="toast" role="status" aria-live="polite">
      <Show when={props.store.toastMessage()}>
        {(msg) => <div class={toastClass}>{msg()}</div>}
      </Show>
    </div>
  );
}
