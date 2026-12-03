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

type ScheduleIndex = {
  sessionsById: Map<string, Session>;
  roomsById: Map<string, OrbitState['rooms'][number]>;
  participantCounts: Map<string, number>;
  krsBySession: Map<string, Set<string>>;
  krsByStudent: Map<string, Set<string>>;
  incidentalByKey: Map<string, ScheduleChange>;
  permanentByKey: Map<string, ScheduleChange>;
  reservationsAll: Reservation[];
};

function buildScheduleIndex(state: OrbitState): ScheduleIndex {
  const sessionsById = new Map<string, Session>();
  for (const session of state.sessions) sessionsById.set(session.id, session);
  const roomsById = new Map<string, OrbitState['rooms'][number]>();
  for (const room of state.rooms) roomsById.set(room.id, room);

  const participantCounts = new Map<string, number>();
  const krsBySession = new Map<string, Set<string>>();
  const krsByStudent = new Map<string, Set<string>>();
  for (const row of state.krs) {
    participantCounts.set(row.sessionId, (participantCounts.get(row.sessionId) ?? 0) + 1);
    let enrolled = krsBySession.get(row.sessionId);
    if (!enrolled) {
      enrolled = new Set();
      krsBySession.set(row.sessionId, enrolled);
    }
    enrolled.add(row.studentId);
    let studentSessions = krsByStudent.get(row.studentId);
    if (!studentSessions) {
      studentSessions = new Set();
      krsByStudent.set(row.studentId, studentSessions);
    }
    studentSessions.add(row.sessionId);
  }

  const incidentalByKey = new Map<string, ScheduleChange>();
  const permanentByKey = new Map<string, ScheduleChange>();
  for (const row of state.history) {
    const key = `${row.after.sessionId}:${row.after.week}`;
    if (row.scope === 'INCIDENTAL' && !incidentalByKey.has(key)) incidentalByKey.set(key, row);
    else if (row.scope === 'PERMANENT' && !permanentByKey.has(key)) permanentByKey.set(key, row);
  }

  return {
    sessionsById,
    roomsById,
    participantCounts,
    krsBySession,
    krsByStudent,
    incidentalByKey,
    permanentByKey,
    reservationsAll: reservations(state),
  };
}

function approvedFromIndex(
  index: ScheduleIndex, sessionId: string, week: number, scope: ScheduleChange['scope'],
): ScheduleChange | undefined {
  const key = `${sessionId}:${week}`;
  return scope === 'INCIDENTAL' ? index.incidentalByKey.get(key) : index.permanentByKey.get(key);
}

function entry(
  state: OrbitState, session: Session, week: number, placement: Placement, changeId?: string,
  participantCount?: number,
): ScheduleEntry {
  const { id, base: _base, siblingGroup: _sibling, ...metadata } = session;
  const duration = durationOf(session);
  return {
    ...metadata, weekday: placement.weekday, start: placement.start, roomId: placement.roomId,
    id: `${id}:${week}`, sessionId: id, week, date: dateFor(state, week, placement.weekday),
    duration, end: placement.start + duration,
    participants: participantCount ?? state.krs.filter((row) => row.sessionId === id).length,
    ...(changeId ? { changeId } : {}),
  };
}

