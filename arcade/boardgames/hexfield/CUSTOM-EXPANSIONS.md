# Hexfield: our own expansions

**Built (7 Dec 2026):** the fair-board rule, Commissions, Omens, The Council and Guild Masters, as lobby
switches (`exp.js` for the data and words, `rules.js` for the hooks). The other six below are still ideas.

Ten small-to-medium rule modules with mechanics of our own, not modelled on any official expansion. Each is a
**lobby switch** like the 5–6 player rules (any theme, mostly combinable), adds one idea, and keeps a turn
recognisable: roll, produce, trade, build. Sizes: **S** = a day or two (rules + a panel), **M** = a few days
(new pieces on the board or a new phase). "Glory" is our victory point, "wind cards" our development cards.

| # | Name | One line | Size |
|---|---|---|---|
| 1 | Commissions | public orders: pay a set of resources for glory or a reward | S |
| 2 | Secret Ambitions | two hidden goals each, worth glory when you reveal them | S |
| 3 | Omens | an event deck with a forecast: you see next round's event coming | S |
| 4 | The Almanac | seasons rotate every round; one resource is in season, one out | S |
| 5 | Moneylender | borrow now, pay interest every turn, or lose glory | S |
| 6 | Ruins & Relics | face-down ruins on the map; first to settle next to one finds a relic | S–M |
| 7 | Shifting Isles | on a 7 the roller may swap two number tokens; cities anchor them | M |
| 8 | Guild Masters | draft a character with a passive power and a once-per-game trick | M |
| 9 | The Wonder | one shared landmark built in stages; most stages holds a title | M |
| 10 | The Council | laws come up for a vote; you vote by spending cards | M |

---

## 1. Commissions — S
**Why:** late game you often sit on cards you can't use except at 4:1. Commissions give every hand a goal and
make the table race for the same orders.

- Three face-up commission cards next to the bank (deck of ~24).
- On your turn (main phase) you may fulfil **one**: pay its cost to the bank, take its reward, refill from the deck.
- Rewards: **1 glory** (costs of 5–6 cards, e.g. 2 brick · 2 ore · 1 wool), **a free build** (a road and a
  settlement, or a city upgrade, still placed by the normal rules), **3 resources of your choice**, or
  **a wind card**.
- Some have a condition: "only a player with a dock", "only if you have no city yet", "only the player with the
  fewest glory" (a catch-up order).
- Cap: at most **2 glory** per player from commissions, so they help but can't win the game alone.
- Engine: a public `orders` row, one action `fulfil`, a deck. UI: three cards in the side panel with a
  "Fulfil" button that lights up when you can pay.

## 2. Secret Ambitions — S
**Why:** hidden scores keep everyone guessing who's really ahead, and pull players off the obvious plan.

- At setup deal 3, keep 2 (the third goes back unseen). Play to **11 glory** instead of 10.
- Reveal an ambition on your turn when it's true: it scores right away (1 glory; the hard ones 2) and stays.
- Examples: *buildings on 5 different numbers* · *a city touching three different resources* · *settlements on
  two docks* · *play 3 riders* · *trade with every other player in one game* · *end your turn with 0 cards
  after building* · *a road chain that touches both coasts* (2).
- At least one ambition each should push toward a resource you'd normally skip.
- Engine: private per-player cards (the game already hides hands), a check per ambition, a `reveal` action.

## 3. Omens — S
**Why:** events are fun, but random surprises feel unfair. Omens are always one round ahead, so you can plan.

- A face-up **current** omen and a face-up **forecast**. At the start of each round (when the first player
  starts their turn) the forecast becomes current and a new forecast is drawn.
- Each omen lasts one round. ~20 cards, for example:
  - **Festival:** bank trades are 3:1. · **Drought:** grain tiles pay nothing. · **Gold rush:** ore tiles pay double.
  - **Calm:** a 7 doesn't move the robber (still discard). · **Migration:** the robber goes home to the desert.
  - **Tailwind:** your first road each turn costs no brick. · **Boom:** city upgrades cost one ore less.
  - **Tax day:** anyone with 8+ cards gives 1 (their choice) to the player with the fewest.
  - **Open market:** you may trade with players outside your turn.
