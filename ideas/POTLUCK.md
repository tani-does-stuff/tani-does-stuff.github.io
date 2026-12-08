# Potluck: a shared-deck deckbuilder for The Back Room (rough draft playable, not in the lobby yet)

The night market holds a potluck supper after closing. Every cook brings dishes to one long table, and everyone eats
from the same spread. You build the deck with the whole table, not on your own: every card you buy goes into the
shared deck in your colour. When you eat your own cooking you get the full dish. When someone else eats it, they get a
smaller helping, and you get a compliment (1 flavour).

2–5 players (2 with a stand-in Neighbour) · about 30 minutes · size M. Expands idea 17 in `DECKBUILDERS-2.md`.

- **Try it:** `arcade/boardgames/potluck/draft.html` — you against 1–4 bots. Add `?auto` to watch a bot play your seat.
  The rules engine is real; the page is a rough draft.
- **Balance sim:** `node tools/potsim.js [games] [players]` (results below).

## The words (use these everywhere)

| Word | Means |
|---|---|
| **The Table** | the shared draw pile, face down |
| **The Sideboard** | the shared discard pile, face up; when the Table is empty, shuffle it to make a new Table |
| **Dish** | any card; the coloured band across its top shows the cook who brought it |
| **Cook line / Guest line** | every dish has two effects: the cook line if it's yours, the guest line if it isn't |
| **Compliment** | +1 flavour to a dish's cook whenever another player eats it (2 for generous dishes) |
| **Plain fare** | starters and basics: they never earn compliments |
| **Pantry** | the market: 5 dishes face up, refilled from the pantry pile |
| **Oven** | dishes bought this round wait here; they join the Sideboard together at the end of the round |
| **Bin** | removed from the game |
| **Fridge** | a dish you kept back from last turn |
| **Coins** | spent to buy; don't carry over between turns |
| **Flavour** | points |

## Setup

- Each cook takes a colour and puts 5 starters into the Table: 3 **Bread Rolls**, 1 **Pot of Tea**, 1 **Family
  Recipe**. With 4 cooks the Table starts at 20 dishes. Shuffle it.
- **The evening's pantry:** shuffle the whole pool (50 dishes, 113 cards) and deal a pile of 12 per cook (at least
  36). Every evening sees a different spread, and the pile size sets the length. Deal 5 face up as the Pantry.
- Put out 3 **Requests** (from 14).
- Basics are always on sale next to the Pantry: Bread Roll (cost 2) and Pot of Tea (cost 3), in your colour.
- **Head start:** later seats start with a little flavour, because the first cook gets first pick of the Pantry and
  the Requests: 2 cooks 0/2 · 3 cooks 0/1/2 · 4 cooks 0/1/1/2 · 5 cooks 0/1/1/2/2 (numbers from the sim).

## A turn

1. **Serve:** draw up to 5 from the Table (your Fridge and anything passed to you count towards the 5).
2. **Eat:** eat dishes one at a time, in any order. For each one, read the line that applies:
   - your colour: the **cook line**.
   - someone else's: the **guest line**, and its cook gets a **compliment** (none for plain fare).
3. **Shop:** any time in your turn, spend coins on one dish (some dishes give extra buys). It goes into the **Oven** in
   your colour. Refill the Pantry from the pile.
4. **Leftovers:** hold back one dish you haven't eaten. Keep it in your **Fridge** for next turn, or **pass** it to the
   player on your left.
