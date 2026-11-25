import { createEffect, type JSX, onCleanup, onMount } from "solid-js";
import { runAction } from "../services/action-bridge";
import type { DemoStore } from "../services/demo-store";

export function FocusManager(props: { store: DemoStore }): JSX.Element {
  const onClick = (e: Event): void => {
    const target = e.target as HTMLElement;
    const el = target.closest("[data-action]") as HTMLElement | null;
    if (!el || (el as HTMLButtonElement).disabled) {
      return;
    }
    const action = el.dataset.action;
    if (!action) {
      return;
    }
    if (action === "backdrop" && target !== el) {
      return;
    }
    e.preventDefault();
    runAction(props.store, action);
  };

  const onInput = (e: Event): void => {
    const t = e.target as HTMLElement;
    if (t.getAttribute("aria-invalid") === "true") {
      t.removeAttribute("aria-invalid");
      props.store.clearError(t.id);
    }
  };

  const onKeydown = (e: KeyboardEvent): void => {
    if (e.key === "Enter" && (e.target as HTMLElement).id === "username") {
      e.preventDefault();
      runAction(props.store, "demoLogin");
      return;
    }
    if (e.key === "Escape" && props.store.sheet()) {
      runAction(props.store, "close");
    }
    if (e.key === "Tab") {
      const dialog = document.querySelector('#layer [role="dialog"]');
      if (!dialog) {
        return;
      }
      const focusables = Array.from(
        dialog.querySelectorAll(
          "button:not(:disabled),input:not(:disabled),select:not(:disabled),textarea:not(:disabled),a[href]",
        ),
      ) as HTMLElement[];
      if (focusables.length === 0) {
        return;
      }
      const first = focusables[0]!;
      const last = focusables[focusables.length - 1]!;
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
  };

  onMount(() => {
    if (typeof document === "undefined") {
      return;
    }
    document.addEventListener("click", onClick);
    document.addEventListener("input", onInput);
    document.addEventListener("keydown", onKeydown);
  });

  onCleanup(() => {
    if (typeof document === "undefined") {
      return;
    }
    document.removeEventListener("click", onClick);
    document.removeEventListener("input", onInput);
    document.removeEventListener("keydown", onKeydown);
  });

  createEffect(() => {
    if (typeof document === "undefined") {
      return;
    }
    const reduced =
      typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;
    const off = props.store.motionOff();
    for (const node of document.querySelectorAll('[data-action="motion"]')) {
      const el = node as HTMLElement;
      el.textContent = reduced
        ? "Gerak minimal (perangkat)"
        : off
          ? "Lanjutkan gerak"
          : "Jeda gerak";
      (el as HTMLButtonElement).disabled = reduced;
      el.setAttribute("aria-pressed", String(off || reduced));
    }
    const heading = document.querySelector("#main h1");
    document.title = `${(heading?.textContent ?? "ORBIT").trim().replace(/\s+/g, " ")} | ORBIT`;
  });

  return null;
}
