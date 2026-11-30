// The source check. A card is shown to a parent only if every reference it
// carries points at a message that exists and quotes text that is really in
// that message. One failed reference rejects the whole answer: a partly
// verified answer is not shown.

import { normalizeText } from './chat.js';
import { shapeFailure } from './schema.js';

export function validateResponse(value, messages) {
  const shape = shapeFailure(value);
  if (shape) return { ok: false, failures: [{ card: null, reason: shape }] };

  const byId = new Map(messages.map((m) => [m.id, normalizeText(m.body)]));
  const failures = [];

  value.cards.forEach((card, index) => {
    for (const ref of card.refs) {
      const source = byId.get(ref.message);
      if (source === undefined) {
        failures.push({ card: index, reason: 'UNKNOWN_MESSAGE' });
        continue;
      }
      const quote = normalizeText(ref.quote);
      if (!quote) failures.push({ card: index, reason: 'EMPTY_QUOTE' });
      else if (!source.includes(quote)) failures.push({ card: index, reason: 'QUOTE_NOT_IN_SOURCE' });
    }
  });

  return failures.length ? { ok: false, failures } : { ok: true, cards: value.cards };
}