5. **Clear your plate:** every other dish still in your hand is eaten now, good or bad. (Without this, nobody would
   ever eat a spicy dish, and leftovers wouldn't matter.)
6. **Requests:** if you met any this turn, claim one.

**End of the round** (after the last seat): the Oven empties onto the Sideboard; the oldest Pantry dish spoils (it's
binned) and a new one comes out. With 2 cooks, the Neighbour buys the cheapest Pantry dish.

Why the Oven: in the first sim, dishes bought early in a round got eaten more often, and the first seat won 48% of
4-player games. With the Oven, every dish bought in a round enters the deck at the same moment.

## Ending the evening

- When the pantry pile runs out, the evening ends after the current round, so everyone has the same number of turns.
- **Full menus:** each player scores 3 flavour for every full menu they **own** anywhere in the game (one Starter,
  one Main, one Dessert and one Drink in their colour). Starting dishes, basics and Burnt Toast don't count.
- Most flavour wins. Tie: the cook with fewer dishes in the game (the tidier cook) wins.

## 2 players

Add a **Neighbour**: a third colour with its own 5 starters and no seat. Its dishes give guest lines and no
compliments. At the end of each round the Neighbour buys the cheapest dish in the Pantry, so the Pantry keeps moving
and the Table stays mixed.

## The cards

**Shape:** regular playing cards (5:7, small rounded corners), not plates. Top to bottom:
- a **band** in the cook's colour with the dish name (Archivo Black); plain cream while it's in the Pantry.
- an **art strip** with the course icon and name (pixel art later).
- the **Cook** line and the **Guest** line: the one that applies to you is bold, the other faded.
- a **footer**: the price coin (Pantry) or whose dish it is (in play), and badges: a heart for generous, a pepper for
  spicy, "plain" for no compliments.

Courses: **Starter**, **Main**, **Dessert**, **Drink**, **Kitchen** (tools and tricks). The tables are generated from
`cards.js`. "×" is the number of copies in the pool. Generous: its cook gets 2 compliments. Spicy: bad for guests.

### Starting dishes (every cook; plain fare; don't count for menus)

| Dish | × per cook | Cook line | Guest line |
|---|---|---|---|
| Bread Roll | 3 | +1 coin | +1 coin |
| Pot of Tea | 1 | Draw 1 | Draw 1 |
| Family Recipe | 1 | +2 coins, +1 flavour | +1 coin |

### Starters (10 dishes)

| Dish | Cost | × | Cook line | Guest line | |
|---|---|---|---|---|---|
| Pickled Radish | 2 | 3 | +2 coins | +1 coin |  |
| Dumplings | 3 | 3 | Draw 2 | Draw 1 |  |
| Spring Rolls | 3 | 2 | +1 coin, +1 buy | +1 coin |  |
| Soup of the Day | 4 | 2 | +1 flavour for each Starter you've eaten this turn | +1 flavour |  |
| Edamame | 1 | 3 | +1 coin, draw 1 | +1 coin |  |
| Bread Basket | 3 | 2 | +1 coin for each Bread Roll you've eaten this turn, +1 buy | +1 coin |  |
| Olives | 2 | 2 | +1 coin. You may bin a dish from your hand | +1 coin |  |
| Bruschetta | 4 | 2 | +2 coins, +1 flavour | +1 coin |  |
| Fire Wings | 3 | 2 | +3 coins | +1 coin, lose 1 flavour | spicy |
| Seaweed Salad | 2 | 2 | +1 flavour | Draw 1 |  |

### Mains (12 dishes)

| Dish | Cost | × | Cook line | Guest line | |
|---|---|---|---|---|---|
| Noodle Bowl | 4 | 3 | +3 coins | +2 coins |  |
| Ghost Pepper Curry | 4 | 2 | +4 coins | +1 coin, lose 1 flavour | spicy |
| Grilled Fish | 5 | 2 | +2 flavour | +1 coin |  |
| Big Paella | 6 | 2 | +3 flavour | +2 flavour. Its cook gets 2 compliments | generous |
| Mystery Stew | 3 | 2 | Look at the top 3 of the Table and take one into your hand | +1 coin |  |
| Hotpot | 5 | 2 | +1 coin for each different cook whose dish you've eaten this turn (you count) | +1 coin |  |
| Roast Chicken | 6 | 2 | +2 flavour, draw 1 | +1 flavour |  |
| Fried Rice | 3 | 3 | +2 coins, +1 more if you've eaten a Starter | +1 coin |  |
| Skewers | 4 | 2 | +1 coin, +1 buy, draw 1 | +1 coin |  |
| Lasagne | 5 | 2 | +4 coins | +2 coins |  |
| Street Tacos | 3 | 3 | +2 coins | +1 coin. Its cook gets 2 compliments | generous |
| Leftover Pie | 2 | 2 | +1 coin, +2 more if it came from your Fridge or was passed to you | +1 coin |  |

### Desserts (10 dishes)

| Dish | Cost | × | Cook line | Guest line | |
|---|---|---|---|---|---|
| Sugar Doughnut | 2 | 3 | +1 flavour | +1 flavour |  |
| Mochi | 3 | 2 | +1 flavour, draw 1 | Draw 1 |  |
| Mooncake Tower | 5 | 2 | +1 flavour for each different course you've eaten this turn | +1 flavour |  |
| Rice Pudding | 3 | 2 | +1 flavour, +1 more if you've eaten a Main | +1 coin |  |
| Fruit Tart | 4 | 2 | +2 flavour | +1 flavour |  |
| Ice Cream | 2 | 3 | +1 flavour, +1 coin | +1 coin |  |
| Layer Cake | 7 | 2 | +4 flavour | +2 flavour. Its cook gets 2 compliments | generous |
| Fortune Cookie | 1 | 3 | Draw 1. +1 flavour if it's your dish | Draw 1 |  |
| Candy Floss | 2 | 2 | +2 coins | Lose 1 coin | spicy |
| Sorbet | 3 | 2 | +1 flavour. You may bin a dish from your hand | +1 coin |  |

### Drinks (8 dishes)

| Dish | Cost | × | Cook line | Guest line | |
|---|---|---|---|---|---|
| Lemonade | 2 | 3 | Draw 1, +1 coin | Draw 1 |  |
| Spiced Tea | 3 | 2 | +1 coin, draw 1 | +1 coin |  |
| Fizz | 4 | 2 | Draw 3, then pass a dish from your hand to the left | Draw 1 |  |
| Iced Coffee | 3 | 2 | +1 buy, draw 1 | Draw 1 |  |
| Ginger Beer | 2 | 3 | +1 coin, +1 buy | +1 coin |  |
| Hot Chocolate | 4 | 2 | +1 flavour for each Dessert you've eaten this turn | +1 flavour |  |
| Punch Bowl | 5 | 2 | +2 coins, draw 1 | +2 coins. Its cook gets 2 compliments | generous |
| Smoothie | 3 | 2 | +1 coin, +1 flavour | +1 coin |  |

### Kitchen (9 dishes)

| Dish | Cost | × | Cook line | Guest line | |
|---|---|---|---|---|---|
| Washing Up | 3 | 2 | Bin up to 2 dishes from your hand or the Sideboard | You may bin a dish from your hand |  |
| Ask for the Recipe | 4 | 2 | A rival's dish you've eaten this turn becomes yours | +2 coins |  |
| Second Helpings | 5 | 2 | Eat a dish you've already eaten this turn again | +1 coin |  |
| Food Critic | 5 | 2 | +1 flavour for each different cook whose dish you've eaten this turn (you count) | +1 flavour |  |
| Tip Jar | 3 | 2 | +1 coin for each compliment you got since your last turn (max 4) | +1 coin |  |
| Serving Tray | 4 | 2 | +2 buys, +1 coin | +1 buy |  |
| Recipe Book | 6 | 2 | Take a Pantry dish costing 4 or less for free | +1 coin |  |
| Doggy Bag | 2 | 2 | You may keep up to 3 leftovers in your Fridge this turn | +1 coin |  |
| Apron | 3 | 2 | Your next dish this turn uses its cook line, even if it isn't yours | +1 coin |  |

### Other (1 dish)

| Dish | Cost | × | Cook line | Guest line | |
|---|---|---|---|---|---|
| Burnt Toast | 1 | 4 | +1 coin, then bin this | Lose 1 flavour, then bin this | spicy |

Design notes on the mix:
- **Selfish dishes** (Grilled Fish, Ghost Pepper Curry, Lasagne) have a great cook line and a poor guest line. They pay
  off only when you draw them, about 1 time in 4 at a 4-player table.
- **Generous dishes** (Big Paella, Layer Cake, Street Tacos, Punch Bowl) are nice for whoever eats them and earn their
  cook 2 compliments each time. In the sim they're the best buys.
- **Spicy dishes** (Fire Wings, Ghost Pepper Curry, Candy Floss, Burnt Toast) hurt guests. Because you have to clear
  your plate, you can't just skip them: pass one left, or eat it.
- **Combo dishes** count what you've eaten this turn (Soup of the Day, Mooncake Tower, Hotpot, Food Critic, Hot
  Chocolate, Rice Pudding, Fried Rice, Bread Basket), so you eat them last.
