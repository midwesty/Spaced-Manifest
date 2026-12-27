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

## Animals and labs, round two (**GREENLIT Dec 27, 9:47:** v0.306 lab fixes, v0.307 chart and preview, v0.308 breeding pens, v0.309 people, v0.310 monsters, built in a row, then one test list)
Agreed to roadmap (1–5):
1. **Preview before Expose:** picture, good, bad, new strain, chance for this kind of body, like the Combine preview.
2. **A mutation chart** (Mat, Dec 27: a button in the Animals tab; blank until discovered; compare kinds of animal in one place). Exposures down, kinds of body across. Claude's proposal: the first use of an exposure fills in its good and bad side; trying it on a kind of body, or studying one in the xeno lab, fills in that match; existing ships start with what they've already done; the Expose preview shows only what's known; rare blends as a page of silhouettes. **Decided by Mat Dec 27:** blank for new players; a setting to reveal it all, off by default; existing ships get credit for species already studied and exposures already used.
3. **Rare blends stay secret** until found; the preview only hints.
4. **Training films**, a second set beside the joke films: exposures, then herds and breeds, then the gestation tank. Teach the idea, link to the chart.
5. **Give temper and hardiness a real job.** Today temper only matters while taming, hardiness mostly when releasing.
Found Dec 27, bugs and wording:
6. Expose at level 3 still takes an exotic and does nothing. Block it and say "Already at the top level". Show progress to the next level (30 of 60).
7. "No visible change yet" shows even when a second exposure went up a level, because it only watches the strongest.
8. Youngsters: the game says exposure costs less; it still costs 1 exotic (rounding).
9. Generations stall silently when a herd is at its limit or the pens are full. Say so, and show "next generation: 6 of 10 births".
Proposed, Mat to decide:
10. **Newborn picks and lines from the babies** (scoping Dec 27). Claude's proposal: herds stay groups, no list of every animal. Each generation shows 3 or 4 standout young with picture, inherited levels and strain; ignore them and they join the herd. Pick a pair to start a line. A goal per herd ("Bioelectric 3, strain under 4") so only young that fit get flagged. Lines sit under their parent herd in the list. First idea: when a generation is born, take some young as their own herd, with only what they were born with (parents' levels, sometimes one lower), picked-up exposure gone, youngster bonus on. This is the loop Mat expected.
   - **Newer idea (scoping Dec 27, 9:02), Claude's proposal: the breeding pen.** Herds are for producing; a breeding pair is for improving. Pick two animals (Mat: picking the pair is the missing piece) and they get their own pen. Expose only them. Their litters are the only animals shown one by one, each with its own inherited levels. Keep the best two as the next pair; the rest join the herd or become food or stock by rule. When it's right, the line grows into a herd and can be made a breed.
   - Levels 4 and 5 can only be bred, never dosed (3 is the cap today). First odds with both parents at the same level: 55% same, 20% one higher, 20% one lower, 5% lost.
   - Exposing a whole herd should cost more than a pair (1 exotic for any number today). Litters need to come faster than herd births (a goat pair has a baby about every 28 days without breeding staff).
   - **Mat, Dec 27 9:06: the breeding pen is probably the fix; yes to levels 4 and 5 from breeding only.** He asked for more on "pick two" (where it sits, what the player sees).
   - **Agreed by Mat Dec 27, 9:12:** one breeding pen per husbandry bay (two at Mk III); a Pick a pair button on every herd card (same kind = breeding pair, same class = lab cross, different class = splice) replacing the Crossbreed and Splice menus; pairs listed with the herds; extra young join the herd by default, or food, sell, freeze, or a herd of their own.
   - Claude's proposal for young: they wait in the pen (about 8) with no deadline; review birth by birth or all at once. When it's full, the rule moves the weakest out and the best stay. Swap one parent or both. Joining a herd averages levels, so the game shows the result first and offers "their own herd". Litter size by kind of animal. No inbreeding penalty. People stay in the gestation tank.
   - Proposed build order: (a) dose block, progress, generation note, lab slots, freezing; (b) chart and preview; (c) breeding pens with levels 4 and 5; (d) exposing people, once scoped. **Mat, Dec 27 9:20: plan agreed; training films wait on the roadmap** (do them with films for other tutorials). Jobs for temper and hardiness scoped separately.
   - Maybe one "pick two" button for everything: same kind = a pair, different kind = the lab cross, different body = a splice.
