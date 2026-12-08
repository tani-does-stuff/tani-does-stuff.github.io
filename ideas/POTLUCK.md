# Potluck: a shared-deck deckbuilder for The Back Room (draft, not built)

The night market holds a potluck supper after closing. Every cook brings dishes to one long table, and everyone eats
from the same spread. You build the deck with the whole table, not on your own: every card you buy goes into the
shared deck with your plate colour on it. When you eat your own cooking you get the full dish. When someone else eats
it, they get a smaller helping, and you get a compliment (1 flavour).

3–5 players (2 with a stand-in neighbour) · about 30 minutes · size M. Expands idea 17 in `DECKBUILDERS-2.md`.

## The words (use these everywhere)

| Word | Means |
|---|---|
| **The Table** | the shared draw pile, face down (a big covered pot in the 3D bar) |
| **The Sideboard** | the shared discard pile, face up; when the Table is empty, shuffle it to make a new Table |
| **Dish** | any card; its **plate rim** shows the cook who brought it |
| **Cook line / Guest line** | every dish has two effects: the cook line if it's yours, the guest line if it isn't |
| **Compliment** | +1 flavour to a dish's cook whenever another player eats it |
| **Pantry** | the market: 5 dishes face up, refilled from the pantry pile |
| **Bin** | removed from the game |
| **Fridge** | one card you kept back from last turn |
| **Coins** | spent to buy; don't carry over between turns |
| **Flavour** | points |

## Setup

- Each cook takes a plate colour and puts 5 starters into the Table: 3 **Bread Rolls**, 1 **Pot of Tea**, 1 **Family
  Recipe**. With 4 cooks the Table starts at 20 dishes. Shuffle it.
- Shuffle the pantry pile and deal 5 face up. Put out 3 **Requests**.
- Basics are always on sale next to the Pantry: Bread Roll (cost 2) and Pot of Tea (cost 3), in your colour.
- The first player is the last person who cooked dinner (online: random).

## A turn

1. **Serve:** draw 5 from the Table (minus any card in your Fridge, which counts as one of the 5).
2. **Eat:** play dishes in any order. For each one, read the line that applies:
   - your plate: the **cook line**.
   - someone else's plate: the **guest line**, and its cook gets a **compliment** (+1 flavour).
3. **Shop:** spend your coins on one dish from the Pantry or the basics (some dishes give extra buys). It goes onto the
   Sideboard with your plate colour. Refill the Pantry.
