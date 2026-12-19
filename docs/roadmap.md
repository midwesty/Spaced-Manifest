# SPACED: Manifest — roadmap

Mat's checklist of what's next. Built work is logged in `build_log.md`; testing steps are in `test_checklist.md`; decisions are in `design.md`.
Updated: Dec 17, 2026 (after v0.205.0; next series scoped).

## Ready to build (scoped or greenlit)

### Up next
- [x] v0.166: picker column sorting fixed (skills and roles), everyone listed in Answer the call / Plan a rescue, Fill the team there.
- [x] v0.167 the inbox: a tab per vessel, Under way, the badge counts only what still needs you; new vessels pause while away.
- [x] v0.168 headquarters ships: give or build, three layouts, grows like the Gale, ship-class prizes, Send to…, Start a front or company with it.
- [x] v0.169: ⭐ Special build filter; front rooms (safe house, fence, strongroom) and company rooms (warehouse, sales office, strongroom); crew from transfers, willing prisoners and cartel hires.
- [x] v0.170: reach like faction influence, dirty money and laundering, caught members, cutting loose with the ship.
- [ ] **Agreed Dec 16 (Mat green-lit, pushing in between):** the unified building pilot (ground headquarters with the ship tools in the colony look; moving colonies over waits for Mat's OK) → F2 → F3. Stop before any hub script change. Wide-screen layouts for every new screen.
- [x] The genetics, exposure and splicing pass (v0.174–v0.184; tune after Mat plays) (brief from Mat's other chat, Dec 16; decisions below). About 10 pushes:
  1. [x] v0.174 Genome model (lineage, a few dominant/recessive looks, born + exposed tiers per type) per herd line, individuals for lab stock, pets, named animals, monsters and every person; migrate herds, breeds and crew (children born aboard get born tiers from their parents' records).
  2. [x] v0.175 Stacking exposure (all 10 types, tier 3 cap), class response tables (10 classes × 10 types, family overrides), an upside and a downside per tier for animals and people, the stability meter (exposed tier 1 strain, born tier 0.5; Stable < 4, Strained 4–7, Volatile 8+). Distinct colour + shape + name per exposure type (done in v0.174). Family overrides are in the data, empty until we want them.
  3. [x] v0.176 Animals tab rebuild (wide-screen, cross-linked, genome cards, family trees, lab bench). The old screen stays one tap away (Old layout) until Mat has tried the new one.
  4. [x] v0.177 Timed lab stages (embryo check ~2 days, gestation 5–20 by size, juvenile 10–30 with cheaper, gentler exposure), lab slots (2, Mk III 3). Pens keep growing on their own.
  5. [x] (done in v0.174) Inheritance (both parents: lower born tier, 50% +1 if either at 3; one parent: 50% to carry at one lower), crew babies included.
  6. [x] v0.178 Fertility: breeding always fertile; crossbreeding and splicing start sterile with a chance to be fertile (20% at the embryo check, raised by backcrossing and gene-lab work); clones as fertile as the original (sterile hybrids keep the copying-error chance).
  7. [x] v0.179 Naming (rename until registered), registry (3 true-breeding generations), Codex following the ark through portals.
  8. [x] v0.180 looks, blends and 10 combos; v0.181 Volatile quirks, monsters, breakouts. Looks: rich, data-driven combinations (per class, per type, per tier, blended looks for any two types at tier 2+, ~10 signature combos to start, more later), Volatile quirks, monsters, breakouts (switch).
  9. [x] v0.182 animals, v0.183 people (gestation tank). Splicing: animals, then people (relatedness block to great-grandparents, clones count as one person, gestation tank as a cloning-lab upgrade).
  10. [x] v0.184 Proven protocols, crew reactions, selling registered breeds through the company (warehouse), balance pass.
  - The long game Mat wants: max one type over generations (born tiers strain half as much), then add a second type to that line, cross it with others; hybrids can be sold and shared at any point while lines keep improving. One animal pushed through many types in its own lifetime goes Volatile.
- [ ] Later (needs fleet check-ins, ask Mat first): share registered breeds with other players' Codex.
- [x] **The 3D pass (agreed with Mat, Dec 16; built v0.185–v0.195).** Same toy-diorama style, brought to life. One push each:
  1. [x] v0.185 Animals screen wide-screen (three columns) + species names in the Family bar.
  2. [x] v0.186 Jointed people (hips, knees, elbows, neck, a holding hand); walk styles by age, mood and injury; Detail setting with the old figures as a fallback.
  3. [x] v0.187 Poses + held props (clipboard, mop, wrench, hammer, tablet, tray, crate, medkit, rifle, mug); furniture use spots; each activity mapped to a spot, pose and prop.
  4. [x] v0.188 Outfits: department-coloured jumpsuits; job looks (tactical for security, lab coats/scrubs for science and medical, coveralls for repair and services, street clothes for teachers and similar, chef etc.); own clothes off duty; sleepwear; space suits and helmets for hull work, EVA, away missions, vacuum. Kids under 18 keep their everyday outfit at all times (no changing scenes). Adults bathing or examined get a Sims-style pixel blur (the figures have no anatomy).
  5. [x] v0.189 Mutations on each body part of the new figures, with their own movement.
  6. [x] v0.190 Room and fixture effects: working (bubbles, steam, smoke, dust, neat blue arcs, fans, screens, spinning machinery), attached to the fixtures that make them; a universal trouble look (grey, cracks, pulsing ⚠, erratic orange sparks; dark when unpowered; hazard stripes when sealed), always with text in the lists.
  7. [x] v0.191 Room sound (event sounds in rooms come with v0.192): each room and fixture has its own ambient sound that grows louder as the camera gets closer and fades as you zoom out; music softens a little up close; event sounds (celebrations, alarms, fights) placed in the room they happen in. Only the nearest few play, to spare phones. Every sound is an entry in data/audio.json (built-in sound until Mat drops in a file); its own volume slider in Settings; optional sound captions for deaf and hard-of-hearing players.
  8. [x] v0.192 Social moments: talking with gestures, hugs, arguments, fights, celebrations (jumps, spins, arm pumps), fidgets, alarms (run to stations, red light), pets following owners.
  9. [x] v0.193 Corner mini view (Inside / Outside / Space) with Follow (angled over-the-head), Ride along with a First person toggle, TV mode and favourites.
  10. [x] v0.194 A live close-up of the room at the top of the room card.
  11. [x] v0.195 Character editor revamp: 3D turntable plus the icon, many more choices (height, build, faces, ~20 hair styles, facial hair, more skin tones, outfits, accessories, mutation preview); an Edit appearance button on every person's card, free for anyone.
- [ ] Later: a barber shop the player builds that Edit appearance asks for (ties in with the barbershops NPCs build).
- [x] **The Dec 17 series (agreed with Mat, green-lit Dec 17; built v0.196–v0.205).** One push each, in this order:
  1. [x] v0.196 Station room check fixed: it measured the raw save, not the packed one storage uses, so new residents were wrongly held back. The ship side now says when a station takes them in.
  2. [x] v0.197 Records, v0.198 death and memory. Records (Log → Records): game-long graphs, generations timeline, hall of records, chronicle, life stories, GTA-style player stats (searchable, filterable). Death and memory: grief by closeness, funerals, memorial visits, anniversaries, namesakes, heirlooms, last words, children's memories.
  3. [x] v0.199 Settings bundle: key rebinding, colour-blind palettes, UI scale (75–150%), photo mode, named save slots, optional Ironman. Language support later.
  4. [x] v0.200 Sickness: spread by contact (quarters, coworkers, halls, transfers, docking, visitors, traders), seven illnesses, stages, 🤒 icon + look, med bay, quarantine, mask rule, vaccines, contact tracing; deaths only for the at-risk and mostly untreated, flagged in advance; Off / Mild (default) / Normal / Harsh.
  5. [x] v0.201 (hub v5; Mat pastes, runs setup, redeploys) Fleet sheet update (tell Mat first; he pastes and redeploys): Drive saves per ship, save slots, version rollback, station oversize spill to Drive, photo albums (personal, fleet, send to a fleetmate). The script makes its own Drive folder. Saves never hold the fleet link or password.
  6. [x] v0.202 Fleet records board + challenges anyone can start (board posts, auto-checked, ribbons).
  7. [x] v0.203 Exchanges and pen pals (🎓 Exchange on the person card; any age; host needs a classroom or training room; terms; training boost). Prisoners become full people with cards; Transfer prisoner (receiver needs a free cell). Every arrival shows cards before accepting; stations accept/decline too, with a "take anyone automatically" switch.
  8. [x] v0.204 Watch a friend in the live view, launch/return docking cut-ins, incoming calls playing inside the live view tile (setting to turn off).
  9. [x] v0.205 Work priorities: work-waiting state per duty, a backup duty per person, Crew → Staffing board replacing the department chart (wide-screen: filters left, board centre, duty panel right; list mode on phones).
- [ ] **Next series (scoped Dec 17; Mat's go given; building):**
  1. Humanaquarium check (done Dec 17). Mat picked items 1–5: Storylines and Brewing (v0.206 built), more traits (v0.207 built), borrow/lend/gift/bully/fight (v0.208 built), revenge plans (v0.209 built), and the full habits system (dependence, cravings, withdrawal, quitting, gambling; v0.210 built). CLAUDE.md wording for side-game timing, with Mat's OK.
  2. (v0.211 built) Voice messages (walkie-talkie) and fleet sheet version 6 groundwork: sent/delivered/heard ticks, saved or auto-cleared, transcripts, CAM reads texts aloud. Songs uploaded to Drive go in the same sheet update (jukebox "Add a song", playlists).
  3. The Game Room (part 1, the walkable room, built in v0.212; part 2, jukebox and TV, v0.213; part 3, Blackjack and Hold'em, v0.214; part 4, fleetmates in your bar, v0.215; part 5, fleet card tables, v0.216; part 6, 3D pool, v0.217; part 7, fleet pool, v0.218; part 8, Hot Dose, v0.219; part 9, fleet Hot Dose, v0.220; part 10, roulette, v0.221; part 11, Pitch, v0.222; part 12, slot machines, v0.223; part 13, tournaments, v0.224; step 4: live proximity voice with captions, v0.225; room-first, its own full-screen scene like battles): venues from existing bars, game-room businesses and arcade leases; every venue stocked by default (pool, card table, jukebox, arcade and slots, TV); shared HUD (mockup on the canvas "Game Room HUD mockup"); emotes standing and sitting (including vape); bar with drinks and snacks; real viewport; regulars and stories; tables: Blackjack, Hold'em, then fleet presence and multiplayer tables, dealer and house edge; pool (8-ball, cutthroat, Blitzards, Space Pool with fuses in shots; new physics, three shot styles); Hot Dose; Roulette and Pitch; jukebox ported from Spaced with shared queue; TV with YouTube on the wall, sync, votes, personal controls; Poojectile cabinet with assists; Spaced slots (no fast flashing, rebalanced payouts); tournaments, side bets, venue reputation.
  4. Live voice in the Game Room (proximity), then captions and fleet calls.
  5. Stop and scope Humanaquarium items 6 and 7 with Mat: **enlisted or civilian** status (first generation signed on; born aboard are civilians until they sign up; visitors, colonists and anyone can join the fleet; civilians work crew businesses and third-party vendors, and which fleet jobs they can take is open; enlisted need the captain's OK to leave; privileges and respect follow fleet service), signing up as a coming-of-age moment, being relieved of duty, requests to the captain (leave, honeymoons, visiting family, staying somewhere for good; answer each or set a standing policy), captain-ordered shore leave, denials building grudges and low-loyalty people slipping off; pets brought over from Humanaquarium (personalities, bonding, lost pets in vents or at stations, bites) and who minds them on leave; wedding guests, birthdays, online life, big names.
- [ ] **Game Room polish (Mat's test notes, Dec 17 evening; scoped, waiting for Mat's go):**
  - **Jukebox fixes (v0.234 built: ➕ Add a song on the jukebox, windows open above the room, 13 MB uploads, vote to skip).** Still to do, Mat's call: 40 MB songs with a 1 GB fleet total (needs a fleet sheet update that uploads in pieces), and more house songs.
  - **Batch 1, fixes (v0.228 built):**
    - pool balls roll with their movement (no spinning in place)
    - the pool opponent list lets you pick anyone (one-opponent games swap the pick)
    - your 3 built-in songs go in now: the files are in the original SPACED repo, so I copy them over, nothing to drop in
    - ➕ Add a song inside the jukebox (the upload window was opening behind the room)
    - walking never gets stuck: all keys clear when a panel opens or the window loses focus; no right-click menu
    - voice notes garbled for exactly the first half: switch Chrome to its own recording format at normal quality, with a short warm-up
    - song uploads up to about 40 MB each, 1 GB for the whole fleet
    - the pool finish card (who won and how, stats, Play again / Rematch / Leave)
    - the media pill (TV and jukebox controls) in every top bar, including inside games
  - **Batch 2, controls (v0.229 built):** looking around, three ways:
    - Drag to look: hold a mouse button and drag, as now, without the stuck-walk bug or the right-click menu.
    - Mouse look (desktop): click the room once and the mouse turns you with no button held, like a PC game; Esc gives the mouse back.
    - Phones: a thumb stick on the left to walk, and drag on the right to look.
    - WASD stays as it is. Default: mouse look in the installed app, drag to look in a browser, thumb stick on phones; you can change it in Settings.
  - **Batch 3, pool (v0.230 built):**
    - A slimmer bottom bar (one row, extras in a ⚙ pop-out), and the camera fits the table above it.
    - Pool is played inside the Game Room scene, so the bar and people show around the table.
  - **Batch 4, cards and roulette (v0.231 built; a crew dealer at the table when one works there is still to come):**
    - Red Dead–style dealing: card by card, the dealer flips last, players think, chips slide.
    - Result banners, sounds and a visible dealer (crew staff, or a CAM drone).
    - A 3D roulette wheel on the table.
  - **Batch 5, slots (v0.232 built):** the Vegas LCD look back: glow, chasing lights, pulsing wins, a coin shower. Under 3 flashes a second; off with Reduce motion.
  - **Batch 6, the room (v0.233 built):**
    - something going by the window most of the time
    - sit on any couch or chair
    - cozy touches: wall lights, a neon sign, posters, the visible trophy wall, plants, a rug, string lights
- [ ] **Dec 18 roadmap (Mat's green light, in order):**
  - [x] 1. Quick fixes: live view tabs, voice notes + Mic test, four-colour cards, Game Room audio priority (v0.235)
  - [x] 2. Joining: a Walk in pop-up when a fleetmate opens their bar; Invite in your bar's 👥 list (v0.236)
  - [x] 3a. Anyone can start any table game; the Active games list (bottom left) with Join / Watch (v0.237)
  - [x] 3b. The bar owner's crew sit in guest-started games (their bets and wins go back to the owner's ship, never below zero, one table at a time); CAM drones only fill when there aren't enough crew (v0.238)
  - [x] 3c. Roulette and Pitch with fleetmates (v0.239)
  - [x] 4. Hot Dose presentation (v0.240): in the room; each move a short scene; camera (big moments only by default, switch in Settings, never fights your free look); pop-up results, distinct sounds, strain vials; travelling tools; tool tooltips; mutation close-ups, the Volatile show, round breaks, a podium; player cards; the log as a drawer
  - [x] 5. Cards and roulette presentation (v0.241): same camera and rhythm, name banners, chips and pots that slide, your hand read out, a talking dealer, turn chimes, a crew dealer when one works there
  - [x] 6. Opening logos (the BOPware sphere only, no fake boot; the Better Off Published record crash with GAMES) and the main menu (v0.242)
  - [ ] Mat: write the menu tagline and the credits (data/opening.json, flagged as placeholders)
  - [ ] **Dec 18 (2), Mat's green light: AutoMachs, Companions, the Scrap Pit and Hull Running (full scope in docs/design.md):**
    - [x] 1. Undersides (v0.243)
    - [x] 2. Fleet sheet version 7: songs up to 40 MB, invite wording, two more house songs (v0.244; Mat pastes the script)
    - [x] 3. Fleet service and civilians (v0.245)
    - [x] 5. Shore leave anywhere, call-back pop-up, rare desertion (v0.246)
    - [x] 4. Requests to the captain with standing rules; civilians just go (v0.247)
    - [x] 6. Pet life from Humanaquarium: lost pets, bites, thieves, sitters, training, checkups, shelters (v0.248)
    - [x] 7. Life events: wedding drama, big birthdays and coming of age, big names, Gale Net (v0.249) → **check in with Mat**
    - [x] 8. Robotics bay and the AutoMach builder (v0.250)
    - [x] 9. AutoMachs at work: charge, wear, power, powering down, built-for-the-job speed (v0.251)
    - [x] 10. Robots in the world: markets and yards, selling, freeing, free AutoMachs, dormant salvage, faction stances (v0.252)
    - [x] 11. DNA/Mind Vault: Minds tab, backups at the AI core, standing rule (v0.253)
    - [x] 12. Sentience arc (five asks; grant, deny, wipe, free) and everyone's view on AutoMachs (v0.254)
    - [x] 13. Mind upload: living people into empty AutoMach bodies, moving bodies, restoring the dead and destroyed from backups (v0.255)
    - [x] 14. Companions: chimera builder, auras, who it goes with and how it rides (v0.256) → **check in with Mat**
    - [x] 15. Scrap Pit: the door and neon sign, the dome, endless Gauntlet, duels, bets, rank and trophies (v0.257)
    - [x] 16. Scrap Pit with fleetmates: co-op lobbies (2v2, 3v3 vs AI) (v0.258) → **check in with Mat**
    - [ ] Later for the Pit: PvP between fleetmates, betting on fleetmates' fights, ground/air berths in the dome
- [ ] **Dec 18 (3), Mat's test notes and green light (in order; stop when it makes sense):**
  - [x] **A. Fixes (v0.260):** dealer/table-row red cards blank in the 2D panel · AutoMach person cards show the robot (picture, frame, parts, charge, wear, awareness; no human-only options; robot icon everywhere) · the "What happened" log keeps open/closed as you left it, newest on top (every game) · Hot Dose a notch slower (speed setting) · Hull Running card shows time and risk for the chosen throttle · logo: words in front of the record, one entry · voice notes: higher quality, no clean-up filter · mini view: ship dropdown beside the buttons, less dead space · the Pit's panel says fight words, not Hull/Shields · **Friends in port** inbox tab (arrivals with friends, family or rivals aboard; ✕ and Clear all; Hail / Invite / Go; done once acted on; one line per visitor; setting: close only (default) / anyone known / off)
  - [x] **B. Small features (v0.261):** transfer people and captain's orders from any helm you control (stations, seed ships, colonies) · AutoMachs for sale open their full card · TV: saved and recent YouTube links, and a camera channel showing any ship inside/outside/space · Hot Dose real bodies stay seated and mutate with their toy · free AutoMachs can be refitted if your standing with them is good
  - [x] **C. Hull Running prototype 2 (v0.262; multiplayer with fleetmates after Mat tests it):** real positions on the track; every route drawn and highlighted; the leader picks first, routes have room for only so many (like battle berths); your own clock for minor moves (vent heat, prep a weapon, shift power, trim glide) while others plan; machine bars (heat, power, boost, jump/glide); weapons and pickups with their own animations (original names); build moves animated for real (spider legs grabbing, leaps, bombs, smoke); a living track using animated hull parts (steam, engine wash, sparks, lights); incidents you can see the cause of; better runner models; then multiplayer
  - [ ] Roadmap only: a YouTube link button on the mini view (after this set) · BOP TV on the Game Room TV (once cleared) · a drinking game (drunk walk and emotes, hangover if you lose) · start as a seed ship (skeleton crew, displaced captain making their way back)
    - [x] 17. Hull Running prototype: all four chassis, one track, AI racers, auto-plan (v0.259) → **stopped for Mat to test**
  - [x] 7. Bigger songs: fleet sheet version 7 (v0.244)
  - [x] 8. Item 6: fleet service and civilians (v0.245)
  - [ ] 9. Item 7: requests and leave (shore leave wherever docked, a call-them-back pop-up with partial boosts), pets, life events; deserting is in but rare, with a warning and the choice to hunt them down or let them go
- [ ] **Dec 19, Mat's notes while testing (scoping; hold):**
  - [x] Fixes (v0.263): Companions don't show up until the deck view happens to redraw (a new Companion, or a changed ride or owner, needs a redraw); they're also too small to spot on deck; and the Game Room doesn't draw Companions at all (draw them riding with whoever they follow, there and in the live view).
  - [x] Scrap Pit 2 (v0.264; fleet co-op Pit fights move onto it next): its own fight engine instead of the ship-battle clone. A real arena (floor, walls, stands with a crowd, ledges and perches up the walls in place of the floating berths); who can reach where depends on the legs (spiders and magboots climb, wings fly, hover floats, walkers jump, treads stay on the floor and use ramps); signature moves and animations by legs, arms and frame; venting and other actions animated. **Mat's decisions (Dec 19):** our signature major/minor moves, plus the ship battle's turn-based picking of spots; the arena is the dome above the floor only (nothing below ground); 1v1, 2v2 and free-for-alls; now and then a fight can do worse than wear (broken parts), depending on the bout, not every time; each fighter earns their own crowd hype, and a crowd that's into you throws things in (scrap, a heal, a weapon boost), so you play to the crowd.
  - [x] Fixes (v0.265): Credits and Comms onto the three-column wide layout like the Build revamp: no new information, just spread out what's there so nothing is buried in a long middle-column scroll. Comms: the fleet hub options and at-a-glance items move up into the right column; the Gale stays easy to see. Credits: add anything that's genuinely missing.
  - [x] New-game intro in real 3D (v0.266; Mat, Dec 19; brand logos stay): you wake in 3D, your pod opens, a CAM drone greets you and plays a fleet-issued orientation reel ("Welcome back to service, Captain...", on-screen text, no voice): a fully built showcase ship, exterior establishing shots, first-person walks down corridors past crew and robots, the Game Room, crops being picked, odd animals being tended, battle and explosion clips, slow cinematic pans and zooms. The reel ends and you're on your own bare ship for CAM's walkthrough. Claude directs it (establishing shots, pacing); Mat may supply a save for the showcase ship.
  - [ ] When we get there, going public: the first hour (a guided first week where each day unlocks something big; a showcase start on a lived-in ship around day 200); an ownership check (add a licence file saying all rights reserved, check borrowed names and assets; the repo is public now, and private plus GitHub Pages needs a paid plan, or host on itch.io); then a private playtest with fleet friends, a free early-access itch.io page, a Discord for feedback, regular YouTube devlogs and short clips, Patreon once people follow, Kickstarter or a Steam page later (fits BOPware Deck).
  - [ ] Roadmap: fleet cloud saves, like Steam Cloud: put in your fleet login on any device and pick up your own ship where you left off; needs a way to tell players apart (a per-ship recovery code or similar), a newer-copy-on-another-device check, and the sheet could handle exports and imports. Undecided; keep thinking. Today: export and import the save file.
  - [ ] Ideas to keep: a Going offline button (hand back a station helm cleanly, show what's waiting to send), an offline badge, maybe a long helm lease so a station can wait for you.
- [ ] **Dec 19 (2), Mat's test notes (scoping; hold):**
  - [x] Fixes (v0.267): (1) finishing a Hull Running race should put you back in the Game Room, not on your ship; (2) CAM tips opened during a race or Pit fight show up behind that screen (the tip card sits under it) and wait until you leave; (3) when every route is full you're locked out of Go (Plan it for me still works): let you crowd onto a route with extra bump risk instead; (4) inbox: at a station or seed ship's helm, that vessel's own decide-from-afar alerts drop out (they're only added for vessels you're not at), and other vessels' missions, distress calls and encounters are hidden while you're away from them; keep everything unified wherever you are.
  - [ ] Scrap Pit: an action camera that pops up with replays of big moments (crashes, big hits); a livelier camera in general.
  - [x] Hull Running prototype 3, the race (v0.268): real hulls (ours, the FSV Exemplar, Keel Loop and Topside Circuit), parts as hazards on visible cycles plus dice, breakable pieces and rubble (environment and player moves), ability routes (wall, over the top, leap, smash, hangar), modular runners (four presets of parts), race conditions with Random, two-slot crates with catch-up items.
  - [x] Hull Running prototype 3, the show (v0.269): scale on the real hull, machine runner models from parts, camera director and instant replays, free drag camera, big position and lap display, countdown, podium with the captains (real looks, Companions) and their scuffed runners, incident animations, race music placeholder. → **stopped for Mat to test**.
  - [ ] Hull Running later: trace your own track in exterior build mode, runner builder screen, fleet multiplayer races, full Track Mode.
- [ ] **Dec 19 (3), Mat's notes while testing v0.267–v0.269 (agreed, next batch):**
  - [ ] Prototypes: Scrap Pit and Hull Running in the Prototypes list (settings and main menu), like the 3D battle: any robot/runner, mode, course and conditions, in a throwaway sandbox, nothing touches the save.
  - [ ] Game Room media fixes: guests tuning in must never send a "put this on" request (it restarts the host's video for everyone); the host ignores a request for what's already playing; the host shares the current video and position (playlist index too), a joining player lands within ~5 s and then plays freely (no constant catch-up; correct only for a different video or a big drift); jukebox clock starts when the song actually starts, no re-sync in a song's last seconds, a host pause is a pause. The shared room's media stays in the room; saved and recent links carry over.
  - [ ] TV and jukebox outside the Game Room: the same media panel from the top HUD button; "send to wall" becomes "send to the mini view" (it sits in the mini view's spot, covering the mini map), or pop it out.
  - [ ] Battle limit: only fights started from the menu count; hailed raiders, interdictions, distress defence, fleet events and investigations never count and are never blocked (today they're blocked when out, and the exempt ones still use up a slot).
  - [ ] Relays: only the destination needs a relay point (from anywhere, deep space included); remove the 12 cap; a relay mount on a ship's hull (relay cost, visible dish and beacon) makes that ship a relay point wherever it is (Gale, seed ship, any ship you command), so craft always get home in a hop; flat 6-hour hops for now (tweak by distance or speed later); two-leg routing (hop to the relay nearest the destination, then fly the last stretch) for the Gale, craft and pods; NPC ships use relays too.
  - [ ] Mission time readouts: every send screen shows time there, time back, relay or not on each leg, and why (the craft's speed); rescue "send what's ready" prefers the fastest craft that arrives in time with a seat, not just the most seats.
- [ ] **Long-term (Mat, Dec 19): Fleet Ops: track and command ships that are out.** In Ship → Fleet (no new tab): each craft tile says where it is, what it's doing and when it's back; tapping opens a craft card (wide layout: crew, cargo and condition; a small map with its route and position; orders: recall, divert to a call, colony or flight, hold, meet up); an "Out now" list at the top; when answering a call, the picker lists every craft with its time from where it is now (busy ones can be diverted). An "Our ships" overlay on the star map opens the same cards. Everything also as readable lists.
  - [ ] (scope notes) Hull Running prototype 3 (presentation, being scoped): race on a real ship's hull (over the top, down the sides, along the underside, round the engines), bigger scale and more room, more routes per stretch (2 to 4, some only for certain runners: climb the pipes, fly over, tunnels), the route you're picking lit up on the track as you pick it, free drag camera that eases back to your view, a race-time camera director and instant replays, countdown and finish, upbeat race music, a big position and lap display, more and flashier items and crates (luckier ones when you're behind), more distinct runners and animations. Later: build and manage your own runner like an AutoMach.
- [ ] Mat, in the Builder: drop in the built-in jukebox songs (his originals, the WAVs from Spaced, kept at full quality for now). (Being covered by Game Room polish batch 1: copied from the SPACED repo.)
- [ ] Later (after the Game Room): venue building (co-owned venues at stations, decor, renaming; layout is already data), loans and loan sharks, the Pazaak-style game (seed: Spaced's Void Draw), per-player hand locking, voice notes on memorials and time capsules.
- [ ] Later (agreed Dec 17): megaprojects (a station project list funded from anywhere), beacons and time capsules, breed shows and markets, fleet events run by an owner, sharing designs (on hold), scenarios/goals/endings, small comforts (pause on events, log filters, follow-a-person notices). The Game Room (cards, then 3D pool) is its own project, scoped in another chat.
- [ ] Maybe later (Mat, Dec 17: wait until he's played with v0.195 and sees if he misses it): a fixtures pass. Real furniture where it's missing (beds and bunks, shower stalls, tubs, TV and couch, kitchenettes in quarters; tables and chairs in the mess and lounge; bridge and comms chairs; benches, theater seats, med bay beds, gym kit) with use spots (lie, sit, stand at, bathe), one person per spot, and in-use touches (TV glow, shower steam, blankets over sleepers). Likely means reworking many rooms' props; about two pushes.
- [ ] Maybe (Mat, Dec 17, on the fence): a live view setting for when it duplicates the main screen: step aside (now), switch to another view, or always show.
- [ ] After the genetics pass: the 3D pass: costumes, a character creator revamp, room scenes (tap a room to see what's happening in it). Starts with the live mini view (Mat, Dec 16):
  - A collapsible live view in the lower right (about 260 px, resizable; a small pill with an alert dot when collapsed). Tabs Inside · Outside · Space with one cycle button (decks; hull; system → cluster). Scroll-zoom on hover (setting: Ctrl + scroll), M opens/closes, , and . cycle. Click to open that view full screen.
  - Camera modes in the same box: Follow someone (the captain by default, or anyone you pick) overhead; Ride along (the over-the-shoulder chase camera); TV mode (a director that cuts to whatever's happening: events, stories, construction, the captain when it's quiet), like Humanaquarium's.
  - Full screen keeps a small bar to switch Follow / Ride along / TV / back to the normal screen.
  - TV mode priorities: big events (attacks, meteor strikes, hazards, battles) cut in over everything else, then it goes back to what it was showing; then crimes and fights; then everyday stories (arguments, breakups, romances). Check whether daily-life stories fire as often as in Humanaquarium once they can be watched.
  - Follow cycles through favourites (starred crew), starting with the captain.
  - Low frame rate, pauses when collapsed or duplicating the main view; phones start collapsed; a live caption line for screen readers and reduced motion.
- [ ] Later: breed shows and contests at stations; exposure suits and shielding for crew near the labs; breeding goals (target traits, how close each line is).
- [x] **v0.162 (built):** person cards always open on top of whatever window opened them (pickers, sheets, colony table, missions; checked game-wide). The seed ship alongside is drawn as its real model, holding a set distance off the Gale's side, clear of the docking bay and anything docked there (today the old build box sits at the bay, under docked ships like the Hollow Harvest). The Gale shows in the seed ship's Nearby ships list. Once launched, the seed ship gets the same dock / come alongside options as any other helm we can man, and the ride-alongside options go away.
- [x] **v0.163 (built):** an Attack button when you hail a raider: a real battle with that ship and crew; a disabled prize to salvage or board and any bounty if we win. Attacking anyone else would be a crime (ties into interdicting ships ourselves, later; not built).
- [ ] Later: a seed ship docking with friends' ships from its own helm (needs a hub change; tell Mat first).
- [ ] **Then, together:** rescue missions for people held (break them out of a prison or camp), and F1 second half (fronts).
- [ ] Mat to tune opening hours and which places are open all hours (data/hours.json).
- [ ] Later: days off that really reduce the ship's output (with cover planning), once the resource balance is settled.
- [x] Ship facilities dim when closed on the deck view (v0.157).
- [ ] Mat to rewrite company names, blurbs and perks (data/leases.json; Mat's 11 are marked _by Mat, the rest are placeholders; keep the ids) and tune rents, fees and odds after playing.
- [ ] Later: an optional expiry time for inbox requests and waiting flights (for now nothing expires).
- [ ] New layout: make it the default once tested. Idea for later: move the Look/Build mode buttons and Overlay onto the map (not needed now).
- [ ] Mat to rewrite tip, walkthrough and Handbook text (all placeholder in data/tips.json; keep the ids).
- [ ] Later: highlight the button a tip is about; more walkthrough chapters (colonies, missions, fleet) as players reach them.
- [ ] Businesses part 2 (if wanted): colonists opening shops on their own; managers for company businesses; captain spending ideas tied to the captain's wallet.
- [ ] Remote station orders, part 2: more quick orders from Comms (start the station's own supply runs, wake the next sleeper, assign jobs) as Mat finds he wants them. Part 1 is built (v0.85).

### Done recently
- [x] v0.103: What's new (newest first, dates, search, once after each update), Copy details for a bug report, versions on save backups, the switch storm test.
- [x] v0.101–v0.102: intermingling part 2 — station bar nights, parties at stations, shared weddings/funerals/parties, families across ships (marriage, children, transfers by approval), interests rubbing off, trouble with visitors (ban / ask their captain / discipline / let go), tenant families.
- [x] v0.100: opening hours for venues, crew businesses and tenant shops; owners work their business off-shift and hire help; staggered days off; long days and struggling businesses affect mood.
- [x] v0.99: resource sliders for testing; visitors use the host's supplies (shown in Ship status); Ship status hints.
- [x] v0.98.2: stations wait when nobody's at the helm (optional Keep running, with safety); station rescue tools (Restore the station, Restore starting supplies, earlier copies on this device).
- [x] v0.98.1: fleet stations' requests and updates reach every captain; anyone can answer; answers wait in the Sheet until the station runs; games keep up to 3 fleet stations going in the background.
- [x] v0.98: relationship with every company; change pay or rent and swap tenants; partner requests (allow or veto); teams ask for raises; tenant workers can ask to join the crew; hired teams guard supply runs and freight (and can be based at a colony's Contractor post); scheduled flights wait for their escorts and team and ask after 2 days; the inbox (Needs you / Updates) linking to where everything is handled; visitors shop at crew businesses.
- [x] v0.97: visitors from docked ships, stations and our colonies come aboard as real people (friends, rivals, romance, shared through check-ins, transfer for a cross-ship couple); Build it now buttons; tenants and charters (contract board, 35 alien and Poignance companies, Landlord/Partner/Charter deals, Visitor terminal with public visitors, shuttle lines, storefronts in company colours and styles, company ships); hired teams on missions (Contractor quarters); mining claims at colonies; station councils vote on leases.
- [x] v0.96: tips the first time you open every tab, sub-tab, mode and panel, and the first time you pick each room (they pause the game; saved per save; on/off and reset in Settings); CAM's Handbook (Log → Handbook, and the ? at the top) with every tip, room, duty, resource and mission, found or not, searchable and filterable, with Show me; fix-it help on falling Ship status lines; CAM's walkthrough for new games (offered once to older saves). Validator now requires a tip for every tip the game shows.
- [x] v0.95: New layout stages 2–4: Space (sections listed on the left, system details and our craft on the right, Operations cards fold and remember), Crew (filters and outline left, Assign/details opens on the right), Manifest (filters left, files open on the right), Log (Captain's Log centre, crew stories left, the Daily Gale right). Rooms list shows room pictures, with problem rooms first in red.
- [x] v0.94: New layout (beta, Menu → Settings switch), stage 1: on wide screens the Ship page uses side columns (build queue and rooms left; ship status and the build panel right) with the centre column unchanged; new build menu everywhere: room catalog with search, categories, recent, favourites and pictures of each room from the real 3D models; placement tools floating on the map; keyboard shortcuts on desktop. Ships docked at a station help defend it.
- [x] v0.93: trades and gifts to friends' colonies fly for real (travel time, raider risk); escort craft on any craft mission, plus "Escort a convoy" jobs from traders and stations; raider trails shared with the whole fleet; group defense from friends docked with us and the station's guns; our craft in flight shown on the star map.
- [x] v0.92: businesses — the ship or the captain can back a crew member's business for a share (default 30%; they say if it's fair, grudging, or a no); ship-owned company businesses; the captain's own business; colony markets with a colony treasury, a business tax and weekly share to the Gale that we set until independence; stations get a council Business tax fee.
- [x] v0.91.1: freight part 2 — send a gift or offer a trade from our colony to a fleet friend's colony; their captain accepting is the permission; a trade is paid from their colony's stores into ours.
- [x] v0.91: freight part 1 — base a jump craft at a colony; colony spaceports build their own haulers; freight from a colony to the Gale, another colony, a station's stores or our bank there (now or on a schedule, keeping a month's supply); collect runs; raider risk shown on every flight (cargo value, distance, guns, escorts); escorts on supply runs; every attack on our flights or ship leaves a trail; settings switch.
- [x] v0.90: six new mission types; requests from the comms team and lab; raider trails after colony raids, leading to raider bases.
- [x] v0.89: relays (hours-long hops between relay points and stations, shared with the fleet).
- [x] v0.88: 14 new space happenings with animations, region tables and fewer repeats; crew mood from news with parties. (Mat to rewrite placeholder event text.)
- [x] v0.87: alien clones keep their people; cloning lab panel and queue; brig prisoner list; honest gunner pod and brig counts; prisoner message hint.
- [x] v0.86: admin Finish construction really finishes everything; admin can trigger any event, a prize ship to board, or a colony raid.
- [x] v0.85: station status line and remote Supply my colonies from Comms; "Take the helm (from anywhere)".
- [x] v0.85: Fleet tab says "On a supply run"; air forecast and needs-per-person guide; CAM warns before waking someone air or food can't support.
- [x] v0.85: docked ships on the station's hub deck shown full size as their real hull.

### Fleet
- [x] Jobs board: rescue and scan jobs (v0.157).
- [ ] Each ark's own currency, with exchange rates between arks, colonies and peoples.
- [ ] Trade runs to native peoples.

### Ship life
- [ ] Intermingling: crews from NPC ships once NPC traffic flies (with the galaxy coming alive). Later: personality drift between ships (today only interests rub off); weddings held at a station.
- [ ] First person part 2: doors and frames, furniture and consoles, using/repairing/checking stations, talking to people in place, colony first person, animals at eye level, better ride-along when someone lies down.
- [ ] Accident pack: varied ship and colony accidents, mostly injuries, cooldowns, skill and condition driven; switched OFF by default.
- [ ] Food types split: meat, eggs/dairy, vegetables, grains, fish, alien.
- [ ] Crew requests to the captain (time off, rations, room moves, reassignment); handle yourself or appoint someone.
- [ ] Daily Gale extras: classifieds, letters to the editor, council quotes, colony news.

### Bigger systems
- [ ] Mind-archive cloning (research unlock: skills and memories, council ethics, family reactions).
- [ ] Peoples: taming released animals, territory over generations, their own exposure drift.
- [ ] Visual events: system-view effects, colony raids in 3D.
- [ ] Creature variety: more body plans, better species names.

### Before release
- [ ] Settle the resource balance from playtesting, then remove Settings → Resources (testing).
- [ ] Builder: list everything marked _placeholder (names, blurbs, tips, events) for Mat to rewrite. The game itself never shows the word.
- [ ] Remove the admin teleport on the star map.
- [ ] Remove the one-time name swap (`nameSwapOnce`) once Mat and his partner are past it.

## Building now: the galaxy coming alive
- [x] G1 traffic and hailing (v0.104): traders, Poignance ships, station and tenant shuttles, raiders on real routes; same for everyone in the fleet; map list with filter; Nearby ships in Comms; hail, trade, swap news. Switch: traffic.
- [x] G2 villages, outposts and trading posts (v0.105): same places for everyone; found by staying in a system, scanning a world, or craft passing through; shared at check-in; trade (each people values goods differently, stock refills); villagers visit a ship in orbit; colonies on the same world become neighbours. Switch: villages.
- [ ] Later for villages: walk around them (see Needs scoping); traders flying between villages; village life events and growth.
- [x] G3 NPC crews, raids and rescues (v0.106): every ship's crew are named people (same names for everyone), visiting when invited or docked at the same station; raids nearby send distress calls with odds; wrecks hold survivors for 5 days; rescued people join or go home grateful; fleet ships tell each other who answered. Switch: npcCrews.
- [x] Regular ships and old friends (v0.107): every ship has a home port and a set run, so the same ships and crews come back; NPCs are the same people in every fleet game; friendships pick up where they left off, with notes when friends arrive; docks, businesses, tenants, bar nights, colonies and stations draw extra ships (shared at check-in). Every admin switch shows for every save, with readable names.
- [x] v0.108: crews change over time (most stay 2–10 years, a few 15–20; retire, settle, move ships, pass away); raids you don't stop get outcomes (others help, commandeered, wrecked, lost) the same for everyone; big NPC life events (marriage, joining a crew, death, settling) shared across the fleet, earliest wins.
- [ ] Later for NPC crews: people who sign on with another ship turn up on it; NPC couples and families among the crews; NPCs ageing visibly.
- [ ] Later: answering a call from a jump away flies the Gale there for real; raider bases to track down.
- [x] v0.109: docked ships on a station's hub deck drawn as their real exteriors; tap any other ship for a card first (fleet: captain, crew, where, View their ship; NPC: people, home port, crew, friends aboard, Hail / Invite); NPC ships dock with us (pull, invited crews, stations) at our terminal and bays in the exterior and deck views, in their people's colours; stop anywhere while under way (fuel for the unflown part stays in the tanks), resume or set a new course from deep space.
- [x] v0.110.1: station saves packed about 5× smaller; never trapped at a station's helm (a station too big to share is kept on this device); save size in Admin with a warning at 80%; device copies never replaced by older ones.
- [x] (v0.112) Traffic, the 3D map's ships and Comms → Nearby ships at a station's helm; stations use the fleet's galaxy ids; a station's pull is shared; calls for help can be answered from a station.
- [ ] A shared fleet clock (later): today every save and station runs its own game clock, so traffic matches by game day, not by the real moment. Scope a fleet-wide clock on its own (Mat, Dec 13).
- [x] (v0.111) Your own ship while at a station's helm: its alerts, inbox and urgent pauses show at the helm too, with a "Go to my ship" link in the alert and a quick switch (proposed for the next build).
- [x] (v0.111) Alien habitats count as bunks for their people (4 places a room).
- [x] (v0.113) Hull building: nine new hull pieces (data, more can be added in the Builder); add or remove hull block by block (2.5 metals a block, full refund; bare blocks only; a deck can't be split); hull pieces and room shapes picked from a dropdown that shows every shape, with a larger preview; on ships and stations.
- [x] (v0.111) Rescues as real missions. Answering a distress call opens the mission planner: pick craft, crew (pilots, gunners), guard teams, or take the Gale when the fight is in our system; shows travel time and odds. Raiders need a set number of hours (about 6–12) to finish a ship; craft fly there in game time (relays help); arrive late and it's a wreck, and the team switches to pulling out survivors. The fight resolves on arrival from what actually went: win (ship saved, thanks, pay, goodwill) or lose (craft damaged, crew hurt; no outright losses for now). Wreck rescues are missions too: a craft with room (a medic helps) flies out and brings survivors back. Survivors hold out a rolled 5–30 days (seeded per raid, the same for everyone), not a flat 5. A quick "send what's ready" button stays (still takes travel time). Call, mission under way and result all in the inbox. Later: fleet friends joining the same rescue.
- [x] v0.110: the galaxy in 3D: ship icons on routes, ⌂ villages, relays and our craft on the 3D cluster map; ships at villages and stations in the 3D system view; tap a ship for its card; 3D checks in the tests.

## Next: branching out (agreed Dec 13)
- [x] A. Stations alive while moving (v0.114): a moving station works exactly as when parked: always a relay point (hop to it wherever it is), traffic and NPC visits by its position on the map, fleet docking, visitors, trade, tenants, businesses, bar nights, and raids/calls for help. No villages or missions in deep space. Needs a "deep-space spot" that moves with the station.
- [x] B. Station watch (v0.115): a checkbox lets a station run in the background in whichever fleet game is online (Keep running); its alerts go to every fleet member's inbox; answer from wherever you are (the game borrows the helm to apply it); urgent events pause only the host's game; standing orders handle what nobody answers in time.
- [x] C. Relay pod (v0.116): a one-time deployment craft. Flies out at about station speed, can meet raiders and events on the way, and on arrival takes a few days to become a relay, then it is the relay (it doesn't come back).
- [x] D. Seed ship and a helm for every lived-in vessel: a small ship with a skeleton crew and/or sleepers that wake on arrival to found a colony. Any vessel people live on (the Gale, stations, seed ships) can be taken at the helm and switched between, unlike crewless craft. Lets a player branch out in several directions at once.
  - Agreed Dec 14. **D1 (built v0.118):** Vessels switcher in the top bar (the Gale, fleet stations, our seed ships; crewless craft never listed). Picking one takes its helm; the others run in the background on standing orders, alerts via station watch. Relay pods change to half the Gale's speed (speedMul 2). Any settlement can build a relay: materials + at least 10 living people + settled about 20 days; takes about 10 days; counts toward the owner's 12 relays; shared with the fleet.
  - **D2 seed ships (built v0.119):** fixed two-deck hull, not expandable (no hull blocks), about 4 open spaces; comes with bridge, compact cryo bay (new small room, about 16 sleepers), life support, small food garden, quarters, small cargo hold. Built at the Gale's docking bay (about 10 days). Stock it before leaving; can carry a craft if given a docking bay. Near-full Gale abilities at small scale: missions, trade, docking, stops, recruits crew on the way (rescues, villages, stations). Travels at about Gale speed, can cross the portal, own game with hazards/raiders/encounters. Founding needs at least about 12 colonists; the colony belongs to the sender (shared for fleet trade like any colony). Its relay follows the settlement rule above. Failure: Gale morale hit and grief for those close. Breaking it up refunds about 40%. At most 2 at a time; helm is the owner's only. All numbers in data.
- [x] Polish: shape-picker names sit beside their pictures; the selected hull tool is highlighted (v0.117). Fleet stations moved right under the Fleet Hub in Comms (v0.117).
- [x] Deep-space finds (built v0.120): one roll on stopping between stars (about 30%) and a small daily roll while stopped or while a station or seed ship crosses deep space. Debris (metals, parts), rogue comets/meteors (water, ice, silicates), derelicts (salvage, a log, sometimes sleepers, rarely a trap or ambush), escape pods (a survivor or sleepers), odd signals (research, lore). Send a craft, bring the Gale alongside (stopped only) or ignore; finds fade after a few days. Readable list; switch on.
- [x] Crew asking to leave (built v0.121): rare (at most one request per ship about every 90 days). Reasons: retirement age, family elsewhere, long unhappiness, homesickness (people picked up on the way more than originals). Refusing: a small mood dip, no asking again for about a year. Yes: they leave on the next flight or stop. Standing order: let retirees go without asking. Seed-ship crew, sleepers and recruits (told it's one-way) never ask during the voyage; after founding they are ordinary colonists. Switch on.
- [x] E1. Company routes for real (built v0.122; still to come: fleet mates booking seats, passengers to fleet stations): shuttle and freight lines get routes from their home port to nearby colonies, fleet stations and villages; carry visitors and our booked colonists; small freight for a fee; fleet mates can book seats at stops; raidable through the existing distress calls; fares only for flown trips; a line raided too often may pull out. Bookings only (no ordering them around), one galaxy, never sleepers.
- [ ] Later: company routes through the portal (with portal refining).
- [x] E1/E2 leftovers, part 1 (built v0.124): passengers to fleet stations on our shuttle lines; freight flights get catch-up escorts, meet-ups and turning aside.
- [ ] E1 leftovers, part 2: fleet mates booking seats on our shuttle lines. Held back from v0.135: each save runs its own game clock, so our run times don't line up with a friend's game. Do it with the shared fleet clock.

## Next: turn-based battles (agreed Dec 14; full design in docs/design.md)
A new mission type alongside the automated combat. Built in three playable stages; each push has its own fast battle-lab tests.
- [x] Stage 1, First contact (built v0.125; waiting on Mat's first test): seeded battle engine and battle lab tests; the Sphere (3D berths inside the real system you're in, camera presets, list view, ship cards with sensor tiers); Orders on a visible turn list and Helm moves on your own bar; facing, angle shields, power pips, heat; starter kit plus gun pods, drone bay and the hangar's Wingmate; a handful of enemy hull classes from existing factions; enemy intent markers; crew callouts; every attack animated, camera cuts on big and critical hits; battle log with filters; summary screen; damage carries home as room wear; admin "start a battle now"; placeholder battle, victory and defeat music with file slots; on/off switch.
- [x] Stage 2a (built v0.126): prep lobby (intel, crew check, fabricate, magazine, loadout), missile rack and magazine rooms, Swarm Seekers, Twin Hammers, Chaff Bloom flak, revive drones, enemy missiles and carriers.
- [x] Stage 2b (built v0.127): tractor beam, shield projector, ECM suite, harpoon pod bay, Keel Lance, prow spike and Hammerhead prow (as rooms for now), with Mk II and Mk III move unlocks; Scorch, Drag and Static Fog fields animated to their type; Anchored, Ghosted and Aegis effects.
- [x] Stage 2c (built v0.128): mission types (skirmish, escort, hold out, flagship hunt, wreck field, blockade, any), Interpose and Bulwark; after a win one disabled ship is left as a prize (board, scrap, free).
- [x] Medals, Battle Rank and a daily limit with a switch (built v0.129).
- [x] Bosses: Resolve, phases, bonus Helm moves, calling for help (built v0.130).
- [x] Battle replays: the last 5 fights, watch again (built v0.131).
- [x] CAM's first-battle walkthrough and a Battles Handbook category (built v0.132).
- [x] Fixed (v0.133): the Gale showed as a cone in battle (windows broke the battle ship model). Also: tap a berth to Burn, pick then Confirm for berths, fields and targets; ships sized so they never overlap.
- [ ] Later (Mat, Dec 14): a bigger build area per deck (about 44 × 28, room added on all sides, saves moved over). Held off: risky, not needed for hull pieces.
- [ ] Later (Mat, Dec 14): offer the turn-based battle elsewhere, e.g. "Take command" when the Gale is in an automated fight (raids and events), keeping the automated version too. Scope first.
- [x] Keel Lance and prow fittings as hull parts on the nose (built v0.134); old rooms handed back as stowed parts.
- [x] Keel Lance greyed-out wording: "Needs gun crew assigned to fire" (v0.135). Also fixed: Withdraw could be chosen again and restart its countdown.
- [x] Rescuing crews after a fight (crippled freighters, fleet mates) and sending battle replays to fleet mates (built v0.135).
- [x] Stage 3, Together (built v0.135): fleet battles from Battle stations; the host's prep screen is the lobby; the host referees (moves travel in check-ins, the start and joins by mail; no hub change); version check, Hold, take a turn / autopilot for someone away, salvage split, host gets the prize. Waiting on Mat's test with friends.
- [x] (built v0.136) Next battle build (after Mat's fleet test; agreed Dec 14): fleet battle rewards to a home station picked in the lobby (default: where the host is docked; no station = straight to ships as now). Salvage into each player's own bank account there (the existing "freight for our bank" path, queued and retried in each player's save). The prize ship goes to the station as a prize that waits (no flying off); keep it with a docking bay, or it queues until one is built. Rescued crew arrive as station residents (check moving them aboard a ship later). New mail type: a prize ship for the station. Later option: the host hands out rewards on the summary screen.
  - Fleet test results (Mat, Dec 15): the first fleet battle worked and was fun. Fixes for this build:
    - "Man it now" only offered children (who can't work). It lists only people with no job; it should list every adult with their current job, best fits first, and move them. The hangar always showed 0 manned: it counts a "dock crew" job that doesn't exist (the hangar's jobs are shuttle maintenance, mission prep and flight drills). Gun pods showing 0 of 3 is likely the personnel officer moving gunners to other jobs: check, and suggest a minimum on gun crew.
    - Battle postings (Mat, Dec 15): picking someone in the prep screen's crew check posts them to that station for this fight only. Their job doesn't change, and everyone goes back to normal afterwards. People permanently on gun crew, drone ops or hangar jobs are the defaults. Applies to single player and fleet battles.
    - Every Gale shows as its real model on everyone's screen (fetch each fleet mate's ship snapshot from the hub at the start, the way visiting a friend's ship does), not the default model.
- [ ] Fleet battles, later: hand the referee role to another player if the host leaves; resume a fleet battle after a reload; joining only from the same system, if wanted. (Mat is fine with the host staying online for now.)
- [ ] Battles, version two: section damage (beyond bow/stern), Hull Breach and Disabled lasting after battle with specific repairs, targetable boss sections, munitions as a full resource, Battle Rank effects outside battle, boarding fights, damage types, multi-ship fleets in multiplayer.
- [x] E2. Mid-flight meet-ups (built v0.123 for supply runs and seed ships; freight flights later): 🛡 Send an escort on any flight out (flight card, map list, and under Escorts as "catch up with a flight already out"); the planner shows where and when it catches up, or offers to meet at the destination. 🤝 Meet this flight: a ready craft or another flight meets it to swap cargo, people and sleepers, then each carries on (uses: resupply a seed ship, split a delivery, swap people, help a damaged craft, forgotten cargo). Distress planner lists flights already out to turn aside. Meetings show on the map and in lists.

## Needs scoping
- [x] Quality of life from Mat's Dec 15 test (built v0.137):
  - Ship health outside battle: a Ship condition summary (hull and average room condition, what's worn) somewhere always visible, matching the battle's hull bar.
  - Send animals (herd animals and pets) to fleet stations and fleet mates by fleet mail, like crew; the receiver needs pen space (or a pet home).
  - Links everywhere: any person, ship, planet, system, station or colony named in the game is tappable and takes you to its card or its place on the map. First: crew join requests say which system the person is in, with a link to fly there.
  - Send sleepers: show each sleeper's full manifest card (skills, traits, health) when picking who to send.
- [x] Clearer needs readouts (built v0.137); [ ] the balance pass itself is put off (Mat, Dec 15: the Settings sliders do for now):
  - Husbandry bay and xeno lab screens show care plainly, e.g. "Care: 16 of 30 animals covered: add a bay or a carer" (1 care covers 8 herd animals; 2 working spots per bay; xeno lab carers cover about 3 each). Death and hunger messages say what's short and by how much.
  - Air shows the gap in plain numbers, e.g. "Breathing 190, making 75: about 12 more scrubbers" (2 per person, scrubber 8 at full power, crew about 3, hydroponics 4, visitors breathe too).
  - Power: say plainly when the battery is empty and everything runs at 60%, and what's using the most.
  - Balance pass on life support for big crews (air per person vs scrubber output; extra crew beyond working spots counting a quarter); talk it through with Mat first.
- [ ] Later (Mat, Dec 15: after factions): the Game Room: one buildable room (ship, station or colony) holding a package of Mat's games (cards, pool, slots, jukebox, chess, checkers, Pitch, arcade cabinets), single player against crew and multiplayer from the station through the battle lobby, betting your own credits. Mat to pick the games (and send Game Pad if wanted). Scoped Dec 14.
- [ ] Choose your path: factions, influence and the shady side (scoped Dec 14; full design in docs/design.md, "Factions, influence and choosing your path"). Folds in: each ark's own currency, trade runs to native peoples, jobs board rescue and scan jobs, raider bases to track down, food types split, retaliation part 2.
  - [x] Landfall decided (Mat, Dec 15): scripted starter factions, the same in every game (see design.md). Can be tweaked later.
  - [x] A: Powers and local factions, influence tiers (planet → system → galaxy), allies and rivals, renown, a standings screen; the galaxy updating on the real calendar (built v0.138). Still to come with C/D: what standing unlocks or blocks (jobs, prices, docking), player notes through check-ins changing influence.
  - [x] B: commodities (about 35–45, their own cargo hold), economy types, markets with supply and demand, faction states (built v0.139).
  - [x] B, part 2 (Mat's five points, Dec 15): passing traders with markets, cargo shuttles, rooms that gather goods (mining bay → minerals and metals, and so on), trading goods with fleet mates through the trade/escrow (built v0.140).
  - [ ] Later, with the balance pass: tune prices, stock and gathering rates from play.
  - [x] C1 (built v0.141): job boards on each place's card (courier, cargo runs, relief runs, escort, survey), better jobs with standing; what standing does (Friendly: better prices; Hostile: no docking or jobs, may be attacked); selling charts to factions; your jobs and fights moving influence, shared through check-ins. Economy groundwork: a galaxy record of lasting changes you cause (shared), production per place per good, galaxy scarcity in prices, "who they belong to" on places, ships and prisoners, an empty Holdings list.
  - [x] C2 (built v0.142): bounty hunting (NPC raider captains, wanted ships) with the battle system; fleet mates can carry NPC bounties but fleet members can't claim them. Engineers: 3–5 per galaxy, generated; each does Mk IV for 1–2 room types and knows 2–3 signature mods (one per room).
  - [x] D1 (built v0.143): Heat: crimes count when seen; bounties on you (ship clock), honoured by pact partners; hunters by Heat; bounties end after tries, a timer since your last trouble, or a payoff (poster in full, cartel at a cut). Smuggling: watchers (militias hardest), found out while staying or trading; pay and hand over, dump, or run/fight; smuggler's compartment.
  - [x] D2 (built v0.144): captives in the existing brig: outside prisoners carry their faction; ransom as a demand (pay, rescue force or ignore); handing over to rivals; maroon; new sources (Board after a won battle, raids, razing, survivors you keep). Volunteers may still join; no selling people, no press-gangs.
  - [x] D3 (built v0.145): traders (shake down, disable and plunder, destroy); places (protection racket with the tribute notice, raid, blockade, occupy for a share, commandeer for all output and the villagers who stay, raze with a choice for survivors: flee, prisoners or no quarter; ruins). Hired shady jobs from rivals and competitors (pay, standing, cover; double-cross) and the lawful side (break blockades, defend, hunt raiders, retake). Crew reactions by personality and a quiet conscience record. These move the economy: wrecking a good's makers raises its price galaxy-wide.
  - [x] E1 (built v0.147): Galaxy Market screen; stakes in businesses and land (buy the rest later); satisfaction with government and legitimacy; residents' choice (stay, resettle, evict); holdings management (invest, focus, treatment, garrison, sell on the spot, ship to colonies).
  - [x] E2 (built v0.148): shares at the Exchange (small stakes); colonies in the market; your company (sheet, office, local staff, crew manager, settings, weekly report with decisions, its own freighters); charters (colony, outpost, fortress, raider haven) incl. empty land after eviction or razing; elections.
  - [x] v0.149 Station → our own ship: our ship listed in station Comms under the fleet (gift/trade); 📦 Supply my ships beside Supply my colonies: instant when docked at that station, otherwise a supply run flown by a ship; fleet mates get it as a gift they accept (gifts never expire; several stack). Alien herds can be gifted/donated too, not just Earth animals.
  - [x] v0.150 Star maps draw each Gale as its own little ship model (same as the battle preview), name label kept, still with reduced motion.
  - [x] Next batch (scoped Dec 15, built v0.152–v0.155): cryo bays buildable on stations and seed ships (bug); seed ship build tracking (progress bar, Ship status line, the hull taking shape in the docking bay); prizes and craft can be sent to a colony, station, seed ship or fleet mate; inbox fix so every vessel's updates reach whichever helm you're at; interdiction (caught mid-route by hunters, patrols or raiders: fight, auto-resolve, run, pay or submit).
  - [x] Inbox fix (v0.154; own batch, after Mat tests "keep running"): at a station's helm, our own ship's updates show too; a station kept only on this device reloads after a refresh (and catches up), so its updates keep coming; a fleet station set to keep running stays running on this device after we leave its helm, letting go when a fleet mate takes it; tests that updates arrive both ways.
  - [x] v0.156 People picker part 1: one shared picker (portraits, sort, search, filters, pages of 25, team limit, ⓘ card) in every mission's team list, "Send down to live here", the ferry pilot and the scapegoat.
  - [x] People picker part 2 (v0.158): every remaining team list and most person dropdowns. Left as dropdowns: council seats, business owner, order targets. Remaining from this item: every remaining team list and person dropdown (supply-run passengers, room assignments, adoption, ride along, heirs and the rest). The colony People list: built v0.161 (Mat checks it in play).
  - [x] Picker filters (v0.158): Free now, Hurt or ill, Low mood replace Healthy and Good mood.
  - [ ] Later: counts on the picker's filter buttons (Mat isn't sure they'd help).
  - [ ] Later: food or supply bonuses for a crew docked at a station or alongside another of our ships.
  - [x] (v0.159) Seed ship as a real vessel while it waits: when finished it rides alongside the Gale, shows in 🚢 Vessels, and you can take its helm to build and equip it before launch; it travels with us until launched. The Seed ships card also appears under Ship → Fleet. Check the build-site visual in the exterior view.
  - [x] (v0.160) Fleet tab redesign: every section collapsible (Berths, Shipyard, Supply runs, Our craft); the shipyard as a compact grid of cards with a picture per class (shuttle, gunship, freighter); our craft as a sortable, filterable list or grid with class pictures, status and condition; use the wide screen's side columns.
  - [x] (v0.160) Cargo chip: when craft carrying part of the hold are away, say so (the hold can read 340/220 while they're out).
  - [x] Rescue missions for people held (v0.164): Break someone out, where they're kept.
- [ ] Later for interdiction: fleet mates' hunters; interdicting other ships ourselves.
  - [ ] Later: one unified feed for everything you own (ship, stations, seed ships, fronts, company), each line tagged with the vessel's icon and name; per-vessel everything / urgent only / nothing; answer simple choices from the feed; a Captain or Steward job on stations and seed ships for hands-off players.
  - [ ] Later, undecided: instant fleet gifts stay for emergencies and testing for now; decide whether a real game keeps them or makes every gift a supply run.
  - [x] F1 first half (v0.151): trails (local, fading, repeat deeds count more, never through portals, Power task forces) and investigators (rumour → inquiry → case → exposure; bribe/payroll, lean on, frame, remove, lie low; crew who talk). Trails are kept per owner ('us' for now) so fronts plug in.
  - [x] F1 second half, part 1 (v0.165): fronts set up with a hideout system and reach; Do it as; the front takes bounty, standing and trail; traced back by chance; upkeep; cut loose.
- [ ] F1 second half, part 2: each front's HQ you take the helm of (hideout like a small station, or a ship like a seed ship), its own crew and rooms; "do it as the front" (the front takes the bounty and the trail, with a chance it's traced to us); money moving and captured members add to trails; launder through the company; move the HQ; cut the front loose.
  - [x] F2 (v0.169–v0.171): fence, safe house, smuggling runs, bribes, raider haven, coups.
  - [ ] F2, fleet partners (contracts, then partners; a shared HQ later): needs a hub script change. On hold until Mat has tested fronts and the company (Dec 16).
  - [x] Unified building pilot built (v0.173); [ ] Mat tries it, then scope moving colonies over (plan OK'd by Mat, Dec 16): ground headquarters for fronts and the company, rented in a settlement or built on our colony's land, built with the ship's deck tools, shown on the 3D map as a building; then colonies move over once Mat says yes. Next build after the hold.
  - [x] F3 (v0.172): seats, lobbying, owned officials, rigged elections, laws (legalise, tariffs, friendly courts) in the shared galaxy record.
  - [ ] Later for F3: more laws (curfews, trade bans on rivals), councils voting against us, exposure of a front taking its company down with it.
  - [ ] Later: fleet mates raiding each other's company freighters (with PvP).
  - [ ] Later (E2 leftovers): our company's freighters flying as traffic ships; a colony charter that founds a real colony. (Colonies selling their surplus: built v0.157.)
  - [x] A 📦 cargo chip in the top bar that opens the hold (v0.157).
  - [ ] Later, with E/F: capturing outposts and factions expanding into new places on their own.
  - [ ] Later: PvP, maybe practice battles with friends. Crew leaving or mutinying over dirty work. Resettling ruins.
  - Decided: two speeds on the real calendar: markets and prices every hour, faction influence and states every few hours.
- [ ] Walkable villages (reuse the colony map) once villages exist.
- [ ] Company ships flying routes for real (shuttle lines to nearby colonies and stations, on the map, raidable), together with NPC traffic below.
- [ ] Crew can ask to be relieved of duty, or be released, to join another ship, a colony or a job elsewhere, once the universe has more places to go.
- [ ] Sickness system (scope carefully first: how illness spreads, visitors and tenants as carriers, med bay, quarantine, switch).
- [ ] Meet-ups mid-flight: send an escort to join a flight at a chosen system, or hand off cargo or people between our craft on the way (after real trajectories). For now an escort leaves together with the craft it guards.
- [ ] Group defense part 2: helpers take a share of the damage, or a shared turn-based fight (with the turn-based combat idea); ships in orbit (not docked) helping.

### Parked until Mat says
- [x] Joint turn-based fleet battles: done as fleet battles (v0.135). Joint fleet operations beyond battles: later.
- [ ] Google Drive save backups.
- [ ] Council vote on moving a station.

### Waiting on a scoping chat
- [ ] Space events, tiers 2 and 3: events that start chains (lead → decode → expedition) and longer regional story arcs (raider clans with bases, the Poignance mystery, peoples' politics).
- [ ] More mission types: escort, envoy, megafauna capture, lost-ship recovery; missions from more rooms (observation, xeno lab, med bay).
- [ ] Retaliation part 2: attacks on fleet mates leave trails too. Folded into Choose your path phase C (fleet-mate bounties).
- [ ] Deep-space missions: mission types that only appear further from Landfall.
- [ ] Captain's spending, banishment and excommunication.
- [ ] A second cryo vault and pod limits.
- [ ] Crossbreeding rules revisit (finer animal groups) after breeding is tested.

### Waiting on Mat's writing
- [ ] Rewrite the v0.90 mission text (missions.json, marked _placeholder).
- [ ] Rewrite the v0.88 event text (data/events.json, marked _placeholder) in your own voice.
- [ ] The First Ark Poignance: backstory and dialog.
- [ ] Names for the native peoples (placeholders now).
- [ ] Each people's one sentence on "how they see us".
