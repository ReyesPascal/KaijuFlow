# Brief: round 2, five merged variants (F–J)

Read `M-BRIEF.md` first: the owner's verdict and the base recipe (all of E's options, brand and look; A's neatness; D's search box in the top bar without keyboard-first chrome). The owner then asked for **five prototypes based on that**, not one. All five share the recipe and differ on a few structural choices, so the owner can compare within the space they like. Same rules as BUILDER-BRIEF.md (write only in your folder, no npm install, no commit, keyboard-complete, light and dark, tokens, no slop).

| Key | Folder | Name | Navigation | Verdict on Status | Below the verdict | Density |
|---|---|---|---|---|---|---|
| F | `src/directions/M/` | Top bar, tables | E's top bar + search | E's big verdict band | Everything in A-style aligned tables (label / state / action) | E's medium |
| G | `src/directions/G/` | Sidebar | A's left sidebar, with E's wordmark at its top and the search box at the top of the content | E's big band, inside the content area | A-style aligned tables | E's medium |
| H | `src/directions/H/` | Compact | E's top bar + search | A compact one-line verdict strip (E's colours and type, not a band) | A-style tables, more on screen | A's dense (13–14px) |
| I | `src/directions/I/` | Main and rail | E's top bar + search | E's big band | A fixed two-column grid: main column (connections, recent plays) and a narrow right rail (today, version, cache) whose rows align to the main column's grid; on narrow screens the rail goes under, cleanly | E's medium |
| J | `src/directions/J/` | Aligned cards | Sidebar like G | E's band | E's cards kept (one per area and per indexer, with usage meters) but in a strict aligned grid: equal widths, same inner layout, state and action in the same place on every card | E's medium |

Name your module "<Key> · <Name>" (e.g. "G · Sidebar"). Start by copying E's files (`src/directions/E/`) into your folder and renaming the token prefix to your key; F's builder already has `src/directions/M/` in progress and keeps it.

**Dev server:** the shared one on :5199 shows an error overlay while any builder has a half-written file. Shoot your folder from a private Vite on your own port (F 5301, G 5302, H 5303, I 5304, J 5305) whose `main.tsx` stubs the other directions, kept in your own scratchpad, with a copy of `scripts/shoot.mjs` pointed at it; output to `.shots/<Key>/`.

Loop: 2–3 rounds of shoot, read PNGs, checklist (KF UI build tools Part 2) + the neatness pass from M-BRIEF; `npx tsc -p .` clean for your folder. Report `src/directions/<folder>/REPORT.md`, then the line `DONE` to `/tmp/claude-1000/-home-brain-code-KaijuFlow/9786a13d-82c5-4191-bf54-1ad0dd4c0707/scratchpad/proto-<Key>-done.txt`.
