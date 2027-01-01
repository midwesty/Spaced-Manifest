# SPACED: Manifest — start here

For a new chat (or a second helper chat) picking up this project. Read this page, then `docs/decisions.md`, then the top of `docs/roadmap.md`. Together they say what the game is, how Mat and Claude work, what's been decided and why, and what's next.

## The project in one paragraph

A generation-ship command game in the SPACED universe. You wake alone aboard **The Virgin Gale** with a cryo manifest of sleepers and **CAM**, the ship's conflicted AI. You wake people one at a time, build the ship like a city (decks, rooms, a hull you grow), send crew and craft on missions, study and breed alien species, found colonies, deal with peoples and factions, fight (automated and turn-based), and play with friends through a shared fleet hub. Built on ideas and code ported from Mat's Humanaquarium (people sim) and SPACED (party RPG). Live at GitHub Pages from `main` of `midwesty/Spaced-Manifest`.

## Copy-paste prompts for Mat

**A new main chat (builds and pushes):**
```
You're taking over as lead developer on my game SPACED: Manifest (GitHub repo midwesty/Spaced-Manifest). I'm Mat, the creative director; I don't code.

Before anything else:
1. Attach and clone midwesty/Spaced-Manifest.
2. Read CLAUDE.md, then docs/START_HERE.md, then docs/decisions.md, then the top of docs/roadmap.md. Use docs/dev_handbook.md for testing and pushing.
3. Don't build anything yet. Tell me in a few lines: the current version, what I'm testing, the agreed next batch, and what's on hold. Then wait for my go.

Rules that matter most: check decisions.md before suggesting anything so you don't re-ask settled questions; record my decisions there the same day; never change the Humanaquarium, Spaced or BOPware repos; my save and my fleet hub link/password never go in the repo; the full test passes before anything goes live, one commit per version.
```

**A helper chat (scoping only, no pushing):**
```
You're a helper on my game SPACED: Manifest (GitHub repo midwesty/Spaced-Manifest). I'm Mat, the creative director; I don't code. Another chat is the lead developer and is the only one that pushes.

1. Read the latest main branch: CLAUDE.md, docs/START_HERE.md, docs/decisions.md, and the top of docs/roadmap.md. The top of docs/build_log.md shows the newest version.
2. Don't change or push anything in the repo.
3. Help me scope the idea I bring you. Check decisions.md first so you don't suggest anything we've already decided against. When we're done, give me a short brief I can paste into the main chat: what I decided, why, and any open questions.
```

## Who's who

- **Mat**: creative director, owner (Better Off Published / BOPware). Not a coder. Tests on iPhone Safari and desktop Chrome, often with his partner and a few friends in one fleet. Often writes by voice-to-text, so read for meaning.
- **Claude**: lead developer. Writes all code, tests it, pushes it, explains changes in plain words.

## How we work

1. **Scope first, then build.** Mat brings ideas and test notes. Claude answers in the chat (not in files): what it found, what it suggests, questions that change the outcome. Nothing gets built until Mat says go.
2. **"Hold" means hold.** When Mat says he's holding, don't build; scope and answer.
3. **When he says go**, keep the pipeline full: build version after version up to the agreed stop point, running tests in the background while building the next piece. Stop early only for a real question or problem.
4. **One commit per version**, in batches of 3 to 5. Each version gets the quick check for the areas it touches; the full test runs once on the finished batch, and only then does the batch go to `main`. Mat plays the live game.
5. **Record decisions the same day** in `docs/decisions.md` (what, why, what it replaced). Update `docs/roadmap.md` when anything is built, scoped or held.
6. **Finish each batch with a short report**: what's live, 5 to 10 things to try (in the chat, not a file; Mat answers "all good except 3"), anything Mat must decide, and where we stopped.
7. **Reuse before rebuilding.** If something similar exists (the TV, the people picker, the wide layout, the Game Room engine), extend it.

Mat likes: plain words, short phone-sized answers, options with a recommendation, being told honestly when something is a bad idea or out of reach, and fun details. He dislikes: re-asking things already decided, suggestions that forget what's built, in-game text that says "placeholder", and losing his saves.

