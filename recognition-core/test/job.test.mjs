import test from 'node:test';
import assert from 'node:assert/strict';

import { parseChat, renderForModel } from '../src/chat.js';
import { JobStore, advance, reviveStuck, LEASE_MS, STUCK_AFTER_MS } from '../src/job.js';

const CHAT = '[21/11/2026, 08:15] Teacher Dana: Trip on Thursday, bring 25 shekels.';
const messages = parseChat(CHAT);
const input = { rendered: renderForModel(messages), messages };
const GOOD = { cards: [{ category: 'MONEY', title: 'Bring 25 shekels', date: null, time: null,
  refs: [{ message: 'm1', quote: 'bring 25 shekels' }] }] };
const BAD = { cards: [{ category: 'MONEY', title: 'Bring 40 shekels', date: null, time: null,
  refs: [{ message: 'm1', quote: 'bring 40 shekels' }] }] };

// A scripted provider that records every call.
function fakeProvider({ statuses = [], output = GOOD, cancelOk = true } = {}) {
  const log = { create: [], get: 0, cancel: [] };
  return {
    log,
    create: async (_input, key) => { log.create.push(key); return `resp-${log.create.length}`; },
    get: async () => { log.get += 1; const status = statuses.shift() ?? 'done'; return status === 'done' ? { status, output } : { status }; },
    cancel: async (id) => { log.cancel.push(id); return cancelOk; },
  };
}

test('the same request is admitted once', () => {
  const store = new JobStore();
  const first = store.admit('hash-1', input, 0);
  const again = store.admit('hash-1', input, 5);
  assert.equal(first.created, true);
  assert.equal(again.created, false);
  assert.equal(again.job.id, first.job.id);
});

test('happy path: created, polled, validated, completed', async () => {
  const store = new JobStore(), provider = fakeProvider({ statuses: ['pending', 'done'] });
  const { job } = store.admit('h', input, 0);
  assert.equal(await advance(store, provider, job.id, 1_000), 'CREATED');
  assert.equal(await advance(store, provider, job.id, 2_000), 'WAITING');
  assert.equal(await advance(store, provider, job.id, 3_000), 'RAW_READY');
  assert.equal(await advance(store, provider, job.id, 4_000), 'COMPLETED');
  const done = store.get(job.id);
  assert.equal(done.state, 'COMPLETED');
  assert.equal(done.result.length, 1);
  assert.deepEqual(provider.log.create, [`${job.id}:0`]);
});

test('an answer that fails the source check never becomes a result', async () => {
  const store = new JobStore(), provider = fakeProvider({ output: BAD });
  const { job } = store.admit('h', input, 0);
  await advance(store, provider, job.id, 1_000);
  await advance(store, provider, job.id, 2_000);
  assert.equal(await advance(store, provider, job.id, 3_000), 'FAILED');
  const failed = store.get(job.id);
  assert.deepEqual([failed.state, failed.reason, failed.result], ['FAILED', 'VALIDATION_FAILED', null]);
});

test('two workers at once: only the lease holder acts', async () => {
  const store = new JobStore(), provider = fakeProvider();
  const { job } = store.admit('h', input, 0);
  const [a, b] = await Promise.all([advance(store, provider, job.id, 1_000), advance(store, provider, job.id, 1_000)]);
  assert.deepEqual([a, b].sort(), ['CREATED', 'NOT_OWNER']);
  assert.equal(provider.log.create.length, 1);
});

test('a worker that lost its lease cannot write', () => {
  const store = new JobStore();
  const { job } = store.admit('h', input, 0);
  const old = store.lease(job.id, 0);
  const fresh = store.lease(job.id, LEASE_MS + 1);
  assert.ok(old && fresh && old !== fresh);
  assert.equal(store.update(job.id, old, LEASE_MS + 2, { phase: 'NEW' }, { phase: 'REMOTE' }), false);
  assert.equal(store.get(job.id).phase, 'NEW');
});

test('a crash between the intent and the saved response id never creates a second request', async () => {
  const store = new JobStore();
  const crashing = { create: async () => { throw new Error('worker stopped'); } };
  const { job } = store.admit('h', input, 0);
  await assert.rejects(advance(store, crashing, job.id, 1_000));
  assert.equal(store.get(job.id).phase, 'CREATE_INTENT');

  const provider = fakeProvider();
  assert.equal(await advance(store, provider, job.id, 2_000), 'NOT_OWNER');
  assert.equal(await advance(store, provider, job.id, 1_000 + LEASE_MS), 'FAILED');
  assert.equal(store.get(job.id).reason, 'CREATE_UNCONFIRMED');
  assert.equal(provider.log.create.length, 0);
});

test('a job stuck at the provider is cancelled and sent again exactly once', async () => {
  const store = new JobStore();
  const provider = fakeProvider({ statuses: ['pending', 'pending', 'done'] });
  const { job } = store.admit('h', input, 0);
  await advance(store, provider, job.id, 1_000);
  assert.equal(await advance(store, provider, job.id, 1_000 + STUCK_AFTER_MS), 'STUCK');
  assert.equal(store.get(job.id).reason, 'RECOVERY_EXHAUSTED');

  assert.equal(await reviveStuck(store, provider, job.id), true);
  assert.deepEqual(provider.log.cancel, ['resp-1']);
  const revived = store.get(job.id);
  assert.deepEqual([revived.state, revived.phase, revived.resendCount, revived.responseId], ['PENDING', 'NEW', 1, null]);

  const t = 2_000 + STUCK_AFTER_MS;
  assert.equal(await advance(store, provider, job.id, t), 'CREATED');
  assert.deepEqual(provider.log.create, [`${job.id}:0`, `${job.id}:1`]);

  // The second run hangs too: there is no third run.
  assert.equal(await advance(store, provider, job.id, t + STUCK_AFTER_MS), 'STUCK');
  assert.equal(await reviveStuck(store, provider, job.id), false);
  assert.equal(provider.log.create.length, 2);
  assert.equal(store.get(job.id).state, 'FAILED');
});

test('no resend while the first request is not confirmed cancelled', async () => {
  const store = new JobStore();
  const provider = fakeProvider({ statuses: ['pending'], cancelOk: false });
  const { job } = store.admit('h', input, 0);
  await advance(store, provider, job.id, 1_000);
  await advance(store, provider, job.id, 1_000 + STUCK_AFTER_MS);
  assert.equal(await reviveStuck(store, provider, job.id), false);
  assert.equal(store.get(job.id).state, 'FAILED');
  assert.equal(provider.log.create.length, 1);
});

test('a completed job stays completed', async () => {
  const store = new JobStore(), provider = fakeProvider();
  const { job } = store.admit('h', input, 0);
  for (const t of [1_000, 2_000, 3_000]) await advance(store, provider, job.id, t);
  assert.equal(store.get(job.id).state, 'COMPLETED');
  assert.equal(await advance(store, provider, job.id, 4_000), 'NOT_OWNER');
  assert.equal(await reviveStuck(store, provider, job.id), false);
  assert.equal(store.get(job.id).state, 'COMPLETED');
});
