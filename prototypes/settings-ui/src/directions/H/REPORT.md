# H · Compact

**Idea.** E's brand and options (wordmark, top bar, Bricolage Grotesque + Public Sans, sage greys, orange accent, every section and action E has) at A's density and neatness. The verdict is a one-line strip, not a band, so more fits on the first screen. At 1440×900 the whole Status page (verdict, four connections, six plays with today's numbers, version and cache) fits in about one and a half screens. E's Status needed about two.

## What H takes from where
- **From E:** the wordmark (play-triangle dot), top bar with page links and the orange underline, fonts, all tokens (renamed `--h-*`), the Play page with its five tabs (1 selected by default), every option. That means the Status actions (Fix NZBGeek, Finish setup, Check again, Update password, Set up TVDB, How to update, Clear cache) and the Indexers dialogs (Add with preset search and Enter manually, Edit, TMDB/TVDB walkthroughs with PIN). It also keeps the proxy under Advanced and the four Connect blocks with Save and test.
- **From A:** aligned tables with a label column, a state column in words, a quiet column (last check, when) and a right-aligned action column. One box style (1px border, 10px radius, surface), a grey header row, the failing row tinted, usage meters inside table cells, and "asked by" chips.
- **From D:** the search, as a plain box in the top bar ("Search pages, indexers, settings…"). Click it, `/` or Ctrl+K / ⌘K focuses it. Results drop down grouped as Pages, Indexers, Settings and Actions. ↑ ↓ moves, Enter goes, Esc closes. Results can open the right dialog on arrival: an indexer opens its Edit dialog, "TMDB key" opens the walkthrough, "Indexer proxy" opens Advanced, "Add indexer" opens the Add dialog and "Clear cache" focuses the button. When a dialog opened this way closes, focus goes back to the search box. There are no key hints in the UI, no palette and no G-shortcuts.

## Tokens and density
- Body 14px/20px; secondary 13px. Bricolage 22px for page titles, 17px for section titles and the verdict. Four sizes in all.
- Table cells have 8×12px padding, buttons are 32px high (44px under 640px), inputs 36px (44px and 16px text on phones). Spacing is 4/8/12/16/24.
- Colours are E's, unchanged: sage greys, orange `#f76b15` for primary buttons with dark ink text, `#b84300` (light) and `#ff9a52` (dark) for links and focus, and jade/amber/red for status only.

## Neatness pass (last round)
- **One left edge:** the wordmark, verdict strip, section titles, page titles and every table start at the same x (the 1180px wrap, 20px gutter).
- **Status:** all three tables share one column grid: Area/Title/Item 180px, State fills, Last check/When 140px, Action 170px right-aligned. "State" starts at the same x down the page, and "Last check" lines up with "When".
- **Indexers:** the indexer table and Title lookups share the 230px Name column, so State starts at the same x in both. Actions are always in the last column, right-aligned, and the single primary is "Fix API key" on the failing row.
- **Connect:** the four forms share a 200px label column, so every field starts at the same x. Save and the result in words sit in the same footer row of each box. "Done" is at the right end of each section title.
- **Phones (390):** table rows become blocks. Cells lose their column names except the usage cells; time and "when" become small muted text. On Indexers, the two usage cells sit side by side, then the switch and the action. Nothing scrolls sideways.

## Checklist (round 3)
| Item | Result |
|---|---|
| Text contrast ≥4.5:1, controls and focus ≥3:1 | pass (E's audited tokens; axe color-contrast clean on all shots) |
| Focus ring 2px, visible | pass (orange `:focus-visible` ring; the active search result also gets a 2px inset ring) |
| Targets ≥24px desktop, 44px phone | pass |
| Body 14px desktop, 16px in phone inputs; ≤4 type sizes | pass |
| One accent hue; status always in words | pass ("Failing", "Off", "Not answering", "Did not play", "Checking…") |
| Empty, error and loading states | pass (Finish setup strip and "Not checked" cells; AltMount error with "Check again"; "Checking…" rows with skeleton meters) |
| Save tests and reports in words | pass (fake 600 ms; provider error state: "Login failed: the server rejected the password.") |
| Keyboard | pass, checked with a Playwright walk: `/` and Ctrl+K focus the search; "geek" then Enter opens Edit NZBGeek; Escape returns focus to the search box. The Add dialog's search takes focus; arrow keys move only inside the search results and the preset list |
| No horizontal scroll at 390 | pass |
| AI tells | pass: no gradients or glow, shadows only on things that float (dialogs, menus, results), no ALL-CAPS eyebrows, no icon tiles, no `→` in buttons |

Still open, by choice:
- On a phone the Connect page is long, as in E, because the four blocks stay on one page.
- The Status empty state shows AltMount "Connected" because KaijuFlow sets AltMount up itself. That wording is E's.
- The switcher shows "H · H · Compact": the brief asked for the module name "H · Compact", and the switcher adds the key in front.

## axe
0 violations on all 23 shots (light and dark, 1440 and 390, every state); no horizontal overflow. The shots came from a private Vite on :5303 that stubs the other directions; the config and the shoot-script copy are in my scratchpad.
