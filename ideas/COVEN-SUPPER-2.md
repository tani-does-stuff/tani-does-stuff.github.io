# Coven Supper: more variety and interaction (draft, not built)

The current game (`COVEN-SUPPER.md`) has one main kind of interaction: you drink each other's brews, and the brewer
gets praise. Almost every card gives silver, draws, renown or a buy, so turns feel alike, and nobody can do anything to
a rival on purpose except send a skull brew by crow.

This draft adds **new mechanics** and **about 40 new brews** to pick from. Nothing here is final: the plan is to pick
a first batch, test it with the bots and with friends, then keep what's fun.

**Design rules for every new card**
- **The guest line is where interaction lives.** Your brews are drunk by rivals far more often than by you (about 3 in
  4 at a 4-witch table), so a guest line can be a gift, a trap or a deal. Two cards already work that way: the heart
  brews and the skull brews.
- One clear thing per line, in plain words. If a card needs a reminder, it's too wordy.
- No new resource on the table if a card can do it with silver, renown, cards or the Pocket.
- Every mechanic has to work with bots, online, and on the TV guide.

---

## The new mechanics at a glance

| # | Mechanic | In one line | Interaction | Engine work |
|---|---|---|---|---|
| A | **Ladle** | put a brew from your hand on top of the Cauldron: the next witch draws it | direct, gift or trap | small |
| B | **Wards** | brews kept in your Pocket that you can reveal on a rival's turn | out-of-turn reactions | medium |
| C | **Simmer** | brews that stay in front of you and pay out at the start of your next turn | none, but planning | small |
| D | **Bubbling** | brews that do something the moment they're drawn, before anyone drinks them | table-wide surprises | small |
| E | **Hexes** | a small pile of ownerless junk cards you can push into a rival's next hand | direct attack | small |
| F | **Moons** | one shared rule change per round, from a small deck | everyone at once | medium |
| G | **Trades and thefts** | swap with the rack, take a rival's Pocket, copy a rival's brew | direct | small–medium |
| H | **Transmute** | banish a brew from your hand to take a better one from the rack | none, deck shaping | small |
| I | **Toasts** | table-wide brews: everyone gets something, you get more | group | small |
| J | **Secret asks** | one hidden goal per witch, revealed at the end | indirect | small |

Recommended first batch: **A, B, E, C, D** (interaction first, simplest rules), then **G** and **I**, then try
**F** and **J** as lobby options.

---

## A. Ladle (set up the next witch's draw)

**Rule:** "Ladle a brew" = put a brew from your hand face up on top of the Cauldron. The next witch to draw takes it.
- Gift: ladle Rowan's own brew so they get its brewer line.
- Trap: ladle a skull brew, or a plain Pinch of Salt to waste one of their 5 draws.
- Because it's face up, everyone sees what's coming. A Ward (B) or a draw (Twin Toadstools) can dodge it.

| Brew | Cost | Element | Brewer line | Guest line |
|---|---|---|---|---|
| Witch's Ladle | 3 | Charm | +1 silver. Ladle a brew from your hand | +1 silver |
| Gravy Boat | 2 | Water | Draw 1, then ladle a brew from your hand | Draw 1 |
| Hand-me-down Stew | 4 | Earth | +2 silver. You may ladle this instead of discarding it | +2 silver. Ladle a brew from your hand |

## B. Wards (reactions on a rival's turn)

**Rule:** a Ward is a brew with a **Ward line**. It only works from your **Pocket**, face down. When its trigger
happens on someone else's turn, you may reveal it, do the Ward line, and it goes to the Dregs. If you don't use it,
next turn it's in your hand as normal and you drink it.
- This makes the Pocket a real choice: keep a strong brew for next turn, or a Ward to protect yourself.
- Online: when a trigger happens, the witch with a Ward gets a small "Use your Ward?" popup with a few seconds to
  answer (bots answer at once). On the TV and in the log: "Hazel revealed a Ward!"

| Brew | Cost | Element | Brewer line | Guest line | Ward line (from your Pocket) |
|---|---|---|---|---|---|
| Rowan Charm | 3 | Charm | +2 silver | +1 silver | When you would lose renown, lose none |
| Mirror Tea | 4 | Water | +1 renown, draw 1 | Draw 1 | When a rival sends you a brew by crow, send it on to the witch on your left |
| Stolen Thunder | 4 | Air | +2 renown | +1 renown | When a rival claims an ask, you also get 2 renown |
| Uninvited Guest | 3 | Fire | +2 silver | +1 silver | When a rival drinks one of your brews, they praise you once more |
| Salt Ring | 2 | Earth | +1 silver | +1 silver | When a Hex would go to your hand, banish it instead |

## C. Simmer (pay later)

