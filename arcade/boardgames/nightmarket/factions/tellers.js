/* The Fortune Tellers: a troupe of fortune-telling moths. They barely fight. They place hidden omens on clearings,
   predicting what will happen there before their next turn, and score the ones that come true.
   Every omen is about what all factions do (battles, buildings, warriors, ruling), checked by comparing a snapshot
   of the clearing with the board, so the Tellers work the same against any line-up. Tokens only count for Rise. */
(function (root) {
  "use strict";
  const NM = root.NM;
  const OMENS = {
    blood: { n: "Blood", d: "a battle is fought there", p: 3, duel: 1, icon: "droplet" },
    ruin: { n: "Ruin", d: "a building there is wrecked", p: 4, duel: 1, icon: "house-crack" },
    rise: { n: "Rise", d: "something new appears there: a building, or another faction's token (a crate, spores...)", p: 1, duel: 3, duelBuild: 0, icon: "arrow-up" },
    crowd: { n: "Crowd", d: "at least 2 more warriors stand there", p: 2, duel: 0, icon: "users" },
    change: { n: "Change", d: "someone else rules it (or nobody, or someone new)", p: 3, duel: 1, icon: "flag" },
    still: { n: "Stillness", d: "nothing changes: same warriors and buildings, and another faction has pieces there", p: 1, duel: 1, icon: "hourglass" }
  };
  const TYPES = Object.keys(OMENS);
  const TPTS = [1, 1, 2];                                    /* the 1st to 3rd tent */
  const RANGE = 2;                                           /* omens go within 2 alleys of a seer or tent */
  /* omens a turn: one rival means a quieter table (one more); four factions a busier one (one fewer) */
  const maxOmens = st => st.duel ? Math.min(4, 3 + st.tents) : st.n >= 4 ? Math.min(3, 1 + st.tents) : Math.min(4, 2 + st.tents);
  /* a clearing's state, for comparing later */
  function snap(s, i, K) {
    const c = s.cl[i];
    /* tokens only matter to Rise: "something new appears here" (a crate, spores, anything another faction puts down) */
    const tk = Object.fromEntries(Object.entries(c.tk).filter(([f]) => f !== "tellers").map(([f, t]) => [f, typeof t === "number" ? t : 1]));
    return { w: Object.fromEntries(s.facs.map(f => [f, K.war(c, f)])), b: c.b.map(b => b.f + ":" + b.t).sort(), r: K.ruler(s, i), tk };
  }
  const total = w => Object.values(w).reduce((a, b) => a + b, 0);
  function inRange(s, i, K) {
    const from = [];
    s.cl.forEach((c, j) => { if (K.war(c, "tellers") || c.b.some(b => b.f === "tellers")) from.push(j) });
    return from.length && K.dist(from)[i] <= RANGE;
  }
  /* did the omen come true? returns {ok, self} */
  function judge(s, o, K) {
    const i = o.c, now = snap(s, i, K), was = o.snap, L = s.log.slice(o.at);
    /* buildings compared as multisets: one of a kind gone (wrecked or stolen), or one more of a kind (built) */
    const count = (a, x) => a.filter(y => y === x).length;
    const lost = was.b.some(x => count(was.b, x) > count(now.b, x)), gained = now.b.some(x => count(now.b, x) > count(was.b, x));
    switch (o.t) {
      case "blood": { const bs = L.filter(l => l[0] === "battle" && l[2] === i); return { ok: bs.length > 0, self: bs.length > 0 && bs.every(l => l[1] === "tellers") } }
      case "ruin": { const ds = L.filter(l => l[0] === "destroy" && l[3] === i); return { ok: lost, self: lost && ds.length > 0 && ds.every(l => l[1] === "tellers") } }
      case "rise": {
        const tok = Object.keys(now.tk).some(f => now.tk[f] > (was.tk[f] || 0));
        const mine = now.b.filter(x => x === "tellers:tent").length > was.b.filter(x => x === "tellers:tent").length;
        return { ok: gained || tok, self: !tok && gained && mine && now.b.length - was.b.length <= 1, tok };
      }
      case "crowd": { const ok = total(now.w) >= total(was.w) + 2, others = total(now.w) - now.w.tellers >= total(was.w) - was.w.tellers + 2; return { ok, self: ok && !others } }
      case "change": { const ok = now.r !== was.r; return { ok, self: ok && (now.r === "tellers" || was.r === "tellers") } }
      case "still": { const same = JSON.stringify(now.w) === JSON.stringify(was.w) && JSON.stringify(now.b) === JSON.stringify(was.b); const others = s.facs.some(f => f !== "tellers" && (now.w[f] || now.b.some(x => x.startsWith(f + ":")))); return { ok: same && others, self: false } }
    }
    return { ok: false, self: false };
  }
  /* with one rival most omens pay more; for Rise only when something other than a building appeared (buildings are easy to call) */
  const worth = (s, t, self, tok) => Math.max(0, OMENS[t].p + (s.facs.length === 2 ? (t === "rise" && !tok ? OMENS[t].duelBuild || 0 : OMENS[t].duel) : 0) - (self ? 1 : 0));

  const def = {
    id: "tellers", name: "Fortune Tellers", short: "Tellers", min: 2, order: 4,
    rules: {
      home: 3, warriors: 8, pipName: "tents", TPTS, OMENS,
      buildings: { tent: { n: "Fortune tent", pip: true, loot: true } },
      hitOrder: ["tent"],
      state: s => ({ duel: s.facs.length === 2, n: s.facs.length, tents: 0, omens: [], placed: 0, palm: null, palmUsed: false, fate: null, fateUsed: false, recruited: false }),
      setupOrder: 2, homeOk: (i, K) => K.CL[i].slots >= 2,
      setup(s, home, K) {
        K.build(s, home, "tellers", "tent"); s.fs.tellers.tents = 1; K.addWar(s, home, "tellers", 3);
        const r = K.reserved(s, "tellers"), next = K.ADJ[home].find(j => !r.has(j)) ?? K.ADJ[home][0];
        K.addWar(s, next, "tellers", 1);
      },
      startTurn(s, K) {
        const st = s.fs.tellers; s.acts = 2;
        /* reveal last turn's omens and score the true ones */
        for (const o of st.omens) {
          const r = judge(s, o, K), pts = r.ok ? worth(s, o.t, r.self, r.tok) : 0;
          s.log.push(["reveal", o.c, o.t, pts, r.ok ? (r.self ? 2 : 1) : 0]);
          if (pts) K.gain(s, "tellers", pts, `omen of ${OMENS[o.t].n.toLowerCase()}`);
          delete s.cl[o.c].tk.tellers;
        }
        st.omens = [];
        if (st.fate) {
          const gains = s.facs.map(f => [f, s.score[f] - st.fate.base[f]]), top = Math.max(...gains.map(g => g[1]));
          /* they must score strictly the most: a tie isn't fate */
          const mine = gains.find(g => g[0] === st.fate.f)[1], ok = mine === top && top > 0 && gains.filter(g => g[1] === top).length === 1;
          const pts = ok ? (st.fate.leader ? 1 : 2) : 0;
          s.log.push(["fateR", st.fate.f, pts]);
          if (pts) K.gain(s, "tellers", pts, "a fate omen");
          st.fate = null;
        }
        st.placed = 0; st.palm = null; st.palmUsed = false; st.fateUsed = false; st.recruited = false;
      },
      draws: s => 1 + (s.fs.tellers.tents >= 2 ? 1 : 0),
      onLost(s, i, b) { if (b.t === "tent") s.fs.tellers.tents-- },
      /* foreseen: attacked where their hidden Blood omen lies, the seers fight back harder */
      hitBonus(s, i, attacking) {
        if (attacking) return 0;
        const t = s.cl[i].tk.tellers;
        if (!t || t.t !== "blood") return 0;
        if (!t.shown) { t.shown = true; s.log.push(["foreseen", i]) }
        return 1;
      },
      viewToken: (t, mine) => mine || t.shown ? { t: t.t, shown: !!t.shown } : {},
      view: (s, priv, mine) => mine ? priv : { supply: priv.supply, fx: priv.fx, tents: priv.tents, placed: priv.placed, omens: priv.omens.map(o => ({ c: o.c })) },
      actions: {
        omen(s, a, ctx, K) {
          const st = s.fs.tellers;
          if (!K.inRange(a.c) || !OMENS[a.t]) return "Pick a clearing and an omen.";
          if (st.placed >= maxOmens(st)) return `You can place ${maxOmens(st)} omens a turn.`;
          if (s.cl[a.c].tk.tellers) return "There's already an omen there.";
          if (!inRange(s, a.c, K)) return "Omens go within 2 alleys of your seers or tents.";
          s.cl[a.c].tk.tellers = { t: a.t };
          st.omens.push({ c: a.c, t: a.t, snap: snap(s, a.c, K), at: s.log.length });
          st.placed++; s.log.push(["omen", a.c]); return "";
        },
        fate(s, a, ctx, K) {
          const st = s.fs.tellers;
          if (s.facs.length < 3) return "Fate omens need 3 or more players.";
          if (st.fateUsed) return "One fate omen a turn.";
          if (!s.facs.includes(a.vs) || a.vs === "tellers") return "Name another player.";
          const lead = Math.max(...s.facs.map(f => s.score[f]));
          st.fate = { f: a.vs, base: Object.assign({}, s.score), leader: s.score[a.vs] === lead }; st.fateUsed = true;
          s.log.push(["fate"]); return "";
        },
        tent(s, a, ctx, K) {
          const st = s.fs.tellers;
          if (!K.inRange(a.c) || !Array.isArray(a.cards) || a.cards.length !== 2 || a.cards[0] === a.cards[1]) return "Pick a clearing and two cards.";
          const c = s.cl[a.c], suit = K.CL[a.c].s, hand = s.hands.tellers;
          if (!K.war(c, "tellers")) return "A tent needs a seer there.";
          if (K.freeSlots(s, a.c) < 1) return "No room left there.";
          if (st.tents >= 3) return "You have all three tents.";
          if (a.cards.some(id => { const k = hand.findIndex(x => x.id === id); return k < 0 || !K.cardFits(hand[k], suit) })) return "Pay with two cards of that clearing's suit.";
          if (!ctx.needAct()) return "No actions left.";
          ctx.spend();
          for (const id of a.cards) K.payCard(s, "tellers", id);
          K.build(s, a.c, "tellers", "tent"); st.tents++;
          s.log.push(["tent", a.c]); K.gain(s, "tellers", TPTS[st.tents - 1] || 2, "pitched a tent"); return "";
        },
        trecruit(s, a, ctx, K) {
          const st = s.fs.tellers;
          if (st.recruited) return "Once a turn.";
          if (!st.supply) return "No seers left.";
          if (!ctx.needAct()) return "No actions left.";
          ctx.spend(); st.recruited = true;
          let n = 0; s.cl.forEach((c, i) => c.b.forEach(b => { if (b.f === "tellers" && st.supply > 0) { K.addWar(s, i, "tellers", 1); n++ } }));
          s.log.push(["recruit", "tellers", n]); return "";
        },
        palm(s, a, ctx, K) {
          const st = s.fs.tellers;
          if (st.palmUsed) return "Once a turn.";
          if (!s.facs.includes(a.vs) || a.vs === "tellers") return "Pick another player.";
          st.palmUsed = true; st.palm = { f: a.vs, cards: s.hands[a.vs].map(c => Object.assign({}, c)) };
          s.log.push(["palm", a.vs]); return "";
        }
      },
      /* for the simulation: guess what's likely where */
      bot(s, K, rnd) {
        const A = [], st = s.fs.tellers, h = s.hands.tellers;
        if (st.placed < maxOmens(st)) for (let i = 0; i < 12; i++) {
          if (s.cl[i].tk.tellers || !inRange(s, i, K)) continue;
          const c = s.cl[i], fs = s.facs.filter(f => f !== "tellers" && K.war(c, f)), near = s.facs.filter(f => f !== "tellers" && K.ADJ[i].some(j => K.war(s.cl[j], f) >= 2));
          const others = s.facs.some(f => f !== "tellers" && K.pieces(s, i, f));
          const w = { blood: fs.length >= 2 ? 8 : fs.length && near.length ? 3 : .3, ruin: c.b.some(b => b.f !== "tellers") && near.length ? 2 : .1, rise: (K.freeSlots(s, i) > 0 && K.ruler(s, i) && K.ruler(s, i) !== "tellers") || K.ADJ[i].concat(i).some(j => Object.keys(s.cl[j].tk).some(f => f !== "tellers")) ? 4 : .5, crowd: near.length ? 3 : .3, change: near.length && K.ruler(s, i) ? 3 : .5, still: others && !near.length ? 5 : .2 };
          for (const t of TYPES) A.push({ k: "omen", c: i, t, w: w[t] + rnd() });
        }
        if (s.facs.length >= 3 && !st.fateUsed) for (const f of s.facs) if (f !== "tellers") A.push({ k: "fate", vs: f, w: 3 });
        if (!st.palmUsed) A.push({ k: "palm", vs: s.facs.find(f => f !== "tellers"), w: 1 });
        for (let i = 0; i < 12; i++) { const fit = h.filter(x => K.cardFits(x, K.CL[i].s)); if (fit.length >= 2) A.push({ k: "tent", c: i, cards: [fit[0].id, fit[1].id], w: 5 }) }
        A.push({ k: "trecruit", w: 1 });
        return A;
      }
    }
  };

  /* ---------- the player screen ---------- */
  const OM = t => OMENS[t];
  def.ui = {
    moments: l => l[0] === "reveal" ? (l[4] ? ["eye", "The omen came true"] : ["eye-slash", "The omen failed"]) : l[0] === "fateR" ? ["star", l[2] ? "Fate fulfilled" : "Fate missed"] : l[0] === "foreseen" ? ["hand-sparkles", "Foreseen!"] : l[0] === "palm" ? ["hand", "Palm read"] : null,
    /* the player board: plum velvet and stars */
    theme: { cls: "th-tellers", dark: true, motto: "We knew you'd read this." },
    stats: x => { const st = x.F; return [["eye", "Omens", `${st.placed}/${maxOmens(st)}`], ["tent", "Tents", `${st.tents}/3`], ["feather", "Seers", st.supply], ["hand", "Palm", st.palmUsed ? "read" : "ready"]].concat(x.v.facs.length >= 3 ? [["star", "Fate", st.fate ? x.FN(st.fate.f).split(" ").pop() : st.fateUsed ? "set" : "open"]] : []) },
    buttons(x) {
      const st = x.F;
      x.btn("omen", `Omen (${st.placed}/${maxOmens(st)})`, st.placed < maxOmens(st), "Free: predict what will happen in a clearing before your next turn");
      if (x.v.facs.length >= 3) x.btn("fate", "Fate", !st.fateUsed, "Free, once a turn: name who'll score the most before your next turn");
      x.btn("tent", "Tent", x.v.acts > 0 && st.tents < 3, "Action: a tent where you have a seer, paying 2 cards of the clearing's suit");
      x.xbtn("trecruit", "Recruit", x.v.acts > 0 && !st.recruited && st.supply > 0, "Action, once a turn: 1 seer at every tent");
      x.btn("palm", "Read palms", !st.palmUsed, "Free, once a turn: look at another player's hand");
    },
    targets(mode, x, T) {
      const v = x.v, from = [];
      v.cl.forEach((c, j) => { if (x.has("tellers", j) || c.b.some(b => b.f === "tellers")) from.push(j) });
      const d = from.length ? NM.dist(from) : NM.CL.map(() => 99);
      v.cl.forEach((c, i) => {
        if (mode === "omen" && !c.tk.tellers && d[i] <= RANGE) T.add(i);
        else if (mode === "tent" && x.has("tellers", i) && c.b.length < NM.CL[i].slots && v.hand.filter(k => x.fits(k, NM.CL[i].s)).length >= 2) T.add(i);
      });
    },
    pick() { },
    prompt(mode, x) {
      const v = x.v, c = x.sel.c, others = v.facs.filter(f => f !== "tellers");
      if (mode === "fate") return `<div class="pick"><h3>Name a fate</h3><p class="note">Bet on who will score the most points before your next turn. Right: <b>+1</b>, or <b>+2</b> if they aren't leading now. A tie doesn't count.</p>${x.step(1, "Who will score the most?")}<div class="row">${others.map(f => `<button class="btn sm" data-fate="${f}">${x.esc(x.FN(f))} <small>${v.score[f]} pts now</small></button>`).join("")}</div><p style="margin:8px 0 0"><button class="btn sm ghost" data-x="cancel">Cancel</button></p></div>`;
      if (mode === "palm") return `<div class="pick"><h3>Read a palm</h3><p class="note">See every card in another faction's hand, once a turn.</p>${x.step(1, "Whose palm?")}<div class="row">${others.map(f => `<button class="btn sm" data-palm="${f}">${x.esc(x.FN(f))} <small>${v.handCount[f]} cards</small></button>`).join("")}</div><p style="margin:8px 0 0"><button class="btn sm ghost" data-x="cancel">Cancel</button></p></div>`;
      if (c == null) return;
      if (mode === "omen") {
        const duel = v.facs.length === 2;
        return `<div class="pick"><h3>Place an omen on ${x.CC(c)}</h3><p class="note">Predict what will happen here before your next turn. Only you can see it. If it comes true you score the points shown (1 less if your own pieces made it happen).</p>${x.step(1, "What will happen here?")}<div class="bopts">${Object.entries(OMENS).map(([t, o]) => `<button class="btn sm ghost" data-om="${t}"><span>${x.FA(o.icon)} ${o.n} <small>+${t === "rise" && duel ? `${o.p} (a new token: +${o.p + o.duel})` : o.p + (duel ? o.duel : 0)}</small></span><small>${x.esc(o.d)}</small></button>`).join("")}</div><p style="margin:8px 0 0"><button class="btn sm ghost" data-x="cancel">Cancel</button></p></div>`;
      }
      if (mode === "tent") {
        const suit = NM.CL[c].s, ok = v.hand.filter(k => x.fits(k, suit)), pts = TPTS[x.F.tents] || 2;
        return `<div class="pick"><h3>Pitch a tent in ${x.CC(c)}</h3><p class="note"><b>+${pts} point${pts === 1 ? "" : "s"}</b> now. Each tent lets you place one more omen a turn, and gives crafting and a place to recruit.</p>${x.step(1, `Pay with two ${x.SUITN[suit]} cards (${x.picks.length}/2)`)}${x.cardRow(ok, k => x.picks.includes(k.id), "data-pk")}<p style="margin:8px 0 0"><button class="btn sm" data-x="dotent" ${x.picks.length === 2 ? "" : "disabled"}>Pitch the tent (+${pts})</button> <button class="btn sm ghost" data-x="cancel">Cancel</button></p></div>`;
      }
    },
    maxPicks: mode => mode === "tent" ? 2 : 0,
    click(d, x) {
      if (d.om) { x.act({ k: "omen", c: x.sel.c, t: d.om }); return true }
      if (d.fate) { x.act({ k: "fate", vs: d.fate }); return true }
      if (d.palm) { x.act({ k: "palm", vs: d.palm }); return true }
      if (d.x === "dotent") { x.act({ k: "tent", c: x.sel.c, cards: x.picks }); return true }
      if (d.x === "trecruit") { x.act({ k: "trecruit" }); return true }
    },
    tips: { omen: "Pick a clearing within 2 alleys of your seers or tents.", tent: "Pick a clearing with your seer and a free slot." },
    panel(x) {
      const st = x.F, v = x.v;
      const list = st.omens && st.omens.length ? st.omens.map(o => `${x.FA(OM(o.t).icon)} ${OM(o.t).n} in ${x.C(o.c)}`).join(" · ") : "none yet";
      const palm = st.palm ? `<p><b>${x.esc(x.FN(st.palm.f))}'s hand:</b> ${st.palm.cards.map(c => `${x.esc(c.n)} <small>(${x.SUITN[c.s]})</small>`).join(", ") || "empty"}</p>` : "";
      return `<p>Your omens: ${list}${st.fate ? ` · fate: <b>${x.esc(x.FN(st.fate.f))}</b>` : ""}</p>${palm}
        <p class="note">Omens are revealed at the start of your next turn. ${v.facs.length === 2 ? "With one rival: Blood, Ruin, Change and Stillness pay 1 more, and Rise pays 4 when a new token appears." : ""}</p>`;
    },
    words(l, x) {
      switch (l[0]) {
        case "omen": return `The Tellers placed an omen over ${x.C(l[1])}`;
        case "reveal": return l[4] ? `Omen of ${OM(l[2]).n} in ${x.C(l[1])} came true${l[4] === 2 ? " (self-fulfilled)" : ""}: +${l[3]}` : `Omen of ${OM(l[2]).n} in ${x.C(l[1])}: it didn't happen`;
        case "fate": return "The Tellers named a fate";
        case "fateR": return l[2] ? `Fate: the ${x.FN(l[1])} did score the most. The Tellers +${l[2]}` : `Fate: the Tellers bet on the ${x.FN(l[1])}, and missed`;
        case "tent": return `The Tellers pitched a tent in ${x.C(l[1])}`;
        case "recruit": if (l[1] === "tellers") return `${l[2]} seer${l[2] === 1 ? "" : "s"} joined at the tents`; break;
        case "palm": return `The Tellers read the ${x.FN(l[1])}'s palm`;
        case "foreseen": return `Foreseen! The Tellers' omen in ${x.C(l[1])} was Blood: their seers fight back harder`;
      }
    },
    sound(l, tone) { if (l[0] === "reveal" && l[3]) tone(880, .15, "triangle"); else if (l[0] === "tent") tone(560, .12); else if (l[0] === "foreseen") tone(330, .25, "square") }
  };

  /* ---------- the board ---------- */
  const EYE = `<i class="fa-solid fa-eye" aria-hidden="true"></i>`, SHUT = `<i class="fa-solid fa-eye-slash" aria-hidden="true"></i>`;
  def.art = {
    col: 0xe86ab0, css: "#ff8fc8", chip: "tri",
    warrior: {
      kind: "seer", name: "Moth seer", plural: "moth seers",
      /* a dusty moth in a shawl, big wings with glowing eye-spots */
      make(tr, A) {
        const { T, own, glow, place } = A, g = new T.Group(), m = own(0xc89ab0, .3);
        g.add(place(new T.Mesh(new T.CylinderGeometry(.05, .08, .22, 6), m), [0, .12, 0]));
        g.add(place(new T.Mesh(new T.BoxGeometry(.16, .06, .16), own(tr, .4)), [0, .2, 0]));
        g.add(place(new T.Mesh(new T.BoxGeometry(.09, .09, .09), m), [0, .28, 0]));
        for (const z of [-1, 1]) {
          g.add(place(new T.Mesh(new T.BoxGeometry(.04, .16, .14), own(0xe86ab0, .35)), [-.03, .24, z * .1], [z * .5, 0, 0]));
          g.add(place(new T.Mesh(new T.BoxGeometry(.045, .04, .04), glow(0xfff2b0)), [-.02, .26, z * .11]));
          g.add(place(new T.Mesh(new T.BoxGeometry(.012, .08, .012), m), [.03, .37, z * .025], [z * .3, 0, 0]));
        }
        g.scale.setScalar(1.55); return g;
      }
    },
    buildings: {
      tent(col, tr, A) {
        const { T, M, own, glow, place } = A, g = new T.Group();
        for (let k = 0; k < 6; k++) g.add(place(new T.Mesh(new T.ConeGeometry(.27, .4, 6, 1, true, k * Math.PI / 3, Math.PI / 3), k % 2 ? M(0xf6ecd0) : own(col, .3)), [0, .2, 0]));
        g.add(place(new T.Mesh(new T.SphereGeometry(.07, 8, 6), glow(0x8ad8ff)), [.12, .08, .12]));
        g.add(place(new T.Mesh(new T.BoxGeometry(.02, .12, .02), M(0x2a180c)), [0, .44, 0]));
        return g;
      }
    },
    /* an omen: a slowly turning eye sigil over the plaza, closed until it's yours to see or revealed */
    tokens(i, t, P, A, add) {
      const { T } = A, g = new T.Group(), known = t.t != null;
      g.add(new T.Mesh(new T.TorusGeometry(.12, .025, 4, 12), A.glow(known ? 0xff8fc8 : 0x8a6a9a)));
      g.add(new T.Mesh(new T.SphereGeometry(.05, 8, 6), A.glow(known ? 0xfff2b0 : 0x3a2a4a)));
      g.position.set(P.x + .5, .45, P.z - .35); g.userData.bob = i * 1.3;
      add(g, { k: "omen", t: t.t, shown: t.shown });
    },
    tokenChip: t => `<i class="om${t.t ? " known" : ""}" title="${t.t ? "Omen of " + OMENS[t.t].n : "A hidden omen"}">${t.t ? EYE + " " + OMENS[t.t].n : SHUT}</i>`,
    tokenAria: t => t.t ? `, omen of ${OMENS[t.t].n}` : ", a hidden omen",
    tokenNames: { omen: "Omen" },
    info: {
      seer: d => `A Tellers warrior (${d.n} here). Seers fight and count toward ruling. Omens go within 2 alleys of them.`,
      tent: d => `A fortune tent: +1 omen a turn, a ${d.suit} pip for crafting, and recruiting. If it's wrecked, the attacker scores 1.`,
      omen: d => d.t ? `An omen of <b>${OMENS[d.t].n}</b>: it comes true if ${OMENS[d.t].d}, before the Tellers' next turn.${d.shown ? " Revealed early: it was foreseen." : ""}` : "A hidden omen. The Tellers predicted something about this clearing before their next turn: a battle, a wreck, a new building, a crowd, a change of ruler, or stillness. Nobody else knows which."
    },
    overview(i, c) {
      const t = c.tk.tellers; if (!t) return [];
      return [[`<i class="om${t.t ? " known" : ""}">${t.t ? EYE : SHUT}</i>`, t.t ? `An omen of ${OMENS[t.t].n}: true if ${OMENS[t.t].d}.` : "A hidden omen of the Fortune Tellers: only they know what it predicts."]];
    },
    legend: [
      [`<i class="w tel" style="--k:#ff8fc8">1</i>`, "<b>Seer</b>: warrior."],
      [`<i class="ic" style="color:#ff8fc8"><i class="fa-solid fa-tent" aria-hidden="true"></i></i>`, "<b>Fortune tent</b>: +1 omen a turn, crafting, recruiting."],
      [`<i class="om">${SHUT}</i>`, "<b>Omen</b>: a hidden prediction about this clearing. Only the Tellers see what it is, until it's revealed."]
    ]
  };
  def.card = {
    setup: "The Tellers pitch their first tent in any clearing with 2 or more slots, with 3 seers, and 1 seer next door.",
    howto: [["Your turn", ["<b>Reveal</b> last turn's omens first: every true one scores.", "2 actions.", "Place <b>omens</b> (free): 2 a turn, plus 1 per tent (up to 4), within 2 alleys of your seers or tents, one per clearing.", "At the end of your turn, draw 1 card (2 with 2 or more tents)."]],
      ["Omens", ["<b>Blood</b> (3): a battle is fought there.", "<b>Ruin</b> (4): a building there is wrecked.", "<b>Rise</b> (1): something new appears there: a building, or another faction's token (a crate, spores...).", "<b>Crowd</b> (2): at least 2 more warriors stand there.", "<b>Change</b> (3): someone else rules it.", "<b>Stillness</b> (1): nothing changes there (warriors and buildings), and another faction has pieces there.", "Self-fulfilled (your own battle, tent or seers made it true): 1 point less.", "Tokens (crates, spores) never count."]],
      ["Actions", ["<b>Pitch a tent</b> (action): where you have a seer, in a free slot, paying 2 cards of its suit. Up to 3; they score 1, 1, 2.", "<b>Recruit</b> (action, once a turn): 1 seer at every tent.", "<b>Read palms</b> (free, once a turn): look at another player's hand.", "<b>Move</b>, <b>battle</b> and <b>craft</b> like everyone else."]],
      ["Foreseen", ["Attacked where your hidden Blood omen lies? It's revealed, and your seers deal 1 extra hit. It still scores."]],
      ["Watch out", ["Everyone can see where your omens are, just not what they say: expect them to dodge.", "Wrecked tents score 1 for the attacker."]],
      ["With one rival", ["Blood, Ruin, Change and Stillness pay <b>1 more</b>.", "Rise pays <b>4</b> when a new token appears (a crate...), still 1 for a new building.", "You place <b>3 omens</b> plus 1 per tent (up to 4): two-player games are quieter."]],
      ["With four factions", ["A busier table: <b>1 omen</b> plus 1 per tent (up to 3)."]],
      ["With 3 or more factions", ["<b>Fate</b> (free, once a turn): name another player who'll score the most before your next turn (a tie doesn't count). 1 point, or 2 if they aren't leading now."]]],
    tag: "Tricky · reading people", line: "Predicts the future, then nudges it.",
    pts: ["Hidden omens score when what they predict comes true", "Tents mean more omens, cards and crafting", "Barely fights: reads the table instead"],
    pix: ["................", ".mm..........mm.", "mmmm..a..a..mmmm", "mEmmm..aa..mmmEm", "mmmmmm.cc.mmmmmm", ".mmmmmsccsmmmmm.", "..mmmmsccsmmmm..", "...mmm.cc.mmm...", "..mmmm.cc.mmmm..", ".mmEmm.cc.mmEmm.", ".mmmm..cc..mmmm.", "..mm...cc...mm..", ".......cc.......", "................", "................", "................"],
    pal: { m: "#e86ab0", E: "#fff2b0", c: "#c89ab0", a: "#3a2a4a" }
  };
  NM.register(def);
})(typeof window !== "undefined" ? window : globalThis);
