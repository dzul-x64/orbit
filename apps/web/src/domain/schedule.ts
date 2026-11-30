import type {
  ChangePreview, ChangeRequest, ChangeSelection, Evaluation, Issue, OrbitState, Placement, Recommendation,
  Reservation, ScheduleChange, ScheduleEntry, ScheduleMove, Session, Window,
} from './model.ts';

export const ROOM_BUFFER = 15;
export const DAY_START = 7 * 60;
export const DAY_END = 18 * 60;
export const TICK = 5;
const WIB = 7 * 60 * 60 * 1000;

export function wibIso(time: number): string {
  return `${new Date(time + WIB).toISOString().slice(0, 23).replace(/\.000$/, '')}+07:00`;
}

function dateFor(state: OrbitState, week: number, weekday: number): string {
  const date = new Date(`${state.semester.startDate}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + (week - 1) * 7 + weekday - 1);
  return date.toISOString().slice(0, 10);
}

export function startInstant(entry: ScheduleEntry): number {
  return Date.parse(`${entry.date}T00:00:00+07:00`) + entry.start * 60_000;
}

export const durationOf = (session: Session): number => session.sks * (session.kind === 'LAB' ? 170 : 50);
const samePlacement = (a: Placement, b: Placement) => a.weekday === b.weekday && a.start === b.start && a.roomId === b.roomId;

function entry(state: OrbitState, session: Session, week: number, placement: Placement, changeId?: string): ScheduleEntry {
  const { id, base: _base, siblingGroup: _sibling, ...metadata } = session;
  const duration = durationOf(session);
  return {
    ...metadata, weekday: placement.weekday, start: placement.start, roomId: placement.roomId,
    id: `${id}:${week}`, sessionId: id, week, date: dateFor(state, week, placement.weekday),
    duration, end: placement.start + duration, participants: state.krs.filter((row) => row.sessionId === id).length,
    ...(changeId ? { changeId } : {}),
  };
}

function approvedChange(state: OrbitState, sessionId: string, week: number, scope: ScheduleChange['scope']) {
  return state.history.find((row) => row.after.sessionId === sessionId && row.after.week === week && row.scope === scope);
}

export function effectiveSchedule(state: OrbitState): ScheduleEntry[] {
  return Array.from({ length: state.semester.weeks }, (_, index) => index + 1).flatMap((week) =>
    state.sessions.map((session) => {
      const change = approvedChange(state, session.id, week, 'INCIDENTAL') ?? approvedChange(state, session.id, week, 'PERMANENT');
      return entry(state, session, week, change?.after ?? session.base, change?.id);
    }),
  ).sort((a, b) => a.date.localeCompare(b.date) || a.start - b.start || a.roomId.localeCompare(b.roomId));
}

export const isWaiting = (ticket: ChangeRequest) => ticket.status === 'WAITING_KAPRODI_APPROVAL';
export const atCutoff = (now: string, ticket: ChangeRequest) => Date.parse(now) >= Date.parse(ticket.preview.cutoff);

export function reservations(state: OrbitState): Reservation[] {
  return state.tickets.filter(isWaiting).flatMap((ticket) => ticket.preview.moves.map(({ after }) => ({
    ticketId: ticket.id, sessionId: after.sessionId, week: after.week, weekday: after.weekday,
    start: after.start, end: after.end + ROOM_BUFFER, roomId: after.roomId,
  })));
}

type Range = Pick<Window, 'start' | 'end' | 'weekday'>;
const overlaps = (a: Range, b: Range) => a.weekday === b.weekday && a.start < b.end && b.start < a.end;
const applies = (window: Window, event: ScheduleEntry) => window.week === undefined || event.week === window.week;

function placementIssues(
  state: OrbitState, moves: ScheduleMove[], schedule: ScheduleEntry[], ignoreTicketId?: string,
): Issue[] {
  const locks = reservations(state).filter((lock) => lock.ticketId !== ignoreTicketId);
  const issues: Issue[] = [];
  for (const { after } of moves) {
    const add = (code: Issue['code'], message: string) => {
      if (!issues.some((issue) => issue.code === code && issue.week === after.week)) issues.push({ code, message, week: after.week });
    };
    const { week, sessionId } = after;
    const session = state.sessions.find((item) => item.id === sessionId)!;
    const room = state.rooms.find((item) => item.id === after.roomId)!;
    const occupied = { ...after, end: after.end + ROOM_BUFFER };
    if (room.kind !== after.kind) add('ROOM_TYPE', 'Tipe ruang tidak cocok dengan sesi.');
    if (room.capacity < after.participants) add('ROOM_CAPACITY', 'Kapasitas ruang tidak cukup.');
    for (const window of state.blackouts) {
      if (applies(window, after) && (window.roomId ? window.roomId === room.id && overlaps(window, occupied) : overlaps(window, after))) {
        add('BLACKOUT', window.label);
      }
    }
    if (state.unavailability.some((window) => window.lecturerId === after.lecturerId && applies(window, after) && overlaps(window, after))) {
      add('LECTURER_UNAVAILABLE', 'Dosen tidak tersedia pada jam ini.');
    }
    for (const lock of locks) {
      if (lock.week === week && (lock.sessionId === sessionId || (lock.roomId === room.id && overlaps(lock, occupied)))) {
        add('SOFT_LOCK', 'Sesi atau ruang sedang ditahan oleh pengajuan lain.');
      }
    }
    const students = new Set(state.krs.filter((row) => row.sessionId === sessionId).map((row) => row.studentId));
    for (const other of schedule) {
      if (other.week !== week || other.sessionId === sessionId) continue;
      if (session.siblingGroup && after.weekday === other.weekday &&
          state.sessions.some((item) => item.id === other.sessionId && item.siblingGroup === session.siblingGroup)) {
        add('SIBLING_CONFLICT', 'Sesi pecahan harus berlangsung pada hari berbeda.');
      }
      if (other.roomId === room.id && overlaps(occupied, { ...other, end: other.end + ROOM_BUFFER })) {
        add('ROOM_CONFLICT', 'Ruang terpakai atau jeda ruang 15 menit belum terpenuhi.');
      }
      if (!overlaps(after, other)) continue;
      if (other.lecturerId === after.lecturerId) add('LECTURER_CONFLICT', 'Dosen mengajar sesi lain pada jam ini.');
      if (state.krs.some((row) => row.sessionId === other.sessionId && students.has(row.studentId))) {
        add('KRS_CONFLICT', 'Jadwal bertabrakan dengan KRS peserta.');
      }
    }
  }
  return issues;
}

export function evaluatePlacement(
  state: OrbitState, now: string, selection: ChangeSelection, target: Placement,
  options: { ignoreTicketId?: string; emergency?: boolean; schedule?: ScheduleEntry[] } = {},
): Evaluation {
  const fail = (code: Issue['code'], message: string): Evaluation => ({ ok: false, version: state.version, issues: [{ code, message }] });
  const session = state.sessions.find(({ id }) => id === selection.sessionId);
  if (!session) return fail('NOT_FOUND', 'Sesi tidak ditemukan.');
  if (!Number.isInteger(selection.week) || selection.week < 1 || selection.week > state.semester.weeks ||
      (selection.scope !== 'INCIDENTAL' && selection.scope !== 'PERMANENT')) {
    return fail('INVALID_SCOPE', 'Cakupan perubahan tidak sah.');
  }
  if (!Number.isInteger(target.weekday) || target.weekday < 1 || target.weekday > 5 ||
      target.start % TICK !== 0 || target.start < DAY_START || target.start + durationOf(session) > DAY_END ||
      !state.rooms.some(({ id }) => id === target.roomId)) return fail('INVALID_SLOT', 'Pilih ruang dan waktu pada grid 5 menit.');

  const schedule = options.schedule ?? effectiveSchedule(state);
  const moves: ScheduleMove[] = [];
  for (let week = selection.week; week <= (selection.scope === 'PERMANENT' ? state.semester.weeks : selection.week); week++) {
    const before = schedule.find((item) => item.sessionId === session.id && item.week === week)!;
    if (selection.scope === 'PERMANENT' && approvedChange(state, session.id, week, 'INCIDENTAL')) continue;
    if (samePlacement(before, target)) continue;
    if (approvedChange(state, session.id, week, selection.scope)) {
      // ponytail: do not invent policy for repeat amendments of the same scope.
      return fail('INVALID_SCOPE', 'Perubahan ulang dengan cakupan sama pada pertemuan ini belum tersedia.');
    }
    moves.push({ before, after: entry(state, session, week, target) });
  }
  const first = moves[0];
  if (!first) return fail('UNCHANGED', 'Tidak ada pertemuan yang berubah.');
  const earliest = first.before.date < first.after.date ? first.before.date : first.after.date;
  const cutoff = `${earliest}T00:00:00+07:00`;
  const preview: ChangePreview = { ...first, weeks: moves.map(({ before }) => before.week), participants: first.before.participants, cutoff, moves };
  const issues = placementIssues(state, moves, schedule, options.ignoreTicketId);
  if (options.emergency) {
    if (now.slice(0, 10) !== earliest) issues.unshift({ code: 'NOT_EMERGENCY_DAY', message: 'Override hanya tersedia pada hari pelaksanaan paling awal.' });
    else if (moves.some(({ before, after }) => Math.min(startInstant(before), startInstant(after)) <= Date.parse(now))) {
      issues.unshift({ code: 'CUTOFF', message: 'Sesi yang sudah mulai tidak dapat diubah.' });
    }
  } else if (Date.parse(now) >= Date.parse(cutoff)) {
    issues.unshift({ code: 'CUTOFF', message: 'Batas pengajuan atau persetujuan sudah terlewati.' });
  }
  return { ok: !issues.length, version: state.version, issues, preview };
}

export function recommendations(state: OrbitState, now: string, selection: ChangeSelection, limit = 12): Recommendation[] {
  const recommendations: Recommendation[] = [];
  if (!Number.isFinite(limit) || limit < 1) return recommendations;
  const schedule = effectiveSchedule(state);
  for (let weekday = 1; weekday <= 5; weekday++) {
    for (let start = DAY_START; start < DAY_END; start += TICK) {
      for (const room of state.rooms) {
        const target = { weekday, start, roomId: room.id };
        const result = evaluatePlacement(state, now, selection, target, { schedule });
        if (result.ok && result.preview) recommendations.push({ target, preview: result.preview });
        if (recommendations.length >= Math.floor(limit)) return recommendations;
      }
    }
  }
  return recommendations;
}