11. **Freeze animals** (Mat wants it: a pair or more, maybe on the embryo list). Claude's proposal: one Freeze button, any number, kept exactly as they are in the cryo bay, on one Freezer list with the Earth embryos. Today only wild specimens in the xeno lab can be frozen.
12. **Exposing people on purpose** in the mutation lab, by body part. Mat, Dec 27: probably yes, with volunteers; scope it on its own later, including real benefits and how it plays. Never built (exposures.json calls it "late game"). Volunteers, feelings, med bay reversal at level 1.
   - **Mat, Dec 27 9:20:** a volunteer is open to anything the player picks (no personal comfort limits by type or level); consequences for over-exposing or making someone volatile, the same for everybody; likes an edict that's switched on and pays volunteers; mutations should be useful (people who eat less, fighters); avoid remapping what mutations already do; his day-510 crew are already mutated and must be part of it.
   - What people's mutations do today: a small effect per type (work, food, water, air, power, morale); each changed part adds 1 to 3 to a stat (head Wit/Presence, torso Grit, arms Might/Tech, legs Agility, internal Grit), about a fifth of that on trained skills; +2 mission odds for each person who tolerates the world. The 150 named abilities are only words. Strain counts each type once at its highest level, so one type all over the body costs no more than in one part.
   - Claude's proposal: keep all of that and add one perk to each of the 50 body-part lines (type × part), from a small set of effects (kind of mission, kind of job, ship defense, healing), half at level 2 and full at level 3, capped per team. Existing crew get theirs at once.
   - **Mat, Dec 27 9:28, decided:** edict with pay yes; nobody under 18; perks idea good; lab doses stop at 3 for people too, and their children can reach 4 and 5 by the same rules as animals; no plain death from going too far: they turn into a **monster** (a mix of the mutations they took), may break out, hurt people or wreck rooms, get captured, and can then be abandoned, got rid of, or helped back over time to rejoin the crew with a permanent new body and personality. He'd like people in the brig to be forceable.
   - Checked Dec 27: natural and lab exposure draw the same way (3D and pictures, per body part). Level 1 is only eyes, hands and feet; level 2 recolours the part; level 3 changes its shape; internal is a glowing ring from level 2. To do: make level 1 easier to see; art for levels 4 and 5; the monster body (Hot Dose has one to start from); check the peoples whose bodies aren't human-shaped; make mutated passengers and visitors show it.
   - Claude's proposal: people reuse the animal breakout engine (S.loose). Never children. After capture: help them (counsellor, friends, family; weeks, with setbacks), set them down somewhere, or a last-resort order. No selling people (animal monsters can be sold). Brig: allowed, with a cost (trust in the program, kind crew, CAM, their people), and a kinder option: they agree to it for a shorter sentence.
   - **Mat, Dec 27 9:38, decided (replaces "only a lab dose can turn someone"):** anyone can go Volatile and turn from exposure out in the world too, settlers included, always with a warning first. Monsters are bigger than normal people. New games: on from the start. Existing saves: a one-time popup listing everyone who is Volatile, accept all, decline all, or one by one; declining keeps every mutation and puts them back at the edge, warned but not over.
   - How it works today (checked): strain is worked out from levels, one count per type at its highest. A settlement world doses one type, so it tops out at 3 strain and can't make anyone Volatile by itself; it takes about three types (3+3+2). Travelling crew mix types (missions, jobs, Hollow from voyages), so they're the ones at risk. Strain rolls only run for crew aboard, not colonists.
   - Claude's proposal: "settled" strain, a per-person discount (declining sets it so they sit at 7; the med bay treatment adds to it), mutations untouched. Warnings: when one more level would tip them over, on the mission card, and an alert on crossing 8 with about two weeks' grace before any chance of turning. Automatic mission picks skip people at the edge. A strain column and filter in the crew list, and the full-body picture on each person's page. If nobody is Volatile the popup names the closest few. Alien crew: their home exposure doesn't count. Settlements show it as strong single-type bodies and children born at 4 and 5. Monster size about 1.35 to 1.6 times (Hot Dose uses 1.35).
   - **Mat, Dec 27 9:42: yes to all three** (brig = captured raiders and our own lawbreakers; animal monsters can be sold, people can't; children never turn). He asked for the turning walked through step by step.
   - **Claude's proposal, the turning:**
     1. Alert on crossing 8 strain, inbox card with days left. Treat (settle strain in the med bay, best in the first week), confine now (brig cell, so turning hurts nobody), or let it happen. At about day 7 signs show (trembling, glow, crew worried, a second note). No chance of turning for 14 days, then a chance each day; under 8 strain cancels it.
     2. The turn: a full-screen card with the before and after, a roar, one Watch button (skippable, reduced motion safe). Confined or in the med bay under guard: no breakout. Otherwise loose; at home it's the deck view with a marker, away it's a mission or settlement event.
     3. Loose: same place animal monsters show plus the inbox and Crew. Shows the room they're in. Send security (odds from security patrol), talk them down (counsel, better if a close friend or family member goes), seal the room (buys time, damage to that room), or lethal force (order only). Up to 5 days, then security corners and confines, never kills by itself.
     4. Contained: brig cell, one monster per brig. Person page shows Monster, a Recovery bar and choices: help them (about 30 to 60 days, counselling crew and visits speed it up, setbacks; still in there: they remember names), set them down (settlement, station or wild), end it. No time limit.
     5. Back aboard: new body and personality for good, big in fights and heavy work, eats more, some fear then pride, can't be dosed again, can't turn twice. Friends and family react at each step.
   - **Mat, Dec 27 9:47, decided:** the captain isn't immune; treat them like anyone else (the game is meant to run through many captains). The minute someone becomes a monster, their monster DNA goes in the vault by itself, separate from their original DNA.
   - Edict "Volunteer trials": influence upkeep plus pay per dose, set by the captain. Changing list of adult volunteers (curious, brave, short of money, loyal, already changed). One shared trust in the program, moved by how people come out of it. Med bay can settle strain over time. Children never.
14. **More labs, more jobs** (Mat, Dec 27). Claude's proposal: mutation labs add up, 2 jobs each and 3 at Mk III; cloning labs grow 1, 2 or 3 at once at Mk I, II, III. Nobody loses a slot they have now.
13. **"What each lab does"**: one line on every lab's card, with slots used (tanks 1 of 2) and a button to add one.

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
