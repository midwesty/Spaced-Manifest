<!-- From Mat's scoping chat, Jan 1, 2027. Not approved as it stands: see docs/decisions.md for what was agreed. -->
## DECISIONS FOR THE LEAD DEVELOPER

**The Casino, SPACED: Manifest**

### The room

- **A premium buildable room:** expensive, with a large footprint on the deck map (the lead developer decides the size). Tapping it opens its own **multi-floor 3D venue,** reusing the Game Room and walkable-room tech.
- **The look:** futuristic space glamour rather than Vegas in a box. Viewport walls, floating chandeliers, and **neon and holographic ads** for in-universe brands, including Mat's tenant companies (Slurry Cola, Let God Sort, Insane Sammy's and the rest) plus fictional drink and vape brands.
- **Ownership is chosen at build:** the ship or the captain.
- **Staff come from "House Rules Enterprises,"** a contractor chosen at setup that supplies uniformed dealers, servers, a cashier and a pit boss. The casino always runs, with no "nobody's assigned" problem. Whether players can assign their own crew: the lead developer's call, later.
- **House bank:**
  - The owner seeds a fund when the casino opens. Winnings are paid from it and the house edge flows into it.
  - If it runs dry, the high-limit tables close until it's topped up.
  - **Testing switch:** "Unlimited house bank."
- **Who's there:** crew, residents, passengers and visitors from the Visitor Terminal wander, play, watch and cheer.
- **Lobbies:** every table is its own lobby. Fleet mates in the same casino can join at the table or through the overlay.
- **On/off switch.**

### Layout

- **Main floor:**
  - Dedicated tables.
  - Banks of cabinets.
  - Critter Derby.
  - The cashier cage (credits to chips).
  - A grand entrance façade.
- **VIP floor:** high-limit dedicated tables, the VIP multi-table and a viewport lounge.
- **Offshoots:**
  - **Lounge bar and stage:** bar games, a multi-table, a live band.
  - **Rec wing:** pool, darts, Zero-G Pong, roll-ball lanes, arcade cabinets.
  - **Bowling alley:** 4 lanes.
  - **Race and Fight Book.**
  - **A nice bathroom.**

### The table rule

- **Dedicated tables play one game.** Each is a physical table (a real roulette wheel, a real craps table) with a holographic sign showing the game and its limits. They reuse the existing engines and menus.
- **Multi-tables play any table game,** now and in future. That's the bar's table plus two in the casino (general floor and VIP).
- **For players:** "The sign says the game. A multi-table plays them all."

### Games (✓ = already built and reused)

**Dedicated tables**

1. Blackjack ✓
2. Texas Hold'em ✓
3. Roulette ✓
4. Craps
5. Baccarat
6. Big Wheel
7. Sic Bo
8. **Critter Derby:** our own mechanical race game. Clockwork versions of **creatures from the player's Codex** race under glass, with 8–10 seats around it.

**Multi-table games**

- **Existing:** Blackjack ✓, Hold'em ✓, Pitch ✓, Hot Dose ✓.
- **New:**
  - Baccarat, Pai Gow Poker, Liar's Dice.
  - A three-card poker game and a high-card "war" game, both under our own names, since the well-known names are trademarks. Check all game names.

**Cabinets by category** (a new physical design for the outside only; the menus stay the same)

- **Slots:** the existing 2 ✓, plus 4 new themed reels (Lava, Abyssal, Industrial, Void).
- **Digital Games:**
  - Video Poker.
  - Keno.
  - **Hi-Lo Ladder:** guess higher or lower and climb the payout ladder.
  - **Rift Scratchers:** scratch-off tickets.
  - **Overload:** a crash-style game where the multiplier climbs until you cash out or the reactor blows, with an auto-cash-out target so no timing is needed.
