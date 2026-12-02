Your Name's two Drill-downs, before (#381) and after (#389) the new search ways, for each title's searches in a check's report (#420, spec #425; `test_searches.py`). Each folder is cut from `~/kaijuflow-notes/brain-runs/<folder>/`, in a check folder's own layout so `searches.read_check` reads it as it reads a real one:

- `meta.json`, `raw.json` and `logs/standin.log`: its own files, unchanged (`RECORD` lines name the indexer, the query and an NZB's short id; no key).
- `evidence/01-your-name/steps.jsonl`: only the `search` lines of the play's evidence folder's `steps.jsonl`, unchanged.
- `evidence/01-your-name/answers/<indexer>/<sha256>.meta.json`: the stand-in's stored search answers' meta files, unchanged (the request, status, content type and time). The NZBs are left out.
- `evidence/01-your-name/answers/<indexer>/<sha256>.body`: each search answer cut to its items' `<title>`s, in order. The cut drops every link, guid and attribute, which lead to the indexer; the items' count, which the queries table reads, is the answer's own.

Every file runs through `brainreport.scrub_text` unchanged.

| Folder | What it shows |
|---|---|
| `2026-12-01T221600Z-after-389-your-name` | Every search line was read whole: 168 distinct sure Sources (NinjaCentral 104, DrunkenSlug 64), where #418's floor said 159. `Twoje imie. 2016` and `Numele tau e ... 2016` answered 0 on both indexers, so they have no search line. |
| `2026-12-01T133757Z-before-381-your-name` | The query was `Your Name. 2017` (a cut grep read `q=Your`). NinjaCentral's `name:main` line is over 16 KiB and Docker split it (#419), so its `steps.jsonl` lacks it. |
