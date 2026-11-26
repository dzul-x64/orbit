import { For, type JSX, Show } from "solid-js";
import { css, cx } from "../../../styled-system/css";
import { ROLES } from "../domain/data";
import type { DemoState } from "../domain/models";
import type { DemoStore } from "../services/demo-store";
import { ListRow, Metric, Mono, OrbitButton, Panel } from "../ui/primitives";
import { CalendarView } from "./CalendarView";
import { AppShell } from "./Chrome";
import { Dialog, Toast } from "./Overlay";
import { SheetContent } from "./sheets";

const pageHead = css({
  margin: "12px 0 28px",
  display: "flex",
  justifyContent: "space-between",
  alignItems: "flex-end",
  gap: "15px",
});

const headTitle = css({
  fontWeight: 800,
  fontSize: "clamp(32px,5vw,62px)",
  lineHeight: ".95",
  letterSpacing: "-0.065em",
  textTransform: "uppercase",
});

const gold = css({ color: "orbit.gold" });
const muted = css({ color: "#a8926e" });

const metricgrid = css({
  display: "grid",
  gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
  gap: "12px",
  margin: "16px 0 24px",
});

const banner = css({
  display: "flex",
  justifyContent: "space-between",
  gap: "16px",
  background: "#302719",
  borderLeft: "4px solid",
  borderColor: "orbit.gold",
  padding: "20px",
  margin: "18px 0",
});

const progress = css({ height: "8px", background: "#4b4030", margin: "14px 0" });
const progressBar = css({ height: "100%", background: "orbit.gold", transition: "width 0.3s" });

const stack = css({ display: "grid", gap: "12px" });
const split = css({ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: "16px" });

const calWrap = css({ marginTop: "20px" });

const dashboardOrbit = css({
  display: "grid",
  gridTemplateColumns: "minmax(160px,1fr) 1fr",
  alignItems: "center",
  gap: "24px",
  background: "radial-gradient(ellipse at 20% 50%,#493a23,#211b17 68%)",
  border: "1px solid",
  borderColor: "orbit.line",
  padding: "22px",
  margin: "12px 0 20px",
});

const dashboardOrbitH2 = css({ fontSize: "clamp(30px,5vw,64px)", color: "orbit.gold" });

const btn = css({
  minHeight: "44px",
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  border: "none",
  background: "orbit.gold",
  color: "#1a140c",
  fontWeight: 600,
  padding: "0 16px",
  borderRadius: 6,
  cursor: "pointer",
});

const btnSecondary = css({
  background: "transparent",
  border: "1px solid orbit.gold",
  color: "orbit.gold",
});

const orbitCircle = css({
  width: "100%",
  height: 200,
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
});

const orbiter = css({ animation: "revolve 12s linear infinite", transformOrigin: "120px 100px" });

