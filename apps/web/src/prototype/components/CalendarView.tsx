// @impl:PORT-03
import { For, type JSX, Show } from "solid-js";
import { css, cx } from "../../../styled-system/css";
import { COURSES, DAYS, ROLES, TOTAL_WEEKS } from "../domain/data";
import type { DemoStore } from "../services/demo-store";
import { courseLabel } from "../services/demo-store";
import { ListRow, Metric, Mono, OrbitButton, Panel } from "../ui/primitives";

const pageHead = css({
  margin: "12px 0 28px",
  display: "flex",
  justifyContent: "space-between",
  alignItems: "flex-end",
  gap: "15px",
});
const gold = css({ color: "orbit.gold" });
const h1 = css({
  fontFamily: "display",
  fontWeight: "800",
  fontSize: "clamp(32px,5vw,62px)",
  lineHeight: ".95",
  letterSpacing: "-.065em",
  textTransform: "uppercase",
});
const metricGrid = css({
  display: "grid",
  gridTemplateColumns: "repeat(3,1fr)",
  gap: "12px",
  margin: "16px 0 24px",
});
const banner = css({
  display: "flex",
  justifyContent: "space-between",
  gap: "16",
  background: "#302719",
  borderLeftWidth: "4px",
  borderLeftStyle: "solid",
  borderLeftColor: "orbit.gold",
  padding: "20px",
  margin: "18px 0",
});
const calendarControls = css({
  display: "flex",
  gap: "8",
  justifyContent: "space-between",
  alignItems: "center",
  flexWrap: "wrap",
  margin: "18px 0",
});
const weekCtl = css({ display: "flex", alignItems: "center", gap: "8" });
const seg = css({ display: "flex", gap: "2", background: "#1d1814", padding: "3px" });
const segButton = css({
  background: "transparent",
  padding: "8px 13px",
  color: "orbit.muted",
  minHeight: "44px",
});
const segButtonActive = css({
  background: "orbit.gold",
  color: "orbit.ink",
  fontWeight: "800",
});
const dayrow = css({
  display: "grid",
  gridTemplateColumns: "repeat(5,1fr)",
  gap: "5px",
  marginBottom: "10px",
});
const dayButton = css({
  background: "orbit.surface",
  padding: "10px",
  color: "orbit.muted",
  minHeight: "44px",
});
const dayButtonActive = css({ background: "orbit.gold", color: "orbit.ink" });
const timeline = css({
  position: "relative",
  display: "grid",
  gridTemplateColumns: "65px 1fr",
  background: "#1d1814",
  borderWidth: "1px",
  borderStyle: "solid",
  borderColor: "orbit.line",
  overflow: "hidden",
});
const timelineWeekly = css({ gridTemplateColumns: "65px repeat(5,minmax(0,1fr))" });
const timecol = css({ position: "relative", height: "792px" });
const track = css({
  position: "relative",
  height: "792px",
  borderLeftWidth: "1px",
  borderLeftStyle: "solid",
  borderLeftColor: "orbit.line",
  background:
    "repeating-linear-gradient(to bottom,transparent 0,transparent 71px,#51483b80 71px,#51483b80 72px)",
});
const hour = css({
  position: "absolute",
  width: "100%",
  borderTop: "1px solid #51483b90",
  fontSize: "11px",
  color: "orbit.muted",
  padding: "3px 7px",
});
const event = css({
  position: "absolute",
  left: "3px",
  right: "3px",
  textAlign: "left",
  background: "#4b3e26",
  borderLeftWidth: "4px",
  borderLeftStyle: "solid",
  borderLeftColor: "orbit.gold",
  padding: "9px 10px",
  overflow: "hidden",
  zIndex: 1,
  "&:hover": { background: "#64512f" },
});
const eventSmall = css({ color: "#e2cc97", fontSize: "11px" });
const eventStrong = css({ fontSize: "14px" });
const eventRoom = css({ color: "#e1d8c7", fontSize: "11px" });
const blackout = css({
  position: "absolute",
  width: "100%",
  background:
    "repeating-linear-gradient(-45deg,#4c453b66 0,#4c453b66 2px,#25211d66 2px,#25211d66 9px)",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  color: "orbit.muted",
  fontSize: "11px",
});
const srOnly = css({
  position: "absolute",
  width: "1px",
  height: "1px",
  overflow: "hidden",
  clipPath: "inset(50%)",
  whiteSpace: "nowrap",
});
const weeklyScroll = css({ overflowX: "auto" });
const weeklyInner = css({ minWidth: "590px" });
const weekHeading = css({
  display: "grid",
  gridTemplateColumns: "65px repeat(5,minmax(0,1fr))",
  marginBottom: "8px",
});
const dayHeading = css({
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  fontSize: "12px",
  minHeight: "44px",
  background: "orbit.surface",
  color: "orbit.paper",
});

export function BlackoutBand(props: { day: number; weekly: boolean }): JSX.Element {
  return (
    <div
      class={blackout}
      style={{
        top: props.day === 4 ? "324px" : "360px",
        height: props.day === 4 ? "144px" : "72px",
      }}
    >
      <Show
        when={!props.weekly}
        fallback={<span class={srOnly}>Waktu istirahat, tidak tersedia</span>}
      >
        Istirahat / blackout
      </Show>
    </div>
  );
}

