// Adapter for the OpenAI Responses API. It is not used by the offline tests
// and evals in this repository: it needs OPENAI_API_KEY and OPENAI_MODEL and
// makes paid calls. Run it only on purpose (see evals/README.md).

const BASE = 'https://api.openai.com/v1/responses';

function settings() {
  const key = process.env.OPENAI_API_KEY;
  const model = process.env.OPENAI_MODEL;
  if (!key || !model) throw new Error('Set OPENAI_API_KEY and OPENAI_MODEL to use the OpenAI provider.');
  return { key, model };
}

async function call(url, key, init = {}) {
  const response = await fetch(url, {
    ...init,
    headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json', ...init.headers },
  });
  if (!response.ok) throw new Error(`Provider returned HTTP ${response.status}`);
  return response.json();
}

const format = (schema) => ({ format: { type: 'json_schema', name: 'cards', strict: true, schema } });

function outputText(body) {
  for (const item of body.output ?? []) {
    for (const part of item.content ?? []) if (part.type === 'output_text') return part.text;
  }
  throw new Error('Provider answer has no text output.');
}

export function openaiProvider(schema) {
  return {
    // Synchronous use, for the eval runner.
    async complete({ input, schema: s }) {
      const { key, model } = settings();
      const body = await call(BASE, key, { method: 'POST', body: JSON.stringify({ model, input, text: format(s ?? schema) }) });
      return JSON.parse(outputText(body));
    },
    // Background use, for the job runner.
    async create(input, idempotencyKey) {
      const { key, model } = settings();
      const body = await call(BASE, key, {
        method: 'POST',
        headers: { 'idempotency-key': idempotencyKey },
        body: JSON.stringify({ model, input, background: true, text: format(schema) }),
      });
      return body.id;
    },
    async get(responseId) {
      const { key } = settings();
      const body = await call(`${BASE}/${responseId}`, key);
      if (body.status === 'completed') return { status: 'done', output: JSON.parse(outputText(body)) };
      if (body.status === 'queued' || body.status === 'in_progress') return { status: 'pending' };
      return { status: 'failed' };
    },
    async cancel(responseId) {
      const { key } = settings();
      const body = await call(`${BASE}/${responseId}/cancel`, key, { method: 'POST' });
      return body.status === 'cancelled';
    },
  };
}
