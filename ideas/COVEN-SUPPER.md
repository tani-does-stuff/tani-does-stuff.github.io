# Coven Supper: a shared-deck deckbuilder for The Back Room (playable in the lobby)

At midnight the coven meets for supper, and every witch adds brews to one big shared Cauldron. You build the deck with
the whole coven, not on your own: every brew you buy goes into the Cauldron in your colour. Drink your own brew and you
get its full strength. Drink a rival's and you get a weaker sip, and its brewer earns **praise** (1 renown).

2–5 witches (2 with a stand-in Hedge Witch) · about 30 minutes · size M. Was "Potluck" (idea 17 in
`DECKBUILDERS-2.md`); same rules, reskinned to be more magical.

- **Play it:** The Back Room lobby → Coven Supper. Host a table, invite friends, fill empty seats with bots, play at
  the 3D bar. `coven/draft.html` is the old one-page draft against bots (`?auto` to watch a bot play your seat).
- **Balance sim:** `node tools/covensim.js [games] [players]`. **Table test:** `node tools/coventable.js` (host, guest
  and 2 bots play a whole supper online at the bar; desktop + 390px screenshots). Draft page: `tools/covendraft.js`.
- Code still uses the first draft's words inside (`table`, `side`, `pantry`, `oven`, `fridge`, `fl`, `coins`, `comp`,
  `chef`); the header of `core.js` maps them.

## How to play

### What you're trying to do
Earn the most **renown** by the time the herbs run out. Renown comes from five places:
1. **Your own brews** (their brewer lines often give renown).
2. **Guest sips** (some guest lines give renown too).
3. **Praise**: every time a rival drinks one of your brews, you get 1 renown (2 for generous brews).
4. **The Coven Mother's asks**: small goals you meet during a turn.
5. **Full circles** at the end: sets of your own Earth, Water, Fire and Air brews.

### The table
| Thing | What it is |
|---|---|
| **The Cauldron** | the shared draw pile, face down. Everyone draws from it. |
| **The Dregs** | the shared discard pile, face up. When the Cauldron is empty, the Dregs are stirred back in (shuffled). |
| **The Herb Rack** | the market: 5 brews face up, plus two plain brews always on sale (Pinch of Salt 2, Nettle Tea 3). |
| **Herbs left** | the face-down pile that refills the Herb Rack. When it runs out, the supper is nearly over. |
| **Brewing** | brews bought this round bubble here, then pour into the Dregs together at the end of the round. |
| **Your Pocket** | one brew you saved from last turn. |
| **Banished** | gone for good. |

