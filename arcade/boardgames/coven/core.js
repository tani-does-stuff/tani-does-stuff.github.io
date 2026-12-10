/* Coven Supper: the rules engine. One shared deck (the Cauldron; `table` in code), a shared discard (the Dregs;
   `side`), a market (the Herb Rack; `pantry`), the Brewing shelf (`oven`), Pockets (`fridge`), banished (`bin`).
   Every brew carries its brewer's seat (o; -1 is the Hedge Witch in 2-player games). Drink your own: brewer line.
   Drink someone else's: guest line, and its brewer gets praise (+1 renown, 2 for generous brews; none for plain).
   Code words kept from the first draft: eat = drink, fl = renown, coins = silver, comp = praise, chef = familiar.
   Pure and serialisable: the state is plain data (no functions), so the host can keep it and send view(s, seat).
   Actions (apply(s, seat, a) returns an error string, or null when it worked):
     {k:"eat", id}  {k:"buy", from:"pantry", id} / {k:"buy", from:"basic", key}  {k:"pick", ids:[...]}
     {k:"picky", id} (chef)  {k:"done", keep:[ids], pass:id|null, req:key?} */
(function (root) {
  "use strict";
  const COV = root.COV = root.COV || {};
  const D = COV.D, HAND = 5, MENU = COV.MENU, MENU_PTS = 4;

  /* ---------- seeded random, kept in the state ---------- */
  function rand(s) { let t = (s.rs += 0x6D2B79F5) | 0; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296 }
  function shuffle(s, a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand(s) * (i + 1)); [a[i], a[j]] = [a[j], a[i]] } return a }
  const mk = (s, k, o) => ({ id: ++s.uid, k, o });
  const log = (s, ...l) => { s.log.push(l); s.logN = (s.logN || 0) + 1; if (s.log.length > 200) s.log.shift() };   /* logN: how many lines ever (the host sends only new ones) */

  function newGame(players, opts, seed) {
    opts = opts || {};
    const n = players.length;
    const s = {
      n, rs: (seed | 0) || 1, uid: 0, opts, round: 1, turn: 0, last: false, over: false, winner: null, pending: null, log: [],
      seats: players.map((p, i) => ({ name: p.name || "Witch " + (i + 1), color: p.color || "#888", chef: p.chef || null, bot: !!p.bot })),
      neighbour: n === 2 && opts.neighbour !== false,
      table: [], side: [], oven: [], bin: [], pantry: [], pile: [], reqs: [], reqPile: [],
      ps: players.map(() => ({ fl: 0, hand: [], fridge: [], passIn: [], played: [], ff: [], coins: 0, buys: 0, comps: 0, compsLast: 0, t: null,
        simmer: [], bonusCoin: 0, bonusDraw: 0, src: { cook: 0, guest: 0, comp: 0, req: 0, menu: 0, lost: 0, hex: 0 } })),
      mods: Object.assign({}, opts.mods || {}), hexes: 0, ladled: null
    };
    for (let i = 0; i < n; i++) for (const k of COV.STARTERS) s.table.push(mk(s, k, i));
    if (s.neighbour) for (const k of COV.STARTERS) s.table.push(mk(s, k, -1));
    shuffle(s, s.table);
    /* the evening's pantry: every dish in the pool, shuffled; the pile is cut to set the length */
    let pool = [];
    s.hexes = s.mods.hex ? (opts.hexes || 12) : 0;
    for (const k of COV.PANTRY_KEYS) { if (opts.noJinx && D[k].jinx) continue; if (D[k].mod && !s.mods[D[k].mod]) continue; for (let c = 0; c < D[k].cp; c++) pool.push(k) }
    shuffle(s, pool);
    const size = opts.pile || (opts.pilePer || 12) * Math.max(3, n);
    s.pile = pool.slice(0, size).map(k => mk(s, k, null));
    for (let i = 0; i < 5; i++) refill(s);
    s.reqPile = shuffle(s, COV.REQS.map(r => r.k));
    if (opts.requests !== false) for (let i = 0; i < 3; i++) s.reqs.push(s.reqPile.pop());
    /* later seats start with a little flavour: the first cook gets first pick of the Pantry and the Requests */
    const head = opts.headStart || [[0], [0], [0, 2], [0, 1, 2], [0, 1, 2, 3], [0, 2, 2, 3, 3]][n];
    s.ps.forEach((P, i) => { P.fl = head[i] || 0; P.src.start = P.fl });
    startTurn(s);
    return s;
  }

  function refill(s) { if (s.pile.length) s.pantry.push(s.pile.pop()); if (!s.pile.length) s.last = true }

  function draw(s, P, n) {
    let last = null;
    for (let i = 0; i < n; i++) {
      if (!s.table.length) { if (!s.side.length) break; s.table = shuffle(s, s.side); s.side = []; log(s, "shuffle") }
      last = s.table.pop(); P.hand.push(last);
      if (last.id === s.ladled) s.ladled = null;
      if (D[last.k].bub) { const seat = s.ps.indexOf(P); log(s, "bubble", seat, last.k, last.o); D[last.k].bub(helper(s, seat, last, "b")) }
    }
    return last;
  }

  function startTurn(s) {
    const P = s.ps[s.turn];
    P.t = { eaten: [], spent: 0, bought: 0, binned: 0, passed: false, bigBuy: false, keep: 1, apron: false, vendor: false, picky: false, praised: {} };
    P.coins = P.bonusCoin || 0; P.buys = 1; P.compsLast = P.comps; P.comps = 0;
    P.hand = P.fridge.concat(P.passIn); P.ff = P.hand.map(c => c.id); P.fridge = []; P.passIn = []; P.played = [];
    const extra = P.bonusDraw || 0; P.bonusCoin = 0; P.bonusDraw = 0;
    draw(s, P, Math.max(0, HAND - P.hand.length) + extra);
    /* simmering brews pay out now, then go to the Dregs */
    const sim = P.simmer || []; P.simmer = [];
    for (const { c, line } of sim) { const d = D[c.k], fn = line === "c" ? d.lc : d.lg; log(s, "later", s.turn, c.k, c.o); if (fn) fn(helper(s, s.turn, c, line)); s.side.push(c) }
  }

  /* ---------- finding cards ---------- */
  const take = (arr, id) => { const i = arr.findIndex(c => c.id === id); return i < 0 ? null : arr.splice(i, 1)[0] };
  const has = (arr, id) => arr.some(c => c.id === id);

  /* ---------- eating: build the x helper for one line of one dish ---------- */
  function helper(s, seat, card, line) {
    const P = s.ps[seat], n = s.n;
    const x = {
      p: seat, drew: null, fromFridge: P.ff.includes(card.id), compsLast: P.compsLast,
      coin: v => { P.coins += v }, buy: v => { P.buys += v },
      draw: v => { x.drew = draw(s, P, v) },
      fl: v => { P.fl += v; P.src[line === "c" ? "cook" : "guest"] += v },
      jinx: () => s.opts.jinxLoss || 2,
      lose: v => { const l = Math.min(v, P.fl); P.fl -= l; P.src.lost += l },
      loseCoin: v => { P.coins = Math.max(0, P.coins - v) },
      count: f => P.t.eaten.filter(f).length,
      cooks: () => new Set(P.t.eaten.map(d => d.o)).size,
      courses: () => new Set(P.t.eaten.map(d => d.co).filter(Boolean)).size,
      hand: () => P.hand.map(c => c.id), side: () => s.side.map(c => c.id),
      top: v => { if (!s.table.length && s.side.length) { s.table = shuffle(s, s.side); s.side = [] } return s.table.slice(-v).map(c => c.id) },
      pantry: max => s.pantry.filter(c => D[c.k].cost <= max).map(c => c.id),
      eatenRivals: () => P.played.filter(c => c.o !== seat).map(c => c.id),
      eatenAgain: () => P.played.filter(c => c.k !== "echo" && c.id !== card.id).map(c => c.id),
      ask: (kind, ids, min, max, prompt) => {
        if (!ids.length || !max) return;
        s.pending = { seat, kind, ids, min: Math.min(min, ids.length), max: Math.min(max, ids.length), prompt, k: card.k, line, card: card.id };
      },
      binSelf: () => { const c = take(P.played, card.id); if (c) s.bin.push(c) },
      binId: id => { const c = take(P.hand, id) || take(s.side, id); if (c) { if (c.k === "hex") s.hexes++; else s.bin.push(c); P.t.binned++; log(s, "bin", seat, c.k, c.o) } },
      takeFromTable: id => { const c = take(s.table, id); if (c) P.hand.push(c) },
      passId: id => { const c = take(P.hand, id); if (c) { crow(s, seat, c); P.t.passed = true } },
      stealId: id => { const c = P.played.find(c => c.id === id); if (c && c.o !== seat) { log(s, "steal", seat, c.k, c.o); c.o = seat } },
      againId: id => { const c = P.played.find(c => c.id === id); if (c) eatLine(s, seat, c, true) },
      gainId: id => { const c = take(s.pantry, id); if (c) { c.o = seat; s.oven.push(c); refill(s); log(s, "gain", seat, c.k) } },
      keep: v => { P.t.keep = Math.max(P.t.keep, v) },
      apron: () => { P.t.apron = true },
      /* brew tricks */
      all: f => s.ps.forEach(f),
      give: (Q, v) => { Q.fl += v; Q.src[Q === P ? (line === "c" ? "cook" : "guest") : "comp"] += v },
      brewerFl: v => { if (card.o >= 0 && s.ps[card.o]) { s.ps[card.o].fl += v; s.ps[card.o].src.comp += v } },
      stir: () => { if (s.side.length) { s.table = shuffle(s, s.table.concat(s.side)); s.side = []; s.ladled = null; log(s, "shuffle") } },
      leader: () => { let best = -1; for (let k = 1; k < n; k++) { const i = (seat + k) % n; if (best < 0 || s.ps[i].fl > s.ps[best].fl) best = i } return best },
      ahead: () => s.ps.map((Q, i) => i).filter(i => i !== seat && s.ps[i].fl > P.fl),
      hex: i => sendHex(s, seat, i),
      hexInHand: () => P.hand.some(c => c.k === "hex"),
      binHexes: v => { for (let k = 0; k < v; k++) { const c = P.hand.find(c => c.k === "hex"); if (!c) break; x.binId(c.id) } },
      ladleId: id => {
        const c = take(P.hand, id); if (!c) return;
        const to = (seat + 1) % n;
        if (ward(s, to, "ladle")) { s.side.push(c); return }
        s.table.push(c); s.ladled = c.id; log(s, "ladle", seat, c.k, c.o, to);
      }
    };
    return x;
  }

  function eatLine(s, seat, card, again) {
    const P = s.ps[seat], d = D[card.k];
    let mine = card.o === seat;
    if (!mine && P.t.apron && !again) { mine = true; P.t.apron = false } else if (!again && d.k !== "hat") P.t.apron = false;
    const line = mine ? "c" : "g";
    P.t.eaten.push({ k: card.k, o: card.o, co: d.co, id: card.id });
    if (d.lc || d.lg) (P.t.simmer = P.t.simmer || {})[card.id] = line;
    const x = helper(s, seat, card, line);
    (mine ? d.c : d.g)(x);
    if (card.k === "salt" && s.seats[seat].chef === "hedgehog") P.coins += 1;
    if (mine && d.co === "ai" && s.seats[seat].chef === "toad") { P.fl += 1; P.src.cook += 1 }
    if (card.o !== seat) {
      if (s.seats[seat].chef === "magpie" && !P.t.vendor) { P.t.vendor = true; P.coins += 1 }
      const O0 = s.opts, tp = P.t.praised;
      if (card.o >= 0 && !d.plain && !(O0.praiseMin && d.cost < O0.praiseMin) && !((tp[card.o] || 0) >= (O0.praiseCap || 1))) {   /* plain brews earn no praise */
        let c = d.gen || 1;
        tp[card.o] = (tp[card.o] || 0) + 1;
        const O = s.ps[card.o]; O.fl += c; O.src.comp += c; O.comps += c;
        log(s, "comp", card.o, seat, card.k, c);
        if (ward(s, card.o, "praise")) { O.fl += 1; O.src.comp += 1; O.comps += 1 }
      }
    }
    log(s, "eat", seat, card.k, card.o, line);
  }

  /* ---------- actions ---------- */
  function apply(s, seat, a) {
    if (s.over) return "the supper is over";
    if (seat !== s.turn) return "not your turn";
    const P = s.ps[seat];
    if (s.pending) {
      if (a.k !== "pick") return "choose first: " + s.pending.prompt;
      const pd = s.pending, ids = (a.ids || []).filter((v, i, l) => l.indexOf(v) === i);
      if (ids.length < pd.min || ids.length > pd.max || ids.some(id => !pd.ids.includes(id))) return "pick " + pd.min + "–" + pd.max;
      s.pending = null;
      const card = { id: pd.card, k: pd.k, o: seat }, fn = D[pd.k][pd.line === "c" ? "rc" : "rg"];
      if (fn) fn(helper(s, seat, card, pd.line), ids);
      return null;
    }
    if (a.k === "eat") {
      const c = take(P.hand, a.id); if (!c) return "not in your hand";
      P.played.push(c); eatLine(s, seat, c, false); return null;
    }
    if (a.k === "buy") {
      if (P.buys < 1) return "no buys left";
      let c;
      if (a.from === "basic") { if (!COV.BASICS.includes(a.key)) return "no such basic"; c = mk(s, a.key, seat) }
      else { c = s.pantry.find(c => c.id === a.id); if (!c) return "not in the pantry" }
      const cost = D[c.k].cost;
      if (P.coins < cost) return "not enough coins";
      if (a.from !== "basic") { take(s.pantry, c.id); refill(s) }
      c.o = seat; P.coins -= cost; P.buys--; P.t.spent += cost; P.t.bought++; if (cost >= 5) P.t.bigBuy = true;
      s.oven.push(c); log(s, "buy", seat, c.k);   /* still cooking: joins the Sideboard at the end of the round */
      return null;
    }
    if (a.k === "picky") {
      if (s.seats[seat].chef !== "cat" || P.t.picky) return "not now";
      const c = P.hand.find(c => c.id === a.id && c.k === "salt" && c.o !== seat); if (!c) return "pick a rival's Pinch of Salt";
      take(P.hand, c.id); s.bin.push(c); P.t.picky = true; draw(s, P, 1); return null;
    }
    if (a.k === "done") {
      const keep = (a.keep || []).filter((v, i, l) => l.indexOf(v) === i), pass = a.pass || null;
      if (keep.some(id => !has(P.hand, id)) || (pass && (!has(P.hand, pass) || keep.includes(pass)))) return "leftovers must be in your hand";
      if (keep.length + (pass ? 1 : 0) > Math.max(1, P.t.keep) || keep.length > P.t.keep) return "too many leftovers";
      if (pass) { crow(s, seat, take(P.hand, pass)); P.t.passed = true; if (s.seats[seat].chef === "crow") { P.fl += 2; P.src.cook += 2 } }
      for (const id of keep) P.fridge.push(take(P.hand, id));
      /* clear your plate: any other dish still in your hand is eaten now (choices it asks for are skipped) */
      if (s.opts.clearPlate !== false) while (P.hand.length) {
        const c = P.hand.shift(); P.played.push(c); eatLine(s, seat, c, false); s.pending = null;
      }
      const sim = P.t.simmer || {};
      for (const c of P.played) if (sim[c.id]) P.simmer.push({ c, line: sim[c.id] });
      s.side.push(...P.hand, ...P.played.filter(c => !sim[c.id])); P.hand = []; P.played = [];
      const met = s.reqs.filter(k => COV.REQS.find(r => r.k === k).ok(P.t, seat));
      if (met.length) {
        const k = met.includes(a.req) ? a.req : met.sort((x, y) => req(y).v - req(x).v)[0], r = req(k);
        const rv = r.v + (s.opts.askBonus || 0); P.fl += rv; P.src.req += rv; s.reqs.splice(s.reqs.indexOf(k), 1); if (s.reqPile.length) s.reqs.push(s.reqPile.pop());
        log(s, "req", seat, k, r.v);
        for (let i = 0; i < s.n; i++) if (i !== seat && ward(s, i, "req")) { s.ps[i].fl += 2; s.ps[i].src.req += 2 }
      }
      s.turn = (s.turn + 1) % s.n;
      if (s.turn === 0) endRound(s);
      if (!s.over) startTurn(s);
      return null;
    }
    return "unknown action";
  }
  const req = k => COV.REQS.find(r => r.k === k);

  /* ---------- brew tricks ---------- */
  /* a Ward in a witch's Pocket triggers by itself; it then goes to the Dregs */
  function ward(s, seat, on) {
    const P = s.ps[seat]; if (!P) return null;
    const i = P.fridge.findIndex(c => D[c.k].ward === on); if (i < 0) return null;
    const c = P.fridge.splice(i, 1)[0]; s.side.push(c); log(s, "ward", seat, c.k, c.o); return c;
  }
  /* a brew sent by crow joins the next hand of the witch on the left (a Mirror Tea sends it on once) */
  function crow(s, seat, c) {
    let to = (seat + 1) % s.n;
    if (ward(s, to, "crow")) to = (to + 1) % s.n;
    s.ps[to].passIn.push(c);
  }
  function sendHex(s, seat, to) {
    if (to < 0 || !s.ps[to] || !s.hexes) return;
    log(s, "hex", seat, to);
    if (ward(s, to, "hex")) return;
    s.hexes--; s.ps[to].passIn.push(mk(s, "hex", -2));
  }

  function endRound(s) {
    s.side.push(...s.oven); s.oven = [];      /* this round's new dishes come out of the oven together */
    if (s.neighbour && s.pantry.length) {     /* the Neighbour buys the cheapest dish */
      const c = s.pantry.slice().sort((a, b) => D[a.k].cost - D[b.k].cost)[0];
      take(s.pantry, c.id); c.o = -1; s.side.push(c); refill(s);
    }
    if (s.pantry.length && s.opts.spoil !== false) { s.bin.push(s.pantry.shift()); refill(s) }   /* the oldest dish spoils */
    if (s.last || s.round >= (s.opts.maxRounds || 30)) return finish(s);
    s.round++;
  }

  function owned(s, seat) {
    const all = [s.table, s.side, s.oven, ...s.ps.flatMap(P => [P.hand, P.fridge, P.passIn, P.played, (P.simmer || []).map(x => x.c)])].flat();
    return all.filter(c => c.o === seat);
  }
  function menus(s, seat) {
    const cs = owned(s, seat).filter(c => !D[c.k].nomenu);
    return Math.min(...MENU.map(m => cs.filter(c => D[c.k].co === m).length));
  }

  function finish(s) {
    s.over = true;
    s.ps.forEach((P, i) => { const m = menus(s, i) * (s.opts.circle || MENU_PTS); P.fl += m; P.src.menu += m });
    s.ps.forEach(P => { const h = [P.hand, P.fridge, P.passIn].flat().filter(c => c.k === "hex").length, l = Math.min(h, P.fl); P.fl -= l; P.src.hex = l });
    const rank = s.ps.map((P, i) => i).sort((a, b) => s.ps[b].fl - s.ps[a].fl || owned(s, a).length - owned(s, b).length);
    s.winner = rank[0]; s.rank = rank;
    log(s, "over", s.winner);
  }

  /* ---------- what one seat may see ---------- */
  function view(s, seat) {
    const v = JSON.parse(JSON.stringify(s));
    delete v.rs;
    const top = s.table[s.table.length - 1];
    v.ladled = s.ladled && top && top.id === s.ladled ? { id: top.id, k: top.k, o: top.o } : null;
    v.table = { count: s.table.length };
    v.pile = { count: s.pile.length };
    v.reqPile = { count: s.reqPile.length };
    v.ps.forEach((P, i) => {
      P.owned = owned(s, i).length; P.menus = menus(s, i);
      if (i !== seat) { P.hand = { count: P.hand.length }; P.fridge = { count: P.fridge.length }; P.passIn = { count: P.passIn.length } }
    });
    if (v.pending && v.pending.seat === seat && v.pending.kind === "take") v.pending.cards = s.table.filter(c => v.pending.ids.includes(c.id));
    if (v.pending && v.pending.seat !== seat) v.pending = { seat: v.pending.seat, prompt: v.pending.prompt };
    v.you = seat;
    return v;
  }

  COV.HAND = HAND; COV.MENU_PTS = MENU_PTS;
  COV.newGame = newGame; COV.apply = apply; COV.view = view; COV.owned = owned; COV.menus = menus; COV.req = req;
})(typeof window !== "undefined" ? window : globalThis);
