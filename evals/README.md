# Evals

Two evaluations over one dataset of ten synthetic parent chats in Russian,
Hebrew and English ([`dataset/chats.mjs`](dataset/chats.mjs)). Each chat has
hand-written gold cards, and each gold card cites the message and the exact
words it comes from. One chat has nothing to act on and must produce no cards.

## 1. Source check, with seeded faults (offline)

```
npm run eval:gate
```

No model is called. The runner takes the gold answers and damages one
reference at a time in the ways a model damages them: an invented quote, a real
quote attached to another message, a changed number, a dropped word, text
joined from two messages, an unknown message id, an empty quote. It counts how
many damaged answers the check stops. It also applies harmless changes (case,
whitespace, direction marks, typographic punctuation, decomposed Unicode) and
counts how many correct answers are wrongly rejected.

Latest result, written by the runner to [`results/gate.md`](results/gate.md):

| | Built | Outcome |
|---|---|---|
| Damaged answers | 160 | 160 stopped (100%) |
| Correct answers, unchanged or harmlessly changed | 130 | 0 rejected |
| Real quote with a wrong date | 15 | 0 stopped |

The last row is the limit of the check, kept as a number on purpose: the check
proves that the words exist in the cited message, not that the date read from
them is right. That is what the second eval measures.

## 2. Model eval (paid, run on purpose)

```
OPENAI_API_KEY=... OPENAI_MODEL=... npm run eval:model
```

Runs the real pipeline on every chat and compares the cards that passed the
source check with the gold cards. It reports card recall and precision,
category and date agreement, how many answers were verified, and how many
model calls were spent against the limit of two per chat. The result is written
to `results/model.md`.

No model result is committed yet. The scoring and the runner are covered by
tests with a stand-in provider ([`test/evals.test.mjs`](test/evals.test.mjs));
the numbers will be added from a real run.

## Why synthetic chats

Real parent chats are private and are never used for tests or published. The
synthetic chats are short, so they measure whether the contract holds, not how
the model copes with a month of a busy group. Results on them are reported as
synthetic.