## Where things are

| Path | What |
|---|---|
| `CLAUDE.md` | Short project rules (loaded automatically) |
| `docs/decisions.md` | **Standing rules, things on hold, every decision and why. Read before scoping.** |
| `docs/roadmap.md` | Only what's still to do |
| `docs/design.md` | How each system works (long; per feature) |
| `docs/build_log.md` | What changed in each version, newest first |
| `docs/archive/` | The old roadmap and test checklist up to v0.290. Reference only; don't read by default |
| `docs/dev_handbook.md` | Running tests, the debug harness, pushing, private data, known flaky tests |
| `docs/lore.md` | Canon (this game is now the SPACED canon source) |
| `docs/data_reference.md` | What each data file holds |
| `js/sim.js` | The simulation (no DOM; runs in Node for tests) |
| `js/ui.js` | Most screens and the HUD |
| `js/ui/*.js` | Screens in their own files: `records`, `money`, `racing` (Pit, Hull Running, Prototypes), `automachs`, `animals` (and labs), `art` (portraits, icons), `looks` (look editor), `runnerbuild` (the runner builder), `fleetgames` (Pit and racing with fleetmates) |
| `js/view3d.js` | The ship from outside, towns, poses, robots; hands other models to their own files |
| The look: `js/lightkit.js` (light, materials), `people.js`, `aliens.js`, `creatures.js`, `photos.js` (portraits taken from the 3D models), `figureview.js`, `decklook.js`, `roomlook.js`, `shiplook.js`, `spacelook.js`, `starmap.js` | One file per kind of thing; every 3D view uses them. How each works is in `docs/design.md` |
| `js/gameroom.js` | The walkable 3D rooms (Game Room, bars, Bridge, Quarters) |
| `js/*.js` others | Battles, Pit, Hull Running (`hullcourse.js` is its road), `pitarenas.js` (the newer arenas' scenes), `mpgames.js` (fleet games), `show.js` (cameras, banners and replays shared by both), card games, pool, Hot Dose, films, CAM chat, jukebox, voice memos |
| `data/*.json` | Everything editable (Builder-ready). `_placeholder: true` marks text Mat will rewrite |
| `hub/Code.gs` | The fleet hub (Google Apps Script). **Mat deploys it himself; tell him before any change.** |
| `tests/` | `sim_test.js`, `battle_test.js`, `mp_test.js`, `mp_hub_test.js`, `mp_games_test.js`, `browser.py`, `mp_browser.py` (two players, two pages); `quick.sh` (some areas) and `run_all.sh` (everything); `checkpoints/` holds the prepared saves the area tests start from |
| `tools/validate.py` | Data validator; must print OK before every commit |
| `tools/dev/` | The debug harness for quick looks at the real page |

## State right now

Keep this section current at the end of each batch.

- **Version:** v0.390, Jan 1, 2027 (GO 17:06, in progress: v0.389 the hunt reworked, v0.390 on foot, v0.391 pocket 1 in the real game, then stop for Mat to test). Before that: v0.388 (GO 08:32, the pockets as prototypes): the Fold, the Threshold, the Graveyard hunt and the wreck with the Keepers, all four built. **Stopped here for Mat and his partner to test**. Before that: v0.384, Dec 31, 2026 (GO 21:38): v0.381 fights with friends, clearer; v0.382 rescues and rewards; v0.383 the TV you can move in boarding fights, raider names, prisoners who are who you caught; v0.384 the two-row tray, side boxes that fold, effects that land on time. **Stopped here for Mat and his partner to test.** Before that: v0.380 (GO 15:20): v0.379 how a fight on foot ends, Ready Room extras, the Gale app icon; v0.380 the Choir's picker, clearer notes, zoom and films. **Stopped here for Mat's multiplayer notes.** Before that: v0.378, Dec 31, 2026 (GO 07:37), the Rift opens, pushes 1 to 4: v0.375 Landfall wakes and the three relics; v0.376 the Rift Drive and the jump; v0.377 the barrier and the Shallows; v0.378 the Choir puzzle, a prototype. **Stopped here for Mat's boarding notes** (v0.369 to v0.374) and his notes on these. Pushes 5 to 7 (the pockets, friends) need his boarding verdict and a GO. Before that (GO Dec 30, 19:59): v0.369 seed ships that last, and relays; v0.370 move colors, Sprint and clipping on; v0.371 raiders come aboard; v0.372 we board them; v0.373 Flash Doses and what a fight earns; v0.374 fighting beside friends. Restore point before boarding: branch `restore-v0.368`. Before that (GO 10:54): v0.366 clearer away fights, blank floor to walk on and the Menu fix, v0.367 the Ready Room, v0.368 people coming, going and carrying, and action shots in away fights. The overnight run before it (`decisions.md`, Dec 29 23:06): v0.359 away teams with new turns, v0.360 roles, throwables, hazards and statuses, v0.361 mutation powers, Flash Doses and more arenas, v0.362 smoother big ships, v0.363 card games in 3D, v0.364 roulette and slots in 3D, v0.365 the pool table relit with action shots. Before that, endgame stage A: v0.347 mission intel and the sleeping wormhole, v0.348 Take Command, v0.349 captures, v0.350 saved teams, On call, Temp crew, v0.351 away-team prototype (Menu, Prototypes), v0.352 ship models and real pictures, v0.353 refit screen, v0.354 craft in battles and parts in use, v0.355 the Elsewhere, v0.356 CAM’s answers, v0.357 alien trials and monsters, v0.358 the wardrobe and earned marks. Restore point from before it: branch `restore-v0.346`.
- **Mat is testing:** v0.369 to v0.374 (boarding), then v0.375 to v0.378 (the Rift). Also v0.366 to v0.368, away teams. He played v0.359 to v0.365 on Dec 30 and liked the card games, Hot Dose and pool.  Also open: v0.347 to v0.358. Before that and still open: v0.341 to v0.346, v0.329 to v0.340 on the phone, v0.317 to v0.328, v0.315 to v0.316 with his partner, v0.296 to v0.314.
- **Next:** his test notes and his Rift notes, then the order at the top of `docs/roadmap.md`: Rift pushes 5 to 7 in `docs/roadmap.md`, then settlement raids. The trailer is made last; films need his topic list and one approved sample.
- **Main chat:** a new main chat took over on Dec 22, 2026 after v0.290. It's the only one that pushes.
- **Look files:** `css/style.css` (layout, palette), `css/look.css` (what everything's made of, section colours, icon font), `css/battle.css`, `css/menu.css`; `js/battlescene.js`, `js/logos.js`, `js/menuscene.js`, `js/penview.js`, `js/icons.js`.
- **Held:** see `docs/decisions.md` → On hold.

## Starting a new chat

1. Attach the repo (`midwesty/Spaced-Manifest`) and clone it. Read `CLAUDE.md`, this page, `docs/decisions.md`, the top of `docs/roadmap.md`.
2. Read-only copies of the sister repos when needed: `midwesty/Humanaquarium`, `midwesty/Spaced`, `midwesty/bopware`. Clone them **outside** this repo. **Never commit to them.**
3. Set up tests (see `docs/dev_handbook.md`): Node, Python with Playwright and Chromium.
4. Tell Mat what you understood the current state to be, in a few lines, before building anything.
5. Mat's saves and his fleet hub link and password are private. They never go in the repo. If you need his save (e.g. to make the intro reel's showcase ship), ask him to attach it, and keep it outside the repo.

## A second helper chat

Mat sometimes scopes in a second chat and brings a brief back. A helper chat should read the same docs, scope in its replies, and hand Mat a brief to paste here. For now, only the main chat builds and pushes, so versions and docs don't collide. Mat may allow helper chats to push later.

A helper chat can safely read the repo while the main chat is working; reading changes nothing. It sees `main` as of the moment it looks: everything pushed so far, but not work the main chat hasn't pushed yet. So:
- Before relying on the docs, fetch or open the latest `main`; a copy cloned earlier goes stale.
- "State right now" above is updated at the end of each batch, so mid-batch it may be a version behind. The top of `docs/build_log.md` is always the latest pushed version.
