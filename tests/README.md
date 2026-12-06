# Test harness

Run everything before a release: `sh tests/run_all.sh`

1. **tools/validate.py**: every data file cross-checked; the first-act wake puzzle must be solvable.
2. **sim_test.js** (Node, well under a second): a scripted playthrough; no broken numbers; same seed gives the same ship; save/load continues identically; neglect has consequences; safe offline mode keeps people alive; a captain's death hands command to an heir or CAM's pick; the off-role penalty; hull expansion.
3. **browser.py** (headless Chrome, about a minute): plays the real page at phone and desktop size (intro, creator, waking, building, duties, a mission with the captain, save and reload, keyboard room access). Fails on any page error or if the page gets wider than the screen. Screenshots go to `tests/shots/` (not committed).

Rules carried over from Humanaquarium: the simulation's dice live in the ship (`rand()`), never `Math.random()`, so the same seed always gives the same ship. New systems get an on/off switch in `S.cfg.switches`.
