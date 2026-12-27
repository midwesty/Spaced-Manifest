# SPACED: Manifest — roadmap

What's still to do, and only that. Built work is in `build_log.md`, decisions and reasons in `decisions.md`, how systems work in `design.md`.
Older scope notes for many of these items are in `archive/roadmap_to_v0.290.md`; look there before scoping one.

How to keep it short: when something is built, **delete it here** (the build log has it). When something is scoped or held, add one line.

Updated: Dec 26, 2026 (v0.305).

## Next
0. Mat tests v0.300 to v0.305 (herds, splicing, who lives aboard, homes, children), then a tuning pass on his notes: rent and fees, how fast guardians step up, splice odds.
1. Mat tests the Dec 26 run (v0.296 to v0.299: Pit fixes and Take off, two arenas, the runner builder, fleet multiplayer). Then a tuning pass on his notes, and scoping circuits together: a season across both games, how it fits the real game, and progression.
2. File splitting: the first seven are out (v0.291). From here, split a screen only when we're about to work on it. Good next ones: settings, photos and saved games; staffing and room cards; voice notes and fleet music. Leave colonies, stations and seed ships, and `js/sim.js` (stations and seed ships run their own copy of it).
3. Mat's test notes on v0.282–v0.290.

## Animals and labs, round two (built Dec 27 as v0.306–v0.310; what's left)
1. **Training films** (Mat, Dec 27: roadmap only for now), a second set beside the joke films: exposures, then herds and breeds, then the gestation tank. Teach the idea, link to the chart.
2. **Give temper and hardiness a real job.** Today temper only matters while taming, hardiness mostly when releasing.
3. Tuning after Mat's test: volunteer pay and trust, perk sizes, a herd dose at 1 exotic per 10, the pen's 8 places, 20% for a level 4, monster odds and recovery time.

## Mat's notes, Dec 27 11:34 (scoping, NOT greenlit; on hold while he gathers more)
1. **Children with adult habits** (bug, checked): `habitOf` and `habitsDay` have no age check, so a baby can show "A drink after shift" and gets its mood and health effect. No habits, gambling or money-sense line under 18.
2. **Tank children and the Wardroom.** Mat: every spliced child goes to the ward, but a living parent aboard is much likelier to become the guardian; nobody asks permission for DNA, raising a child is different. Claude agrees; proposal: the donors get a few days to decide (kindness, family wish, feelings about it), yes = their child as now; no = Wardroom and guardians as today, the donor stays "donor" on the family line. Exceptions: the captain is asked; a couple who are together take the child home. Children already with a parent stay.
3. **One people search everywhere.** Every picker has its own five quick filters. Give them all the Crew list's finder (people, department, skill, sex, age, state, favorites, sort). Two tools exist: `finderHTML` (Crew, Manifest, vault) and `peoplePicker` (26 uses).
4. **Shape of a child of two alien peoples.** Today any mixed body is put on a human frame. Mat: alien × alien should choose from those species' own body styles; keep the upright version as a switch, for extra cost or risk. Claude's proposal: a Body shape choice (first parent's, second parent's, chance, Upright at extra exotics and lower odds). The creature drawing already takes body, limbs, extras and colors. Clothes, volunteer trials and monsters only work on the human frame today.
5. **Tank page layout** (photo): on his PC the previews cover the third choice and the captions run under the buttons. Needs one column or a wider card.
6. **Station supplies** (checked): supplies from a station to our ship or a settlement use distance ÷ 10 for days, ignore relays and need no craft (`openDrop`, `openShipDrop`). Mat: a relay trip should be 6 hours each way, and you should pick a ship. Claude's proposal: pick a craft (station's, ship's, or settlement's) with its cargo limit, flown like any other flight; or pay for a hired courier.
7. **Stations don't know our relays** (bug, checked): `relayPoints()` reads the station's own list, and a station never gets our ship's or the fleet's relays (`S.fh` is empty there). So from the helm of a station (seed ships and headquarters ships too) every trip out is a slow flight, while the way back hops. Photo: Draane 11.3 days there, 6 hours back. Feed it the list like `extPull`.
8. Small, from the photos: "the The Debt" and "The The Debt"; a stray full stop before "Room for"; babies listed under Who goes on a rescue.

