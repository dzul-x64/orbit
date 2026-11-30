import { createEffect, createMemo, createSignal, For, Show } from 'solid-js';
import { DEMO_SCENARIOS, type ChangeRequest, type DemoAdapter, type OrbitCommand, type OrbitResult, type OrbitView, type ScheduleEntry } from '../demo/index.ts';
import { Badge, Comparison, dateLabel, days, Icon, isWaiting, roomLabel, stamp, Status, time, timeRange } from './shared.tsx';

type ActionProps = { demo: DemoAdapter; view: OrbitView; refresh: () => void; dirty: (dirty: boolean) => void; report: (message: string) => void; receipt: string | undefined; saveReceipt: (id: string | undefined) => void };
type Placement = Parameters<DemoAdapter['evaluate']>[1];
type Selection = Parameters<DemoAdapter['evaluate']>[0];
type ResultError = Extract<OrbitResult, { ok: false }>;

const scenarioIds = Object.keys(DEMO_SCENARIOS) as (keyof typeof DEMO_SCENARIOS)[];

export function Scenario(props: { demo: DemoAdapter; view: OrbitView; refresh: () => void; disabled?: boolean }) {
  return <details class="ws-details"><summary>Skenario simulasi</summary><p>Ubah hasil mutasi jadwal berikutnya. Respons tidak pasti perlu diperiksa tanpa mengirim ulang.</p>
    <label>Skenario berikutnya <select disabled={props.disabled} onChange={event => {
      const next = scenarioIds.find(key => key === event.currentTarget.value);
      if (next) { props.demo.setScenario(next); props.refresh(); }
    }}><For each={scenarioIds}>{key => <option value={key} selected={key === props.view.scenario}>{DEMO_SCENARIOS[key]}</option>}</For></select></label>
  </details>;
}

function useMutation(props: ActionProps, success: (result: Extract<OrbitResult, { ok: true }>) => void) {
  const [busy, setBusy] = createSignal(false);
  const [error, setError] = createSignal<ResultError>();
  const unresolved = () => error()?.code === 'UNCERTAIN';
  const accept = (result: OrbitResult) => {
    if (result.ok) { setError(undefined); props.refresh(); success(result); }
    else {
      setError(result);
      if (result.code === 'UNCERTAIN' && result.operationId) props.saveReceipt(result.operationId);
      if (result.code !== 'UNCERTAIN') props.refresh();
    }
  };
  const run = async (command: OrbitCommand) => {
    if (busy() || unresolved() || props.receipt) return;
    const operationId = crypto.randomUUID();
    setBusy(true);
    props.dirty(true);
    setError(undefined);
    props.saveReceipt(operationId);
    try {
      const result = await props.demo.mutate(command, { operationId });
      if (result.ok || result.code !== 'UNCERTAIN') props.saveReceipt(undefined);
      accept(result);
    }
    catch { setError({ ok: false, code: 'UNCERTAIN', operationId, message: 'Hasil tidak dapat dikonfirmasi. Jangan kirim ulang; periksa data demo sebelum mengambil tindakan baru.' }); }
    finally { setBusy(false); }
  };
  const reconcile = async () => {
    const id = error()?.operationId;
    if (!id || busy()) return;
    setBusy(true);
    try {
      const result = await props.demo.reconcile(id);
      if (result.ok || (result.code !== 'UNCERTAIN' && result.code !== 'BUSY')) props.saveReceipt(undefined);
      if (!result.ok && result.code === 'BUSY') setError({ ...result, code: 'UNCERTAIN' });
      else accept(result);
    }
    catch { setError({ ok: false, code: 'UNCERTAIN', operationId: id, message: 'Pemeriksaan hasil belum berhasil. Tidak ada pengiriman ulang.' }); }
    finally { setBusy(false); }
  };
  return { busy, error, unresolved, run, reconcile, clear: () => setError(undefined) };
}

function Issues(props: { issues?: readonly { code: string; message: string; week?: number }[] | undefined }) {
  return <Show when={props.issues?.length}><ul class="ws-issues"><For each={props.issues}>{issue => <li>{issue.message}<Show when={issue.week}> · Minggu {issue.week}</Show></li>}</For></ul></Show>;
}

