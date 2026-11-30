import test from 'node:test';
import assert from 'node:assert/strict';

import { CHATS } from '../dataset/chats.mjs';
import { parseChat } from '../../recognition-core/src/chat.js';
import { validateResponse } from '../../recognition-core/src/validate.js';
import { runGate } from '../gate.mjs';
import { runModel, scoreChat } from '../model.mjs';

test('every gold answer passes the source check as written', () => {
  for (const chat of CHATS) {
    const checked = validateResponse({ cards: chat.gold }, parseChat(chat.chat));
    assert.equal(checked.ok, true, `${chat.id}: ${JSON.stringify(checked.failures)}`);
  }
});

test('weekdays named in the chats agree with the gold dates', () => {
  const weekday = (date) => new Date(`${date}T00:00:00Z`).getUTCDay();
  const byId = Object.fromEntries(CHATS.map((c) => [c.id, c.gold]));
  assert.equal(weekday(byId['ru-trip'][0].date), 4);      // четверг
  assert.equal(weekday(byId['ru-homework'][0].date), 3);  // среда
  assert.equal(weekday(byId['ru-schedule'][0].date), 5);  // пятница
  assert.equal(weekday(byId['ru-schedule'][1].date), 0);  // воскресенье
  assert.equal(weekday(byId['he-trip'][0].date), 2);      // יום שלישי
  assert.equal(weekday(byId['he-payment'][0].date), 4);   // יום חמישי
  assert.equal(weekday(byId['he-payment'][1].date), 0);   // יום ראשון
  assert.equal(weekday(byId['en-form'][0].date), 5);      // Friday
  assert.equal(weekday(byId['en-meeting'][0].date), 3);   // Wednesday
});

test('the gate stops every seeded fault it claims to stop and rejects nothing harmless', () => {
  const r = runGate(CHATS);
  assert.equal(r.goldAccepted, r.goldAnswers);
  for (const [name, f] of Object.entries(r.faults)) {
    assert.ok(f.built > 0, `${name} was never built`);
    assert.equal(f.stopped, f.built, name);
  }
  for (const [name, f] of Object.entries(r.harmless)) assert.equal(f.rejected, 0, name);
  // The documented limit stays visible: a wrong date on a real quote is not caught here.
  assert.ok(r.misread.built > 0);
  assert.equal(r.misread.stopped, 0);
});

test('scoring: matches by shared source, counts misses and extras', () => {
  const gold = CHATS.find((c) => c.id === 'ru-schedule').gold;
  const predicted = [
    { ...gold[0], category: 'EVENT' },                               // right source, other category
    { ...gold[1], date: '2026-11-23' },                              // right source, wrong date
    { category: 'OTHER', title: 'x', date: null, time: null, refs: [{ message: 'm3', quote: 'Продлёнка завтра работает?' }] },
  ];
  assert.deepEqual(scoreChat(predicted, gold),
    { predicted: 3, gold: 3, matched: 2, categoryRight: 1, dateChecked: 2, dateRight: 1 });
});

test('the model runner works end to end with a provider that answers with gold', async () => {
  const provider = { complete: async ({ input }) => ({ cards: CHATS.find((c) => input.includes(c.chat.split('] ')[1].slice(0, 20))).gold }) };
  const { total } = await runModel(CHATS, provider);
  assert.equal(total.verified, CHATS.length);
  assert.equal(total.matched, total.gold);
  assert.equal(total.predicted, total.gold);
  assert.equal(total.calls, CHATS.length);
});