export function Workspace(props: { store: DemoStore }): JSX.Element {
  function renderWorkspace(st: DemoState): JSX.Element {
    const role = st.role as keyof typeof ROLES;
    const allocated = Number(st.allocated ?? 0);
    const review = !!st.review;
    const published = !!st.published;
    const staged = st.staged ?? [];

    function head(title: string, p: string, action?: JSX.Element): JSX.Element {
      return (
        <div class={pageHead}>
          <div>
            <Mono class={gold}>{`ORBIT / ${ROLES[role].name}`}</Mono>
            <h1 class={headTitle}>{title}</h1>
            <p>{p}</p>
          </div>
          {action}
        </div>
      );
    }

    function content(): JSX.Element {
      switch (st.page) {
        case "Schedule":
          if (role !== "BAAK") {
            return <CalendarView store={props.store} />;
          }
          return (
            <>
              {head("Schedule editor", "Session placement · staged commit")}
              <div class={banner}>
                <strong>{300 - allocated - staged.length} sessions unallocated</strong>
                <p>{staged.length} local changes · unsaved</p>
              </div>
              <div class={stack}>
                <button type="button" class={btn} data-action="place">
                  Place session
                </button>
                <button type="button" class={cx(btn, btnSecondary)} data-action="saveDraft">
                  Save draft
                </button>
              </div>
              <Panel>
                <button type="button" class={btn} data-action="undo">
                  Undo
                </button>
                <button type="button" class={btn} data-action="redo">
                  Redo
                </button>
                <button
                  type="button"
                  class={btn}
                  data-action="submitMaster"
                  disabled={allocated !== 300 || staged.length > 0 || review || published}
                >
                  Submit to Head of Study Program
                </button>
              </Panel>
              <Panel>
                {staged.map((s) => (
                  <ListRow title={s} description="Local placement" />
                ))}
              </Panel>
              <div class={calWrap}>
                <CalendarView store={props.store} />
              </div>
            </>
          );
        case "Changes":
          return (
            <>
              {head("Changes", "Personal schedule history")}
              <Panel>
                <ListRow
                  title="Database — RA"
                  description="Incidental · Week 5 · Monday 07.00 → Wednesday 10.00"
                  action="history"
                />
              </Panel>
            </>
          );
        case "Requests":
          return (
            <>
              {head("Requests", "Monitor requests and responses")}
              <Panel>
                <div class={stack}>
                  <For each={st.tickets}>
                    {(t) => (
                      <ListRow
                        title={t.name}
                        description={`${t.type} · ${t.status}`}
                        action={`ticket:${t.id}`}
                      />
                    )}
                  </For>
                </div>
              </Panel>
            </>
          );
        case "Preferences": {
          const days = [
            "Monday",
            "Tuesday",
            "Wednesday",
            "Thursday",
            "Friday",
            "Saturday",
            "Sunday",
          ];
          const fromError = props.store.errors().from;
          return (
            <>
              {head("Preferences", "Mark teaching unavailability times")}
              <Panel>
                <div class={stack}>
                  <label for="prefday">Day</label>
                  <select id="prefday">
                    {days.map((d) => (
                      <option value={d}>{d}</option>
                    ))}
                  </select>
                </div>
                <div class={split}>
                  <div class={stack}>
                    <label for="from">Start (WIB)</label>
                    <input id="from" type="time" min="07:00" max="17:55" step="300" value="08:00" />
                  </div>
                  <div class={stack}>
                    <label for="to">End (WIB)</label>
                    <input id="to" type="time" min="07:05" max="18:00" step="300" value="10:00" />
                  </div>
                </div>
                {fromError && <p class={muted}>{fromError}</p>}
                <OrbitButton action="preference" label="Save range" />
                <div id="prefs">
                  <For each={st.pref}>
                    {(p) => <ListRow title={p} description="Not available" />}
                  </For>
                </div>
              </Panel>
            </>
          );
        }
        case "Approvals":
          return (
            <>
              {head("Approvals", "Review changes before making a decision")}
              <div class={dashboardOrbit}>
                <div class={metricgrid}>
                  {Metric({
                    label: "Tickets awaiting",
                    value: st.tickets.filter((t) => t.status.startsWith("Awaiting")).length,
                    tone: "warn",
                  })}
                  {Metric({ label: "Master schedule", value: review ? "1" : "0" })}
                </div>
              </div>
              <Panel>
                {st.tickets
                  .filter((t) => t.status !== "Awaiting peer consent")
                  .map((t) => (
                    <ListRow title={t.name} action={`ticket:${t.id}`} />
                  ))}
                {review && (
                  <ListRow
                    title="Master schedule"
                    description="300/300 sessions · 0 conflicts (simulation)"
                    action="masterReview"
                  />
                )}
              </Panel>
            </>
          );
        case "Statistics":
          return (
            <>
              {head("Statistics", "Session distribution per day · sample data")}
              <Panel>
                {[
                  { day: "Monday", v: 68 },
                  { day: "Tuesday", v: 62 },
                  { day: "Wednesday", v: 65 },
                  { day: "Thursday", v: 60 },
                  { day: "Friday", v: 45 },
                ].map((row) => (
                  <div class={stack}>
                    <span>{row.day}</span>
                    <div class={progress}>
                      <div class={progressBar} style={{ width: `${(row.v / 80) * 100}%` }} />
                    </div>
                    <strong>{row.v}</strong>
                  </div>
                ))}
              </Panel>
            </>
          );
        case "Home":
          return (
            <>
              {head("Home", "Odd Semester 2026/2027")}
              <div class={dashboardOrbit}>
                <OrbitMetric value={Math.round((allocated / 300) * 100)} />
                <div class={metricgrid}>
                  {Metric({ label: "Sessions allocated", value: `${allocated}/300` })}
                  {Metric({ label: "Unallocated", value: 300 - allocated, tone: "warn" })}
                  {Metric({ label: "Conflicts (demo)", value: 0, tone: "green" })}
                </div>
              </div>
              <Panel>
                <Mono class={gold}>
                  {published
                    ? "PUBLISHED"
                    : review
                      ? "REVIEW_KAPRODI"
                      : allocated === 300
                        ? "DRAFT_READY"
                        : "UNASSIGNED_PENDING"}
                </Mono>
                <div class={progress}>
                  <div class={progressBar} style={{ width: `${(allocated / 300) * 100}%` }} />
                </div>
                <h3>
                  {published
                    ? "Schedule published"
                    : allocated === 300
                      ? "Draft complete"
                      : "Complete session placement"}
                </h3>
                <p>{300 - allocated} sessions have no slot yet.</p>
                <div class={stack}>
                  <OrbitButton action="nav:Schedule" label="Open editor" />
                  <OrbitButton action="generator" variant="secondary" label="Run generator" />
                </div>
              </Panel>
            </>
          );
        case "Data":
          return (
            <>
              {head(
                "Master data",
                "Academic simulation data",
                <OrbitButton action="import" label="Import demo" />,
              )}
              <Panel>
                {[
                  { name: "Rooms", count: 10 },
                  { name: "Lecturers", count: 45 },
                  { name: "Courses & classes", count: 300 },
                  { name: "Student course plans", count: 2000 },
                ].map((row, i) => (
                  <ListRow
                    title={row.name}
                    description={`${row.count} sample entries`}
                    action={`entity:${i}`}
                  />
                ))}
              </Panel>
            </>
          );
        default:
          return (
            <>
              {head("Other", "Account settings and information")}
              <Panel>
                <ListRow title="Profile" description={ROLES[role]?.name ?? ""} action="profile" />
                <ListRow
                  title="Settings"
                  description="Motion intensity and atmosphere"
                  action="settings"
                />
                <ListRow title="Sign out" description="End demo account" action="home" />
              </Panel>
            </>
          );
      }
    }

    return content();
  }

  return (
    <AppShell store={props.store}>
      <Show when={props.store.state()} keyed>
        {(st) => renderWorkspace(st)}
      </Show>
      <Dialog store={props.store}>
        <SheetContent store={props.store} />
      </Dialog>
      <Toast store={props.store} />
    </AppShell>
  );
}

