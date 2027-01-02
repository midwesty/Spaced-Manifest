# SPACED: Manifest — roadmap

What's still to do, and only that. Built work is in `build_log.md`, decisions and reasons in `decisions.md`, how systems work in `design.md`.
Older scope notes for many of these items are in `archive/roadmap_to_v0.290.md`; look there before scoping one.

How to keep it short: when something is built, **delete it here** (the build log has it). When something is scoped or held, add one line.

Updated: Jan 1, 2027 (v0.388).

## Next
000. **STOP here (v0.391): Mat tests pocket 1 in the real game**, plus the reworked hunt (v0.389) and fights on foot (v0.390). After his notes: **pockets 2, 3 and 4 in one series** (the Choir, the Fold, the Threshold, each on the same rails: `data/rift.json` go.pockets, `js/riftrun.js`), then the fleet sheet speed series, pockets with friends, the Hollow Station. A "Wait for me" for guests goes in with the speed series. The prototype buttons for the pockets come out before the public plays (spoilers).
00a. **Small fixes from Mat's pocket 1 test (Jan 2; waiting for his go):** hold CAM's tips while any film, battle opening or cutaway plays, then show them when the player takes control (boarding, hunt, barrier and Rift films, one change in `tipShow`); on the star map, when the ship is in another galaxy, say so and don't draw her in empty space; a bigger exit film after the Keepers. Film timings: later visual pass.
00a2. **Sending a mission can take the ship along without the player noticing** (Mat, Jan 2; later, solution not decided). Ideas: say "the Gale goes too, to X, N days, N fuel" on the send button and ask once before she leaves the system.
00b. **Left over from pocket 1:** Rift Drives for freighters, gunships, seed ships and flying headquarters (open after Mark II); supply ships that only get delays at the barrier; rushing straight for the goal still wins the Fold about nine times in ten, so tune it when it goes in.
000a. **Mat's prototype notes, Jan 1 16:15 (HOLDING; proposals not yet approved).** All four played well, nothing blocks. Checked in the code after his notes:
   - Hunt: too easy, a bit samey. Ideas on the table: the Passenger throws wrecks (his), two wrecks firing at once on harder levels (his), more wrecks. FOUND: wrecks never block a shot (0 of 2,427 in 60 test fights), though the tip says they do. Strength matching (`punch`) only counts our best single order without ammo, so a well-fitted ship outclasses it. Ramming reaches 13 units in any direction, which misses some spots that look adjacent.
   - Keepers: a straight run to the log wins about 3 rounds in, 75 to 95% of the time (computer team that never shoots).
   - Fold: doubles never shoot if we never do; a straight run wins in about 4 rounds on every level.
   - "Move ate my action": a move never costs the action; the cream-outlined squares are a sprint, which does. No gravity halves the blue squares, so they come up far more.
   - Threshold: the ending stops moving after about 3 seconds, and nothing says the thing behind the door is the station. **Polish pass (Mat, Jan 1 16:39): swap it for the approved Hollow Station, the spiral with the First Ark stuck in it, when the real station model is built; keep it moving, drift toward it.** No team picker yet; he asks if keen listeners belong.
   - All away fights: steady aim used after shooting is wasted (cleared at the end of the round) though it says "next shot". Offer steady aim beside the shot, clip on beside blowing a room. Cancel needs its own color. The breach blast should come before we place people. Reaching the objective is too quick in general.
   - **Sub-menus smaller (Mat, Jan 1 16:51), all on-foot fights:** after picking an action the panel grows and is mostly empty. Make it as tight as the main two-row action menu: no paragraph, name and targets in two rows, no height change if it fits.
   - Sprint squares can be clicked without pressing Sprint, so a sprint can happen by accident. Might need a look: only let them work after Sprint is pressed. Waiting on his testing.
   - The long wreck redrawn as one of the First Ark's fleet ships, not one of our standard hulls.
   - Wording: the Poignance is the ship, the Poignant are the people. Fix places that blur them (ship labels, tips).
   - Shared: the red and yellow "back to the fight" wipe is too fast to read.
   - Real version: the usual away-team picker and Ready Room instead of the basic menus. No multiplayer in any of the four yet.
