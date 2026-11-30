# Daily brief

A small standalone tool: one command turns two daily snapshots of an app's
numbers into a short brief that says what changed and what needs attention.

```
npm run brief
```

Input is two JSON files, `today.json` and `previous.json`, each with three
optional sources: the app store, the ad account and the app's own anonymous
counters. The files in [`sample/`](sample) are invented numbers.

What it flags:

- an ad that costs at least twice the account average per install;
- an ad that has spent at least twice the average cost of an install and
  brought none;
- installed devices going down;
- fewer than a quarter of first opens reaching a first import;
- the ad account reporting more installs than the store.

One rule shapes the code: a number is printed only if it was in the input. A
missing value is shown as "no data" and is never estimated. The tests in
[`brief.test.mjs`](brief.test.mjs) cover that rule along with the arithmetic.
