import assert from 'node:assert/strict';
import { test } from 'node:test';
import { project } from '../application/orbit.ts';
import { DEMO_ACCOUNTS, DEMO_NOW, seedState } from '../demo/seed.ts';
import { transition, validateTicket } from './requests.ts';
import { effectiveSchedule, evaluatePlacement, recommendations, reservations } from './schedule.ts';

const actor = (id) => DEMO_ACCOUNTS.find((account) => account.id === id);
const primary = { sessionId: 'if-201-a', week: 5, scope: 'INCIDENTAL' };
const target = { weekday: 2, start: 785, roomId: 'GK1-102' };
const effective = (state, week = 5) => effectiveSchedule(state).find((row) => row.sessionId === primary.sessionId && row.week === week);
const submit = (state, selection = primary, placement = target) =>
  transition(state, actor('dosen'), DEMO_NOW, { kind: 'submit', selection, target: placement, expectedVersion: state.version });
const act = (state, ticket, kind, user = 'kaprodi', now = DEMO_NOW, reason) =>
  transition(state, actor(user), now, { kind, ticketId: ticket.id, expectedVersion: ticket.version, ...(reason === undefined ? {} : { reason }) });
const rejected = (attempt, state, code) => {
  assert.equal(attempt.result.ok, false);
  assert.equal(attempt.result.code, code);
  assert.equal(attempt.state, state);
};

test('published durations, five-minute grid, exact room buffer and blackouts', () => {
  const state = seedState();
  assert.equal(effective(state).duration, 100);
  assert.equal(effectiveSchedule(state).find((row) => row.kind === 'LAB').duration, 170);
  const evaluate = (weekday, start, roomId) => evaluatePlacement(state, DEMO_NOW, primary, { weekday, start, roomId });
  assert.equal(evaluate(2, 583, 'GK1-102').issues[0].code, 'INVALID_SLOT');
  assert.ok(evaluate(2, 575, 'GK1-102').issues.some(({ code }) => code === 'KRS_CONFLICT'));
  assert.deepEqual(evaluate(2, 580, 'GK1-101').issues.map(({ code }) => code), ['ROOM_CONFLICT']);
  assert.equal(evaluate(2, 580, 'GK1-102').ok, true);
  assert.equal(evaluate(2, 595, 'GK1-101').ok, true);
  assert.ok(evaluate(2, 540, 'GKU-203').issues.some(({ code }) => code === 'BLACKOUT'));
  assert.ok(evaluate(3, 715, 'GK1-101').issues.some(({ code }) => code === 'BLACKOUT'));
  assert.ok(evaluate(5, 780, 'GK1-101').issues.some(({ code }) => code === 'BLACKOUT'));
  const choices = recommendations(state, DEMO_NOW, primary, 4);
  assert.equal(choices.length, 4);
  assert.ok(choices.every(({ target: placement }) => evaluatePlacement(state, DEMO_NOW, primary, placement).ok));
  assert.deepEqual(state, seedState());
});

