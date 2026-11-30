import { createEffect, For, onSettled, Show } from 'solid-js';
import type { JSX } from '@solidjs/web';
import { Orbit, House, Calendar, Database, Inbox, Bell, User, ArrowRight, X, ChevronLeft, ChevronRight, Check, Clock } from '@lucide/solid';
import type { ChangeRequest, OrbitView, ScheduleEntry } from '../demo/index.ts';
import { css } from '../../styled-system/css';

const icons = {
  orbit: Orbit,
  home: House,
  calendar: Calendar,
  data: Database,
  inbox: Inbox,
  bell: Bell,
  profile: User,
  arrow: ArrowRight,
  close: X,
  back: ChevronLeft,
  next: ChevronRight,
  check: Check,
  clock: Clock,
} as const;

export function Icon(props: { name: keyof typeof icons }) {
  const Comp = icons[props.name];
  return (
    <Comp
      size={22}
      color="currentColor"
      stroke-width={1.55}
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
    />
  );
}

export const days = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat'];
export const time = (minutes: number) => `${String(Math.floor(minutes / 60)).padStart(2, '0')}.${String(minutes % 60).padStart(2, '0')}`;
export const timeRange = (entry: { start: number; end: number }) => `${time(entry.start)}–${time(entry.end)}`;
const dateFormat = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', timeZone: 'Asia/Jakarta' });
const stampFormat = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jakarta' });
export const dateLabel = (date: string) => dateFormat.format(new Date(`${date}T12:00:00+07:00`));
export const stamp = (iso: string) => `${stampFormat.format(new Date(iso))} WIB`;
export const wibDate = (iso: string) => new Date(Date.parse(iso) + 7 * 3_600_000).toISOString().slice(0, 10);
export const dateOf = (startDate: string, week: number, day: number) => new Date(Date.parse(startDate) + ((week - 1) * 7 + (day - 1)) * 86_400_000).toISOString().slice(0, 10);
export const currentWeek = (view: OrbitView) => Math.floor((Date.parse(wibDate(view.now)) - Date.parse(view.semester.startDate)) / (7 * 86_400_000)) + 1;
export const slotStart = (entry: ScheduleEntry) => Date.parse(`${entry.date}T00:00:00+07:00`) + entry.start * 60_000;
export const slotEnd = (entry: ScheduleEntry) => slotStart(entry) + (entry.end - entry.start) * 60_000;
export const ordered = (entries: readonly ScheduleEntry[]) => [...entries].sort((a, b) => a.date.localeCompare(b.date) || a.start - b.start || a.courseCode.localeCompare(b.courseCode));
export const roomLabel = (view: OrbitView, id: string) => view.rooms.find(room => room.id === id)?.name ?? id;
export const isWaiting = (ticket: ChangeRequest) => ticket.status === 'WAITING_KAPRODI_APPROVAL';
export const aria = (value: boolean) => value ? 'true' as const : 'false' as const;

// Adapted prototype/ui/primitives Metric to shared workspace tokens.
const metric = css({ borderTop: '2px solid var(--ws-gold)', bg: 'var(--ws-surface)', padding: '18px', clipPath: 'polygon(0 0,100% 0,100% 85%,94% 100%,0 100%)' });
const metricValue = css({ fontFamily: 'display', fontSize: '38px', fontWeight: '800', color: 'var(--ws-gold)' });
export function Metric(props: { label: string; value: number }) {
  return <div class={metric}><p class="ws-muted">{props.label}</p><p class={metricValue}>{props.value}</p></div>;
}

const statusLabels: Record<string, string> = {
  PUBLISHED: 'Terpublikasi', WAITING_KAPRODI_APPROVAL: 'Menunggu Kaprodi', WAITING_PEER_CONSENT: 'Menunggu persetujuan dosen',
  APPROVED: 'Disetujui', REJECTED_BY_KAPRODI: 'Ditolak Kaprodi', REJECTED_BY_PEER: 'Ditolak dosen',
  AUTO_EXPIRED: 'Kedaluwarsa', CANCELLED_BY_REQUESTER: 'Dibatalkan pengaju', OVERRIDE_APPROVED: 'Disetujui melalui override',
};

