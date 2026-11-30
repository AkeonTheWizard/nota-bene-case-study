// Parses a WhatsApp chat export into messages with stable local ids.
// Both common export layouts are supported:
//   [21/11/2026, 08:15] Name: text          (iOS)
//   21/11/2026, 08:15 - Name: text          (Android)
// Lines that do not start a new message continue the previous one.

const HEAD = /^‎?\[?(\d{1,2})[./](\d{1,2})[./](\d{2,4}),?\s+(\d{1,2}):(\d{2})(?::\d{2})?\]?\s*(?:-\s*)?([^:]{1,80}):\s?(.*)$/u;

export function parseChat(text) {
  const messages = [];
  for (const line of String(text).replace(/\r\n?/g, '\n').split('\n')) {
    const m = HEAD.exec(line);
    if (m) {
      const year = m[3].length === 2 ? `20${m[3]}` : m[3];
      messages.push({
        id: `m${messages.length + 1}`,
        date: `${year}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`,
        time: `${m[4].padStart(2, '0')}:${m[5]}`,
        author: m[6].trim(),
        body: m[7],
      });
    } else if (messages.length && line.trim()) {
      messages[messages.length - 1].body += `\n${line}`;
    }
  }
  return messages;
}

// The text the model sees. Every message carries its id so that the model can
// point at the exact message a fact was taken from.
export function renderForModel(messages) {
  return messages.map((m) => `<${m.id}> ${m.date} ${m.time} ${m.author}: ${m.body}`).join('\n');
}

// Comparison form used by the quote check. It removes differences that do not
// change what was said: Unicode form, case, invisible direction marks,
// typographic quotes and dashes, and runs of whitespace.
export function normalizeText(value) {
  return String(value)
    .normalize('NFKC')
    .replace(/[​-‏‪-‮⁦-⁩﻿]/g, '')
    .replace(/[‘’‚′]/g, "'")
    .replace(/[“”„«»″]/g, '"')
    .replace(/[‐-―−]/g, '-')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}
