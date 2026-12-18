# SPACED: Manifest — project rules

- Mat is the creative director and a non-coder; Claude is lead developer. Explain changes in plain words.
- Vanilla HTML/CSS/JS, no build step, GitHub Pages, JSON-driven data. Works on iPhone Safari and desktop Chrome.
- **Never change other repos** this game draws from (Humanaquarium, Spaced). Read-only copies only.
- Run `python3 tools/validate.py data` before every commit; it must print OK.
- Data IDs never change once used; labels can. New content merges in additively.
- Accessibility is a standing requirement: everything in 3D also available as readable lists, shape plus color on icons, captions, reduced motion, no reflex timing.
- Engineering rules from Humanaquarium: admin sheets, save export/import, a test harness and a validator from day one; IndexedDB saves; deterministic simulation (same seed, same ship); new systems get an on/off switch.
- Design decisions live in `docs/design.md`; update it when a decision changes.
- `docs/roadmap.md` is Mat's checklist of what's next; update it whenever something is built, scoped or added.
- Tips: every new tab, sub-tab, mode, panel or feature gets a tip in `data/tips.json` (and a `tip('id')` call or a `TIPKEYS` entry where it first appears), plus Handbook coverage: new rooms need an `about`, new missions an `about`, new falling resources a `fixes` entry. The validator fails on any tip the game asks for that tips.json lacks.
- Every new or revamped tab, screen or builder uses the wide-screen layout from day one: all three columns at their established sizes (like Build and Animals), filled out properly, and placed where it makes sense with cross-links from the places players would look for it.
