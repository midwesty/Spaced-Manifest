# SPACED: Manifest — roadmap

What's still to do, and only that. Built work is in `build_log.md`, decisions and reasons in `decisions.md`, how systems work in `design.md`.
Older scope notes for many of these items are in `archive/roadmap_to_v0.290.md`; look there before scoping one.

How to keep it short: when something is built, **delete it here** (the build log has it). When something is scoped or held, add one line.

Updated: Dec 27, 2026 (v0.328).

## Next
0. Mat tests v0.300 to v0.305 (herds, splicing, who lives aboard, homes, children), then a tuning pass on his notes: rent and fees, how fast guardians step up, splice odds.
1. Mat tests the Dec 26 run (v0.296 to v0.299: Pit fixes and Take off, two arenas, the runner builder, fleet multiplayer). Then a tuning pass on his notes, and scoping circuits together: a season across both games, how it fits the real game, and progression.
2. File splitting: the first seven are out (v0.291). From here, split a screen only when we're about to work on it. Good next ones: settings, photos and saved games; staffing and room cards; voice notes and fleet music. Leave colonies, stations and seed ships, and `js/sim.js` (stations and seed ships run their own copy of it).
3. Mat's test notes on v0.282–v0.290.

## Animals and labs, round two (built Dec 27 as v0.306–v0.310; what's left)
1. **Training films** (Mat, Dec 27: roadmap only for now), a second set beside the joke films: exposures, then herds and breeds, then the gestation tank. Teach the idea, link to the chart.
2. **Give temper and hardiness a real job.** Today temper only matters while taming, hardiness mostly when releasing.
3. Tuning after Mat's test: volunteer pay and trust, perk sizes, a herd dose at 1 exotic per 10, the pen's 8 places, 20% for a level 4, monster odds and recovery time.

## After v0.311–v0.314 (built Dec 27; what's left)
1. **Alien-shaped bodies, next step** (Mat, Dec 27: yes, later): volunteer trials, going Volatile and monsters for them; clothes altered to fit other body shapes. One job.
2. **Tuning after Mat's test:** courier price (50 plus 5 a light-year), how often donors say yes, upright's extra cost and odds.
3. Repeating supply runs out of a station, like the settlements' freight schedules (Claude's idea, not asked for).

