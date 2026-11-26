import { For, type JSX } from "solid-js";
import { css, cx } from "../../../styled-system/css";
import { ROLES } from "../domain/data";
import type { DemoStore } from "../services/demo-store";
import { Field, Mono, OrbitButton } from "../ui/primitives";
import { Logo } from "./Chrome";

const top = css({
  height: "78px",
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  gap: "20px",
  padding: "0 clamp(20px,5vw,80px)",
  borderBottom: "1px solid #c0a14627",
  background: "#15110eea",
});

const pageEnter = css({
  animation: "enter 0.4s ease-out",
});

const login = css({
  maxWidth: "520px",
  margin: "0 auto",
  padding: "44px 24px",
});

const goldText = css({
  color: "orbit.gold",
});

const muted = css({
  color: "orbit.muted",
});

const panelSpaced = css({
  background: "orbit.surface",
  borderWidth: "1px",
  borderStyle: "solid",
  borderColor: "orbit.line",
  padding: "20px",
  marginTop: "24px",
});

const subheading = css({
  fontSize: "24px",
  marginTop: "28px",
});

const demoGrid = css({
  display: "grid",
  gridTemplateColumns: "repeat(2, 1fr)",
  gap: "10px",
  marginTop: "18px",
});

const demoBtn = css({
  background: "#302922",
  borderWidth: "1px",
  borderStyle: "solid",
  borderColor: "orbit.line",
  padding: "12px",
  textAlign: "left",
  minHeight: "44px",
  cursor: "pointer",
  color: "inherit",
  "&:hover": {
    borderColor: "orbit.gold",
    color: "orbit.gold",
  },
});

export function Login(props: { store: DemoStore }): JSX.Element {
  return (
    <>
      <header class={top}>
        <Logo />
        <OrbitButton label="Back" action="home" variant="secondary" />
      </header>
      <main id="main" tabIndex={-1} class={cx(login, pageEnter)}>
        <Mono class={goldText}>System access / 01</Mono>
        <h1>
          SIGN IN
          <br />
          TO ORBIT.
        </h1>
        <p class={muted}>Local prototype. Do not enter real credentials.</p>
        <div class={panelSpaced}>
          <Field
            id="username"
            label="Demo username"
            {...(props.store.errors().username ? { error: props.store.errors().username } : {})}
          >
            <input
              id="username"
              placeholder="student / lecturer / head of study program / academic affairs"
              autocomplete="username"
              aria-describedby="username-error"
              {...(props.store.errors().username ? { "aria-invalid": "true" as const } : {})}
            />
          </Field>
          <OrbitButton label="Sign in to demo account" action="demoLogin" />
          <p class={muted}>
            Production password recovery is handled by authorized staff. No real authentication
            here.
          </p>
        </div>
        <h2 class={subheading}>Demo accounts</h2>
        <div class={demoGrid}>
          <For each={Object.entries(ROLES)}>
            {([key, r]) => (
              <button type="button" class={demoBtn} data-action={`demo:${key}`}>
                <strong>{r.name}</strong>
                <br />
                <small>{r.desc}</small>
              </button>
            )}
          </For>
        </div>
      </main>
    </>
  );
}
