# Recognition core

A small, runnable reference of the two contracts that make the Nota Bene
recognition pipeline safe to show to a parent and safe to pay for.

It is not the production source. The production server is a Cloudflare Worker
with D1, R2, Queues and Durable Objects, and its prompt is private. This folder
restates the same rules in about 450 lines with no dependencies, so they can be
read and run in a minute.

```
node --test          # from the repository root, Node 20 or newer
```

## 1. Every card is proven by its source

The model is asked for cards, and for each card a list of references: the id of
a message and a quote copied from that message.

| File | What it does |
|---|---|
| [`src/chat.js`](src/chat.js) | Parses a WhatsApp export, gives each message an id, defines the text form used for comparison |
| [`src/prompt.js`](src/prompt.js) | A demonstration prompt that states the contract |
| [`src/schema.js`](src/schema.js) | The answer schema, sent to the provider and checked again on the server |
| [`src/validate.js`](src/validate.js) | The source check |
| [`src/pipeline.js`](src/pipeline.js) | Ask, check, ask once more with the rejection reason, stop |

Rules the code enforces:

- A reference must cite a message that exists, and its quote must be inside
  that message after normalization. Normalization removes only differences that
  do not change what was said: Unicode form, case, direction marks,
  typographic punctuation, whitespace.
- One failed reference rejects the whole answer. A partly verified answer is
  not shown.
- A rejected answer is asked again once, with the reason. Two model calls per
  recognition is the limit.

What the check does not do: it does not prove that the date or the title the
model wrote is the right reading of a real quote. The eval in
[`../evals`](../evals) keeps that limit visible as a number.

## 2. A model call is a durable job

The model runs at the provider in the background and can take minutes. The
worker that started it can stop at any line. [`src/job.js`](src/job.js) is the
state machine that makes this safe:

```mermaid
stateDiagram-v2
  state "FAILED, stuck at the provider" as STUCK
  [*] --> NEW: admit (once per request hash)
  NEW --> CREATE_INTENT: write intent
  CREATE_INTENT --> REMOTE: provider accepted, response id saved
  CREATE_INTENT --> FAILED: worker stopped in between (not sent again)
  REMOTE --> RAW_READY: provider finished
  REMOTE --> FAILED: provider failed
  REMOTE --> STUCK: no answer for too long
  RAW_READY --> COMPLETED: source check passed
  RAW_READY --> FAILED: source check failed
  STUCK --> NEW: cancel confirmed, one resend only
  STUCK --> FAILED: cancel not confirmed, or already resent
  COMPLETED --> [*]
  FAILED --> [*]
```

- **Idempotent admission.** The same request hash returns the same job.
- **Lease as a fencing token.** A queue consumer, a timer and a cron can all
  call `advance` for the same job. One takes the lease; a worker that lost its
  lease cannot write.
- **No double payment.** The intent to create a provider request is written
  before the call. If the worker stops before the response id is saved, the
  request is not sent again.
- **One recovery, after a confirmed cancel.** A job that hangs at the provider
  is cancelled first. Only a confirmed cancellation allows one resend, so two
  requests for one job are never alive together.
- **Final states stay final.**

Each rule has a test in [`test/job.test.mjs`](test/job.test.mjs) that drives the
failure: two workers at once, a lost lease, a crash between intent and saved
id, a provider that hangs twice, a cancel that is not confirmed.

## Provider adapter

[`src/providers/openai.js`](src/providers/openai.js) connects both contracts to
the OpenAI Responses API. The tests here do not call it: it needs an API key and
makes paid requests.
