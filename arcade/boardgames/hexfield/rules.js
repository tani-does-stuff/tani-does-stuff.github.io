/* Hexfield rules: the complete base game of a hex-island trading game, independent of any theme.
   Resources are numbered 0..4 (wood, brick, wool, grain, ore in the classic sense); themes give them names and looks.
   The host keeps the full state and applies actions; each player only ever receives view(state, seat). */
(function (root) {
  "use strict";
  const RES = 5, HAND_LIMIT = 7;
  const COST = { road: [1, 1, 0, 0, 0], stall: [1, 1, 1, 1, 0], city: [0, 0, 0, 2, 3], dev: [0, 0, 1, 1, 1], ship: [1, 0, 1, 0, 0] };
  const SUPPLY = { road: 15, stall: 5, city: 4, ship: 15 };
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
  /* Far Reaches scenarios: land drawn as text (h home island, l another island, g gold, f fog), with a ring of sea
     added around every island and enclosed gaps filled, so the sea is one body ships can cross */
  const kinds = ls => { const o = []; ls.forEach((l, r) => [...l].forEach((ch, c) => { if (ch !== "." && ch !== " ") o.push([c - (r - (r & 1)) / 2, r, ch]) })); return o };
  function seaMap(ls) {
    const h = kinds(ls), has = new Set(h.map(x => x[0] + "," + x[1]));
    for (const x of h.slice()) { if (x[2] === "~") continue; for (const d of DIRS) { const q = x[0] + d[0], r = x[1] + d[1], k = q + "," + r; if (!has.has(k)) { has.add(k); h.push([q, r, "~"]) } } }
    for (let added = true; added;) {
      added = false; const qs = h.map(x => x[0]), rs = h.map(x => x[1]);
      for (let r = Math.min(...rs); r <= Math.max(...rs); r++) for (let q = Math.min(...qs) - 2; q <= Math.max(...qs) + 2; q++) {
        const k = q + "," + r; if (has.has(k)) continue;
        if (DIRS.filter(d => has.has((q + d[0]) + "," + (r + d[1]))).length >= 4) { has.add(k); h.push([q, r, "~"]); added = true }
      }
    }
    return h;
  }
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
    horseshoe: { n: "Horseshoe", d: "A bay closed on three sides: two long arms reach out to sea.", h: rows(["xx...xx", "xx...xx", "xxx.xxx", ".xxxxx.", "..xxx.."]) },
    crossroads: { n: "Crossroads", d: "A long strip crossed by a short one. The middle is the place to be.", h: rows(["...xx...", "...xx...", "xxxxxxxx", "...xxx..", "...xx...", "...xx..."]) },
    butterfly: { n: "Butterfly", d: "Two wings joined by a narrow body.", h: rows(["x.....x", "xx...xx", "xxxxxxx", "xx...xx", "x.....x"]) },
    arrowhead: { n: "Arrowhead", d: "A sharp point of land with two wings trailing behind.", h: rows(["xx......", "xxx.....", ".xxxxx..", "..xxxxx.", "xxx.....", "xx......"]) },
    headland: { n: "Headland", d: "A round island with a thin cape reaching out to sea.", h: uniq([...disc([0, 0], 2).filter(h => !(h[0] === 2 && h[1] === -2) && !(h[0] === -2 && h[1] === 2)), [3, 0], [4, 0], [5, -1], [6, -1]]) },
    archipelago: { n: "Archipelago", d: "Three small islands tied together by single land bridges.", h: uniq([...disc([0, 0], 1), ...disc([4, -1], 1), ...disc([-1, 4], 1), [2, 0], [3, -1], [0, 2], [0, 3]]) },
    /* big islands for 5 and 6 players (30 hexes) */
    grand: { n: "Grand Isle", d: "The round island, grown for 5 or 6 players.", h: crow([3, 4, 5, 6, 5, 4, 3]), big: true },
    ring: { n: "Great Ring", d: "A wide ring of land around an open middle, for 5 or 6 players.", h: disc([0, 0], 3).filter(h => hdist(h, [0, 0]) > 1), big: true },
    reach: { n: "Long Reach", d: "Four long rows of land, for 5 or 6 players.", h: rows(["xxxxxxx", "xxxxxxxx", "xxxxxxx", "xxxxxxxx"]), big: true },
    chain: { n: "Island Chain", d: "Four islands linked by narrow land bridges, for 5 or 6 players.", h: uniq([...disc([0, 0], 1), ...disc([4, -1], 1), ...disc([-1, 4], 1), ...disc([3, 3], 1), [2, 0], [0, 2], [2, 2], [1, 2], [2, 1]]), big: true },
    gcrescent: { n: "Great Crescent", d: "A huge moon of land around a deep bay, for 5 or 6 players.", h: disc([0, 0], 4).filter(h => hdist(h, [-2, 1]) > 2 && h[1] <= 3 && h[1] >= -3), big: true },
    banks: { n: "Two Banks", d: "Two long banks of land with a river between, joined by two fords. For 5 or 6 players.", h: uniq(rows(["xxxxxxxx", "xxxxxxx.", "........", "xxxxxxxx", ".xxxxxxx"]).concat([[3, 2], [0, 2]])), big: true },
    /* Far Reaches (sea) scenarios: target = glory to win, bonus = glory for a settlement on a new island */
    horizons: { n: "New Horizons", d: "Start on the big home island; three islands and two gold fields wait across the sea.", sea: true, target: 13, bonus: 2, h: seaMap(["..hhh...ll.", ".hhhh..lgl.", ".hhhhh..ll.", ".hhhh......", "..hhh..~...", "......l....", "...ll.lg..."]) },
    fog: { n: "Into the Fog", d: "East of the home island lies unexplored fog: sail in to find land (and a resource for whoever finds it).", sea: true, target: 12, bonus: 1, h: seaMap(["..hhh.ffff.", ".hhhh~fffff", ".hhhhh~ffff", ".hhhh~fffff", "..hhh.ffff."]) },
    isles: { n: "Scattered Isles", d: "Four islands and a gold rock: start on any of them, earn glory for each island you reach later.", sea: true, target: 13, bonus: 2, h: seaMap([".hhh...hhh.", "hhhh...hhhh", ".hh..g..hh.", "...........", ".hh.....hh.", "hhhh...hhhh", ".hhh...hhh."]) },
    horizons56: { n: "New Horizons (5–6)", d: "New Horizons with a bigger home island and five islands, for 5 or 6 players.", sea: true, big: true, target: 13, bonus: 2, h: seaMap(["...hhhh....ll..", "..hhhhh...lgl..", "..hhhhhh...ll..", ".hhhhhhh.......", "..hhhhhh...l...", "..hhhhh...lll..", "...hhh.....g...", ".......l.......", "......llg..ll..", "...........l..."]) },
    fog56: { n: "Into the Fog (5–6)", d: "Into the Fog with a bigger home island and fog bank, for 5 or 6 players.", sea: true, big: true, target: 12, bonus: 1, h: seaMap(["...hhhh.fffff.", "..hhhhh~ffffff", "..hhhhhh~fffff", ".hhhhhhh~ffffff", "..hhhhhh~fffff", "..hhhhh~ffffff", "...hhhh.fffff."]) },
    isles56: { n: "Scattered Isles (5–6)", d: "Six islands and a gold rock, for 5 or 6 players.", sea: true, big: true, target: 13, bonus: 2, h: seaMap([".hhh...hhh...hhh.", "hhhh...hhhh..hhhh", ".hh..~..hh....hh.", ".....~~.g........", ".hh..~..hh....hh.", "hhhh...hhhh..hhhh", ".hhh...hhh...hhh."]) },
    gbutterfly: { n: "Great Butterfly", d: "Two broad wings joined by a narrow body, for 5 or 6 players.", h: rows(["x.....x", "xx...xx", "xxx.xxx", "xxxxxxx", "xxx.xxx", "xx...xx", "x.....x"]), big: true }
  };
  /* which maps suit a number of players: the big ones need 5 or 6 */
  const mapsFor = (n, sea) => Object.keys(LAYOUTS).filter(id => !!LAYOUTS[id].big === (n >= 5) && !!LAYOUTS[id].sea === !!sea);

  /* ---------- geometry: the hexes, their corners (vertices) and sides (edges) ---------- */
  function geometry(axial) {
    /* turn the island (in steps of 60 degrees) so its long side runs across the table */
    const span = a => { const x = a.map(([q, r]) => Math.sqrt(3) * (q + r / 2)), z = a.map(([, r]) => 1.5 * r); return (Math.max(...z) - Math.min(...z)) - .5 * (Math.max(...x) - Math.min(...x)) };
    let best = axial;
    for (let k = 1, a = axial; k < 3; k++) { a = a.map(([q, r, ...x]) => [-r, q + r, ...x]); if (span(a) < span(best) - .01) best = a }
    let hexes = best.map(([q, r, k]) => ({ q, r, k: k || "h", x: Math.sqrt(3) * (q + r / 2), z: 1.5 * r }));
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
    let coast = edges.map((e, i) => ({ i, e })).filter(o => o.e.hexes.length === 1)
      .map(o => ({ i: o.i, ang: Math.atan2(o.e.mz, o.e.mx) })).sort((a, b) => a.ang - b.ang).map(o => o.i);
    const sea = hexes.some(h => h.k !== "h");
    if (sea) {
      /* a sea map: docks go on the home islands' shore (between home land and sea), facing the sea */
      const home = hexes.filter(h => h.k === "h"), cx = home.reduce((a, h) => a + h.x, 0) / home.length, cz = home.reduce((a, h) => a + h.z, 0) / home.length;
      coast = edges.map((e, i) => ({ i, e })).filter(o => o.e.hexes.length === 2 && o.e.hexes.some(h => hexes[h].k === "h") && o.e.hexes.some(h => hexes[h].k === "~"))
        .map(o => { const sh = hexes[o.e.hexes.find(h => hexes[h].k === "~")], lh = hexes[o.e.hexes.find(h => hexes[h].k === "h")], dx = sh.x - lh.x, dz = sh.z - lh.z, l = Math.hypot(dx, dz); o.e.out = [dx / l, dz / l]; return { i: o.i, ang: Math.atan2(o.e.mz - cz, o.e.mx - cx) } })
        .sort((a, b) => a.ang - b.ang).map(o => o.i);
    }
    const size = Math.max(...verts.map(v => Math.hypot(v.x, v.z))), w = Math.max(...verts.map(v => Math.abs(v.x))), d = Math.max(...verts.map(v => Math.abs(v.z)));
    return { hexes, verts, edges, coast, size, w, d, sea };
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
  function tileMix(n, desK) {
    const des = desK || (n >= 22 ? 2 : 1), land = n - des, base = [["wood", 4], ["brick", 3], ["wool", 4], ["grain", 4], ["ore", 3]];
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
  /* how often a number comes up, out of 36 rolls */
  const PIPS = { 2: 1, 3: 2, 4: 3, 5: 4, 6: 5, 8: 5, 9: 4, 10: 3, 11: 2, 12: 1 };
  /* fair resources: every resource's share of production within 25% of its share of tiles, and every resource
     has at least one tile on a 5, 6, 8 or 9 (about a third of random boards pass) */
  function fairBoard(hexes) {
    const p = [0, 0, 0, 0, 0], c = [0, 0, 0, 0, 0], best = [0, 0, 0, 0, 0]; let tp = 0, tc = 0;
    for (const h of hexes) { if (!(h.t in TRES)) continue; const r = TRES[h.t], k = PIPS[h.num]; p[r] += k; c[r]++; tp += k; tc++; best[r] = Math.max(best[r], k) }
    return p.every((v, r) => Math.abs(v / tp - c[r] / tc) <= .25 * c[r] / tc) && best.every(b => b >= 4);
  }
  function makeBoard(rnd, g, fair) {
    const mix = tileMix(g.hexes.length);
    for (let tries = 0; tries < 4000; tries++) {
      const tiles = shuffle(mix.tiles.slice(), rnd);
      const nums = shuffle(mix.nums.slice(), rnd);
      const hexes = tiles.map(t => ({ t, num: t === "desert" ? 0 : nums.pop() }));
      /* the two strongest numbers (6 and 8) never sit next to each other */
      const hot = i => hexes[i].num === 6 || hexes[i].num === 8;
      if (g.hexes.some((h, i) => hot(i) && h.n.some(hot))) continue;
      if (fair && tries < 3000 && !fairBoard(hexes)) continue;
      return { hexes, ports: placeDocks(g, rnd) };
    }
    throw new Error("no board");
  }

  /* a Far Reaches board: fog hides land (2 in 3) or sea; deserts go on a home island; gold fields get mid numbers */
  function makeSeaBoard(rnd, g) {
    const H = g.hexes, fogLand = H.map(h => h.k === "f" && rnd() < .65);
    const isLandK = i => H[i].k === "h" || H[i].k === "l" || fogLand[i];
    const land = H.map((_, i) => i).filter(i => isLandK(i)), gold = H.map((_, i) => i).filter(i => H[i].k === "g");
    const mix = tileMix(land.length, H.filter(h => h.k === "h").length >= 30 ? 2 : 1);
    for (let tries = 0; tries < 4000; tries++) {
      const tiles = shuffle(mix.tiles.slice(), rnd), nums = shuffle(mix.nums.slice(), rnd);
      const hexes = H.map((h, i) => ({ t: "sea", num: 0, fog: h.k === "f" }));
      /* deserts on the home island, the rest shuffled over all land */
      const homes = shuffle(land.filter(i => H[i].k === "h"), rnd), rest = [];
      for (const t of tiles) { if (t === "desert" && homes.length) hexes[homes.pop()].t = "desert"; else rest.push(t) }
      const free = shuffle(land.filter(i => hexes[i].t === "sea"), rnd);
      free.forEach((i, k) => { hexes[i].t = rest[k]; hexes[i].num = nums.pop() });
      const gn = shuffle([4, 5, 9, 10, 3, 11], rnd); gold.forEach((i, k) => { hexes[i].t = "gold"; hexes[i].num = gn[k % gn.length] });
      const hot = i => hexes[i].num === 6 || hexes[i].num === 8;
      if (tries < 3000 && H.some((h, i) => hot(i) && h.n.some(hot))) continue;
      return { hexes, ports: placeDocks(g, rnd) };
    }
    throw new Error("no board");
  }
  /* which island each hex belongs to (land hexes joined by land; -1 for sea) */
  function islands(s) {
    const g = Gs(s), id = s.hexes.map(() => -1); let n = 0;
    s.hexes.forEach((h, i) => {
      if (h.t === "sea" || id[i] >= 0) return;
      const st = [i]; id[i] = n;
      while (st.length) { const c = st.pop(); for (const m of g.hexes[c].n) if (id[m] < 0 && s.hexes[m].t !== "sea") { id[m] = n; st.push(m) } }
      n++;
    });
    return id;
  }

  /* ---------- a new game ---------- */
  /* players: [{name, color}], opts: {board:'random'|'balanced', layout: id|'random', target, friendly, fair,
     exp: {orders, omens, council, guilds}} (our own expansions, see exp.js) */
  const X = () => root.HexExp;
  function newGame(players, opts, rand) {
    rand = rand || cryptoRand;
    opts = Object.assign({ board: "random", layout: "classic", target: 10, friendly: false, fair: false }, opts || {});
    const ex = opts.exp || {};
    opts.exp = { orders: !!ex.orders, omens: !!ex.omens, council: !!ex.council, guilds: !!ex.guilds, reaches: !!ex.reaches };
    /* commissions add glory, so the game goes one further */
    if (opts.exp.orders && !opts.targetSet) { opts.target = (opts.target | 0) + 1; opts.targetSet = true }
    const ids = Object.keys(LAYOUTS), n = players.length, big = n >= 5, sea = opts.exp.reaches, fit = mapsFor(n, sea);
    /* 5 or 6 players need a big island: a small map (or "random") becomes one of the big ones, and the other way round;
       Far Reaches plays on its sea scenarios (a scenario picked for the wrong number of players becomes its other size) */
    const twin = id => id && LAYOUTS[id] && LAYOUTS[id].sea ? (big ? id.replace(/56$/, "") + "56" : id.replace(/56$/, "")) : null;
    const layout = fit.includes(opts.layout) ? opts.layout : sea ? (fit.includes(twin(opts.layout)) ? twin(opts.layout) : fit[0])
      : LAYOUTS[opts.layout] && !LAYOUTS[opts.layout].sea ? (big ? "grand" : "classic") : opts.layout === "random" ? fit[Math.floor(rand() * fit.length)] : (big ? "grand" : "classic");
    const g = geoOf(layout), L = LAYOUTS[layout];
    const brand = opts.board === "balanced" ? rngFrom(20261203 + ids.indexOf(layout)) : rand;
    const board = L.sea ? makeSeaBoard(brand, g) : makeBoard(brand, g, !!opts.fair);
    /* a scenario sets its own glory to win (the lobby's choice moves it up or down from 10) */
    if (L.sea && !opts.seaSet) { opts.target = L.target + ((opts.target | 0) - 10) + (opts.exp.orders ? 1 : 0); opts.seaSet = true }
    const s = {
      v: 1, opts, n, layout, big,
      players: players.map((p, i) => ({ seat: i, name: p.name, color: p.color, res: [0, 0, 0, 0, 0], dev: [], knights: 0, left: { road: SUPPLY.road, stall: SUPPLY.stall, city: SUPPLY.city, ship: L.sea ? SUPPLY.ship : 0 },
        ivp: 0, isl: [], home: [], ovp: 0, ch: null, sig: false, free: { stall: 0, city: 0, coast: 0, ore: 0 }, rt: -1, gr: -1 })),
      hexes: board.hexes, ports: board.ports,
      robber: board.hexes.findIndex(h => h.t === "desert"),
      vert: g.verts.map(() => null),          /* {p, city} */
      edge: g.edges.map(() => -1),            /* owner seat */
      bank: Array(5).fill(Math.max(19, Math.round(board.hexes.filter(h => h.t !== "sea").length))),
      deck: shuffle(Object.entries(big ? DECK6 : DECK).flatMap(([k, c]) => Array(c).fill(k)), rand),
      sbp: null,                              /* 5-6 players: the special building phase between turns */
      phase: "setup", turn: 0, turnNo: 0, setup: { step: 0, order: [...Array(n).keys(), ...[...Array(n).keys()].reverse()], need: "stall", last: -1 },
      dice: null, discard: {}, steal: [], devPlayed: false, freeRoads: 0, afterRobber: "main",
      longest: { p: -1, len: 0 }, army: { p: -1, n: 0 }, trade: null, tradeId: 0, winner: -1, log: [["map", layout]],
      /* expansions */
      /* Far Reaches */
      ship: L.sea ? g.edges.map(() => -1) : null, pirate: -1, shipMoved: false, shipBuilt: [], gold: null, bonus: L.bonus || 0, isle: null,
      orders: null, ordered: false, omen: null, laws: [], lawDeck: null, propose: null, vote: null, voteId: 0, seven: false, draft: null, reroll: null
    };
    s.turn = s.setup.order[0];
    if (L.sea) {
      s.isle = islands(s);
      /* the pirate starts on the open sea, as far from the home islands as it gets */
      const homes = g.hexes.filter(h => h.k === "h");
      let best = -1, bd = -1; s.hexes.forEach((h, i) => { if (h.t !== "sea" || h.fog) return; const d = Math.min(...homes.map(o => Math.hypot(o.x - g.hexes[i].x, o.z - g.hexes[i].z))) + rand() * .5; if (d > bd) { bd = d; best = i } });
      s.pirate = best;
    }
    const E = opts.exp;
    if (E.orders) { const d = shuffle(X().orderDeck(), rand); s.orders = { deck: d, row: d.splice(0, 3) } }
    if (E.omens) s.omen = { deck: shuffle(X().omenDeck(), rand), cur: null, next: null, round: 0 };
    if (E.council) s.lawDeck = shuffle(Object.keys(X().LAWS), rand);
    if (E.guilds) {
      /* the draft: n + 2 characters face up (at most all 8), last seat picks first; then the usual setup */
      const offer = shuffle(X().ROSTER.slice(), rand).slice(0, Math.min(X().ROSTER.length, n + 2));
      s.draft = { offer, order: [...Array(n).keys()].reverse(), i: 0 };
      s.phase = "draft"; s.turn = s.draft.order[0];
    }
    return s;
  }

  /* ---------- helpers ---------- */
  const total = r => r.reduce((a, b) => a + b, 0);
  const has = (r, c) => c.every((v, i) => r[i] >= v);
  const pay = (s, p, c) => { for (let i = 0; i < RES; i++) { s.players[p].res[i] -= c[i]; s.bank[i] += c[i] } };
  const vpPublic = (s, p) => {
    let v = (s.players[p].ovp || 0) + (s.players[p].ivp || 0);
    s.vert.forEach(b => { if (b && b.p === p) v += b.city ? 2 : 1 });
    if (s.longest.p === p) v += 2; if (s.army.p === p) v += 2;
    return v;
  };
  /* ---------- expansion hooks: one place for every rule an omen, a law or a character can change ---------- */
  const lawOn = (s, id) => s.laws.includes(id);
  const omenIs = (s, id, r) => !!(s.omen && s.omen.cur && s.omen.cur.id === id && (r == null || s.omen.cur.r === r));
  const isCh = (s, p, c) => s.players[p].ch === c;
  /* what a build costs this player right now (the first road of a turn can be cheaper) */
  function costOf(s, p, kind) {
    const c = COST[kind].slice(), me = s.players[p];
    const less = (r, n) => { c[r] = Math.max(0, c[r] - n) };
    if (kind === "road") {
      if (lawOn(s, "code")) c[1]++;
      if (me.rt !== s.turnNo) { if (omenIs(s, "tailwind")) less(1, 1); if (isCh(s, p, "surveyor")) less(0, 1) }
    }
    if (kind === "stall" && lawOn(s, "homestead")) less(2, 1);
    if (kind === "city") { if (omenIs(s, "boom")) less(4, 1); if (isCh(s, p, "smith")) less(3, 1); if (me.free.ore) c[3] = 0 }
    if (kind === "dev") { if (omenIs(s, "fair")) less(2, 1); if (lawOn(s, "luxury")) c[4]++; if (isCh(s, p, "scholar")) less(2, 1) }
    return c;
  }
  const costs = (s, p) => ({ road: costOf(s, p, "road"), stall: costOf(s, p, "stall"), city: costOf(s, p, "city"), dev: costOf(s, p, "dev"), ship: costOf(s, p, "ship") });
  const handLimit = s => lawOn(s, "harvest") ? 9 : HAND_LIMIT;
  const round = s => Math.floor(Math.max(0, s.turnNo - 1) / s.n);
  const vpTotal = (s, p) => vpPublic(s, p) + s.players[p].dev.filter(d => d.k === "vp").length;
  /* a corner is free for a building: empty, and no building on any neighbouring corner */
  /* Far Reaches: what each hex is right now (fog hides land or sea until someone reaches it) */
  const hexLand = (s, h) => !s.hexes[h].fog && s.hexes[h].t !== "sea";
  const hexWet = (s, h) => s.hexes[h].fog || s.hexes[h].t === "sea";
  const vertLand = (s, v) => Gs(s).verts[v].hexes.some(h => hexLand(s, h));
  const edgeFree = (s, e) => s.edge[e] === -1 && (!s.ship || s.ship[e] === -1);
  const roadable = (s, e) => !s.ship || Gs(s).edges[e].hexes.some(h => hexLand(s, h));
  const pirateEdge = (s, e) => s.pirate >= 0 && Gs(s).edges[e].hexes.includes(s.pirate);
  const shippable = (s, e) => !!s.ship && Gs(s).edges[e].hexes.some(h => hexWet(s, h)) && !pirateEdge(s, e);
  const vertFree = (s, v) => !s.vert[v] && Gs(s).verts[v].adj.every(a => !s.vert[a]) && (!s.ship || vertLand(s, v));
  /* setup on a sea map: only on the home islands */
  const setupSpot = (s, v) => vertFree(s, v) && (!s.ship || Gs(s).verts[v].hexes.some(h => Gs(s).hexes[h].k === "h" && hexLand(s, h)));
  const touchesOwnRoad = (s, p, v) => Gs(s).verts[v].edges.some(e => s.edge[e] === p || (s.ship && s.ship[e] === p));
  /* a ship goes on a sea edge next to your building, or next to your ship (not through someone else's building) */
  function shipOk(s, p, e) {
    if (!s.ship || !edgeFree(s, e) || !shippable(s, e)) return false;
    const ed = Gs(s).edges[e];
    return [ed.a, ed.b].some(v => { const b = s.vert[v]; if (b) return b.p === p; return Gs(s).verts[v].edges.some(x => x !== e && s.ship[x] === p) });
  }
  /* the ship at the open end of a line (nothing of yours on one of its ends) may move once per turn */
  function shipMovable(s, p, e) {
    if (!s.ship || s.ship[e] !== p || s.shipBuilt.includes(e) || pirateEdge(s, e)) return false;
    const ed = Gs(s).edges[e];
    return [ed.a, ed.b].some(v => !(s.vert[v] && s.vert[v].p === p) && !Gs(s).verts[v].edges.some(x => x !== e && s.ship[x] === p));
  }
  function shipTargets(s, p, from) {
    s.ship[from] = -1; const out = Gs(s).edges.map((_, e) => e).filter(e => e !== from && shipOk(s, p, e)); s.ship[from] = p;
    return out;
  }
  /* a road or ship next to fog turns it over; land found pays its finder one of its resource */
  function reveal(s, p, e) {
    for (const h of Gs(s).edges[e].hexes) {
      const x = s.hexes[h]; if (!x.fog) continue;
      x.fog = false; s.revealed = true;
      let got = -1; if (x.t in TRES && s.bank[TRES[x.t]]) { got = TRES[x.t]; s.bank[got]--; s.players[p].res[got]++ }
      s.log.push(["reveal", p, h, x.t, got]);
    }
  }
  /* glory for a settlement on an island you didn't start on (once per island) */
  function isleBonus(s, p, v) {
    if (!s.isle || !s.bonus) return;
    const me = s.players[p];
    for (const h of Gs(s).verts[v].hexes) {
      const id = s.isle[h]; if (id < 0 || !hexLand(s, h) || me.home.includes(id) || me.isl.includes(id)) continue;
      me.isl.push(id); me.ivp += s.bonus; s.log.push(["isle", p, id, s.bonus]); return;
    }
  }
  function roadOk(s, p, e, setupFrom) {
    if (!edgeFree(s, e) || !roadable(s, e)) return false;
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
    const base = omenIs(s, "festival") || lawOn(s, "freeports") || isCh(s, p, "quartermaster") ? 3 : 4, nav = isCh(s, p, "quartermaster");
    const r = [base, base, base, base, base];
    for (const pt of s.ports) {
      const e = Gs(s).edges[pt.e];
      if ([e.a, e.b].some(v => s.vert[v] && s.vert[v].p === p)) { if (pt.type === -1) for (let i = 0; i < RES; i++) r[i] = Math.min(r[i], nav ? 2 : 3); else r[pt.type] = 2 }
    }
    /* the navigator's first bank trade of a turn is at most 3:1 */
    if (isCh(s, p, "navigator") && s.players[p].bt !== s.turnNo) for (let i = 0; i < RES; i++) r[i] = Math.min(r[i], 3);
    /* the quartermaster: 2:1 on whatever the bank has most of; its move: 2:1 on everything for the rest of the turn */
    if (isCh(s, p, "quartermaster")) { const m = Math.max(...s.bank); if (m > 0) s.bank.forEach((n, i) => { if (n === m) r[i] = Math.min(r[i], 2) }) }
    if (s.players[p].qt === s.turnNo) for (let i = 0; i < RES; i++) r[i] = Math.min(r[i], 2);
    return r;
  }
  /* the longest continuous road for a player (opponent buildings break it) */
  /* roads and ships count together, but a route only changes between road and ship at your own building */
  function longestRoad(s, p) {
    let best = 0;
    const kind = Gs(s).edges.map((e, i) => s.edge[i] === p ? 1 : s.ship && s.ship[i] === p ? 2 : 0);
    const walk = (v, used, len, last) => {
      best = Math.max(best, len);
      const b = s.vert[v];
      if (len > 0 && b && b.p !== p) return;
      for (const e of Gs(s).verts[v].edges) {
        const k = kind[e]; if (!k || used.has(e)) continue;
        if (len > 0 && k !== last && !(b && b.p === p)) continue;
        used.add(e); const ed = Gs(s).edges[e]; walk(ed.a === v ? ed.b : ed.a, used, len + 1, k); used.delete(e);
      }
    };
    Gs(s).edges.forEach((e, i) => { if (kind[i]) { walk(e.a, new Set(), 0, 0); walk(e.b, new Set(), 0, 0) } });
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
  const riders = (s, p) => s.players[p].knights * (lawOn(s, "charter") ? 2 : 1);
  function updateArmy(s, p) {
    const k = riders(s, p);
    if (k >= (isCh(s, p, "marshal") ? 2 : 3) && k > s.army.n && s.army.p !== p) { const was = s.army.p; s.army = { p, n: k }; s.log.push(["army", p, was]) }
    else if (s.army.p === p) s.army.n = k;
  }
  function checkWin(s) {
    const p = s.turn;
    if (s.phase !== "over" && s.phase !== "sbp" && vpTotal(s, p) >= s.opts.target) { s.phase = "over"; s.winner = p; s.log.push(["win", p, vpTotal(s, p)]) }
  }
  function produce(s, roll, roller) {
    const want = s.players.map(() => [0, 0, 0, 0, 0]);
    const gold = {};
    s.hexes.forEach((h, hi) => {
      if (h.num !== roll || h.fog) return;
      if (h.t === "gold") {
        /* a gold field pays any resource: each building's owner picks */
        if (hi === s.robber) return;
        for (const v of Gs(s).hexes[hi].v) { const b = s.vert[v]; if (b) gold[b.p] = (gold[b.p] || 0) + (b.city ? 2 : 1) }
        return;
      }
      const r = TRES[h.t];
      if (hi === s.robber) {
        /* the shepherd still gets 1 from a blocked tile */
        const got = new Set(); for (const v of Gs(s).hexes[hi].v) { const b = s.vert[v]; if (b && isCh(s, b.p, "shepherd") && !got.has(b.p)) { got.add(b.p); want[b.p][r] += 1 } }
        return;
      }
      if (omenIs(s, "short", r)) return;
      const mul = omenIs(s, "bumper", r) ? 2 : 1;
      for (const v of Gs(s).hexes[hi].v) { const b = s.vert[v]; if (b) want[b.p][r] += (b.city ? 2 : 1) * mul }
    });
    const before = s.players.map(q => total(q.res));
    for (let r = 0; r < RES; r++) {
      const takers = want.map((w, p) => w[r] ? p : -1).filter(p => p >= 0), need = takers.reduce((a, p) => a + want[p][r], 0);
      if (!need) continue;
      /* the bank runs short: nobody gets it, unless only one player is owed (they get what's left) */
      if (need > s.bank[r] && takers.length > 1) { s.log.push(["short", r]); continue }
      for (const p of takers) { const got = Math.min(want[p][r], s.bank[r]); s.bank[r] -= got; s.players[p].res[r] += got; if (got) s.log.push(["prod", p, r, got]) }
    }
    if (Object.keys(gold).length) { s.gold = gold; for (const p of Object.keys(gold)) s.log.push(["goldfind", +p, gold[p]]) }
    /* the gambler: once per round, a roll that gives them nothing gives them 1 card (what the bank has most of) */
    s.players.forEach((q, p) => {
      if (q.ch !== "gambler" || p !== roller || total(q.res) > before[p] || (s.gold && s.gold[p])) return;
      const r = s.bank.indexOf(Math.max(...s.bank)); if (!s.bank[r]) return;
      s.bank[r]--; q.res[r]++; q.gr = round(s); s.log.push(["luck", p, r]);
    });
  }
  function nextTurn(s, rand) {
    s.turn = (s.turn + 1) % s.n; s.turnNo++; s.phase = "roll"; s.dice = null; s.devPlayed = false; s.trade = null; s.freeRoads = 0; s.sbp = null; s.ordered = false; s.reroll = null; s.shipMoved = false; s.shipBuilt = [];
    if (s.turn === 0) omenStep(s, rand);   /* a new round: the forecast comes true */
    checkWin(s);   /* points built in the special building phase count from your own turn */
  }
  /* ---------- Omens: the forecast becomes this round's omen, and a new forecast is drawn ---------- */
  function omenStep(s, rand) {
    const O = s.omen; if (!O) return;
    rand = rand || cryptoRand;
    const draw = () => { if (!O.deck.length) O.deck = shuffle(X().omenDeck(), rand); return O.deck.pop() };
    O.cur = O.next || draw(); O.next = draw(); O.round++;
    s.log.push(["omen", O.cur.id, O.cur.r == null ? -1 : O.cur.r]);
    if (O.cur.id === "migration") { const d = s.hexes.findIndex(h => h.t === "desert"); if (d >= 0 && d !== s.robber) { s.robber = d; s.log.push(["robber", -1, d]) } }
    if (O.cur.id === "tax") {
      const counts = s.players.map(q => total(q.res)), poor = counts.indexOf(Math.min(...counts));
      s.players.forEach((q, p) => { if (p !== poor && counts[p] >= 8) { const bag = q.res.flatMap((c, i) => Array(c).fill(i)), r = bag[Math.floor(rand() * bag.length)]; q.res[r]--; s.players[poor].res[r]++; s.log.push(["tax", p, poor]) } });
    }
  }
  /* ---------- after the robber: back to the turn, or (the Council) the roller puts a law to the vote ---------- */
  function robberDone(s, rand) {
    s.phase = s.afterRobber;
    if (!s.seven) return;
    s.seven = false;
    if (!s.lawDeck || s.afterRobber !== "main") return;
    rand = rand || cryptoRand;
    let pool = s.lawDeck.filter(l => !s.laws.includes(l));
    if (pool.length < 2) { s.lawDeck = shuffle(Object.keys(X().LAWS), rand); pool = s.lawDeck.filter(l => !s.laws.includes(l)) }
    s.propose = { opts: pool.slice(0, 2) }; s.phase = "propose";
  }
  function resolveVote(s) {
    const V = s.vote; let yes = 0, no = 0;
    for (const k of Object.keys(V.votes)) { const b = V.votes[k]; if (b.side === "yes") yes += b.n; else no += b.n }
    const pass = yes > no; let out = null;
    s.lawDeck = s.lawDeck.filter(l => l !== V.law);
    if (pass) { s.laws.push(V.law); if (s.laws.length > 2) { out = s.laws.shift(); s.lawDeck.push(out) } }
    else s.lawDeck.push(V.law);
    s.lastVote = { law: V.law, yes, no, pass, out, who: Object.assign({}, V.votes) };
    s.log.push(["law", V.law, yes, no, pass ? 1 : 0, out]);
    s.vote = null; s.phase = "main";
    if (pass && V.law === "curfew") s.trade = null;
    s.players.forEach((_, p) => updateArmy(s, p));
  }
  const coastal = (s, v) => Gs(s).verts[v].edges.some(e => Gs(s).edges[e].hexes.length === 1);
  /* a commission's condition */
  function orderOk(s, p, o) {
    const me = s.players[p];
    if (o.cond === "fewest" && vpPublic(s, p) > Math.min(...s.players.map((_, q) => vpPublic(s, q)))) return "Only for whoever has the least glory.";
    if (o.cond === "nocity" && s.vert.some(b => b && b.p === p && b.city)) return "Only before your first city.";
    if (o.cond === "dock" && !s.ports.some(pt => { const e = Gs(s).edges[pt.e]; return [e.a, e.b].some(v => s.vert[v] && s.vert[v].p === p) })) return "Only with a dock.";
    if (o.rw === "vp" && me.ovp >= 2) return "You already have 2 glory from orders.";
    if (o.rw === "dev" && !s.deck.length) return "The deck is empty.";
    if (o.rw === "stall" && !me.left.stall) return "You have no buildings left.";
    if (o.rw === "city" && (!me.left.city || !s.vert.some(b => b && b.p === p && !b.city))) return "You need a building to upgrade.";
    if (o.rw === "roads" && !me.left.road) return "You have no roads left.";
    return "";
  }
  /* 5-6 players: after a turn ends, everyone else in turn may build (roads, buildings, cards) but not trade or play cards */
  const building = s => s.phase === "main" || s.phase === "sbp";
  function robberTargets(s) {
    const pirate = s.ship ? s.hexes.map((_, i) => i).filter(i => i !== s.pirate && s.hexes[i].t === "sea" && !s.hexes[i].fog) : [];
    return landTargets(s).concat(pirate);
  }
  function landTargets(s) {
    let opts = s.hexes.map((_, i) => i).filter(i => i !== s.robber && (!s.ship || hexLand(s, i)));
    if (lawOn(s, "farmland")) { const ok = opts.filter(i => s.hexes[i].num !== 6 && s.hexes[i].num !== 8); if (ok.length) opts = ok }
    if (s.opts.friendly) {
      const ok = opts.filter(i => !Gs(s).hexes[i].v.some(v => s.vert[v] && s.vert[v].p !== s.turn && vpPublic(s, s.vert[v].p) <= 2));
      if (ok.length) opts = ok;
    }
    return opts;
  }
  function victims(s, h) {
    const set = new Set();
    if (lawOn(s, "amnesty")) return [];
    if (s.ship && s.hexes[h].t === "sea") { for (const e of Gs(s).hexes[h].e) { const o = s.ship[e]; if (o >= 0 && o !== s.turn && total(s.players[o].res) > 0 && !isCh(s, o, "shepherd")) set.add(o) } return [...set] }
    for (const v of Gs(s).hexes[h].v) { const b = s.vert[v]; if (b && b.p !== s.turn && total(s.players[b.p].res) > 0 && !isCh(s, b.p, "shepherd")) set.add(b.p) }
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
  const resArr = a => Array.isArray(a) && a.length === RES && a.every(x => Number.isInteger(x) && x >= 0 && x <= 99);

  /* ---------- actions ---------- */
  /* apply(state, seat, action, rand) -> error string, or "" when done. Mutates state; new log lines are appended. */
  /* undo: the last building you placed can be taken back, as long as nothing else has happened since
     (no roll, trade, card, or the next player's turn) and it didn't win the game */
  const UNDOABLE = { place: 1, road: 1, stall: 1, city: 1, ship: 1, moveship: 1 };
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
    s.revealed = false;
    const err = apply0(s, p, a, rand);
    if (!err && s.revealed) { s.undo = null; return "" }    /* fog turned over: no taking that back */
    if (!err && a.k !== "roll" && a.k !== "sig" && a.k !== "vote" && a.k !== "accept" && a.k !== "decline") s.reroll = null;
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
    /* the host closes a vote that's taking too long: missing votes count as none */
    if (a.k === "closevote") { if (p !== -1 || s.phase !== "vote" || !s.vote || a.id !== s.vote.id) return "No vote."; resolveVote(s); return "" }
    if (!s.players[p]) return "Unknown player.";
    const me = s.players[p], mine = p === s.turn;
    /* Far Reaches: a gold field's owners pick their resources */
    if (a.k === "gold") {
      const need = s.gold && s.gold[p];
      if (s.phase !== "gold" || !need) return "Nothing to pick.";
      const n = Math.min(need, total(s.bank));
      if (!resArr(a.res) || total(a.res) !== n || !has(s.bank, a.res)) return `Pick ${n} resources the bank has.`;
      for (let r = 0; r < RES; r++) { s.bank[r] -= a.res[r]; me.res[r] += a.res[r] }
      delete s.gold[p]; s.log.push(["gold", p, a.res]);
      if (!Object.keys(s.gold).length) { s.gold = null; s.phase = "main" }
      return "";
    }
    /* the Council: everyone votes at once, in secret, by spending cards (none is allowed) */
    if (a.k === "vote") {
      const V = s.vote;
      if (s.phase !== "vote" || !V || a.id !== V.id) return "There's no vote on.";
      if (V.votes[p]) return "You've already voted.";
      if (a.side !== "yes" && a.side !== "no") return "Vote yes or no.";
      if (!resArr(a.res) || !has(me.res, a.res)) return "You don't have those cards.";
      pay(s, p, a.res); V.votes[p] = { side: a.side, n: total(a.res) };
      s.log.push(["voted", p]);
      if (Object.keys(V.votes).length === s.n) resolveVote(s);
      return "";
    }

    /* things anyone may do at any time */
    if (a.k === "discard") {
      const need = s.discard[p];
      if (s.phase !== "discard" || !need) return "Nothing to discard.";
      if (!resArr(a.res) || total(a.res) !== need || !has(me.res, a.res)) return `Discard exactly ${need} cards you have.`;
      pay(s, p, a.res); delete s.discard[p]; s.log.push(["discard", p, need]);
      if (!Object.keys(s.discard).length) { if (s.calm) { s.calm = false; robberDone(s, rand) } else s.phase = "robber" }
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
      case "pick": {                                      /* Guild Masters: draft a character */
        const D = s.draft;
        if (s.phase !== "draft" || !D) return "Not now.";
        if (!D.offer.includes(a.c)) return "Pick one of the characters on offer.";
        me.ch = a.c; D.offer = D.offer.filter(c => c !== a.c); s.log.push(["pick", p, a.c]);
        if (++D.i < D.order.length) s.turn = D.order[D.i];
        else { s.phase = "setup"; s.turn = s.setup.order[0] }
        return "";
      }
      case "fulfil": {                                    /* Commissions */
        if (!s.orders || s.phase !== "main") return "Not now.";
        if (s.ordered) return "One order per turn.";
        const o = s.orders.row[a.i];
        if (!o) return "That order is gone.";
        const why = orderOk(s, p, o); if (why) return why;
        if (!has(me.res, o.cost)) return "You don't have the cards for that order.";
        if (o.rw === "pick3") { if (!resArr(a.pick) || total(a.pick) !== 3) return "Pick 3 resources."; if (!has(s.bank, a.pick)) return "The bank doesn't have those." }
        pay(s, p, o.cost); s.ordered = true;
        s.orders.row[a.i] = s.orders.deck.pop() || null;
        s.log.push(["order", p, o.rw, o.cost]);
        if (o.rw === "vp") me.ovp++;
        else if (o.rw === "pick3") for (let r = 0; r < RES; r++) { s.bank[r] -= a.pick[r]; me.res[r] += a.pick[r] }
        else if (o.rw === "dev") me.dev.push({ k: s.deck.pop(), t: s.turnNo });
        else if (o.rw === "stall") me.free.stall++;
        else if (o.rw === "city") me.free.city++;
        else if (o.rw === "roads") { s.freeRoads = Math.min(2, me.left.road); s.phase = "roads"; if (!Gs(s).edges.some((_, e) => roadOk(s, p, e))) { s.freeRoads = 0; s.phase = "main" } }
        checkWin(s);
        return "";
      }
      case "propose": {                                   /* the Council: the roller picks a law to vote on */
        if (s.phase !== "propose" || !s.propose) return "Not now.";
        const law = s.propose.opts[a.i]; if (!law) return "Pick one of the two laws.";
        s.vote = { law, id: ++s.voteId, from: p, votes: {} }; s.propose = null; s.phase = "vote";
        s.log.push(["propose", p, law]);
        return "";
      }
      case "sig": {                                       /* Guild Masters: the once-per-game move */
        if (!me.ch || me.sig) return "You've used your move.";
        const c = me.ch;
        if (c === "gambler") {
          const R0 = s.reroll; if (!R0 || R0.p !== p || s.phase !== "main") return "Use it straight after rolling.";
          s.players.forEach((q, i) => { q.res = R0.res[i].slice() }); s.bank = R0.bank.slice(); s.reroll = null; me.sig = true;
          s.log.push(["sig", p, c]); s.phase = "roll";
          return apply0(s, p, { k: "roll" }, rand);
        }
        if (s.phase !== "main") return "Use it during your turn, after rolling.";
        if (c === "quartermaster") me.qt = s.turnNo;
        else if (c === "surveyor") {
          if (!me.left.road || !Gs(s).edges.some((_, e) => roadOk(s, p, e))) return "There's nowhere to build.";
          s.freeRoads = Math.min(2, me.left.road); s.phase = "roads";
        } else if (c === "shepherd") {
          const d = s.hexes.findIndex(h => h.t === "desert"); if (d < 0 || d === s.robber) return "It's already home.";
          s.robber = d; s.log.push(["robber", p, d]);
        } else if (c === "scholar") { if (!s.deck.length) return "The deck is empty."; me.dev.push({ k: s.deck.pop(), t: s.turnNo }) }
        else if (c === "smith") { if (!me.left.city || !s.vert.some(b => b && b.p === p && !b.city)) return "You need a building to upgrade."; me.free.ore = 1 }
        else if (c === "navigator") { if (!me.left.stall || !Gs(s).verts.some((_, v) => vertFree(s, v) && coastal(s, v))) return "There's no free spot by the coast."; me.free.coast++ }
        else if (c === "marshal") {
          const mine0 = vpPublic(s, p), from = s.players.map((_, i) => i).filter(i => i !== p && vpPublic(s, i) > mine0 && total(s.players[i].res));
          if (!from.length) return "Nobody has more glory and cards than you.";
          for (const v of from) stealFrom(s, v, rand);
        } else return "Unknown move.";
        me.sig = true; s.log.push(["sig", p, c]); checkWin(s);
        return "";
      }
      case "ship": {                                      /* Far Reaches: a ship (free in the free-roads phase) */
        const free = s.phase === "roads" && s.freeRoads > 0, sc = costOf(s, p, "ship");
        if (!s.ship) return "There's no sea in this game.";
        if (!building(s) && !free) return "Not now.";
        if (!me.left.ship) return "You're out of those.";
        if (!free && !has(me.res, sc)) return "You need more resources.";
        if (!Number.isInteger(a.e) || !Gs(s).edges[a.e] || !shipOk(s, p, a.e)) return "You can't sail there.";
        if (!free) pay(s, p, sc);
        s.ship[a.e] = p; me.left.ship--; s.shipBuilt.push(a.e); s.log.push(["build", p, "ship", a.e]);
        reveal(s, p, a.e);
        if (free && (--s.freeRoads === 0 || (!Gs(s).edges.some((_, x) => roadOk(s, p, x)) && !Gs(s).edges.some((_, x) => shipOk(s, p, x))))) { s.freeRoads = 0; s.phase = "main" }
        updateLongest(s); checkWin(s);
        return "";
      }
      case "moveship": {
        if (!s.ship || s.phase !== "main") return "Not now.";
        if (s.shipMoved) return "You've already moved a ship this turn.";
        if (!Number.isInteger(a.from) || !shipMovable(s, p, a.from)) return "Only the ship at the open end of a line can move (not one built this turn, or next to the pirate).";
        if (!Number.isInteger(a.to) || !shipTargets(s, p, a.from).includes(a.to)) return "It can't go there.";
        s.ship[a.from] = -1; s.ship[a.to] = p; s.shipMoved = true; s.log.push(["moveship", p, a.from, a.to]);
        reveal(s, p, a.to); updateLongest(s); checkWin(s);
        return "";
      }
      case "place": {                                     /* setup: a building then a road */
        if (s.phase !== "setup" || s.setup.need !== "stall") return "Not now.";
        if (!Number.isInteger(a.v) || !Gs(s).verts[a.v] || !setupSpot(s, a.v)) return "You can't build there.";
        s.vert[a.v] = { p, city: false }; me.left.stall--; s.setup.need = "road"; s.setup.last = a.v;
        if (s.isle) for (const h of Gs(s).verts[a.v].hexes) if (s.isle[h] >= 0 && !me.home.includes(s.isle[h])) me.home.push(s.isle[h]);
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
          s.edge[a.e] = p; me.left.road--; s.log.push(["build", p, "road", a.e]); if (s.ship) reveal(s, p, a.e);
          s.setup.step++; s.setup.need = "stall";
          if (s.setup.step >= s.setup.order.length) { s.phase = "roll"; s.turn = 0; s.turnNo = 1; omenStep(s, rand) }
          else s.turn = s.setup.order[s.setup.step];
          return "";
        }
        const free = s.phase === "roads" && s.freeRoads > 0, rc = costOf(s, p, "road");
        if (!building(s) && !free) return "Not now.";
        if (!me.left.road) return "You're out of bridges.";
        if (!free && !has(me.res, rc)) return "You need more resources.";
        if (!Number.isInteger(a.e) || !Gs(s).edges[a.e] || !roadOk(s, p, a.e)) return "You can't build there.";
        if (!free) { pay(s, p, rc); me.rt = s.turnNo }
        s.edge[a.e] = p; me.left.road--; s.log.push(["build", p, "road", a.e]);
        if (s.ship) reveal(s, p, a.e);
        if (free && (--s.freeRoads === 0 || !me.left.road || !Gs(s).edges.some((_, x) => roadOk(s, p, x)))) { s.freeRoads = 0; s.phase = "main" }
        updateLongest(s); checkWin(s);
        return "";
      }
      case "stall": {
        if (!building(s)) return "Not now.";
        if (!me.left.stall) return "You're out of buildings of that kind.";
        if (!Number.isInteger(a.v) || !Gs(s).verts[a.v]) return "You can't build there.";
        const sc = costOf(s, p, "stall"), normal = stallOk(s, p, a.v), coast = me.free.coast > 0 && vertFree(s, a.v) && coastal(s, a.v);
        if (!normal && !coast) return "You can't build there.";
        /* a free building (an order) can go anywhere you could normally build; the navigator's coast spot is paid for */
        if (normal && me.free.stall > 0) me.free.stall--;
        else if (!has(me.res, sc)) return "You need more resources.";
        else { pay(s, p, sc); if (!normal) me.free.coast-- }
        s.vert[a.v] = { p, city: false }; me.left.stall--;
        s.log.push(["build", p, "stall", a.v]); isleBonus(s, p, a.v); updateLongest(s); checkWin(s);
        return "";
      }
      case "city": {
        if (!building(s)) return "Not now.";
        if (!me.left.city) return "You're out of those.";
        const cc = costOf(s, p, "city");
        if (!me.free.city && !has(me.res, cc)) return "You need more resources.";
        if (!Number.isInteger(a.v) || !Gs(s).verts[a.v] || !cityOk(s, p, a.v)) return "Upgrade one of your own buildings.";
        if (me.free.city) me.free.city--; else { pay(s, p, cc); if (me.free.ore) me.free.ore-- }
        s.vert[a.v].city = true; me.left.city--; me.left.stall++;
        s.log.push(["build", p, "city", a.v]); checkWin(s);
        return "";
      }
      case "buy": {
        if (!building(s)) return "Not now.";
        if (!s.deck.length) return "The deck is empty.";
        const dc = costOf(s, p, "dev");
        if (!has(me.res, dc)) return "You need more resources.";
        pay(s, p, dc); const k = s.deck.pop(); me.dev.push({ k, t: s.turnNo });
        s.log.push(["buy", p, k]); checkWin(s);
        return "";
      }
      case "roll": {
        if (s.phase !== "roll") return "Not now.";
        const d = [1 + Math.floor(rand() * 6), 1 + Math.floor(rand() * 6)], sum = d[0] + d[1];
        s.dice = d; s.log.push(["roll", p, d[0], d[1]]);
        if (sum === 7) {
          s.seven = true; s.afterRobber = "main"; s.calm = omenIs(s, "calm");
          if (lawOn(s, "tithe")) s.players.forEach((q, i) => { if (total(q.res) >= 5) { const bag = q.res.flatMap((c, r) => Array(c).fill(r)), r = bag[Math.floor(rand() * bag.length)]; q.res[r]--; s.bank[r]++; s.log.push(["tithe", i]) } });
          s.discard = {};
          s.players.forEach((q, i) => { const t = total(q.res); if (t > handLimit(s)) s.discard[i] = Math.floor(t / 2) });
          if (Object.keys(s.discard).length) s.phase = "discard";
          else if (s.calm) { s.calm = false; robberDone(s, rand) }
          else s.phase = "robber";
        } else {
          /* the gambler may roll again: remember the hands from before the payout */
          if (isCh(s, p, "gambler") && !me.sig) s.reroll = { p, res: s.players.map(q => q.res.slice()), bank: s.bank.slice() };
          produce(s, sum, p); s.phase = s.gold ? "gold" : "main";
        }
        return "";
      }
      case "robber": {
        if (s.phase !== "robber") return "Not now.";
        if (!robberTargets(s).includes(a.h)) return "Pick another tile.";
        if (s.ship && s.hexes[a.h].t === "sea") { s.pirate = a.h; s.log.push(["pirate", p, a.h]) }
        else { s.robber = a.h; s.log.push(["robber", p, a.h]) }
        const vs = victims(s, a.h);
        if (vs.length === 1) { stealFrom(s, vs[0], rand); if (isCh(s, p, "marshal")) stealFrom(s, vs[0], rand); robberDone(s, rand) }
        else if (vs.length > 1) { s.steal = vs; s.phase = "steal" }
        else robberDone(s, rand);
        return "";
      }
      case "steal": {
        if (s.phase !== "steal" || !s.steal.includes(a.p)) return "Pick someone next to that tile.";
        stealFrom(s, a.p, rand); if (isCh(s, p, "marshal")) stealFrom(s, a.p, rand); s.steal = []; robberDone(s, rand);
        return "";
      }
      case "play": {
        if (s.devPlayed) return "You've already played a card this turn.";
        if (s.phase !== "main" && !(s.phase === "roll" && a.card === "knight")) return "Not now.";
        const i = me.dev.findIndex(d => d.k === a.card && d.k !== "vp" && (d.t < s.turnNo || (d.k === "knight" && isCh(s, p, "marshal"))));
        if (i < 0) return "You can't play that card now (cards can't be played the turn you buy them).";
        if (a.card === "plenty") { if (!Number.isInteger(a.r1) || !Number.isInteger(a.r2) || a.r1 < 0 || a.r1 > 4 || a.r2 < 0 || a.r2 > 4) return "Pick two resources."; const need = [0, 0, 0, 0, 0]; need[a.r1]++; need[a.r2]++; if (!has(s.bank, need)) return "The bank doesn't have those." }
        if (a.card === "monopoly" && (!Number.isInteger(a.r) || a.r < 0 || a.r > 4)) return "Pick a resource.";
        me.dev.splice(i, 1); s.devPlayed = true; s.log.push(["play", p, a.card]);
        if (a.card === "knight") {
          me.knights++; updateArmy(s, p);
 s.afterRobber = s.phase === "roll" ? "roll" : "main"; s.phase = "robber"
        }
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
        me.res[a.give] -= rate; s.bank[a.give] += rate; s.bank[a.get]--; me.res[a.get]++; me.bt = s.turnNo;
        s.log.push(["bank", p, a.give, rate, a.get]);
        return "";
      }
      case "offer": {
        if (s.phase !== "main") return "Not now.";
        if (lawOn(s, "curfew")) return "Curfew: no trading between players.";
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
        } else nextTurn(s, rand);
        return "";
      }
      case "pass": {                                      /* done with the special building phase */
        if (s.phase !== "sbp") return "Not now.";
        const b = s.sbp; b.i++;
        if (b.i < b.order.length) { s.turn = b.order[b.i]; s.log.push(["sbp", s.turn]) }
        else { s.turn = b.from; nextTurn(s, rand) }
        return "";
      }
    }
    return "Unknown action.";
  }

  /* ---------- what a player can do right now (for highlighting) ---------- */
  function legal(s, p) {
    const me = s.players[p], out = { stall: [], road: [], city: [], robber: [], ship: [], moves: null };
    if (s.phase === "over") return out;
    if (p !== s.turn) return out;
    if (s.phase === "setup") {
      if (s.setup.need === "stall") out.stall = Gs(s).verts.map((_, v) => v).filter(v => setupSpot(s, v));
      else out.road = Gs(s).edges.map((_, e) => e).filter(e => roadOk(s, p, e, s.setup.last));
      return out;
    }
    if (s.phase === "robber") { out.robber = robberTargets(s); return out }
    if (s.ship && (s.phase === "roads" || (building(s) && has(me.res, costOf(s, p, "ship")) && me.left.ship))) out.ship = me.left.ship ? Gs(s).edges.map((_, e) => e).filter(e => shipOk(s, p, e)) : [];
    if (s.ship && s.phase === "main" && !s.shipMoved) { out.moves = {}; s.ship.forEach((o, e) => { if (o === p && shipMovable(s, p, e)) { const t = shipTargets(s, p, e); if (t.length) out.moves[e] = t } }) }
    if (s.phase === "roads" || (building(s) && has(me.res, costOf(s, p, "road")) && me.left.road)) out.road = Gs(s).edges.map((_, e) => e).filter(e => roadOk(s, p, e));
    if (building(s)) {
      if (me.left.stall && (me.free.stall || has(me.res, costOf(s, p, "stall")))) out.stall = Gs(s).verts.map((_, v) => v).filter(v => stallOk(s, p, v));
      if (me.left.stall && me.free.coast && has(me.res, costOf(s, p, "stall"))) out.stall = [...new Set(out.stall.concat(Gs(s).verts.map((_, v) => v).filter(v => vertFree(s, v) && coastal(s, v))))];
      if (me.left.city && (me.free.city || has(me.res, costOf(s, p, "city")))) out.city = Gs(s).verts.map((_, v) => v).filter(v => cityOk(s, p, v));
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
        res: i === p ? q.res.slice() : null, dev: i === p || s.phase === "over" ? q.dev.map(d => ({ k: d.k, fresh: d.t >= s.turnNo && !(d.k === "knight" && q.ch === "marshal") })) : null,
        ovp: q.ovp || 0, ivp: q.ivp || 0, ch: q.ch, sig: !!q.sig, free: i === p ? Object.assign({}, q.free) : null
      })),
      hexes: s.ship ? s.hexes.map(h => h.fog ? { t: "fog", num: 0 } : h) : s.hexes, ports: s.ports, robber: s.robber,
      sea: !!s.ship, ship: s.ship, pirate: s.pirate, gold: s.gold, shipMoved: s.shipMoved, bonus: s.bonus, vert: s.vert, edge: s.edge, bank: s.bank, deck: s.deck.length,
      phase: s.phase, turn: s.turn, turnNo: s.turnNo, setup: s.phase === "setup" ? { need: s.setup.need, last: s.setup.last, round: s.setup.step < s.n ? 1 : 2 } : null,
      big: !!s.big, sbp: s.sbp ? { from: s.sbp.from, left: s.sbp.order.length - s.sbp.i - 1 } : null,
      dice: s.dice, discard: s.discard, steal: s.steal, devPlayed: s.devPlayed, freeRoads: s.freeRoads,
      longest: s.longest, army: s.army, trade: s.trade, winner: s.winner,
      rates: rates(s, p), legal: legal(s, p), canUndo: !!(s.undo && s.undo.p === p && s.turn === p && s.phase !== "over"),
      /* expansions */
      exp: s.opts.exp || {}, target: s.opts.target, cost: costs(s, p), handLimit: handLimit(s),
      orders: s.orders ? { row: s.orders.row, left: s.orders.deck.length, why: s.orders.row.map(o => o ? orderOk(s, p, o) : "") } : null, ordered: s.ordered,
      omen: s.omen ? { cur: s.omen.cur, next: s.omen.next } : null,
      laws: s.laws, propose: s.propose ? (p === s.turn ? s.propose : { waiting: true }) : null,
      vote: s.vote ? { law: s.vote.law, id: s.vote.id, from: s.vote.from, voted: Object.keys(s.vote.votes).map(Number), mine: s.vote.votes[p] || null } : null,
      lastVote: s.lastVote || null,
      draft: s.phase === "draft" && s.draft ? { offer: s.draft.offer, order: s.draft.order, i: s.draft.i } : null,
      canReroll: !!(s.reroll && s.reroll.p === p)
    };
  }
  /* log lines one player may see (a steal shows the card only to the two people involved) */
  function viewLog(line, p) {
    if (line[0] === "steal" && line[1] !== p && line[2] !== p) return ["steal", line[1], line[2], -1];
    if (line[0] === "buy" && line[1] !== p) return ["buy", line[1], ""];
    return line;
  }

  root.HexRules = { G, LAYOUTS, mapsFor, shipOk, shipMovable, geo: geoOf, RES, COST, SUPPLY, DECK, DECK6, TRES, PIPS, newGame, apply, view, viewLog, legal, vpTotal, vpPublic, longestRoad, rates, fairBoard, costOf, coastal };
})(typeof window !== "undefined" ? window : globalThis);
