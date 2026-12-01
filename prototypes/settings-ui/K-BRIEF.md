# Brief: variant K, the owner's pick from round 2

Owner's verdict on F–J (their words): "I like main and Rail the best, but I like how Compact has some of the features more concise, you know, and professional. And the one thing I like about Sidebar is how the sidebar is on the left, and that's it."

Build K in `src/directions/K/` (only there; same rules as BUILDER-BRIEF.md and ROUND2-BRIEF.md; private Vite on port 5306 to shoot; output `.shots/K/`):
- **Base: I (Main and rail).** Copy `src/directions/I/`, rename the token prefix to `k`. Keep its main column + right rail grid, its look, fonts, colours, wordmark, and every option.
- **Navigation from G (Sidebar):** the left sidebar with the wordmark at its top, page list, "1 failing" count and version at the bottom, exactly like G. The search box sits at the top of the content area as in G. No top bar navigation. Nothing else from G.
- **Conciseness from H (Compact):** study H's screens and code and bring over what makes it concise and professional: the one-line verdict strip with its action instead of the tall band; a section's summary on one line (e.g. "Today 14 plays, 1 did not play, median 3.6 s"); quiet text-link actions where a button is not the main action, one primary button per area; tighter row height and spacing while keeping I's readable text size (body 14–15px); shorter labels and secondary lines. Apply it to all four screens, not just Status.
- Name: "K · Main and rail, sidebar". Play screen: tabs 1–5, 1 selected.
- Loop 2–3 rounds (shoot, read PNGs, checklist + neatness pass, compare with `.shots/I`, `.shots/H`, `.shots/G`), `npx tsc -p .` clean. Report `src/directions/K/REPORT.md`, then `DONE` to `/tmp/claude-1000/-home-brain-code-KaijuFlow/9786a13d-82c5-4191-bf54-1ad0dd4c0707/scratchpad/proto-K-done.txt`.

## Added by the owner while you build
"Make sure it fits on the page and doesn't like slide the left and the right." So:
- No horizontal scrolling at any width: check 1280, 1366, 1440, 1920 and 390 wide (add those widths to your private shoot copy and check `scrollWidth <= innerWidth` on every screen and state). Long names, URLs and release names wrap or truncate with the full text on hover; tables never push past the page.
- Nothing shifts sideways between pages or states: the sidebar and the content column stay at the same x on every screen (same max width, same left edge); reserve the scrollbar's room (`scrollbar-gutter: stable` on the scrolling element) so a page that scrolls doesn't jump left compared with one that doesn't; drawers and dropdowns open over the page, never push it.
