// The answer contract. The same object is sent to the provider as a strict
// JSON schema and is checked again on the server: a provider-side schema is a
// request, not a guarantee.

export const CATEGORIES = ['HOMEWORK', 'SCHEDULE', 'EVENT', 'BRING', 'MONEY', 'PARENT_ACTION', 'OTHER'];

export const MAX_CARDS = 60;
export const MAX_TITLE = 300;
export const MAX_QUOTE = 4000;
export const MAX_REFS = 8;

const nullable = (schema) => ({ anyOf: [schema, { type: 'null' }] });

export const RESPONSE_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['cards'],
  properties: {
    cards: {
      type: 'array',
      maxItems: MAX_CARDS,
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['category', 'title', 'date', 'time', 'refs'],
        properties: {
          category: { type: 'string', enum: CATEGORIES },
          title: { type: 'string', minLength: 1, maxLength: MAX_TITLE },
          date: nullable({ type: 'string', pattern: '^\\d{4}-\\d{2}-\\d{2}$' }),
          time: nullable({ type: 'string', pattern: '^\\d{2}:\\d{2}$' }),
          refs: {
            type: 'array',
            minItems: 1,
            maxItems: MAX_REFS,
            items: {
              type: 'object',
              additionalProperties: false,
              required: ['message', 'quote'],
              properties: {
                message: { type: 'string' },
                quote: { type: 'string', minLength: 1, maxLength: MAX_QUOTE },
              },
            },
          },
        },
      },
    },
  },
};

const exactKeys = (value, keys) =>
  value !== null && typeof value === 'object' && !Array.isArray(value) &&
  Object.keys(value).length === keys.length && keys.every((k) => Object.hasOwn(value, k));

const validDate = (value) => {
  if (value === null) return true;
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
};

const validTime = (value) =>
  value === null || (typeof value === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(value));

// Returns null when the shape is valid, otherwise a short reason code.
export function shapeFailure(value) {
  if (!exactKeys(value, ['cards']) || !Array.isArray(value.cards)) return 'RESPONSE_SHAPE';
  if (value.cards.length > MAX_CARDS) return 'TOO_MANY_CARDS';
  for (const card of value.cards) {
    if (!exactKeys(card, ['category', 'title', 'date', 'time', 'refs'])) return 'CARD_SHAPE';
    if (!CATEGORIES.includes(card.category)) return 'UNKNOWN_CATEGORY';
    if (typeof card.title !== 'string' || !card.title.trim() || card.title.length > MAX_TITLE) return 'CARD_TITLE';
    if (!validDate(card.date)) return 'CARD_DATE';
    if (!validTime(card.time)) return 'CARD_TIME';
    if (!Array.isArray(card.refs) || card.refs.length === 0) return 'NO_REFERENCE';
    if (card.refs.length > MAX_REFS) return 'TOO_MANY_REFERENCES';
    for (const ref of card.refs) {
      if (!exactKeys(ref, ['message', 'quote'])) return 'REFERENCE_SHAPE';
      if (typeof ref.message !== 'string' || typeof ref.quote !== 'string') return 'REFERENCE_SHAPE';
      if (ref.quote.length > MAX_QUOTE) return 'QUOTE_TOO_LONG';
    }
  }
  return null;
}