- **Thinning dishes** (Washing Up, Olives, Sorbet): binning someone else's dish costs them future compliments.

## Requests (3 face up, one claimed per turn)

| Request | Do this in one turn | Flavour |
|---|---|---|
| Three courses | eat a Starter, a Main and a Dessert | 5 |
| Home cooking | eat 3 of your own dishes | 5 |
| Try everything | eat dishes from 3 different cooks (you count) | 4 |
| Big spender | spend 8 coins | 4 |
| Feast | eat 7 dishes | 4 |
| Light lunch | eat 3 dishes or fewer and buy one costing 5 or more | 4 |
| Drinks round | eat 2 Drinks | 3 |
| Sweet tooth | eat 2 Desserts | 3 |
| Nibbles | eat 2 Starters | 3 |
| Main event | eat 2 Mains | 3 |
| Busy kitchen | eat 2 Kitchen dishes | 3 |
| Just browsing | buy nothing, and pass a dish to the left | 3 |
| Clean plate | bin 2 dishes | 3 |
| Weekly shop | buy 2 dishes | 3 |

## Chefs (optional module, off by default)

Each player gets a chef with one small, always-on power. Win rates are from the sim (4 players, 25% is fair).

- **Nana Plum:** your Desserts earn 2 compliments instead of 1. *(35%: too strong.)*
- **The Street Vendor:** the first time each turn you eat a guest dish, +1 coin. *(27%)*
- **The Baker:** your own Bread Rolls give +2 coins. *(24%)*
- **The Host:** passing a dish to the left gives you +1 flavour. *(21%)*
- **The Picky Eater:** once a turn, bin a rival's Bread Roll from your hand and draw a new dish. *(18%: weak. The
  draft page doesn't offer its button yet.)*

