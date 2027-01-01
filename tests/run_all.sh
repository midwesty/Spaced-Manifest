#!/bin/sh
# The full test: everything, before anything goes live. From the repo root: sh tests/run_all.sh
# The quick ones go first, so a simple mistake shows up in seconds.
set -e
t0=$(date +%s)
python3 tools/validate.py data
node tests/mp_hub_test.js
node tests/mp_test.js
node tests/mp_games_test.js
node tests/mp_away_test.js
node tests/battle_test.js
node tests/away_test.js
node tests/boarding_test.js
node tests/rift_test.js
node tests/riftrun_test.js
node tests/shallows_test.js
node tests/choir_test.js
node tests/pockets_test.js
node tests/awaymoves_test.js
node tests/animals_test.js
node tests/sim_test.js
python3 -u tests/browser.py
python3 -u tests/mp_browser.py
python3 -u tests/mp_away_browser.py
echo "EVERYTHING PASSED in $(( ($(date +%s) - t0) / 60 )) minutes"
