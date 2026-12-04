/* Night Market: an original asymmetric game for 2 or 3 players in the Back Room.
   The Lantern Guild builds and lights up the streets; the Alley Cats smuggle in the dark;
   with a third player, the Mycelium spreads spores under the planks and takes over warriors.
   The host keeps the full state and applies actions; each player only receives view(state, seat). */
(function (root) {
  "use strict";
  const WIN = 30, HAND = 5;
  const SUITS = ["L", "C", "M"];                 /* lantern, coin, moon; "N" (neon) is wild on cards */

  /* ---------- the map: 12 corners of the market, joined by alleys ---------- */
  const CL = [
    { x: -4, z: -2.4, s: "C", slots: 2 }, { x: -1.5, z: -2.7, s: "M", slots: 1 }, { x: 1.4, z: -2.5, s: "L", slots: 2 }, { x: 4, z: -2.3, s: "C", slots: 2 },
    { x: -3.2, z: -.2, s: "L", slots: 2 }, { x: -.9, z: -.6, s: "C", slots: 3 }, { x: 1.1, z: .1, s: "M", slots: 3 }, { x: 3.4, z: -.1, s: "L", slots: 2 },
    { x: -4, z: 2.3, s: "M", slots: 1 }, { x: -1.4, z: 2.2, s: "L", slots: 2 }, { x: 1.3, z: 2.6, s: "C", slots: 2 }, { x: 4, z: 2.4, s: "M", slots: 2 }
  ];
  const PATHS = [[0, 1], [1, 2], [2, 3], [0, 4], [1, 5], [2, 6], [3, 7], [4, 5], [5, 6], [6, 7], [4, 8], [5, 9], [6, 10], [7, 11], [8, 9], [9, 10], [10, 11], [2, 7], [4, 9]];
  const ADJ = CL.map((_, i) => PATHS.filter(p => p.includes(i)).map(p => p[0] === i ? p[1] : p[0]));
  const HALL = 0, DEN = 11, ROOT = 8;              /* the Mycelium starts in the south-west corner */
  const FACS = ["guild", "cats", "myco"];
  const OWN = { hall: "guild", stall: "guild", workshop: "guild", post: "guild", hideout: "cats", mushroom: "myco" };
  const WKEY = { guild: "g", cats: "c", myco: "m" };

  /* ---------- the deck ---------- */
  const ITEMS = {
    L: [["Paper Lantern", ["L"], 1], ["Firefly Jar", ["L"], 1], ["Festival Mask", ["L", "C"], 2], ["Red Kite", ["L", "M"], 2], ["Dragon Puppet", ["L", "L"], 2], ["Lion Drum", ["L", "L", "C"], 3], ["Lantern Arch", ["L", "L", "M"], 3], ["Fire Dancer's Fan", ["L", "C", "M"], 3]],
    C: [["Lucky Coin", ["C"], 1], ["Brass Key", ["C"], 1], ["Noodle Cart", ["C", "L"], 2], ["Abacus", ["C", "M"], 2], ["Money Frog", ["C", "C"], 2], ["Jade Comb", ["C", "C", "L"], 3], ["Gold Scale", ["C", "C", "M"], 3], ["Merchant's Seal", ["C", "L", "M"], 3]],
    M: [["Moon Cake", ["M"], 1], ["Fish Bone Charm", ["M"], 1], ["Night Owl Bell", ["M", "L"], 2], ["Silk Slippers", ["M", "C"], 2], ["Cat Statue", ["M", "M"], 2], ["Star Chart", ["M", "M", "L"], 3], ["Moonlit Teapot", ["M", "M", "C"], 3], ["Shadow Puppets", ["M", "L", "C"], 3]]
  };
  const EFFECTS = {
    ledger: { n: "Night Ledger", d: "Draw one extra card at the end of each of your turns." },
    fire: { n: "Firecrackers", d: "When you attack, deal one extra hit." },
    ropes: { n: "Rooftop Ropes", d: "Your moves ignore who rules a clearing." }
  };
  function makeDeck() {
    const d = [];
    for (const s of SUITS) {
      ITEMS[s].forEach(([n, cost, p]) => d.push({ s, t: "item", n, cost, p }));
      d.push({ s, t: "ambush", n: "Ambush" });
      d.push({ s, t: "effect", e: "ledger", n: EFFECTS.ledger.n, cost: [s, s] });
      d.push({ s, t: "effect", e: "fire", n: EFFECTS.fire.n, cost: [s, "N"] });
      d.push({ s, t: "effect", e: "ropes", n: EFFECTS.ropes.n, cost: [s] });
    }
    d.push({ s: "N", t: "ambush", n: "Ambush" });
    d.push({ s: "N", t: "item", n: "Neon Sign", cost: ["N", "N"], p: 2 });
    d.push({ s: "N", t: "item", n: "Night Market Map", cost: ["N", "N", "N"], p: 3 });
    d.push({ s: "N", t: "item", n: "Glow Paint", cost: ["N"], p: 1 });
    return d.map((c, i) => Object.assign(c, { id: i }));
  }

  const BCOST = [1, 2, 2, 3, 4], BPTS = [0, 1, 2, 2, 3];             /* guild buildings: nth of a type */
  const CPTS = [1, 1, 2, 2, 3, 3, 4, 4];                              /* nth real contraband placed */
  const MPTS = [1, 1, 1, 2, 2, 3];                                    /* nth mushroom bloomed */
  const SPORECAP = 3, BLOOM = 2, QUIET = 3;                                       /* spores a clearing holds; spores a mushroom needs */

  /* ---------- random ---------- */
  function cryptoRand() { const a = new Uint32Array(1); (root.crypto || globalThis.crypto).getRandomValues(a); return a[0] / 4294967296 }
  function shuffle(a, rnd) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1));[a[i], a[j]] = [a[j], a[i]] } return a }

  /* ---------- a new game ---------- */
  /* players: [{name, color}] in seat order.
     opts.order: the faction each seat plays (["guild","cats"] or a mix of all three);
     older callers pass opts.guildSeat for two players. */
  function newGame(players, opts, rand) {
    rand = rand || cryptoRand;
    opts = opts || {};
    let order = Array.isArray(opts.order) ? opts.order.slice(0, players.length) : null;
    const want = players.length >= 3 ? FACS : ["guild", "cats"];
    if (!order || order.length !== players.length || !want.every(f => order.includes(f))) order = players.length >= 3 ? FACS.slice() : (opts.guildSeat === 1 ? ["cats", "guild"] : ["guild", "cats"]);
    const facs = FACS.filter(f => order.includes(f));
    const seatOf = {}; order.forEach((f, i) => { seatOf[f] = i });
    const s = {
      v: 2, facs, players: players.map((p, i) => ({ name: p.name, color: p.color, fac: order[i] })),
      seatOf, score: {}, hands: {},
      cl: CL.map(() => ({ g: 0, c: 0, m: 0, sp: 0, b: [], cb: null })),   /* g/c/m warriors (m: thralls); sp: spores; b: buildings {t}; cb: contraband {real} */
      guild: { coins: 2, supply: 20, built: { stall: 0, workshop: 0, post: 0 }, fx: [], recruited: false, overtime: false, march: 0 },
      cats: { supply: 10, real: 8, decoy: 4, placed: 0, hideouts: 0, fx: [] },
      myco: { supply: 8, spores: 20, mushrooms: 0, fx: [], grow: 0 },
      deck: shuffle(makeDeck(), rand), discard: [],
      turn: facs[0], phase: "main", acts: 0, used: [], turnNo: 1,
      battle: null, winner: null, log: []
    };
    for (const f of facs) { s.score[f] = 0; s.hands[f] = [] }
    const three = facs.includes("myco");
    /* the Guild: the hall in the north-west corner, porters everywhere except near the other factions' homes */
    s.cl[HALL].b.push({ t: "hall" });
    const keepOut = new Set([DEN, ...ADJ[DEN], ...(three ? [ROOT, ...ADJ[ROOT]] : [])]);
    s.cl.forEach((c, i) => { if (keepOut.has(i)) return; const n = i === HALL ? 2 : 1; c.g = n; s.guild.supply -= n });
    /* the Cats: a hideout in the south-east corner with three cats, and two crates of real contraband */
    s.cl[DEN].b.push({ t: "hideout" }); s.cl[DEN].c = 3; s.cats.supply -= 3; s.cats.hideouts = 1;
    for (const i of [DEN, 7]) { s.cl[i].cb = { real: true }; s.cats.real-- }
    /* the Mycelium: one mushroom in the south-west corner and a few spores around it */
    if (three) {
      s.guild.coins += 2;   /* the Guild starts squeezed between two rivals: a little more money to build with */
      s.cl[ROOT].b.push({ t: "mushroom" }); s.myco.mushrooms = 1;
      for (const [i, n] of [[ROOT, 2], [9, 1], [4, 1]]) { s.cl[i].sp += n; s.myco.spores -= n }
    }
    for (let k = 0; k < 3; k++) for (const f of facs) draw(s, f);
    startTurn(s);
    return s;
  }

  /* ---------- helpers ---------- */
  function draw(s, f) {
    if (!s.deck.length) { if (!s.discard.length) return; s.deck = s.discard; s.discard = []; shuffle(s.deck, cryptoRand) }
    s.hands[f].push(s.deck.pop());
  }
  const war = (c, f) => c[WKEY[f]];
  const addWar = (c, f, n) => { c[WKEY[f]] += n };
  const pieces = (s, i, f) => { const c = s.cl[i]; return war(c, f) + c.b.filter(b => OWN[b.t] === f).length };
  /* who rules a clearing: the faction with the most pieces (warriors + buildings), if nobody ties for the most */
  function ruler(s, i) {
    let best = null, n = 0, tie = false;
    for (const f of s.facs || ["guild", "cats"]) { const k = pieces(s, i, f); if (k > n) { best = f; n = k; tie = false } else if (k === n && k > 0) tie = true }
    return tie ? null : best;
  }
  const enemies = (s, f) => s.facs.filter(x => x !== f);
  /* how far (in alleys) every clearing is from a set of clearings */
  function dist(from) { const d = CL.map(() => 99), q = []; for (const i of from) { d[i] = 0; q.push(i) } while (q.length) { const i = q.shift(); for (const j of ADJ[i]) if (d[j] > d[i] + 1) { d[j] = d[i] + 1; q.push(j) } } return d }
  const sporeRoots = s => s.cl.map((c, i) => c.sp || c.b.some(b => b.t === "mushroom") ? i : -1).filter(i => i >= 0);
  /* quiet clearings: spores, dark, and no enemy warriors. The Mycelium scores 1 for every QUIET of them at the end of its turn */
  const quiet = s => s.cl.filter((c, i) => c.sp && !c.g && !c.c && !lit(s, i)).length;
  const freeSlots = (s, i) => CL[i].slots - s.cl[i].b.length;
  function lit(s, i) { const light = j => s.cl[j].b.some(b => b.t === "post" || b.t === "hall"); return light(i) || ADJ[i].some(light) }
  /* clearings joined to the Guild Hall through clearings the Guild rules (its supply line) */
  function connected(s) {
    const seen = new Set();
    if (ruler(s, HALL) !== "guild") return seen;
    const q = [HALL]; seen.add(HALL);
    while (q.length) { const i = q.shift(); for (const j of ADJ[i]) if (!seen.has(j) && ruler(s, j) === "guild") { seen.add(j); q.push(j) } }
    return seen;
  }
  function income(s) { const con = connected(s); let n = 1; s.cl.forEach((c, i) => { if (con.has(i)) n += c.b.filter(b => b.t === "stall").length }); return n }
  function gain(s, f, n, why) { if (!n) return; s.score[f] += n; s.log.push(["pts", f, n, why]); if (s.score[f] >= WIN && !s.winner) { s.winner = f; s.phase = "over"; s.log.push(["win", f]) } }
  function pips(s, f) {
    /* crafting pips: one per workshop (guild) or hideout (cats) that hasn't crafted this turn */
    const out = [];
    const T = { guild: "workshop", cats: "hideout", myco: "mushroom" }[f];
    s.cl.forEach((c, i) => c.b.forEach((b, k) => { if (b.t === T && !s.used.includes(i + ":" + k)) out.push({ s: CL[i].s, key: i + ":" + k }) }));
    return out;
  }
  /* match a craft cost to available pips: exact suits first, then wild costs take anything */
  function assign(cost, avail) {
    const left = avail.slice(), take = [];
    for (const c of cost.filter(c => c !== "N")) { const k = left.findIndex(p => p.s === c); if (k < 0) return null; take.push(left.splice(k, 1)[0]) }
    for (const c of cost.filter(c => c === "N")) { if (!left.length) return null; take.push(left.shift()) }
    return take;
  }
  const hasFx = (s, f, e) => s[f].fx.includes(e);
  const cardFits = (card, suit) => card.s === suit || card.s === "N";

  function startTurn(s) {
    s.used = []; s.phase = "main";
    if (s.turn === "guild") {
      const g = s.guild, inc = income(s);
      g.coins += inc; s.log.push(["income", inc]);
      g.recruited = false; g.overtime = false; g.march = 0; s.acts = 3;
    } else if (s.turn === "cats") {
      s.acts = 1 + s.cats.hideouts;
      /* fencing: each hideout turns stolen goods into renown at the start of the cats' turn */
      if (s.cats.hideouts > 1) gain(s, "cats", s.cats.hideouts - 1, "fenced goods");
    } else {
      /* the Mycelium: two actions, and growth (free spores) from every mushroom */
      s.acts = 2; s.myco.grow = 1 + s.myco.mushrooms;
    }
  }
  function endTurn(s) {
    const f = s.turn;
    if (f === "myco") { const q = quiet(s); if (q >= QUIET) gain(s, "myco", Math.floor(q / QUIET), `${q} quiet clearings`) }
    if (s.phase === "over") return;
    const n = f === "cats" ? 1 + Math.min(2, s.cats.hideouts) : f === "myco" ? 1 + (s.myco.mushrooms >= 3 ? 1 : 0) : 1;
    for (let k = 0; k < n + (hasFx(s, f, "ledger") ? 1 : 0); k++) draw(s, f);
    s.log.push(["end", f]);
    if (s.hands[f].length > HAND) { s.phase = "discard"; return }
    passTurn(s);
  }
  function passTurn(s) { const k = s.facs.indexOf(s.turn); s.turn = s.facs[(k + 1) % s.facs.length]; if (s.turn === s.facs[0]) s.turnNo++; startTurn(s) }

  /* ---------- battle ---------- */
  function removeHits(s, i, f, hits, by) {
    const c = s.cl[i];
    let lost = 0;
    while (hits > 0) {
      if (war(c, f)) { addWar(c, f, -1); s[f].supply++; lost++ }
      else {
        const order = { guild: ["stall", "workshop", "post"], cats: ["hideout"], myco: ["mushroom"] }[f];
        const k = order.map(t => c.b.findIndex(b => b.t === t)).find(k => k >= 0);
        if (k == null || k < 0) break;
        const b = c.b.splice(k, 1)[0];
        s.log.push(["destroy", by, b.t, i]); gain(s, by, 1, "destroyed a " + b.t);
        if (b.t === "mushroom") { s.myco.mushrooms--; s.myco.spores += c.sp; c.sp = 0 }   /* the spores die with it */
        if (b.t === "hideout") { s.cats.hideouts--; const h = s.hands.cats; const drop = Math.floor(h.length / 2); for (let k2 = 0; k2 < drop; k2++) s.discard.push(h.splice(Math.floor(cryptoRand() * h.length), 1)[0]); if (drop) s.log.push(["scatter", drop]) }
      }
      hits--;
    }
    return lost;
  }
  function resolveBattle(s, rand) {
    const B = s.battle, i = B.c, att = B.att, def = B.def, c = s.cl[i];
    if (war(c, att) > 0) {
      const d = [Math.floor(rand() * 4), Math.floor(rand() * 4)];
      let ah = Math.min(Math.max(...d), war(c, att)), dh = Math.min(Math.min(...d), war(c, def));
      if (!war(c, def)) ah += 1;                                   /* nobody there to fight back */
      if (hasFx(s, att, "fire")) ah += 1;
      s.log.push(["dice", att, i, d[0], d[1], ah, dh]);
      removeHits(s, i, def, ah, att);
      removeHits(s, i, att, dh, def);
    }
    s.battle = null; s.phase = "main";
  }

  /* ---------- actions ---------- */
  const isInt = (x, lo, hi) => Number.isInteger(x) && x >= lo && x <= hi;
  function apply(s, seat, a, rand) {
    rand = rand || cryptoRand;
    if (!a || typeof a.k !== "string") return "Unknown action.";
    if (s.phase === "over") return "The game is over.";
    const f = s.players[seat] && s.players[seat].fac;
    if (!f) return "You're not playing.";
    const me = s[f], hand = s.hands[f];

    /* the defender answers a battle with an ambush, or not */
    if (s.phase === "ambush") {
      if (f !== s.battle.def) return "Waiting for the defender.";
      if (a.k === "ambush") {
        const k = hand.findIndex(c => c.id === a.card);
        if (k < 0 || hand[k].t !== "ambush" || !cardFits(hand[k], CL[s.battle.c].s)) return "That ambush doesn't fit this clearing.";
        s.discard.push(hand.splice(k, 1)[0]); s.log.push(["ambush", f, s.battle.c]);
        removeHits(s, s.battle.c, s.battle.att, 2, f);
      } else if (a.k !== "noambush") return "Play an ambush or let it go.";
      resolveBattle(s, rand); return "";
    }
    if (f !== s.turn) return "It's not your turn.";
    if (s.phase === "discard") {
      if (a.k !== "discard" || !Array.isArray(a.cards)) return `Discard down to ${HAND} cards.`;
      const need = hand.length - HAND, ids = [...new Set(a.cards)];
      if (ids.length !== need || !ids.every(id => hand.some(c => c.id === id))) return `Pick exactly ${need} cards.`;
      for (const id of ids) s.discard.push(hand.splice(hand.findIndex(c => c.id === id), 1)[0]);
      passTurn(s); return "";
    }
    if (s.phase !== "main") return "Not now.";
    const spend = () => { s.acts--; if (f === "guild" && a.k !== "move") s.guild.march = 0 };
    const inRange = c => isInt(c, 0, 11);
    const needAct = () => s.acts > 0 || (f === "guild" && a.k === "move" && s.guild.march > 0);

    switch (a.k) {
      case "move": {
        if (!isInt(a.from, 0, 11) || !isInt(a.to, 0, 11) || !ADJ[a.from].includes(a.to)) return "Pick two clearings joined by an alley.";
        const have = war(s.cl[a.from], f);
        if (!isInt(a.n, 1, have)) return "You don't have that many there.";
        if (!hasFx(s, f, "ropes") && ruler(s, a.from) !== f && ruler(s, a.to) !== f) return "You have to rule where you leave or where you go.";
        if (!needAct()) return "No actions left.";
        if (f === "guild") { if (s.guild.march > 0) s.guild.march--; else { s.acts--; s.guild.march = 1 } } else s.acts--;
        addWar(s.cl[a.from], f, -a.n); addWar(s.cl[a.to], f, a.n);
        s.log.push(["move", f, a.n, a.from, a.to]); return "";
      }
      case "battle": {
        if (!isInt(a.c, 0, 11)) return "Pick a clearing.";
        const c = s.cl[a.c];
        if (!war(c, f)) return "You need warriors there.";
        const foes = enemies(s, f).filter(x => pieces(s, a.c, x));
        if (!foes.length) return "There's nobody to fight there.";
        const def = foes.includes(a.vs) ? a.vs : foes.length === 1 ? foes[0] : null;
        if (!def) return "Pick who to attack.";
        if (!needAct()) return "No actions left.";
        spend();
        s.battle = { c: a.c, att: f, def }; s.log.push(["battle", f, a.c, def]);
        if (s.hands[def].some(card => card.t === "ambush" && cardFits(card, CL[a.c].s))) s.phase = "ambush";
        else resolveBattle(s, rand);
        return "";
      }
      case "craft": {
        const k = hand.findIndex(c => c.id === a.card);
        if (k < 0) return "That card isn't in your hand.";
        const card = hand[k];
        if (card.t === "ambush") return "Ambushes are played in battle.";
        if (card.t === "effect" && hasFx(s, f, card.e)) return "You already have that.";
        const take = assign(card.cost, pips(s, f));
        if (!take) return `Not enough free ${{ guild: "workshops", cats: "hideouts", myco: "mushrooms" }[f]} of those suits.`;
        for (const p of take) s.used.push(p.key);
        hand.splice(k, 1);
        if (card.t === "effect") { me.fx.push(card.e); s.log.push(["craft", f, card.n]) }
        else { s.discard.push(card); s.log.push(["craft", f, card.n]); gain(s, f, card.p, card.n) }
        return "";
      }
      case "end": s.battle = null; endTurn(s); return "";
      case "stamp": {
        /* Guild and Cats: trample spores where you have warriors (Firecrackers burn them all) */
        if (f === "myco") return "Spores are yours.";
        if (!inRange(a.c)) return "Pick a clearing.";
        const c = s.cl[a.c];
        if (!war(c, f)) return "You need warriors there.";
        if (!c.sp) return "There are no spores there.";
        if (!needAct()) return "No actions left.";
        spend();
        const n = hasFx(s, f, "fire") ? c.sp : 1; c.sp -= n; s.myco.spores += n;
        s.log.push(["stamp", f, a.c, n]); return "";
      }
    }

    if (f === "guild") switch (a.k) {
      case "build": {
        if (!isInt(a.c, 0, 11) || !["stall", "workshop", "post"].includes(a.t)) return "Pick a clearing and a building.";
        const n = s.guild.built[a.t];
        if (n >= 5) return "You've built all of those.";
        if (ruler(s, a.c) !== "guild" || !connected(s).has(a.c)) return "Build where you rule, linked to the Guild Hall.";
        if (freeSlots(s, a.c) < 1) return "No room left there.";
        if (s.guild.coins < BCOST[n]) return `That costs ${BCOST[n]} coins.`;
        if (!needAct()) return "No actions left.";
        spend(); s.guild.coins -= BCOST[n]; s.guild.built[a.t]++; s.cl[a.c].b.push({ t: a.t });
        s.log.push(["build", a.t, a.c]); gain(s, "guild", BPTS[n], "built a " + a.t); return "";
      }
      case "recruit": {
        if (s.guild.recruited) return "You've already recruited this turn.";
        const at = s.cl.map((c, i) => c.b.some(b => b.t === "post" || b.t === "hall") ? i : -1).filter(i => i >= 0);
        if (!s.guild.supply) return "No porters left.";
        if (!needAct()) return "No actions left.";
        spend(); s.guild.recruited = true;
        let n = 0; for (const i of at) if (s.guild.supply) { s.cl[i].g++; s.guild.supply--; n++ }
        s.log.push(["recruit", "guild", n]); return "";
      }
      case "raid": {
        if (!isInt(a.c, 0, 11)) return "Pick a clearing.";
        const c = s.cl[a.c];
        if (!c.cb) return "There's no contraband there.";
        if (!c.g) return "You need porters there.";
        if (!lit(s, a.c)) return "You can only raid lit clearings.";
        if (!needAct()) return "No actions left.";
        spend();
        const real = c.cb.real; c.cb = null;
        if (real) { s.log.push(["raid", a.c, true]); gain(s, "guild", 1, "raided contraband") }
        else { const lost = Math.min(2, c.g); c.g -= lost; s.guild.supply += lost; s.log.push(["raid", a.c, false, lost]) }
        return "";
      }
      case "overtime": {
        if (s.guild.overtime) return "Only once per turn.";
        if (s.guild.coins < 2) return "Overtime costs 2 coins.";
        s.guild.coins -= 2; s.guild.overtime = true; s.acts++; s.log.push(["overtime"]); return "";
      }
    }

    if (f === "cats") switch (a.k) {
      case "spread": {
        if (!isInt(a.c, 0, 11) || typeof a.real !== "boolean") return "Pick a clearing.";
        const c = s.cl[a.c];
        if (c.cb) return "There's already contraband there.";
        if (lit(s, a.c)) return "Too bright: you can't smuggle into a lit clearing.";
        if (!(c.c || ADJ[a.c].some(j => s.cl[j].cb || s.cl[j].b.some(b => b.t === "hideout")) || c.b.some(b => b.t === "hideout"))) return "Spread next to your contraband or hideouts, or where your cats are.";
        if (a.real ? !s.cats.real : !s.cats.decoy) return "None of those left.";
        const k = hand.findIndex(x => x.id === a.card);
        if (k < 0 || !cardFits(hand[k], CL[a.c].s)) return "Pay with a card of that clearing's suit.";
        s.discard.push(hand.splice(k, 1)[0]);
        c.cb = { real: a.real };
        if (a.real) { s.cats.real--; const p = CPTS[s.cats.placed++] || 4; s.log.push(["spread", a.c]); gain(s, "cats", p, "smuggled contraband") }
        else { s.cats.decoy--; s.log.push(["spread", a.c]) }
        return "";
      }
      case "hideout": {
        if (!isInt(a.c, 0, 11) || !Array.isArray(a.cards) || a.cards.length !== 2 || a.cards[0] === a.cards[1]) return "Pick a clearing and two cards.";
        const c = s.cl[a.c], suit = CL[a.c].s;
        if (!c.cb || !c.cb.real) return "A hideout needs real contraband there.";
        if (lit(s, a.c)) return "Too bright for a hideout.";
        if (freeSlots(s, a.c) < 1) return "No room left there.";
        if (s.cats.hideouts >= 3) return "You have all three hideouts.";
        if (s.cl.some((x, i) => x.b.some(b => b.t === "hideout") && CL[i].s === suit)) return "You already have a hideout of that suit.";
        const ks = a.cards.map(id => hand.findIndex(x => x.id === id));
        if (ks.some(k => k < 0 || !cardFits(hand[k], suit))) return "Pay with two cards of that clearing's suit.";
        for (const id of a.cards) s.discard.push(hand.splice(hand.findIndex(x => x.id === id), 1)[0]);
        c.b.push({ t: "hideout" }); s.cats.hideouts++;
        const n = Math.min(2, s.cats.supply); c.c += n; s.cats.supply -= n;
        s.log.push(["hideout", a.c]); gain(s, "cats", 1, "opened a hideout"); return "";
      }
      case "heist": {
        if (!isInt(a.c, 0, 11) || !["stall", "workshop", "post"].includes(a.t)) return "Pick a clearing and a building.";
        const c = s.cl[a.c];
        if (!c.c) return "You need cats there.";
        if (!c.cb) return "A heist needs your contraband there.";
        const k = c.b.findIndex(b => b.t === a.t);
        if (k < 0) return "There's no such building there.";
        if (!needAct()) return "No actions left.";
        spend(); c.b.splice(k, 1); c.cb = null;
        const stolen = Math.min(2, s.guild.coins); s.guild.coins -= stolen;
        s.log.push(["heist", a.c, a.t, stolen]); gain(s, "cats", 1 + (stolen ? 1 : 0), "pulled a heist"); return "";
      }
      case "recruit": {
        if (!isInt(a.c, 0, 11) || !s.cl[a.c].b.some(b => b.t === "hideout")) return "Recruit at one of your hideouts.";
        if (!s.cats.supply) return "No cats left.";
        if (!needAct()) return "No actions left.";
        spend(); s.cl[a.c].c++; s.cats.supply--; s.log.push(["recruit", "cats", 1, a.c]); return "";
      }
    }
    if (f === "myco") switch (a.k) {
      case "spore": {
        /* growth: a free spore next to your spores or mushrooms */
        if (!inRange(a.c)) return "Pick a clearing.";
        const c = s.cl[a.c], roots = sporeRoots(s);
        if (s.myco.grow < 1) return "No growth left this turn.";
        if (!s.myco.spores) return "No spores left.";
        if (c.sp >= SPORECAP) return `A clearing holds at most ${SPORECAP} spores.`;
        if (!roots.includes(a.c) && !ADJ[a.c].some(j => roots.includes(j))) return "Spores grow next to your spores or mushrooms.";
        s.myco.grow--; s.myco.spores--; c.sp++; s.log.push(["spore", a.c]); return "";
      }
      case "jump": {
        /* pay a card of the clearing's suit to drift a spore up to two alleys away */
        if (!inRange(a.c)) return "Pick a clearing.";
        const c = s.cl[a.c], d = dist(sporeRoots(s));
        if (!s.myco.spores) return "No spores left.";
        if (c.sp >= SPORECAP) return `A clearing holds at most ${SPORECAP} spores.`;
        if (d[a.c] > 2) return "Spores drift at most two alleys from your spores or mushrooms.";
        const k = hand.findIndex(x => x.id === a.card);
        if (k < 0 || !cardFits(hand[k], CL[a.c].s)) return "Pay with a card of that clearing's suit.";
        s.discard.push(hand.splice(k, 1)[0]);
        s.myco.spores--; c.sp++; s.log.push(["jump", a.c]); return "";
      }
      case "bloom": {
        if (!inRange(a.c)) return "Pick a clearing.";
        const c = s.cl[a.c];
        if (c.sp < BLOOM) return `A mushroom needs ${BLOOM} spores there.`;
        if (lit(s, a.c)) return "Too bright: mushrooms only bloom in the dark.";
        if (freeSlots(s, a.c) < 1) return "No room left there.";
        if (s.myco.mushrooms >= MPTS.length) return "All your mushrooms are out.";
        if (!needAct()) return "No actions left.";
        spend();
        const n = s.cl.reduce((t, x) => t + x.b.filter(b => b.t === "mushroom").length, 0);
        c.sp -= 1; s.myco.spores += 1; c.b.push({ t: "mushroom" }); s.myco.mushrooms++;
        s.log.push(["bloom", a.c]); gain(s, "myco", MPTS[Math.min(n, MPTS.length - 1)], "a mushroom bloomed"); return "";
      }
      case "infect": {
        /* at a mushroom, turn one enemy warrior into a thrall, once per clearing per turn */
        if (!inRange(a.c)) return "Pick a clearing.";
        const c = s.cl[a.c];
        if (!c.b.some(b => b.t === "mushroom")) return "You can only infect at a mushroom.";
        const foes = enemies(s, f).filter(x => war(c, x));
        if (!foes.length) return "There's nobody to infect there.";
        const vs = foes.includes(a.vs) ? a.vs : foes.length === 1 ? foes[0] : null;
        if (!vs) return "Pick whose warrior to infect.";
        if (s.used.includes("inf:" + a.c)) return "That mushroom has already infected someone this turn.";
        if (!s.myco.supply) return "No thralls left.";
        if (!needAct()) return "No actions left.";
        spend(); s.used.push("inf:" + a.c);
        addWar(c, vs, -1); s[vs].supply++; c.m++; s.myco.supply--;
        s.log.push(["infect", a.c, vs]); return "";
      }
    }
    return "Unknown action.";
  }

  /* ---------- what one player may see ---------- */
  function view(s, seat) {
    const f = s.players[seat].fac, open = s.phase === "over";
    return {
      v: s.v, you: seat, fac: f, facs: s.facs, players: s.players, seatOf: s.seatOf, score: s.score,
      cl: s.cl.map(c => ({ g: c.g, c: c.c, m: c.m, sp: c.sp, b: c.b, cb: c.cb ? (f === "cats" || open ? { real: c.cb.real } : {}) : null })),
      lit: s.cl.map((_, i) => lit(s, i)), rule: s.cl.map((_, i) => ruler(s, i)), linked: [...connected(s)],
      guild: Object.assign({}, s.guild), cats: f === "cats" || open ? Object.assign({}, s.cats) : { supply: s.cats.supply, hideouts: s.cats.hideouts, placed: s.cats.placed, fx: s.cats.fx, left: s.cats.real + s.cats.decoy },
      myco: Object.assign({}, s.myco), quiet: quiet(s),
      hand: s.hands[f], handCount: Object.fromEntries(s.facs.map(x => [x, s.hands[x].length])),
      deck: s.deck.length, discardTop: s.discard[s.discard.length - 1] || null,
      turn: s.turn, phase: s.phase, acts: s.acts, used: s.used, pips: pips(s, f).length, battle: s.battle, winner: s.winner, turnNo: s.turnNo,
      income: income(s)
    };
  }
  function viewLog(line, seat, s) {
    const f = s.players[seat].fac;
    if (line[0] === "spread" && f !== "cats") return ["spread", line[1]];
    return line;
  }

  root.NMRules = { CL, PATHS, ADJ, HALL, DEN, ROOT, FACS, OWN, SUITS, EFFECTS, BCOST, BPTS, CPTS, MPTS, SPORECAP, BLOOM, QUIET, WIN, HAND, newGame, dist, apply, view, viewLog, ruler, lit, connected, pips, assign, cardFits };
})(typeof window !== "undefined" ? window : globalThis);
