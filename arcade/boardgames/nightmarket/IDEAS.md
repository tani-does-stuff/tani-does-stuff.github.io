# Night Market: ideas for later factions

Night Market has three factions so far: the Lantern Guild, the Alley Cats and the Mycelium (with a third player).
This file keeps the ideas for later. None of them are built yet.

## Draft: the Fortune Tellers (moth seers)

**Who they are.** A troupe of fortune-telling moths, drawn to the lanterns. Their tents glow in the lit streets.
They barely fight. They score by **predicting what the other factions will do**, and by nudging fate so it comes true.

**Best with:** 3 or 4 players. With only one opponent there is too little to predict.

### Pieces
- **Seers** (warriors, 8): move and fight like any warrior, and count toward ruling.
- **Fortune tents** (buildings, up to 3): only in **lit** clearings (moths need light), so they live close to the Guild.
  Each tent gives one omen a turn and a crafting pip of its suit. Destroying a tent scores 1, like any building.
- **Omen tokens** (one per tent): placed face down on a clearing. Everyone sees *where* an omen is, but not *what it predicts*.

### A turn
1. **Reveal.** Flip your omens from last turn. Each one that came true scores (see below). Then take them back.
2. **Actions (2):** move, battle, pitch a tent (a lit clearing with a free slot, paying a card of its suit), or
   **read palms** (look at another player's hand).
3. **Place omens (free):** one per tent. Choose a clearing, then secretly choose what will happen there before your next turn.
4. **Draw** 1 card (plus 1 with 2+ tents).

### Omens: what you can predict in a clearing
| Omen | Comes true if, before your next turn… | Points |
|---|---|---|
| Blood | any battle happens there | 2 |
| Ruin | a building there is destroyed | 3 |
| Change | a different faction rules it than now | 3 |
| Bloom | a building (any) is built or bloomed there | 2 |
| Shadow | a crate is smuggled in or raided there | 3 |
| Stillness | nothing at all happens there (no moves in or out, no battle) | 1 |

Wrong omens cost nothing, but that tent's omen was wasted.

### Why it's interesting
- **The table talk:** everyone sees glowing eyes on clearings, so the others start to avoid them ("don't attack L5, the moths
  want blood there"). That avoidance is exactly what *Stillness* bets on. It's a bluffing faction like the Cats, but with
  information about the future instead of hidden crates.
- **Nudging fate:** reading palms tells you who holds an ambush, or who can afford to build. A **Whisper** card effect could let the
  Tellers hand a card to another player to tempt them into the predicted move.
- **It ties to the others:** tents need light (the Guild's lantern posts), and *Shadow* omens feed on the Cats' smuggling.
  *Bloom* and *Change* feed on the Mycelium's mushrooms and its thralls.

### Rules engine notes
- The host engine already logs every event, so omens can be checked against the log between the Tellers' turns.
- Omens are hidden like the Cats' crates: `view()` shows the clearing and hides the type for everyone else.
- Needs 4-seat support at the long table (2 per long side).

### Balance knobs to test in the bot simulation
- Points per omen (the table above is a first guess).
- Tents only in lit clearings (strong tie to the Guild) or anywhere.
- Omens per tent, and whether *Stillness* is too easy in quiet corners of the map.

### The look
Moths in shawls with glowing eye-spots on their wings. Striped tents with a crystal ball that glows from inside.
Omen tokens float above the clearing as a slowly turning eye sigil that only opens when revealed.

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