00. **Mat tests v0.369 to v0.374** (seed ships, move colors, boarding both ways, Flash Doses, friends) **and v0.375 to v0.378** (the Rift wakes, the Drive, the Shallows, the Choir), then a tuning pass. Rift pushes 5 to 7 need his boarding notes first, settlement raids after the Rift. Later ideas: a broken-up seed ship becomes an advanced settlement; up to six players in an away team; planning ahead with friends, only if waiting drags.
0. Mat tests v0.300 to v0.305 (herds, splicing, who lives aboard, homes, children), then a tuning pass on his notes: rent and fees, how fast guardians step up, splice odds.
1. Mat tests the Dec 26 run (v0.296 to v0.299: Pit fixes and Take off, two arenas, the runner builder, fleet multiplayer). Then a tuning pass on his notes, and scoping circuits together: a season across both games, how it fits the real game, and progression.
2. File splitting: the first seven are out (v0.291). From here, split a screen only when we're about to work on it. Good next ones: settings, photos and saved games; staffing and room cards; voice notes and fleet music. Leave colonies, stations and seed ships, and `js/sim.js` (stations and seed ships run their own copy of it).
3. Mat's test notes on v0.282–v0.290.

## Boarding, from Mat's notes of Dec 31 (on the roadmap; no GO yet)
- **Later:** the TV you can move and shrink, in the other game modes, once it works in boarding. A galactic news feed beside the Daily Gale. Tap a log line to see that moment again.
- **Fleet sheet speed, its own series** (Mat, Dec 31 21:35): measure on the real sheet first, try each idea side by side, build only the winner. Ideas: whoever just played runs the raiders; a lighter check-in during matches; a direct link between browsers with the sheet as backup; the line that shows what the other player is choosing.
- **Later scope:** what killing costs. Today nothing beyond the prisoners you don't get.
- His 17 multiplayer notes are in `decisions.md`, Dec 31 20:40, with what the code really does today.

## Animals and labs, round two (built Dec 27 as v0.306–v0.310; what's left)
1. **Training films** (Mat, Dec 27: roadmap only for now), a second set beside the joke films: exposures, then herds and breeds, then the gestation tank. Teach the idea, link to the chart.
2. **Give temper and hardiness a real job.** Today temper only matters while taming, hardiness mostly when releasing.
3. Tuning after Mat's test: volunteer pay and trust, perk sizes, a herd dose at 1 exotic per 10, the pen's 8 places, 20% for a level 4, monster odds and recovery time.

## After v0.311–v0.314 (built Dec 27; what's left)
2. **Tuning after Mat's test:** courier price (50 plus 5 a light-year), how often donors say yes, upright's extra cost and odds.
3. Repeating supply runs out of a station, like the settlements' freight schedules (Claude's idea, not asked for).

