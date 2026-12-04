# Night Market: ideas for later factions

Night Market has three factions so far: the Lantern Guild, the Alley Cats and the Mycelium. Any line-up of 2 to 4 works.
How to add a faction: see `FACTIONS.md`.

**Design rule:** factions never depend on each other's mechanics. A faction's rules only use the shared core (warriors,
buildings, ruling, battles, cards) and its own pieces; light, for example, only matters to the Lantern Guild.
This file keeps the ideas for later. None of them are built yet.

## Draft: the Fortune Tellers (moth seers)

**Who they are.** A troupe of fortune-telling moths. They barely fight. They score by **predicting what will happen
on the board**, and by nudging fate so it comes true.

**Works with any line-up.** Every omen is about things every faction does: warriors moving, battles, buildings going up
or being wrecked, who rules a clearing, and who scores. No omen names a faction or a faction's special pieces, so the
Tellers work the same against the Guild, the Cats, the Mycelium or any faction added later. The engine can check every
omen with the shared core alone: it compares the clearing before and after, and reads the core's own log lines
(battle, destroy, move, points).

**Best with:** 3 or 4 players (more going on to predict). Playable with 2, though, since every omen also counts events
caused by the Tellers' only rival.

### Pieces
- **Seers** (warriors, 8): move and fight like any warrior, and count toward ruling.
- **Fortune tents** (buildings, up to 3): any clearing with a free slot. Each tent gives a crafting pip of its suit.
  Wrecking a tent scores 1, like any building. (No bonus from the Guild's light: factions don't depend on each other.)
- **Omen tokens** (one per tent): placed face down on clearings. Everyone sees *where* an omen is,
  but not *what it predicts*.

### A turn
1. **Reveal.** Flip your omens from last turn and score the ones that came true. Take them back.
2. **Actions (2):** move, battle, pitch a tent (paying a card of the clearing's suit), or **read palms** (look at another
   player's hand: knowing who holds an ambush or can afford to build makes predictions better).
3. **Place omens (free).** Choose a clearing, then secretly choose what will happen there before your next turn.
4. **Draw** 1 card (plus 1 with 2 or more tents).

### Omens: what you can predict about a clearing
Each one is checked between placing it and the Tellers' next turn, against everything any faction did.

| Omen | Comes true if… | Points |
|---|---|---|
| Blood | a battle is fought there | 2 |
| Ruin | a building there is wrecked | 3 |
| Rise | a new building appears there (anyone's) | 2 |
| Crowd | at least 2 more warriors stand there than now (anyone's) | 2 |
| Change | it's ruled by someone else than now (or by nobody, or newly by someone) | 3 |
| Stillness | nothing changes there: same warriors, buildings and tokens | 1 |

One **fate omen** a turn, not tied to a clearing: name a *player* (a seat, never a faction type).
- **Rising star:** that player scores the most points this round. 2 points (3 if it isn't the current leader).

Wrong omens cost nothing, but that omen was wasted.

### Why it's interesting
- **The table talk.** Everyone sees glowing eye sigils over clearings, so they start avoiding them ("don't attack L5, the
  moths want blood there"). That avoidance is exactly what *Stillness* bets on.
- **It gets stronger as the game gets busier.** With aggressive factions on the table, Blood and Ruin pay often. In
  a calm game, Stillness and Rise do. The Tellers have to read the table, not a rulebook of one opponent.
- **Nudging fate.** Reading palms, a Whisper card effect (hand a card to another player to tempt them), and their own
  seers walking in to start a fight they predicted.

### How it fits the code
- One file, `factions/tellers.js`, like the others.
- Omens are tokens (`tk.tellers`) hidden with `viewToken`, as the Cats hide crates: other players see an omen but not
  its type.
- At placement the faction stores a snapshot of the clearing: warriors per faction, building count, tokens, ruler.
  At reveal it compares that snapshot with the board now, and reads the core's log for battles and wrecks.
- `min: 2`. The bot simulation balances it against every line-up like the other factions.
- **One core addition:** a generic "building placed" log line from `K.build`, so Rise doesn't depend on any faction's own log.

### Balance knobs to test
- Points per omen (the table above is a first guess); Stillness is the one most likely to be too easy.
- Omens per tent.
- Whether read palms should cost an action or be free once per turn.

### The look
Moths in shawls with glowing eye-spots on their wings. Striped tents with a crystal ball glowing inside. Omens float above
the clearing as slowly turning eye sigils, closed until revealed.

## Other faction ideas
**Adapted from fan-made factions (mechanics only):**
- **Bramble Market:** no warriors. Vines block alleys and hurt passers-by; night blooms score if left alone.
- **Turtle Caravan:** the whole faction rides a giant tortoise market that walks a route around the map.
- **Rooftop Revolution:** starts as a friendly protest and turns tyrannical; its rules change at 10 and 20 points.

**New:**
- **Night Watch:** programs its patrol route on cards each turn and must follow it, or falls into disarray.
- **Peddler:** a lone wanderer with a cart and items; quests from stalls; allies with or betrays anyone.
- **Pigeon Post:** delivers messages between clearings for points; sells what it overhears (peek at hands).
- **Fireworks Crew:** builds a show over several turns that scores big and lights or wrecks a whole area.
- **Noodle Guild:** feeds warriors; others buy meals and the Noodle Guild scores when they depend on it.
- **Rats' Union:** lots of cheap warriors with their own hidden drain network under the alleys.

## Other settings (from the first pitch)
- **Sky Islands at War:** Sky Barons (airships on wind lanes) vs the Storm Cult (no warriors; squalls and storms).
- **Fungal Underground:** Mole Kingdom (tunnels that rewire the map) vs the Mycelium.
- **Drowned Harbour:** Harbour Company (barges on canals) vs Tide Pirates.
- **Winter Frontier:** Frost Theocracy (shrines, stronger as winter deepens) vs Hunter Packs.
