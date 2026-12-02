# Grilling: one rule for what the list keeps, then KaijuFlow's own rules for Hollywood and the search record (2026-12-02)

Candidates 2 and 3 of the architecture review of 2026-12-02 (`~/kaijuflow-notes/arch-review-2026-12-02/index.html`, `notes.md`; page https://claude.ai/artifact/QAeqJroPvVKvtFHy7Tx5YD), against #427 (Hollywood) and #428 (recipes in dashes, the Cookbook). Read on `title-lookup-369` at b4d4e56 (#439 merged in).

Order agreed with the owner: candidate 2 is the foundation; candidate 3 is grilled after it; the builds come after #369's full check and merge.

## Where it starts

- What the list keeps is a fixed order: dedup and pre-filter, Search Flow's marks, dead marks, the viewer's filters and sort, then the Walk's candidates. `src/addon/index.ts` builds it in five places: the full list (`rawOf` + `processFromRaw`), the cache hit, the early list (`listed`, handed to Kaiju Search), the late Sources (`candidatesFromRaw`), and Try it (`findSources`, which skips the dead marks). Kaiju Search, when not handed `listed`, uses a rule of its own: Search Flow's marks alone (`searchOrchestrator.ts:159`).
- #428's dash rule ("the next dash only when the dashes before it found no sure Source the list keeps"), #391 (Try it walks like Play) and #427 (Hollywood "re-running Search Flow and the early list per recipe") each need the same answer.

## Answers

### Round 1: candidate 2, one rule for what the list keeps

(Asked 2026-12-02; Q1–Q4 asked again in plain words, Q7 added when the owner asked what Try it is for.)

1. **One copy of the sorting** (owner: yes, as reworded): the list, the list served again from the saved search, the early list, the late Sources and Try it all ask one module what the list keeps; Kaiju Search's own rougher check (Search Flow's marks alone, when no list rule is handed to it) goes.
2. **Try it skips Sources KaijuFlow knows are dead** (owner: yes), as Play does.
3. **The next dash opens when the list would keep no sure Source** (owner: "this seems pretty obvious... why would you want to stop if you don't have anything to play"): after dead marks and the viewer's filters, the same question as the early list. #448's backup indexers (owner's pick there: "the same test the list uses to go out early") ask the same module.
4. **A reused search runs the whole sorting** (my call, no change the owner sees; no objection): the cache keeps what Kaiju Search found and the title's facts, and a hit runs the one module.
5. **No new glossary word** (owner: "5 seems fine"): "a sure Source the list keeps" stays the plain phrase; no term for the module.
6. **Its own ticket, built first** (owner: "I can't think of a reason not"): a new ticket under spec #425, "One rule for what the list keeps", blocking #428 and #391 (and reaching #448's backup rule, which #448 builds first on today's `listed`), built first once #369 merges; red tests at the callers (Try it skips a Source the list hides as dead; the fresh list, the cache hit, the early list and the late Sources keep the same Sources for one title).
7. **Try it stays, and only as setup's check** (owner: "if you say so. But that's the only thing it should be doing. It shouldn't be anywhere else in our code or playing system"): Try it is the first-time setup's "is this working?" step (#328), fixed by #391 to walk like Play. Play's code serves Try it; nothing in play or search calls Try it (its one caller is setup's route, `server.ts:173`).

### Round 2: candidate 3, KaijuFlow's own rules for Hollywood and the search record

(Asked 2026-12-02.)

8. **The brain tools ask KaijuFlow, never copy it** (owner: "8 seems yes", then asked why the two cannot talk normally: round 3): when a tool needs what KaijuFlow would have done, it runs KaijuFlow's code or reads KaijuFlow's step lines. The record reads each request's way and dash and the title's soup from the step lines; a Hollywood score belongs to the KaijuFlow version it ran on, and rescoring is running it again. The check's right-title judge keeps its own copy (rules.md "What is a fail"), not changed here.
9. **A season search is its own way** (owner: yes): KaijuFlow asks a whole season by name ("One Piece S23") as the way `name:main:season`, its step lines name it, a recipe can move or cut it. Settles #436 on KaijuFlow's side. GLOSSARY **Way** updated.
10. **Hollywood runs KaijuFlow on the stored answers, not a full test copy** (owner: "sounds good for A", then asked why Hollywood can't just be KaijuFlow: round 3).


### Round 3: how the tools and KaijuFlow talk

(Asked 2026-12-02, after the owner asked why the two can't "talk normal" and why Hollywood can't just be KaijuFlow.)

11. **KaijuFlow writes things down; the tools stay Python** (owner: "yeah, it writes things down"): KaijuFlow's step lines carry each request's way and dash, the soup and each Source's Release; the tools read them. Only the check's judge keeps its own copy. The owner then asked how past check folders catch up and stay fast: round 4.
12. **Hollywood is part of KaijuFlow** (owner: "it makes sense for him to live in Kaiju Flow instead of just asking Kaiju Flow"): a development command in KaijuFlow's code, never in the release, running the real search, dashes and list rule on stored answers, with #429's close-miss rule. #427 is rewritten to say so. Replaces answer 10's choice.
13. **ADR 0015** (owner: yes): `docs/adr/0015-brain-tools-read-kaijuflow-never-copy-it.md` (0014 is #448's). The owner read it as "an agent should never write Python"; corrected in round 4: the rule is never to copy a KaijuFlow rule into the tools, Python tools stay.

### Round 4: past check folders

14. **Past folders are caught up by Hollywood** (owner: yes): Hollywood re-runs KaijuFlow on the 45 of 75 check folders that stored their indexers' answers (all 30 before/after titles of #369 among them); the other 30 keep their reports and are not used by Hollywood or the record; the record's guessing (`way_of`, `soup_of`) is deleted.
- **Asked: KaijuFlow rewritten in Python?** Not now (my answer, the owner did not pursue it): about 3–4 weeks (KaijuFlow is 23,900 lines, 54 % still upstream's untouched lines; 38 of 39 integration test files test it over HTTP and would stay), with #425 and #370 paused; answers 11–12 already end the copies, so a rewrite buys little. If ever, after #425, as its own spec.

### Round 5: the last questions, and the cooking words (2026-12-02, later)

15. **Old folders without the title** (owner: "I'll take your judgment for it. Let's make sure that the folders or wherever Hollywood keeps his memories … stored somewhere well in the code base and in a smart, sophisticated way … before we just start giving him material"): Hollywood looks the title up again (TMDB, TVDB, AniList; no indexer search); a search the old run never made counts as "not stored", never a win or a loss.
16. **Hollywood after #428** (owner: "you've sold me on it"): being part of KaijuFlow, it is built after #428's dashes and round 1's list rule (and after #369 merges). Order: list-rule ticket → #428 → #427 Hollywood and the record ticket → #429, #430.
17. **Then the tickets:** file "One rule for what the list keeps"; rewrite #427 (Hollywood a development command in KaijuFlow, catching up past folders, #429's close-miss rule, blocked by #428); add to #428 the season search as its own way and step lines naming each Source's Release and the soup (close #436 into it); file "The search record reads KaijuFlow's step lines" (deletes `way_of`, `soup_of` and the tools' Release rule); the spec's order, ADR 0015 and this file on #425; open a PR for this branch.
18. **Glazed is decided by the check's judge**, not KaijuFlow's rule: Hollywood lists the sure Sources each recipe brings in, and the judge (the Python copy kept on purpose) marks the wrong titles.
19. **"Player" is the glossary word:** an app that asks KaijuFlow for a title's list and plays its Streams (Stremio, or another app that speaks its addon protocol); "Stremio" only where Stremio's own behaviour is meant.

Side notes from the session (not decisions): a Casebook status for an entry whose code is gone (e.g. `several-sources-prepared`, Auto-queue deleted in #226) was offered as a ticket; the native-audio-with-English-subs default was offered for `docs/kaijuflow/ideas/` (subtitles are often not in the release name: needs the file's track list).

23. **Glazed becomes Wrong flavor** (owner: "Wrong flavor", after "salted" read like a ruined bake): a Source of the wrong title marked sure; it may play perfectly, it is just not what was asked for. Spelled as the owner wrote it.
17. **Tickets and the pull request** (owner: yes): as listed above.
18. **The check's judge decides wrong flavor, and is named Nigella** (owner: yes; after Nigella Lawson): Hollywood lists each recipe's sure Sources, Nigella marks the wrong titles. She grows only by proven cases added through review: the shared table of release names and the allowed words.
20. **Hollywood's scores** (owner: yes): in the private notes repo beside the check folders (the KaijuFlow repo is public), one scoreboard per dish, never overwritten (a rescore adds), each score naming the KaijuFlow version and Nigella's table version; the first thing #427 builds.
21. **Player becomes Platter** (owner: yes): the app a viewer watches in (Stremio, or another that speaks its addon protocol); "Stremio" only for Stremio's own behaviour.
22. **Soup becomes Dish** (owner: yes); **Dash becomes the salt word** (owner: "I don't like layer. Let's change it to salted"; Seasoning was turned down for colliding with a TV season): its exact form asked in the next question.
24. **Rename now** (owner: "why not"): GLOSSARY on this branch, spec #425 and its tickets with answer 17, a dated note on ADR 0012, a small ticket for the brain tools ("soup" in 4 files).
25. **Way becomes Ingredient** (owner: "ingredient for sure"): one way of asking the indexers for a title (an ID, or a name with its numbering, or a season search); a recipe is a dish's ingredients in steps.
22b. **Dash becomes Pinch** (owner: "a pinch for sure, 100%"): one step of a recipe, the ingredients asked together; pinch 1 always, each later pinch only when the pinches before it found no sure Source the list keeps.
22c. **Dish becomes Cake** (owner: "Instead of dish, I want to name it cake"; replaces answer 22's Dish): a kind of title one recipe is for (anime series, anime film, foreign series, foreign film, series, film, daily). A cake's **champion** is its recipe in the Cookbook; before its first Bake-off, the starting recipe.
22d. **Champion becomes Signature** (owner: "Instead of champion, I want signature, if that's available"; it is: no glossary word uses it, only archive code's file signatures): a cake's signature is its recipe in the Cookbook, the one the release asks by; a recipe that wins a Bake-off becomes the signature ("Championed" goes). In Bake Off the Signature round is the baker's own tried-and-tested recipe.
22e. **Signature becomes Showstopper** (owner: "I want showstopper instead of signature, my bad"; replaces 22d): a cake's showstopper is its recipe in the Cookbook, the one the release asks by; a recipe that wins a Bake-off becomes the showstopper. The owner named it for the recipe, not the cook: Star Baker is to be renamed for the same reason (next question).
28. **Star Baker becomes Showstopper; champion and Championed become Trophied** (owner: "I want to change Starbaker into Showstopper. Instead of showstopper, how about trophied?", then "go ahead"; replaces 22e): **Trophied** is said of a cake's recipe in the Cookbook, the one the release asks by; **Showstopper** is a recipe that beats the trophied one by finding more (at least 5 wins, no loss, no more searches or wrong flavors); **Money Maker** beats it by costing less; **Soggy Bottom** is neither. A Showstopper or Money Maker becomes trophied.
26. **Close miss becomes Lucky break** (owner: "I think calling the lucky break is a good idea"; replaces the proposed Missing ingredient): the recipe missed, and only the tasting menu saved the play.
30. **A lucky break counts a played maybe too** (owner restated it in his words): a tasting-menu title is a lucky break when the recipe alone would have found no sure Source, and either asking every ingredient found one, or the Source that played came only from ingredients outside the recipe, even if the recipe had other maybes. Why: a single title cannot tell a false alarm from a real miss, so the rule takes the cheaper mistake (a false alarm costs searches, a missed one costs plays). Same rule in the release (#429) and in Hollywood (#430).
31. **Tasting-menu titles are drawn at random, 1 in 20 per cake** (owner: "couldn't you introduce some type of randomness into it?"), not every 20th counted, so the sample cannot line up with a viewer's habits (a binge). The operating system's secure random source is enough; tests fix the draw so they repeat.
34. **One random slot per block of 20** (owner: yes; refines 31, after the owner asked for a chance that rises so a long gap cannot happen): each cake's titles are counted in blocks of 20, and exactly one title in each block, at a random place, is a tasting-menu title (the chance rises 1 in 20, 1 in 19 … to certain at the 20th if none came yet); each block starts again at 1 in 20. The longest gap is 38 titles; the cost stays 1 in 20.
35. **Auto-play is fixed: always on, "first file"** (owner: yes, "the app just does it natively. There's no configuration"): an old config's `autoPlay` is dropped at startup and the save route stops taking it, as #334 did for the other fixed values; a small ticket, red test first (an old config with auto-play off still gives the entries the binge tag). Found in the session: the setting had no page but was still read (`src/config/accessors.ts:142`).
38. **Skip becomes Seek in Fail and Full check** (owner: yes): a jump into the middle of the video is a seek; "skip" is kept for what happens inside a play (a Source that fails its check, an indexer that refuses).
- **Escape** (owner: "name it as an escape and put it in the glossary"): a play the viewer leaves before its video arrives; neither started nor failed; no check counts it. GLOSSARY entry added.
39. **Held for its own grilling** (owner: "I'm not answering this question … mark it for when I start a next session … and do the grill with docs for it"): ranking Sources by what predicts a healthy one (age, indexer, release group, grabs, an obfuscated name), measured from the check folders first. Queued in `~/kaijuflow-notes/NEXT_SESSION.md`.
40. **The noun Play becomes Showing** (owner: "showing"; Screening was turned down because it also means checking): one showing is one press, until its video arrives or it fails. With it: played/plays → shown/showings, Slow play → Slow showing, Next-episode play → Next-episode showing, Play context → Showing context, Nothing to play → Nothing to show. Kept: Play entry (the button, answer 42), Play route (it names the address `/play/`), code names until a rename ticket.
41. **Play-time check becomes Health check** (owner: yes): since #191 it is KaijuFlow's only health check, so "play-time" told it apart from nothing.
42. **The Play entry becomes Pulse Hunt** (owner: "Yeah, I like pulse hunt"): the top entry's name is "Pulse Hunt", its description "KaijuFlow plays the first Source with a pulse". It hunts down the list for a Source that passes its health check and shows it; how it goes down the list is still its Walk. Research: `~/kaijuflow-notes/research/kaiju-verb-for-play.md` (Beam was its pick; Unleash, Pulse and Hunt were weighed; the owner chose Pulse and Hunt together).
29. **Bake-off keeps its name** (owner: yes).
36. **The Health check's definition** (owner: "I agree"): the check of a Source picked to be tried (by the Head start, a press of Pulse Hunt, or a click on an entry) after the list has already gone out; a Source is shown only if it passes.
27. **The spot check is the Sampler** (owner: "Yeah, sampler"; Tasting menu "sounds like drinks", Cakewalk was turned down for meaning "easy" and holding "walk"): 1 title in 20 of each cake, one random slot per block of 20, asks every ingredient.
27b. **Sampler becomes Blind bake** (owner: "Change sampler to blind bake"; replaces 27): the title drawn at random, unannounced, that asks every ingredient.
33. **Lucky breaks in checks** (owner: "33 is fine. I get it"): on a blind-bake title whose shown Source came only from ingredients outside the recipe, the check health-checks down the recipe's own list as Pulse Hunt would (no import); something passes: no lucky break; nothing passes: a lucky break. Replaces 32's top-only check. In the release, no extra check: answer 30's rule.
43. **Platter goes back to Player** (owner: "Back to player"; replaces 21): with the noun now Showing and the button Pulse Hunt, "Player" no longer sits beside a "Play" a viewer sees. An app that asks KaijuFlow for a title's list and plays its Streams (Stremio, or another that speaks its addon protocol); "Stremio" only for Stremio's own behaviour.
44. **Play route becomes Cinema Street** (owner: "change play route to Cinema Street"): KaijuFlow's own address every list entry and Pulse Hunt point at; the address in the code stays `/play/`.
45. **Search Flow gets its own grilling, later** (owner: "not just a naming session, but a grilling with docs session to make sure that it's up to date with all of the new rules … don't do that until we have everything pushed and the judges and the baking"): `/mattpocock-skills:grill-with-docs` on Search Flow and its loose rule, strict rule and extra proof (names and whether they match the rules as built), after spec #425 (Hollywood, Nigella, the Bake-offs) is built and merged. Queued in the handoff note.
46. **Walk becomes Hunt** (owner: "I really don't like walk", then yes): Pulse Hunt's progress down the list, and a clicked entry's carrying on; "a hunt", "the hunt", "hunts on". The code (`walk.ts`) follows in the rename ticket.

**Confirmed done** (owner: "Yes", 2026-12-02): the glossary, ADR notes, tickets and the pull request go ahead.

## Handoff: the go-ahead work, done (2026-12-02)

**Done in the next session (2026-12-02):** GLOSSARY.md in the new words; ADR 0012's dated note and ADR 0015 in the new words; new tickets #449 (one rule for what the list keeps), #450 (the search record reads the step lines), #451 (auto-play fixed), #452 (the rename in code, tools, docs and the button); #427, #428, #429, #430 rewritten, #426, #431, #432 and spec #425 in the new words with the new order (blocked-by links: #369 → #449 → #428 → #427, #450 → #429, #430; #449 also blocks #391); #436 closed into #428. The plan below is kept as it was written.

The owner said "Yes" to all of it, then asked for a fresh session because this one's context was too big. GLOSSARY.md had only round 2's Way, round 4's Close miss, Escape and seek. Do it in this worktree (`~/code/KF-wt-grill-arch-c23`, branch `grill-arch-c23`), commit and push as you go.

**The final word map** (later answers replace earlier ones; read answers 21–46 above for the definitions):

| Old | New | Answer |
|---|---|---|
| Way | Ingredient | 25 |
| Soup | Cake | 22c |
| Dash | Pinch | 22b |
| Glazed | Wrong flavor | 23 |
| Champion, Championed | Trophied | 28 |
| Star Baker | Showstopper | 28 |
| Close miss | Lucky break (rule: 30, 33) | 26 |
| the full ask, 1 title in 20 | Blind bake (one random slot per block of 20: 34) | 27b |
| the check's judge | Nigella | 18 |
| Play (the noun only; the verb "plays" stays) | Showing; Slow play → Slow showing, Next-episode play → Next-episode showing, Play context → Showing context, Nothing to play → Nothing to show | 40 |
| Play entry ("KaijuFlow ▶ Play") | Pulse Hunt (description "KaijuFlow plays the first Source with a pulse") | 42 |
| Play-time check | Health check (definition: 36) | 41 |
| Play route | Cinema Street (the address stays `/play/`) | 44 |
| Walk | Hunt ("a hunt", "the hunt", "hunts on") | 46 |
| Platter | Player (Escape's entry says Platter: fix it) | 43 |
| skip in the video | seek (done) | 38 |

Kept: Recipe, Cookbook, Bake-off, Challenge, Cook, Hollywood, Money Maker, Soggy Bottom, Search Flow (its own grilling after #425, answer 45).

Counted in GLOSSARY.md before starting: way 23, walk 21, soup 12, champion(ed) 11, Play-time check 6, Play entry 5, dash 5, glazed 4, plus the noun "play" in many entries (sweep by hand: the verb stays). "way" is also plain English: rename only the term.

**Steps:**
1. GLOSSARY.md: rename and rewrite per the map; new entries Pulse Hunt, Hunt, Showing, Health check, Cinema Street, Ingredient, Cake, Pinch, Trophied, Showstopper, Wrong flavor, Lucky break, Blind bake, Nigella, Player; each old word on its entry's _Avoid_ line; Hollywood's entry per answer 12 and ADR 0015 (part of KaijuFlow, a development command).
2. ADR 0012 (cooking words): a dated note at the end listing the renames (ADRs keep their words). ADR 0015: its words updated (way, dash, soup, close miss, glazed → the new ones).
3. Tickets (`docs/agents/issue-tracker.md` for the gh calls; `/srule`-free, all new words):
   - File "One rule for what the list keeps" (round 1, answers 1–7) under spec #425, blocking #428, #391 and #427; red tests in answer 6.
   - Rewrite #427: Hollywood a dev command in KaijuFlow (12), its score store first (20), catches up the 45 folders (14, 15), Nigella marks wrong flavors (18), lucky-break rule (30, 33), blocked by #428 (16).
   - Add to #428: the season search as its own ingredient (9) and step lines naming each request's ingredient and pinch, the title's cake, each Source's Release (11); close #436 into it.
   - File "The search record reads KaijuFlow's step lines": deletes `way_of`, `soup_of` and the tools' Release rule (8, 11, 14).
   - Update #429 and #430: lucky break (26, 30), blind bake drawn as one random slot per block of 20 (31, 34), the check's recipe-list health check (33).
   - File the auto-play fix (35), red test first.
   - File the rename ticket for code, tools, docs and the button (Pulse Hunt is the change viewers see; `walk.ts`, `playTimeCheck.ts`, step-line names, "soup" in 4 brain-tool files).
   - Update spec #425's order (16: list-rule ticket → #428 → #427 and the record ticket → #429, #430), pointing to ADR 0015 and this file.
4. Open the pull request for this branch (`mattpocock-skills:pr` for the body), watch it with `tools/brain/prwatch.py`.

Queued separately in `~/kaijuflow-notes/NEXT_SESSION.md`: grilling Q39 (ranking Sources by health) next, and Q45 (Search Flow) after #425 merges.

## Grilling Q39: ranking Sources by what predicts a healthy one (2026-12-02, later)

Started from Q39 with `/mattpocock-skills:grill-with-docs`. Facts: `~/kaijuflow-notes/research/q39-health-signals.md` (agent `q39-facts`).

### Round 1

- **Q39.1 It reorders the Hunt only** (owner: "1A"): which Source Pulse Hunt grabs and checks first; the list a viewer sees keeps its own sort.
- **Q39.2 The goal: the Sources it health-checks are the most likely to play, and quick** (owner: "want the choices that it decides to health check to be the most likely to be playable and also quick").
- **Q39.3 Sure before maybe stays** (owner: "3 yes"): health ranking reorders within the sure Sources, then within the maybes.
- **Q39.4 Health reorders only within the same resolution** (owner: "for a a", read as Q4 (a)).
- **Q39.5 Fixed rules measured in dev, shipped through a reviewed PR; no learning on the viewer's machine** (owner: "for a a", read as Q5 (a)).

### Round 2

- **Q39.6 Quick means seconds from a Source's grab to its video**, measured per Source in the check folders (owner: "6 yes").
- **Q39.7 Most likely not dead goes first; quick breaks ties** (owner: "the one that they think is going to be the most likely to not be dead should be the first, right? That's the whole point of this app"). Replaces the recommended single expected-seconds score.
- **Q39.8 Ranking applies to Pulse Hunt and its Head start** (owner: "Yeah, I agree"); a clicked entry that fails hunts on in list order. The owner asked what a click does to the Head start and what a failed click shows: answered from the code in round 3.
- **Q39.9 Inside a resolution band, nothing outranks likely dead** (owner: "if it's likely dead, then nothing outranks that. Just because it's got a different codec or something that's popular or better").

### Round 3

Answered from the code first: a click on an entry does not stop the Head start (only another title's list request does, `playEntry.ts:215`); a clicked entry that fails hunts on down the list from it and, when that runs out, the Player shows the failure video, the viewer is not sent back to the list; back at the list the Head start does not start over (`headStart` keeps the title's session).

- **Q39.10 A failed click plays Pulse Hunt's ready Source next when it is in the clicked entry's resolution band**, else hunts on down the list (owner: "definitely a ready source if it's the same resolution band, if it's already healthy, and it also starts the fastest … let's not make it complicated. Just B").
- **Q39.11 A click leaves the Head start running** (owner: "yeah, I think it should keep going, but when do we decide when it stops going"): answered in round 4.

### Round 4

Answered from the code first: the Head start's hunt already ends at its first healthy, prepared Source, when the list runs out, after 30 grabs, or on another title's list request. Source memory keeps the ready and the dead Sources across restarts; Sources that passed the Health check but were not prepared are kept only in the title's session, as its backups.

- **Q39.12 When a clicked entry's video arrives, the Head start stops its unfinished grabs and checks, and keeps what it learned**: the ready Source, the dead marks and the healthy verdicts so far; a switch to another entry or a failed video uses them first (owner: "I kind of agree with that, but also it should save what it already knows works in case the person wants to switch to a different video … Or if it fails … then it can … switch", then "Yes to all").
- **Q39.13 A healthy verdict lives only as long as the title's session**, not across restarts as ready and dead Sources do: a post can be taken down after its check (owner: "Yes to all").

### Round 5

Facts (`~/kaijuflow-notes/research/q39-health-signals.md`): 1,102 Health-check verdicts over 59 titles, about 40 % fail; 400 of 441 fails are archives KaijuFlow cannot play (header unreadable 195, encrypted 119, no video 49, RAR4 or nested 29), missing articles 23, gone links 0. Age is the one promising signal but rests on 229 verdicts of 20 titles, two of them over half and pulling opposite ways; indexer shows no difference; obfuscated names cannot be tested (n=4); every stored answer says `password=0`, the 119 encrypted ones too; file count, poster and group are in every stored answer, unmeasured.

- **Q39.14 "Likely dead" means likely to fail its Health check, for any reason** (owner: "14, yes").
- **Q39.15 Measure first; the Hunt's order stays until the numbers are in** (owner: "Yes, and you can use some type of system like the clues, system and a casebook and all that if you want, if that makes sense"): how it is built, round 6.
- **Q39.16 A signal enters the ranking only when it holds the same direction over at least 30 titles and 150 Sources, and still holds with the two biggest titles taken out** (owner: "Just try 16 like you have it").
- **Q39.17 The measuring is one ticket under the map #183, blocked by #426** (owner: "17b").

### Round 6

- **Q39.18 A health record beside the search record, not Clues** (owner: yes, picked in the question box after "Yes Yes" and "all twa" were asked about): per checked Source its signals and verdict, read from KaijuFlow's step lines and the stored answers (ADR 0015); a "Health signals" table in the check report and a running total toward Q39.16's bar. The Casebook stays for failed showings.
- **Q39.19 The click rules are one ticket under #183, blocked by #369, a red test first for each** (owner: yes): Q39.10 and Q39.12.
- **Q39.20 No glossary word yet** (owner: yes): "health record" is a brain tool, written in `tools/brain/docs/formats.md`.

### Round 7

- **Q39.21 Checks look past where the Hunt stops** (owner: "Yes to all"): after a title's showing, a check health-checks up to 6 more of its Sources, spread down the list in every resolution band, check only (no prepare), and only while each indexer keeps its 30 % reserve of daily grabs. The 6 is the owner's to change.
- **Q39.22 A signal that clears the bar files one `ready-for-human` ticket** (owner: "Yes to all"): "Health signal ready: <signal> (<titles> titles, <sources> Sources)", under #183, never two open for one signal; the ranking is built there, from Q39.1–Q39.9.

**Filed** (owner: "yes", 2026-12-02): #457 (the health record, blocked by #426) and #458 (the click rules, blocked by #369), both under #183.