- Rules for the deck: no omen can cost anyone a building, and harsh/kind omens alternate in the shuffle.
- The themes already have a name for an event deck (Winds, News Feed, Ticker Tape, Telegraph).
- Engine: two slots, a round counter, a small list of hooks (`production`, `trade ratio`, `cost`, `seven`).

## 4. The Almanac — S
**Why:** makes the board change over time without any randomness: settle wide, because every resource has a bad season.

- A season dial moves one step at the start of each round: **spring → summer → autumn → winter**, starting
  at a random season.
- Each season: one resource is **in season** (its tiles pay +1 to every settlement and city on a roll) and one
  is **out of season** (its tiles pay only to cities).
  - Spring: wood in, ore out · Summer: grain in, wool out · Autumn: wool in, brick out · Winter: ore in, grain out.
- Plus one small seasonal rule: summer bank trades 3:1, winter hand limit 9 (hoard for spring).
- Engine: very small (a `season` value and a production hook); a dial in the corner of the board, and the 3D
  board can tint per season (snow on the props in winter).

## 5. Moneylender — S
**Why:** a pressure valve for a bad start, with a real cost, and a new kind of decision.

- Once per turn, if you have no loan, borrow **2 resources of your choice** from the bank and take a debt marker.
- At the start of each of your turns while in debt: pay **1 resource** (any) as interest, or the marker turns
  red. Clear the loan by paying **3 resources** at once on your turn.
- A red marker that turns red again costs **1 glory** (and resets). A loan you still have at the end of the
  game costs 1 glory.
- Engine: a debt state per player, an interest step at turn start, two actions. Bots: borrow when one card short of a settlement.

## 6. Ruins & Relics — S–M
**Why:** gives a reason to expand to the poorer edges of the map, and a little treasure-hunting.

- At setup 5 non-desert tiles (not 6 or 8) get a face-down ruin token.
- The first player to build a settlement **touching** a ruin tile explores it: the token is removed and they
  draw a relic.
- Relics (~16):
  - **Keepers**, which stay:
    - *Old map:* one of your docks trades 2:1 for any resource.
    - *Idol:* 1 glory.
    - *Signal fire:* robber can't be placed on your tiles.
  - **One-shots**:
    - *Ancient road:* place 2 free roads.
    - *Cornucopia:* the next time this tile's number is rolled it pays double.
    - *Sealed letter:* take a wind card.
    - *Lost key:* steal 1 card from each neighbour.
- Engine: ruin tokens on hexes, a trigger on `build stall`, a relic deck and a few hooks. 3D: a small ruin
  prop per theme on the tile (shrine, dead server rack, crashed probe, mine shaft).

## 7. Shifting Isles — M
**Why:** the map itself becomes something you fight over. Great with Sky Islands (drifting islands).

- On a 7, after moving the robber, the roller **may swap the number tokens of two tiles**.
  - Neither tile may touch any city.
  - It can't put a 6 or an 8 next to another 6 or 8.
  - It can't move the number under the robber.
