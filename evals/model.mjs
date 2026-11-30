// Model evaluation: run the real pipeline on every chat and compare the cards
// that passed the source check with the gold cards.
//
// A predicted card matches a gold card when both cite the same message and one
// quote contains the other. Titles are free text and are not compared.

import { normalizeText } from '../recognition-core/src/chat.js';
import { recognize } from '../recognition-core/src/pipeline.js';

function sameSource(a, b) {
  return a.refs.some((x) => b.refs.some((y) => {
    if (x.message !== y.message) return false;
    const p = normalizeText(x.quote), q = normalizeText(y.quote);
    return p.includes(q) || q.includes(p);
  }));
}

export function scoreChat(predicted, gold) {
  const used = new Set();
  let matched = 0, categoryRight = 0, dateChecked = 0, dateRight = 0;
  for (const card of predicted) {
    const index = gold.findIndex((g, i) => !used.has(i) && sameSource(card, g));
    if (index < 0) continue;
    used.add(index);
    matched += 1;
    if (card.category === gold[index].category) categoryRight += 1;
    if (gold[index].date) {
      dateChecked += 1;
      if (card.date === gold[index].date) dateRight += 1;
    }
  }
  return { predicted: predicted.length, gold: gold.length, matched, categoryRight, dateChecked, dateRight };
}

export async function runModel(chats, provider) {
  const total = { chats: 0, verified: 0, calls: 0, predicted: 0, gold: 0, matched: 0, categoryRight: 0, dateChecked: 0, dateRight: 0 };
  const rows = [];
  for (const chat of chats) {
    const result = await recognize(chat.chat, provider);
    const score = scoreChat(result.ok ? result.cards : [], chat.gold);
    total.chats += 1;
    total.calls += result.calls;
    if (result.ok) total.verified += 1;
    for (const key of Object.keys(score)) total[key] += score[key];
    rows.push({ id: chat.id, ok: result.ok, calls: result.calls, ...score });
  }
  return { total, rows };
}

const pct = (a, b) => (b ? `${((100 * a) / b).toFixed(1)}%` : 'n/a');

export function modelReport({ total, rows }, label) {
  return [
    '# Model eval results',
    '',
    `Model: ${label}. Dataset: ${total.chats} synthetic chats, ${total.gold} gold cards.`,
    '',
    '| Metric | Value |',
    '|---|---|',
    `| Answers that passed the source check | ${total.verified} of ${total.chats} |`,
    `| Model calls | ${total.calls} (limit ${total.chats * 2}) |`,
    `| Card recall | ${pct(total.matched, total.gold)} (${total.matched} of ${total.gold}) |`,
    `| Card precision | ${pct(total.matched, total.predicted)} (${total.matched} of ${total.predicted}) |`,
    `| Category agreement on matched cards | ${pct(total.categoryRight, total.matched)} |`,
    `| Date agreement on matched cards with a gold date | ${pct(total.dateRight, total.dateChecked)} |`,
    '',
    '| Chat | Verified | Calls | Predicted | Gold | Matched |',
    '|---|---|---|---|---|---|',
    ...rows.map((r) => `| ${r.id} | ${r.ok ? 'yes' : 'no'} | ${r.calls} | ${r.predicted} | ${r.gold} | ${r.matched} |`),
    '',
  ].join('\n');
}