**Mat, 12:03 (still on hold):**
- Alien-shaped children can join trials and turn into monsters too: yes, as a later step. For now other body shapes simply don't need clothes; altering clothes to fit other shapes is a later roadmap item, done with that step.
- Supplies: stations and other ships have fleets of their own and can send a craft without a relay, at normal flight time, if it has a jump drive. The hired courier is good as a second option.
- Children who already live with a parent stay put: yes.
- **The yellow helm bar** (at the helm of a station, seed ship or headquarters ship) is too wide. He wants it small, in empty space, and **nothing else may move or change size**. Claude's proposal: a small amber pill in the empty middle of the top row, beside the day and captain, with the vessel's name, Back to my ship, and a number when home needs you; tap for the rest (needs, history, Break it up here). Narrow screens keep a slim row, because there's no gap up there.
- **Duplicate ship names** (checked): two separate things. Names come from 16 × 16 words picked per system, so different ships do share names. And a wrecked ship isn't taken out of service: `raidOutcome` adds a list (`survivorDays` is [low, high]) to a number, so the end date is broken and the ship keeps flying and can be wrecked again. Fix both: unique names per galaxy (keep existing ships' names where possible, same in every fleet game), and a proper end date.

## Small annoyances (fix as we go)
- Phone: the 8× speed button wraps onto its own row.
- Phone: the first tip covers CAM's walkthrough card on a new game, and the ship starts below the fold.
- Phone: with a big crew, the Crew page is dozens of screens long; the dead are mixed in near the top.
- CAM's walkthrough says "Space → Operations"; the tab is called Missions in the classic layout.
- Big ships pause for a fraction of a second once each game day.

## Before the public sees it
- **Unlocking (Mat, Dec 22):** new players shouldn't see everything on day one. Systems open up as they're earned, at least through the tutorial. Leading idea: the scanner or drive is broken, so you're stuck at Landfall until you repair it, which holds back markets, factions and far travel. To decide: whether new players can link with friends straight away (the fleet portal is at Landfall). Needs an "everything open" switch for testing, and existing saves stay open. Scope it once the menus settle.
- **The first hour:** a guided first week, or a showcase start on a lived-in ship. Goes with unlocking.
- **HUD and menu polish.** Later, once screens stop changing. Make the wide layout the default on wide screens. Maybe move the Look/Build buttons and Overlay onto the map.
- **Pin a goal:** a way to pin what you were doing, so you can find your way back after interruptions (Claude's suggestion, Dec 22; Mat hasn't decided).
- **Phone pass:** desktop comes first, phone stays working; a proper mobile pass later.
- **A test version (Mat, Dec 22):** somewhere to try builds before they go live. It must use its own saves and never touch the real fleet.
- Ownership check: a licence file, borrowed names and assets, nothing private in the repo. Whether to make the repo private.
- Settle the resource balance, then remove Settings → Resources (testing). Tune market prices, stock and gathering with it.
- Remove the admin teleport on the star map.
- Builder: list everything marked `_placeholder` for Mat to rewrite.
- Languages, near release.

## Story and goals (Mat, Dec 22: after the game is fully working, maybe once there are players)
- Mainline story missions that Mat writes, some bosses, some basic goals. No fixed ending.
- CAM story missions.
- The Poignance mystery, raider clans with bases, and peoples' politics as longer arcs; events that start chains.

## Bigger ideas
- **Homes, later:** renting out hangar berths, neighbours affecting a home, a first-person Wardroom and Residences.
- **Phone companion app (Mat, Dec 22):** check on the ship, read the inbox, answer requests from your phone. Its own small app, not a replacement for playing on iPhone. The game only runs where it's open, so orders would wait until the main game loads.
- Fleet cloud saves: pick up your ship on any device with your fleet login. Undecided.
- A shared fleet clock. Unblocks fleet mates booking seats on shuttle lines.
- Going offline button and offline badge; a long helm lease on stations.
- Mat's 3D additions, and a fixtures pass (real furniture people use in the deck rooms).
- Walkable villages and colonies; first person part 2 (doors, stations to use and repair, animals at eye level).
- One feed for everything you own, with a Captain or Steward job on stations and seed ships.

