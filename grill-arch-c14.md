# Grilling: architecture review candidates 1 and 4 (2026-12-02)

Candidate 1: Kaiju Search asks by ways, not ten hand-written blocks. Candidate 4: the title Kaiju Search asks for is made once. Weighed against #428 (dashes and the Cookbook) and #448 (backup indexers). Started by the owner with `/mattpocock-skills:grill-with-docs`.

Source: the architecture review of 2026-12-02 (`~/kaijuflow-notes/arch-review-2026-12-02/report.md`, notes beside it; page https://claude.ai/artifact/QAeqJroPvVKvtFHy7Tx5YD). Code read at `title-lookup-369` b4d4e56 (#439 merged).

Agreed before this grilling (owner): candidate 2 (one module decides what the list keeps) is the foundation; the builds come after #369's full check and merge. Candidates 2 and 3 are grilled separately (`grill-arch-c23`), candidate 5 too (`grill-arch-c5`).

## Facts the questions rest on

- After #439 the Newznab part of `src/addon/searchOrchestrator.ts` (681 lines) is the only search. It asks every indexer one main pass (IDs, the main name, anime other names and numbers, Search memory's way, season packs), then four blocks that run only when **nothing at all** was found, each after the one before also found nothing:
  1. alias fallback (TVDB's short names such as "Jimmy Fallon", date-numbered for a show with an air date; not anime) at 416;
  2. absolute fallback (the episode counted straight through) at 476;
  3. alt-title retry (each other name in turn, stopping at the first that finds anything, plus its absolute number) at 548;
  4. yearless film (#345, anime groups post a film with no year) at 646.
- Found-by names: the yearless film is named `name:main`, like the film's own name query, so a recipe cannot place it on its own today. (Season searches: settled by grill-arch-c23, below.)
- Dead under fixed switches since #335: `parallelAlternateTitleSearch` false (orchestrator 357), `seriesPackKeywords` [] (`titleMatching.ts` 459 only logs "skipped").
- The title's names are four fields: `additionalTitles` (asked), `searchAliases` (TVDB's short names, asked only in the alias fallback), `knownNames` (proof only), `nameOrigins`. Search memory rewrites the asked slots in `index.ts` (a remembered name takes the last asked slot and pushes one to proof).
- #448 (backup indexers) is built and merged into `title-lookup-369` **before** #369's full check, so the backups are in the code before candidate 1 and #428.

## Restarted in the new glossary (owner: "restart this new glossary", 2026-12-02)

Round 1 was first asked in the old words. grill-arch-c23 finished meanwhile and renamed them (PR #453, merged into this branch at d736c76): Way → **Ingredient**, Soup → **Cake**, Dash → **Pinch**, champion → **Trophied**, the full ask → **Blind bake**, Walk → **Hunt**. Round 1 is asked again in those words, without what c23 already settled.

## Settled before this grilling, by grill-arch-c23

- **A season search is its own ingredient**, `name:main:season` (c23 answer 9; in #428; #436 closed into it). Replaces my first Q3's `name:main:pack`.
- **Candidate 2 is ticket #449** ("One rule for what the list keeps"), built first once #369 merges; the next pinch opens when the list would keep no sure Source, asked of that module, and #448's backup rule asks the same module (c23 answer 3).
- **The step lines name each request's ingredient and pinch, the title's cake and each Source's Release** (c23 answer 11, ADR 0015; in #428).
- Order filed by c23: #369 → #449 → #428 → #427; #452 renames the cooking words in code, tools and docs.

## Settled

### Round 1, in the new words (answered 2026-12-02)

1. **Order and home** (owner: yes): candidates 4 and 1 are tickets under spec #425, both blocking #428. Build order #369 → #449 → candidate 4 → candidate 1 → #428 → #427.
2. **Candidate 1 changes no behaviour** (owner: yes): ingredients become values and today's search becomes data (pinch 1 = today's main pass; the four "nothing found" blocks = later pinches on today's "found nothing at all" rule; backups as #448 built them); every suite green unchanged. #428 swaps in the real pinch rule and the starting recipe.
3. **The yearless film is its own ingredient**, `name:main:yearless` (owner: yes), in pinch 3 of the film cakes in the starting recipe. GLOSSARY **Ingredient** updated.
4. **A recipe names ingredients without a title's own words** (owner: yes): `name:anilist` stands for every AniList name a title is asked by; an ID ingredient is skipped on an indexer that cannot search by that ID; a title's ingredients are its cake's recipe filled in from the title. GLOSSARY **Recipe** updated.
5. **Backups after the whole recipe** (owner: "5A"): the main indexers go through every pinch first; only when the list would keep no sure Source do the backup indexers go through the same recipe from pinch 1. For #428, and a note for #448's ADR 0014.
6. **The other three "nothing found" blocks** (owner: yes): TVDB's short names and the one-name-at-a-time retry join pinch 2 (the other names), asked together, with no stop at the first find; the straight-through number joins pinch 3.
7. **The two dead switches go** (owner: yes): `parallelAlternateTitleSearch` and `seriesPackKeywords`, deleted in candidate 1.
8. **The Title lookup decides the cake** (owner: "yeah, I guess so"): once, at its end; the recipe, step lines, list cache and Search memory read that one. GLOSSARY **Cake** and **Title lookup** updated.
9. **One list of Other names** (owner: yes): each name keeps its origin and is asked or proof only; TVDB's short names are other names; at most 3 asked, most common first, for every cake. GLOSSARY **Other names** updated.
10. **Search memory's ingredient joins pinch 1 beside the recipe's** (owner: yes): it takes no name's slot and pushes none to proof; named by both, it is asked once. GLOSSARY **Search memory** updated.
11. **The Other names' code names change in candidate 4** (owner: yes): `additionalTitles`, `searchAliases`, `knownNames`, `nameOrigins` become one list named for Other names; `titleResolver.ts` renamed for the Title lookup.

## Round 1, in the new words (asked 2026-12-02)

Q1 order and home; Q2 candidate 1 changes no behaviour; Q3 the yearless film is its own ingredient; Q4 a recipe names ingredients without the title's words; Q5 backups after the whole recipe; Q6 where the three other "nothing found" blocks go; Q7 delete the two dead switches; Q8 the Title lookup decides the cake; Q9 one list of Other names; Q10 Search memory's ingredient stops taking a name slot; Q11 the Other names' code names; Q12 no new word for the title made once.

12. **No new word for what the Title lookup learned** (owner: "12A", after asking what the Title lookup's definition is now): it stays "the title's facts" or "what the Title lookup learned"; Mise en place was offered and not taken. The Title lookup keeps its name.

## Round 2 (asked 2026-12-02)

Found before asking: #448 is merged into `title-lookup-369` (bfb8ec7) with ADR 0014 and a GLOSSARY **Backup indexer** entry. ADR 0014 says only "a backup becomes one dash rule" when #428 builds pinches; answer 5 says which.

Q13 a blind bake asks every ingredient of the main indexers only; Q14 ADR 0014 note and the Backup indexer entry say answer 5; Q15 which ticket carries which answer; Q16 the tickets and the PR.

### Round 2 (answered 2026-12-02)

13. **A blind bake asks every ingredient of the main indexers only** (owner: yes): the backups keep their rule (asked only when the list would keep no sure Source, then every ingredient); a lucky break is judged on the main indexers, as #448 already does for checks.
14. **ADR 0014 and the Backup indexer entry say answer 5** (owner: yes): a dated note on ADR 0014, the GLOSSARY entry changed, after merging `title-lookup-369` (#448's files) into this branch.
15. **Which ticket carries which answer** (owner: yes): candidate 4 (title made once; answers 9, 11; the cake's place), candidate 1 (ingredients as values, today's search as data; answers 2, 3's name, 7), #428 every change in behaviour (answers 3, 4, 5, 6, 9, 10, 13).
16. **File it** (owner: yes; shared understanding confirmed): two tickets under #425 (candidate 4 blocked by #449, candidate 1 by candidate 4, both blocking #428), the answers on #428, the order on #425, a comment on #448, a PR for this branch.

## Open

None. The go-ahead work is below.

## Go-ahead work (2026-12-02)


- GLOSSARY: **Ingredient** (`name:main:yearless`), **Recipe** (names ingredients without a title's words), **Cake** and **Title lookup** (the lookup decides the cake), **Other names** (one list, TVDB's short names, at most 3 for every cake), **Search memory** (its ingredient beside the recipe's); after merging `title-lookup-369` (#448): **Kaiju Search** in the new words, **Backup indexer** says answers 5 and 13.
- ADR 0014: a dated note, backups after the whole recipe (answers 5, 13). No new ADR.
- Tickets: #454 (the title Kaiju Search asks for is made once) and #455 (Kaiju Search asks a list of ingredients), sub-issues of #425 placed after #449; blocked-by links #449 → #454 → #455 → #428.
- #428's body carries answers 3–6, 8–10 and 13, with red tests 5 (TVDB short name in pinch 2) and 6 (backups after every pinch). #425's body: the starting recipe, backups and the order. A comment on #448.
- A PR for this branch (it carries grill-arch-c23's commits, PR #453, too).
