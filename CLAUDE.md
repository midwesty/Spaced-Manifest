# SPACED: Manifest — project rules

**New chat or helper chat? Read `docs/START_HERE.md` first, then `docs/decisions.md`, then the top of `docs/roadmap.md`.**
- Before scoping or suggesting anything, check `docs/decisions.md` (standing rules, what's on hold, what Mat decided and why). Don't re-ask settled questions.
- When Mat decides something, add it to `docs/decisions.md` the same day (date, what, why, what it replaced). Keep "State right now" in `docs/START_HERE.md` current at the end of each batch.
- How to test and push: `docs/dev_handbook.md`.

- Mat is the creative director and a non-coder; Claude is lead developer. Explain changes in plain words.
- **Big new features start in their own file**, not in `js/ui.js` or `js/sim.js`: screens in `js/ui/<part>.js` (add a `modulepreload` line to `index.html`), engines and 3D views in `js/<feature>.js`. After editing any screen file run `node tools/dev/split_ui.js link`.
- Quick check for each version (`sh tests/quick.sh <areas>`); the full test (`sh tests/run_all.sh`) before anything is pushed live.
- Vanilla HTML/CSS/JS, no build step, GitHub Pages, JSON-driven data. Works on iPhone Safari and desktop Chrome.
- **Never change other repos** this game draws from (Humanaquarium, Spaced). Read-only copies only.
- Run `python3 tools/validate.py data` before every commit; it must print OK.
- Data IDs never change once used; labels can. New content merges in additively.
- Accessibility is a standing requirement: everything in 3D also available as readable lists, shape plus color on icons, captions, reduced motion, no reflex timing.
- Engineering rules from Humanaquarium: admin sheets, save export/import, a test harness and a validator from day one; IndexedDB saves; deterministic simulation (same seed, same ship); new systems get an on/off switch.
- How each system works lives in `docs/design.md`; what was decided and why lives in `docs/decisions.md`. Update both when something changes.
- `docs/roadmap.md` lists only what's still to do. Delete an item when it's built (the build log has it); add a line when something is scoped or held. Skip `docs/archive/` unless you need old scope notes.
- Tips: every new tab, sub-tab, mode, panel or feature gets a tip in `data/tips.json` (and a `tip('id')` call or a `TIPKEYS` entry where it first appears), plus Handbook coverage: new rooms need an `about`, new missions an `about`, new falling resources a `fixes` entry. The validator fails on any tip the game asks for that tips.json lacks.
- Every new or revamped tab, screen or builder uses the wide-screen layout from day one: all three columns at their established sizes (like Build and Animals), filled out properly, and placed where it makes sense with cross-links from the places players would look for it.
- Mat's save, his fleet hub link and password never go in the repo. Tell Mat before any change to `hub/Code.gs`.
- Never show the word "placeholder" in the game; flag it with `_placeholder: true` in data.
- Every fixture and piece of furniture in a 3D room gets a prompt or small interaction.
- Reuse existing systems (one TV, one people picker, one wide layout, one room engine) before building new ones.
