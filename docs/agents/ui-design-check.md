# The settings app's design check

Each page ticket of spec #323 runs this loop before the owner sees its page: screenshots, read against the checklist below, then a fresh reviewer agent reads them too. It is not a pass/fail test; the browser suite `tests/integration/ui-shell.mjs` is (axe, keyboard, overflow and content x on every page, run by `npm run test:integration -- ui-shell`).

## Taking the shots

```
npm run build && npm run build:ui
systemd-run --user --scope -q -p MemoryMax=6G -p MemorySwapMax=0 bash -c "npm run ui:shots"
```

- Shots of every page at 1440 and 390 in light and dark, plus 1280 light and 1920 dark, land in `ui/.shots/` (gitignored), named `<page>-<theme>-<width>.png`, with `summary.json` (content x, overflow, axe per shot). `npm run ui:shots -- /indexers /usenet` shoots only those pages; `-- --out <folder>` writes elsewhere.
- A page that needs a signed-in viewer is signed in by the script's `before` (a user made through the API, its token where the app reads it). A page's extra states are in its `states` and shot after the page as `<page>-<state>-<theme>-<width>.png` (Results: `results-draft-…`, with Unsaved changes).
- The script starts the real server from a throwaway copy of `dist/` and `ui/dist/` with the browser suite's fakes on loopback (`tests/integration/ui/world.mjs`), so it never touches `config/`, the test folder or a test copy. A page that needs a state (a failing indexer, setup half done) sets it up through the world's fakes or the API in the page's own shot step.
- It needs Playwright's Chromium: `npx playwright install chromium-headless-shell` once.

## The checklist (from prototype K's REPORT.md)

Read every shot against each line; write what fails in the ticket's report.

| Item | Pass when |
|---|---|
| Colour | Only role tokens (`ui/src/app/tokens.css`); the build's colour check passes. One accent (orange); every state also said in words, never by colour alone. |
| Contrast | Text 4.5:1, large text and control borders 3:1, in light and dark (axe in the shots' summary is clean). |
| Focus | A 2px ring, at least 3:1, on every control the keyboard reaches; Escape closes what's open and focus goes back to what opened it. |
| Targets | Buttons 32px tall, rows at least 40px, text links 24px. |
| Type | Body 14px, secondary 13px, section heads 17px on one line with a short summary, page titles 22px; Public Sans for text, Bricolage Grotesque for headings. |
| Spacing | Steps of 4/8/10/12/16/24/32/40; grid gaps 40px across, 32px down; table rows about 56px with 16px side padding. |
| Layout | Sidebar 232px from 1024px, folded into one bar with a Pages menu below; content column at most 1120px with one left edge on every page (content x per width in the summary: one value each); the rail beside the main column from 1280px, under it below; rail heads level with main heads. |
| No sideways movement | No shot scrolls sideways at any width; long names wrap; tables have fixed columns and a flexible name column; overlays open over the page. |
| Actions | One primary button per area; quiet text links for the rest. |
| Saving | A switch says "Saved"; a connection form says its test result in words beside it and keeps what was typed on failure; Results is a draft with an "Unsaved changes" bar; removing offers Undo. No `alert()` or `confirm()`. |
| Words | Every state, error and empty page says what is going on and what to do, in the GLOSSARY's words; no "Usenet Ultimate", crown, Discord, Ko-fi or upstream GitHub. |
| Motion | 100–300ms on one decelerate curve, none with reduced motion. |
| AI tells | No gradients, glows, emoji headings, identical glowing cards or filler copy. |
