# Development

Both languages share the same engine and case logic. Keep localization and build changes independent of gameplay changes.

## Local setup

The offline tests and standalone HTML build require Node.js 20 or later. They use the committed square bundle and need no npm packages.

```sh
npm test
npm run build
python3 -m http.server 8000
```

Open `http://localhost:8000/#en` or `http://localhost:8000/#pt-BR`. Python is only needed for this optional local HTTP server.

## Project structure

```text
src/
  engine.js          Procedural world, evidence and solvers
  game.js            Gameplay, social and strategic systems
  stories.js         Sundial, period cases and shared story rules
  strange.js         Cult and saucer stories
  campaigns.js       Carmen, the notaries and the four special nights
  clear.js           Every crime of the library: one question, one rule, five faces ruled out with a reason, and an accusation that must be explained. The case itself (HERE says whose victim died in the square) decides whether it begins at a known place or with a thing to be found
  stroll.js          Mystery 0, the walk: no crime, real clock, only talk; what Antônio says of each monument, the Coronel to everybody, Zé Pilintra to Lu, and Miss Orlanda to Cláudio. Everybody else talks from the trees in `walk` of the locales (docs/walk-dialogues/README.md)
  godot-square.js    Bridge to the Godot renderer
  ai.js              OpenRouter requests and their retry
  prompts.js         What the model is told: characters, ways of speaking, allowed facts
  ui.js              Interface and persistence
  localization.js    Locale loading and formatting
  vibes.js           Omarchy Game Vibes palette and the way back to its list
  layout.html        Interface structure
  style.css          Visual design
locales/
  en.json            English messages and language rules
  pt-BR.json         Brazilian Portuguese messages and language rules
square/                 Godot project of the painted square
scripts/build.js     Standalone HTML builder
scripts/build-vibes.js  Omarchy Game Vibes build (writes vibes/, not committed)
scripts/vibes-icon.svg  Game Vibes icon
tests/               Engine and localization regression tests
index.html           Generated playable build
```

The walk (`stroll.js`) is offered only in the build with the painted square, because Godot moves the people who cross it (`parade` in `square/bank.gd`).

The standalone web edition is distributed as a single HTML file. Edit the source modules and locale catalogs, then rebuild `index.html` and commit it with the sources. CI checks the tests and build consistency.

## Omarchy Game Vibes

