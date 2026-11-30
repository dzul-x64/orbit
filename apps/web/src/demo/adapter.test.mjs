import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createDemo, DEMO_NOW } from './index.ts';

const selection = { sessionId: 'if-201-a', week: 5, scope: 'INCIDENTAL' };
const target = { weekday: 2, start: 785, roomId: 'GK1-102' };
const setup = () => {
  const data = new Map();
  const storage = { getItem: (key) => data.get(key) ?? null, setItem: (key, value) => data.set(key, value) };
  const demo = createDemo(storage);
  demo.switchAccount('dosen');
  const command = { kind: 'submit', selection, target, expectedVersion: demo.evaluate(selection, target).version };
  return { demo, storage, command, data };
};
const send = (demo, command, operationId) => demo.mutate(command, { operationId, delayMs: 0 });
const primary = (view) => view.schedule.find((row) => row.sessionId === selection.sessionId && row.week === 5);

test('uncertain receipt survives adapter recreation; no replay; scoped publication and reset', async () => {
  const { demo, storage, command, data } = setup();
  demo.setScenario('uncertain');
  const hidden = await send(demo, command);
  assert.equal(hidden.code, 'UNCERTAIN');
  assert.ok(hidden.operationId);
  const reloaded = createDemo(storage);
  assert.equal(reloaded.getAccount().id, 'dosen');
  assert.equal((await send(reloaded, command, 'new-key')).operationId, hidden.operationId);
  assert.equal((await send(reloaded, { ...command, target: { ...target, start: 800 } }, hidden.operationId)).code, 'OPERATION_MISMATCH');
  assert.equal(reloaded.getView().tickets.length, 1);
  assert.equal(primary(reloaded.getView()).start, 540);
  reloaded.switchAccount('kaprodi');
  assert.equal(reloaded.reconcile(hidden.operationId).code, 'NOT_FOUND');
  reloaded.switchAccount('dosen');
  const { ticket } = reloaded.reconcile(hidden.operationId);
  assert.equal(ticket.status, 'WAITING_KAPRODI_APPROVAL');
  assert.equal((await send(reloaded, command, hidden.operationId)).ticket.id, ticket.id);
  reloaded.switchAccount('kaprodi');
  const approved = await send(reloaded, { kind: 'approve', ticketId: ticket.id, expectedVersion: ticket.version }, 'approval');
  assert.equal(approved.ticket.status, 'APPROVED');
  assert.equal(reloaded.getView().locks.length, 0);
  const next = createDemo(storage);
  next.switchAccount('mahasiswa');
  assert.equal(primary(next.getView()).start, 785);
  assert.equal(next.getView().notices[0].title, 'Jadwal diperbarui');
  next.switchAccount('mahasiswa-control');
  assert.equal(primary(next.getView()), undefined);
  assert.equal(next.getView().notices.length, 0);
  assert.equal(data.size, 1);
  next.reset();
  assert.equal(createDemo(storage).getAccount(), null);
  next.switchAccount('baak');
  assert.equal(next.getView().now, DEMO_NOW);
  assert.equal(next.getView().tickets.length, 0);
  assert.equal(primary(next.getView()).start, 540);
});

test('stale, failed and conflict do not publish; cutoff blocks decisions before worker releases lock', async () => {
  const { demo, command } = setup();
  for (const [scenario, code] of [['stale', 'STALE'], ['failed', 'FAILED'], ['conflict', 'BLACKOUT']]) {
    demo.setScenario(scenario);
    const result = await send(demo, command);
    assert.equal(result.code, code);
    assert.equal(result.operationId, undefined);
    assert.equal(demo.getView().scenario, 'normal');
    assert.equal(demo.getView().tickets.length, 0);
  }
  const { ticket } = await send(demo, command);
  demo.switchAccount('kaprodi');
  demo.setScenario('expiry');
  const blocked = await send(demo, { kind: 'approve', ticketId: ticket.id, expectedVersion: ticket.version });
  assert.equal(blocked.code, 'CUTOFF');
  assert.equal(demo.getView().now, ticket.preview.cutoff);
  assert.equal(demo.getView().locks.length, 1);
  assert.equal(primary(demo.getView()).start, 540);
  demo.switchAccount('baak');
  assert.equal((await send(demo, { kind: 'expire' })).expired, 1);
  assert.equal(demo.getView().locks.length, 0);
  assert.equal(demo.getView().tickets[0].status, 'AUTO_EXPIRED');
});

test('pending mutation cannot commit after account switch or reset', async () => {
  const { demo, storage, command } = setup();
  const inFlight = demo.mutate(command, { delayMs: 20 });
  assert.equal((await send(demo, command)).code, 'BUSY');
  createDemo(storage).reset();
  demo.switchAccount('dosen');
  assert.equal((await inFlight).code, 'SESSION_CHANGED');
  assert.equal(demo.getView().tickets.length, 0);
});
