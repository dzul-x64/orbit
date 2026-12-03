import type {
  ChangeSelection, DemoAccount, DemoScenario, Evaluation, OrbitCommand, OrbitResult, OrbitState, OrbitView, Placement,
  Recommendation,
} from '../domain/model.ts';
import { canSeeTicket, transition, validateTicket } from '../domain/requests.ts';
import { effectiveSchedule, evaluatePlacement, isWaiting, recommendations, reservations } from '../domain/schedule.ts';

export type MutationOptions = { operationId?: string; delayMs?: number; actorId?: string };
export type DemoAdapter = {
  getAccount(): DemoAccount | null;
  getEpoch(): number;
  storageWarning(): string | null;
  switchAccount(accountId: string | null): DemoAccount | null;
  getView(): OrbitView;
  evaluate(selection: ChangeSelection, target: Placement): Evaluation;
  recommend(selection: ChangeSelection, limit?: number): Recommendation[];
  review(ticketId: string): Evaluation;
  mutate(command: OrbitCommand, options?: MutationOptions): Promise<OrbitResult>;
  reconcile(operationId: string): OrbitResult;
  setScenario(scenario: DemoScenario): void;
  setNow(wibIso: string): void;
  reset(): void;
};

export function project(state: OrbitState, account: DemoAccount | null, now: string, scenario: DemoScenario): OrbitView {
  const { version, semester, rooms, blackouts } = state;
  const enrolled = new Set(state.krs.filter((row) => row.studentId === account?.id).map((row) => row.sessionId));
  const admin = account?.role === 'BAAK' || (account?.role === 'KAPRODI' && account.id === state.kaprodiId);
  const visible = (sessionId: string, lecturerId: string) => admin ||
    (account?.role === 'DOSEN' && lecturerId === account.id) || (account?.role === 'MAHASISWA' && enrolled.has(sessionId));
  const tickets = state.tickets.filter((ticket) => canSeeTicket(account, state, ticket)).sort((a, b) => {
    if (isWaiting(a) !== isWaiting(b)) return isWaiting(a) ? -1 : 1;
    return isWaiting(a) ? a.preview.cutoff.localeCompare(b.preview.cutoff) || a.createdAt.localeCompare(b.createdAt) : b.updatedAt.localeCompare(a.updatedAt);
  });
  const ticketIds = new Set(tickets.map(({ id }) => id));
  return {
    account, now, scenario, version, semester, rooms: account ? rooms : [], blackouts: account ? blackouts : [], tickets,
    schedule: account ? effectiveSchedule(state).filter((row) => visible(row.sessionId, row.lecturerId)) : [],
    locks: reservations(state).filter(({ ticketId }) => ticketIds.has(ticketId)),
    krs: account?.role === 'MAHASISWA' ? state.krs.filter((row) => row.studentId === account.id) : [],
    notices: state.notices.filter((row) => row.recipientId === account?.id).reverse(),
    history: state.history.filter(({ after }) => visible(after.sessionId, after.lecturerId)).reverse(),
    audit: admin ? [...state.audit].reverse() : [],
  };
}

export function evaluateAs(state: OrbitState, actor: DemoAccount | null, now: string, selection: ChangeSelection, target: Placement): Evaluation {
  if (!canEvaluate(state, actor, selection)) return { ok: false, version: state.version, issues: [{ code: 'FORBIDDEN', message: 'Akun tidak dapat meninjau sesi ini.' }] };
  return evaluatePlacement(state, now, selection, target, { emergency: actor?.role === 'BAAK' });
}

function canEvaluate(state: OrbitState, actor: DemoAccount | null, selection: ChangeSelection): boolean {
  return actor?.role === 'BAAK' || (actor?.role === 'DOSEN' && state.sessions.some(({ id, lecturerId }) => id === selection.sessionId && lecturerId === actor.id));
}

export function recommendAs(state: OrbitState, actor: DemoAccount | null, now: string, selection: ChangeSelection, limit?: number) {
  return actor?.role === 'DOSEN' && canEvaluate(state, actor, selection) ? recommendations(state, now, selection, limit) : [];
}

export function reviewAs(state: OrbitState, actor: DemoAccount | null, now: string, ticketId: string): Evaluation {
  const ticket = state.tickets.find(({ id }) => id === ticketId);
  return ticket && canSeeTicket(actor, state, ticket) ? validateTicket(state, now, ticket) : {
    ok: false, version: state.version, issues: [{ code: 'NOT_FOUND', message: 'Pengajuan tidak ditemukan.' }],
  };
}

export { transition };
