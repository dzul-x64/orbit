// @impl:PORT-04
import { For, type JSX, Show } from "solid-js";
import { css } from "../../../styled-system/css";
import { COURSES, DAYS, ROLES, SEED } from "../domain/data";
import type { DemoStore } from "../services/demo-store";
import { courseLabel, formatMinute } from "../services/demo-store";
import { Field, ListRow, Mono, OrbitButton, Panel } from "../ui/primitives";

const stack = css({ display: "grid", gap: 12 });
const muted = css({ color: "orbit.muted" });
const green = css({ color: "orbit.green" });
const ringload = css({
  width: 90,
  height: 90,
  borderWidth: 2,
  borderStyle: "dashed",
  borderColor: "orbit.gold",
  borderRadius: "50%",
  animation: "revolve 3s linear infinite",
});
const pill = css({
  display: "inline-flex",
  alignItems: "center",
  gap: 6,
  padding: "2px 8px",
  borderRadius: "9999px",
  borderWidth: 1,
  borderStyle: "solid",
  borderColor: "orbit.muted",
  color: "orbit.muted",
  fontSize: 12,
});

export const SheetContent = (props: { store: DemoStore }): JSX.Element => {
  const kind = props.store.sheet()?.kind;
  return (
    <>
      <Show when={kind === "course"}>
        <CourseSheet store={props.store} />
      </Show>
      <Show when={kind === "proposalReschedule"}>
        <ProposalSheet store={props.store} />
      </Show>
      <Show when={kind === "proposalSwap"}>
        <ProposalSheet store={props.store} />
      </Show>
      <Show when={kind === "preview"}>
        <PreviewSheet store={props.store} />
      </Show>
      <Show when={kind === "ticket"}>
        <TicketSheet store={props.store} />
      </Show>
      <Show when={kind === "history"}>
        <HistorySheet store={props.store} />
      </Show>
      <Show when={kind === "notifications"}>
        <NotificationSheet store={props.store} />
      </Show>
      <Show when={kind === "profile"}>
        <ProfileSheet store={props.store} />
      </Show>
      <Show when={kind === "settings"}>
        <SettingsSheet store={props.store} />
      </Show>
      <Show when={kind === "export"}>
        <ExportSheet store={props.store} />
      </Show>
      <Show when={kind === "generator"}>
        <GeneratorSheet store={props.store} />
      </Show>
      <Show when={kind === "generating"}>
        <GeneratingSheet store={props.store} />
      </Show>
      <Show when={kind === "place"}>
        <PlaceSheet store={props.store} />
      </Show>
      <Show when={kind === "saveDraft"}>
        <SaveDraftSheet store={props.store} />
      </Show>
      <Show when={kind === "unsaved"}>
        <UnsavedSheet store={props.store} />
      </Show>
      <Show when={kind === "import"}>
        <ImportSheet store={props.store} />
      </Show>
      <Show when={kind === "validateImport"}>
        <ValidateImportSheet store={props.store} />
      </Show>
      <Show when={kind === "entity"}>
        <EntitySheet store={props.store} />
      </Show>
      <Show when={kind === "masterReview"}>
        <MasterReviewSheet store={props.store} />
      </Show>
    </>
  );
};

export const CourseSheet = (props: { store: DemoStore }): JSX.Element => {
  const s = props.store.state();
  const sheet = props.store.sheet();
  const i = sheet?.courseIndex ?? 0;
  const c = COURSES[i];
  if (!c) {
    return null;
  }
  return (
    <Panel>
      <Mono>{c.code} / RA</Mono>
      <h3>{courseLabel(c)} WIB</h3>
      <p>
        {DAYS[c.d]} · {c.r} · Week {s.week}
      </p>
      <p class={muted}>{c.dur} minutes · Sample schedule</p>
      {s.role === "DOSEN" && (
        <div class={stack}>
          <OrbitButton label="Request change" action={`reschedule:${i}`} />
          <OrbitButton label="Request swap" action={`swap:${i}`} variant="secondary" />
        </div>
      )}
    </Panel>
  );
};

