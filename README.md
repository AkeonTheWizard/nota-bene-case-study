# Nota Bene — case study

> An AI app that turns chaotic WhatsApp parent chats into clear, actionable cards.
> Designed, built and shipped by one person with a team of AI coding agents.

[Google Play](https://play.google.com/store/apps/details?id=com.notabene.app) · Android live · iPhone in progress · product source is private, reference code and evals are in this repository

<p align="center">
  <img src="screens/1-cards.png" width="250" alt="Cards for a child: schedule and homework">
  <img src="screens/2-search.png" width="250" alt="Search across cards">
  <img src="screens/3-children.png" width="250" alt="Child profiles">
</p>

---

## Code in this repository

The product source is private. This repository holds a runnable reference of its core ideas, with tests and evals:

| Folder | What is inside |
|---|---|
| [`recognition-core/`](recognition-core) | The source check that every model answer must pass, and the durable job that makes a slow, failing model call safe to retry and safe to pay for |
| [`evals/`](evals) | Ten synthetic chats in Russian, Hebrew and English with gold answers; a seeded-fault eval of the source check; a model eval runner |
| [`agents/CONSTITUTION.md`](agents/CONSTITUTION.md) | The rules my AI coding agents work under |
| [`daily-brief/`](daily-brief) | A small standalone tool that turns daily store, ads and product numbers into a brief with flags |

```
npm test             # 27 tests, Node 20 or newer, no dependencies
npm run eval:gate    # 160 damaged answers stopped, 0 of 130 correct answers rejected
```

The code here was written the way the product is: I set the contract and the acceptance checks, AI agents wrote the code and the tests under the rules in `agents/`. The production prompt is not published; the prompt in `recognition-core` is a short demonstration of the same contract.

## The problem

School and kindergarten WhatsApp groups produce hundreds of messages a week. The important parts —
a trip on Thursday, money to bring, a form to sign — get lost between greetings and stickers.
It is hardest for parents who are new to the country and do not read the local language fluently.

## The product

The parent exports a chat from WhatsApp and shares it with Nota Bene. A minute later they get cards:
**events, homework, things to bring, deadlines, important announcements** — each linked to the original message,
translated into their language. Photos and documents in the chat (schedules, forms, posters) are recognised too.

## Architecture

```mermaid
flowchart LR
  A[WhatsApp chat export] --> B[Android app<br/>Kotlin · Jetpack Compose]
  I[iPhone app<br/>in progress] -.-> S
  B --> S[Shared core<br/>Kotlin Multiplatform]
  S -->|signed requests| W[Cloudflare Workers]
  W --> Q[Queues + Durable Objects<br/>job scheduling]
  W --> D[(D1<br/>jobs · cache · billing)]
  W --> R[(R2<br/>job inputs)]
  Q --> L[LLM provider<br/>background jobs]
  L --> V[Validation<br/>every fact checked against its source message]
  V --> C[Cards on the phone]
```

## Engineering decisions

| Challenge | Decision |
|---|---|
| Chats are large, phones are not | Chats are split into batches; media is prepared on the device within a memory budget, so imports survive low-memory kills and app restarts. |
| LLM calls can hang or fail | Every recognition is a durable, idempotent server job. A job stuck at the provider is detected, cancelled and resent once, without paying twice and without the user seeing an error. |
| Models sometimes invent things | Every extracted fact must quote its source message; answers that fail the check are retried once and never shown unverified. |
| Many parents share the same chat | A shared, chat-scoped cache reuses analysis across users, so the same messages are not paid for twice. |
| Privacy | The server stores no user identifiers. Usage is counted only as anonymous daily totals. |
| Cost control | Per-job model call limits, single-flight processing, spend tracking per environment. |
| Safe releases | Every server change goes to an experimental environment first; every release has a paired app + server recovery point. |

## How it was built

- **One person, product to production.** Product, UX/UI, architecture and release decisions are mine.
- **AI agents as the engineering team**, working under a written constitution: evidence-first debugging, every finding labelled as proven / supported / unknown, no change without a test that fails before and passes after.
- **Pace:** 20+ app builds shipped in three weeks of November 2026; 1,700+ unit tests in the Android and shared code.
- **Stack:** Kotlin, Jetpack Compose, Kotlin Multiplatform, Google Play Billing, JavaScript on Cloudflare Workers, D1, R2, Queues, Durable Objects, OpenAI API.

## Results so far

Early stage, marketing just started:

- installs grew **3.3×** month over month after the first ad campaign;
- store listing conversion **31%**;
- **97%** of recognition jobs completed successfully in the latest week (94% over the month), after the automatic recovery work.

## What's next

- iPhone version on the shared Kotlin Multiplatform core
- Faster first import: newest messages first, the rest in the background
- Other messengers and other kinds of group chats

---

*Vitaly Basenok · Haifa, Israel · [profile](https://github.com/AkeonTheWizard)*
