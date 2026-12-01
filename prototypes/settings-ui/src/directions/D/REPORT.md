# Direction D: Keyboard-first

**Idea.** You move around with the keyboard. A command palette (Ctrl K / ⌘K) reaches every page, indexer and action, and every page is a list pane beside a detail pane. Each shortcut is shown as a keycap right where it applies (rail, buttons, footer), so it can be learned without docs.

## Tokens
- **Font:** Inter Variable, with its alternates on (`cv05` tailed l, `cv08` serifed I, `cv11` single-storey a, `ss03`) and tabular figures for numbers, so it doesn't read as stock Inter. Three sizes: 12 (meta, keys), 14 (body), 18 (the subject of the detail pane). Phone body is 15 and inputs 16.
- **Accent:** Radix indigo-9 `#3e63dd`. Text uses indigo-11 (`#3a5bc7` light, `#9eb1ff` dark). Selected rows are indigo-3 with a 2px inset bar.
- **Greys:** Radix `gray` (true neutral): canvas `#f9f9f9`, panes `#fff`, text `#202020`, muted `#5e5e5e`, hairline `#e0e0e0`, control outline `#8d8d8d`. Dark is rebuilt, not inverted: canvas `#111`, panes `#191919`, raised `#222`, text `#eee`, muted `#b4b4b4`.
- **Status:** ok `#1b6e4a`, warn `#855000`, danger `#b4232a`, each with a soft background, all ≥4.5:1. In dark: `#3dd68c`, `#ffca16`, `#ff9592`. Status is always words plus an icon.
- **Radius:** 4 for keycaps, 6 for controls and rows, 10 for the palette (the only thing with a shadow).
- **Density:** dense. Rows and buttons are 32px on desktop and 44px on phone. Spacing uses only 4/8/12/16/24/32/48.

## If only one thing survives
**The keycap hints together with the palette.** Ctrl K reaches everything, and seeing `G S` next to "Status" teaches the shortcut. Second choice: the master-detail split for Indexers, with a live form and the test result in words right under "Save and test".

## Screens
- **Status:** the verdict sentence on top, then 7 areas with their state in words. The detail pane opens on whatever needs action (Indexers, with NZBGeek's "Fix key"). Clear cache is under the KaijuFlow area and in the palette.
- **Indexers:** the list shows health and use of the daily limit. The failing indexer shows a callout and a "Paste a new key" button. "Add indexer" opens the searchable preset list (`/` focuses it, ↑↓ Enter picks), then only the key is asked for, or "Enter manually". Title lookups (TMDB, TVDB) and the Advanced section (indexer proxy, closed by default) live in the same list. Ctrl Enter runs Save and test.
- **Connect:** setup step 2 of 3. The numbered steps sit on the left with sub-tasks you can jump to. "Try it and install" is locked, with the reason in words. The four blocks follow in order on the right. Every Save tests and shows the fixture result after 600 ms.
- **Play:** tabs 1–5 (and keys 1–5) switch the variant. The list is a neutral system-font mock at desktop and 360px width.

## Last round's checklist (round 2)
| Item | Result |
|---|---|
| Text contrast ≥4.5:1 | Pass. Muted `#5e5e5e` on white is 6.4:1; status words on their soft backgrounds pass |
| Control borders and focus ≥3:1 | Pass. Outline `#8d8d8d` is 3.3:1; focus is a 2px indigo outline (`#9eb1ff` in dark) |
| Focus ring visible, 2px | Pass. Checked by a scripted Tab walk |
| Targets ≥24px (44 on phone) | Pass. 32px on desktop, 44px on phone |
| ≤3 type sizes | Pass, with one exception: the mock's title is 18 |
| One accent hue | Pass |
| Status in words | Pass ("Login failed: the indexer rejected the API key", "Not answering", "Checking…") |
| Motion | Pass. 100 ms switch, 150 ms palette, spinner off under reduced motion |
| No horizontal scroll at 390 | Pass (shoot script: no overflow on any page) |
| AI tells | Pass. No eyebrows, gradients or glow, no card grid, a shadow only on the palette, plain copy, no "→" in buttons |
| Keyboard | Pass. Ctrl K opens the palette; Esc closes it and returns focus (verified). `G` then a letter goes to a page; ↑↓/j/k/Home/End move in the lists; `/` focuses the preset search (and opens the palette on pages without a search); ← → are not taken |

Still weak:
- In full-page screenshots the sticky footer of key hints shows mid-page. That's an artefact of the screenshot; in the browser it stays at the bottom.
- The prototype switcher pill sits on top of that footer in the browser.
- On Status, the detail pane has a lot of empty space at 1440.
- The rail's keycaps on every row are busy. They're the point of this direction, but a merge could show them only on hover or focus.

## Axe
0 violations on every page shot (light and dark, 1440 and 390, and the empty/error/loading states). `npx tsc -p .` passes with no errors in `src/directions/D`.
