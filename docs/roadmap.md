# SPACED: Manifest — roadmap

What's still to do, and only that. Built work is in `build_log.md`, decisions and reasons in `decisions.md`, how systems work in `design.md`.
Older scope notes for many of these items are in `archive/roadmap_to_v0.290.md`; look there before scoping one.

How to keep it short: when something is built, **delete it here** (the build log has it). When something is scoped or held, add one line.

Updated: Dec 27, 2026 (v0.314).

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

## Playing together and the garage (Mat's notes, Dec 27 14:03; scoped, HOLDING, not greenlit)
1. **Match timing.** Matches already check in every 3 seconds after the last one finishes (`battlePollSeconds`), whatever the setting says. Found by reading the code, not yet timed on the real Sheet:
   - The host works out the round and starts its replay at once, but only publishes it at its next timed check-in. Fix: publish the moment it's resolved.
   - A poke while a check-in is running (`FST.again`) is lost during a match, because `fleetWatch` runs from `tick()`, which stops while `UI.inBattle`. Fix: check in again straight away.
   - Fix: the host stamps a shared start time (the hub's own clock, `r.now`) on the round, and both screens count down to it.
   - Then a light check-in for matches: the hub's `grp` call (made for walkable rooms) reads far less than a full `sync`. Check its size limit and that it doesn't list a match as an open room. Aim for no `Code.gs` change.
   - Time each step on the real Sheet first and show it in a small readout, so tuning is on numbers.
   - Not doing: running the fight inside the Sheet. The waiting is in the check-ins, not the maths.
2. **Undo small moves before Go**, Hull Running and Pit: tap a chosen one to take it back, plus Start over. Nothing is spent until Go. Both engines already have `snapshot`/`restore`. "Change my plan" after sending should allow it too.
3. **Hull Running small moves: say why.** Every runner gets 3 each stretch, unused ones don't carry over. They grey out for a real reason (low power, already cool, glide full, nothing carried) that only shows on hover. Show the reason on the button as the Pit does, and "Nothing useful left" when all are blocked.
4. **The garage** (mockup approved as it is by Mat Dec 27 14:34, copy in `archive/mockups/garage_mockup.html`; runner builder first, in the prototype; Pit robots on the same screen after): live 3D runner that never leaves the view, a rail of steps you can jump between, part cards instead of dropdowns, stat bars that show the change before you commit, presets as the first step, test drive. Until then nothing may scroll back to the top on a pick.

### Proposed pushes for the above (GO, Dec 27 15:33)
- **v0.315 Matches and minor moves:** items 1 to 3 above, plus the four phone and wording fixes under Small annoyances.
- **v0.316 The runner garage** (prototype): the approved mockup; four new presets; Skimmer, Crawler, Grinder and Bounder touched up (third color, markings, more pieces, same shapes; Mat, Dec 27); saved runners kept. **STOP: Mat and his partner test.**
- **v0.317 The Pit locker room** (prototype only; the Robotics Bay keeps its own builder): mockup in `archive/mockups/pit/`. The sharper robot drawing is shared, so AutoMachs look better everywhere, the bay included. Eight presets, Spar, arena and fight choices, saved designs kept.
- **v0.318** is now the first graphics push below (shared light kit, tried on the Pit and the race).

## The whole game to the mockups' look (Mat, Dec 27 14:52: he wants it; scoping, HOLDING, not greenlit)
Measured Dec 27, nothing changed in the game: light alone on the real Bridge helps only a little, because the people and furniture are too simple. Work per frame: showcase ship's deck view 322 draws / 13k triangles; Bridge 136 / 5k; Pit mockup 473 / 73k (ran fine on Mat's iPhone, single screen, short session). A big, busy save still needs measuring.
Good news: people, robots, animals, ships and hulls are each drawn in one shared place (`js/view3d.js`), and it's all code, so no downloads. Biggest piles: deck room furniture (75 room types) and people (clothes, body changes, alien bodies all hang on the figure).
Proposed order after v0.317, each its own push or two:
1. Shared light and materials kit (one new file every 3D screen uses) with the graphics setting; Pit and race on it. **STOP**
2. People: one art sample for Mat first, then figures, clothes, body changes, alien bodies, portraits. **STOP**
3. Walkable rooms: Bridge first, then the rest and the game tables. **STOP**
4. Deck view: the light, then furniture in two or three groups.
5. Our ship's outside, craft, other ships, ship battles.
6. Star map, planets, villages and colonies. 7. Animals and monsters. 8. Films, intro, reel. 9. Menus and panels to match.
Risks: heat and battery in long phone sessions; several 3D views at once (live view plus main view); people unreadable when tiny on the deck; favorites looking different; dark scenes hurting readability; new 3D features built mid-way in the old style. Rules: a speed budget checked in every push, a restore point, Light and Off settings, one style page every model follows.
**Mockups made Dec 27, waiting on Mat's approval** (copies in `archive/mockups/look/`): `crew.html` (13 crew today and new, on a finished Bridge) and `deck.html` (all four show ship decks, today and new). Approving them also approves losing the ink outlines.
Learned: the new figure keeps the game's joints, so every pose and animation works unchanged; folding a deck's furniture into a few meshes means fewer separate draws than today, but about five times the triangles (441k against 91k with 83 crew), so it needs testing on a real phone.
**Graphics setting (Mat asked for a switch back to low detail; Claude's proposal):** one set of new models with Full and Light (Light: no shadows or reflections, simpler crew); the old drawings stay behind a temporary "Classic" choice while the work is under way, then get removed so nothing has to be drawn twice. Flat 2D stays.
**Order (Mat's go, 15:33):** shared light kit (STOP), people and the character creator (STOP), aliens and mutations (STOP), deck view, walkable rooms, then the rest.
**The people push includes** (Mat, 15:29):
- Faces: eyes, lids, brows and mouth that follow mood and what's happening (happy, sad, angry, scared, sick, tired, in pain, laughing, talking, asleep), blinking, looking at who they're talking to. Nothing like it exists today. On the deck, a simpler version when zoomed in. Never the only sign of a mood: words stay on the card.
- Walks: keep `gaitOf` (kids bounce, elders stoop, hurt limp, sick and sad droop, happy swing) and make them bigger.
- Bodies: today four builds and heights 0.92 to 1.08. Add sliders: height, weight, muscle, shoulders, hips, head size; saved characters keep their look and get gentle variety. Clothes shaped from the body so everything fits.
- Character creator rebuilt on the new figure, with the portrait icon made from the same 3D figure so they always match.
**Aliens (agreed 15:33):** full-blooded Thallin, Cindrak and Lumari keep their own shapes (tall rooted plant, four-legged shelled bug, six-tentacled octopus), redrawn, with joints of their own so they can walk, work, sit and show feelings. Today they are the simple animal drawing, with no poses at all. Spliced with a human: human frame with their parts, as now. Two alien parents: their own shape, or Upright, as decided for v0.314. Poignant stay human-shaped. The mockup's Cindrak was the human-frame version.
**Menus:** mock up at their own stop, once the 3D they sit around is settled.

## The overnight run (Mat's idea, Dec 27 14:12; to scope with him, not greenlit)
For a night when Mat can't test or scope: many small versions in a row, each tested. Two bodies of work:
1. **Training films catalog**, real tutorials beside the joke films: running the ship, crew, colonies, stations, supplies, flying, money, labs. Replaces the narrower "Training films" item above. Tone (Mat, Dec 27): straightforward, a little goofy so they aren't a trudge. Needs from Mat first: the topic list and one approved sample film. Each film links to its Handbook page and a Take me there button.
2. **CAM's chat, better answers.** On 30 everyday questions (Dec 27, no save loaded), CAM's first answer was clearly wrong on 6: what a ward is, promoting someone, getting metals, changing an outfit, stopping someone drinking, why a crew member left. Plan: a test list of a few hundred real questions that must land; other words for the same thing and typo tolerance; answers for everything built since v0.281; "why" answers that read the save (why a colony is hungry, why a craft can't launch); follow-ups ("how do I fix that?"); "did you mean" instead of a wrong guess; a list of questions CAM missed that Mat can copy out. No outside AI in the first pass.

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
