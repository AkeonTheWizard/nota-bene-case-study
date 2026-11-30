import test from 'node:test';
import assert from 'node:assert/strict';

import { parseChat, renderForModel, normalizeText } from '../src/chat.js';
import { shapeFailure } from '../src/schema.js';
import { validateResponse } from '../src/validate.js';
import { recognize } from '../src/pipeline.js';

const CHAT = `[21/11/2026, 08:15] Teacher Dana: Good morning! Tomorrow the class goes to the science museum.
Please bring a signed permission form and 25 shekels.
[21/11/2026, 08:20] Parent A: Thank you!
22/11/2026, 19:02 - Teacher Dana: Math homework: page 48, exercises 3–7, due Tuesday.`;

const card = (over = {}) => ({
  category: 'BRING', title: 'Bring a signed form and 25 shekels', date: '2026-11-22', time: null,
  refs: [{ message: 'm1', quote: 'Please bring a signed permission form and 25 shekels.' }], ...over,
});

test('parses both export layouts and keeps multi-line messages together', () => {
  const messages = parseChat(CHAT);
  assert.equal(messages.length, 3);
  assert.deepEqual(messages.map((m) => m.id), ['m1', 'm2', 'm3']);
  assert.equal(messages[0].date, '2026-11-21');
  assert.match(messages[0].body, /science museum\.\nPlease bring/);
  assert.equal(messages[2].author, 'Teacher Dana');
  assert.match(renderForModel(messages), /^<m1> 2026-11-21 08:15 Teacher Dana: /);
});

test('normalization ignores case, spacing, direction marks and typographic punctuation', () => {
  assert.equal(normalizeText('  Page‏ 48,\n exercises 3–7 '), 'page 48, exercises 3-7');
  assert.equal(normalizeText('«Форма»'), normalizeText('"форма"'));
});

test('a verbatim quote from the cited message passes', () => {
  const messages = parseChat(CHAT);
  assert.equal(validateResponse({ cards: [card()] }, messages).ok, true);
  const homework = card({ category: 'HOMEWORK', title: 'Math p. 48', date: null,
    refs: [{ message: 'm3', quote: 'page 48, exercises 3-7' }] });
  assert.equal(validateResponse({ cards: [homework] }, messages).ok, true);
});

test('an invented quote, a quote from another message and an unknown id are rejected', () => {
  const messages = parseChat(CHAT);
  const reasons = (c) => validateResponse({ cards: [c] }, messages).failures.map((f) => f.reason);
  assert.deepEqual(reasons(card({ refs: [{ message: 'm1', quote: 'bring 50 shekels' }] })), ['QUOTE_NOT_IN_SOURCE']);
  assert.deepEqual(reasons(card({ refs: [{ message: 'm2', quote: 'Please bring a signed permission form' }] })), ['QUOTE_NOT_IN_SOURCE']);
  assert.deepEqual(reasons(card({ refs: [{ message: 'm9', quote: 'Thank you!' }] })), ['UNKNOWN_MESSAGE']);
  assert.deepEqual(reasons(card({ refs: [{ message: 'm1', quote: ' ‏ ' }] })), ['EMPTY_QUOTE']);
});

test('one bad reference rejects the whole answer', () => {
  const messages = parseChat(CHAT);
  const bad = card({ refs: [{ message: 'm1', quote: 'never said' }] });
  assert.equal(validateResponse({ cards: [card(), bad] }, messages).ok, false);
});

test('shape is checked on the server even when the provider promised a schema', () => {
  assert.equal(shapeFailure({ cards: [card()] }), null);
  assert.equal(shapeFailure({ cards: [card({ category: 'GOSSIP' })] }), 'UNKNOWN_CATEGORY');
  assert.equal(shapeFailure({ cards: [card({ refs: [] })] }), 'NO_REFERENCE');
  assert.equal(shapeFailure({ cards: [card({ date: '2026-02-30' })] }), 'CARD_DATE');
  assert.equal(shapeFailure({ cards: [card({ time: '25:00' })] }), 'CARD_TIME');
  assert.equal(shapeFailure({ cards: [{ ...card(), note: 'extra' }] }), 'CARD_SHAPE');
  assert.equal(shapeFailure({ cards: 'none' }), 'RESPONSE_SHAPE');
});

test('a rejected answer is asked again once, with the reason, and then accepted', async () => {
  const inputs = [];
  const answers = [{ cards: [card({ refs: [{ message: 'm1', quote: 'bring 50 shekels' }] })] }, { cards: [card()] }];
  const provider = { complete: async ({ input }) => { inputs.push(input); return answers.shift(); } };
  const result = await recognize(CHAT, provider);
  assert.equal(result.ok, true);
  assert.equal(result.calls, 2);
  assert.match(inputs[1], /rejected by the source check: QUOTE_NOT_IN_SOURCE/);
  assert.doesNotMatch(inputs[0], /rejected by the source check/);
});

test('the call limit holds: two rejected answers end the recognition unverified', async () => {
  let calls = 0;
  const provider = { complete: async () => { calls += 1; return { cards: [card({ refs: [{ message: 'm1', quote: 'made up' }] })] }; } };
  const result = await recognize(CHAT, provider);
  assert.deepEqual([result.ok, result.reason, calls], [false, 'VALIDATION_EXHAUSTED', 2]);
  assert.equal(result.cards, undefined);
});

test('an empty chat makes no model call', async () => {
  const provider = { complete: async () => { throw new Error('must not be called'); } };
  const result = await recognize('just some text without messages', provider);
  assert.deepEqual([result.ok, result.calls, result.cards.length], [true, 0, 0]);
});