4. **Leftovers:** you may hold back one dish you didn't eat. Either keep it in your **Fridge** for next turn, or **pass**
   it to the player on your left (it's one of their 5 next turn). Everything else goes to the Sideboard.
5. **Requests:** if you met a Request this turn, claim it (only one per turn), then draw a new one.

Why passing matters: you can hand a rival a dish of their own (a friendly gift, or a deal), or slip them a nasty one.

## Ending the evening

- When the pantry pile runs out, the evening ends after the current round, so everyone has the same number of turns.
- **Full menus:** each player scores 3 flavour for every full menu they **own** anywhere in the game (one Starter,
  one Main, one Dessert, one Drink with their plate colour). Starters and basics count as nothing.
- Most flavour wins. Tie: the cook with fewer dishes in the game (the tidier cook) wins.

## The dishes

Courses (icon in the card's corner): **Starter**, **Main**, **Dessert**, **Drink**, **Kitchen** (tools and tricks, not food).
Numbers are first guesses for the balance sim (see "Balance").

### Starters (each cook has these)
| Dish | Course | Cook line | Guest line |
|---|---|---|---|
| Bread Roll ×3 | — | +1 coin | +1 coin |
| Pot of Tea ×1 | Drink | draw 1 | draw 1 |
| Family Recipe ×1 | Main | +2 coins, +1 flavour | +1 coin |

### The Pantry (2–3 copies of each, about 50 cards)
| Dish | Cost | Course | Cook line | Guest line |
|---|---|---|---|---|
| Pickled Radish | 2 | Starter | +2 coins | +1 coin |
| Dumplings | 3 | Starter | draw 2 | draw 1 |
| Spring Rolls | 3 | Starter | +1 coin, +1 buy | +1 coin |
| Soup of the Day | 4 | Starter | +1 flavour for each Starter you eat this turn | +1 flavour |
| Mystery Stew | 3 | Main | look at the top 3 of the Table, put them back in any order | +1 coin |
| Noodle Bowl | 4 | Main | +3 coins | +2 coins |
| Ghost Pepper Curry | 4 | Main | +4 coins | +1 coin, lose 1 flavour |
| Grilled Fish | 5 | Main | +2 flavour | +1 coin |
| Big Paella | 6 | Main | +3 flavour | +2 flavour (generous: cook gets 2 compliments) |
| Sugar Doughnut | 2 | Dessert | +1 flavour | +1 flavour |
| Mochi | 3 | Dessert | +1 flavour, draw 1 | draw 1 |
| Mooncake Tower | 5 | Dessert | +1 flavour for each different course you eat this turn | +1 flavour |
| Burnt Toast | 1 | — | +1 coin, then bin this | lose 1 flavour, then bin this |
| Lemonade | 2 | Drink | draw 1, +1 coin | draw 1 |
| Spiced Tea | 3 | Drink | keep 2 leftovers this turn instead of 1 | +1 coin |
| Fizz | 4 | Drink | draw 3, then pass 1 card from your hand to the left now | draw 1 |
| Washing Up | 3 | Kitchen | bin up to 2 dishes from your hand or the Sideboard | bin 1 dish from your hand |
| Ask for the Recipe | 4 | Kitchen | a rival's dish you ate this turn becomes yours (change its plate) | +2 coins |
| Second Helpings | 5 | Kitchen | eat a dish you already ate this turn again | +1 coin |
| Food Critic | 5 | Kitchen | +1 flavour for each different cook whose dish you ate this turn | +1 flavour |

Design notes on the mix:
- **Selfish dishes** (Grilled Fish, Ghost Pepper Curry) have a great cook line and a poor guest line. They pay off
  only when you draw them, about 1 time in 4 at a 4-player table.
- **Generous dishes** (Big Paella, Sugar Doughnut, Noodle Bowl) are nice for whoever eats them, and they earn their
  cook a steady stream of compliments. They also feed your rivals. That push and pull is the heart of the game.
- **Burnt Toast** is the only real trap. It's cheap, it bins itself, and it costs whoever eats it 1 flavour. Buy one to
  annoy the table, or just to have a spare buy. At most 4 in the pantry.
- **Washing Up** on someone else's dish costs them future compliments; it's the main way to thin the shared deck.

## Requests (3 face up, 3–5 flavour each)

| Request | Flavour |
|---|---|
| **Three courses:** eat a Starter, a Main and a Dessert in one turn | 5 |
| **Home cooking:** eat 3 of your own dishes in one turn | 5 |
| **Try everything:** eat dishes from 3 different cooks in one turn | 4 |
| **Drinks round:** eat 3 Drinks in one turn | 4 |
| **Big spender:** spend 8 coins in one turn | 4 |
| **Just browsing:** buy nothing, and pass a dish to the left | 3 |
| **Clean plate:** bin 2 dishes in one turn | 3 |
| **Sweet tooth:** eat 2 Desserts in one turn | 3 |

About 12 requests in all, so each game sees a different set.

## Chefs (optional module)

Each player picks a chef with one small, always-on power. Off by default for a first game.

- **Nana Plum:** your Desserts earn 2 compliments instead of 1.
- **The Street Vendor:** the first time each turn you eat a guest dish, +1 coin.
- **The Picky Eater:** once per turn, bin a guest Bread Roll from your hand and draw a replacement.
- **The Host:** passing a dish to the left also gives you +1 coin.
- **The Fusion Cook:** each of your dishes counts as two courses for Requests (pick when you claim).

## 2 players

Add a **Neighbour**: a third plate colour with its own 5 starters and no seat. Its dishes give guest lines and no
compliments. After each round, the Neighbour "buys" the cheapest dish in the Pantry (it goes to the Sideboard),
so the Pantry keeps moving and the Table stays mixed.

## A sample turn (4 players, you're yellow)

You draw Noodle Bowl (yours), Bread Roll (blue), Mochi (red), Grilled Fish (blue), and your Fridge holds Lemonade (red).
- Noodle Bowl, cook line: +3 coins.
- Lemonade, guest: draw 1 (Dumplings, yours). Red +1 compliment.
- Dumplings, cook line: draw 2 (Bread Roll, green, and Burnt Toast, blue). Eat the Bread Roll: +1 coin, green +1.
- Mochi, guest: draw 1 (Pot of Tea, yours). Red +1. You skip the Pot of Tea.
- You have 4 coins (3 + 1): buy a second **Noodle Bowl**. It goes onto the Sideboard with a yellow rim.
- Leftovers: blue's Grilled Fish is weak for you, so you **pass it left** to blue, where it's their full +2 flavour
  (a friendly gift, or a favour you'll ask back). The uneaten Burnt Toast goes to the Sideboard (only eating it hurts).
- Requests: you met two this turn. **Three courses** (Dumplings, Noodle Bowl, Mochi) and **Try everything** (red,
  green and you: your own plate counts). You can claim one per turn, so you take Three courses: +5 flavour.

(The sample doubles as a test case for the rules engine.)

## Screens

**Phone (each player):**
- Your hand as a row of plate-cards: plate rim in the cook's colour, course icon in the corner, dish name in Archivo
  Black. The line that applies to you is bold; the other is greyed. Tap to eat; long press for the full card.
- A bar at the bottom: coins (VT323), buys left, flavour, and the Fridge slot.
- Shop panel: the Pantry and the basics as cards with price tags; tap to buy.
- Leftovers step: drag (or tap then tap "Fridge" / "Pass left") the one card to hold back. Buttons: "Keep it",
  "Pass it left", "Done eating".
- Compliments pop up as `.nmmom` moment cards: "Red ate your Noodle Bowl: +1 flavour".
- Fits 390px: 5 cards of 70px in one row; the Shop panel stacks below on phones.

**TV / 3D bar (the shared view):**
- The bar table becomes the long potluck table: the Table as a covered pot, the Sideboard as a stack of plates, the
  Pantry as 5 dishes on the counter, Requests as paper tickets on a string.
- Each seat has a scoreboard tag: flavour, and how many of their dishes are in the game.
- Eaten dishes slide from the eater's seat to the Sideboard; a little heart pops over the cook's seat on a compliment.
- A how-to-play TV (copy `nightmarket/tv.js`): 5 short pages — the shared table, cook vs guest, a turn, leftovers, the end.

**Hidden information:** hands and Fridges are private; the Table's order is hidden (except to a Mystery Stew player,
who sees only the 3 they looked at); the Sideboard, Pantry, flavour and every dish's owner are public.

## Look

- Plates are the cards: cream (`#fff6dc`) with a thick rim in the player's colour, 2px black border, offset shadow.
- Course icons from Font Awesome 6.5.2 solid (check each exists in 6.5.2 before using): bowl-food (Starter),
  drumstick-bite (Main), cake-candles (Dessert), mug-hot (Drink), utensils (Kitchen), bread-slice (Bread Roll).
- Signature colour for the cabinet/box: a warm tomato or paprika red (pick one that isn't `--red`), with mustard tags.
- Player plate colours must stay readable with dark text on them (contrast ≥ 4.5 with `#1d140c`).
- Pixel-art dishes in the PSX style, flat colours, like the Night Market cards.

## Bots

Plain scoring, no AI:
- **Eat:** everything that helps you; skip guest dishes that cost flavour (Burnt Toast, Ghost Pepper Curry if behind).
- **Buy:** score each Pantry dish as `cook value × my share of the Table + compliment value × everyone else's share`,
  plus a menu bonus if it fills a missing course. Buy the best one you can afford.
- **Leftovers:** pass the left player's own dish to them only if they're not in the lead; otherwise pass the worst
  guest dish; keep a dish that meets a Request next turn.
- Three bot moods for variety: *generous* (likes compliments), *selfish* (likes cook lines), *tidy* (likes Washing Up).

## Balance (to check with a sim before building the screens)

A `tools/potsim.js` like `nmsim.js`: bots play thousands of games and report:
- game length (aim for 9–12 rounds at 4 players);
- where flavour comes from (cook lines vs compliments vs Requests vs menus: aim for roughly 35/30/20/15);
- win rates by bot mood and by seat (the first player shouldn't win much more than 1 in N);
- how often each dish is bought, and how often buying it wins (to spot dishes nobody wants or everyone wants);
- whether the compliment value should be 1 per eat, or "1 per eat, max 3 per turn" to stop runaway generous decks.

Open questions the sim should answer:
- Hand of 5 for every count, or 4 at 5 players?
- Is binning other cooks' dishes too mean? (If so: Washing Up only bins your own dishes or starters.)
- Should leftovers allow passing *and* keeping (two separate slots)? Start with one slot.

## Build plan

Folder: `arcade/boardgames/potluck/`, same split as Night Market and Hexfield:
1. `cards.js` — the dishes, starters, Requests and Chefs as data; effects as small functions.
2. `core.js` — the rules engine (`Potluck`), pure, runs in Node: setup, turn steps, effects, scoring, `view(s, seat)`.
   Host-authoritative; guests send actions only. This is the deck engine the other deckbuilders can reuse.
3. `tools/potsim.js` — bots and the balance report. Tune numbers here first.
4. `game.js` — Host + Client UI (hand, shop, leftovers, moments), CSS in `../style.css`.
5. `board3d.js` — the potluck table in the bar (pot, plates, counter, tickets); run `tools/zfight.js` on it.
6. `tv.js` — the how-to-play TV.
7. Lobby: add `potluck` to the games list in `bg.js` (3–5 players, 2 with the Neighbour; options: Chefs on/off,
   short/normal evening), and a box with a cover on the shelf.
8. Tests: a smoke run with 4 players (`tools/smoke.js`), screenshots at 390px and desktop.
9. A release note in `NEWS` when it's playable.

Rough effort: engine + sim 1–2 days, screens + 3D 2–3 days.
