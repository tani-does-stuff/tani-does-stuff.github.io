/* Coven Supper: every brew, ask and familiar as data. A coven shares one Cauldron (the deck); each brew carries its
   brewer's colour. Drink your own: the brewer line. Drink someone else's: the guest line, and its brewer gets praise.
   Effects are small functions over an "x" helper that core.js builds for each sip:
   x.coin(n) (silver) x.draw(n) x.fl(n) (renown) x.buy(n) x.lose(n) x.loseCoin(n) x.count(fn) x.cooks() x.courses()
   x.ask(kind, ids, min, max, prompt) x.binSelf() x.keep(n) x.apron() x.fromFridge x.compsLast x.drew (last drawn).
   A line that asks for a choice also has a resolver: rc (brewer line) or rg (guest line), called with the picked ids.
   Elements (co): ea Earth, wa Water, fi Fire, ai Air, ch Charm; null for plain brews. nomenu: never counts for a full
   circle. plain: earns no praise. gen: its brewer gets 2 praise. jinx: bad for guests.
   vc / vg: rough worth of the brewer / guest line in renown (1 silver ~ .5, 1 draw ~ .7, 1 buy ~ .5); the bots use them.
   Pure data + functions: runs in the browser and in Node (tools/covensim.js). */
(function (root) {
  "use strict";
  const COV = root.COV = root.COV || {};
  const COURSE = { ea: "Earth", wa: "Water", fi: "Fire", ai: "Air", ch: "Charm" };
  const D = {};
  /* key, name, cost, element, copies, brewer text, guest text, brewer fn, guest fn, values, extra */
  function brew(k, n, cost, co, cp, ct, gt, c, g, vc, vg, extra) { D[k] = Object.assign({ k, n, cost, co, cp, ct, gt, c, g, vc, vg }, extra || {}) }
  const banish = (x, ids) => ids.forEach(id => x.binId(id));

  /* ---------- plain brews: every witch starts with these; Salt and Nettle Tea are also on sale ---------- */
  brew("salt", "Pinch of Salt", 2, null, 0, "+1 silver", "+1 silver", x => x.coin(1), x => x.coin(1), .5, .5, { nomenu: 1, basic: 1, plain: 1 });
  brew("nettle", "Nettle Tea", 3, null, 0, "Draw 1", "Draw 1", x => x.draw(1), x => x.draw(1), .7, .7, { nomenu: 1, basic: 1, plain: 1 });
  brew("granny", "Grandmother's Recipe", 0, null, 0, "+2 silver, +1 renown", "+1 silver", x => { x.coin(2); x.fl(1) }, x => x.coin(1), 2, .5, { nomenu: 1, plain: 1 });

  /* ---------- Earth: roots, mushrooms, moss ---------- */
  brew("mandrake", "Mandrake Root", 2, "ea", 3, "+2 silver", "+1 silver", x => x.coin(2), x => x.coin(1), 1, .5);
  brew("toadstools", "Twin Toadstools", 3, "ea", 3, "Draw 2", "Draw 1", x => x.draw(2), x => x.draw(1), 1.4, .7);
  brew("bay", "Bay Leaf Bundle", 3, "ea", 2, "+1 silver, +1 buy", "+1 silver", x => { x.coin(1); x.buy(1) }, x => x.coin(1), 1, .5);
  brew("stonesoup", "Stone Soup", 4, "ea", 2, "+1 renown for each Earth brew you've drunk this turn", "+1 renown",
    x => x.fl(x.count(d => d.co === "ea")), x => x.fl(1), 1.6, 1);
  brew("acorn", "Acorn Cup", 1, "ea", 3, "+1 silver, draw 1", "+1 silver", x => { x.coin(1); x.draw(1) }, x => x.coin(1), 1.2, .5);
  brew("saltcircle", "Salt Circle", 3, "ea", 2, "+1 silver for each Pinch of Salt you've drunk this turn, +1 buy", "+1 silver",
    x => { x.coin(x.count(d => d.k === "salt")); x.buy(1) }, x => x.coin(1), 1.2, .5);
  brew("moss", "Graveyard Moss", 2, "ea", 2, "+1 silver. You may banish a brew from your hand", "+1 silver",
    x => { x.coin(1); x.ask("bin", x.hand(), 0, 1, "Banish a brew from your hand?") }, x => x.coin(1), 1.2, .5, { rc: banish });
  brew("truffle", "Truffle Tonic", 4, "ea", 2, "+2 silver, +1 renown", "+1 silver", x => { x.coin(2); x.fl(1) }, x => x.coin(1), 2, .5);
  brew("belladonna", "Bitter Belladonna", 3, "ea", 2, "+3 silver", "+1 silver, lose 2 renown", x => x.coin(3), x => { x.coin(1); x.lose(x.jinx()) }, 1.5, -1, { jinx: 1 });
  brew("moonwort", "Moonwort", 2, "ea", 2, "+1 renown", "Draw 1", x => x.fl(1), x => x.draw(1), 1, .7);

  /* ---------- Fire: hot, hearty, smoky ---------- */
  brew("ember", "Ember Broth", 4, "fi", 3, "+3 silver", "+2 silver", x => x.coin(3), x => x.coin(2), 1.5, 1);
  brew("wyrmfire", "Wyrmfire Draught", 4, "fi", 2, "+4 silver", "+1 silver, lose 2 renown", x => x.coin(4), x => { x.coin(1); x.lose(x.jinx()) }, 2, -1, { jinx: 1 });
  brew("phoenix", "Phoenix Tisane", 5, "fi", 2, "+2 renown", "+1 silver", x => x.fl(2), x => x.coin(1), 2, .5);
  brew("plenty", "Stew of Plenty", 6, "fi", 2, "+3 renown", "+2 renown. Its brewer gets 2 praise", x => x.fl(3), x => x.fl(2), 3, 2, { gen: 2 });
  brew("scrying", "Scrying Soup", 3, "fi", 2, "Look at the top 3 of the Cauldron and take one into your hand", "+1 silver",
    x => x.ask("take", x.top(3), 1, 1, "Take one into your hand"), x => x.coin(1), 1.2, .5, { rc: (x, ids) => ids.forEach(id => x.takeFromTable(id)) });
  brew("hearth", "Hearth Pot", 5, "fi", 2, "+1 silver for each witch whose brew you've drunk this turn", "+1 silver",
    x => x.coin(x.cooks()), x => x.coin(1), 1.5, .5);
  brew("toddy", "Bonfire Toddy", 6, "fi", 2, "+2 renown, draw 1", "+1 renown", x => { x.fl(2); x.draw(1) }, x => x.fl(1), 2.7, 1);
  brew("emberrice", "Ember Rice", 3, "fi", 3, "+2 silver, +1 more if you've drunk an Earth brew", "+1 silver",
    x => x.coin(2 + (x.count(d => d.co === "ea") ? 1 : 0)), x => x.coin(1), 1.2, .5);
  brew("spitfire", "Spitfire Skewers", 4, "fi", 2, "+1 silver, +1 buy, draw 1", "+1 silver", x => { x.coin(1); x.buy(1); x.draw(1) }, x => x.coin(1), 1.7, .5);
  brew("porridge", "Forge Porridge", 5, "fi", 2, "+4 silver, +1 renown", "+2 silver", x => { x.coin(4); x.fl(1) }, x => x.coin(2), 3, 1);
  brew("hearthcakes", "Hearthcakes", 3, "fi", 3, "+2 silver", "+1 silver. Its brewer gets 2 praise", x => x.coin(2), x => x.coin(1), 1, .5, { gen: 2 });
  brew("pasty", "Pocket Pasty", 2, "fi", 2, "+1 silver, +2 more if it came from your Pocket or by crow", "+1 silver",
    x => x.coin(x.fromFridge ? 3 : 1), x => x.coin(1), 1, .5);

  /* ---------- Air: light, sweet, floating ---------- */
  brew("cloud", "Cloud Puff", 2, "ai", 3, "+1 renown", "+1 renown", x => x.fl(1), x => x.fl(1), 1, 1);
  brew("mothwing", "Moth Wing Meringue", 3, "ai", 2, "+1 renown, draw 1", "Draw 1", x => { x.fl(1); x.draw(1) }, x => x.draw(1), 1.7, .7);
  brew("moonbeam", "Moonbeam Tower", 5, "ai", 2, "+1 renown for each different element you've drunk this turn", "+1 renown",
    x => x.fl(x.courses()), x => x.fl(1), 2.2, 1);
  brew("feather", "Featherlight Pudding", 3, "ai", 2, "+1 renown, +1 more if you've drunk a Fire brew", "+1 silver",
    x => x.fl(1 + (x.count(d => d.co === "fi") ? 1 : 0)), x => x.coin(1), 1.4, .5);
  brew("starfruit", "Starfruit Tart", 4, "ai", 2, "+2 renown", "+1 renown", x => x.fl(2), x => x.fl(1), 2, 1);
  brew("sherbet", "Snow Sherbet", 2, "ai", 3, "+1 renown, +1 silver", "+1 silver", x => { x.fl(1); x.coin(1) }, x => x.coin(1), 1.5, .5);
  brew("skycake", "Seven-Layer Sky Cake", 7, "ai", 2, "+4 renown", "+2 renown. Its brewer gets 2 praise", x => x.fl(4), x => x.fl(2), 4, 2, { gen: 2 });
  brew("wafer", "Fortune Wafer", 1, "ai", 3, "Draw 1. +1 renown if it's your brew", "Draw 1",
    x => { x.draw(1); if (x.drew && x.drew.o === x.p) x.fl(1) }, x => x.draw(1), 1, .7);
  brew("pixiefloss", "Pixie Floss", 2, "ai", 2, "+2 silver", "Lose 1 silver", x => x.coin(2), x => x.loseCoin(1), 1, -.5, { jinx: 1 });
  brew("mint", "Whistling Mint", 3, "ai", 2, "+1 renown. You may banish a brew from your hand", "+1 silver",
    x => { x.fl(1); x.ask("bin", x.hand(), 0, 1, "Banish a brew from your hand?") }, x => x.coin(1), 1.5, .5, { rc: banish });

  /* ---------- Water: teas, springs, potions ---------- */
  brew("dew", "Dew Water", 2, "wa", 3, "Draw 1, +1 silver", "Draw 1", x => { x.draw(1); x.coin(1) }, x => x.draw(1), 1.2, .7);
  brew("willow", "Willow Tea", 3, "wa", 2, "+1 silver, draw 1", "+1 silver", x => { x.coin(1); x.draw(1) }, x => x.coin(1), 1.2, .5);
  brew("spring", "Bubbling Spring", 4, "wa", 2, "Draw 3, then send a brew from your hand by crow", "Draw 1",
    x => { x.draw(3); x.ask("pass", x.hand(), 1, 1, "Send a brew by crow (to your left)") }, x => x.draw(1), 1.6, .7, { rc: (x, ids) => ids.forEach(id => x.passId(id)) });
  brew("owl", "Night Owl Coffee", 3, "wa", 2, "+1 buy, draw 1", "Draw 1", x => { x.buy(1); x.draw(1) }, x => x.draw(1), 1.2, .7);
  brew("stream", "Silver Stream", 2, "wa", 3, "+1 silver, +1 buy", "+1 silver", x => { x.coin(1); x.buy(1) }, x => x.coin(1), 1, .5);
  brew("cocoa", "Mermaid Cocoa", 4, "wa", 2, "+1 renown for each Air brew you've drunk this turn", "+1 renown",
    x => x.fl(x.count(d => d.co === "ai")), x => x.fl(1), 1.3, 1);
  brew("wassail", "Wassail Bowl", 5, "wa", 2, "+2 silver, draw 1", "+2 silver. Its brewer gets 2 praise", x => { x.coin(2); x.draw(1) }, x => x.coin(2), 1.7, 1, { gen: 2 });
  brew("lilypad", "Lily Pad Potion", 3, "wa", 2, "+1 silver, +1 renown", "+1 silver", x => { x.coin(1); x.fl(1) }, x => x.coin(1), 1.5, .5);

  /* ---------- Charms: tricks and tools (not an element) ---------- */
  brew("scour", "Scour the Pot", 3, "ch", 2, "Banish up to 2 brews from your hand or the Dregs", "You may banish a brew from your hand",
    x => x.ask("bin", x.hand().concat(x.side()), 0, 2, "Banish up to 2 brews"), x => x.ask("bin", x.hand(), 0, 1, "Banish a brew from your hand?"), 1, .3,
    { rc: banish, rg: banish });
  brew("copy", "Copy the Spell", 3, "ch", 2, "A rival's brew you've drunk this turn becomes yours", "+2 silver",
    x => x.ask("steal", x.eatenRivals(), 0, 1, "Which brew becomes yours?"), x => x.coin(2), 2, 1, { rc: (x, ids) => ids.forEach(id => x.stealId(id)) });
  brew("echo", "Echo Charm", 4, "ch", 2, "Drink a brew you've already drunk this turn again", "+1 silver",
    x => x.ask("again", x.eatenAgain(), 0, 1, "Drink which brew again?"), x => x.coin(1), 2, .5, { rc: (x, ids) => ids.forEach(id => x.againId(id)) });
  brew("taster", "Taster's Charm", 5, "ch", 2, "+1 renown for each witch whose brew you've drunk this turn", "+1 renown",
    x => x.fl(x.cooks()), x => x.fl(1), 2, 1);
  brew("crumpet", "Cursed Crumpet", 1, null, 4, "+1 silver, then banish this", "Lose 2 renown, then banish this",
    x => { x.coin(1); x.binSelf() }, x => { x.lose(x.jinx()); x.binSelf() }, .3, -2, { jinx: 1, nomenu: 1 });
  brew("offering", "Offering Bowl", 3, "ch", 2, "+1 silver for each praise you got since your last turn (max 4)", "+1 silver",
    x => x.coin(Math.min(4, x.compsLast)), x => x.coin(1), 1.2, .5);
  brew("broom", "Broom Delivery", 4, "ch", 2, "+2 buys, +1 silver", "+1 buy", x => { x.buy(2); x.coin(1) }, x => x.buy(1), 1.3, .4);
  brew("summon", "Summoning Circle", 6, "ch", 2, "Take a Herb Rack brew costing 4 or less for free", "+1 silver",
    x => x.ask("gain", x.pantry(4), 0, 1, "Take which brew?"), x => x.coin(1), 2.2, .5, { rc: (x, ids) => ids.forEach(id => x.gainId(id)) });
  brew("pockets", "Deep Pockets", 2, "ch", 2, "You may keep up to 3 brews in your Pocket this turn", "+1 silver", x => x.keep(3), x => x.coin(1), 1, .5);
  brew("hat", "Borrowed Hat", 3, "ch", 2, "Your next brew this turn uses its brewer line, even if it isn't yours", "+1 silver",
    x => x.apron(), x => x.coin(1), 1.3, .5);

  /* ---------- brew tricks (each behind a lobby switch, `mod`): see ideas/COVEN-SUPPER-2.md ----------
     ladle: put a brew from your hand on top of the Cauldron; the next witch draws it.
     ward: kept in your Pocket, it triggers by itself on a rival's turn (wt is its text, ward its trigger).
     simmer: lc / lg run at the start of your next turn ("Later"); the brew waits in front of you till then.
     bubble: bub runs the moment anyone draws it (bt is its text).
     hex: pushes ownerless Hex cards into a rival's next hand; -1 renown each at the end if still held.
     toast: something for every witch, a bit more for the drinker. */
  const ladle = x => x.ask("ladle", x.hand(), 0, 1, "Ladle a brew onto the Cauldron for the next witch?");
  const ladled = (x, ids) => ids.forEach(id => x.ladleId(id));
  brew("hex", "Hex", 0, null, 0, "Does nothing. Costs 1 renown at the end if you still hold it", "Does nothing. Costs 1 renown at the end if you still hold it",
    () => {}, () => {}, -.6, -.6, { nomenu: 1, plain: 1, hexcard: 1 });
  /* ladle */
  brew("ladle", "Witch's Ladle", 3, "ch", 2, "+2 silver. You may ladle a brew from your hand", "+1 silver", x => { x.coin(2); ladle(x) }, x => x.coin(1), 1.4, .5, { mod: "ladle", rc: ladled });
  brew("gravy", "Gravy Boat", 2, "wa", 2, "Draw 1, then you may ladle a brew from your hand", "Draw 1", x => { x.draw(1); ladle(x) }, x => x.draw(1), 1, .7, { mod: "ladle", rc: ladled });
  brew("handme", "Hand-me-down Stew", 4, "ea", 2, "+2 silver", "+2 silver. You may ladle a brew from your hand", x => x.coin(2), x => { x.coin(2); ladle(x) }, 1, 1.2, { mod: "ladle", rg: ladled });
  /* wards */
  brew("saltring", "Salt Ring", 2, "ea", 2, "+1 silver", "+1 silver", x => x.coin(1), x => x.coin(1), .7, .5, { mod: "ward", ward: "hex", wt: "When a Hex is sent to you, banish it" });
  brew("mirror", "Mirror Tea", 4, "wa", 2, "+1 renown, draw 1", "Draw 1", x => { x.fl(1); x.draw(1) }, x => x.draw(1), 1.8, .7, { mod: "ward", ward: "crow", wt: "When a brew is sent to you by crow, it flies on to the witch on your left" });
  brew("thunder", "Stolen Thunder", 4, "ai", 2, "+2 renown", "+1 renown", x => x.fl(2), x => x.fl(1), 2, 1, { mod: "ward", ward: "req", wt: "When a rival claims an ask, you get 2 renown" });
  brew("uninvited", "Uninvited Guest", 3, "fi", 2, "+2 silver", "+1 silver", x => x.coin(2), x => x.coin(1), 1, .5, { mod: "ward", ward: "praise", wt: "When a rival drinks your brew, you get 1 more praise" });
  brew("rowanc", "Rowan Charm", 3, "ch", 2, "+2 silver", "+1 silver", x => x.coin(2), x => x.coin(1), 1, .5, { mod: "ward", ward: "ladle", wt: "When a brew is ladled for you, it goes to the Dregs instead" });
  /* simmer */
  brew("slowpot", "Slow Cauldron", 3, "ea", 2, "Later: +4 silver", "Later: +2 silver", () => {}, () => {}, 1.8, 1, { mod: "simmer", lc: x => x.coin(4), lg: x => x.coin(2) });
  brew("oats", "Overnight Oats", 2, "ea", 2, "+1 silver. Later: draw 1", "Later: +1 silver", x => x.coin(1), () => {}, 1.2, .5, { mod: "simmer", lc: x => x.draw(1), lg: x => x.coin(1) });
  brew("moontea", "Moon-Steeped Tea", 5, "wa", 2, "+1 renown. Later: +2 renown", "Later: +1 renown", x => x.fl(1), () => {}, 3, 1, { mod: "simmer", lc: x => x.fl(2), lg: x => x.fl(1) });
  brew("coals", "Smouldering Coals", 4, "fi", 2, "Later: +2 silver, +1 buy", "Later: +1 buy", () => {}, () => {}, 1.5, .5, { mod: "simmer", lc: x => { x.coin(2); x.buy(1) }, lg: x => x.buy(1) });
  /* bubbling */
  brew("fizz", "Fizzing Punch", 3, "wa", 2, "+2 silver", "+1 silver", x => x.coin(2), x => x.coin(1), 1, .5, { mod: "bubble", bt: "Every witch gets +1 silver on their next turn", bub: x => x.all(P => { P.bonusCoin++ }) });
  brew("hiccup", "Hiccup Draught", 4, "ai", 2, "+1 renown", "Draw 1", x => x.fl(1), x => x.draw(1), 1, .7, { mod: "bubble", bt: "Its brewer gets 1 renown", bub: x => x.brewerFl(1) });
  brew("boil", "Boiling Over", 4, "fi", 2, "+2 silver, +1 buy", "+1 silver", x => { x.coin(2); x.buy(1) }, x => x.coin(1), 1.5, .5, { mod: "bubble", bt: "Whoever drew it draws 1 more", bub: x => x.draw(1) });
  brew("spirits", "Restless Spirits", 3, "ch", 2, "Draw 2", "Draw 1", x => x.draw(2), x => x.draw(1), 1.4, .7, { mod: "bubble", bt: "The Dregs are stirred into the Cauldron", bub: x => x.stir() });
  /* hexes */
  brew("toadspit", "Toad Spit", 2, "wa", 2, "+1 silver. Hex the rival with the most renown", "+1 silver", x => { x.coin(1); x.hex(x.leader()) }, x => x.coin(1), 1, .5, { mod: "hex" });
  brew("hexbag", "Hex Bag", 4, "ch", 2, "+2 silver. Hex every rival with more renown than you", "Take a Hex. Its brewer gets 2 praise", x => { x.coin(2); x.ahead().forEach(i => x.hex(i)) }, x => x.hex(x.p), 1.4, -.4, { mod: "hex", gen: 2 });
  brew("smoke", "Cleansing Smoke", 3, "ai", 2, "+1 renown. Banish up to 2 Hexes from your hand", "Banish a Hex from your hand", x => { x.fl(1); x.binHexes(2) }, x => x.binHexes(1), 1.4, .5, { mod: "hex" });
  brew("bramble", "Bramble Brew", 3, "ea", 2, "+2 silver. +1 renown if a Hex is in your hand", "+1 silver", x => { x.coin(2); if (x.hexInHand()) x.fl(1) }, x => x.coin(1), 1.2, .5, { mod: "hex" });
  /* toasts */
  brew("wround", "Wassail Round", 5, "wa", 2, "Every witch +1 renown, you +2 more", "Every witch +1 renown", x => { x.all(P => x.give(P, 1)); x.fl(2) }, x => x.all(P => x.give(P, 1)), 2.4, 1, { mod: "toast" });
  brew("bottle", "Pass the Bottle", 3, "fi", 2, "+2 silver. Every witch draws 1 more next turn", "Every witch draws 1 more next turn", x => { x.coin(2); x.all(P => { P.bonusDraw++ }) }, x => x.all(P => { P.bonusDraw++ }), 1.5, .7, { mod: "toast" });
  brew("feast", "Midnight Feast", 6, "ea", 2, "+3 renown. Every witch +1 silver next turn", "+2 renown", x => { x.fl(3); x.all(P => { P.bonusCoin++ }) }, x => x.fl(2), 3.3, 2, { mod: "toast" });
  brew("song", "Coven Song", 4, "ai", 2, "Every witch +1 silver next turn. +1 renown for each witch ahead of you (max 3)", "+1 renown", x => { x.all(P => { P.bonusCoin++ }); x.fl(Math.min(3, x.ahead().length)) }, x => x.fl(1), 1.6, 1, { mod: "toast" });

  /* ---------- the Coven Mother's asks: met during your turn, one claimed at the end ---------- */
  const has = (t, co, n) => t.eaten.filter(d => d.co === co).length >= n;
  const R = [
    ["three", "Three elements", "Drink an Earth, a Fire and an Air brew", 6, t => ["ea", "fi", "ai"].every(c => has(t, c, 1))],
    ["home", "Own medicine", "Drink 3 of your own brews", 6, (t, p) => t.eaten.filter(d => d.o === p).length >= 3],
    ["tryall", "Round the circle", "Drink brews from 3 different witches (you count)", 5, t => new Set(t.eaten.map(d => d.o)).size >= 3],
    ["spender", "Silver spender", "Spend 8 silver", 5, t => t.spent >= 8],
    ["feast", "Bottomless cup", "Drink 7 brews", 5, t => t.eaten.length >= 7],
    ["light", "Just a sip", "Drink 3 brews or fewer and buy one costing 5 or more", 5, t => t.eaten.length <= 3 && t.bigBuy],
    ["water", "Deep waters", "Drink 2 Water brews", 4, t => has(t, "wa", 2)],
    ["air", "Head in the clouds", "Drink 2 Air brews", 4, t => has(t, "ai", 2)],
    ["earth", "Down to earth", "Drink 2 Earth brews", 4, t => has(t, "ea", 2)],
    ["fire", "Playing with fire", "Drink 2 Fire brews", 4, t => has(t, "fi", 2)],
    ["charm", "Busy hands", "Drink 2 Charms", 4, t => has(t, "ch", 2)],
    ["browse", "Just looking", "Buy nothing, and send a brew by crow", 4, t => !t.bought && t.passed],
    ["clean", "Clear the air", "Banish 2 brews", 4, t => t.binned >= 2],
    ["shop", "Market night", "Buy 2 brews", 4, t => t.bought >= 2]
  ].map(([k, n, d, v, ok]) => ({ k, n, d, v, ok }));

  /* ---------- familiars (optional module): hooks read in core.js ---------- */
  const CHEFS = {
    toad: { n: "Old Toad", d: "Your own Air brews give you +1 renown when you drink them." },
    magpie: { n: "Magpie", d: "The first time each turn you drink a rival's brew, +1 silver." },
    cat: { n: "Black Cat", d: "Once a turn, banish a rival's Pinch of Salt from your hand and draw a new brew." },
    crow: { n: "Crow", d: "Sending a brew by crow gives you +2 renown." },
    hedgehog: { n: "Hedgehog", d: "Every Pinch of Salt you drink (anyone's) gives +1 more silver." }
  };

  COV.COURSE = COURSE; COV.D = D; COV.REQS = R; COV.CHEFS = CHEFS;
  COV.MENU = ["ea", "wa", "fi", "ai"];
  COV.PANTRY_KEYS = Object.keys(D).filter(k => D[k].cp > 0);
  COV.MODS = { ladle: "Ladle", ward: "Wards", simmer: "Simmer", bubble: "Bubbling", hex: "Hexes", toast: "Toasts" };
  COV.BASICS = ["salt", "nettle"];
  COV.STARTERS = ["salt", "salt", "salt", "nettle", "granny"];
})(typeof window !== "undefined" ? window : globalThis);