## Playing together and the garage (Mat's notes, Dec 27 14:03; GO 15:33)
1. **Match timing, what's left** (built in v0.315): time it on the real Sheet with Mat and his partner (the waiting screen shows check-in times). If it's still slow, a light check-in for matches: the hub's `grp` call reads far less than a full `sync`; check its size limit and that a match isn't listed as an open room. Aim for no `Code.gs` change. Not doing: running the fight inside the Sheet.
2. **The garage in the real game** (its own scope, after the prototype test): buying parts, your own builds as presets, and Mk fairness between players (the host picks Even or Bring what you've got).

### Proposed pushes for the above (GO, Dec 27 15:33)
- **STOP after v0.316: Mat and his partner test** (match timing, undo, the garage).

## The new look, what's left (v0.317 to v0.328 did the rest; Mat's GO Dec 27 18:07)
1. **Battles**: ship and ground, the look together with an action pass. They already use the new ships and people, on the old stage.
2. **Settlements and villages**: after the choice about moving colonies to ship-style building (and Mat's ground-headquarters test), so the old town view isn't redrawn twice.
3. **Menus, panels, the main menu and logos**, mocked up at their own stop. Then small 2D icons, and Hot Dose.
4. **Phone speed pass**: a big, busy save on Mat's iPhone, long sessions, heat, several 3D views at once. Light 3D graphics is in everything already.
Flat 2D mode stays as it is.

## The overnight run (Mat's idea, Dec 27 14:12; to scope with him, not greenlit)
For a night when Mat can't test or scope: many small versions in a row, each tested. Two bodies of work:
1. **Training films catalog**, real tutorials beside the joke films: running the ship, crew, colonies, stations, supplies, flying, money, labs. Replaces the narrower "Training films" item above. Tone (Mat, Dec 27): straightforward, a little goofy so they aren't a trudge. Needs from Mat first: the topic list and one approved sample film. Each film links to its Handbook page and a Take me there button.
2. **CAM's chat, better answers.** On 30 everyday questions (Dec 27, no save loaded), CAM's first answer was clearly wrong on 6: what a ward is, promoting someone, getting metals, changing an outfit, stopping someone drinking, why a crew member left. Plan: a test list of a few hundred real questions that must land; other words for the same thing and typo tolerance; answers for everything built since v0.281; "why" answers that read the save (why a colony is hungry, why a craft can't launch); follow-ups ("how do I fix that?"); "did you mean" instead of a wrong guess; a list of questions CAM missed that Mat can copy out. No outside AI in the first pass.

## Next fix pass (Mat's test of v0.328, Dec 28; GO, Dec 28 12:17: v0.329 to v0.340)
1. **Taps on the phone** sometimes need several tries (Mat). Suspects: the screen redraws between finger down and up, or a portrait photo being taken blocks the tap. Not confirmed.
2. **Screens take a moment to flip** (Mat). Suspect: 3D views rebuilt on every switch.
3. **Automatic slaughter ignores "produces more"**: `herdDay` in `js/sim.js` ("slaughter the extras" and the slaughter duty) and the colony thinning leave out `yieldMul`. Slaughter one and the pens have it right.
4. **Claiming a challenge shows "Only ruins can be claimed."** The reward is paid. Cause: challenge buttons and Claim the ruins both use `data-claim`, so the ruins listener in `js/ui.js` also answers. Give ruins their own name.
5. **Make it a parent asks about the old one** (Mat: yes, Dec 28): a pop-up with which parent to replace and where the old one goes (own herd, freezer, join a herd, food, sell), warning that a herd averages levels. Then say where it went, with a link.
6. **Balance to look at:** one good breeding pair may make far more meat than a full herd.

7. **Watch, not a confirmed bug:** Mat remembers an earlier human and Lumari tank child that isn't in the lab, on the parents or on the Children card (Dec 28). No cause found in the code: a tank job only goes by a failed embryo check, being stopped, finishing, or an older save. Recheck when his current one is born, 22 game days from Dec 28.

### Animals and upgrades: brainstorm with Mat (Dec 28; nothing decided)
- **Show the numbers:** size, food for one animal, food made and eaten each day, pen space, sale value. One short line on the herd and pen cards, the rest folded under Details. Today only Slaughter one shows food, and the pen's Sell shows no price.
- **Selling:** young ones from a pen sell anywhere for base 20 x size x levels. Registered breeds sell through our company for base 300 x size. Ordinary herds can't be sold at all. Neither uses the market. Idea: live animals as goods with prices by place, registered breeds as the premium.
- **Holes found:** a baby in a pen is worth half its meat, but full the moment it's moved to a herd; young herds are slaughtered and breed like adults; what a herd eats on the care screen leaves out the "eats less" and "eats more" changes; Sell refuses young ones, though a pen is often full of them; a gestation tank finishes with no baby and no message if a donor's record is gone.
- **Water animals (Mat: yes, Dec 28):** swimmers live in Aquaculture with the same space, Mk levels and care as a husbandry bay (Working the fish tanks also cares for them); its own food stays. Land and water splices can live in either. Nobody loses animals: swimmers stay in the bays until there's tank room. Each animal needs a "lives in" and "breathes" in the data; wild ones already have how they move and what they eat.
- **Young (Mat: yes, Dec 28):** pen babies stay young when moved to a herd: half meat and no breeding until grown, and automatic slaughter takes adults first. Animals born in a herd still arrive grown, so food herds don't change.
- **Crossbreeds that vary, (Mat: yes, Dec 28):** today a cross always comes out the same: first pick gives body and class, second gives limbs, size is the average; picking them the other way round gives a different animal under the same line, which then merges into the first herd. Proposal: roll shape, home (land, water, both) and size at the embryo check, show them on the scan, let the player lean toward one parent; matching animals share a herd, different ones stay apart but can still pair, and their young take after either parent. Existing breeds keep their form; old land and water mixes count as both.
  - *Steering (yes):* crossbreeding (same body class) is chance: only which animals you pick. Splicing (different classes) picks shape, home and size, each likely but not certain, using the same part odds as splicing people. Breeding pens steer both afterwards.
  - *Homes (yes):* a herd that can live in both gets a "Lives in" choice: Pens, Tanks, or Wherever there's room (default). Aquaculture gets breeding pens too, one each and two at Mk III.
  - *Aviary (yes, Dec 28):* a third animal room for winged and floating animals (10 of 49 kinds; swimmers are 7). Same rules as the other two, one shared system, existing animal skills. Flyers can still live in pens but breed slower there. Chickens and ducks stay pen animals.
- **Captured animals, proposal (not decided):** catching still needs a xenobiology lab, which already holds them with no time limit. Say on the mission when they'll need tanks or an aviary, with a link to build it. Anything born or caught with no room waits in a holding crate for 30 days, with warnings; then freeze, sell or release. Never lost silently.
- **Animal parts, proposal (not decided):** parts are looks only today. A first set of about 12 parts that each do one thing with a cost, passed on in breeding and picked in splicing, limited slots by size, found on wild animals; then more animals. Own version after the aviary.
  - *Parts scope (proposal, Dec 28 11:18):* gills, wings, wool, stinger, milk, shell, plates, horns, antennae, glow, frills, crystals. Slots 2 at size 1, 3 at sizes 2-3, 4 at sizes 4-5. An animal's native home is free; a second home is a part (gills or wings) and takes a slot, so build crossbreeding with that in mind. Crossbreeding: each parent's part is 50/50. Splicing: pick them, same odds as other picks. Pens: a part can be the goal. No levels, no duplicates. Mutation looks (glow, spikes) are not parts. Existing herds get parts from what they are, and their output never drops. Growing smaller never removes a part.
  - *Revised 11:28 (proposal):* same slots for every size: 3, plus a 4th once the breed is registered (output already scales with size and pens count size, so small and big are even per space; care is per head). Home isn't a slot; only a second home is, and splicing can change the first home. Makers: wool organics, milk food, stinger medicine, glow research, crystals crystals, metal scales metals, gearwork spare parts, acid glands chemicals, fuel sac fuel, leaf skin air, spark organ power, silk fine textiles to sell. Traits: shell, horns, frills, antennae. Homes: gills, wings. Plates dropped (hide isn't a stored resource).
  - *Found:* wild animals list medicine, materials, chemicals, hide and organics as uses, but a herd only ever makes food, fiber and research. Parts fix this.
  - *Crystal and machine animals (proposal):* two new body classes with a few wild kinds each, after parts.
  - *Revised 11:38 (proposal):* the fourth part can only be added by splicing in a Mk III mutation lab, then passes down normally; any change of parts makes a new breed, and the registered one stays as it was. Silk dropped (17 parts).
  - *Every resource has a job (proposal, its own version before parts):* audit found chemicals used by one room (Alien habitat) and Pit robot weapons only, though the Codex says medicine and fuel; silicates mostly turned to metals at half; hide to spare parts at half; fiber lands in organics; work animals do nothing. Fix: chemists make more medicine with chemicals, chemicals help make fuel, fiber is called wool and fiber (organics), hunts and missions say what was turned into what, and a page for each resource (have, from, used for). Trade goods with no use aboard say "to sell".
  - *Work animals (proposal, own version):* labor kinds only (horse, cattle, donkey, dog, five wild), tame and grown. One work crew per herd with a Condition bar. While something is being built they haul and speed it up; otherwise they walk a treadmill for power. Both shown as their own line. They eat half again as much, wear down daily, rest by themselves at low condition, and neglect can lame one, which retires it to the herd.
  - *Pets (proposal, own version):* found: they follow their owner in the 3D deck view (big ones drawn small) and have a card in Animals, but can't be given back, given away, frozen or cloned, and lose bred levels when adopted. Fix all of that; small pets in the walkable Captain's Quarters; big ones stabled in the bay or tank with a visit; pets and owners meet in the Arboretum instead of a new pet park room.
  - *Herd list at a glance (proposal, with the cards version):* color stripe plus icon and word: producing, breeding pair, at work, youngsters, pet; amber needs attention, red stopped with the reason; one red bar when space is out, not every row; problems sort first. Game-wide version (same meanings everywhere, subtabs colored by section) is its own push after this batch, with a mockup for Mat first.
  - *Pets, revised:* tested: a pet horse does follow the captain in the deck view, drawn dog-sized and standing behind or inside furniture. Pets live at home; owners take them for walks and play off duty (corridors, Arboretum); true sizes; never inside furniture; crew sometimes ask for a pet.
  - *Crystal and machine kinds, detail:* two separate classes, about three kinds each, same 17 parts. Crystal: crystal, ice and airless worlds; eats very little, buds slowly, no meat. Machine: feral machines on iron, infested and airless worlds; runs on power, no meat, shrugs off fungal and parasitic, hurt by magnetic. No crossbreeding with flesh, splicing at a Mk III lab. Planet life is made once and saved, so worlds already seen won't get them: add one new arrival on a return visit to a fitting world.
  - *Old herds and parts:* natural parts name what a herd already does (sheep wool, cattle milk) with no change in output; wild kinds whose uses did nothing gain a small new product; no downsides on herds already aboard, new breeds follow the full rules. Crystal looks from mutation are not the part.
  - *Cyborgs, not machines (12:12):* always visibly an animal (fur or hide) with metal limbs, jaws or eyes; no wheels, no AutoMach shapes or paint. Live in pens, eat some food and some power, breed with their own kind, give spare parts or metals. AutoMachs are built, never bred. Later idea: a tie-in between the two.
  - *Finding the new kinds (proposal; replaces "one arrival on a return visit"):* a galaxy has about 30 worlds, about 8 fit crystal kinds and 9 fit cyborgs (airless fits both, 14 in all). Same rule for old and new games, worked out from the galaxy number: about half the fitting worlds get one, and all six kinds are guaranteed somewhere in every galaxy. Worlds already surveyed show New life signs, CAM lists them once, and a scouting trip finds the animal. Nothing already found changes.
  - *Downsides (proposal; replaces the old-herds exception):* a part that's natural to a kind never has a downside, for anyone; its numbers are already balanced. Only parts added by crossing or splicing do. Crossbreeds already aboard count all their parts as natural.
  - *Order (proposal):* 1 phone; 2 fixes and young animals; 3 cards, Born here, animal info; 4 upgrade queue; STOP, test, live; 5 tanks; 6 crossbreeding; 7 aviary; 8 parts; STOP, test, live; then scope selling and balance.
- **Releasing animals, found:** they get a one-time result by fit, then the population never grows, spreads or changes (only hunting lowers it), and bred levels aren't kept.
- **Found:** a crewed husbandry bay makes about 1 unit a day of meat, eggs or dairy for the market whatever is in it. Tie that to the real herds when scoping sales.
- **Upgrades, one at a time:** let players queue as many as they can pay for. The crew already works one job at a time, so the pace stays the same.
- **Tank children are hard to find** (Mat lost track of his): a Born here list on the lab and tank screen, linking to each person or herd.
- Bay space (12 for a 6-square Mk I) may be tight for experimenting. Mat isn't asking for a change.

## Small annoyances (fix as we go)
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
