# Developing KaijuFlow

How KaijuFlow is built, tested and checked, and the settings only development uses: the dev switch and the owner's tuning numbers. Using KaijuFlow is the [README](README.md)'s part.

## Building it

Use an isolated development environment with the Node.js version the [Dockerfile](Dockerfile) builds on, from the preserved lockfiles.

```sh
npm ci
npm run build
cd ui
npm ci
npm run build
```

## Testing it

```sh
npm run check              # what CI runs: build, the upstream guard, unit tests, typecheck of the tests, the brain tools
npm run test:unit
npm run test:integration   # commit first: it rebuilds dist/ from committed code
npm run test:a4
npm run check:brain        # the speed-check tools: compile, lint, tests
```

Use fabricated credentials and synthetic fixtures for testing. The things the scripts don't tell you are in [docs/agents/testing.md](docs/agents/testing.md).

## The speed and real-use checks

- What a run is and how it is judged, and the words it uses: [tools/brain/docs/rules.md](tools/brain/docs/rules.md) and [GLOSSARY.md](GLOSSARY.md), "Measuring"; spec #183 replaced most of [ADR 0007](docs/adr/0007-speed-tests-play-as-at-home.md) (its amendment of 2026-11-20).
- How a run is made: [tools/brain/RUNBOOK.md](tools/brain/RUNBOOK.md); the tools: [tools/brain/README.md](tools/brain/README.md).
- The plan: spec [#58](https://github.com/ReyesPascal/KaijuFlow/issues/58); the speed-test build: spec [#159](https://github.com/ReyesPascal/KaijuFlow/issues/159); KaijuFlow with AltMount, fast and lean: spec [#183](https://github.com/ReyesPascal/KaijuFlow/issues/183) (the map since 2026-11-20).
- The latest results: the [Speed Check page](https://claude.ai/artifact/VUydiLAYH9gbJ63FtXk3qD).

## The dev switch

One setting, `devDiagnostics` in `config/config.json`, turns on what only development needs (GLOSSARY: Dev switch):

- Diagnosis's recording and the extra log lines and fields: with it on, every step line ends with `dev: true`, so evidence made without it is never read as complete (#280);
- the owner's tuning numbers below (#556).

It is off by default, so it is off in a Version. It is on in the test copies: [tools/brain/expected-settings.json](tools/brain/expected-settings.json) holds it, and a check's preflight stops when a copy does not have it. It has no switch in the settings app; set it in `config.json`:

```json
{ "devDiagnostics": true }
```

## The owner's tuning numbers

The owner's tuning numbers are env-only values that change how KaijuFlow plays (#332). They live in one list, [src/config/tuning.ts](src/config/tuning.ts), and work only with the dev switch on: with it off each gives its default, and one startup line names those that were set and ignored (`Tuning numbers set but ignored, since the dev switch is off: …`). With it on the startup line names those in use. They are left out of `.env.example`, since a user who set one would change how KaijuFlow plays.

| Env | What it sets | Default |
|---|---|---|
| `PLAY_MOVIES_TIMEOUT` | How long the Play entry waits for the Backend to prepare a film's Source, in seconds (0 to 90; 0 waits without a limit) | 30 |
| `PLAY_TV_TIMEOUT` | The same for an episode | 15 |
| `PLAY_SEASON_PACK_TIMEOUT` | The same for an episode in a season pack | 30 |
| `PLAY_CANDIDATE_COUNT` | The Sources the Play-time check checks at once, from the top of the list down (1 to 10) | 3 |
| `PLAY_WHEN_TO_RESOLVE` | When the Play entry begins: `on-results` (the Head start: as soon as a player asks for the list) or `on-tile-selection` (on a press of the Play entry). It overrides the Playback page's Head start setting; with the dev switch off that setting applies | the saved setting, else `on-results` |
| `ALTMOUNT_PREPARE_TIMEOUT` | The AltMount prepare cap: how long AltMount may take to prepare a Source, in seconds (at least 1) | 300 |
| `PLAY_FIRST_SOURCE_SWITCH_MS` | The switch to the next Source: a clicked list entry still loading after this long gets the next Source prepared beside it, and whichever is ready first plays (#192), in milliseconds (0 turns it off) | 25000 |
| `PLAY_STREAM_MAX_RECONNECTS` | The reconnect limit of a play: how often KaijuFlow reconnects to the Backend when a stream drops before it gives up (`STREAM_MAX_RECONNECTS` is its older name) | 30 |
| `PLAY_MAX_SELF_REDIRECTS` | The self-redirect limit of a play: how often KaijuFlow answers a waiting player with a redirect to itself before it stops redirecting | 500 |

The settings env can set for a user are not tuning numbers and work with the dev switch off: the indexers' search timeout (`SEARCH_TIMEOUT`), the proxy (`PROXY_MODE`, `PROXY_URL`), the health-check provider (`HEALTH_CHECK_NNTP_*`), AltMount's address (`ALTMOUNT_URL`, `ALTMOUNT_API_KEY`, `ALTMOUNT_CATEGORY`) and the User-Agent override (`KAIJUFLOW_USER_AGENT`). They are in [.env.example](.env.example).

## Working on it

- [CLAUDE.md](CLAUDE.md) points at everything an agent needs; [docs/agents/resume.md](docs/agents/resume.md) is how a session resumes.
- What can start now: `python3 -I tools/brain/frontier.py` (the tickets of spec #58 with no open blocker).
- Decisions: [docs/adr](docs/adr/).
