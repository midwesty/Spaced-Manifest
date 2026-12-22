# SPACED: Manifest — start here

For a new chat (or a second helper chat) picking up this project. Read this page, then `docs/decisions.md`, then the top of `docs/roadmap.md`. Together they say what the game is, how Mat and Claude work, what's been decided and why, and what's next.

## The project in one paragraph

A generation-ship command game in the SPACED universe. You wake alone aboard **The Virgin Gale** with a cryo manifest of sleepers and **CAM**, the ship's conflicted AI. You wake people one at a time, build the ship like a city (decks, rooms, a hull you grow), send crew and craft on missions, study and breed alien species, found colonies, deal with peoples and factions, fight (automated and turn-based), and play with friends through a shared fleet hub. Built on ideas and code ported from Mat's Humanaquarium (people sim) and SPACED (party RPG). Live at GitHub Pages from `main` of `midwesty/Spaced-Manifest`.

## Who's who

- **Mat**: creative director, owner (Better Off Published / BOPware). Not a coder. Tests on iPhone Safari and desktop Chrome, often with his partner and a few friends in one fleet. Often writes by voice-to-text, so read for meaning.
- **Claude**: lead developer. Writes all code, tests it, pushes it, explains changes in plain words.

## How we work

1. **Scope first, then build.** Mat brings ideas and test notes. Claude answers in the chat (not in files): what it found, what it suggests, questions that change the outcome. Nothing gets built until Mat says go.
2. **"Hold" means hold.** When Mat says he's holding, don't build; scope and answer.
3. **When he says go**, keep the pipeline full: build version after version up to the agreed stop point, running tests in the background while building the next piece. Stop early only for a real question or problem.
4. **One push per version** straight to `main` (no branches), each tested. Mat plays the live game.
5. **Record decisions the same day** in `docs/decisions.md` (what, why, what it replaced). Update `docs/roadmap.md` when anything is built, scoped or held.
6. **Finish each batch with a short report**: what's live, what to test (points to `docs/test_checklist.md`), anything Mat must decide, and where we stopped.
7. **Reuse before rebuilding.** If something similar exists (the TV, the people picker, the wide layout, the Game Room engine), extend it.

Mat likes: plain words, short phone-sized answers, options with a recommendation, being told honestly when something is a bad idea or out of reach, and fun details. He dislikes: re-asking things already decided, suggestions that forget what's built, in-game text that says "placeholder", and losing his saves.

## Where things are

| Path | What |
|---|---|
| `CLAUDE.md` | Short project rules (loaded automatically) |
| `docs/decisions.md` | **Standing rules, things on hold, every decision and why. Read before scoping.** |
| `docs/roadmap.md` | Mat's checklist: built, next, held, waiting on Mat |
| `docs/design.md` | How each system works (long; per feature) |
| `docs/build_log.md` | What changed in each version, newest first |
| `docs/test_checklist.md` | What Mat should try for each version |
| `docs/dev_handbook.md` | Running tests, the debug harness, pushing, private data, known flaky tests |
| `docs/lore.md` | Canon (this game is now the SPACED canon source) |
| `docs/data_reference.md` | What each data file holds |
| `js/sim.js` | The simulation (no DOM; runs in Node for tests) |
| `js/ui.js` | All screens and HUD |
| `js/view3d.js` | 3D models: people, ships, rooms, creatures |
| `js/gameroom.js` | The walkable 3D rooms (Game Room, bars, Bridge, Quarters) |
| `js/*.js` others | Battles, Pit, Hull Running, card games, pool, Hot Dose, films, CAM chat, jukebox, voice memos |
| `data/*.json` | Everything editable (Builder-ready). `_placeholder: true` marks text Mat will rewrite |
| `hub/Code.gs` | The fleet hub (Google Apps Script). **Mat deploys it himself; tell him before any change.** |
| `tests/` | `sim_test.js`, `battle_test.js`, `mp_test.js`, `mp_hub_test.js`, `browser.py` |
| `tools/validate.py` | Data validator; must print OK before every commit |
| `tools/dev/` | The debug harness for quick looks at the real page |

## State right now

Keep this section current at the end of each batch.

- **Version:** v0.289 (Dec 21, 2026). Live on `main`.
- **Mat is testing:** v0.282–v0.289 (send from anywhere, Bridge and Quarters, follow prompts, 3D screens, seat and walking fixes, one TV with Room / Just me, Fleet Films).
- **Agreed next batch (v0.290), waiting for Mat's go:** wardrobe overrides what the captain wore in, fix the cone under the pixel blur; remove the one-time name swap; coffee pot vs TV prompt; game music fades under your TV and films; CAM typing bubble, chime and glow; the CAM banner moves into the CAM pill (setting to bring it back); 🚪 Go to button in every 3D room's top bar; video messages on the roadmap.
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
