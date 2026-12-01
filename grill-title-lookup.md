# Grilling: title lookup and anime/foreign search (2026-12-01)

Started from the owner's questions: do we want Stremio's catalogue (Cinemeta), and first? Would other sources be better first? Don't we have one search for TV, films, foreign and anime? How can anime searching get better with the anime lists KaijuFlow already downloads?

## Answers so far

1. **When:** grill now, then a spec and tickets; nothing is built before spec #323 merges.
2. **Cinemeta:** kept, as the no-key backstop. Cinemeta, TMDB and TVDB are asked at once, and each fact comes from the best one that answered (TV: TVDB, then TMDB, then Cinemeta; films: TMDB, then Cinemeta). A source added later joins the same ask, so it adds no wait beyond its own time limit.
3. **One search:** the fixes stay inside Kaiju Search and Search Flow; the title lookup only hands them more other names, IDs and episode numbers. No separate anime or foreign search.
4. **Anime, with the lists already downloaded:** (a) Manami's synonyms (romaji, English, alternative) as other names; (b) the absolute episode number asked from the start for anime, beside SxxEyy, not only when nothing was found; (c) Search Flow: a maybe that fits a synonym or the absolute number is sure; (d) TVDB's and TMDB's other names no longer skipped for anime; (e) season mapping from the Anime-Lists offsets (split cours, seasons numbered differently), "for future proof".
5. **Foreign without TVDB:** TMDB's original and alternative titles as other names for foreign films, and for TV when TVDB is skipped, "if it works" (proved by the before/after, below).
6. **Proof:** 10 popular anime titles that will have a Source, played live before the build and after it.
