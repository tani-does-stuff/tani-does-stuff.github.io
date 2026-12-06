# Adding a faction to Night Market

Every faction is one file in `factions/`. The shared core (`core.js`) never mentions a faction by name: it only
calls the hooks below. **Design rule:** factions never depend on each other's mechanics. A faction's rules may only use the shared core
(warriors, buildings, ruling, battles, cards, and the generic hooks below) and its own pieces. Light, for example, is the
Lantern Guild's own: other factions ignore it. Adding a faction means writing one file, adding a `<script>` line for it in
`../index.html` (after `core.js`, before `board3d.js`), and running the bot simulation.

```js
NM.register({
  id: "tellers", name: "Fortune Tellers", short: "Tellers",
  min: 2,          // fewest players a game needs for this faction to join
  order: 4,        // turn order among the factions in a game (lower goes first)
  rules: { ... },  // pure game logic: also runs in Node for the bots
  ui: { ... },     // the player screen
  art: { ... },    // the 3D board, labels, hover texts, legend
  card: { ... }    // the lobby card
});
```

## rules (core.js passes `K`, the shared helpers)
| Hook | What it does |
|---|---|
| `home` | favourite home corner (0, 3, 8 or 11); the core spreads homes out |
| `warriors` | how many warriors the faction owns (its supply) |
| `buildings` | `{ type: { n: name, light, pip, tough, loot } }`: light lights the clearing and neighbours (only its own faction should use light, so factions don't depend on each other), pip is a crafting pip, tough can't be wrecked, loot can be heisted |
| `hitOrder` | which of its buildings take hits, in order, after its warriors |
| `state(s)` | its private state (coins, counters...); can depend on the line-up (`s.facs`) |
| `setup(s, home, K)` | place starting pieces. `K.reserved(s, id)` = other homes and their neighbours |
| `setupOrder` | when it chooses its start in a game with chosen starting spots (lower picks first) |
| `homeOk(i, K)` | which clearings it may start in (the core already excludes other homes and their neighbours; if nothing fits, the rule gives way) |
| `startTurn(s, K)` / `endTurn(s, K)` | set `s.acts`, score, refresh counters |
| `draws(s)` | cards drawn at the end of its turn (default 1) |
| `actions: { key(s, a, ctx, K) }` | its own actions; return an error string or `""`. `ctx.needAct()`, `ctx.spend()` |
| `payMove(s, K)` | optional: pay for a move its own way (the Guild's march) |
| `onSpend(s, key)` | optional: react when it spends an action |
| `onLost(s, i, building, by, K)` | one of its buildings was wrecked |
| tokens on `s.cl[i].tk[id]` | anything that isn't a warrior or a building (crates, spores, omens) |
| `viewToken(t, mine)` | what other players may see of a token (hide secrets) |
| `view(s, priv, mine, K)` | what other players may see of its private state |
| `raidable` / `onRaid` | its tokens can be attacked in battle, even when nothing guards them (the Cats' crates) |
| `pests` / `trample` | its tokens can be stamped out by other factions |
| `bot(s, K, rnd)` | a list of actions worth trying, for the simulation |
| `gate(s, a, K)` | hold its own turn until something is done first: return an error for any other action (the Tram's timetable) |
| `routes(s, mover)` | extra ways to move: `{ alleys: Set of NM.alleyKey(a, b), max }`; a move with `via: [path]` may follow them (works on views too) |
| `onRide(s, mover, card)` / `canRefuse(s)` / `onRefuse(s)` | collect a fare card; whether a ride can be refused now (the core then asks the owner in a `"ride"` phase) |

Shared rules every faction gets for free: ruling, moving (rule where you leave or go), battles against a chosen enemy,
ambushes, crafting (items, lasting effects), stamping pests, discarding, the 40-card deck, 30 points to win.

## ui (game.js passes `x`: the view, helpers, buttons)
`buttons(x)` (with `x.btn(mode, label, ok, title)` and `x.xbtn(key, ...)`), `targets(mode, x, T)`, `pick(mode, i, x)`,
`prompt(mode, x)`, `click(dataset, x)`, `panel(x)`, `words(logLine, x)`, `status(x)`, `tips`, `sound(logLine, tone)`,
and optional `moveLabel`, `canMove(x)`, `maxPicks(mode)`.

## art (board3d.js passes `A`: three.js and small material helpers)
`col`, `css`, `chip` (label shape: `sq`, `dot` or `dia`), `warrior: { kind, name, plural, make(trim, A) }`,
`buildings: { type(col, trim, A) }`, `tokens(i, token, plaza, A, add)`, `tokenChip(token)`, `tokenAria(token)`,
`tokenNames`, `extras(view, A, add)` (anything else it draws: rails, a tram car), `labelChip(i, view)` and `svg(view)` (the TV guide's flat board), `info: { kind(d, view) }` (hover text), `litNote: { lit, dark }`, `overview(i, clearing, view)` (rows),
`legend` (rows), `miniExtra(trim, A)`, `miniLight`.

## card (the lobby)
`setup` (one sentence: where and how it starts), `tag`, `line`, `pts` (three bullets), `howto` (one paragraph for "How to play"), `pix` (16×16 pixel art rows) and `pal`
(its colours; `s` is the player's seat colour).

## Balance
Run the simulation for every line-up, 2 to 4 players. Each one should land between about 40% and 60% for 2 players
(a third each for 3, a quarter each for 4). Tune with the faction's own numbers (often in `state(s)`, by line-up size),
not with special cases in the core.
