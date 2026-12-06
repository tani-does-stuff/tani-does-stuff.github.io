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
- **With one rival** every omen except Crowd pays 1 more, and the Tellers place 3 omens plus 1 per tent (up to 4).
- **With four factions** they place 1 omen plus 1 per tent (up to 3): the table is busy enough.
- **Fate** needs a clear winner (a tie doesn't count) and pays 1, or 2 if that player isn't leading.

Simulation (400 games per line-up, bots): the Tellers win 42% of their two-player games on average, 29% of three-player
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
- **Tram Line:** lays track along alleys. On track anyone moves 2 alleys for one move, but riders hand the Tram a card
  (their choice which). Scores for track joining corners of the map, and for fares collected.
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

## Other settings (from the first pitch)
- **Sky Islands at War:** Sky Barons (airships on wind lanes) vs the Storm Cult (no warriors; squalls and storms).
- **Fungal Underground:** Mole Kingdom (tunnels that rewire the map) vs the Mycelium.
- **Drowned Harbour:** Harbour Company (barges on canals) vs Tide Pirates.
- **Winter Frontier:** Frost Theocracy (shrines, stronger as winter deepens) vs Hunter Packs.
