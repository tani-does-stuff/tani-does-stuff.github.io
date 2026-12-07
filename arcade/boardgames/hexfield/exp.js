/* Hexfield expansions of our own (plan: CUSTOM-EXPANSIONS.md): Commissions, Omens, the Council and Guild Masters.
   The rules (rules.js) only use the ids and numbers here; the words come from here too, with the theme's names
   filled in: {r} = a resource, {road} {stall} {city} = pieces, {robber}, {card} (a wind card), {vp} (glory). */
(function (root) {
  "use strict";
  /* ---------- Commissions: built so every resource is asked for equally often ---------- */
  function orderDeck() {
    const out = [], c = (pairs) => { const a = [0, 0, 0, 0, 0]; for (const [r, n] of pairs) a[r % 5] += n; return a };
    for (let i = 0; i < 5; i++) {
      out.push({ cost: c([[i, 2], [i + 1, 2], [i + 3, 1]]), rw: "vp" });
      out.push({ cost: c([[i, 2], [i + 2, 2], [i + 1, 1], [i + 4, 1]]), rw: "vp" });
      out.push({ cost: c([[i, 2], [i + 2, 1], [i + 3, 1]]), rw: "vp", cond: "fewest" });
      out.push({ cost: c([[i, 2], [i + 1, 1], [i + 2, 1]]), rw: "pick3" });
      out.push({ cost: c([[i, 1], [i + 2, 1], [i + 3, 1]]), rw: "dev" });
      out.push({ cost: c([[i, 2], [i + 1, 2]]), rw: "stall" });
      out.push({ cost: c([[i, 3], [i + 2, 2]]), rw: "city", cond: i % 2 ? "nocity" : null });
      out.push({ cost: c([[i, 1], [i + 1, 1], [i + 4, 1]]), rw: "roads", cond: i === 1 || i === 3 ? "dock" : null });
    }
    return out.map((o, id) => Object.assign({ id }, o));
  }
  const ORDER_RW = {
    vp: "1 {vp}", pick3: "3 resources of your choice", dev: "a {card}", stall: "a free {stall}", city: "a free {city} upgrade", roads: "2 free {roads}"
  };
  const ORDER_COND = { fewest: "only for whoever has the least {vp}", nocity: "only before your first {city}", dock: "only if you have a {port}" };

  /* ---------- Omens: one round each, the next one always showing. r: a resource omen (a set of five) ---------- */
  const OMENS = {
    festival: { n: "Festival", d: "Bank trades are 3:1 for everyone.", kind: 1 },
    calm: { n: "Calm", d: "A 7 doesn't move {robber} (cards are still dropped).", kind: 1 },
    migration: { n: "Migration", d: "{Robber} flies home to the {desert} as this starts.", kind: 1 },
    tailwind: { n: "Tailwind", d: "Your first {road} each turn costs no {r1}.", kind: 1 },
    boom: { n: "Boom", d: "{Cities} cost one {r4} less.", kind: 1 },
    fair: { n: "Fair winds", d: "{Cards} cost one {r2} less.", kind: 1 },
    tax: { n: "Tax day", d: "As this starts, anyone with 8 or more cards gives a random card to whoever has the fewest.", kind: -1 },
    clear: { n: "Clear skies", d: "Nothing out of the ordinary.", kind: 0 },
    bumper: { n: "Bumper {r}", d: "{r} tiles pay double this round.", kind: 1, r: true },
    short: { n: "{r} shortage", d: "{r} tiles pay nothing this round.", kind: -1, r: true }
  };
  function omenDeck() {
    const out = ["festival", "calm", "migration", "tailwind", "boom", "fair", "tax", "clear"].map(id => ({ id }));
    for (let r = 0; r < 5; r++) out.push({ id: "bumper", r }, { id: "short", r });
    return out;
  }

  /* ---------- the Council's laws ---------- */
  const LAWS = {
    freeports: { n: "Free ports", d: "Bank trades are 3:1 for everyone." },
    farmland: { n: "Protected farmland", d: "{Robber} can't land on a 6 or an 8." },
    code: { n: "Building code", d: "{Roads} cost one more {r1}." },
    harvest: { n: "Generous harvest", d: "On a 7, only hands over 9 cards drop half." },
    charter: { n: "Riders' charter", d: "{Knights} count double toward the {army}." },
    curfew: { n: "Curfew", d: "No trading between players (the bank is open)." },
    tithe: { n: "Tithe", d: "On a 7, everyone with 5 or more cards gives a random card to the bank." },
    luxury: { n: "Luxury tax", d: "{Cards} cost one more {r4}." },
    homestead: { n: "Homestead act", d: "{Stalls} cost one {r2} less." },
    amnesty: { n: "Amnesty", d: "{Robber} only blocks: nobody takes a card." }
  };

  /* ---------- Guild Masters: the same eight roles in every theme, each with its own name and look there ---------- */
  const ROLES = {
    quartermaster: { p: "All your bank trades are 3:1, your 3:1 {ports} are 2:1, and whatever the bank has most of is 2:1.", s: "Once per game: your bank trades are 2:1 for the rest of the turn.", icon: "scale-balanced" },
    surveyor: { p: "Your first {road} each turn costs no {r0}.", s: "Once per game: build 2 free {roads}.", icon: "compass-drafting" },
    shepherd: { p: "{Robber} can't take cards from you, and a tile it blocks still pays you 1.", s: "Once per game: send {robber} home to the {desert}.", icon: "shield-heart" },
    scholar: { p: "{Cards} cost you no {r2}.", s: "Once per game: take a {card} for free.", icon: "book-open" },
    gambler: { p: "When your own roll (not a 7) gives you nothing, take 1 card from the bank.", s: "Once per game: roll your own dice again (right after rolling).", icon: "dice" },
    smith: { p: "{Cities} cost you one {r3} less.", s: "Once per game: your next {city} costs no {r3}, just the {r4}.", icon: "hammer" },
    navigator: { p: "Your first bank trade each turn is 3:1 (or better with a {port}).", s: "Once per game: build a {stall} on any free corner by the coast, no {road} needed (you still pay for it).", icon: "anchor" },
    marshal: { p: "When you move {robber} you take 2 cards instead of 1. You can play {knights} the turn you buy them, and 2 are enough for the {army}.", s: "Once per game: take a random card from everyone with more {vp} than you.", icon: "star" }
  };
  const ROSTER = Object.keys(ROLES);
  /* names per theme: [name, a line of flavour] */
  const CHAR = {
    sky: { quartermaster: ["Harbour Master", "runs the cloud docks"], surveyor: ["Bridge Wright", "ties rope across any gap"], shepherd: ["Flock Keeper", "knows every nest by name"], scholar: ["Wind Reader", "reads tomorrow in the clouds"], gambler: ["Cloud Gambler", "bets on which way the wind blows"], smith: ["Shipwright", "builds airship docks"], navigator: ["Sky Navigator", "charts the cloud sea"], marshal: ["Storm Chaser", "rides into the storm"] },
    neon: { quartermaster: ["Fence", "moves anything, no questions"], surveyor: ["Cable Rigger", "lays cable through the walls"], shepherd: ["Firewall Tech", "keeps the drones out"], scholar: ["Hacker", "reads the feeds before they air"], gambler: ["Bookie", "takes bets on the block"], smith: ["Architect", "raises arcologies"], navigator: ["Drone Pilot", "flies the undercity routes"], marshal: ["Street Samurai", "settles it in the street"] },
    foundry: { quartermaster: ["Logistics Officer", "balances every manifest"], surveyor: ["Pathfinder", "plots the belts first"], shepherd: ["Xenobiologist", "talks the crabs down"], scholar: ["Research Lead", "unlocks the next tier"], gambler: ["Statistician", "trusts the averages"], smith: ["Factory Engineer", "builds it bigger"], navigator: ["Barge Captain", "knows every acid lake"], marshal: ["Security Chief", "enforces the quota"] },
    gunsmoke: { quartermaster: ["Store Owner", "trades anything over the counter"], surveyor: ["Trail Scout", "finds the fastest trail"], shepherd: ["Rancher", "keeps the herd together"], scholar: ["Schoolmarm", "reads the telegraph first"], gambler: ["Card Sharp", "always has an ace"], smith: ["Blacksmith", "forges a boomtown"], navigator: ["Stagecoach Driver", "runs the coast road"], marshal: ["Sheriff", "collects what's owed"] }
  };
  /* what each theme calls the four expansions */
  const NAMES = {
    sky: { orders: "Sky charters", omens: "Winds", council: "Wind Council", guilds: "Sky guilds", reaches: "Far Reaches" },
    neon: { orders: "Gigs", omens: "News feed", council: "The Board", guilds: "Fixers", reaches: "Undercity Runs" },
    foundry: { orders: "Work orders", omens: "Ticker tape", council: "Shareholders' vote", guilds: "Specialists", reaches: "Survey Missions" },
    gunsmoke: { orders: "Wanted posters", omens: "Telegraph", council: "Town meeting", guilds: "Gunslingers", reaches: "Frontier Trails" }
  };
  const BLURB = {
    orders: "Three public orders: pay the cards shown for {vp}, a free build, resources or a {card}. One per turn; at most 2 {vp} each from orders, and the game goes to one more {vp}.",
    omens: "Every round has an omen (cheap trades, a bumper crop, a shortage…) and you always see the next one coming.",
    council: "After every 7, the roller puts a law to the vote. Everyone votes in secret by spending cards; at most 2 laws at a time.",
    reaches: "Sail to new islands: {ships} cross the {sea} (wood + wool each), {pirate} roams it, gold fields pay anything, fog hides new land, and every new island you settle earns {vp}. Plays on its own scenario maps.",
    guilds: "Before placing, everyone drafts a character with a passive power and a once-per-game move (last seat picks first)."
  };

  /* fill a text with the theme's words */
  function words(t, th, r) {
    const RN = i => th.res[i].n, cap = s => s.charAt(0).toUpperCase() + s.slice(1);
    const map = {
      r: r != null ? RN(r) : "", r0: RN(0), r1: RN(1), r2: RN(2), r3: RN(3), r4: RN(4),
      road: th.piece.road, roads: th.pieces.road, stall: th.piece.stall, stalls: th.pieces.stall, city: th.piece.city, cities: th.pieces.city,
      robber: th.robber, card: th.card.toLowerCase(), cards: th.cards_, vp: th.vp, port: th.port, ports: th.port + "s",
      knights: th.cards.knight.n + "s", army: th.army, desert: th.tile.desert.n.toLowerCase(),
      ship: (th.exp && th.exp.ship) || "ship", ships: ((th.exp && th.exp.ship) || "ship") + "s", sea: (th.exp && th.exp.sea) || "sea", pirate: (th.exp && th.exp.pirate) || "the pirate", gold: (th.exp && th.exp.gold) || "gold field"
    };
    return t.replace(/\{(\w+)\}/g, (m, k) => { const lk = k.toLowerCase(), v = map[lk] != null ? map[lk] : m; return k[0] !== lk[0] ? cap(v) : v });
  }
  const themeKey = th => Object.keys(root.HexThemes || {}).find(k => root.HexThemes[k] === th) || "sky";
  const charName = (th, role) => ((CHAR[themeKey(th)] || CHAR.sky)[role] || [role, ""]);
  const expName = (th, k) => (NAMES[themeKey(th)] || NAMES.sky)[k];

  root.HexExp = { orderDeck, ORDER_RW, ORDER_COND, OMENS, omenDeck, LAWS, ROLES, ROSTER, CHAR, NAMES, BLURB, words, charName, expName };
})(typeof window !== "undefined" ? window : globalThis);
