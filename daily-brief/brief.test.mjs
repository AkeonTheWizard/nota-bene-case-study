import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

import { buildBrief } from './brief.mjs';

const sample = async (name) => JSON.parse(await readFile(new URL(`./sample/${name}.json`, import.meta.url), 'utf8'));

test('the sample brief reports deltas, cost per install and the three flags', async () => {
  const { text, flags, accountCpi } = buildBrief(await sample('today'), await sample('previous'));
  assert.equal(accountCpi.toFixed(2), '28.86');                 // 202.00 / 7
  assert.match(text, /Installs: 41 \(\+6 vs previous day\)/);
  assert.match(text, /Installed devices: 512 \(-5 vs previous day\)/);
  assert.match(text, /Share of store installs: 17\.1%/);
  assert.match(text, /Activation: 20\.0%/);
  assert.equal(flags.length, 3);
  assert.match(flags[0], /"Static B" costs 58\.10 ₪ per install/);
  assert.match(flags[1], /Installed devices fell by 5/);
  assert.match(flags[2], /Only 20\.0% of first opens/);
});

test('an ad that spends less than twice the average without installs is not flagged yet', async () => {
  const { flags } = buildBrief(await sample('today'), await sample('previous'));
  assert.ok(!flags.some((f) => f.includes('Static C')));       // 47.50 < 2 × 28.86
});

test('missing sources are reported as no data and nothing is estimated', () => {
  const { text, flags } = buildBrief({ date: '2026-01-15', store: { installs: 12 } });
  assert.match(text, /Installs: 12 \(no previous value\)/);
  assert.match(text, /Installed devices: no data/);
  assert.match(text, /Spend: no data/);
  assert.match(text, /Cost per install: no data/);
  assert.match(text, /Activation: no data/);
  assert.deepEqual(flags, []);
});

test('more paid installs than store installs is called out instead of shown as a share above 100%', () => {
  const { flags } = buildBrief({ store: { installs: 3 }, ads: [{ name: 'A', spend: 50, installs: 5 }] });
  assert.ok(flags.some((f) => f.includes('attribution window')));
});
