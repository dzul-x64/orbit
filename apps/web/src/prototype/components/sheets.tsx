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
        {DAYS[c.d]} · {c.r} · Minggu {s.week}
      </p>
      <p class={muted}>{c.dur} menit · Jadwal contoh</p>
      {s.role === "DOSEN" && (
        <div class={stack}>
          <OrbitButton label="Ajukan perubahan" action={`reschedule:${i}`} />
          <OrbitButton label="Ajukan pertukaran" action={`swap:${i}`} variant="secondary" />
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
        Asal: {DAYS[c.d]} · {courseLabel(c)} · {c.r}
      </p>
      <Field id="scope" label="Cakupan">
        <select id="scope">
          <option>Insidental</option>
          <option>Permanen</option>
        </select>
      </Field>
      <Field id="target" label={swap ? "Sesi mitra (contoh valid)" : "Slot rekomendasi (contoh)"}>
        <select id="target">
          <option>Rabu · 13.00–{formatMinute(780 + c.dur)} · GK1-102</option>
          <option>Kamis · 07.00–{formatMinute(420 + c.dur)} · GK1-103</option>
        </select>
      </Field>
      <p class={muted}>
        Jadwal lama tetap berlaku sampai persetujuan. Validasi aktual belum terhubung ke server.
      </p>
      <OrbitButton label="Tinjau pengajuan" action={`preview:${i}:${swap ? 1 : 0}`} />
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
      <small>SEBELUM</small>
      <p>{t.from}</p>
      <br />
      <small>SESUDAH</small>
      <p>{t.to}</p>
      <p class={muted}>{t.type} · Jadwal simulasi</p>
      {t.status.startsWith("Menunggu") ? (
        s.role === "KAPRODI" ? (
          <>
            <Field
              id="reason"
              label="Alasan penolakan (wajib jika menolak)"
              error={props.store.errors().reason ?? ""}
            >
              <textarea id="reason" />
            </Field>
            <div class={stack}>
              <OrbitButton label="Setujui" action={`decision:${t.id}:1`} />
              <OrbitButton label="Tolak" action={`decision:${t.id}:0`} variant="secondary" />
            </div>
          </>
        ) : (
          <OrbitButton label="Batalkan pengajuan" action={`cancel:${t.id}`} variant="secondary" />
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
      <small>SEBELUM</small>
      <p>{pending?.from ?? "-"}</p>
      <br />
      <small>SESUDAH</small>
      <p>{pending?.to ?? "-"}</p>
      <p class={muted}>{pending?.type === "Permanen" ? "Minggu 16" : `Minggu ${s.week} saja`}</p>
      <OrbitButton label="Kirim pengajuan demo" action="send" />
    </Panel>
  );
};

export const HistorySheet = (props: { store: DemoStore }): JSX.Element => {
  props.store;
  return (
    <Panel>
      <small>SEBELUM</small>
      <p>Senin · 08.00–10.00 · GK1-101</p>
      <br />
      <small>SESUDAH</small>
      <p>Selasa · 10.00–12.00 · GK1-102</p>
      <p class={muted}>Contoh riwayat, bukan perubahan aktual.</p>
    </Panel>
  );
};

export const NotificationSheet = (props: { store: DemoStore }): JSX.Element => {
  const s = props.store.state();
  return (
    <Panel>
      <span class={pill}>{s.notesRead ? "Dibaca" : "Belum dibaca"}</span>
      <h3>Jadwal akademik diperbarui</h3>
      <p class={muted}>Contoh notifikasi lokal.</p>
      <OrbitButton label="Tandai dibaca" action="read" />
    </Panel>
  );
};

export const ProfileSheet = (props: { store: DemoStore }): JSX.Element => {
  const s = props.store.state();
  return (
    <Panel>
      <h3>Akun demo {ROLES[s.role!].name}</h3>
      <p>Teknik Informatika · Satu role</p>
      <div class={stack}>
        <OrbitButton label="Pengaturan" action="settings" />
        <OrbitButton label="Keluar demo" action="home" />
      </div>
    </Panel>
  );
};

export const SettingsSheet = (props: { store: DemoStore }): JSX.Element => {
  return (
    <Panel>
      <ListRow title="Matikan gerak">
        <input
          type="checkbox"
          id="motionSetting"
          checked={props.store.motionOff()}
          aria-label="Matikan gerak"
        />
      </ListRow>
      <ListRow title="Matikan atmosfer">
        <input
          type="checkbox"
          id="ambientSetting"
          checked={props.store.ambientOff()}
          aria-label="Matikan atmosfer"
        />
      </ListRow>
      <OrbitButton label="Simpan preferensi" action="saveSettings" />
      <p class={muted}>Preferensi prototipe tersimpan pada browser ini.</p>
    </Panel>
  );
};

export const ExportSheet = (props: { store: DemoStore }): JSX.Element => {
  props.store;
  return (
    <Panel>
      <p class={muted}>
        Cetak tampilan contoh atau unduh CSV data contoh. Ekspor PDF/XLSX resmi memerlukan backend.
      </p>
      <div class={stack}>
        <OrbitButton label="Cetak tampilan" action="print" />
        <OrbitButton label="Unduh CSV contoh" action="csv" variant="secondary" />
      </div>
    </Panel>
  );
};

export const GeneratorSheet = (props: { store: DemoStore }): JSX.Element => {
  props.store;
  return (
    <Panel>
      <p class={muted}>Simulasi generator, bukan solver asli.</p>
      <Field id="seed" label="Random seed">
        <input type="number" id="seed" value={SEED} />
      </Field>
      <div class={stack}>
        <p>✔ Data master dimuat</p>
        <p>✔ Terkait ruangan diperiksa</p>
        <p>✔ Kesiapan slot divalidasi</p>
      </div>
      <OrbitButton label="Hasilkan jadwal demo" action="generate" />
    </Panel>
  );
};

export const GeneratingSheet = (props: { store: DemoStore }): JSX.Element => {
  props.store;
  return (
    <Panel>
      <div class={ringload} aria-hidden="true" />
      <p style={{ "text-align": "center" }}>Simulasi pemrosesan jadwal…</p>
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
      <Field id="unassigned" label="Sesi belum teralokasi">
        <select id="unassigned">
          {options.map((n) => (
            <option>{n}</option>
          ))}
        </select>
      </Field>
      <Field id="placeSlot" label="Slot contoh (tanpa clash sensor nyata)">
        <select id="placeSlot">
          <option>Rabu · 13.00 · GK1-101</option>
          <option>Kamis · 07.00 · GK1-102</option>
          <option>Jumat · 14.00 · GK1-103</option>
        </select>
      </Field>
      <OrbitButton label="Tempatkan dalam draf" action="stage" />
    </Panel>
  );
};

export const SaveDraftSheet = (props: { store: DemoStore }): JSX.Element => {
  const s = props.store.state();
  return (
    <Panel>
      <p>{s.staged.length} penempatan simulasi akan dicatat. Tidak ada transaksi server.</p>
      <OrbitButton label="Konfirmasi simpan demo" action="commitDraft" />
    </Panel>
  );
};

export const UnsavedSheet = (props: { store: DemoStore }): JSX.Element => {
  const s = props.store.state();
  return (
    <Panel>
      <p>Perubahan lokal tetap tersedia dalam sesi demo.</p>
      <div class={stack}>
        <OrbitButton label="Lanjutkan navigasi" action={`leave:${s.page}`} />
        <OrbitButton label="Kembali ke editor" action="close" variant="secondary" />
      </div>
    </Panel>
  );
};

export const ImportSheet = (props: { store: DemoStore }): JSX.Element => {
  props.store;
  return (
    <Panel>
      <p class={muted}>Contoh empat sheet. Tidak membaca berkas nyata pada prototipe ini.</p>
      <div class={stack}>
        {["Ruangan", "Dosen", "Matakuliah_Kelas", "KRS_Mahasiswa"].map((n) => (
          <ListRow title={n} description="Struktur contoh tersedia" />
        ))}
      </div>
      <OrbitButton label="Simulasikan validasi" action="validateImport" />
    </Panel>
  );
};

export const ValidateImportSheet = (props: { store: DemoStore }): JSX.Element => {
  props.store;
  return (
    <Panel>
      <p class={green}>Empat sheet contoh valid.</p>
      <OrbitButton label="Simulasikan commit" action="importCommit" />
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
            <p class={muted}>Data ilustratif</p>
            <p class={muted}>Rincian entitas akan menggunakan kontrak API ORBIT.</p>
          </div>
        )}
      </For>
      <p class={muted}>Preview entitas data master. CRUD aktual belum diimplementasikan.</p>
    </Panel>
  );
};

export const MasterReviewSheet = (props: { store: DemoStore }): JSX.Element => {
  props.store;
  return (
    <Panel>
      <p>300/300 sesi · 0 konflik (data contoh)</p>
      <div class={stack}>
        <OrbitButton label="Terbitkan demo" action="publish" />
        <OrbitButton label="Minta revisi demo" action="revision" variant="secondary" />
      </div>
    </Panel>
  );
};
