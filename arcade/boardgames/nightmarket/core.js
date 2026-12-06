/* Night Market: the shared core of an original asymmetric game for 2 to 4 players in the Back Room.
   The core owns everything every faction shares: the map, the deck, warriors, buildings, ruling, moving,
   battles and ambushes, crafting, light, turns, and what each player may see.
   Building flags a faction can set: light (lights its clearing and neighbours), pip (a crafting pip),
   tough (can't be wrecked), loot (holds goods: heists can target it).
   Each faction lives in its own file (factions/*.js) and plugs in through NM.register(def):
     def.rules  setup, actions, turn hooks, scoring, hidden information (pure: also runs in Node for the bots)
     def.ui     buttons, highlights, prompts, faction panel and log lines for the player screen
     def.art    3D models, label icons, hover texts, legend and overview rows for the board
     def.card   the faction card in the lobby
   The host keeps the full state and applies actions; each player only receives view(state, seat). */
(function (root) {
  "use strict";
  const NM = root.NM = root.NM || {};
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
  /* home corners, spread as far apart as possible for 2, 3 and 4 factions */
  const CORNERS = [0, 11, 8, 3];

  /* ---------- the deck ---------- */
  const ITEMS = {
    L: [["Paper Lantern", ["L"], 1], ["Firefly Jar", ["L"], 1], ["Festival Mask", ["L", "C"], 2], ["Red Kite", ["L", "M"], 2], ["Dragon Puppet", ["L", "L"], 2], ["Lion Drum", ["L", "L", "C"], 3], ["Lantern Arch", ["L", "L", "M"], 3], ["Fire Dancer's Fan", ["L", "C", "M"], 3]],
    C: [["Lucky Coin", ["C"], 1], ["Brass Key", ["C"], 1], ["Noodle Cart", ["C", "L"], 2], ["Abacus", ["C", "M"], 2], ["Money Frog", ["C", "C"], 2], ["Jade Comb", ["C", "C", "L"], 3], ["Gold Scale", ["C", "C", "M"], 3], ["Merchant's Seal", ["C", "L", "M"], 3]],
    M: [["Moon Cake", ["M"], 1], ["Fish Bone Charm", ["M"], 1], ["Night Owl Bell", ["M", "L"], 2], ["Silk Slippers", ["M", "C"], 2], ["Cat Statue", ["M", "M"], 2], ["Star Chart", ["M", "M", "L"], 3], ["Moonlit Teapot", ["M", "M", "C"], 3], ["Shadow Puppets", ["M", "L", "C"], 3]]
  };
  const EFFECTS = {
    ledger: { n: "Night Ledger", d: "Draw one extra card at the end of each of your turns." },
    fire: { n: "Firecrackers", d: "When you attack, deal one extra hit. Stamping burns every pest token there." },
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
  const DECK = 40;

  /* ---------- the faction registry ---------- */
  const F = {}, ROSTER = [];                       /* ROSTER: every faction, in turn order */
  function register(def) {
    if (!def || !def.id || F[def.id]) return;
    def.rules = def.rules || {}; def.ui = def.ui || {}; def.art = def.art || {}; def.card = def.card || {};
    def.min = def.min || 2;                       /* fewest players a game needs for this faction to join */
    def.order = def.order == null ? 99 : def.order;   /* turn order: lower goes first */
    F[def.id] = def; ROSTER.push(def.id); ROSTER.sort((a, b) => F[a].order - F[b].order);
  }
  const R = id => F[id].rules;
  const bdef = (b) => (F[b.f] && F[b.f].rules.buildings && F[b.f].rules.buildings[b.t]) || {};

  /* ---------- random ---------- */
  function cryptoRand() { const a = new Uint32Array(1); (root.crypto || globalThis.crypto).getRandomValues(a); return a[0] / 4294967296 }
  function shuffle(a, rnd) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1));[a[i], a[j]] = [a[j], a[i]] } return a }

  /* ---------- line-ups ---------- */
  /* is this set of factions a legal line-up for this many players? returns "" or the reason */
  function checkLineup(order, n) {
    if (!Array.isArray(order) || order.length !== n) return "Every seat needs a faction.";
    if (n < 2 || n > 4) return "Night Market is for 2 to 4 players.";
    if (new Set(order).size !== n) return "Each faction can only be played once.";
    for (const f of order) { if (!F[f]) return "Unknown faction."; if (F[f].min > n) return `${F[f].name} needs at least ${F[f].min} players.` }
    return "";
  }
  /* a default line-up: the first factions of the roster that fit */
  function defaultLineup(n) { return ROSTER.filter(f => F[f].min <= n).slice(0, n) }

  /* ---------- a new game ---------- */
  /* players: [{name, color}] in seat order; opts.order: the faction each seat plays */
  function newGame(players, opts, rand) {
    rand = rand || cryptoRand;
    opts = opts || {};
    const n = players.length;
    let order = Array.isArray(opts.order) ? opts.order.slice(0, n) : null;
    if (checkLineup(order, n)) order = opts.guildSeat === 1 && n === 2 ? ["cats", "guild"] : defaultLineup(n);
    const facs = ROSTER.filter(f => order.includes(f));
    const seatOf = {}; order.forEach((f, i) => { seatOf[f] = i });
    const s = {
      v: 3, facs, players: players.map((p, i) => ({ name: p.name, color: p.color, fac: order[i] })),
      seatOf, score: {}, hands: {}, fs: {}, homes: {},
      cl: CL.map(() => ({ w: {}, b: [], tk: {} })),   /* w: warriors per faction; b: buildings {t, f}; tk: tokens per faction */
      deck: shuffle(makeDeck(), rand), discard: [],
      turn: facs[0], phase: "main", acts: 0, used: [], turnNo: 1,
      battle: null, winner: null, log: []
    };
    for (const f of facs) {
      s.score[f] = 0; s.hands[f] = [];
      s.fs[f] = Object.assign({ supply: R(f).warriors || 0, fx: [] }, R(f).state ? R(f).state(s) : {});
      for (const c of s.cl) c.w[f] = 0;
    }
    for (let k = 0; k < 3; k++) for (const f of facs) draw(s, f);
    if (opts.starts === "pick") {
      /* like Root: each faction chooses where it starts, one after another, in setup order, by its own rules */
      s.setupOrder = facs.slice().sort((a, b) => (R(a).setupOrder || 50) - (R(b).setupOrder || 50));
      s.phase = "setup"; s.turn = s.setupOrder[0];
      return s;
    }
    /* classic: corners spread out, each faction gets its favourite corner if it's free */
    const corners = CORNERS.slice(0, Math.max(2, facs.length)), free = new Set(corners);
    for (const f of facs) { const want = R(f).home; const h = free.has(want) ? want : [...free][0]; s.homes[f] = h; free.delete(h) }
    for (const f of facs) if (R(f).setup) R(f).setup(s, s.homes[f], K);
    startTurn(s);
    return s;
  }

  /* ---------- helpers (also handed to every faction as K) ---------- */
  function draw(s, f) {
    if (!s.deck.length) { if (!s.discard.length) return; s.deck = s.discard; s.discard = []; shuffle(s.deck, cryptoRand) }
    s.hands[f].push(s.deck.pop());
  }
  const war = (c, f) => c.w[f] || 0;
  function addWar(s, i, f, n) { s.cl[i].w[f] = war(s.cl[i], f) + n; s.fs[f].supply -= n }
  const owned = (c, f) => c.b.filter(b => b.f === f);
  const pieces = (s, i, f) => war(s.cl[i], f) + owned(s.cl[i], f).length;
  /* who rules a clearing: the faction with the most pieces (warriors + buildings), if nobody ties for the most */
  function ruler(s, i) {
    let best = null, n = 0, tie = false;
    for (const f of s.facs) { const k = pieces(s, i, f); if (k > n) { best = f; n = k; tie = false } else if (k === n && k > 0) tie = true }
    return tie ? null : best;
  }
  const enemies = (s, f) => s.facs.filter(x => x !== f);
  const enemyWarriors = (s, i, f) => enemies(s, f).reduce((t, x) => t + war(s.cl[i], x), 0);
  const freeSlots = (s, i) => CL[i].slots - s.cl[i].b.length;
  /* light comes from buildings marked light (lantern posts, the Guild Hall): their clearing and its neighbours */
  function lit(s, i) { const light = j => s.cl[j].b.some(b => bdef(b).light); return light(i) || ADJ[i].some(light) }
  function dist(from) { const d = CL.map(() => 99), q = []; for (const i of from) { d[i] = 0; q.push(i) } while (q.length) { const i = q.shift(); for (const j of ADJ[i]) if (d[j] > d[i] + 1) { d[j] = d[i] + 1; q.push(j) } } return d }
  /* clearings another faction calls home, and their neighbours: setup leaves them alone */
  function reserved(s, f) { const r = new Set(); for (const x of s.facs) if (x !== f && s.homes[x] != null) { const h = s.homes[x]; r.add(h); for (const j of ADJ[h]) r.add(j) } return r }
  /* where a faction may start (works on a state or a player's view): not another faction's home or next to one,
     narrowed by the faction's own rule (the Guild's corners...); if nothing fits, the rule gives way */
  function homeOptions(s, f) {
    const taken = new Set(Object.values(s.homes)), r = reserved(s, f), all = CL.map((_, i) => i);
    const base = all.filter(i => !taken.has(i) && !r.has(i)), want = R(f).homeOk ? base.filter(i => R(f).homeOk(i, K)) : base;
    return want.length ? want : base.length ? base : all.filter(i => !taken.has(i));
  }
  function gain(s, f, n, why) { if (!n) return; s.score[f] += n; s.log.push(["pts", f, n, why]); if (s.score[f] >= WIN && !s.winner) { s.winner = f; s.phase = "over"; s.log.push(["win", f]) } }
  function build(s, i, f, t) { s.cl[i].b.push({ t, f }) }
  /* crafting pips: one per building marked pip that hasn't crafted this turn */
  function pips(s, f) {
    const out = [];
    s.cl.forEach((c, i) => c.b.forEach((b, k) => { if (b.f === f && bdef(b).pip && !s.used.includes(i + ":" + k)) out.push({ s: CL[i].s, key: i + ":" + k }) }));
    return out;
  }
  function assign(cost, avail) {
    const left = avail.slice(), take = [];
    for (const c of cost.filter(c => c !== "N")) { const k = left.findIndex(p => p.s === c); if (k < 0) return null; take.push(left.splice(k, 1)[0]) }
    for (const c of cost.filter(c => c === "N")) { if (!left.length) return null; take.push(left.shift()) }
    return take;
  }
  const hasFx = (s, f, e) => s.fs[f].fx.includes(e);
  const cardFits = (card, suit) => card.s === suit || card.s === "N";
  const isInt = (x, lo, hi) => Number.isInteger(x) && x >= lo && x <= hi;
  const inRange = c => isInt(c, 0, CL.length - 1);
  /* pay a card from a hand (by id) that fits a suit; returns false if it can't */
  function payCard(s, f, id, suit) { const h = s.hands[f], k = h.findIndex(x => x.id === id); if (k < 0 || (suit && !cardFits(h[k], suit))) return false; s.discard.push(h.splice(k, 1)[0]); return true }
  function discardRandom(s, f, n) { const h = s.hands[f]; let k = 0; for (; k < n && h.length; k++) s.discard.push(h.splice(Math.floor(cryptoRand() * h.length), 1)[0]); return k }
  /* tokens another faction can attack (crates) or trample (spores) here: [faction, ...] */
  const raidable = (s, i, by) => s.facs.filter(x => x !== by && R(x).onRaid && R(x).raidable && R(x).raidable(s, i));
  const tramplable = (s, i, by) => s.facs.filter(x => x !== by && R(x).trample && R(x).pests && R(x).pests(s, i) > 0);

  /* ---------- turns ---------- */
  function startTurn(s) {
    s.used = []; s.phase = "main"; s.acts = 0;
    const r = R(s.turn); if (r.startTurn) r.startTurn(s, K);
  }
  function endTurn(s) {
    const f = s.turn, r = R(f);
    if (r.endTurn) r.endTurn(s, K);
    if (s.phase === "over") return;
    const n = (r.draws ? r.draws(s, K) : 1) + (hasFx(s, f, "ledger") ? 1 : 0);
    for (let k = 0; k < n; k++) draw(s, f);
    s.log.push(["end", f]);
    if (s.hands[f].length > HAND) { s.phase = "discard"; return }
    passTurn(s);
  }
  function passTurn(s) { const k = s.facs.indexOf(s.turn); s.turn = s.facs[(k + 1) % s.facs.length]; if (s.turn === s.facs[0]) s.turnNo++; startTurn(s) }

  /* ---------- battle ---------- */
  /* hits take warriors first, then buildings in the faction's own order (each wrecked building scores 1 for the
     attacker), then a token that can be attacked, like a crate: the defender's faction decides what that does */
  function removeHits(s, i, f, hits, by, defending) {
    const c = s.cl[i];
    let lost = 0;
    while (hits > 0) {
      if (war(c, f)) { addWar(s, i, f, -1); lost++ }
      else {
        const order = R(f).hitOrder || [];
        const k = order.map(t => c.b.findIndex(b => b.f === f && b.t === t)).find(k => k >= 0);
        if (k == null || k < 0) {
          if (defending && R(f).onRaid && R(f).raidable && R(f).raidable(s, i)) R(f).onRaid(s, i, by, K);
          break;
        }
        const b = c.b.splice(k, 1)[0];
        s.log.push(["destroy", by, b.t, i, f]); gain(s, by, 1, "wrecked a " + ((F[f].rules.buildings[b.t] || {}).n || b.t).toLowerCase());
        if (R(f).onLost) R(f).onLost(s, i, b, by, K);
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
      /* a faction's own fighting bonus (the Guild in its own light) */
      if (R(att).hitBonus) ah += R(att).hitBonus(s, i, true, K);
      if (R(def).hitBonus && war(c, def)) dh += R(def).hitBonus(s, i, false, K);
      s.log.push(["dice", att, i, d[0], d[1], ah, dh]);
      removeHits(s, i, def, ah, att, true);
      removeHits(s, i, att, dh, def, false);
    }
    s.battle = null; s.phase = "main";
  }

  /* ---------- riding another faction's routes ---------- */
  /* routes(s, mover) -> { alleys: Set of "a-b", max } ; the owner may charge (onRide) and refuse (canRefuse/onRefuse) */
  const alleyKey = (a, b) => Math.min(a, b) + "-" + Math.max(a, b);
  function routeOwner(s, f, path) {
    for (const x of s.facs) {
      const rt = R(x).routes && R(x).routes(s, f); if (!rt) continue;
      if (path.length - 1 > rt.max) continue;
      if (path.every((c, k) => k === 0 || (ADJ[path[k - 1]].includes(c) && rt.alleys.has(alleyKey(path[k - 1], c))))) return x;
    }
    return null;
  }
  function rideRequest(s, f, a, ctx) {
    const path = a.via;
    if (!path.every(inRange) || path[0] !== a.from || path[path.length - 1] !== a.to || new Set(path).size !== path.length) return "That isn't a route.";
    if (!isInt(a.n, 1, war(s.cl[a.from], f))) return "You don't have that many there.";
    if (!hasFx(s, f, "ropes") && ruler(s, a.from) !== f && ruler(s, a.to) !== f) return "You have to rule where you leave or where you go.";
    const owner = routeOwner(s, f, path); if (!owner) return "You can't ride that way.";
    const free = owner === f;
    if (!free && !s.hands[f].some(c => c.id === a.fare)) return "Pay the fare with a card from your hand.";
    const r = R(f);
    if (r.payMove) { const e = r.payMove(s, K); if (e) return e } else { if (!ctx.needAct()) return "No actions left."; ctx.spend() }
    const q = { f, from: a.from, to: a.to, path: path.slice(), n: a.n, fare: free ? null : a.fare, owner };
    if (!free && R(owner).canRefuse && R(owner).canRefuse(s)) { s.ride = q; s.phase = "ride"; s.log.push(["rideAsk", f, owner, a.from, a.to]); return "" }
    doRide(s, q); return "";
  }
  function doRide(s, q) {
    if (q.fare != null) { const h = s.hands[q.f], k = h.findIndex(c => c.id === q.fare); if (k >= 0 && R(q.owner).onRide) R(q.owner).onRide(s, q.f, h.splice(k, 1)[0], K) }
    addWar(s, q.from, q.f, -q.n); addWar(s, q.to, q.f, q.n);
    s.log.push(["ride", q.f, q.n, q.from, q.to, q.owner, q.path.length - 1]);
  }

  /* ---------- actions ---------- */
  function apply(s, seat, a, rand) {
    rand = rand || cryptoRand;
    if (!a || typeof a.k !== "string") return "Unknown action.";
    if (s.phase === "over") return "The game is over.";
    const f = s.players[seat] && s.players[seat].fac;
    if (!f) return "You're not playing.";
    const r = R(f), hand = s.hands[f];

    /* the owner of a route answers a ride: let it through, or refuse it (the rider then moves one alley at most) */
    if (s.phase === "ride") {
      const q = s.ride;
      if (f !== q.owner) return "Waiting for an answer about the ride.";
      if (a.k !== "ride") return "Allow the ride or refuse it.";
      if (!a.ok && R(q.owner).canRefuse && !R(q.owner).canRefuse(s)) return "You can't refuse another ride this round.";
      s.phase = "main"; s.ride = null;
      if (a.ok) doRide(s, q);
      else {
        if (R(q.owner).onRefuse) R(q.owner).onRefuse(s);
        const to = q.path[1], ok = hasFx(s, q.f, "ropes") || ruler(s, q.from) === q.f || ruler(s, to) === q.f;
        s.log.push(["refused", q.owner, q.f, q.from]);
        if (ok) { addWar(s, q.from, q.f, -q.n); addWar(s, to, q.f, q.n); s.log.push(["move", q.f, q.n, q.from, to]) }
      }
      return "";
    }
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
    if (s.phase === "setup") {
      if (a.k !== "home" || !homeOptions(s, f).includes(a.c)) return "Pick one of the highlighted clearings to start in.";
      s.homes[f] = a.c; if (R(f).setup) R(f).setup(s, a.c, K); s.log.push(["home", f, a.c]);
      const k = s.setupOrder.indexOf(f);
      if (k + 1 < s.setupOrder.length) s.turn = s.setupOrder[k + 1];
      else { s.phase = "main"; s.turn = s.facs[0]; startTurn(s) }
      return "";
    }
    if (s.phase === "discard") {
      if (a.k !== "discard" || !Array.isArray(a.cards)) return `Discard down to ${HAND} cards.`;
      const need = hand.length - HAND, ids = [...new Set(a.cards)];
      if (ids.length !== need || !ids.every(id => hand.some(c => c.id === id))) return `Pick exactly ${need} cards.`;
      for (const id of ids) s.discard.push(hand.splice(hand.findIndex(c => c.id === id), 1)[0]);
      passTurn(s); return "";
    }
    if (s.phase !== "main") return "Not now.";
    /* a faction can hold its own turn until something is done first (the Tram's timetable) */
    if (r.gate) { const e = r.gate(s, a, K); if (e) return e }
    /* every action that costs one goes through here, so factions can react (the Guild's march) */
    const ctx = { f, a, rand, spend: () => { s.acts--; if (r.onSpend) r.onSpend(s, a.k) }, needAct: () => s.acts > 0 };

    switch (a.k) {
      case "move": {
        /* riding: a longer move along another faction's route (rails...), checked by that faction's routes hook */
        if (Array.isArray(a.via) && a.via.length > 2) return rideRequest(s, f, a, ctx);
        if (!inRange(a.from) || !inRange(a.to) || !ADJ[a.from].includes(a.to)) return "Pick two clearings joined by an alley.";
        if (!isInt(a.n, 1, war(s.cl[a.from], f))) return "You don't have that many there.";
        if (!hasFx(s, f, "ropes") && ruler(s, a.from) !== f && ruler(s, a.to) !== f) return "You have to rule where you leave or where you go.";
        /* a faction may pay for moves its own way (the Guild marches: one action, two moves) */
        if (r.payMove) { const e = r.payMove(s, K); if (e) return e } else { if (!ctx.needAct()) return "No actions left."; ctx.spend() }
        addWar(s, a.from, f, -a.n); addWar(s, a.to, f, a.n);
        s.log.push(["move", f, a.n, a.from, a.to]); return "";
      }
      case "battle": {
        if (!inRange(a.c)) return "Pick a clearing.";
        const c = s.cl[a.c];
        if (!war(c, f)) return "You need warriors there.";
        /* anyone with pieces here, or a token that can be attacked (a crate, even with nobody guarding it) */
        const foes = enemies(s, f).filter(x => pieces(s, a.c, x) || raidable(s, a.c, f).includes(x));
        if (!foes.length) return "There's nobody to fight there.";
        const def = foes.includes(a.vs) ? a.vs : foes.length === 1 ? foes[0] : null;
        if (!def) return "Pick who to attack.";
        if (!ctx.needAct()) return "No actions left.";
        ctx.spend();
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
        if (!take) return `Not enough free ${r.pipName || "crafting buildings"} of those suits.`;
        for (const p of take) s.used.push(p.key);
        hand.splice(k, 1);
        if (card.t === "effect") { s.fs[f].fx.push(card.e); s.log.push(["craft", f, card.n]) }
        else { s.discard.push(card); s.log.push(["craft", f, card.n]); gain(s, f, card.p, card.n) }
        return "";
      }
      case "stamp": {
        /* trample another faction's pests (spores...) where you have warriors: 1, or all of them with Firecrackers */
        if (!inRange(a.c)) return "Pick a clearing.";
        const who = tramplable(s, a.c, f);
        if (!war(s.cl[a.c], f)) return "You need warriors there.";
        if (!who.length) return "There's nothing to stamp out there.";
        const vs = who.includes(a.vs) ? a.vs : who[0];
        if (!ctx.needAct()) return "No actions left.";
        ctx.spend();
        const n = R(vs).trample(s, a.c, f, hasFx(s, f, "fire"), K);
        s.log.push(["stamp", f, a.c, n, vs]); return "";
      }
      case "end": s.battle = null; endTurn(s); return "";
    }
    /* everything else belongs to the faction */
    const act = r.actions && Object.prototype.hasOwnProperty.call(r.actions, a.k) ? r.actions[a.k] : null;
    return act ? act(s, a, ctx, K) : "Unknown action.";
  }

  /* ---------- what one player may see ---------- */
  function view(s, seat) {
    const f = s.players[seat].fac, open = s.phase === "over";
    const fs = {};
    for (const x of s.facs) {
      const priv = Object.assign({}, s.fs[x]);
      fs[x] = R(x).view ? R(x).view(s, priv, x === f || open, K) : priv;
    }
    return {
      v: s.v, you: seat, fac: f, facs: s.facs, players: s.players, seatOf: s.seatOf, score: s.score, homes: s.homes,
      cl: s.cl.map((c, i) => ({ w: c.w, b: c.b, tk: Object.fromEntries(Object.entries(c.tk).map(([x, t]) => [x, R(x).viewToken ? R(x).viewToken(t, x === f || open) : t])) })),
      lit: s.cl.map((_, i) => lit(s, i)), rule: s.cl.map((_, i) => ruler(s, i)), fs,
      hand: s.hands[f], handCount: Object.fromEntries(s.facs.map(x => [x, s.hands[x].length])),
      deck: s.deck.length, discardTop: s.discard[s.discard.length - 1] || null,
      ride: s.ride ? { f: s.ride.f, from: s.ride.from, to: s.ride.to, path: s.ride.path, n: s.ride.n, owner: s.ride.owner } : null, turn: s.turn, phase: s.phase, setupOrder: s.setupOrder || null, homeOptions: s.phase === "setup" && s.turn === f ? homeOptions(s, f) : [], acts: s.acts, used: s.used, pips: pips(s, f).length, battle: s.battle, winner: s.winner, turnNo: s.turnNo
    };
  }
  function viewLog(line, seat, s) {
    const f = s.players[seat].fac;
    for (const x of s.facs) if (x !== f && R(x).hideLog) { const l = R(x).hideLog(line); if (l) return l }
    return line;
  }

  /* everything a faction file may use */
  /* move a random card from one hand to another; returns whether there was one */
  function stealCard(s, from, to) { const h = s.hands[from]; if (!h.length) return false; s.hands[to].push(h.splice(Math.floor(cryptoRand() * h.length), 1)[0]); return true }
  const K = { alleyKey, stealCard, CL, ADJ, PATHS, CORNERS, SUITS, EFFECTS, WIN, HAND, F, war, addWar, owned, pieces, ruler, enemies, enemyWarriors, freeSlots, lit, dist, reserved, gain, build, pips, assign, hasFx, cardFits, isInt, inRange, payCard, discardRandom, draw, removeHits, raidable, tramplable, bdef };

  Object.assign(NM, { homeOptions, alleyKey, WIN, HAND, SUITS, CL, PATHS, ADJ, CORNERS, EFFECTS, DECK, F, ROSTER, K, register, checkLineup, defaultLineup, newGame, apply, view, viewLog, ruler, lit, pips, assign, cardFits, dist });
})(typeof window !== "undefined" ? window : globalThis);
