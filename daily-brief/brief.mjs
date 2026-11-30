// A daily growth brief for a small app. It reads two snapshots (today and the
// day before) of three sources: the app store, the ad account and the app's
// own anonymous counters. It prints what changed and what needs attention.
//
// One rule shapes the code: a number is printed only if it was in the input.
// A missing value is reported as "no data", never estimated.
//
//   node daily-brief/brief.mjs daily-brief/sample

import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const money = (v) => (v === null ? 'no data' : `${v.toFixed(2)} ₪`);
const ratio = (a, b) => (a === null || b === null || b === 0 ? null : a / b);
const pct = (v) => (v === null ? 'no data' : `${(100 * v).toFixed(1)}%`);
const delta = (now, before) => {
  if (now === null) return 'no data';
  if (before === null) return `${now} (no previous value)`;
  const d = now - before;
  return `${now} (${d > 0 ? '+' : ''}${d} vs previous day)`;
};

export function buildBrief(today, previous = {}) {
  const store = today.store ?? {}, prevStore = previous.store ?? {};
  const product = today.product ?? {};
  const ads = Array.isArray(today.ads) ? today.ads : [];

  const installs = num(store.installs);
  const spend = ads.reduce((s, a) => s + (num(a.spend) ?? 0), 0);
  const paid = ads.reduce((s, a) => s + (num(a.installs) ?? 0), 0);
  const accountCpi = ratio(spend, paid);
  const activation = ratio(num(product.firstImports), num(product.firstOpens));

  const flags = [];
  for (const ad of ads) {
    const adSpend = num(ad.spend) ?? 0, adInstalls = num(ad.installs) ?? 0;
    if (accountCpi !== null && adInstalls === 0 && adSpend >= 2 * accountCpi) {
      flags.push(`"${ad.name}" spent ${money(adSpend)} with no installs.`);
    } else if (accountCpi !== null && adInstalls > 0 && adSpend / adInstalls >= 2 * accountCpi) {
      flags.push(`"${ad.name}" costs ${money(adSpend / adInstalls)} per install, at least twice the account average.`);
    }
  }
  const devices = num(store.installedDevices), prevDevices = num(prevStore.installedDevices);
  if (devices !== null && prevDevices !== null && devices < prevDevices) {
    flags.push(`Installed devices fell by ${prevDevices - devices}: removals outnumbered new installs.`);
  }
  if (activation !== null && activation < 0.25) {
    flags.push(`Only ${pct(activation)} of first opens reached a first import.`);
  }
  if (installs !== null && paid > installs) {
    flags.push('The ad account reports more installs than the store. Check the attribution window.');
  }

  const lines = [
    `# Daily brief, ${today.date ?? 'date unknown'}`,
    '',
    '## Store',
    `- Installs: ${delta(installs, num(prevStore.installs))}`,
    `- Installed devices: ${delta(devices, prevDevices)}`,
    '',
    '## Ads',
    `- Spend: ${ads.length ? money(spend) : 'no data'}`,
    `- Installs attributed to ads: ${ads.length ? paid : 'no data'}`,
    `- Cost per install: ${money(accountCpi)}`,
    `- Share of store installs: ${pct(ads.length ? ratio(paid, installs) : null)}`,
    ...ads.map((a) => {
      const n = num(a.installs), each = ratio(num(a.spend), n);
      const result = n === null ? 'installs: no data' : n === 0 ? 'no installs' : `installs: ${n}, ${money(each)} each`;
      return `  - ${a.name}: ${money(num(a.spend))}, ${result}`;
    }),
    '',
    '## Product',
    `- First opens: ${num(product.firstOpens) ?? 'no data'}`,
    `- First imports: ${num(product.firstImports) ?? 'no data'}`,
    `- Activation: ${pct(activation)}`,
    '',
    '## Needs attention',
    ...(flags.length ? flags.map((f) => `- ${f}`) : ['- Nothing flagged.']),
    '',
  ];
  return { text: lines.join('\n'), flags, accountCpi, activation };
}

const load = async (path) => JSON.parse(await readFile(path, 'utf8'));

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const dir = process.argv[2];
  if (!dir) {
    process.stderr.write('Usage: node daily-brief/brief.mjs <folder with today.json and previous.json>\n');
    process.exitCode = 2;
  } else {
    const today = await load(join(dir, 'today.json'));
    const previous = await load(join(dir, 'previous.json')).catch(() => ({}));
    process.stdout.write(buildBrief(today, previous).text);
  }
}
