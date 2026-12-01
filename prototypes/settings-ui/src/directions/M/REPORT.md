# F · Top bar, tables (built as direction M, folder `src/directions/M/`)

**The idea.** E's brand and every option it has, laid out with A's neatness, plus D's search in the top bar. The wordmark and the verdict band carry the personality. Everything below the band is one column of aligned tables: label, state in words, then the action at the right end.

## What I kept from E
- **Wordmark and top bar:** the condensed heavy Bricolage "KaijuFlow" with the orange ▶ as the i's dot, and the top bar with the 7 pages, the current one underlined in orange. Below 1280px the pages become a "Pages" menu button.
- **Fonts and colours:** Bricolage Grotesque for headings, Public Sans for text, sage greys, the orange accent, jade/amber/red status colours, and the light and dark token sets unchanged.
- **The verdict band** on Status, in each state's colour, with one primary action under it.
- **Every option, section, action and piece of information:**
  - *Status:* AltMount, provider, indexers and title lookups, each with its detail. Recent plays with the failed one and its reason; today's three numbers; version with "0.9.2 is available" and the notes; Clear cache with an inline result.
  - *Indexers:* health in words, "Checked …", usage meters, what Kaiju Search asks each indexer by, on/off, the failing indexer's message and fix, and the switched-off indexer. Add indexer with the searchable presets and "Enter manually", Edit and test, the TMDB and TVDB dialogs with their numbered steps and the PIN, and the proxy under "Advanced".
  - *Connect:* the 3-step bar, provider, TMDB, first indexer, TVDB marked optional, each saved and tested with the fixture result after 600ms, and "Still needed: …" next to a locked "Next".
  - *Play:* five wording tabs (1 selected by default), desktop and phone mocks.
- Every empty, error and loading state.

## Neatness rules taken from A, and where they apply
1. **One content width and one left edge.** Everything sits at 1180px wide with a 20px gutter: top bar, band, page titles and every table share left edge x=150 at 1440. Connect now uses the same width; E's narrower 880px column is gone.
2. **One table rhythm.** Every table (Connections, Today, Recent plays, This install, Indexers, Title lookups, the empty indexer state) and every form (Connect, proxy) starts with the same 200px label column. So the second column starts at x=391 on every page: State, When, Downloads… and form fields.
3. **Actions always at the right end of a row**, right-aligned in the last column: Fix NZBGeek, Set up TVDB, How to update, Clear cache, Edit, Update API key, Change key. There's one primary button per area: the band's fix, "Add indexer", each Connect block's "Save and test", and "Next".
4. **State in words, always in the same column**, with "Checked …" under it or in a "Last check" column. In the failing indexer row the message runs under the state across the remaining columns, instead of squeezing into a narrow cell.
5. **One box style** (10px radius, 1px border, surface colour), used for every table, form block, the stepper and the Advanced panel. Each box gets a header row (raised background, 13px muted labels) wherever there are columns.
6. **No side column.** E's right-hand column on Status (Today, Version, Cache) is gone. Today becomes a one-row table above Recent plays, aligned to its columns, and Version and Cache become a "This install" table. Nothing wraps under on narrower screens; at 390 each row stacks inside the same box.
7. **Fewer sizes and weights.** Sizes are 13, 15 and 20px (section and block headings, the Today numbers), 34px for page titles and the 44px verdict. Weights are 400, 600 and 700 (display); the 500 weight is gone. E's 22px and 28px sizes are gone.
8. **Forms like A's:** label on the left, fields at one edge (max 480px, narrow 160px for port, connections and PIN), the hint under the field, buttons under the fields, the save result next to the button, and the block's state ("Done" / "Not working yet" / "Needed…") at the right end of the block head.
9. **Spacing:** rows use 14px and 20px padding, gaps are 20px between columns and 40px between sections, and blocks are 32px apart.

