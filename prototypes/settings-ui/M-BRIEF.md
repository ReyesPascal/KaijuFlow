# Brief: build direction M (merged), from the owner's verdict

The owner rated the five directions. Verdict (their words):
- "I only like console and brand forward. Brand forward being the #1 choice." E got 👍 on all six traits.
- "What I like about console and brand forward is I like all the options that brand forward has that console doesn't. So I like to keep all that, but I like how console is more neat and not all over the place."
- About D: "I like the search but not how it was set up keyboard first."

## Build M in `src/directions/M/` (only there; same rules as BUILDER-BRIEF.md: no edits outside it, no npm install, no commit)
- **Start from E** (copy its files into M and rename the token prefix): keep every option, section, action and piece of information E has, its wordmark, top bar, Bricolage Grotesque + Public Sans, colours and verdict band.
- **Make it as neat as A (Console).** Study A's screens and code. What "neat, not all over the place" means here: one content width and one left edge that everything aligns to; information in aligned rows and columns (A's table rhythm: a label column, a state column, a right-aligned action column) rather than blocks of different shapes scattered side by side; one box style, used the same way everywhere; consistent spacing steps; a predictable place for each kind of thing (state in words in the same column, actions always at the right end of a row, one primary button per area); no stray side column that wraps under on narrower screens; fewer sizes and weights. Keep E's verdict band and personality; tidy everything below it. Check E's Indexers and Connect screens especially and line them up like A's.
- **Add D's search, without the keyboard-first setup.** A search box in E's top bar ("Search pages, indexers, settings…"); click it, `/` or Ctrl+K focuses it; results drop down under it grouped (Pages, Indexers, Settings, Actions) and Enter/click goes there. Study `src/directions/D/Palette.tsx`. No key hints scattered in the UI, no G-then-letter shortcuts, no hint bar at the bottom.
- **Play screen:** keep the five wording tabs, with 1 selected by default.
- Name the module "Merged (E + A neatness)".

## Loop and report
`node scripts/shoot.mjs M` (the shared server on :5199 is quiet now; M is the default direction); read the PNGs; pass/fail against the checklist (KF UI build tools Part 2) **plus a neatness pass**: for each screen, name every left edge and column, and fix anything that doesn't line up. Compare side by side with E's and A's shots in `.shots/E` and `.shots/A`. 2–4 rounds. `npx tsc -p .` must pass. Write `src/directions/M/REPORT.md` (what you kept from E, what neatness rules from A you applied, the search, checklist, axe), then the line `DONE` to `/tmp/claude-1000/-home-brain-code-KaijuFlow/9786a13d-82c5-4191-bf54-1ad0dd4c0707/scratchpad/proto-M-done.txt`.
