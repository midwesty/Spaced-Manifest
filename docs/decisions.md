# SPACED: Manifest — decisions

What Mat decided, why, and whether it still stands. **Read this before scoping or suggesting anything**, so we don't re-ask settled questions or suggest something that undoes a decision.

How to keep it:
- Add an entry the same day Mat decides something: the date, what, why (in his words where possible), and what it replaced.
- When a decision changes, don't delete the old entry. Mark it *Replaced* and point to the new one.
- `design.md` says how things work; this file says what was chosen and why. Entries written before Dec 22, 2026 were filled in afterwards from the design notes, the roadmap and memory, so some have no recorded reason. Add one if it comes up.

---

## Standing rules (always apply)

**Working together**
- Mat is the creative director and doesn't code. Explain in plain words. Answers in the chat, not in files, unless something needs to leave the chat.
- Scope first. Nothing gets built until Mat says go. "Holding" means no building.
- Once he says go, keep the pipeline full to the agreed stop point. One commit per version, quick-checked; the full test passes on the batch before it goes to `main` (Dec 22).
- Reuse what exists before building something new: one TV, one people picker, one wide layout, one room engine. *Why:* duplicates confuse players and double the bugs (Dec 21, two TV buttons).
- After each batch, post 5 to 10 things to try in the chat. No checklist file (Dec 22).

**Players and accessibility**
- Every game must be fully accessible for people with any disability: everything in 3D is also a readable list, icons use shape plus colour, captions, reduced motion, no reflex timing. Side games (pool, arcade) may use timing if there are adjustable or assisted options.
- Never show the word "placeholder" (or anything like it) in the game. Flag placeholder content with `_placeholder: true` in the data so Mat can find it in the Builder.
- Desktop comes first if phone performance has to suffer. Phones must still work; optimise later.
- Kids under 18 always keep their everyday outfit. Adults with no clothes get the pixel blur (a joke; the figures have nothing to hide).

**Code and data**
- Never change Humanaquarium, Spaced or BOPware. Use read-only copies only.
- Nothing from Mat's save or fleet hub goes into the code: no names, no hub link, no password. The showcase ship is scrubbed (`data/showcase.json`). The hub link and password are never put in snapshots or saves.
- Tell Mat before any change to the hub script (`hub/Code.gs`). He redeploys it himself, and no sheet data may be lost.
- Data IDs never change once used; labels can. New content merges in additively. Existing saves are never reset.
- Every new system gets an on/off switch. Every new tab, panel or feature gets a tip and Handbook coverage. Every new or revamped screen uses the wide three-column layout.
- Every fixture and piece of furniture in a 3D room gets a cute prompt or small interaction (Dec 20).
- The simulation's dice come from the ship's seed (deterministic). Saves export and import.

**Tone and content**
- CAM is dry and witty, PG to PG-13, never hateful or lewd. It deflects crude input with a few dry lines and never repeats the player's words back.
- No selling or trading people or aliens. Captivity, ransom and handing captives to their enemies are fine.
- Player ships are never destroyed in battles, only damaged, disabled or injured.
- Mat names the native peoples and writes the story pieces (Poignance, mission and event text, tips). Claude writes placeholders, flagged in the data.
- No music files in the game's download beyond one placeholder tune. Mat adds his own through the Builder/JSON.

---

## On hold (and why)

| Item | Held since | Why / waiting on |
|---|---|---|
| Another player's screen taking over yours ("media follows you", the rest) | Dec 21 | Mat tests the one-TV build (v0.288) first |
| Circuits (KOTOR-style Hull Running and Pit circuits) | Dec 20 | Needs scoping with Mat: how it works into the game, with progression in mind (Dec 26) |
| A kitted-out test ship under Prototypes | Dec 20 | Keep it away from fleet sheet syncing first |
| Fleet money comparison | Dec 20 | Version two; maybe legit money only |
| A dirty-money pot for all shady income | Dec 20 | Part of Choose your path |
| Craft defence extras (per-craft switch, take command of automated fights) | Dec 19 | Kept simple for now |
| Inbox expiry timers | Dec 19 | Only if they bug him |
| People-held break-outs, the next part of fronts, the rest of Choose your path | Dec 19 | Until he tests or scopes more |
| Multiplayer battles (stage 3 changes), fleet-mate front partners | Dec 14, 16 | After he tests the single-player pieces |
| A bigger deck build area | Dec 14 | Risky and not needed now |
| Moving colonies to the unified ship-style building | Dec 16 | Needs Mat's OK after the pilot |
| Bigger song uploads (40 MB, fleet total) | Dec 18 | Needs a fleet sheet update; Mat's call |
| Video messages (camera clips next to voice memos) | Dec 22 | Roadmap, later. Live video calls maybe |
| Unlocking the Fleet Films as you go | Dec 21 | All twelve available from the start for now |
| Voice chat | Dec 17 | His players use Discord or phones for now |
| Polishing the Better Off Published logo | Dec 22 | Built and fine for now; improve later |

**Waiting on Mat** (only the things that need him; everything else still to build is in `docs/roadmap.md`): his racing and Pit notes; testing v0.282–v0.290; writing Poignance's backstory, names for the native peoples (with one line each on how they see us), and the mission, event, tip and company text; film voiceovers and music when he records them.

---

## Decisions, newest first

### Jan 2, 2027, 01:12 (GO)
- **GO for everything, in this order, without stopping between:** the small push (v0.392), pockets 2, 3 and 4 (one push and full test each, phones once at the end, one test list), then casino night one at the costs proposed below (now approved), about 7 pushes, then one test list. Push each live as it passes its tests. "Keep the pipeline full and moving."