**Rule:** a Simmer brew isn't finished when you drink it. You leave it face up in front of you, and at the start of
your next turn you do its **Later** part, then it goes to the Dregs.
- Lets you trade now for later (and the guest version can trade a rival's now for their later).
- A rival who drinks your Simmer brew also keeps it until their next turn, so it stays out of the Cauldron longer.

| Brew | Cost | Element | Brewer line | Guest line |
|---|---|---|---|---|
| Slow Cauldron | 3 | Earth | Nothing now. Later: +4 silver | Nothing now. Later: +2 silver |
| Overnight Oats | 2 | Earth | +1 silver. Later: draw 1 | Later: +1 silver |
| Moon-Steeped Tea | 5 | Water | +1 renown. Later: +2 renown | Later: +1 renown |
| Smouldering Coals | 4 | Fire | Later: +2 silver, +1 buy | Later: +1 buy |

## D. Bubbling (when drawn)

**Rule:** a Bubbling brew has a **Bubbles** line that happens the moment anyone draws it, before they drink anything.
Then it's a normal brew in their hand.
- Makes the shared Cauldron feel alive: buying one changes what happens on other witches' turns.

| Brew | Cost | Element | Bubbles (when drawn) | Brewer line | Guest line |
|---|---|---|---|---|---|
| Fizzing Punch | 3 | Water | Every witch gets +1 silver on their next turn | +2 silver | +1 silver |
| Hiccup Draught | 2 | Air | Its brewer gets 1 renown | +1 renown | Draw 1 |
| Boiling Over | 4 | Fire | The witch who drew it draws 1 more | +2 silver, +1 buy | +1 silver |
| Restless Spirits | 3 | Charm | Shuffle the Dregs into the Cauldron now | Draw 2 | Draw 1 |

## E. Hexes (junk you push on rivals)

**Rule:** a small supply of **Hex** cards (about 12) sits next to the rack. They have no owner and no element.
- Drinking a Hex does nothing; it's a wasted card. Banishing it is the way to get rid of it.
- "Hex a rival" = take a Hex from the supply and send it by crow to them (it joins their next hand), on top of your
  normal hold-back.
- At the end, each Hex in your hand, Pocket or crow pile costs 1 renown. Hexes in the Cauldron or the Dregs belong to
  nobody.
- This gives banishing cards (Scour the Pot, Graveyard Moss, Whistling Mint) a new job.

| Brew | Cost | Element | Brewer line | Guest line |
|---|---|---|---|---|
| Toad Spit | 2 | Water | +1 silver. Hex the witch with the most renown | +1 silver |
| Hex Bag | 4 | Charm | +2 silver. Hex a rival | Hex yourself. Its brewer gets 2 praise |
| Cleansing Smoke | 3 | Air | +1 renown. Banish up to 2 Hexes from your hand | Banish a Hex from your hand |
| Bramble Brew | 3 | Earth | +2 silver. If a Hex is in your hand, +1 renown | +1 silver |

## F. Moons (one shared rule per round)

**Rule:** a small Moon deck (8 cards). At the start of each round, turn one face up. Its rule is on for that round.
Lobby option: Moons on or off.

| Moon | This round |
|---|---|
| Full Moon | Air brews give their drinker +1 renown |
| Harvest Moon | Earth brews cost 1 less on the rack |
| Blood Moon | Skull brews hurt guests twice as much, and cost 1 less |
| New Moon | Nobody gets praise this round |
| Blue Moon | Each witch may claim two asks this round |
| Mooncalf | The Hedge Witch (or, with 3+ witches, every witch) buys the cheapest herb at the round's end |
| Hunter's Moon | The first witch to send a brew by crow this round gets 2 renown |
| Thunder Moon | Everyone draws 6 instead of 5 |

## G. Trades and thefts

| Brew | Cost | Element | Brewer line | Guest line |
|---|---|---|---|---|
| Swapper's Spoon | 3 | Charm | Swap a brew in your hand with one on the Herb Rack costing up to 1 more (the rack's goes to your hand, in your colour) | +1 silver |
| Pickpocket Pie | 4 | Fire | +1 silver. Look at a rival's Pocket; you may take it into your hand | +1 silver |
| Borrowed Broom (rework) | 4 | Charm | +1 buy. You may buy from a rival's Brewing shelf at full price (it changes colour to yours) | +1 buy |
| Twin Spell | 5 | Charm | A rival's brew you've drunk this turn: drink it again, as its brewer | +1 silver |
| Gossip Tea | 3 | Water | The witch with the most renown loses 1, you gain 1 | Draw 1. The witch with the most renown loses 1 |

## H. Transmute (upgrade your deck)

**Rule:** "Transmute" = banish a brew from your hand, then take one from the Herb Rack costing up to 2 more,
straight into Brewing in your colour.

| Brew | Cost | Element | Brewer line | Guest line |
|---|---|---|---|---|
| Alchemist's Kettle | 4 | Fire | Transmute a brew | +1 silver |
| Lead to Gold | 5 | Earth | Transmute a brew. If you banished a rival's brew, +1 renown | +2 silver |
| Old Recipe Book | 3 | Charm | Banish a plain brew from your hand, take a herb costing up to 3 | +1 silver |

## I. Toasts (everyone drinks)

**Rule:** a Toast line gives something to **every** witch, and the drinker gets a little more. It keeps everyone
watching other witches' turns.

