/* The Alley Cats: a smuggling gang. Crates (real or decoy), hideouts, heists.
   Other players never see whether a crate is real. */
(function (root) {
  "use strict";
  const NM = root.NM;
  const CPTS = [1, 1, 1, 2, 2, 2, 3, 3];                       /* the nth real crate smuggled in */
  const def = {
    id: "cats", name: "Alley Cats", short: "Cats", min: 2, order: 2,
    rules: {
      home: 11, warriors: 10, pipName: "hideouts", CPTS,
      buildings: { hideout: { n: "Hideout", pip: true } },
      hitOrder: ["hideout"],
      state: () => ({ real: 8, decoy: 4, placed: 0, hideouts: 0 }),
      setupOrder: 1, 
      setup(s, home, K) {
        K.build(s, home, "cats", "hideout"); s.fs.cats.hideouts = 1; K.addWar(s, home, "cats", 3);
        const r = K.reserved(s, "cats"), next = K.ADJ[home].find(j => !r.has(j)) ?? K.ADJ[home][0];
        for (const i of [home, next]) { s.cl[i].tk.cats = { real: true }; s.fs.cats.real-- }
      },
      startTurn(s, K) {
        const c = s.fs.cats; s.acts = 1 + c.hideouts;
        /* fencing: each hideout after the first turns stolen goods into renown (at most 1 a turn with three or more factions) */
        if (c.hideouts > 1) K.gain(s, "cats", s.facs.length >= 3 ? 1 : c.hideouts - 1, "fenced goods");
      },
      draws: s => 1 + Math.min(2, s.fs.cats.hideouts),
      onLost(s, i, b, by, K) {
        if (b.t !== "hideout") return;
        s.fs.cats.hideouts--;
        const n = K.discardRandom(s, "cats", Math.floor(s.hands.cats.length / 2)); if (n) s.log.push(["scatter", n]);
      },
      /* crates: other factions can attack them in battle, even when no cats guard them */
      raidable: (s, i) => !!s.cl[i].tk.cats,
      onRaid(s, i, by, K) {
        const real = s.cl[i].tk.cats.real; delete s.cl[i].tk.cats;
        if (real) { s.log.push(["raid", i, true, 0, by]); K.gain(s, by, 1, "seized contraband") }
        else { const lost = Math.min(2, K.war(s.cl[i], by)); K.addWar(s, i, by, -lost); s.log.push(["raid", i, false, lost, by]) }
      },
      viewToken: (t, mine) => mine ? { real: t.real } : {},
      view: (s, priv, mine) => mine ? priv : { supply: priv.supply, hideouts: priv.hideouts, placed: priv.placed, fx: priv.fx, left: priv.real + priv.decoy },
      actions: {
        spread(s, a, ctx, K) {
          if (!K.inRange(a.c) || typeof a.real !== "boolean") return "Pick a clearing.";
          const c = s.cl[a.c], st = s.fs.cats;
          if (c.tk.cats) return "There's already contraband there.";
          const near = j => s.cl[j].tk.cats || s.cl[j].b.some(b => b.f === "cats");
          if (!(K.war(c, "cats") || near(a.c) || K.ADJ[a.c].some(near))) return "Spread next to your contraband or hideouts, or where your cats are.";
          if (a.real ? !st.real : !st.decoy) return "None of those left.";
          if (!K.payCard(s, "cats", a.card, K.CL[a.c].s)) return "Pay with a card of that clearing's suit.";
          c.tk.cats = { real: a.real };
          s.log.push(["spread", a.c]);
          if (a.real) { st.real--; K.gain(s, "cats", CPTS[st.placed++] || 3, "smuggled contraband") } else st.decoy--;
          return "";
        },
        hideout(s, a, ctx, K) {
          if (!K.inRange(a.c) || !Array.isArray(a.cards) || a.cards.length !== 2 || a.cards[0] === a.cards[1]) return "Pick a clearing and two cards.";
          const c = s.cl[a.c], suit = K.CL[a.c].s, st = s.fs.cats;
          if (!c.tk.cats || !c.tk.cats.real) return "A hideout needs real contraband there.";
          if (K.freeSlots(s, a.c) < 1) return "No room left there.";
          if (st.hideouts >= 3) return "You have all three hideouts.";
          if (s.cl.some((x, i) => x.b.some(b => b.f === "cats") && K.CL[i].s === suit)) return "You already have a hideout of that suit.";
          const hand = s.hands.cats;
          if (a.cards.some(id => { const k = hand.findIndex(x => x.id === id); return k < 0 || !K.cardFits(hand[k], suit) })) return "Pay with two cards of that clearing's suit.";
          for (const id of a.cards) K.payCard(s, "cats", id);
          K.build(s, a.c, "cats", "hideout"); st.hideouts++;
          K.addWar(s, a.c, "cats", Math.min(2, st.supply));
          s.log.push(["hideout", a.c]); K.gain(s, "cats", 1, "opened a hideout"); return "";
        },
        heist(s, a, ctx, K) {
          /* wreck another faction's building that holds goods (marked loot) where you have cats and a crate, and steal a random card from that faction */
          if (!K.inRange(a.c) || typeof a.t !== "string") return "Pick a clearing and a building.";
          const c = s.cl[a.c];
          if (!K.war(c, "cats")) return "You need cats there.";
          if (!c.tk.cats) return "A heist needs your contraband there.";
          const k = c.b.findIndex(b => b.f !== "cats" && b.t === a.t && (!a.vs || b.f === a.vs) && K.bdef(b).loot);
          if (k < 0) return "There's nothing worth stealing in that kind of building there.";
          if (!ctx.needAct()) return "No actions left.";
          ctx.spend();
          const b = c.b.splice(k, 1)[0]; delete c.tk.cats;
          const stolen = K.stealCard(s, b.f, "cats") ? 1 : 0;
          if (K.F[b.f].rules.onLost) K.F[b.f].rules.onLost(s, a.c, b, "cats", K);
          s.log.push(["heist", a.c, b.t, stolen, b.f]); K.gain(s, "cats", 1 + (stolen && s.facs.length < 3 ? 1 : 0), "pulled a heist"); return "";
        },
        recruit(s, a, ctx, K) {
          if (!K.inRange(a.c) || !s.cl[a.c].b.some(b => b.f === "cats")) return "Recruit at one of your hideouts.";
          if (!s.fs.cats.supply) return "No cats left.";
          if (!ctx.needAct()) return "No actions left.";
          ctx.spend(); K.addWar(s, a.c, "cats", 1); s.log.push(["recruit", "cats", 1, a.c]); return "";
        }
      },
      bot(s, K, rnd) {
        const A = [], h = s.hands.cats;
        for (let i = 0; i < 12; i++) {
          for (const card of h) A.push({ k: "spread", c: i, card: card.id, real: rnd() < .75, w: 4 });
          const fit = h.filter(x => K.cardFits(x, K.CL[i].s)); if (fit.length >= 2) A.push({ k: "hideout", c: i, cards: [fit[0].id, fit[1].id], w: 5 });
          for (const b of s.cl[i].b) if (b.f !== "cats" && K.bdef(b).loot) A.push({ k: "heist", c: i, t: b.t, vs: b.f, w: 5 });
          A.push({ k: "recruit", c: i, w: 1 });
        }
        return A;
      }
    }
  };
  /* ---------- the player screen ---------- */
  const near = (v, j) => v.cl[j].tk.cats || v.cl[j].b.some(b => b.f === "cats");
  def.ui = {
    moments: l => ({ heist: ["mask", "Heist!"], raid: l[2] ? ["box-open", "Real contraband!"] : ["box", "A decoy!"], scatter: ["person-running", "Hideout busted"], hideout: ["campground", "New hideout"] })[l[0]] || null,
    /* the player board: a crumpled smuggler's map in a dark alley */
    theme: { cls: "th-cats", dark: true, motto: "What crate? Never seen it." },
    stats: x => { const c = x.F; return [["cat", "Cats", c.supply], ["campground", "Hideouts", `${c.hideouts}/3`], ["box", "Real", c.real != null ? c.real : "?"], ["box-open", "Decoys", c.decoy != null ? c.decoy : "?"], ["star", "Next", `+${CPTS[c.placed] || 3}`]] },
    buttons(x) {
      x.btn("spread", "Smuggle", true, "Pay a card of the clearing's suit (free action)");
      x.btn("hideout", "Hideout", true, "Two cards of the clearing's suit (free action)");
      x.btn("heist", "Heist", x.v.acts > 0, "Cats + a crate in a clearing with another faction's building that holds goods");
      x.btn("crecruit", "Recruit", x.v.acts > 0, "A cat at one of your hideouts");
    },
    targets(mode, x, T) {
      const v = x.v, suitOk = i => v.hand.some(c => x.fits(c, NM.CL[i].s));
      v.cl.forEach((c, i) => {
        if (mode === "spread" && !c.tk.cats && (x.has("cats", i) || near(v, i) || NM.ADJ[i].some(j => near(v, j))) && suitOk(i)) T.add(i);
        else if (mode === "hideout" && c.tk.cats && c.tk.cats.real && c.b.length < NM.CL[i].slots && v.hand.filter(k => x.fits(k, NM.CL[i].s)).length >= 2 && !v.cl.some((y, j) => y.b.some(b => b.f === "cats") && NM.CL[j].s === NM.CL[i].s)) T.add(i);
        else if (mode === "heist" && x.has("cats", i) && c.tk.cats && c.b.some(b => b.f !== "cats" && NM.K.bdef(b).loot)) T.add(i);
        else if (mode === "crecruit" && c.b.some(b => b.f === "cats")) T.add(i);
      });
    },
    pick(mode, i, x) { if (mode === "crecruit") { x.act({ k: "recruit", c: i }); return true } },
    prompt(mode, x) {
      const v = x.v, c = x.sel.c;
      if (c == null) return;
      const suit = NM.CL[c].s, ok = v.hand.filter(k => x.fits(k, suit)), sn = x.SUITN[suit];
      if (mode === "spread") return `<div class="pick"><h3>Smuggle a crate into ${x.CC(c)}</h3><p class="note">Nobody else can tell a real crate from a decoy. <b>Real</b> crates score points; a <b>decoy</b> scores nothing but costs whoever raids it 2 warriors.</p>
          ${x.step(1, `Pay with a ${sn} card`)}${x.cardRow(ok, k => x.sel.card === k.id, "data-sc")}
          ${x.step(2, "Real or decoy?")}<div class="row"><button class="btn sm" data-real="1" ${x.sel.card != null && x.F.real ? "" : "disabled"}>Real crate (+${CPTS[x.F.placed] || 3}) <small>${x.F.real} left</small></button><button class="btn sm ghost" data-real="0" ${x.sel.card != null && x.F.decoy ? "" : "disabled"}>Decoy <small>${x.F.decoy} left</small></button></div><p style="margin:8px 0 0"><button class="btn sm ghost" data-x="cancel">Cancel</button></p></div>`;
      if (mode === "hideout") return `<div class="pick"><h3>Open a hideout in ${x.CC(c)}</h3><p class="note"><b>+1 point</b> now. A hideout gives you an extra action, cards, crafting and a place to recruit. Every hideout after your first scores 1 point at the start of your turn.</p>
          ${x.step(1, `Pay with two ${sn} cards (${x.picks.length}/2)`)}${x.cardRow(ok, k => x.picks.includes(k.id), "data-pk")}
          <p style="margin:8px 0 0"><button class="btn sm" data-x="dohide" ${x.picks.length === 2 ? "" : "disabled"}>Open the hideout (+1)</button> <button class="btn sm ghost" data-x="cancel">Cancel</button></p></div>`;
      if (mode === "heist") {
        const ts = v.cl[c].b.filter(b => b.f !== "cats" && NM.K.bdef(b).loot).map(b => b.f + ":" + b.t).filter((t, k, a) => a.indexOf(t) === k);
        return `<div class="pick"><h3>Pull a heist in ${x.CC(c)}</h3><p class="note">Wreck a building here: <b>+1 point</b>, and steal a random card from its owner${v.facs.length < 3 ? " (+1 more point if you get one)" : ""}.</p>
          ${x.step(1, "Which building?")}<div class="row">${ts.map(t => { const [f, bt] = t.split(":"); return `<button class="btn sm red" data-ht="${t}">${x.esc(NM.F[f].rules.buildings[bt].n)} <small>${x.esc(x.FN(f))}</small></button>` }).join("")}</div><p style="margin:8px 0 0"><button class="btn sm ghost" data-x="cancel">Cancel</button></p></div>`;
      }
    },
    maxPicks: mode => mode === "hideout" ? 2 : 0,
    click(d, x) {
      if (d.sc) { x.sel.card = +d.sc; x.render(); return true }
      if (d.real) { x.act({ k: "spread", c: x.sel.c, card: x.sel.card, real: d.real === "1" }); return true }
      if (d.ht) { const [f, t] = d.ht.split(":"); x.act({ k: "heist", c: x.sel.c, t, vs: f }); return true }
      if (d.x === "dohide") { x.act({ k: "hideout", c: x.sel.c, cards: x.picks }); return true }
    },
    tips: { spread: "Pick a clearing next to your crates, hideouts or cats.", hideout: "Pick a clearing with a real crate.", heist: "Pick a clearing with your cats, a crate and another faction's building.", crecruit: "Pick one of your hideouts." },
    panel(x) {
      const c = x.F;
      return `<p>Next real crate scores <b>+${CPTS[c.placed] || 3}</b> · each hideout after the first fences +1 at the start of your turn</p>
        <p class="note">Smuggle crates next to your cats and hideouts · heists wreck other factions' buildings and steal a card · decoys trap attackers.</p>`;
    },
    words(l, x) {
      switch (l[0]) {
        case "spread": return `The Cats smuggled a crate into ${x.C(l[1])}`;
        case "hideout": return `The Cats opened a hideout in ${x.C(l[1])}`;
        case "heist": return `Heist! The Cats wrecked a ${x.bname(l[4], l[2]).toLowerCase()} in ${x.C(l[1])}${l[3] ? ` and stole a card from the ${x.FN(l[4])}` : ""}`;
        case "recruit": if (l[1] === "cats") return `A cat joined at ${x.C(l[3])}`; break;
        case "scatter": return `The hideout fell: the Cats lost ${l[1]} card${l[1] === 1 ? "" : "s"}`;
        case "raid": return l[2] ? `The ${x.FN(l[4])} broke open a crate in ${x.C(l[1])}: real contraband!` : `The ${x.FN(l[4])} broke open a crate in ${x.C(l[1])}: a decoy! The trap took ${l[3]} warrior${l[3] === 1 ? "" : "s"}`;
      }
    },
    sound(l, tone) { if (l[0] === "hideout") tone(660, .12); else if (l[0] === "raid") tone(l[2] ? 880 : 140, .2, l[2] ? "triangle" : "square") }
  };

  /* ---------- the board ---------- */
  const BOX = `<i class="fa-solid fa-box" aria-hidden="true"></i>`;
  def.art = {
    col: 0x7a5cc8, css: "#9a7ce8", chip: "dot",
    warrior: {
      kind: "cat", name: "Alley cat", plural: "alley cats",
      /* dusk-purple fur, glowing eyes, a collar in the player's colour, tail up */
      make(tr, A) {
        const { T, own, glow, place } = A, g = new T.Group(), m = own(0x7a5cc8, .35);
        g.add(place(new T.Mesh(new T.BoxGeometry(.2, .1, .1), m), [0, .08, 0]));
        for (const x of [-.07, .07]) for (const z of [-.035, .035]) g.add(place(new T.Mesh(new T.BoxGeometry(.03, .05, .03), m), [x, .025, z]));
        g.add(place(new T.Mesh(new T.BoxGeometry(.1, .1, .1), m), [.12, .17, 0]));
        g.add(place(new T.Mesh(new T.BoxGeometry(.035, .11, .11), own(tr, .35)), [.075, .13, 0]));
        for (const z of [-1, 1]) g.add(place(new T.Mesh(new T.ConeGeometry(.028, .06, 4), m), [.12, .25, z * .033]));
        for (const z of [-1, 1]) g.add(place(new T.Mesh(new T.BoxGeometry(.012, .022, .022), glow(0xc8ff6a)), [.172, .185, z * .025]));
        g.add(place(new T.Mesh(new T.BoxGeometry(.028, .18, .028), m), [-.12, .17, 0], [0, 0, .35]));
        g.scale.setScalar(1.6); return g;
      }
    },
    buildings: {
      hideout(col, tr, A) {
        const { T, M, own, glow, place } = A, g = new T.Group();
        g.add(place(new T.Mesh(new T.ConeGeometry(.26, .32, 4), own(col, .3)), [0, .16, 0], [0, Math.PI / 4, 0]));
        g.add(place(new T.Mesh(new T.BoxGeometry(.14, .14, .14), M(0x7a5530)), [.2, .07, .1]));
        g.add(place(new T.Mesh(new T.BoxGeometry(.1, .1, .1), M(0x6a4528)), [.2, .19, .1]));
        g.add(place(new T.Mesh(new T.BoxGeometry(.06, .08, .02), glow(0x7aff9a)), [0, .08, .17]));
        return g;
      }
    },
    /* a crate in the middle of the plaza */
    tokens(i, tk, P, A, add) {
      const { T, M, place } = A, g = new T.Group();
      g.add(place(new T.Mesh(new T.BoxGeometry(.2, .16, .16), M(0x8a5a2b)), [0, .08, 0]));
      g.add(place(new T.Mesh(new T.BoxGeometry(.21, .03, .17), M(0x3b2414)), [0, .1, 0]));
      g.add(place(new T.Mesh(new T.BoxGeometry(.22, .02, .02), M(0x2a180c)), [0, .16, 0]));
      g.scale.setScalar(1.3); g.position.set(P.x, .11, P.z - .04); g.rotation.y = .3;
      add(g, { k: "crate", real: tk.real });
    },
    tokenChip: tk => tk.real === true ? `<i class="cb real" title="Real contraband">${BOX} real</i>` : tk.real === false ? `<i class="cb decoy" title="Decoy">${BOX} decoy</i>` : `<i class="cb" title="Contraband (real or decoy?)">${BOX} ?</i>`,
    tokenAria: () => ", contraband",
    info: {
      cat: d => `A Cats warrior (${d.n} here). Cats fight in battles and count toward ruling a clearing. The Cats recruit more at their hideouts.`,
      hideout: d => `Gives the Cats +1 action and an extra card each turn, and a ${d.suit} pip for crafting. Every hideout after the first scores 1 each turn. Recruit cats here. If it's wrecked, the Cats lose half their hand.`,
      crate: d => d.real === true ? "Real contraband: it scored when it was smuggled in, and a hideout can open on it. Nobody else can tell it from a decoy." : d.real === false ? "A decoy: worth nothing, but whoever breaks it open in battle loses up to 2 warriors. Nobody else can tell it from a real crate." : "Real goods or a decoy? Battle here to break it open, even with no cats guarding it (hits take cats and hideouts first): a real crate gives you 1 point, a decoy costs you up to 2 warriors."
    },
    tokenNames: { crate: "Contraband crate" },
    overview(i, c) {
      const t = c.tk.cats; if (!t) return [];
      return [[`<i class="cb${t.real === true ? " real" : t.real === false ? " decoy" : ""}">${BOX}</i>`, t.real === true ? "A real contraband crate (only the Cats know)." : t.real === false ? "A decoy crate (only the Cats know): a trap for whoever breaks it open." : "A contraband crate: real goods or a decoy? Only the Cats know. Battle here to break it open."]];
    },
    legend: [
      [`<i class="ic" style="color:#9a7ce8"><i class="fa-solid fa-cat" aria-hidden="true"></i></i>`, "<b>Cat</b>: warrior."],
      [`<i class="ic" style="color:#9a7ce8"><i class="fa-solid fa-campground" aria-hidden="true"></i></i>`, "<b>Hideout</b>: +1 action, cards, crafting, recruiting; points every turn after the first."],
      [`<i class="cb">${BOX} ?</i>`, "<b>Crate</b>: real ones score; attack one in battle to break it open, but decoys trap attackers. Only the Cats see <i class=\"cb real\">real</i> or <i class=\"cb decoy\">decoy</i>."]
    ]
  };
  def.card = {
    setup: "The Cats set up first: their hideout goes anywhere, with 3 cats and a real crate, and another real crate next door.",
    howto: [["Your turn", ["Fencing: at the start of your turn, +1 point for every hideout after the first.", "1 action, plus 1 for every hideout.", "Smuggling and opening hideouts are free: they cost cards, not actions.", "At the end of your turn, draw 1 card plus 1 per hideout (up to 2 extra)."]], ["Actions", ["<b>Smuggle</b> (free): pay a card of the clearing's suit to put a crate in a clearing without one, where you have cats or next to your crates or hideouts. Choose real (8) or decoy (4).", "A real crate scores right away: 1, 1, 1, 2, 2, 2, 3, 3 points for the 1st to 8th. Decoys score nothing.", "<b>Open a hideout</b> (free): on one of your real crates, in a clearing with a free slot, paying 2 cards of its suit. Up to 3, one per suit. It brings 2 cats and scores 1.", "<b>Heist</b> (action): where you have cats and a crate, wreck another faction's building that holds goods (stalls, workshops, lantern posts, mushrooms). Your crate is used up and you steal a random card from that faction. Scores 2.", "<b>Recruit</b> (action): 1 cat at a hideout.", "<b>Move</b>, <b>battle</b> and <b>craft</b> like everyone else."]], ["Your pieces", ["<b>Cats:</b> your warriors (10).", "<b>Hideouts:</b> +1 action, extra cards, a crafting pip of their suit, recruiting.", "<b>Crates:</b> only you see which are real."]], ["Watch out", ["Anyone can attack a crate in battle, even with no cats there. Hits take cats, then hideouts, then break the crate open.", "A broken real crate gives the attacker 1 point. A decoy is a trap: the attacker loses up to 2 warriors.", "Lose a hideout and you discard half your hand at random."]], ["With 3 or more factions", ["Fencing gives <b>at most 1 point</b> a turn.", "A heist scores <b>1 point</b> (you still steal the card)."]]],
    tag: "Tricky · bluffing", line: "Hides, smuggles, steals.",
    pts: ["Smuggle crates through the streets: some are decoys", "Hideouts give more actions and points every turn", "Heists wreck other factions' buildings and steal a card"],
    pix: ["................", "..p...p.........", "..pp.pp.........", "..ppppp.........", "..pEpEp.......p.", "..ppppp.......p.", "...sss.......p..", "..ppppppppppp...", "..ppppppppppp...", "..ppppppppppp...", "..pp.pp..pp.pp..", "..pp.pp..pp.pp..", "................", "................", "................", "................"],
    pal: { p: "#7a5cc8", E: "#c8ff6a" }
  };
  NM.register(def);
})(typeof window !== "undefined" ? window : globalThis);
