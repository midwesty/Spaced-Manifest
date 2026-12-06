# SPACED: Manifest (working title)

A generation-ship command game set in the SPACED universe. You wake alone aboard *The Virgin Gale* with ~300 sleepers and CAM, the ship's conflicted AI. You choose who to wake, build out the ship, send crew on missions, study alien species, found colonies, and watch the stars change humanity one body part at a time.

**Status:** Phase 0, data and design only. No game code yet.

Vanilla HTML/CSS/JS, no build step, GitHub Pages, JSON-driven (BOPware house rules).

## What's here

| Path | What it is |
|---|---|
| `docs/design.md` | Every design decision so far, in one place |
| `docs/lore.md` | Canon for this game (this game is now the SPACED canon source) |
| `docs/data_reference.md` | What each data file holds and how files link together |
| `docs/phase0_review.md` | The short list of things Mat needs to look at |
| `data/` | All game data (JSON + CSV); Builder-editable later |
| `tools/` | Scripts that generated the data, plus the validator |

## Before every commit

```
python3 tools/validate.py data
```

It checks every cross-reference (rooms, skills, departments, exposures, family links) and confirms the first-act wake puzzle is solvable. It must print `OK`.

## Source data

Humanaquarium's activity and job lists were read from a local copy. Nothing was changed in the Humanaquarium or Spaced repos.