export const ProposalSheet = (props: { store: DemoStore }): JSX.Element => {
  const sheet = props.store.sheet();
  const i = sheet?.courseIndex ?? 0;
  const swap = !!sheet?.swap;
  const c = COURSES[i];
  if (!c) {
    return null;
  }
  return (
    <Panel>
      <strong>{c.n}</strong>
      <p class={muted}>
        From: {DAYS[c.d]} · {courseLabel(c)} · {c.r}
      </p>
      <Field id="scope" label="Scope">
        <select id="scope">
          <option>Incidental</option>
          <option>Permanent</option>
        </select>
      </Field>
      <Field
        id="target"
        label={swap ? "Partner session (valid example)" : "Recommended slot (example)"}
      >
        <select id="target">
          <option>Wednesday · 13.00–{formatMinute(780 + c.dur)} · GK1-102</option>
          <option>Thursday · 07.00–{formatMinute(420 + c.dur)} · GK1-103</option>
        </select>
      </Field>
      <p class={muted}>
        Original schedule stays in effect until approval. Live validation is not connected to the
        server.
      </p>
      <OrbitButton label="Review request" action={`preview:${i}:${swap ? 1 : 0}`} />
    </Panel>
  );
};

export const TicketSheet = (props: { store: DemoStore }): JSX.Element => {
  const s = props.store.state();
  const sheet = props.store.sheet();
  const t = s.tickets.find((x) => x.id === sheet?.ticketId);
  if (!t) {
    return null;
  }
  return (
    <Panel>
      <span class={pill}>{t.status}</span>
      <small>BEFORE</small>
      <p>{t.from}</p>
      <br />
      <small>AFTER</small>
      <p>{t.to}</p>
      <p class={muted}>{t.type} · Simulation schedule</p>
      {t.status.startsWith("Awaiting") ? (
        s.role === "KAPRODI" ? (
          <>
            <Field
              id="reason"
              label="Rejection reason (required when rejecting)"
              error={props.store.errors().reason ?? ""}
            >
              <textarea id="reason" />
            </Field>
            <div class={stack}>
              <OrbitButton label="Approve" action={`decision:${t.id}:1`} />
              <OrbitButton label="Reject" action={`decision:${t.id}:0`} variant="secondary" />
            </div>
          </>
        ) : (
          <OrbitButton label="Cancel request" action={`cancel:${t.id}`} variant="secondary" />
        )
      ) : null}
    </Panel>
  );
};

const PreviewSheet = (props: { store: DemoStore }): JSX.Element => {
  const s = props.store.state();
  const pending = s.pending;
  return (
    <Panel>
      <small>BEFORE</small>
      <p>{pending?.from ?? "-"}</p>
      <br />
      <small>AFTER</small>
      <p>{pending?.to ?? "-"}</p>
      <p class={muted}>{pending?.type === "Permanent" ? "Week 16" : `Week ${s.week} only`}</p>
      <OrbitButton label="Submit demo request" action="send" />
    </Panel>
  );
};

export const HistorySheet = (props: { store: DemoStore }): JSX.Element => {
  props.store;
  return (
    <Panel>
      <small>BEFORE</small>
      <p>Monday · 08.00–10.00 · GK1-101</p>
      <br />
      <small>AFTER</small>
      <p>Tuesday · 10.00–12.00 · GK1-102</p>
      <p class={muted}>Example history, not an actual change.</p>
    </Panel>
  );
};

export const NotificationSheet = (props: { store: DemoStore }): JSX.Element => {
  const s = props.store.state();
  return (
    <Panel>
      <span class={pill}>{s.notesRead ? "Read" : "Unread"}</span>
      <h3>Academic schedule updated</h3>
      <p class={muted}>Example local notification.</p>
      <OrbitButton label="Mark as read" action="read" />
    </Panel>
  );
};

export const ProfileSheet = (props: { store: DemoStore }): JSX.Element => {
  const s = props.store.state();
  return (
    <Panel>
      <h3>Demo account {ROLES[s.role!].name}</h3>
      <p>Computer Science · One role</p>
      <div class={stack}>
        <OrbitButton label="Settings" action="settings" />
        <OrbitButton label="Exit demo" action="home" />
      </div>
    </Panel>
  );
};

export const SettingsSheet = (props: { store: DemoStore }): JSX.Element => {
  return (
    <Panel>
      <ListRow title="Disable motion">
        <input
          type="checkbox"
          id="motionSetting"
          checked={props.store.motionOff()}
          aria-label="Disable motion"
        />
      </ListRow>
      <ListRow title="Disable ambience">
        <input
          type="checkbox"
          id="ambientSetting"
          checked={props.store.ambientOff()}
          aria-label="Disable ambience"
        />
      </ListRow>
      <OrbitButton label="Save preferences" action="saveSettings" />
      <p class={muted}>Prototype preferences saved in this browser.</p>
    </Panel>
  );
};

