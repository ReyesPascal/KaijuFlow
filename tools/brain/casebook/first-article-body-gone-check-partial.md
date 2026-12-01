---
id: first-article-body-gone-check-partial
title: A Scrambled RAR part first article whose body is gone (STAT still says present) passes the Play-time check when its first-article read stops short of that part
kind: check miss
step: play_check
whose: KaijuFlow
status: open
match:
  - rules: 2
    sign: "check miss | unscramble ok | Unscramble found a part's first article missing (missing-article): not uploaded"
confirm:
  - clue: check-passed-source
    answer: yes
  - clue: articles-missing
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

Nothing: the play moved on to the next Source after about 5 s in Unscramble and played (Flights); the check had marked FraMeSToR verified_stored.

## Signs

The fingerprint: `check miss | unscramble ok | Unscramble found a part's first article missing (missing-article): not uploaded`

- `logs/kaijuflow-test.log`, 2026-12-01T150334Z-drill-down: "Scrambled RAR set: first articles of 41/139 parts read (10865 ms)"
- `logs/kaijuflow-test.log`, 2026-12-01T150334Z-drill-down: "83c110c85b7a10dbe552390d02f8a068.19: Newshosting: 430 No Such Article"
- Clue articles-missing, 2026-12-01T150334Z-drill-down: "STAT of all 71173 articles of 140 files (par2 left out): 0 missing"

## Cause

Newshosting answers 430 to a BODY of the first article of part .19 while answering 223 to its STAT, so no STAT sweep sees it. The Play-time check (#403) reads every part first article to catch exactly this, but it stopped after 41 of 139 parts in 10865 ms (under its 15 s limit, so a read-error, likely on the 12-connection cap it shares with the other checks) and a partial read passes the Source by design. Unscramble then read all 139 and refused it. The dead article is Usenet; the miss is the check passing a partial read.

## How it was proved

The confirming test is a recipe of Clues: check-passed-source answers yes, articles-missing answers no, unscramble-read-error answers no. It passed on 2026-12-01T150334Z-drill-down (check). Probable, not proved: it was not repeated at will (no Drill-down or replay has played it again).
Written up from Case log `check-miss-unscramble-795cb126` (the notes repo, `diagnosis/cases/check-miss-unscramble-795cb126/`).

## Ruled out

- The 430 was a moment of Newshosting backends disagreeing (#403 asks twice for this reason): the article is whole, and a later BODY would read it.: refuted (Research 1: BODY of .19 first article on a new connection at 15:16:47Z, 12 minutes after Unscramble, answered 430 and 430 again; not a moment.; Case log `check-miss-unscramble-795cb126`, hypothesis 2).
- KaijuFlow asked for the wrong message-id as .19 first article (a new change since the last passing check, #403 reads first articles by articleKey), so the 430 says nothing about the post.: refuted (Research 1 asked the NZB own segment number 1 of .19 with no KaijuFlow code in between: 430, while segment 2 read (222); the id KaijuFlow asked is the one that is gone.; Case log `check-miss-unscramble-795cb126`, hypothesis 3).

## Fix

None yet.

## History

- 2026-12-01: written up from Case log `check-miss-unscramble-795cb126` (probable) by the diagnosing agent (#287).
