# Direction E: Brand-forward (report)

**The idea.** One bold thing: the KaijuFlow wordmark, a heavy condensed Bricolage Grotesque whose "i" carries a small orange ▶ in place of its dot. Everything else is calm: Status opens on a big verdict band that says the state in one sentence and gives one action. Below it are plain rows, with cards used only where the items inside are mixed.

## Tokens (`tokens.css`)
- **Font:** Bricolage Grotesque Variable for headings, the verdict and the wordmark (the wordmark at `font-stretch: 75%`, weight 800). Public Sans Variable for text. Body text is 15px (medium density). Small text is 13px, section headings 20–22px, page titles 34px, and the verdict 44px (34px on a phone).
- **Accent:** Radix orange-9 `#F76B15`, with dark ink text on it (5.5:1). Links and focus use a darker orange `#B84300` in light (5.2–5.4:1) and `#FF9A52` in dark (8.4–9:1). It deliberately isn't the cream-and-terracotta look.
- **Greys:** Radix *sage* (grey with a little green), so the warm accent stands out against cool greys. Light: bg `#F7F9F8`, surface `#FBFDFC`, text `#1A211E` (16:1), muted `#5F6563` (5.8:1), control borders `#868E8B` (3.3:1). Dark is built from the dark sage scale, not inverted: bg `#101211`, surface `#171918`, muted `#ADB5B2` (8.4:1), control borders `#6F7A76` (4.0:1).
- **Status colours:** jade, amber and red, each with a soft background. Every pairing passes 4.7:1 or better. Status is always given in words plus an icon shape, never by colour alone.
- **Radius:** 10px on cards and dialogs, 6px on controls, round switches. Shadows only on things that float (dialogs, the menu).
- **Spacing:** a 4px grid. Rows are 44px or more; buttons are 36px tall with 44px nav targets.
- **Player mock:** neutral greys (`--e-mock-*`) and the system font, whatever the theme.

## What I'd keep if only one thing survives
**The verdict band.** The home page leads with one big sentence in the display face, tinted by its state, with one action under it ("Fix NZBGeek", "Finish setup", "Check again"). A phone that opens Status gets the answer before anything else. The wordmark is the runner-up: it's cheap, it's typographic, and the ▶ dot ties the brand to the "KaijuFlow ▶ Play" entry.

## Layout per screen
- **Frame:** a top bar with the wordmark and the 7 pages (current page underlined in orange). Below 1024px the page list becomes a "Pages" menu button (Base UI Menu, Escape closes it).
- **Status:** the verdict band, then two columns. On the left: Connections (one row per area: name, state in words, detail, one action only where something needs doing) and Recent plays (the failed play tinted, with its reason). On the right: Today's three numbers, Version with "0.9.2 is available", and Clear cache with an inline "Cache cleared".
- **Indexers:** one card per indexer with on/off, health in words, "Checked …", and usage meters ("41 of 450", turning amber above 80%), plus what Kaiju Search asks it by. The failing indexer sorts first, spans the full width, has a red border, and has a red footer with the message and "Update API key". The off indexer is shown muted ("Switched off. Kaiju Search skips it."). "Add indexer" opens a dialog with the searchable preset list, ↑/↓ inside it, and "Not in the list? Enter it manually". `/` opens it with the search focused. Title lookups (TMDB needed, TVDB optional, each with a dialog holding its numbered steps, plus a PIN field for TVDB). The indexer proxy sits under a closed "Advanced".
- **Connect:** a 3-step bar (Done / Now / "Locked until Connect works"), then 4 blocks in order: Usenet provider, TMDB key (walkthrough, test), first indexer (inline searchable presets, key only, test search), and TVDB marked Optional (steps, key, PIN). Each Save shows "Testing…" and then the fixture result after 600 ms, in a polite live region. The footer says "Still needed: …" and "Next: Try it and install" stays disabled until all three pass.
- **Play:** tabs 1–5, a desktop mock next to a 360-wide phone mock, and the Play entry placed among the Source rows by its `position`.

