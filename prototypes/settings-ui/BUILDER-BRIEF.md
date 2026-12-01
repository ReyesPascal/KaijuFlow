# Brief: build one direction of KaijuFlow's settings UI prototype

You build **one** direction (your letter is in your prompt) of a throwaway prototype. The owner will flip through 5 directions and say what they like in each; the liked traits get merged into the real design. Your job is to make your direction the best possible version of its idea: professional, calm, easy, and nothing like "AI slop".

## Where you work
- Worktree `~/code/KF-wt-proto`, branch `prototype-settings-ui`, folder `prototypes/settings-ui/`.
- **Write only inside `src/directions/<X>/`.** Don't touch `src/shared/`, `src/main.tsx`, `index.css`, `package.json`, other directions, or anything outside this folder. Don't run `npm install`. Don't touch branch `frontier-1130` or `~/code/KF-wt-merge`.
- The dev server is already running at http://localhost:5199/ (`?d=<X>&s=status|indexers|connect|play&state=normal|empty|error|loading&theme=light|dark`). If it is down, start it with `npm run dev` in the folder (in the background).
- Don't commit; the lead commits.

## Read first
1. Load the skills `frontend-design:frontend-design` and `anthropic-skills:hig` (the Skill tool) and follow them.
2. `~/kaijuflow-notes/reports/KF UI build tools.md` (Part 3: your direction's row; Part 2: the review checklist), `~/kaijuflow-notes/reports/KF UI design.md` (sections 1–4 and 7: layout, feedback, AI tells, the numbers, first run).
3. `~/kaijuflow-notes/grill-settings-ui.md`: the owner's decisions. The UI must be **much smaller** than today's: only the settings listed there exist.
4. `src/shared/types.ts` (your contract: export a default `DirectionModule`), `src/shared/fixtures.ts` (all data and wording: use it, don't invent other data), `GLOSSARY.md` in `~/code/KaijuFlow` (words: Source, Play entry, Head start, Play-time check).

## The five directions (build yours, stay out of the others' lanes)
| | Name | Navigation and layout | Status page | Indexers page | Density, font, colour |
|---|---|---|---|---|---|
| A | Console | Narrow left sidebar, full-width content | A table: area, state in words, last check, action | Sortable table; a row opens a side drawer | Dense (13–14px), **Public Sans**, cool grey, blue accent, 4px radius, hairlines |
| B | System settings | Sidebar with labelled icons; inset grouped lists, label left, control right | Grouped list, one status line per area | Grouped rows; "Add indexer" row opens a sheet | Medium (15px), **IBM Plex Sans**, neutral grey, teal accent, 10px radius |
| C | Document | No sidebar; top tabs; one centred column | One-sentence verdict, then short sections | Headed list with inline edit; setup uses a GOV.UK-style task list | Airy (16px), **Atkinson Hyperlegible Next**, warm grey, green accent, few boxes |
| D | Keyboard-first | ⌘K / Ctrl+K command palette is the main way to move; master-detail split | Two panes: areas left, detail right | List left, live form right, test result inline | Dense, **Inter**, true neutral grey, indigo accent, visible key hints |
| E | Brand-forward | Top bar with a KaijuFlow wordmark you draw (typographic or simple SVG; no crown, nothing from "Usenet Ultimate"); wide cards only where items are mixed | A big verdict band under the mark, then the areas | Cards per indexer with a small usage meter | Medium, **Bricolage Grotesque** for headings + **Public Sans** for text, tinted greys, warm accent; the mark is the one bold thing |

Fonts are installed: `import '@fontsource-variable/<public-sans|ibm-plex-sans|atkinson-hyperlegible-next|inter|bricolage-grotesque>';`. Icons: `lucide-react`, always with a text label. Accessible controls: `@base-ui/react` (Switch, Field, Input, Combobox, Dialog, Menu, Tabs, Tooltip, Collapsible…; docs https://base-ui.com/llms.txt), styled by you. Colours: `@radix-ui/colors` (import the CSS scales you need, e.g. `@radix-ui/colors/slate.css` and `slate-dark.css`, which define `--slate-1`…`--slate-12`; dark ones apply under `.dark-theme`, so map them yourself onto `[data-theme=dark]`) or hand-set values that pass contrast.

## Tokens
Put ~20 role tokens in `src/directions/<X>/tokens.css`, scoped to your direction (`[data-direction="<X>"] { --x-bg … }` and `[data-theme="dark"] [data-direction="<X>"] { … }`): bg, surface, raised, text, text-muted, border, border-strong, accent, accent-text, on-accent, ok, warn, danger (+ their soft backgrounds), focus, radius, font. Components use only these (Tailwind arbitrary values like `bg-[var(--a-surface)]` are fine), never Tailwind's palette (`slate-500`, `zinc-…`) or stray hex. Light and dark both designed, dark rebuilt not inverted. The page `body` background must come from your tokens (set it on your root element, full height).

## The four screens
Every screen shows the **full app frame** (your navigation with the real page list: Status, Indexers, Usenet, Results, Playback, Install, Account) so nothing is judged in a vacuum. Pages other than the four can be a one-line stub. Handle `state`: `normal`, `empty` (first run: nothing set up yet), `error` (fixtures' `errors`, `verdict('error')`), `loading`.

1. **status** (the home page, also what a phone opens on): the verdict in words (`verdict()`), AltMount, Usenet provider, indexers (one failing), title lookups, recent plays (one failed, with its reason), today's numbers, version with "0.9.2 available", a Clear cache button. Calm: the state of each area in words, one action where something needs doing.
2. **indexers**: the 5 fixture indexers (health in words, downloads/searches used of the limit where known, what Kaiju Search asks it by, on/off), the failing one obvious with its message and a fix action; "Add indexer" with a **searchable list of the presets** (`presets`) plus "Enter manually"; Title lookups (TMDB key ok, TVDB optional) live on this page too; the indexer proxy under a closed "Advanced".
3. **connect**: setup step 2 of 3 ("Create login" done, "Connect" now, "Try it and install" locked with the reason in words). In order: Usenet provider form (host, port, TLS, username, password, connections) with Save that tests and says the result in words (`provider.message` / `errors.provider`); TMDB key with the numbered walkthrough (`tmdbSteps`, links) and a test; first indexer from the searchable preset list (type only the key) or "Enter manually", with a test search; TVDB marked optional with its steps and a PIN field. Saving can be faked: on Save show the fixture result after ~600 ms.
4. **play**: NOT KaijuFlow's UI. A neutral, unbranded mock of a media player's stream list for `streamTitle` (a poster-less header and a list of rows, each row = `name` on the left in a narrow column, `description` lines beside it), shown at desktop width and, beside or below it, at a phone width. Show the five `playEntryVariants` (one at a time with small tabs 1–5, or all stacked) placed among `sourceRows` (position first or second). Do not copy any real player's look (no Stremio purple, logos or layout signature): plain, so only the wording is judged. Style this mock in neutral greys whatever your direction.

Keyboard-complete: every control reachable by Tab with a visible 2px focus ring (3:1), Escape closes drawers/dialogs and returns focus, `/` focuses search where there is one. Real buttons and links. Don't intercept ← → (the prototype switcher uses them) unless focus is inside a list or input of yours. Desktop first (1440 wide); at 390 wide it must still work in one column without horizontal scroll.

Words: plain, short, specific, no hype; sentence case; no ALL-CAPS eyebrows; no "Usenet Ultimate", crown, Discord, Ko-fi, upstream GitHub. Status always in words, never colour alone.

## Review loop (do it, at least 2 rounds, at most 4)
1. `node scripts/shoot.mjs <X>` in the folder: writes `.shots/<X>/*.png` (light/dark, 1440/390, the states) and `.shots/<X>/axe.json`.
2. Read the PNGs (Read tool) and write a pass/fail line for each checklist item (KF UI build tools Part 2; plus `frontend-design`'s AI-default list), quoting what you see.
3. Fix and repeat. Aim: zero axe violations except ones caused by the prototype frame; no horizontal overflow.
4. Type-check: `npx tsc -p .` must pass for your files.

## Report
Write `src/directions/<X>/REPORT.md`: the idea in two lines; the tokens (font, accent, greys, radius, density); what you'd keep from this direction if only one thing survives; the last round's checklist with any item still failing and why; axe result. Then write the single line `DONE` to `/tmp/claude-1000/-home-brain-code-KaijuFlow/9786a13d-82c5-4191-bf54-1ad0dd4c0707/scratchpad/proto-<X>-done.txt`.