On [Omarchy](https://omarchy.org), Game Vibes lists the games in `~/Games/vibes/<name>/`: an `index.html` opened from disk and an `icon.svg`.

```sh
npm run build           # index.html, which the Game Vibes version is made from
npm run build:vibes     # vibes/index.html and vibes/icon.svg
npm run install:vibes   # the same, then copies both to ~/Games/vibes/mystery-in-the-square/
```

`node scripts/build-vibes.js --out <dir>` copies the build to another folder, such as a clone of the repository Omarchy users install the game from. The Game Vibes build has the title and description shown in the Game Vibes list, and drops the web font so nothing is fetched.

`src/vibes.js` switches on only when Game Vibes opens the page with `#palette=…`. Opened any other way, the page behaves as on the web. In Game Vibes:

- The interface takes its colours from the desktop theme, dark or light. Scanlines and glow are off in light themes.
- The language comes from the `lang` parameter, else the language chosen last, else the system's.
- Esc or P pauses: the menu is the pause screen. Q on that screen goes back to the list. Esc on the title or end screen also goes back.
- Accusing moves from Q to X. Enter or Space starts a game.

## Gameplay and localization conventions

- The player-facing Normal and Advanced modes correspond to the internal IDs `mvp` and `advanced`. The historical v15 fixtures use `avancado` for Advanced; the regression runner maps this to `advanced`.
- Use English for implementation identifiers, comments and internal protocol fields.
- `L(key)` resolves player-facing messages. `R(key)` resolves language-specific regular expressions. See `src/localization.js` for the exact API.
- Update both catalogs together, preserving matching keys, interpolation variables and rule identifiers.
- Keep canonical facts independent of display text. Model response fields and enumerated values use English in both locales.
- Preserve proper names and stable legacy IDs. All 42 cases are bilingual. A challenge code selects the case, lead, mode and seed.

## AI integration

AI is optional. The game engine controls the culprit, canonical testimony, evidence and game rules. The model proposes dialogue, conversational approaches and authorized actions; response validators and local fallbacks handle invalid outputs. Lexical filtering does not guarantee semantic consistency.

A sentence of a reply that may state a fact of the case (a place, a time, a name, a trace) is cut and the rest is shown. When nothing usable is left, or a provider fails for a moment, `src/ai.js` asks once more within the same deadline, giving the model the reason; only then does the local reply appear. Second tries count toward the 25 requests of a game. The menu shows the last failure.

The engine classifies questions with `testimonyFor` in `src/game.js`. It records required testimony even when the model omits it and withholds claims for unrelated small talk. Each character's way of speaking is a `voice.*` message, written separately for each language: the Portuguese ones follow Pelotas usage and need a local ear.

The browser sends requests directly to OpenRouter, using a user-supplied key stored in localStorage. Dialogue and relevant context may be sent to the provider. Never commit API credentials. Saved games contain spoilers.

## Tests

`npm test` runs the offline suite in both languages:

- Checks matching catalog keys and language rules, regular expression syntax and literal localization references.
- Compares 120 seed/mode pairs (seeds 0–59 in each mode) across both languages, including accepted seeds, culprit, crime location and time, historical positions, deadlines, claims and verified routes.
- Compares the resulting snapshots with two baselines. Display prose is excluded from both.
  - `tests/v15-baseline.json` replays the historical v15 rules, with HP drain, varied starts and ambiguous physical evidence disabled.
  - `tests/current-baseline.json` covers the current rules. These include varied starts, HP drain and two or three suspects consistent with the physical evidence alone.
- After an intentional gameplay change that alters the verified route, regenerate the current baseline with `node tests/run.js --write-current`, then check the diff. Never regenerate `tests/v15-baseline.json`.
- Checks gameplay regressions: the fiber never ends the case by itself, a well-formed board reports how plausible it is, the death checks after sanity loss, the HP effects on cooperation, and the AI reply validators.
- Starts each of the built-in crimes with seed 123 in each mode and language and checks the returned case ID. Game initialization invokes the route verifier; these checks do not separately assert proof details for each built-in story.
- Checks local question interpretation, model response parsers, story endings, scene saves and the Godot bridge.

The baseline includes a provenance hash of the original v15 HTML. That source file is not distributed in this repository, so the source hash cannot be independently checked from this checkout. The snapshot hashes are used by the regression runner. Preserve the historical fixtures; intentional gameplay changes may warrant a separate baseline.

`tests/run.js` runs the files side by side, and the long ones (`period`, `strange`, `campaigns`) one story to a process.
To run a single story, use `ONLY=jarras GAME_LANGUAGE=en node tests/campaigns.test.js`.

### Optional browser tests

Run `npm run build` first. With the `playwright` package and Chromium available, run
`node tests/browser.test.js`. Set `CHROMIUM` to an installed browser executable to use it
instead of Playwright's bundled browser. The map checks need WebGL 2.

The tests use fresh profiles and block external requests. They check the map, the tutorial,
saved games, a story ending, touch controls and the fallback when WebGL is unavailable.
Live model calls and performance on physical phones require separate testing.

## Future development

Potential improvements to evaluate independently:

- Continuity of historical character routes.
- Finer feedback on plausible versus conclusive deductions. The board already lists the suspects that remain consistent with the notes.
- Reducing predictable behavioral cues.
- Dialogue continuity when NPCs relocate.
- Improving natural-language response validation.
- Rendering performance and mobile testing.

## The pixel-art square

### The Godot square

The square is the Godot project in `square/`. Building it needs Godot 4.7.2 and its web export templates (`web_nothreads_release.zip`) of the same version. Set `GODOT_SQUARE` to use another copy of the project. With an existing `godot/square/` export, `npm run build:godot -- --page` refreshes just the interface and music.

`.github/workflows/pages.yml` runs the same build and publishes `godot/` as the page of the game.

```sh
npm run build:godot   # writes godot/ (about 113 MB, not kept in Git)
npm run play:godot    # serves it on this computer and opens the browser
npm run install:app   # puts the built game in the application menu (npm run remove:app takes it out)
npm run build:linux   # packs godot/ with Electron into a .pkg.tar.zst and a .deb in ~/Downloads; it publishes nothing
npm run build:itch    # packs godot/ into a ZIP for itch.io in ~/Downloads; it publishes nothing
```

- `app/mystery-in-the-square` is the launcher (Python, no Node): a server on port 8217 and a Chromium window with its own profile in `~/.local/share/mystery-in-the-square`. Extensions are off there, since some open a page over the game in a new profile. Run `install:app` again after each build.
- `desktop/main.js` is the program inside the Linux packages: an Electron window that serves the game as `app://game/`. Its saves are in `~/.config/mystery-in-the-square-reloaded`. The version and checksum of Electron are at the top of `scripts/build-linux.js`; move them forward now and then, for its security fixes.
- `src/painted.css` and `src/portraits/` are only in this build; `square/tools/portraits.gd` draws those of the regulars.
- A game in progress is saved after each action (`Game.save`, `Game.load`). Raise `SAVE` in `src/game.js` when the shape of the state or its rules change.
- The library shows sections. `CAMPAIGNS`, `SECTIONS` and `DRAWN` in `src/stories.js` say where each story belongs; a new story needs a place in one of the first two. Episodes of a campaign are never in the draw. How far each campaign has come is kept in `mp_story` (`camp`).
- `Game.goLive()` starts what only happens with a player: Lu walks, steps and questions take less time and the lamps last longer (`NIGHT` and `stretch`). After the first blackout, `pace()` slows the lamps down for as long as nothing new is found out (`trail`), so a beginner has a longer night than somebody who goes straight to the point. Tests and baselines do not call it, except the live ones.
- `Localization.lead` is who the player is, `claudio` or `lu`. In the code the player is always `me` and the companion `lu`; `nm()` gives their names. `lead_lu` in the locales holds only the texts that differ. `game.js` and `prompts.js` keep texts from when they load, so `castLead()` in `ui.js` loads them again after a change. A save remembers its lead.
- Small talk lives in the `talk` section of the locales, as `<person>.<subject>` lists; `me` is Cláudio as the companion. A subject is recognised by the rule `game.topic_<subject>`, in the order of `TOPICS`. The lines of `life` come in order and ask for the trust in `LIFE_TRUST`. No line may sound like a clue. The tests check that every person has every subject, with as many lines in both languages.
- `src/stakeout.js` is the crime `sessao`, with a class of its own made from the clear crimes (`Stakeout.night()`). The reel (`game.reel`) is bait: it goes from `hidden` to `held`, `out`, and `his` (taken in sight of the player) or `gone` (taken unseen). Everybody may come for it, and what a catch gives is a story that somebody else confirms or denies; an innocent may lie too, so it never names the killer. The generator and the verified route know nothing of the reel. When the case is solved, `game.screening` says what is seen on the wall of the Theatro (`film` or `blank`) and who came; `square/screening.gd` shows it before the last page.
- `Game.replay()` gives the end screen where everybody was in each five minutes and what the killer said. The map behind it is `src/replay-map.webp`, a picture of the whole square; draw it again if the square changes. `onMap` turns a grid cell into a point of it.
- The first button answers the goal at the top. `Game.nearby()` asks `aims()` which of the things at hand do so; the others go under "more actions". Usually it is whatever the arrow of `nextLead()` points to (`bearing()` notes it) or a thing marked `main`. A clear crime says it in `plan()`, together with the words of the goal: keep the two in one place.
- A crime has the life of the square around it: a guest with an interview, a ghost, papers, a torn note, finds, passers-by and talk (`dress()`, `menuMore()`, `askFree()` in `src/clear.js`). None of it is evidence. The texts must keep it so: guests came after the crime, no regular says they were at the scene or denies the crime, and nobody describes the thing to be found. The model, if there is one, gets no facts; questions of the case typed in free words get the written answer (`asksFact()`). The tutorial has none of this.
- QUIT GAME on the title screen shows only when the launcher (`app/mystery-in-the-square`) answers `GET /quit`, or in Game Vibes. `POST /quit` closes the window.
- The tutorial is a clear crime (`src/clear.js`) on a fixed night, with `story.lesson` set: the game rules people out and says why. In every other night the player does it, by choosing a face and a reason (`rule()`); a reason or a proof that does not hold costs `MISTAKE` minutes, which the waiting lamps do not give back. Its steps are `TOUR` in `src/ui.js`: each has a condition read from the game and a text. `game.guided` marks such a game, which is never saved and leaves an existing save alone.
- `PracaHost.event('ghost:<name>')` tells which ghost the player is next to (empty when none), and `event('speak')` is a click on it. `Game.ghostNear()` and `talkGhost()` charge the sanity. `event('watch:1')` and `event('watch:0')` say whether the player stands under the haunted window; `Game.watch()` and `idle()` charge that.
- `Game.pack()` trades Lu's cigarettes for cans in live games only, so the verified routes keep the same pockets.
- The credits are data in `src/credits.js`, with their headings under `credits.` in the locales. Testers go in its empty `testers` section, which shows once it has a name. Keep the entries that a licence asks for.
- `square/tools/cache.js` keeps `index.pck` and `index.wasm` in the browser's Cache Storage, so only the first visit downloads them. `web.sh` writes its keys, which change with the files. It is off on `localhost` and `127.0.0.1`; use a name such as `game.localhost` to try it.
- Check the title screen also in a window that is wide but not tall (983x519): there the page is still the one for computers (`.desk`), and phone rules must say `:not(.desk)`.
- `PracaHost.rate()` says how many frames per second are worth drawing.
- `src/godot-square.js` offers the same `PracaWorld.mount` interface as `world/src/api.js`. Godot runs in an iframe and asks `window.PracaHost` once per frame for the keys, the state and the clicks; `link.gd` is its side.
- Cláudio walks freely, lawns and street included. On entering another cell, the game's Cláudio takes the steps to the closest cell its grid allows, each at its usual cost.
- Browsers do not load WebAssembly from a page opened from disk, so this build needs the local server. The regular `index.html` and the Game Vibes build still use the three.js square.

### The three.js square

`world/` holds the square the game is drawn in: Praça Coronel Pedro Osório in pixel art, on a copy of the Noxe Pixel Engine (MIT, `world/NOXE-LICENSE`) and three.js. It is built apart, and its bundle is committed so the game itself still needs no npm dependencies:

```sh
cd world && npm ci && npm run build   # writes world/dist/world.js
cd .. && npm run build                      # inlines it into index.html
```

- `world/src/scenes/layout.js` is the plan of the square and the blocks around it (from OpenStreetMap and the Street View captures); edit it to move buildings, monuments or the pond.
- The game keeps its grid and rules. `world/src/api.js` (`PracaWorld.mount`) draws the state that `src/ui.js` passes to `sync()`; V switches back to the text map.
- The walking grid inside the square (`PLAN` in `src/engine.js`) is derived from the plan with `node world/tools/grid.mjs`. Grid changes affect generated worlds. Check both sets of verified routes and preserve the historical fixtures as described above.
- In the square, the arrows walk Cláudio continuously; the game is told of a step each time he crosses into another cell.
