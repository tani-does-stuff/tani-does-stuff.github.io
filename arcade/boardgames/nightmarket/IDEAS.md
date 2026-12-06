# Night Market: ideas for later factions

Night Market has three factions so far: the Lantern Guild, the Alley Cats and the Mycelium. Any line-up of 2 to 4 works.
How to add a faction: see `FACTIONS.md`.

**Design rule:** factions never depend on each other's mechanics. A faction's rules only use the shared core (warriors,
buildings, ruling, battles, cards) and its own pieces; light, for example, only matters to the Lantern Guild.
This file keeps the ideas for later. None of them are built yet.

## Built: the Fortune Tellers (`factions/tellers.js`)
Draft 2 below became the real faction, with these changes after the bot simulation:
- **Rise** also counts another faction's new tokens (crates, spores): against the Cats and the Mycelium most of what
  "appears" is tokens. It pays 1 (2 with one rival).
- **With one rival** Blood, Ruin, Change and Stillness pay 1 more, Rise pays 4 for a new token (but still 1 for a
  new building: buildings are easy to call), and the Tellers place 3 omens plus 1 per tent (up to 4).
- **The Mycelium needs 3 or more players** (one-on-one it swung too much either way).
- **With four factions** they place 1 omen plus 1 per tent (up to 3): the table is busy enough.
- **Fate** needs a clear winner (a tie doesn't count) and pays 1, or 2 if that player isn't leading.

Two-player rebalance (500 games each, with chosen starts and with classic corners): Guild vs Cats 50/50,
Guild vs Tellers 44 to 54%, Cats vs Tellers 58/42.

Earlier simulation (400 games per line-up, bots): the Tellers win 42% of their two-player games on average, 29% of three-player
games and 23% of four-player games. The matchups are uneven: 67% against the Guild (it builds where you'd expect),
27% against the Cats and 33% against the Mycelium. Bots don't hunt weak armies, so real players may change this:
the next knobs to turn are Rise and Stillness with one rival.

## Draft 2: the Fortune Tellers (as designed before building)

**Who they are.** A troupe of fortune-telling moths. They barely fight. They score by **predicting what will happen
on the board**, and by nudging fate so it comes true.

**Works with any line-up.** Every omen is about things every faction does: warriors, battles, buildings, ruling.
No omen names a faction or its special pieces, and tokens (crates, spores...) never count, so the Tellers play the
same against any faction, now or later. Light is the Guild's alone and does nothing for them.

### What changed since draft 1 (and why)
Measured with the bots (about 9 rounds a game, every faction scoring about 3.4 points a round), per clearing per round:

| Line-up | Battle there | Wreck there | New building | +2 warriors | Ruler changes | Nothing changes |
|---|---|---|---|---|---|---|
| Guild + Cats | 10% | 1% | 11% | 7% | 13% | 52% |
| Guild + Mycelium | 1% | 0% | 15% | 0% | 3% | 76% |
| All three | 8% | 1% | 14% | 5% | 10% | 61% |

- **Stillness was far too easy** (half of all clearings stay the same) and spores or crates moving broke it at random.
  Now it ignores tokens, only counts where *another* faction has pieces, and pays 1.
- **Wrecks are rare**, so Ruin pays the most.
- **Two-player games against the Mycelium are very quiet** (almost no battles): with one rival, the violent omens
  pay 1 more, and the Tellers may fulfil omens themselves (for 1 less).
- **Omen pace:** 2 omens a turn plus 1 per tent (at most 4). With good reads that's about 3 points a round, in line
  with the others.
- **Sight range:** omens go within 2 alleys of your seers or tents, so where the moths stand matters.

### Pieces
- **Seers** (warriors, 8): move and fight like any warrior, and count toward ruling.
- **Fortune tents** (buildings, up to 3): in a clearing with a free slot where you have a seer, paying 2 cards of its
  suit. Each tent: +1 omen a turn, a crafting pip of its suit, +1 card drawn (from the second tent). Scores 1, 1, 2.
- **Omen tokens:** placed face down. Everyone sees *where* an omen is, never *what* it predicts (hidden the way crates are).

### A turn
1. **Reveal.** Flip last turn's omens, score the true ones, take them back.
2. **Actions (2):** move, battle, craft, **pitch a tent**, **recruit** (1 seer at each tent), or **read palms**
   (look at another player's hand; once a turn).
3. **Place omens (free):** 2, plus 1 per tent (up to 4). One per clearing, within 2 alleys of a seer or tent.
4. **Draw** 1 card, plus 1 with 2 or more tents.

### Omens
Checked from placement until your next turn, against everything any faction did (yours included).

| Omen | Comes true if… | Points | With one rival |
|---|---|---|---|
| Blood | a battle is fought there | 3 | 4 |
| Ruin | a building there is wrecked | 4 | 5 |
| Rise | a new building appears there (anyone's) | 2 | 2 |
| Crowd | at least 2 more warriors stand there (anyone's) | 2 | 2 |
| Change | someone else rules it (or nobody, or someone new) | 3 | 4 |
| Stillness | same warriors and buildings, and another faction has pieces there | 1 | 1 |

- **Self-fulfilled** (your own battle, tent or move made it true): 1 point less.
- **Fate omen** (3 or more players only), once a turn: name a *player* who'll score the most before your next turn.
  2 points, 3 if they aren't leading now.
- **Foreseen:** if you're attacked where your hidden Blood omen lies, reveal it: your seers deal +1 hit, and it still scores.

### Why it's interesting
- Everyone sees the closed eye sigils, so they avoid them, which is exactly what Stillness and the fate omen bet on.
- In a violent game Blood and Ruin pay; in a quiet one Rise and Stillness. The Tellers read the table, not one rival.
- Palm reading tells them who holds an ambush or can afford to build, so their guesses get better.

### How it fits the code
- One file, `factions/tellers.js`. Omens are tokens (`tk.tellers`) hidden with `viewToken`, like crates.
- At placement it stores a snapshot of the clearing (warriors, buildings, ruler); at reveal it compares that with the
  board and reads the core's log for battles and wrecks.
- **One core addition:** `K.build` writes a generic "built" log line, so Rise doesn't depend on any faction's own log.
- `min: 2`, `order: 4`. A TV guide channel (an omen placed, then coming true) and bot play for the simulation.

### Balance knobs to test first
Points per omen; omens per tent; Stillness at 1 or 0; whether read palms costs an action; the two-player bonus.

### The look
Moths in shawls with glowing eye-spots on their wings. Striped tents with a crystal ball inside. Omens float over the
clearing as slowly turning eye sigils, closed until revealed.

## Other faction ideas

### New (December 2026)
- **Hungry Ghosts:** every warrior removed anywhere on the board (battles, traps, infection) feeds their pool. They
  manifest ghosts from it in clearings where pieces died, haunt clearings (nobody can build there) and score at the end
  of each round for every haunted clearing. Read only from the core's battle and removal log, so they work with anyone.
- **Street Buskers:** a few performers who draw crowds. Once a turn a show pulls 1 warrior of each faction next door into
  their clearing (if that faction rules where it stands). They score for big audiences: lots of warriors of different
  factions in a busker's clearing at the end of their turn. Fights break out in crowds, which they don't mind.
- **Tram Line:** see the worked-out draft below.
- **Rainmakers:** shift the weather. A rain cloud changes a clearing's suit until they move it, for everyone's crafting,
  ambushes and suit costs (the core asks the map for the suit, so nothing faction-specific). Score when their shrines
  sit in clearings whose current suit matches the shrine.
- **Kite Flyers:** few warriors, but kites that fly over alleys (move 2, ignoring who rules) and see: any hidden token in a
  clearing with a kite is shown to them (generic: the core reveals `viewToken` there). They score by spotting
  (each new hidden token seen) and by dropping kites into battles as a surprise hit.

### Earlier ideas, revisited with the current balance
- **Night Watch:** plans a patrol route on cards each turn (a clearing per card suit) and must follow it in order,
  arresting (removing) 1 warrior wherever it rules on the route. Breaking the route loses points. A good counter to the
  Cats' smuggling and the Mycelium's spread, without touching their rules: it only removes warriors and stamps pests.
- **Peddler:** one wandering cart and a few items. Quests from any faction's buildings (visit a building, pay a card,
  score). Can join a battle on either side for a card, so it plays kingmaker in 3 or 4 player games: score it lower there.
- **Rats' Union:** 20 cheap warriors and a hidden drain network: tunnels between clearings only they use. Rules
  clearings by numbers, so it fights the Guild for ruling and squats the Mycelium's quiet clearings. Weak buildings.
- **Fireworks Crew:** builds a show over several turns (stage pieces in one clearing), then sets it off: it scores big
  and wrecks or scatters everything in that clearing and its neighbours, theirs included. Everyone can see it coming.
- **Bramble Market:** no warriors at all, like the Mycelium but slower and sturdier. Vines block alleys (moving through
  costs a warrior), night blooms score if left alone for a full round. Needs a different scoring hook than quiet
  clearings so it doesn't play like the Mycelium.

### Older notes
**Adapted from fan-made factions (mechanics only):** Turtle Caravan (a walking market on a route), Rooftop Revolution
(a protest that turns tyrannical at 10 and 20 points). **New:** Pigeon Post (deliveries, sells what it overhears),
Noodle Guild (feeds others, scores when they depend on it).

## Built: the Night Tram Company (`factions/tram.js`)
Draft 2 below became the real faction, with these changes after the bot simulation:
- **Depots** only need your conductors or the car there and 1 card of the clearing's suit (ruling plus 2 cards was too
  hard: the Tram rarely got past its first depot). One per clearing.
- **Lines** score 3 (4 if 4+ alleys apart) at every table size; rails are 14 at every table size; fares bank at 2 cards a point.
- **Timetable** stops: 1 each, up to 3 a run with one rival; 2 each with more factions (at most 2 stops with three).
- **Actions:** 2 (3 with four factions), +1 with 3 or more depots.
- Core additions: `routes`/`onRide`/`canRefuse` (riding, with a `"ride"` phase for refusals), `gate` (hold the turn until
  the timetable runs), `extras`/`labelChip`/`svg` (drawing rails and the car), raidable checks that work on views.

Simulation (300 games per line-up): the Tram averages 45% of two-player games (36% vs the Guild, 41% vs the Cats,
59% vs the Tellers), 30% of three-player games and 26% of four-player games. Bots rarely ride, so fares are
under-tested: watch them with real players.

## Draft 2: the Night Tram Company (as designed before building)

**Who they are.** Conductors in brass-buttoned coats who lay copper rails along the alleys and run one rattling tram
car through the market after dark. They build a network, keep a timetable, and sell rides to anyone who'll pay. They
fight only when the line is threatened.

**Design rule check.** Rails sit on alleys, never on another faction's pieces. Riding and pulling up rails go through
two generic core hooks (below), so no other faction's file ever mentions the Tram, and the Tram's rules only use the
core: warriors, buildings, ruling, moves, cards.

### Numbers this draft is built on
- The map: 12 clearings, **19 alleys**. Corners: C1, C4, M9, M12 (2 alleys each). Opposite corners are 4 or 5 alleys
  apart (C1 to M12: 4, C4 to M9: 5). The busy middle (L3, L5, C6, M7, L8, M9) has 4 alleys per clearing.
- Suits: Coin C1, C4, C6, C11 · Lantern L3, L5, L8, L10 · Moon M2, M7, M9, M12.
- Pace: a game lasts about 10 rounds with two players and 9 with more; every faction scores about **3 points a round**.
- Traffic: factions move about **once a round** (the Cats about 1.4 with one rival, the Tellers 0.5). Fares can only
  be a bonus; the network and the timetable must carry the Tram.
- The Mycelium only plays with 3 or more, so two-player games are always Tram vs Guild, Cats or Tellers.

### Pieces
| Piece | How many | Notes |
|---|---|---|
| Conductors | 8 | warriors: move, fight, count toward ruling |
| Rails | 14 (12 with four factions) | on alleys; public; one rail per alley |
| Depots | up to 4 | buildings: crafting pip of their suit, recruiting, timetable stops. Not loot (nothing to steal) |
| Tram car | 1 | stands in a clearing on the network. Not a warrior or building, doesn't rule. Can be attacked (see Fighting) |

### Setup (chosen starts)
The Tram sets up after the Cats and before everyone else (`setupOrder: 1.5`): its first depot goes in any clearing
with 2 or more slots, with 2 conductors and the car. It lays its first 2 rails for free from there.
With classic corners it takes the free corner (C4, or whichever is left).

### A turn
1. **Timetable (must).** The car runs up to **3 alleys** along rails, and must move at least 1 if it can. Each depot
   it ends a step in scores **1**, at most once per depot per run (2 at most per run). Stranded (no rail out of its
   clearing): **-1** and it stays.
2. **Actions: 2**, plus 1 with 3 or more depots.
   - **Lay rails** (action): pay a card of a clearing's suit to lay **2 rails** on alleys touching that clearing or the
     network next to it. The new rails must join the network.
   - **Build a depot** (action): where your conductors or the car are and you rule, paying **2 cards** of the clearing's
     suit. Scores **1, 1, 2, 3**.
   - **Board** (free, before the timetable next turn): put up to 3 conductors on the car; they get off wherever the
     car's run ends. A fast way to defend the line.
   - **Recruit** (action, once a turn): 1 conductor at every depot.
   - **Move**, **battle**, **craft** like everyone else.
3. **Fares.** Empty the fare box, card by card: **keep** a card (it joins your hand, for crafting or depots) or **bank**
   it (every 2 banked cards score 1 point and go to the discard pile). Hand limit still applies at the end of the turn.
4. **Draw** 1 card, plus 1 with 2 or more depots.

### Scoring
| Source | Points | Expected over a game |
|---|---|---|
| Timetable: depots the car stops at | 1 each, 2 at most a run | ~1.5 a round once 2 depots stand: ~12 |
| Depots | 1, 1, 2, 3 | ~4 to 7 |
| Lines: rails join two depots of different suits for the first time | 2 (3 if 4+ alleys apart) | 2 or 3 lines: ~6 |
| Cross-town: rails join opposite corners | 4, once | often reached late: ~2 on average |
| Fares: every 2 fare cards | 1 | ~0.3 a round: ~3 |
| **Total** | | **~30 in 10 rounds**, the same pace as the others |

### Riding (every other faction)
- A move may **ride** when the warriors start on the network: they travel up to **3 alleys along rails** in one move,
  and get off anywhere on the way. The ruling rule still applies to the clearing they leave or the one they end in.
  (Rooftop Ropes ignores ruling here too.)
- Riders pay a **fare**: one card of their choice into the Tram's fare box. No card, no ride.
- The Tram rides its own rails for free, with the same 3-alley limit.
- **Refusing a rider:** once per round (between two of the Tram's turns), the Tram may refuse one ride when it's
  announced. The rider moves 1 alley as normal instead (it still spends the move, pays nothing). Everyone else rides.
  A long network still helps everyone get around: that's the heart of the faction, and refusing is the pressure valve.

### Pulling up rails
Rails count as the Tram's "pests": any other faction can **stamp** (the shared action) where it has warriors to pull up
1 rail touching that clearing (the Tram chooses which). With Firecrackers, every rail touching it. A stranded car costs
the Tram 1 a turn, so cutting rails next to the car is the main way to slow it down.

### Fighting
- Wrecked depots score 1 for the attacker, as usual. Losing a depot also breaks every line that ran through it: the
  line can score again later if it's rebuilt (once per pair of suits per game).
- **Last stop:** conductors defending in a clearing with a depot deal 1 extra hit (the core's `hitBonus`, like the
  Guild's light).
- **Breakdown:** the car can be attacked in battle, even with no conductors there (like a crate: the core's
  `raidable`/`onRaid` hooks). Hits take conductors first, then a depot, then the car: **1 hit breaks it down**. A broken
  car skips its next timetable run (no points, no −1) and is repaired after that. Breaking it scores 1 for the attacker.
  Conductors riding on the car get off where it stands and defend it.

### With different numbers of players
| | Two players | Three | Four |
|---|---|---|---|
| Rails | 14 | 14 | 12 |
| Lines | 3 points (4 far apart) | 2 (3) | 2 (3) |
| Fares | every 2 cards: 1 | every 2: 1 | every 3: 1 (busy tables pay more fares) |

### What other factions will notice (without changing their rules)
- The Guild marches 2 moves per action: on rails each move can cover 3 alleys, so it reaches far clearings to build.
- The Cats' cats can ride to smuggle further, at a card per ride: smuggling already costs cards, so it's a real choice.
- The Tellers can ride to stay in omen range, and Crowd and Change get easier to call near the line.
- The Mycelium rarely moves; it mostly stamps rails near its quiet clearings.

### On screen
- **Rails:** thin copper double lines drawn along each alley plank, with sleepers; a rail touching the car's clearing
  glows.
- **Tram car:** a short copper-green car with a yellow headlamp and a trolley pole that sparks; it slides along the rails
  during the timetable, and a bell rings at depots.
- **Depots:** ticket booths with a round clock face and a little awning in the player's colour.
- **Conductors:** peaked caps, brass buttons, a ticket punch.
- **Labels:** the clearing chip shows a small tram icon where the car is and a rail count; the overview lists the rails
  out of the clearing and whether a ride from here is possible.
- **Buttons:** Lay rails, Depot, Board, Recruit, plus the timetable step at the start of the turn (pick a route: the
  board highlights where the car can stop).
- **TV guide channel:** lay rails between two depots (a line scores), the car runs its timetable, a Cat rides 3 alleys
  and pays a fare, the Guild stamps a rail and strands the car.

### How it fits the code
- `factions/tram.js`, `order: 5`, `setupOrder: 1.5`, `min: 2`.
- Rails: `fs.tram.rails` (alley indexes into `NM.PATHS`), public in `view`. The car: `fs.tram.car`.
- **Core addition 1, routes:** `R(x).routes(s, mover)` returns extra links `{from, to, path, cost}`. `apply("move")`
  accepts `a.via` (a path) and checks it against every faction's routes; `R(x).onRide(s, mover, path)` collects the
  cost. Generic: any later faction (a ferry, tunnels) can use the same hook.
- **Core addition 2, none needed for stamping:** `pests(s, i)` = rails touching clearing i; `trample(s, i, by, all)`
  removes them (the Tram picks with a simple rule: the rail furthest from the car first).
- Timetable is the Tram's `startTurn`, with a choice: the start of its turn enters a small `"timetable"` sub-phase
  where the player picks the car's stops (the bot picks the run that scores most).
- Bots: lay rails toward the busiest alleys (L8–M12–C11 and L3–C4–L8), build depots of new suits, run the car through as
  many depots as possible; other factions' bots ride when it shortens a move.

### Open questions for you
Decided: the Tram may refuse one ride a round; fares are kept as cards or banked for points, card by card; the car can
be attacked and breaks down for a run. Still open: the name (shortlist in the chat: Night Tram Company, the Copper
Line, Last Tram Co., the Lantern Loop... pick one before building).

## Other settings (from the first pitch)
- **Sky Islands at War:** Sky Barons (airships on wind lanes) vs the Storm Cult (no warriors; squalls and storms).
- **Fungal Underground:** Mole Kingdom (tunnels that rewire the map) vs the Mycelium.
- **Drowned Harbour:** Harbour Company (barges on canals) vs Tide Pirates.
- **Winter Frontier:** Frost Theocracy (shrines, stronger as winter deepens) vs Hunter Packs.