export function effectiveSchedule(state: OrbitState): ScheduleEntry[] {
  const index = buildScheduleIndex(state);
  const out: ScheduleEntry[] = [];
  for (let week = 1; week <= state.semester.weeks; week++) {
    for (const session of state.sessions) {
      const change = approvedFromIndex(index, session.id, week, 'INCIDENTAL')
        ?? approvedFromIndex(index, session.id, week, 'PERMANENT');
      out.push(entry(
        state, session, week, change?.after ?? session.base, change?.id,
        index.participantCounts.get(session.id) ?? 0,
      ));
    }
  }
  return out.sort((a, b) => a.date.localeCompare(b.date) || a.start - b.start || a.roomId.localeCompare(b.roomId));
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
const applies = (window: Window, event: { week: number }) => window.week === undefined || event.week === window.week;

function conflictingSessionsFor(index: ScheduleIndex, sessionId: string): Set<string> {
  const conflicts = new Set<string>();
  const students = index.krsBySession.get(sessionId);
  if (!students) return conflicts;
  for (const studentId of students) {
    const enrolled = index.krsByStudent.get(studentId);
    if (!enrolled) continue;
    for (const otherId of enrolled) {
      if (otherId !== sessionId) conflicts.add(otherId);
    }
  }
  return conflicts;
}

function placementIssues(
  state: OrbitState, moves: ScheduleMove[], schedule: ScheduleEntry[], ignoreTicketId?: string,
  indexArg?: ScheduleIndex, scheduleByWeekArg?: Map<number, ScheduleEntry[]>,
): Issue[] {
  const index = indexArg ?? buildScheduleIndex(state);
  const locks = ignoreTicketId
    ? index.reservationsAll.filter((lock) => lock.ticketId !== ignoreTicketId)
    : index.reservationsAll;
  const locksByWeek = new Map<number, Reservation[]>();
  for (const lock of locks) {
    let list = locksByWeek.get(lock.week);
    if (!list) { list = []; locksByWeek.set(lock.week, list); }
    list.push(lock);
  }
  let scheduleByWeek = scheduleByWeekArg;
  if (!scheduleByWeek) {
    scheduleByWeek = new Map<number, ScheduleEntry[]>();
    for (const item of schedule) {
      let list = scheduleByWeek.get(item.week);
      if (!list) { list = []; scheduleByWeek.set(item.week, list); }
      list.push(item);
    }
  }

  const issues: Issue[] = [];
  const krsCache = new Map<string, Set<string>>();
  for (const { after } of moves) {
    const add = (code: Issue['code'], message: string) => {
      if (!issues.some((issue) => issue.code === code && issue.week === after.week)) issues.push({ code, message, week: after.week });
    };
    const { week, sessionId } = after;
    const session = index.sessionsById.get(sessionId)!;
    const room = index.roomsById.get(after.roomId)!;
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
    for (const lock of locksByWeek.get(week) ?? []) {
      if (lock.sessionId === sessionId || (lock.roomId === room.id && overlaps(lock, occupied))) {
        add('SOFT_LOCK', 'Sesi atau ruang sedang ditahan oleh pengajuan lain.');
      }
    }
    let conflicting = krsCache.get(sessionId);
    if (!conflicting) {
      conflicting = conflictingSessionsFor(index, sessionId);
      krsCache.set(sessionId, conflicting);
    }
    for (const other of scheduleByWeek.get(week) ?? []) {
      if (other.sessionId === sessionId) continue;
      if (session.siblingGroup && after.weekday === other.weekday &&
          index.sessionsById.get(other.sessionId)?.siblingGroup === session.siblingGroup) {
        add('SIBLING_CONFLICT', 'Sesi pecahan harus berlangsung pada hari berbeda.');
      }
      if (other.roomId === room.id && overlaps(occupied, { ...other, end: other.end + ROOM_BUFFER })) {
        add('ROOM_CONFLICT', 'Ruang terpakai atau jeda ruang 15 menit belum terpenuhi.');
      }
      if (!overlaps(after, other)) continue;
      if (other.lecturerId === after.lecturerId) add('LECTURER_CONFLICT', 'Dosen mengajar sesi lain pada jam ini.');
      if (conflicting.has(other.sessionId)) {
        add('KRS_CONFLICT', 'Jadwal bertabrakan dengan KRS peserta.');
      }
    }
  }
  return issues;
}

export function evaluatePlacement(
  state: OrbitState, now: string, selection: ChangeSelection, target: Placement,
  options: { ignoreTicketId?: string; emergency?: boolean; schedule?: ScheduleEntry[]; _index?: ScheduleIndex; _scheduleByWeek?: Map<number, ScheduleEntry[]> } = {},
): Evaluation {
  const index = options._index ?? buildScheduleIndex(state);
  const fail = (code: Issue['code'], message: string): Evaluation => ({ ok: false, version: state.version, issues: [{ code, message }] });
  const session = index.sessionsById.get(selection.sessionId);
  if (!session) return fail('NOT_FOUND', 'Sesi tidak ditemukan.');
  if (!Number.isInteger(selection.week) || selection.week < 1 || selection.week > state.semester.weeks ||
      (selection.scope !== 'INCIDENTAL' && selection.scope !== 'PERMANENT')) {
    return fail('INVALID_SCOPE', 'Cakupan perubahan tidak sah.');
  }
  if (!Number.isInteger(target.weekday) || target.weekday < 1 || target.weekday > 5 ||
      target.start % TICK !== 0 || target.start < DAY_START || target.start + durationOf(session) > DAY_END ||
      !index.roomsById.has(target.roomId)) return fail('INVALID_SLOT', 'Pilih ruang dan waktu pada grid 5 menit.');

  const schedule = options.schedule ?? effectiveSchedule(state);
  let scheduleByWeek = options._scheduleByWeek;
  if (!scheduleByWeek) {
    scheduleByWeek = new Map<number, ScheduleEntry[]>();
    for (const item of schedule) {
      let list = scheduleByWeek.get(item.week);
      if (!list) { list = []; scheduleByWeek.set(item.week, list); }
      list.push(item);
    }
  }
  const byWeekSession = new Map<number, ScheduleEntry>();
  for (let week = selection.week; week <= (selection.scope === 'PERMANENT' ? state.semester.weeks : selection.week); week++) {
    for (const item of scheduleByWeek.get(week) ?? []) {
      if (item.sessionId === session.id) { byWeekSession.set(week, item); break; }
    }
  }
  const participantCount = index.participantCounts.get(session.id) ?? 0;

  const moves: ScheduleMove[] = [];
  for (let week = selection.week; week <= (selection.scope === 'PERMANENT' ? state.semester.weeks : selection.week); week++) {
    const before = byWeekSession.get(week)!;
    if (selection.scope === 'PERMANENT' && approvedFromIndex(index, session.id, week, 'INCIDENTAL')) continue;
    if (samePlacement(before, target)) continue;
    if (approvedFromIndex(index, session.id, week, selection.scope)) {
      // ponytail: do not invent policy for repeat amendments of the same scope.
      return fail('INVALID_SCOPE', 'Perubahan ulang dengan cakupan sama pada pertemuan ini belum tersedia.');
    }
    moves.push({ before, after: entry(state, session, week, target, undefined, participantCount) });
  }
  const first = moves[0];
  if (!first) return fail('UNCHANGED', 'Tidak ada pertemuan yang berubah.');
  const earliest = first.before.date < first.after.date ? first.before.date : first.after.date;
  const cutoff = `${earliest}T00:00:00+07:00`;
  const preview: ChangePreview = { ...first, weeks: moves.map(({ before }) => before.week), participants: first.before.participants, cutoff, moves };
  const issues = placementIssues(state, moves, schedule, options.ignoreTicketId, index, scheduleByWeek);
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
  const out: Recommendation[] = [];
  if (!Number.isFinite(limit) || limit < 1) return out;
  const maxResults = Math.floor(limit);
  const index = buildScheduleIndex(state);
  const session = index.sessionsById.get(selection.sessionId);
  if (!session) return out;
  if (!Number.isInteger(selection.week) || selection.week < 1 || selection.week > state.semester.weeks ||
      (selection.scope !== 'INCIDENTAL' && selection.scope !== 'PERMANENT')) {
    return out;
  }

  const duration = durationOf(session);
  const maxStart = DAY_END - duration;
  const participantCount = index.participantCounts.get(session.id) ?? 0;
  const validRooms = state.rooms.filter((room) => room.kind === session.kind && room.capacity >= participantCount);
  if (!validRooms.length) return out;

  const schedule = effectiveSchedule(state);
  const scheduleByWeek = new Map<number, ScheduleEntry[]>();
  const scheduleByWeekDay = new Map<string, ScheduleEntry[]>();
  const beforeByWeek = new Map<number, ScheduleEntry>();
  const endWeek = selection.scope === 'PERMANENT' ? state.semester.weeks : selection.week;
  for (const item of schedule) {
    let wList = scheduleByWeek.get(item.week);
    if (!wList) { wList = []; scheduleByWeek.set(item.week, wList); }
    wList.push(item);
    if (item.week >= selection.week && item.week <= endWeek) {
      if (item.sessionId === session.id) {
        beforeByWeek.set(item.week, item);
      } else {
        const key = `${item.week}:${item.weekday}`;
        let wdList = scheduleByWeekDay.get(key);
        if (!wdList) { wdList = []; scheduleByWeekDay.set(key, wdList); }
        wdList.push(item);
      }
    }
  }

  // Weeks that participate in moves (excluding permanent-overridden incidental weeks)
  const activeWeeks: { week: number; before: ScheduleEntry; repeatBlocked: boolean }[] = [];
  for (let week = selection.week; week <= endWeek; week++) {
    if (selection.scope === 'PERMANENT' && approvedFromIndex(index, session.id, week, 'INCIDENTAL')) continue;
    const before = beforeByWeek.get(week);
    if (!before) continue;
    activeWeeks.push({
      week,
      before,
      repeatBlocked: Boolean(approvedFromIndex(index, session.id, week, selection.scope)),
    });
  }
  if (!activeWeeks.length) return out;

  const nowMs = Date.parse(now);
  const conflictingSessions = conflictingSessionsFor(index, session.id);
  const siblingIds = new Set<string>();
  if (session.siblingGroup) {
    for (const s of state.sessions) {
      if (s.siblingGroup === session.siblingGroup && s.id !== session.id) siblingIds.add(s.id);
    }
  }
  const locksByWeekDay = new Map<string, Reservation[]>();
  const sessionLockedWeeks = new Set<number>();
  for (const lock of index.reservationsAll) {
    if (lock.sessionId === session.id) sessionLockedWeeks.add(lock.week);
    const key = `${lock.week}:${lock.weekday}`;
    let list = locksByWeekDay.get(key);
    if (!list) { list = []; locksByWeekDay.set(key, list); }
    list.push(lock);
  }
  const lecturerUnavail = state.unavailability.filter((w) => w.lecturerId === session.lecturerId);
  const globalBlackoutsByDay = new Map<number, Window[]>();
  const roomBlackoutsByRoomDay = new Map<string, Window[]>();
  for (const w of state.blackouts) {
    if (w.roomId) {
      const key = `${w.roomId}:${w.weekday}`;
      let list = roomBlackoutsByRoomDay.get(key);
      if (!list) { list = []; roomBlackoutsByRoomDay.set(key, list); }
      list.push(w);
    } else {
      let list = globalBlackoutsByDay.get(w.weekday);
      if (!list) { list = []; globalBlackoutsByDay.set(w.weekday, list); }
      list.push(w);
    }
  }

  for (let weekday = 1; weekday <= 5; weekday++) {
    const globalBlackouts = globalBlackoutsByDay.get(weekday) ?? [];
    for (let start = DAY_START; start <= maxStart; start += TICK) {
      const end = start + duration;
      const occupiedEnd = end + ROOM_BUFFER;

      // Global blackout / lecturer unavailable check independent of room when same week matches
      let globalBlocked = false;
      for (const w of globalBlackouts) {
        if (w.start < end && start < w.end && (w.week === undefined || activeWeeks.some(({ week, before }) =>
          week === w.week && !(before.weekday === weekday && before.start === start && validRooms.some((r) => r.id === before.roomId))))) {
          if (w.week === undefined) { globalBlocked = true; break; }
        }
      }
      if (globalBlocked) continue;

      let lecturerBlockedAllWeeks = false;
      for (const w of lecturerUnavail) {
        if (w.weekday === weekday && w.start < end && start < w.end && w.week === undefined) {
          lecturerBlockedAllWeeks = true; break;
        }
      }
      if (lecturerBlockedAllWeeks) continue;

      for (const room of validRooms) {
        let firstBefore: ScheduleEntry | undefined;
        let blocked = false;
        const roomBlackouts = roomBlackoutsByRoomDay.get(`${room.id}:${weekday}`) ?? [];

        for (let i = 0; i < activeWeeks.length; i++) {
          const { week, before, repeatBlocked } = activeWeeks[i]!;
          if (before.weekday === weekday && before.start === start && before.roomId === room.id) continue;
          if (repeatBlocked) { blocked = true; break; }
          if (!firstBefore) {
            firstBefore = before;
            const afterDate = dateFor(state, week, weekday);
            const earliest = before.date < afterDate ? before.date : afterDate;
            if (nowMs >= Date.parse(`${earliest}T00:00:00+07:00`)) { blocked = true; break; }
          }
          if (sessionLockedWeeks.has(week)) { blocked = true; break; }
          for (const w of globalBlackouts) {
            if ((w.week === undefined || w.week === week) && w.start < end && start < w.end) { blocked = true; break; }
          }
          if (blocked) break;
          for (const w of roomBlackouts) {
            if ((w.week === undefined || w.week === week) && w.start < occupiedEnd && start < w.end) { blocked = true; break; }
          }
          if (blocked) break;
          for (const w of lecturerUnavail) {
            if (w.weekday === weekday && (w.week === undefined || w.week === week) && w.start < end && start < w.end) { blocked = true; break; }
          }
          if (blocked) break;
          for (const lock of locksByWeekDay.get(`${week}:${weekday}`) ?? []) {
            if (lock.roomId === room.id && lock.start < occupiedEnd && start < lock.end) { blocked = true; break; }
          }
          if (blocked) break;
          for (const other of scheduleByWeekDay.get(`${week}:${weekday}`) ?? []) {
            if (siblingIds.has(other.sessionId)) { blocked = true; break; }
            if (other.roomId === room.id && start < other.end + ROOM_BUFFER && other.start < occupiedEnd) { blocked = true; break; }
            if (start < other.end && other.start < end) {
              if (other.lecturerId === session.lecturerId || conflictingSessions.has(other.sessionId)) {
                blocked = true; break;
              }
            }
          }
          if (blocked) break;
        }
        if (blocked || !firstBefore) continue;

        const target = { weekday, start, roomId: room.id };
        const result = evaluatePlacement(state, now, selection, target, { schedule, _index: index, _scheduleByWeek: scheduleByWeek });
        if (result.ok && result.preview) out.push({ target, preview: result.preview });
        if (out.length >= maxResults) return out;
      }
    }
  }
  return out;
}
