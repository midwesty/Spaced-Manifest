# SPACED: Manifest — design decisions (Phase 0)

Decided in the scoping chat, Dec 2026. Numbers are first-pass tuning values.

## Pitch
You carry humanity to the stars, and the stars change it.

**Ship:** *The Virgin Gale*. **AI:** CAM. **Title:** SPACED: Manifest (working).

## Player and the AI
- You play a **line of captains**. The first captain is the first sleeper woken.
- The **ship's AI is the constant character** across generations. It isn't evil; it's conflicted. Its mandate (deliver a colony) sometimes conflicts with the crew's wellbeing.
- **Trust** (0–100) gates information: mission odds, personnel files, how well the AI runs the ship while you're away. See `game_config.json > aiTrust`.
- **Succession:** the captain names an heir. If not, the AI picks one (whoever best serves its mandate). The council can challenge an AI-picked heir. Captain's logs in the AI's voice double as recaps.
- Tone: serious.

## Core loops
1. **The manifest.** ~300 named sleepers with stats, skills, Earth professions, traits, backstories, secrets. Waking costs resources and has dependencies (med bay for revival sickness, hangar before a pilot is useful). Pods slowly fail. Batch waking comes later.
2. **Ship building.** Rooms on a deck grid. One layout drives three views: side cutaway of the whole ship, a top-down dollhouse floor plan per deck, and an optional first-person walk.
3. **Missions.** Real-time dispatch with prep and dice odds. Prep spending, specialists who reveal hidden odds, fuel and wear costs (from Mat's old trade game).
4. **Xenobiology.** Collect species, study them in labs, unlock materials, medicine and foods, domesticate, breed, run mutation experiments.
5. **Colonies.** Managed from the ship or in person; being in orbit gives bonuses. Colonies drift culturally and biologically. They can go independent and become factions.
6. **Generational stories.** The Humanaquarium people sim runs off-duty life: romance, grudges, kids, faith, factions.

## Opening and captains (decided Dec 6)
- The game opens with your pod unsealing and CAM explaining where you are. Then the captain creator: name, gender, attraction, age, appearance (with randomize), a background (Officer, Pilot, Engineer, Medic, Scientist, Quartermaster) and 6 stat points on top of the SPACED six.
- **Grooming an heir:** name an heir, then use the Training duty to drill them in the skills you want in the next captain.
- **Captains on missions:** the captain can join or lead a mission. While away, the heir (or the best leader aboard) is acting captain. Captains earn experience on missions and can be hurt or killed. Death hands command to the heir, or to CAM's pick.

## Duty vs. off-duty
- **On duty, the player decides:** shifts, stations, missions.
- **Off duty, the people sim takes over** (Humanaquarium engine, copied into this game, never changing Humanaquarium itself).
- **Off-role assignments:** anyone can do anything. Penalty is based on stats, related departments get half penalty, people learn by doing, morale drops for people stuck outside their calling, dangerous duties warn first.

## Exposure (radiation)
- 10 types, 5 body zones (head, torso, arms, legs, internal), 3 tiers each: 150 mutations. Names are placeholders.
- **Stacking by zone.** Environment hits the whole body (reduced by shielding). Gear hits only the zone it touches. Food hits internal. Long voyages and some duties add exposure too.
- One mutation line per zone (the highest type wins). Tolerances from all types stack. Hybrids at 60+ in two types (future content).
- **Shield or adapt** is the core management tension.
- **Inheritance:** children carry 30% of parents' exposure as predisposition; tier-3 traits can be born-with. A colony that shares the same mutations for 3 generations becomes a new species, and the player names it.
- Every sleeper already carries some **Hollow** from centuries in deep space (plot hook).
- Industrial was reworked into **Magnetic**. Gravity is a planet trait, not an exposure.

## Substances
Vaping replaces smoking aboard. Alcohol (ship hooch) and drugs (stims, lab-made, smuggled, alien) stay in. The full addiction system carries over. The council sets each one as legal, rationed or banned.

## Time
- Two clocks, like Humanaquarium: calendar and aging. About 2 real minutes per game day at 1x; speeds 1/2/4/8.
- Travel: planet hops take days, a neighboring star 2–4 weeks (30–45 real minutes at 1x), the far edge of the cluster takes months.
- **Great crossings** between clusters are the rare generational jumps: sleep through them or live through them.
- The generations already passed before the game starts. You wake as the ship arrives in its first cluster.

## While the player is away
The clock keeps running, capped at about 12 hours of catch-up. In the default safe mode the AI keeps people alive (rations, slows down, returns people to cryo). "While you were away" report. Hardcore and pause-when-closed modes are options.

## Failure
Game over only if the ship is destroyed, or no awake crew and no living sleepers remain. Everything else is a setback that creates content. Rolling autosaves, export/import, optional single-save hardcore mode.

## Colonies and ship presence
Manage any colony remotely. In orbit you get the full people-sim view, morale, faster building and instant supplies. Away means message delays, supply runs, and growing independence pressure. Colonies can start with Earthians or already-mutated crew (fire people on a water world). Every variable blends into cultures, religions and powers. Each exposure type has culture seeds (`colony_culture.json`).

## Planets
Seeded generation with hand-made anchor planets in the first cluster. No system has everything. Four scan levels reveal biome → resources → species. Exploring is how you solve supply problems; trade routes between colonies follow from that.

## Art
Cel-shaded 3D with ink outlines and three-tone lighting (the Farm Buddy approach), skewed gritty: rust and olive industrial hulls, amber running lights, cold space, painted gas giants. '70s sci-fi paperback-cover palette. The helm viewport is the showpiece.

## Platform
Browser for the whole core game (management, dispatch, cutaway, star map, planets, walkable ship). Action combat (dogfights, shooter missions) is out of scope. If it's ever wanted, that's a Godot conversation.

## Orientation (decided Dec 6)
Portrait is the main way to play on a phone. Landscape is supported, with slimmer bars. Desktop gets a wider layout. Later, the 3D helm view and walking the ship will suggest turning the phone sideways, but never require it.

## The ship as a city (decided Dec 6, prototype in proto/deck.html)
- The 3D side cutaway undersold the scale. The Virgin Gale becomes a stack of decks, each a large floor plan (about 10 m per cell) seen from an angled diorama view, like a city builder inside a ship.
- Views: ship overview (decks as layers) → deck plan (main view; pan, pinch, turn) → module close-up (the existing dollhouse view) → walking the ship (later).
- Building: snap-in modules only for now (no zone painting yet). Every module has shape variants (squares, L, U, courtyard, round domes and plazas, long promenades) and finishes (standard, rust and brass, olive, ivory and amber) so ships look unique.
- Corridors are laid by the player. Walk-through rooms (parks, bars, galleys, lifts) pass the connection to rooms beside them; private rooms need a corridor or a walk-through room next door. Doors are placed automatically. Crew walk corridors and walk-through rooms. Lifts link decks. Explicit door placement may come later as an option.
- Hull grows from pieces (straight, wide bay, corner, nose wedge, strip) that attach to the existing hull; no fully freeform shapes. The ship starts with a generic hull plus sealed sections to repair.
- A bigger ship has more mass and burns more fuel per jump.
- Later: zone painting, service reach (schools, parks, bars), upgrades and adjacency as radius effects, multiple decks.

## Production rules (v0.2)
Every working room gives a small automatic output. Crew on duty multiply it, filling the room's staff slots at full strength and helping at 25% beyond them. A second room of the same type adds both automatic output and slots. Power storage banks spare power for shortfalls. The Ship status panel itemizes every gain and cost.

## Sound and cutscenes
Every sound effect and music track has a slot in `data/audio.json`. Empty slots play built-in placeholders made in code. Mat swaps in his own files in `assets/audio/`. Opening lines can name a scene and a sound; the scenes are placeholder art until the 3D art pass.

## Accessibility (standing requirement)
Everything shown in 3D is also available as readable lists for screen readers. Shape plus color on every icon. Captions for the AI's voice. Reduced-motion option. No reflex timing. The walk view is optional. Phone and desktop.

## Engineering rules (from Humanaquarium lessons)
Admin sheets, save export/import, a test harness and a validator from day one. Saves go in the browser's larger database (IndexedDB), not basic local storage. The simulation runs in a background thread (web worker) and fast-forwards deterministically. Same seed, same ship.

## Events, hazards and combat (decided Dec 2026; events built v0.36)
- The Virgin Gale can't be destroyed. It can be crippled, set adrift or boarded, and people can die.
- Sensors warn ahead (better sensors: more warning, and they tell which side will be hit). The game pauses on a warning (setting). Nothing is timed.
- Three ways to take part: sit out (standing orders answer), captain on the bridge (1–3 untimed decisions), or captain on the away team (better odds, risk to the captain).
- Kinds (data/events.json): meteor showers, solar flares (orbit only, worse at hot or unstable stars), ion clouds (in transit), distress calls (survivors can join; sometimes a trap), derelicts (salvage), raiders. The first event is a guaranteed early meteor shower; the first fight is Poignant raiders.
- Damage lands on the rooms nearest the side that's hit. Armor and shields soften it. Shields are one pool you can spread or angle to one side. A room knocked to 0 is a breach: it vents and seals itself off; crew inside can rarely be lost to space.
- Armor by side (v0.37): general hull armor covers all sides; plates count extra on their own side. The Exposure overlay shows outer rooms. Repair crews go to the worst damage first. Empty decks and hull sections act as a buffer.
- Ship combat (v0.38): win and the raider is disabled: let it go, take cargo, or board it (a mission; captain can lead). Boarded ships are stripped or kept. Prisoners: ransom, send home, bounty, parole, release, or join if they ask. No slavery for the player.
- We fire first only to stop crimes we witness or to save people (built v0.44: raiders attacking someone else). Roadmap: more aggressive choices for players who want to play both sides (likely costing CAM's trust).

## The council (decided Dec 2026; built v0.39)
- Appointed for now (elections later, as a law). Councillors keep their regular jobs; the council is an extra duty. Five department seats; colonies get seats later.
- Influence is the currency until colonies mint money. Laws are voted on; edicts are the captain's switches with a daily influence upkeep; forcing a law costs influence and trust.
- The council has a will of its own: proposals of its own, grievance from overrides and vetoes, ultimatums with consequences. Captain controls (births, the steward's sentence) live under laws and edicts now.
- Later: a fuller council page (proposal queue, debates), elections, department heads, colony representatives.

## Colonies (decided Dec 2026; part 1 built v0.42)
- Outdoor towns, not indoor decks: separate buildings on the ground, joined by paths, inside a claim that grows. Their own visuals (top-down map now; 3D town later).
- Founders: at least 8, from the crew or woken straight from cryo on the ground: colonies are where the ark's sleepers finally go.
- Templates pre-plan the bare necessities; "check what we need" blocks the landing until it's possible; warnings flag what will hurt.
- Colonies are independent once set up: they run every day wherever the Gale is; news arrives in the log and the paper.
- The first colony is a milestone, the first of many.
- Part 2 (built v0.43): governor, You build / Advise / Self-run, up to two directives, requests with deadlines, loyalty, the 3D town. Part 3: council seat, raids, colony births and growth, colony politics.

## Roadmap notes (Dec 2026)
- First person (built v0.52): captain walk (doors only, walls block), ride-along (over the shoulder, follows across decks), free camera (no collision). Thumbstick + drag-look, keyboard, and a no-timing alternative (tap-to-walk, step/turn buttons, walk-to-room list, status line). Next: colony first person, interactions beyond opening files.
- Visual events (built v0.51): events play around the ship in every open 3D view (exterior, decks, port view) using the real hit rooms, with synth audio, captions, and a drop to 1× while they play (setting). Reduced motion keeps sound and captions only. System-view effects and colony raids still to come.
- The Daily Gale (built v0.41): a morning paper from yesterday's log. Later: classified ads (crew requests), letters to the editor, council quotes, colony news.
- Manager orders (built v0.44): personnel minimums per job, 🔒 as the leave-alone list, cryo waking orders (fill minimums, food-days limit).
- Animals: our own breeds (v0.40); breeds as trade goods; draft breeds that help with work.

## Roadmap
- **Phase 0:** data and design. Done.
- **v0.1 (built):** the waking loop. See `docs/build_log.md`.
- **v0.2 (built):** stacking rooms, staff slots, power storage, ship status panel, assigning duties during revival, opening cutscene (placeholder), swappable sound and music, portrait tuning.
- **v0.3 (built):** art proof. Cel-shaded 3D cutaway, helm viewport, 3D opening scenes.
- **v0.4 (built):** one-deck ship city in the game.
- **v0.5 (built):** three decks, lift shafts, add-a-deck (up to 6).
- **v0.6 (built):** lift shafts place their own free stops on every open deck (cost may come later); move rooms (25% cost, keeps crew); repaint (free); same-day undo.
- **v0.7 (built):** exterior view generated from decks, ship stat block, heat (switchable), windows inside and out.
- **Exterior plan (agreed with Mat, Dec 7):**
  - One object can have an inside face, an outside face, or both. Through-hull pieces (docking bay, hangar, airlock, window, gunner pod hatch, drone rack) can be placed from either view and claim floor cells inside.
  - Exterior parts build anywhere on the hull surface grid (top, bottom, each deck's outer wall); a part points out from its face, rotate spins it around that direction. List-based placement for phones and screen readers.
  - Flex rule: when new hull covers a part, it slides outward on the same line; if it can't fit it goes to Stowed parts (free to place again). Nothing is destroyed; warning before confirming; undo covers it.
  - Any piece opens the same panel from either view; crew assignment never requires switching views.
  - Combat is simulated, not hands-on: you build and staff gunner pods, turrets, flak, missiles, drones; raids and battles resolve from stats and crew. Defense shoots down debris until combat exists. Drone bay + launch racks; drones staff stations at reduced efficiency, run by CAM.
  - Windows are good only for now; a "Realistic exposure" difficulty option may add a small radiation cost later, with shutters.
  - Build order: (1) groundwork [done in v0.7], (2) exterior builder: surface grid, parts, flex/stow, paint, name plate, (3) through-hull and crewed pieces with animations, (4) shipyard and small craft (templates, used by missions) before (5) simulated combat.
- **v0.8 (built):** step 2 of the exterior plan: parts on any outer face, flex/stow, paint, name plates, ship-name pool. Parts are one cell each for now; bigger multi-cell parts and Mk II/III later.
- **v0.9 (built):** step 3: through-hull rooms (hangar, docking bay, airlock, mining bay, gunner pod, drone bay) with outside pieces, sealed-in rule, gunnery (crew full, drones half), drone patrol repairs, animations. Next: step 4, shipyard and small craft.
- **v0.10 (built):** step 4: berths, shipyard with templates, craft refit grid, craft on salvage missions. Craft are a small module grid (not the full deck builder): same ideas (shape, place, swap, rename), simpler for small ships. Larger custom hull shapes for craft can come later. Next: simulated combat scope (raids, battles) with Mat before building.
- **Space plan (agreed with Mat, Dec 7):** A star map and travel [v0.12], B missions framework, operations, leads [v0.13; player-made proposals come with factions], C planet life (body-plan catalogs per biome, generated species, specimen capture) + exposure applied to crews, D peoples (sapient branches of animal families, tech tiers, first contact varieties, attitude, territories, generational drift; most planet-bound; the First Ark descendants and Glassreef relics are the early space actors), E husbandry (herd genetics: trait means + key genes, selective breeding, exposure mutation, crossbreeding within a family, introduction to other worlds), F simulated combat, G colonies as mission hubs, trade, ventures. Evolution Buddy: borrow its model ideas only (quantitative traits, fitness to biome), never its engine or code.
- **Intervention:** Mat wants it in the game. Any action that would change a planet-bound people (trading tech, gifts, landing near them, releasing animals on their world) shows a consequences card first: what changes, the risks, CAM's view, and a "don't ask again for this kind" option.
- **Life & husbandry plan (agreed Dec 7):** order: crew exposure [v0.14] → planet life (hand-made families per biome, generated species, Codex), capture/hunt/samples, study → husbandry, taming, pets → breeding, mutation lab, crossbreeding (within a family), releasing animals on other worlds (thrive, die off, invasive, or blend in; native peoples can domesticate introduced animals: an intervention) → gene vault and cloning. Earth embryo bank aboard: a finite, precious list (food, labor, testing, companions, fun), all subject to exposure. Pets: light-to-medium (personality, one care need, morale, short stories, aging and grief), borrowing Humanaquarium's ideas, not its code. Creature models: modular cel-shaded parts assembled from body plans, expandable.
- **Roadmap notes from Mat (Dec 7):**
  - REVISIT the crossbreeding rules after Mat tests v0.19. Body classes are broad (dog × goat is allowed because both are "furred"). Option to discuss: finer groups inside a class (hoofed grazers, hunters, rodents, felines...), so horse × donkey works but dog × goat doesn't.
  - The First Ark is named **Poignance**. It left Earth several hundred years before The Virgin Gale; to this crew it's ancient history. Mat will write its backstory and dialog with Claude later; until then the game uses placeholder text marked TODO.
  - The native peoples' names are Mat's to choose; Claude proposes, the game uses placeholders until then.
  - First contact tone: mostly tense and slow, with the occasional warm surprise.
- **v0.20 (built):** gene vault and cloning lab.
- **"How they see us" (Mat, Dec 8):** when Mat names each people he'll also write one sentence on how they see humans. It lives in data/peoples.json as `seesUs` (TODO until written); CAM quotes it at first contact and the Peoples page shows it.
- **Status (Dec 8):** built: v0.23 quick wins, v0.24 daily life (port 1), v0.25 crew management (picker grid, staffing board, room staff, mission roles: pilot required, CAM can fly at a penalty), v0.26 managers (personnel and cryo officers, locks, volunteering), v0.27 families (port 2), v0.28 craft parts store, v0.29 stations (crew + specialists, every duty has an effect; the model carries to colonies), v0.30 labs (per-lab study, care, freezing, auto DNA), v0.31 crime and authority (port 3). **Next:** mission reports → space travel (system/orbit 3D) → living together → events and damage → combat → council → colonies. Later: crew requests to the captain; department heads as council seats.
- **Crew mix (Mat, Dec 8):** the full manifest (~300) needs a real mix: military, security and adventurers, scientists, and lots of ordinary people (teachers, bartenders, counselors, artists) because the Gale is reseeding a population. City jobs carry over, upgraded with ship tech (tablets, holo games and so on).
- **Crew requests (Mat, Dec 8, later):** crew bring the captain requests (time off, extra rations, a move to other quarters, reassignment). Handle them yourself for trust, loyalty and influence, or appoint someone to handle them.
- **People engine plan (Mat, Dec 8):** port Humanaquarium's people systems into Manifest (read only, copy and adapt, never change HA): daily life, moods, relationships, families, stories, follow and favorites, crime and the brig. God powers become the **captain's hand** (visible; crew react by personality; costs the captain's time; builds a reputation) and **CAM's hidden hand** (secret; costs CAM's trust; bad if discovered), plus a **sandbox switch** (off by default) for raw god powers.
- **Approved order (Dec 8):** quick wins (v0.23) → port 1: daily life → port 2: relationships and families → port 3: crime, brig, authority → mission reports → space travel (system and orbit 3D, scan only where you are, travel time scales with distance) → living together → events and damage (shields, armor, compartments, breaches can kill rarely) → ship combat (captures, prisoners, no slavery for the player) → away combat → council (appointed; laws plus edicts) → colonies (8+ founders, templates, deck-size start).
- **v0.22 (built):** alien crew: volunteers from warm peoples, own diets, air, homes (alien habitat room, or a fitting room like hydroponics), home-exposure tolerance, crew unease turning to pride, back-to-cryo for anyone but the captain. Still to come for peoples: peoples taming released animals, territories over generations, their own exposure drift, children of mixed crews (humanoids only, per the breeding rules).
- **v0.21 (built):** peoples D-step core: placement, signs, first contact with approaches, language, gifts, trade, sharing tech with consequences card, Poignant encounters. Still to come for peoples: recruiting aliens aboard (alien crew with their own body plans), peoples taming released animals, territory and expansion over generations, their own exposure drift.
- **Ship names:** the generation ship stays The Virgin Gale. Other craft get a default from data/ship_names.json by kind; players can rename any ship. No internal renaming of the Gale is needed.
- **Later:** room upgrades and overlays.
- **Next:** room upgrades and adjacency/service reach as radius effects; then the star map and travel (mass sets fuel per jump).
- **v0.4:** star map, travel, planet scans.
- **v0.5:** off-duty crew life on the Humanaquarium engine.
- **v0.6:** exposure and xenobiology.
- **Then:** colonies, fleet and trade, walking the ship.
- **v0.1 waking loop (2D):** cryo bay, med bay, 3–5 rooms, 30-sleeper manifest, AI opening + trust, one mission type, per-person resources, off-role penalty, saves, admin, harness.
- **In parallel:** an art proof of the cel-shaded ship and helm viewport.
- Then: travel and star map → colonies and exposure → fleet and trade → walkable ship.

## DNA, records and install (decided Dec 9, 2026)
- The ship samples the DNA of everyone who lives aboard or stays a day, keeps it after death, and re-samples the living daily. Anyone can be cloned (body, not memories). New recruits are captured automatically.
- The dead keep a full file with a memorial; each file lists the person's appearances in the Daily Gale.
- The game installs as a home-screen app (manifest, service worker network-first, icons in assets/icons; placeholder art, replaceable).

## Currency (decided Dec 9, 2026)
- A ship currency, Gale credits, worth most aboard. More currencies later (colonies, peoples) with exchange rates. Feeds HA's jobs, wages and businesses port.

## First person roadmap (Dec 9, 2026)
- Mat: worth investing in. Next steps: proper doors and door frames, human-scale furniture and station consoles, interacting with stations (use, repair, check), talking with people in place, colony first person, animals at eye level, better ride-along when someone lies down.

## Decisions Dec 9, 2026 (afternoon)
- Lift-shaft accidents (v0.53 mishaps) are OFF; deaths stay as HA. Roadmap: a varied ship-wide and colony accident pack (many rooms, mostly injuries, cooldowns, condition and skill driven, switches).
- Cloning: body only now (A). Later research unlock: mind archive (C) with skills and memories, council ethics, family reactions.
- Food types split (meat, eggs/dairy, vegetables, grains, fish, alien): roadmap.
- Remote logistics (built v0.57): jump drives only on freighters and gunships; jump craft are faster than the Gale; supply runs carry cargo, crew and frozen sleepers; standing routes; far requests. Next: trade runs to peoples, colony spaceports.
- The captain's credits: rewards, bribes, traders, hiring alien specialists; currencies collected over time with exchange rates.
- Colonies part 3 (built v0.58): free growth with a births law (governor can pause when out of room); council seat at 20; raids with defenses, captives, ransom, rescue; independence friendly or hostile by treatment, with envoys, rejoin, retake, grant; colony money once settled (pop 15, 60 days, market), exchange board.
- Admin teleport on the star map: testing only, remove before release.
- Cryo vault (built v0.60): one room for all 300 sleepers at the back of the lower deck; old saves migrate; new games get a lift and corridor. Cloning stays as is. A second vault and pod limits can be scoped later.
- Challenges (Dec 9): daily (3, reroll, a day's grace at half rewards), weekly (4), 4-week season track, achievements (retroactive for testers), tap to claim plus Claim all, supply drops. Rewards to be tunable in the builder.

## Fleet Hub multiplayer (decided Dec 9, 2026)
- Every ark is its own nation in its own game: own credits, laws, colonies, treaties. Linked through a Google Sheet + Apps Script hub the host owns. Groups of up to 6 (FLEET_CAP), one group per save at a time; leaving fades friends out ("signal lost") and returns anything still in the post.
- Lore: all arks arrived in the same starting system, then branched out; that's why the rest of each map differs.
- Phase 1 (v0.66): Comms tab, friends' Daily Gales, gifts, crew transfers (family, pets, belongings go too; gone for good once claimed; DNA kept; call back any time until claimed).
- Phase 2: each friend's galaxy becomes a new galaxy reached through their ark's warp gate (built from their galaxy number plus their changes from the Sheet); the shared home system shows everyone's colonies; several colonies can share a planet and scanning shows friends' marks; trade with friends' colonies via market boards; each ark's own currency with exchange rates; DNA gifts. Version check on gates. Colonies in a friend's galaxy declare independence if you leave.
- Phase 3: holographic echoes and near-live presence, fleet challenges, treaty charter. Phase 4: opt-in PVP raids (group setting plus each player's own switch). Real competitive play would need our own server.
- Dec 10 decisions (built v0.68–v0.71): friends' ships visible in space and viewable/walkable look-only from anywhere (even offline); one event roller per system (longest there, online), hand-over when they leave; docking needs a docking bay or EVA airlock on each ship, works with offline friends who allow it, shares comfort rooms and shore leave; trades with escrow, colony stores, counters and real-time routes. Landfall has no owner. Next: currencies and exchange rates, guests walking our decks, fleet challenges, treaties, PVP.
- Space stations (decided Dec 10, 2026): any number per fleet; each its own game in its own engine, stored in the fleet Sheet (or the player's save when solo); one captain at the helm at a time, swapping the whole interface to it while their ship keeps running; a keeper (any online fleet game) runs it when nobody's at the helm; founding package goes into the station's stores; 31-across round decks, 3 to start, six ports; rounded shapes for all, large shapes station-only; docked ships get faster repairs (no special room). Parts 2–4: life aboard (multi-docking, repairs, shared rooms, shore leave, residents, guests walking), remote helm + missions + bank, then moving stations, threats, trading hall, station Gale, plaques, council.
- Moving stations (decided Dec 10, 2026): ships can dock, undock and fly to a station while it moves; docked ships ride along and stay docked; flight time is counted to where the station is (or is headed) when you set off; no extra hub data, the station's system column carries ">destination".
- Stations alive while moving (decided Dec 13, 2026, v0.114): a moving station works as when parked. Its traffic, visitors, docked NPC ships and raids come from the nearest same-galaxy system within half the traffic reach (deep space: none); its pull counts there for the fleet (station notes carry `mv`: destination, days left, anchor). It is always a relay point: from a relay point you hop to it (hop time plus its days left) and ride along docked; while riding, any relay point is a hop away. No villages or missions in deep space.
- Station watch (decided Dec 13, 2026, v0.115): a kept station set to Keep running runs with `S.watch`, which holds encounters and mission decisions open for `fleet.station.watchGraceHours` (8) before the steward decides; hazards already wait for standing orders at impact. `watchAlerts()` lists everything open (shared in station notes as `ny`); `answerAlert(k, opt)` applies the bridge's own answer, first answer wins. Other captains answer by fleet mail (`salert`), applied by whichever game runs the station. An urgent alert pauses only that game. Switch: stationWatch.
- Relay pods (decided Dec 13, 2026, v0.116): `fleet.relay.pod`. A pod flies from where we are to a same-galaxy system with no relay point; its time is the Gale's trip time × speedMul (5, station pace; a station's own trip time when sent from a station), fuel × fuelMul (0.3); cost = relay cost + hull. Each pod day rolls troublePerDay: lostShare of those lose it, the rest delay it 1–4 days. On arrival it becomes one of our relays (buildDays to set up). Pods in flight count toward maxPerShip. Pods belong to the sender; the relay is shared through check-ins like any relay. Changed Dec 14 (v0.118): pods fly at half the Gale's speed (speedMul 2).
- Vessels and settlement relays (decided Dec 14, 2026, v0.118): the 🚢 Vessels switcher lists every lived-in vessel we can command (our ship, fleet stations, later seed ships); crewless craft never. Settlement relays: `fleet.relay.settlement` minPeople 10 (living there), settledDays 20, buildDays 10; paid from the settlement's own stores; counts toward maxPerShip.
- Seed ships (decided Dec 14, 2026, v0.119): `fleet.seed`. Built in our docking bay; launched with crew, up to cryoCap 16 sleepers and supplies; at least minColonists 12 aboard. Each is its own game stored on this device with local stations (`localSt`, kind seed), always running (bgRun) with station watch, helm from Vessels. Fixed two-deck hull from `seed.template` (compact cryo bay variant); no hull, deck or hull-piece growth. Pace: the Gale's speed at launch (speedRef). Founding needs no craft but 12 founders; the founded colony and its people hand over to the sending ship (same person ids: seed uids start at an offset). Failure (seeded colony empties, or nobody left aboard): failMood for everyone, grief for those close. Break up at our colony in the system: people and stores join it plus refundShare 40% of the cost. Max 2.
- Guests (decided Dec 10, 2026): while docked, up to 3 crew from each side stroll the other's social rooms, look only, chosen daily; no captains or children.
- Fleet jobs board (decided Dec 10, 2026): deliver / chart / settle jobs; rewards from the poster's stores (escrow) or a weekly 1,000-supply fleet allowance; the poster's game verifies and pays; first captain to ask takes a job. Rescue and scan jobs later.
- Fleet reach (decided Dec 10, 2026): once linked, a friend's galaxy is ours to travel, settle and build in for good, online or not; anything that changes their save waits for their next check-in. Sleepers and crew can be sent anywhere (ships, stations, colonies), sleepers in their pods.
- Time away: new games default to Paused; a game saved while paused never catches up.
- Freight and threat (decided Dec 11, 2026; part 1 built v0.91): any jump craft can be based at a colony (or built there in a spaceport) and carry its goods to the Gale, our colonies, a station's stores or our bank there, now or on a schedule; colonies keep 30 days' supply. Every flight (supply runs, freight, later missions and NPC flights) can be attacked; the outcome weighs guns, armour and escorts against raiders scaled to the cargo's value; the risk is shown before launch; any attack anywhere leaves a trail to investigate. Freight carries greater risk than crew-only flights. Switch in Settings, on by default. Order: freight 1 → freight 2 (friends' colonies, offer/accept as permission, escrow) → businesses.
- Businesses (decided Dec 11, 2026, built v0.92): backing a crew member's business takes a 30% share by default, adjustable at setup; an unfair split makes them unhappy or they refuse. Also company businesses (ship treasury) and the captain's own (captain's wallet, ties into captain spending). Station businesses pay a council business tax; colony businesses pay into a colony treasury at a rate we set until independence, part of it coming back to us.
- Escorts and group defense (decided Dec 11, 2026; built v0.93): escorts leave together with the craft they guard (meet-ups later, once flights have real trajectories). Trails from any attack are shared with the whole fleet. When docked, friends docked with us and the station's own guns add to our defense; helpers take no damage for now. Trades to friends' colonies fly for real and are posted on arrival. Other characters flying for real, and discoverable villages, outposts and trading posts, wait for a scoping chat.
- New layout (decided Dec 11, 2026; stage 1 built v0.94): behind a settings switch (classic stays available). The centre column keeps today's width on every page; two equal, narrower side columns use the empty space on wide screens (from about 1,750 px); on smaller screens side content stays in the centre or opens as a sheet or drawer. Lists and queues on the left, details and tools on the right. Build menu: catalog (search, categories, recent, favourites, room pictures from the real 3D models), placement tools on the map, clicking the map only moves the ghost. Stages: Ship/build → Space → Crew and Manifest → Log (Captain's Log centre, crew stories and the Daily Gale at the sides, tab row kept). Layout only: no art changes.
- Tips and tutorial (decided Dec 11, 2026; built v0.96): first-time tips for every tab, sub-tab, mode, panel and room; they pause the game; remembered per save; on/off and reset in Settings. CAM's Handbook holds every tip and entry whether found or not (marked), searchable and filterable, opened from Log or the ? button. Failing status lines explain how to fix them. CAM's walkthrough is on by default for new games and offered once to existing saves. Every new feature must ship with its tip (validator-enforced).

## Visitors, tenants and charters (decided Dec 11, 2026)
- Visitors are real people in our sim while aboard (from docked ships, stations, colonies we orbit, the public terminal, tenants' staff, hired teams). They don't join the crew count; they eat our food. No hard cap: a setting (default 40 desktop / 15 phone, max 80).
- Friendships and romances with visitors are remembered and shared through the fleet check-in. A cross-ship romance can lead to a transfer.
- Third-party companies are alien peoples or Poignance descendants, never plain humans. Staff use those peoples' names.
- Deal levels: Landlord (rent), Partner (less rent, a share, a say), Charter (teams work for us). Tiers ★–★★★ unlock with standing.
- Storefront signs are abstract glyphs with no text; every style is also said in words.
- Teams can refuse hopeless jobs and quit if unpaid or mistreated (Mat accepted). Tenants use our resources.
- Station leases go to the station council's vote; tenants affect the council's mood.
- Switches: Intermingling, Tenants and charters.

## Relationship, requests, team guards, route windows, inbox (decided Dec 11, 2026)
- One relationship meter per company drives renegotiation, raises, refusals and whether they'll deal with us; it's shown with odds before any offer so nothing feels random.
- Partner deals: trouble only comes through requests the captain allows; landlords' tenants act on their own.
- Requests and waiting flights never expire (an optional expiry is on the roadmap).
- Busy means busy everywhere: a team on a mission or guarding a flight is unavailable, as are craft and crew.
- Scheduled flights keep their own settings verbatim; on the due day they go if everything is free, wait if not, and ask after 2 days.
- Tenant workers may join our crew when the story earns it; our crew never leaves to work elsewhere (a "relieve from duty" option is on the roadmap).
- The inbox is a list of links: it stores nothing of its own, so handling anything where it lives clears it. Only action items make badges; Updates never do. The Log's own badges stay as they are.
- Fleet stations: requests and updates are shared with every captain (newest check-in note wins); answers travel as station mail through the Sheet and wait there until the station runs; first answer wins. A setting can hide them from the inbox (on by default).
- Stations wait exactly where they were left when nobody is at the helm (decided Dec 11, 2026). A per-station setting can keep one running in the background instead, with away-time safety. At the helm a station runs at the handler's speed and pauses with them.
- Visitors draw food, water and air from wherever they're staying (decided Dec 12, 2026); shown in Ship status. Resource sliders exist only for testing and balancing.
- Opening hours (decided Dec 12, 2026): venues, crew businesses and tenant shops keep hours; some places are open all hours. A business with nobody at the counter sells half as much; owners work it off-shift and hire help or temp help. One staggered day off a week, which for now doesn't change production (to revisit after balancing). Switch: hours.
- Intermingling part 2 (decided Dec 12, 2026): cross-ship married couples live apart until a captain approves a transfer; each station picks its own bar night; only interests rub off between ships (for now); incidents are mostly arguments and bruises, rarely injuries, theft or damage, with a switch.


## The galaxy coming alive (decided Dec 12, 2026)
- Traffic is worked out from the galaxy's seed and the game day, so every captain sees the same ships on the same day, including in friends' galaxies. A few ships per system, more near people worlds, stations and colonies.
- Everyone who isn't from a player's ship is an alien people or a Poignance descendant, taken from peoples.json, so new peoples fly automatically.
- Kinds: trader, Poignance ship, station shuttle, tenant shuttle, raider; each has its own shape and colour (data/traffic.json).
- Comms → Nearby ships lists your craft, fleet ships, stations, civilians and traders, raiders. Hail any; peoples you've met trade (one deal per ship) and swap news (charts where they've been). Raiders don't answer.
- Next: villages (G2), then NPC crews, raids and rescues with survivors lasting 5 days (G3). Pirate play is a later "choose your path".
- Villages (G2, v0.105): every system's villages, outposts and trading posts come from the galaxy's id, so everyone finds the same ones; most systems have at least one, the starting system always does. Found by being in the system (a few days, faster with sensors), by any scan mission on their world (at once), or when our craft pass through; fleet ships share finds at check-in. Villages run in the background (a size and a stock); villagers become real people when they come up to visit a ship orbiting their world. Trading: they sell their people's goods cheaply and pay well for what their people want; trading posts carry more and restock faster. A colony on the same world gets neighbours who visit and trade on their own and grow closer. Data: data/villages.json.
- NPC crews and raids (G3, v0.106): crew names come from each people's name pool, seeded by the ship, so everyone sees the same names; the rest of each person is made once in a save, never just by looking. They visit when invited from a hail (while their ship is in the system) or when their ship is docked at the station we're at. Raids are seeded by system and day, in our system or within a jump (30 ly); the call lasts about half a day. Odds = what we bring ÷ (that + the raiders' strength), 10–92%: our guns and docked friends (here only), ready craft (jump-capable ones for other systems), free guard teams, fleet ships in that system. Win: credits and goodwill. Lose or let it go: the ship may get away (30%), otherwise its wreck holds survivors for 5 days; rescuing needs us there. Each rescued person chooses with us: join (needs a bunk) or go home (their people warm to us). Whoever settles a call tells the fleet at check-in.
- Regular ships (v0.107): ships come from places (people worlds 2 each, trading posts 2, big villages 1, smaller ones sometimes), each with a home port, 1–3 other stops among nearby places, its own speed and stays. Its position comes from its run and the clock, so it's free to compute and the same in every game. The shared home system weighs heavily as a stop (everyone's crossroads). Raiders still roam. Pull: points for a docking bay (3), visitor terminal (3), each open business (1, up to 6), each tenant (1), a station (3) and its bar night (2), each colony (2, 3 if big); each point is a quarter of a visit a day, up to 6. Our ship shares its pull and its colonies' at check-in, so friends see the same visitors. Every NPC (ship crews, villagers) is rolled from their own id: the same person in every game. Old saves get any switch they never had, at its default.
- Crews over time (v0.108): each crew place has a run of people; each stays 2–10 years (8% stay 15–20), the first crews part-way through. Why they leave comes from their own id: old age (68+, half pass away), retirement (58+), settling at a village on their ship's run (they then visit from there, and friendships carry over), signing on elsewhere, or a new life. Our crew hear when someone they know leaves; deaths of friends hurt. Raids nobody stops: 55% another ship helps (off its run 2–4 weeks for repairs), 20% commandeered (flies under raider colours with its old name 3–6 weeks), 20% wrecked (5-day survivors; if the fleet doesn't come, 70% are picked up by others), 5% lost with all hands (a new ship and crew take its run after 30 days). All seeded by the raid, so the same in every game; stopping or rescuing beats it, shared at check-in. Shared NPC events: crew places ended in a game (joined our crew, lost) and NPCs married or engaged to our crew; earliest wins, a later clash is undone with a note (the joiner goes to the ship they joined first; an engagement is called off).
- v0.109: other ships are shown as they really look (the exterior view's own model, full size) wherever they dock; tapping any ship not ours opens a card, never a jump into their ship. NPC ships get a craft shape fixed by their id (traders mostly freighters, Poignance shuttles and gunships) in their people's two hues, docking at the visitor terminal first, then docking bays (stations: airlocks too), up to two per port, the rest holding off our side; who docks: ships our pull drew, ships whose crew we invited, and at a station everyone calling in. Stopping: the trip freezes in place (start and end slide with the clock), the unflown share of its fuel is refunded and owed again on resume; a new course runs from the stopping point (no relay hops from deep space); hops between worlds can stop and head for any world in the system.
- 3D star map (v0.110): the same things as the flat map. Cluster view: each ship as a small solid in its kind's shape and colour (trader octahedron, Poignance sphere, shuttle cube, raider tetrahedron, tenant pyramid, our craft a blue cone), moving along its route, docked ones waiting beside their star; found places beside their star (village house, outpost spike, trading post diamond, in their colours); relays as a violet ring. System view: ships calling at a village's world circle it, ships docked with us circle the Gale, arriving and leaving ships come in from and head out to the edge. Tap a ship: its card. The Traffic filter applies to both maps.
- Station saves (v0.110.1): what goes to the fleet's Sheet is deflate-compressed and written as 'Z1:' + URL-safe base64 + '~' (the '~' keeps the last Sheet cell from ever reading as a number or date); about 5–6× smaller, so the 360k cell budget holds a station 5× today's biggest. Old plain saves still load; a game older than v0.110.1 can't open a packed station (it shows an error and writes nothing). History was already capped (log 400, stories 200, a set number of newspapers and production days), so nothing is trimmed. If a station ever outgrows even that, leaving the helm keeps it in memory and in the device copies and keeps retrying; device copies (3 per station) are never replaced by an older game time.
- Rescue missions (v0.111): a raid has its own clock (6–12 h, seeded); answering launches a sortie (craft with crew, a guard team, or the Gale in our own system: 3 h; in-system craft 2 h; other systems: the craft's jump time). Power = craft (defence×2 + armour, scaled by condition) + crew (gunnery + flying) × 1.5 + team + (Gale: guns and docked friends); odds as before. Win: ship saved, pay, goodwill. Lose: craft lose 15–40 condition, crew may be hurt, the ship is wrecked. Late: if it's a wreck and there's room, they bring survivors home; otherwise they head home. Wrecks hold out 5–30 days (seeded, the same for all); rescuers carry as many as there are seats; survivors choose join or home on arrival. "Send what's ready" picks for you and still takes travel time.
- Own ship at the helm (v0.111): the helm bar lists the ship's action items with Go links; a new hazard, encounter or call for help to our own ship pauses the game and offers Go to my ship.
- Habitats (v0.111): each habitat tuned to a people gives 4 bunks a room to that people; waking, joining, hiring and arrivals use them before quarters. The Awake count shows quarters plus habitat places.
- Stations and traffic (v0.112): a station uses its founder's galaxy code for fleet ids, so its ships, villages and raids are the fleet's. Whoever runs a station shares its pull in their station notes (pl); fleet games use the newest note (else the flat station value). A station at our helm (or kept) is fed our fleet pull map every few seconds, with its own pull kept current, so it sees the same drawn visits. Traffic, the 3D map's ships, Nearby ships (hail, trade with the station's stores, invite to the station) and calls for help work at the helm; "Use the station" stands in for "Take the Gale".
- Hull editing (v0.113): pieces cost 2.5 metals a block (new pieces: single block, small square, long spine, small L, T, cross, step, rounded end, round section). Block tools add a block that touches the hull, or remove a bare built block (no room, corridor, shaft, window or part) for its full 2.5 back, refusing any removal that would split a deck into more pieces; sealed blocks still go through Repair/Strip. A shape picker (button + listbox of shapes + a large preview) replaces sideways rows and plain dropdowns for hull pieces and room shapes; every option is reachable by keyboard, and block tools have Column/Row + a button besides tap and drag.
- Deep-space finds (decided Dec 14, 2026, v0.120): `traffic.finds`. stopChance 0.3 on stopping between stars; dailyChance 0.04 while stopped, or while a station or seed ship is away from any system. Kinds weighted (debris, comet, derelict, pod, signal); fade after 3–6 days. Work by a ready craft (craftHours 6–14, status salvage) or the ship alongside (stopped and near, 6 h). Derelicts: sleepers 0.3, trap 0.08 (one person hurt, craft damaged, nothing gained). People found join S.rescued (join or go home). Switch: deepFinds.
- Crew asking to leave (decided Dec 14, 2026, v0.121): `config.leaveRequests`. One open request per ship (S.leaveReq), minGapDays 90 apart, dailyChance 0.012 on its own dice (hashed from seed and day, so the ship's other luck is untouched). Reasons weighted: retire (age 68+), family at one of our colonies, unhappy (morale under 30), homesick (joined from elsewhere). Refuse: refuseMood, askAgainDays 365. Yes: to the colony, or departs at the next stop. Not on stations or seed voyages. Switches: crewLeave, retireesGo (standing order).
- Company routes (decided Dec 14, 2026, v0.122): `leases.routes`. A shuttle lease runs lineRun(l, day): from where we are to lineStops (our colonies and fleet station systems in this galaxy), rotating by day; none while we travel. Bookings (seatFee 12, freightPer10 3, maxFreight 60; awake crew only, never sleepers) ride the next flown run to that colony, out or back; colonyShare 0.2 of the fare to the colony's treasury. Fares counted only for flown, unraided runs. Tenant raids roll their own dice (raidRisk 0.04 per run) so the fleet-shared raid roll is untouched; pullOutRaids 3 in pullOutDays 60 ends the lease.
- Mid-flight meet-ups (decided Dec 14, 2026, v0.123): flight paths are straight lines in time (runPath; seed ships via their own trip, shifted to our clock). interceptPlan steps 30 minutes at a time for the first moment a craft leaving now (its speed in LY/day from craftStats) can reach the flight; otherwise it meets at the destination. Catch-up escorts join r.escorts with r.escJoin (count only from joining). Meetings (S.meets, craft status meet) swap cargo/people with runs in the sim; with seed ships the game running the seed ship hands things across when due (missed if it's more than 4 units from the planned point: everything comes home). A supply run on its way out can turn aside (divertRun) as a sortie marked diverted; its arrival slips by the detour.
- Turn-based battles (decided Dec 14, 2026; scoped with Mat in a separate chat, reviewed here): a new mission type, its own switch, automated combat unchanged. Ship-to-ship. Single player launches from the Gale's helm (you control the Gale and the craft you bring); multiplayer from the station (everyone's Gale; the same prep lobby as single player). AI runs enemies and the Wingmate only. Two tracks: Orders (main moves) on a visible turn-order list, each move pushing you back by its recovery; queue your next Order ahead. Helm (minor moves) on your own real-time bar: fills over time plus a bit per turn, banks 2 charges, speed is a personal setting, pauses with the game. The Sphere: about 36 fixed berths in three shells (8/12/16), placed inside the real system you're in; every berth named and reachable from lists, keyboard or tap. Burn (Order) moves 2 hops (+1 at Engines 3+ pips, -1 heavy, min 1). Facing and Angle Shields are Helm moves: bow strongest, stern weakest (section damage is version two); shields full toward one enemy, half elsewhere. Guns are blocked by ships in the way; missiles curve but flak catches them. Heat from firing (overheat checks on your own turn); shields their own meter; 6 power pips across Weapons, Shields, Engines, Sensors. Roles come from what you build; Mk II and III room tiers unlock extra moves. Effects: Stalled, Jammed, Slowed, Exposed, Marked, Hull Breach; 2-turn immunity after a control effect. Fields hit everyone, each animated to its type. Player ships are never destroyed: downed ships drift; revives 50/35/20/5%. Enemies: faction (existing peoples and raiders) x hull class (Skiff, Gunship, Frigate, Carrier, Brute, Mender, Jammer, Flagship) x personality x tier (galaxy depth, party size and power); intent markers show their next move by sensor tier. Clocks: any battle pauses the rest of that player's game; one game-hour passes on return. Damage carries home as wear on outer rooms, repaired the usual way (holes and lasting effects are version two). Rewards: single player to the ship, multiplayer split into each player's station bank. Recap with base XP and medals. Every attack animated; camera cuts on big, critical and special hits (still frames with reduced motion); crew callouts in captions from the people at each station. Placeholder music with file slots. Admin: start a battle now; a switch lifts daily limits.
- Battles Stage 1 build notes (v0.125): engine js/battle.js (pure, seeded; its own random numbers), screen js/battleview.js, data/battle.json. Gale battle stats: hull = 220 + armor x 6 (entering at the ship's average room condition), shields = 40 + shields x 8, guns = 19 + defense x 1.0. Tiers by region (home 1, near 2, deep 3), enemy mul 1.0/1.22/1.5. Balance measured in the battle lab (tests/battle_test.js): a fresh ship wins about 4 in 5 at home, a built one about 2 in 3 near and 1 in 3 deep. Wear: 0.6 condition points per % hull lost, spread over 6 rooms, never below 30. The game's clock stops during battle (UI.inBattle) and advances 60 minutes on return; a battle in progress is saved as S.battleNow.
- Battles Stage 2b (v0.127): tractor beam, shield projector, ECM suite and harpoon pod bay are rooms. The Keel Lance and prow fittings became hull parts on the nose in v0.134 (Mat): the Lance needs its muzzle square plus 3 hull squares behind it on that deck (hull_parts `spine`); old rooms were handed back as stowed parts. Fields sit in one berth for 3 turns, hit everyone there including the owner, one per ship at a time, and look like their type with no owner colour. The Keel Lance charges on one turn and fires by itself on the next. Harpoon raids can hurt crew (health −15, floor 20), never kill. 'Close range' is about one berth (13 units).
- Battles Stage 2c (v0.128): mission types live in data/battle.json `missions`; the prep screen picks one (default Skirmish; Any is a seeded roll). Escort freighters are on our side but only brace; wrecks are neutral, never act, can't be targeted, and block shots. Blockade: withdrawing counts as a win. Flagship: when it falls the rest leave. Bonuses are extra salvage share. Interpose redirects hits on a covered ally to the coverer when they're within close range; Bulwark gives the brace to allies close by.
- Battles v0.129–0.130: Battle Rank points = rankPoints[result] × (1 + perTier × (tier − 1)) + 5 per medal; medals are judged from the result only. rules.perDay (3) fights per game day; the battleLimits switch and admin starts skip it. Bosses: flagship missions at tier ≥ 2 (data bosses.fromTier) get Resolve (1 at tier 2, 2 at tier 3); when knocked down they rally to full hull with the next phase (guns ×, a bonus Helm move every N of their turns, phase 3 calls one escort).
- Battle replays (v0.131): the engine records each Order and Helm move with a count of acts so far (B.acts); a replay restarts from the same setup and feeds each input back at the same count. Helm charges are topped up in replays since the real-time bar isn't recorded. The last 5 (rules.replaysKept) live in S.battleReplays; replays don't record themselves.
- Fleet battles (v0.135): lockstep on the battle engine. The host's game is the referee: joiners put their moves in their check-in info (bt.out, numbered); the host applies them with BATTLE.order/helm at its current point, which records them in B.rec, and publishes the last 80 records plus how far it has run (acts) in its own check-in info. Joiners never step past the host's act count (reaching a player's turn is allowed: it isn't a move) and feed the records in like a replay. Big one-off messages (a joiner's Gale, the start with the full setup, a resend of the whole record, replays sent to friends) go by fleet mail marked '⚔ fleet battle'. No hub change. Allied Gales are ships p1, p2… with owner and ownerName; enemies +2 per ally (rules.perAlly); rounds = player acts ÷ players. The fight ends when every Gale is down or gone, or the enemy is. js/mpbattle.js, tests/mp_test.js.
- Fleet battles v0.136: battle postings (o.posts) man a station for one fight without changing anyone's job; candidates are working adults (not captain, not injured, not under adultAge). Rewards to a home station picked in the lobby (cfg.home, carried in the start as setup.home): salvage is queued per player as a bank drop (stationDrops, bank: true); the host's prize is built detached and sent to the station (stationMailQ → addStationPrize: waits, until +10 years, travels with the station); rescued freighter crews go too (addRescued: up to 6 volunteers of a people that has crew data). Fleet mates' Gales use their ship snapshots (hub act 'ship').


## Factions, influence and choosing your path (scoped with Mat, Dec 14, 2026; phase A built v0.138)
No good/evil meter. Who likes you depends on who you've helped or hurt, where, and who they're friends with.
- **Two tiers of faction.** Powers (6–8, hand-written, placeholder names for now): the four peoples plus a traders' guild, a pirate brotherhood, a corporate bloc and a militia league. Local factions are made from the galaxy seed like systems are: 1–3 on each inhabited planet, station or village (empty worlds have none but can be claimed). That's about 3–6 per system, 30–50 per galaxy. Each local faction belongs to a Power or is independent, and has a type: government, cooperative, cartel, cult, company, militia.
- **Influence adds up.** Planet: its factions split 100%. System: planet shares weighted by population. Galaxy: a faction's reach across systems. Ranks: Local → System power → Regional (in a neighbouring system) → Galactic. A faction that rules its home system can expand next door; factions also shrink, fall or get pushed out.
- **Faction states:** Boom, Bust, War, Civil Unrest, Famine, Outbreak, Election, Expansion, Lockdown. States change prices, jobs on offer and danger.
- **Allies and rivals.** Hitting a faction cools its allies on you and warms its rivals. Big factions form pacts that share bounties and guard each other's strongholds.
- **Renown and word of mouth.** Standing is per faction; renown is per system (how known you are there, from visits, jobs, trade and trouble). News of what you do reaches every faction present in that system, then spreads along their reach. No witnesses, no news.
- **No federation, no police.** Bounties are posted by factions, raider groups and (later) players. They only count where the poster and its pact partners are present. There: their stations won't deal with you or charge more, their jobs vanish, and hunters come after you now and then (a battle, more often the bigger the bounty). Bounties fade with time, or can be paid off, worked off or bribed away. Leaving their territory makes you safe.
- **Bounty hunting** is a job: factions post bounties on raiders, rival captains and wanted ships, fought with the battle system, paid in credits and standing.
- **No locked systems.** Anywhere you can reach, you can go. Unwelcome means no docking, steep prices, no jobs and being shot at.
- **Tone line (Mat):** captives can go to the brig, be ransomed, handed to their enemies (their faction hates you for it), marooned or let go. No buying or selling people, and no press-gangs.
- **The shady side:** protection (a place pays you weekly; fail to defend it when raided and standing drops), bribes both ways, smuggling contraband, fences for stolen goods, demanding tribute from villages, raiding them with a team, occupying them, shady laws and edicts (council mood costs).
- **Settlement charters:** colony, outpost, raider haven (black market, fences, pirates move in, lawful factions there dislike you), fortress. Capturing others' outposts.
- **Shadow group → your own faction.** A front organisation takes the reputation for dirty jobs, with a chance of it being traced back. Grown big, it becomes a real faction on the map, then wins seats and pushes laws.
- **Your crew react.** Some people won't sail with a raider: mood drops and leave requests rise.
- **Commodities are their own layer**, separate from the ship's 17 survival resources: about 35–45 goods in groups (foods, minerals, metals, industrial, medical, tech, luxuries, alien goods, contraband, rare goods). Every inhabited place has an economy type (farming, mining, refinery, industrial, high-tech, colony, military, tourism) that makes some goods and wants others. Price = base × local supply and demand × faction state; your own selling moves the local price, which recovers over game time. A cargo hold holds trade goods; a few overlap with ship stores via a deliberate "move to stores". Goods can also be mined, salvaged, harvested, refined, made by colonies or taken from prizes. Rare goods come from a few systems and are worth more the farther you carry them. Friends' galaxies have different abundances, so portal trade pays.
- **Also from Elite:** selling scan and exploration data to factions; engineers (characters who make special Mk upgrades for materials); fleet goals through check-ins (later). Powerplay-style pledging is parked.
- **Time and sync.** The galaxy (factions, states, prices, bounties) runs on the real calendar, not the ship's game clock, so everyone looking at a galaxy at the same time sees the same thing, owner online or not. Ships and stations keep today's pause rules. Player impacts (jobs, raids, trades) are small dated notes shared through check-ins and applied in the same order at the next galaxy update; a late note is applied at the next update, never backdated. Try to fit them in the current check-ins first; tell Mat before any hub change. Two update speeds (Mat, Dec 14): markets and prices every real hour, faction influence and states every few hours.
- **Build order:** A factions, influence tiers, renown, standings screen → B commodities, economy types, market, faction states → C faction job boards, bounty hunting, rare goods, data selling → D the shady choices, bounties on you and hunters, shady laws → E settlement charters, capturing outposts, expansion → F shadow group, your own faction, politics. Battles hook in after battle Stage 3.

### Phases C and D: decisions (Mat, Dec 15, 2026)
- **One economy, not many systems.** Everything feeds the same few numbers: what each place produces (per good), galaxy scarcity per good, who controls each place, and your standing and Heat. Every new action changes one of them. Wreck a good's makers and its price rises galaxy-wide; raid a company's traders and its markets slide into Bust and its influence slips; blockade a place and it starves into Famine.
- **Galaxy record.** Lasting changes you cause (razed, blockaded, owned, output down) are kept as a list applied on top of the generated galaxy and shared through check-ins, so friends see them. Economic damage recovers on the real calendar; ruins stay ruins until resettled.
- **Who they belong to.** Places, traffic ships and outside prisoners carry the faction they belong to. Villagers belong to their place, not to a faction. Your own crew in the brig stay in the crime-and-punishment system.
- **Job boards** on each place's card; better jobs with standing. Friendly: better prices. Hostile: no docking, no jobs, may be attacked. Factions buy charts of systems they don't know.
- **Bounty hunting** on NPC raider captains and wanted ships via the battle system. NPC factions can post bounties on fleet mates, but fleet members can't claim them. PvP later.
- **Engineers**, generated per galaxy (3–5). Each does Mk IV for 1–2 room types (so no galaxy has them all) and 2–3 signature mods, one per room. Unlocked at Cordial with whoever runs their home.
- **Heat.** Crimes count only when seen (traffic, militias and governments are eyes). A seen crime gets a bounty from the wronged faction, honoured by pact partners where present. Heat (live bounties) sets how often hunters come and how strong. Bounties run on the ship's clock (walking away doesn't clear them) and end when hunters run out of tries, a timer since your last trouble runs out, or you pay (poster in full, cartel at a cut with a chance it gets out).
- **Smuggling.** No police: factions that ban a good watch for it (militias hardest). Staying or trading in their system with their banned goods can get you found out: pay the fine and hand over the goods, dump them, or run or fight (battle, bounty). A smuggler's compartment lowers the odds.
- **Captives** use the existing brig and prisoner system. Ransom becomes a demand the faction answers (pays, sends a rescue force, or ignores you). Handing over to rivals; marooning. Sources: Board after a won battle, raids, razing, survivors you keep. Volunteers may still join. No selling people, no press-gangs.
- **Raids and places.** Traders: shake down, disable and plunder, destroy. Places: protection racket (with the tribute notice), raid, blockade, occupy (a share of output), commandeer (all output; the villagers who choose to stay join you; the biggest response), raze (choose for survivors: let them flee, take prisoners, or no quarter; some may die even when fleeing; the place becomes ruins).
- **Hired shady jobs** from rivals and competitors (blockade, raid, raze, kidnap, sabotage, smuggle): pay plus standing with the employer and its friends, maybe cover; double-crossing is possible. The lawful side of the board: break blockades, defend villages, hunt raiders, retake places.
- **Crew reactions** by personality now (moodlets, a quiet conscience record). Leaving and mutiny later.
- **Later:** the economy phase (buying places, Holdings, Galaxy Market screen, maybe company shares) and the shadow faction, after D3.

### Economy phase (E) and shadow fronts (F): decisions (Mat, Dec 15, 2026)
- **Stakes, not just buy-outs.** Anything can be owned in stakes from 1% to 100%; buy more later to buy out the rest. Whoever owns the remainder takes their cut until bought out, and may refuse to sell if they've soured on you. Over 50% you're the controlling owner. Shares at an Exchange are just small stakes (E2), so shares and buy-outs are one system.
- **Land and businesses are separate.** A place's land (the settlement itself: rule, residents, taxes, what the buildings are) is its government's stake (its co-op's if it has no government). Its businesses (companies, cartels, co-ops working there) each own their operation and share of output. Owning everything means getting both, by money, force or a mix. Commandeer becomes "seize the land and its businesses".
- **Residents.** When you take land: let them stay (you're effectively a colony owner: taxes, contentment, their work), resettle with compensation (the legal, gentle path), or evict (a crime if seen; people flee like a raze, buildings stay). Who stays is per person: how you got it, how they feel about you, how you treat them, and luck. Empty land you own (evicted or razed) is open for a charter.
- **Satisfaction with their government** (per place): falls with Famine, Unrest, Bust, Outbreak, blockades and raids and nobody helping; rises with relief and defence. Low satisfaction: Unrest more often, Elections open to outsiders, coups find support, takeovers welcomed (more stay, fewer resist). Manufacturing a crisis (blockade, then arrive with relief and a candidate) is a valid villain play.
- **Legitimacy** (per holding): how you got it (elected > bought > coup with support > force, roughly; a coup against a hated government can beat buying from it). Decides who stays, contentment and resistance.
- **Elections:** in an Election state you can back a candidate (yourself, your company, your front, a friendly faction). Support from residents' contentment, standing and renown, campaign jobs, and bribes or rigging (a front's, a crime if traced). Winning hands over the land peacefully, with the highest legitimacy.
- **Coups:** find a backer inside (a militia or rival faction rating you Friendly), build support (discontent past a threshold; propaganda jobs, smuggled arms), strike (a battle against loyalists; bloodless with overwhelming support), then your side governs, the backer takes a share, the old government's Power is furious (bounties, War) and its allies try to retake it. A failed coup is a big crime and raises exposure.
- **Galaxy Market screen** (Space → Market): per good, where it's made and who controls it, scarcity, the cheapest place to buy and the best to sell among known places, a price trend (past prices come from the same calendar maths), and news of big moves ("Spice up 40% after … was razed"). A readable list.
- **Holdings management** (owned, occupied, commandeered): invest (output levels), focus (one good), treatment (generous: content; harsh: more output, more unrest), garrison size, sell on the spot through a local manager, ship to your colonies by freight. Bought places have contentment instead of resistance.
- **Colonies join the market** (E2): sell surplus to the galaxy, buy what they lack.
- **Your company** (E2): runs itself but you make the calls; not a third builder. A company sheet: an office (at a holding, or rented at a trading post), staff hired from the local people (counted, not individual cards), an optional manager from your crew (away doing it; their skills help), settings (what to make and sell, a growth budget that buys stakes for you, trade routes between holdings and markets, how honest to be), a weekly report with decision cards (strikes, offers, accidents, rivals' tricks, lobbying). Its freighters fly as traffic ships; NPC raiders can hit them, fleet mates can't (until PvP). It shows as a local faction wherever it holds places. Staff and housing matter only on empty land (bring colonists or sleepers; ties to seed ships and colonies).
- **Charters** (E2): what you make of land you own: colony, outpost, fortress, raider haven (its criminal extras in F2).
- **Fronts** (F): as many as you can run; each costs credits and needs an HQ you take the helm of, with alerts: a hideout (fixed and hidden, like a small station: hard to find, can't run) or a ship (seed-ship style: mobile, can be chased). Its own crew (transferred, cartel hires, willing captives) and rooms (vault, fence, safe house, brig, hangar). Its reach runs a few jumps from its HQ. The same company sheet otherwise. "Do it as [front]" on the Shady sheet: the front takes the bounty and standing; each deed has a chance of being traced back to you (more with Heat and bigger deeds).
- **Trails and investigators** (F1): per front, per faction it hurts. Trails are local: a deed adds to its system and a little within a few jumps, fading with distance and time. Repeating deeds in the same system makes each count more; the same deeds spread across regions build far less. Regions far apart never stack; only past a high threshold does a Power set a task force across its whole reach. Never through portals: every galaxy keeps its own. What builds a trail: traced deeds (bigger deeds, busier systems), our ship seen nearby, money moving from the front to us, front members captured and questioned, and crew who talk (troubled crew with high conscience and low loyalty may inform). Stages: rumour (warnings), inquiry (a named investigator with a card; "information wanted" on boards; they may come to your systems), case (they know the front; they hunt the HQ), exposure (the front's bounties move to you, standing drops wherever it worked, friends hear). Counterplay: lie low, launder through your company (hides money; exposure drags it down too), bribe or intimidate (a crime; some take bribes by personality), frame a rival, remove the investigator (a battle mission; a big crime if seen; the next comes in harder), move the HQ, or cut the front loose (lose what it owned). Investigators recur as nemeses; a corruptible one may join your payroll.
- **Politics** (F3): companies lobby legally (lobbying, donations, goodwill, jobs); fronts the crooked way (bribes and blackmail, intimidation, rigged Elections, "owned" officials who give seats without an election). The best play is both: a respectable company with the mob behind it; if exposed, both fall. Leading a system wins seats; seats push local laws (legalise a banned good, tariffs on a rival, close a market to a faction, protection taxes). Laws apply to everyone visiting that galaxy, friends included, with a note on their screen.
- **Trails as built (v0.151):** for now every trail is ours (the captain's ship); fronts will own their own trails. Numbers live in factions.json `trails`. Exposure moves the faction's whole local trail into one bounty and drops standing with its Power's friends; then it starts over and the next investigator begins part-way. Bribed investigators stay on a weekly retainer; stop paying and they resume. Removing one is a skirmish in their system.
- **Fleet mates and fronts:** contracts first (the front posts jobs on the fleet job board, paid from its vault), then partners (a share; they can act as the front in their own galaxy, spreading its reach; profits split by share; blame shared: exposure exposes every partner). A shared HQ later (station model: one keeper, others visit). Any hub script change gets told to Mat first.
- **Build order:** E1 Market screen, stakes in businesses and land, satisfaction and legitimacy, residents' choice, holdings management → E2 shares, colonies in the market, your company, charters, elections → F1 fronts with HQs, deeds as the front, local trails and investigators → F2 growth and services, raider havens, fleet partners, coups → F3 politics (seats, campaigns, laws).

### Factions phase A as built (v0.138)
- Data: data/factions.json (powers, types with templates and power weights, fill words, Landfall's three, rules). The content is the brief's, flagged `_placeholder`.
- A galaxy's Powers come from its seed (ours: our game's seed; a friend's: their seed). Local factions belong to places, which are the existing villages, outposts and trading posts; like those places, they are worked out from the fleet-wide system ids, so a solo game's places (and their factions) are re-made once when it first joins a fleet.
- Influence weights drift as a moving average of 6 politics ticks (4 real hours each), so shares change slowly and the same for everyone. No player effect on influence yet: that waits for check-in notes (phase C/D).
- Standing per faction and per Power (Powers hear a quarter of each change). Ripples reach factions present in the same system only.
- Rank: a faction is "System power" when it holds the biggest share of its system, else "Local". A Power is "Galactic" when present in at least half of the inhabited systems (min 2), else "Regional".

### Commodities as built (v0.139)
- Data: data/commodities.json (rules, groups with shapes, economies, states, the 45 goods). The brief's list; a few "makes" were added so every economy makes at least two goods (military: plating, fuel cells, sensors; colony: eggs, grains, vegetables; tourism: textiles).
- Markets are worked out per place: economy from place kind + world biome; bans from its governments and militias; state from its leading faction; price drift per real hour. Only your own buying and selling is stored (S.mk), and it fades over game days.
- Cargo: S.cargo, capacity 20 + 10 per cargo-hold cell × the room's Mk output.
- B part 2 (v0.140): a trader's market is its home port's economy at a 10% markup with no banned goods; docked craft add cargo/3 to the hold; gathering rates live in commodities.json "gather" (per staffed room per day × Mk output; fabricator costs metals); goods are a gift kind (maxGoods in fleet.json) and so work in trades and repeating trade routes.

### Factions: decisions after the content brief (Dec 14, 2026)
- **Every galaxy has its own organisations.** The eight Powers are archetypes (the four peoples plus a traders' guild, a pirate brotherhood, a corporate bloc and a militia league). Each galaxy generates its own branch names from name pieces, seeded by the galaxy, so the same kind of group exists everywhere but never the same organisation. When a galaxy is first built, its Power and faction names are checked against the names fleet mates' galaxies already use; any match is re-rolled.
- **Each galaxy rolls 5–7 of the 8 Powers**; the Poignant are always present (the one First Ark exists in every world; its descendants are placed differently per seed). Species are the same everywhere; their governments get generated names.
- **Influence and standing never cross a portal.** Your standing with a faction stays in its galaxy: no echo into a friend's galaxy by default (Mat, Dec 14).
- **Tenant companies (Mat's hand-written brands) are interstellar brands** that appear in every galaxy, and stay out of the faction generator.
- **Commodities named like ship supplies can be moved to stores**, like food: water ice → ice, silicates → silicates, iron → metals, fuel cells → fuel, medkits → medicine, machine parts → parts. Prices are tuned so converting is a choice, not an exploit.
- **Contraband list approved** (Mat, Dec 14): unlicensed arms, a narcotic ("Hush"), counterfeit chits, exotic creatures (live cargo needs cryo or lab space). Each faction has its own banned list.
- **Also adopted from the brief:** the state is worked out from seed + real calendar + logged player actions; a cap on how bad things get while a player is offline; Outbreak causes no sickness until the sickness system is scoped; the galley mood boost is capped; bounties can launch battle missions and Battle Rank can open higher bounty tiers; every commodity group, Power symbol and state has a shape and a text label, never colour alone. Content (names, templates, the 40 goods and 5 rare goods, state lines) comes from the brief as placeholders, flagged for the Builder; Thallin, Cindrak and Lumari are flagged as names Mat may change.
- **Landfall (the shared starting system): decided (Mat, Dec 15), can be tweaked later.** A few hand-written starter factions that are the same in every game (an arrivals council, an exchange, a Poignance camp). They offer jobs and teach standings, but their influence is fixed (no expansion in or out), standing with them is personal, and Landfall is a safe harbour: no bounties are enforced and no hunters come there. Three hand-written factions, independent of the Powers: the Landfall Arrivals Council (government: the arks' joint council), the Landfall Exchange (a traders' cooperative), and the First Landing Camp (Poignance descendants). They give the first jobs and teach standings; influence there never changes hands, and no other faction expands into Landfall. The same in solo games and fleets.

## Interdiction (v0.155, Mat's decisions Dec 15)
- Rare (about 1 in 10 risky trips); pause and ask by default, with settings for CAM or always run; seed ships can be interdicted (CAM answers); stations can't.
- Giving up is a menu: pay, hand over cargo, a scapegoat, sell someone out, or the captain. Handing over the captain is greyed out until an heir is named. A returned captain chooses: command again or crew. Executions are rare and only for the worst powers (cults, in the data).
- Banned goods are lost whatever we choose.

### Seed ship states (decided Dec 16, 2026, v0.162)
- Riding alongside: follows the Gale everywhere, drawn at a set distance off our side (not in the docking bay), people and supplies cross at once. No separate "docked" state: alongside does that job without using a bay.
- Launched: a vessel of its own, flown from its helm. In the Gale's system it can come back alongside (only one seed ship alongside or in the bay at a time). Docking with fleet ships happens from the Gale's helm only, for now.

### Fronts as built (v0.165, part 1)
- A front lives in S.fronts: hideout system (hq), reach (fronts.reachLy, same galaxy only), its own bounty (fades after heatDays), its own trail map (same shape as ours, not read by investigators yet), standing per faction, deed and traced counts.
- crime() routes the kinds in fronts.deeds through the front picked in Do it as (S.asFront) when in reach; a trace roll (traceBase + per deed size + per our heat, capped) adds a half-strength seen crime on us.
- Upkeep weekly; unpaid shuts it down. Cutting loose rolls cutTrace: on a hit, half its trail joins ours.
- The HQ helm, crew, rooms, laundering, moving the HQ and captured members are part 2.

### Inbox (decided Dec 16, 2026, v0.167)
- One inbox for every vessel you can take the helm of: a tab each (with counts) plus Everything; wide screens list vessels down the left.
- Needs you / Under way / Updates. An answered item (call for help with a sortie out, a station alert answered by fleet mail, a colony's request with supplies coming) moves to Under way until settled; only Needs you counts on ✉.
- Switching vessels stays in 🚢 Vessels; the inbox only offers Take the helm / Back to our ship next to an item.
- New vessels start on pause while away; per-vessel away settings stay as they are.

### Headquarters ships (built v0.168)
- fleet.json `hq`: cost (credits share slider; materials for the rest), giveMul for refits, bigPrize classes, grid 30×16, three layouts as open rectangles minus holes, a lift and a room template each.
- A headquarters ship is its own engine (S.hqShip { org }) kept in localSt with kind 'hq', like a seed ship but it can grow and it never gets template sleepers. org.ship (front or company) points at it.
- Ship-class prizes: z.big from the disabled ship's battle class.

### Fronts, part 3 (built v0.170)
- Presence per system (F.presence, fades with presenceHalfLife): each deed adds presencePerDeed × deed size. Reach = hideout, ship's system, presence ≥ presenceMin, and within reachLy of any system at presenceLead. Deeds outside reach still count as the front, with farTrace on the trace chance.
- Dirty money (F.cash) from the fence pays upkeep first; laundering through the company: launderPerWeek + launderPerStrongroom per strongroom (front's and company's), launderCut lost, launderTrace chance to lead part of the trail to us.
- A lost deed fight as a front: captureChance one of its people is caught (trail × captureTrail there; small chance they name us).
- Cutting loose: the ship goes (removed) or the company keeps it (cutTrace doubled).

### Politics as built (v0.172)
- sysCouncil(sid): a seat per place with a land holder, plus one lobbied seat (company, lobbyWeeks) and one per front official there. Majority = ours × 2 > total.
- Laws are galaxy-record entries { k: 'law', s: system gid, law, g, off } kept forever; newest per law and good wins, so a repeal is another entry. legalise removes the good from placeBans for everyone; tariff pays its maker weekly; courts lower its maker's witness chance there.
- Rigging adds rigBoost to election support and is a front crime when the vote resolves.

## Exposure upsides, downsides and strain (v0.175)
- Every exposure type stacks and does one good and one bad thing, scaled by tier (tier/3). Animal effects live in husbandry.json `exposure.effects` (hardiness, yield, size, fertility, temper, food); people's in exposures.json `types[].effects` (work, food, water, air, power, morale).
- Animals: `exposure.response[class][type]` is thrives / neutral / poor; `respMul` scales the upside and downside; `families` can override a class for one species.
- Strain = picked-up tiers × 1 + born tiers × 0.5. Stable < 4, Strained 4–7, Volatile 8+. Strained and Volatile bodies have a weekly chance of a bad reaction (health hit, logged). Quirks and monsters come in step 8.

## Animals screen (v0.176)
- Wide-screen list + detail, same look as the people picker. List rows: herds with count, health, generation, exposure chips and strain; pets. Detail: the herd card (all tools) + Family (lineage, parents from genome.parents, offspring lines).
- The old screen stays reachable (UI.animOld) until Mat retires it.

## Lab stages (v0.177)
- husbandry.json breeding.stages. S.labJobs [{id, kind:'cross', a, b, stage embryo|gestation, since, until, size, fertile}]. Crossing rolls take/fertile at the embryo check. Born crosses get h.juvUntil. Juvenile: mutCost × juvCostMul, ep × juvEpMul, no strain reactions. Switch labStages.

## Fertility (v0.178)
- fertileOdds(a, b) = cross.fertileChance + breeds.backcrossBonus (a crossbreed crossed with a line sharing its lineage) + breeds.fertileParentBonus per fertile crossbreed parent, capped at breeds.fertileCap. Rolled at the embryo check (or at once with lab stages off).
- breeds.work: Fertility work lab job (kind 'fert'): days, cost, chance → makeFertile for the whole breed.

## Breed registry (v0.179)
- breeds.registry.gens fertile generations (counted in herdGenerations on a fertile crossbreed herd) → S.genes[key].registered (day), regNo (S.regNo counter). renameBreed refuses registered breeds.

## Animal looks (v0.180)
- mutation_looks.json `animal.types[t].t2/t3` extras, `animal.byClass[class][t]` overrides, `blendPattern`; `combos` [{types, name, hues (3), extras, text}]. herdDef → lookBlend: tier 2+ types sorted by tier; second type adds a third hue + pattern; first matching combo wins.

## Quirks and breakouts (v0.181)
- husbandry.json exposure.quirks: chance per Volatile bad reaction, max per body, list [{id, who person|animal|both, text, fx}]. o.quirks ids. Monsters: monsterChance on a Volatile herd reaction (switch breakouts) → S.loose [{id, label, from, since, look, hues, size}]; looseDay damages rooms / hurts crew; recapture by the best animal handler; put down after looseDays.

## Splicing animals (v0.182)
- breeding.splice: different-class herds, room, cost, odds/perOutput/maxOdds, fertileChance. Lab job kind 'cross' with splice:true; crossBirth(…, spliced) gives family 'hybrid:A⧓B' and label 'A ⧓ b'.

## Splicing people (v0.183)
- life.json splice: room (cloning_lab) at Mk mk = a gestation tank; cost, embryoDays, odds, gestDays, relatedDepth. Lab job kind 'person' (one per tank, not counted in animal lab slots). relatedWithin(a, b, depth) compares ancestor sets (clones mapped to their original via cloneOf). makeChild(…, 'tank').

## Protocols, reactions, breed sales (v0.184)
- h.expLog (last 12 exposure types). S.protocols [{id, name, steps, from, fromLabel, day, proven}]; runProtocol applies mutateHerd per step until one fails. breeds.reactions → geneReact(kind) moodlets. breeds.sale → breedPrice/sellBreed (company + warehouse + economy; S.breedSold glut recovers weekly; keeps 2).

## Deck figures (v0.186)
- V3D.person builds the same parts, then rigUp() hangs them on joint groups (torso at the hips, head at the neck, hips → knees, shoulders → elbows → hands) by body zone and height. g.userData.rig. V3D.pose(fig, mode, t, gait): stand, walk, run, lie (more in v0.187). deckview gaitOf(p): age, injury, morale. UI.settings.deckLook 'new' | 'classic' (V3D.setLook; deck.relook()). tests/poses.html is a pose sheet for screenshots (test harness only).

## Poses and props (v0.187)
- data/poses.json: props[act], anims[act], work[roomType] {pose, prop, anim}, workDefault. Activities already carry a pose (life.json acts[].pose). deckview actSpec(p, room) → V3D.pose(f, 'stand', t, gait, spec) and V3D.hold(f, prop). Poses: stand, sit (with its own seat), kneel, bend, reach, phone, lie, walk, run. Two-handed props sit in front of the chest.

## Clothes (v0.188)
- life.json outfits: styles[dept], streetPants, kids, sleepStyle, blurActs. outfitOf(p) → look.style (+ pants). V3D dress() adds pieces tagged by zone before rigUp. Kids (<18) always 'kids'. New look only.

## Mutation motion (v0.189)
- mutation_looks.json types[].motion {pulse, spark, twitch, bounce, sway, slow}, scaled by tier/3. rig.motion, rig.glows (unlit mutation parts), rig.spark at the right hand. V3D.mutAnim(f, t, seed) after pose; gaitOf reads bounce/slow.

## Room effects (v0.190)
- data/room_fx.json rooms[type] = [{k, each, y, h, r, c}], trouble {damagedBelow, brokenBelow, sparkC, greyOpacity}. deckview fxRoom() builds per room at rebuild (state ok / damaged / broken / nopower / sealed / off), fxTick() animates from the clock. Setting roomFx. Rebuild signature includes damage and power.

## Room sound (v0.191)
- audio.json ambience[key] {file, synth, volume, about, caption}, ambienceMap room type → key, ambienceMax. AUDIO.ambient(near) keeps the loudest few (built-in synth loops or a file), ducks music. deck.soundNear() → [{type, near}] from camera target and zoom (damaged rooms report 'trouble'). ui roomSoundTick every 0.4 s; settings roomSound, captions, amb volume.

## Deck moments (v0.192)
- sim: BEATS (module, not saved): beat(k, a, b) from interact (fight = insult when liking < -50), cheer(ids) at births, weddings, battle wins, registered breeds. beats() → last 30 game minutes. deckview reads them in retarget, shows ~6 s (talk/argue/fight/cheer anims, face the other person, cheer spins), fidgets when idle, alarm (playEvent) = red pulse + running for 20 s, pets follow owners. opts.onSound(id, near) → AUDIO.play(id, near).

## Live view (v0.193)
- ui MINI + UI.settings.mini {open, tab inside|outside|space, cam over|follow|ride|eyes|tv, size s|m|l, full}. Separate DECKVIEW (noKeys, fps 15, follow), V3D.hullView, V3D.systemView in #minihost (views fill .minihost). miniTick every second; miniDup() → pill. TV director miniTV(): hazLog, then beats (fight > cheer > argue > flirt/deep/joke/gossip), then the captain. Deck view: FP.eyes first person (fpEyes). Settings miniOff, miniCtrlZoom.

## Room card close-up (v0.194)
- openRoom → roomCam(): one shared DECKVIEW (UI.roomCam, noKeys, fps 20) attached to #roomcam, focusCells(r.cells, dist). Caption #roomcamcap updates every 1.5 s. The card opens at the top (title focused).

## Character editor (v0.195)
- lookEditorHTML/wireLookEditor shared by the creator and openLookEditor(pid). SIM.setLook(pid, look) accepts only LOOKKEYS (colours #rrggbb, ids [a-z_], height 0.88–1.12). V3D.figureView turntable (disposes itself 2 s after leaving the page). Preview outfits via previewLook(); mutation preview never saved. New look keys: faceShape, pants.

## Records (v0.197)
- S.rec = { d: daily rows [day, ...series values], w: weekly rows (rolled up past rules.dailyKeep days), n: counters, chron: firsts/milestones/captains, caps: captains in order }. Series, stats, groups and milestones live in data/records.json. Stats read existing numbers where the ship already keeps them (S.stats, S.battles, S.prod, S.regNo); only new things are counted (recTally). Ships only; stations skip it. Switch: records.
- Generation: everyone who boarded is generation 1; a child born on the voyage is 1 + their parents' highest.

## Death and memory (v0.198)
- kill() → memoryOnDeath (last words unless the cause is sudden; keepsakes to heirOf: grown child, partner, family, parent, friend) → scheduleFuneral (grief per closeness(), remember() adds q.mem). memoryDay() after funerals: memorial visits (q.memVisit → evening activity 'remember'), anniversaries every daysPerYear days. Namesakes in makeChild from the parents' mem. Keepsakes add memMood (capped). Switch: memory. Data: records.json memory.

## Settings bundle (v0.199)
- Keys: KEYDEF in ui.js (action, label, default, group g|fp); UI.settings.keys overrides; window.KEYMAP() gives the deck view its first-person keys. Interface size sets the root font size (rem-based sizes follow). Colour modes are body classes (cb-rg, cb-by, cb-hc) that swap the status colour variables; deckview's overlayInfo passes colours through cbHex.
- Photo mode: body.photomode makes #deckhost fixed full-screen; deck.snap() renders and reads the canvas in one go; filters/frames are drawn on a 2D canvas (per-pixel, so every browser matches). Photos: IndexedDB 'photos' (newest 40, JPEG data URLs).
- Saved games: IndexedDB 'slots' list + 'slot:<id>' saves (max 10). Ironman: S.cfg.ironman (in the save, one-way): blocks slot loading/saving for that ship, older autosaves, admin tools, and imports other than a newer copy of the same seed.

## Sickness (v0.200)
- p.ill = { id, stage: incubating|sick, until, how, from, contacts[], risk }. sickDay(): introductions (visitors, docked, traders, dirty galley), spread from the infectious (sick, or the last day of incubation) to housemates (1), coworkers in the same duty room (0.5), two hall passes (0.25) and door handles (rare), × the illness's spread × level × masks × quarantine. Transfers may carry one (fleetAccept), revivals may bring Cryo Chill, exposure doses may bring Spore Lung/Glass Cough/Xeno Fever.
- Work: pMul includes sickWork (quarantine 0; rest illnesses 0; others their work factor). Deaths only when p.ill.risk (age ≥ 70, under 2, health < 40, injured) and the illness is deadly; med bay care ×0.25, untreated ×3, no medicine ×2; level multiplies. Immune for immuneDays after. Vaccines: S.sick.vacc[id].
- Masks: council law "masks" (spreadMul / maskOutbreak), or S.sick.masks when there is no council. Level S.cfg.sickness: off|mild|normal|harsh (default mild).

## Fleet sheet Drive (v0.201, hub v5)
- New tab Files [id, at, owner, ownerName, kind save|photo, slot, name, day, v, to, cap, fileId, size]; Drive folder from ScriptProperties DRIVE_FOLDER (made on first use) with saves/, photos/, stations/. Acts: dsave (keeps saveKeep=5 per slot, 12 slots), dlist, dload, ddel, phput (to '' | 'fleet' | shipId; 60 per ship), phlist, phget, phdel (owner only). sync adds drive (bool) and photos (new for me since photoSince).
- Stations: when the data is over 8 cells it goes to a Drive file and c1 holds 'DRIVE:<fileId>'; stData follows it. Max with Drive: stDriveMax.
- Client: saves to Drive are packed (stPack) with fh.url/pass removed; loading restores this device's link. Auto backup once a game day after a check-in. The mock hub's shim has an in-memory DriveApp/Utilities.

## Fleet records and challenges (v0.202)
- fleetInfo adds rec (every Records stat, rounded) and chal { list: my challenges, p: { id: { d: progress since I first saw it, at } } }. S.fh.chal = { mine, base (my starting value per challenge), done }. fcTick() after each check-in settles finished ones: 'first' goes to the earliest report reaching the target, 'most' to the highest at the end; the winner's own game adds S.ribbons. No hub change.

## Exchanges and prisoner cards (v0.203)
- Exchange = a crew transfer with payload.ex { days, study, home, homeName }. Sender holds them as fleet.status 'exchange' on claim (not gone). Host gives each p.ex { home, homeId (their id at home), until, study } and Training duty in that skill; exchangeDay() adds xp and marks them due; the UI sends due groups home as payload.ret with homeId and a boost; the home game auto-claims and restores the original person (skills, xp, age, looks, story).
- Prisoners: prisonerPerson(x) = seededPerson(pid, 'pr:' + id) (deterministic, cached, not saved until transferred); recruiting copies it. Transfer: kind gift, payload.prisoner { name, pid, mood, fac, rank, p }; prisonerHold keeps the record in F.out until claimed (restored if declined/recalled). Receiver needs brigUsed < brigCap.
- Stations: S.cfg.takeAnyone (default on). Off: crew mail for the station waits in STA.pend until accepted at the helm.

## Live view: friends, cut-ins, calls (v0.204)
- MINI.src = a fleetmate's ship id: their snapshot ('ship' act) loads into a sandbox engine and advances 12 game minutes a second; reloaded every 5 minutes. Inside and Outside use it; Space stays ours.
- Sim beats: cutin(kind, text) → { k: 'cut' } (mission launch, team back, docking); callIn(o) → { k: 'call', call } (threat hails, with a seeded captain). Fleet chats from others become calls in the sync (fleetInfo now carries cl, the captain's look). Settings: miniCuts, miniCalls.

## Work waiting and backup duties (v0.205)
- dutyLoad(id): data/work.json kinds map a duty to how it finds work (build, repair, heal, revive, study, herd, brig, mission, class); unlisted = always busy. backlog when the amount is over staff × backlog[kind].
- p.backup (a duty id); workSwitch() each game hour: if their own duty is idle and the backup has work, p.mainDuty = own duty and p.duty = backup; back when their own job has work or the backup runs dry. assign() clears mainDuty. mainDuty and backup are local (not sent with transfers).
- Staffing view: managers in a <details>, filters + department summaries (#sfside, left column on wide), board with Now and Backup columns, or a list (default under 700px).
## Storylines and Brewing (v0.206, from Humanaquarium v0.20)
- S.lines {id: {type, key, title, ids, d0, last, beats[{t,text,end}], st open|quiet|done, end, endD, sev}}. lnOnStory runs inside story(): a moment joins any open story with 2 of its people, or 1 when the moment's kind is one the type listens to. Love opens on "seeing each other / engaged / married / moved in", ends on "broke up / divorcing". linesDay (daily, after the council) opens and closes from state: S.cases, grudgeOf ≤ feudAt, business fail days, sick counts, council proposal/ultimatum, habit + low health, low morale, pregnancy. Quiet after the type's quiet days; pruned 56 days after ending; at most 220.
- brewList() is worked out fresh (not saved). brewAlerts(): new keys (S.brewSeen) for followed people or score ≥ alertScore go to the log as 🔮 lines and a 'brew' event (toast for followed people). p.fol = followed (local, not sent with transfers).
- No random numbers anywhere in it: on or off, the same seed plays out the same. Switch: storylines. Data: data/storylines.json.
## Twenty traits (v0.207)
- data/traits.json lists all 20; the 12 with a `seed` are the Humanaquarium ones. trv(p,k): the stored value, or for a missing newer trait, a value from the person's id and name (two hashes averaged, 5–95) plus seed weights × (existing trait − 50); cached per game, never stored, never the dice. Children store all 20 (parents' average ± hash noise).
- tx(p,k) is what behaviour reads: trv when the moreTraits switch is on, flat 50 when off (so off = the old game exactly). Hooks: interaction weights (joke humor, argue temper−patience, insult temper, help loyal, gossip honest, deep curious, flirt loyal/standards), joke falls flat on humor < 25, jealousy reads jealous, loyal ≥ 70 never starts an affair, optimism ±(v−50)/8 morale, crime pressure (50−honest)/6 + (risk−50)/10 and temper for the temper crime, moneySense 30% frugal, XP × 1+(curious−50)/250, traitsDay neat vs messy housemates.
## Borrow, lend, gift, bully, fight (v0.208)
- Five INTER entries with weight 0 unless the moreInteractions switch is on (so off, the dice roll exactly as before). Effects in ixAfter(); deck beats are give/take (gift, lend, borrow), shove/cower (bully), fight. rel(b,a).lent = item b lent to a (with lentDay); rel(a,b).loan = credits a lent b. ixDay2(): returns and repayments use a hash of who and the day (chance × honest/50), never the dice; unreturned after nagAfterDays nags the lender. Fist fights: both lose 5–15 health, a crowd cheers, security on patrol may open an assault case.
## Revenge (v0.209, from Humanaquarium v0.17)
- p.wr = [{by, t, d, sev, c (case id), g (generation)}], newest first, at most 6. remember2() is called for crime victims (after the detect roll, with the case id if caught), affairs found out (both), fistfights, bullying, an item unreturned for twice the nag time, and the target of any payback (g+1).
- revengeWant = sev×9 + (temper−50)×0.6 + (50−kindness)×0.5 + (impulse−50)×0.2 − g×14, +28 if the case cleared them, −22 if sentenced, −20 if 65+, +6 if they hate them. revengeDay(): wrongs fade after 12 + 6×sev days (twice as long if cleared); kind people let one go; above 22 a daily chance (0.004·e^(want/22), cap 0.09) to plan. h.revPlan {type prank|rumor|sabotage|beatdown, target, day, why}; carried out on the day if both are aboard and free. Sabotage/beatings can be caught (a case). Uses the dice only when the revenge switch is on.
