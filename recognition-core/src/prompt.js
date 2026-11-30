// A demonstration prompt for this public reference. The production prompt of
// Nota Bene is not published. This one states the same contract in short form:
// extract only what a parent has to act on, and prove every card with a
// verbatim quote from an identified message.

export const INSTRUCTION = `You read a WhatsApp group chat of parents and school staff.
Each message starts with its id in angle brackets, for example <m12>.

Write down only what a parent has to know or do: homework, things to bring,
payments, forms, events, schedule changes, deadlines. Skip greetings, thanks,
jokes and discussion that leads to no action.

Return JSON that matches the provided schema. For every card:
- category: one of the allowed values;
- title: one short sentence in the language of the chat;
- date and time: only if the message states them, otherwise null. Resolve a
  weekday or "tomorrow" from the date of the message;
- refs: one or more references. Each reference has the id of a message and a
  quote copied from that message character for character. Never join text from
  two messages into one quote and never rewrite a quote.

If the chat has nothing a parent must act on, return an empty list of cards.`;

export function buildInput(renderedChat, previousFailures = []) {
  const retry = previousFailures.length
    ? `\n\nYour previous answer was rejected by the source check: ${[...new Set(previousFailures.map((f) => f.reason))].join(', ')}. Copy quotes exactly from the message whose id you cite.`
    : '';
  return `${INSTRUCTION}${retry}\n\nChat:\n${renderedChat}`;
}
