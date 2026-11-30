import type {
  AuditEntry, ChangeRequest, DemoAccount, Evaluation, OrbitCommand, OrbitResult, OrbitState, ScheduleChange, ScheduleNotice,
} from './model.ts';
import { atCutoff, evaluatePlacement, isWaiting } from './schedule.ts';

export type Transition = { state: OrbitState; result: OrbitResult };
type Failure = Extract<OrbitResult, { ok: false }>;

export const canSeeTicket = (actor: DemoAccount | null, state: OrbitState, ticket: ChangeRequest): boolean =>
  actor?.role === 'BAAK' || (actor?.role === 'KAPRODI' && actor.id === state.kaprodiId) ||
  (actor?.role === 'DOSEN' && ticket.requesterId === actor.id);

function commit(state: OrbitState, ticket: ChangeRequest, previous: ChangeRequest | undefined, actorId: string): OrbitState {
  const { id, status, version, requesterId, updatedAt, selection, reason, preview } = ticket;
  const applied = status === 'APPROVED' || status === 'OVERRIDE_APPROVED';
  const audit: AuditEntry = {
    id: `${id}:${version}`, ticketId: id, actorId, at: updatedAt, before: previous?.status ?? null, after: status,
    version, scope: selection.scope, ...(reason ? { reason } : {}), moves: preview.moves,
  };
  const notices: ScheduleNotice[] = [];
  const notify = (recipientId: string, title: string, message: string, actionNeeded = false) => {
    notices.push({ id: `${audit.id}:${recipientId}`, recipientId, ticketId: id, title, message, createdAt: updatedAt, read: false, actionNeeded });
  };
  const course = preview.before.courseName;
  switch (status) {
    case 'WAITING_KAPRODI_APPROVAL':
      notify(state.kaprodiId, 'Pengajuan perlu ditinjau', `${course} menunggu keputusan Kaprodi.`, true);
      notify(requesterId, 'Pengajuan dikirim', `${course}: jadwal lama tetap berlaku selama peninjauan.`);
      break;
    case 'APPROVED':
    case 'OVERRIDE_APPROVED': {
      const title = status === 'APPROVED' ? 'Jadwal diperbarui' : 'Perubahan jadwal darurat';
      notify(requesterId, title, `${course} telah dipindahkan.`);
      const students = new Set(state.krs.filter((row) => row.sessionId === selection.sessionId).map((row) => row.studentId));
      for (const student of students) notify(student, title, `${course}: lihat jadwal terbaru.`);
      break;
    }
    case 'REJECTED_BY_KAPRODI':
      notify(requesterId, 'Pengajuan ditolak', `${course}: ${reason}`);
      break;
    case 'CANCELLED_BY_REQUESTER':
      notify(state.kaprodiId, 'Pengajuan dibatalkan', `${course}: jadwal lama tetap berlaku.`);
      break;
    case 'AUTO_EXPIRED':
      notify(requesterId, 'Tenggat terlewati', `${course}: pengajuan kedaluwarsa, jadwal lama tetap berlaku.`);
      break;
  }
  const changes: ScheduleChange[] = applied ? preview.moves.map(({ before, after }) => ({
    id: `${id}:${after.week}`, ticketId: id, before, after, scope: selection.scope, publishedAt: updatedAt,
  })) : [];
  return {
    ...state, version: state.version + 1,
    tickets: previous ? state.tickets.map((item) => item.id === id ? ticket : item) : [...state.tickets, ticket],
    notices: [...state.notices.map((notice) => notice.ticketId === id && notice.actionNeeded ? { ...notice, actionNeeded: false } : notice), ...notices],
    history: [...state.history, ...changes], audit: [...state.audit, audit],
  };
}

export function tickExpiry(state: OrbitState, now: string): Transition {
  const expired = state.tickets.filter((ticket) => isWaiting(ticket) && atCutoff(now, ticket));
  const next = expired.reduce((current, ticket) => commit(current, {
    ...ticket, status: 'AUTO_EXPIRED', version: ticket.version + 1, updatedAt: now,
  }, ticket, 'system'), state);
  return { state: next, result: { ok: true, version: next.version, expired: expired.length } };
}

export function validateTicket(state: OrbitState, now: string, ticket: ChangeRequest): Evaluation {
  const emergency = ticket.status === 'AUTO_EXPIRED';
  if (!isWaiting(ticket) && !emergency) return {
    ok: false, version: state.version, issues: [{ code: 'INVALID_STATUS', message: 'Pengajuan sudah diputuskan.' }], preview: ticket.preview,
  };
  if (!emergency && atCutoff(now, ticket)) return {
    ok: false, version: state.version, issues: [{ code: 'CUTOFF', message: 'Tenggat pengajuan telah terlewati.' }], preview: ticket.preview,
  };
  const result = evaluatePlacement(state, now, ticket.selection, ticket.target, { ignoreTicketId: ticket.id, emergency });
  const signature = (value?: Evaluation['preview']) => value?.moves.map(({ before, after }) =>
    [before.id, before.weekday, before.start, before.roomId, before.changeId, after.weekday, after.start, after.roomId].join('/'),
  ).join('|');
  if (result.ok && signature(result.preview) !== signature(ticket.preview)) return {
    ok: false, version: state.version, issues: [{ code: 'STALE', message: 'Jadwal sumber berubah; tinjau ulang.' }],
    ...(result.preview ? { preview: result.preview } : {}),
  };
  return result;
}

