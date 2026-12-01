---
id: unscramble-read-cause-unknown
title: Why Unscramble's first-article reads fail is not known.
kind: fallback
step: unscramble
whose: unknown
status: open
match:
  - rules: 1
    sign: "check miss | import_wait not ok | *all files failed validation*"
  - rules: 1
    sign: "fallback | import_wait not ok | *all files failed validation*"
confirm:
  - clue: unscramble-read-error
    answer: yes
  - clue: provider-read-failed
    answer: yes
fix: none yet
seen:
  - check: 2026-11-21T050927Z-baseline-218-wifi
    title: The Witcher S01E01
    date: 2026-11-21
  - check: 2026-11-23T183239Z-baseline-218
    title: The Witcher S01E01
    date: 2026-11-23
  - check: 2026-11-23T190950Z-grouped-219
    title: The Witcher S01E01
    date: 2026-11-23
---

## What the viewer saw

The fallbacks of [unscramble-read-error](unscramble-read-error.md): this entry is the open part of that cause.

## Signs

KaijuFlow's `unscramble` step ends `read-error`. Before #403 the line gave no NNTP error; since #403, with the dev switch on, its `why` names the part, the provider and the answer or the error (`<hash>.57: Newshosting: getaddrinfo EAI_AGAIN <host>`). Seen in #218's stopped try, #218's re-run and #219, none in #250.

## Cause

Not known. Suspected: connection trouble on Newshosting while the same Walk's checks read.

## How it was proved

Not proved. The chain after the read-error is proved ([unscramble-read-error](unscramble-read-error.md)); the read-error itself is not. The confirming test it will need: the `unscramble` step ended `read-error`, and the news server's answer to the failed read was an error. That second Clue needs the NNTP error of the failed read, which KaijuFlow records since #403 (`why` on the `unscramble` step line, the fact #404 asked for): the Clue `provider-read-failed` is still to be built.

## Ruled out

KaijuFlow going over its own connection cap (#245's first test).

## Fix

None yet. [unscramble-read-error](unscramble-read-error.md)'s fix (#245) keeps such a Source from being uploaded, but not the read from failing. #403 does not fix the reads either: it records how each one failed, and it moves a Scrambled RAR set's first-article reads into the Play-time check (kept for Unscramble), so the prepare reads only what the check could not.

## History

- 2026-11-24: converted from the casebook sweep (draft D1).
- 2026-11-24: a `check miss` sign added (#283): the Source passed its Play-time check before AltMount refused it, so Diagnosis fingerprints the failure as a check miss when the play still ended in video (a fallback that hides a check miss, README "Not signs").
- 2026-12-01: #403 records the failed read (`why` on the `unscramble` step line, dev switch on) and moves the first-article reads into the Play-time check. Pan's Labyrinth's 4K4U set (check `2026-12-01T133841Z-before-381-pans-labyrinth`, Case log `check-miss-unscramble-4195e7e9`) ended `read-error` twice although all 133 of its first articles read intact 13 minutes later: not a missing article. The cause stays open.
