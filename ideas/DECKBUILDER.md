# Brew Stall: a Commander deck generator (draft, not built)

Visual draft: `ideas/brew-stall-mockup.html`.

A new arcade cabinet. You bring **5–15 cards you want to play** and **a theme or idea** in your own words.
It suggests commanders, then drafts a full 100-card Commander deck around them: your cards, the commander's
best synergy cards, and a sound skeleton (lands, ramp, card draw, removal). Everything runs in the browser,
like the other cabinets: no account, decks saved on your device.

## The flow

### 1. Your cards and your idea
- **Seed cards (5–15):** a search box with autocomplete (Scryfall). Each card shows as a small card tile with
  its art, colour pips and type. Cards not legal in Commander (banned) are marked and left out.
- **Mark a commander (optional):** a crown button on any seed card that *can* be a commander (legendary
  creature, or "can be your commander" text; a second crown for **Partner** / **Choose a Background** pairs).
  If you crown one, step 2 is skipped.
- **Theme or idea:** free text, e.g. *"landfall, go wide with tokens"*, *"pirates that steal"*, *"everything is
  a cat"*. Optional quick chips for common themes (tokens, +1/+1 counters, aristocrats, spellslinger,
  reanimator, voltron, landfall, artifacts, enchantress, tribal: ...).
- **Knobs:** power level (casual · focused · high), budget (none · under €100 · under €250, using Scryfall
  prices), and "keep my seed cards" (always in) or "seed cards are suggestions".

### 2. Commander recommendations (when none is crowned)
Shown as 5–8 commander cards to pick from, each with a **fit score** and the reasons:

| Signal | Where it comes from |
|---|---|
| Colour identity covers your seed cards (or most of them: "covers 12 of 14") | Scryfall `color_identity` |
| How many of your seed cards the commander's EDHREC page already lists, and their synergy scores | EDHREC commander page |
| The commander's text matches your theme words and your seeds' keywords/types | Scryfall oracle text + type line |
| Popularity (a tie-breaker, not the main signal) | Scryfall `edhrec_rank` |

Candidates come from a Scryfall search like `is:commander id>=<your colours> legal:commander` plus a theme
search over oracle text, then get scored. Each suggestion says why: *"Plays 9 of your 14 cards · tokens and
landfall in its text · Simic + white"*. Partner and Background pairs are suggested as pairs.

### 3. The draft deck
The 99 are filled in this order, never breaking singleton or colour identity:

1. **Your seed cards** (in the commander's colours).
2. **The commander's best cards from EDHREC**, ranked by synergy, then inclusion, and boosted when they match
   your theme words.
3. **A skeleton**, topped up by role if the first two leave gaps (numbers for "focused"; casual and high shift
   them a little):

| Role | Count | How a card is recognised |
|---|---|---|
| Lands | 36–38 (fewer with lots of cheap ramp) | type line |
| Ramp | ~10 | oracle text: "add {", "search your library for a … land" |
| Card draw | ~10 | "draw", "look at the top … put … into your hand" |
| Targeted removal | ~8 | "destroy target", "exile target", "counter target", fight / bite |
| Board wipes | 2–3 | "destroy all", "exile all", "each creature gets -X/-X" |
| Theme / synergy | the rest | EDHREC synergy + theme words |

4. **Lands:** EDHREC's lands for that commander first (duals, utility lands), then basics split by the colour
   pips in the deck.

Then it checks the deck: exactly 100, singleton (except basics and "any number" cards), colour identity,
Commander legality, and the budget.

### 4. The deck view
- Grouped by role (or by type), card images on hover, and per card **why it's in**: *"your card"*, *"92%
  synergy with Kinnan"*, *"ramp (skeleton)"*.
- **Mana curve** bars, colour pip split, average mana value, land count, ramp/draw/removal counters.
- **Lock** a card (it stays on regenerate), **swap** (shows 5 alternatives for the same role), **remove**.
- **Regenerate** with the same seeds and a little randomness, or tweak the theme and rebuild.
- **Export:** copy as text (`1 Sol Ring`, the format Moxfield, Archidekt and MTGO import), download `.txt`,
  save on the device, or share as a link (the list compressed into the URL).

## Look
A food-stall brewery in the night market: the cabinet marquee says BREW STALL, the deck is laid out like
ingredients on a counter, and the commander sits on a crowned tile at the top. Same PSX/arcade style as the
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

## The algorithm (no AI: plain scoring)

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

Commander suggestions use the same idea: colour coverage of your seeds, how many seeds its page lists (and
their synergy), theme matches in its text, and EDHREC tag pages for your theme.

## How it talks to Scryfall and EDHREC

| Need | Call |
|---|---|
| Autocomplete names | Scryfall `GET /cards/autocomplete?q=` |
| Seed and deck card data in bulk | Scryfall `POST /cards/collection` (75 cards per call) |
| Commander candidates, role fillers | Scryfall `GET /cards/search?q=…` (e.g. `id<=bug f:commander o:"draw a card"`) |
| A commander's synergy cards, top cards, lands | EDHREC `json.edhrec.com/pages/commanders/<slug>.json` |
| Theme pages (optional boost) | EDHREC `json.edhrec.com/pages/themes/<theme>.json` |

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
| 2 | Seed picker: autocomplete, card tiles, crown for commander/partner, theme box and knobs | M |
| 3 | Commander recommendations with fit scores and reasons | M |
| 4 | Deck builder: seeds → EDHREC synergy → skeleton → lands; validation | L |
| 5 | Deck view: roles, curve, why-it's-in, lock/swap/remove, regenerate | M |
| 6 | Export, save on device, share link; cabinet tile and a Notice Board note | S |

## Open choices (decided for now)
- Name: **Brew Stall** (others: Deck Forge, The Spice Rack, Commander Kitchen).
- Seeds you crown win over recommendations; seeds outside the commander's colours are listed as "left out"
  with the reason, never silently dropped.
- No AI text generation: the "concept" comes from your cards, your words and the data, so it stays fast,
  free and predictable.