export function transition(state: OrbitState, actor: DemoAccount | null, now: string, command: OrbitCommand): Transition {
  const fail = (code: Failure['code'], message: string): Transition => ({ state, result: { ok: false, code, message } });
  const invalid = ({ issues }: Evaluation): Transition => ({ state, result: {
    ok: false, code: issues[0]?.code ?? 'INVALID_SLOT', message: issues[0]?.message ?? 'Slot tidak dapat divalidasi.', issues,
  } });
  const finish = (ticket: ChangeRequest, previous?: ChangeRequest): Transition => {
    const next = commit(state, ticket, previous, actor!.id);
    return { state: next, result: { ok: true, version: next.version, ticket } };
  };
  if (!actor) return fail('AUTH_REQUIRED', 'Pilih akun demo terlebih dahulu.');
  if (command.kind === 'read-notice') {
    const own = state.notices.find((notice) => notice.id === command.noticeId && notice.recipientId === actor.id);
    if (!own) return fail('NOT_FOUND', 'Notifikasi tidak ditemukan.');
    return {
      state: own.read ? state : { ...state, notices: state.notices.map((notice) => notice.id === own.id ? { ...notice, read: true } : notice) },
      result: { ok: true, version: state.version },
    };
  }
  if (command.kind === 'expire') {
    if (actor.role !== 'BAAK') return fail('FORBIDDEN', 'Simulasi worker hanya tersedia melalui akun BAAK.');
    return tickExpiry(state, now);
  }
  if (command.kind === 'submit' || command.kind === 'override-session') {
    const emergency = command.kind === 'override-session';
    const session = state.sessions.find(({ id }) => id === command.selection.sessionId);
    if (emergency ? actor.role !== 'BAAK' : actor.role !== 'DOSEN' || session?.lecturerId !== actor.id) {
      return fail('FORBIDDEN', 'Akun tidak dapat mengubah sesi ini.');
    }
    if (command.expectedVersion !== state.version) return fail('STALE', 'Data jadwal berubah; muat ulang dan tinjau kembali.');
    const reason = emergency ? command.reason.trim() : undefined;
    if (emergency && (!reason || reason.length < 15)) return fail('REASON_REQUIRED', 'Alasan darurat minimal 15 karakter.');
    const validation = evaluatePlacement(state, now, command.selection, command.target, { emergency });
    if (!validation.ok || !validation.preview) return invalid(validation);
    return finish({
      id: `OR-${String(state.tickets.length + 1).padStart(3, '0')}`, version: 1,
      status: emergency ? 'OVERRIDE_APPROVED' : 'WAITING_KAPRODI_APPROVAL', requesterId: session!.lecturerId,
      selection: { ...command.selection }, target: { ...command.target }, preview: validation.preview,
      createdAt: now, updatedAt: now, ...(reason ? { reason } : {}),
    });
  }

  const ticket = state.tickets.find(({ id }) => id === command.ticketId);
  if (!ticket || !canSeeTicket(actor, state, ticket)) return fail('NOT_FOUND', 'Pengajuan tidak ditemukan.');
  if (command.kind === 'cancel' ? actor.role !== 'DOSEN' || ticket.requesterId !== actor.id
      : command.kind === 'override' ? actor.role !== 'BAAK' : actor.role !== 'KAPRODI' || actor.id !== state.kaprodiId) {
    return fail('FORBIDDEN', 'Akun tidak dapat melakukan tindakan ini.');
  }
  if (command.expectedVersion !== ticket.version) return fail('STALE', 'Versi pengajuan berubah; muat ulang keputusan terbaru.');
  const override = command.kind === 'override';
  if (override ? ticket.status !== 'AUTO_EXPIRED' : !isWaiting(ticket)) return fail('INVALID_STATUS', 'Status pengajuan tidak mengizinkan tindakan ini.');
  if (!override && atCutoff(now, ticket)) return fail('CUTOFF', 'Tenggat pengajuan telah terlewati.');
  const reason = command.reason?.trim();
  if (command.kind === 'reject' && !reason) return fail('REASON_REQUIRED', 'Alasan penolakan wajib diisi.');
  if (override && (!reason || reason.length < 15)) return fail('REASON_REQUIRED', 'Alasan darurat minimal 15 karakter.');
  if (command.kind === 'approve' || override) {
    const validation = validateTicket(state, now, ticket);
    if (!validation.ok) return invalid(validation);
  }
  const status = {
    approve: 'APPROVED', reject: 'REJECTED_BY_KAPRODI', cancel: 'CANCELLED_BY_REQUESTER', override: 'OVERRIDE_APPROVED',
  } as const;
  return finish({ ...ticket, version: ticket.version + 1, updatedAt: now, status: status[command.kind], ...(reason ? { reason } : {}) }, ticket);
}
