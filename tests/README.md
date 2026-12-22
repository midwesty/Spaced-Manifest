# Tests

- **While building a version:** `sh tests/quick.sh racing` runs the data and rules tests, plus only the areas you name.
- **Before anything goes live:** `sh tests/run_all.sh` runs everything.

| Area | What it plays |
|---|---|
| `ship` | a new game from the title screen, building, hull and outside parts, events and first person on the deck |
| `crew` | crew screens, duties, records, health, animals, alien crew, prisoners, the council |
| `racing` | the Scrap Pit, Hull Running, Prototypes, the orientation reel |
| `rooms` | the Bridge, the Quarters, the Game Room and its games, the pocket TV |
| `space` | Codex, peoples, factions, markets, fronts, the star map, a mission, save and reload |
| `colonies` | founding and building a colony, supply runs, freight |
| `money` | money breakdown, CAM chat, credits, settings, tenants, visitors, happenings |
| `fleet` | the pretend fleet: comms, voice, rooms, docking, stations, the bank, jobs |
| `battles` | turn-based battles |

Good to know:
- The browser test is one long playthrough cut into pieces (`SEGS` in `browser.py`). The full run plays them in order at phone and desktop size, side by side, plus a wide-screen pass. An area run starts each piece from its prepared save in `checkpoints/` (a made-up test captain, never Mat's save), loaded the way a player's own save loads.
- Refresh the prepared saves with `MAKE=1 ONLY=desktop python3 -u tests/browser.py`. Only needed when a version changes what an area test expects to start from.
- `ONLY=phone` or `ONLY=desktop` runs one pass. With `AREA=racing` it picks the size for that area (desktop by default).
- `REDRAW` is the wait between screen redraws in ms (100 by default). The test machine has no graphics card, so drawing 3D flat out starves everything else. `REDRAW=0` runs at full speed: do that now and then, and whenever a change is about smooth movement. Slowed redraws can't judge that.
- New browser checks go in the matching `seg_` function. A big new area gets its own function and a line in `SEGS`.
- It fails on any page error, or if a page is wider than the screen. Screenshots go to `tests/shots/` (not committed).
- The simulation's dice live in the ship (`rand()`), never `Math.random()`, so the same seed always gives the same ship.