export const ExportSheet = (props: { store: DemoStore }): JSX.Element => {
  props.store;
  return (
    <Panel>
      <p class={muted}>
        Print sample view or download sample CSV data. Official PDF/XLSX export requires backend.
      </p>
      <div class={stack}>
        <OrbitButton label="Print view" action="print" />
        <OrbitButton label="Download sample CSV" action="csv" variant="secondary" />
      </div>
    </Panel>
  );
};

export const GeneratorSheet = (props: { store: DemoStore }): JSX.Element => {
  props.store;
  return (
    <Panel>
      <p class={muted}>Generator simulation, not the real solver.</p>
      <Field id="seed" label="Random seed">
        <input type="number" id="seed" value={SEED} />
      </Field>
      <div class={stack}>
        <p>✔ Master data loaded</p>
        <p>✔ Rooms checked</p>
        <p>✔ Slot readiness validated</p>
      </div>
      <OrbitButton label="Generate demo schedule" action="generate" />
    </Panel>
  );
};

export const GeneratingSheet = (props: { store: DemoStore }): JSX.Element => {
  props.store;
  return (
    <Panel>
      <div class={ringload} aria-hidden="true" />
      <p style={{ "text-align": "center" }}>Schedule processing simulation…</p>
    </Panel>
  );
};

export const PlaceSheet = (props: { store: DemoStore }): JSX.Element => {
  const s = props.store.state();
  const options = ["Jaringan Komputer", "Interaksi Manusia Komputer", "Analisis Algoritma"].filter(
    (n) => ![...s.committed, ...s.staged].some((x) => x.startsWith(`${n} →`)),
  );
  return (
    <Panel>
      <Field id="unassigned" label="Unallocated sessions">
        <select id="unassigned">
          {options.map((n) => (
            <option>{n}</option>
          ))}
        </select>
      </Field>
      <Field id="placeSlot" label="Sample slot (no real clash sensor)">
        <select id="placeSlot">
          <option>Wednesday · 13.00 · GK1-101</option>
          <option>Thursday · 07.00 · GK1-102</option>
          <option>Friday · 14.00 · GK1-103</option>
        </select>
      </Field>
      <OrbitButton label="Place in draft" action="stage" />
    </Panel>
  );
};

export const SaveDraftSheet = (props: { store: DemoStore }): JSX.Element => {
  const s = props.store.state();
  return (
    <Panel>
      <p>{s.staged.length} simulated placements will be recorded. No server transaction.</p>
      <OrbitButton label="Confirm demo save" action="commitDraft" />
    </Panel>
  );
};

export const UnsavedSheet = (props: { store: DemoStore }): JSX.Element => {
  const s = props.store.state();
  return (
    <Panel>
      <p>Local changes remain available in demo session.</p>
      <div class={stack}>
        <OrbitButton label="Continue navigation" action={`leave:${s.page}`} />
        <OrbitButton label="Return to editor" action="close" variant="secondary" />
      </div>
    </Panel>
  );
};

export const ImportSheet = (props: { store: DemoStore }): JSX.Element => {
  props.store;
  return (
    <Panel>
      <p class={muted}>Four example sheets. No real files read in this prototype.</p>
      <div class={stack}>
        {["Ruangan", "Dosen", "Matakuliah_Kelas", "KRS_Mahasiswa"].map((n) => (
          <ListRow title={n} description="Example structure available" />
        ))}
      </div>
      <OrbitButton label="Simulate validation" action="validateImport" />
    </Panel>
  );
};

export const ValidateImportSheet = (props: { store: DemoStore }): JSX.Element => {
  props.store;
  return (
    <Panel>
      <p class={green}>Four valid example sheets.</p>
      <OrbitButton label="Simulate commit" action="importCommit" />
    </Panel>
  );
};

export const EntitySheet = (props: { store: DemoStore }): JSX.Element => {
  props.store;
  const titles = ["Ruangan", "Dosen", "Mata kuliah & kelas", "KRS Mahasiswa"];
  return (
    <Panel>
      <For each={titles}>
        {(title) => (
          <div class={stack}>
            <strong>{title}</strong>
            <p class={muted}>Illustrative data</p>
            <p class={muted}>Entity details will use ORBIT API contract.</p>
          </div>
        )}
      </For>
      <p class={muted}>Master data entity preview. Actual CRUD not implemented.</p>
    </Panel>
  );
};

export const MasterReviewSheet = (props: { store: DemoStore }): JSX.Element => {
  props.store;
  return (
    <Panel>
      <p>300/300 sessions · 0 conflicts (sample data)</p>
      <div class={stack}>
        <OrbitButton label="Publish demo" action="publish" />
        <OrbitButton label="Request demo revision" action="revision" variant="secondary" />
      </div>
    </Panel>
  );
};
