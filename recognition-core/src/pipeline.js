// One synchronous recognition: parse, ask the model, check every quote, and
// ask once more if the check fails. The number of model calls is capped, so a
// misbehaving model cannot spend without limit.

import { parseChat, renderForModel } from './chat.js';
import { buildInput } from './prompt.js';
import { RESPONSE_SCHEMA } from './schema.js';
import { validateResponse } from './validate.js';

export const MAX_MODEL_CALLS = 2;

// provider.complete({ input, schema }) must resolve to a parsed JSON value.
export async function recognize(chatText, provider, { maxCalls = MAX_MODEL_CALLS } = {}) {
  const messages = parseChat(chatText);
  if (!messages.length) return { ok: true, cards: [], messages, calls: 0, attempts: [] };

  const rendered = renderForModel(messages);
  const attempts = [];
  let failures = [];

  for (let call = 1; call <= maxCalls; call += 1) {
    let value;
    try {
      value = await provider.complete({ input: buildInput(rendered, failures), schema: RESPONSE_SCHEMA });
    } catch (error) {
      attempts.push({ call, outcome: 'PROVIDER_ERROR' });
      failures = [];
      continue;
    }
    const checked = validateResponse(value, messages);
    if (checked.ok) {
      attempts.push({ call, outcome: 'VERIFIED' });
      return { ok: true, cards: checked.cards, messages, calls: call, attempts };
    }
    failures = checked.failures;
    attempts.push({ call, outcome: 'REJECTED', reasons: [...new Set(failures.map((f) => f.reason))] });
  }
  const reason = attempts.at(-1)?.outcome === 'PROVIDER_ERROR' ? 'PROVIDER_FAILED' : 'VALIDATION_EXHAUSTED';
  return { ok: false, reason, messages, calls: maxCalls, attempts };
}