### Jan 2, 2027, 01:10 (map fix approved; casino cost proposed; holding for the GO)
- **Map fix APPROVED, goes in the small push:** the Gale, her gold ring and sensor circle show only in the galaxy she's really in; that galaxy's tab gets a ship icon and "Gale here"; when looking elsewhere, one line says where she is with Show me; Follow the Gale switches the tab; a mission that takes the Gale resets the map to her galaxy; crossings draw to Landfall on one map and from Landfall on the other. 3D map, flat map and lists. Looks only.
- **Casino, getting in (confirmed back to him):** build it like any room, then walk in from the room's card, "Bars and game rooms", or Go to. Same list as the bars.
- **Casino cost (Claude's proposal, NOT yet approved):** 4x3 squares; 200 metals, 100 parts, 10 crystals; ship or captain owns it; the owner puts in the house bank, 2,000 credits minimum, 5,000 suggested, and can take it back out. House Rules Enterprises takes a share of winnings instead of wages. Bets are capped by what the bank can pay. Admin: build it free and finished, plus Unlimited house bank.

### Jan 2, 2027, 01:02 (Pellix solved; holding for one confirmation)
- **Why the Gale was at Pellix:** his log shows it. He sent whoever was ready on a mission and the ship went along without him noticing. Not the Rift. Making that clearer before sending goes on the roadmap for later; the right solution isn't decided.
- **Order agreed:** one small push (tips wait for films, the map's empty-space drawing, the exit film after the Keepers), then pockets 2, 3 and 4, then straight through all of casino night one. He gives the GO after one confirmation about what "the map fix" means.

### Jan 2, 2027, 00:55 (casino locked in; pocket 1 tested; still holding)
- **Casino: scope and look LOCKED IN** ("I'll lock this all in", "Derby looks good as well"). Green light on the scope; the build still waits for his go on order.
- **Night two games:** their furniture (skee ball, air hockey, punching machine, bowling lanes, dart boards, Hull Runner cars) is built into the 3D room in night one, with moving parts as separate pieces, so the games drop in later with no rebuild.
- **Aliens in the band:** keep (this was the cut-off sentence).
- **Band music:** two or three stand-in tracks alternating for now; he adds his own MP3s later. The band moves with the music, both for our tracks and for his MP3s.
- **Graffiti:** starts on your own ship, shared with the fleet when the fleet sheet speed series changes the script (one paste). Anyone may erase anyone's, except what was written the same day.
- **Pocket 1 tested by Mat:** all three relics, the Drive, the hunt and the long wreck, start to finish. Nothing blocked him. The story flow made sense.
- **His notes:** CAM's tips cover the films: play the film first, show tips when the player takes control. The film leaving after the Keepers needs more excitement. Some film timings are a bit quick: check in the later visual pass.
- **The Gale "out in nowhere":** checked. Nothing in the Rift or the Drive moves the ship (relics are never in a friend's galaxy; a test with the Drive finishing at Landfall and in a friend's galaxy left the ship where it was). His photos show the Gale really at Pellix, in the Gaius Gale's galaxy, drawn on OUR galaxy's map where there is no star. The drawing is the fault to fix: say which galaxy she's in, don't draw her in empty space. How she got to Pellix is not known; the ship's log would say.
- He won't have much more time to test; proceed if Claude judges it safe.

### Jan 1, 2027, 23:39 (casino mockup notes; build still on hold)
- **Look: nearly all locked in** ("almost everything here looks like it could be locked in visually"). Keep: carpets, aquariums, chandeliers, Overload, green sports room, aliens in crowd and band, the machine's swing, the Back Room through the bathroom.
- **Critter Derby:** racers face the way they run, and must physically fit their lanes. Second mockup drawn (deeper table, smaller infield, six wider lanes, racers measured to fit). A spin happens up on the racer's post, above the others (Claude's proposal). Awaiting his OK.
- **Arcade:** one cabinet is Poojectile. Keep the SEATED Hull Runner cars and make a real driving game for them (version two is fine). Keep air hockey; add skee ball (wasn't in the scope before) and a punching machine with high scores. Prizes: cool, unique and mixed, not mostly plushes.
- **Bowling, darts, punching machine** all need proper animations; bowling needs great physics and lots of options.
- **Music:** lounge has the band; room music fades into the next as you walk, never two at once. Menu music can stand in on the main floor.
- **Band on screens:** 3 to 6 extra TVs around the casino (one in the Back Room) show the live band through a camera in the lounge, can be tuned in to, and can go to the pocket TV like now.
- **Sports room:** more mess and personality. Screens must show real races and fights (the mockup's are drawn stand-ins).
- **Graffiti:** on the INSIDE of the left stall door: open it, read, add your own in random scribbly handwriting, about 15 pieces; when full, pick one to erase. Shared with the fleet through the fleet sheet (needs a `hub/Code.gs` change: tell him first).
- **Clues:** keep "out of order" in the bathroom. Start with about 40 little interactions, add more later.
- Claude's other mockup notes agreed: bigger signs, bigger tank creatures, richer side-room ceilings.
- **Open:** his message broke off at "There should definitely be" (about aliens in the crew and band); what the band plays; when the graffiti script change goes in; who may erase what.

### Jan 1, 2027, 23:07 (GO for the casino mockups, pictures only; the build itself is still on hold)
- **Mockups approved to make:** a couple of the casino itself, bowling, the arcade, the Back Room, and the rest.
- **The secret door** opens in real time with no loading (he asked; *Claude:* the "out of order" machine swings out on a hinge, and others nearby see it).
- **Same 3D room system and HUD as the bars,** brought over and improved (Curiosities, which floor, whose turn). Improvements he likes go on the roadmap for the bars.
- **Mockups drawn and sent (13 pictures, `docs/archive/mockups/casino/`, sources beside them). Waiting for his notes; not approved yet.** Names and details that are Claude's stand-ins until he says otherwise: Last Call (downstairs bar), The Perch (VIP bar), Gutter Orbit (bowling), THE LONG WAY (the band), drink names, CUMULUS (vape), high roller Varrick Ashfall, the floor plan's room order, arcade cabinet names other than Poojectile and Hull Runner.

### Jan 1, 2027, 22:49 (the casino, more scoping; HOLDING on the mockups for one more answer)
- **"Yes, all you said above"** (Claude's 22:42 answers): hallways and no loading, stairs and lift, sports screens running from day one with betting later, high rollers who age and get replaced, one "Call it" button in version two, prizes that find their own spots plus a trunk, and Critter Derby as proposed (six racers, top two or a winner, two mutation capsules after bets close, a race about every minute).
- **The Derby machine should look mechanical,** a real physical thing, not a digital screen.
- **Every game is played right there in the room,** with the crowd and the casino around it, never in a void somewhere else. Same lessons as the bar.
- **Pack it with little discoverables:** look behind a potted plant and find a credit, read the graffiti, flush a toilet. The casino is the test bed; what works goes into the other 3D rooms later.
- **More bars:** one downstairs, a smaller VIP bar upstairs, and maybe a shady one in the Back Room.

### Jan 1, 2027, 22:42 (the casino, more scoping; HOLDING; mockups next once his questions are answered)
- **Sports room:** several screens (two to four) with races or fights always on, a scoreboard or ticker, and winnings paid to your credits by themselves. Betting scoped later.
- **High rollers** must age, retire, die, change companies and be replaced. Claude's judgment on the details. Liked, and version two as well.
- **Prizes** appear around the Captain's Quarters by themselves for now, each with a few possible spots and a fallback so it always finds a place. Rearranging the room comes much later.
- **Critter Derby:** a homage to the real machine (Sigma Derby), not a copy. Mechanical things moving under real glass. Creatures from our universe as the racers, and after bets close a couple of random mutations land on random racers. Races on a regular beat, loosened as needed for friends.
- **Layout:** an open floor plan you wander. Hallways and connected rooms, no loading, some of it upstairs: arcade, bowling, bathroom, the secret room.
- **Bowling and darts: come and go.** Hang out, get a beer, see when it's your turn, walk up and play. Cards and pool keep working as they do.
- *Found in the code:* friends in a room are matched by ship and room, so table numbers only count inside one room; several bars are not a problem. Tells exist only in Hold'em, as a line of text, about one turn in five for an average person, and they show how good a hand is, not cheating.

### Jan 1, 2027, 22:29 (the casino, more scoping; HOLDING, no GO)
- **Agreed:** the game swaps (Void Draw's rules still to settle), Cold Storage, Ship Trivia, chips only as a look for now, the balcony with a lift (stairs too if it's sensible), high rollers every few days, tickets only won and never bought, the prize counter (plushes and silly outfits especially), jackpot ship-only first and fleet-wide later, a number for every table if that's the right way.
- **Critter Derby has to be great:** it's based on his favorite real arcade machine. It's coin-operated; betting on it from the Book is not wanted unless there's a good case.
- **Sports betting:** build the room with its wall of TVs, "coming soon", then scope the races, fights and betting on their own. Betting on yourself in circuits is an idea he likes.
- **High rollers must be part of the world's population,** and people from all over should come to gamble, not only our crew.
- **Cheats:** likes it, leaning to version two. Wants to know how often, and what happens to them. A lying card game of our own is another idea.
- *Found in the code:* the first Spaced's Void Draw is closest to 30 with five cards, one swap and one bet; about 32 in 100 hands are dealt already over 30. Pit fights and hull races can already play themselves (`plan 'auto'`), so computer-only events to bet on are possible. Visitors exist but are made fresh each day, and no faction or company has a named person. Decor bought on the room card doesn't show in the first-person Quarters (only fish, bugs, pets and trophies do).
- *Claude's proposals, waiting for his yes:* Void Draw rebuilt as a best-of-three duel; Derby bets made at the machine itself; about a dozen saved high rollers tied to real factions, companies and peoples; prizes shown on real spots in the Quarters; cheats in version two, about one visit in twenty.

### Jan 1, 2027, 22:09 (the casino, scoping; HOLDING, no GO, no mockups until his questions are settled)
- **Agreed:** the casino is its own room and the bars stay untouched; new cabinets can go into the bars later if he likes them. Creatures he's found in tanks overhead: yes. The Back Room: yes, behind a secret entrance. He likes the offshoot rooms. Skipping the chips step is fine if it still looks cool. Fleet sheet changes are OK if they're explained first.
- **He wants better variety** in place of Baccarat, Pai Gow, Sic Bo and Keno, and the Race and Fight Book and the fleet jackpot planned for now and filled in later.
- **He'd like** a top floor that looks down on the live floor from a balcony.
- *Found in the code:* one game at a time at a room's card table, whoever starts it (`tableRunner`); others can only join or watch. The room check-in is free-form, so giving each table its own id needs no fleet sheet change. The walker's floor is flat (`floorAt`), so a balcony in the same room needs floor heights, and paths between floors.
- *Claude's proposals, waiting for his yes:* a real balcony in one live room with an elevator and no loading; side rooms drawn only when you're near; Liar's Dice, a card duel (Void Draw), a blind crate auction, ship trivia and a drop wall in place of the four; Overload's blow-up point fixed at the start of each round so lag can't matter; cheats worked into the tables, never friends; tickets won at the arcade, never bought.

### Jan 1, 2027, 22:01 (phones settled; order confirmed; the casino scope arrives; HOLDING, no GO yet)
- **Phones, decided ("we can go with your defaults"):** still build with phones in mind, but check them once at the end of each series, not on every push. Note anything off as we go; fix what stops you playing at the end of the series, and keep the cosmetic ones on the roadmap. One proper phone push on a real iPhone before the public plays. *Replaces:* a phone pass in every full test.
- **Order confirmed:** pockets 2 to 4, fleet sheet speed, pockets with friends, the Hollow Station, the Eye. Speed stays before friends so nothing is reworked.
- **The casino:** his scope from the scoping chat is saved in `docs/scopes/casino.md`. He wants it as an overnight series, at least as good as the bar and better, without breaking or repeating what works. He hasn't read all of it, so Claude is the last filter.

### Jan 1, 2027, 21:50 (pockets 2 to 4, and phones; HOLDING, no GO yet)
- **Pockets 2, 3 and 4:** he'll try to test pocket 1 first. If he can't, they go ahead as proposed at 20:30 **once he says go**: two rounds to put back each system in the Fold, no fight in the Choir, 4 Shearglass each, the stand-in story lines, and the last door opening on a view of the Hollow Station that can't be reached yet.
- **Phones, only wondering, not decided:** would it save time to stop checking phones on every push, note what's off, and fix it all later? Nobody plays on a phone right now. He doesn't want to abandon it. *Claude's proposal:* one phone check at the end of each series instead of every push, and a proper phone push before the public plays.

### Jan 1, 2027, evening (my calls while building the GO; Mat can change any of them)
- **Blocking:** wrecks block what they look like they block, measured the way the picture is drawn, about one line of fire in eight. They used to sit so far apart that nothing was ever in the way.
- **The reactor takes two more rounds** after it's restarted. Without the wait, rushing it was as quick as before.
- **Losing pocket 1:** Cozy keeps the hunt won; Standard and Hard start the pocket again. Nobody is ever captured, lost or killed inside the Rift, at any difficulty.
- **Pays:** 40 parts, 60 metals, 80 research, 4 Shearglass. Mark II is one pocket and 6 Shearglass, so two still have to come from the Shallows.
- **"Look inside" is gone,** replaced by going in, as agreed.
- **CAM's first line is "Eleven ships",** not nine, because there are eleven wrecks now.

### Jan 1, 2027, 17:06 (GO: the hunt, on foot, pocket 1 in the real game)
- **GO,** in order, one push each, live as each passes ("keep the pipeline full and moving. Testing smartly but thoroughly"): **v0.389** the hunt (thrown wrecks, more wrecks that block shots, two firing at once on Hard, fairer matching, every neighbor in ramming range); **v0.390** on foot (Steady aim / Clip on button A and red Cancel in every on-foot fight, the Keepers' reactor step, doubles that attack by themselves); **v0.391** pocket 1 in the real game (Ready Room, cutaways, rewards, injuries, four lights, mission card, story lines). Then **STOP** for him to test. Pockets 2, 3 and 4 in one series after that.
- **Thrown wrecks as scoped at 16:30:** aimed at a spot and shown a turn ahead; a thrown wreck always breaks up; one bump at most; a shove only into a free spot, otherwise nobody moves and both are hurt; the long wreck can't be thrown or hurt by it; about 12 wrecks at most, a few more drift in; a throw every other turn at most; on Hard one system is out for a turn.
- **Pocket 1's story is locked** (17:03 and Claude's answer): the long wreck is an Ark fleet ship, CAM only notices the mark the Poignant paint on their ships; the Passenger is kin to what grew on the Keepers and is never explained; the log's last entry points further in.
- **Poignance is the ship, the Poignant are the people.** Roadmap: clean up places that blur the two (such as "Poignance descendants").

### Jan 1, 2027, 17:03 (pocket 1's story; HOLDING, no GO yet)
- **The long wreck is one of the First Ark's fleet ships** (the easiest of the two he weighed). Later: redraw it so it looks like an Ark ship and not one of our standard hulls (roadmap).
- **The Keepers are the Ark's machines.** He likes that.
- **The Passenger** stays unseen and unexplained: something grown out of the living-and-machine tangle, living in or collecting dead ships. We only ever see it as light and growth moving between hulls.
- **Only a hint** about the First Ark here; Poignance isn't named yet. He's unsure about one name being both the ship and the people.
- **Claude's stand-in lines are used as they are** (16:57 table), flagged in the data for him to rewrite in the Builder.

### Jan 1, 2027, 16:54 (order of the pockets; HOLDING, no GO yet)
- **Sprint:** he thinks he clicked a sprint square without realizing. Not a problem yet; roadmap a look at it. He keeps testing.
- **The roadmap as listed at 16:51 is fine.** Smaller sub-menus stay in later polish.
- He asked whether stopping to test before the pockets go in is worth it, and whether all four would go in one series. *Claude's proposal:* don't stop after the two fix pushes; put pocket 1 (hunt and Keepers) into the real game, stop there, then pockets 2, 3 and 4 in one run.

### Jan 1, 2027, 16:51 (small-move button approved; HOLDING, no GO yet)
- **Approved: button A,** in the panel beside the action's name ("yes to what you said about that... we can go with your recommendation of where it goes").
- **Sub-menus are still too tall:** after picking an action the panel grows and has a lot of dead space (his photo). The main action menu is the model: "looks great". Roadmap: make the sub-menus as space-efficient as that.
- **Listening at the Threshold: no changes.** *Replaces* Claude's proposal from 16:39 to drop keen ears there. Who to bring is a question for the Ready Room when the pockets go in.
- Four pockets on the mission card: yes. Asked what the four lights in the Rift are (background or cutaway).
- His photo shows "Sprint there, 5 squares, uses the action" when the pointer is over a white-outlined square without Sprint being picked. One click there sprints. Still his to test.

### Jan 1, 2027, 16:39 (small moves beside an action, the Threshold, coming back to the Rift; HOLDING, no GO yet)
- **Steady aim and clip on: one on/off button, his idea.** Shown once after picking the action, never two buttons per target; always there while the small move is unused. It must not make the smaller action panel big again. *Replaces* Claude's two buttons per target and the 90% rule. He wants a mockup approved first because it goes into every on-foot fight: `archive/mockups/endgame/small_move_*.jpg` sent (A in the panel, Claude's pick; B in the yellow bar). Waiting for his choice.
- **The Threshold's ending (wrong station):** he'd put it on the roadmap for a polish pass, not now. Must not be forgotten.
- **Listening at the Threshold:** he leans toward leaving special listeners out. *Claude's proposal:* anyone can listen for one clue each; keen ears stay special to the Choir only.
- **Players must understand there are more pockets** and that going back in leads somewhere new, without a lot of text. *Claude's proposal:* four lights in the Rift, one behind another: cleared ones glow, the next one stirs, the rest are dark; the way out shows the next one waking; the mission card gets the same four, like the three relics.

### Jan 1, 2027, 16:30 (his notes on the four prototypes; HOLDING, no GO yet)
- **"If I didn't comment, assume I agree":** wrecks should really block shots; the reactor restarted before the ship's heart opens; doubles attack by themselves if their original hasn't; no captures in the Fold; numbers tuned later; gameplay fixes before the pockets go into the real game. Small items stay on the roadmap.
- **"Move used my action": hold off.** He doesn't think he hit Sprint. He'll test more; don't chase it yet.
- **Thrown wrecks: liked, still scoping.** A system knocked out on Hard seems OK to him. His worries: no room to land, chain reactions, crowding. If it works here, pushing and crashing could go into all ship battles (roadmap).
- **Listeners at the Threshold:** no requirement needed just because he suggested it.
- **Prototypes must stay the same as the game** so they can keep being used for testing.
- *Found:* the shape behind the Threshold's door doesn't match the approved Hollow Station (Dec 29: the spiral with the First Ark stuck in it). Use the approved one.

### Jan 1, 2027, 07:10 (chatting about the pockets; HOLDING, nothing decided)
- **The Rift so far is fun and "a good change of pace"** (Mat, two of three relics found). Quick for him because he had already visited nearly every system; he expects it to be a longer, exciting hunt for newer players, and is happy with that. He felt good about the Choir, and hasn't replayed it since v0.380.
- *His questions:* should small ships get the Rift Drive automatically with the Gale's, or be fitted with one; would building the four pockets as prototypes first help or get in the way.
- *Claude's answers, waiting for his yes:* fitted, one part per craft in a place of its own (no cargo or guns given up), 3 Shearglass once, working at the Gale's Mark forever after; several craft fitted at once from one screen. Prototypes: yes, the Fold and the Threshold first because they're the new ones, then the Graveyard, then the Choir with things waking up; then wired into the real game. Prototype buttons come out before the public sees them, since they give the story away.

### Jan 1, 2027, 07:28 (more on Rift Drives for craft, and prototypes; HOLDING)
- **The jump drive taking up room on a craft is a good small challenge; keep it as it is** (Mat). He leans toward scoping what's left of the pockets, building all four as prototypes, then putting them in the game.
- *Claude's new answer, waiting for his yes:* the Rift Drive is an upgrade to the jump drive a craft already has (3 Shearglass), same slot, no bonus slot. *Replaces* Claude's 07:10 "a place of its own".

### Jan 1, 2027, 07:41 (what's in the four pockets; scoping, HOLDING, nothing locked)
- **The Graveyard** (Mat's idea): eight to ten derelicts floating round you, and something flying from ship to ship and taking them over, so it isn't just another fight with new animations. Then board a blown-out, spooky, ancient ship on its own map, against something unique: robots, or robots that are part living.
- **What became of the First Ark's robots?** (Mat) A question we'd never asked. He's a little nervous because it touches other systems, but those can follow later; the player might end up with a couple aboard, or with what it takes to make advanced ones.
- **The Choir:** he thought solving it just opens the way on, and isn't sure it needs a fight.
- **The Fold:** rearranged rooms won't land, because everybody's ship is the same rooms rearranged. His idea: lights, power and gravity all gone at once, and the people you pick fight wrong versions of themselves (mutations, or part machine).
- *Claude's answers, waiting for his yes:* the thing in the Graveyard shows where it's going a turn ahead, is only hurt inside a hull, and ends up in the hull we need to board (which we mustn't destroy). The Ark's machines followed their last order, keep the ship running, and mended it and themselves with the living thing it hit; that's how it survived. They see us as damage or spare parts. First met in the Graveyard, understood at the station, able to join later. No fight in the Choir: its creatures are already in the prototype. The Fold: our real layout, mirrored, dark, no gravity; each double does next what its original just did, and has one mutation. No machines in the Fold.

### Jan 1, 2027, 07:48 (pockets: the machines liked, the Threshold explained; scoping, HOLDING)
- **Prototype menus stay basic and minimal;** a little rework when the pockets go into the real game is fine (Mat).
- **He likes the Ark's machines** and how they lead to better AutoMachs later, and "the rest of your ideas here" (the 07:41 answers).
- **The Fold's doubles copying their originals is fine, but it must always come to an end:** no stalemate of heal for heal, nothing drawn out.
- *Claude's answers, waiting for his yes:* the Fold is won by taking back power, gravity and lights and then the Bridge, not by beating every double; each system won back weakens the doubles; they never copy healing; tested with hundreds of computer-played fights, aiming for 8 to 10 rounds. The Threshold is a fight on foot, outside on our own hull in suits: our anchor holds the last door open, the creature's arms come down on marked squares to tear it loose, some of the team fight them off while others set four emitters to the right notes (the Choir's rule, smaller). It can't be killed; the right notes calm it and the door opens. Lost if the anchor breaks. Mockups before building.

### Jan 1, 2027, 07:53 (pocket mockups made; still HOLDING)
- **Yes to mockups while holding.** Names can go in as stand-ins and change later in the Builder or through Claude.
- **The creature at the Threshold: Mat suggests the Maw.** One of the agreed grafted rooms is already called the Maw (Dec 29), so that room needs another name if the creature takes it. *Claude's idea:* the room becomes the Gullet.
- *Claude's stand-ins, his to change:* the Ark's machines are **the Keepers** (kinds: Mender, Hauler, Tender); the thing in the wrecks is **the Passenger**; the Choir's small creatures need no name unless he wants one.
- *Mockups to approve* (`archive/mockups/endgame/`): `rift_keepers`, `rift_graveyard_hunt`, `rift_graveyard_wreck`, `rift_fold`, `rift_threshold`. Made with the game's own rooms and people on a sample ship.

### Jan 1, 2027, 08:17 (mockups and names approved; last questions; HOLDING for his GO)
- **Approved:** the five pocket mockups, the Keepers' look and name, and "everything else you said here": the Passenger, the Maw for the creature, the Gullet for the grafted room (*replaces* the Maw as that room's name, Dec 29), and the six points from 07:48 (injuries stay and you can leave and heal; each pocket counts as the real adventure for the next Mark; solo first; the Choir left as it is; stand-in names; mockups first).
- **The Keepers must not be reskinned raiders** in what they can do. They don't have to match the cyborgs players build later, which aren't scoped.
- *Claude's answers, waiting for his yes:* Keepers look after the ship first, so damage to it draws them (bait); they never panic, hold on without gravity and don't shoot; the grown arm reaches 3 squares, over cover. Mender: repairs, and stands a beaten Keeper back up unless it's cuffed or taken apart. Hauler: grabs somebody and carries them to the reactor for parts, slowly. Tender: grows cover and roots that slow people. Shock stops them for a round, fire burns the grown parts. Threshold: one team, normal turns; anyone beside an emitter can move its note one step as their action, listening for a clue is a small move, each round says how many are right, an arm that lands on an emitter knocks its note. Darker wreck: only our lamps and the amber veins, Keepers show as eyes until someone is within 3 squares; a brightness setting and the lists keep it fair.
- *Proposed order:* the Fold, the Threshold, the hunt, the wreck with the Keepers; one push each with its own full test; then STOP.

### Jan 1, 2027, 08:32 (GO: the four pocket prototypes, then stop)
- **GO:** 1 the Fold; 2 the Threshold; 3 the Graveyard hunt; 4 the wreck with the Keepers. One push each, live as each passes, keep the pipeline full, stop for anything that needs him. Then **STOP** for him and his partner to test. Prototypes only: saves and Rift progress untouched; the Choir stays as it is.
- *Chosen while building, for him to judge when he plays (Jan 1):* in the Fold, a beaten double comes back after two rounds while the power is out, and from round 10 they come apart by themselves, so it can't drag. At the Threshold, each emitter moves one note a round. In the hunt, the fight is matched to our own ship's strength, and the Passenger weakens after round 24. In the wreck, Keepers leave people alone until someone is within 5 squares or hurts one, and a broken panel (three for the team) is the bait.
- **Testing for this batch** (he left it to Claude, who'd do it this way anyway): the full test on the first and last pushes; a focused check on the middle two (the new prototype, real boarding, ship battles, two-player fights, starting and loading a save, phone and computer). The full test any time a push touches saves or the main game, or a focused check finds something odd. When the pockets go into the real game: the full test every time. *Loosens* "full test before anything goes live" for pushes that stay in one corner of the game.
- **The wreck looks like its mockup, with a switch in the prototype's menu: Lights, normal or darker** (darker: Keepers are only eyes until someone is close). Darker could become part of Hard later.
- Yes to the 08:17 answers: how the Keepers fight, how the Threshold's turns work, the build order.

### Dec 31, 2026, 21:38 (GO: the four pushes, then stop for him and his partner to test)
- v0.381 friends, clearer; v0.382 rescues and rewards; v0.383 TV and names; v0.384 screen space (tray A). Nothing in them changes what the games send each other, or the hub.

### Dec 31, 2026, 21:35 (tray A; fleet sheet speed comes out of these pushes; still HOLDING for the go)
- **Tray A, two rows:** his pick. Reward and tray risks don't worry him.
- **Anything about fleet sheet speed waits for its own series,** with proper tests to find what works best. *Why:* no tweaking here and there that makes things more convoluted. *Replaces:* push 1's "whoever just played runs the raiders" and all of push 2 (lighter check-ins).
- *Claude's proposal:* the activity line moves there too, since it changes what the games send. Four pushes now: 1 friends, clearer; 2 rescues and rewards; 3 TV and names; 4 screen space. Then his Rift notes, pockets 1 to 4, the speed series, pockets with friends, the Hollow Station.

### Dec 31, 2026, 21:28 (five pushes locked in as a plan; still HOLDING for the go)
- The plan and the tray mockups "sound good"; he didn't name a tray, and Claude recommended **A, two rows**. Confirm with the go.
- **Nothing he already likes may go backward.** *Why:* the game is really playable now. He asked for the risks first.
- After these: his Rift notes, then finish the Rift.

### Dec 31, 2026, 20:57 (the next pushes agreed in outline; still HOLDING for his GO)
- **Anything he doesn't question is agreed:** the friend fixes, Carry on, small moves, the activity line, rescues, about three times the friend rewards with less for same-day repeats, pulling in raiders from space, names, the TV in boarding.
- **Trip times he saw in a race:** 5.5 to 7.5 seconds each. The 10 to 15 he feels in boarding fits two trips: one up from you, one down to them.
- **A lighter check-in for every kind of fleet match:** yes, as long as everything else is caught up before and after. The direct link is fine now or later, but must not hold up the roadmap.
- **The tray mockup goes into the next run of pushes.**
- *Proposed order:* 1 friends, faster and clearer (and the mockup sent); 2 lighter check-ins; 3 rescues and rewards; 4 the TV and names; 5 screen space, after he picks a tray; STOP. Then the pockets (Rift pushes 5 to 7).

### Dec 31, 2026, 20:49 (scoping the next pushes; still HOLDING)
- **Moving and shrinking the TV:** boarding fights first; the other game modes go on the roadmap once it works there.
- **Knocked down (7):** stays as it is. **Galactic news (14) and log replays (17):** scope later.
- **Fire and sticky (11), his detail:** it's the action cutaway. The tiles show the effect before the throw; they should be clean until it lands.
- *Claude's ideas for a faster sheet (15), not approved:* a lighter check-in during fights, and a direct link between browsers (as live voice already does) with the sheet as backup.

### Dec 31, 2026, 20:40 (Mat's multiplayer notes, by way of the scoping chat; HOLDING, nothing approved but the two roadmap items)
- **Overall: a lot of fun, works well, don't risk what works.** About 15 seconds slower a turn than Baldur's Gate.
- **On the roadmap by his yes:** the heads-up before finishing early, and the payoffs at the start. What killing costs: scope later.
- **His 17 notes:** 1 tray too big (mockup first), 2 collapse the team list and the objective, 3 replays wait for Show me now, 4 no sign a small move was sent, 5 waiting and your turn look alike, 6 his partner waited between her own people's turns, 7 does knocking someone down matter, 8 pull in raiders from space, 9 minimise and drag the TV, 10 thin rewards, 11 sticky and fire show before they land, 12 the host keeps pressing Carry on, 13 names repeat, 14 galactic news, 15 a faster sheet, 16 show what the other player is choosing, 17 replays in the log.
- **Read in the code, not yet reproduced:** (3) a room blowing out keeps the camera until something other than drifting happens, so if it ends the turn nothing lets go: a bug. (6) raiders' turns are always written by the host, so each one between two of her turns costs a trip through the sheet. (7) being down already gives +15 to be hit and costs 3 of about 6 squares to stand, and lets Security cuff them. (10) friend fights pay a flat 8 to 16 parts and 20 to 45 metals, whatever the place or difficulty. (13) raiders in fights share 14 names, and a prisoner gets a new name in the brig. (15) games already check in about 0.7 seconds apart while waiting, so polling more often isn't the win the other chat thought.

### Dec 31, 2026, 15:20 (GO: boarding push with the new icon, then the Choir push)
- App icon: **number 4, the Virgin Gale** in front of the ringed planet, "for now". (He was shown a station, the First Ark and a helmet too.)
- GO for both pushes, pipeline full, then stop for his multiplayer notes.

### Dec 31, 2026, 15:07 (two-push plan agreed; HOLDING for the icon pick and his GO)
- Agreed as suggested: **boarding push** (slow last blow, banner, short camera move, own version for a loss, skippable, calm version; results page in clear groups; "2 small moves: short-handed" on the card), then **Choir push** (picked buttons light up, normal people picker, Hear all names each pillar, a clear mark on notes that can't be right while CAM keeps track, zoom, intro and endings). No rules changes in either.
- The Ready Room is not reworked. Add: our little icons beside first names, a "Their card" button, "Pick from everyone" in plain sight.
- "Fill it for me" skips anyone expecting, unless a player put them on a saved team or picks them on purpose; a heads-up shows then.
- The "solved" Choir puzzle was a misreading, not a fault.
- App icon goes in with these pushes. Mockups sent: space station, First Ark, the captain's view (helmet), the Gale. New icon needs new file names, or Chrome won't notice it.
- After both pushes: stop for his multiplayer notes, then the pockets on his GO.

### Dec 31, 2026, 14:41 (Mat's test notes on boarding and the Choir; scoping, no GO yet)
- **Boarding, single player: works great, lots of fun.** The ending is anticlimactic: no cutscene, camera move or banner, and the wrap-up is hard to read.
- **Quick patch twice in one turn:** he asked if that's by design. It is (three or fewer of us standing at the start of a round means two small moves each), but the screen should say so.
- **The Choir:** level and Strain off buttons don't look picked; Hear all six should pulse the pillar and its button as each plays; the people picker should show faces, skills, normal job, pregnancy and a way to open the full card, and keep offering only people good at the needed skills; wants an opening scene with the team, an ending scene, and zoom (fixed camera otherwise is fine). Open: a fuller loading screen in 3D.
- **His photo of a "solved" puzzle was not a bug:** Tide was on 2 and had to be 4 (Crown and Tide match). "CAM keeps track" has to show a wrong note much more clearly.
- **App icon:** needs redoing with the current ship and look. Not urgent.

### Dec 31, 2026 (while building Rift pushes 1 to 4: Claude's calls, all Mat's to change)
- **The Drive:** 3 by 3, under Engineering, 8 power, one is enough; hidden from the build lists and the Handbook until CAM has the plans. Waking the Rift costs 20 fuel. A "look inside" (8 fuel) plays the jump and comes straight back, because the pockets aren't built yet.
- **The five far stars are kept in their own list,** so factions, villages, traffic and ship names in the cluster can't change. No native villages or trader ships out there. They show on the map once the Rift is awake.
- **Seed ships and flying headquarters can't cross yet.** They come with the freighter and gunship Drives after pocket 1 (push 5). Relay pods and couriers stay on their side too.
- **At the barrier the ship stops and waits as long as he likes.** Push through: 38% chance of trouble before pilot, sensors and Mark; read the currents: 4 hours and under half of that. A setting pushes through without asking.
- **Three new animals and two new enemy kinds went into the Shallows;** the rest (3 animals, 2 crops, 1 enemy kind, the boss) are kept for the Deep Reach.
- **Holdfast** (the people descended from the Ark's crew) is a place with its own small trade and trust, not a village in the factions system. Names are flagged for him.
- **Quickbone has a use now:** one piece mends the most worn room completely. **Hollow exposure** out there is small: about 80 days to reach the first level.
- **The Choir:** strain rises 2 a round on Standard, one more every second round, and one more for each person past three. A computer player that works only from the clues wins about 80% on Standard.

### Dec 31, 2026, 07:37 (GO: Rift pushes 1 to 4)
- **GO:** Landfall wakes and the relics; the Rift Drive and the jump; the barrier and the Shallows; the Resonance prototype. Each goes live once it passes the full test. Build the next while tests run; don't overtest. Then **STOP** for his boarding notes, or sooner for an issue or a question only he can answer.
- **The While you were gone page** after the tunnel (push 6) is new; agreed, and it also replaces the seven-second "While you were away" message.

### Dec 31, 2026, 07:31 (every ship moves on in the tunnel; HOLDING for his GO)
- **Stations and seed ships move on 6 hours in the tunnel even if they're set to wait.** *Why:* the Gale isn't paused, so the rest of the fleet shouldn't be; being out of touch is the catch. *Replaces* Claude's 07:27 "ones set to wait stay waiting". Outside the tunnel their settings work as now; he likes that nothing happens when his game isn't running.
- *Claude's addition:* they go back to their own setting on arrival. A station a friend has the helm of runs on the friend's game and isn't touched.

### Dec 31, 2026, 07:27 (pushes 1 to 4 locked in; six hours in the tunnel; HOLDING for his GO)
- **Pushes 1 to 4 locked in; "everything else sounds really good"** (barrier events, the Mark V rule, the 07:22 proposals).
- **The tunnel is seconds for the people aboard and 6 hours for everyone else in our fleet.** On arrival, what we missed is in the log or Needs you; some things will be over, such as a raid we weren't there to help with.
- *Claude's details, his to change:* settlements, craft, missions, and stations and seed ships set to keep running all move on 6 hours and defend themselves as they do when we're away; ones set to wait stay waiting; friends' games aren't touched. Aboard the Gale nobody eats, tires or ages, and work there stands still too. Before going in, a list of what we already know will run out; surprises can still happen. On arrival, one While you were gone page. Built with pocket 4 (push 6).

### Dec 31, 2026, 07:22 (crossing times, the tunnel, trouble at the barrier; still HOLDING)
- **Relay jumps:** 6 hours on one side of a barrier, 12 when the jump crosses it. **Flying across takes the normal time for the distance;** you only need the right Drive. *Replaces* Claude's "crossing takes 12 hours" for flying.
- **The tunnel skips both barriers and anything that happens there.** The animation is seconds; the ship's clock moves on 6 hours, and the Gale can't answer calls meanwhile.
- **After the last pocket you can explore the Deep Reach from the Hollow straight away,** using the tunnel to go home; a higher Mark is only for crossing the second barrier. *Replaces* Claude's "Mark V opens the rest of the Reach".
- **He wants crossing a barrier by flying to be an event,** a small obstacle each time.
- The Hollow is the same for everyone; the systems around it differ per player. Traffic starts once the station is restored.
- *Claude's proposals, waiting for his yes:* the second barrier needs Mark V (II to IV open the pockets); a jump over both barriers takes 18 hours; every ship's Drive works at the Gale's Mark. Crossings: the first is a big scene; after that push through, or read the currents (a few hours, safer); about 1 in 3 brings something (rough water, a stowaway creature, a lost ship, a time slip); a good pilot, sensors and a higher Mark help; supply ships only get delays; relay jumps and the tunnel skip it. A warning before the tunnel if something will run out in those 6 hours; nothing attacks the Gale inside.

### Dec 31, 2026, 07:14 (two ways out there; still HOLDING)
- **His picture, confirmed:** two routes. Over the barrier in normal space (map, relays, 12-hour crossing), for the Gale and any ship of ours with a Rift Drive. Through the Rift, both ways between Landfall and the Hollow, for the Gale and other ships we can take the helm of that have a Rift Drive. The Ark's descendants trade in the Shallows but can't cross.
- *Claude's details, his to change:* the tunnel opens end to end once all four pockets are cleared, and takes 6 hours; seed ships and flying headquarters build the Drive as a room, like the Gale; freighters and gunships use the part and go over the barrier only; stations stay on their side. Until Mark V, the Hollow is reached and left only by the tunnel. The Deep Reach has no trade until the station is restored, then a little traffic at the Hollow.

### Dec 31, 2026, 07:08 (Rift, stage C scope agreed; still HOLDING for his GO)
- **Yes:** scanning the Rift up close starts the story; crossing the barrier takes 12 hours, hops on one side stay 6; freighters and gunships can fit a Rift Drive after pocket 1. The four mockups are approved. The Rift looks different enough from friends' portals.
- **Sounds:** Claude makes the six pillar notes; Mat may drop in his own files later (leave a place for them).
- *Claude's answer on traders, his to change:* trader ships from the home cluster never cross and none fly around out there. Raiders do. The small people descended from Ark crew live out there and trade at their own place, so the Shallows aren't without trade.

### Dec 31, 2026, 06:59 (Rift scoping; still HOLDING)
- **Every game has the sleeping Rift in its Landfall system,** acting like a planet: it orbits, and players can fly to it.
- **Losing a pocket: yes to Claude's answer.** The Rift throws you back to Landfall with damage and injuries; the difficulty setting decides the rest; cleared pockets stay cleared.
- **The barrier:** relays on one side should still work for that side. His idea: Rift Drives in other ships, so they can go back and forth, with crossings slower than the normal 6-hour hop.
- *Claude's proposals, waiting for his yes:* a Rift Drive part for freighters and gunships once the Gale has Mark II, 3 Shearglass each; any crossing takes 12 hours, hops on one side stay 6; *replaces* craft crossing at Mark V, which now only opens the Deep Reach. The story starts when you scan the Rift up close. *Replaces* starting when the AI Core is built, which every ship has from day one.
- *Mockups to approve:* the Rift asleep and awake, the jump, the four pockets, the Choir puzzle (`archive/mockups/endgame/rift_*.jpg`).

### Dec 31, 2026, 06:44 (v0.369 to v0.374 live; HOLDING while Mat tests and we scope)
- **The Rift is the next series,** if the scope holds up; he asked what's left to settle and to lock in the steps after it. *Settles:* settlement raids or the Rift first (Dec 30, 19:40). Settlement raids move to after the Rift.
- The full Rift plan from Dec 28 and 29 was only in the chat; it's now in `roadmap.md` under the endgame batch.
- *Claude's defaults, his to change:* the relic chain starts once the AI Core is built, straight away for older saves; Rift runs take up to three players for now, like away teams; the Fold uses the host's ship.
- *Open, asked today:* what can cross the barrier besides the Gale; what losing a pocket costs.

### Dec 27, 2026, 18:07 (new crew approved; GO for the rest of the visual run)
- **The new crew, faces, clothes and character creator are approved.** One change: builds more distinct, bigger at the big end; the slim end stays. Done in v0.320.
- **Go straight through the rest of the list** (aliens and mutations, decks, walkable rooms, ship outsides, star map and planets, animals and monsters, films). Nothing goes live until the end, then one test list. Stop only for a problem or a decision that needs Mat.

### Dec 27, 2026, 16:57 (GO: all the 3D visual passes, back to back)
- **Order:** Pit locker room; lighting and graphics setting on the Pit and race; people and character creator; aliens and mutations; deck view; walkable rooms with the Game Room, tables and pool; outside of ships (ours, craft, stations, others) plus the race course's hull; star map and planets; animals and monsters; films, intro and reel.
- **Saved for later:** battles (new look and the action pass as one job), colonies and villages (after the building-style choice), menus and logos (own mockup), 2D icons, Hot Dose. Flat 2D stays as it is.
- **Phone speed is fixed later, not tested at each step.** *Why:* he doubts many will play on phones and doesn't want them to limit the vision; phones must still work. Light graphics is built in from the start.
- **When Claude needs a check, it stops and waits.** *Why:* he's nervous that chiming in mid-build loses work. First planned stop: a look at the new crew. Nothing goes live until he says games are closed.

### Dec 28, 2026, 15:27 to 15:59 (v0.340 live; HOLDING, mockups only)
- **Order of work** (Mat agreed): mockups, stop for approval; Hot Dose look (one push); battles, then menus, panels and logos (about five pushes in a row), stop for Mat to test; fixes from his testing; alien bodies (one push); overnight run of CAM answers, film library, new films, trailer last. Serious bugs and anything that risks a save jump the line. Nothing goes live while he is playing.
- **Ship battles are presentation only.** Moves, turns, odds, damage and rewards stay exactly the same. Same idea as the Pit and racing upgrades.
- **Main menu:** players see their own ship and system as they last logged off. Only new players get the default ship (FSV Exemplar), in a random system each time, until they have their own. Menu buttons match the in-game panels.
- **Alien bodies:** full alien-shaped crew join trials, go Volatile, become monsters grown from their own shape, and wear fitted clothes. Same rules and odds as humans.
- **Later, not now:** selling animals and balance, circuits, the garage in the real game, living worlds, progression. Settlements and the phone speed pass wait until he has tested more.
- *Proposed, waiting for Mat's approval:* red stopped, amber needs attention, green fine; one color per main section; cream for the main button and selections; one line icon set; new looks for battles, menu, panels and both logos (mockups shown in the chat Dec 28).

### Dec 28, 2026, 16:36 (first 15 mockups seen; still HOLDING)
- **Approved:** battles, main menu, panels, icons and both logos, with the changes below. Logos stay full animations at today's lengths.
- **Resource bubbles keep the word** next to the icon. *Why:* players shouldn't have to guess or memorize.
- **Animals shown in 3D stand in their real home** (pen, tank, aviary) and move, not in an empty space.
- **Section colors must be more distinct and more vibrant;** Ship and Space were too alike.
- **Battle turns must be obvious.** The rule itself is unchanged: one order from any group ends the turn, quick (Helm) moves are extras.
- **Buttons stay where they are** in the new look. The battle screen and main menu are the exceptions, as shown in their mockups.
- *Waiting for approval:* mockups 16 to 21 (turn order, new colors, Space tab, animals in their pen).

### Dec 28, 2026, 17:00 (mockup 16 approved; still HOLDING)
- **The new look is a visual pass only.** Every button, feature, tab, column, icon, picture, avatar and link stays, in the same place, except the battle screen and the few spots agreed. *Why:* everyone should still know at once where to click and how to play. Where a mockup and the game differ, the game is right.
- **Battle rules don't change;** the numbered turn layout (mockup 16) works for him.
- **Pushing live as we go is fine for this run:** both games are off and he doesn't expect either of them to play first. He asked for Claude's view before the go.

### Dec 28, 2026, 17:20 (still HOLDING)
- **Yes:** raids, meteors and all other ship events get the new detail, light and effects, together with battles.
- **Later, on the roadmap:** 3D card, roulette and slot tables; settlements and ground headquarters; villages in 3D.
- **Left alone:** the jukebox and Daily Gale looks, and flat 2D mode. The panels and menus around them match the rest of the game.

### Dec 28, 2026, 17:28 (roadmap locked in; still HOLDING)
- **The order in the roadmap is locked in.**
- **Poojectile stays the same,** gameplay and all.
- **Pool gets a visual remake later** (on the roadmap). *Why:* it's 3D, but from before the graphics got this good, and never got a second push.
- **He wants the live view (mini player) to show the same live 3D as the big outside view,** big events included, and to interrupt follow and TV when one happens. Part of the ship events push if he says go.

### Dec 30, 2026, 18:50 (Mat's test of v0.366 to v0.368; scoping, HOLDING)
- **Verdict:** "really good! A big improvement, and I had fun playing it." The new animations and the team picker land well. "Relatively ready to implement and move on."
- **His notes:** Sprint can't be cancelled and leaves you stuck; Carry on should pulse in time with the next raider's place in the turn order; what happens to a real room that's blown out; moves are hard to scan because only small moves (blue) and mutation powers (purple) have a color; clipped-on people still seem to get pulled into space.
- **Found in the code:** Sprint spends the action the moment it's pressed. A clipped-on person holds only while they're up: if they're down, `blow()` pulls them out anyway, and the warning before the charge leaves people who are down off its list.

### Dec 30, 2026, 18:56 (still HOLDING)
- **Agreed:** the blown-out room rules (it's breached like a meteor hit: vents, seals off, stops working until repaired; keeps its upgrades and decorations; loses some of the supplies in it; Bridge, reactor and CAM's room ask twice; a blown room on a raider ship means less salvage), and colors for the moves by kind.
- **Open:** how strong the color is. He likes the solid purple of the mutation powers and asked if every button could look like that. Claude made a comparison picture and now recommends the whole-button color, same six kinds for small moves too.
- He asked what's in the boarding pushes, when friends join away teams (decided Dec 29, 22:55: with boarding), and whether the Rift follows straight on (there's a test stop after boarding first).

### Dec 30, 2026, 19:00 (still HOLDING, scoping boarding)
- **Move colors: the whole button colored** by kind (picture: `archive/mockups/away_move_colors.png`, number 3). Moves of one kind sit together. **Nothing may be lost and the layout must not change otherwise:** same panels, same buttons, same sizes and words.
- **He wants the boarding questions settled up front,** so it can be built through without a stop to test in the middle.
- *Claude's proposed answers, waiting for his:* boarding replaces the automatic loss when a raid beats our defenses; the captain can be hurt but never taken; friends' people come home hurt at worst; places in the turn order are shared out evenly between friends; the four pushes run without a stop, then one test before the Rift.

### Dec 30, 2026, 19:12 (boarding, his answers; still HOLDING)
- **Most of Claude's nine answers are fine.** Turn order for friends: whatever Claude thinks is best, using what we learned making racing and the Pit fast over the fleet sheet.
- **Friends' people risk the same as in any fight:** hurt, pulled into space, materials lost. *Replaces:* Claude's "hurt at worst".
- **Friend team sizes:** two players bring three each, three players bring two each, and it stops at three players for now. Up to six (the fleet limit) goes on the roadmap. *Replaces:* three or four players with two each.
- **Where friends play together:** a challenge launched together, like fleet ship battles; helping when a fleetmate's ship is attacked or boarded; boarding the ships left after a fleet battle; the Rift later. Same picker, maps and system.
- **He's torn on people lost in space:** he doesn't want a punishing game, but it's soft, and letting the team handle it must not be a way to dodge the risk.
- **Settlement raids** could use away teams too (your team or the settlement's own people), on a handful of general settlement maps. He flagged it as possible scope creep, maybe later.
- He asked how players make Flash Doses, and for a list of every chance to board or be boarded.

### Dec 30, 2026, 19:17 (boarding, last questions; still HOLDING)
- **The turn system does not change, for friends either.** *Why:* he likes it as built; the side-goes-in-groups way is what he moved away from on Dec 29. *Withdrawn:* Claude's 19:12 "your side goes in groups". Friends play exactly as agreed Dec 29, 22:48: fixed raider places, we pick who fills ours, and only places that are side by side are played together (about three groups a round, 1 or 2 people each, measured over 59 sample fights).
- **Settlement fights need something in place of blown-out rooms.** *Claude's proposal, waiting for his yes:* settlements become their own batch after the boarding test, before the Rift; a charge brings a building down, people inside are buried and dug out within a few rounds (same rules as space and the rescue line); one kind of weather per world.
- *Also proposed:* rooms with sleepers, animals or children can't be blown out at all; children and animals are never on the board; no boardings until a ship can field a team; a gap between boardings; a fight closed partway picks up where it was.

### Dec 30, 2026, 19:21 (boarding; still HOLDING)
- **Yes to all three:** settlement fights are their own batch after the boarding test, with collapsing buildings and one weather per world; rooms holding sleepers, animals or children can't be blown out; and the rest of the 19:17 pitfall answers.
- **Friend turns, his idea:** in multiplayer each player's team sits together in the turn order, used in any order, with raiders one by one or together. He leaves it open whether to keep today's order instead. Claude measured the options (60 sample fights each, 30 seconds a turn assumed) and answered; waiting for his pick. *Claude's recommendation, multiplayer only:* two waves a round (some of ours, half the raiders, the rest of ours, the other half); in each wave every player plays their own people at the same time, in any order. Solo turns don't change.

### Dec 30, 2026, 19:38 (boarding; still HOLDING)
- **Friend turns: build both** and let the host choose in the lobby: Two waves, or Mixed order (today's). Solo doesn't change. *Why:* he wasn't sure which would feel better, and trying both settles it.
- *Claude's answer on the order, waiting for his go:* in two waves, a roll at the start of the fight decides which side opens and which raiders are in which wave, and it stays the same every round, like today.

### Dec 30, 2026, 19:40 (boarding; still HOLDING)
- **Two waves: which wave has two people and which has one is rolled too** (his idea), the same split for both players so they're always side by side. With three players it's one each per wave.
- **Solo turn order doesn't change** (confirmed again).
- **Settlement fights may wait until after the Rift.** He's excited for the Rift; decide at the stop after boarding. *Replaces:* settlements next, then the Rift.
- *Claude's addition:* friends see each other's current pick (a marker on the square or raider), so clashes are rare. A clash only happens when a move can't be done any more; that player picks again and loses nothing.

### Dec 30, 2026, 19:44 (boarding, friends; still HOLDING)
- **Nobody should have to pick again because a friend was faster.** *Why:* it rewards rushing and knowing the game already, and punishes thinking. *Doubts:* the Dec 29, 22:48 rule (a friend's move spoils yours, you pick again).
- *Claude's proposal, waiting for his yes:* friends never act at the same moment. Turns alternate between players in a rolled order, and you plan yours while the other plays; a ready plan runs by itself when your turn comes, and if the fight has changed you simply choose on your own turn. Works in both orders, Two waves and Mixed.

### Dec 30, 2026, 19:51 (LOCKED IN except friend turns; still HOLDING)
- **Everything else in the six pushes is locked in:** seed ships and relays; his notes and the colors; raiders board you; you board them; rewards and Flash Doses; friends. Only how friends take turns is open.
- He doesn't want multiplayer timing reworked over and over, and asked why friends would play at the same time at all, and how this differs from racing and ship battles.
- *Claude's simplified proposal, waiting for his yes:* the solo turn order, unchanged. Our places are dealt out evenly between players, one person acts at a time (the way fleet ship battles already work), and you can plan yours while you wait. A plan reserves nothing. *Withdrawn:* Two waves and the lobby choice, since neither saves time once turns are strict.

### Dec 30, 2026, 19:56 (friend turns, simplest version; still HOLDING for the go)
- **Take the solo game into multiplayer as it is:** on your turn you just play, moving before, between or after your action, and your friend waits (his suggestion; Claude agrees). *Withdrawn:* the planning layer. *Why:* it adds a second way to play every turn and gets in the way of move, act, move.
- New on screen, only: names on our side's places, a color per player, a sound and pulse when it's your turn, who we're waiting on, the friend's moves playing as they happen, and the optional timer. While waiting: small moves, looking around, cards and odds, all of which exist already.
- If it drags when he and his partner play it, first use fewer people or raiders, then think about planning.

### Dec 30, 2026, evening (Claude's calls while building v0.369 to v0.374; Mat to say if any feel wrong)
- **Nobody boards us until seven people aboard are fit to fight.** A test ship with four awake lost two of them on day 12, which was too cruel.
- On Cozy, raiders who lose take one person at most (two if they win), and two at most are left behind on someone else's ship.
- Raids are at least 6 days apart. The pod that slips past happens about 1 time in 8 after a win. Hidden people in the fight: up to three.
- Better mission odds mean fewer raiders waiting; a badly planned mission meets a second group.
- Flash Doses: 2 exotics, 4 chemicals, 1 medicine, a day and a half (twice that with nobody working in the lab), five of each kind at most. One of each kind restocked a day.
- With friends: raiders' turns wait for the host to press Carry on, as in solo. After a fleet battle the ship goes to the host and everyone gets a share of the hold. Prisoners are split evenly.
- Animals aren't drawn in their pens during a fight, so none are ever on the board.

### Dec 30, 2026, 19:59 (GO: six pushes, seed ships through friends)
- **GO, his words:** "Let's go ahead and do all those pushes as you've described above. Please keep the pipeline full and moving. Stop as you planned above, or if you have any questions, issues, or need a response from me."
- v0.369 seed ships and relays; v0.370 his notes and the colors (these two go live together); v0.371 raiders board you; v0.372 you board them; v0.373 rewards and Flash Doses; v0.374 friends. Boarding pushes change saves, so each gets its own full test. A restore point first, and a setting that turns boarding off. Then one test list and **STOP** before settlements or the Rift.

### Dec 30, 2026, 18:10 (LOCKED IN: first version of the next batch; still HOLDING while Mat tests)
- **Seed ships:** founding a colony never costs the ship, even if everyone goes down (it waits in orbit for a crew); it can ride alongside again after founding; it needs the exterior relay array to be a relay point, and so do flying headquarters ships; stations stay automatic; a permanent relay can be built where a parked ship is the only relay point; Break up stays, with wording that lists what you get and lose. Turning a ship into an advanced settlement is on the roadmap.
- **No free array for ships already parked.** *Why:* the only seed ship in the game is Mat's, and he'll mount one himself. *Replaced:* Claude's suggestion to grant it.
- **Testing and pushes:** each version is its own commit with its own number, gets a quick check of the areas it touches, and is saved to a side branch on GitHub. One full test at the end of the batch, then all of it goes to `main` together. If the fault is in a test and no game file changed, rerun only that section. Changes to saves or the hub still get the full test and their own push. *Why:* repeat full tests were about four of the six hours for v0.366 to v0.368. *Replaced:* a full test before every single push.

### Dec 30, 2026, 17:50 to 18:00 (seed ships, relays and testing; scoping, NOT greenlit)
- **Mat wants:** seed ships need the exterior relay array to be a relay point, not automatic. Stations stay automatic. Founding a colony must leave the seed ship whole and able to fly on. Breaking it up can stay, but the game has to be clear about what it does; turning the ship into an advanced settlement is maybe later, not now. *Why:* the array exists now (v0.272), and there's little reason to break up a ship that can be reused.
- **Found in the code:** founding already leaves the ship whole. But if nobody except the captain is left aboard, `seedsTick()` counts the ship as lost and deletes it. A founded seed ship can fly, but `seedRejoinWhy` and `seedComeAlong` refuse to let it ride alongside again. Any parked `localSt` vessel is a relay point (`relayPoints()`), headquarters ships too. `canBuildRelay` and `colonyRelayWhy` refuse a permanent relay while a ship is the relay point.
- **18:06, Mat is on board with most of the seven changes** (founding never costs the ship; it can ride alongside again; seed ships and flying headquarters need the array; ships already parked get it free; break up stays with clearer wording). He asked what number six meant (a permanent relay can be built where a parked ship is the only relay point), so that one waits for his yes. Still holding.
- **Testing, proposed:** go back to the earlier rule (quick check per version, one full test per batch before it goes live), and rerun only the failed section when the fault is in the test and no game file changed. Mat wants enough testing to be safe, and none that's wasted.

### Dec 30, 2026, 10:51 to 10:54 (GO for v0.366 to v0.368, then stop before boarding)
- **Order:** v0.366 Menu fix, readable moves, blowing out rooms, walkable blank floor, outlines; v0.367 the Ready Room and widescreen setup; v0.368 movement, then the action pass. One test list, then **STOP before boarding (stage B)**; he tests first.
- **Boarding fights (for stage B): lead them yourself, or let the team handle it,** or hand over the rest partway. The simulated fight is the real one, played by the game with the same people, gear and odds, with a report, and can be watched.
- **Playing pays more, from what you do** (more caught alive, side goals, more salvage, more experience), not a flat bonus. The main result is the same either way. *Why:* nobody who can't or doesn't want to play these fights should lose anything important.
- **Everything that moves is animated:** breaking in and climbing through, leaving with what they took, the rescue line, picking up and carrying, charges, doors, being cuffed and led off. *Why (his words):* "animations for people coming and going or whatever we would need."
- The Menu bug was from the title screen, as found.

### Dec 30, 2026, 10:12 to 10:36 (away teams after v0.365; HOLDING, scoping)
- **Verdict on v0.359 to v0.365:** away teams are "an improvement" and fun; the card games, Hot Dose, pool and their action shots are "really amazing". Keep that approach.
- **Moves must be fully readable:** shorter wording on the buttons, and a full card while picking a target.
- **Blow the room out** stays visible, greyed out with the reason, and the rooms that can blow are marked. *Why:* he couldn't find it.
- **Blank floor is walkable in away-team fights only,** with some crates for cover. First-person walking on the ship stays on corridors for now.
- **Furniture never blocks a square** (Claude suggested big pieces should; he was worried some rooms would become impassable). Instead: an outline on anyone hidden, and the furniture in front fades.
- **The Ready Room** (widescreen, mockup approved) replaces the small pop-up: the team in 3D, what each one does in plain words, about six choices when swapping, one-tap teams, gaps pointed out, saved teams. Mockups: made up in the chat, Dec 30.
- **In the real game** the mission sets where, how many and why, and difficulty is a setting; the player picks people and gear. The full setup lives on in the training room.
- **When raiders board:** the On call team, plus anyone already in that part of the ship. *Why:* where people work should matter.
- **Teams are five** for now; smaller when friends join.
- **An action pass** for both the fights and the Ready Room, along the lines of the card tables: never while choosing, a switch, and Show me now.
- **Bug he found:** the Menu button does nothing in the away-team prototype. Cause: it only fails when a prototype is opened from the title screen, where the screen the Menu borrows doesn't exist yet. Affects every prototype opened that way. Fix with the next push.

### Dec 29, 2026, 23:06 (GO for the overnight run)
- **GO for all seven, in this order:** away teams 1 to 3, smoother big ships, card games, roulette and slots, pool. Each goes live as it passes the full test. Then one test list and stop, before boarding.
- "It doesn't matter how long it takes, so don't rush anything." Stop for a problem or a question that needs him.

### Dec 29, 2026, 23:02 (overnight list; HOLDING for his go)
- **After the three away-team pushes, in order:** smoother big ships (the daily freeze); card games in full 3D with an action pass; roulette and slots in 3D; then, if time allows, the pool table's light and detail pass plus an action pass. Rules, bets and odds don't change.
- **Small comforts wait** (log filters, picker counts, following a person).
- Hot Dose: he wasn't sure. Claude's recommendation is to leave it, since it got its new look and cutaways in v0.341.
- Pool is last because it can wait if time runs out; he put the card games ahead of it.

### Dec 29, 2026, 22:55 (away teams, round five; everything below agreed, HOLDING for his final go)
- **Friendly fire:** fire, blasts and thrown crates hurt our own people on Standard and Hard, not on Cozy. The game always shows who's in the danger area before you confirm.
- **A stun never costs a whole turn:** movement or the action, as in the Pit.
- **Roles come from each person's best skill;** someone good at two chooses before the fight.
- **The game pauses before an enemy only if you have a small move to use,** with a setting to turn that off.
- **Flash Doses are free in the prototype;** making them in the labs comes with the real game.
- **AutoMachs and pets sit this version out** (on the roadmap for later).
- **This version is solo and still a prototype;** built ready for friends, who arrive with boarding. Nothing touches the save.
- *For the boarding stage:* damage to our own ship gets repaired by the crew afterward, kept cheap (Claude's suggestion; he agreed to the list without changes).
- **Trailer and tutorial films wait** until the things they show have settled. He asked what else could be added overnight after the three pushes.

### Dec 29, 2026, 22:48 (away teams, round four; plan agreed, still HOLDING for his go)
- **The turn system is agreed:** one person at a time in a visible order; movement and one action in any order, happening at once; small moves anytime, even between turns; enemy places fixed, we pick who fills ours; friends whose turns are side by side play together.
- **If a friend's move spoils yours, you pick again and lose nothing, and the game says plainly what happened.**
- **Slower, clearer playback with a readable log,** about the pace of other turn-based games. *Why:* people are waiting on the fleet sheet anyway, so the wait should be worth watching.
- **Order agreed, one run:** 1) turns and clearer screens, ship section, camera, pace; 2) roles, throwables, hazards, statuses; 3) mutation powers, Flash Doses, more arenas. Then stop, before boarding.
- *Asked, open:* whether fire and blasts hurt our own people.

### Dec 29, 2026, 22:42 (away teams, round three; still HOLDING)
- **Yes to everything in Claude's 22:30 scope he didn't question:** fight powers from exposures, statuses from our lore, Flash Doses (a temporary mutation carried into a fight; replaces a big inventory), pulsing targets and a banner for moves that need a second pick, long battles.
- **Glassform and Parasitic powers need to be better.** Sensing enemies through walls is pointless, because the player already sees every enemy.
- **He likes the turn system** (move and act in any order, small moves anytime, we pick who fills our turns) **but it's not decided yet;** he asked how friends playing side by side works.
- He enjoys making multiplayer work through Google Sheets; a server is only a someday idea.
- *Open:* whether roles, powers and Flash Doses come with the first rebuild or right after. He leans on Claude's recommendation.

### Dec 29, 2026, 22:30 (away teams, round two; still HOLDING, scoping)
- **Difficulty agreed.** Cozy: nobody dies, downed people come home hurt, missing people can always be found. Standard: downed people can be saved in time, left behind means missing, a cold trail means gone. Hard: the same with less time, and people can die in the fight. **Existing saves start on Cozy;** changeable anytime.
- **Long battles are fine.** No reflex timing is expected, and players like big fights if the content is interesting. *Replaces* Claude's idea of cutting fights to 4 to 6 rounds. Balance may still change.
- **Waiting for friends is fine if it's no slower than our other fleet games,** and best if the wait has something to do, which is what small moves were for.
- **Borrow from Baldur's Gate, with our own spin.** Move and act in any order is what he expects.
- **Powers, statuses and names come from our own lore** (exposures and mutations). First versions are fine; he'll tune them in the Builder.
- **Wants:** temporary mutations for a fight instead of a big inventory, and real mutations giving fight powers.
- **Moves that need a second pick must be much clearer** (glow or pulse); he may have missed one.
- *Open:* the turn system itself.

### Dec 29, 2026, 22:15 (away-team prototype, his first round of notes; HOLDING, scoping)
- **He likes it:** the graphics, the simplicity, enemies dragging people off, choosing the order his team acts in, the small step. "A really great start."
- **Problems he hit:** too much running and too few shots, worst on his own big ship; everyone has nearly the same moves; hard to see where he can move, where terminals are, and who can see whom; the camera doesn't follow to the next person; odds change before the shot happens; captions too fast and overlapping; "Clip on" seemed not to work; one turn to save someone in space.
- **Wants to scope:** a more Baldur's Gate 3 style turn (one at a time), a sprint, unique moves by role, area attacks and longer-lasting items, things in the room to shoot, statuses, dragging people himself, only part of his ship as the arena, enemy portraits with health and order that he can tap, more sample arenas, slower and more dramatic playback. An action pass comes later, once the gameplay is right.
- Nothing taken from the original SPACED game beyond its world. **Stage B (boarding) waits for these fixes.** Open from 18:42: what Cozy, Standard and Hard do, and which his save starts on.

### Dec 29, 2026, 14:08 (alien bodies and the Ark; HOLDING while Mat tests v0.347 to v0.356)
- **Alien crew are never made to wear clothes.** They can go without, wear something of their own people's, or be dressed by the player for fun (a lab coat, glasses). *Why:* they aren't humanoid and may not want or need them, but dressing them up is fun. *Replaces:* "wear fitted clothes" for every alien (Dec 28).
- He suggested a few colors or designs of armor per people, shaped to their body. Details still being scoped.
- **Liked:** the station is found, never moves; its six sections are a mix (about three away-team fights, two without fighting, one mostly an Echo, one ship battle to get in), not six fights.
- **14:20: mixed bodies must be able to dress too:** clothes fit everybody in some way, part by part. He can always overrule what an alien chose; a few grumble, no penalty. **Earned marks: yes, if it isn't much extra work,** quiet enough that players may not notice at first.
- **Agreed (16:39, by going ahead):** natural covers only the non-human parts of a mixed body; human parts stay dressed, and children stay dressed in the parts that are human.
- **GO, 16:39: both alien pushes in order (v0.357 trials, Volatile, monsters; v0.358 wardrobe, marks, suits, fight movement), each live once it passes the full test. Stop before boarding,** or for anything that needs him.
- **Alien bodies can be built while he tests,** once scoped and he says go; not put live until he says so.

### Dec 29, 2026, 10:29 (GO: endgame stage A, nine steps, no stop until boarding)
- **Order:** 1 intel with the Landfall wormhole and faint barrier; 2 Take Command for fights the Gale is in; 3 captures; 4 saved teams, On call, Temp crew; 5 away-team prototype (tell Mat, keep going); 6 ship models; 7 refit screen; 8 parts in use, and Take Command for fights with only fleet ships; 9 the Elsewhere. Then CAM's answers if there's time overnight.
- **Each version goes live once it passes the full test, with a message to Mat;** he is testing meanwhile, saves, and refreshes when ready. *Replaces* holding versions until he's offline. His bugs are fixed between versions; anything that risks a save first.
- **Stop before boarding (stage B),** which waits for his verdict on the prototype. New test stop after boarding too. Stop sooner for anything consequential.
- **The trailer is made last, after the Eye,** so it can show the Rift, the station and time travel.

### Dec 29, 2026, 10:19 (order questions; still HOLDING)
- **The Elsewhere must not hold up gameplay;** Mat asked to split it from saved teams, On call and Temp crew, and to test one thing while the next is built. He leaves the order to Claude unless he insists.
- He hopes to reach the away-team prototype before tonight, so the overnight pass can be scoped and run too.

### Dec 29, 2026, 10:10 (endgame scoping, round eleven; still HOLDING)
- **No new menus where we already have one.** At the station's helm the screen is the same as on any ship (top bar, tabs, deck row, Look/Build row, Vessels button), with its own rooms and numbers. The station and the First Ark are one vessel. Only things where time stops (fights, Rift missions, Echoes) have their own screen, built on the battle and Pit layouts. Mockup menus were stand-ins.
- **The Elsewhere is a walk-in 3D room** like the Game Room, with things to do and the same controls. First scenes: an American street on a summer night, the beach, the training deck, the jungle. Rome later.
- **Ship designs liked. The cold trail, one shared Hollow, the order, the tease at Landfall and the admin test buttons are agreed** ("anything I didn't mention is because I agree").
- *Open:* pushing live as it's built, or holding versions in `next`; he's willing to test carefully and save often.

### Dec 29, 2026, 09:56 (endgame scoping, round ten; still HOLDING)
- **Scale:** the spiral is the giant, the First Ark is the smaller ship stuck in it, in every view. The spiral doesn't need more decks; the Ark has several and can also grow outward. Deck view redrawn with dozens of chambers.
- **Story text goes in as flagged placeholders Mat rewrites in his Builder,** even if art has to follow later. The Elsewhere's scenes should be editable by him too.
- Loved: ships held at the station by living branches; the wrecked Ark being restored.
- *Mockups to approve:* eight ships for everyone else, our three ships redrawn, the new deck view. *Open:* the cold trail, shared Hollow, the build order.

### Dec 29, 2026, 09:41 (endgame scoping, round nine; still HOLDING)
- **The station's split is approved:** First Ark half for ordinary living, Hollow half for the strange rooms. **The Ark must look centuries old, be far bigger than the Gale, and be wrecked when found,** so players clear and prepare it. Same rooms in different, older colors is enough. Fleet ships are seen docked at the station.
- **Temp crew:** when the person they cover comes back, temps go to basic rooms as extra hands until needed again. Away-team members can be taken off duty.
- **No drop-downs in battles or anywhere they'd creep back in;** turn-based screens use buttons like ship battles, the Pit and racing. In refit, the installed-parts list is only for removing parts: a Remove button, then the parts as things to tap, highlighted on the ship.
- **More ship designs for everyone else in space: yes.**
- **People taken from our ship are held as long as people taken from settlements** (30 game days, `colonies.json` raids.holdDays).
- *Open:* one shared Hollow or one per galaxy.

### Dec 29, 2026, 09:20 (endgame scoping, round eight; first mockups seen; still HOLDING)
- **Approved looks:** the ancient station outside and inside (walking on walls and ceilings), the away-team board, the refit screen. Refit opens from Ship → Fleet → Refit; a fold shows the installed parts as a list.
- **Every other ship in space gets proper models too** (traders, Poignant, shuttles, raiders, tenants), in the same style as the Gale and stations.
- **Fights you play yourself don't pull people from their jobs** (time stops, or an hour or less passes). **Missions you send people on do.** Wanted: a temp crew job the personnel officer uses to cover posts while people are away.
- **The map:** an irregular glowing barrier round the cluster, drawn in as sensors reach it, with a different color for each region; the Shallows round it and the Deep Reach as a bulge to one side. Nothing already found moves.
- **One station per fleet; the captain may join away teams.** Mat composes the station's music (leave a place for his file).
- **Raiders who board have a visible goal** (steal, take people) and play it out on the board; some run with it, some fight to the end, and they can be chased.
- *Open:* how stunning and killing work; what living on the station means; the station's own system.
- *New mockups to approve:* the station's deck view, the star map, planning a mission with intel.

### Dec 29, 2026, 08:42 (endgame scoping, round seven; mockups now, no code changes)
- **In the past you can also leave an AutoMach** (found ancient and fully aware in the present) **and teach a people one thing** (medicine, flight, music, war or peace).
- **New materials:** Shearglass, Quickbone, Deepseed.
- **Undoing a change to the past:** people from that world who joined your crew stay, the only ones who remember it.
- **Finished versions wait on a separate GitHub branch, `next`,** which the live game never uses, and go live when Mat says he's offline.
- Mockups approved to make: station outside and inside, an away-team board, the craft refit screen.

### Dec 29, 2026, 08:35 (endgame scoping, round six; still HOLDING)
- **Settlers left in the past are long gone when you return;** their descendants have multiplied and evolved from the world's exposure, breeding and genetics, so who you send matters.
- **Grafted rooms agreed:** the Heart, the Nest, the Maw, the Dark Garden, the Graft lab, the Chorus.
- **Trade-offs on changed worlds agreed:** more of one resource can mean less metal.
- **Wanted: one or two more things to do in the past that change the present.**
- **Once fleet craft have 3D models, every picture of a craft is a picture of that real craft,** as crew photos are now (cards and anywhere they're shown).
- **Fourth mockup:** the inside of the ancient station.
- **Order:** settle these questions and the Shallows numbers, then mockups, then building.
- **Pushes wait until Mat says he's offline;** finished versions must be kept somewhere safe until then.

### Dec 29, 2026, 08:25 (endgame scoping, round five; still HOLDING)
- **Terraforming happens only through the past, as an endgame treat.** Present-day terraforming may come much later. It must be robust: more species, more resources, better conditions for settlements already there, all felt in the present.
- **Names for now:** the Elsewhere on your ship, becoming the Elsewhen; the rest of Claude's first choices too. They may change.
- **Grafting can save a dying crew member who agrees,** and makes them one of the Grafted (cyborg people).
- **Grafted rooms need better ideas.** The dream-sharing quarters are out; the airlock one was weak.
- **The fleet craft builder is the refit screen,** where it is now: craft start from a template as today, then refit shows a real 3D model; parts are added to a set number of slots and place themselves. Reuse the Gale's outside parts and names.
- **Mockup list:** the station outside, an away-team board, the fleet craft builder.
- **Mat tests while Claude builds,** so he will be in the game.
- *Asked, open:* should grafted rooms, people and that part of space have their own exposure type?

### Dec 29, 2026, 08:09 (endgame scoping, round four; still HOLDING)
- **Station rooms get one look and one version: fully alien.** A second style per room could be an add-on much later. *Replaces:* the Ark-or-Hollow choice for each room. Walking on walls and ceilings: yes.
- **Wanted: bring the ancient technology home.** After the station is won, some rooms and labs on the player's own ship can be upgraded with it, at endgame cost, with new functions and trade-offs. Which ones is open.
- **Time travel can be repeated without end:** the only limits are recharge time and maybe a little of one Rim material.
- **The door between station and ship is open:** he already takes the helm of any vessel without one, so it needs a better reason or a different form.
- **Cyborg or biohybrid people** may come in through the Ark, as a bridge between the cyborg animals and AutoMachs. Open.
- **The slow terraforming step needs its own scope;** he is nervous about it.
- **"The Elsewhere" is liked but says nothing about time;** he wants more names. Minor moves per person follow what works in the Pit and racing.
- Anything he doesn't mention in a reply, he probably agrees with (his words).

### Dec 29, 2026, 07:51 (endgame scoping, round three; still HOLDING)
- **Yes: the endgame is travel through time, using the Eye.** Releasing animals, planting or founding something in the past and seeing the result now is also the way into terraforming. How much and how often is still being scoped.
- **Yes: the First Ark crashed into a living alien thing** (story text is Mat's).
- **Yes: downed, then missing, then lost** for crew in solo play.
- **Living ship rooms** (organic and mechanical hybrids), Rim crops and ancient DNA: he loves them.
- **Every ship can build the holodeck-style room early** (cozy scenes, training for away missions); the station adds to it later. **It needs its own name, not "holodeck".**
- **Away teams are named, saved teams** you build, train and send, made of your real crew; you control each person in turn. Smaller teams when more people play. Defenders place people (and maybe traps) first; attackers choose where they break in. Cover, breaches that suck people out, engineers at terminals, surrender or run: all wanted, amounts open.
- **Mockups come after the scoping and before building.**

### Dec 29, 2026, 07:28 (endgame scoping, round two; still HOLDING)
- **Agreed direction, details still open:** four Rift pockets; away teams get their own prototype first, like battles, the Pit and racing; fights can happen on the player's real ship layout; most boarding is on other ships (generated layouts, the big story ones made by hand).
- **Take command is chosen while planning a mission;** pop-ups only for attacks the player didn't plan, with settings to quiet them.
- **Resonance pressure may rise per round.** Minor moves should be their own small game while waiting, as in the other turn-based games.
- **The ancient station:** win it back section by section; it should feel alien and give new kinds of abilities, not stronger versions of old ones, and not faster travel anywhere; the shared side matters most.
- *Undecided:* crew dying on away missions (Mat leans no, but says almost nobody ever dies); a push to make the game more challenging and consequential; a holodeck room (cozy scenes with friends, training, reliving the Ark's past).

### Dec 29, 2026, 07:01 (v0.341 to v0.346 live, Mat testing; HOLDING, scoping only)
- **The overnight run (CAM answers, film library, new films, trailer) is aimed at tonight,** after a last scoping.
- **Endgame batch brought over from the scope chat, not final:** battles in the main game, fleet craft builder, battle circuits, away teams, the Rift, the Outer Rim, the ancient station. To be refined together; anything in it can change.
- **Captures must not be limited to fights you command yourself.** Mat likes how capturing works now; commanding could give better odds or a better catch instead.

### Dec 28, 2026, evening (Claude's calls during the run; Mat can change any)
- **Icons are a font** that draws the emoji already in the text, instead of editing about 2,000 labels. *Why:* nothing can go missing, and drop-downs get them too. Coloured dots stay coloured.
- **On a phone, the live view waits behind a pop-up.** *Why:* it covered buttons. On computers it still floats on top.
- **The main menu keeps Fleet for new players, greyed out,** though the mockup left it off. *Why:* nothing is to be removed.

### Dec 28, 2026, 17:38 (GO)
- **GO for the run:** Hot Dose; battles, ship events and the live view fix; main menu and logos; every panel, tab, pop-up and icon; each pushed live as it passes the full test; then stop for Mat to test. "Be careful with the menu pass and that everything we currently have gets carried over." Restore point: tag `restore-v0.340`.

### Dec 28, 2026, 10:47 (after testing v0.328; still HOLDING)
- **Yes:** size, food and sale value on herd and pen cards, folded so the screen isn't crowded; queue as many upgrades as you can pay for; a Born here list for tank babies; a pop-up about the old parent on Make it a parent.
- **No trade-offs for the phone:** fixing taps and screen flips must not lower graphics or data in the main game. If something needs major rework, handle it on its own.
- **All animals stay managed in one place**, the Animals screen, wherever they live.
- **Later, together:** selling live animals on the market, then balance (pairs against herds, bay space).

### Dec 28, 2026, 10:52 (still HOLDING)
- **The Lumari and Cindrak baby already in the tank stays as it is.**
- **Young animals stay young in herds:** half meat and no breeding until grown, automatic slaughter takes adults first. Animals born in a herd still arrive grown.
- **Swimmers live in Aquaculture,** same space, Mk levels and care as a husbandry bay; land and water mixes can live in either; nobody loses animals; all managed in Animals.
- The batch as listed (four fixes, old-parent pop-up, smaller holes, A, B, C, D) is the plan to aim for. No go yet.
- Waiting on Mat: whether crossbreeds vary (shape, where they live, size) and how much the player steers it.
- 10:59: **yes to "smaller"** next to today's "bigger" goal. Steering and homes still being scoped.
- 11:07: **yes to all of it.** Crossbreeding is chance, splicing picks shape, home and size (likely, not certain), breeding pens steer both afterwards; a "Lives in" choice for herds that can live in more than one place; Aquaculture copies the husbandry bay (space per Mk and per room, breeding pens). In the batch after D. No go yet.
- 11:14: **agreed with the aviary and the three terraforming steps as described** (terraforming gets its own scoping when we reach it). Still HOLDING.
- 11:28: **yes:** a baby with no room waits 30 days in a crate, then goes to the freezer, or is sold if that's full. **Yes:** upgrades are paid when queued and build one at a time in order. Old herds may keep one-off oddities. Parts go wherever Claude thinks best in the batch. **No stop after v0.332:** Mat is at work with the game closed at home and tests later; run the whole batch unless something needs him.
- 11:38: **keep natural home as described** (not a slot; only a second home is), tweak after he sees it. **Yes to closing the gap** where wild animals' uses do nothing. **Players must be able to tell when something is broken down into something else.** Don't lean on textiles or the market yet; trade gets its own revamp later. A changed animal is not the same breed any more.
- 11:51: **work animals are something you choose, never a hidden bonus:** set a number from a herd, or send babies and old parents; they stay in the pens and count toward the cap, don't breed, aren't eaten, wear harder than herd animals, and the player doesn't pick where they work. **Flavor names stay** (fiber, hide); every message, log and pop-up also says what it became.
- 12:01: **work animals are their own herd** (choose how many, they split off). Mat wants the herd list to show at a glance what each herd is for and what has a problem. He isn't sure about pets following owners everywhere; likes the Humanaquarium way (at home, taken for walks, played with).
- 12:12: **machine animals are cyborgs:** part living animal, part machine, clearly different from AutoMachs in looks and in how they work. A tie-in with AutoMachs can come later. The rest of the plan sounds good; still HOLDING on how old saves find the new kinds and what "no downsides" means.
- 12:17: **GO for v0.329 to v0.340** as scoped in the roadmap (work animals, pets, parts, new-kind finding rule, downsides rule and all). One push per version as each passes; no planned stops; one test list at the end, phone first. The color push (v0.341) waits for a mockup he approves. *Replaces* every "HOLDING" line above.
- **Progression:** new life on worlds already scanned is the kind of thing that sends players back out and makes relays worth building. Use it in the progression pass.
- Earlier note, now settled above: an aviary for flyers. Later idea: released animals that live on, and terraforming whole worlds.

### Dec 27, 2026, 16:47 (look approved; HOLDING on order)
- **The new look is approved for the ship's outside and the star map,** as mocked up in `docs/archive/mockups/outside/`. With the garage, Pit, crew and deck mockups, that's a green light for the look of all the 3D. *Why:* he loves the mockups and trusts we're on the same page.
- **He expects small visual notes as he plays,** and can't test every room and part first. Back-to-back visual passes with fewer stops are being discussed; colonies and menus left out.

### Dec 27, 2026, 14:12 (match timing and the garage; still HOLDING)
- **Matches: a short shared countdown before each replay**, so everyone starts together, even though the host waits longer. *Why:* the host's replay was finishing before the other player's began.
- **The garage looks like the ship's Workshop**, not a clean showroom: live, animated 3D with sparks and steam. *Why:* it ties racing to your ship. Tried in the prototype first; mockup before building.
- **Garage mockup approved as it is (14:34).** Build it with that animation style and layout. The prototype keeps every part open; the real game is a separate scope (buying parts, your own builds as presets, Mk levels and fairness).
- **Original runner presets get touched up** to match the new ones (14:39): more pieces, third color and markings, using the parts we have.
- **Overnight run: push each version live as it passes** (this run only; Mat and his partner are asleep and test in the morning). *Replaces, for that night, asking that both games are closed first.*
- **Tutorial films:** straightforward, a little goofy and entertaining.
- **New look approved for the whole game (15:29)**, from the crew and deck mockups, losing the black ink outlines. *Replaces:* the cel-shaded look from v0.3. *Why:* people, clothes and rooms read much better, and it's closer to a professional game.
- **The deck view moves up to right after people.**
- **GO at 15:33** for the graphics roadmap in order, stopping at each STOP or if a question comes up.
- **One set of models, the new ones.** A Light switch in Settings only turns off shadows and reflections and simplifies shapes. No Classic option; a restore point covers going back. *Why:* nothing has to be drawn twice.
- **Full-blooded Thallin, Cindrak and Lumari keep their own non-human shapes**, with joints and feelings of their own; spliced bodies as decided for v0.314. Aliens and mutations are their own push between people and the deck view.
- **Saved crew get gently varied body shapes** (faces, hair and clothes kept); captains are left alone.
- **Faces show feelings and moods, and what someone is doing**; walks keep showing age, mood and sickness. **More body variety** (heavier, thinner, taller, shorter), with the character creator rebuilt in the new 3D at the same time.
- **An overnight run** of tutorial films and CAM answers is Mat's idea for a night he can't test; scope it with him first.

### Dec 26, 2026 (Mat's first test of the Dec 24 run; GREENLIT 14:13: build tuning + Take off, two arenas, runner builder, multiplayer in a row; STOP before circuits)
- **Hooking someone who can't be moved reels you to them**, on purpose, as a real trick.
- **Next two Pit arenas: a foundry (conveyors, ladle, crane hook) and a trash compactor (closing walls).** Each needs its own unique hazards; more arenas later for the circuit.
- **Take off for winged robots: try it.** A move, not midair spots: hover over your own spot until the end of the next round; floor hazards and most ground punches miss; guns, hooks, nets and leapers still hit; a net or hook slams you down; stronger dive bomb; costs heat, not twice in a row. Built v0.296. Why: midair spots would mean reworking every arena, and he likes the pro wrestling feel.
- **Order:** Claude's call. Take off comes before the new arenas so they're designed around it.
- Hover robots get no version of Take off (floor-hazard specialists; wings stay unique).
- Multiplayer turn timer: host button plus optional 1 or 2 minutes, off for testing.
- **Circuits are held for both games:** they need scoping and working into the game with progression in mind. Everything stays in Prototypes for now.

### Dec 27, 2026, 12:09 (after v0.310; GREENLIT: four pushes)
- **Four pushes in a row, then one test list:** v0.311 bug fixes and the amber helm pill, v0.312 one people search everywhere, v0.313 supplies by ship, v0.314 spliced kids (ward choice, body shapes). Mat is playing v0.310 with his partner while this is built.
- **Courier:** 50 credits plus 5 per light-year. **Donor parents saying yes** to a tank child: about half, up to three in four if kind, down to one in five if cold.
- Every spliced child: living donors aboard decide first, else the Wardroom. A couple takes their child home. The captain is asked. Children already with a parent stay.
- Alien shapes for alien × alien; Upright costs extra. Other shapes wear no clothes for now; trials, monsters and altered clothes for them come later.
- The helm bar becomes a pill in empty space; nothing else may move.
- **Claude's calls while building (Mat to confirm or change):** a station moving itself still creeps along, relays are for its craft; donors answer in 1 to 4 days, the captain has 14 and no answer means no; three or more children at home halves the odds; a donor who said no can still be picked as guardian; couriers are never raided, craft can lose cargo but never the craft or its crew.

### Dec 27, 2026 (Mat testing v0.305)
- **Put the five exposure fixes on the roadmap,** plus whatever else turned up in the same talk ("Animals and labs, round two"). Greenlit 9:47.
- Mat expected this loop: expose a herd as far as you're comfortable, babies are born with some or all of it and are steadier, then expose the babies further. Today it happens inside one herd and only halves the strain.

- **Breeding pens** : herds produce, a chosen pair improves; levels 4 and 5 come only from breeding; one pen per husbandry bay, two at Mk III; one Pick a pair button. Details in roadmap.md, "Animals and labs, round two".
- **GREENLIT 9:47:** five pushes in a row (lab fixes, chart and preview, breeding pens, people, monsters), then one test list. Training films wait.
- **People:** an edict with pay for volunteers; a volunteer is open to anything; nobody under 18; brig prisoners and our own lawbreakers can be forced, at a cost; perks added on top of what mutations already do; the lab stops at 3 and children can be born at 4 and 5.
- **Monsters:** anyone can go Volatile, on missions and in settlements too, the captain included, always with a warning first; children never turn; people are never sold, animal monsters can be; monster DNA is banked by itself apart from the original; old saves get a one-time popup.
- **Claude's calls while building v0.310 (Mat to confirm or change):** someone expecting a baby doesn't turn until it's born; a sealed room holds about two days; strain settled in the med bay stops at 4 in all; a clone from monster DNA wakes half way back; a caught animal monster goes in a cage, not straight back to the herd; animals nobody catches are still put down by security after a few days, people never are.
- **Mutation chart:** blank for new players, "reveal all" setting off by default, credit for what a ship already studied or used.

### Dec 26, 2026, evening (splicing people; scoping, NOT greenlit)
- **Any DNA on file can be spliced, no permission needed.** People can have feelings about it.
- **More than two species over generations: yes.**
- Mat likes the part-by-part plan with some chance in it; still scoping.
- **The kids' dormitory is called the Wardroom.** For kids with no living parent, or whose parents live on another ship or colony.
- **Herd repair:** on load, fertile animals of one breed with matching mutations combine; sterile ones and different mutations stay separate, with a Combine herds button.
- **An alien people's feelings about you shift a little when you splice one of theirs,** up or down depending on the people.
- **Combining herds:** mutations average by head count (bigger herd counts more), shown before you confirm; you choose how many animals to move. Mat likes it as a fair way to join two mutation lines.
- **Guardians:** family in every way but blood; usually live apart. If the player doesn't pick one, people the child spends time with volunteer. Close guardians ask to adopt.
- **Adoptions come up naturally and the player approves them,** the way fleet service applications work, with a setting to let them through automatically.
- **Animals in the DNA vault get a picture and a line of information.** Don't move or rework the menu.
- **Cloning a mutated animal costs more:** one extra exotic per mutation level.
- **Animal DNA is saved automatically, never by hand,** and must not fill the vault with every in-between version (replaces the "save this herd's DNA" button idea).
- **Wards who grow up are treated like any other civilian aboard** (rescued, picked up, freed from prison). They live and work on the ship; no special "join or leave" moment at 18.
- **Four groups aboard: Fleet, Residents (today's civilians), Passengers (new), Visitors.** Nobody vanishes: they leave by a stop, a shuttle or our craft. Residents give notice; you can refuse, at a cost (resentment, word gets round, CAM's trust).
- **Job rules don't change.** Mat doesn't want assigning redone or balance upset: residents keep the jobs civilians have now, fleet-only posts stay fleet-only.
- **Every group gets full cards you can view, search and act on** (offer jobs, captain's hand and orders), from one easy place. No tenth Crew sub-tab.
- **The Service tab moves into Crew → People** (under Fleet), so Crew has eight sub-tabs.
- **DNA:** automatic for anyone living aboard or staying overnight; day visitors only when asked from their card.
- **Homes (direction agreed, details in scoping):** people should need a place to stay, with more than one kind of home, rent set by the captain, and the captain able to put people in crew cabins in emergencies. Civilians doing ship jobs stays as it is.
- **No home means tired and unhappy, never in danger. Rent is one rate per type of home,** not per person. Mat also likes rent as something for residents to spend money on.
- **Go for all six pushes in a row** (fixes, herds and breeds, splicing, who lives aboard, homes and rates, kids), then one test list. *Replaces:* stopping after the homes push.
- **Claude's calls while building the six (Mat to say if any feel wrong):** starting rent 2 credits a day and nobody already aboard loses their bunk; two weeks behind on rent costs a home only if the captain picks that rule; volunteers step up after about a week without a guardian; a guardian must be 21 or older; guardians ask to take a child in after at least a month; "taken in" is the wording on screen for adoption; AutoMachs can't be guardians.
- **A new mutation must not make a new breed by itself.** Mat wants an easy, clear way to turn a herd into a breed, plus splitting, combining and naming herds.

### Dec 22, 2026 (the new main chat)
- **Racing and Pit plan, agreed (Dec 24; Mat said go: build all four batches in a row, each pushed live as it passes its full test):**
  - *Order:* racing fixes, replay banner, colours and rubble; Pit rules; a shared camera and replay system, then the Pit show and crowd; runner builder; multiplayer; circuits and new arenas.
  - *Hazards:* being thrown into hazards often is fine. *Why:* that's the fun of the Pit.
  - *Crowd gifts:* the player holds them and uses them when they like ("for now"). *Replaces:* gifts used the moment they land.
  - *Ship battles* get the same action pass later (on the roadmap): visuals only.
  - *Agreed picks:* Pit duels of about 6 to 8 rounds; replays only for knockouts, big throws and finishes, skippable, with an off switch; racing rubble slows you or forces a detour but never knocks you out; the captain's own crew in the Pit's front row.
  - *Stunned or thrown robots* lose their movement or minor moves, never their whole turn. *Why:* sitting out a turn isn't fun.
  - *Combos:* one move leaves a robot in a state (stunned, down, staggered) and another takes advantage of it. Nothing to memorize.
  - *Robot builder:* the Pit keeps using the same build menu and the same parts as working AutoMachs. Parts that are only for work are fine.
  - *Parts:* every Pit part is open in the prototype so Mat can test. Locking parts in the real game (Pit wins, engineers) is on the roadmap.
  - *Testing:* Mat wants to test the whole run (racing, Pit rules, Pit parts, the show) once it's all done, not batch by batch.
  - *YouTube:* an Open on YouTube button and a short VPN note. No YouTube sign-in option for now. *Why:* it costs players privacy, is unreliable on iPhone, and the cause is probably Mat's VPN.
  - *Settlement-built ships* live at the settlement once finished and are never assigned to the Gale.
- **New main chat:** the old chat is finished and won't push again. Only the new main chat pushes. `restore-v0.290` marks the last version before it.
- **Testing:** a quick check per version for the areas it touches, and the full test once per batch of 3 to 5 versions, always before anything goes live. *Why:* the full test took 45 minutes per version, longer than writing the code. *Replaced:* the full test before every single version's push.
- **Test checklist archived.** Claude posts 5 to 10 things to try in the chat after each batch. *Why:* it had over 1,100 boxes, none ticked, and grew with every version.
- **Splitting, first batch (v0.291):** Records, Money breakdown, Pit and racing screens, AutoMachs, Animals and labs, portraits and icons, the look editor. *Why these:* cleanly separable, and the Pit and racing are next. *Left alone:* colonies (tangled with the star map, and may move to ship-style building), stations and seed ships, the simulation.
- **Versions:** changes a player can see get one version each, in batches. Behind-the-scenes work is one version for the whole job, with save points (commits) inside. *Why:* separate versions for invisible work add paperwork, not safety. Splitting the simulation or stations would go back to one push at a time.
- **File sizes:** big new features start in their own file. Existing screens move out of `js/ui.js` only when we're about to work on them, starting with a small trial; one move per version, no other changes in it. Stop if the trial doesn't clearly help. `js/sim.js` stays whole unless it causes real problems. *Why:* safer edits and smaller tests, without a long risky project.
- **What the game is for:** Mat wants people to talk about how immersive and interesting it is. The huge amount of content is a feature: side games like the Pit and Hull Running belong, the way KOTOR's do, as things to find in the world.
- **Unlocking:** players should earn systems, at least through the tutorial (idea: a broken scanner, or being stuck at Landfall). Roadmap; scope it after more testing. *Why held back until now:* gates get in the way of testing, and rooms and resources already gate a lot.
- **No fixed ending.** Mainline story missions Mat writes, some bosses and basic goals come after the game is fully working, maybe once there are players.
- **Phone:** optimise for desktop, keep phone working, do a proper mobile pass later. A phone companion app is on the roadmap as its own thing, not a replacement for the iPhone build.
- **A test version** to try builds before they go live: roadmap.
- **Order:** HUD and menu polish and the unlocking pass come further down the line; features first.

### Dec 22, 2026
- **Captain's clothes in 3D rooms:** you keep whatever you were wearing when you walked in, even mid-shower with the pixel blur. The wardrobe overrides it while you're in the room, and the simulation carries on as normal when you leave. *Why:* he found it funny and it fits the sim. *Replaced:* Claude's plan to always dress you in rooms.
- **CAM banner:** remove the teal CAM strip at the top of the main game and move its lines into the CAM pill. Alerts make the pill glow with a count, the wake suggestion becomes a card in the chat, recent notes sit above the chat, and a setting brings the banner back. *Why:* frees a full row of screen, and the pill already shows what's new.
- **CAM chat:** a typing bubble (about a second), a soft chime and a short glow on the pill for new replies. *Why:* to feel alive and show something arrived.
- **🚪 Go to button** in the top bar of every 3D room. Rooms with Go to doors keep them; bars have no front door (only the Pit door), so the button is how you leave them for another room. *Why:* no room for another door in the bars, and it's easier for everyone.
- **Fleet film ship:** the "Loyalty to the Fleet" film shows the player's own ship with its current name. *Why:* fun.
- **Video messages** go on the roadmap alongside voice memos.
- **Handover docs:** this file, `START_HERE.md` and `dev_handbook.md` exist so a new or second chat can pick up without losing decisions. *Why:* the chat had grown so long (about 250 versions) that older decisions were being forgotten. Helper chats scope only and hand briefs back; only the main chat pushes, for now.
- **The showcase scrub tool goes in the repo** (`tools/make_showcase.js`). Mat's save never does.
- **Remove the one-time name swap** (v0.81 fix for arks linked before crews were rolled): Mat and his testers are past it, and new games roll their own crews.

### Dec 21, 2026
- **One TV.** One 📺 button everywhere: the top bar, next to ⚙ Menu in every room, race and fight. The Game Room's separate panel is folded in. *Why:* two buttons were confusing. Mat keeps music videos on during long passive sessions.
- **Shared rooms:** nobody owns a room's TV; whatever's playing has priority. A 🔊 Room / 🎧 Just me switch:
  - Walking in where someone's playing: you join theirs, and yours pauses, saved.
  - Walking into a quiet room with something on: it stays just yours, with a prompt to share it.
  - Someone puts something new on: on Just me you get a Join note.
  - Replacing what someone else put on asks first.
  - Leaving: yours resumes where it was.
  - Nothing restarts because someone walked in.
  - *Why:* share, never overlap someone's video, don't bombard people arriving, still watch your own.
- **A wall TV in every 3D room.** The Bridge's is over the coffee station. The Quarters' is on the lounge wall, not across from the bed, because the window frame crossed it there.
- **Fleet Films:** twelve tongue-in-cheek government PSA films, all available from the start. Each has its own scenes (Pit, AutoMachs, Hull Racing and more), scripts editable in data, a music slot and a voiceover slot per film (Mat plans an old-radio announcer voice), a placeholder march with switchable crackle, and captions always on. No CAM commentary. Films on a room's wall play only on your screen (not shared); sharing them would be extra work.
- **Seats:** nobody (NPC, player or fleetmate) takes a seat in use, and NPCs never take the captain's chair. Standing up always lands somewhere you can walk away from. People walk around furniture.

### Dec 20, 2026
- **Build order for the Dec 20 plan:** menu button in minigames, money breakdown, flight plans and map overlay, media, CAM chat, walkable rooms, then circuits (after racing and Pit notes).
- **Menu button** (⚙) on every break-away screen (Hull Running, Pit, Game Room, battles), opening the normal Menu.
- **Money breakdown:** every credit tagged by source. Ship, Captain and Crew views, periods, legit ⚖ and shady ◆ marks, graphs, and "ways you haven't tried". *Why:* so players see every way to earn.
- **Captain's pay:** set by a council law (free, modest or same). You can take less, hold pay, or borrow from the treasury and repay, with crew and council reactions.
- **Flight plans:** the captain orders each craft's stops (cancel, divert now, next, after, reorder). Take the Gale can go anywhere, with craft riding along.
- **Send from anywhere:** craft can be based at colonies, our stations and other ships. One Send button on every craft card and Fleet tile, and the auto-pick uses any craft that arrives in time.
- **CAM chat:** a draggable pill with written answers plus game-aware ones, "Not what I'm looking for" retries, and Take me there.
- **Walkable rooms:**
  - A room must be built before you can enter it in 3D.
  - Friends get a Follow prompt (lower-left HUD) when you hop rooms, and all 3D rooms on a ship you share are open to each other.
  - E to interact on desktop, tap on phone, people included.
  - No bed time-skip.
  - 3D rooms aren't scaled to deck size; the Quarters are lavish.
  - The Captain's Quarters room type becomes the L-shaped loft: aquarium (feed, tap, lights, name the fish), terrarium, free fridge reusing the bar menu, trophies, past captains, log desk, bed, wardrobe (Edit appearance), lamp, Poojectile cabinet.
  - Captain's-chair announcements affect crew mood.
- **3D maps and screens setting:** Automatic (on for computers, off for phones), On or Off. The Bridge window shows the real system you're in.
- **Workshop and robots:** the Workshop is for racers and runners; the Robotics Bay is for AutoMachs (the same robots as the Pit).

### Dec 19, 2026
- **Relays:** only the destination needs a relay; no 12-relay cap; a relay mount on any ship's hull makes it a relay point anywhere; flat 6-hour hops for now.
- **Battle daily limit** counts only fights started from the menu. Real-world fights (raiders, interdictions, distress calls) never count.
- **Media outside the Game Room:** the same TV panel works in the main game (live view).
- **Fleet Ops:** track ships that are out in Ship → Fleet (no new tab), with status on every tile and a craft card with map and orders. Armed craft at home help defend the Gale as a bonus number (one switch, no re-simulation).
- **Prototypes list:** the Scrap Pit and Hull Running launch outside the game with no save impact.
- **Going public** (thinking, not decided): Patreon or Kickstarter, YouTube dev logs, but only once new players get hooked. Polish and onboarding first, and check nothing private or unowned is in the code.

### Dec 18, 2026
- **AutoMachs:**
  - The name for robots.
  - Each Robotics Bay houses 2, with no cap on bays.
  - Their build sets their purpose.
  - They count as crew in pickers and missions.
  - They have a sentience arc: grant, deny or wipe, and a Memory Lock part.
  - Minds can be uploaded into them, and freed ones live as people.
  - Robo-pets get one Companion slot per bay.
- **Scrap Pit** (arena, turn-based or automated, non-lethal, a door in the Game Room) and **Hull Running** (racing over real ship hulls; captains only; NPC racers; tracks drawn on your own hull; 1–2 unique moves per build; pickups). Started as a prototype; Mat tested prototypes 2 and 3 and liked them.
- **Major and minor moves** (turn queue plus personal-clock moves) are the game's signature system, used in battles, the Pit and racing.
- **Game Room tone:** Red Dead-style card feel, bright Vegas slots with safe flash rates, the four-colour deck on by default, the room around the pool table, cozier decor, and sitting on couches.
- **Joining a fleetmate's bar:** a pop-up with join-now, an Invite button, anyone can start a lobby, and the owner's crew fill seats (not CAM drones).
- **Hot Dose:** in the room (not a void), a bit slower, toy figures on the table while real bodies stay seated and show the mutations, and cutaways with a switch.
- **Opening logos** (BOPware sphere, then a new Better Off Published logo: a record skids in and crashes into the text, "GAMES" underneath) before a main menu. Built; Mat likes them. The Better Off Published logo could use more polish later (roadmap).
- **Crew life:**
  - Civilians can't work the bridge, security, weapons or reactor.
  - Fleet sign-up is the player's call, with an optional rule.
  - Shore leave works anywhere you're docked and never loses crew.
  - Desertion is rare, and you can choose to hunt the deserter down.

### Dec 17, 2026
- **Game Room:** an existing bar or game room becomes a walkable 3D room and public lobby; any fleet mate can host. The games are Hold'em, blackjack, roulette, Pitch, pool (with Space Pool), slots, the jukebox, Poojectile and Hot Dose (his take on a pill-roulette party game). Bets are in-game captain credits only.
- **Jukebox and TV:** anyone can paste a YouTube link; only the controller pauses, and others can mute or hide it. Song uploads go through the fleet sheet, and Mat's own tracks stay out for now.
- **Records screen, death and memory, settings bundle** (key rebinding, colour-blind palettes, UI scale, photo mode, named saves, Ironman), and **sickness** (fun, not punishing; Off, Mild by default, Normal or Harsh).
- **Staffing board** replaces the barely used department skill chart, under Crew → Staffing. A main duty plus a backup duty.
- **Drive saves and photos** go through the existing fleet sheet (one link and password, no Google sign-in).
- **Arrivals from other ships** (crew, exchanges, prisoners) are accept-or-decline, with the person's card first.

### Dec 16, 2026
- **3D pass:** keep the toy diorama style and bring it to life (jointed people, poses and props, outfits by job, mutations per body part, room effects and sound, social moments, the mini view, room close-ups, the character editor revamp). Edit appearance is free for anyone (a barber shop later).
- **Genetics:**
  - A stability meter instead of a hard cap.
  - Exposure types stack.
  - Animals breed only as adults, with a juvenile window and no inbreeding penalties for animals.
  - Splicing people is blocked within three generations.
  - Clones are as fertile as anyone.
  - Registered breeds need three true-breeding generations and follow the ark through portals.
  - Monsters are possible only by pushing past safe limits.
- **People picker:** one unified picker for mission teams and every crew dropdown. The colony People list changes last, and Mat sees it before it's replaced.
- **Fronts and companies:** equal opposites; the HQ starts as a ship (give one or build one, three layouts); ground HQs are piloting the unified building.
- **Inbox:** a tab per vessel; things already handled stop counting; new vessels pause while you're away.

### Dec 15, 2026
- **Factions:**
  - Generated per galaxy from name lists by area type, never one fixed list.
  - Poignance's descendants appear in every galaxy.
  - Landfall gets a few hand-written starter factions, the same for everyone.
  - Standing doesn't carry across portals.
- **Bounties:** from factions, raiders or players, enforced where that faction holds territory. No galaxy-wide police, no rank-locked systems. Bounties run on game time.
- **Shady side:** shady jobs from factions, smuggling with consequences, raiding (rob, capture, destroy, blockade, occupy, commandeer), and razing asks what happens to survivors. Captives go in a brig, with ransom or rescue.
- **Economy:** a real, manipulable economy. Buy stakes in villages and outposts; land and businesses are separate; coups and elections; companies run themselves but Mat makes the calls; fronts need a hideout or ship HQ.
- **Interdiction:** rare (about 1 in 10 risky trips), pauses and asks. Surrender options; handing over the captain needs a named heir.
- **The galaxy runs on the real calendar:** markets about hourly, politics every few hours. Everyone visiting a galaxy sees the same state.

### Dec 14, 2026
- **Turn-based battles (FF7-style)** alongside automated combat:
  - Moves come from what's installed on the ship.
  - Major moves go in the turn queue; minor moves run on each player's own timer.
  - Heat and shields are the resources.
  - A sphere of about 36 parking points.
  - Player ships are never destroyed.
  - Rewards go to the station bank in multiplayer, with shared XP and recap bonuses.
  - At least one daily battle; a CAM tutorial for the first one.
- **Seed ships:** small, fixed, two decks, with a smaller cryo bay. Any settlement with about 10 people can build a relay. Seed ship crews signed up for a one-way trip.
- **Food types** become trade commodities you can convert into ship food for a morale boost.
- **Choose your path:** no flat good or evil; standing per faction or people; deniable shadow groups.

### Dec 11, 2026
- **Wide-screen layout** behind a setting (classic stays available).
- **Tips:** pause the game, tracked per save, CAM's walkthrough on for new games, and every tip collected in CAM's Handbook.
- **Visitors and tenants:** crews truly mingle (romance too). You lease space to third-party companies (Mat's named brands), there's a Visitor terminal and Contractor quarters, and charter crews can refuse jobs.

### Dec 9–10, 2026
- **Multiplayer:**
  - Friends play independently but together through a Google Sheet hub Mat runs, capped at 6.
  - Each ark is its own nation.
  - A portal in the shared home system leads to each friend's galaxy, which mirrors their own game and stays usable whether they're online or not.
  - Crew can transfer for good with family and belongings.
  - On linking, "Virgin" in the ship name becomes the captain's first name.
  - A one-time name swap for Mat's and his partner's matching crew names is temporary, to be removed later.
- **Ship currency** first (more currencies later). The ship auto-captures everyone's DNA; cloning is body-only, with minds later. Only freighters and gunships carry jump drives.
- **Every craft mission needs a pilot** (or CAM remotely at a penalty). Stations have standard crew plus specialist slots, and every duty must do something real.

### Earlier (Dec 2026, the foundations)
- **Title:** SPACED: Manifest. The ship is The Virgin Gale (never renamed internally). The AI is CAM. The First Ark is Poignance.
- **Premise and opening:**
  - The player is a line of captains, with CAM as the constant character.
  - You wake alone, then wake people one at a time from a manifest of named people.
  - Captains name their heirs; if they haven't, CAM picks.
  - Failure is real but not too punishing (roll back a save).
- **Look:** cel-shaded, leaning gritty sci-fi rather than cute. The ship is a city inside a huge hull: snap-in modules, multiple decks, an angled diorama view, a hull you grow, and exterior parts that feed a stat block.
- **Travel:** click a destination, Mass Effect-style, taking real time (minutes to a couple of hours). Time doesn't speed up in transit.
- **Combat** is automated (you build and staff), with turn-based battles added later as a separate mode.
- **Exposure** (from SPACED, 10 types) stacks and depends on the body part. Native peoples have non-human body plans, and Mat names them.
- **Ships don't die because a player didn't log in** (safe offline mode).
