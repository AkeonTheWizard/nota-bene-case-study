// node evals/run.mjs --gate     offline, no model, writes evals/results/gate.md
// node evals/run.mjs --model    paid model calls, writes evals/results/model.md

import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

import { CHATS } from './dataset/chats.mjs';
import { runGate, gateReport } from './gate.mjs';
import { runModel, modelReport } from './model.mjs';

const out = (name) => fileURLToPath(new URL(`./results/${name}`, import.meta.url));
await mkdir(fileURLToPath(new URL('./results/', import.meta.url)), { recursive: true });

const mode = process.argv[2];
if (mode === '--gate') {
  const report = gateReport(runGate(CHATS));
  await writeFile(out('gate.md'), report);
  process.stdout.write(report);
} else if (mode === '--model') {
  const { openaiProvider } = await import('../recognition-core/src/providers/openai.js');
  const report = modelReport(await runModel(CHATS, openaiProvider()), process.env.OPENAI_MODEL);
  await writeFile(out('model.md'), report);
  process.stdout.write(report);
} else {
  process.stderr.write('Usage: node evals/run.mjs --gate | --model\n');
  process.exitCode = 2;
}
