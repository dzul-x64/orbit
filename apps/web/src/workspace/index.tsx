import { createEffect, createMemo, createSignal, For, Match, onSettled, Show, Switch, untrack } from 'solid-js';
import type { ChangeRequest, DemoAdapter, OrbitResult, ScheduleEntry } from '../demo/index.ts';
import { Calendar, type CalendarState } from './calendar.tsx';
import { ChangeHistory, Pages } from './pages.tsx';
import { homePath, roleLabels, workspacePath, workspaceRoutes } from './routes.ts';
import { aria, Badge, currentWeek, dateLabel, Icon, isWaiting, Panel, stamp, wibDate } from './shared.tsx';
import { Reschedule, SessionDetail, TicketDetail } from './workflows.tsx';
import './workspace.css';

export { homePath, routes, workspacePath, workspaceRoutes } from './routes.ts';

export interface WorkspaceProps {
  accountId: string;
  adapter: DemoAdapter;
  path: string;
  navigate: (path: string) => void;
  signOut: () => void;
  onDirtyChange?: (dirty: boolean) => void;
}

type Surface = 'notifications' | 'profile' | 'course' | 'request' | 'ticket' | 'history';
const titles: Record<Surface, string> = { notifications: 'Notifikasi', profile: 'Profil akun', course: 'Detail sesi', request: 'Ajukan perubahan jadwal', ticket: 'Detail permintaan', history: 'Riwayat perubahan' };
const receiptKey = (accountId: string) => `orbit-workspace-receipt:${accountId}`;
function storedReceipt(accountId: string) {
  try { return sessionStorage.getItem(receiptKey(accountId)) ?? undefined; }
  catch { return undefined; }
}