| Brew | Cost | Element | Brewer line | Guest line |
|---|---|---|---|---|
| Wassail Round | 5 | Water | Every witch +1 renown; you +2 more | Every witch +1 renown. Its brewer gets 2 praise |
| Pass the Bottle | 3 | Fire | Every witch draws 1 next turn; you +2 silver | Every witch draws 1 next turn |
| Midnight Feast | 6 | Earth | Every witch +1 silver next turn; you +3 renown | You +2 renown |
| Coven Song | 4 | Air | Every witch +1 silver next turn; you +1 renown for each witch with more renown than you (max 3) | +1 renown |

## J. Secret asks

**Rule (lobby option):** each witch is dealt one **secret ask** at the start, from a small deck of 10. It's revealed
at the end and pays out if met *over the whole supper*.
- Examples: "Own 4 Water brews" (+5), "Be praised by every rival at least 3 times" (+5), "Banish 4 brews" (+4),
  "End with no Hexes" (+3), "Send 4 brews by crow" (+4).
- Adds a reason to read rivals' buys ("Rowan keeps buying Water…").

---

## What changes in the game and on screen

- **Card faces:** a third line for Wards ("Ward"), Simmer ("Later") and Bubbling ("Bubbles"), shown only when the
  card has one, plus a small icon in the art strip: shield (Ward), clock (Simmer), bolt (Bubbling), skull-hex (Hex).
  All in Font Awesome 6.5.2 (shield-halved, clock, bolt, ghost).
- **Table:** a Hex pile beside the rack, the face-up ladled brew on top of the Cauldron, Simmer brews lying in front
  of their witch, the Moon card hanging over the Cauldron.
- **Panel:** a small "Use your Ward?" popup; a "Later" row in your hand area for Simmer brews.
- **TV guide:** one new channel per mechanic that ships, built from real moves like the others.
- **Bots:** each mechanic gets a simple scoring rule (for example: ladle a skull brew if the next witch is the
  leader; use a Ward whenever it triggers; Transmute the cheapest plain brew).
- **Sim:** new switches (`LADLE=1`, `WARDS=1`, `HEX=1`, `MOONS=1`…) to compare win rates and game length with and
  without each mechanic.

## Risks to watch in testing

- **Slower turns.** Wards and Moons add things to check. If games stretch past 45 minutes, cut Moons first.
- **Ganging up on the leader.** Hexes and Gossip Tea hit the leader; that's a catch-up tool, but it can feel mean.
  Keep Hex cards few and the end penalty small.
- **Too many lines on a card.** A card with a Brewer, Guest and Ward line is the most we allow.
- **Ladle in 2-witch games:** the next witch is always the same rival, so it's stronger. May need "with 2 witches,
  ladle goes to the bottom" or simply leaving Ladle cards out of 2-witch suppers.

## Suggested next steps

1. Pick the mechanics you like (or cut some), and the cards from each.
2. I add them to `cards.js` and the engine behind lobby switches, plus bot rules and sim switches.
3. Sim each mechanic on its own and together; tune costs.
4. Playtest with friends using one mechanic at a time, so feedback is clear.

## As built (2026-12-10): Ladle, Wards, Simmer, Bubbling, Hexes, Toasts

Six of the ten went in, each behind a lobby switch (all on to start; `COV.MODS` in cards.js, `mods` in the game options;
a brew with `mod` stays out of the herb pile unless its switch is on). 24 new brews, 4 to 5 per trick.

- **Ladle:** Witch's Ladle (3, +2 silver), Gravy Boat (2), Hand-me-down Stew (4, the guest ladles). The ladled brew
  sits face up on the Cauldron (3D table, panel note, TV).
- **Wards:** Salt Ring (Hex), Mirror Tea (crow), Stolen Thunder (a rival claims an ask: +2), Uninvited Guest (+1 praise),
  Rowan Charm (ladle). **Change from the draft:** a Ward triggers by itself from the Pocket, no "use it?" popup. That
  keeps rivals' turns fast online. Your own Pocket is empty during your turn, so Wards only fire on rivals' turns.
- **Simmer:** Slow Cauldron, Overnight Oats, Moon-Steeped Tea, Smouldering Coals. The "Later" line pays at the start of
  the drinker's next turn; simmering brews show on seat chips, in the hand note and in front of the witch on the table.
- **Bubbling:** Fizzing Punch, Hiccup Draught (cost 4 after the sim; it won 30%+ at 2 and 3), Boiling Over, Restless Spirits.
- **Hexes:** 12 in the supply. Toad Spit, Hex Bag (Hex every rival ahead of you), Cleansing Smoke, Bramble Brew.
- **Toasts:** Wassail Round, Pass the Bottle, Midnight Feast, Coven Song.
- **Bots:** buy Wards a little more, bin Hexes first, ladle Hexes / skull brews to the next witch, keep one Ward in the Pocket.
- **Sim** (`MODS=all node tools/covensim.js`): no rule errors; seat wins 4p 23/23/27/28, 5p 16/20/19/23/21. No single
  trick skews seats (checked one at a time). Weakest: Wards and Restless Spirits (14–16% winner share at 5p, fair 20%).
- **TV:** channel 8 "Brew tricks" plays one turn showing all six; the Words channel and How to play list the new words.

Still drafts: Moons, Trades, Transmute, Secret asks.
