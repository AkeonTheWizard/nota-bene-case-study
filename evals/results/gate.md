# Source check: seeded-fault results

Dataset: 10 synthetic chats, 24 gold references. No model is called.

## Damaged answers that must be stopped

| Fault | Built | Stopped | Rate |
|---|---|---|---|
| INVENTED_QUOTE | 24 | 24 | 100.0% |
| QUOTE_FROM_OTHER_MESSAGE | 24 | 24 | 100.0% |
| ALTERED_NUMBER | 16 | 16 | 100.0% |
| DROPPED_WORD | 24 | 24 | 100.0% |
| SPLICED_FROM_TWO_MESSAGES | 24 | 24 | 100.0% |
| UNKNOWN_MESSAGE_ID | 24 | 24 | 100.0% |
| EMPTY_QUOTE | 24 | 24 | 100.0% |
| **Total** | **160** | **160** | **100.0%** |

## Correct answers that must pass

| Harmless change | Built | Wrongly rejected | Rate |
|---|---|---|---|
| GOLD_UNCHANGED | 10 | 0 | 0.0% |
| UPPERCASE | 24 | 0 | 0.0% |
| EXTRA_WHITESPACE | 24 | 0 | 0.0% |
| DIRECTION_MARKS | 24 | 0 | 0.0% |
| TYPOGRAPHIC_PUNCTUATION | 24 | 0 | 0.0% |
| DECOMPOSED_UNICODE | 24 | 0 | 0.0% |
| **Total** | **130** | **0** | **0.0%** |

## Known limit

| Fault | Built | Stopped | Rate |
|---|---|---|---|
| REAL_QUOTE_WRONG_DATE | 15 | 0 | 0.0% |

The check proves that a quote exists in the cited message. It does not prove that the
date or the title read from that quote is right. That part is measured by the model eval.