export function gridCalendar(props: { store: DemoStore }): JSX.Element {
  const st = props.store.state();
  const mode = st.mode;
  const day = st.day;
  const hours = Array.from({ length: 11 }, (_, i) => i);
  const ds = mode === "weekly" ? [0, 1, 2, 3, 4] : [day];

  return (
    <div
      class={weeklyScroll}
      role="region"
      aria-label="Kalender mingguan, dapat digulir horizontal"
    >
      <div class={weeklyInner}>
        <div class={weekHeading}>
          <span />
          {DAYS.map((d) => (
            <span class={dayHeading}>{d}</span>
          ))}
        </div>
        <div class={cx(timeline, mode === "weekly" && timelineWeekly)}>
          <div class={timecol}>
            <For each={hours}>
              {(i) => (
                <div class={hour} style={{ top: `${i * 72}px` }}>
                  {String(i + 7).padStart(2, "0")}:00
                </div>
              )}
            </For>
          </div>
          <For each={ds}>
            {(d) => {
              const coursesForDay = COURSES.filter((c) => c.d === d);
              return (
                <div class={track} role="group" aria-label={DAYS[d]}>
                  <BlackoutBand day={d} weekly={mode === "weekly"} />
                  <For each={coursesForDay}>
                    {(c) => (
                      <button
                        type="button"
                        class={event}
                        data-action={`course:${COURSES.indexOf(c)}`}
                        aria-label={`${c.n}, ${DAYS[d]}, ${courseLabel(c)}, ${c.r}, kelas RA`}
                        style={{
                          top: `${(c.start - 420) * 1.2}px`,
                          height: `${c.dur * 1.2}px`,
                        }}
                      >
                        <small class={eventSmall}>{courseLabel(c)}</small>
                        <strong class={eventStrong}>{c.n}</strong>
                        <span class={eventRoom}>{c.r} · RA</span>
                      </button>
                    )}
                  </For>
                </div>
              );
            }}
          </For>
        </div>
      </div>
    </div>
  );
}

export function CalendarView(props: { store: DemoStore }): JSX.Element {
  const s = props.store.state();
  const role = s.role;
  const week = s.week;
  const day = s.day;
  const mode = s.mode;
  const tickets = s.tickets;

  return (
    <>
      <div class={pageHead}>
        <div>
          <Mono class={gold}>ORBIT / {ROLES[role!].name}</Mono>
          <h1 class={h1}>
            {role === "DOSEN"
              ? "Jadwal mengajar"
              : role === "MAHASISWA"
                ? "Jadwal saya"
                : "Kalender akademik"}
          </h1>
          <p>2026/2027 · Ganjil · Data ilustratif</p>
        </div>
        <OrbitButton label="Ekspor ↗" action="export" variant="secondary" />
      </div>

      {role === "DOSEN" && (
        <div class={metricGrid}>
          <Metric
            label="Pengajuan aktif"
            value={tickets.filter((t) => t.status.startsWith("Menunggu")).length}
            tone="warn"
          />
          <Metric label="Permintaan mitra" value="1" tone="info" />
        </div>
      )}

      {(role === "MAHASISWA" || role === "DOSEN") && (
        <div class={banner}>
          <div>
            <Mono class={gold}>Contoh sesi berikutnya</Mono>
            <h3>Rekayasa Perangkat Lunak</h3>
            <p>09.10–10.50 · GK1-102 · RA</p>
          </div>
          <OrbitButton label="Lihat sesi" action="course:1" variant="secondary" />
        </div>
      )}

      <div class={calendarControls}>
        <div class={weekCtl}>
          <button
            type="button"
            data-action="prev"
            aria-label="Minggu sebelumnya"
            disabled={week === 1}
          >
            ‹
          </button>
          <strong>
            Minggu {String(week).padStart(2, "0")} / {TOTAL_WEEKS}
          </strong>
          <button
            type="button"
            data-action="next"
            aria-label="Minggu berikutnya"
            disabled={week === TOTAL_WEEKS}
          >
            ›
          </button>
        </div>
        <div class={seg}>
          {[
            ["daily", "Harian"],
            ["weekly", "Mingguan"],
            ["agenda", "Agenda"],
          ].map(([k, label]) => (
            <button
              type="button"
              class={cx(segButton, mode === k ? segButtonActive : undefined)}
              data-action={`mode:${k}`}
              aria-pressed={mode === k}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {mode === "daily" && (
        <div class={dayrow}>
          {[0, 1, 2, 3, 4].map((i) => {
            const d = DAYS[i]!;
            return (
              <button
                type="button"
                class={cx(dayButton, day === i ? dayButtonActive : undefined)}
                data-action={`day:${i}`}
                aria-pressed={day === i}
              >
                {d.slice(0, 3)}
                <br />
                {i + 1}
              </button>
            );
          })}
        </div>
      )}

      {mode === "agenda" && (
        <Panel>
          <For each={COURSES}>
            {(c) => (
              <ListRow
                title={c.n}
                description={`${DAYS[c.d]} · ${courseLabel(c)} · ${c.r}`}
                action={
                  <OrbitButton
                    label="Detail"
                    action={`course:${COURSES.indexOf(c)}`}
                    variant="secondary"
                  />
                }
              />
            )}
          </For>
        </Panel>
      )}

      {mode !== "daily" && mode !== "agenda" && gridCalendar({ store: props.store })}
    </>
  );
}
