#!/bin/sh
# The quick check for one version: the data and rules tests, plus only the areas you touched.
#   sh tests/quick.sh racing          (or several: sh tests/quick.sh racing rooms)
# Areas: battles colonies crew fleet money racing rooms ship space. "ship" also plays the start of a new game.
# It does not replace the full test (sh tests/run_all.sh), which still runs before anything goes live.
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
[ $# -eq 0 ] || AREA="$*" python3 -u tests/browser.py
echo "QUICK CHECK PASSED in $(( ($(date +%s) - t0) / 60 )) minutes"
