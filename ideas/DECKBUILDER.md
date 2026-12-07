# Brew Stall: a Commander deck builder (built: `arcade/brew/`)

Visual draft: `ideas/brew-stall-mockup.html`.

A new arcade cabinet. **First and foremost a deck builder**: you build your own Commander deck by hand, with
search, a live deck list, stats and rule checks, and suggestions on the side that you can take or leave.
**Auto-brew is optional**: a button that drafts a deck from 5–15 cards and an idea, or fills the empty
slots of the deck you're building. Everything runs in the browser, like the other cabinets: no account,
decks saved on your device.

## The builder (the main screen)

### Starting a deck
- **New deck:** pick your commander with search (Scryfall `is:commander`), with Partner / Background pairs.
  Not sure who? **Help me pick a commander** (see below).
- **Import:** paste a list from Moxfield, Archidekt, MTGO or plain `1 Card Name` lines; open a share link.
- **My decks:** the decks saved on this device, with commander art, colours, card count and last change.

### Building
Three columns on a laptop (search · deck · insights), tabs on a phone.

- **Search** (Scryfall): name autocomplete plus filters for colour (locked to the commander's identity by
  default), type, mana value, rules text, price and "not in my deck". Results as card tiles; click or drag
  to add, a number badge if it's already in.
- **The deck:** grouped by type (Creatures, Instants, …, Lands) or by role (Ramp, Draw, Removal, Wipes,
  Theme). Per card: image on hover, quantity for basics, remove, **tag** (your own labels like "combo",
  "maybe"), and a **maybe-board** for cards you're unsure about.
- **Insights** (always visible, updating as you build):
  - 100-card counter, and checks: singleton, colour identity, banned cards, commander legality.
  - Mana curve, colour pips vs. lands, average mana value, deck price.
  - Role counters against what most decks run: *ramp 4 / ~10, draw 6 / ~10, removal 7 / ~8, wipes 1 / 2–3,
    lands 31 / ~37* (counts from the role patterns below; tap a counter to see the cards).

### Suggestions (you stay in charge: nothing changes unless you click)
A side panel, powered by EDHREC once a commander is set:
- **Top picks you don't have yet:** the commander's highest-synergy cards, with *synergy 74% · in 61% of
  decks*. Filter by role, theme (EDHREC commander+theme pages) or budget.
- **Fills a gap:** when a role counter is low, the best cards for that role in your colours.
- **Swap ideas:** for a selected card, 5 alternatives that do the same job (often cheaper or stronger).
- **Cut candidates:** at 100+, the cards with the lowest synergy for this commander.

### Help me pick a commander
Add a few cards you want to play (and optionally a theme). It suggests 5–8 commanders with a **fit score**
and the reasons (*"plays 9 of your 14 cards · landfall in its text · Simic"*), Partner and Background pairs
included. Pick one and you're in the builder with those cards already in the deck.

| Signal | Where it comes from |
|---|---|
| Colour identity covers your cards (or most: "covers 12 of 14") | Scryfall `color_identity` |
| How many of your cards its EDHREC page lists, and their synergy | EDHREC commander page |
| Its text matches your theme words and your cards' keywords and types | Scryfall rules text + type line |
| EDHREC theme pages for your theme | EDHREC `tags` pages |
| Popularity (tie-breaker only) | Scryfall `edhrec_rank` |

### Saving and sharing
Saved on the device automatically, undo/redo for every change, export as text (`1 Sol Ring`: Moxfield,
Archidekt and MTGO import it), download `.txt`, and a share link (the list compressed into the URL).

## Auto-brew (optional)

A button in the builder (and on the start screen) with two modes. Both show a **preview** of what they'd
add, with the reason per card, before anything changes; one click undoes it.

- **Brew from seeds:** 5–15 cards you want to play, a theme or idea in your own words (plus quick theme
  chips), power level and budget. Crown a card as commander, or let it suggest one (Help me pick). It
  drafts a full 100 and opens it in the builder to keep editing.
- **Finish my deck:** fills the empty slots of the deck you're building around your commander, your cards
  (locked) and an optional theme, filling the weakest roles first.

Cards outside the commander's colours are listed as "left out" with the reason, never dropped silently.

### Role targets (used by the insights and by Auto-brew)

| Role | Target | How a card is recognised |
|---|---|---|
| Lands | 36–38 (fewer with lots of cheap ramp) | type line |
| Ramp | ~10 | rules text: "add {", "search your library for a … land" |
| Card draw | ~10 | "draw", "look at the top … put … into your hand" |
| Targeted removal | ~8 | "destroy target", "exile target", "counter target", fight / bite |
| Board wipes | 2–3 | "destroy all", "exile all", "each creature gets -X/-X" |
| Theme / synergy | the rest | EDHREC synergy + theme words |

## Look
A food-stall brewery in the night market: the cabinet marquee says BREW STALL, the deck list is the counter,
the commander sits on a crowned tile at the top, and Auto-brew is the brewing kettle. Same PSX/arcade style as the
other cabinets. Card art is shown as Scryfall provides it, with credit.

## Checked (7 Dec 2026, from a real browser)

Every call below works from a web page on another site (both send `access-control-allow-origin: *`), so the
whole tool can stay a static page with no server.

