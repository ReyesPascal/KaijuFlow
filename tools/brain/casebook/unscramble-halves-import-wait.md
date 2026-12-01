---
id: unscramble-halves-import-wait
title: Unscramble uses half the 30 s prepare budget, so AltMount is given 15 s and the play stops waiting just before a successful import
kind: check miss
step: import_wait
whose: KaijuFlow
status: open
match:
  - rules: 2
    sign: check miss | import_wait not ok | AltMount did not finish preparing within <timing>
confirm:
  - clue: check-passed-source
    answer: yes
  - clue: altmount-refused-import
    answer: no
  - clue: unscramble-read-error
    answer: no
fix: none yet
seen:
  - check: 2026-12-01T150334Z-drill-down
    title: Pan's Labyrinth
    play: evidence/01-pan-s-labyrinth
    date: 2026-12-01
    rules: 2
---

## What the viewer saw

Nothing: the play moved on to the next Source after the 15 s wait and played (Flights); the check had marked 4K4U verified_stored.

## Signs

The fingerprint: `check miss | import_wait not ok | AltMount did not finish preparing within <timing>`

- `logs/kaijuflow-test.log`, 2026-12-01T150334Z-drill-down: "[prepare #3]   📤 Sending Source to AltMount (waits up to 15s)"
- `logs/altmount-kf-test.log`, 2026-12-01T150334Z-drill-down: "timeout_secs=15"
- Clue altmount-refused-import, 2026-12-01T150334Z-drill-down: "queue item 2: Successfully processed queue item"
- `logs/kaijuflow-test.log`, 2026-12-01T150334Z-drill-down: "first articles of 57/133 parts read (15000 ms)"
- `steps.jsonl`, 2026-12-01T150334Z-drill-down: ""reason": "AltMount did not finish preparing within 15s""

## Cause

The Play-time check read only 57 of 133 parts first articles before its 15 s limit, so prepare #3 Unscramble read the rest and took 15351 ms of the 30 s prepare budget. AltMount was then sent the NZB with timeout 15, its fast-fail STATs retried twice on context deadline exceeded, and it finished the import successfully about 15.3 s after queueing, 0.3 s after KaijuFlow got the 408 and failed the Source. The Source was playable: KaijuFlow cut it short.

## How it was proved

The confirming test is a recipe of Clues: check-passed-source answers yes, altmount-refused-import answers no, unscramble-read-error answers no. It passed on 2026-12-01T150334Z-drill-down (check). Probable, not proved: it was not repeated at will (no Drill-down or replay has played it again).
Written up from Case log `check-miss-import-wait-79779039` (the notes repo, `diagnosis/cases/check-miss-import-wait-79779039/`).

## Ruled out

- The Source is broken: a missing article (the live sweep found 1 in part .90) made AltMount stall or fail, and no budget would have saved it.: refuted (AltMount processed queue item 2 successfully: the missing article in .90 did not stop the import (it is read only at play time, and par2 can cover one).; Case log `check-miss-import-wait-79779039`, hypothesis 2).
- AltMount was slowed by Newshosting or the test machine (connections taken by the other checks: fast-fail STATs hit context deadline exceeded twice), so it would have overrun any short wait whatever KaijuFlow did.: refuted (AltMount finished about 15.3 s after queueing (15:04:38.229 to 15:04:53.530), well within the 30 s every other prepare got; the slow STATs made it slow, not unfinishable.; Case log `check-miss-import-wait-79779039`, hypothesis 3).

## Fix

None yet.

## History

- 2026-12-01: written up from Case log `check-miss-import-wait-79779039` (probable) by the diagnosing agent (#287).
