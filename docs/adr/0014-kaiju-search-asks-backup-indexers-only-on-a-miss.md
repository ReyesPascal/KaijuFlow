# Kaiju Search asks backup indexers only on a miss

An indexer can be a backup: a switch per indexer on the Indexers page, saved in its config, off by default. Kaiju Search asks the other indexers first, every way, as before. Only when all of them have answered, failed or timed out with no sure Source the list keeps (the test the list already uses to go out early, #301: after its dedup and the user's filters) does it ask the backups, the same ways, and the list waits for them as for any indexer, each bounded by its own timeout. An indexer that answers an error or "limit reached" counts as finding nothing, so the backups are asked; nothing switches over because an indexer runs low. With every indexer a backup, or none, all are asked at once, as before. Decided by the owner on 2026-12-02 in spec #437, built in #448.

The owner's words: "NinjaCentral is so fast, and it gets like 90-95% of all my stuff usually. And then DrunkenSlug gets some of the rarer stuff, older stuff, or older seasons of shows. So it makes sense, especially with the usage allowance, to make it tiered."

## Why

- **Allowances run out unevenly.** Asking every indexer for every title spends each one's daily searches at the same rate, so the smallest allowance (DrunkenSlug's 1000 searches and 100 downloads a day) runs out first and blocks the full check. In #381/#389's 30 titles NinjaCentral answered in about 0.4 s and DrunkenSlug in about 1.6 s; the played Release was NinjaCentral's alone 13 times and DrunkenSlug's alone 4 times. A backup spends its allowance only on the titles that need it.
- **One test, already proven.** "No sure Source the list keeps" is the list deadline's test (#301), so a maybe, a filtered-out sure Source or a failed indexer all mean the same here as there. A backup opens on the same kind of miss as a recipe's next dash (ADR 0012).
- **Never switching on a low allowance.** Switching to a backup when an indexer runs low was the other choice, and the owner turned it down ("never switch"). An indexer that answers "limit reached" simply finds nothing, so the backups are asked for that title.

## Consequences

- **A slower list on a miss.** A title the others miss waits for them, then for the backups. The `list` step line says whether the backups were asked and why (`backup` `asked` with `backup_why` `no sure Source`, `nothing found` or `no answer`, or `not needed`), and the check report says how many titles asked them.
- **Found-by is unchanged.** Each find still names its indexer, so a check sees what a backup alone found.
- **The brain tools budget a backup for the misses.** The preflight asks a backup for a fifth of the check's searches and downloads (the owner's pick, 2026-12-02, `BACKUP_PART` in `tools/brain/brainrun.py`), a full check's downloads being charged 5 a title (`fullcheck.DOWNLOAD_PER_TITLE`, the owner's pick the same day; it was 10); the other indexers keep the whole budget, their downloads between them. The test copies hold DrunkenSlug as the backup (the expected settings).
- **Each indexer has its own switch** (ADR 0013: only the owner's own indexers). Several backups have no order among them: they are asked at once.
- **Dashes (spec #425, #428).** When #428 builds Kaiju Search's recipes in dashes (ADR 0012), a backup becomes one dash rule. Until then the two tiers here (the others, then the backups) are the only ones.

## Note, 2026-12-02: backups and pinches

The "one dash rule" above is now decided (grilling `grill-arch-c14.md`, answers 5, 13 and 14; dash is now **Pinch**, way **Ingredient**, GLOSSARY.md). Once Kaiju Search asks by recipe (#428), the other indexers go through every pinch of the recipe first; only when the list would still keep no sure Source do the backups go through the same recipe, from pinch 1. Asking each pinch of the others and then of the backups before the next pinch was the other choice, turned down: it spends the backup's allowance on titles a later pinch of the others would have found, to save about a second on the titles only a backup has. A blind bake asks every ingredient of the other indexers only; the backups keep this ADR's rule there too, as checks already do.