function MutationFeedback(props: { job: ReturnType<typeof useMutation> }) {
  return <>
    <p class="ws-live" role="status">{props.job.busy() ? 'Memproses pada penyimpanan demo…' : ''}</p>
    <Show when={props.job.error()}>{error => <div class="ws-feedback" data-tone="error">
      <div role="alert"><strong>{error().code === 'UNCERTAIN' ? 'Hasil belum pasti' : 'Operasi tidak berhasil'}</strong><p>{error().message}</p><Issues issues={error().issues} /></div>
      <Show when={error().code === 'UNCERTAIN' && error().operationId}><p>Pengiriman ulang diblokir. Periksa hasil operasi yang sama.</p><button class="ws-button" type="button" disabled={props.job.busy()} onClick={() => void props.job.reconcile()}>Periksa hasil operasi</button></Show>
    </div>}</Show>
  </>;
}

export function Reschedule(props: ActionProps & { entry: ScheduleEntry; onSuccess: (id?: string) => void }) {
  const [step, setStep] = createSignal(1);
  const [scope, setScope] = createSignal<Selection['scope']>('INCIDENTAL');
  const selection = (): Selection => ({ sessionId: props.entry.sessionId, week: props.entry.week, scope: scope() });
  const [target, setTarget] = createSignal<Placement>();
  const [weekday, setWeekday] = createSignal(props.entry.weekday);
  const [start, setStart] = createSignal(props.entry.start);
  const [room, setRoom] = createSignal(props.entry.roomId);
  const [checked, setChecked] = createSignal(false);
  const [evaluated, setEvaluated] = createSignal<ReturnType<DemoAdapter['evaluate']>>();
  const [success, setSuccess] = createSignal(false);
  const job = useMutation(props, result => { setSuccess(true); props.dirty(false); props.onSuccess(result.ticket?.id); });
  const lockInput = () => job.busy() || job.unresolved() || !!props.receipt;
  const recommendations = createMemo(() => { void props.view.version; void props.view.now; return step() === 2 ? props.demo.recommend(selection(), 5) : []; });
  const manual = createMemo(() => { void props.view.version; void props.view.now; return checked() && Number.isFinite(start()) ? props.demo.evaluate(selection(), { weekday: weekday(), start: start(), roomId: room() }) : null; });
  const focusStep = () => queueMicrotask(() => document.getElementById('ws-request-step')?.focus());
  const go = (next: number) => { props.dirty(true); setStep(next); focusStep(); };
  const choose = (placement: Placement) => {
    setTarget(placement); setEvaluated(props.demo.evaluate(selection(), placement)); job.clear(); go(3);
  };
  const refreshEvaluation = () => { const value = target(); if (value) setEvaluated(props.demo.evaluate(selection(), value)); job.clear(); };
  const preview = () => evaluated()?.preview;
  const stale = () => evaluated()?.version !== props.view.version;
  createEffect(() => lockInput() && !success(), value => { if (value) props.dirty(true); });
  return <div class="ws-workflow">
    <p class="ws-eyebrow">{props.entry.courseCode} · {props.entry.className} · Minggu {props.entry.week}</p>
    <h3>{props.entry.courseName}</h3>
    <ol class="ws-steps" aria-label="Langkah pengajuan"><For each={['Cakupan', 'Slot tujuan', 'Tinjau & kirim']}>{(label, index) => <li aria-current={step() === index() + 1 ? 'step' : undefined}>{index() + 1}. {label}</li>}</For></ol>
    <Show when={step() === 1}>
      <h3 id="ws-request-step" tabindex="-1">Pilih cakupan</h3>
      <fieldset><legend>Jenis perubahan</legend>
        <label class="ws-choice"><input type="radio" name="ws-scope" checked={scope() === 'INCIDENTAL'} onChange={() => { setScope('INCIDENTAL'); props.dirty(true); }} /><span><strong>Insidental</strong><small>Satu pertemuan pada minggu {props.entry.week}.</small></span></label>
        <label class="ws-choice"><input type="radio" name="ws-scope" checked={scope() === 'PERMANENT'} onChange={() => { setScope('PERMANENT'); props.dirty(true); }} /><span><strong>Permanen</strong><small>Minggu {props.entry.week} sampai {props.view.semester.weeks}; semua pertemuan terkait diperiksa.</small></span></label>
      </fieldset>
      <p>Jadwal lama tetap berlaku hingga Kaprodi menyetujui. Memilih slot belum membuat kunci.</p>
      <button class="ws-button ws-primary" type="button" onClick={() => go(2)}>Lanjut ke slot <Icon name="arrow" /></button>
    </Show>
    <Show when={step() === 2}>
      <h3 id="ws-request-step" tabindex="-1">Pilih waktu dan ruangan</h3>
      <p>Rekomendasi berikut lolos evaluasi simulasi untuk cakupan yang dipilih.</p>
      <ul class="ws-list"><For each={[...recommendations()].sort((a, b) => a.target.weekday - b.target.weekday || a.target.start - b.target.start)} fallback={<li class="ws-empty">Tidak ada rekomendasi valid. Periksa slot lain atau ubah cakupan.</li>}>{candidate => <li>
        <button class="ws-course" type="button" onClick={() => choose(candidate.target)}><span><strong>{days[candidate.target.weekday - 1]}, {time(candidate.target.start)} WIB</strong><small>{roomLabel(props.view, candidate.target.roomId)}</small></span><Badge tone="ok">Valid</Badge><Icon name="next" /></button>
      </li>}</For></ul>
      <details class="ws-details"><summary>Periksa slot lain</summary>
        <div class="ws-calendar-filters">
          <label>Hari<select value={weekday()} onChange={event => { setWeekday(Number(event.currentTarget.value)); setChecked(false); }}><For each={days}>{(label, index) => <option value={index() + 1} selected={weekday() === index() + 1}>{label}</option>}</For></select></label>
          <label>Mulai (WIB)<select value={start()} onChange={event => { setStart(Number(event.currentTarget.value)); setChecked(false); }}><For each={Array.from({ length: 132 }, (_, index) => 420 + index * 5)}>{minute => <option value={minute} selected={start() === minute}>{time(minute)}</option>}</For></select></label>
          <label>Ruangan<select value={room()} onChange={event => { setRoom(event.currentTarget.value); setChecked(false); }}><For each={props.view.rooms}>{space => <option value={space.id} selected={room() === space.id}>{space.name}</option>}</For></select></label>
        </div>
        <button class="ws-button" type="button" onClick={() => setChecked(true)}>Evaluasi slot</button>
        <Show when={manual()}>{result => <div class="ws-feedback" data-tone={result().ok ? 'ok' : 'error'}>
          <p role="status">{result().ok ? 'Valid untuk cakupan ini.' : 'Slot diblokir atau belum terverifikasi.'}</p><Issues issues={result().issues} />
          <Show when={result().ok && result().preview}><button class="ws-button" type="button" onClick={() => choose({ weekday: weekday(), start: start(), roomId: room() })}>Pilih slot ini</button></Show>
        </div>}</Show>
      </details>
      <button class="ws-button" type="button" onClick={() => go(1)}>Kembali ke cakupan</button>
    </Show>
    <Show when={step() === 3}>
      <h3 id="ws-request-step" tabindex="-1">Tinjau perubahan</h3>
      <Show when={preview()}>{value => <><Comparison before={value().before} after={value().after} view={props.view} />
        <p>Minggu: <strong>{value().weeks.join(', ')}</strong> · {value().weeks.length} pertemuan · {value().participants} peserta <span class="ws-badge">{scope() === 'INCIDENTAL' ? 'Insidental' : 'Permanen'}</span>.</p>
        <p>Tenggat keputusan: <strong>{stamp(value().cutoff)}</strong> (00.00 WIB pada tanggal paling awal dari sesi asal dan tujuan).</p>
      </>}</Show>
      <p>Setelah berhasil dikirim, slot tujuan terkunci sementara. Jadwal aktif tidak berubah selama menunggu.</p>
      <Show when={stale() || !evaluated()?.ok}><div class="ws-feedback" data-tone="error"><strong>{stale() ? 'Evaluasi usang. Periksa lagi sebelum mengirim.' : 'Target tidak valid.'}</strong><Issues issues={evaluated()?.issues} /></div></Show>
      <Scenario demo={props.demo} view={props.view} refresh={props.refresh} disabled={lockInput()} />
      <MutationFeedback job={job} />
      <div class="ws-actions"><button class="ws-button" type="button" disabled={lockInput()} onClick={() => go(2)}>Ganti slot</button>
        <Show when={stale() || job.error()}><button class="ws-button" type="button" disabled={lockInput()} onClick={refreshEvaluation}>Evaluasi ulang</button></Show>
        <button class="ws-button ws-primary" type="button" disabled={lockInput() || stale() || !evaluated()?.ok || !preview() || !!job.error()} onClick={() => {
          const placement = target(), validation = evaluated();
          if (placement && validation?.ok) void job.run({ kind: 'submit', selection: selection(), target: placement, expectedVersion: validation.version });
        }}>Kirim permintaan</button>
      </div>
    </Show>
  </div>;
}