- **Arcade:** Poojectile ✓ plus Mat's other games, such as Pinball Buddy. The lead developer should check what's portable.
- **Jukebox** ✓: new exterior only.
- **Attract-mode screens:** every cabinet shows its category name and cycles previews of its games, so it's never blank.
- **Several of each cabinet,** so friends can play side by side. Each plays any game in its category, so there are no rows of identical machines.
- **The same new cabinet designs** replace the current slot, Poojectile and jukebox machines in the existing bars. No other new games go into the bars.
- **No duplicates:** physical card games stay on the tables. Video poker is the one digital card game, because it's a different game.

**Physical games**

- Pool and Space Pool ✓.
- Coin pusher, claw machine, roll-ball lanes.
- Zero-G Pong, darts, pachinko wall.

**Bowling (4 lanes) with in-world turns**

- Start a lane game from a lobby with fleet mates and crew.
- **Between turns you stay in first person:** wander, watch, explore. An overhead scoreboard shows whose turn it is.
- **On your turn:** a "Your turn — step up" prompt. Walk up (or auto-step), then aim, set spin and throw with the power meter. The meter has the same accessibility options as pool: slow meter, hold and release, exact power.
- **The thrower's game works out the physics,** and everyone watches the replay in the 3D room, so it syncs through the fleet sheet like pool.
- **Prove in-world turns here first.** Pool and darts can adopt them later.

**Race and Fight Book**

- Bet on Hull Running and Scrap Pit league events, live or simulated.

### The lounge stage

- An NPC band plays placeholder music until Mat adds his own MP3s.
- **The beat is detected automatically** from each track, with a manual tempo override in the Builder.
- **Band animations** (strumming, drum hits, swaying) and **crowd dancing** follow the beat.

### Shared features

- **Fleet-wide progressive jackpot:** one ticker across all slot cabinets, synced through the fleet sheet. When it hits, patrons crowd round to celebrate.
- **Wall of Fame:** the same records as the bar, plus a trophy case of big wins.
- **Living crowd:** patrons gather around hot tables and react to big hands.

### Accessibility

- Everything reachable from the Room menu, with no walking required.
- Keyboard and screen reader throughout, with cards and results announced.
- Shape plus text, never colour alone.
- Captions for the band, the crowd and the dealer.
- Reduced motion.
- Timing-free options on every physical game.

### Roadmap

- **Drinks:** servers take orders, drinks give mood effects, and they hook into the addiction system.
- **Player loyalty card:** tiers based on spending and winnings (free drinks, VIP perks, your name on the wall).
- **Investors:** buy a cut of the casino using the existing stake system, as part of a bigger upgrade to business management.
- **Chips as their own currency,** once multiple currencies exist.
- **Security catching NPC cheats:** ask the lead developer whether it fits easily or needs its own push.
- **Bathrooms elsewhere:** a dingy one for the bar, one for the captain's quarters.
- **In-world turns for pool and darts,** once proven in bowling.

### Open questions

1. The casino's footprint on the deck map and its build cost.
2. House bank starting amount and table limits.
3. Which of Mat's games can be ported into arcade cabinets.
4. Confirmed names for the three-card and war games.
5. Beat detection accuracy, and how the manual override works in the Builder.

### Suggested build order

1. **Shell:** the casino room, floors and offshoots, House Rules staff, ownership and house bank (plus the testing switch), the cashier, signs and ads.
2. **Dedicated tables for existing games:** Blackjack, Hold'em, Roulette. Then the general and VIP multi-tables.
3. **New cabinets with attract screens,** also updated in the bars. Then new slot themes and the Digital Games.
4. **New table games:** Craps, Baccarat, Big Wheel, Sic Bo, Pai Gow, Liar's Dice, and the three-card and war games.
5. **Critter Derby.**
6. **Lounge stage:** band, beat detection, crowd.
7. **Rec wing:** pool, darts, Zero-G Pong, roll-ball lanes, coin pusher, claw machine, pachinko, arcade cabinets.
8. **Bowling** with in-world turns.
9. **Race and Fight Book.**
10. **Progressive jackpot,** Wall of Fame, bathroom.
11. **Tips and balance:** Handbook tips and a Fleet Film for the casino, then a balance pass after Mat tests.