export default function Workspace(props: WorkspaceProps) {
  const [view, setView] = createSignal(props.adapter.getView());
  const account = createMemo(() => view().account?.id === props.accountId ? view().account : null);
  const role = () => account()?.role;
  const menu = () => { const current = role(); return current ? workspaceRoutes[current] : []; };
  const active = () => { const current = role(); return current ? menu().find(route => workspacePath(current, route.slug) === props.path) : undefined; };
  const clockDay = (iso: string) => Math.min(5, new Date(wibDate(iso)).getUTCDay() || 1);
  const initial = untrack(view);
  const [calendar, setCalendar] = createSignal<CalendarState>({ week: Math.max(1, Math.min(initial.semester.weeks, currentWeek(initial))), day: clockDay(initial.now), mode: null, room: '', lecturer: '', course: '' });
  const patchCalendar = (patch: Partial<CalendarState>) => setCalendar(state => ({ ...state, ...patch }));
  const [mobile, setMobile] = createSignal(false);
  const [online, setOnline] = createSignal(true);
  const [dirty, setDirty] = createSignal(false);
  const [surface, setSurface] = createSignal<Surface>();
  const [selectedEntry, setSelectedEntry] = createSignal<ScheduleEntry>();
  const [selectedTicket, setSelectedTicket] = createSignal<string>();
  const ticket = () => view().tickets.find(item => item.id === selectedTicket());
  const [historySelection, setHistorySelection] = createSignal<string>();
  const [noticeFilter, setNoticeFilter] = createSignal('all');
  const [unreadPending, setUnreadPending] = createSignal(false);
  const [expiring, setExpiring] = createSignal(false);
  const [expiryOperation, setExpiryOperation] = createSignal<string>();
  const [confirm, setConfirm] = createSignal<(() => void) | null>(null);
  const [message, setMessage] = createSignal('');
  const [receipt, setReceipt] = createSignal(storedReceipt(props.accountId));
  const [receiptBusy, setReceiptBusy] = createSignal(false);
  const saveReceipt = (id: string | undefined) => {
    setReceipt(id);
    try { if (id) sessionStorage.setItem(receiptKey(props.accountId), id); else sessionStorage.removeItem(receiptKey(props.accountId)); }
    catch { /* Retain receipt in workspace memory if storage is unavailable. */ }
  };
  const refresh = () => { if (props.adapter.getAccount()?.id === props.accountId) setView(props.adapter.getView()); };
  const report = (text: string) => setMessage(text);
  const setGuard = (value: boolean) => { setDirty(value); props.onDirtyChange?.(value); };
  const guard = (action: () => void) => { if (dirty()) setConfirm(() => action); else action(); };
  const closePanel = () => guard(() => setSurface(undefined));
  const resolveReceipt = () => {
    const id = receipt();
    if (!id || receiptBusy()) return;
    setReceiptBusy(true);
    try {
      const result = props.adapter.reconcile(id);
      if (result.ok || (result.code !== 'UNCERTAIN' && result.code !== 'BUSY')) { saveReceipt(undefined); refresh(); }
      report(result.ok ? 'Hasil terkonfirmasi tersimpan. Data demo telah diperbarui.' : result.message);
    } catch { report('Hasil belum bisa diperiksa. Tidak ada pengiriman ulang.'); }
    finally { setReceiptBusy(false); }
  };
  const navigate = (path: string) => { if (path !== props.path) guard(() => { setSurface(undefined); props.navigate(path); }); };
  const openEntry = (entry: ScheduleEntry) => { setSelectedEntry(entry); setSurface('course'); };
  const openTicket = (item: ChangeRequest) => { setSelectedTicket(item.id); setSurface('ticket'); };
  const openHistory = (sessionId?: string) => { setHistorySelection(sessionId); setSurface('history'); };
  const signOut = () => guard(() => { setSurface(undefined); props.signOut(); });
  const clickRoute = (event: MouseEvent, path: string) => { if (event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return; event.preventDefault(); navigate(path); };

  let firstPath = true;
  createEffect(() => props.path, () => {
    if (firstPath) { firstPath = false; return; }
    setSurface(undefined);
    setGuard(false);
    queueMicrotask(() => document.getElementById('ws-page-title')?.focus());
  });

  onSettled(() => {
    const media = window.matchMedia('(max-width: 700px)');
    const layout = () => setMobile(media.matches);
    const connection = () => setOnline(navigator.onLine);
    const preventLoss = (event: BeforeUnloadEvent) => { if (dirty()) { event.preventDefault(); event.returnValue = ''; } };
    layout(); connection();
    media.addEventListener('change', layout);
    window.addEventListener('online', connection);
    window.addEventListener('offline', connection);
    window.addEventListener('beforeunload', preventLoss);
    return () => {
      media.removeEventListener('change', layout);
      window.removeEventListener('online', connection);
      window.removeEventListener('offline', connection);
      window.removeEventListener('beforeunload', preventLoss);
    };
  });

  const onExpire = async () => {
    if (expiring()) return;
    setExpiring(true);
    try {
      const operation = expiryOperation();
      const result = operation ? props.adapter.reconcile(operation) : await props.adapter.mutate({ kind: 'expire' });
      if (result.ok) { setExpiryOperation(undefined); refresh(); report(`Pemeriksaan selesai: ${result.expired ?? 0} tiket kedaluwarsa.`); }
      else if (result.code === 'UNCERTAIN' && result.operationId) { setExpiryOperation(result.operationId); report('Hasil pemeriksaan belum pasti. Periksa operasi yang sama; jangan jalankan ulang.'); }
      else { setExpiryOperation(undefined); refresh(); report(result.message); }
    } catch { report('Pemeriksaan tidak terkonfirmasi.'); }
    finally { setExpiring(false); }
  };

  const markRead = async (noticeId: string) => {
    if (unreadPending()) return;
    setUnreadPending(true);
    try {
      const result: OrbitResult = await props.adapter.mutate({ kind: 'read-notice', noticeId });
      if (result.ok) refresh();
      else report(result.message);
    } catch { report('Status baca tidak terkonfirmasi.'); }
    finally { setUnreadPending(false); }
  };
  const noticeAction = (id: string) => view().tickets.some(item => item.id === id && isWaiting(item));
  const notices = () => view().notices.filter(item => noticeFilter() === 'all' || (noticeFilter() === 'unread' ? !item.read : item.actionNeeded && noticeAction(item.ticketId))).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const noticeDates = () => [...new Set(notices().map(item => wibDate(item.createdAt)))];
  const unreadCount = () => view().notices.filter(notice => !notice.read).length;

  return <div class="ws-shell">
    <a class="ws-skip" href="#ws-main">Lewati ke konten</a>
    <header class="ws-topbar">
      <div class="ws-brand"><Icon name="orbit" /><span>ORBIT</span><small>WORKSPACE</small></div>
      <div class="ws-top-context"><span>{role() ? roleLabels[role()!] : 'Workspace'}</span><span aria-hidden="true">/</span><strong>{active()?.label ?? 'Akses'}</strong></div>
      <div class="ws-tools"><span class="ws-connection" role="status"><i />{online() ? 'Demo lokal' : 'Luring · demo lokal'}</span>
        <Show when={account()}><button class="ws-square ws-notice-trigger" type="button" aria-label={`Notifikasi${unreadCount() ? `, ${unreadCount()} belum dibaca` : ''}`} onClick={() => setSurface('notifications')}><Icon name="bell" /><Show when={unreadCount()}><span aria-hidden="true">{unreadCount()}</span></Show></button><button class="ws-square" type="button" aria-label="Profil akun" onClick={() => setSurface('profile')}><Icon name="profile" /></button></Show>
      </div>
    </header>
    <Show when={role()}>{current => <aside class="ws-sidebar"><div class="ws-sidebar-label"><p class="ws-eyebrow">Workspace</p><strong>{roleLabels[current()]}</strong></div>
      <nav class="ws-nav" aria-label="Navigasi primer"><For each={menu()}>{route => <a href={workspacePath(current(), route.slug)} aria-current={active()?.slug === route.slug ? 'page' : undefined} onClick={event => clickRoute(event, workspacePath(current(), route.slug))}><Icon name={route.icon} /><span>{route.label}</span></a>}</For></nav>
      <div class="ws-sidebar-foot"><span>SEMESTER AKTIF</span><strong>{view().semester.name}</strong><small>Skenario sintetis · WIB</small></div>
    </aside>}</Show>
    <main class="ws-main" id="ws-main" tabindex="-1">
      <p class="ws-live ws-global-status" role="status">{message()}</p>
      <Show when={account() && receipt()}><section class="ws-card ws-feedback" data-tone="error"><h2>Hasil belum pasti</h2><p>Periksa hasil operasi akun ini sebelum melakukan perubahan jadwal lain.</p><button class="ws-button" type="button" disabled={receiptBusy()} onClick={resolveReceipt}>Periksa hasil operasi</button></section></Show>
      <Show when={role()} fallback={<section class="ws-card"><h1 id="ws-page-title" tabindex="-1">Sesi demo tidak tersedia</h1><p>Masuk melalui halaman pemilihan akun untuk melanjutkan.</p><button class="ws-button" type="button" onClick={props.signOut}>Kembali ke akses demo</button></section>}>{current =>
        <Show when={active()} fallback={<section class="ws-card"><h1 id="ws-page-title" tabindex="-1">Halaman tidak tersedia untuk akun ini</h1><p>Setiap akun hanya dapat membuka workspace perannya.</p><a class="ws-button" href={homePath(current())} onClick={event => clickRoute(event, homePath(current()))}>Ke beranda {roleLabels[current()]}</a></section>}>{route =>
          <Pages role={current()} slug={route().slug} view={view()} navigate={navigate} openEntry={openEntry} openTicket={openTicket} history={() => openHistory()} expire={() => void onExpire()} expiring={expiring()} expiryUncertain={!!expiryOperation()}
            calendar={<Calendar view={view()} state={calendar()} mobile={mobile()} patch={patchCalendar} open={openEntry} admin={current() === 'BAAK' || current() === 'KAPRODI'} />} />
        }</Show>
      }</Show>
    </main>

    <Panel id="ws-adaptive" title={surface() ? titles[surface()!] : 'Detail'} open={!!surface() && !!account()} close={closePanel}>
      <Switch>
        <Match when={surface() === 'notifications'}><div class="ws-workflow" aria-busy={aria(unreadPending())}><p>Notifikasi pada akun ini. Status baca tidak mengubah keputusan.</p>
          <div class="ws-segment" role="group" aria-label="Filter notifikasi"><For each={[['all', 'Semua'], ['unread', 'Belum dibaca'], ['action', 'Perlu tindakan']] as const}>{([id, label]) => <button type="button" aria-pressed={aria(noticeFilter() === id)} onClick={() => setNoticeFilter(id)}>{label}</button>}</For></div>
          <For each={noticeDates()} fallback={<p class="ws-empty">Tidak ada notifikasi dalam filter ini.</p>}>{date => <section><h3>{dateLabel(date)}</h3><ul class="ws-list"><For each={notices().filter(item => wibDate(item.createdAt) === date)}>{notice => <li class="ws-notice">
            <strong>{notice.title}</strong> <Show when={!notice.read}><Badge tone="warn">Belum dibaca</Badge></Show><Show when={notice.actionNeeded && noticeAction(notice.ticketId)}><Badge tone="warn">Perlu tindakan</Badge></Show><p>{notice.message}</p><p class="ws-muted">{stamp(notice.createdAt)}</p>
            <div class="ws-actions"><Show when={!notice.read}><button class="ws-button" type="button" aria-disabled={aria(unreadPending())} onClick={() => { document.getElementById('ws-adaptive-title')?.focus(); void markRead(notice.id); }}>Tandai dibaca</button></Show>
              <Show when={view().tickets.find(item => item.id === notice.ticketId)}>{item => <button class="ws-button" type="button" onClick={() => openTicket(item())}>Buka permintaan</button>}</Show>
              <Show when={role() === 'MAHASISWA' && view().history.some(item => item.ticketId === notice.ticketId)}><button class="ws-button" type="button" onClick={() => openHistory(view().history.find(item => item.ticketId === notice.ticketId)?.after.sessionId)}>Buka riwayat perubahan</button></Show>
            </div></li>}</For></ul></section>}</For>
        </div></Match>
        <Match when={surface() === 'profile'}><div class="ws-workflow"><dl class="ws-facts"><div><dt>Nama</dt><dd>{account()?.name}</dd></div><div><dt>Akun demo</dt><dd>{account()?.username}</dd></div><div><dt>Peran aktif</dt><dd>{role() ? roleLabels[role()!] : ''}</dd></div></dl><p>Satu peran per akun. Untuk mencoba peran lain, keluar dan pilih akun di halaman akses demo.</p><p class="ws-muted">Perubahan kata sandi dan pemulihan akun tidak aktif pada demo.</p><button class="ws-button ws-primary" type="button" onClick={signOut}>Keluar dari demo</button></div></Match>
        <Match when={surface() === 'course' && selectedEntry()}>{entry => <SessionDetail entry={entry()} view={view()} receipt={receipt()} reschedule={() => setSurface('request')} history={() => openHistory(entry().sessionId)} />}</Match>
        <Match when={surface() === 'request' && selectedEntry()}>{entry => <Reschedule entry={entry()} demo={props.adapter} view={view()} refresh={refresh} dirty={setGuard} report={report} receipt={receipt()} saveReceipt={saveReceipt} onSuccess={id => { report('Permintaan tersimpan. Slot tujuan terkunci sementara; jadwal lama tetap berlaku.'); if (id) { setSelectedTicket(id); setSurface('ticket'); } else setSurface(undefined); }} />}</Match>
        <Match when={surface() === 'ticket' && ticket()}>{item => <TicketDetail ticket={item()} demo={props.adapter} view={view()} refresh={refresh} dirty={setGuard} report={report} receipt={receipt()} saveReceipt={saveReceipt} onDecision={() => undefined} />}</Match>
        <Match when={surface() === 'history'}><ChangeHistory view={view()} selected={historySelection()} /></Match>
      </Switch>
    </Panel>
    <Panel id="ws-discard" title="Buang perubahan yang belum disimpan?" open={!!confirm()} close={() => setConfirm(null)} confirm>
      <p>Input belum tersimpan akan dibuang. Hasil operasi yang belum pasti tetap bisa diperiksa dari workspace akun ini.</p><div class="ws-actions"><button class="ws-button" type="button" onClick={() => setConfirm(null)}>Lanjutkan mengedit</button><button class="ws-button ws-destructive" type="button" onClick={() => { const leave = confirm(); setConfirm(null); setGuard(false); leave?.(); }}>Buang dan lanjutkan</button></div>
    </Panel>
  </div>;
}