### Neatness pass on the final shots (left edges and columns at 1440)
- **Status:** edge x=150 (band text, h2s, boxes). Columns: label 171, state 391, last check 939, action right edge 1269. Recent plays: 171 / 391 / 511 / 681, and Today's numbers start at 391 too. This install: 171 / 391 / right 1269. ✔
- **Indexers:** edge 150. Columns: name 171, state 391, downloads 607, searches 747, searched by 887, on 1027, action right edge 1269. The failing row's message starts at 391. Title lookups: 171 / 391 / right 1269. The Advanced trigger sits at 150 + chevron. ✔
- **Connect:** edge 150. The stepper splits into 3 equal cells. Every block has its title at 171, labels at 171, fields, hints and buttons at 391, and its state at right 1269. ✔
- **Play:** edge 150; the tabs and the desktop mock at 150, the phone mock against the right edge. ✔

## The search (from D, without the keyboard-first setup)
- It's a box at the right of the top bar ("Search pages, indexers, settings…"); on a phone it's a full-width row under the wordmark. Click it, press `/` or press Ctrl+K / ⌘K to focus it.
- Results drop down under it in four groups:
  - Pages: the 7 pages, plus Setup and Play entry wording.
  - Indexers: each indexer with its state.
  - Settings: Usenet provider, TMDB key, TVDB key and PIN, Indexer proxy, Version and updates.
  - Actions: Add indexer, Update NZBGeek API key, Clear cache, Finish setup.
- ↑/↓ move through the results, Enter or click goes there, Escape closes the list.
- **Each result lands on its exact target, checked with Playwright:**
  - an indexer → Indexers, with that row scrolled into view and focused;
  - TMDB key → its dialog opens, and Escape returns focus to "Change key";
  - Indexer proxy → Advanced opens with focus in the address field;
  - Clear cache → Status, which clears and focuses the button.
- There are no key hints anywhere in the UI, no G-then-letter shortcuts and no hint bar. The `/` that E used to open "Add indexer" is now the search's.

## Checklist (KF UI build tools Part 2, final round 3)
| Item | Result |
|---|---|
| Text contrast ≥4.5:1 | Pass: E's tokens, unchanged (body 16:1 light / 15:1 dark, muted ≥5.6:1, status-on-soft ≥4.7:1). |
| Control borders and focus ≥3:1 | Pass: borders 3.3 / 4.0:1; meter fills use the dark orange. |
| Focus ring 2px, never hidden | Pass. On table rows it's drawn inside the row, so the box corners don't clip it. |
| Targets ≥24px | Pass. Buttons 36px, inputs 40px, nav and menu items 44px, search results 40px. |
| Body 14px+, inputs 16px on phone | **Partial:** body and inputs are 15px (unchanged from E). |
| Spacing on the 4px grid | Pass. |
| At most 3 type sizes | **Fail by design, less than E:** 13 / 15 / 20 plus the 34 page title and the 44 verdict. |
| One accent hue | Pass. |
| Status in words too | Pass: every state is words plus an icon shape. |
| Motion and reduced motion | Pass, as in E. |
| No horizontal scroll at 390 | Pass: `overflowX` is false on all 23 pages. |
| AI tells | Pass: no glow, gradients, icon tiles, eyebrows or hype. The card grid from E is gone. |
| Keyboard | Pass. Tab reaches everything. `/` and Ctrl+K go to the search. Escape closes the list, dialogs and the menu, and returns focus. ← → aren't intercepted (the search input stops them reaching the prototype switcher). |

## axe
**0 violations** on all 23 captures (`.shots/F/axe.json`, run 3).

## Notes for the lead
- **Two names:** the module is named "F · Top bar, tables" (from ROUND2-BRIEF, which came after M-BRIEF's "Merged (E + A neatness)"). The token prefix stays `--m-` (the folder is M), and the scope selector is `[data-direction='F']`, because main.tsx mounts this folder under key F.
- **How I shot it:** from a private Vite server on :5301 with every other direction stubbed and HMR off; the config and the shoot-script copy are in my scratchpad. The output is in `.shots/F/`.
- `npx tsc -p .`: no errors in `src/directions/M/`.