- Cities **anchor** their tiles: upgrading is now also a way to protect your numbers.
- A tile can only be swapped once per round (marked with a small "drifted" sparkle), so no ping-pong.
- Engine: number tokens become mutable (they're static now), the legality check above, an animation of the
  tokens flying across the board, and the bot needs a simple heuristic (hurt the leader's best number).

## 8. Guild Masters — M
**Why:** asymmetric powers make every game feel different, like the Night Market factions.

- At setup, deal 2× players characters face-up; draft one each in reverse seat order (last seat picks first).
- Each has a small **passive** and a **once-per-game signature** move. For example:
  - **Quartermaster:** always 3:1 on one resource you name at setup. Signature: one 1:1 trade with the bank.
  - **Surveyor:** your first road each turn costs no wood. Signature: move one of your roads.
  - **Shepherd:** when the robber blocks a tile you're on, you still get 1. Signature: move the robber to the desert.
  - **Scholar:** wind cards cost no wool. Signature: look at the top 3 wind cards, take one.
  - **Gambler:** once per round, if a roll gives you nothing, take 1 card from the bank. Signature: re-roll the dice once.
  - **Diplomat:** may trade with others during their turns. Signature: a trade nobody can refuse (1-for-1, from a chosen player).
  - **Smith:** city upgrades cost one grain less. Signature: a free city upgrade (still needs the piece).
  - **Navigator:** your docks give 2:1 on their resource only, but on any resource. Signature: build one settlement on a dock ignoring the distance rule.
- Balance: like the Night Market factions, run a bot simulation for every character and tune until every
  character's win rate is within a few percent of the others.
- Engine: a draft phase, per-character hooks (cost, ratio, robber, production), signature actions.

## 9. The Wonder — M
**Why:** a race everyone joins: the cheap first steps pull in everyone, and the last steps decide the game.

- One shared wonder site on the board: on the desert (the robber starts elsewhere), or off the coast on a big map.
- It has 5 stages with rising costs (stage 1: 1 of each but ore, … stage 5: 2 ore · 2 grain · 2 brick · 1 wool).
- On your turn you may build the next stage if you have a building within 2 road lengths of the site.
  - Each stage you build is a marker in your colour and gives you 1 glory.
  - Stages 2 and 4 also give **every** player a resource of their choice, so building helps the table a little.
- **Architect** title (2 glory): most stages, like the longest-route title (ties stay with the holder).
- When stage 5 is built, the game ends at the end of that round. Whoever has the most glory then wins.
- Engine: a special site, a stage counter with markers, the title, an end trigger. 3D: the wonder grows in
  the middle of the table, one stage at a time.

## 10. The Council — M
**Why:** politics and table talk, and a use for spare cards. Players change the rules themselves.

- After every 7 (once the robber is done), the roller draws 2 law cards and puts one to the vote.
- **Everyone votes at once and in secret**, by putting cards face-down: each card is 1 vote for *yes* or *no*.
  - Cards spent on votes go to the bank, so a vote always costs something.
  - Ties: the law fails.
- At most 2 laws are in force at a time; a new one that passes replaces the oldest.
- Laws (~14):
  - *Free ports:* bank trades 3:1.
  - *Protected farmland:* the robber can't go on a 6 or an 8.
  - *Building code:* roads cost one brick more.
  - *Generous harvest:* hand limit 9.
  - *Knights' charter:* riders count double toward the warlord title.
  - *Open borders:* the distance rule ignores other players' roads.
  - *Curfew:* no trading between players.
  - *Tithe:* each 7, everyone with 5+ cards gives 1 to the bank.
- Engine: a simultaneous secret vote (the host collects; a 20-second timer, no vote = 0 votes), a laws row,
  hooks shared with Omens.

---

## Building on the same hooks
Most of these need the same handful of rule hooks, so building one makes the next ones cheap:

| Hook | Used by |
|---|---|
| production (per tile / per building) | Omens, Almanac, Relics, Guild Masters |
| costs | Omens, Guild Masters, Council |
| trade ratios | Omens, Almanac, Relics, Guild Masters, Council |
| the 7 (robber, discard) | Omens, Shifting Isles, Council, Relics |
| extra glory sources (cards, titles) | Commissions, Ambitions, Wonder, Relics, Moneylender |
| private per-player cards | Ambitions, Relics |

## Good combinations
- **First pack (all S):** Commissions + Secret Ambitions + Omens: more goals, more planning, nothing new on the board.
- **Changing map:** The Almanac + Shifting Isles.
- **Table talk:** The Council + Moneylender (vote with borrowed cards, at a price).
- **Big game for 5–6:** The Wonder + Guild Masters.
- Don't combine: Omens with The Council beyond 2 active rule changes at once (too much to track); cap the
  total of omen + laws shown at 3.

## As built: Guild Masters after balancing

A bot simulation (800 four-player games with all four expansions, seats rotated) tuned the characters until
each wins 21–30% of games (25% is fair; a simple bot can't measure finer than a few points). Changes from the
draft: the Diplomat was dropped (trading outside your turn doesn't fit the table), and:

| Role | Passive | ★ once per game |
|---|---|---|
| Quartermaster | bank trades 3:1, 3:1 docks are 2:1, and whatever the bank has most of is 2:1 | 2:1 bank trades for the rest of the turn |
| Surveyor | first road each turn costs no wood | 2 free roads |
| Shepherd | the robber can't take your cards; a blocked tile still pays you 1 | send the robber home |
| Scholar | wind cards cost no wool | a free wind card |
| Gambler | when your own roll (not a 7) gives you nothing, take 1 card | roll your own dice again |
| Smith | cities cost one grain less | your next city costs no grain |
| Navigator | first bank trade each turn is 3:1 | build (and pay for) a settlement on any free coastal corner, no road needed |
| Marshal | take 2 cards when you move the robber; riders playable the turn you buy them; 2 riders win the title | take a card from everyone with more glory |

Each theme names them (`CHAR` in `exp.js`): e.g. Gunsmoke's Sheriff, Card Sharp and Trail Scout; Neon's Fence,
Bookie and Street Samurai. Commissions: games at 11 glory run as long as a base game at 10 (bots: 107 vs 103 turns).

## Maps and balance (for the chosen four: Guild Masters, The Council, Commissions, Omens)

Maps today are dealt at random; the only rule is that 6s and 8s never touch. Measured over 10,000 classic boards,
a resource's share of production (pips) swings a lot: wood's fair share is 22%, but 1 board in 20 gives it under
15.5%, and the worst boards give ore under 7%. About 1 board in 6 starves or floods some resource
(below 60% or above 140% of its fair share), and on 1 in 15 a resource has no tile better than a 3 or an 11.
The base game shrugs that off with 4:1 trades; these expansions put a price on single resources, so they make
skewed boards matter more:

| Expansion | Where the map bites | Fix |
|---|---|---|
| Commissions | an order asking 2 ore is dead on an ore-starved board | the fair-board rule below; plus every resource appears equally often across the order deck |
| Omens | *Gold rush (ore)* or *Drought (grain)* swing hard if one player owns that resource | the fair-board rule; resource omens come as a set of five (one per resource), so none is favoured |
| Guild Masters | Quartermaster / Smith depend on how much of a resource the map has; Navigator on the number of docks (9 on small maps, up to 11 on big ones) | draft **after** the map is shown and before placing, so players price the map in; bot simulation per layout size, tune per size if needed |
| The Council | mostly map-neutral (*Protected farmland* moves the robber's targets, but on every map alike) | none |

**Fair-board rule** (a lobby option, on by default whenever an expansion is on): every resource's share of
production within ±25% of its share of tiles, and every resource has at least one tile on a 5, 6, 8 or 9. About
a third of random boards pass on every layout we measured (classic, serpent, grand, reach), so the generator
needs ~3 tries: instant. It's worth having in the base game too.

**Glory target:** Commissions add up to 2 glory each, so games get shorter. Play to 11 with Commissions on;
decide the final number with the bot simulation.

## What each theme calls them

*Changed after launch:* the expansions themselves now have one name in every theme (Commissions, Omens, The
Council, Guild Masters, Far Reaches). Their contents still use the theme's words, and the characters keep their
themed names. The table below is the original idea, kept for reference.

| | Sky Islands | Neon Sprawl | Planet Foundry | Gunsmoke Gulch |
|---|---|---|---|---|
| Commissions | Sky charters | Gigs | Work orders | Wanted posters |
| Ambitions | Dreams | Side hustles | Quarterly targets | Grudges |
| Omens | Winds | News feed | Ticker tape | Telegraph |
| Almanac | Cloud seasons | Market cycle | Orbit (dawn, noon, dusk, night) | Seasons on the range |
| Moneylender | Cloud bank | Loan shark | Company credit | Saloon IOU |
| Ruins · relic | Sunken shrine · relic | Dead server · cache | Crashed probe · artefact | Old mine · nugget |
| Shifting Isles | Drift | Re-zoning | Tectonics | Land rush |
| Guild Masters | Sky guilds | Fixers | Specialists | Gunslingers |
| The Wonder | Sky Spire | Megatower | Space Elevator | Railroad to the coast |
| The Council | Wind Council | The Board | Shareholders' vote | Town meeting |
