# Data reference

All files live in `data/`. IDs are lowercase with underscores and never change once used (labels can). Special room IDs: `anywhere`, `quarters_other` (someone else's quarters), `colony` (planet-side only).

| File | Holds | Links to |
|---|---|---|
| `stats.json` | The six SPACED stats | — |
| `departments.json` | 17 ship departments | home room → rooms |
| `skills.json` | 33 skills, each with a department and two stats | departments, stats |
| `rooms.json` | 45 rooms: grid size, power, staff, unlock act, build cost | departments, resources |
| `resources.json` | 17 resources; per-person daily use for air, water, food | — |
| `duties.json` | 54 ship duties (new content): room, skill, shift length, output, risk, exposure dose | departments, rooms, skills |
| `ship_leisure.json` | 24 new off-duty activities that only make sense aboard | rooms |
| `activities_triage.csv` | All 335 Humanaquarium activities + 48 system actions: keep / reskin / colony / cut / review, with the ship label and room | rooms, exposures |
| `activity_pool_triage.csv` | The 500-activity source list, triaged by category, for future Builder imports | — |
| `jobs_to_departments.csv` | 500 Earth professions → two ship skills + department (used for manifest backstories) | skills |
| `exposures.json` | 10 exposure types × 5 zones × 3 tiers; rules for stacking, decay, inheritance, shielding | — |
| `colony_culture.json` | Per exposure: 4 colony activities, a ritual, a belief seed | exposures |
| `missions.json` | 12 mission types: team size, skills, risk, rewards | departments, skills |
| `planets.json` | 12 biomes (exposure + resource weights), gravity/atmosphere traits, scan levels, generation rule | exposures, resources |
| `game_config.json` | Time, offline, failure, AI trust, off-role rules, mission odds, colonies, factions | — |
| `manifest_v01.json` | The first 30 sleepers | skills, departments, stats, exposure zones |

## A sleeper (manifest entry)
`id`, `pod`, `name{first,last}`, `gender`, `attraction` (adults only, same as the Humanaquarium rule), `ageAtSleep` (18+), `origin`, `earthProfession`, `dept`, `stats` (six, 1–6), `skills` (0–5), `traits` (Humanaquarium's 8, 0–100), `interests`, `goal`, `podCondition` (0–100; low = failing), `fileIntegrity` (0–100; corrupted parts unlock with AI trust), `revivalDays`, `exposure.hollow{zone:EP}`, `family[{id,rel}]` (mirrored both ways), `secret` (hidden story seed), `aiPriority` (hidden: how much the AI wants them awake).

## Regenerating
`tools/make_exposures.py`, `tools/make_core.py`, `tools/make_manifest.py` and `tools/triage_acts.py` rebuild everything. The manifest is seeded, so the same seed gives the same 30 people. Hand edits are fine, but after a hand edit don't rerun the generator for that file (or move the edit into the script).
