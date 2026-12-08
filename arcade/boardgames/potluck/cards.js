/* Potluck: every dish, request and chef as data. Effects are small functions over an "x" helper that core.js builds
   for each play: x.coin(n) x.draw(n) x.fl(n) x.buy(n) x.lose(n) x.loseCoin(n) x.count(fn) x.cooks() x.courses()
   x.ask(kind, ids, min, max, prompt) x.binSelf() x.keep(n) x.apron() x.fromFridge x.compsLast x.drew (last drawn).
   A line that asks for a choice also has a resolver: rc (cook line) or rg (guest line), called with the picked ids.
   Courses: st starter, mn main, ds dessert, dr drink, kt kitchen; null for basics. nomenu: never counts for menus.
   vc / vg: rough worth of the cook / guest line in flavour (1 coin ~ .5, 1 draw ~ .7, 1 buy ~ .5); the bots use them.
   Pure data + functions: runs in the browser and in Node (tools/potsim.js). */
(function (root) {
  "use strict";
  const PL = root.PL = root.PL || {};
  const COURSE = { st: "Starter", mn: "Main", ds: "Dessert", dr: "Drink", kt: "Kitchen" };
  const D = {};
  /* key, name, cost, course, copies, cook text, guest text, cook fn, guest fn, values, extra */
  function dish(k, n, cost, co, cp, ct, gt, c, g, vc, vg, extra) { D[k] = Object.assign({ k, n, cost, co, cp, ct, gt, c, g, vc, vg }, extra || {}) }

  /* ---------- starters (each cook brings these; Bread Roll and Pot of Tea are also basics on sale) ---------- */
  dish("bread", "Bread Roll", 2, null, 0, "+1 coin", "+1 coin", x => x.coin(1), x => x.coin(1), .5, .5, { nomenu: 1, basic: 1, plain: 1 });
  dish("tea", "Pot of Tea", 3, "dr", 0, "Draw 1", "Draw 1", x => x.draw(1), x => x.draw(1), .7, .7, { nomenu: 1, basic: 1, plain: 1 });
  dish("family", "Family Recipe", 0, "mn", 0, "+2 coins, +1 flavour", "+1 coin", x => { x.coin(2); x.fl(1) }, x => x.coin(1), 2, .5, { nomenu: 1, plain: 1 });

  /* ---------- Starters ---------- */
  dish("radish", "Pickled Radish", 2, "st", 3, "+2 coins", "+1 coin", x => x.coin(2), x => x.coin(1), 1, .5);
  dish("dumpling", "Dumplings", 3, "st", 3, "Draw 2", "Draw 1", x => x.draw(2), x => x.draw(1), 1.4, .7);
  dish("springroll", "Spring Rolls", 3, "st", 2, "+1 coin, +1 buy", "+1 coin", x => { x.coin(1); x.buy(1) }, x => x.coin(1), 1, .5);
  dish("soup", "Soup of the Day", 4, "st", 2, "+1 flavour for each Starter you've eaten this turn", "+1 flavour",
    x => x.fl(x.count(d => d.co === "st")), x => x.fl(1), 1.6, 1);
  dish("edamame", "Edamame", 1, "st", 3, "+1 coin, draw 1", "+1 coin", x => { x.coin(1); x.draw(1) }, x => x.coin(1), 1.2, .5);
  dish("basket", "Bread Basket", 3, "st", 2, "+1 coin for each Bread Roll you've eaten this turn, +1 buy", "+1 coin",
    x => { x.coin(x.count(d => d.k === "bread")); x.buy(1) }, x => x.coin(1), 1.2, .5);
  dish("olives", "Olives", 2, "st", 2, "+1 coin. You may bin a dish from your hand", "+1 coin",
    x => { x.coin(1); x.ask("bin", x.hand(), 0, 1, "Bin a dish from your hand?") }, x => x.coin(1), 1.2, .5, { rc: (x, ids) => ids.forEach(id => x.binId(id)) });
  dish("bruschetta", "Bruschetta", 4, "st", 2, "+2 coins, +1 flavour", "+1 coin", x => { x.coin(2); x.fl(1) }, x => x.coin(1), 2, .5);
  dish("wings", "Fire Wings", 3, "st", 2, "+3 coins", "+1 coin, lose 1 flavour", x => x.coin(3), x => { x.coin(1); x.lose(1) }, 1.5, -.5, { spicy: 1 });
  dish("seaweed", "Seaweed Salad", 2, "st", 2, "+1 flavour", "Draw 1", x => x.fl(1), x => x.draw(1), 1, .7);

  /* ---------- Mains ---------- */
  dish("noodles", "Noodle Bowl", 4, "mn", 3, "+3 coins", "+2 coins", x => x.coin(3), x => x.coin(2), 1.5, 1);
  dish("curry", "Ghost Pepper Curry", 4, "mn", 2, "+4 coins", "+1 coin, lose 1 flavour", x => x.coin(4), x => { x.coin(1); x.lose(1) }, 2, -.5, { spicy: 1 });
  dish("fish", "Grilled Fish", 5, "mn", 2, "+2 flavour", "+1 coin", x => x.fl(2), x => x.coin(1), 2, .5);
  dish("paella", "Big Paella", 6, "mn", 2, "+3 flavour", "+2 flavour. Its cook gets 2 compliments", x => x.fl(3), x => x.fl(2), 3, 2, { gen: 2 });
  dish("stew", "Mystery Stew", 3, "mn", 2, "Look at the top 3 of the Table and take one into your hand", "+1 coin",
    x => x.ask("take", x.top(3), 1, 1, "Take one into your hand"), x => x.coin(1), 1.2, .5, { rc: (x, ids) => ids.forEach(id => x.takeFromTable(id)) });
  dish("hotpot", "Hotpot", 5, "mn", 2, "+1 coin for each different cook whose dish you've eaten this turn (you count)", "+1 coin",
    x => x.coin(x.cooks()), x => x.coin(1), 1.5, .5);
  dish("roast", "Roast Chicken", 6, "mn", 2, "+2 flavour, draw 1", "+1 flavour", x => { x.fl(2); x.draw(1) }, x => x.fl(1), 2.7, 1);
  dish("friedrice", "Fried Rice", 3, "mn", 3, "+2 coins, +1 more if you've eaten a Starter", "+1 coin",
    x => x.coin(2 + (x.count(d => d.co === "st") ? 1 : 0)), x => x.coin(1), 1.2, .5);
  dish("skewers", "Skewers", 4, "mn", 2, "+1 coin, +1 buy, draw 1", "+1 coin", x => { x.coin(1); x.buy(1); x.draw(1) }, x => x.coin(1), 1.7, .5);
  dish("lasagne", "Lasagne", 5, "mn", 2, "+4 coins", "+2 coins", x => x.coin(4), x => x.coin(2), 2, 1);
  dish("tacos", "Street Tacos", 3, "mn", 3, "+2 coins", "+1 coin. Its cook gets 2 compliments", x => x.coin(2), x => x.coin(1), 1, .5, { gen: 2 });
  dish("pie", "Leftover Pie", 2, "mn", 2, "+1 coin, +2 more if it came from your Fridge or was passed to you", "+1 coin",
    x => x.coin(x.fromFridge ? 3 : 1), x => x.coin(1), 1, .5);

  /* ---------- Desserts ---------- */
  dish("doughnut", "Sugar Doughnut", 2, "ds", 3, "+1 flavour", "+1 flavour", x => x.fl(1), x => x.fl(1), 1, 1);
  dish("mochi", "Mochi", 3, "ds", 2, "+1 flavour, draw 1", "Draw 1", x => { x.fl(1); x.draw(1) }, x => x.draw(1), 1.7, .7);
  dish("mooncake", "Mooncake Tower", 5, "ds", 2, "+1 flavour for each different course you've eaten this turn", "+1 flavour",
    x => x.fl(x.courses()), x => x.fl(1), 2.2, 1);
  dish("pudding", "Rice Pudding", 3, "ds", 2, "+1 flavour, +1 more if you've eaten a Main", "+1 coin",
    x => x.fl(1 + (x.count(d => d.co === "mn") ? 1 : 0)), x => x.coin(1), 1.4, .5);
  dish("tart", "Fruit Tart", 4, "ds", 2, "+2 flavour", "+1 flavour", x => x.fl(2), x => x.fl(1), 2, 1);
  dish("icecream", "Ice Cream", 2, "ds", 3, "+1 flavour, +1 coin", "+1 coin", x => { x.fl(1); x.coin(1) }, x => x.coin(1), 1.5, .5);
  dish("cake", "Layer Cake", 7, "ds", 2, "+4 flavour", "+2 flavour. Its cook gets 2 compliments", x => x.fl(4), x => x.fl(2), 4, 2, { gen: 2 });
  dish("cookie", "Fortune Cookie", 1, "ds", 3, "Draw 1. +1 flavour if it's your dish", "Draw 1",
    x => { x.draw(1); if (x.drew && x.drew.o === x.p) x.fl(1) }, x => x.draw(1), 1, .7);
  dish("floss", "Candy Floss", 2, "ds", 2, "+2 coins", "Lose 1 coin", x => x.coin(2), x => x.loseCoin(1), 1, -.5, { spicy: 1 });
  dish("sorbet", "Sorbet", 3, "ds", 2, "+1 flavour. You may bin a dish from your hand", "+1 coin",
    x => { x.fl(1); x.ask("bin", x.hand(), 0, 1, "Bin a dish from your hand?") }, x => x.coin(1), 1.5, .5, { rc: (x, ids) => ids.forEach(id => x.binId(id)) });

  /* ---------- Drinks ---------- */
  dish("lemonade", "Lemonade", 2, "dr", 3, "Draw 1, +1 coin", "Draw 1", x => { x.draw(1); x.coin(1) }, x => x.draw(1), 1.2, .7);
  dish("spicedtea", "Spiced Tea", 3, "dr", 2, "+1 coin, draw 1", "+1 coin", x => { x.coin(1); x.draw(1) }, x => x.coin(1), 1.2, .5);
  dish("fizz", "Fizz", 4, "dr", 2, "Draw 3, then pass a dish from your hand to the left", "Draw 1",
    x => { x.draw(3); x.ask("pass", x.hand(), 1, 1, "Pass a dish to the left") }, x => x.draw(1), 1.6, .7, { rc: (x, ids) => ids.forEach(id => x.passId(id)) });
  dish("coffee", "Iced Coffee", 3, "dr", 2, "+1 buy, draw 1", "Draw 1", x => { x.buy(1); x.draw(1) }, x => x.draw(1), 1.2, .7);
  dish("ginger", "Ginger Beer", 2, "dr", 3, "+1 coin, +1 buy", "+1 coin", x => { x.coin(1); x.buy(1) }, x => x.coin(1), 1, .5);
  dish("cocoa", "Hot Chocolate", 4, "dr", 2, "+1 flavour for each Dessert you've eaten this turn", "+1 flavour",
    x => x.fl(x.count(d => d.co === "ds")), x => x.fl(1), 1.3, 1);
  dish("punch", "Punch Bowl", 5, "dr", 2, "+2 coins, draw 1", "+2 coins. Its cook gets 2 compliments", x => { x.coin(2); x.draw(1) }, x => x.coin(2), 1.7, 1, { gen: 2 });
  dish("smoothie", "Smoothie", 3, "dr", 2, "+1 coin, +1 flavour", "+1 coin", x => { x.coin(1); x.fl(1) }, x => x.coin(1), 1.5, .5);

  /* ---------- Kitchen (tools and tricks) ---------- */
  dish("washup", "Washing Up", 3, "kt", 2, "Bin up to 2 dishes from your hand or the Sideboard", "You may bin a dish from your hand",
    x => x.ask("bin", x.hand().concat(x.side()), 0, 2, "Bin up to 2 dishes"), x => x.ask("bin", x.hand(), 0, 1, "Bin a dish from your hand?"), 1, .3,
    { rc: (x, ids) => ids.forEach(id => x.binId(id)), rg: (x, ids) => ids.forEach(id => x.binId(id)) });
  dish("recipe", "Ask for the Recipe", 4, "kt", 2, "A rival's dish you've eaten this turn becomes yours", "+2 coins",
    x => x.ask("steal", x.eatenRivals(), 0, 1, "Which dish becomes yours?"), x => x.coin(2), 2, 1, { rc: (x, ids) => ids.forEach(id => x.stealId(id)) });
  dish("seconds", "Second Helpings", 5, "kt", 2, "Eat a dish you've already eaten this turn again", "+1 coin",
    x => x.ask("again", x.eatenAgain(), 0, 1, "Eat which dish again?"), x => x.coin(1), 2, .5, { rc: (x, ids) => ids.forEach(id => x.againId(id)) });
  dish("critic", "Food Critic", 5, "kt", 2, "+1 flavour for each different cook whose dish you've eaten this turn (you count)", "+1 flavour",
    x => x.fl(x.cooks()), x => x.fl(1), 2, 1);
  dish("toast", "Burnt Toast", 1, null, 4, "+1 coin, then bin this", "Lose 1 flavour, then bin this",
    x => { x.coin(1); x.binSelf() }, x => { x.lose(1); x.binSelf() }, .3, -1, { spicy: 1, nomenu: 1 });
  dish("tipjar", "Tip Jar", 3, "kt", 2, "+1 coin for each compliment you got since your last turn (max 4)", "+1 coin",
    x => x.coin(Math.min(4, x.compsLast)), x => x.coin(1), 1.2, .5);
  dish("tray", "Serving Tray", 4, "kt", 2, "+2 buys, +1 coin", "+1 buy", x => { x.buy(2); x.coin(1) }, x => x.buy(1), 1.3, .4);
  dish("book", "Recipe Book", 6, "kt", 2, "Take a Pantry dish costing 4 or less for free", "+1 coin",
    x => x.ask("gain", x.pantry(4), 0, 1, "Take which dish?"), x => x.coin(1), 2.2, .5, { rc: (x, ids) => ids.forEach(id => x.gainId(id)) });
  dish("doggybag", "Doggy Bag", 2, "kt", 2, "You may keep up to 3 leftovers in your Fridge this turn", "+1 coin", x => x.keep(3), x => x.coin(1), 1, .5);
  dish("apron", "Apron", 3, "kt", 2, "Your next dish this turn uses its cook line, even if it isn't yours", "+1 coin",
    x => x.apron(), x => x.coin(1), 1.3, .5);

  /* ---------- requests: met during your turn, one claimed at the end ---------- */
  const R = [
    ["three", "Three courses", "Eat a Starter, a Main and a Dessert", 5, t => ["st", "mn", "ds"].every(c => t.eaten.some(d => d.co === c))],
    ["home", "Home cooking", "Eat 3 of your own dishes", 5, (t, p) => t.eaten.filter(d => d.o === p).length >= 3],
    ["tryall", "Try everything", "Eat dishes from 3 different cooks (you count)", 4, t => new Set(t.eaten.map(d => d.o)).size >= 3],
    ["drinks", "Drinks round", "Eat 2 Drinks", 3, t => t.eaten.filter(d => d.co === "dr").length >= 2],
    ["spender", "Big spender", "Spend 8 coins", 4, t => t.spent >= 8],
    ["browse", "Just browsing", "Buy nothing, and pass a dish to the left", 3, t => !t.bought && t.passed],
    ["clean", "Clean plate", "Bin 2 dishes", 3, t => t.binned >= 2],
    ["sweet", "Sweet tooth", "Eat 2 Desserts", 3, t => t.eaten.filter(d => d.co === "ds").length >= 2],
    ["feast", "Feast", "Eat 7 dishes", 4, t => t.eaten.length >= 7],
    ["light", "Light lunch", "Eat 3 dishes or fewer and buy one costing 5 or more", 4, t => t.eaten.length <= 3 && t.bigBuy],
    ["startpack", "Nibbles", "Eat 2 Starters", 3, t => t.eaten.filter(d => d.co === "st").length >= 2],
    ["mainevent", "Main event", "Eat 2 Mains", 3, t => t.eaten.filter(d => d.co === "mn").length >= 2],
    ["kitchen", "Busy kitchen", "Eat 2 Kitchen dishes", 3, t => t.eaten.filter(d => d.co === "kt").length >= 2],
    ["shop", "Weekly shop", "Buy 2 dishes", 3, t => t.bought >= 2]
  ].map(([k, n, d, v, ok]) => ({ k, n, d, v, ok }));

  /* ---------- chefs (optional module): hooks read in core.js ---------- */
  const CHEFS = {
    nana: { n: "Nana Plum", d: "Your Desserts earn 2 compliments instead of 1." },
    vendor: { n: "The Street Vendor", d: "The first time each turn you eat a guest dish, +1 coin." },
    picky: { n: "The Picky Eater", d: "Once a turn, bin a rival's Bread Roll from your hand and draw a new dish." },
    host: { n: "The Host", d: "Passing a dish to the left gives you +1 flavour." },
    baker: { n: "The Baker", d: "Your own Bread Rolls give +2 coins." }
  };

  PL.COURSE = COURSE; PL.D = D; PL.REQS = R; PL.CHEFS = CHEFS;
  PL.PANTRY_KEYS = Object.keys(D).filter(k => D[k].cp > 0);
  PL.BASICS = ["bread", "tea"];
  PL.STARTERS = ["bread", "bread", "bread", "tea", "family"];
})(typeof window !== "undefined" ? window : globalThis);
