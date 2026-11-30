// A durable recognition job. The model call runs at the provider in the
// background and can take minutes, hang, or fail, while the worker that
// started it can be stopped at any line. The rules:
//
//   1. The same request is admitted once (idempotent by request hash).
//   2. Only the holder of a live lease may change a job (fencing token).
//   3. A provider request is created at most once per run. The intent is
//      written before the call, so a crash in between never creates a second,
//      paid request.
//   4. COMPLETED is final. FAILED is final except for one case: a job stuck at
//      the provider may run again once, and only after the provider confirmed
//      that the first request was cancelled.
//
// The store below keeps rows in memory, but every write is a compare-and-set
// on the current row, which is how the same rules are written as conditional
// UPDATE statements against a SQL database.

import { validateResponse } from './validate.js';

export const LEASE_MS = 30_000;
export const STUCK_AFTER_MS = 6 * 60_000;

export class JobStore {
  #rows = new Map();
  #byRequest = new Map();
  #seq = 0;

  admit(requestHash, input, now) {
    const existing = this.#byRequest.get(requestHash);
    if (existing) return { job: this.get(existing), created: false };
    const id = `job-${++this.#seq}`;
    this.#rows.set(id, {
      id, requestHash, input, state: 'PENDING', phase: 'NEW', reason: null,
      createAttempts: 0, responseId: null, raw: null, result: null,
      leaseToken: null, leaseUntil: 0, resendCount: 0, cancelStatus: null,
      createdAt: now, acceptedAt: null,
    });
    this.#byRequest.set(requestHash, id);
    return { job: this.get(id), created: true };
  }

  get(id) {
    const row = this.#rows.get(id);
    return row ? structuredClone(row) : null;
  }

  // Takes the lease if the job is pending and nobody holds a live lease.
  lease(id, now, ttl = LEASE_MS) {
    const row = this.#rows.get(id);
    if (!row || row.state !== 'PENDING' || row.leaseUntil > now) return null;
    row.leaseToken = `${id}:${now}:${Math.random().toString(36).slice(2)}`;
    row.leaseUntil = now + ttl;
    return row.leaseToken;
  }

  // Compare-and-set under the lease. Returns false when the lease was lost or
  // the row no longer matches what the caller expects.
  update(id, token, now, expect, patch) {
    const row = this.#rows.get(id);
    if (!row || row.leaseToken !== token || row.leaseUntil <= now || row.state !== 'PENDING') return false;
    if (!Object.entries(expect).every(([k, v]) => row[k] === v)) return false;
    Object.assign(row, patch);
    if (row.state !== 'PENDING') { row.leaseToken = null; row.leaseUntil = 0; }
    return true;
  }

  release(id, token) {
    const row = this.#rows.get(id);
    if (row && row.leaseToken === token) { row.leaseToken = null; row.leaseUntil = 0; }
  }

  // Compare-and-set without a lease, for the two recovery writes on a failed job.
  recover(id, expect, patch) {
    const row = this.#rows.get(id);
    if (!row || !Object.entries(expect).every(([k, v]) => row[k] === v)) return false;
    Object.assign(row, patch);
    return true;
  }
}

// One step of one job. Safe to call from a queue consumer, a timer and a cron
// at the same time: all but one caller fail to take the lease and return.
// provider: { create(input, idempotencyKey) -> responseId,
//             get(responseId) -> { status: 'pending' | 'done' | 'failed', output? },
//             cancel(responseId) -> boolean }
export async function advance(store, provider, id, now) {
  const token = store.lease(id, now);
  if (!token) return 'NOT_OWNER';
  const job = store.get(id);

  if (job.phase === 'NEW') {
    if (!store.update(id, token, now, { phase: 'NEW', createAttempts: 0 }, { phase: 'CREATE_INTENT', createAttempts: 1 })) return 'LOST';
    const responseId = await provider.create(job.input.rendered, `${id}:${job.resendCount}`);
    const saved = store.update(id, token, now, { phase: 'CREATE_INTENT' }, { phase: 'REMOTE', responseId, acceptedAt: now });
    store.release(id, token);
    return saved ? 'CREATED' : 'LOST';
  }

  if (job.phase === 'CREATE_INTENT') {
    // A worker stopped between writing the intent and saving the response id.
    // Whether the provider accepted the request is unknown, so it is not sent again.
    store.update(id, token, now, { phase: 'CREATE_INTENT' }, { state: 'FAILED', reason: 'CREATE_UNCONFIRMED' });
    return 'FAILED';
  }

  if (job.phase === 'REMOTE') {
    const remote = await provider.get(job.responseId);
    if (remote.status === 'done') {
      const saved = store.update(id, token, now, { phase: 'REMOTE' }, { phase: 'RAW_READY', raw: remote.output });
      store.release(id, token);
      return saved ? 'RAW_READY' : 'LOST';
    }
    if (remote.status === 'failed') {
      store.update(id, token, now, { phase: 'REMOTE' }, { state: 'FAILED', reason: 'PROVIDER_FAILED' });
      return 'FAILED';
    }
    if (now - job.acceptedAt >= STUCK_AFTER_MS) {
      store.update(id, token, now, { phase: 'REMOTE' }, { state: 'FAILED', reason: 'RECOVERY_EXHAUSTED' });
      return 'STUCK';
    }
    store.release(id, token);
    return 'WAITING';
  }

  if (job.phase === 'RAW_READY') {
    const checked = validateResponse(job.raw, job.input.messages);
    const patch = checked.ok
      ? { state: 'COMPLETED', result: checked.cards }
      : { state: 'FAILED', reason: 'VALIDATION_FAILED' };
    store.update(id, token, now, { phase: 'RAW_READY' }, patch);
    return patch.state;
  }

  store.release(id, token);
  return 'NOOP';
}

// Second chance for a job that hung at the provider. The first request is
// cancelled first; only a confirmed cancellation allows a resend, so two
// requests for one job are never alive (and billed) together. resendCount
// makes it happen at most once.
export async function reviveStuck(store, provider, id) {
  const job = store.get(id);
  const stuck = job && job.state === 'FAILED' && job.reason === 'RECOVERY_EXHAUSTED' &&
    job.phase === 'REMOTE' && job.createAttempts === 1 && Boolean(job.responseId) &&
    job.raw === null && job.resendCount === 0;
  if (!stuck) return false;

  if (job.cancelStatus !== 'CANCELLED') {
    const cancelled = await provider.cancel(job.responseId);
    if (!cancelled) return false;
    if (!store.recover(id, { state: 'FAILED', reason: 'RECOVERY_EXHAUSTED', resendCount: 0 }, { cancelStatus: 'CANCELLED' })) return false;
  }
  return store.recover(
    id,
    { state: 'FAILED', reason: 'RECOVERY_EXHAUSTED', cancelStatus: 'CANCELLED', resendCount: 0, raw: null },
    { state: 'PENDING', reason: null, phase: 'NEW', createAttempts: 0, responseId: null, acceptedAt: null,
      leaseToken: null, leaseUntil: 0, cancelStatus: null, resendCount: 1 },
  );
}
