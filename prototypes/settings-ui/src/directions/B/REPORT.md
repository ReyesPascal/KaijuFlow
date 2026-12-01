# Direction B: System settings

**Idea.** A settings app you already know how to use: a sidebar of labelled pages, and each page is a set of inset grouped lists, with the label on the left and the state or control on the right. Calm comes from alignment, not decoration. Every state is in words, the one thing that needs doing sits in a tinted note under its row, and there is one button for it.

## Tokens (`tokens.css`, `styles.css`)
- **Font:** IBM Plex Sans Variable. Four sizes only: 26 (page title), 17 (verdict, sheet title), 15 (body), 13 (details, hints). Weights 400/500/600. Numbers use `tabular-nums`.
- **Accent:** teal. Light `#00715f` (buttons, switch on, focus), `#006b5a` (links, selected page). Dark `#1fb19c` buttons with dark text `#0b1a17`, `#3fd8bd` links and focus.
- **Greys:** neutral, from Radix gray. Light: window `#f2f2f1`, sidebar `#fafafa`, groups `#ffffff`, text `#1f1f1f`, muted `#5c5c5c`, separators `#e3e3e1`, control outlines `#8a8a8a`. Dark is its own palette, not an inversion: `#161616` / `#1c1c1c` / `#232323`, text `#ededed`, muted `#b0b0b0`, outlines `#757575`.
- **Status:** ok green, warn amber, danger red, each with a soft background, used only next to words and a shape (check, triangle, octagon, minus, spinner).
- **Radius:** 10px for groups, 12px for sheets, 6px for buttons and inputs.
- **Density:** medium. Rows are at least 52px, buttons 32px (44px under 840px wide), spacing 4/8/12/16/24/32/48.
- **Layout:** a 248px sidebar and a 760px content column (1120px on the Play page). Under 840px the sidebar becomes a top bar with a "Pages" button that opens a bottom sheet. Sheets drop from the top on desktop and rise from the bottom on a phone.

## If only one thing survives
The **grouped row with the state in words on the right, and the fix in a note right under it**. Status, Indexers and title lookups all use the same row, so a stranger learns it once. For example: "Indexers, 4 switched on, 3 answering, ⚠ 1 failing", then "NZBGeek: Login failed… [Fix NZBGeek]".

## Last round's checklist (round 3, from the screenshots)
| Item | Result | What the screenshots show |
|---|---|---|
| Text contrast ≥4.5:1 | pass | axe color-contrast is clean on all 23 shots. Muted text is 6.2:1 on light groups and 7.4:1 on dark ones |
| Control outlines and focus ≥3:1 | pass | Input outline `#8a8a8a` is 3.4:1. The teal 2px focus ring shows on the focused "DrunkenSlug" preset in the sheet |
| Focus ring 2px, never hidden | pass | `:focus-visible` gives a 2px outline. Rows use an inset ring so the group's overflow does not clip it |
| Targets ≥24px (44px on phone) | pass | Desktop buttons are 32px and phone buttons 44px ("Clear cache", "Save and test"). The switches are 40×24 |
| Body 15px, inputs 16px on phone | pass | |
| At most 3–4 type sizes | pass | 26/17/15/13 |
| One accent hue | pass | Teal only. Amber and red appear only as status |
| Status in words, not colour alone | pass | "Failing", "Switched off", "Answering, slow (4.8 s)", "Not answering", "Cannot start yet" |
| No horizontal scroll at 390px | pass | No overflow on any shot |
| Empty, error and loading designed | pass | Empty Status shows a setup list ("Continue setup"; "Try it and install: Cannot start yet"). Error shows AltMount's message with "Not checked while AltMount is down". Loading rows say "Checking…" |
| Save tests and says the result in words | pass | Provider in the error state: "Login failed: the server rejected the password." (after about 600 ms, in a `role=status` region) |
| Keyboard: Tab, Escape returns focus, `/` | pass | Checked with a Playwright walk. On Indexers, `/` opens Add indexer with the search focused, ↓ moves into the list, and Escape returns focus to "Add indexer". Escape on the edit sheet returns focus to "Update API key". On Connect, `/` focuses the indexer search |
| ← → not intercepted | pass | Only the Play page's variant tabs and the preset list use arrow keys, and only while focus is inside them |
| AI tells (frontend-design list) | pass | No ALL-CAPS eyebrows, no gradients or glow, no shadows on static blocks (only sheets float), no icon tile per row, no `→` in buttons, no cream or terracotta. Icons appear only in the nav, always with a label |
| One bold thing | partial | This direction spends almost no boldness on purpose; the verdict line with its shape is the strongest element. If the owner wants a memorable moment, it should come from another direction (E's mark) |

Items I'd still flag:
- On a phone the Connect page is long (about 3,000px), because all four blocks sit on one page as the brief asked. It still reads well, but one block at a time might suit a phone better.
- The Play-page mock uses hard-coded neutral greys (inline hex), on purpose, so it stays outside B's tokens as the brief asks.
- "Change key" and "Add key" on Indexers → Title lookups are dead buttons. The TMDB and TVDB walkthroughs are built on the Connect page only.

## axe
0 violations on all 23 shots (light and dark, 1440 and 390, all states), and no horizontal overflow.

Note for the lead: while I built B, the shared dev server on :5199 was showing Vite's error overlay, because other directions imported files that did not exist yet, and their edits kept reloading the page. So B was shot from a private Vite on :5201 that maps A, C, D and E to B. It used a copy of `scripts/shoot.mjs` with retries, kept in my scratchpad. Nothing outside `src/directions/B/` was changed. Run `node scripts/shoot.mjs B` again once all five build.