## Playing together and the garage (Mat's notes, Dec 27 14:03; GO 15:33)
1. **Match timing, what's left** (built in v0.315): time it on the real Sheet with Mat and his partner (the waiting screen shows check-in times). If it's still slow, a light check-in for matches: the hub's `grp` call reads far less than a full `sync`; check its size limit and that a match isn't listed as an open room. Aim for no `Code.gs` change. Not doing: running the fight inside the Sheet.
2. **The garage in the real game** (its own scope, after the prototype test): buying parts, your own builds as presets, and Mk fairness between players (the host picks Even or Bring what you've got).

### Proposed pushes for the above (GO, Dec 27 15:33)
- **STOP after v0.316: Mat and his partner test** (match timing, undo, the garage).

## The new look, what's left (GO Dec 28 17:38; built as v0.341 to v0.346)
1. Mat’s test notes on v0.341 to v0.346, as they come. Later: the film library and new films (need his topic list and one approved sample), and the trailer last of all (after the Eye). CAM’s answers (v0.356) and alien bodies (v0.357, v0.358) are done.

Later, not in this run:
- **Settlements and ground headquarters:** towns and the land around them, after the choice about ship-style building.
- **Villages** as 3D places (menus only today).
- **Phone speed pass**: a big, busy save on Mat's iPhone, long sessions, heat, several 3D views at once.

Leave alone: the jukebox's neon look and the Daily Gale's newspaper look (the panels and menus around them match the rest). Poojectile stays exactly as it is.
Flat 2D mode stays as it is.

## The endgame batch (stage A greenlit Dec 29, 10:29; stop before boarding)
Battles in the main game, fleet craft builder, circuits, away teams, the Rift, the outer region, the ancient station and the Eye. What's settled so far is in `decisions.md` (Dec 29).
- Mockups: `archive/mockups/endgame/` (pictures and their source).
- **Away teams:** built through v0.368 (new turns, roles, powers, the Ready Room, coming and going, action shots). Waiting for Mat's test before boarding.
- **Boarding, scoped with Mat Dec 30 (needs his GO):** lead the fight yourself, or let the team handle it (a real fight with the same people, gear and odds, with a report you can watch), or hand over partway. Playing pays more from what you do; the main result is the same. When raiders board us: the On call team plus anyone already in that part of the ship. The mission sets where, how many and why; difficulty is a setting; the full setup lives on in the training room. Teams of five for now. Details in `decisions.md`, Dec 30.
- Later: AutoMachs and pets on away teams.
- **Order.** A (v0.347 to v0.368) and B, boarding (v0.369 to v0.374) are built; Mat is testing B. Next is **C, the Rift opens**, then D, then E. Settlement raids come after the Rift. Then films and circuits; the trailer after the Eye.

### The Rift plan (scoped with Mat Dec 28 and 29; written down in full Dec 31. Pushes 1 to 4 built as v0.375 to v0.378; 5 to 7 wait for his boarding notes and a GO)
Mat's rule for these rounds: anything he didn't question, he agreed with. Numbers are starting points. Story text goes in flagged for him to rewrite.

**C. The Rift opens.** Scope agreed Dec 31, 07:08. Pushes: 1 Landfall wakes and the relics; 2 Rift Drive and the jump; 3 the barrier and the Shallows; 4 Resonance prototype; 5 pockets 1 and 2; 6 pockets 3 and 4; 7 friends; STOP. 1 to 4 don't need his boarding verdict; 5 to 7 do.
- **The Rift acts like a planet at Landfall** in every game: it orbits, and you can fly to it and scan it. The scan starts the story. Mockups: `archive/mockups/endgame/rift_*.jpg`.
- **Left over from pushes 1 to 4:** Rift Drives for seed ships, flying headquarters, freighters and gunships (push 5); supply ships that only get delays at the barrier (with them); friends each seeing different clues in the Choir (push 7); the way into the first pocket replaces the "look inside" (push 5).
- **Three relics, each found a different way:** a power cell in a derelict, circuitry held by a faction (trade, talk, steal or fight), a keystone in a native nest or a planet anomaly. CAM decodes each in the AI Core over time (upgrades and staff speed it up), which points to the next.
- **Rift Drive** (a room). Mark I: three relics, 300 metals, 150 parts; opens pocket 1 and the Shallows. Marks II to IV: one real adventure and 6 Shearglass each; each opens the next pocket. Mark V: after the station is restored; crosses the second barrier (the Deep Reach can be explored from the Hollow before that). No grinding between Marks.
- **The jump:** 8 to 15 seconds, skippable, a gentle version for reduced motion, a cap on flashing.
- **The Shallows:** 5 systems past the barrier in each cluster, enemies about 1.8 times. Nothing already found moves. Places: the Bone Forest, the Dark Sea, the Ship Ring; the Stillness is in the Deep Reach. New life for both outer regions together: 6 animals, 4 crops, 3 kinds of enemy, one boss, a small people descended from Ark crew. Hollow is the exposure out there; no eleventh type.
- **Crossing the barrier:** a relay jump that crosses takes 12 hours, 6 on one side; flying takes the normal time for the distance, with a chance of trouble (details in `decisions.md`, Dec 31, 07:22). The tunnel, Landfall to the Hollow, opens after pocket 4 and moves the clock 6 hours. After pocket 1 (Mark II), freighters and gunships can fit a Rift Drive, 3 Shearglass each. Raiders are out there; trader ships aren't. The Ark-descended people trade at their own place.
- **Materials,** counted in handfuls: Shearglass (Shallows, Drive), Quickbone (Shallows, mending and grafting), Deepseed (Deep Reach, strongest grafts and the Eye).
- **Four pockets,** 20 to 40 minutes each, time stopped, not on the map, no relays, same order for the whole fleet: 1 the Graveyard (ship battle, then board a derelict); 2 the Choir (Resonance while things wake up); 3 the Fold (an away mission on a twisted copy of your own ship); 4 the Threshold (hold the anchor against the Rift creature while tuning). A cleared pocket stays cleared; leave, heal, come back. Losing throws you back to Landfall with damage and injuries; the difficulty setting decides the rest.
- **Resonance:** a ring of emitters set to match a pattern. Friends each see part of the clue; solo, you run them all and skilled crew reveal more. Strain rises each round. Small moves: bleed off strain, listen for a clue, take strain from a friend. Calm mode turns strain off. No timing. Six pillars, notes 1 to 5; you're told how many are right, not which; one pillar up or down a turn. Claude makes the notes, with a place for Mat's files.
- **Friends:** open the Rift yourself first; join runs up to your own next pocket, never past it; a clear counts for everyone whose next pocket it was; helpers get materials, XP and rank.
- **Admin buttons** that jump to any stage on a copy of the save.
- STOP.

**D. The station**
- We go to it; it never moves. Its system is at the tip of the Deep Reach and is shared by the fleet like Landfall; what surrounds it differs per galaxy. One station and Ark, one vessel, our normal menus at the helm.
- Win it: one ship battle to get in, then six sections: about three away fights with a twist, two without fighting, one mostly an Echo. Each is cleared, mended (8 Quickbone up to 24; each extra captain adds half again) and woken by an Echo.
- Sections: the Landing (a ring per captain; transferred crew arrive at once), the Memory, the Garden, the Loom, the Table (the warm room only the Child's Echo shows you), the Eye.
- Echoes, about 10 minutes, each in a style we have: the Pilot, the Engineer, the Doctor, the Security Chief, the Child, the Captain. Later change one thing in each: free them, keep them as a guide, or bring them through.
- The Ark: old, huge, wrecked; cleared and mended section by section; ordinary rooms repainted.
- Grafts at home: the Heart first (12 Quickbone, supports 2 grown rooms, then 3 and 4), others 8: the Nest, the Maw, the Dark Garden, the Graft lab, the Chorus. Cutting back returns half. The Grafted: people who agree, including the dying.
- The Deep Reach: 3 systems, enemies about 2.2 times. CAM moves in (Mat's story). Mat's music.
- STOP.

**E. The Eye**
- Pick a visited world and one of three ages. Release, plant, settle, leave an AutoMach, or teach one thing; come back and watch it change. Up to 3 changes per world, 10 game days to recharge, 2 Quickbone a trip, undo as often as you like. Friends' worlds need their yes; Landfall and what you own are safe.
- World type shifts a step or two, 3 to 5 new species, different resources, better or worse land for a settlement, descendants shaped by who you sent. People from an undone past who joined us stay.
- The Elsewhere becomes the Elsewhen. Deep runs: endless, optional, fleet record.

## The overnight run (Mat's idea, Dec 27 14:12; to scope with him, not greenlit)
For a night when Mat can't test or scope: many small versions in a row, each tested. Two bodies of work:
1. **Training films catalog**, real tutorials beside the joke films: running the ship, crew, colonies, stations, supplies, flying, money, labs. Replaces the narrower "Training films" item above. Tone (Mat, Dec 27): straightforward, a little goofy so they aren't a trudge. Needs from Mat first: the topic list and one approved sample film. Each film links to its Handbook page and a Take me there button.
2. **CAM's chat, better answers.** On 30 everyday questions (Dec 27, no save loaded), CAM's first answer was clearly wrong on 6: what a ward is, promoting someone, getting metals, changing an outfit, stopping someone drinking, why a crew member left. Plan: a test list of a few hundred real questions that must land; other words for the same thing and typo tolerance; answers for everything built since v0.281; "why" answers that read the save (why a colony is hungry, why a craft can't launch); follow-ups ("how do I fix that?"); "did you mean" instead of a wrong guess; a list of questions CAM missed that Mat can copy out. No outside AI in the first pass.

## Animals: what's left after v0.329 to v0.340 (built Dec 28)
1. **Mat tests the batch**, phone first, then a fix pass on his notes.
3. **Selling live animals, and balance, scoped together.** Young from a pen sell anywhere for base 20 x size x levels; registered breeds through our company for base 300 x size; ordinary herds can't be sold; neither uses the market. Idea: live animals as goods with prices by place, registered breeds as the premium. Balance: one good breeding pair may make far more meat than a full herd; bay space (12 for a 6-square Mk I) may be tight; a crewed husbandry bay makes about 1 unit a day for the market whatever is in it, which should follow the real herds. Tune the part and product numbers here (`husbandry.json` → parts, bodies).
4. **Living worlds, then terraforming, then whole worlds** (each scoped on its own). Released animals get a one-time result and then never grow, spread or change.
5. **Progression pass:** reasons to go back to worlds, like New life signs, that also give relays a point.
6. Later idea: a tie-in between cyborg animals and AutoMachs.
7. **Watch, not a confirmed bug:** Mat remembers an earlier human and Lumari tank child that isn't in the lab, on the parents or on the Children card (Dec 28). No cause found in the code. Recheck when his current one is born, 22 game days from Dec 28.

## Small annoyances (fix as we go)
- Midnight on a very big ship still takes longer than any other moment (about two thirds of what it was, v0.362). If Mat still notices it on his phone, the next step is spreading the day's sums over several moments, which needs care with saves.

## Before the public sees it
- **Unlocking (Mat, Dec 22):** new players shouldn't see everything on day one. Systems open up as they're earned, at least through the tutorial. Leading idea: the scanner or drive is broken, so you're stuck at Landfall until you repair it, which holds back markets, factions and far travel. To decide: whether new players can link with friends straight away (the fleet portal is at Landfall). Needs an "everything open" switch for testing, and existing saves stay open. Scope it once the menus settle.
- **The first hour:** a guided first week, or a showcase start on a lived-in ship. Goes with unlocking.
- **HUD and menu polish.** Later, once screens stop changing. Make the wide layout the default on wide screens. Maybe move the Look/Build buttons and Overlay onto the map.
- **Main menu visuals, round two:** Mat has notes on the new menu (colors, and things being easy to see). Ask him for them; some overlap with the away-team clarity fixes.
- **First-time choices (Mat, Dec 29):** in the production pass, walk new players through choosing a few settings that matter (difficulty is one). Leave the rest in Settings.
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
- **The garage in the real game (Mat, Dec 27; needs scoping, after the prototype version).** Same look, layout and animation as the prototype garage, different rules: the captain buys bodies and parts, builds several runners, keeps them as their own presets and picks one per race. The prototype stays Mario Kart style, everything open. To settle: how parts and Mk levels are earned; keeping races against friends fair when one has all Mk III (choices to weigh: a level cap per race, everyone raced at the same level, or budget classes); what single player and multiplayer each allow.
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
- **Progression pass (Mat, Dec 28):** use reasons to go back to known worlds (New life signs, and things like it) to push relays and the travel loop; unlocks tie in here.
- **Living worlds, then terraforming (Mat's idea, Dec 28; needs its own scoping):** released animals that grow, spread, compete and adapt, with a page to follow them; then changing a world with plants, animals or a machine; then whole worlds that develop from it.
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
