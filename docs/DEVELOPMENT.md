# Development

Both languages share the same engine and case logic. Keep localization and build changes independent of gameplay changes.

## Local setup

The offline tests and the page of the game require Node.js 20 or later and no npm packages. The square also needs Godot (see [The Godot square](#the-godot-square)).

```sh
npm test
npm run build:godot   # writes godot/
npm run play:godot    # serves it on this computer and opens the browser
```

The game does not run from a page opened from disk, because browsers do not load WebAssembly there. It then says so.

## Project structure

```text
src/
  engine.js          Procedural world, evidence and solvers
  game.js            Gameplay, social and strategic systems
  stories.js         Sundial, period cases and shared story rules
  strange.js         Saucer stories, and what the shared dream takes from them
  dream.js           The night of the shared dream
  valentine.js       Valentine's night
  campaigns.js       Carmen, the notaries and the four special nights
  clear.js           Every crime of the library: one question, one rule, five faces ruled out with a reason, and an accusation that must be explained. The case itself (HERE says whose victim died in the square) decides whether it begins at a known place or with a thing to be found
  stroll.js          Mystery 0, the walk: no crime, real clock, only talk; what Antônio says of each monument, the Coronel to everybody, Zé Pilintra to Lu, and Miss Orlanda to Cláudio. Everybody else talks from the trees in `walk` of the locales (docs/walk-dialogues/README.md)
  godot-square.js    Bridge to the square drawn by Godot
  ai.js              OpenRouter requests and their retry
  prompts.js         What the model is told: characters, ways of speaking, allowed facts
  ui.js              Interface and persistence
  localization.js    Locale loading and formatting
  layout.html        Interface structure
  style.css          Shapes of the interface
  painted.css        Its look, loaded after style.css
locales/
  en.json            English messages and language rules
  pt-BR.json         Brazilian Portuguese messages and language rules
square/                 Godot project of the painted square
scripts/build.js     Builder of the page, godot/index.html
scripts/build-godot.js  The page and the Godot export together
tests/               Engine and localization regression tests
godot/               The built game (not kept in Git)
```

CI runs the tests and builds the page; `.github/workflows/pages.yml` builds and publishes the whole game.

## Gameplay and localization conventions

- Every current case is played in the one mode, `mvp`. The engine and the regression fixtures still know the old `advanced` mode (`avancado` in the v15 fixtures), which changes nothing for the player.
- Use English for implementation identifiers, comments and internal protocol fields.
- `L(key)` resolves player-facing messages. `R(key)` resolves language-specific regular expressions. See `src/localization.js` for the exact API.
- Update both catalogs together, preserving matching keys, interpolation variables and rule identifiers.
- Keep canonical facts independent of display text. Model response fields and enumerated values use English in both locales.
- Preserve proper names and stable legacy IDs. All 41 cases are bilingual. A challenge code selects the case, lead and seed.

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

Run `npm run build:godot` first. With the `playwright` package and Chromium available, run
`node tests/browser.test.js`. Set `CHROMIUM` to an installed browser executable to use it
instead of Playwright's bundled browser. The check of the square itself needs WebGL 2.

The tests use fresh profiles and a local server. They check that Godot starts, the notice of a page
opened from disk, the tutorial, saved games, a story ending, the library and touch controls.
They also simulate a full save store, failed downloads, a lost WebGL context and blocked audio workers.
Live model calls and performance on physical phones require separate testing.

Use `CPU=4 node tests/performance.js` to measure the first and second visits locally. Add
`PROFILE=mobile MBPS=10 RTT=80` for a slower connection. The walk measures Godot callbacks.
See [the original comparison](DESEMPENHO.pt-BR.md) for the test conditions.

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

The square is the Godot project in `square/`. Building it needs Godot 4.7.2 and its web export templates (`web_nothreads_release.zip`) of the same version. Set `GODOT_SQUARE` to use another copy of the project. With an existing `godot/square/` export, `npm run build:godot -- --page` refreshes just the interface, audio worker and music. Run a full build when switching from an older single-pack export.

`.github/workflows/pages.yml` runs `square/tools/check.sh` before the build, checks the engine log even if the process returns zero, and publishes `godot/` as the page of the game.

```sh
npm run build:godot   # writes godot/ (about 120 MB, not kept in Git)
npm run play:godot    # serves it on this computer and opens the browser
npm run install:app   # puts the built game in the application menu (npm run remove:app takes it out)
npm run build:linux   # packs godot/ with Electron into a .pkg.tar.zst and a .deb in ~/Downloads; it publishes nothing
npm run build:itch    # packs godot/ into a ZIP for itch.io in ~/Downloads; it publishes nothing
```

- `app/mystery-in-the-square` is the launcher (Python, no Node): a server on port 8217 and a Chromium window with its own profile in `~/.local/share/mystery-in-the-square`. Extensions are off there, since some open a page over the game in a new profile. Run `install:app` again after each build.
- `desktop/main.js` is the program inside the Linux packages: an Electron window that serves the game as `app://game/`. Its saves are in `~/.config/mystery-in-the-square`. The version and checksum of Electron are at the top of `scripts/build-linux.js`; move them forward now and then, for its security fixes.
- `square/tools/portraits.gd` draws the portraits of the regulars in `src/portraits/`.
- A game in progress is saved after each action (`Game.save`, `Game.load`). Raise `SAVE` in `src/game.js` when the shape of the state or its rules change.
- The library shows sections. `CAMPAIGNS`, `SECTIONS` and `DRAWN` in `src/stories.js` say where each story belongs; a new story needs a place in one of the first two. Episodes of a campaign are never in the draw. `FEASTS` says which story is the first one drawn on a given day of the year, by the clock of the device; the day of the last draw is kept in `mp_last_draw`. How far each campaign has come is kept in `mp_story` (`camp`).
- `Game.goLive()` starts what only happens with a player: Lu walks, steps and questions take less time and the lamps last longer (`NIGHT` and `stretch`). After the first blackout, `pace()` slows the lamps down for as long as nothing new is found out (`trail`), so a beginner has a longer night than somebody who goes straight to the point. Tests and baselines do not call it, except the live ones.
- `Localization.lead` is who the player is, `claudio` or `lu`. In the code the player is always `me` and the companion `lu`; `nm()` gives their names. `lead_lu` in the locales holds only the texts that differ. `game.js` and `prompts.js` keep texts from when they load, so `castLead()` in `ui.js` loads them again after a change. A save remembers its lead.
- Small talk lives in the `talk` section of the locales, as `<person>.<subject>` lists; `me` is Cláudio as the companion. A subject is recognised by the rule `game.topic_<subject>`, in the order of `TOPICS`. The lines of `life` come in order and ask for the trust in `LIFE_TRUST`. No line may sound like a clue. The tests check that every person has every subject, with as many lines in both languages.
- `src/stakeout.js` is the crime `sessao`, with a class of its own made from the clear crimes (`Stakeout.night()`). The reel (`game.reel`) is bait: it goes from `hidden` to `held`, `out`, and `his` (taken in sight of the player) or `gone` (taken unseen). Everybody may come for it, and what a catch gives is a story that somebody else confirms or denies; an innocent may lie too, so it never names the killer. The generator and the verified route know nothing of the reel. When the case is solved, `game.screening` says what is seen on the wall of the Theatro (`film` or `blank`) and who came; `square/screening.gd` shows it before the last page.
- `Game.replay()` gives the end screen where everybody was in each five minutes and what the killer said. The map behind it is `src/replay-map.webp`, a picture of the whole square; draw it again if the square changes. `onMap` turns a grid cell into a point of it.
- The first button answers the goal at the top. `Game.nearby()` asks `aims()` which of the things at hand do so; the others go under "more actions". Usually it is whatever the arrow of `nextLead()` points to (`bearing()` notes it) or a thing marked `main`. A clear crime says it in `plan()`, together with the words of the goal: keep the two in one place.
- A crime has the life of the square around it: a guest with an interview, a ghost, papers, a torn note, finds, passers-by and talk (`dress()`, `menuMore()`, `askFree()` in `src/clear.js`). None of it is evidence. The texts must keep it so: guests came after the crime, no regular says they were at the scene or denies the crime, and nobody describes the thing to be found. The model, if there is one, gets no facts; questions of the case typed in free words get the written answer (`asksFact()`). The tutorial has none of this.
- Simões Lopes Neto speaks only in the cases listed in `simoes.cases` of the locales, and only the passage of that case, once. In the others, the walk included, the bench offers nothing. The nights of `PERIOD` use their own passages. In `boitata` the culprit is accused to their face, like any of the four (`toFace`), not named to the statue, and leaves as the snake of `square/snake.gd` before the last page. Every passage must be heard somewhere, or the album cannot be completed.
- ERASE SAVED DATA in the settings deletes the keys of `localStorage` that match `PROGRESS` in `src/ui.js`. A new key that keeps progress must match it; a setting must not.
- QUIT GAME on the title screen shows only when the launcher (`app/mystery-in-the-square`) answers `GET /quit`. `POST /quit` closes the window.
- The tutorial is a clear crime (`src/clear.js`) on a fixed night, with `story.lesson` set: the game rules people out and says why. In every other night the player does it, by choosing a face and a reason (`rule()`); a reason or a proof that does not hold costs `MISTAKE` minutes, which the waiting lamps do not give back. Its steps are `TOUR` in `src/ui.js`: each has a condition read from the game and a text. `game.guided` marks such a game, which is never saved and leaves an existing save alone.
- `PracaHost.event('ghost:<name>')` tells which ghost the player is next to (empty when none), and `event('speak')` is a click on it. `Game.ghostNear()` and `talkGhost()` charge the sanity. `event('watch:1')` and `event('watch:0')` say whether the player stands under the haunted window; `Game.watch()` and `idle()` charge that.
- `Game.pack()` trades Lu's cigarettes for cans in live games only, so the verified routes keep the same pockets.
- The credits are data in `src/credits.js`, with their headings under `credits.` in the locales. Testers go in its empty `testers` section, which shows once it has a name. Keep the entries that a licence asks for.
- `square/tools/web.sh` runs `bake.gd` on a disposable project. It compares decoded pixels, keeps the smaller lossless sprite sheets, crops the cast, cuts the ground into tiles at the size it was drawn, and bakes the paths, the homes of the fireflies, the fog and sector weights. In the browser, tiles out of view and the sheets of the cast are read one per frame after the square opens, or at once when somebody needs them. Keep the source images in Git.
- Deploy the whole export together. The engine preloads `index.pck` and shared `art.pck`. The bridge requests one of `walk`, `cult`, `saucer`, `screening`, `cafe` or `finale` when a case needs it. Godot mounts the pack before reading that state. Keep all six in offline builds. Check the loader patch in `web.sh` when upgrading Godot.
- `square/tools/cache.js` gives the engine and each pack independent keys. To try Cache Storage, use a host such as `game.localhost`. The local launchers at `localhost`, `127.0.0.1` and `app:` read from disk on each launch.
- `sound-worker.js` comes from `src/sound.js`. The page plays the current weather and effects with Web Audio and can synthesize them locally if the worker fails.
- The battery saver setting persists in `mp_eco`. It caps movement at 30 updates per second and limits the square to 1.5 device pixels per CSS pixel where supported.
- Check the title screen also in a window that is wide but not tall (983x519): there the page is still the one for computers (`.desk`), and phone rules must say `:not(.desk)`.
- `PracaHost.rate()` says how many frames per second are worth drawing.
- `src/loading.js` covers the page with a picture (`src/loading/`, one for tall and one for wide screens in each language) until the square answers, or until it fails or is slow, and the page then gives its own notice. After eight seconds of download it offers the menu.
- `src/godot-square.js` offers `PracaWorld.mount`, and `src/ui.js` passes the state to its `sync()`. Godot runs in an iframe and asks `window.PracaHost` once per frame for the keys, the state and the clicks; `link.gd` is its side.
- Cláudio walks freely, lawns and street included. On entering another cell, the game's Cláudio takes the steps to the closest cell its grid allows, each at its usual cost.
- `PLAN` in `src/engine.js` is the walking grid inside the square. Changes to it affect generated worlds: check both sets of verified routes and preserve the historical fixtures as described above.
- In the square, the arrows walk Cláudio continuously; the game is told of a step each time he crosses into another cell.
