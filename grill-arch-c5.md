# Grilling: candidate 5, every showing hunts with the Hunt (2026-12-02)

Source: the architecture review of 2026-12-02 (`~/kaijuflow-notes/arch-review-2026-12-02/report.md`, card `r-c5` in `fragment-review.html`, page https://claude.ai/artifact/QAeqJroPvVKvtFHy7Tx5YD; the card says "Walk" and "Play entry", the old words). Read against spec #370 (Connection split) and the review's smaller finding that #372's readers miss Unscramble's (`src/backends/sourceNzb.ts:89`).

Order agreed with the owner: candidate 2 (one module decides what the list keeps, now #449) is the foundation; the builds come after #369's full check and merge.

## Started over on the new glossary (twice)

Branch `grill-arch-c5`, off `title-lookup-369` (b4d4e56). Round 1 was first asked in the old words and got no answers. The owner: "start this over new glossary", then "walk is changed". Merged in: `title-lookup-369` bfb8ec7 (#448, Backup indexer, ADR 0014; ce9f381), then `grill-arch-c14` (85ba111), which holds grill-arch-c23's new words (PR #453, open into title-lookup-369) with #448 rewritten in them. The words used here: **Hunt** (was Walk), **Pulse Hunt** (was the Play entry), **Showing** (was a play, the noun), **Health check** (was the Play-time check), **Showing context**, **Cinema Street** (was the Play route), **Player**, **Escape**. The code keeps the old names until #452 (`walk.ts`, `playEntry.ts`, `playTimeCheck.ts`). The **Connection split** entry is still only on `grill-connection-split` (42da4c2), not on this glossary; spec #370 is written in the old words.

## Already settled elsewhere, and binding here

- **Try it** (grill-arch-c23 answers 2 and 7, #391's comment): Try it stays, only as setup's check; it skips Sources KaijuFlow knows are dead and hunts down the list as Pulse Hunt does; Pulse Hunt's code serves it, nothing in showing or search calls Try it. #391 is blocked by #449.
- **A failed click** (grill-arch-c23 Q39, not yet a ticket): health ranking applies to Pulse Hunt and its Head start only; a clicked entry that fails hunts on in list order (Q39.8). A failed click plays Pulse Hunt's ready Source next when it is in the clicked entry's resolution band, else hunts on down the list (Q39.10). A click leaves the Head start running; when the clicked entry's video arrives the Head start stops its unfinished grabs and checks and keeps what it learned (the ready Source, the dead marks, the healthy verdicts so far), and a switch to another entry or a failed video uses them first (Q39.11, Q39.12). A healthy verdict lives only as long as the title's session (Q39.13).
- **GLOSSARY Hunt** already says a clicked entry that fails "hunts on down the list too (#255): one Source at a time from the entry, with the same grabs, the same skip of a refusing indexer and its own 30 grabs, kept across the self-redirects of its showing".

## Facts read (code at 85ba111; #448 changed no file under src/play, src/backends, src/health or src/setup)

- **Four ways down a list today.** (1) Pulse Hunt's Hunt: `src/play/walk.ts` (403 lines, pure, events in, decisions out), run by `playEntry.ts`; a few Sources at once (`candidateCount`, default 3, env only), sure Sources first then maybes. (2) A clicked entry's hunt-on: a loop in `handleStream` (`streamHandler.ts` ~737–923) that shares only `WalkLimits` (30 grabs, a refusing indexer skipped) with the Hunt. (3) A press of Pulse Hunt whose first video is gone: a loop over the session's vetted backups (`streamHandler.ts` 672–730), then a 302 to the click path at the first untried Source. (4) Try it (`src/setup/tryIt.ts`): the top Source only (#391).
- **A click hunts one Source at a time**, from the clicked entry to the end of the list, **then wraps to the top** and goes down to the entry above the click (`streamHandler.ts` 527–533). GLOSSARY Hunt says "from the entry" and nothing of the wrap. It goes in list order, not sure-first. It does not yet look at Pulse Hunt's ready Source or healthy verdicts (Q39.10, Q39.12 are unbuilt).
- **The first-Source switch (#192)** is the click's only: a clicked Source still preparing after 25 s gets the next one prepared beside it; whichever is ready first plays; when every later one fails, the click goes back to the first. Pulse Hunt's Hunt has no such rule ("only the Source being played is prepared").
- **30 grabs per showing?** The fall-through from a press of Pulse Hunt to the click path (3) starts a new hunt-on with its own `WalkLimits`, keyed by the Source it lands on: one showing can make 30 grabs in Pulse Hunt's Hunt and 30 more after.
- **Dead marks in two places**: the Hunt's `markDead` decisions (`playEntry.ts` 546–555) and the stream cache on any prepare that fails for the Source's own reason (`streamCache.ts` 150, `isSourceFailure`).
- **The click hunts on only when `isPlayEntryActive()`**, which is the Backend's capability; AltMount, the only Backend, has it, so the gate is dead.
- **Regeneration's rename (#443)** is on main (PR #447, `src/play/regeneration.ts`), not yet on `title-lookup-369`; it arrives with the next main merge, before any build of this.
- **Backup indexers (#448)** touch the list, not the hunts: a backup is asked before the list goes out when the others found no sure Source, so a hunt meets its Sources like any indexer's, and a backup that refuses a grab is skipped for the rest of a hunt like any indexer.
- **Connection split today.** One `ConnectionLimiter` (`src/health/nntpConnection.ts`) holds every Health check's connections and Unscramble's; its cap is `healthCheckConnectionCap()` = `maxTotalConnections` clamped to 1–100. AltMount gets the plan less that cap (`altmountSetup.ts:30`). Unscramble's number of parallel readers (`sourceNzb.ts:89`, the `FirstArticleReader` workers in `src/archive/unscramble.ts:417`) reads the raw `maxTotalConnections`, unclamped. Its connections still go through the one limiter, so nothing is oversubscribed; once #372 moves the checks' cap to the split, this line keeps reading the old field.
- **What the checks measure.** Every real-use check presses Pulse Hunt (GLOSSARY Top pick), so #379's peaks are Pulse Hunt's Hunt at 3 at once; no check clicks a list entry or runs Try it. How a click hunts does not change what #370's numbers come from, and the limiter caps the Health checks' connections whoever calls.

## Round 1 (asked again in the new words; answered 2026-12-02)

Owner, in one message: "Yes. 2. ... I don't know, man. Just keep it 2. I mean, yeah, 2 is yes. Yeah, 3 yes. Or yes, I guess. Yes. 6, yes, but I think we answered that somewhere else. I don't know. Yes". Read as yes to all seven.

1. **Scope** (owner: yes): every way down a list goes through the one Hunt: a clicked entry's hunt-on, a press of Pulse Hunt's backups and fall-through, and Try it.
2. **One showing, one hunt, one 30** (owner: "2 is yes"): a press of Pulse Hunt whose video is gone goes on down the list in the same hunt, with the grabs and refusing indexers it has left, not a fresh 30. It also keeps the checks' download budget true: rules.md budgets a title's downloads on one hunt's 30 grabs.
3. **A click hunts one Source at a time** (owner: yes), #255 as it stands.
4. **The wrap** (owner: yes): a click hunts from the entry to the end, then on from the top to the entry above it. Written into GLOSSARY Hunt.
5. **A failed click's first tries** (owner: yes): Pulse Hunt's ready Source in the clicked entry's resolution band (Q39.10), then the Sources the Head start found healthy in that band (Q39.12), then on down the list from the click. Written into GLOSSARY Hunt.
6. **The first-Source switch (#192)** (owner: yes, "I think we answered that somewhere else"): it was, on #192 itself (2026-11-20, "keep it", in `streamHandler.ts`'s comment); here it is placed as a Hunt rule for a click only. Written into GLOSSARY Hunt.
7. **Unscramble and #372** (owner: yes): comment posted on #372 (https://github.com/ReyesPascal/KaijuFlow/issues/372#issuecomment-7346955916).

GLOSSARY Hunt now says: one showing, one hunt (answer 2); a failed click's order, band first, then from the entry to the end and on from the top (4, 5); the 25 s switch and the way back to the first (6).

## Round 2

8. **Try it in the glossary**: a Hunt is a showing's, and Try it shows nothing. A new **Try it** entry says it hunts as Pulse Hunt does but hands nothing to the Backend, so it is no showing; Hunt stays a showing's. Recommended: yes.
9. **Try it's hunt is Pulse Hunt's**: a few at a time, sure first, the health ranking of Q39, the 30 grabs, the refusing-indexer skip; it passes on the first healthy Source and stops there. Recommended: yes.
10. **Try it writes no dead marks**: it skips Sources already marked dead but marks none, because a half-set-up provider can make good Sources look missing. Recommended: yes.
11. **Order**: #449, then #391 (Try it, the Hunt's first new caller), then #452 (the rename), then candidate 5 (the click and Pulse Hunt's fall-through), then Q39's click rules as Hunt rules. Recommended: yes.
12. **An Escape ends a click's hunt** as another title's list ends Pulse Hunt's: its unfinished grabs and checks stop, and a prepare already under way finishes (ready next time). Recommended: yes.

### Round 2, the owner's answers (2026-12-02)

Owner: "For number 8, I think try is supposed to be deleted somewhere. It just hasn't happened yet, I guess. 9, like I said about try it, I think it's deleted, or is going to be, and scheduled to be somewhere in these repo. 10, refer to my other answers. ... Well, I think I answered this somewhere else."

Looked up: no ticket, note, grilling file or commit deletes Try it. The record says the opposite: grill-arch-c23 answer 7, "Try it stays, and only as setup's check" (owner: "if you say so. But that's the only thing it should be doing. It shouldn't be anywhere else in our code or playing system"); #391 is open and blocked by #449, whose red tests include Try it. Q8–Q10 wait on a new question 13 (keep or delete Try it).
For 11: only part is settled elsewhere: #369 → #449 first (c23 answer 6; c14 answer 1: #369 → #449 → candidate 4 → candidate 1 → #428 → #427). Where #452 and candidate 5 go is not. Asked again narrower as 14.
For 12: nothing settles it; GLOSSARY Escape says only that an Escape neither started nor failed and no check counts it. Asked again as 15.

## Round 3

13. **Try it: keep or delete?** The record (c23 answer 7) keeps it as setup's check. Recommended: keep it, as recorded; if deleted, its own ticket deletes the code, setup's step and #391, and #449 loses a caller.
14. **Where candidate 5 goes**: after #449 (settled) and after #452 (the rename), then Q39's click rules as Hunt rules. Recommended: yes.
15. **An Escape ends a click's hunt**: unfinished grabs and checks stop; a prepare under way finishes. Recommended: yes.

### Round 3, the owner's answers (2026-12-02)

Owner: "Fine, key number 13, keep it Genius. Yes."

13. **Try it stays** (owner: "keep it"), as c23 answer 7 recorded: setup's check only.
14. **Order** (owner: yes): after #369's merge, #449, then #391, then #452 (the rename), then candidate 5, then Q39's click rules as Hunt rules. The search chain (#449 → candidate 4 → candidate 1 → #428 → #427) is unchanged.
15. **An Escape ends a click's hunt** (owner: yes): unfinished grabs and checks stop; a prepare under way finishes. Written into GLOSSARY Hunt.

Back from round 2, now that Try it stays: Q9 (Try it hunts as Pulse Hunt does) is settled already by #391 ("Play's own rules and limits, no new number") and c23 answer 7; not asked again. Q10 is read from answer 7 ("It shouldn't be anywhere else in our code or playing system"), put as 16 for a yes. Q8 put again as 17.

## Round 4

16. **Try it writes no dead marks** (read from c23 answer 7): it skips Sources Source memory holds dead but writes nothing there. Recommended: yes.
17. **A GLOSSARY entry for Try it**: setup's check that KaijuFlow works; it hunts down a well-known title's list as Pulse Hunt does and hands nothing to the Backend, so it is no showing. Recommended: yes.
18. **A Source left preparing keeps its dead mark**: one the 25 s switch left preparing, or one still preparing at an Escape, that then fails for its own reason is marked dead (ADR 0004) though its hunt has moved on or ended. Recommended: yes.
19. **"Play" in #370 and #373 is not a Showing**: they say "while a play runs", "until the play ends", "room for two plays", and the UI line "Applies when the current play ends", meaning a video being watched; a Showing ends when its video arrives. Plain words instead: "while a video plays", "two videos at once", "one video's minimum", and the UI line "Applies when no video is playing"; a comment on #370 and #373. Recommended: yes.
20. **One ticket for candidate 5**, no spec: "A failed click and Pulse Hunt's fall-through hunt with the Hunt", blocked by #391 and #452, red tests in the play-time world (one showing makes at most 30 grabs through Pulse Hunt's fall-through; a click wraps; an Escape stops grabs; the 25 s switch and the way back; a dead mark through each). Q39's click rules stay in Q39's own ticket, after it. No ADR. Recommended: yes.

### Round 4, the owner's answer to 16 (2026-12-02)

Owner: "16, try it. It should do health check and make sure that whatever is picked plays 100% or says it plays and is factual. Even if it, I mean, we want it to be fast, but I guess it could do a pulse hunt, right? But since it's try it, it wouldn't have to necessarily restrict itself to a particular resolution, because that's not set up yet, I don't think. So, yeah. try it to fail, you know, when they have everything set up correctly. That would be really, really bad. So do you think try it should actually say that it works, or do you think it should just show that the search works? What do you think?"

Facts for the answer: Try it today checks the top Source and says "The top one checked healthy, so KaijuFlow can play it" (`tryIt.ts`), a claim it has not proved: setup never tests AltMount (`setupState.ts`, routes/setup.ts: Try it opens once the provider, the TMDB key and an indexer passed), and a Source can pass its Health check and still be refused by the Backend (GLOSSARY Check miss). Pulse Hunt's hunt is not held to a resolution band; the band is only a failed click's (Q39.10). Try it's list is the list a Player gets (#449), with the viewer's filters at their defaults during setup.

Put as 21 (replaces 16 and 17 until answered); 18–20 still open.

21. **Try it is a showing with no Player**: Pulse Hunt's hunt down The Matrix's list, the first healthy Source handed to AltMount, and Try it waits for the video's first bytes, hunting on if AltMount refuses, as Pulse Hunt does. It says what it proved: "KaijuFlow played The Matrix (1999): video in 14 s, from the 3rd Source (2 were taken down)". It fails only when Pulse Hunt would. Its dead and ready marks are written as any showing's (16 then is no). #391 is rewritten so; GLOSSARY Try it says it. Recommended: yes. The other choice: search and Health check only, saying "found 172 Sources; one passed its health check on your provider", with AltMount untested.

19. **"Play" in #370 and #373** (owner: "They switch play to plain video words, and video is playing. I'm pretty sure the glossary's gotten rid of that stuff."): the glossary did drop "a play" as a noun (GLOSSARY Showing, _Avoid_ "play (the noun)"), but #370 and its tickets #371–#376 were written before and still use it, mostly for a video being watched. Comments posted with the word map: #370 (https://github.com/ReyesPascal/KaijuFlow/issues/370#issuecomment-7347169994: "while a video is playing", "two videos at once", "one video's minimum", "per showing" where a press-to-video time is meant, Health check) and #373 (https://github.com/ReyesPascal/KaijuFlow/issues/373#issuecomment-7347170472: the page line "Applies when no video is playing").

Still open: 18, 20, 21.

### Round 4, the rest answered (2026-12-02)

Owner: "to all. to all. Yes! all."

21. **Try it is a showing with no Player** (owner: yes): Pulse Hunt's hunt down The Matrix's list, the first healthy Source handed to AltMount, the video's first bytes waited for, hunting on when AltMount refuses; it says only what it proved and fails only when Pulse Hunt would. #391 to be rewritten so. GLOSSARY **Try it** added.
16. Therefore **no**: Try it's dead and ready marks are kept as any showing's (the provider has passed its test before Try it opens).
17. Answered by 21: the GLOSSARY Try it entry says it is a showing with no Player, setup's only.
18. **A Source left preparing keeps its dead mark** (owner: yes): one the 25 s switch left, or one preparing at an Escape, that then fails for its own reason is marked dead (ADR 0004).
20. **One ticket for candidate 5** (owner: yes): "A failed click and Pulse Hunt's fall-through hunt with the Hunt", no spec, blocked by #391 and #452; red tests in the play-time world; Q39's click rules in Q39's own ticket after it; no ADR.

## Round 5 (what 21 opens)

22. **How long Try it waits**: a showing has no time limit of KaijuFlow's. Try it uses the one number there is, the Slow showing's 60 s: past it the page says it is still waiting for the video, and a video that then arrives passes, named slow. No new number. Recommended: yes.
23. **Try it's showing is seen as any other**: the Status page shows it, Search memory learns from it, and its step lines are a showing's, marked as Try it's. Recommended: yes.

### Round 5, answered (2026-12-02)

Owner: "22, yes, but we should pick something that we know will always say that it's gonna work, right? Or at least 99% sure, and not something disturbing, either. 23, yes."

22. **How long Try it waits** (owner: yes): the Slow showing's 60 s; past it the page says it is still waiting; a video that then arrives passes, named slow. No new number.
23. **Try it's showing is seen as any other** (owner: yes): Status page, Search memory, step lines marked as Try it's.

Facts for the title (read from the 75 check folders in `~/kaijuflow-notes/brain-runs`, the Health check step lines of films, the owner's provider and indexers only; a title checked in several runs or drill-downs counts each check):

| Film | Sources in its list | Health checks | Passed |
|---|---|---|---|
| The Matrix (1999), Try it's title today | not in any check | | top Source taken down on 2026-12-01 (#391) |
| The Super Mario Bros. Movie (2023) | 302 | 15 | 15 |
| Inside Out 2 (2024) | 323 | 3 | 3 |
| John Wick: Chapter 4 (2023) | 296 | 15 | 15 |
| Pan's Labyrinth (2006) | 148 | 58 | 26 |
| A Minecraft Movie (2025) | 171 | 14 | 1 |

Most popular films pass about half their checks or better. With Try it hunting up to 30 grabs, a list of hundreds of Sources passing half the time fails only when 30 in a row are dead, so what matters most is a list that is long on every indexer, and then a family title.

## Round 6

24. **Try it's title becomes The Super Mario Bros. Movie (2023)**: 302 Sources, every one of 15 Health checks passed, family-friendly; The Matrix (1999) is R-rated and its top Source was the one taken down. Recommended: yes; written into #391.

24. **Try it's title is The Super Mario Bros. Movie (2023)** (owner: "C4, yes", read as 24): written into GLOSSARY Try it; to go into #391.

The frontier is empty. Waiting for the owner's confirmation of a shared understanding before any of the work below.

## The work, once confirmed

1. **File the candidate 5 ticket** (no spec; ready-for-agent; blocked by #391 and #452): "A failed click and Pulse Hunt's fall-through hunt with the Hunt". Body: answers 1–6, 15, 18 and 20; red tests in the play-time world, at the stream list and a press, never at the Hunt's inside: (a) a showing of Pulse Hunt whose video is gone makes at most 30 grabs in all (60 today); (b) a failed click hunts one Source at a time from the entry to the end, then from the top to the entry above it; (c) an Escape stops a click's grabs and checks, and a prepare under way finishes ready; (d) the 25 s switch and the way back to the first Source; (e) a Source that fails for its own reason after its hunt moved on is marked dead. Q39's click rules (Q39.10, Q39.12) come after it, in Q39's own ticket, as Hunt rules.
2. **Rewrite #391** (still blocked by #449): Try it is a showing with no Player of The Super Mario Bros. Movie (2023); Pulse Hunt's hunt; the first healthy Source handed to AltMount and its video's first bytes waited for, hunting on when AltMount refuses; it says only what it proved and fails only when Pulse Hunt would; 60 s, then "still waiting", a late video passes named slow; seen by the Status page and Search memory, step lines marked as Try it's; its dead and ready marks kept as any showing's. Red tests: the top Source fails its check and the second plays (Try it names it, one skipped); AltMount refuses the first healthy one and the next plays; every Source failing fails with Pulse Hunt's words; past 60 s the page says it is still waiting.
3. **A PR** of this branch into `title-lookup-369`, as #453 and #456 were: GLOSSARY Hunt and Try it, and this file.

## Done (2026-12-02, owner: "yes")

1. **#459** filed: "A failed click and Pulse Hunt's fall-through hunt with the Hunt" (ready-for-agent; blocked by #391 and #452), answers 1–6, 15, 18 and 20 with their red tests.
2. **#391** rewritten: "Try it is a showing with no Player: Pulse Hunt's hunt, a real video from AltMount" (still blocked by #449), answers 13, 16 and 21–24 with their red tests. Its old acceptance line "Try it still plays, prepares and hands nothing to AltMount" is replaced by answer 21.
3. A PR of this branch into `title-lookup-369`: GLOSSARY Hunt and Try it, and this file.
