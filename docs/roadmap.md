# SPACED: Manifest — roadmap

What's still to do, and only that. Built work is in `build_log.md`, decisions and reasons in `decisions.md`, how systems work in `design.md`.
Older scope notes for many of these items are in `archive/roadmap_to_v0.290.md`; look there before scoping one.

How to keep it short: when something is built, **delete it here** (the build log has it). When something is scoped or held, add one line.

Updated: Dec 26, 2026 (v0.299).

## Next
1. Mat tests the Dec 26 run (v0.296 to v0.299: Pit fixes and Take off, two arenas, the runner builder, fleet multiplayer). Then a tuning pass on his notes, and scoping circuits together: a season across both games, how it fits the real game, and progression.
2. File splitting: the first seven are out (v0.291). From here, split a screen only when we're about to work on it. Good next ones: settings, photos and saved games; staffing and room cards; voice notes and fleet music. Leave colonies, stations and seed ships, and `js/sim.js` (stations and seed ships run their own copy of it).
3. Mat's test notes on v0.282–v0.290.

## Small annoyances (fix as we go)
- **BUG, do first (found Dec 26, confirmed in a test run):** every successful cross makes its own herd of 1. A herd only breeds with 2 or more, and two herds of the same line can't be crossed ("they already breed together in the pens"), so two fertile horse × cattle never breed. A newborn of an existing line should join that herd (keep its youngster stage, and blend its genome). Also: a later sterile cross overwrites the line's gene vault record, so a fertile line can read as sterile there. Repair existing saves on load.
- Gestation tank (Mat, Dec 26): it's buried at the bottom of Crew → Animals. Link to it from the cloning lab's room card and each person's page, next to Grow a clone.
- Lab jobs (Mat, Dec 26): a cross at 100% next to a Stop button looks like it's waiting on you. Show "Ready: results at midnight" and the chance of it taking, and rename the button "Cancel this cross" (its own wording for a child and for fertility work).
- **BUG (found Dec 26 by reading the code, for the kids push):** leaving for good (`leaveDay`) has no age check, so a very unhappy child (morale under 30) could leave the ship alone, with no OK asked since children are civilians. Under-18s should only leave with a parent or guardian.
- Civilians leave for good without asking (v0.247), with only a log line. Confirmed in a test run Dec 26: a rescued person who "joined the crew" left at Landfall with no request. Mat and his partner never noticed. See "Who lives aboard" below.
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
- **Splicing people across species (agreed in scoping Dec 16, never built; Mat raised it Dec 26):** the gestation tank (v0.183) only takes humans. The Dec 16 plan was DNA on file, human or alien. Suggested steps, not greenlit: (1) let the Poignant in, they can already have children with humans naturally; (2) two of the same alien people; (3) human × alien and alien × alien, with a blended body, diet, air and home. Step 3 needs scoping with Mat (looks, names, fertility). Leading idea (Dec 26): plan each body part from one parent or leave it to chance, with odds; not final. Kids already inherit stats, personality, interests and born exposure from both parents. Spliced kids with no parent aboard: wards of the ship, with guardians (idea).
- **Wards of the ship (Mat likes it, Dec 26; scoping):** kids with no living parent get a room of their own (a dormitory; working name the Wardroom), crèche staff and guardians who shape their personality, and proper use of the schoolroom and teachers. They grow up and join the crew, or leave, like anyone. Today: kids 6-17 sit in class 8:00-14:00 if there's a schoolroom, but only learn if someone has the Teaching class duty; nobody raises a child with no parents.
- **Breeds, herds and the vault (found Dec 26, for push 1):** the registry card shows the plain breed, never the mutated herd, and its count covers every herd of the breed. Clones join whichever herd of the breed comes first in the list and take on its mutations, whatever you picked. Proposed Dec 26, awaiting Mat: herds are the animals, breeds are official designs. Herds can be named, split, combined and mutated freely. "Make this a breed" button on any crossed or mutated herd, plus a one-time offer when babies are born with the mutations; never automatic. The existing three-generation registry stays as the second step. New crosses arrive as herds. A herd that changes after becoming a breed reads "changed since": update the breed (until registered) or make a new one. Vault: one permanent entry per breed; one self-updating sample per living herd; last sample of the 10 most recent lost herds, with Keep. Clones join the herd they were copied from, or start one.
- **Who lives aboard (Mat raised it Dec 26; proposed, awaiting him):** today rescued people and parolees "join the crew" but are really civilians sharing the fleet's quarters; anyone sent home vanishes on the spot. Proposal: four groups with one rule each. Fleet (sworn in, ask to leave), Residents (today's civilians, give notice), Passengers (new: on their way somewhere, beds until a stop or shuttle), Visitors (day guests, shop staff, hired teams; as now). Everyone needs a real way off: a stop, a shuttle line or our craft. A Residences room (homes for residents, spare beds for passengers); without it they use quarters as now. Rescue choices reworded. Would go before the kids push, making five.
  - Found Dec 26: visitors already carry stats, skills, traits, interests, needs and relationships (`setGuests`); only their card (`openVisitor`) is bare. Fleet-only posts are 12 of 80 duties. DNA is taken from everyone in `S.order`; no visitors, not even tenants' staff who live aboard.
  - Proposed, awaiting Mat: a group switch on top of Crew → People (default: who lives here; Everyone aboard is a choice) sharing the finder, sorts and cards; the Service tab folded in under Fleet (nine sub-tabs become eight). "Offer them a place" on passengers and visitors: takes the captain's time and a free bunk, one ask each, most say no; tenant staff cost standing with the company (as `joinFromTenant`); friends' crew go through transfers and get friendly actions only. Work orders are for fleet and residents; guests get talk, gift, praise, warn, confine, ban; harsh treatment hurts standing with their people. DNA: automatic for anyone living aboard or staying overnight (adds tenants' staff, teams, passengers); day visitors only if asked.
- **Homes, rent and fees (Mat, Dec 26; proposed, awaiting him).** Today: `beds()` is one total and `homeRoom` picks a quarters by id, so nobody has a real home; arrivals are refused when beds run out; nothing happens to mood; tenants' staff eat but have no beds and disappear from the decks from 22:00 to 8:00 (`visitHours`); public landing fee is a fixed 3 (`leases.rules.visitorFee`); only stations set docking fees, by council vote, and only friends' ships pay. Proposal: Quarters (fleet, free), Residences (residents pay rent, companies pay for their staff), Guest cabins (passengers, overnight guests), with Contractor quarters, Habitats and the Wardroom alongside. One rate per kind of home, not per person. No home: spare crew bunks if the captain allows it, otherwise sleeping rough (tired, unhappy, more likely to give notice; never deadly; friends may take them in). Everyone already aboard keeps their bunk without penalty. A Rates card in Crew → Credits: rent, landing fee, docking fee; higher prices mean fewer people. Later: renting out hangar berths, neighbours affecting a home.
- **GREENLIT Dec 26, 6:40 pm (Mat: "proceed and keep the pipeline full"), all six, no stop in between:** 1 fixes (plus under-18s can't leave alone), 2 herds and breeds, 3 splicing any species, 4 who lives aboard, 5 homes and rates, 6 kids (Wardroom, guardians, school). Stop only for a question or a problem. Replaces the three-push list below.
- **Planned pushes for this run (not greenlit):** 1) herd fix with save repair, herd names, vault pictures, lab wording, tank shortcuts; 2) wards, guardians, dormitory, school; 3) splicing across species. Breeding speed itself is fine (two horses reach about five in 100 days, two chickens fill two bays): only the split herds are broken.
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
