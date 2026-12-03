import { createMemo, For, Show } from 'solid-js';
import { cx } from '../../styled-system/css';
import type { OrbitView, ScheduleEntry } from '../demo/index.ts';
import { toGridRow } from '../services/grid-calculator.ts';
import { cssVars, percent } from '../styles/runtime-bridge.ts';
import {
  wsAxisTrack,
  wsBlackout,
  wsButton,
  wsCalendar,
  wsCalendarFilters,
  wsCalendarToolbar,
  wsDay,
  wsDays,
  wsEmpty,
  wsGridEvent,
  wsGridNote,
  wsHour,
  wsMuted,
  wsSegment,
  wsSquare,
  wsSr,
  wsTimeDayHead,
  wsTimeGrid,
  wsTimeHead,
  wsTimeScroll,
  wsTrack,
  wsWeekCtl,
  wsWeekLabel,
} from '../styles/workspace.styles.ts';
import { Agenda, aria, dateLabel, dateOf, days, Icon, ordered, roomLabel, time, timeRange, wibDate } from './shared.tsx';

export type CalendarMode = 'day' | 'week' | 'agenda';
export type CalendarState = { week: number; day: number; mode: CalendarMode | null; room: string; lecturer: string; course: string };
const hours = Array.from({ length: 12 }, (_, index) => (index + 7) * 60);
const modes = [{ value: 'day', label: 'Hari' }, { value: 'week', label: 'Minggu' }, { value: 'agenda', label: 'Agenda' }] as const;

// Adapted TimeGrid anatomy from prototype/CalendarView. Tick math stays in grid-calculator.
function geometry(start: number, end: number) {
  const { rowStart, rowEnd } = toGridRow(start - 420, end - start);
  return {
    '--orbit-event-top': percent((rowStart - 1) / 132 * 100),
    '--orbit-event-height': percent((rowEnd - rowStart) / 132 * 100),
  } as const;
}

function layout(entries: readonly ScheduleEntry[]) {
  const events: { entry: ScheduleEntry; lane: number; span: number }[] = [];
  let group: typeof events = [];
  let ends: number[] = [];
  const finish = () => { for (const event of group) event.span = ends.length; events.push(...group); group = []; ends = []; };
  for (const entry of ordered(entries)) {
    if (ends.length > 0 && entry.start >= Math.max(...ends)) finish();
    const free = ends.findIndex(end => end <= entry.start);
    const lane = free === -1 ? ends.length : free;
    ends[lane] = entry.end;
    group.push({ entry, lane, span: 1 });
  }
  finish();
  return events;
}

