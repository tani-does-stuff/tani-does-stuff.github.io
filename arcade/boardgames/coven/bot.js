/* Coven Supper bots: plain scoring, no AI. COV.bot(s, seat, mood) returns the next action for that seat.
   Moods: generous (likes compliments), selfish (likes cook lines, dislikes feeding rivals), tidy (thins the deck),
   mean (likes slipping jinxed brews to rivals). Reads only what the seat could see, except the shared deck size. */
(function (root) {
  "use strict";
  const COV = root.COV = root.COV || {};
  const D = COV.D;
  const FIRST = new Set(["nettle", "toadstools", "dew", "mothwing", "willow", "owl", "acorn", "spring", "spitfire", "wafer", "scrying", "broom", "bay", "stream"]);
  const LATE = new Set(["stonesoup", "moonbeam", "taster", "hearth", "cocoa", "feather", "emberrice", "saltcircle", "offering"]);
  const LAST = new Set(["copy", "echo"]);

  const line = (c, seat) => c.o === seat ? D[c.k].vc : D[c.k].vg;

  function circulation(s) { return s.table.length + s.side.length + s.oven.length + s.ps.reduce((a, P) => a + P.hand.length + P.fridge.length + P.passIn.length + P.played.length, 0) }
  function roundsLeft(s) { return 1 + s.pile.length / (s.n * 1.3) }

  function courseNeed(s, seat) {
    const cs = COV.owned(s, seat).filter(c => !D[c.k].nomenu), cnt = {};
    for (const m of COV.MENU) cnt[m] = cs.filter(c => D[c.k].co === m).length;
    const min = Math.min(...Object.values(cnt));
    return m => cnt[m] === min;
  }

  function buyScore(s, seat, k, mood) {
    const d = D[k], n = s.n + (s.neighbour ? 1 : 0), p = 1 / n;
    const plays = Math.max(.3, roundsLeft(s) * s.n * COV.HAND / Math.max(10, circulation(s)));
    let comp = d.gen || 1, harm = Math.max(0, d.vg);
    if (mood === "generous") { comp *= 1.3; harm = 0 }
    if (mood === "selfish") { comp *= .8; harm *= .6 } else harm *= .2;
    let per = p * d.vc + (1 - p) * (comp - harm);
    if (mood === "mean" && d.vg < 0) per += (1 - p) * -d.vg;
    if (mood === "tidy" && (k === "scour" || k === "moss" || k === "mint")) per += .6;
    if (mood === "tidy" && d.cost <= 2) per -= .4;
    if (d.ward) per += .3;                                     /* a Ward is worth keeping in the Pocket */
    if (d.mod === "hex" && mood === "mean") per += .3;
    let v = plays * per;
    if (d.co && !d.nomenu && courseNeed(s, seat)(d.co)) v += 1.2;
    return v;
  }

  function pickFor(s, seat, mood) {
    const pd = s.pending, P = s.ps[seat], find = id => [P.hand, P.played, s.side, s.table, s.pantry].flat().find(c => c.id === id);
    const cs = pd.ids.map(find).filter(Boolean);
    const by = f => cs.slice().sort((a, b) => f(b) - f(a));
    let ids = [];
    if (pd.kind === "bin") {
      const bad = c => c.o !== seat ? (mood === "tidy" ? 1 : 0) + -line(c, seat) + (c.k === "salt" ? .5 : 0) : -D[c.k].vc + (c.k === "salt" ? .6 : 0);
      const bad2 = c => bad(c) + (c.k === "hex" ? 3 : 0);
      ids = by(bad2).filter(c => bad2(c) > -.2).slice(0, pd.max).map(c => c.id);
    } else if (pd.kind === "ladle") {
      /* put something bad (or, if generous, their own brew) on top of the Cauldron for the next witch */
      const next = (seat + 1) % s.n, sc = c => (c.k === "hex" ? 3 : 0) + (D[c.k].jinx && c.o !== next ? 2.5 + (mood === "mean" ? 1 : 0) : 0)
        + (mood === "generous" && c.o === next ? 1.5 : 0) - Math.max(0, line(c, seat)) * .8;
      const best = by(sc)[0]; if (best && sc(best) > .3) ids = [best.id];
    } else if (pd.kind === "take") ids = [by(c => line(c, seat))[0].id];
    else if (pd.kind === "pass") {
      const left = (seat + 1) % s.n;
      ids = [by(c => mood === "generous" && c.o === left ? 5 : -line(c, seat))[0].id];
    } else if (pd.kind === "steal") ids = [by(c => D[c.k].vc)[0].id];
    else if (pd.kind === "again") ids = [by(c => line(c, seat) + (c.k === "echo" ? -9 : 0))[0].id];
    else if (pd.kind === "gain") ids = [by(c => buyScore(s, seat, c.k, mood))[0].id];
    while (ids.length < pd.min) ids.push(cs.find(c => !ids.includes(c.id)).id);
    return { k: "pick", ids: ids.slice(0, pd.max) };
  }

  function bot(s, seat, mood) {
    if (s.pending) return pickFor(s, seat, mood);
    const P = s.ps[seat];
    /* the Black Cat familiar: swap a rival's Pinch of Salt for a new brew */
    if (s.seats[seat].chef === "cat" && !P.t.picky) { const c = P.hand.find(c => c.k === "salt" && c.o !== seat); if (c) return { k: "picky", id: c.id } }
    /* eat: skip dishes that hurt, keep a Leftover Pie for next turn */
    const wardKeep = P.hand.filter(c => D[c.k].ward && !P.ff.includes(c.id)).sort((a, b) => D[b.k].vc - D[a.k].vc)[0];   /* save one Ward for the Pocket */
    const eatable = P.hand.filter(c => line(c, seat) >= 0 && c !== wardKeep && !(c.k === "pasty" && c.o === seat && !P.ff.includes(c.id)));
    if (eatable.length) {
      const prio = c => {
        if (c.k === "hat") return P.hand.some(h => h.o !== seat && D[h.k].vc - D[h.k].vg > .8) ? 0.5 : 2;
        if (FIRST.has(c.k)) return 0;
        if (LAST.has(c.k)) return 4;
        if (LATE.has(c.k)) return 3;
        return 2 - line(c, seat) * .1;
      };
      const best = eatable.slice().sort((a, b) => prio(a) - prio(b))[0];
      return { k: "eat", id: best.id };
    }
    /* buy the best dish we can afford */
    if (P.buys > 0) {
      const opts = s.pantry.map(c => ({ a: { k: "buy", from: "pantry", id: c.id }, k: c.k }))
        .concat(COV.BASICS.map(k => ({ a: { k: "buy", from: "basic", key: k }, k })))
        .filter(o => D[o.k].cost <= P.coins)
        .map(o => (o.v = buyScore(s, seat, o.k, mood), o)).sort((a, b) => b.v - a.v);
      if (opts.length && opts[0].v > .5) return opts[0].a;
    }
    /* leftovers: keep the best own brew (or a Pasty), send a jinxed one by crow unless generous */
    const left = (seat + 1) % s.n;
    let pass = null, keep = [];
    const rest = P.hand.slice();
    const nasty = rest.filter(c => c.o !== left && D[c.k].vg < 0);
    if (mood !== "generous" && nasty.length) pass = nasty[0].id;
    else if (mood === "generous") { const g = rest.find(c => c.o === left); if (g) pass = g.id }
    if (!pass && wardKeep && rest.includes(wardKeep)) keep = [wardKeep.id];
    else if (!pass) {
      const ks = rest.filter(c => c.o === seat).sort((a, b) => D[b.k].vc - D[a.k].vc);
      if (ks.length) keep = ks.slice(0, P.t.keep).map(c => c.id);
    } else if (P.t.keep > 1) keep = rest.filter(c => c.o === seat && c.id !== pass).slice(0, P.t.keep - 1).map(c => c.id);
    return { k: "done", keep, pass };
  }

  COV.bot = bot; COV.buyScore = buyScore;
})(typeof window !== "undefined" ? window : globalThis);