## Racing, Pit and battles
- Unlocking Pit parts and part levels (Mk I to III) in the real game: some won in the Pit, some opened by engineers. The ten new parts are marked `proto` in `data/automachs.json` until then. The prototype keeps every part open for testing (Mat, Dec 24).
- Ship battles: the same action pass as racing and the Pit (shared camera, intros, banners, replays, slow-motion finishes). Visuals only, no rule changes. Later, after the Pit (Mat, Dec 24).
- Hull Running: trace a track on your own hull, full Track Mode. More tracks. Unlocking runner parts in the real game (21 are marked `proto` in `data/hullrun.json`).
- Scrap Pit: betting on fleet fights, ground and air berths; more arenas (a low-gravity one is the front-runner; five or six in all for circuits). The bar's own fleet co-op fights still run on the old ship-battle version; the new multiplayer is in Prototypes.
- Bringing the new arenas, Take off, the runner builder and multiplayer into the real game: with circuits and unlocks.
- Fleet games: hand over if the host leaves, resume after a reload, fleetmates watching.
- Take command: switch an automated fight into a turn-based one. Per-craft defence switch.
- Fleet battles: hand over if the host leaves, resume after a reload.
- Battles, version two: section damage, lasting damage, targetable boss sections, damage types, Battle Rank effects, boarding fights, multi-ship fleets.
- Group defence part 2: helpers share the damage; ships in orbit help.
- Practice battles between friends (PvP).

## Factions, money and the shady side
- Choose your path, the rest: the balance pass, retaliation part 2 (attacks on fleet mates leave trails), a dirty-money pot for all shady income.
- Fronts: fleet-mate partners (needs a hub change; on hold). Deeds done as a front, headquarters ships, front rooms, laundering and cutting loose are built (v0.165–v0.170); check what's left before scoping more.
- Moving colonies to the ship-style building (needs Mat's OK after he tries the ground-headquarters pilot).
- Interdicting other ships; fleet mates' hunters.
- Factions capturing outposts and spreading on their own. Resettling ruins. Crew leaving or mutinying over dirty work.
- Our company: its freighters as real traffic, routes through the portal, a charter that founds a colony. More laws; councils voting against us.
- Each ark's own currency with exchange rates; trade runs to native peoples.
- Colonists opening shops; managers for company businesses; captain spending ideas; loans.
- Fleet money comparison. Whether instant fleet gifts stay in the real game.

## Fleet and flying
- Fuel for craft based at stations and other ships; one shared Trade place for colony and fleet freight; standing freight as repeating flight plans.
- More station orders from Comms (start supply runs, wake a sleeper, assign jobs).
- A seed ship docking with friends' ships (hub change).
- Council vote on moving a station.
- Sharing registered breeds with friends' Codexes (hub change).
- Megaprojects, beacons and time capsules, fleet events, sharing designs.
- Supply bonuses for a docked crew. An optional expiry time for inbox requests (only if it bugs Mat).

## Rooms, TV and Game Room
- "Media that follows you", the rest (friends sharing one show as they move), after Mat tests the one TV.
- Quarters: a guest book for friends, a curved viewport, pets wandering in.
- Video messages next to voice memos; live video calls maybe.
- A drinking game, a card-duel game (seed: Spaced's Void Draw), venue building, BOP TV on the wall TV (once cleared).
- The kitted-out test ship under Prototypes (keep it away from fleet syncing first).
- Another pass on the Better Off Published logo.

## Crew, animals and worlds
- NPC ships: crews mingling, couples and families, people who sign on elsewhere turning up again. Traders and life events in villages.
- Peoples: taming released animals, territory over generations, their own exposure drift.
- Animals: breed shows, exposure suits, breeding goals, more body plans, better species names, a second look at crossbreeding groups.
- Accident pack (mostly injuries, off by default). Days off that reduce output.
- More mission types: envoy, megafauna capture, lost-ship recovery, deep-space missions; missions from more rooms.
- Colony raids and system events shown in 3D.
- Captain's banishment and excommunication. A second cryo vault and pod limits.
- A barber shop. Daily Gale extras (classifieds, letters, council quotes, colony news). A start as a seed ship.
- More walkthrough chapters; highlight the button a tip is about.
- Small comforts: pause on events, log filters, follow-a-person notices, counts on picker filters, what the live view does when it duplicates the main screen.
- A bigger deck build area (risky, not needed now).

## Waiting on Mat's writing (all flagged in the data)
- Poignance's backstory and dialog; names for the native peoples, with one line each on how they see us.
- Mission, event, tip, walkthrough and Handbook text; Fleet Film scripts and voiceovers; the menu tagline and credits.
- Company names, blurbs and perks (`data/leases.json`), and opening hours (`data/hours.json`).
- More jukebox songs.
