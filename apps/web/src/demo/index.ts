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
export const DEMO_STORAGE_KEY = 'orbit-demo-v1';
const KEY = DEMO_STORAGE_KEY;
const PROBE_KEY = 'orbit-demo-probe';

let localOpSeq = 0;
export function nextOperationId(): string {
  try {
    if (typeof globalThis.crypto?.randomUUID === 'function') {
      return globalThis.crypto.randomUUID();
    }
  } catch {
    // Secure-context crypto may throw in restricted origins; use synthetic fallback.
  }
  localOpSeq += 1;
  return `demo-op-${Date.now().toString(36)}-${localOpSeq}-${Math.random().toString(36).slice(2, 8)}`;
}

type Receipt = { id: string; actorId: string; payload: string; result: OrbitResult; uncertain: boolean };
type Envelope = {
  schema: 1; state: OrbitState; accountId: string | null; sessionRevision: number;
  epoch?: number;
  now: string; scenario: DemoScenario; receipts: Receipt[];
};
const fresh = (sessionRevision = 0, epoch = 0): Envelope => ({
  schema: 1, state: seedState(), accountId: null, sessionRevision, epoch, now: DEMO_NOW, scenario: 'normal', receipts: [],
});
const accountFor = (id: string | null) => DEMO_ACCOUNTS.find((account) => account.id === id) ?? null;
const failure = (code: Extract<OrbitResult, { ok: false }>['code'], message: string, operationId?: string): OrbitResult =>
  ({ ok: false, code, message, ...(operationId ? { operationId } : {}) });
const uncertain = (id: string) => failure('UNCERTAIN', 'Hasil belum pasti. Periksa hasil operasi sebelum mencoba lagi.', id);

type ProbedStorage = {
  storage: DemoStorage;
  memoryMode: boolean;
};

function defaultStorage(): ProbedStorage {
  try {
    const storage = globalThis.localStorage;
    if (storage) {
      storage.getItem(KEY);
      storage.setItem(PROBE_KEY, '1');
      if (typeof storage.removeItem === 'function') storage.removeItem(PROBE_KEY);
      return { storage, memoryMode: false };
    }
  } catch { /* Browser storage can be blocked for read or write. */ }
  let memory: string | null = null;
  return {
    storage: { getItem: () => memory, setItem: (_key, value) => { memory = value; } },
    memoryMode: true,
  };
}

function isValidEnvelope(value: unknown): value is Envelope {
  if (!value || typeof value !== 'object') return false;
  const e = value as Record<string, unknown>;
  if (e.schema !== 1 || !Number.isInteger(e.sessionRevision)) return false;
  if (e.epoch !== undefined && !Number.isInteger(e.epoch)) return false;
  if (e.accountId !== null && (typeof e.accountId !== 'string' || !accountFor(e.accountId))) return false;
  if (typeof e.now !== 'string' || !Number.isFinite(Date.parse(e.now))) return false;
  if (typeof e.scenario !== 'string' || !Object.hasOwn(DEMO_SCENARIOS, e.scenario)) return false;
  if (!Array.isArray(e.receipts)) return false;
  for (const r of e.receipts) {
    if (!r || typeof r !== 'object') return false;
    const item = r as Record<string, unknown>;
    if (typeof item.id !== 'string' || typeof item.actorId !== 'string' || typeof item.payload !== 'string' || typeof item.uncertain !== 'boolean') return false;
    if (!item.result || typeof item.result !== 'object' || typeof (item.result as Record<string, unknown>).ok !== 'boolean') return false;
  }
  const st = e.state as Record<string, unknown> | undefined;
  if (!st || typeof st !== 'object') return false;
  const sem = st.semester as Record<string, unknown> | undefined;
  if (!sem || sem.id !== '2026-ganjil' || typeof sem.weeks !== 'number' || sem.weeks <= 0 || typeof sem.startDate !== 'string') return false;
  if (typeof st.version !== 'number' || !Number.isFinite(st.version)) return false;
  if (
    !Array.isArray(st.rooms) ||
    !Array.isArray(st.blackouts) ||
    !Array.isArray(st.sessions) ||
    !Array.isArray(st.krs) ||
    !Array.isArray(st.unavailability) ||
    typeof st.kaprodiId !== 'string' ||
    !Array.isArray(st.tickets) ||
    !Array.isArray(st.notices) ||
    !Array.isArray(st.history) ||
    !Array.isArray(st.audit)
  ) return false;
  return true;
}