export function OrbitMetric(props: { value: number }): JSX.Element {
  const pct = (props.value / 100) * 358;
  return (
    <div class={dashboardOrbit}>
      <div class={orbitCircle}>
        <svg viewBox="0 0 240 200" xmlns="http://www.w3.org/2000/svg">
          <title>ORBIT / ALLOCATION</title>
          <defs>
            <radialGradient id="dg">
              <stop offset="0%" stop-color="#c0a146" stop-opacity={0.33} />
              <stop offset="100%" stop-color="#c0a146" stop-opacity={0} />
            </radialGradient>
          </defs>
          <circle cx={120} cy={100} r={95} fill="url(#dg)" />
          <circle cx={120} cy={100} r={76} stroke="#c0a146" stroke-dasharray="2 5" opacity={0.5} />
          <circle cx={120} cy={100} r={57} stroke="#4b4030" stroke-width={7} />
          <circle
            cx={120}
            cy={100}
            r={57}
            stroke="#c0a146"
            stroke-width={7}
            stroke-dasharray={`${pct} 358`}
            transform="rotate(-90 120 100)"
          />
          <ellipse
            cx={120}
            cy={100}
            rx={97}
            ry={27}
            transform="rotate(-30 120 100)"
            stroke="#e2cb8f"
            opacity={0.5}
          />
          <g class={orbiter}>
            <circle cx={196} cy={100} r={6} fill="#f3ead6" />
          </g>
          <text
            x={120}
            y={108}
            text-anchor="middle"
            fill="#f3ead6"
            font-size="27"
            font-weight="900"
          >
            {props.value}%
          </text>
        </svg>
      </div>
      <div>
        <Mono>ORBIT / ALLOCATION</Mono>
        <h2 class={dashboardOrbitH2}>{props.value}%</h2>
        <p class={muted}>Session allocation completeness in the simulation dataset.</p>
      </div>
    </div>
  );
}
