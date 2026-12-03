/* Hexfield rules: the complete base game of a hex-island trading game, independent of any theme.
   Resources are numbered 0..4 (wood, brick, wool, grain, ore in the classic sense); themes give them names and looks.
   The host keeps the full state and applies actions; each player only ever receives view(state, seat). */
(function (root) {
  "use strict";
  const RES = 5, HAND_LIMIT = 7;
  const COST = { road: [1, 1, 0, 0, 0], stall: [1, 1, 1, 1, 0], city: [0, 0, 0, 2, 3], dev: [0, 0, 1, 1, 1] };
  const SUPPLY = { road: 15, stall: 5, city: 4 };
  const DECK = { knight: 14, vp: 5, roads: 2, plenty: 2, monopoly: 2 };
  const TERRAIN = { wood: 4, brick: 3, wool: 4, grain: 4, ore: 3, desert: 1 };
  const TRES = { wood: 0, brick: 1, wool: 2, grain: 3, ore: 4 };
  const NUMS = [2, 3, 3, 4, 4, 5, 5, 6, 6, 8, 8, 9, 9, 10, 10, 11, 11, 12];

  /* ---------- geometry: 19 pointy-top hexes, their corners (vertices) and sides (edges) ---------- */
  function geometry() {
    const hexes = [];
    for (let q = -2; q <= 2; q++) for (let r = -2; r <= 2; r++) { const s = -q - r; if (Math.abs(s) <= 2) hexes.push({ q, r }) }
    hexes.sort((a, b) => a.r - b.r || a.q - b.q);
    const verts = [], vmap = new Map(), edges = [], emap = new Map();
    const vkey = (x, z) => Math.round(x * 1000) + "," + Math.round(z * 1000);
    hexes.forEach((h, hi) => {
      h.x = Math.sqrt(3) * (h.q + h.r / 2); h.z = 1.5 * h.r; h.v = []; h.e = [];
      for (let i = 0; i < 6; i++) {
        const a = Math.PI / 180 * (60 * i - 30), x = h.x + Math.cos(a), z = h.z + Math.sin(a), k = vkey(x, z);
        if (!vmap.has(k)) { vmap.set(k, verts.length); verts.push({ x, z, hexes: [], adj: [], edges: [] }) }
        const vi = vmap.get(k); verts[vi].hexes.push(hi); h.v.push(vi);
      }
      for (let i = 0; i < 6; i++) {
        const a = h.v[i], b = h.v[(i + 1) % 6], k = Math.min(a, b) + "-" + Math.max(a, b);
        if (!emap.has(k)) { emap.set(k, edges.length); edges.push({ a: Math.min(a, b), b: Math.max(a, b), hexes: [] }); verts[a].adj.push(b); verts[b].adj.push(a); verts[a].edges.push(edges.length - 1); verts[b].edges.push(edges.length - 1) }
        const ei = emap.get(k); edges[ei].hexes.push(hi); h.e.push(ei);
      }
    });
    /* hex neighbours (sharing an edge) */
    hexes.forEach(h => { h.n = [] });
    edges.forEach(e => { if (e.hexes.length === 2) { hexes[e.hexes[0]].n.push(e.hexes[1]); hexes[e.hexes[1]].n.push(e.hexes[0]) } });
    /* coastal edges in order around the island, for the docks */
    const coast = edges.map((e, i) => ({ i, e })).filter(o => o.e.hexes.length === 1)
      .map(o => ({ i: o.i, ang: Math.atan2((verts[o.e.a].z + verts[o.e.b].z) / 2, (verts[o.e.a].x + verts[o.e.b].x) / 2) }))
      .sort((a, b) => a.ang - b.ang).map(o => o.i);
    return { hexes, verts, edges, coast };
  }
  const G = geometry();

  /* ---------- random ---------- */
  function rngFrom(seed) { let s = seed >>> 0 || 1; return () => { s = s + 0x6D2B79F5 >>> 0; let t = s; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296 } }
  function cryptoRand() { const a = new Uint32Array(1); (root.crypto || globalThis.crypto).getRandomValues(a); return a[0] / 4294967296 }
  function shuffle(a, rnd) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1));[a[i], a[j]] = [a[j], a[i]] } return a }

  /* ---------- the island ---------- */
  function makeBoard(rnd) {
    for (let tries = 0; tries < 2000; tries++) {
      const tiles = shuffle(Object.entries(TERRAIN).flatMap(([t, n]) => Array(n).fill(t)), rnd);
      const nums = shuffle(NUMS.slice(), rnd);
      const hexes = tiles.map(t => ({ t, num: t === "desert" ? 0 : nums.pop() }));
      /* the two strongest numbers (6 and 8) never sit next to each other */
      const hot = i => hexes[i].num === 6 || hexes[i].num === 8;
      if (G.hexes.some((h, i) => hot(i) && h.n.some(hot))) continue;
      /* nine docks spread around the coast: four 3:1, five 2:1 (one per resource) */
      const types = shuffle([-1, -1, -1, -1, 0, 1, 2, 3, 4], rnd), off = Math.floor(rnd() * 3), n = G.coast.length;
      const ports = types.map((type, k) => ({ e: G.coast[(Math.round(k * n / 9) + off) % n], type }));
      return { hexes, ports };
    }
    throw new Error("no board");
  }

  /* ---------- a new game ---------- */
  /* players: [{name, color}], opts: {board:'random'|'balanced', target, friendly} */
  function newGame(players, opts, rand) {
    rand = rand || cryptoRand;
    opts = Object.assign({ board: "random", target: 10, friendly: false }, opts || {});
    const board = makeBoard(opts.board === "balanced" ? rngFrom(20261203) : rand);
    const n = players.length;
    const s = {
      v: 1, opts, n,
      players: players.map((p, i) => ({ seat: i, name: p.name, color: p.color, res: [0, 0, 0, 0, 0], dev: [], knights: 0, left: { road: SUPPLY.road, stall: SUPPLY.stall, city: SUPPLY.city } })),
      hexes: board.hexes, ports: board.ports,
      robber: board.hexes.findIndex(h => h.t === "desert"),
      vert: G.verts.map(() => null),          /* {p, city} */
      edge: G.edges.map(() => -1),            /* owner seat */
      bank: [19, 19, 19, 19, 19],
      deck: shuffle(Object.entries(DECK).flatMap(([k, c]) => Array(c).fill(k)), rand),
      phase: "setup", turn: 0, turnNo: 0, setup: { step: 0, order: [...Array(n).keys(), ...[...Array(n).keys()].reverse()], need: "stall", last: -1 },
      dice: null, discard: {}, steal: [], devPlayed: false, freeRoads: 0, afterRobber: "main",
      longest: { p: -1, len: 0 }, army: { p: -1, n: 0 }, trade: null, tradeId: 0, winner: -1, log: []
    };
    s.turn = s.setup.order[0];
    return s;
  }

  /* ---------- helpers ---------- */
  const total = r => r.reduce((a, b) => a + b, 0);
  const has = (r, c) => c.every((v, i) => r[i] >= v);
  const pay = (s, p, c) => { for (let i = 0; i < RES; i++) { s.players[p].res[i] -= c[i]; s.bank[i] += c[i] } };
  const vpPublic = (s, p) => {
    let v = 0;
    s.vert.forEach(b => { if (b && b.p === p) v += b.city ? 2 : 1 });
    if (s.longest.p === p) v += 2; if (s.army.p === p) v += 2;
    return v;
  };
  const vpTotal = (s, p) => vpPublic(s, p) + s.players[p].dev.filter(d => d.k === "vp").length;
  /* a corner is free for a building: empty, and no building on any neighbouring corner */
  const vertFree = (s, v) => !s.vert[v] && G.verts[v].adj.every(a => !s.vert[a]);
  const touchesOwnRoad = (s, p, v) => G.verts[v].edges.some(e => s.edge[e] === p);
  function roadOk(s, p, e, setupFrom) {
    if (s.edge[e] !== -1) return false;
    const ed = G.edges[e];
    if (setupFrom != null) return ed.a === setupFrom || ed.b === setupFrom;
    return [ed.a, ed.b].some(v => {
      const b = s.vert[v];
      if (b) return b.p === p;
      return G.verts[v].edges.some(x => x !== e && s.edge[x] === p);   /* an opponent's building blocks the way through */
    });
  }
  function stallOk(s, p, v) { return vertFree(s, v) && (s.phase === "setup" || touchesOwnRoad(s, p, v)) }
  function cityOk(s, p, v) { return s.vert[v] && s.vert[v].p === p && !s.vert[v].city }
  /* trade rates from docks */
  function rates(s, p) {
    const r = [4, 4, 4, 4, 4];
    for (const pt of s.ports) {
      const e = G.edges[pt.e];
      if ([e.a, e.b].some(v => s.vert[v] && s.vert[v].p === p)) { if (pt.type === -1) for (let i = 0; i < RES; i++) r[i] = Math.min(r[i], 3); else r[pt.type] = 2 }
    }
    return r;
  }
  /* the longest continuous road for a player (opponent buildings break it) */
  function longestRoad(s, p) {
    let best = 0;
    const mine = G.edges.map((e, i) => s.edge[i] === p);
    const walk = (v, used, len) => {
      best = Math.max(best, len);
      if (len > 0 && s.vert[v] && s.vert[v].p !== p) return;
      for (const e of G.verts[v].edges) if (mine[e] && !used.has(e)) { used.add(e); const ed = G.edges[e]; walk(ed.a === v ? ed.b : ed.a, used, len + 1); used.delete(e) }
    };
    G.edges.forEach((e, i) => { if (mine[i]) { walk(e.a, new Set(), 0); walk(e.b, new Set(), 0) } });
    return best;
  }
  function updateLongest(s) {
    const lens = s.players.map((_, p) => longestRoad(s, p)), max = Math.max(...lens), h = s.longest.p;
    if (h >= 0 && lens[h] >= 5 && lens[h] === max) { s.longest.len = lens[h]; return }
    const top = lens.map((l, p) => l === max ? p : -1).filter(p => p >= 0);
    const was = h;
    if (max >= 5 && top.length === 1) s.longest = { p: top[0], len: max };
    else s.longest = { p: -1, len: max };
    if (s.longest.p !== was) s.log.push(["longest", s.longest.p, was]);
  }
  function updateArmy(s, p) {
    const k = s.players[p].knights;
    if (k >= 3 && k > s.army.n && s.army.p !== p) { const was = s.army.p; s.army = { p, n: k }; s.log.push(["army", p, was]) }
    else if (s.army.p === p) s.army.n = k;
  }
  function checkWin(s) {
    const p = s.turn;
    if (s.phase !== "over" && vpTotal(s, p) >= s.opts.target) { s.phase = "over"; s.winner = p; s.log.push(["win", p, vpTotal(s, p)]) }
  }
  function produce(s, roll) {
    const want = s.players.map(() => [0, 0, 0, 0, 0]);
    s.hexes.forEach((h, hi) => {
      if (h.num !== roll || hi === s.robber) return;
      const r = TRES[h.t];
      for (const v of G.hexes[hi].v) { const b = s.vert[v]; if (b) want[b.p][r] += b.city ? 2 : 1 }
    });
    for (let r = 0; r < RES; r++) {
      const takers = want.map((w, p) => w[r] ? p : -1).filter(p => p >= 0), need = takers.reduce((a, p) => a + want[p][r], 0);
      if (!need) continue;
      /* the bank runs short: nobody gets it, unless only one player is owed (they get what's left) */
      if (need > s.bank[r] && takers.length > 1) { s.log.push(["short", r]); continue }
      for (const p of takers) { const got = Math.min(want[p][r], s.bank[r]); s.bank[r] -= got; s.players[p].res[r] += got; if (got) s.log.push(["prod", p, r, got]) }
    }
  }
  function nextTurn(s) {
    s.turn = (s.turn + 1) % s.n; s.turnNo++; s.phase = "roll"; s.dice = null; s.devPlayed = false; s.trade = null; s.freeRoads = 0;
  }
  function robberTargets(s) {
    let opts = s.hexes.map((_, i) => i).filter(i => i !== s.robber);
    if (s.opts.friendly) {
      const ok = opts.filter(i => !G.hexes[i].v.some(v => s.vert[v] && s.vert[v].p !== s.turn && vpPublic(s, s.vert[v].p) <= 2));
      if (ok.length) opts = ok;
    }
    return opts;
  }
  function victims(s, h) {
    const set = new Set();
    for (const v of G.hexes[h].v) { const b = s.vert[v]; if (b && b.p !== s.turn && total(s.players[b.p].res) > 0) set.add(b.p) }
    if (s.opts.friendly) for (const p of [...set]) if (vpPublic(s, p) <= 2) set.delete(p);
    return [...set];
  }
  function stealFrom(s, victim, rand) {
    const r = s.players[victim].res, bag = r.flatMap((c, i) => Array(c).fill(i));
    if (!bag.length) return;
    const got = bag[Math.floor(rand() * bag.length)];
    r[got]--; s.players[s.turn].res[got]++;
    s.log.push(["steal", s.turn, victim, got]);
  }
  const resArr = a => Array.isArray(a) && a.length === RES && a.every(x => Number.isInteger(x) && x >= 0 && x <= 19);

  /* ---------- actions ---------- */
  /* apply(state, seat, action, rand) -> error string, or "" when done. Mutates state; new log lines are appended. */
  function apply(s, p, a, rand) {
    rand = rand || cryptoRand;
    if (!a || typeof a.k !== "string") return "Unknown action.";
    if (s.phase === "over") return "The game is over.";
    const me = s.players[p], mine = p === s.turn;

    /* things anyone may do at any time */
    if (a.k === "discard") {
      const need = s.discard[p];
      if (s.phase !== "discard" || !need) return "Nothing to discard.";
      if (!resArr(a.res) || total(a.res) !== need || !has(me.res, a.res)) return `Discard exactly ${need} cards you have.`;
      pay(s, p, a.res); delete s.discard[p]; s.log.push(["discard", p, need]);
      if (!Object.keys(s.discard).length) s.phase = "robber";
      return "";
    }
    if (a.k === "accept" || a.k === "decline") {
      const t = s.trade;
      if (!t || t.id !== a.id || p === t.from) return "That offer is gone.";
      if (a.k === "accept" && !has(me.res, t.want)) return "You don't have what they want.";
      t.resp[p] = a.k === "accept" ? 1 : -1;
      return "";
    }
    if (!mine) return "It's not your turn.";

    switch (a.k) {
      case "place": {                                     /* setup: a building then a road */
        if (s.phase !== "setup" || s.setup.need !== "stall") return "Not now.";
        if (!Number.isInteger(a.v) || !G.verts[a.v] || !vertFree(s, a.v)) return "You can't build there.";
        s.vert[a.v] = { p, city: false }; me.left.stall--; s.setup.need = "road"; s.setup.last = a.v;
        s.log.push(["build", p, "stall", a.v]);
        if (s.setup.step >= s.n) {                         /* second building: collect from its tiles */
          for (const h of G.verts[a.v].hexes) { const t = s.hexes[h].t; if (t !== "desert") { const r = TRES[t]; if (s.bank[r]) { s.bank[r]--; me.res[r]++ } } }
          s.log.push(["start", p]);
        }
        return "";
      }
      case "road": {
        if (s.phase === "setup") {
          if (s.setup.need !== "road") return "Not now.";
          if (!Number.isInteger(a.e) || !G.edges[a.e] || !roadOk(s, p, a.e, s.setup.last)) return "The bridge has to touch the building you just placed.";
          s.edge[a.e] = p; me.left.road--; s.log.push(["build", p, "road", a.e]);
          s.setup.step++; s.setup.need = "stall";
          if (s.setup.step >= s.setup.order.length) { s.phase = "roll"; s.turn = 0; s.turnNo = 1 }
          else s.turn = s.setup.order[s.setup.step];
          return "";
        }
        const free = s.phase === "roads" && s.freeRoads > 0;
        if (s.phase !== "main" && !free) return "Not now.";
        if (!me.left.road) return "You're out of bridges.";
        if (!free && !has(me.res, COST.road)) return "You need more resources.";
        if (!Number.isInteger(a.e) || !G.edges[a.e] || !roadOk(s, p, a.e)) return "You can't build there.";
        if (!free) pay(s, p, COST.road);
        s.edge[a.e] = p; me.left.road--; s.log.push(["build", p, "road", a.e]);
        if (free && (--s.freeRoads === 0 || !me.left.road || !G.edges.some((_, x) => roadOk(s, p, x)))) { s.freeRoads = 0; s.phase = "main" }
        updateLongest(s); checkWin(s);
        return "";
      }
      case "stall": {
        if (s.phase !== "main") return "Not now.";
        if (!me.left.stall) return "You're out of buildings of that kind.";
        if (!has(me.res, COST.stall)) return "You need more resources.";
        if (!Number.isInteger(a.v) || !G.verts[a.v] || !stallOk(s, p, a.v)) return "You can't build there.";
        pay(s, p, COST.stall); s.vert[a.v] = { p, city: false }; me.left.stall--;
        s.log.push(["build", p, "stall", a.v]); updateLongest(s); checkWin(s);
        return "";
      }
      case "city": {
        if (s.phase !== "main") return "Not now.";
        if (!me.left.city) return "You're out of those.";
        if (!has(me.res, COST.city)) return "You need more resources.";
        if (!Number.isInteger(a.v) || !G.verts[a.v] || !cityOk(s, p, a.v)) return "Upgrade one of your own buildings.";
        pay(s, p, COST.city); s.vert[a.v].city = true; me.left.city--; me.left.stall++;
        s.log.push(["build", p, "city", a.v]); checkWin(s);
        return "";
      }
      case "buy": {
        if (s.phase !== "main") return "Not now.";
        if (!s.deck.length) return "The deck is empty.";
        if (!has(me.res, COST.dev)) return "You need more resources.";
        pay(s, p, COST.dev); const k = s.deck.pop(); me.dev.push({ k, t: s.turnNo });
        s.log.push(["buy", p, k]); checkWin(s);
        return "";
      }
      case "roll": {
        if (s.phase !== "roll") return "Not now.";
        const d = [1 + Math.floor(rand() * 6), 1 + Math.floor(rand() * 6)], sum = d[0] + d[1];
        s.dice = d; s.log.push(["roll", p, d[0], d[1]]);
        if (sum === 7) {
          s.discard = {};
          s.players.forEach((q, i) => { const t = total(q.res); if (t > HAND_LIMIT) s.discard[i] = Math.floor(t / 2) });
          s.phase = Object.keys(s.discard).length ? "discard" : "robber"; s.afterRobber = "main";
        } else { produce(s, sum); s.phase = "main" }
        return "";
      }
      case "robber": {
        if (s.phase !== "robber") return "Not now.";
        if (!robberTargets(s).includes(a.h)) return "Pick another tile.";
        s.robber = a.h; s.log.push(["robber", p, a.h]);
        const vs = victims(s, a.h);
        if (vs.length === 1) { stealFrom(s, vs[0], rand); s.phase = s.afterRobber }
        else if (vs.length > 1) { s.steal = vs; s.phase = "steal" }
        else s.phase = s.afterRobber;
        return "";
      }
      case "steal": {
        if (s.phase !== "steal" || !s.steal.includes(a.p)) return "Pick someone next to that tile.";
        stealFrom(s, a.p, rand); s.steal = []; s.phase = s.afterRobber;
        return "";
      }
      case "play": {
        if (s.devPlayed) return "You've already played a card this turn.";
        if (s.phase !== "main" && !(s.phase === "roll" && a.card === "knight")) return "Not now.";
        const i = me.dev.findIndex(d => d.k === a.card && d.k !== "vp" && d.t < s.turnNo);
        if (i < 0) return "You can't play that card now (cards can't be played the turn you buy them).";
        if (a.card === "plenty") { if (!Number.isInteger(a.r1) || !Number.isInteger(a.r2) || a.r1 < 0 || a.r1 > 4 || a.r2 < 0 || a.r2 > 4) return "Pick two resources."; const need = [0, 0, 0, 0, 0]; need[a.r1]++; need[a.r2]++; if (!has(s.bank, need)) return "The bank doesn't have those." }
        if (a.card === "monopoly" && (!Number.isInteger(a.r) || a.r < 0 || a.r > 4)) return "Pick a resource.";
        me.dev.splice(i, 1); s.devPlayed = true; s.log.push(["play", p, a.card]);
        if (a.card === "knight") { me.knights++; updateArmy(s, p); s.afterRobber = s.phase === "roll" ? "roll" : "main"; s.phase = "robber" }
        else if (a.card === "roads") {
          s.freeRoads = Math.min(2, me.left.road); s.phase = s.freeRoads ? "roads" : "main";
          if (s.phase === "roads" && !G.edges.some((_, e) => roadOk(s, p, e))) { s.freeRoads = 0; s.phase = "main" }   /* nowhere to build */
        }
        else if (a.card === "plenty") { for (const r of [a.r1, a.r2]) { s.bank[r]--; me.res[r]++ } }
        else if (a.card === "monopoly") { let got = 0; s.players.forEach(q => { if (q !== me) { got += q.res[a.r]; me.res[a.r] += q.res[a.r]; q.res[a.r] = 0 } }); s.log.push(["mono", p, a.r, got]) }
        checkWin(s);
        return "";
      }
      case "bank": {
        if (s.phase !== "main") return "Not now.";
        if (![a.give, a.get].every(x => Number.isInteger(x) && x >= 0 && x <= 4) || a.give === a.get) return "Pick what to give and what to get.";
        const rate = rates(s, p)[a.give];
        if (me.res[a.give] < rate) return `You need ${rate} of those.`;
        if (!s.bank[a.get]) return "The bank is out of that.";
        me.res[a.give] -= rate; s.bank[a.give] += rate; s.bank[a.get]--; me.res[a.get]++;
        s.log.push(["bank", p, a.give, rate, a.get]);
        return "";
      }
      case "offer": {
        if (s.phase !== "main") return "Not now.";
        if (!resArr(a.give) || !resArr(a.want) || !total(a.give) || !total(a.want)) return "Offer something and ask for something.";
        if (a.give.some((g, i) => g && a.want[i])) return "Don't give and ask for the same thing.";
        if (!has(me.res, a.give)) return "You don't have that.";
        s.trade = { id: ++s.tradeId, from: p, give: a.give.slice(), want: a.want.slice(), resp: {} };
        s.log.push(["offer", p]);
        return "";
      }
      case "cancel": { if (s.trade) { s.trade = null; s.log.push(["cancel", p]) } return "" }
      case "confirm": {
        const t = s.trade;
        if (!t || t.id !== a.id || t.resp[a.with] !== 1) return "They haven't accepted.";
        const o = s.players[a.with];
        if (!has(me.res, t.give) || !has(o.res, t.want)) { s.trade = null; return "Someone no longer has the cards." }
        for (let i = 0; i < RES; i++) { me.res[i] += t.want[i] - t.give[i]; o.res[i] += t.give[i] - t.want[i] }
        s.log.push(["trade", p, a.with, t.give, t.want]); s.trade = null;
        return "";
      }
      case "end": {
        if (s.phase !== "main") return s.phase === "roll" ? "Roll first." : "Finish what you're doing first.";
        s.log.push(["end", p]); nextTurn(s);
        return "";
      }
    }
    return "Unknown action.";
  }

  /* ---------- what a player can do right now (for highlighting) ---------- */
  function legal(s, p) {
    const me = s.players[p], out = { stall: [], road: [], city: [], robber: [] };
    if (s.phase === "over") return out;
    if (p !== s.turn) return out;
    if (s.phase === "setup") {
      if (s.setup.need === "stall") out.stall = G.verts.map((_, v) => v).filter(v => vertFree(s, v));
      else out.road = G.edges.map((_, e) => e).filter(e => roadOk(s, p, e, s.setup.last));
      return out;
    }
    if (s.phase === "robber") { out.robber = robberTargets(s); return out }
    if (s.phase === "roads" || (s.phase === "main" && has(me.res, COST.road) && me.left.road)) out.road = G.edges.map((_, e) => e).filter(e => roadOk(s, p, e));
    if (s.phase === "main") {
      if (has(me.res, COST.stall) && me.left.stall) out.stall = G.verts.map((_, v) => v).filter(v => stallOk(s, p, v));
      if (has(me.res, COST.city) && me.left.city) out.city = G.verts.map((_, v) => v).filter(v => cityOk(s, p, v));
    }
    return out;
  }

  /* ---------- what one player is allowed to see ---------- */
  function view(s, p) {
    return {
      v: s.v, opts: s.opts, n: s.n, you: p,
      players: s.players.map((q, i) => ({
        seat: i, name: q.name, color: q.color, knights: q.knights, left: q.left,
        cards: total(q.res), devs: q.dev.length, vp: i === p || s.phase === "over" ? vpTotal(s, i) : vpPublic(s, i),
        res: i === p ? q.res.slice() : null, dev: i === p || s.phase === "over" ? q.dev.map(d => ({ k: d.k, fresh: d.t >= s.turnNo })) : null
      })),
      hexes: s.hexes, ports: s.ports, robber: s.robber, vert: s.vert, edge: s.edge, bank: s.bank, deck: s.deck.length,
      phase: s.phase, turn: s.turn, turnNo: s.turnNo, setup: s.phase === "setup" ? { need: s.setup.need, last: s.setup.last, round: s.setup.step < s.n ? 1 : 2 } : null,
      dice: s.dice, discard: s.discard, steal: s.steal, devPlayed: s.devPlayed, freeRoads: s.freeRoads,
      longest: s.longest, army: s.army, trade: s.trade, winner: s.winner,
      rates: rates(s, p), legal: legal(s, p)
    };
  }
  /* log lines one player may see (a steal shows the card only to the two people involved) */
  function viewLog(line, p) {
    if (line[0] === "steal" && line[1] !== p && line[2] !== p) return ["steal", line[1], line[2], -1];
    if (line[0] === "buy" && line[1] !== p) return ["buy", line[1], ""];
    return line;
  }

  root.HexRules = { G, RES, COST, SUPPLY, DECK, TRES, newGame, apply, view, viewLog, legal, vpTotal, vpPublic, longestRoad, rates };
})(typeof window !== "undefined" ? window : globalThis);