### A brew card
- A coloured **band** across the top with the brew's name: the colour is its brewer (plain cream on the Herb Rack).
- An **element**: Earth, Water, Fire, Air, or Charm (tricks; Charms don't count for circles).
- Two lines: **Brewer** (what it does when it's yours) and **Guest** (what it does for anyone else). The line that
  applies to you is bold.
- Badges: a **heart** means generous (its brewer gets 2 praise), a **skull** means jinxed (bad for guests), "plain"
  means it earns no praise.
- **Silver** is the money. It doesn't carry over: spend it this turn or lose it.

### Setting up
1. Each witch picks a colour and adds 5 plain brews to the Cauldron: 3 **Pinch of Salt** (+1 silver),
   1 **Nettle Tea** (draw 1) and 1 **Grandmother's Recipe** (+2 silver and +1 renown for you; +1 silver for a guest).
   Shuffle. With 4 witches the Cauldron starts with 20 brews, all mixed together.
2. Shuffle the 113 herb cards and deal **12 per witch** (at least 36) as the Herbs left pile; put the rest away.
   Turn 5 face up as the Herb Rack. Every supper sees a different spread.
3. Turn up 3 of the Coven Mother's 14 **asks**.
4. **Head start:** later seats start with a little renown, because the first witch picks first:
   2 witches 0/2 · 3 witches 0/1/2 · 4 witches 0/1/1/2 · 5 witches 0/1/1/2/2.
5. Optional: deal each witch a **familiar** (a small always-on power).

### Your turn
1. **Draw** up to 5 brews from the Cauldron. Your Pocket brew and anything a crow brought you count towards the 5.
2. **Drink** brews one at a time, in any order:
   - **Your colour:** do its **Brewer** line.
   - **Anyone else's colour:** do its **Guest** line, and its brewer gets **praise** (+1 renown, 2 if generous, none if
     plain). You praise each rival **once a turn** at most: a second brew of theirs still works, but earns them nothing.
   - Order matters. Draw brews first to see more; save "for each ... you've drunk this turn" brews for last.
3. **Buy** one brew whenever you have the silver (some brews give extra buys). Pay its cost; it goes to **Brewing** in
   your colour. A new herb fills the gap on the rack.
4. **Hold back one brew** you haven't drunk:
   - put it in your **Pocket** for next turn, or
   - **send it by crow** to the witch on your left (it becomes part of their next hand).
5. **Drain your cup:** every other brew still in your hand is drunk now, good or bad.
6. **Claim an ask** if you met one this turn (only one per turn; take the biggest). A new ask replaces it.

The drained brews and everything you drank go to the Dregs. The witch on your left goes next.

### End of each round (after the last witch)
- Everything **Brewing** pours into the Dregs at once.
- The **oldest herb wilts**: the leftmost brew on the Herb Rack is banished and a new one comes out.
- With 2 witches, the **Hedge Witch** buys the cheapest brew on the rack (it joins the Dregs in her colour).

### The end
When the last herb comes out of the Herbs left pile, finish the round so everyone has the same number of turns. Then:
- Each **full circle** you own is worth **4 renown**: one Earth, one Water, one Fire and one Air brew in your colour,
  anywhere (Cauldron, Dregs, hands, Pockets). Plain brews, Charms and the Cursed Crumpet don't count.
- **Most renown wins.** Tie: the witch with fewer brews in play (the tidier witch) wins.

### Choices that matter
- **Whose brew to buy for.** You only draw your own brews about 1 time in 4 at a 4-witch table. The rest of the time a
  rival drinks it, and you get praise. Generous brews (heart) earn 2 praise every time; selfish brews (strong brewer
  line, weak guest line) only shine when you draw them.
- **Feeding rivals.** A brew with a great guest line helps whoever draws it. Is the praise worth it?
- **The crow.** Send a jinxed brew to the witch on your left, or send them one of their own brews as a favour.
- **Your Pocket.** Save a brew that's better next turn (a Pocket Pasty, or something for an ask).
- **Banishing.** Scour the Pot, Graveyard Moss and Whistling Mint clear weak brews. Banishing a rival's brew stops
  their praise from it for good.
- **Copy the Spell** turns a rival's brew you just drank into yours.
- **Circles.** A late Water brew can be worth 4 renown if it completes a circle.

### Two-witch supper
A **Hedge Witch** joins without a seat: her 5 plain brews go in the Cauldron, her brews give guest lines and no
praise, and each round she buys the cheapest herb. She keeps the Herb Rack moving and the Cauldron mixed.

### A sample turn (4 witches, you're yellow, blue sits on your left)
You draw Ember Broth (yours), Pinch of Salt (blue), Moth Wing Meringue (red), Phoenix Tisane (blue); your Pocket holds
Dew Water (red).
- **Ember Broth**, brewer line: +3 silver.
- **Dew Water**, guest: draw 1 (Twin Toadstools, yours). Red gets 1 praise.
- **Twin Toadstools**, brewer: draw 2 (a green Pinch of Salt and a blue Cursed Crumpet). Drink the Salt: +1 silver (plain:
  no praise).
- **Moth Wing Meringue**, guest: draw 1 (Nettle Tea, yours). Red already got praise from you this turn, so none.
- 4 silver: buy a second **Ember Broth**. It goes to Brewing in yellow.
- Hold back: send blue's **Cursed Crumpet** by crow back to blue (they'll drink their own: +1 silver, banished).
- Drain your cup: **Phoenix Tisane** (blue's: +1 silver as guest, blue gets 1 praise) and your **Nettle Tea**
  (draw 1, too late to matter).
- Asks: you met **Three elements** (Twin Toadstools: Earth, Ember Broth: Fire, Moth Wing Meringue: Air) and **Round the
  circle** (red, green, blue and you). One per turn: take Three elements, +6 renown.

## The brews

**Card shape:** regular playing cards (5:7, small rounded corners). The draft tints the element strip: Earth sage,
Water pale blue, Fire peach, Air lilac, Charm straw.

### Plain brews (every witch starts with these; no praise; don't count for circles)

| Brew | × per witch | Brewer line | Guest line |
|---|---|---|---|
| Pinch of Salt | 3 | +1 silver | +1 silver |
| Nettle Tea | 1 | Draw 1 | Draw 1 |
| Grandmother's Recipe | 1 | +2 silver, +1 renown | +1 silver |

Pinch of Salt (2 silver) and Nettle Tea (3) are always on sale next to the Herb Rack.

### Earth (10 brews)

| Brew | Cost | × | Brewer line | Guest line | |
|---|---|---|---|---|---|
| Mandrake Root | 2 | 3 | +2 silver | +1 silver |  |
| Twin Toadstools | 3 | 3 | Draw 2 | Draw 1 |  |
| Bay Leaf Bundle | 3 | 2 | +1 silver, +1 buy | +1 silver |  |
| Stone Soup | 4 | 2 | +1 renown for each Earth brew you've drunk this turn | +1 renown |  |
| Acorn Cup | 1 | 3 | +1 silver, draw 1 | +1 silver |  |
| Salt Circle | 3 | 2 | +1 silver for each Pinch of Salt you've drunk this turn, +1 buy | +1 silver |  |
| Graveyard Moss | 2 | 2 | +1 silver. You may banish a brew from your hand | +1 silver |  |
| Truffle Tonic | 4 | 2 | +2 silver, +1 renown | +1 silver |  |
| Bitter Belladonna | 3 | 2 | +3 silver | +1 silver, lose 2 renown | jinxed |
| Moonwort | 2 | 2 | +1 renown | Draw 1 |  |

### Water (8 brews)

| Brew | Cost | × | Brewer line | Guest line | |
|---|---|---|---|---|---|
| Dew Water | 2 | 3 | Draw 1, +1 silver | Draw 1 |  |
| Willow Tea | 3 | 2 | +1 silver, draw 1 | +1 silver |  |
| Bubbling Spring | 4 | 2 | Draw 3, then send a brew from your hand by crow | Draw 1 |  |
| Night Owl Coffee | 3 | 2 | +1 buy, draw 1 | Draw 1 |  |
| Silver Stream | 2 | 3 | +1 silver, +1 buy | +1 silver |  |
| Mermaid Cocoa | 4 | 2 | +1 renown for each Air brew you've drunk this turn | +1 renown |  |
| Wassail Bowl | 5 | 2 | +2 silver, draw 1 | +2 silver. Its brewer gets 2 praise | generous |
| Lily Pad Potion | 3 | 2 | +1 silver, +1 renown | +1 silver |  |

### Fire (12 brews)

| Brew | Cost | × | Brewer line | Guest line | |
|---|---|---|---|---|---|
| Ember Broth | 4 | 3 | +3 silver | +2 silver |  |
| Wyrmfire Draught | 4 | 2 | +4 silver | +1 silver, lose 2 renown | jinxed |
| Phoenix Tisane | 5 | 2 | +2 renown | +1 silver |  |
| Stew of Plenty | 6 | 2 | +3 renown | +2 renown. Its brewer gets 2 praise | generous |
| Scrying Soup | 3 | 2 | Look at the top 3 of the Cauldron and take one into your hand | +1 silver |  |
| Hearth Pot | 5 | 2 | +1 silver for each witch whose brew you've drunk this turn | +1 silver |  |
| Bonfire Toddy | 6 | 2 | +2 renown, draw 1 | +1 renown |  |
| Ember Rice | 3 | 3 | +2 silver, +1 more if you've drunk an Earth brew | +1 silver |  |
| Spitfire Skewers | 4 | 2 | +1 silver, +1 buy, draw 1 | +1 silver |  |
| Forge Porridge | 5 | 2 | +4 silver, +1 renown | +2 silver |  |
| Hearthcakes | 3 | 3 | +2 silver | +1 silver. Its brewer gets 2 praise | generous |
| Pocket Pasty | 2 | 2 | +1 silver, +2 more if it came from your Pocket or by crow | +1 silver |  |

### Air (10 brews)

| Brew | Cost | × | Brewer line | Guest line | |
|---|---|---|---|---|---|
| Cloud Puff | 2 | 3 | +1 renown | +1 renown |  |
| Moth Wing Meringue | 3 | 2 | +1 renown, draw 1 | Draw 1 |  |
| Moonbeam Tower | 5 | 2 | +1 renown for each different element you've drunk this turn | +1 renown |  |
| Featherlight Pudding | 3 | 2 | +1 renown, +1 more if you've drunk a Fire brew | +1 silver |  |
| Starfruit Tart | 4 | 2 | +2 renown | +1 renown |  |
| Snow Sherbet | 2 | 3 | +1 renown, +1 silver | +1 silver |  |
| Seven-Layer Sky Cake | 7 | 2 | +4 renown | +2 renown. Its brewer gets 2 praise | generous |
| Fortune Wafer | 1 | 3 | Draw 1. +1 renown if it's your brew | Draw 1 |  |
| Pixie Floss | 2 | 2 | +2 silver | Lose 1 silver | jinxed |
| Whistling Mint | 3 | 2 | +1 renown. You may banish a brew from your hand | +1 silver |  |

### Charms (9 brews)

| Brew | Cost | × | Brewer line | Guest line | |
|---|---|---|---|---|---|
| Scour the Pot | 3 | 2 | Banish up to 2 brews from your hand or the Dregs | You may banish a brew from your hand |  |
| Copy the Spell | 3 | 2 | A rival's brew you've drunk this turn becomes yours | +2 silver |  |
| Echo Charm | 4 | 2 | Drink a brew you've already drunk this turn again | +1 silver |  |
| Taster's Charm | 5 | 2 | +1 renown for each witch whose brew you've drunk this turn | +1 renown |  |
| Offering Bowl | 3 | 2 | +1 silver for each praise you got since your last turn (max 4) | +1 silver |  |
| Broom Delivery | 4 | 2 | +2 buys, +1 silver | +1 buy |  |
| Summoning Circle | 6 | 2 | Take a Herb Rack brew costing 4 or less for free | +1 silver |  |
| Deep Pockets | 2 | 2 | You may keep up to 3 brews in your Pocket this turn | +1 silver |  |
| Borrowed Hat | 3 | 2 | Your next brew this turn uses its brewer line, even if it isn't yours | +1 silver |  |

### Jinx (1 brew)

| Brew | Cost | × | Brewer line | Guest line | |
|---|---|---|---|---|---|
| Cursed Crumpet | 1 | 4 | +1 silver, then banish this | Lose 2 renown, then banish this | jinxed |

"Each witch whose brew you've drunk" counts you too.

## The Coven Mother's asks (3 face up, one claimed per turn)

| Ask | Do this in one turn | Renown |
|---|---|---|
| Three elements | drink an Earth, a Fire and an Air brew | 6 |
| Own medicine | drink 3 of your own brews | 6 |
| Round the circle | drink brews from 3 different witches (you count) | 5 |
| Silver spender | spend 8 silver | 5 |
| Bottomless cup | drink 7 brews | 5 |
| Just a sip | drink 3 brews or fewer and buy one costing 5 or more | 5 |
| Deep waters | drink 2 Water brews | 4 |
| Head in the clouds | drink 2 Air brews | 4 |
| Down to earth | drink 2 Earth brews | 4 |
| Playing with fire | drink 2 Fire brews | 4 |
| Busy hands | drink 2 Charms | 4 |
| Just looking | buy nothing, and send a brew by crow | 4 |
| Clear the air | banish 2 brews | 4 |
| Market night | buy 2 brews | 4 |

## Familiars (optional, off by default)

Win rates from the sim (4 witches, 600 suppers, 25% is fair).
- **Old Toad:** your own Air brews give you +1 renown when you drink them. *(25%; was "Air brews earn 2 praise", 36%)*
- **Magpie:** the first time each turn you drink a rival's brew, +1 silver. *(24%)*
- **Hedgehog:** every Pinch of Salt you drink (anyone's) gives +1 more silver. *(26%)*
- **Crow:** sending a brew by crow gives you +2 renown. *(27%)*
- **Black Cat:** once a turn, banish a rival's Pinch of Salt from your hand and draw a new brew. *(23%; bots use it now)*

## Look

- Signature colour: **deep violet** `#5b3a8c` with mustard (the brand tag); the top bar is a dark plum.
- Cards: cream, a colour band for the brewer, 2px black border, 7px corners, offset shadow, tinted element strip.
- Icons (Font Awesome 6.5.2 solid, all checked): seedling (Earth), droplet (Water), fire (Fire), wind (Air),
  wand-sparkles (Charm), cube (Pinch of Salt), mug-hot (Nettle Tea), book (Grandmother's Recipe), skull (jinxed),
  heart (generous), scroll (asks), mortar-pestle (Herb Rack), hand-sparkles (your hand). Also available for later:
  flask, flask-vial, moon, star, crow, cat, hat-wizard, feather-pointed.
- Witch colours in the draft: mustard, sky, sage, coral, lilac; the Hedge Witch is oat. All light, for dark text;
  check contrast ≥ 4.5 with `#1d140c` before the real build.
- Later: pixel-art brews in the PSX style; in the 3D bar, the Cauldron is a big pot over a fire, the Dregs a stack of
  cards, Brewing a row of bubbling bottles, the Herb Rack a shelf of jars, asks as scrolls pinned to a post.

## Screens

**Rough draft (built):** one page against bots: seats with renown and circles, the asks, the Herb Rack (tap to buy),
your hand (tap to drink), a hold-back step (tap a brew: Pocket, tap again: send by crow, again: drink it), a pick popup
for brews that ask for a choice, a plain-English log, a short how-to-play, and results showing where each witch's
renown came from. Works at 390px.

**At the bar (built):** `coven/game.js` (Host + Client, online through `NSNet`, bots fill empty seats and take over a
witch who leaves) and `coven/board3d.js` (the table). Everything lies flat on the felt so every seat can see it: the
Cauldron bubbles over a fire in the middle (its colour is the last element drunk), the Dregs on its left, Brewing
bottles on its right, the Herb Rack laid out in front of it (tap a herb to buy it; the ones you can afford glow), and
whatever the current witch has drunk this turn behind it. Each witch has a face-down hand, a Pocket card and a name tag
with renown; a gold ring marks whose turn it is. The camera pulls back for 4–5 witches.

The side panel is kept short: a status line with a one-line hint, the witches as small chips (name, renown; familiar
and circles in the tooltip), a turn bar (silver, buys, the next step), your hand as small cards that show only the line
that applies to you (both lines in the tooltip), the Herb Rack and the asks as one-line rows, then how to play and the
log. Holding back is its own step: each card gets Pocket and Crow buttons, then End turn. Praise and "your turn" show
as moment cards over the table.

**Later:** pixel-art brews on the cards.

**Hidden information:** hands, Pockets and crow deliveries are private; the Cauldron's order is hidden (Scrying Soup
shows its 3); the Dregs, Brewing, Herb Rack, renown and every brew's owner are public. `COV.view(s, seat)` does this.

## Bots (`coven/bot.js`)

Plain scoring, no AI. Moods: *generous* (likes praise), *selfish* (likes brewer lines, avoids feeding rivals), *tidy*
(likes banishing), *mean* (likes jinxed brews for rivals).
- **Drink:** drawing brews first, "for each" brews late, Copy the Spell and Echo Charm last. Never drinks a brew that
  hurts by choice (it's sent by crow, kept, or drunk when the cup is drained). Keeps a Pocket Pasty for next turn.
- **Buy:** `plays left × (my share × brewer value + others' share × (praise − harm to me))`, plus 1.2 if it fills the
  element I'm shortest of for circles. Buys if the score is over 0.5.
- **Hold back:** sends a jinxed brew by crow (generous bots send the left witch one of their own), else keeps its best.

## Balance: what the sim says (bots, 600–1500 suppers)

`node tools/covensim.js 1000 2,3,4,5`. Switches (env): `FAM=1`, `JINX=0`, `PILE=10`, `HEAD=0/1/1/2`, `CLEAR=0`,
`REQS=0`, `SPOIL=0`, `CARDS=1`.

| Witches | Rounds | Winner / average renown | Margin | Renown from: brewer · guest · praise · asks · circles | Wins by seat |
|---|---|---|---|---|---|
| 2 (+Hedge Witch) | 8.0 | 26 / 23 | 6.7 | 26 · 7 · 19 · 24 · 19 % | about even |
| 3 | 7.9 | 31 / 25 | 5.3 | 22 · 9 · 33 · 18 · 15 % | 35 / 31 / 34 |
| 4 | 8.9 | 36 / 29 | 4.8 | 15 · 9 · 40 · 15 · 16 % | 27 / 23 / 25 / 25 |
| 5 | 9.5 | 40 / 32 | 4.9 | 12 · 9 · 44 · 13 · 16 % | within noise |

About 6 brews drunk per turn. No rule errors. Every step checks that no card is lost or made up.

**Rules that came from the sim (in the Potluck draft):** plain brews earn no praise (it was 75% of all points);
Brewing (the first seat won 48%, now about 25%); the head start; draining your cup (otherwise jinxed brews did nothing).

**The refine pass (this version):**
- **Praise cap:** you praise each rival once a turn (a generous brew still gives 2). Praise fell from 50% to 40% of
  renown at 4 witches, 53% to 44% at 5. Tighter caps barely moved it further; the rest is the game's hook.
- **Circles worth 4** (was 3) and **asks worth 1 more** (4–6): more ways to score that aren't praise.
- **Jinxes cost guests 2 renown** (was 1): now about 1.1 renown a witch a supper, so they're felt.
- **Cards:** Forge Porridge gained +1 renown; Copy the Spell and Echo Charm cost 1 less; Hearth Pot and Taster's Charm
  texts shortened.
- **Familiars** rebalanced to 23–27% (above); the Black Cat now has a button and the bots use it.

**Still open:** generous brews are still slightly the best buys (winner made ~29–31% of those purchases, 25% fair);
Charms are a little weak in bot hands.

## Build plan

Folder: `arcade/boardgames/coven/`.
1. ~~`cards.js`, `core.js` (`COV`), `bot.js`, `tools/covensim.js`, `draft.html`, `tools/covendraft.js`.~~ Done.
2. ~~Refine: rules and numbers from the open questions.~~ Done (see above).
3. ~~`game.js`: Host + Client UI, CSS in `../style.css`.~~ Done.
4. ~~`board3d.js`: the coven's table in the bar.~~ Done.
5. ~~`tv.js`: the how-to-play TV.~~ Done: 8 channels (words, the supper, drinking, buying, hold one back, asks, the end,
   familiars), each a few steps of real moves on a small top-down table.
6. ~~Lobby: `coven` in `bg.js` (2–5 witches; bots, familiars, length).~~ Done.
7. ~~Tests: `tools/coventable.js`; a release note in `NEWS`.~~ Done.
