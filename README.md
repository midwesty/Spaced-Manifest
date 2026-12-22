# SPACED: Manifest

A generation-ship command game set in the SPACED universe. You wake alone aboard *The Virgin Gale* with a manifest of sleepers and CAM, the ship's conflicted AI. Wake your crew, grow the ship into a city, send craft and crews on missions, study and breed alien life, found colonies, deal with factions, fight, and fly with friends through a shared fleet.

**Play:** GitHub Pages from `main`. **Status:** in active development and playtesting (see `docs/build_log.md` for the latest version).

Vanilla HTML/CSS/JS, no build step, JSON-driven data (BOPware house rules). Works on desktop Chrome and iPhone Safari.

## Start here

| Path | What it is |
|---|---|
| `docs/START_HERE.md` | The project, how we work, current state, how to pick up in a new chat |
| `docs/decisions.md` | Standing rules, what's on hold, every decision and why |
| `docs/roadmap.md` | What's built, next, held and waiting on Mat |
| `docs/design.md` | How each system works |
| `docs/build_log.md` | What changed in each version |
| `docs/archive/` | Old roadmap and test checklist, kept for reference |
| `docs/dev_handbook.md` | Tests, the debug harness, pushing, private data |
| `docs/lore.md` | Canon |
| `data/` | All game data (Builder-editable) |
| `tests/` | Simulation, battle, multiplayer, hub and browser tests |
| `tools/` | Validator, generators, `dev/` quick-look harness |

Before every commit: `python3 tools/validate.py data` must print OK.

Nothing here is changed in the Humanaquarium, Spaced or BOPware repos; they're read from local copies.
