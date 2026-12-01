# Direction A: Console

**The idea.** An admin console: a narrow sidebar, full-width content, everything a table of states in words, with hairline rules and one blue accent. Calm until something is wrong. Then the Status heading turns into a soft amber or red band whose text is the verdict itself, and that row gets the page's only primary button.

## Tokens (`tokens.css`, `a.css`)
- **Font:** Public Sans Variable, tabular figures. Sizes 12 (table heads, hints), 14 (body), 20 (page heading). 16 on phone and in inputs.
- **Accent:** blue, `#0b68bb` light (5.7:1 with white) and `#3b9eff` dark with dark text (6.6:1). Links are `#70b8ff` in dark.
- **Greys:** Radix slate (cool). Muted text 6.0:1 light and 8.5:1 dark. Control outlines are slate-10 (3.7:1 light, 4.5:1 dark).
- **Status:** grass, amber and red at step 11, each with a step-3 soft fill. Every pair passes 4.5:1. Colour is never the only signal: an icon and a word always go with it.
- **Radius:** 4px everywhere. 50% only on step circles and switch thumbs.
- **Density:** 32px nav rows, 28px buttons and 32px inputs on desktop. On phone, 44px targets and table rows stack into one column.
- **Shadow:** only on things that float (the drawer and the search popup).
- **Motion:** 100ms on controls, 200 to 250ms on the drawer, all on `cubic-bezier(0.2,0,0,1)`, turned off under reduced motion.
- **Dark:** rebuilt from slate-dark, blue-dark and the others, not inverted.

## Keep this if only one thing survives
**The Status heading is the verdict.** No separate "Status" title and no stat tiles. The first line says "Everything plays. One indexer is failing." in a soft band, and the row that needs action has the page's only primary button ("Fix NZBGeek"). Second choice: the sortable indexer table whose failing row carries its message and a "Fix API key" button inline, with a drawer that opens with focus on the key field.

## Screens
- **Status:** verdict band, then a Connections table (Area, State, Last check, Action), Recent plays with today's numbers inline, and a "This install" table with the version ("0.9.2 available" with the notes) and Clear cache. Clear cache shows "Clearing…" and then "Cache cleared".
- **Indexers:** a filter (`/` focuses it) over a sortable table (`aria-sort`). Each row shows state in words, used-of-limit with a thin meter (amber at 80% or more), what the indexer is searched by, and an on/off switch. A row or its name opens a right drawer: address, key, proxy switch, Save and test, Remove. "Add indexer" opens the same drawer with a Base UI Combobox over the 13 presets, plus "Enter manually". Title lookups is a two-row table whose drawer has the numbered steps; the TVDB drawer has a PIN field. The proxy sits under a closed "Advanced".
- **Connect:** three steps on a hairline strip (Done, Now, Locked with the missing items named). Four label-left forms follow: provider, TMDB with the steps and a test, first indexer (preset search or enter manually), and TVDB marked optional with a PIN. Each Save says "Testing…" and then the fixture result in words after 600 ms. "Next" appears only once all three required parts pass.
- **Play:** the Playback page has the Head start switch, then the neutral grey player mock at 640 and 360 wide, with tabs 1 to 5 for the five wordings.

## Last round's checklist (round 3)
| Item | Result |
|---|---|
| Text contrast ≥4.5:1, body aims for 7:1 | Pass. Every role pair was computed (body 16:1, muted 6.0:1 light and 8.5:1 dark) |
| Control borders and focus ≥3:1 | Pass. Outlines 3.7:1 and 4.5:1. The focus ring is 2px solid blue and shows on the "State" sort button in walk-focus.png |
| Targets ≥24px desktop, 44px phone | Pass. 28px buttons, switch 32×18 inside a label row on desktop. On phone, 44px buttons, inputs and nav rows, and a 44×26 switch |
| Body 14px desktop, 16px phone and inputs; labels ≥12px | Pass |
| ≤3 type sizes per screen | Pass (12, 14, 20). The Play mock uses its own neutral system font |
| Spacing on the 4/8/12/16/24/32 scale | Pass, apart from 6px icon gaps and 2px pill padding |
| One accent hue | Pass (blue). Green, amber and red mean state only |
| Status in words, not colour alone | Pass: "Connected", "Failing", "Did not play", "Off", "Not set up" |
| Reduced motion | Pass |
| No horizontal scroll at 390 | Pass (shoot script: no overflow on any page) |
| Empty, error and loading states | Pass. Empty: amber band with "Continue setup" and areas reading "Not set up". Error: red band, AltMount row with its message and "Check again". Loading: "Checking…" with a spinner and words |
| Keyboard | Pass. A skip link, then every control in Tab order. `/` focuses the filter and the preset search. Escape closes the drawer and focus returns to the opener (checked with Playwright). ← → are only intercepted inside Base UI tabs and combobox lists |
| AI tells (glow, gradient, card grid, icon tiles, ALL-CAPS eyebrows, shadows on static blocks, hype, middot meta, "→" links) | Pass. The middots inside the Play mock come from the fixture rows |
| frontend-design trait 3 (broadsheet hairlines) | The brief asks for hairlines. It is kept from reading as a newspaper by the 4px radius, the bordered table panels, the sans-only type and the coloured verdict band |

**Still open:**
- "How to update" and the Usenet, Results, Install and Account pages are one-line stubs, as the brief allows.
- The "Last check" times for AltMount, the provider and lookups ("2 min ago") are not in the fixtures. I reused the indexers' "2 min ago".
- I wrote three lines of copy myself and they need the owner's eye: the Cache description ("Remembered search results…"), the TMDB "About 5 minutes", and the proxy explanation.

## Axe
0 violations on all 23 shots (light and dark, 1440 and 390, all states), and no horizontal overflow. The shared dev server on :5199 broke at times while other directions were half-written, so the shots ran against a private Vite on :5299. That server loads the same `main.tsx` with B to E stubbed, set up in my scratchpad. `npx tsc -p .` shows no errors in `src/directions/A`.