export function Badge(props: { children: JSX.Element; tone?: 'ok' | 'warn' | 'error' | 'muted' }) {
  return <span class="ws-badge" data-tone={props.tone ?? 'muted'}>{props.children}</span>;
}

export function Status(props: { value: string }) {
  return <Badge tone={['PUBLISHED', 'APPROVED', 'OVERRIDE_APPROVED'].includes(props.value) ? 'ok' : props.value.startsWith('WAITING') ? 'warn' : 'muted'}>
    {statusLabels[props.value] ?? props.value} <span class="ws-sr">({props.value})</span>
  </Badge>;
}

export function PageHead(props: { eyebrow: string; title: string; description: string; children?: JSX.Element }) {
  return <header class="ws-page-head"><div><p class="ws-eyebrow">{props.eyebrow}</p><h1 id="ws-page-title" tabindex="-1">{props.title}</h1><p class="ws-lede">{props.description}</p></div>{props.children}</header>;
}

export function Panel(props: { id: string; title: string; open: boolean; close: () => void; confirm?: boolean; children: JSX.Element }) {
  let dialog!: HTMLDialogElement;
  let returnTo: HTMLElement | null = null;
  const restore = () => {
    if (returnTo?.isConnected) returnTo.focus();
    else document.getElementById('ws-page-title')?.focus();
    returnTo = null;
  };
  createEffect(() => ({ open: props.open, title: props.title }), ({ open }) => {
    if (open && !dialog.open) {
      returnTo = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
      restore();
    }
    if (open) dialog.querySelector<HTMLElement>(`#${props.id}-title`)?.focus();
  });
  onSettled(() => () => { if (dialog.open) dialog.close(); });
  return <dialog ref={dialog} class={`ws-dialog${props.confirm ? ' ws-confirm' : ''}`} aria-labelledby={`${props.id}-title`}
    onCancel={event => { event.preventDefault(); props.close(); }}>
    <div class="ws-dialog-head"><h2 id={`${props.id}-title`} tabindex="-1">{props.title}</h2><button class="ws-square" type="button" aria-label="Tutup panel" onClick={props.close}><Icon name="close" /></button></div>
    <Show when={props.open}><div class="ws-dialog-body">{props.children}</div></Show>
  </dialog>;
}

export function Course(props: { entry: ScheduleEntry; view: OrbitView; open: (entry: ScheduleEntry) => void }) {
  return <button type="button" class="ws-course" onClick={() => props.open(props.entry)}>
    <span class="ws-course-time">{timeRange(props.entry)} WIB</span>
    <span><strong>{props.entry.courseName}</strong><small>{props.entry.courseCode} · {props.entry.className} · {roomLabel(props.view, props.entry.roomId)}</small></span>
    <Show when={props.entry.changeId}><Badge tone="warn">Berubah</Badge></Show><Icon name="next" />
  </button>;
}

export function Agenda(props: { entries: readonly ScheduleEntry[]; view: OrbitView; open: (entry: ScheduleEntry) => void; empty?: string }) {
  const dates = () => [...new Set(ordered(props.entries).map(entry => entry.date))];
  return <For each={dates()} fallback={<p class="ws-empty">{props.empty ?? 'Tidak ada sesi pada pilihan ini.'}</p>}>{date =>
    <section class="ws-agenda-day"><h3>{days[(ordered(props.entries).find(entry => entry.date === date)?.weekday ?? 1) - 1]}, {dateLabel(date)}</h3>
      <ul class="ws-list"><For each={ordered(props.entries).filter(entry => entry.date === date)}>{entry => <li><Course entry={entry} view={props.view} open={props.open} /></li>}</For></ul>
    </section>
  }</For>;
}

export function Comparison(props: { before: ScheduleEntry; after: ScheduleEntry; view: OrbitView }) {
  return <dl class="ws-comparison">
    <div><dt>Sebelum</dt><dd>{days[props.before.weekday - 1]}, {dateLabel(props.before.date)} · {timeRange(props.before)} WIB</dd><dd>{roomLabel(props.view, props.before.roomId)}</dd></div>
    <div><dt>Sesudah</dt><dd>{days[props.after.weekday - 1]}, {dateLabel(props.after.date)} · {timeRange(props.after)} WIB</dd><dd>{roomLabel(props.view, props.after.roomId)}</dd></div>
  </dl>;
}
