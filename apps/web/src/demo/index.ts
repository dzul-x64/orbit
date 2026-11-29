import { evaluateAs, project, recommendAs, reviewAs, transition } from '../application/orbit.ts';
import type { DemoAdapter, MutationOptions } from '../application/orbit.ts';
import type { DemoScenario, OrbitCommand, OrbitResult, OrbitState } from '../domain/model.ts';
import { wibIso } from '../domain/schedule.ts';
import { DEMO_ACCOUNTS, DEMO_NOW, DEMO_SCENARIOS, seedState } from './seed.ts';

export type * from '../domain/model.ts';
export type { DemoAdapter, MutationOptions } from '../application/orbit.ts';
export { DAY_END, DAY_START, ROOM_BUFFER, TICK, startInstant } from '../domain/schedule.ts';
export { DEMO_ACCOUNTS, DEMO_NOW, DEMO_SCENARIOS } from './seed.ts';

export type DemoStorage = Pick<Storage, 'getItem' | 'setItem'> & Partial<Pick<Storage, 'removeItem'>>;
type Receipt = { id: string; actorId: string; payload: string; result: OrbitResult; uncertain: boolean };
type Envelope = {
  schema: 1; state: OrbitState; accountId: string | null; sessionRevision: number;
  now: string; scenario: DemoScenario; receipts: Receipt[];
};
const KEY = 'orbit-demo-v1';
const fresh = (sessionRevision = 0): Envelope => ({
  schema: 1, state: seedState(), accountId: null, sessionRevision, now: DEMO_NOW, scenario: 'normal', receipts: [],
});
const accountFor = (id: string | null) => DEMO_ACCOUNTS.find((account) => account.id === id) ?? null;
const failure = (code: Extract<OrbitResult, { ok: false }>['code'], message: string, operationId?: string): OrbitResult =>
  ({ ok: false, code, message, ...(operationId ? { operationId } : {}) });
const uncertain = (id: string) => failure('UNCERTAIN', 'Hasil belum pasti. Periksa hasil operasi sebelum mencoba lagi.', id);

function defaultStorage(): DemoStorage {
  try {
    const storage = globalThis.localStorage;
    if (storage) { storage.getItem(KEY); return storage; }
  } catch { /* Browser storage can be blocked. */ }
  let memory: string | null = null;
  return { getItem: () => memory, setItem: (_key, value) => { memory = value; } };
}

function canonical(value: unknown): string {
  if (!value || typeof value !== 'object') return JSON.stringify(value) ?? 'null';
  return `{${Object.entries(value).filter(([, item]) => item !== undefined).sort(([a], [b]) => a.localeCompare(b))
    .map(([key, item]) => `${JSON.stringify(key)}:${canonical(item)}`).join(',')}}`;
}

