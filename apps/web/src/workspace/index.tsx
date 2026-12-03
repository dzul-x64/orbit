import { createEffect, createMemo, createSignal, For, Match, onSettled, Show, Switch, untrack } from 'solid-js';
import { cx } from '../../styled-system/css';
import type { ChangeRequest, DemoAdapter, OrbitCommand, OrbitResult, OrbitView, ScheduleEntry } from '../demo/index.ts';
import { MEDIA_QUERIES } from '../styles/breakpoints.ts';
import { cssVars, percent } from '../styles/runtime-bridge.ts';
import {
  wsActions,
  wsBrand,
  wsButton,
  wsCard,
  wsConnection,
  wsEmpty,
  wsExplore,
  wsExploreField,
  wsExploreMarker,
  wsExplorePlace,
  wsEyebrow,
  wsFacts,
  wsFeedback,
  wsList,
  wsLive,
  wsMain,
  wsMuted,
  wsNav,
  wsNotice,
  wsNoticeTrigger,
  wsSegment,
  wsShell,
  wsSidebar,
  wsSidebarFoot,
  wsSidebarLabel,
  wsSkip,
  wsSquare,
  wsTools,
  wsTopbar,
  wsTopContext,
  wsWorkflow,
} from '../styles/workspace.styles.ts';
import { Calendar, type CalendarMode, type CalendarState } from './calendar.tsx';
import { ChangeHistory, Pages } from './pages.tsx';
import { homePath, roleLabels, workspacePath, workspaceRoutes } from './routes.ts';
import { aria, Badge, currentWeek, dateLabel, Icon, isWaiting, Panel, stamp, wibDate } from './shared.tsx';
import { Reschedule, SessionDetail, TicketDetail } from './workflows.tsx';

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
const receiptKey = (accountId: string, epoch: number) => `orbit-workspace-receipt:${accountId}:${epoch}`;
const exploreKey = (accountId: string, epoch: number) => `orbit-workspace-explore:${accountId}:${epoch}`;
const calendarKey = (accountId: string, semesterId: string, epoch: number) => `orbit-workspace-cal:${accountId}:${semesterId}:${epoch}`;
function storedReceipt(accountId: string, epoch: number) {
  try { return sessionStorage.getItem(receiptKey(accountId, epoch)) ?? undefined; }
  catch { return undefined; }
}
function storedExplore(accountId: string, epoch: number) {
  try { return sessionStorage.getItem(exploreKey(accountId, epoch)) === '1'; }
  catch { return false; }
}
function entryKey(entry: Pick<ScheduleEntry, 'sessionId' | 'week' | 'weekday' | 'start' | 'end' | 'roomId' | 'changeId'>): string {
  return `${entry.sessionId}:${entry.week}:${entry.weekday}:${entry.start}:${entry.end}:${entry.roomId}:${entry.changeId ?? ''}`;
}
function restoreCalendarState(accountId: string, epoch: number, initial: OrbitView, clockDay: (iso: string) => number): CalendarState {
  const fallback: CalendarState = {
    week: Math.max(1, Math.min(initial.semester.weeks, currentWeek(initial))),
    day: clockDay(initial.now),
    mode: null,
    room: '',
    lecturer: '',
    course: '',
  };
  try {
    const raw = sessionStorage.getItem(calendarKey(accountId, initial.semester.id, epoch));
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<CalendarState> | null;
    if (!parsed || typeof parsed !== 'object') return fallback;
    const week = typeof parsed.week === 'number' && Number.isInteger(parsed.week) && parsed.week >= 1 && parsed.week <= initial.semester.weeks
      ? parsed.week
      : fallback.week;
    const day = typeof parsed.day === 'number' && Number.isInteger(parsed.day) && parsed.day >= 1 && parsed.day <= 5
      ? parsed.day
      : fallback.day;
    const mode: CalendarMode | null = parsed.mode === 'day' || parsed.mode === 'week' || parsed.mode === 'agenda'
      ? parsed.mode
      : null;
    const validRoom = typeof parsed.room === 'string' && initial.rooms.some(r => r.id === parsed.room) ? parsed.room : '';
    const validLecturer = typeof parsed.lecturer === 'string' && initial.schedule.some(s => s.lecturerId === parsed.lecturer) ? parsed.lecturer : '';
    const validCourse = typeof parsed.course === 'string' && initial.schedule.some(s => s.sessionId === parsed.course) ? parsed.course : '';
    return { week, day, mode, room: validRoom, lecturer: validLecturer, course: validCourse };
  } catch {
    return fallback;
  }
}

