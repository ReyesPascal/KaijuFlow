# Direction C: Document

**Idea.** The settings app reads like a short, well-edited page: no sidebar, the page list as plain tabs under the name, one centred reading column. Every page opens with a sentence that says how things stand ("Everything plays. One indexer is failing.") and the one thing to do about it, then short headed sections with no boxes.

## Tokens (`tokens.css`)
- **Font:** Atkinson Hyperlegible Next, 16px body, line height 1.55. Three sizes only: 32 (the page's opening sentence; 26 on a phone), 20 (section heads), 16 (everything else; hierarchy by weight 650 and the muted colour).
- **Accent:** one deep green, `#1b6942` light / `#67c491` dark, for links, the current tab's underline, switches and the single primary button per screen. Status colours (ok green, warn amber `#7f5200`, danger `#ae2516`) appear only as soft tags that always carry words.
- **Greys:** warm, but not cream: bg `#f8f7f4`, text `#1d1c19` (16:1), muted `#57544d` (6.9:1), hairline `#dedad2`, control border `#8a857b` (3.5:1). Dark rebuilt on `#1a1916` with text `#edebe6` and muted `#aaa69d`.
- **Radius:** 6px controls, 4px tags. No shadows anywhere.
- **Density:** airy. 48px between sections, 16px row padding, 44px targets for buttons and inputs.
- **Focus:** 2px solid ring in the text colour with 2px offset (16:1 on the background), not the accent, so it never hides on green.

## What to keep if only one thing survives
The **verdict sentence on top of Status**, with a 4px bar in the state's colour, followed by one line naming the problem and one link that fixes it ("NZBGeek cannot log in: the indexer rejected the API key. Fix NZBGeek"). It is what a phone shows first and answers "does it work?" in words before any detail. Close second: GOV.UK-style task list for setup, with a "Continue" button that's never disabled. Pressing it early lists what is still missing, each item linking to its section.

## Screens
- **Status:** verdict, then Connections as a summary list (label, state tag in words, one detail line, an action only where something needs doing), Today as one sentence, Recent plays (the failed one tagged "Did not play" with its reason), This KaijuFlow (version, "0.9.2 available", Clear cache with an inline "Cache cleared."). Empty = setup task list + Continue setup; error = AltMount down with its fixture message, plus provider and TMDB failures with their fix links; loading = every state reads "Checking…".
- **Indexers:** headed list, each with health in words, an on/off switch (inline "Switched off"), downloads/searches "41 of 450", "Searched by", last check. The failing one has a red-ruled message, the fix in words and the page's only primary button, "Change API key", which opens an edit form right there in the list. Add indexer opens in place: a searchable preset list (`/` focuses it, ↓/↑ move through it), then only the key; "Enter it manually" as the fallback. Title lookups (TMDB works, TVDB optional with steps and PIN) and the proxy under a closed "Advanced".
- **Connect:** step 2 of 3, task list (step 3 "Cannot start yet" with the reason), then provider form, TMDB numbered walkthrough, first indexer from presets, TVDB optional with PIN. Each part has its own secondary "Save and test" (600 ms, fixture result in words, field marked invalid on failure) and a Done / Not working / Not done tag by its heading.
- **Play:** neutral grey list mock at desktop and 360px side by side, variant tabs 1–5, the entry placed first or second as the fixture says.

## Last round's checklist (round 3)
| Item | Result |
|---|---|
| Text contrast ≥4.5:1, body aims 7:1 | Pass: body 16:1, muted 6.9:1 light / ~7.5:1 dark, link green 6.3:1 |
| Control borders and focus ≥3:1 | Pass: input border 3.5:1; focus ring 16:1 |
| Focus ring 2px solid, never hidden | Pass: keyboard walk shows `outline: solid 2px` on every stop; no sticky bars |
| Targets ≥24px (44 on buttons/inputs) | Pass: buttons and inputs 44px; text links ≥24px; preset rows 40px |
| Body 16px, inputs 16px | Pass |
| Spacing from 4/8/12/16/24/32/48/64 | Pass, except the 40px top padding above setup sections and 2px gaps inside tags |
| ≤3 type sizes per screen | Pass: 32/20/16 (the 360px play mock uses its own 13–18px; it stands in for a player) |
| One accent hue | Pass: green; amber and red only in tags and error rules, always with words |
| Status always in words | Pass: every tag is a word ("Answering", "Failing", "Did not play", "Cannot start yet") |
| Motion 100/200ms, reduced motion | Pass: switch 100ms, chevron 200ms, spinner; all off under reduced motion |
| No horizontal scroll at 390 | Pass (shoot reports no overflow) |
| Keyboard: Tab reaches all, Esc closes and returns focus, `/` searches | Pass (scripted walk: Change API key → edit → Esc → focus back on the button; `/` → preset search; ↓ → NZBGeek; Enter → key field; Esc closes Add → focus on "Add indexer") |
| AI tells: no glow, gradient, card grid, icon tiles, ALL-CAPS eyebrows, shadows, hype, `→` on links, mono labels | Pass. Middle dots only inside the fixture's stream rows (the player's text, not this UI) |
| Cream + serif + terracotta / broadsheet | Pass: sans, green accent, near-neutral warm grey; hairlines are used only between list rows, not as newspaper columns |

Still weak, by choice or by limit:
- On a phone the seven tabs wrap to two lines. That's acceptable but not elegant; a real build might move Account and Install into a "More" link.
- The long indexer name pushes its switch onto its own line on a phone, which reads slightly loose.
- In the preview, the "Edit" link under every indexer is repetitive. A real build could make the name itself the edit link.
- The setup page is long (four sections in one column). That's the cost of the document form, and the task list on top is there to orient you.

## Axe
0 violations on all 23 shots (light/dark, 1440/390, normal/empty/error/loading), no horizontal overflow.

Note for the lead: while others were building, the shared dev server on 5199 kept showing Vite's error overlay (other directions importing files that don't exist yet), so `scripts/shoot.mjs` crashed mid-run. I shot C from a private Vite instance on port 5303 that stubs A, B, D and E, and from a copy of the shoot script that retries. Both live in my scratchpad, not in the repo, and `.shots/C/` is the normal output. Type-check: `npx tsc -p .` has no errors in `src/directions/C`. The remaining errors are in A and E (missing `./Play` and a type comparison).
