/* Rooftop Tag: maps, movement, rules and the CPU players. Units are metres and seconds, 60 ticks a second.
   x runs east, z runs south, y is up. The host runs step(); online guests predict their own runner with movePlayer().
   Hidden information: viewFor(m, seat) decides what each player may see (IT never learns where a runner hides). */
(function (root) {
  "use strict";
  const C = {
    DT: 1 / 60, G: 16, R: .3, STEP: .38, H: 1.75, HS: .85,
    RUN: 5.0, SPRINT: 7.0, ACC: 34, DEC: 42, AIR: 9, JUMP: 5.2, HOLD: 10, HOLDG: .6,
    TAG: .9, ROUND: 120 * 60, COUNT: 3 * 60, ITWAIT: 3 * 60, FREEZE: 2 * 60, END: 6 * 60, FALL: 3 * 60,
    SEE: 2.2, CONE: 10, CONEA: .44, SPOT: 90, BATT: 100, DRAIN: 7, RECH: 5, BLIND: 3 * 60,
    CRATE: 15 * 60, CAT: 20 * 60, HISS: 7, ZIP: 10, SKY: 60, CLIMB: 18
  };
  const B = { L: 1, R: 2, U: 4, D: 8, JUMP: 16, SPRINT: 32, PJUMP: 64, PSLIDE: 128, PUSE: 256, PABIL: 512, PLIGHT: 1024 };
  const DIRS = 15, HELD = 63, PRESS = 1984;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  /* ---------- characters (the Night Spike friends, with rooftop quirks) ---------- */
  const CH = {
    chrome: { n: "Chrome", d: "All-rounder with 30% more stamina. His bald head shines: a flashlight keeps him lit up longer." },
    silk: { n: "Silk", d: "Smooth and quick, and barely gets tired. Can hardly jump: she takes the planks, ropes and skylights." },
    rookie: { n: "Rookie", d: "A bit slower at everything, but builds a meter. When it's full, press Q for SUPER: three seconds at full speed." },
    hammer: { n: "Hammer", d: "Press Q to shove forward. As IT it tags from further; as a runner it knocks IT down. Heavy on his feet." },
    bonzo: { n: "Bonzo", d: "Monkey. Jumps further, double jumps (jump again in mid-air) and climbs walls other people can't." },
    wall: { n: "The Wall", d: "Slow and heavy. Press Q to brace: a tag on him bounces off and knocks IT back." }
  };
  const ST0 = { spd: 1, jump: 1, acc: 1, stam: 1, grab: .95, shine: 1, meter: 0, dbl: 0, ab: "" };
  Object.assign(CH.chrome, { stam: 1.3, shine: 1.8 });
  Object.assign(CH.silk, { spd: 1.07, jump: .45, stam: .45, grab: 1.15 });
  Object.assign(CH.rookie, { spd: .95, jump: .95, meter: 1, ab: "super" });
  Object.assign(CH.hammer, { acc: .72, ab: "shove" });
  Object.assign(CH.bonzo, { spd: 1.02, jump: 1.08, dbl: 1, grab: 1.75 });
  Object.assign(CH.wall, { spd: .93, jump: .9, acc: .85, ab: "brace" });
  for (const k in CH) CH[k] = Object.assign({}, ST0, CH[k]);
  const st = p => CH[p.ch] || CH.chrome;

  /* ---------- maps ---------- */
  function build(def) {
    const boxes = [], roofs = [], M = { id: def.id, n: def.n, d: def.d, boxes, roofs, neon: [], sky: [], zips: [], crates: [] };
    const roof = (x0, z0, x1, z1, h) => { const r = { x0, z0, x1, z1, y0: 0, y1: h, k: "roof", id: roofs.length }; roofs.push(r); boxes.push(r); return r };
    def.build({
      roof,
      ob: (r, x, z, w, d, hh, k) => boxes.push({ x0: x - w / 2, z0: z - d / 2, x1: x + w / 2, z1: z + d / 2, y0: r.y1, y1: r.y1 + hh, k: k || "ob" }),
      plank: (x0, z0, x1, z1, h) => {
        /* planks are at least 1.3 m wide so you can run across them */
        if (x1 - x0 < z1 - z0) { const c = (x0 + x1) / 2; x0 = c - .65; x1 = c + .65 } else { const c = (z0 + z1) / 2; z0 = c - .65; z1 = c + .65 }
        boxes.push({ x0, z0, x1, z1, y0: h - .16, y1: h, k: "plank" });
      },
      line: (r, x0, z0, x1, z1) => boxes.push({ x0, z0, x1, z1, y0: r.y1 + .95, y1: r.y1 + 1.45, k: "line" }),
      neon: (x, z, rad, col, per, off) => M.neon.push({ x, z, r: rad, col, per: per || 0, off: off || 0 }),
      sky: (a, b) => M.sky.push({ a, b }),
      zip: (ra, ax, az, rb, bx, bz) => M.zips.push({ a: { x: ax, y: ra.y1 + 1.7, z: az }, b: { x: bx, y: rb.y1 + 1.7, z: bz } }),
      crate: (r, x, z) => M.crates.push({ x, z, y: r.y1 })
    });
    const xs = roofs.flatMap(r => [r.x0, r.x1]), zs = roofs.flatMap(r => [r.z0, r.z1]);
    M.bounds = { x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs) };
    M.links = links(M);
    return M;
  }
  /* grid helper: columns and rows of roofs separated by alleys */
  function grid(o, cols, rows, H) {
    const R = [];
    rows.forEach((rz, j) => { R.push(cols.map((cx, i) => H[j][i] ? o.roof(cx[0], rz[0], cx[1], rz[1], H[j][i]) : null)) });
    return R;
  }
  const MAPS = [
    build({ id: "market", n: "Market Roofs", d: "A 3×3 block of roofs with neon in the middle and plenty of plank bridges. Easy to learn.", build(o) {
      const c = [[-16.5, -7.5], [-4.5, 4.5], [7.5, 16.5]], r = [[-12, -4.5], [-1.5, 5.5], [8.5, 15.5]];
      const R = grid(o, c, r, [[5.0, 6.0, 4.6], [6.0, 7.0, 5.4], [4.6, 5.4, 6.2]]);
      o.plank(-12.5, -4.6, -11.5, -1.4, 5.0); o.plank(-7.6, 1.5, -4.4, 2.5, 6.0); o.plank(4.4, 10.5, 7.6, 11.5, 5.4); o.plank(11.5, -4.6, 12.5, -1.4, 4.6);
      o.ob(R[0][0], -12, -9, 1.2, 1.2, 1.2, "chim"); o.ob(R[0][1], 2, -10, 1.8, 1.2, .6, "ac"); o.ob(R[1][1], -2.5, 3.5, 1.2, 1.2, 1.3, "chim");
      o.ob(R[1][2], 13, 0, 1.8, 1.4, .6, "ac"); o.ob(R[2][0], -10, 13, 1.6, 1.2, .6, "ac"); o.ob(R[2][2], 11, 12.5, 1.4, 1.4, 1.6, "tank");
      o.ob(R[1][0], -14, 3.8, 1.1, 1.1, 1.2, "chim"); o.ob(R[2][1], 2.5, 13, 1.1, 1.1, 1.2, "chim");
      o.neon(0, 2, 3.6, "#ff5fa2"); o.neon(12, 12, 3, "#5fe3ff"); o.neon(-12, -8, 2.8, "#5fe3ff"); o.neon(12, -8, 2.4, "#f2c23a");
      o.sky({ x: 14, z: -10 }, { x: -14, z: 0 });
      o.zip(R[1][1], -3.6, 1, R[2][0], -9, 10);
      o.crate(R[0][1], -2, -6); o.crate(R[1][0], -9.5, -0.5); o.crate(R[2][2], 15, 9.5); o.crate(R[1][2], 9, 4.5);
    } }),
    build({ id: "laundry", n: "Laundry Lanes", d: "Two long rows with a wide gap between them. Clotheslines everywhere: zip across, slide under the washing.", build(o) {
      const c = [[-22.5, -13.5], [-10.5, -1.5], [1.5, 10.5], [13.5, 22.5]], r = [[-10, -2], [2, 10]];
      const R = grid(o, c, r, [[6.2, 5.4, 6.4, 5.6], [5.2, 6.4, 5.0, 6.8]]);
      o.plank(-6.5, -2.1, -5.5, 2.1, 5.4); o.plank(17.5, -2.1, 18.5, 2.1, 5.6);
      o.plank(-13.6, -7, -10.4, -6, 5.4); o.plank(10.4, 6, 13.6, 7, 5.0); o.plank(-1.6, 5.5, 1.6, 6.5, 5.0);
      for (const row of R) for (const q of row) { const cx = (q.x0 + q.x1) / 2; o.line(q, cx - .15, q.z0 + .4, cx + .15, q.z1 - .4) }
      o.ob(R[0][0], -20, -8, 1.2, 1.2, 1.2, "chim"); o.ob(R[0][2], 8.5, -4, 1.6, 1.2, .6, "ac"); o.ob(R[1][1], -8.5, 8, 1.2, 1.2, 1.3, "chim"); o.ob(R[1][3], 20.5, 4, 1.4, 1.4, 1.6, "tank");
      o.zip(R[0][0], -16, -3.4, R[1][0], -16, 4); o.zip(R[1][1], -4, 3.4, R[0][1], -4, -4); o.zip(R[0][2], 4, -3.4, R[1][2], 4, 4); o.zip(R[1][3], 16, 3.4, R[0][3], 16, -4);
      o.zip(R[0][2], 9.8, -9, R[0][1], -2.5, -9);
      o.neon(-6, -6, 2.8, "#ff5fa2"); o.neon(6, 6, 2.8, "#5fe3ff"); o.neon(18, -6, 2.6, "#f2c23a"); o.neon(-18, 6, 2.6, "#7aff9a");
      o.sky({ x: -21, z: -9 }, { x: 21, z: 9 });
      o.crate(R[0][0], -15, -9); o.crate(R[1][1], -3, 9); o.crate(R[0][3], 21.5, -3); o.crate(R[1][2], 9.5, 3);
    } }),
    build({ id: "temple", n: "Temple Steps", d: "Roofs stepping up to a pagoda in the middle. The lanterns switch on and off.", build(o) {
      const c = [[-13.5, -6.5], [-4, 4], [6.5, 13.5]], r = [[-13.5, -6.5], [-4, 4], [6.5, 13.5]];
      const R = grid(o, c, r, [[6.8, 8.0, 6.8], [8.0, 9.2, 8.0], [6.8, 8.0, 6.8]]);
      o.ob(R[1][1], 0, 0, 2.4, 2.4, 1.4, "shrine");
      o.plank(-6.6, -10.5, -3.9, -9.5, 6.8); o.plank(3.9, 9.5, 6.6, 10.5, 6.8);
      o.ob(R[0][0], -11, -11, 1.2, 1.2, 1.2, "chim"); o.ob(R[2][2], 11, 11, 1.2, 1.2, 1.2, "chim"); o.ob(R[0][2], 11, -9, 1.6, 1.2, .6, "ac"); o.ob(R[2][0], -9, 11, 1.6, 1.2, .6, "ac");
      for (const [x, z, k] of [[0, -10, 0], [10, 0, 1], [0, 10, 0], [-10, 0, 1]]) o.neon(x, z, 3, k ? "#ff5fa2" : "#f2c23a", 8 * 60, k * 4 * 60);
      o.neon(0, 0, 2.2, "#ff8a3a", 6 * 60, 0);
      o.zip(R[1][1], 3, 3, R[2][2], 9, 9); o.zip(R[1][1], -3, -3, R[0][0], -9, -9);
      o.sky({ x: -10, z: 11 }, { x: 10, z: -11 });
      o.crate(R[0][1], -2, -11); o.crate(R[2][1], 2, 11); o.crate(R[1][0], -11, 2); o.crate(R[1][2], 11, -2);
    } })
  ];
  const mapOf = id => MAPS.find(x => x.id === id) || MAPS[0];

  /* ---------- the roof graph, for the CPU players ---------- */
  function roofAt(M, x, z, pad) {
    pad = pad || 0; let best = null;
    for (const r of M.roofs) if (x >= r.x0 - pad && x <= r.x1 + pad && z >= r.z0 - pad && z <= r.z1 + pad && (!best || r.y1 > best.y1)) best = r;
    return best;
  }
  function links(M) {
    const L = M.roofs.map(() => []);
    const add = (a, b, o) => L[a.id].push(Object.assign({ to: b.id }, o));
    for (const a of M.roofs) for (const b of M.roofs) {
      if (a === b) continue;
      const ox = Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0), oz = Math.min(a.z1, b.z1) - Math.max(a.z0, b.z0);
      let gap = 0, ex, ez, nx, nz;
      if (oz > 1 && (b.x0 >= a.x1 || a.x0 >= b.x1)) { gap = b.x0 >= a.x1 ? b.x0 - a.x1 : a.x0 - b.x1; const zm = (Math.max(a.z0, b.z0) + Math.min(a.z1, b.z1)) / 2; nx = b.x0 >= a.x1 ? 1 : -1; nz = 0; ex = nx > 0 ? a.x1 - .35 : a.x0 + .35; ez = zm }
      else if (ox > 1 && (b.z0 >= a.z1 || a.z0 >= b.z1)) { gap = b.z0 >= a.z1 ? b.z0 - a.z1 : a.z0 - b.z1; const xm = (Math.max(a.x0, b.x0) + Math.min(a.x1, b.x1)) / 2; nz = b.z0 >= a.z1 ? 1 : -1; nx = 0; ez = nz > 0 ? a.z1 - .35 : a.z0 + .35; ex = xm }
      else continue;
      if (gap > 4.6) continue;
      add(a, b, { k: "jump", gap, dh: b.y1 - a.y1, ex, ez, tx: ex + nx * (gap + 1.2), tz: ez + nz * (gap + 1.2), nx, nz });
    }
    for (const p of M.boxes.filter(b => b.k === "plank")) {
      const w = p.x1 - p.x0, d = p.z1 - p.z0, along = w > d ? "x" : "z", cx = (p.x0 + p.x1) / 2, cz = (p.z0 + p.z1) / 2;
      const e0 = along === "x" ? [p.x0 - .4, cz] : [cx, p.z0 - .4], e1 = along === "x" ? [p.x1 + .4, cz] : [cx, p.z1 + .4];
      const ra = roofAt(M, e0[0], e0[1]), rb = roofAt(M, e1[0], e1[1]);
      if (!ra || !rb) continue;
      const fwd = along === "x" ? [1, 0] : [0, 1];
      add(ra, rb, { k: "plank", gap: 0, dh: 0, ex: e0[0] - fwd[0] * .4, ez: e0[1] - fwd[1] * .4, tx: e1[0] + fwd[0] * .6, tz: e1[1] + fwd[1] * .6, nx: fwd[0], nz: fwd[1] });
      add(rb, ra, { k: "plank", gap: 0, dh: 0, ex: e1[0] + fwd[0] * .4, ez: e1[1] + fwd[1] * .4, tx: e0[0] - fwd[0] * .6, tz: e0[1] - fwd[1] * .6, nx: -fwd[0], nz: -fwd[1] });
    }
    M.zips.forEach((zp, i) => { const ra = roofAt(M, zp.a.x, zp.a.z), rb = roofAt(M, zp.b.x, zp.b.z); if (ra && rb) add(ra, rb, { k: "zip", i, gap: 0, dh: 0, ex: zp.a.x, ez: zp.a.z, tx: zp.b.x, tz: zp.b.z }) });
    M.sky.forEach((s, i) => { for (const [a, b] of [[s.a, s.b], [s.b, s.a]]) { const ra = roofAt(M, a.x, a.z), rb = roofAt(M, b.x, b.z); if (ra && rb) add(ra, rb, { k: "sky", i, gap: 0, dh: 0, ex: a.x, ez: a.z, tx: b.x, tz: b.z }) } });
    return L;
  }
  /* how far a character can jump, roughly (flat, sprinting, holding jump) */
  /* how far a character gets sprinting and holding jump, to a roof dh higher (or lower): the CPU only tries jumps it can make */
  const reachCache = {};
  function maxGap(p, dh) {
    const S = st(p), key = p.ch + ":" + dh.toFixed(1);
    if (reachCache[key] != null) return reachCache[key];
    let y = 0, vy = C.JUMP * S.jump, t = 0, h = C.HOLD, dj = S.dbl;
    const low = dh - S.grab * .9;
    for (; t < 300; t++) {
      const gg = C.G * (h > 0 && vy > 0 ? C.HOLDG : 1); if (h > 0) h--;
      vy -= gg * C.DT; y += vy * C.DT;
      if (dj && vy < -1) { vy = C.JUMP * S.jump * .82; dj = 0 }
      if (vy < 0 && y < low) break;
    }
    return (reachCache[key] = C.SPRINT * S.spd * t * C.DT - .3);
  }
  function route(M, p, from, to) {
    /* Dijkstra over roofs: returns the first link to take */
    const n = M.roofs.length, dist = Array(n).fill(1e9), first = Array(n).fill(null), done = Array(n).fill(false);
    dist[from] = 0;
    for (;;) {
      let u = -1; for (let i = 0; i < n; i++) if (!done[i] && dist[i] < 1e9 && (u < 0 || dist[i] < dist[u])) u = i;
      if (u < 0 || u === to) break;
      done[u] = true;
      for (const l of M.links[u]) {
        if (l.k === "jump" && l.gap > maxGap(p, l.dh) - .5) continue;
        const c = 10 + (l.k === "jump" ? l.gap * 2 : l.k === "sky" ? 6 : l.k === "zip" ? 3 : 4);
        if (dist[u] + c < dist[l.to]) { dist[l.to] = dist[u] + c; first[l.to] = u === from ? l : first[u] }
      }
    }
    return { link: first[to], cost: dist[to] };
  }

  /* ---------- a match ---------- */
  /* seats: [{kind:'local'|'net'|'cpu', name, ch, col}], opts: {map:'market'|'laundry'|'temple'|'rotate', rounds} */
  function newMatch(seats, opts, rand) {
    rand = rand || Math.random;
    opts = Object.assign({ map: "rotate", rounds: 3 }, opts || {});
    const m = {
      tick: 0, phase: "count", timer: 0, round: 0, rounds: opts.rounds, opts, rand, map: null, it: -1, lastIt: -1,
      players: seats.map((s, i) => ({ seat: i, kind: s.kind, name: s.name, ch: CH[s.ch] ? s.ch : "chrome", col: s.col || "#ffffff", score: 0, tags: 0 })),
      decoys: [], crates: [], events: [], winner: -1
    };
    startRound(m);
    return m;
  }
  function fresh(p) {
    Object.assign(p, { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, face: 0, ground: true, st: "", stT: 0, hold: 0, jbuf: 0, dj: 0, ix: 0, iz: 0,
      stam: 100, meter: 0, abT: 0, abCd: 0, item: "", cat: 0, light: false, batt: C.BATT, blind: 0, spot: 0, frozen: 0, stun: 0,
      roof: 0, zip: null, sky: null, lastB: 0, ai: { plan: 0, goal: null, tx: 0, tz: 0, idle: 0, hunch: 0, seen: null, seenT: 0, hold: 0 } });
  }
  function startRound(m) {
    const ids = MAPS.map(x => x.id);
    const id = m.opts.map === "rotate" ? ids[m.round % ids.length] : mapOf(m.opts.map).id;
    m.map = id; const M = mapOf(id);
    m.phase = "count"; m.timer = 0; m.decoys = []; m.events.push(["round", m.round + 1, id]);
    m.crates = M.crates.map(() => ({ t: 0 }));
    /* spread everyone over the roofs */
    const spots = M.roofs.map(r => ({ x: (r.x0 + r.x1) / 2, z: (r.z0 + r.z1) / 2, y: r.y1, id: r.id }));
    for (let i = spots.length - 1; i > 0; i--) { const j = Math.floor(m.rand() * (i + 1));[spots[i], spots[j]] = [spots[j], spots[i]] }
    m.players.forEach((p, i) => { fresh(p); const s = spots[i % spots.length]; p.x = s.x + (i >= spots.length ? 1.2 : 0); p.z = s.z; p.y = s.y; p.roof = s.id });
    /* IT: random, but not whoever ended the last round as IT if there's a choice */
    const pool = m.players.filter(p => p.seat !== m.lastIt);
    m.it = (pool.length ? pool : m.players)[Math.floor(m.rand() * (pool.length ? pool : m.players).length)].seat;
    const it = m.players[m.it]; it.frozen = C.COUNT + C.ITWAIT; it.light = true;
  }

  /* ---------- collision and movement ---------- */
  function overlapBox(x, z, r, b) { const cx = clamp(x, b.x0, b.x1), cz = clamp(z, b.z0, b.z1); return (x - cx) ** 2 + (z - cz) ** 2 < r * r }
  /* the highest thing you can stand on under you (your feet must be no lower than its top minus a step) */
  function support(M, x, z, y) {
    let s = -1;
    for (const b of M.boxes) if (b.k !== "line" && b.y1 <= y + C.STEP && b.y1 > s && overlapBox(x, z, C.R * .6, b)) s = b.y1;
    return s;
  }
  function moveIt(M, p, slideH) {
    const top = p.y + (slideH ? C.HS : C.H);
    let grab = null;
    for (const b of M.boxes) {
      if (b.y1 <= p.y + C.STEP || b.y0 >= top) continue;            /* below your feet or above your head */
      if (!overlapBox(p.x, p.z, C.R, b)) continue;
      /* push out along the shallowest side */
      const dl = p.x + C.R - b.x0, dr = b.x1 - (p.x - C.R), du = p.z + C.R - b.z0, dd = b.z1 - (p.z - C.R), mn = Math.min(dl, dr, du, dd);
      let nx = 0, nz = 0;
      if (mn === dl) { p.x -= dl; nx = -1 } else if (mn === dr) { p.x += dr; nx = 1 } else if (mn === du) { p.z -= du; nz = -1 } else { p.z += dd; nz = 1 }
      if (nx && Math.sign(p.vx) === -nx) p.vx = 0; if (nz && Math.sign(p.vz) === -nz) p.vz = 0;
      /* a ledge within reach: climb it */
      if (b.k !== "line" && b.y0 <= p.y + .2 && b.y1 - p.y <= st(p).grab + (p.ground ? 0 : .35) && (p.ix * -nx + p.iz * -nz) > .3 && !slideH) grab = { b, nx, nz };
    }
    return grab;
  }
  function movePlayer(m, p, b) {
    const M = mapOf(m.map), S = st(p);
    if (p.st === "climb") {
      p.stT--; const c = p.climb, k = 1 - p.stT / C.CLIMB;
      p.x = c.x0 + (c.x1 - c.x0) * k; p.z = c.z0 + (c.z1 - c.z0) * k; p.y = c.y0 + (c.y1 - c.y0) * Math.min(1, k * 1.6);
      if (p.stT <= 0) { p.st = ""; p.ground = true; p.vy = 0; p.y = c.y1 }
      return;
    }
    let mx = (b & B.R ? 1 : 0) - (b & B.L ? 1 : 0), mz = (b & B.D ? 1 : 0) - (b & B.U ? 1 : 0);
    const n = Math.hypot(mx, mz); if (n) { mx /= n; mz /= n }
    if (p.frozen || p.stun) mx = mz = 0;
    p.ix += (mx - p.ix) * .45; p.iz += (mz - p.iz) * .45;
    /* sprint costs stamina; landing well gives some back */
    const sprint = (b & B.SPRINT) && n && p.stam > 0 && !p.frozen;
    if (sprint) p.stam = Math.max(0, p.stam - 25 * C.DT * (1 / S.stam)); else p.stam = Math.min(100, p.stam + 14 * C.DT);
    let top = (sprint ? C.SPRINT : C.RUN) * S.spd;
    if (p.abT > 0 && p.ab === "super") top *= 1.5;
    if (p.seat === m.it && !p.light) top *= 1.1;
    if (p.st === "slide") { p.stT--; if (p.stT <= 0) { p.st = ""; p.stT = -12 } }
    if (p.stT < 0 && p.st === "") { p.stT++; top *= .55 }
    if ((b & B.PSLIDE) && p.ground && p.st === "" && p.stT >= 0 && n && !p.frozen && !p.stun) {
      p.st = "slide"; p.stT = 20; const sp = Math.max(8.2, Math.hypot(p.vx, p.vz) + 1.5); p.vx = mx * sp; p.vz = mz * sp;
    }
    if (p.st === "slide") { p.vx *= .965; p.vz *= .965 }
    else if (p.ab === "shove" && p.abT > 0) { /* dash: keep the push going */ }
    else {
      const tx = p.ix * top, tz = p.iz * top;
      let dvx = tx - p.vx, dvz = tz - p.vz;
      const dot = p.vx * tx + p.vz * tz, moving = Math.hypot(p.ix, p.iz) > .15;
      let acc = (p.ground ? (!moving ? C.DEC : dot < 0 ? C.DEC : C.ACC) : C.AIR) * S.acc;
      const dl = Math.hypot(dvx, dvz), lim = acc * C.DT;
      if (dl > lim) { dvx *= lim / dl; dvz *= lim / dl }
      p.vx += dvx; p.vz += dvz;
    }
    if (Math.hypot(p.vx, p.vz) > .5) p.face = Math.atan2(p.vz, p.vx);
    /* jumping: hold for a longer jump; Bonzo jumps again in mid-air */
    if ((b & B.PJUMP) && !p.frozen && !p.stun) {
      if (!p.ground && S.dbl && !p.dj && p.st === "") { p.vy = C.JUMP * S.jump * .82; p.dj = 1; p.hold = 6 }
      else p.jbuf = 6;
    }
    if (p.jbuf > 0) { p.jbuf--; if (p.ground && p.st !== "slide") { p.vy = C.JUMP * S.jump; p.ground = false; p.hold = C.HOLD; p.jbuf = 0 } }
    const g = C.G * ((b & B.JUMP) && p.hold > 0 && p.vy > 0 ? C.HOLDG : 1); if (p.hold > 0) p.hold--;
    /* horizontal, then walls and ledges */
    p.x += p.vx * C.DT; p.z += p.vz * C.DT;
    const grab = moveIt(M, p, p.st === "slide");
    if (grab && p.st !== "slide") {
      const bx = grab.b; p.st = "climb"; p.stT = C.CLIMB;
      p.climb = { x0: p.x, z0: p.z, y0: p.y, x1: p.x - grab.nx * .55, z1: p.z - grab.nz * .55, y1: bx.y1 };
      p.vx = p.vz = p.vy = 0; p.ground = false; return;
    }
    /* vertical */
    const sup = support(M, p.x, p.z, p.y);
    if (p.ground) {
      if (sup < p.y - .05) { p.ground = false; p.vy = Math.min(p.vy, 0) }
      else { p.y = sup; p.vy = 0 }
    }
    if (!p.ground) {
      p.vy -= g * C.DT; p.y += p.vy * C.DT;
      const s2 = support(M, p.x, p.z, p.y - p.vy * C.DT);
      if (p.vy <= 0 && p.y <= s2 && s2 >= 0) {
        p.y = s2; p.ground = true; p.vy = 0; p.dj = 0;
        if (p.st === "") p.stam = Math.min(100, p.stam + 6);
      }
    }
    const r = roofAt(M, p.x, p.z); if (r && p.ground && Math.abs(p.y - r.y1) < .2) p.roof = r.id;
  }

  /* ---------- what IT can see ---------- */
  function neonOn(m, nz) { return !nz.per || ((m.tick + nz.off) % nz.per) < nz.per / 2 }
  function revealed(m, p) {
    if (p.seat === m.it) return true;
    const M = mapOf(m.map), it = m.players[m.it];
    if (p.st === "sky" || p.st === "fall") return false;
    if (p.st === "zip") return true;
    if (Math.hypot(p.x - it.x, p.z - it.z) < C.SEE && Math.abs(p.y - it.y) < 2.5) return true;
    if (p.spot > 0) return true;
    for (const nz of M.neon) if (neonOn(m, nz) && (p.x - nz.x) ** 2 + (p.z - nz.z) ** 2 < nz.r * nz.r) return true;
    return false;
  }
  function inBeam(m, it, x, y, z) {
    if (!it.light || it.blind) return false;
    const dx = x - it.x, dz = z - it.z, d = Math.hypot(dx, dz);
    if (d > C.CONE || d < .2 || Math.abs(y - it.y) > 4) return false;
    let a = Math.atan2(dz, dx) - it.face; while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI;
    return Math.abs(a) < C.CONEA;
  }

  /* ---------- one tick ---------- */
  /* inputs: {seat: bits} */
  function step(m, inputs) {
    m.events.length = 0;
    if (m.paused) return;
    m.tick++; m.timer++;
    const M = mapOf(m.map), it = m.players[m.it];
    if (m.phase === "count" && m.timer >= C.COUNT) { m.phase = "play"; m.timer = 0; m.events.push(["go"]) }
    if (m.phase === "end") {
      if (m.timer >= C.END) {
        m.round++;
        if (m.round >= m.rounds) { m.phase = "over"; m.timer = 0; const top = Math.max(...m.players.map(p => p.score)); m.winner = m.players.findIndex(p => p.score === top); m.events.push(["over", m.winner]) }
        else startRound(m);
      }
      return;
    }
    if (m.phase === "over") return;
    for (const p of m.players) {
      let b = p.kind === "cpu" ? ai(m, p) : (inputs[p.seat] | 0);
      p.lastB = b;
      if (p.frozen) p.frozen--;
      if (p.stun) p.stun--;
      if (p.abCd) p.abCd--;
      if (p.abT) p.abT--;
      if (p.blind) { p.blind--; p.light = false }
      if (p.spot) p.spot--;
      if (p.cat) p.cat--;
      if (p.seat === m.it) {
        if ((b & B.PLIGHT) && !p.blind && !p.frozen) p.light = !p.light && p.batt > 5;
        if (p.light) { p.batt -= C.DRAIN * C.DT; if (p.batt <= 0) { p.batt = 0; p.light = false } } else p.batt = Math.min(C.BATT, p.batt + C.RECH * C.DT);
      } else if (st(p).meter && m.phase === "play" && p.abT === 0) p.meter = Math.min(100, p.meter + 2.2 * C.DT);
      /* special states run on the host */
      if (p.st === "fall") { if (--p.stT <= 0) respawn(m, p); continue }
      if (p.st === "sky") { if (--p.stT <= 0) { const s = p.sky; p.x = s.x; p.z = s.z; const r = roofAt(M, s.x, s.z); p.y = r ? r.y1 : p.y; p.st = ""; p.ground = true; m.events.push(["sky", p.seat]) } continue }
      if (p.st === "zip") { rideZip(m, p); continue }
      /* actions */
      if ((b & B.PUSE) && p.ground && !p.frozen && !p.stun && p.st === "") {
        const sk = M.sky.map(s => [s.a, s.b]).flat().map((a, i) => ({ a, o: M.sky[i >> 1][i & 1 ? "a" : "b"] })).find(s => Math.hypot(p.x - s.a.x, p.z - s.a.z) < .9);
        if (sk) { p.st = "sky"; p.stT = C.SKY; p.sky = sk.o; p.vx = p.vz = 0; m.events.push(["skyin", p.seat]); continue }
        if (p.item) useItem(m, p);
      }
      if ((b & B.PABIL) && !p.frozen && !p.stun) ability(m, p);
      if ((b & B.PJUMP) && p.ground && p.st === "" && !p.frozen) {
        const zi = M.zips.findIndex(z => Math.hypot(p.x - z.a.x, p.z - z.a.z) < 1.3 && Math.abs(p.y + 1.7 - z.a.y) < 1);
        if (zi >= 0) { p.st = "zip"; p.zip = { i: zi, t: 0 }; p.ground = false; m.events.push(["zip", p.seat]); continue }
      }
      movePlayer(m, p, b);
      if (p.y < 1.2 && p.st !== "climb") { p.st = "fall"; p.stT = C.FALL; p.vx = p.vz = 0; m.events.push(["fall", p.seat]) }
    }
    /* the flashlight spots runners; tags; crates; decoys; cats */
    for (const p of m.players) {
      if (p.seat === m.it || p.st === "sky" || p.st === "fall") continue;
      if (inBeam(m, it, p.x, p.y, p.z)) { if (!p.spot) m.events.push(["spot", p.seat]); p.spot = Math.round(C.SPOT * st(p).shine) }
      if (p.cat) p.hiss = Math.hypot(p.x - it.x, p.z - it.z) < C.HISS; else p.hiss = false;
    }
    if (m.phase === "play" && !it.frozen && !it.stun && it.st !== "fall" && it.st !== "sky" && it.st !== "climb") {
      const reach = C.TAG + (it.ab === "shove" && it.abT > 0 ? .6 : 0);
      for (const p of m.players) {
        if (p.seat === m.it || p.st === "sky" || p.st === "fall") continue;
        if (Math.hypot(p.x - it.x, p.z - it.z) < reach && Math.abs(p.y - it.y) < 1.4) {
          if (p.ab === "brace" && p.abT > 0) {
            /* bounced off The Wall */
            const dx = it.x - p.x, dz = it.z - p.z, d = Math.hypot(dx, dz) || 1; it.vx = dx / d * 7; it.vz = dz / d * 7; it.stun = 60; m.events.push(["brace", p.seat]);
            continue;
          }
          tag(m, it, p); break;
        }
      }
    }
    /* a runner's shove knocks IT down */
    for (const p of m.players) if (p.seat !== m.it && p.ab === "shove" && p.abT > 0 && !it.stun && Math.hypot(p.x - it.x, p.z - it.z) < 1.1 && Math.abs(p.y - it.y) < 1.4) { it.stun = 70; it.vx = p.vx * .6; it.vz = p.vz * .6; p.abT = 0; m.events.push(["shoved", m.it, p.seat]) }
    m.crates.forEach((c, i) => {
      if (c.t > 0) { c.t--; return }
      const cp = M.crates[i];
      for (const p of m.players) {
        if (Math.hypot(p.x - cp.x, p.z - cp.z) > .9 || Math.abs(p.y - cp.y) > 1) continue;
        if (p.seat === m.it) { if (p.batt >= C.BATT - 1) continue; p.batt = C.BATT; c.t = C.CRATE; m.events.push(["item", p.seat, "battery"]); break }
        if (p.item) continue;
        p.item = ["fire", "lantern", "cat"][Math.floor(m.rand() * 3)]; c.t = C.CRATE; m.events.push(["item", p.seat, p.item]); break;
      }
    });
    for (const d of m.decoys) { d.x += d.vx * C.DT; d.z += d.vz * C.DT; d.t--; if (!roofAt(M, d.x, d.z, -.3)) { d.vx = -d.vx; d.vz = -d.vz } }
    m.decoys = m.decoys.filter(d => d.t > 0);
    /* points: every second you're not IT */
    if (m.phase === "play") {
      for (const p of m.players) if (p.seat !== m.it) p.score += C.DT;
      if (m.timer >= C.ROUND) {
        it.score -= 10; m.lastIt = m.it; m.phase = "end"; m.timer = 0; m.events.push(["end", m.it]);
      }
    }
  }
  function tag(m, it, p) {
    it.score += 5; it.tags++; it.light = false; it.abT = 0;
    m.it = p.seat; p.frozen = C.FREEZE; p.vx = p.vz = 0; p.light = true; p.item = ""; p.cat = 0; p.abT = 0;
    m.decoys = m.decoys.filter(d => d.by !== p.seat);
    m.events.push(["tag", it.seat, p.seat]);
  }
  function respawn(m, p) {
    const M = mapOf(m.map), r = M.roofs[p.roof] || M.roofs[0];
    p.x = (r.x0 + r.x1) / 2; p.z = (r.z0 + r.z1) / 2; p.y = r.y1; p.st = ""; p.ground = true; p.vx = p.vy = p.vz = 0;
    /* don't climb out next to IT */
    m.events.push(["back", p.seat]);
  }
  function rideZip(m, p) {
    const M = mapOf(m.map), z = M.zips[p.zip.i], L = Math.hypot(z.b.x - z.a.x, z.b.y - z.a.y, z.b.z - z.a.z);
    p.zip.t = Math.min(1, p.zip.t + C.ZIP * C.DT / L);
    const k = p.zip.t;
    p.x = z.a.x + (z.b.x - z.a.x) * k; p.z = z.a.z + (z.b.z - z.a.z) * k; p.y = z.a.y + (z.b.y - z.a.y) * k - 1.7 - Math.sin(k * Math.PI) * .5;
    p.face = Math.atan2(z.b.z - z.a.z, z.b.x - z.a.x);
    if (k >= 1) { p.st = ""; p.zip = null; p.vx = Math.cos(p.face) * 3; p.vz = Math.sin(p.face) * 3; p.vy = 0; p.ground = false; p.hold = 0 }
  }
  function useItem(m, p) {
    const it = m.players[m.it], k = p.item; p.item = "";
    if (k === "fire") { if (Math.hypot(p.x - it.x, p.z - it.z) < 9) { it.blind = C.BLIND; it.light = false } m.events.push(["fire", p.seat, it.blind ? 1 : 0]) }
    else if (k === "lantern") { m.decoys.push({ x: p.x, y: p.y, z: p.z, vx: Math.cos(p.face) * 1.3, vz: Math.sin(p.face) * 1.3, t: 9 * 60, by: p.seat }); m.events.push(["lantern", p.seat]) }
    else if (k === "cat") { p.cat = C.CAT; m.events.push(["cat", p.seat]) }
  }
  function ability(m, p) {
    const ab = st(p).ab;
    if (!ab || p.abCd || p.st !== "") return;
    if (ab === "super") { if (p.meter < 100) return; p.meter = 0; p.ab = "super"; p.abT = 3 * 60; m.events.push(["super", p.seat]) }
    else if (ab === "shove") { p.ab = "shove"; p.abT = 16; p.abCd = 6 * 60; const sp = 11; p.vx = Math.cos(p.face) * sp; p.vz = Math.sin(p.face) * sp; m.events.push(["shove", p.seat]) }
    else if (ab === "brace") { p.ab = "brace"; p.abT = 75; p.abCd = 9 * 60; p.vx *= .2; p.vz *= .2; m.events.push(["brace0", p.seat]) }
  }

  /* ---------- what one player may see ---------- */
  /* IT gets only their own runner in full, plus anonymous shapes for what they can see (runners and decoys alike).
     Runners see everyone, and know which shapes are decoys. */
  function viewFor(m, seat) {
    const me = m.players[seat], isIt = seat === m.it && m.phase !== "end" && m.phase !== "over";
    const pub = p => ({ seat: p.seat, x: p.x, y: p.y, z: p.z, vx: p.vx, vy: p.vy, vz: p.vz, face: p.face, ground: p.ground, st: p.st, it: p.seat === m.it, light: p.light, blind: p.blind > 0, stun: p.stun > 0, frozen: p.frozen > 0, ab: p.abT > 0 ? p.ab : "", spot: p.spot > 0 });
    const players = m.players.map(p => (isIt && p.seat !== seat) ? null : pub(p));
    let ghosts = [];
    if (isIt) {
      for (const p of m.players) if (p.seat !== seat && revealed(m, p)) ghosts.push({ x: p.x, y: p.y, z: p.z, face: p.face });
      for (const d of m.decoys) ghosts.push({ x: d.x, y: d.y, z: d.z, face: Math.atan2(d.vz, d.vx) });
      ghosts.sort((a, b) => a.x - b.x);
    }
    return {
      tick: m.tick, phase: m.phase, timer: m.timer, round: m.round, rounds: m.rounds, map: m.map, it: m.it, winner: m.winner, you: seat,
      players, ghosts, decoys: isIt ? [] : m.decoys.map(d => ({ x: d.x, y: d.y, z: d.z })),
      crates: m.crates.map(c => c.t === 0),
      info: m.players.map(p => ({ name: p.name, ch: p.ch, col: p.col, score: Math.floor(p.score), tags: p.tags, kind: p.kind === "cpu" ? "cpu" : "p" })),
      me: { stam: me.stam, meter: me.meter, abCd: me.abCd, item: me.item, batt: me.batt, light: me.light, blind: me.blind, hiss: !!me.hiss, seen: seat !== m.it && revealed(m, me), frozen: me.frozen, st: me.st }
    };
  }

  /* ---------- CPU ---------- */
  function ai(m, p) {
    const M = mapOf(m.map), A = p.ai, it = m.players[m.it];
    let b = 0;
    if (p.frozen || p.st !== "") return p.st === "slide" ? p.lastB & DIRS : 0;
    const steer = (x, z, tol) => { tol = tol || .25; const dx = x - p.x, dz = z - p.z; if (dx > tol) b |= B.R; else if (dx < -tol) b |= B.L; if (dz > tol) b |= B.D; else if (dz < -tol) b |= B.U; return Math.hypot(dx, dz) };
    const myRoof = M.roofs[p.roof] || M.roofs[0];
    /* in the air: keep going, double jump if falling short */
    if (!p.ground) {
      if (A.link) { steer(A.link.tx, A.link.tz, .05); b |= B.JUMP | B.SPRINT; if (st(p).dbl && !p.dj && p.vy < 0 && !roofAt(M, p.x, p.z)) b |= B.PJUMP }
      return b;
    }
    A.plan--;
    const isIt = p.seat === m.it;
    if (isIt) {
      /* hunt: chase what you can see, else the last place you saw someone, else a hunch, else patrol */
      if ((p.light ? p.batt < 15 : p.batt > 40 && !p.blind) && m.tick % 20 === 0) b |= B.PLIGHT;
      let tgt = null, bd = 1e9;
      for (const q of m.players) if (q.seat !== p.seat && q.st !== "sky" && q.st !== "fall" && revealed(m, q)) { const d = Math.hypot(q.x - p.x, q.z - p.z) + Math.abs(q.y - p.y) * 2; if (d < bd) { bd = d; tgt = q } }
      if (tgt) { A.seen = { x: tgt.x, z: tgt.z }; A.seenT = 240 }
      else if (A.seenT > 0) A.seenT--;
      else if (--A.hunch <= 0) { const rs = m.players.filter(q => q.seat !== p.seat && q.st === ""); const q = rs[Math.floor(m.rand() * rs.length)]; if (q) { A.seen = { x: q.x + (m.rand() - .5) * 6, z: q.z + (m.rand() - .5) * 6 }; A.seenT = 200 } A.hunch = 260 + m.rand() * 200 }
      const goal = tgt ? { x: tgt.x, z: tgt.z } : A.seenT > 0 && A.seen ? A.seen : null;
      if (goal) { A.goal = goal; A.plan = 0 }
      else if (A.plan <= 0 || !A.goal) { const r = M.roofs[Math.floor(m.rand() * M.roofs.length)]; A.goal = { x: r.x0 + 1 + m.rand() * (r.x1 - r.x0 - 2), z: r.z0 + 1 + m.rand() * (r.z1 - r.z0 - 2) }; A.plan = 300 }
      if (tgt && bd < 2.6 && st(p).ab === "shove" && !p.abCd) b |= B.PABIL;
      b |= go(m, p, A.goal, tgt ? B.SPRINT : 0);
      if (tgt && bd < 3) b |= B.SPRINT;
      return b;
    }
    /* runner: flee when IT is close, otherwise find a dark corner and lie low */
    const dIt = Math.hypot(it.x - p.x, it.z - p.z) + Math.abs(it.y - p.y);
    const threat = m.phase === "play" && dIt < 11 && !it.frozen;
    if (p.item === "cat") b |= B.PUSE;
    if (threat && p.item === "fire" && dIt < 5) b |= B.PUSE;
    if (threat && p.item === "lantern" && dIt < 9) b |= B.PUSE;
    if (threat && dIt < 5 && st(p).ab === "super" && p.meter >= 100) b |= B.PABIL;
    if (dIt < 1.8 && st(p).ab === "brace" && !p.abCd) b |= B.PABIL;
    if (dIt < 2.2 && st(p).ab === "shove" && !p.abCd) { p.face = Math.atan2(it.z - p.z, it.x - p.x); b |= B.PABIL }
    if (threat && (A.plan <= 0 || !A.goal || A.mode !== "flee")) {
      /* the roof whose route is longest from IT's, among those you can reach */
      const itRoof = it.roof; let best = null, bs = -1;
      for (const r of M.roofs) {
        const cost = route(M, it, itRoof, r.id).cost, mine = r.id === p.roof ? 0 : route(M, p, p.roof, r.id).cost;
        if (mine >= 1e9) continue;
        const s = Math.min(cost, 60) - mine * .35 + m.rand() * 4;
        if (s > bs) { bs = s; best = r }
      }
      const r = best || myRoof;
      /* the far side of that roof from IT */
      const fx = it.x < (r.x0 + r.x1) / 2 ? r.x1 - 1 : r.x0 + 1, fz = it.z < (r.z0 + r.z1) / 2 ? r.z1 - 1 : r.z0 + 1;
      A.goal = { x: fx, z: fz }; A.plan = 50; A.mode = "flee";
    } else if (!threat && (A.plan <= 0 || !A.goal || A.mode !== "hide")) {
      /* a dark spot: not in neon, not too near IT */
      let best = null, bs = -1e9;
      for (let k = 0; k < 10; k++) {
        const r = M.roofs[Math.floor(m.rand() * M.roofs.length)], x = r.x0 + .8 + m.rand() * (r.x1 - r.x0 - 1.6), z = r.z0 + .8 + m.rand() * (r.z1 - r.z0 - 1.6);
        if (route(M, p, p.roof, r.id).cost >= 1e9 && r.id !== p.roof) continue;
        let s = Math.hypot(x - it.x, z - it.z) - Math.hypot(x - p.x, z - p.z) * .3;
        for (const nz of M.neon) if ((x - nz.x) ** 2 + (z - nz.z) ** 2 < (nz.r + 1) ** 2) s -= 30;
        if (s > bs) { bs = s; best = { x, z } }
      }
      A.goal = best || { x: p.x, z: p.z }; A.plan = 360 + m.rand() * 240; A.mode = "hide";
    }
    const near = Math.hypot(A.goal.x - p.x, A.goal.z - p.z) < .6;
    if (!near) b |= go(m, p, A.goal, threat ? B.SPRINT : 0);
    return b;
  }
  /* walk toward a point anywhere on the map, roof by roof */
  function go(m, p, goal, sprint) {
    const M = mapOf(m.map), A = p.ai;
    let b = sprint || 0;
    const steer = (x, z, tol) => { tol = tol || .2; const dx = x - p.x, dz = z - p.z; if (dx > tol) b |= B.R; else if (dx < -tol) b |= B.L; if (dz > tol) b |= B.D; else if (dz < -tol) b |= B.U; return Math.hypot(dx, dz) };
    const mine = M.roofs[p.roof] || M.roofs[0];
    /* never walk off a roof by accident: aim at the nearest point that's still on it */
    const inside = (r, x, z) => ({ x: clamp(x, r.x0 + .5, r.x1 - .5), z: clamp(z, r.z0 + .5, r.z1 - .5) });
    let gr = roofAt(M, goal.x, goal.z);
    if (!gr) { let bd = 1e9; for (const r of M.roofs) { const q = inside(r, goal.x, goal.z), d = Math.hypot(q.x - goal.x, q.z - goal.z); if (d < bd) { bd = d; gr = r } } goal = inside(gr, goal.x, goal.z) }
    if (gr.id === p.roof) { A.link = null; const q = inside(mine, goal.x, goal.z); steer(q.x, q.z); return b }
    if (!A.link || A.linkFrom !== p.roof || A.linkTo !== gr.id || m.tick % 45 === 0) { A.link = route(M, p, p.roof, gr.id).link; A.linkFrom = p.roof; A.linkTo = gr.id }
    const l = A.link;
    if (!l) { const q = inside(mine, goal.x, goal.z); steer(q.x, q.z); return b }
    const d = Math.hypot(l.ex - p.x, l.ez - p.z);
    if (l.k === "jump") {
      /* back up a little, then run straight at the edge and jump at it */
      const ax = l.ex - l.nx * 3.2, az = l.ez - l.nz * 3.2;
      const along = (p.x - ax) * l.nx + (p.z - az) * l.nz, side = Math.abs((p.x - l.ex) * l.nz - (p.z - l.ez) * l.nx);
      if (along < 0 || side > .6) steer(ax, az, .15);
      else { steer(l.tx, l.tz, .05); b |= B.SPRINT; if (along > 3.05) b |= B.PJUMP | B.JUMP }
    } else if (l.k === "plank") { if (d > .5 && Math.hypot(l.tx - p.x, l.tz - p.z) > Math.hypot(l.tx - l.ex, l.tz - l.ez)) steer(l.ex, l.ez, .12); else steer(l.tx, l.tz, .1) }
    else if (l.k === "zip" || l.k === "sky") {
      /* walk up to it (no sprinting near an edge), then grab the line or drop in */
      if (d > .7) { steer(l.ex, l.ez, .15); if (d < 3) b &= ~B.SPRINT } else b |= l.k === "zip" ? B.PJUMP : B.PUSE;
    }
    /* stuck against something: hop */
    if (Math.hypot(p.vx, p.vz) < .4 && (b & DIRS) && m.tick % 50 === 0) b |= B.PJUMP | B.JUMP;
    return b;
  }

  root.RT = { C, B, DIRS, HELD, PRESS, CH, MAPS, mapOf, roofAt, newMatch, step, movePlayer, viewFor, revealed, inBeam, neonOn, route };
})(typeof window !== "undefined" ? window : globalThis);