test('submit reserves only after commit; approval applies, releases and notifies scoped KRS', () => {
  const seed = seedState();
  const waiting = submit(seed);
  assert.equal(waiting.result.ok, true);
  const { state, result: { ticket } } = waiting;
  assert.equal(ticket.status, 'WAITING_KAPRODI_APPROVAL');
  assert.equal(reservations(state)[0].end, 900);
  assert.deepEqual(effective(state), effective(seed));
  assert.deepEqual(seed, seedState());
  rejected(submit(state, primary, { ...target, start: 800 }), state, 'SOFT_LOCK');
  rejected(act(state, ticket, 'approve', 'dosen'), state, 'FORBIDDEN');
  rejected(act(state, { ...ticket, version: 0 }, 'approve'), state, 'STALE');
  const changedConstraints = { ...state, blackouts: [...state.blackouts, { ...target, end: 885, week: 5, label: 'Fixture conflict' }] };
  rejected(act(changedConstraints, ticket, 'approve'), changedConstraints, 'BLACKOUT');
  assert.equal(validateTicket(state, DEMO_NOW, ticket).ok, true);
  const approved = act(state, ticket, 'approve');
  assert.equal(approved.result.ticket.status, 'APPROVED');
  assert.equal(effective(approved.state).start, 785);
  assert.equal(effective(approved.state, 6).start, 540);
  assert.deepEqual(reservations(approved.state), []);
  assert.equal(approved.state.audit.at(-1).after, 'APPROVED');
  const affected = project(approved.state, actor('mahasiswa'), DEMO_NOW, 'normal');
  assert.equal(affected.history[0].before.start, 540);
  assert.equal(affected.notices[0].title, 'Jadwal diperbarui');
  assert.ok(affected.krs.every((row) => row.studentId === 'mahasiswa'));
  assert.deepEqual(affected.tickets, []);
  const control = project(approved.state, actor('mahasiswa-control'), DEMO_NOW, 'normal');
  assert.deepEqual(control.schedule, project(seed, actor('mahasiswa-control'), DEMO_NOW, 'normal').schedule);
  assert.deepEqual(control.history, []);
  assert.deepEqual(control.notices, []);
  rejected(transition(approved.state, actor('mahasiswa-control'), DEMO_NOW, { kind: 'read-notice', noticeId: affected.notices[0].id }), approved.state, 'NOT_FOUND');
});

test('rejection, cancellation and expiry release reservations without publishing', () => {
  const seed = seedState();
  const { state, result: { ticket } } = submit(seed);
  assert.equal(ticket.preview.cutoff, '2026-10-20T00:00:00+07:00');
  rejected(act(state, ticket, 'reject', 'kaprodi', DEMO_NOW, ' '), state, 'REASON_REQUIRED');
  rejected(act(state, ticket, 'approve', 'kaprodi', ticket.preview.cutoff), state, 'CUTOFF');
  assert.equal(reservations(state).length, 1);
  const { state: expired, result } = transition(state, actor('baak'), ticket.preview.cutoff, { kind: 'expire' });
  assert.equal(result.expired, 1);
  assert.equal(expired.tickets[0].status, 'AUTO_EXPIRED');
  for (const next of [expired, act(state, ticket, 'reject', 'kaprodi', DEMO_NOW, 'Tidak dapat disetujui').state, act(state, ticket, 'cancel', 'dosen').state]) {
    assert.deepEqual(effectiveSchedule(next), effectiveSchedule(seed));
    assert.deepEqual(reservations(next), []);
  }
  rejected(act(expired, expired.tickets[0], 'override', 'baak', ticket.preview.cutoff, 'Singkat'), expired, 'REASON_REQUIRED');
  assert.equal(act(expired, expired.tickets[0], 'override', 'baak', ticket.preview.cutoff, 'Perpindahan darurat karena ruang rusak').result.ticket.status, 'OVERRIDE_APPROVED');
});

test('permanent scope validates through week 16 and preserves approved incidental exception', () => {
  const seed = seedState();
  const permanent = { ...primary, scope: 'PERMANENT' };
  const blocked = evaluatePlacement(seed, DEMO_NOW, permanent, { weekday: 4, start: 810, roomId: 'GKU-203' });
  assert.deepEqual(blocked.issues.map(({ code, week }) => [code, week]), [['BLACKOUT', 16]]);
  const incidental = submit(seed);
  const approved = act(incidental.state, incidental.result.ticket, 'approve');
  const waiting = submit(approved.state, permanent, { ...target, start: 815 });
  assert.equal(waiting.result.ok, true);
  assert.equal(reservations(waiting.state).length, 11);
  const changed = act(waiting.state, waiting.result.ticket, 'approve');
  assert.equal(changed.result.ok, true);
  assert.equal(effective(changed.state, 4).start, 540);
  assert.equal(effective(changed.state, 5).start, 785);
  assert.equal(effective(changed.state, 6).start, 815);
  assert.equal(effective(changed.state, 16).start, 815);
  assert.equal(effectiveSchedule(changed.state).length, seed.sessions.length * seed.semester.weeks);
});
