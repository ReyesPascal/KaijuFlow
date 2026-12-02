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

(none yet)

## Round 1, in the new words (asked 2026-12-02)

Q1 order and home; Q2 candidate 1 changes no behaviour; Q3 the yearless film is its own ingredient; Q4 a recipe names ingredients without the title's words; Q5 backups after the whole recipe; Q6 where the three other "nothing found" blocks go; Q7 delete the two dead switches; Q8 the Title lookup decides the cake; Q9 one list of Other names; Q10 Search memory's ingredient stops taking a name slot; Q11 the Other names' code names; Q12 no new word for the title made once.

## Open

All of round 1.
