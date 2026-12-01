# K · Main and rail, sidebar

**Base:** I (Main and rail): its main column + rail grid, the fixed-height section heads and equal row heights that make rail rows line up with main rows, E's look (Bricolage + Public Sans, sage greys, orange accent, wordmark), every option and every search result.
**From G:** only the navigation. A 232px left sidebar with the wordmark at its top, the page list (with "Setup 2 of 3" above it during setup or first run), "1 failing" beside Indexers, and the version with "0.9.2 is available" at the bottom. The search box sits at the top of the content area. There's no top-bar navigation. Below 1024px the sidebar folds into one bar: wordmark plus a Pages menu.
**From H:** the conciseness.

## What H's conciseness changed, screen by screen
- **Everywhere:** body 14px, secondary 13px (H's sizes; I was 15px). Section heads are one line: the title (17px), then a short summary on the same line ("Connections  Checked 2 min ago", "Recent plays  Last 24 hours, 1 did not play", "Your indexers  Failing first"). Page titles are 22px with a one-line summary. Rows are 56px tall, with 16px side and 10px vertical padding (I: 72px, 20px and 16px). Grid gaps are 40px across and 32px down. Buttons are 32px tall.
- **Actions:** quiet text links wherever a button isn't the main action: Open indexers, Set up TVDB, Update password, Change key, Edit, How to update, Clear cache. One primary per area: the strip's "Fix NZBGeek" / "Finish setup", the failing indexer's "Update API key", each required Connect part's "Save and test", and "Next" in the setup rail.
- **Status:** H's **one-line verdict strip** (state icon, verdict in Bricolage, a short reason, its one action at the right end) replaces I's tall band. Main: Connections and Recent plays, with shorter secondary lines ("NZBGeek: login failed", "TVDB not set (optional)"). Rail: Today (Plays 14 / Did not play 1 / Title to video 3.6 s, numbers at 20px instead of 28) beside Connections, and This KaijuFlow (version, what 0.9.2 changes, cache) beside Recent plays. Rail rows sit level with main rows.
- **Indexers:** the aligned table is kept, with tighter rows and shorter lines: "Asked by IMDb, TVDB", "5 min ago", "Search skips it". The failure line is just the message plus "Update API key". Usage meters wrap their number under the label instead of breaking a word. Title lookups: one row each, quiet "Change key" / "Set up TVDB". Rail: Add indexer (inline preset search; the hint now goes to screen readers only) and Advanced (proxy).
- **Connect:** each part's intro moved into its heading line ("1. Usenet provider  From your provider's welcome email", Done or Not done at the right). Padding is 16px, field hints are shorter, and the steps are tighter. Each part ends in a footer bar holding Save and test and its result in words (H's pattern). Rail: setup steps and This step (Passed / Test failed / Needed / Optional, the reason, Next), sticky.
- **Play:** a shorter intro, 36px wording tabs (1 selected), desktop mock in the main column, phone mock in the rail.

## The owner's "fits on the page, doesn't slide left and right"
- **No horizontal scroll:** a check script loads every screen and state at **1280, 1366, 1440, 1920, 1024 and 390**. On each it checks `scrollWidth <= clientWidth` and looks for any element whose right edge passes the viewport. Result: "no horizontal overflow anywhere". Long names, hosts and release names wrap where they don't fit (`overflow-wrap: break-word`). Labels such as "Searches 212 / 2,000" use no-wrap pieces that move to the next line together. Tables have fixed column widths and a flexible name column, so they can't push past the page.
- **Nothing shifts sideways:** the rail sits beside the main column only from 1280px (sidebar plus two columns needs that room). Below that the rail goes under the main column, so no column ever gets squeezed into overflow. The content column has one max width (1120px) and one left edge for every page and state. The check script recorded the search box's x on all 20 screen and state combinations at each width: one value per width (1280 → 264, 1366 → 264, 1440 → 301, 1920 → 541, 390 → 16). The sidebar is 231px everywhere.
- **Scrollbar room:** `scrollbar-gutter: stable` on `<html>` while K is shown, so a page that scrolls and one that doesn't put the content at the same x. The reserved strip takes the theme's background, not white.
- **Overlays:** the search results, page menu and dialogs are absolutely positioned or portalled, so they open over the page. Base UI's dialog scroll lock keeps the gutter, so nothing moves when a dialog opens.

## Checklist (round 3)
| Item | Result |
|---|---|
| Contrast (E's tokens) | Pass: muted 5.9:1 light / 8.6:1 dark, accent text 5.3:1 |
| Focus ring 2px, ≥3:1 | Pass on every stop of the scripted walk |
| Targets ≥24px | Pass: buttons 32px, rows ≥40px, text links 24px |
| Body 14px, labels ≥13px | Pass |
| Type sizes | 22 / 20 (Today numbers) / 17 / 14 / 13 |
| Spacing steps | 4/8/10/12/16/24/32/40 |
| One accent, status in words | Pass |
| Keyboard | Pass: Ctrl+K and `/` focus search; "geek" + Enter focuses NZBGeek's row; "add" opens the inline preset search; ↓ + Enter picks a preset and focuses its key field; Esc returns focus; "proxy", "fix", "clear cache" each land on the right control; a second Esc in search keeps focus in the box |
| AI tells | Pass |
| Neatness | Main tables share one 128px label column (Connections, Recent plays, Title lookups), so their state columns share one edge. The Indexers header and every row share fixed column x's. Rail heads are level with main heads on Status, Indexers and Play |

Still not perfect:
- At 1280 a few recent-play details wrap to two lines, so the rows below them stop matching the rail rows exactly; the head rows still align.
- At 1920 the 1120px content column is centred, which leaves a wide empty band beside the sidebar. That band is the same on every page, as the owner asked.

## Axe
0 violations on all 23 shots (light/dark, 1440/390, every state). Type-check: no errors in `src/directions/K`.

Shots come from a private Vite on :5306 that stubs the other directions, plus two extra shots at 1280 (`indexers-normal-light-1280.png`, `status-error-dark-1280.png`); output in `.shots/K/`.
