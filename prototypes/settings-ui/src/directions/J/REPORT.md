# J · Aligned cards

**Idea.** E's look, wordmark, verdict band and cards, with A's tidiness. There is one card, and every area and every indexer uses it the same way, on a strict two-column grid. Navigation is A's left sidebar with E's wordmark at its top, and D's search sits at the top of the content.

## Kept from E
Everything E has: the wordmark (the dot of the i is a play triangle), Bricolage Grotesque headings with Public Sans text, sage greys with the orange accent, the light and dark tokens (renamed `--j-*`), the big verdict band with its one action, usage meters, the toggles, and the Add / Edit / TMDB / TVDB dialogs with the searchable preset list and "Enter manually". Also kept: Title lookups on the Indexers page, the proxy under a closed Advanced, the setup stepper with Try it and install locked, Save that tests and says the result in words, and the five Play wordings with 1 selected first.

## The card (one anatomy, everywhere)
```
┌ Title (Bricolage 20)              [control: toggle / Needed / Optional] ┐
│ ◯ State in words                                                     │
│ body: detail line, meters, form                                      │
├──────────────────────────────────────────────────────────────────────┤
│ note (last check, result in words)                  action (right)   │
└──────────────────────────────────────────────────────────────────────┘
```
- The state is always the second row. The action is always at the right end of the footer, and the note is always at the left.
- A failing card gets a red border and a red footer, and keeps the same layout.
- Cards in a row stretch to the same height, so their footers line up.
- Two equal columns from 1024px up, one column below that.

## A's neatness rules applied
- **One left edge.** The search box, the band's text, page titles, section headings and every card start at the same x (312px at 1440). One content width: `max-w-[1120px]`, with the same wrap on every page.
- **Same place for each kind of thing.** State in the second row, action at the right of the footer, note at the left. The provider meter and the indexer meters sit at the same height in the body. A meter with no data shows "Not reported" over a dashed track, so every indexer card has the same two meter slots.
- **Strict grid.**
  - Status: 4 connection cards (2 × 2), then Recent plays (one card the full width of the grid, holding today's numbers and the plays list), then Version and Cache (2 × 1). This replaces E's right-hand column that wrapped underneath on narrow screens.
  - Indexers: 5 indexer cards, with "Add another indexer" filling the sixth cell. Title lookups is a 2 × 1 row. The proxy card sits in the first column under Advanced.
- **One box style:** a 10px radius, a hairline border and the surface background. No shadows except on the floating search results and dialogs.
- **Connect:** the four forms are the same card, one 760px column on the page's left edge (not centred). The test result sits in the footer next to Save.
- **Fewer sizes:** 34 (page title, 44 for the band), 20 (headings), 15 (body), 13 (meta).

## Search (from D, without the keyboard-first chrome)
- A box at the top of the content. Click it, or press `/` or Ctrl K anywhere, to focus it.
- Results drop down grouped into Pages, Indexers, Settings and Actions. ↑ ↓ move, Enter or a click goes there, Esc closes.
- A result lands on its target: "NZBGeek" scrolls to and focuses its card, "TVDB key" opens its dialog, "Clear cache" focuses the button, "Indexer proxy" opens Advanced.
- There are no key hints anywhere in the UI (I also removed the "/" keycap E had in its preset search).

## Checklist (last round, round 3)
| Item | Result |
|---|---|
| Text contrast ≥4.5:1 | Pass. E's tokens are unchanged (muted is 5.9:1 light and 8.6:1 dark) |
| Control borders and focus ≥3:1, 2px ring | Pass. `--j-border-strong` is 3.3 / 3.6:1; the 2px focus outline is visible in the Tab walk |
| Targets ≥24px (44 on phone) | Pass. Nav rows are 40px, buttons 36px, the phone menu button and rows 44px |
| Status in words | Pass ("Login failed: the indexer rejected the API key", "Not answering", "Did not pass the test") |
| One accent | Pass. Orange only; jade, amber and red carry status only |
| No horizontal scroll at 390 | Pass on every shot |
| AI tells | Pass. No eyebrows, gradients or glow, no icon tiles; cards are used only for areas and indexers |
| Keyboard | Pass. `/` and Ctrl K focus search; Enter goes there; Esc in a dialog returns focus to its opener, or to the card button when it was opened from search (fixed in round 2); Tab from search moves on to the page (fixed in round 2) |
| Neatness pass | Pass. Edges and columns checked as listed above |

Still open:
- "Next: Try it and install" is disabled until the three tests pass, as it was in E. Primer's rule says never disable a button; the reason is written beside it in words.
- At 1440 the empty Indexers page has one card with an empty cell beside it.
- In full-page screenshots the sidebar stops at the viewport height. That's how the screenshot captures a sticky sidebar; in the browser it stays put.

## Axe
0 violations across all 23 shots (light and dark, 1440 and 390, and the empty/error/loading states). Round 1 had two problems, both fixed: the search sat outside a landmark (now `role="search"`), and heading order on Connect (those cards now use h2). `npx tsc -p .` reports nothing for `src/directions/J`.

## How it was shot
A private Vite on :5305, kept in my scratchpad. It swaps `/src/main.tsx` for a J-only entry and uses its own cache directory, plus a copy of `scripts/shoot.mjs` pointed at it. Output is in `.shots/J/`.