export function createDemo(storage: DemoStorage = defaultStorage()): DemoAdapter {
  let busy = false;
  // ponytail: one synchronous browser storage commit; no cross-tab transaction or real authentication.
  const load = (): Envelope => {
    const raw = storage.getItem(KEY);
    if (raw) {
      try {
        const saved = JSON.parse(raw) as Envelope | null;
        if (saved?.schema === 1 && saved.state?.semester?.id === '2026-ganjil' &&
            Number.isInteger(saved.sessionRevision) && Array.isArray(saved.receipts)) return saved;
      } catch { /* Discard malformed synthetic snapshots. */ }
    }
    return fresh();
  };
  const save = (value: Envelope): void => storage.setItem(KEY, JSON.stringify(value));
  const getAccount = () => structuredClone(accountFor(load().accountId));

  return {
    getAccount,
    switchAccount(id) {
      const current = load();
      const account = accountFor(id);
      if (id !== null && !account) throw new RangeError('Unknown demo account.');
      save({ ...current, accountId: id, sessionRevision: current.sessionRevision + 1 });
      return structuredClone(account);
    },
    getView() {
      const { state, accountId, now, scenario } = load();
      return project(state, structuredClone(accountFor(accountId)), now, scenario);
    },
    evaluate(selection, target) {
      const { state, accountId, now } = load();
      return evaluateAs(state, accountFor(accountId), now, selection, target);
    },
    recommend(selection, limit) {
      const { state, accountId, now } = load();
      return recommendAs(state, accountFor(accountId), now, selection, limit);
    },
    review(ticketId) {
      const { state, accountId, now } = load();
      return reviewAs(state, accountFor(accountId), now, ticketId);
    },
    async mutate(command: OrbitCommand, { operationId, delayMs }: MutationOptions = {}) {
      if (busy) return failure('BUSY', 'Operasi lain masih berjalan.');
      busy = true;
      try {
        const initial = load();
        const actor = accountFor(initial.accountId);
        if (!actor) return failure('AUTH_REQUIRED', 'Pilih akun demo terlebih dahulu.');
        const input = structuredClone(command);
        const payload = canonical(input);
        const id = operationId ?? crypto.randomUUID();
        const fromReceipt = (receipts: Receipt[]) => {
          const prior = receipts.find((item) => item.id === id && item.actorId === actor.id);
          if (!prior) {
            const unresolved = receipts.find((item) => item.uncertain && item.actorId === actor.id && item.payload === payload);
            return unresolved ? uncertain(unresolved.id) : undefined;
          }
          if (prior.payload !== payload) return failure('OPERATION_MISMATCH', 'ID operasi sudah dipakai untuk data berbeda.');
          return prior.uncertain ? uncertain(id) : prior.result;
        };
        const prior = fromReceipt(initial.receipts);
        if (prior) return prior;
        await new Promise<void>((resolve) => setTimeout(resolve, Number.isFinite(delayMs) ? Math.max(0, Math.min(600, delayMs!)) : 120));
        const current = load();
        if (initial.sessionRevision !== current.sessionRevision || initial.accountId !== current.accountId) {
          return failure('SESSION_CHANGED', 'Akun demo berubah; operasi tidak dijalankan.');
        }
        const settled = fromReceipt(current.receipts);
        if (settled) return settled;
        const ticket = 'ticketId' in input ? current.state.tickets.find(({ id }) => id === input.ticketId) : undefined;
        const scenario = input.kind === 'read-notice' || input.kind === 'expire' ? 'normal' : current.scenario;
        const before = transition(current.state, actor, current.now, input);
        let now = current.now;
        let outcome = before;
        if (before.result.ok) {
          if (scenario === 'failed') outcome = { state: current.state, result: failure('FAILED', 'Layanan demo gagal sebelum penyimpanan.') };
          if (scenario === 'stale') outcome = { state: current.state, result: failure('STALE', 'Simulasi versi usang. Muat ulang dan tinjau kembali.') };
          if (scenario === 'conflict' && before.result.ticket && (input.kind === 'submit' || input.kind === 'approve' || input.kind === 'override' || input.kind === 'override-session')) {
            const target = before.result.ticket.preview.after;
            const state = { ...current.state, blackouts: [...current.state.blackouts, {
              week: target.week, weekday: target.weekday, start: target.start, end: target.end, roomId: target.roomId,
              label: 'Simulasi konflik: ruang baru saja tidak tersedia.',
            }] };
            outcome = { state: current.state, result: transition(state, actor, now, input).result };
          }
          if (scenario === 'expiry' && before.result.ticket && (input.kind === 'submit' || input.kind === 'approve' || input.kind === 'reject' || input.kind === 'cancel')) {
            now = ticket?.preview.cutoff ?? before.result.ticket.preview.cutoff;
            outcome = transition(current.state, actor, now, input);
          }
        }
        const hide = scenario === 'uncertain' && outcome.result.ok;
        const receipt = { id, actorId: actor.id, payload, result: outcome.result, uncertain: hide };
        save({ ...current, now, state: outcome.state, scenario: scenario === 'normal' ? current.scenario : 'normal', receipts: [...current.receipts, receipt] });
        return hide ? uncertain(id) : outcome.result;
      } catch {
        return failure('FAILED', 'Penyimpanan demo tidak tersedia; muat ulang untuk memeriksa keadaan.');
      } finally {
        busy = false;
      }
    },
    reconcile(operationId) {
      if (busy) return failure('BUSY', 'Operasi masih berjalan.', operationId);
      try {
        const current = load();
        const receipt = current.receipts.find((row) => row.id === operationId && row.actorId === current.accountId);
        if (!receipt) return failure('NOT_FOUND', 'Hasil operasi tidak ditemukan untuk akun ini.');
        if (receipt.uncertain) save({ ...current, receipts: current.receipts.map((row) => row === receipt ? { ...row, uncertain: false } : row) });
        return receipt.result;
      } catch {
        return uncertain(operationId);
      }
    },
    setScenario(scenario) {
      if (!Object.hasOwn(DEMO_SCENARIOS, scenario)) throw new RangeError('Unknown demo scenario.');
      save({ ...load(), scenario });
    },
    setNow(value) {
      const time = Date.parse(value);
      if (!Number.isFinite(time) || !/^\d{4}-\d\d-\d\dT\d\d:\d\d(?::\d\d(?:\.\d{1,3})?)?\+07:00$/.test(value)) throw new RangeError('Use an ISO clock with +07:00 offset.');
      const now = wibIso(time);
      if (now.slice(0, 16) !== value.slice(0, 16)) throw new RangeError('Invalid WIB date.');
      save({ ...load(), now });
    },
    reset() { save(fresh(load().sessionRevision + 1)); },
  };
}