## Last round's checklist (round 3, from `.shots`-style PNGs, light and dark, 1440 and 390)
| Item | Result |
|---|---|
| Text contrast ≥4.5:1 (body aims for 7:1) | Pass. Body text is 16:1 light and 15:1 dark; the lowest is muted text at 5.6:1 on bg (light) and ok-on-ok-soft at 4.7:1. Computed from the tokens. |
| Control borders, focus ≥3:1 | Pass. Control borders 3.3:1 light and 4.0:1 dark; the switch's on-border uses the dark orange. Partial: the meter fill in light is the dark orange (≥5:1); the bright `#F76B15` is used only as a fill with text on it. |
| Focus ring 2px, never hidden | Pass. Seen in `k-focus-light.png`: an orange 2px ring with 2px offset around the NinjaCentral switch. |
| Targets ≥24px | Pass. Buttons 36px, nav 44px, list rows 44px, switches 24×40. Quiet link-buttons are 24px tall (the floor). |
| Body 14px+ desktop, 16px inputs on phone | **Partial.** Body is 15px. Inputs are 15px, not 16px: one size everywhere, so that iOS zoom doesn't apply to a desktop-first prototype; this would change in the real build. |
| Spacing only from 4/8/12/16/24/32/48 | Pass, apart from Tailwind steps 5/7 (20px, 28px card padding) and 10/12 (40px, 48px section gaps), which are all on the 4px grid. |
| At most 3 type sizes per screen | **Fail by design.** A screen has 13 / 15 / 20 / 34–44px: brand-forward needs a display size on top of the 3 working sizes. |
| One accent hue | Pass: orange only. Amber is used only for "needs a look" and is always in words. |
| Status in words too | Pass: "Connected", "Failing", "Did not play", "Switched off…", "Not set up", "Checking…", each with an icon shape. |
| Motion 100/200ms, reduced motion respected | Pass. 100ms on controls, 200ms on dialog and menu, the spinner only while checking, and all of it switched off under `prefers-reduced-motion`. |
| No horizontal scroll at 390px | Pass. `overflowX` is false on every page in `axe.json`. Long URLs and release names wrap. |
| AI tells (glow, gradient text, icon tile per card, ALL-CAPS eyebrows, hype copy, `A · B · C` meta, `→` on buttons, shadow on static blocks) | Pass: none. The `·` characters in the player mock come from the fixtures. The one thing to watch is the indexer cards, which repeat in a grid as the brief asks; the failing and off cards break the pattern. |
| Keyboard | Pass (Playwright walk). Tab order: wordmark → 7 pages → Add indexer → card switch → Update API key …. `/` focuses the preset search. Escape closes a dialog and returns focus to its opener ("Add indexer", "Update API key"). ← → aren't intercepted except ↑/↓ inside the preset list. |
| Every screen in the full frame, with all 4 states | Pass: normal, empty (first run with "Finish setup"), error (AltMount down, provider and TMDB failing), loading ("Checking…" in words plus skeletons). |

## axe
**0 violations** on all 23 captures. Rounds 1–2 found and fixed: `label-content-name-mismatch` on the wordmark link, `heading-order` (h3 cards → h2), and `scrollable-region-focusable` (scroll boxes in the player mock removed).

**Note for the lead:** the shared dev server on :5199 kept reloading (other builders' edits, and D failed to build at one point), so `scripts/shoot.mjs` crashed with "Execution context was destroyed". I shot instead against a private Vite server on :5288 with directions A–D stubbed and HMR off. That server's config and the script copies are in my scratchpad; nothing in the shared folder was changed. Captures are in `/tmp/claude-1000/-home-brain-code-KF-wt-proto-prototypes-settings-ui/5dcfbd85-3418-4390-9ad0-b58d6c0380cc/scratchpad/shots/E/`. Run `node scripts/shoot.mjs E` once the shared server is quiet to put them in `.shots/E/`.

`npx tsc -p .` passes for `src/directions/E/` (at the time of the last run, the only errors were in direction A).
