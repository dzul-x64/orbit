// @impl:PORT-01
import { type JSX, Show } from "solid-js";
import { render } from "solid-js/web";
import { css } from "../styled-system/css";
import { FocusManager } from "./prototype/components/FocusManager";
import { Landing } from "./prototype/components/Landing";
import { Login } from "./prototype/components/Login";
import { Workspace } from "./prototype/components/Workspace";
import { createDemoStore } from "./prototype/services/demo-store";

const store = createDemoStore();
const wipe = css({
  position: "fixed",
  inset: 0,
  zIndex: 100,
  pointerEvents: "none",
  background: "orbit.gold",
  transform: "translateX(-120%) skew(-15deg)",
  opacity: 0,
});

const App = (): JSX.Element => {
  const page = () => store.state().page;
  const inWorkspace = () =>
    page() !== "landing" && page() !== "login" && store.state().role !== null;
  return (
    <>
      <FocusManager store={store} />
      <Show when={page() === "landing"}>
        <Landing store={store} />
      </Show>
      <Show when={page() === "login"}>
        <Login store={store} />
      </Show>
      <Show when={inWorkspace()}>
        <Workspace store={store} />
      </Show>
      <div id="wipe" class={wipe} aria-hidden="true" />
    </>
  );
};

render(() => <App />, document.getElementById("app") as HTMLElement);
