# Grilling: title lookup and anime/foreign search (2026-12-01)

Started from the owner's questions: do we want Stremio's catalogue (Cinemeta), and first? Would other sources be better first? Don't we have one search for TV, films, foreign and anime? How can anime searching get better with the anime lists KaijuFlow already downloads?

## Answers so far

1. **When:** grill now, then a spec and tickets; nothing is built before spec #323 merges.
2. **Cinemeta:** kept, as the no-key backstop. Cinemeta, TMDB and TVDB are asked at once, and each fact comes from the best one that answered (TV: TVDB, then TMDB, then Cinemeta; films: TMDB, then Cinemeta). A source added later joins the same ask, so it adds no wait beyond its own time limit.
3. **One search:** the fixes stay inside Kaiju Search and Search Flow; the title lookup only hands them more other names, IDs and episode numbers. No separate anime or foreign search.
4. **Anime, with the lists already downloaded:** (a) Manami's synonyms (romaji, English, alternative) as other names; (b) the absolute episode number asked from the start for anime, beside SxxEyy, not only when nothing was found; (c) Search Flow: a maybe that fits a synonym or the absolute number is sure; (d) TVDB's and TMDB's other names no longer skipped for anime; (e) season mapping from the Anime-Lists offsets (split cours, seasons numbered differently), "for future proof".
5. **Foreign without TVDB:** TMDB's original and alternative titles as other names for foreign films, and for TV when TVDB is skipped, "if it works" (proved by the before/after, below).
6. **Proof:** 10 popular anime titles that will have a Source, played live before the build and after it.
7. **Time limit:** each source of the title lookup has 2 s; the search starts when all have answered or the limit passed.
8. **The 10 anime titles:** One Piece (a recent episode), Dragon Ball Super, Attack on Titan (Final Season part 2), Spy x Family (S01, second cour), Demon Slayer (a later season), Frieren, Solo Leveling, Jujutsu Kaisen, Chainsaw Man, Your Name (film).
9. **Better means:** per title, the right episode plays and more sure Sources or a faster title to video; a wrong episode or a fail blocks the merge; fewer sure Sources than before is looked into before merging.
10. **Foreign proof:** 5 popular foreign titles in the same before/after: 3 films (e.g. Korean, Spanish, French) and 2 shows played with TVDB switched off. No gain, no ship for answer 5.
11. **Cost and timing:** all 15 titles in one day, one after another (owner: "do it all at once"), before and again after the build; the before runs after #323 merges. If the day's allowance runs out, the preflight refuses and the rest play the next day.
12. **Terms:** Title lookup and Other names (GLOSSARY).
13. **Cap:** anime is searched by at most 3 other names (most common first: English, romaji, the next) plus the absolute number; the allowance's searches per title rise to match.
14. **Late answers:** a source that answers after the limit is kept for the title's next request, never waited for.
15. **No setting:** the limit, the cap and the source order are fixed values (rule "Owner-only tuning stays out of the release UI").
16. **Search memory** (owner: "when you find one that works for an anime it should remember to do that first for the next episode"): per show, KaijuFlow remembers the other name and the numbering (SxxEyy or absolute) that found the Source that played.
17. **"First":** for the next episode the remembered way always takes one of the 3 name slots, and what it finds counts as sure, so Play tries it first.
18. **Every show**, not only anime (a foreign show's native title, an alias).
19. **When it is wrong:** a remembered way that finds nothing, or whose Source fails, is forgotten at once; the normal order comes back and whatever works next is remembered.
20. **Term:** Search memory (GLOSSARY).
21. **Search memory survives a restart:** kept on disk, as Source memory is.
22. **A live anime source:** AniList (no key), as one more source in the same title lookup (2 s, no extra wait); its names count as other names. Asked for every anime title (answer 24), not only ones the offline lists don't know.
23. **Only AniList for now** (owner): Kitsu's API, Jikan and AniDB are not used for now.
24. **AniList for every anime title, matched per season** (measured 2026-12-01: 0.12-0.35 s a query, as fast as Cinemeta, so no added wait). AniList keeps each season as its own entry with its own year and names ("Sousou no Frieren 2nd Season", 2026), which is how fansubs name later seasons. The show's first season is found by TMDB's original (Japanese) title against AniList's native title, the year (±1) and the kind (TV or film) agreeing; the requested season's entry is reached by AniList's sequel links, counting TV seasons only (no ONAs, specials or mini-anime); that entry's names are the season's other names. No match, or more than one, leaves AniList out rather than guessing. Matches are kept per show and season.
25. **The proof chooses** (owner: "is the goal to find the best solution?" then "yes"): every new way records itself as what found a Source (which other name and from where, SxxEyy or absolute number, Search memory); the after run reports, per piece, the played Sources only it found; a piece with none across the 15 titles is cut back or dropped before the merge.
26. **Tests:** one seam, the stream list for a title in the integration world, with every outside service faked on loopback from replies captured from the real one for the 15 proof titles; the live before/after is the real check.
27. **Peaks and the full check** (owner: "yes to all give the full check standing go"): the ticket "record connection peaks during checks" (from the Connection split grilling, spec #370) folds into this spec; every check records the peaks, the before/after Drill-downs give early numbers, and the build ends with a full check on the owner's standing go, whose peaks are the numbers #370 waits for.