function canonical(value: unknown): string {
  if (!value || typeof value !== 'object') return JSON.stringify(value) ?? 'null';
  return `{${Object.entries(value).filter(([, item]) => item !== undefined).sort(([a], [b]) => a.localeCompare(b))
    .map(([key, item]) => `${JSON.stringify(key)}:${canonical(item)}`).join(',')}}`;
}

const MAX_RESOLVED_RECEIPTS = 100;

function compactReceipts(receipts: Receipt[]): Receipt[] {
  let resolvedCount = 0;
  for (const r of receipts) {
    if (!r.uncertain) resolvedCount++;
  }
  if (resolvedCount <= MAX_RESOLVED_RECEIPTS) return receipts;
  let toDrop = resolvedCount - MAX_RESOLVED_RECEIPTS;
  return receipts.filter((r) => {
    if (r.uncertain) return true;
    if (toDrop > 0) {
      toDrop--;
      return false;
    }
    return true;
  });
}

export function createDemo(customStorage?: DemoStorage): DemoAdapter {
  const probed = customStorage ? { storage: customStorage, memoryMode: false } : defaultStorage();
  const storage = probed.storage;
  let busy = false;
  let cachedRaw: string | null = null;
  let cachedEnv: Envelope | null = null;
  let lastWarning: string | null = probed.memoryMode
    ? 'Penyimpanan lokal tidak dapat ditulis; demo berjalan di memori tab ini saja.'
    : null;

  // ponytail: one synchronous browser storage commit; no cross-tab transaction or real authentication.
  const load = (): Envelope => {
    let raw: string | null = null;
    try {
      raw = storage.getItem(KEY);
    } catch {
      cachedRaw = null;
      cachedEnv = null;
      lastWarning = 'Penyimpanan lokal tidak dapat dibaca; memakai keadaan awal sementara.';
      return fresh();
    }
    if (raw) {
      if (raw === cachedRaw && cachedEnv) return cachedEnv;
      try {
        const parsed = JSON.parse(raw) as unknown;
        if (isValidEnvelope(parsed)) {
          cachedRaw = raw;
          cachedEnv = parsed;
          return parsed;
        }
        lastWarning = 'Data demo tersimpan rusak atau tidak lengkap dan telah dikembalikan ke awal.';
      } catch {
        lastWarning = 'Data demo tersimpan bukan JSON valid dan telah dikembalikan ke awal.';
      }
      cachedRaw = null;
      cachedEnv = null;
    } else {
      cachedRaw = null;
      cachedEnv = null;
    }
    return fresh();
  };
  const save = (value: Envelope): void => {
    const compacted = value.receipts.length > MAX_RESOLVED_RECEIPTS
      ? { ...value, receipts: compactReceipts(value.receipts) }
      : value;
    const serialized = JSON.stringify(compacted);
    try {
      storage.setItem(KEY, serialized);
      cachedRaw = serialized;
      cachedEnv = compacted;
      if (!probed.memoryMode && lastWarning?.startsWith('Gagal menyimpan')) {
        lastWarning = null;
      }
    } catch {
      lastWarning = 'Gagal menyimpan perubahan demo ke penyimpanan lokal (kuota penuh atau diblokir).';
      throw new Error(lastWarning);
    }
  };
  const getAccount = () => structuredClone(accountFor(load().accountId));

  return {
    getAccount,
    getEpoch: () => load().epoch ?? 0,
    storageWarning: () => lastWarning,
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
    async mutate(command: OrbitCommand, { operationId, delayMs, actorId }: MutationOptions = {}) {
      if (busy) return failure('BUSY', 'Operasi lain masih berjalan.');
      busy = true;
      try {
        const initial = load();
        const actor = accountFor(initial.accountId);
        if (!actor) return failure('AUTH_REQUIRED', 'Pilih akun demo terlebih dahulu.');
        if (actorId && actor.id !== actorId) {
          return failure('SESSION_CHANGED', 'Akun demo berubah; muat ulang atau masuk kembali sebelum mengirim.');
        }
        const input = structuredClone(command);
        const payload = canonical(input);
        const id = operationId ?? nextOperationId();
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
        if (
          initial.sessionRevision !== current.sessionRevision ||
          initial.accountId !== current.accountId ||
          (actorId && current.accountId !== actorId)
        ) {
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
        return failure('FAILED', lastWarning ?? 'Penyimpanan demo tidak tersedia; muat ulang untuk memeriksa keadaan.');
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
    reset() {
      const current = load();
      save(fresh(current.sessionRevision + 1, (current.epoch ?? 0) + 1));
    },
  };
}
