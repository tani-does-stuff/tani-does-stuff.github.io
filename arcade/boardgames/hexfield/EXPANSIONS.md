# Hexfield: themes and expansions plan

Hexfield borrows the *kind* of game Catan is (hex islands, dice production, trading, building), with its own
names, art and rules text. The expansions below follow the same idea: they work like the official Catan
expansions mechanically, but use Hexfield's own names, cards, scenarios and look. No copied names, card texts,
scenario maps or artwork.

## How it fits together

- **A theme is a skin.** It names and colours the 5 resources, the tiles, the pieces, the robber, the wind
  cards, the two titles, glory, docks and the bank, and it brings a **3D kit** (what's under the board, the
  props on each tile, the road / settlement / city models, the robber model, the docks) and a panel style.
  The rules never know which theme is on.
- **An expansion is a rule module**, switched on in the lobby, like the Night Market factions. Each theme
  names the things an expansion adds (`exp` in `themes.js`), so any expansion works with any theme.

The five resource slots and what they pay for (the same in every theme):

| Slot  | Pays for                                   |
|-------|--------------------------------------------|
| wood  | roads, settlements                         |
| brick | roads, settlements                         |
| wool  | settlements, wind cards                    |
| grain | settlements, cities ×2, wind cards         |
| ore   | cities ×3, wind cards                      |

Resource colours: every resource card must keep dark text readable (contrast ≥ 4.5:1 against the ink colour,
#1d140c), and the five colours of a theme must stay clearly apart, also for colour-blind players.
`rescheck.py` checks both: run it on a new theme's colours before adding it.

## Themes

| Theme | Setting | Resources (wood, brick, wool, grain, ore) | Road · settlement · city | Robber |
|---|---|---|---|---|
| **Sky Islands** (built) | islands above the clouds | Cloudwood, Stone, Feathers, Sky wheat, Crystal | rope bridge · cottage · airship dock | the Storm Gull |
| **Neon Sprawl** (built) | a megacity at night, districts on pylons | Wire, Concrete, Data, Synth, Chips | cable run · safehouse · arcology | the Corp Drone |
| **Planet Foundry** (built) | an alien planet being turned into one giant factory: conveyor belts, resource nodes, corporate memos | Iron Ore, Limestone, Copper Ore, Biomass, Quartz | conveyor belt · outpost · factory | the Nest Crab |
| **Gunsmoke Gulch** (built) | a frontier gunsmiths' boomtown | Walnut, Adobe, Leather, Powder, Steel | trail · homestead · boomtown | the Outlaw Gang |

Later, per theme: a signature moment (Neon: data streams to the buildings a roll pays; Foundry: crates riding
conveyors to the buildings; Gunsmoke: a revolver-cylinder dice window and a standoff sting on a 7).

## Expansions (in build order)

1. **5–6 players** (built): with 5 or 6 players the island grows (Grand Isle, Great Ring, Long Reach: 30 hexes,
   11 docks; a small map picked in the lobby becomes Grand Isle), the wind-card deck grows to 34 (20 riders, 3 of
   each other action card, 5 points), and after each turn everyone else gets a **special building phase** in
   turn order: build roads, settlements, cities or buy cards, but no trading and no playing cards. You can only
   win on your own turn (points built in the special phase count once your turn starts).
2. **Event deck** (small, from the variant pack below, but useful early): a deck instead of dice that evens
   out the numbers, plus small events.
3. **Far Reaches** (like Seafarers) **— built (7 Dec 2026), a lobby switch.** As built: six scenarios of our own
   (New Horizons, Into the Fog, Scattered Isles, each for 3–4 and for 5–6 players), drawn as land in `rules.js`
   with a ring of sea added round every island; ships (wood + wool) on sea edges, the ship at the open end of a
   line moves once a turn; the pirate (a sea robber, chosen instead of the robber on a 7 or rider) blocks and
   steals from ships; gold fields pay any resource; fog hides land or sea until a road or ship reaches it (land
   pays its finder 1); +1 or +2 glory for each island settled beyond your starting ones; roads and ships make one
   route only through your own building; targets 12–13. Each theme has its own sea, ship and pirate in its kit
   (cloud sea + airships + Sky Pirates; the undercity + drones + Rogue AI; acid lakes + freight barges + the
   Swarm; open prairie + stagecoaches + Bandit Riders). The original plan:
   (medium–large): sea hexes around and between islands; a transport piece
   (airship / drone / freight barge / stagecoach) built like a road over sea, and the open end of a chain can
   move once per turn; transport chains count for the longest-route title; fog hexes turned over when reached;
   a gold tile that pays any resource; bonus glory for the first settlement on each new island; a sea robber
   (Sky Pirates) that blocks transport; scenario maps with their own setups and targets.
   Engine: sea hexes, transport edges, mixed routes, moving transports, a scenario format.
4. **Guilds & Storms** (like Cities & Knights; large): cities also make goods (three commodities); three
   upgrade tracks (trade, science, politics) paid with goods, each level unlocking an ability, the first to
   the top of a track holds a big-glory capital marker; defenders with three ranks, activated with the grain
   resource, which can chase the robber and block others; a periodic attack (the Storm) moving along a track
   on an extra die — when it arrives, active defenders must match the number of cities or a city is
   downgraded, and the best defender earns glory; progress cards (our own deck) replace wind cards, drawn by
   track; walls raise the hand limit.
5. **Traders & Tempests** (like Traders & Barbarians; a box of small lobby options): 2-player rules,
   a harbour-master title (most dock-side buildings), rivers with bridges that earn coin, fishing shoals,
   caravans, raiders. ("Friendly gull" already exists.)
6. **Sky Expeditions** (like Explorers & Pirates; builds on Far Reaches): transports carry settlers and crews
   to undiscovered islands; three mission tracks (fish, spice, pirate lairs); glory from missions.

Our own smaller expansions with new mechanics (commissions, secret ambitions, omens, seasons, a shared wonder,
a council…) are drafted in `CUSTOM-EXPANSIONS.md`.

### What each theme calls the expansion pieces

| | Sky Islands | Neon Sprawl | Planet Foundry | Gunsmoke Gulch |
|---|---|---|---|---|
| Sea | cloud sea | the undercity | acid lakes | open prairie |
| Transport | airship | drone route | freight barge | stagecoach |
| Gold tile | sun-gold isle | crypto vault | anomaly | gold seam |
| Sea robber | Sky Pirates | Rogue AI | Swarm | Bandit Riders |
| Goods (from wool / ore / wood cities) | Silk, Coin, Charts | Implants, Crypto, Code | Wire, Circuits, Frames | Saddles, Silver, Rifles |
| Attack · defenders | the Storm · Wardens | Corp Sweep · Netrunners | the Swarm · Security Bots | Outlaw Raid · Deputies |
| Event deck | Winds | News Feed | Ticker Tape | Telegraph |