type PanelFrame =
  | { kind: 'notifications' }
  | { kind: 'profile' }
  | { kind: 'course'; sessionId: string; week: number }
  | { kind: 'request'; sessionId: string; week: number; snapshot: ScheduleEntry }
  | { kind: 'ticket'; ticketId: string }
  | { kind: 'history'; sessionId?: string };

export default function Workspace(props: WorkspaceProps) {
  const epoch = props.adapter.getEpoch();
  const [view, setView] = createSignal(props.adapter.getView());
  const account = createMemo(() => view().account?.id === props.accountId ? view().account : null);
  const role = () => account()?.role;
  const menu = () => { const current = role(); return current ? workspaceRoutes[current] : []; };
  const active = () => { const current = role(); return current ? menu().find(route => workspacePath(current, route.slug) === props.path) : undefined; };
  const clockDay = (iso: string) => Math.min(5, new Date(wibDate(iso)).getUTCDay() || 1);
  const initial = untrack(view);
  const [calendar, setCalendar] = createSignal<CalendarState>(restoreCalendarState(props.accountId, epoch, initial, clockDay));
  const patchCalendar = (patch: Partial<CalendarState>) => setCalendar(state => ({ ...state, ...patch }));
  const [mobile, setMobile] = createSignal(false);
  const [online, setOnline] = createSignal(true);
  const [dirty, setDirty] = createSignal(false);
  const [stack, setStack] = createSignal<PanelFrame[]>([]);
  const [explore, setExplore] = createSignal(storedExplore(props.accountId, epoch));
  const [noticeFilter, setNoticeFilter] = createSignal('all');
  const [unreadPending, setUnreadPending] = createSignal(false);
  const [expiring, setExpiring] = createSignal(false);
  const [expiryOperation, setExpiryOperation] = createSignal<string>();
  const [opBusy, setOpBusy] = createSignal(false);
  const [confirm, setConfirm] = createSignal<(() => void) | null>(null);
  const [message, setMessage] = createSignal(props.adapter.storageWarning() ?? '');
  const [receipt, setReceipt] = createSignal(storedReceipt(props.accountId, epoch));
  const [receiptBusy, setReceiptBusy] = createSignal(false);
  const saveReceipt = (id: string | undefined) => {
    setReceipt(id);
    try { if (id) sessionStorage.setItem(receiptKey(props.accountId, epoch), id); else sessionStorage.removeItem(receiptKey(props.accountId, epoch)); }
    catch { /* Retain receipt in workspace memory if storage is unavailable. */ }
  };
  const refresh = () => { if (props.adapter.getAccount()?.id === props.accountId) setView(props.adapter.getView()); };
  const report = (text: string) => setMessage(text);
  const setGuard = (value: boolean) => { setDirty(value); props.onDirtyChange?.(value); };
  const guard = (action: () => void) => { if (dirty()) setConfirm(() => action); else action(); };
  const top = () => stack()[stack().length - 1];
  const surface = () => top()?.kind;
  const findLiveEntry = (sessionId: string, week: number) =>
    view().schedule.find(item => item.sessionId === sessionId && item.week === week);
  const selectedEntry = () => {
    const t = top();
    if (!t) return undefined;
    if (t.kind === 'course') return findLiveEntry(t.sessionId, t.week);
    if (t.kind === 'request') return t.snapshot;
    return undefined;
  };
  const requestSourceChanged = () => {
    const t = top();
    if (t?.kind !== 'request') return false;
    const live = findLiveEntry(t.sessionId, t.week);
    return !live || entryKey(live) !== entryKey(t.snapshot);
  };
  const selectedTicket = () => { const frame = top(); return frame?.kind === 'ticket' ? frame.ticketId : undefined; };
  const ticket = () => view().tickets.find(item => item.id === selectedTicket());
  const historySelection = () => { const frame = top(); return frame?.kind === 'history' ? frame.sessionId : undefined; };
  const enter = (frame: PanelFrame) => setStack(s => [...s, frame]);
  const back = () => guard(() => { const s = stack(); setStack(s.length <= 1 ? [] : s.slice(0, -1)); });
  const closePanel = () => guard(() => setStack([]));
  const submitCommand = async (command: OrbitCommand, operationId: string): Promise<OrbitResult> => {
    setOpBusy(true);
    saveReceipt(operationId);
    try {
      const result = await props.adapter.mutate(command, { operationId, actorId: props.accountId });
      if (result.ok) {
        saveReceipt(undefined);
        refresh();
        report(result.ticket ? `Operasi tersimpan (${result.ticket.id}).` : 'Operasi tersimpan.');
      } else if (result.code === 'UNCERTAIN') {
        const opId = result.operationId ?? operationId;
        saveReceipt(opId);
        report(result.message);
      } else {
        saveReceipt(undefined);
        refresh();
        report(result.message);
      }
      return result;
    } catch {
      report('Hasil tidak dapat dikonfirmasi. Periksa hasil operasi sebelum mencoba ulang.');
      return { ok: false, code: 'UNCERTAIN', operationId, message: 'Hasil tidak dapat dikonfirmasi.' };
    } finally {
      setOpBusy(false);
    }
  };
  const reconcileCommand = async (operationId: string): Promise<OrbitResult> => {
    setOpBusy(true);
    try {
      const result = props.adapter.reconcile(operationId);
      if (result.ok || (result.code !== 'UNCERTAIN' && result.code !== 'BUSY')) {
        saveReceipt(undefined);
        refresh();
      }
      report(result.ok ? 'Hasil terkonfirmasi tersimpan. Data demo telah diperbarui.' : result.message);
      return result;
    } catch {
      report('Hasil belum bisa diperiksa. Tidak ada pengiriman ulang.');
      return { ok: false, code: 'UNCERTAIN', operationId, message: 'Pemeriksaan hasil belum berhasil.' };
    } finally {
      setOpBusy(false);
    }
  };
  const resolveReceipt = () => {
    const id = receipt();
    if (!id || receiptBusy() || opBusy()) return;
    setReceiptBusy(true);
    try {
      const result = props.adapter.reconcile(id);
      if (result.ok || (result.code !== 'UNCERTAIN' && result.code !== 'BUSY')) { saveReceipt(undefined); refresh(); }
      report(result.ok ? 'Hasil terkonfirmasi tersimpan. Data demo telah diperbarui.' : result.message);
    } catch { report('Hasil belum bisa diperiksa. Tidak ada pengiriman ulang.'); }
    finally { setReceiptBusy(false); }
  };
  const navigate = (path: string) => { if (path !== props.path) guard(() => { setStack([]); setExplore(false); props.navigate(path); }); };
  const openEntry = (entry: ScheduleEntry) => enter({ kind: 'course', sessionId: entry.sessionId, week: entry.week });
  const openTicket = (item: ChangeRequest) => enter({ kind: 'ticket', ticketId: item.id });
  const openHistory = (sessionId?: string) => enter({ kind: 'history', ...(sessionId ? { sessionId } : {}) });
  const signOut = () => guard(() => { setStack([]); props.signOut(); });
  const clickRoute = (event: MouseEvent, path: string) => { if (event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return; event.preventDefault(); navigate(path); };

  const toggleExplore = () => { if (dirty()) setConfirm(() => () => setExplore(!explore())); else setExplore(!explore()); };
  const goExplore = (event: MouseEvent, path: string) => {
    if (event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    guard(() => {
      setExplore(false);
      if (path !== props.path) props.navigate(path);
      else queueMicrotask(() => document.getElementById('ws-page-title')?.focus());
    });
  };

  let firstPath = true;
  createEffect(() => props.path, () => {
    if (firstPath) { firstPath = false; return; }
    setStack([]);
    setGuard(false);
    queueMicrotask(() => document.getElementById('ws-page-title')?.focus());
  });

  // PUB-15: Keep document.title synchronized with active workspace page & role.
  createEffect(
    () => [explore(), role(), active()] as const,
    ([isExplore, r, route]) => {
      const roleName = r ? roleLabels[r] : 'Workspace';
      if (isExplore) {
        document.title = `Peta destinasi kerja · ${roleName} | ORBIT`;
      } else if (!r) {
        document.title = 'Sesi demo tidak tersedia | ORBIT';
      } else if (!route) {
        document.title = `Akses dibatasi · ${roleName} | ORBIT`;
      } else {
        document.title = `${route.label} · ${roleName} | ORBIT`;
      }
    },
  );

  // WS-07: If open course detail disappears or loses visibility on refresh, close cleanly with feedback.
  createEffect(
    () => {
      const t = top();
      return t?.kind === 'course' && !findLiveEntry(t.sessionId, t.week);
    },
    (missing) => {
      if (missing) {
        setStack(s => s.slice(0, -1));
        report('Sesi tidak lagi tersedia dalam jadwal aktif akun ini.');
      }
    },
  );

  // Exploration & calendar filter preferences are account+semester+epoch scoped (WS-02, WS-08).
  createEffect(explore, enabled => {
    try { sessionStorage.setItem(exploreKey(props.accountId, epoch), enabled ? '1' : '0'); }
    catch { /* Storage unavailable; preference lives in workspace memory for this session only. */ }
  });
  createEffect(calendar, state => {
    try { sessionStorage.setItem(calendarKey(props.accountId, view().semester.id, epoch), JSON.stringify(state)); }
    catch { /* Storage unavailable; calendar state lives in memory for this session. */ }
  });

  onSettled(() => {
    const media = window.matchMedia(MEDIA_QUERIES.workspaceMobile);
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
      const result = operation ? props.adapter.reconcile(operation) : await props.adapter.mutate({ kind: 'expire' }, { actorId: props.accountId });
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
      const result: OrbitResult = await props.adapter.mutate({ kind: 'read-notice', noticeId }, { actorId: props.accountId });
      if (result.ok) refresh();
      else report(result.message);
    } catch { report('Status baca tidak terkonfirmasi.'); }
    finally { setUnreadPending(false); }
  };
  // WS-10: Single memoized notice grouping + deterministic sort + unread counter.
  const waitingTicketIds = createMemo(() => new Set(view().tickets.filter(item => isWaiting(item)).map(item => item.id)));
  const noticeAction = (id: string) => waitingTicketIds().has(id);
  const groupedNotices = createMemo(() => {
    const waiting = waitingTicketIds();
    const filter = noticeFilter();
    const filtered = view().notices
      .filter(item => filter === 'all' || (filter === 'unread' ? !item.read : item.actionNeeded && waiting.has(item.ticketId)))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt) || a.id.localeCompare(b.id));
    const groups = new Map<string, typeof filtered>();
    for (const notice of filtered) {
      const d = wibDate(notice.createdAt);
      const list = groups.get(d);
      if (list) list.push(notice);
      else groups.set(d, [notice]);
    }
    return [...groups.entries()].map(([date, items]) => ({ date, items }));
  });
  const unreadCount = createMemo(() => view().notices.reduce((sum, notice) => sum + (notice.read ? 0 : 1), 0));

  function ExploreView(props: { routes: ReturnType<typeof menu>; role: NonNullable<ReturnType<typeof role>> }) {
    const count = props.routes.length;
    const angleStep = count ? (2 * Math.PI) / count : 0;
    return (
      <section class={wsExplore} aria-label="Peta destinasi kerja">
        <h1 id="ws-map-title" tabindex="-1">Peta destinasi kerja</h1>
        <nav class={wsExploreField} aria-label="Tujuan peran aktif">
          {props.routes.map((route, index) => {
            const angle = index * angleStep - Math.PI / 2;
            const x = 50 + 40 * Math.cos(angle);
            const y = 50 + 40 * Math.sin(angle);
            return (
              <a href={workspacePath(props.role, route.slug)} class={cx('ws-explore-place', wsExplorePlace)} aria-current={active()?.slug === route.slug ? 'page' : undefined} style={cssVars({ '--orbit-explore-x': percent(x), '--orbit-explore-y': percent(y) })} onClick={event => goExplore(event, workspacePath(props.role, route.slug))}>
                <span class={wsExploreMarker}><Icon name={route.icon} /></span>
                <span>{route.label}</span>
              </a>
            );
          })}
        </nav>
        <p class={wsMuted}>Hanya rute yang diizinkan untuk peran Anda ditampilkan.</p>
      </section>
    );
  }

  return <div class={cx('ws-shell', wsShell)} data-explore={explore() ? 'true' : undefined}>
    <a class={wsSkip} href="#ws-main">Lewati ke konten</a>
    <header class={wsTopbar}>
      <div class={wsBrand}><Icon name="orbit" /><span>ORBIT</span><small>WORKSPACE</small></div>
      <div class={wsTopContext}><span>{role() ? roleLabels[role()!] : 'Workspace'}</span><span aria-hidden="true">/</span><strong>{active()?.label ?? 'Akses'}</strong></div>
      <div class={wsTools}><span class={wsConnection} role="status"><i />{online() ? 'Demo lokal' : 'Luring · demo lokal'}</span>
        <Show when={account()}><button class={cx(wsSquare, wsNoticeTrigger)} type="button" aria-label={`Notifikasi${unreadCount() ? `, ${unreadCount()} belum dibaca` : ''}`} onClick={() => enter({ kind: 'notifications' })}><Icon name="bell" /><Show when={unreadCount()}><span aria-hidden="true">{unreadCount()}</span></Show></button><button class={wsSquare} type="button" aria-label="Profil akun" onClick={() => enter({ kind: 'profile' })}><Icon name="profile" /></button></Show>
        <button class={wsSquare} type="button" aria-label={explore() ? 'Tutup peta destinasi kerja' : 'Buka peta destinasi kerja'} onClick={toggleExplore}><Icon name={explore() ? 'close' : 'data'} /></button>
      </div>
    </header>
    <Show when={explore() ? undefined : role()}>{current => <aside class={wsSidebar}><div class={wsSidebarLabel}><p class={wsEyebrow}>Workspace</p><strong>{roleLabels[current()]}</strong></div>
      <nav class={wsNav} aria-label="Navigasi primer"><For each={menu()}>{route => <a href={workspacePath(current(), route.slug)} aria-current={active()?.slug === route.slug ? 'page' : undefined} onClick={event => clickRoute(event, workspacePath(current(), route.slug))}><Icon name={route.icon} /><span>{route.label}</span></a>}</For></nav>
      <div class={wsSidebarFoot}><span>SEMESTER AKTIF</span><strong>{view().semester.name}</strong><small>Skenario sintetis · WIB</small></div>
    </aside>}</Show>
    <main class={wsMain} id="ws-main" tabindex="-1">
      <p class={wsLive} role="status">{message()}</p>
      <Show when={account() && receipt()}><section class={cx(wsCard, wsFeedback({ tone: 'error' }))} data-tone="error"><h2>Hasil belum pasti</h2><p>Periksa hasil operasi akun ini sebelum melakukan perubahan jadwal lain.</p><button class={wsButton()} type="button" disabled={receiptBusy()} onClick={resolveReceipt}>Periksa hasil operasi</button></section></Show>
      <div hidden={explore()}><Show when={role()} fallback={<section class={wsCard}><h1 id="ws-page-title" tabindex="-1">Sesi demo tidak tersedia</h1><p>Masuk melalui halaman pemilihan akun untuk melanjutkan.</p><button class={wsButton()} type="button" onClick={props.signOut}>Kembali ke akses demo</button></section>}>{current =>
        <Show when={active()} fallback={<section class={wsCard}><h1 id="ws-page-title" tabindex="-1">Halaman tidak tersedia untuk akun ini</h1><p>Setiap akun hanya dapat membuka workspace perannya.</p><a class={wsButton()} href={homePath(current())} onClick={event => clickRoute(event, homePath(current()))}>Ke beranda {roleLabels[current()]}</a></section>}>{route =>
          <Pages role={current()} slug={route().slug} view={view()} navigate={navigate} openEntry={openEntry} openTicket={openTicket} history={() => openHistory()} expire={() => void onExpire()} expiring={expiring()} expiryUncertain={!!expiryOperation()}
            calendar={<Calendar view={view()} state={calendar()} mobile={mobile()} patch={patchCalendar} open={openEntry} admin={current() === 'BAAK' || current() === 'KAPRODI'} />} />
        }</Show>
      }</Show></div>
      <Show when={explore() ? role() : undefined}>{current => <ExploreView routes={menu()} role={current()} />}</Show>
    </main>

    <Panel id="ws-adaptive" title={titles[surface() ?? 'course']} open={!!top() && !!account()} close={closePanel}>
      <Switch>
        <Match when={surface() === 'notifications'}><div class={wsWorkflow} aria-busy={aria(unreadPending())}><p>Notifikasi pada akun ini. Status baca tidak mengubah keputusan.</p>
          <div class={wsSegment} role="group" aria-label="Filter notifikasi"><For each={[['all', 'Semua'], ['unread', 'Belum dibaca'], ['action', 'Perlu tindakan']] as const}>{([id, label]) => <button type="button" aria-pressed={aria(noticeFilter() === id)} onClick={() => setNoticeFilter(id)}>{label}</button>}</For></div>
          <For each={groupedNotices()} fallback={<p class={wsEmpty}>Tidak ada notifikasi dalam filter ini.</p>}>{({ date, items }) => <section><h3>{dateLabel(date)}</h3><ul class={wsList}><For each={items}>{notice => <li class={wsNotice}>
            <strong>{notice.title}</strong> <Show when={!notice.read}><Badge tone="warn">Belum dibaca</Badge></Show><Show when={notice.actionNeeded && noticeAction(notice.ticketId)}><Badge tone="warn">Perlu tindakan</Badge></Show><p>{notice.message}</p><p class={wsMuted}>{stamp(notice.createdAt)}</p>
            <div class={wsActions}><Show when={!notice.read}><button class={wsButton()} type="button" aria-disabled={aria(unreadPending())} onClick={() => { document.getElementById('ws-adaptive-title')?.focus(); void markRead(notice.id); }}>Tandai dibaca</button></Show>
              <Show when={view().tickets.find(item => item.id === notice.ticketId)}>{item => <button class={wsButton()} type="button" onClick={() => openTicket(item())}>Buka permintaan</button>}</Show>
              <Show when={role() === 'MAHASISWA' && view().history.some(item => item.ticketId === notice.ticketId)}><button class={wsButton()} type="button" onClick={() => openHistory(view().history.find(item => item.ticketId === notice.ticketId)?.after.sessionId)}>Buka riwayat perubahan</button></Show>
            </div></li>}</For></ul></section>}</For>
        </div></Match>
        <Match when={surface() === 'profile'}><div class={wsWorkflow}><dl class={wsFacts}><div><dt>Nama</dt><dd>{account()?.name}</dd></div><div><dt>Akun demo</dt><dd>{account()?.username}</dd></div><div><dt>Peran aktif</dt><dd>{role() ? roleLabels[role()!] : ''}</dd></div></dl><p>Satu peran per akun. Untuk mencoba peran lain, keluar dan pilih akun di halaman akses demo.</p><p class={wsMuted}>Perubahan kata sandi dan pemulihan akun tidak aktif pada demo.</p><button class={wsButton({ tone: 'primary' })} type="button" onClick={signOut}>Keluar dari demo</button></div></Match>
        <Match when={surface() === 'course' && selectedEntry()}>{entry => (
          <>
            <Show when={stack().length > 1}><button class={wsButton()} type="button" onClick={back}>Kembali</button></Show>
            <SessionDetail entry={entry()} view={view()} receipt={receipt()} reschedule={() => enter({ kind: 'request', sessionId: entry().sessionId, week: entry().week, snapshot: entry() })} history={() => openHistory(entry().sessionId)} />
          </>
        )}</Match>
        <Match when={surface() === 'request' && selectedEntry()}>{entry => (
          <>
            <Show when={stack().length > 1}><button class={wsButton()} type="button" onClick={back}>Kembali</button></Show>
             <Reschedule entry={entry()} sourceChanged={requestSourceChanged()} demo={props.adapter} actorId={props.accountId} opBusy={opBusy()} submitCommand={submitCommand} reconcileCommand={reconcileCommand} view={view()} refresh={refresh} dirty={setGuard} report={report} receipt={receipt()} saveReceipt={saveReceipt} onSuccess={id => { report('Permintaan tersimpan. Slot tujuan terkunci sementara; jadwal lama tetap berlaku.'); if (id) setStack(frames => [...frames.slice(0, -1), { kind: 'ticket', ticketId: id }]); else closePanel(); }} />
          </>
        )}</Match>
        <Match when={surface() === 'ticket' && ticket()}>{item => (
          <>
            <Show when={stack().length > 1}><button class={wsButton()} type="button" onClick={back}>Kembali</button></Show>
            <TicketDetail ticket={item()} demo={props.adapter} actorId={props.accountId} opBusy={opBusy()} submitCommand={submitCommand} reconcileCommand={reconcileCommand} view={view()} refresh={refresh} dirty={setGuard} report={report} receipt={receipt()} saveReceipt={saveReceipt} onDecision={() => undefined} />
          </>
        )}</Match>
        <Match when={surface() === 'history'}>{
          () => (
          <>
            <Show when={stack().length > 1}><button class={wsButton()} type="button" onClick={back}>Kembali</button></Show>
            <ChangeHistory view={view()} selected={historySelection()} />
          </>
          )
        }</Match>
      </Switch>
    </Panel>
    <Panel id="ws-discard" title="Buang perubahan yang belum disimpan?" open={!!confirm()} close={() => setConfirm(null)} confirm>
      <p>Input belum tersimpan akan dibuang. Hasil operasi yang belum pasti tetap bisa diperiksa dari workspace akun ini.</p><div class={wsActions}><button class={wsButton()} type="button" onClick={() => setConfirm(null)}>Lanjutkan mengedit</button><button class={wsButton({ tone: 'destructive' })} type="button" onClick={() => { const leave = confirm(); setConfirm(null); setGuard(false); leave?.(); }}>Buang dan lanjutkan</button></div>
    </Panel>
  </div>;
}
