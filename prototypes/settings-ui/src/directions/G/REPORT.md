# G · Sidebar

**The idea.** E's brand, options and look, held in A's frame. E's wordmark heads a fixed left sidebar, a search box sits at the top of the content, and E's big verdict band sits inside the content column. Below the band, everything is one table pattern whose columns line up down the whole page and across pages.

## What is kept from E
- Bricolage Grotesque display type (wordmark, headings, the verdict, the Today figures) and Public Sans at 15px. Sage greys, the orange accent, and E's tokens unchanged except for the `--g-` prefix.
- The wordmark with the play-triangle dot.
- The verdict band, with its tone label ("Needs a look"), its 44px sentence, the reason, and one action.
- Every option, section and action E had:
  - Connections with actions.
  - Recent plays.
  - Today's three numbers.
  - Version with notes.
  - Clear cache.
  - Indexers with usage meters, on/off, Edit and "Update API key".
  - Add indexer with the preset list and "Enter manually".
  - Title lookups (TMDB, TVDB with PIN) in dialogs that hold E's numbered steps.
  - The indexer proxy under "Advanced".
  - The setup stepper and the four Connect blocks, each tested on Save.
  - The five Play wordings, with 1 selected by default.
- E's dialogs, switches, buttons and the phone page menu.

## Neatness rules from A
- **One column template for every table** (`COLS` in `ui.tsx`): label 220px, then state in words with muted detail, then meta 120px, then actions right-aligned in 260px. At 1440 the label column starts at x=341, state at 585, meta at 935, and every action ends at 1339, on Status, Indexers, Title lookups and Playback alike.
- **Forms use the same label column.** Connect and the proxy form are label-left rows (`FormRow`), so labels sit at 341 and fields start at 585, the same line as the state column. Save buttons start where the fields start (`FormActions`).
- **One box style.** A 10px card with a hairline, and a raised header row for column heads and Connect block headers. The verdict band is the only coloured block.
- **A fixed place for each kind of thing.** State in words is always the second column. A block's pass/fail state is at the right of its header. Actions are always at the row's right end. Each row or form has at most one primary button. On Status that button is in the band; on Indexers it is "Update API key", so "Add indexer" there is secondary.
- **No side rail.** E's Today, Version and Cache rail is gone:
  - Today's figures sit at the top of the Recent plays box, aligned to the same columns.
  - Version and Cache are rows of a "This install" table.
- **Fewer shapes.** The usage meters stack in the state column (max 360px). Indexer rows keep E's information but in table form.
- **Sizes:** 13, 15, 20 (section), 34 (page) and 44 (the verdict). Spacing steps are 4, 8, 12, 16, 24, 32 and 40.

## Search (from D, without the keyboard-first setup)
- **Opening it:** the box reads "Search pages, indexers, settings…". Click it, press `/`, or press Ctrl+K (⌘K).
- **Results:** they drop down grouped (Pages, Indexers, Settings, Actions). ↑ ↓ and Enter, or a click, runs one.
- **Results act on their page.** A result can do something on the page it lands on:
  - "NZBGeek" opens its edit dialog on Indexers.
  - "TMDB key" opens that dialog.
  - "Indexer proxy" opens Advanced and focuses the field.
  - "Clear cache" clears it on Status.
  - "Add indexer" opens Add.
- **Escape:** it closes the list. A dialog opened from search returns focus to the search box when it closes.
- **No key hints anywhere:**
  - No hint bar or kbd chips.
  - No G-then-letter shortcuts.
  - `/` no longer opens Add indexer, because the top search owns it.

## Checklist (last round)
| Item | Result |
|---|---|
| Text contrast ≥4.5:1 | Pass. E's tokens are unchanged: muted 5.9:1 light and 8.6:1 dark, status colours ≥5:1 on their soft fills |
| Control borders and focus ≥3:1, 2px ring | Pass (sage-9 3.3:1, the focus ring is the 2px accent-text ring, visible on the search box in search-open.png) |
| Targets ≥24px desktop, 44px phone | Pass. 36 to 40px buttons and inputs on desktop. On phone, the 44px page menu and search, and stacked rows |
| Body 15px; labels ≥13px | Pass |
| One accent hue | Pass (orange). Jade, amber and red are for state only |
| Status in words | Pass ("Connected", "Failing", "Did not play", "Passed", "To do", "Not set") |
| States | Pass. Empty: amber band with "Finish setup". Error: red band with "Check again" and red rows. Loading: "Checking…" rows and skeletons |
| No horizontal scroll at 390 | Pass on every shot |
| Keyboard | Pass, checked with Playwright: Ctrl+K and `/` focus search, Enter opens the result, Escape returns focus. Tab runs wordmark, then nav, then search, then content |
| AI tells | Pass. No glow, gradients, card grids, icon tiles or ALL-CAPS eyebrows. Shadows only on the dropdown and dialogs |
| Reduced motion | Pass (E's rule kept) |

**Open:**
- Usenet, Results, Install, Account and "How to update" are stubs.
- I added a Playback page (the Head start switch above the Play mock), because the sidebar lists Playback. It is not in E.
- "Last check" times for AltMount, the provider and lookups are not in the fixtures.
- The sidebar shows from 1024px. Below that it folds into E's wordmark-and-menu bar.

## Axe
0 violations on all 23 shots (light and dark, 1440 and 390, all states). No overflow. `npx tsc -p .` shows no errors in `src/directions/G`.

The shots ran against a private Vite on :5302. It loads the real `main.tsx` with every other direction aliased to a stub, through a config and a copied shoot script kept in my scratchpad.
