/* The Night Tram Company: conductors who lay copper rails along the alleys and run one tram car through the market.
   They score from a timetable (depots the car stops at), lines (rails joining depots of different suits), a
   cross-town line, depots, and fares. Anyone may ride the rails (a longer move for a card); the Tram may refuse one
   ride a round. Riding goes through the core's generic routes hook, pulling rails up through the shared stamp action,
   and the car can be attacked like a crate: no other faction ever needs to know the Tram exists. */
(function (root) {
  "use strict";
  const NM = root.NM;
  const DPTS = [1, 1, 2, 3];                                 /* the 1st to 4th depot */
  const DCARDS = 1;                                          /* cards a depot costs */
  const STOPS = 3;                                           /* depot stops that score in one run */
  const RUN = 3;                                             /* the car runs (and riders ride) up to 3 alleys */
  const key = (a, b) => Math.min(a, b) + "-" + Math.max(a, b);
  const ends = k => k.split("-").map(Number);
  const T = s => s.fs.tram;
  const railsMax = () => 14;
  const depotsAt = (s, i) => s.cl[i].b.filter(b => b.f === "tram").length;
  /* clearings the network reaches: rails, depots and the car */
  function network(s) {
    const st = T(s), set = new Set();
    for (const r of st.rails) for (const e of ends(r)) set.add(e);
    s.cl.forEach((c, i) => { if (c.b.some(b => b.f === "tram")) set.add(i) });
    if (st.car != null) set.add(st.car);
    return set;
  }
  /* shortest path along rails, up to max alleys (null if none) */
  function railPath(st, from, to, max) {
    const rails = new Set(st.rails), prev = { [from]: null }, q = [[from, 0]];
    while (q.length) { const [c, d] = q.shift(); if (c === to) break; if (d >= max) continue; for (const j of NM.ADJ[c]) if (!(j in prev) && rails.has(key(c, j))) { prev[j] = c; q.push([j, d + 1]) } }
    if (!(to in prev)) return null;
    const p = []; for (let c = to; c != null; c = prev[c]) p.unshift(c); return p;
  }
  /* which clearings each rail-connected group holds */
  function groups(st) {
    const adj = {}; for (const r of st.rails) { const [a, b] = ends(r); (adj[a] = adj[a] || []).push(b); (adj[b] = adj[b] || []).push(a) }
    const g = {}; let n = 0;
    for (const start of Object.keys(adj).map(Number)) { if (g[start] != null) continue; const q = [start]; g[start] = n; while (q.length) { const c = q.shift(); for (const j of adj[c]) if (g[j] == null) { g[j] = n; q.push(j) } } n++ }
    return g;
  }
  /* new lines (depots of different suits joined by rails) and the cross-town line score once each */
  function checkLines(s, K) {
    const st = T(s), g = groups(st), deps = [];
    s.cl.forEach((c, i) => { if (c.b.some(b => b.f === "tram")) deps.push(i) });
    for (let a = 0; a < deps.length; a++) for (let b = a + 1; b < deps.length; b++) {
      const i = deps[a], j = deps[b], si = K.CL[i].s, sj = K.CL[j].s;
      if (si === sj || g[i] == null || g[i] !== g[j]) continue;
      const pair = [si, sj].sort().join("");
      if (st.lines.includes(pair)) continue;
      st.lines.push(pair);
      const far = K.dist([i])[j] >= 4, pts = 3 + (far ? 1 : 0);
      s.log.push(["line", i, j, pts]); K.gain(s, "tram", pts, "opened a line");
    }
    if (!st.cross && [[0, 11], [3, 8]].some(([a, b]) => g[a] != null && g[a] === g[b])) { st.cross = true; s.log.push(["cross"]); K.gain(s, "tram", 4, "a cross-town line") }
  }
  function bankFares(s, K, keep) {
    const st = T(s), per = 2;
    const kept = st.fare.filter(c => keep && keep.includes(c.id)), banked = st.fare.filter(c => !(keep && keep.includes(c.id)));
    st.fare = [];
    for (const c of kept) s.hands.tram.push(c);
    for (const c of banked) s.discard.push(c);
    st.bank += banked.length;
    const pts = Math.floor(st.bank / per); st.bank -= pts * per;
    if (kept.length || banked.length) s.log.push(["fares", kept.length, banked.length, pts]);
    if (pts) K.gain(s, "tram", pts, "fares");
  }

  const def = {
    id: "tram", name: "Night Tram Company", short: "Tram", min: 2, order: 5,
    rules: {
      home: 3, warriors: 8, pipName: "depots", DPTS, refusable: true,
      buildings: { depot: { n: "Depot", pip: true } },
      hitOrder: ["depot"],
      setupOrder: 1.5, homeOk: (i, K) => K.CL[i].slots >= 2,
      state: s => ({ duel: s.facs.length === 2, n: s.facs.length, rails: [], car: null, broken: false, refused: false, fare: [], bank: 0, mustRun: false, depots: 0, lines: [], cross: false, recruited: false }),
      setup(s, home, K) {
        const st = T(s);
        K.build(s, home, "tram", "depot"); st.depots = 1; K.addWar(s, home, "tram", 2); st.car = home;
        /* two free rails out of the first depot, away from other factions' homes where possible */
        const r = K.reserved(s, "tram"), opts = K.ADJ[home].slice().sort((a, b) => (r.has(a) ? 1 : 0) - (r.has(b) ? 1 : 0));
        for (const j of opts.slice(0, 2)) st.rails.push(key(home, j));
      },
      startTurn(s, K) {
        const st = T(s); s.acts = (st.n >= 4 ? 3 : 2) + (st.depots >= 3 ? 1 : 0);   /* four factions: a busier table, one more action */ st.refused = false; st.recruited = false; st.mustRun = false;
        if (st.car == null) return;
        if (st.broken) { st.broken = false; s.log.push(["repaired", st.car]); return }
        if (!st.rails.some(r => ends(r).includes(st.car))) { s.log.push(["stranded", st.car]); if (s.score.tram > 0) s.score.tram -= 1; return }
        st.mustRun = true;
      },
      endTurn(s, K) { bankFares(s, K, null) },
      draws: s => 1 + (T(s).depots >= 2 ? 1 : 0),
      gate(s, a) { if (T(s).mustRun && a.k !== "run" && a.k !== "fares") return "Run the timetable first: the car has to move." },
      onLost(s, i, b) { if (b.t === "depot") T(s).depots-- },
      /* last stop: conductors defending a depot fight harder */
      hitBonus: (s, i, attacking) => !attacking && depotsAt(s, i) ? 1 : 0,
      /* riding: everyone (the Tram too) may move up to 3 alleys along the rails */
      routes: (s) => { const st = s.fs && s.fs.tram; return st && st.rails && st.rails.length ? { alleys: new Set(st.rails), max: RUN } : null },
      onRide(s, mover, card) { T(s).fare.push(card); s.log.push(["fare", mover]) },
      canRefuse: s => !s.fs.tram.refused,
      onRefuse(s) { T(s).refused = true },
      /* the car can be attacked: hits take conductors, then a depot, then break the car down */
      raidable: (s, i) => { const st = s.fs && s.fs.tram; return !!st && st.car === i && !st.broken },
      onRaid(s, i, by, K) { const st = T(s); st.broken = true; st.mustRun = false; s.log.push(["breakdown", i, by]); K.gain(s, by, 1, "broke down the tram") },
      /* rails are the Tram's "pests": others pull them up with the shared stamp action */
      pests: (s, i) => T(s).rails.filter(r => ends(r).includes(i)).length,
      trample(s, i, by, all) {
        const st = T(s), here = st.rails.filter(r => ends(r).includes(i));
        /* the Tram keeps the rail its car stands on for as long as it can */
        here.sort((a, b) => (ends(a).includes(st.car) ? 1 : 0) - (ends(b).includes(st.car) ? 1 : 0));
        const gone = all ? here : here.slice(0, 1);
        st.rails = st.rails.filter(r => !gone.includes(r));
        return gone.length;
      },
      view: (s, priv, mine) => mine ? priv : Object.assign({}, priv, { fare: priv.fare.map(() => ({})) }),
      actions: {
        run(s, a, ctx, K) {
          const st = T(s);
          if (!st.mustRun) return "The car has already run this turn.";
          if (!Array.isArray(a.path) || a.path.length < 2 || a.path.length > RUN + 1 || a.path[0] !== st.car || !a.path.every(K.inRange) || new Set(a.path).size !== a.path.length) return "Pick where the car goes (up to 3 alleys along the rails).";
          if (!a.path.every((c, k) => k === 0 || st.rails.includes(key(a.path[k - 1], c)))) return "The car only runs on rails.";
          const n = a.n | 0, end = a.path[a.path.length - 1];
          if (n < 0 || n > 3 || n > K.war(s.cl[st.car], "tram")) return "Up to 3 conductors can ride along.";
          if (n) { K.addWar(s, st.car, "tram", -n); K.addWar(s, end, "tram", n) }
          const stops = [...new Set(a.path.slice(1).filter(c => depotsAt(s, c)))].slice(0, st.n === 3 ? 2 : STOPS);
          st.car = end; st.mustRun = false;
          s.log.push(["run", a.path[0], end, a.path.length - 1, stops.length, n]);
          /* a crowded market (three or more factions) leaves fewer places for depots: each stop is worth more */
          if (stops.length) K.gain(s, "tram", stops.length * (st.n >= 3 ? 2 : 1), "the timetable");
          return "";
        },
        lay(s, a, ctx, K) {
          const st = T(s);
          if (!K.inRange(a.c) || !Array.isArray(a.alleys) || !a.alleys.length || a.alleys.length > 2 || new Set(a.alleys).size !== a.alleys.length) return "Pick a clearing and one or two alleys.";
          if (!network(s).has(a.c)) return "Lay rails from a clearing your network reaches.";
          for (const al of a.alleys) { const [x, y] = typeof al === "string" ? ends(al) : [NaN, NaN]; if (!(x === a.c || y === a.c) || !K.ADJ[x] || !K.ADJ[x].includes(y)) return "Rails go on alleys out of that clearing."; if (st.rails.includes(key(x, y))) return "There are rails there already." }
          if (st.rails.length + a.alleys.length > railsMax(st)) return "Not enough rails left.";
          const card = s.hands.tram.find(x => x.id === a.card);
          if (!card || !K.cardFits(card, K.CL[a.c].s)) return "Pay with a card of that clearing's suit.";
          if (!ctx.needAct()) return "No actions left.";
          ctx.spend(); K.payCard(s, "tram", a.card);
          for (const al of a.alleys) { const [x, y] = ends(al); st.rails.push(key(x, y)) }
          s.log.push(["lay", a.c, a.alleys.length]); checkLines(s, K); return "";
        },
        depot(s, a, ctx, K) {
          const st = T(s);
          if (!K.inRange(a.c) || !Array.isArray(a.cards) || a.cards.length !== DCARDS) return "Pick a clearing and a card.";
          const suit = K.CL[a.c].s, hand = s.hands.tram;
          if (!(K.war(s.cl[a.c], "tram") || st.car === a.c)) return "A depot needs your conductors or the car there.";
          if (depotsAt(s, a.c)) return "There's already a depot there.";
          if (K.freeSlots(s, a.c) < 1) return "No room left there.";
          if (st.depots >= 4) return "You have all four depots.";
          if (a.cards.some(id => { const k = hand.findIndex(x => x.id === id); return k < 0 || !K.cardFits(hand[k], suit) })) return "Pay with a card of that clearing's suit.";
          if (!ctx.needAct()) return "No actions left.";
          ctx.spend();
          for (const id of a.cards) K.payCard(s, "tram", id);
          K.build(s, a.c, "tram", "depot"); st.depots++;
          s.log.push(["depot", a.c]); K.gain(s, "tram", DPTS[st.depots - 1] || 3, "opened a depot"); checkLines(s, K); return "";
        },
        trrecruit(s, a, ctx, K) {
          const st = T(s);
          if (st.recruited) return "Once a turn.";
          if (!st.supply) return "No conductors left.";
          if (!ctx.needAct()) return "No actions left.";
          ctx.spend(); st.recruited = true;
          let n = 0; s.cl.forEach((c, i) => c.b.forEach(b => { if (b.f === "tram" && st.supply > 0) { K.addWar(s, i, "tram", 1); n++ } }));
          s.log.push(["recruit", "tram", n]); return "";
        },
        fares(s, a, ctx, K) {
          if (!T(s).fare.length) return "The fare box is empty.";
          bankFares(s, K, Array.isArray(a.keep) ? a.keep : []); return "";
        }
      },
      /* for the simulation */
      bot(s, K, rnd) {
        const A = [], st = T(s), h = s.hands.tram;
        if (st.mustRun) {
          const opts = [];
          const walk = (p) => { if (p.length > 1) opts.push(p.slice()); if (p.length > RUN) return; const c = p[p.length - 1]; for (const j of K.ADJ[c]) if (!p.includes(j) && st.rails.includes(key(c, j))) { p.push(j); walk(p); p.pop() } };
          walk([st.car]);
          for (const p of opts) { const stops = Math.min(2, new Set(p.slice(1).filter(c => depotsAt(s, c))).size), end = p[p.length - 1], build = !depotsAt(s, end) && K.freeSlots(s, end) > 0 && h.some(x => K.cardFits(x, K.CL[end].s)) ? 6 : 0; A.push({ k: "run", path: p, n: Math.min(1, K.war(s.cl[st.car], "tram")), w: 20 + stops * 10 + build + rnd() * 3 }) }
          return A;
        }
        const net = network(s);
        if (st.rails.length < railsMax(st)) for (const c of net) {
          const card = h.find(x => K.cardFits(x, K.CL[c].s)); if (!card) continue;
          const free = K.ADJ[c].filter(j => !st.rails.includes(key(c, j))).map(j => key(c, j));
          if (free.length) A.push({ k: "lay", c, card: card.id, alleys: free.slice(0, Math.min(2, railsMax(st) - st.rails.length)), w: 6 });
        }
        for (let i = 0; i < 12; i++) { const fit = h.filter(x => K.cardFits(x, K.CL[i].s)); if (fit.length >= DCARDS) A.push({ k: "depot", c: i, cards: fit.slice(0, DCARDS).map(x => x.id), w: 7 }) }
        A.push({ k: "trrecruit", w: 1 });
        if (st.fare.length) A.push({ k: "fares", keep: [], w: 1 });
        return A;
      }
    }
  };

  /* ---------- the player screen ---------- */
  const P = k => ends(k).map(i => NM.CL[i].s + (i + 1)).join("–");
  def.ui = {
    moments: l => ({ line: ["route", "New line open!"], cross: ["train-tram", "Cross-town line!"], breakdown: ["car-burst", "Breakdown!"], stranded: ["triangle-exclamation", "Stranded"], repaired: ["wrench", "Back on the rails"] })[l[0]] || null,
    /* the player board: a tram ticket */
    theme: { cls: "th-tram", motto: "Mind the gap. Next stop: everywhere." },
    stats: x => { const st = x.F; return [["train-tram", "Car", st.car == null ? "shed" : st.broken ? "broken" : `${NM.CL[st.car].s}${st.car + 1}`], ["ticket", "Depots", `${st.depots}/4`], ["road", "Rails", `${st.rails.length}/${railsMax(st)}`], ["user-tie", "Crew", st.supply], ["coins", "Fares", st.fare.length], ["piggy-bank", "Banked", `${st.bank}/2`]] },
    buttons(x) {
      const st = x.F, run = st.mustRun;
      x.btn("run", "Run the timetable", run, "The car must move up to 3 alleys along the rails");
      x.btn("lay", "Lay rails", !run && x.v.acts > 0 && st.rails.length < railsMax(st), "Action: pay a card of a clearing's suit for up to 2 rails out of it");
      x.btn("depot", "Depot", !run && x.v.acts > 0 && st.depots < 4, "Action: a card of the clearing's suit, where you have conductors or the car");
      x.xbtn("trrecruit", "Recruit", !run && x.v.acts > 0 && !st.recruited && st.supply > 0, "Action, once a turn: 1 conductor at every depot");
      if (st.fare && st.fare.length) x.btn("fares", `Fare box (${st.fare.length})`, true, "Keep fare cards or bank them for points");
    },
    targets(mode, x, T2) {
      const v = x.v, st = x.F;
      if (mode === "run" && st.car != null) for (let i = 0; i < 12; i++) { if (i !== st.car && railPath(st, st.car, i, RUN)) T2.add(i) }
      else if (mode === "lay") { const net = network(v); for (const c of net) if (NM.ADJ[c].some(j => !st.rails.includes(key(c, j))) && v.hand.some(k => x.fits(k, NM.CL[c].s))) T2.add(c) }
      else if (mode === "depot") v.cl.forEach((c, i) => { if ((x.has("tram", i) || st.car === i) && !c.b.some(b => b.f === "tram") && c.b.length < NM.CL[i].slots && v.hand.filter(k => x.fits(k, NM.CL[i].s)).length >= DCARDS) T2.add(i) });
    },
    pick(mode, i, x) { if (mode === "run") { x.sel.c = i; x.sel.n = Math.min(1, x.has("tram", x.F.car)); return false } },
    prompt(mode, x) {
      const v = x.v, st = x.F, c = x.sel.c;
      /* every popup: a title, one line on what it gets you, then numbered steps */
      /* a clearing's name plus the label it has on the board (L3, C1, M2) */
      const SC = { L: "#d8452f", C: "#d9a521", M: "#4f7fd0" };
      const CC = i => `${x.C(i)} <span class="nmclab" style="--s:${SC[NM.CL[i].s]}">${NM.CL[i].s}${i + 1}</span>`;
      const step = (n, t) => `<p class="lbl"><b>${n}</b> ${t}</p>`;
      const cardBtns = (list, on, attr) => list.length ? `<div class="row">${list.map(k => `<button class="btn sm${on(k) ? "" : " ghost"}" ${attr}="${k.id}">${x.esc(k.n)} <small>${x.SUITN[k.s]}</small></button>`).join("")}</div>` : `<p class="note">You have no card that fits.</p>`;
      if (mode === "fares") {
        const keep = x.picks.length, bank = st.fare.length - keep, after = st.bank + bank, pts = Math.floor(after / 2);
        return `<div class="pick"><h3>Empty the fare box</h3><p class="note">Riders paid you these cards. Take the ones you want into your hand; the rest go in the bank. Every 2 cards in the bank score 1 point. (Whatever is still in the box at the end of your turn is banked.)</p>
          ${step(1, "Tap the cards to take into your hand")}${cardBtns(st.fare, k => x.picks.includes(k.id), "data-pk")}
          <p class="note">Bank now: ${st.bank} card${st.bank === 1 ? "" : "s"} → after this: ${after} = <b>+${pts} point${pts === 1 ? "" : "s"}</b>${after % 2 ? ", 1 card left over" : ""}</p>
          <button class="btn sm" data-x="dofares">Take ${keep}, bank ${bank}</button> <button class="btn sm ghost" data-x="cancel">Cancel</button></div>`;
      }
      if (c == null) return;
      if (mode === "run") {
        const p = railPath(st, st.car, c, RUN); if (!p) return;
        const cap = st.n === 3 ? 2 : STOPS, each = st.n >= 3 ? 2 : 1;
        const stops = Math.min(cap, new Set(p.slice(1).filter(j => v.cl[j].b.some(b => b.f === "tram"))).size), max = Math.min(3, x.has("tram", st.car)), n = x.sel.n || 0;
        return `<div class="pick"><h3>Run the tram to ${CC(c)}</h3><p class="note">${p.length - 1} alley${p.length > 2 ? "s" : ""} away · stops at ${stops} of your depots · <b>+${stops * each} point${stops * each === 1 ? "" : "s"}</b>${each > 1 ? " (2 per depot with 3+ factions)" : ""}</p>
          ${max ? `${step(1, `Conductors riding along to ${CC(c)} (optional)`)}<span class="step"><button data-tn="-1">−</button><b>${n}</b><button data-tn="1" ${n >= max ? "disabled" : ""}>+</button></span> of ${max}` : ""}
          <p style="margin:8px 0 0"><button class="btn sm" data-x="dorun">Run the tram${stops ? ` (+${stops * each})` : ""}</button> <button class="btn sm ghost" data-x="cancel">Cancel</button></p></div>`;
      }
      if (mode === "lay") {
        const free = NM.ADJ[c].filter(j => !st.rails.includes(key(c, j))), cards = v.hand.filter(k => x.fits(k, NM.CL[c].s)), al = x.sel.al || [];
        return `<div class="pick"><h3>Lay rails from ${CC(c)}</h3><p class="note">Up to 2 new rails out of this clearing, for one ${x.SUITN[NM.CL[c].s]} card. Rails take the tram further and link depots into lines.</p>
          ${step(1, "Where should the rails go? (pick 1 or 2)")}<div class="row">${free.map(j => { const k = key(c, j); return `<button class="btn sm${al.includes(k) ? "" : " ghost"}" data-al="${k}">→ ${CC(j)}</button>` }).join("")}</div>
          ${step(2, `Pay with a ${x.SUITN[NM.CL[c].s]} card`)}${cardBtns(cards, k => x.sel.card === k.id, "data-lc")}
          <p style="margin:8px 0 0"><button class="btn sm" data-x="dolay" ${al.length && x.sel.card != null ? "" : "disabled"}>Lay ${al.length || ""} rail${al.length === 1 ? "" : "s"}</button> <button class="btn sm ghost" data-x="cancel">Cancel</button></p></div>`;
      }
      if (mode === "depot") {
        const suit = NM.CL[c].s, ok = v.hand.filter(k => x.fits(k, suit)), pts = DPTS[st.depots] || 3;
        return `<div class="pick"><h3>Open a depot in ${CC(c)}</h3><p class="note"><b>+${pts} point${pts === 1 ? "" : "s"}</b> now. Later: the tram scores when it stops here, you can recruit conductors here, and it counts as a ${x.SUITN[suit]} symbol for crafting.</p>
          ${step(1, `Pay with ${DCARDS === 1 ? "a" : DCARDS} ${x.SUITN[suit]} card${DCARDS === 1 ? "" : "s"}`)}${cardBtns(ok, k => x.picks.includes(k.id), "data-pk")}
          <p style="margin:8px 0 0"><button class="btn sm" data-x="dodepot" ${x.picks.length === DCARDS ? "" : "disabled"}>Open the depot (+${pts})</button> <button class="btn sm ghost" data-x="cancel">Cancel</button></p></div>`;
      }
    },
    maxPicks: mode => mode === "depot" ? DCARDS : mode === "fares" ? 99 : 0,
    click(d, x) {
      const st = x.F;
      if (d.tn) { x.sel.n = Math.max(0, Math.min(Math.min(3, x.has("tram", st.car)), (x.sel.n || 0) + +d.tn)); x.render(); return true }
      if (d.al) { const al = x.sel.al || []; x.sel.al = al.includes(d.al) ? al.filter(k => k !== d.al) : al.concat(d.al).slice(-2); x.render(); return true }
      if (d.lc) { x.sel.card = +d.lc; x.render(); return true }
      if (d.x === "dorun") { x.act({ k: "run", path: railPath(st, st.car, x.sel.c, RUN), n: x.sel.n || 0 }); return true }
      if (d.x === "dolay") { x.act({ k: "lay", c: x.sel.c, card: x.sel.card, alleys: x.sel.al }); return true }
      if (d.x === "dodepot") { x.act({ k: "depot", c: x.sel.c, cards: x.picks }); return true }
      if (d.x === "dofares") { x.act({ k: "fares", keep: x.picks }); return true }
      if (d.x === "trrecruit") { x.act({ k: "trrecruit" }); return true }
    },
    status: x => x.F.mustRun ? " · run the timetable first" : "",
    tips: { run: "The tram must run first each turn: pick a glowing clearing up to 3 alleys away along your rails.", lay: "Pick a clearing your rails, depots or tram already reach.", depot: "Pick a clearing with your conductors or the tram, and room for a building." },
    panel(x) {
      const st = x.F;
      const lines = st.lines.length ? st.lines.map(p => p.split("").map(s => x.SUITN[s]).join("–")).join(", ") : "none yet";
      return `<p>Lines: ${lines}${st.cross ? " · cross-town line open" : ""} · 2 banked fares make a point${st.refused ? " · ride refused this round" : ""}</p>
        <p class="note">Everyone can ride your rails (up to 3 alleys for a card). You may refuse one ride a round.</p>`;
    },
    words(l, x) {
      switch (l[0]) {
        case "run": return `The tram ran from ${x.C(l[1])} to ${x.C(l[2])}${l[4] ? `, stopping at ${l[4]} depot${l[4] === 1 ? "" : "s"}` : ""}${l[5] ? ` with ${l[5]} conductor${l[5] === 1 ? "" : "s"} aboard` : ""}`;
        case "lay": return `The Tram laid ${l[2]} rail${l[2] === 1 ? "" : "s"} out of ${x.C(l[1])}`;
        case "depot": return `The Tram opened a depot in ${x.C(l[1])}`;
        case "line": return `A new line: ${x.C(l[1])} to ${x.C(l[2])} (+${l[3]})`;
        case "cross": return "The cross-town line is open! (+4)";
        case "fare": return `The ${x.FN(l[1])} paid a fare`;
        case "fares": return `The Tram kept ${l[1]} fare card${l[1] === 1 ? "" : "s"} and banked ${l[2]}${l[3] ? ` (+${l[3]})` : ""}`;
        case "stranded": return `The tram is stranded in ${x.C(l[1])}: no rails out (−1)`;
        case "breakdown": return `The ${x.FN(l[2])} broke down the tram in ${x.C(l[1])}`;
        case "repaired": return `The tram is repaired in ${x.C(l[1])}`;
        case "recruit": if (l[1] === "tram") return `${l[2]} conductor${l[2] === 1 ? "" : "s"} joined at the depots`; break;
      }
    },
    sound(l, tone) { if (l[0] === "run" && l[4]) { tone(1320, .12, "triangle"); setTimeout(() => tone(1320, .12, "triangle"), 160) } else if (l[0] === "line" || l[0] === "cross") tone(880, .2, "triangle"); else if (l[0] === "breakdown") tone(110, .3, "square") }
  };

  /* ---------- the board ---------- */
  const TRAM = `<i class="fa-solid fa-train-tram" aria-hidden="true"></i>`;
  def.art = {
    col: 0xe0602a, css: "#ff7a45", chip: "hex",
    warrior: {
      kind: "conductor", name: "Conductor", plural: "conductors",
      /* a navy coat with brass buttons, a peaked cap in the player's colour */
      make(tr, A) {
        const { T, M, own, glow, place } = A, g = new T.Group(), coat = own(0x2a3a6a, .3);
        g.add(place(new T.Mesh(new T.CylinderGeometry(.07, .1, .24, 6), coat), [0, .13, 0]));
        for (const y of [.1, .17]) g.add(place(new T.Mesh(new T.BoxGeometry(.02, .02, .02), glow(0xf2c23a)), [.08, y, 0]));
        g.add(place(new T.Mesh(new T.BoxGeometry(.1, .1, .1), M(0xe8b48c)), [0, .3, 0]));
        g.add(place(new T.Mesh(new T.CylinderGeometry(.065, .065, .05, 8), own(tr, .4)), [0, .37, 0]));
        g.add(place(new T.Mesh(new T.BoxGeometry(.06, .015, .1), M(0x1d140c)), [.06, .35, 0]));
        g.scale.setScalar(1.55); return g;
      }
    },
    buildings: {
      depot(col, tr, A) {
        const { T, M, own, glow, place } = A, g = new T.Group();
        g.add(place(new T.Mesh(new T.BoxGeometry(.3, .28, .26), own(col, .3)), [0, .14, 0]));
        g.add(place(new T.Mesh(new T.BoxGeometry(.36, .04, .32), M(0x2a180c)), [0, .3, 0]));
        g.add(place(new T.Mesh(new T.CylinderGeometry(.06, .06, .02, 12), glow(0xf6ecd0)), [0, .22, .14], [Math.PI / 2, 0, 0]));
        g.add(place(new T.Mesh(new T.BoxGeometry(.18, .02, .2), own(tr, .4)), [.18, .26, 0], [0, 0, -.4]));
        return g;
      }
    },
    /* rails on the alleys and the tram car */
    extras(v, A, add) {
      const st = v.fs.tram; if (!st) return;
      const { T, M, own, glow, place } = A, rail = own(0xff9a4a, .55), tie = M(0x2a180c);
      /* a warm glow under the track so the line reads from across the table */
      const under = new T.MeshBasicMaterial({ color: 0xff7a2a, transparent: true, opacity: .28, depthWrite: false });
      for (const r of st.rails) {
        const [a, b] = ends(r), P = NM.CL[a], Q = NM.CL[b], len = Math.hypot(Q.x - P.x, Q.z - P.z), ang = -Math.atan2(Q.z - P.z, Q.x - P.x), L = len - 1.4;
        const g = new T.Group(); g.position.set((P.x + Q.x) / 2, .07, (P.z + Q.z) / 2); g.rotation.y = ang;
        const glowStrip = new T.Mesh(new T.PlaneGeometry(L, .5), under); glowStrip.rotation.x = -Math.PI / 2; glowStrip.position.y = -.015; g.add(glowStrip);
        for (let k = -L / 2 + .06; k < L / 2; k += .2) g.add(place(new T.Mesh(new T.BoxGeometry(.06, .03, .34), tie), [k, 0, 0]));
        for (const sd of [-.1, .1]) g.add(place(new T.Mesh(new T.BoxGeometry(L, .05, .05), rail), [0, .035, sd]));
        /* little end posts at each plaza edge, in the Tram's colour */
        for (const e of [-L / 2, L / 2]) g.add(place(new T.Mesh(new T.BoxGeometry(.06, .16, .06), glow(0xffb27a)), [e, .08, 0]));
        add(g, { k: "rail", r });
      }
      if (st.car != null) {
        const P = NM.CL[st.car], g = new T.Group(), body = st.broken ? M(0x4a5048) : M(0x2f8a6a);
        g.add(place(new T.Mesh(new T.BoxGeometry(.5, .22, .24), body), [0, .16, 0]));
        g.add(place(new T.Mesh(new T.BoxGeometry(.52, .04, .26), M(0xe8d8b0)), [0, .29, 0]));
        for (const x of [-.15, 0, .15]) g.add(place(new T.Mesh(new T.BoxGeometry(.1, .08, .245), st.broken ? M(0x2a2a2a) : glow(0xffd27a)), [x, .2, 0]));
        g.add(place(new T.Mesh(new T.BoxGeometry(.04, .05, .06), glow(st.broken ? 0x553322 : 0xfff2b0)), [.26, .12, 0]));
        g.add(place(new T.Mesh(new T.BoxGeometry(.012, .3, .012), M(0x2a180c)), [-.1, .44, 0], [0, 0, -.6]));
        g.position.set(P.x - .2, .05, P.z - .5); g.rotation.y = .2; if (st.broken) g.rotation.z = .12;
        add(g, { k: "car", c: st.car, broken: st.broken });
      }
    },
    labelChip: (i, v) => v.fs.tram && v.fs.tram.car === i ? `<i class="trc${v.fs.tram.broken ? " bk" : ""}" title="${v.fs.tram.broken ? "The tram car (broken down)" : "The tram car"}">${TRAM}</i>` : "",
    /* the TV guide's flat board */
    svg(v) {
      const st = v.fs.tram; if (!st) return "";
      let o = "";
      for (const r of st.rails) { const [a, b] = ends(r), P = NM.CL[a], Q = NM.CL[b]; o += `<line x1="${P.x}" y1="${P.z}" x2="${Q.x}" y2="${Q.z}" stroke="#e8843f" stroke-width=".14" stroke-dasharray=".05 .07"/><line x1="${P.x}" y1="${P.z}" x2="${Q.x}" y2="${Q.z}" stroke="#ffb27a" stroke-width=".04"/>` }
      if (st.car != null) { const P = NM.CL[st.car]; o += `<rect x="${P.x - .55}" y="${P.z - .72}" width=".5" height=".26" rx=".05" fill="${st.broken ? "#4a5048" : "#2f8a6a"}" stroke="#000" stroke-width=".03"/><rect x="${P.x - .5}" y="${P.z - .68}" width=".4" height=".08" fill="#ffd27a"/>` }
      return o;
    },
    info: {
      conductor: d => `A Tram warrior (${d.n} here). Conductors fight and count toward ruling, and fight 1 hit harder when they defend a depot. Up to 3 can ride along with the car.`,
      depot: d => `A depot: a ${d.suit} pip for crafting, a timetable stop (+1 when the car stops here), recruiting. Depots of different suits joined by rails make lines. Wrecking it scores 1.`,
      car: d => d.broken ? "The tram car, broken down: it skips its next run, then it's repaired." : "The tram car. It must run up to 3 alleys along the rails every Tram turn, scoring 1 per depot it stops at. Attack it in battle (after any conductors and a depot there) to break it down for a run: +1.",
      rail: () => "Copper rails. Anyone standing on the network can ride up to 3 alleys along them for one move, paying the Tram a card. Stamp where you have warriors to pull one up."
    },
    tokenNames: { car: "Tram car", rail: "Rails" },
    overview(i, c, v) {
      const st = v.fs.tram; if (!st) return [];
      const out = st.rails.filter(r => ends(r).includes(i)).map(r => ends(r).find(e => e !== i));
      const rows = [];
      if (out.length) rows.push([`<i class="trc">${TRAM}</i>`, `Rails lead to ${out.map(j => `${NM.CL[j].s}${j + 1}`).join(", ")}: ride up to 3 alleys from here for a card.`]);
      if (st.car === i) rows.push([`<i class="trc${st.broken ? " bk" : ""}">${TRAM}</i>`, st.broken ? "The tram car is here, broken down." : "The tram car is here: it can be attacked."]);
      return rows;
    },
    legend: [
      [`<i class="w tram" style="--k:#ff7a45">1</i>`, "<b>Conductor</b>: warrior."],
      [`<i class="ic" style="color:#ff7a45"><i class="fa-solid fa-ticket" aria-hidden="true"></i></i>`, "<b>Depot</b>: timetable stop, crafting, recruiting; +1 hit defending."],
      [`<i class="trc">${TRAM}</i>`, "<b>Tram car</b> and <b>rails</b>: ride the rails (up to 3 alleys) for a card; stamp to pull one up; attack the car to break it down."]
    ]
  };
  def.card = {
    setup: "The Tram sets up second: its first depot goes in a clearing with 2 or more slots, with 2 conductors and the car, and 2 free rails out of it.",
    howto: [["Your turn", ["<b>Timetable</b> first: the car must run up to 3 alleys along your rails. Each depot it stops at scores 1, up to 3 stops. Stranded with no rails out: −1; broken down: it skips the run.", "2 actions, plus 1 with 3 or more depots.", "At the end of your turn the fare box is emptied: every 2 banked fare cards score 1.", "Draw 1 card, plus 1 with 2 or more depots."]],
      ["Actions", ["<b>Lay rails</b> (action): pay a card of a clearing's suit for up to 2 rails on alleys out of it. The clearing must be on your network. 14 rails.", "<b>Depot</b> (action): where you have conductors or the car and a free slot, paying a card of the clearing's suit. One per clearing, up to 4; they score 1, 1, 2, 3.", "<b>Recruit</b> (action, once a turn): 1 conductor at every depot.", "<b>Fare box</b> (free): keep fare cards for your hand, or bank them for points.", "<b>Move</b>, <b>battle</b> and <b>craft</b> like everyone else; you ride your own rails for free. Up to 3 conductors can ride along with the car's run."]],
      ["Lines", ["Rails joining two of your depots of <b>different suits</b>: +3 the first time for each pair of suits (+4 if they're 4 or more alleys apart).", "Rails joining <b>opposite corners</b> (C1 and M12, or C4 and M9): +4, once."]],
      ["Riders", ["Anyone standing on your network may ride up to 3 alleys along the rails as one move, paying you a card.", "You may <b>refuse</b> one ride a round: they move 1 alley instead, for free."]],
      ["Watch out", ["Others <b>stamp</b> out rails where they have warriors (all of them with Firecrackers).", "The car can be attacked: after any conductors and a depot there, 1 hit breaks it down (+1 for them) and it skips its next run.", "Your conductors deal +1 hit defending a depot. Wrecked depots score 1 for the attacker."]],
      ["With 3 or more factions", ["A crowded market: each timetable stop scores <b>2</b> (at most 2 stops with three factions, 3 with four).", "With four factions you get <b>3 actions</b> a turn (4 with 3 or more depots)."]]],
    tag: "Builder · network", line: "Lays rails, runs the timetable, sells rides.",
    pts: ["The car's timetable scores at every depot", "Rails joining depots of different suits open lines", "Everyone can ride your rails, for a fare"],
    pix: ["................", "................", "......aa........", ".......a........", "..gggggggggggg..", "..gwwwgwwwgwwg..", "..gwwwgwwwgwwg..", "..gggggggggggg..", "..gggggggggggL..", "..gggggggggggg..", "...kk......kk...", "rrrrrrrrrrrrrrrr", ".s.s.s.s.s.s.s.s", "rrrrrrrrrrrrrrrr", "................", "................"],
    pal: { g: "#2f8a6a", w: "#ffd27a", L: "#fff2b0", a: "#2a180c", k: "#1d140c", r: "#e8843f", s: "#3b2414" }
  };
  NM.register(def);
})(typeof window !== "undefined" ? window : globalThis);
