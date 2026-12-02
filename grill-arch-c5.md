# Grilling: candidate 5, a press of Play goes through the Walk (2026-12-02)

Source: the architecture review of 2026-12-02 (`~/kaijuflow-notes/arch-review-2026-12-02/report.md`, card `r-c5` in `fragment-review.html`, page https://claude.ai/artifact/QAeqJroPvVKvtFHy7Tx5YD). Read against spec #370 (Connection split) and the review's smaller finding that #372's readers miss Unscramble's (`src/backends/sourceNzb.ts:89`).

Order agreed with the owner: candidate 2 (one module decides what the list keeps) is the foundation; the builds come after #369's full check and merge.

Branch `grill-arch-c5` off `title-lookup-369`. **Started over 2026-12-02 on the new glossary**: title-lookup-369 at bfb8ec7 merged in (ce9f381), with #448's **Backup indexer**, **Kaiju Search** as built and ADR 0014. The first round 1 (asked over b4d4e56's glossary) got no answers and is replaced by the one below. GLOSSARY.md and ADR changes go here.

## Facts read before round 1 (code at bfb8ec7; #448 changed no file under src/play, src/backends, src/health or src/setup, so the b4d4e56 reading stands)

- **Four ways down a list today.** (1) The Play entry's Walk: `src/play/walk.ts` (403 lines, pure, events in, decisions out), run by `playEntry.ts`; a few Sources at once (`candidateCount`, default 3, env only), sure Sources first then maybes. (2) A clicked entry's walk-on: a loop in `handleStream` (`streamHandler.ts` ~737–923) that shares only `WalkLimits` (30 grabs, refusing indexer skipped) with the Walk. (3) A Play entry press whose first video is gone: a loop over the session's vetted backups (`streamHandler.ts` 672–730), then a 302 to the click path at the first untried Source. (4) Try it (`src/setup/tryIt.ts`): the top Source only (#391).
- **A click walks one Source at a time**, from the clicked entry to the end of the list, **then wraps to the top** and goes down to the entry above the click (`streamHandler.ts` 527–533). The GLOSSARY Walk says "one Source at a time from the entry" and says nothing of the wrap. It walks in list order, not sure-first.
- **The first-Source switch (#192)** is the click's only: a clicked Source still preparing after 25 s gets the next one prepared beside it; whichever is ready first plays; if every later one fails, the click goes back to the first. The Play entry's Walk has no such rule ("only the Source being played is prepared").
- **30 grabs per play?** The fall-through from a Play entry press to the click path (3) starts a new walk-on with its own `WalkLimits`, keyed by the Source it lands on: a press can make 30 grabs in its Walk and 30 more after.
- **Dead marks in two places**: the Walk's `markDead` decisions (`playEntry.ts` 546–555) and the stream cache on any prepare that fails for the Source's reason (`streamCache.ts` 150, `isSourceFailure`).
- **The click walks on only when `isPlayEntryActive()`**, which is the Backend's capability; AltMount, the only Backend, has it, so the gate is dead.
- **Regeneration's rename (#443)** is on main (PR #447, `src/play/regeneration.ts`), not yet on `title-lookup-369`; it arrives with the next main merge, before any build of this.
- **Backup indexers (#448, new glossary)** touch the list, not the walks: a backup is asked only after the others found no sure Source, and the list waits for it, so a walk meets a backup's Sources in the list like any other's. A backup that refuses a grab is skipped for the rest of a walk like any indexer.
- **Connection split today.** One `ConnectionLimiter` (`src/health/nntpConnection.ts`) holds every check's connection and Unscramble's; its cap is `healthCheckConnectionCap()` = `maxTotalConnections` clamped to 1–100. AltMount gets the plan less that cap (`altmountSetup.ts:30`). Unscramble's number of parallel readers (`sourceNzb.ts:89`, used as `FirstArticleReader` workers in `src/archive/unscramble.ts:417`) reads the raw `maxTotalConnections`, unclamped. Its connections still go through the one limiter, so nothing is oversubscribed; once #372 moves the checks' cap to the split, this line would keep reading the old field.
- **What the checks measure.** Every real-use check presses the Play entry (GLOSSARY Top pick), so #379's peaks are the Play entry's Walk at 3 at once; no check clicks a list entry or runs Try it. Changing how a click walks does not change what #370's numbers are taken from, and the limiter caps the checks' connections whatever the caller.

## Round 1

(questions as put to the owner; answers below each once given)

1. **Scope**: every walk down a list goes through the one Walk: the click's walk-on, the Play entry press's backups and its fall-through, and Try it. Recommended: yes, all three.
2. **One play, one Walk, one 30**: a Play entry press whose video is gone and that goes on down the list keeps its Walk's grabs and refusing indexers, not a fresh 30. Recommended: yes.
3. **A click walks one Source at a time**, as the GLOSSARY says (#255). Recommended: yes, keep it.
4. **The wrap**: a click walks from the entry to the end, then wraps to the top. Recommended: keep the wrap and write it into the GLOSSARY Walk.
5. **The first-Source switch (#192)** stays a click's rule only, written as one of the Walk's rules. Recommended: yes.
6. **Unscramble and #372**: Unscramble's reader count reads the checks' cap from the Connection split, named in #372 as a reader, with a test through a play. Recommended: yes, as a comment on #372.