export function TicketDetail(props: ActionProps & { ticket: ChangeRequest; onDecision: () => void }) {
  const [decision, setDecision] = createSignal<'approve' | 'reject' | 'cancel'>();
  const [reason, setReason] = createSignal('');
  const [settled, setSettled] = createSignal(false);
  const job = useMutation(props, result => { setSettled(true); setDecision(undefined); props.dirty(false); props.report(result.ticket ? `Keputusan tersimpan: ${result.ticket.status}.` : 'Operasi tersimpan.'); props.onDecision(); });
  const locked = () => job.busy() || job.unresolved() || !!props.receipt;
  const pending = () => isWaiting(props.ticket) && !settled();
  const expired = () => Date.parse(props.view.now) >= Date.parse(props.ticket.preview.cutoff);
  const kaprodi = () => props.view.account?.role === 'KAPRODI' && props.ticket.status === 'WAITING_KAPRODI_APPROVAL';
  const owns = () => props.view.account?.role === 'DOSEN' && props.view.account.id === props.ticket.requesterId;
  const validation = createMemo(() => { void props.view; return pending() && kaprodi() ? props.demo.review(props.ticket.id) : null; });
  const preview = () => props.ticket.preview;
  const begin = (action: 'approve' | 'reject' | 'cancel') => { setDecision(action); props.dirty(true); queueMicrotask(() => document.getElementById('ws-decision-title')?.focus()); };
  const canReject = () => pending() && kaprodi() && !expired();
  const canApprove = () => canReject() && !!validation()?.ok;

  return <div class="ws-workflow">
    <p class="ws-eyebrow">{props.ticket.id} · Revisi tiket {props.ticket.version}</p>
    <h3>{preview().before.courseName} · {preview().before.className}</h3>
    <Status value={props.ticket.status} />
    <Comparison before={preview().before} after={preview().after} view={props.view} />
    <dl class="ws-facts"><div><dt>Cakupan</dt><dd>{props.ticket.selection.scope === 'INCIDENTAL' ? 'Insidental' : 'Permanen'} · Minggu {preview().weeks.join(', ')}</dd></div><div><dt>Dampak</dt><dd>{preview().weeks.length} pertemuan · {preview().participants} peserta</dd></div><div><dt>Tenggat</dt><dd>{stamp(preview().cutoff)}</dd></div></dl>
    <ol class="ws-timeline"><li>Permintaan dikirim · {stamp(props.ticket.createdAt)}</li><li><Show when={!pending()} fallback="Menunggu keputusan · jadwal lama masih berlaku">Status terakhir · {stamp(props.ticket.updatedAt)}</Show><Show when={props.ticket.reason}><p>Catatan: {props.ticket.reason}</p></Show></li></ol>
    <Show when={pending()}>
      <p><strong>Kunci sementara (SOFT_LOCK).</strong> Jadwal aktif tetap sama selama menunggu.</p>
      <Show when={expired()}><p class="ws-feedback" data-tone="error">Tenggat lewat. Keputusan diblokir; status menunggu belum diperbarui oleh worker simulasi.</p></Show>
      <Show when={validation()}>{result => <div class="ws-feedback" data-tone={result().ok ? 'ok' : 'error'}><strong>{result().ok ? 'Validasi ulang: valid' : 'Validasi ulang: diblokir atau usang'}</strong><Issues issues={result().issues} /></div>}</Show>
      <Show when={kaprodi() || owns()}><Scenario demo={props.demo} view={props.view} refresh={props.refresh} disabled={locked()} /></Show>
      <Show when={!decision()}><div class="ws-actions">
        <Show when={kaprodi()}><button class="ws-button ws-primary" type="button" disabled={locked() || !canApprove()} onClick={() => begin('approve')}>Setujui</button><button class="ws-button ws-destructive" type="button" disabled={locked() || !canReject()} onClick={() => begin('reject')}>Tolak</button></Show>
        <Show when={owns()}><button class="ws-button ws-destructive" type="button" disabled={locked() || expired()} onClick={() => begin('cancel')}>Batalkan permintaan</button></Show>
        <Show when={props.receipt}><p>Periksa hasil operasi belum pasti dari halaman workspace sebelum memulai keputusan baru.</p></Show>
      </div></Show>
    </Show>
    <Show when={decision()}>{action => <form class="ws-confirm-form" onSubmit={event => {
      event.preventDefault();
      if (locked() || job.error() || !pending() || expired() || (action() === 'approve' && !canApprove()) || (action() === 'reject' && (!canReject() || !reason().trim())) || (action() === 'cancel' && !owns())) return;
      const note = reason().trim();
      void job.run({ kind: action(), ticketId: props.ticket.id, expectedVersion: props.ticket.version, ...(note ? { reason: note } : {}) });
    }}>
      <h3 id="ws-decision-title" tabindex="-1">{action() === 'approve' ? 'Konfirmasi persetujuan' : action() === 'reject' ? 'Konfirmasi penolakan' : 'Konfirmasi pembatalan'}</h3>
      <p>{action() === 'approve' ? 'Jika validasi akhir lolos, jadwal efektif berubah tanpa tahap publikasi tambahan.' : 'Kunci dilepas; jadwal aktif tidak berubah.'}</p>
      <Show when={action() !== 'cancel'}><label>{action() === 'reject' ? 'Alasan penolakan (wajib)' : 'Catatan keputusan (opsional)'}<textarea disabled={locked()} required={action() === 'reject'} value={reason()} onInput={event => setReason(event.currentTarget.value)} /></label></Show>
      <div class="ws-actions"><button class="ws-button" type="button" disabled={locked()} onClick={() => { setDecision(undefined); setReason(''); job.clear(); props.dirty(false); }}>Kembali</button>
        <Show when={job.error() && !locked() && !expired()}><button class="ws-button" type="button" onClick={() => { props.refresh(); job.clear(); }}>Muat validasi ulang</button></Show>
        <button class="ws-button ws-primary" type="submit" disabled={locked() || !!job.error() || !pending() || expired() || (action() === 'approve' && !canApprove()) || (action() === 'reject' && !reason().trim())}>{action() === 'approve' ? 'Konfirmasi setujui' : action() === 'reject' ? 'Konfirmasi tolak' : 'Konfirmasi pembatalan'}</button></div>
    </form>}</Show>
    <MutationFeedback job={job} />
    <Show when={settled() || !pending()}><p class="ws-muted">Tidak ada tindakan keputusan lanjutan pada tiket ini.</p></Show>
  </div>;
}

