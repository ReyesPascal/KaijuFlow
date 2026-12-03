---
id: posted-under-native-name
title: A title is posted under its native-script name, which KaijuFlow never asks by
kind: nothing to play
step: search
whose: KaijuFlow
status: open
match:
  - rules: 2
    sign: "nothing to play | * | *"
confirm:
  - clue: posted-under-native-name
    answer: yes
fix: "none yet: the owner decides (#477); a proved occurrence files a ready-for-human ticket, Reconsider Latin-only"
seen:
---

## What the viewer saw

A foreign show or an anime with nothing to play: the list held no Source, though the title is on the indexers. (A play that had only failing Sources is the same cause's other face; the live search Clues run only after a play with nothing to play, so it is not looked up yet.)

## Signs

A play with nothing to play whose title the title lookup knows a native-script name for: KaijuFlow's `search` step line names it among the title's other names, from `native`, only proof (`"other_names": [{"name": "주간 합창", "from": "native", "ask": "proof"}]`), and no query of the play's stand-in log asks by it. Matched by `nothing to play | * | *`, so Diagnosis tests it with its normal matching, beside the other nothing-to-play leads.

## Cause

Kaiju Search asks indexers by names in Latin letters only, never by a native-script name from any place (tools/brain/docs/rules.md, "Names are searched in Latin letters only"; the owner's decision of 2026-12-01, kept in the grilling of 2026-12-02). A title whose releases are posted under its native name is then never found by name.

## How it was proved

Not seen yet. The confirming test is the live search Clue `posted-under-native-name`: right after the check it searches the indexers the play asked by each native name the lookup knew (composed, NFC), through the stand-in, and answers yes when a hit is the play's episode by Nigella's rules (the native name followed by its season and episode marker) that the play's own answers did not hold.

## Ruled out

- 2026-12-03, 2026-12-03T004318Z-quick-check, GG Bond S10E02 (evidence/04-gg-bond-s10e02): matched `nothing to play | * | *` (rules 2), but its confirming test said no: posted-under-native-name answered no (wanted yes). (Diagnosis, #283)

## Fix

None in KaijuFlow until the owner says yes: a proved occurrence files a `ready-for-human` ticket, "Reconsider Latin-only: <title> is posted under its native name", with the Clue's proof (the names searched and the indexers' answers). A native name is asked only after the owner says yes on it (rules.md).

## History

- 2026-12-02: written for #477, from the Latin-only grilling (`~/kaijuflow-notes/grill-latin-only.md`, Q3-Q4), in #369's fix-up 3.
