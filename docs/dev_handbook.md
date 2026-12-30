# SPACED: Manifest — developer handbook

The how-to for whoever is building. For what the game is and how we work, start with `docs/START_HERE.md`. For what's been decided, read `docs/decisions.md`.

## Setting up

- Node 18+ for the simulation tests.
- Python 3 with Playwright and Chromium for the browser test and the quick-look harness:
  `pip install playwright --break-system-packages && python3 -m playwright install chromium`
- No build step. Open `index.html` through any static server (the tests start their own).
- Useful URL flags: `?notitle` skips the title screen.

## Before every commit

1. `python3 tools/validate.py data` must print OK. It checks cross-references, tips the game asks for, film scripts and more.
2. Bump `VERSION` in `js/sim.js`.
3. Add a build log entry at the top of `docs/build_log.md` (`## vX.Y.Z — title (Mon DD, YYYY)`), then run `python3 tools/changes.py`. It regenerates the in-game "What's new".
4. Run the quick check for the areas you touched: `sh tests/quick.sh racing`.
5. Update `docs/roadmap.md` (delete what's built, add what's scoped or held).
6. Update `docs/decisions.md` if Mat decided anything, and `docs/design.md` if how a system works changed.
7. New panel, tab or feature: a tip in `data/tips.json` (id, cat `start`, title, text, `_placeholder: true`) plus a `tip('id')` call where it first appears.

Commit message: `vX.Y.Z — short title`, one commit per version. After 3 to 5 versions, run the full test (`sh tests/run_all.sh`) on the last one, then push them all.

Behind-the-scenes work (nothing a player would notice) is one version for the whole job, with a commit after each piece as a save point.

Big new features start in their own file: screens in `js/ui/<part>.js`, engines and 3D views in `js/<feature>.js` (loaded from `index.html` before `ui.js`).

## Tests

| Test | Command | Time | Passes when |
|---|---|---|---|
| Data | `python3 tools/validate.py data` | seconds | prints OK |
| Simulation | `node tests/sim_test.js` | about 5 min | ALL PASSED |
| Battles | `node tests/battle_test.js` | under a minute | all pass (about 89) |
| Away teams | `node tests/away_test.js` | seconds | ALL PASSED, and a table of who wins |
| Multiplayer | `node tests/mp_test.js` | under a minute | all pass (about 46) |
| Fleet games | `node tests/mp_games_test.js` | seconds | ALL PASSED (about 48) |
| Two players | `python3 -u tests/mp_browser.py` | about 3 min | TWO PLAYERS OK |
| Hub | `node tests/mp_hub_test.js` | seconds | all pass (about 12) |
| Browser | `python3 -u tests/browser.py` | about 16 min | prints ALL BROWSER PASSES OK |

- **Quick check per version:** `sh tests/quick.sh <areas>`. **Full test before going live:** `sh tests/run_all.sh`. Areas, options and the prepared saves are explained in `tests/README.md`.
- `ONLY=desktop` or `ONLY=phone` runs one browser pass, which is useful after an interrupted run.
- Run the long tests from a separate git worktree so you can keep editing:
  `git worktree add /tmp/gNN HEAD`, then run them there in the background.
- New simulation tests go at the end of `tests/sim_test.js` as numbered blocks.
- **Run nothing else heavy during a full test.** Other 3D pages open on the same machine starve it, and short waits time out in a chain (v0.361 and v0.362, Dec 30). If you must take pictures meanwhile, start them with `nice -n 19`.
- **Known flaky spots:** element screenshots of the star map or deck can fail if the view redraws mid-shot. Use the `shot_el` helper, which retries. If the cloud machine restarts mid-run, rerun just the unfinished pass.

## What runs before every push

Everything is in the repo:
- `tools/validate.py`
- the five tests in `tests/`, all run by `sh tests/run_all.sh`
- the quick-look harness in `tools/dev/`

The only things that never go in are Mat's save and the hub link and password.

## Quick looks at the real page

`python3 tools/dev/run.py . myscript.py` starts the game, skips the intro, makes a captain, then runs your script with `pg` (the Playwright page). Use `PHONE=1` for a phone and `W=1900` for a wide screen. See `tools/dev/example.py`.

