# I · Main and rail

**Idea.** E's look (wordmark top bar, verdict band, Bricolage + Public Sans, sage greys, orange accent) with A's neatness. Every page uses **one fixed grid**: a main column and a 340px rail, 48px apart. The rail's blocks start level with the main block beside them, and every table row has the same height floor, so rail rows line up with main rows. Below 1024px the rail drops under the main column, in reading order.

## What is shared by every page
- **Grid:** `minmax(0,1fr) | 340px`, 48px gap, inside E's 1180px width with a 20px gutter. The page title row spans both columns.
- **Blocks:** a section head of fixed height (h-8, title at the bottom edge, a muted note on the right), then one box style: 10px radius, hairline border, surface fill, no shadow.
- **Rows:** 72px minimum height, 20px side and 16px top/bottom padding, hairline between rows. On Status every row is two lines (state + detail), so the rows come out at 77px in both columns and the rail rows sit exactly level with the main rows: Plays/AltMount, Did not play/Usenet provider, Title to video/Indexers; Version/first play, What 0.9.2 changes/second play.
- **Columns:** each main table uses label (140px), then state in words, then the action at the right end. Connections, Recent plays and Title lookups share that 140px label column, so their state columns share one left edge.
- **One primary button per area:** the band's "Fix NZBGeek", the failing indexer's "Update API key", and "Next" in the setup rail. Saves inside Connect are secondary.

## The pages
- **Status:** E's band, unchanged. Main: Connections (label / state + detail / action), Recent plays (time / title + detail / result; the failed play tinted). Rail: Today (three rows, each with a label and note on the left and a big number on the right; it replaces E's three-across tiles, which didn't line up with anything), and This KaijuFlow (version + "0.9.2 is available" + How to update / what 0.9.2 changes / Cache + Clear cache with its result in place).
- **Indexers:** main: an aligned table with a column header (Indexer · State · Used today · On · Edit), failing first, fixed column widths on every row. The failing row is tinted, with its message and "Update API key" on a full-width line under it. Usage meters (downloads, searches of the limit), "Kaiju Search asks it by…", the proxy note and on/off all stay from E. Then Title lookups (TMDB needed, TVDB optional) in the same row shape. Rail: **Add indexer** with E's preset search inline (pick → a dialog asks only for the key; Enter manually), level with the table, and **Advanced** (indexer proxy, collapsed) level with Title lookups.
- **Connect:** main: E's four parts in order, each a block (head says Done / Not done yet / Optional), with the walkthroughs, preset list and PIN. Rail (sticky on desktop): Setup steps (1 done, 2 you are here, 3 "Locked until Connect works"), then **This step**: each requirement Passed / Test failed / Needed / Optional, the reason in words, and Next.
- **Play:** the five wordings as tabs (1 selected); desktop mock in the main column, phone mock in the rail, both under the same fixed-height heads.

## Search (from D, without the keyboard-first chrome)
The search box sits at the right of the top bar ("Search pages, indexers, settings…"); on a phone it takes its own row under the wordmark. Click it, press `/` or Ctrl+K. Results drop down grouped: **Pages, Indexers, Settings, Actions** (empty query shows Pages and Actions). ↑ ↓ move, Enter goes, Esc closes, then a second Esc clears. Results do more than open a page: an indexer focuses its row on Indexers; "TMDB key", "TVDB key and PIN" and "Fix NZBGeek" open their dialogs; "Indexer proxy" opens Advanced with the field focused; "Add indexer" focuses the rail's preset search; "Clear cache" runs it on Status. There are no key hints anywhere else in the UI, and I removed the `/` hint chip from E's preset search, because `/` now belongs to the top search.

## Checklist (round 3)
| Item | Result |
|---|---|
| Text contrast ≥4.5:1 (E's tokens) | Pass: muted 5.9:1 light, 8.6:1 dark; accent text 5.3:1 |
| Control borders, focus ≥3:1; 2px ring | Pass: E's 2px orange-11 ring on every stop (scripted walk) |
| Targets ≥24px | Pass: buttons 36–44px, toggles 24px, list rows 44px |
| Spacing steps | Pass: 4/8/12/16/20/24/32/40/48 only |
| Type sizes | 44 (band) / 34 (page title) / 28 (Today numbers) / 20 (section heads) / 15 / 13. Same as E, one more than A |
| One accent | Pass (orange; status colours only with words and icons) |
| Status in words | Pass everywhere |
| No horizontal scroll at 390 | Pass (shoot reports none) |
| Keyboard | Pass: Tab reaches everything once (results list taken out of the Tab order); Ctrl+K / `/` → search; Enter on a result moves focus to the page title or into the opened dialog; Esc in a dialog returns focus to the opener; ↑ ↓ inside the preset list |
| AI tells | Pass: no glow, gradients, shadows on static blocks, ALL-CAPS eyebrows or hype. The one shadow is on popovers |
| **Neatness pass** | Status: page edge 170px; main label column 170, state column 335 in all three main tables; rail edge 950. Indexers: header and every row share 427 / 587 / 757 / 853 (round 1 had the failing row's columns drift because the last column was `auto`; now every column has a fixed width). Rail heads align with main heads on Status, Indexers and Play; on Connect the rail is sticky, so it aligns at the top only |

Still not perfect:
- Rows taller than two lines break the row-for-row match below them. Examples: the TMDB error in the error state, and the Cache row (last in its block, so nothing below it is affected).
- On Indexers the rail's preset list is shorter than the table and scrolls after 10 names.
- The disabled "Next" uses E's 45% opacity.

## Axe
0 violations on all 23 shots (light/dark, 1440/390, every state), no horizontal overflow. Type-check: no errors in `src/directions/I`.

Shot from a private Vite on :5304 that stubs the other directions (config and shoot copy in my scratchpad), output in `.shots/I/`.