export function Calendar(props: { view: OrbitView; state: CalendarState; mobile: boolean; patch: (patch: Partial<CalendarState>) => void; open: (entry: ScheduleEntry) => void; admin?: boolean }) {
  const mode = () => props.state.mode ?? (props.mobile ? 'day' : 'week');
  const date = (day: number) => dateOf(props.view.semester.startDate, props.state.week, day);
  const entries = createMemo(() => props.view.schedule.filter(entry => entry.week === props.state.week && (!props.admin || (
    (!props.state.room || entry.roomId === props.state.room) && (!props.state.lecturer || entry.lecturerId === props.state.lecturer) && (!props.state.course || entry.sessionId === props.state.course)
  ))));
  const lecturerOptions = createMemo(() => [...new Map(props.view.schedule.map(entry => [entry.lecturerId, entry])).values()]);
  const courseOptions = createMemo(() => [...new Map(props.view.schedule.map(entry => [entry.sessionId, entry])).values()]);
  const uniqueEntries = (key: 'sessionId' | 'lecturerId') => key === 'lecturerId' ? lecturerOptions() : courseOptions();
  const selectedEntries = createMemo(() => mode() === 'day' ? entries().filter(entry => entry.weekday === props.state.day) : entries());
  const visibleDays = () => mode() === 'day' ? [props.state.day] : [1, 2, 3, 4, 5];
  const dayLayouts = createMemo(() => {
    const byDay = new Map<number, ReturnType<typeof layout>>();
    for (const day of visibleDays()) {
      byDay.set(day, layout(entries().filter(entry => entry.weekday === day)));
    }
    return byDay;
  });
  const maxOverlap = createMemo(() => {
    let max = 0;
    for (const items of dayLayouts().values()) {
      for (const item of items) {
        if (item.span > max) max = item.span;
      }
    }
    return max;
  });
  const weekRange = () => `${dateLabel(date(1))} – ${dateLabel(date(5))}`;

  return <section class={wsCalendar} aria-label="Kalender jadwal">
    <div class={wsCalendarToolbar}>
      <div class={wsWeekCtl}><button type="button" class={wsSquare} aria-label="Minggu sebelumnya" disabled={props.state.week <= 1} onClick={() => props.patch({ week: props.state.week - 1 })}><Icon name="back" /></button>
        <label><span class={wsSr}>Minggu semester</span><select value={props.state.week} onChange={event => props.patch({ week: Number(event.currentTarget.value) })}>
          <For each={Array.from({ length: props.view.semester.weeks }, (_, index) => index + 1)}>{week => <option value={week} selected={props.state.week === week}>Minggu {week}</option>}</For>
        </select></label><button type="button" class={wsSquare} aria-label="Minggu berikutnya" disabled={props.state.week >= props.view.semester.weeks} onClick={() => props.patch({ week: props.state.week + 1 })}><Icon name="next" /></button>
      </div>
      <span class={wsWeekLabel} aria-live="polite">{weekRange()} · WIB</span>
      <div class={wsSegment} role="group" aria-label="Tampilan jadwal"><For each={modes}>{item => <button type="button" aria-pressed={aria(mode() === item.value)} onClick={() => props.patch({ mode: item.value })}>{item.label}</button>}</For></div>
    </div>
    <Show when={props.admin}>
      <div class={wsCalendarFilters}>
        <label>Ruangan<select value={props.state.room} onChange={event => props.patch({ room: event.currentTarget.value })}><option value="">Semua ruangan</option><For each={props.view.rooms}>{room => <option value={room.id}>{room.name}</option>}</For></select></label>
        <label>Dosen<select value={props.state.lecturer} onChange={event => props.patch({ lecturer: event.currentTarget.value })}><option value="">Semua dosen</option><For each={uniqueEntries('lecturerId')}>{entry => <option value={entry.lecturerId}>{entry.lecturerName}</option>}</For></select></label>
        <label>Kelas<select value={props.state.course} onChange={event => props.patch({ course: event.currentTarget.value })}><option value="">Semua kelas</option><For each={uniqueEntries('sessionId')}>{entry => <option value={entry.sessionId}>{entry.courseCode} · {entry.className}</option>}</For></select></label>
      </div>
    </Show>
    <Show when={mode() === 'day'}>
      <div class={wsDays} role="group" aria-label="Hari kerja"><For each={days}>{(day, index) => <button class={wsDay} type="button" aria-pressed={aria(props.state.day === index() + 1)} aria-label={`${day}, ${dateLabel(date(index() + 1))}`} onClick={() => props.patch({ day: index() + 1 })}><strong>{day.slice(0, 3)}</strong><span>{dateLabel(date(index() + 1))}</span></button>}</For></div>
    </Show>
    <Show when={mode() !== 'agenda'} fallback={<Agenda entries={entries()} view={props.view} open={props.open} empty="Tidak ada sesi pada minggu dan filter ini." />}>
      <Show when={selectedEntries().length === 0}><p class={wsEmpty}>Tidak ada sesi pada {mode() === 'day' ? 'hari' : 'minggu'} dan filter ini.</p></Show>
      <Show when={maxOverlap() >= 2}>
        <p class={wsMuted} role="status">
          Hingga {maxOverlap()} kelas berlangsung bersamaan pada jam yang sama.{' '}
          <button type="button" class={wsButton()} onClick={() => props.patch({ mode: 'agenda' })}>Buka daftar Agenda</button>
        </p>
      </Show>
      <Show when={props.mobile && mode() === 'week'}><p id="ws-week-scroll" class={wsMuted}>Geser untuk melihat seluruh minggu, atau pilih Agenda.</p></Show>
      <div class={wsTimeScroll} tabindex={props.mobile && mode() === 'week' ? 0 : undefined} role="region" aria-label="Linimasa jadwal" aria-describedby={props.mobile && mode() === 'week' ? 'ws-week-scroll' : undefined}>
        <div class={wsTimeGrid({ mode: mode() === 'week' ? 'week' : 'day' })} data-mode={mode()}>
          <div><div class={wsTimeHead}>WIB</div><div class={wsAxisTrack}><For each={hours}>{hour => <span class={wsHour} style={cssVars({ '--orbit-hour-top': percent((hour - 420) / 660 * 100) })}>{time(hour)}</span>}</For></div></div>
          <For each={visibleDays()}>{day => <section aria-label={`${days[day - 1]}, ${dateLabel(date(day))}`}>
            <h3 class={cx(wsTimeHead, wsTimeDayHead)} data-today={date(day) === wibDate(props.view.now)}>{days[day - 1]} <small>{dateLabel(date(day))}</small></h3>
            <div class={wsTrack}>
              <span class={wsBlackout({ kind: 'academic' })} style={cssVars(day === 5 ? geometry(690, 810) : geometry(720, 780))}>Jeda akademik</span>
              <For each={props.view.blackouts.filter(blackout => blackout.roomId === props.state.room && blackout.weekday === day && (!blackout.week || blackout.week === props.state.week))}>{blackout => <span class={wsBlackout({ kind: 'room' })} style={cssVars(geometry(blackout.start, blackout.end))}>Blackout GKU</span>}</For>
              <For each={dayLayouts().get(day) ?? []}>{({ entry, lane, span }) => <button type="button" class={cx('ws-grid-event', wsGridEvent)} data-changed={!!entry.changeId}
                style={cssVars({ ...geometry(entry.start, entry.end), '--orbit-event-left': percent(lane / span * 100), '--orbit-event-width': percent(100 / span) })}
                aria-label={`${entry.courseName}, ${entry.className}, ${timeRange(entry)} WIB, ${roomLabel(props.view, entry.roomId)}${entry.changeId ? ', jadwal berubah' : ''}`} onClick={() => props.open(entry)}>
                <b>{entry.courseName}</b><small>{timeRange(entry)} · {entry.roomId}{entry.changeId ? ' · Jadwal berubah' : ''}</small>
              </button>}</For>
            </div>
          </section>}</For>
        </div>
      </div>
    </Show>
    <p class={wsGridNote}>Durasi aktual · jeda akademik Sen–Kam 12.00–13.00, Jum 11.30–13.30 · buffer ruangan 15 menit. <Show when={props.admin}>Pilih ruangan untuk melihat blok GKU.</Show></p>
  </section>;
}