Handy hooks in the page:
- `UI_DEBUG`: the UI object, with `openBridge()`, `openQuarters()`, `openVenue(id)`, `openGameMenu(tab, seg)`, `ptv`, `filmPlay(id)`, `room`, and more.
- `SIM`: the simulation.
- `GROOM.current()`: the open 3D room, with `place(x, z)`, `debug()`, `seatCheck()`, `npcCheck()`, `camYaw(y)`.

Don't name a Playwright script variable `b`; it clashes with the harness.

## Fixing a version that isn't pushed yet

Commit the fix with `git commit --fixup=<sha>`, then run `GIT_SEQUENCE_EDITOR=: git rebase -i --autosquash <sha before it>`. Never rewrite commits already on `main`.

## Pushing

Push each version separately so `main` steps through them in order:
```
for c in $(git rev-list --reverse <remote main>..HEAD); do git push origin $c:main; done
git ls-remote origin main   # check it matches HEAD
```
Before pushing, check:
- **The sister repos are untouched:** `git -C <copy> status --short` prints nothing for Humanaquarium, Spaced and BOPware.
- **No private files in the repo:** nothing from Mat's save or the hub link or password. `git ls-files` must not list any save file.

## Private data

- **Mat's save:** only when he attaches it, kept outside the repo.
- **Hub link and password:** Mat's only. Never in code, data, snapshots or saves.
- **The showcase ship** (`data/showcase.json`, the intro reel's ship) is made from Mat's save with `node tools/make_showcase.js <save outside the repo>`. It renames every person and the ship and strips the hub, logs, papers, chats and histories. Look the result over before committing. `.gitignore` keeps save files out.

## Data conventions

- JSON in `data/`, edited by Mat through the Builder later. IDs are permanent; labels can change. New entries merge in.
- `_placeholder: true` marks text Mat will rewrite. The game never shows the word.
- When writing JSON from Python, keep each file's indentation: `venue.json` uses indent 1, `council.json` indent 2. Check the file first.

## Where the big pieces live

- `js/sim.js`: the whole simulation, with exports listed at the bottom. Days run through `econDay` and friends. The money ledger and the rooms' stock (aquarium, trophies) are here too.
- `js/ui.js` and `js/ui/*.js` are one set of JavaScript modules that share names with import and export lines at the top of each file.
  - After editing any of them, run `node tools/dev/split_ui.js link`. It rewrites those lines to match the code and reports any name nobody defines. Setup is at the top of that file.
  - To move more out of `ui.js`, use its `move` command: it moves the text unchanged. Add a `modulepreload` line to `index.html` for a new file.
  - Only `ui.js` may assign `S`, `D` and `HOME`; the others read them live. Code in `js/ui/` can't use another file's names while it's loading, only inside functions. The tool stops you on both.
- `js/ui.js`:
  - Every screen. `openGameMenu` lifts a screen over a 3D room; use `appAll` / `appOne` (not `app.querySelectorAll`) so buttons work there too.
  - The pocket TV (`PTV`, `ptvStart`) and the one-TV hooks (`tvUi`).
  - Films (`filmPlay`, `openFilms`), CAM chat (`camChatStart`), and the room openers (`openBridge`, `openQuarters`, `openVenue`).
- `js/gameroom.js`:
  - The 3D room engine. Templates (Bridge, Quarters) are in `data/venue.json`.
  - Item use is in `goUse`, the nearest-item pick in `nearest0`, seats in `seatFree`, `seatUsed` and `standSpot`, and NPC paths in `findPath`.
  - The room TV is `tvStart`, `tvFilm` and `tvPanel`.
- `js/films.js`: Fleet Films. The scene sets are `SETS.*` and the scripts are in `data/films.json`.
- `js/camchat.js` + `data/cam_chat.json` + `data/cam_asks.json`: CAM chat. `js/camwhy.js`: his "why" and "how do I fix it" answers, read from the save. **When you add a feature, add a line of other ways to ask for its tip in `cam_asks.json` and a couple of real questions to `tests/cam_asks.txt`** (the browser test asks CAM every one). Mat’s 📋 list of missed questions goes in the same way.
- `hub/Code.gs`: the fleet hub. Tell Mat before changing it.