| Call | Result |
|---|---|
| EDHREC `json.edhrec.com/pages/commanders/<slug>.json` | works: ~130 KB; lists *Top Cards, Creatures, Instants, Sorceries, Utility/Mana Artifacts, Enchantments, Planeswalkers, Utility Lands, Lands*; each card has `synergy`, `num_decks`, `potential_decks` (inclusion = num/potential) |
| EDHREC `…/commanders/<slug>/<theme>.json` (e.g. `tatyova-benthic-druid/landfall`) | works: the same lists for **that commander built around that theme** |
| EDHREC `…/commanders/<slug>/budget.json` | works: the budget version |
| EDHREC `…/pages/tags/<theme>.json` | works: a theme across all commanders (commander suggestions) |
| EDHREC `…/pages/cards/<slug>.json` | works |
| Scryfall search, autocomplete, `POST /cards/collection` | all work |

Not working: `…/pages/themes/<x>.json` (that address doesn't exist; it's `tags`).

## Auto-brew's algorithm (no AI: plain scoring)

1. **Pool:** your seeds + the commander's EDHREC cards (the commander+theme page when your theme matches an
   EDHREC tag, else the plain page; budget page under a budget) + Scryfall role searches in its colours.
2. **Score each card:** `3·synergy + 1.5·inclusion + 2·theme match + 1·seed link + 0.5·popularity − cost
   penalty`. Theme match = your words (expanded by a small dictionary: "landfall" → "land enters", "lands you
   control") found in rules text and type line.
3. **Roles** from rules-text patterns: land, ramp, draw, removal, wipe, theme (a card can have several).
4. **Greedy fill:** seeds first, then the best cards per role until each quota is met, then the best overall.
5. **Lands:** 37, −1 per ~3 cheap ramp, +1 for a high average mana value; EDHREC lands first, basics split by
   colour pips.
6. **Check and repair:** 100, singleton, colour identity, legality, budget; a broken rule swaps in the next
   best card for that role.
7. **Regenerate:** small random jitter on scores; locked cards stay.

**Your cards' niche (added after the first test):** the seeds are studied first. Named tokens, mechanics, types
and phrases that at least a quarter of them share are checked against Scryfall's count for all of Magic
(shared and rare = niche, e.g. Powerstone tokens: 6 of 6 cards, 34 in all of Magic). EDHREC's page for each
seed adds the cards decks with it play unusually often (`lift`) and its top commanders. Score adds
`3.5·niche + 2.5·played with your cards`, and up to 38 slots go to niche cards right after the roles.

Commander suggestions use the same idea: colour coverage of your seeds, how many seeds its page lists (and
their synergy), theme matches in its text, and EDHREC tag pages for your theme.

## How it talks to Scryfall and EDHREC

| Need | Call |
|---|---|
| Autocomplete names | Scryfall `GET /cards/autocomplete?q=` |
| Seed and deck card data in bulk | Scryfall `POST /cards/collection` (75 cards per call) |
| Commander candidates, role fillers | Scryfall `GET /cards/search?q=…` (e.g. `id<=bug f:commander o:"draw a card"`) |
| A commander's synergy cards, top cards, lands | EDHREC `json.edhrec.com/pages/commanders/<slug>.json` |
| A commander built around a theme | EDHREC `…/pages/commanders/<slug>/<theme>.json` |
| A theme across all commanders | EDHREC `…/pages/tags/<theme>.json` |

- **Polite:** one request queue at most ~8 per second for Scryfall, everything cached on the device
  (cards for a week, EDHREC pages for a day), so a rebuild costs almost no calls.
- **EDHREC has no official API.** Its JSON is unofficial and could change; it works from other sites today.
  If it ever fails, the generator falls back to Scryfall alone (theme words + roles + `edhrec_rank`) and says so.
- **Wizards' Fan Content Policy:** free, not paid, card images and text credited to Scryfall/Wizards, with the
  standard "not approved/endorsed by Wizards" line in the footer.

## Build plan

| Step | What | Size |
|---|---|---|
| 1 | ~~Check Scryfall and EDHREC from a real browser~~ done: both work | — |
| 2–8 | ~~All built~~ (7 Dec 2026): data.js, brew.js, app.js; real Scryfall images in CRT frames | — |
| 2 | Data layer: request queue, caching, card lookup, EDHREC pages, role patterns | M |
| 3 | The builder: start screen, commander pick, search with filters, deck list, insights and checks, save/undo | L |
| 4 | Import and export, share links | S |
| 5 | Suggestions panel: top picks, fills a gap, swap ideas, cut candidates | M |
| 6 | Help me pick a commander | M |
| 7 | Auto-brew: brew from seeds and finish my deck, with preview and undo | L |
| 8 | Cabinet tile and a Notice Board note | S |

Steps 2–4 are already a useful deck builder; 5–6 make it smart; 7 is the optional generator.

## Open choices (decided for now)
- Name: **Brew Stall** (others: Deck Forge, The Spice Rack, Commander Kitchen).
- The builder is the product; Auto-brew only ever proposes, you accept.
- No AI text generation: suggestions and Auto-brew come from your cards, your words and the data, so they
  stay fast, free and predictable.