## A sample turn (4 players, you're yellow, blue sits on your left)

You draw Noodle Bowl (yours), Bread Roll (blue), Mochi (red), Grilled Fish (blue). Your Fridge holds Lemonade (red).
- Noodle Bowl, cook line: +3 coins.
- Lemonade, guest: draw 1 (Dumplings, yours). Red +1 compliment.
- Dumplings, cook line: draw 2 (Bread Roll, green, and Burnt Toast, blue). Eat the green Bread Roll: +1 coin
  (plain fare: no compliment).
- Mochi, guest: draw 1 (Pot of Tea, yours). Red +1.
- You have 4 coins (3 + 1): buy a second **Noodle Bowl**. It goes into the Oven in yellow.
- Leftovers: you pass blue's **Burnt Toast** left, back to blue (they'll eat their own: +1 coin, binned).
- Clear your plate: Grilled Fish (blue's, guest: +1 coin, blue +1) and Pot of Tea (yours: draw 1, too late to matter)
  are eaten now.
- Requests: you met **Three courses** (Dumplings, Noodle Bowl, Mochi) and **Try everything** (red, green, yours,
  blue). One a turn: you take Three courses, +5 flavour.

## Screens

**Rough draft (built):** `potluck/draft.html`. One page, you against bots: seats with flavour and menus, the
Requests, the Pantry (tap to buy), your hand (tap to eat), a leftovers step (tap a dish: Fridge, tap again: Pass,
again: eat it), a pick popup for dishes that ask for a choice, a plain-English log, and a results list showing where
each cook's flavour came from. Works at 390px (cards wrap two or three to a row).

**Later (the real thing):**
- Phone: the hand along the bottom, the Pantry in a drawer, compliments as `.nmmom` moment cards ("Red ate your
  Noodle Bowl: +1 flavour").
- TV / 3D bar: the Table as a covered pot, the Sideboard as a stack of cards, the Oven as a little oven on the counter,
  the Pantry along the counter, Requests as paper tickets on a string, and a heart over a cook's seat on a compliment.
- A how-to-play TV (copy `nightmarket/tv.js`).

**Hidden information:** hands, Fridges and passed dishes are private. The Table's order is hidden (Mystery Stew shows
its 3). The Sideboard, Oven, Pantry, flavour and every dish's owner are public. `PL.view(s, seat)` already does this.

## Look

- Cards: cream (`#fff6dc`), a colour band for the cook, 2px black border, 7px corners, offset shadow, no blur.
- Course icons (Font Awesome 6.5.2 solid, all checked): bowl-food (Starter), drumstick-bite (Main), cake-candles
  (Dessert), mug-hot (Drink), utensils (Kitchen), bread-slice (Bread Roll), fire (Burnt Toast), heart, pepper-hot.
- Signature colour: paprika `#e0603a` (the draft's brand tag), with mustard price coins.
- Cook colours in the draft: mustard, sky, sage, coral, lilac (Neighbour: oat). All are light, for dark text; check
  contrast ≥ 4.5 with `#1d140c` before the real build.
- Pixel-art dishes in the PSX style, flat colours, like the Night Market cards.

## Bots (built: `potluck/bot.js`)

Plain scoring, no AI. Moods: *generous* (likes compliments), *selfish* (likes cook lines, avoids feeding rivals),
*tidy* (likes thinning), *mean* (likes spicy dishes for rivals).
- **Eat:** drawing dishes first, combo dishes late, Ask for the Recipe and Second Helpings last. Never eats a dish that
  hurts by choice (it's passed, kept, or eaten when the plate is cleared). Keeps a Leftover Pie for next turn.
- **Buy:** `plays left × (my share × cook value + others' share × (compliments − harm to me))`, plus 1.2 if it fills
  the course I'm shortest of for menus. Buys if the score is over 0.5.
- **Leftovers:** passes a spicy dish left (generous bots pass the left player one of their own), else keeps its best.

## Balance: what the sim says (bots, 1000 evenings per player count)

`node tools/potsim.js 1000 2,3,4,5`. Switches (env): `CHEFS=1`, `SPICY=0`, `PILE=10`, `HEAD=0/1/1/2`, `CLEAR=0`,
`REQS=0`, `SPOIL=0`, `CARDS=1` (dish table for every count).

| Cooks | Rounds | Winner / average flavour | Margin | Flavour from: cook · guest · compliments · requests · menus | Wins by seat |
|---|---|---|---|---|---|
| 2 (+Neighbour) | 8.0 | 26 / 23 | 6.2 | 26 · 7 · 26 · 24 · 15 % | 52 / 48 |
| 3 | 7.9 | 33 / 28 | 5.0 | 20 · 8 · 42 · 15 · 11 % | 34 / 34 / 32 |
| 4 | 8.9 | 37 / 31 | 4.7 | 15 · 9 · 49 · 13 · 12 % | 26 / 24 / 25 / 25 |
| 5 | 9.5 | 40 / 33 | 4.3 | 11 · 9 · 53 · 11 · 12 % | 24 / 20 / 16 / 23 / 17 |

About 6 dishes eaten per turn. No rule errors. Every step checks that no card is lost or made up.

**What changed because of the sim:**
1. **Plain fare.** At first, starting dishes earned compliments too: 70–76% of all flavour was compliments, mostly from
   Bread Rolls. Starters and basics no longer earn them.
2. **The Oven.** The first seat won 48% at 4 players. Now 26%.
3. **Head start** for later seats evens out the rest.
4. **Clear your plate.** Bots (and people) simply never ate spicy dishes, so those did nothing.

**Still open (for the refine pass):**
- **Compliments are half the flavour at 4–5 cooks** (the plan was about 30%). Options: compliments only for dishes
  costing 3 or more, at most 3 compliments per cook per turn, or stronger cook lines. Or keep it: it *is* the hook.
- **Generous dishes are the best buys** (Punch Bowl, Street Tacos, Big Paella: the winner made 31–32% of their
  purchases, 25% is fair). Tricks are the weakest (Tip Jar, Second Helpings, Washing Up, Burnt Toast: 17–19%), partly
  because the bots play them simply.
- **Nana Plum** wins 35% with chefs on; **The Picky Eater** 18%.
- **Spicy dishes** cost a cook only about 0.5 flavour a game: barely felt. Maybe make guests lose 2.
- **Length:** 8–10 rounds, roughly 30 minutes with people. Fine.

## Build plan

Folder: `arcade/boardgames/potluck/`.
1. ~~`cards.js`: dishes, starters, Requests and Chefs as data, effects as small functions.~~ Done.
2. ~~`core.js`: the rules engine (`PL`), pure, runs in Node, `view(s, seat)` per seat.~~ Done, host-authoritative ready.
3. ~~`bot.js` + `tools/potsim.js`: bots and the balance report.~~ Done.
4. ~~`draft.html` + `tools/potdraft.js`: a rough page to play against bots, with screenshots.~~ Done.
5. Refine: rules and numbers from the open questions above.
6. `game.js`: Host + Client UI (hand, shop, leftovers, moments), CSS in `../style.css`.
7. `board3d.js`: the potluck table in the bar; run `tools/zfight.js` on it.
8. `tv.js`: the how-to-play TV.
9. Lobby: add `potluck` to the games list in `bg.js` (2–5 cooks; options: Chefs, short or normal evening) and a box.
10. Tests: a smoke run with 4 players, screenshots at 390px and desktop; a release note in `NEWS` when it's playable.
