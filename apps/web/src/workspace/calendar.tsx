import { createMemo, For, Show } from 'solid-js';
import type { OrbitView, ScheduleEntry } from '../demo/index.ts';
import { toGridRow } from '../services/grid-calculator.ts';
import { Agenda, aria, dateLabel, dateOf, days, Icon, ordered, roomLabel, time, timeRange, wibDate } from './shared.tsx';

export type CalendarMode = 'day' | 'week' | 'agenda';
export type CalendarState = { week: number; day: number; mode: CalendarMode | null; room: string; lecturer: string; course: string };
const hours = Array.from({ length: 12 }, (_, index) => (index + 7) * 60);
const modes = [{ value: 'day', label: 'Hari' }, { value: 'week', label: 'Minggu' }, { value: 'agenda', label: 'Agenda' }] as const;

// Adapted TimeGrid anatomy from prototype/CalendarView. Tick math stays in grid-calculator.
function geometry(start: number, end: number) {
  const { rowStart, rowEnd } = toGridRow(start - 420, end - start);
  return { top: `${(rowStart - 1) / 132 * 100}%`, height: `${(rowEnd - rowStart) / 132 * 100}%` };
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
  const uniqueEntries = (key: 'sessionId' | 'lecturerId') => [...new Map(props.view.schedule.map(entry => [entry[key], entry])).values()];
  const selectedEntries = () => mode() === 'day' ? entries().filter(entry => entry.weekday === props.state.day) : entries();
  const visibleDays = () => mode() === 'day' ? [props.state.day] : [1, 2, 3, 4, 5];
  const weekRange = () => `${dateLabel(date(1))} – ${dateLabel(date(5))}`;

  return <section class="ws-calendar" aria-label="Kalender jadwal">
    <div class="ws-calendar-toolbar">
      <div class="ws-week-ctl"><button type="button" class="ws-square" aria-label="Minggu sebelumnya" disabled={props.state.week <= 1} onClick={() => props.patch({ week: props.state.week - 1 })}><Icon name="back" /></button>
        <label><span class="ws-sr">Minggu semester</span><select value={props.state.week} onChange={event => props.patch({ week: Number(event.currentTarget.value) })}>
          <For each={Array.from({ length: props.view.semester.weeks }, (_, index) => index + 1)}>{week => <option value={week} selected={props.state.week === week}>Minggu {week}</option>}</For>
        </select></label><button type="button" class="ws-square" aria-label="Minggu berikutnya" disabled={props.state.week >= props.view.semester.weeks} onClick={() => props.patch({ week: props.state.week + 1 })}><Icon name="next" /></button>
      </div>
      <span class="ws-week-label" aria-live="polite">{weekRange()} · WIB</span>
      <div class="ws-segment" role="group" aria-label="Tampilan jadwal"><For each={modes}>{item => <button type="button" aria-pressed={aria(mode() === item.value)} onClick={() => props.patch({ mode: item.value })}>{item.label}</button>}</For></div>
    </div>
    <Show when={props.admin}>
      <div class="ws-calendar-filters">
        <label>Ruangan<select value={props.state.room} onChange={event => props.patch({ room: event.currentTarget.value })}><option value="">Semua ruangan</option><For each={props.view.rooms}>{room => <option value={room.id}>{room.name}</option>}</For></select></label>
        <label>Dosen<select value={props.state.lecturer} onChange={event => props.patch({ lecturer: event.currentTarget.value })}><option value="">Semua dosen</option><For each={uniqueEntries('lecturerId')}>{entry => <option value={entry.lecturerId}>{entry.lecturerName}</option>}</For></select></label>
        <label>Kelas<select value={props.state.course} onChange={event => props.patch({ course: event.currentTarget.value })}><option value="">Semua kelas</option><For each={uniqueEntries('sessionId')}>{entry => <option value={entry.sessionId}>{entry.courseCode} · {entry.className}</option>}</For></select></label>
      </div>
    </Show>
    <Show when={mode() === 'day'}>
      <div class="ws-days" role="group" aria-label="Hari kerja"><For each={days}>{(day, index) => <button class="ws-day" type="button" aria-pressed={aria(props.state.day === index() + 1)} aria-label={`${day}, ${dateLabel(date(index() + 1))}`} onClick={() => props.patch({ day: index() + 1 })}><strong>{day.slice(0, 3)}</strong><span>{dateLabel(date(index() + 1))}</span></button>}</For></div>
    </Show>
    <Show when={mode() !== 'agenda'} fallback={<Agenda entries={entries()} view={props.view} open={props.open} empty="Tidak ada sesi pada minggu dan filter ini." />}>
      <Show when={selectedEntries().length === 0}><p class="ws-empty">Tidak ada sesi pada {mode() === 'day' ? 'hari' : 'minggu'} dan filter ini.</p></Show>
      <Show when={props.mobile && mode() === 'week'}><p id="ws-week-scroll" class="ws-muted">Geser untuk melihat seluruh minggu, atau pilih Agenda.</p></Show>
      <div class="ws-time-scroll" tabindex={props.mobile && mode() === 'week' ? 0 : undefined} role="region" aria-label="Linimasa jadwal" aria-describedby={props.mobile && mode() === 'week' ? 'ws-week-scroll' : undefined}>
        <div class="ws-timegrid" data-mode={mode()}>
          <div class="ws-timeaxis" aria-hidden="true"><div class="ws-time-head">WIB</div><div class="ws-track"><For each={hours}>{hour => <span class="ws-hour" style={{ top: `${(hour - 420) / 660 * 100}%` }}>{time(hour)}</span>}</For></div></div>
          <For each={visibleDays()}>{day => <section class="ws-timeday" aria-label={`${days[day - 1]}, ${dateLabel(date(day))}`}>
            <h3 class="ws-time-head" data-today={date(day) === wibDate(props.view.now)}>{days[day - 1]} <small>{dateLabel(date(day))}</small></h3>
            <div class="ws-track">
              <span class="ws-blackout" style={day === 5 ? geometry(690, 810) : geometry(720, 780)}>Jeda akademik</span>
              <For each={props.view.blackouts.filter(blackout => blackout.roomId === props.state.room && blackout.weekday === day && (!blackout.week || blackout.week === props.state.week))}>{blackout => <span class="ws-blackout ws-blackout-room" style={geometry(blackout.start, blackout.end)}>Blackout GKU</span>}</For>
              <For each={layout(entries().filter(entry => entry.weekday === day))}>{({ entry, lane, span }) => <button type="button" class="ws-grid-event" data-changed={!!entry.changeId}
                style={{ ...geometry(entry.start, entry.end), left: `${lane / span * 100}%`, width: `${100 / span}%` }}
                aria-label={`${entry.courseName}, ${entry.className}, ${timeRange(entry)} WIB, ${roomLabel(props.view, entry.roomId)}${entry.changeId ? ', jadwal berubah' : ''}`} onClick={() => props.open(entry)}>
                <b>{entry.courseName}</b><small>{timeRange(entry)} · {entry.roomId}{entry.changeId ? ' · Jadwal berubah' : ''}</small>
              </button>}</For>
            </div>
          </section>}</For>
        </div>
      </div>
    </Show>
    <p class="ws-grid-note">Durasi aktual · jeda akademik Sen–Kam 12.00–13.00, Jum 11.30–13.30 · buffer ruangan 15 menit. <Show when={props.admin}>Pilih ruangan untuk melihat blok GKU.</Show></p>
  </section>;
}
