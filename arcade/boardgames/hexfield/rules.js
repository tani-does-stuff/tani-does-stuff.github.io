/* Hexfield rules: the complete base game of a hex-island trading game, independent of any theme.
   Resources are numbered 0..4 (wood, brick, wool, grain, ore in the classic sense); themes give them names and looks.
   The host keeps the full state and applies actions; each player only ever receives view(state, seat). */
(function (root) {
  "use strict";
  const RES = 5, HAND_LIMIT = 7;
  const COST = { road: [1, 1, 0, 0, 0], stall: [1, 1, 1, 1, 0], city: [0, 0, 0, 2, 3], dev: [0, 0, 1, 1, 1] };
  const SUPPLY = { road: 15, stall: 5, city: 4 };
  const DECK = { knight: 14, vp: 5, roads: 2, plenty: 2, monopoly: 2 };
  /* 5-6 players: more riders and one more of each other action card */
  const DECK6 = { knight: 20, vp: 5, roads: 3, plenty: 3, monopoly: 3 };
  const TERRAIN = { wood: 4, brick: 3, wool: 4, grain: 4, ore: 3, desert: 1 };
  const TRES = { wood: 0, brick: 1, wool: 2, grain: 3, ore: 4 };
  const NUMS = [2, 3, 3, 4, 4, 5, 5, 6, 6, 8, 8, 9, 9, 10, 10, 11, 11, 12];

  /* ---------- layouts: which hexes (axial q, r; pointy-top) make up the island ---------- */
  const DIRS = [[1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1], [0, 1]];
  const hdist = (a, b) => Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]), Math.abs(a[0] + a[1] - b[0] - b[1]));
  const disc = (c, rad) => { const o = []; for (let q = -rad; q <= rad; q++) for (let r = -rad; r <= rad; r++) if (Math.abs(q + r) <= rad) o.push([c[0] + q, c[1] + r]); return o };
  const uniq = a => [...new Map(a.map(h => [h + "", h])).values()];
  /* rows of widths ws, each centred under the last (like the classic 3-4-5-4-3) */
  const crow = ws => { const o = [], r0 = -(ws.length - 1) / 2; ws.forEach((w, i) => { const r = r0 + i, q0 = Math.round(-(w - 1) / 2 - r / 2); for (let k = 0; k < w; k++) o.push([q0 + k, r]) }); return o };
  /* rows drawn as text, odd rows shifted half a hex right; x = island */
  const rows = ls => { const o = []; ls.forEach((l, r) => [...l].forEach((ch, c) => { if (ch === "x") o.push([c - (r - (r & 1)) / 2, r]) })); return o };
  const LAYOUTS = {
    classic: { n: "Classic", d: "The round island.", h: disc([0, 0], 2) },
    atoll: { n: "Atoll", d: "A ring around a calm lagoon. No centre to fight over.", h: disc([0, 0], 2).filter(h => hdist(h, [0, 0]) > 0) },
    twins: { n: "Twin Isles", d: "Two round islands joined by a thin land bridge.", h: uniq([...disc([-3, 0], 1), ...disc([3, 0], 1), [-1, 0], [0, 0], [1, 0]]) },
    trefoil: { n: "Trefoil", d: "Three round islands touching at their tips.", h: uniq([...disc([0, 0], 1), ...disc([3, 0], 1), ...disc([0, 3], 1)]) },
    crescent: { n: "Crescent", d: "A moon of land around a wide bay.", h: disc([0, 0], 3).filter(h => hdist(h, [-2, 0]) > 2) },
    starfall: { n: "Starfall", d: "A round core with six straight arms.", h: uniq([...disc([0, 0], 1), ...DIRS.flatMap(([q, r]) => [[2 * q, 2 * r], [3 * q, 3 * r]])]) },
    diamond: { n: "Diamond", d: "A slanted four-by-five block.", h: (() => { const o = []; for (let q = 0; q < 5; q++) for (let r = 0; r < 4; r++) o.push([q - r, r]); return o })() },
    delta: { n: "Delta", d: "A big triangle narrowing to a point.", h: (() => { const o = []; for (let q = 0; q < 6; q++) for (let r = 0; r < 6 - q; r++) o.push([q, r]); return o })() },
    hourglass: { n: "Hourglass", d: "Two wide halves pinched in the middle.", h: crow([5, 4, 3, 4, 5]) },
    serpent: { n: "Serpent", d: "A long winding island, two hexes wide.", h: rows(["xxxx....", "xxxxx...", "...xx...", "...xxx..", "....xxxx", "....xxxx"]) },
    coast: { n: "Long Coast", d: "A wide strip of land, three rows deep.", h: rows(["xxxxxxx", "xxxxxx", "xxxxxxx"]) },
    /* big islands for 5 and 6 players (30 hexes) */
    grand: { n: "Grand Isle", d: "The round island, grown for 5 or 6 players.", h: crow([3, 4, 5, 6, 5, 4, 3]), big: true },
    ring: { n: "Great Ring", d: "A wide ring of land around an open middle, for 5 or 6 players.", h: disc([0, 0], 3).filter(h => hdist(h, [0, 0]) > 1), big: true },
    reach: { n: "Long Reach", d: "Four long rows of land, for 5 or 6 players.", h: rows(["xxxxxxx", "xxxxxxxx", "xxxxxxx", "xxxxxxxx"]), big: true }
  };
  /* which maps suit a number of players: the big ones need 5 or 6 */
  const mapsFor = n => Object.keys(LAYOUTS).filter(id => !!LAYOUTS[id].big === (n >= 5));

  /* ---------- geometry: the hexes, their corners (vertices) and sides (edges) ---------- */
  function geometry(axial) {
    /* turn the island (in steps of 60 degrees) so its long side runs across the table */
    const span = a => { const x = a.map(([q, r]) => Math.sqrt(3) * (q + r / 2)), z = a.map(([, r]) => 1.5 * r); return (Math.max(...z) - Math.min(...z)) - .5 * (Math.max(...x) - Math.min(...x)) };
    let best = axial;
    for (let k = 1, a = axial; k < 3; k++) { a = a.map(([q, r]) => [-r, q + r]); if (span(a) < span(best) - .01) best = a }
    let hexes = best.map(([q, r]) => ({ q, r, x: Math.sqrt(3) * (q + r / 2), z: 1.5 * r }));
    hexes.sort((a, b) => a.r - b.r || a.q - b.q);
    /* centre the island on its bounding box */
    const xs = hexes.map(h => h.x), zs = hexes.map(h => h.z), cx = (Math.min(...xs) + Math.max(...xs)) / 2, cz = (Math.min(...zs) + Math.max(...zs)) / 2;
    hexes.forEach(h => { h.x -= cx; h.z -= cz });
    const verts = [], vmap = new Map(), edges = [], emap = new Map();
    const vkey = (x, z) => Math.round(x * 1000) + "," + Math.round(z * 1000);
    hexes.forEach((h, hi) => {
      h.v = []; h.e = [];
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
    /* coastal edges: midpoint and the way out to sea (away from their one hex) */
    edges.forEach(e => {
      e.mx = (verts[e.a].x + verts[e.b].x) / 2; e.mz = (verts[e.a].z + verts[e.b].z) / 2;
      if (e.hexes.length === 1) { const h = hexes[e.hexes[0]], dx = e.mx - h.x, dz = e.mz - h.z, l = Math.hypot(dx, dz); e.out = [dx / l, dz / l] }
    });
    /* coastal edges in order around the island (for the classic dock spacing) */
    const coast = edges.map((e, i) => ({ i, e })).filter(o => o.e.hexes.length === 1)
      .map(o => ({ i: o.i, ang: Math.atan2(o.e.mz, o.e.mx) })).sort((a, b) => a.ang - b.ang).map(o => o.i);
    const size = Math.max(...verts.map(v => Math.hypot(v.x, v.z))), w = Math.max(...verts.map(v => Math.abs(v.x))), d = Math.max(...verts.map(v => Math.abs(v.z)));
    return { hexes, verts, edges, coast, size, w, d };
  }
  const GEO = {};
  const geoOf = id => GEO[id] || (GEO[id] = geometry((LAYOUTS[id] || LAYOUTS.classic).h));
  const G = geoOf("classic");
  const Gs = s => geoOf(s.layout || "classic");

  /* ---------- random ---------- */
  function rngFrom(seed) { let s = seed >>> 0 || 1; return () => { s = s + 0x6D2B79F5 >>> 0; let t = s; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296 } }
  function cryptoRand() { const a = new Uint32Array(1); (root.crypto || globalThis.crypto).getRandomValues(a); return a[0] / 4294967296 }
  function shuffle(a, rnd) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1));[a[i], a[j]] = [a[j], a[i]] } return a }

  /* ---------- the island ---------- */
  /* the tile mix and numbers scale with the size of the layout */
  function tileMix(n) {
    const des = n >= 22 ? 2 : 1, land = n - des, base = [["wood", 4], ["brick", 3], ["wool", 4], ["grain", 4], ["ore", 3]];
    const cnt = base.map(([t, c]) => [t, Math.floor(c * land / 18)]);
    let left = land - cnt.reduce((a, c) => a + c[1], 0);
    /* hand out the rest, biggest remainders first */
    const order = base.map(([t, c], i) => [i, c * land / 18 - cnt[i][1], c]).sort((a, b) => b[1] - a[1] || b[2] - a[2]);
    for (let k = 0; left > 0; k++, left--) cnt[order[k % 5][0]][1]++;
    const tiles = cnt.flatMap(([t, c]) => Array(c).fill(t)).concat(Array(des).fill("desert"));
    let nums = NUMS.slice();
    const drop = [12, 2, 11, 3, 10, 4], add = [5, 9, 4, 10, 6, 8, 3, 11, 2, 12];
    for (let k = 0; nums.length > land; k++) nums.splice(nums.indexOf(drop[k]), 1);
    for (let k = 0; nums.length < land; k++) nums.push(add[k % add.length]);
    return { tiles, nums };
  }
  /* docks: spread along the coast, each as far from the others as it can be */
  function placeDocks(g, rnd) {
    const coast = g.coast, n = Math.max(7, Math.min(g.hexes.length >= 28 ? 11 : g.hexes.length >= 21 ? 10 : 9, Math.round(coast.length * 9 / 30)));
    const types = shuffle([0, 1, 2, 3, 4].concat(Array(n - 5).fill(-1)), rnd);
    if (g === G) { const off = Math.floor(rnd() * 3); return types.map((type, k) => ({ e: coast[(Math.round(k * coast.length / n) + off) % coast.length], type })) }
    const E = g.edges, d2 = (a, b) => (E[a].mx - E[b].mx) ** 2 + (E[a].mz - E[b].mz) ** 2;
    /* two docks never share a corner */
    const touch = (a, b) => E[a].a === E[b].a || E[a].a === E[b].b || E[a].b === E[b].a || E[a].b === E[b].b;
    const pick = [coast[Math.floor(rnd() * coast.length)]];
    while (pick.length < n) {
      let best = -1, bd = -1;
      for (const c of coast) {
        if (pick.includes(c) || pick.some(p => touch(p, c))) continue;
        const d = Math.min(...pick.map(p => d2(p, c))) + rnd() * .5;
        if (d > bd) { bd = d; best = c }
      }
      if (best < 0) break;
      pick.push(best);
    }
    return pick.map((e, k) => ({ e, type: types[k] }));
  }
  function makeBoard(rnd, g) {
    const mix = tileMix(g.hexes.length);
    for (let tries = 0; tries < 4000; tries++) {
      const tiles = shuffle(mix.tiles.slice(), rnd);
      const nums = shuffle(mix.nums.slice(), rnd);
      const hexes = tiles.map(t => ({ t, num: t === "desert" ? 0 : nums.pop() }));
      /* the two strongest numbers (6 and 8) never sit next to each other */
      const hot = i => hexes[i].num === 6 || hexes[i].num === 8;
      if (g.hexes.some((h, i) => hot(i) && h.n.some(hot))) continue;
      return { hexes, ports: placeDocks(g, rnd) };
    }
    throw new Error("no board");
  }

  /* ---------- a new game ---------- */
  /* players: [{name, color}], opts: {board:'random'|'balanced', layout: id|'random', target, friendly} */
  function newGame(players, opts, rand) {
    rand = rand || cryptoRand;
    opts = Object.assign({ board: "random", layout: "classic", target: 10, friendly: false }, opts || {});
    const ids = Object.keys(LAYOUTS), n = players.length, big = n >= 5, fit = mapsFor(n);
    /* 5 or 6 players need a big island: a small map (or "random") becomes one of the big ones, and the other way round */
    const layout = fit.includes(opts.layout) ? opts.layout : LAYOUTS[opts.layout] ? (big ? "grand" : "classic") : fit[Math.floor(rand() * fit.length)];
    const g = geoOf(layout);
    const board = makeBoard(opts.board === "balanced" ? rngFrom(20261203 + ids.indexOf(layout)) : rand, g);
    const s = {
      v: 1, opts, n, layout, big,
      players: players.map((p, i) => ({ seat: i, name: p.name, color: p.color, res: [0, 0, 0, 0, 0], dev: [], knights: 0, left: { road: SUPPLY.road, stall: SUPPLY.stall, city: SUPPLY.city } })),
      hexes: board.hexes, ports: board.ports,
      robber: board.hexes.findIndex(h => h.t === "desert"),
      vert: g.verts.map(() => null),          /* {p, city} */
      edge: g.edges.map(() => -1),            /* owner seat */
      bank: Array(5).fill(Math.max(19, Math.round(g.hexes.length))),
      deck: shuffle(Object.entries(big ? DECK6 : DECK).flatMap(([k, c]) => Array(c).fill(k)), rand),
      sbp: null,                              /* 5-6 players: the special building phase between turns */
      phase: "setup", turn: 0, turnNo: 0, setup: { step: 0, order: [...Array(n).keys(), ...[...Array(n).keys()].reverse()], need: "stall", last: -1 },
      dice: null, discard: {}, steal: [], devPlayed: false, freeRoads: 0, afterRobber: "main",
      longest: { p: -1, len: 0 }, army: { p: -1, n: 0 }, trade: null, tradeId: 0, winner: -1, log: [["map", layout]]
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
  const vertFree = (s, v) => !s.vert[v] && Gs(s).verts[v].adj.every(a => !s.vert[a]);
  const touchesOwnRoad = (s, p, v) => Gs(s).verts[v].edges.some(e => s.edge[e] === p);
  function roadOk(s, p, e, setupFrom) {
    if (s.edge[e] !== -1) return false;
    const ed = Gs(s).edges[e];
    if (setupFrom != null) return ed.a === setupFrom || ed.b === setupFrom;
    return [ed.a, ed.b].some(v => {
      const b = s.vert[v];
      if (b) return b.p === p;
      return Gs(s).verts[v].edges.some(x => x !== e && s.edge[x] === p);   /* an opponent's building blocks the way through */
    });
  }
  function stallOk(s, p, v) { return vertFree(s, v) && (s.phase === "setup" || touchesOwnRoad(s, p, v)) }
  function cityOk(s, p, v) { return s.vert[v] && s.vert[v].p === p && !s.vert[v].city }
  /* trade rates from docks */
  function rates(s, p) {
    const r = [4, 4, 4, 4, 4];
    for (const pt of s.ports) {
      const e = Gs(s).edges[pt.e];
      if ([e.a, e.b].some(v => s.vert[v] && s.vert[v].p === p)) { if (pt.type === -1) for (let i = 0; i < RES; i++) r[i] = Math.min(r[i], 3); else r[pt.type] = 2 }
    }
    return r;
  }
  /* the longest continuous road for a player (opponent buildings break it) */
  function longestRoad(s, p) {
    let best = 0;
    const mine = Gs(s).edges.map((e, i) => s.edge[i] === p);
    const walk = (v, used, len) => {
      best = Math.max(best, len);
      if (len > 0 && s.vert[v] && s.vert[v].p !== p) return;
      for (const e of Gs(s).verts[v].edges) if (mine[e] && !used.has(e)) { used.add(e); const ed = Gs(s).edges[e]; walk(ed.a === v ? ed.b : ed.a, used, len + 1); used.delete(e) }
    };
    Gs(s).edges.forEach((e, i) => { if (mine[i]) { walk(e.a, new Set(), 0); walk(e.b, new Set(), 0) } });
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
    if (s.phase !== "over" && s.phase !== "sbp" && vpTotal(s, p) >= s.opts.target) { s.phase = "over"; s.winner = p; s.log.push(["win", p, vpTotal(s, p)]) }
  }
  function produce(s, roll) {
    const want = s.players.map(() => [0, 0, 0, 0, 0]);
    s.hexes.forEach((h, hi) => {
      if (h.num !== roll || hi === s.robber) return;
      const r = TRES[h.t];
      for (const v of Gs(s).hexes[hi].v) { const b = s.vert[v]; if (b) want[b.p][r] += b.city ? 2 : 1 }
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
    s.turn = (s.turn + 1) % s.n; s.turnNo++; s.phase = "roll"; s.dice = null; s.devPlayed = false; s.trade = null; s.freeRoads = 0; s.sbp = null;
    checkWin(s);   /* points built in the special building phase count from your own turn */
  }
  /* 5-6 players: after a turn ends, everyone else in turn may build (roads, buildings, cards) but not trade or play cards */
  const building = s => s.phase === "main" || s.phase === "sbp";
  function robberTargets(s) {
    let opts = s.hexes.map((_, i) => i).filter(i => i !== s.robber);
    if (s.opts.friendly) {
      const ok = opts.filter(i => !Gs(s).hexes[i].v.some(v => s.vert[v] && s.vert[v].p !== s.turn && vpPublic(s, s.vert[v].p) <= 2));
      if (ok.length) opts = ok;
    }
    return opts;
  }
  function victims(s, h) {
    const set = new Set();
    for (const v of Gs(s).hexes[h].v) { const b = s.vert[v]; if (b && b.p !== s.turn && total(s.players[b.p].res) > 0) set.add(b.p) }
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
  /* undo: the last building you placed can be taken back, as long as nothing else has happened since
     (no roll, trade, card, or the next player's turn) and it didn't win the game */
  const UNDOABLE = { place: 1, road: 1, stall: 1, city: 1 };
  function apply(s, p, a, rand) {
    if (a && a.k === "undo") {
      const u = s.undo;
      if (!u || u.p !== p || s.turn !== p || s.phase === "over") return "Nothing to undo.";
      const log = s.log, stack = u.stack, back = JSON.parse(stack.pop());
      for (const k of Object.keys(s)) delete s[k];
      Object.assign(s, back, { log, undo: stack.length ? { p, stack } : null });
      s.log.push(["undo", p]);
      return "";
    }
    const turnNo = s.turnNo, setupRoad = s.phase === "setup" && a && a.k === "road";
    const snap = a && UNDOABLE[a.k] && s.turn === p && !setupRoad ? JSON.stringify(Object.assign({}, s, { log: [], undo: null })) : null;
    const err = apply0(s, p, a, rand);
    if (!err) {
      if (snap && s.phase !== "over" && s.turn === p && s.turnNo === turnNo) { const stack = s.undo && s.undo.p === p ? s.undo.stack : []; stack.push(snap); if (stack.length > 20) stack.shift(); s.undo = { p, stack } }
      else if (!a || (a.k !== "accept" && a.k !== "decline" && a.k !== "discard")) s.undo = null;
    }
    return err;
  }
  function apply0(s, p, a, rand) {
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
        if (!Number.isInteger(a.v) || !Gs(s).verts[a.v] || !vertFree(s, a.v)) return "You can't build there.";
        s.vert[a.v] = { p, city: false }; me.left.stall--; s.setup.need = "road"; s.setup.last = a.v;
        s.log.push(["build", p, "stall", a.v]);
        if (s.setup.step >= s.n) {                         /* second building: collect from its tiles */
          for (const h of Gs(s).verts[a.v].hexes) { const t = s.hexes[h].t; if (t !== "desert") { const r = TRES[t]; if (s.bank[r]) { s.bank[r]--; me.res[r]++ } } }
          s.log.push(["start", p]);
        }
        return "";
      }
      case "road": {
        if (s.phase === "setup") {
          if (s.setup.need !== "road") return "Not now.";
          if (!Number.isInteger(a.e) || !Gs(s).edges[a.e] || !roadOk(s, p, a.e, s.setup.last)) return "The bridge has to touch the building you just placed.";
          s.edge[a.e] = p; me.left.road--; s.log.push(["build", p, "road", a.e]);
          s.setup.step++; s.setup.need = "stall";
          if (s.setup.step >= s.setup.order.length) { s.phase = "roll"; s.turn = 0; s.turnNo = 1 }
          else s.turn = s.setup.order[s.setup.step];
          return "";
        }
        const free = s.phase === "roads" && s.freeRoads > 0;
        if (!building(s) && !free) return "Not now.";
        if (!me.left.road) return "You're out of bridges.";
        if (!free && !has(me.res, COST.road)) return "You need more resources.";
        if (!Number.isInteger(a.e) || !Gs(s).edges[a.e] || !roadOk(s, p, a.e)) return "You can't build there.";
        if (!free) pay(s, p, COST.road);
        s.edge[a.e] = p; me.left.road--; s.log.push(["build", p, "road", a.e]);
        if (free && (--s.freeRoads === 0 || !me.left.road || !Gs(s).edges.some((_, x) => roadOk(s, p, x)))) { s.freeRoads = 0; s.phase = "main" }
        updateLongest(s); checkWin(s);
        return "";
      }
      case "stall": {
        if (!building(s)) return "Not now.";
        if (!me.left.stall) return "You're out of buildings of that kind.";
        if (!has(me.res, COST.stall)) return "You need more resources.";
        if (!Number.isInteger(a.v) || !Gs(s).verts[a.v] || !stallOk(s, p, a.v)) return "You can't build there.";
        pay(s, p, COST.stall); s.vert[a.v] = { p, city: false }; me.left.stall--;
        s.log.push(["build", p, "stall", a.v]); updateLongest(s); checkWin(s);
        return "";
      }
      case "city": {
        if (!building(s)) return "Not now.";
        if (!me.left.city) return "You're out of those.";
        if (!has(me.res, COST.city)) return "You need more resources.";
        if (!Number.isInteger(a.v) || !Gs(s).verts[a.v] || !cityOk(s, p, a.v)) return "Upgrade one of your own buildings.";
        pay(s, p, COST.city); s.vert[a.v].city = true; me.left.city--; me.left.stall++;
        s.log.push(["build", p, "city", a.v]); checkWin(s);
        return "";
      }
      case "buy": {
        if (!building(s)) return "Not now.";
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
          if (s.phase === "roads" && !Gs(s).edges.some((_, e) => roadOk(s, p, e))) { s.freeRoads = 0; s.phase = "main" }   /* nowhere to build */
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
        s.log.push(["end", p]);
        if (s.big && s.n > 1) {
          const order = [...Array(s.n - 1).keys()].map(k => (p + 1 + k) % s.n);
          s.sbp = { from: p, order, i: 0 }; s.trade = null; s.phase = "sbp"; s.turn = order[0];
          s.log.push(["sbp", s.turn]);
        } else nextTurn(s);
        return "";
      }
      case "pass": {                                      /* done with the special building phase */
        if (s.phase !== "sbp") return "Not now.";
        const b = s.sbp; b.i++;
        if (b.i < b.order.length) { s.turn = b.order[b.i]; s.log.push(["sbp", s.turn]) }
        else { s.turn = b.from; nextTurn(s) }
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
      if (s.setup.need === "stall") out.stall = Gs(s).verts.map((_, v) => v).filter(v => vertFree(s, v));
      else out.road = Gs(s).edges.map((_, e) => e).filter(e => roadOk(s, p, e, s.setup.last));
      return out;
    }
    if (s.phase === "robber") { out.robber = robberTargets(s); return out }
    if (s.phase === "roads" || (building(s) && has(me.res, COST.road) && me.left.road)) out.road = Gs(s).edges.map((_, e) => e).filter(e => roadOk(s, p, e));
    if (building(s)) {
      if (has(me.res, COST.stall) && me.left.stall) out.stall = Gs(s).verts.map((_, v) => v).filter(v => stallOk(s, p, v));
      if (has(me.res, COST.city) && me.left.city) out.city = Gs(s).verts.map((_, v) => v).filter(v => cityOk(s, p, v));
    }
    return out;
  }

  /* ---------- what one player is allowed to see ---------- */
  function view(s, p) {
    return {
      v: s.v, opts: s.opts, n: s.n, you: p, layout: s.layout || "classic",
      players: s.players.map((q, i) => ({
        seat: i, name: q.name, color: q.color, knights: q.knights, left: q.left,
        cards: total(q.res), devs: q.dev.length, vp: i === p || s.phase === "over" ? vpTotal(s, i) : vpPublic(s, i),
        res: i === p ? q.res.slice() : null, dev: i === p || s.phase === "over" ? q.dev.map(d => ({ k: d.k, fresh: d.t >= s.turnNo })) : null
      })),
      hexes: s.hexes, ports: s.ports, robber: s.robber, vert: s.vert, edge: s.edge, bank: s.bank, deck: s.deck.length,
      phase: s.phase, turn: s.turn, turnNo: s.turnNo, setup: s.phase === "setup" ? { need: s.setup.need, last: s.setup.last, round: s.setup.step < s.n ? 1 : 2 } : null,
      big: !!s.big, sbp: s.sbp ? { from: s.sbp.from, left: s.sbp.order.length - s.sbp.i - 1 } : null,
      dice: s.dice, discard: s.discard, steal: s.steal, devPlayed: s.devPlayed, freeRoads: s.freeRoads,
      longest: s.longest, army: s.army, trade: s.trade, winner: s.winner,
      rates: rates(s, p), legal: legal(s, p), canUndo: !!(s.undo && s.undo.p === p && s.turn === p && s.phase !== "over")
    };
  }
  /* log lines one player may see (a steal shows the card only to the two people involved) */
  function viewLog(line, p) {
    if (line[0] === "steal" && line[1] !== p && line[2] !== p) return ["steal", line[1], line[2], -1];
    if (line[0] === "buy" && line[1] !== p) return ["buy", line[1], ""];
    return line;
  }

  root.HexRules = { G, LAYOUTS, mapsFor, geo: geoOf, RES, COST, SUPPLY, DECK, DECK6, TRES, newGame, apply, view, viewLog, legal, vpTotal, vpPublic, longestRoad, rates };
})(typeof window !== "undefined" ? window : globalThis);
