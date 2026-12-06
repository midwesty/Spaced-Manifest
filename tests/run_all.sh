#!/bin/sh
# Run every check before a release. From the repo root: sh tests/run_all.sh
set -e
python3 tools/validate.py data
node tests/sim_test.js
python3 tests/browser.py