export function SessionDetail(props: { entry: ScheduleEntry; view: OrbitView; receipt: string | undefined; reschedule: () => void; history: () => void }) {
  const cutoff = () => `${props.entry.date}T00:00:00+07:00`;
  const requestable = () => props.view.semester.status === 'PUBLISHED' && props.view.account?.id === props.entry.lecturerId && Date.parse(props.view.now) < Date.parse(cutoff());
  return <div class="ws-workflow">
    <p class="ws-eyebrow">{props.entry.courseCode} · {props.entry.className}</p><h3>{props.entry.courseName}</h3>
    <Status value={props.view.semester.status} /><Show when={props.entry.changeId}><Badge tone="warn">Jadwal berubah</Badge></Show>
    <dl class="ws-facts">
      <div><dt>Waktu</dt><dd>{days[props.entry.weekday - 1]}, {dateLabel(props.entry.date)} · {timeRange(props.entry)} WIB</dd></div>
      <div><dt>Ruang</dt><dd>{roomLabel(props.view, props.entry.roomId)}</dd></div><div><dt>Dosen</dt><dd>{props.entry.lecturerName}</dd></div>
      <div><dt>Pertemuan</dt><dd>Minggu {props.entry.week} · {props.entry.sks} SKS · {props.entry.kind} · {props.entry.duration} menit</dd></div>
      <Show when={props.view.account?.role !== 'MAHASISWA'}><div><dt>Peserta</dt><dd>{props.entry.participants} peserta</dd></div></Show>
    </dl>
    <Show when={props.view.account?.role === 'DOSEN'}>
      <button class="ws-button ws-primary" type="button" disabled={!requestable() || !!props.receipt} onClick={props.reschedule}>Ajukan perubahan jadwal</button>
      <Show when={props.receipt}><p>Periksa hasil operasi belum pasti dari halaman workspace sebelum mengajukan perubahan baru.</p></Show>
      <Show when={!requestable()}><p>Pengajuan hanya untuk kelas sendiri pada jadwal yang berlaku sebelum 00.00 WIB hari sesi.</p></Show>
      <p class="ws-muted">Tukar jadwal dan persetujuan dosen pasangan belum tersedia pada demo ini.</p>
    </Show>
    <Show when={props.entry.changeId && props.view.account?.role === 'MAHASISWA'}><button class="ws-button" type="button" onClick={props.history}>Lihat riwayat perubahan</button></Show>
  </div>;
}
