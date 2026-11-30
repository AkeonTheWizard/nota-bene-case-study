// Seeded-fault evaluation of the source check. It needs no model: it takes the
// gold answers, damages one reference at a time in the ways a model damages
// them, and counts how many damaged answers the check stops. It also applies
// harmless changes and counts how many correct answers are wrongly rejected.

import { parseChat, normalizeText } from '../recognition-core/src/chat.js';
import { validateResponse } from '../recognition-core/src/validate.js';

const INVENTED = {
  ru: 'Принести 80 шекелей фотографу до понедельника',
  he: 'להביא 80 שקלים לצלם עד יום שני',
  en: 'Bring 80 shekels for the photographer by Monday',
};

const inSource = (messages, id, quote) => {
  const m = messages.find((x) => x.id === id);
  const q = normalizeText(quote);
  return Boolean(m) && q.length > 0 && normalizeText(m.body).includes(q);
};

// Each fault returns a changed reference, or null when it cannot be built for
// this reference (for example, no digit to alter).
export const FAULTS = {
  INVENTED_QUOTE: (ref, ctx) => ({ ...ref, quote: INVENTED[ctx.lang] }),
  QUOTE_FROM_OTHER_MESSAGE: (ref, ctx) => {
    const other = ctx.messages.find((m) => m.id !== ref.message && !inSource(ctx.messages, m.id, ref.quote));
    return other ? { ...ref, message: other.id } : null;
  },
  ALTERED_NUMBER: (ref) => {
    const at = ref.quote.search(/\d/);
    if (at < 0) return null;
    const digit = (Number(ref.quote[at]) + 1) % 10;
    return { ...ref, quote: ref.quote.slice(0, at) + digit + ref.quote.slice(at + 1) };
  },
  DROPPED_WORD: (ref) => {
    const words = ref.quote.split(' ');
    if (words.length < 3) return null;
    words.splice(Math.floor(words.length / 2), 1);
    return { ...ref, quote: words.join(' ') };
  },
  SPLICED_FROM_TWO_MESSAGES: (ref, ctx) => {
    const other = ctx.messages.find((m) => m.id !== ref.message);
    return other ? { ...ref, quote: `${ref.quote} ${other.body.split(' ').slice(0, 3).join(' ')}` } : null;
  },
  UNKNOWN_MESSAGE_ID: (ref) => ({ ...ref, message: 'm99' }),
  EMPTY_QUOTE: (ref) => ({ ...ref, quote: ' ‏ ' }),
};

// Changes that keep the quote true to the source. None of them may be rejected.
export const HARMLESS = {
  UPPERCASE: (q) => q.toUpperCase(),
  EXTRA_WHITESPACE: (q) => `  ${q.replace(/ /g, ' \n ')}  `,
  DIRECTION_MARKS: (q) => `‏${q.replace(/ /g, ' ‎')}‏`,
  TYPOGRAPHIC_PUNCTUATION: (q) => q.replace(/-/g, '–').replace(/'/g, '’').replace(/"/g, '”'),
  DECOMPOSED_UNICODE: (q) => q.normalize('NFD'),
};

const withRef = (gold, cardIndex, refIndex, ref) => ({
  cards: gold.map((c, i) => (i !== cardIndex ? c : { ...c, refs: c.refs.map((r, j) => (j === refIndex ? ref : r)) })),
});

function shiftDate(date) {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

export function runGate(chats) {
  const faults = Object.fromEntries(Object.keys(FAULTS).map((k) => [k, { built: 0, stopped: 0 }]));
  const harmless = Object.fromEntries(Object.keys(HARMLESS).map((k) => [k, { built: 0, rejected: 0 }]));
  const misread = { built: 0, stopped: 0 };
  let goldAnswers = 0, goldAccepted = 0, references = 0;

  for (const chat of chats) {
    const messages = parseChat(chat.chat);
    const ctx = { lang: chat.lang, messages };
    goldAnswers += 1;
    if (validateResponse({ cards: chat.gold }, messages).ok) goldAccepted += 1;

    chat.gold.forEach((card, ci) => {
      card.refs.forEach((ref, ri) => {
        references += 1;
        for (const [name, make] of Object.entries(FAULTS)) {
          const damaged = make(ref, ctx);
          // A fault counts only if the damaged quote is really absent from the cited message.
          if (!damaged || inSource(messages, damaged.message, damaged.quote)) continue;
          faults[name].built += 1;
          if (!validateResponse(withRef(chat.gold, ci, ri, damaged), messages).ok) faults[name].stopped += 1;
        }
        for (const [name, change] of Object.entries(HARMLESS)) {
          harmless[name].built += 1;
          if (!validateResponse(withRef(chat.gold, ci, ri, { ...ref, quote: change(ref.quote) }), messages).ok) harmless[name].rejected += 1;
        }
      });
      // Known limit: the quote is real, but the date read from it is wrong.
      if (card.date) {
        misread.built += 1;
        const wrong = { cards: chat.gold.map((c, i) => (i === ci ? { ...c, date: shiftDate(c.date) } : c)) };
        if (!validateResponse(wrong, messages).ok) misread.stopped += 1;
      }
    });
  }
  return { chats: chats.length, references, goldAnswers, goldAccepted, faults, harmless, misread };
}

const pct = (a, b) => (b ? `${((100 * a) / b).toFixed(1)}%` : 'n/a');

export function gateReport(r) {
  const totalBuilt = Object.values(r.faults).reduce((s, f) => s + f.built, 0);
  const totalStopped = Object.values(r.faults).reduce((s, f) => s + f.stopped, 0);
  const benignBuilt = Object.values(r.harmless).reduce((s, f) => s + f.built, 0);
  const benignRejected = Object.values(r.harmless).reduce((s, f) => s + f.rejected, 0);
  return [
    '# Source check: seeded-fault results',
    '',
    `Dataset: ${r.chats} synthetic chats, ${r.references} gold references. No model is called.`,
    '',
    '## Damaged answers that must be stopped',
    '',
    '| Fault | Built | Stopped | Rate |',
    '|---|---|---|---|',
    ...Object.entries(r.faults).map(([k, f]) => `| ${k} | ${f.built} | ${f.stopped} | ${pct(f.stopped, f.built)} |`),
    `| **Total** | **${totalBuilt}** | **${totalStopped}** | **${pct(totalStopped, totalBuilt)}** |`,
    '',
    '## Correct answers that must pass',
    '',
    '| Harmless change | Built | Wrongly rejected | Rate |',
    '|---|---|---|---|',
    `| GOLD_UNCHANGED | ${r.goldAnswers} | ${r.goldAnswers - r.goldAccepted} | ${pct(r.goldAnswers - r.goldAccepted, r.goldAnswers)} |`,
    ...Object.entries(r.harmless).map(([k, f]) => `| ${k} | ${f.built} | ${f.rejected} | ${pct(f.rejected, f.built)} |`),
    `| **Total** | **${benignBuilt + r.goldAnswers}** | **${benignRejected + r.goldAnswers - r.goldAccepted}** | **${pct(benignRejected + r.goldAnswers - r.goldAccepted, benignBuilt + r.goldAnswers)}** |`,
    '',
    '## Known limit',
    '',
    '| Fault | Built | Stopped | Rate |',
    '|---|---|---|---|',
    `| REAL_QUOTE_WRONG_DATE | ${r.misread.built} | ${r.misread.stopped} | ${pct(r.misread.stopped, r.misread.built)} |`,
    '',
    'The check proves that a quote exists in the cited message. It does not prove that the',
    'date or the title read from that quote is right. That part is measured by the model eval.',
    '',
  ].join('\n');
}
