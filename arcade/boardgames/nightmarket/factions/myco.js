/* The Mycelium: a spreading fungus with almost no army. Free spores, mushrooms that bloom and
   infect enemy warriors into thralls, and points for quiet clearings. Other factions can stamp its spores out. */
(function (root) {
  "use strict";
  const NM = root.NM;
  const MPTS = [1, 1, 1, 2, 2, 3];                              /* the nth mushroom on the board when one blooms */
  const SPORECAP = 3, BLOOM = 3;                                /* spores a clearing holds; spores to bloom */
  const sp = (s, i) => s.cl[i].tk.myco || 0;
  const setSp = (s, i, n) => { if (n > 0) s.cl[i].tk.myco = n; else delete s.cl[i].tk.myco };
  const roots = s => s.cl.map((c, i) => sp(s, i) || c.b.some(b => b.f === "myco") ? i : -1).filter(i => i >= 0);
  /* quiet clearings: spores, and nobody else there (no other faction's warriors or buildings) */
  const alone = (s, i, K) => { const c = s.cl[i]; return !K.enemyWarriors(s, i, "myco") && !c.b.some(b => b.f !== "myco") };
  const quiet = (s, K) => s.cl.filter((c, i) => sp(s, i) && alone(s, i, K)).length;
  const def = {
    id: "myco", name: "Mycelium", short: "Mycelium", min: 3, order: 3,   /* needs at least 3 players: one-on-one it was too swingy */
    rules: {
      home: 8, warriors: 8, pipName: "mushrooms", MPTS, SPORECAP, BLOOM,
      buildings: { mushroom: { n: "Mushroom", pip: true, loot: true } },
      hitOrder: ["mushroom"],
      /* balance by player count. With one rival there's more empty ground, so it grows slower and needs
         more quiet clearings per point. Growth per turn: 1 spore plus, per mushroom,
         two-thirds of a spore with one rival, or one and a third with more (rounded down). */
      state: s => { const duel = s.facs.length === 2; return { spores: 20, mushrooms: 0, grow: 0, perQuiet: 3, duel } },
      growth: m => m.duel ? 1 + Math.floor(m.mushrooms * 2 / 3) : 1 + m.mushrooms + Math.floor(m.mushrooms / 3),
      setupOrder: 3, homeOk: (i, K) => K.CORNERS.includes(i),
      setup(s, home, K) {
        K.build(s, home, "myco", "mushroom"); s.fs.myco.mushrooms = 1;
        for (const [i, n] of [[home, 2], [K.ADJ[home][0], 1], [K.ADJ[home][1], 1]]) if (i != null) { setSp(s, i, sp(s, i) + n); s.fs.myco.spores -= n }
      },
      startTurn(s) { const m = s.fs.myco; s.acts = 2; m.grow = def.rules.growth(m) },
      endTurn(s, K) { const q = quiet(s, K), per = s.fs.myco.perQuiet; if (q >= per) K.gain(s, "myco", Math.floor(q / per), `${q} quiet clearings`) },
      draws: s => 1 + (s.fs.myco.mushrooms >= 3 ? 1 : 0),
      onLost(s, i, b) { if (b.t !== "mushroom") return; s.fs.myco.mushrooms--; s.fs.myco.spores += sp(s, i); setSp(s, i, 0) },   /* the spores die with it */
      /* spores are pests: other factions stamp them out */
      pests: (s, i) => sp(s, i),
      trample(s, i, by, all) { const n = all ? sp(s, i) : 1; setSp(s, i, sp(s, i) - n); s.fs.myco.spores += n; return n },
      view(s, priv, mine, K) { priv.quiet = quiet(s, K); return priv },
      actions: {
        spore(s, a, ctx, K) {
          if (!K.inRange(a.c)) return "Pick a clearing.";
          const st = s.fs.myco, r = roots(s);
          if (st.grow < 1) return "No growth left this turn.";
          if (!st.spores) return "No spores left.";
          if (sp(s, a.c) >= SPORECAP) return `A clearing holds at most ${SPORECAP} spores.`;
          if (!r.includes(a.c) && !K.ADJ[a.c].some(j => r.includes(j))) return "Spores grow next to your spores or mushrooms.";
          st.grow--; st.spores--; setSp(s, a.c, sp(s, a.c) + 1); s.log.push(["spore", a.c]); return "";
        },
        jump(s, a, ctx, K) {
          if (!K.inRange(a.c)) return "Pick a clearing.";
          const st = s.fs.myco;
          if (!st.spores) return "No spores left.";
          if (sp(s, a.c) >= SPORECAP) return `A clearing holds at most ${SPORECAP} spores.`;
          if (K.dist(roots(s))[a.c] > 2) return "Spores drift at most two alleys from your spores or mushrooms.";
          if (!K.payCard(s, "myco", a.card, K.CL[a.c].s)) return "Pay with a card of that clearing's suit.";
          st.spores--; setSp(s, a.c, sp(s, a.c) + 1); s.log.push(["jump", a.c]); return "";
        },
        bloom(s, a, ctx, K) {
          if (!K.inRange(a.c)) return "Pick a clearing.";
          const st = s.fs.myco;
          if (sp(s, a.c) < BLOOM) return `A mushroom needs ${BLOOM} spores there.`;
          if (K.freeSlots(s, a.c) < 1) return "No room left there.";
          if (st.mushrooms >= MPTS.length) return "All your mushrooms are out.";
          if (!ctx.needAct()) return "No actions left.";
          ctx.spend();
          const n = st.mushrooms;
          setSp(s, a.c, sp(s, a.c) - 1); st.spores++; K.build(s, a.c, "myco", "mushroom"); st.mushrooms++;
          s.log.push(["bloom", a.c]); K.gain(s, "myco", MPTS[Math.min(n, MPTS.length - 1)], "a mushroom bloomed"); return "";
        },
        infect(s, a, ctx, K) {
          /* at a mushroom, turn one enemy warrior into a thrall, once per mushroom clearing per turn */
          if (!K.inRange(a.c)) return "Pick a clearing.";
          const c = s.cl[a.c];
          if (!c.b.some(b => b.f === "myco")) return "You can only infect at a mushroom.";
          const foes = K.enemies(s, "myco").filter(x => K.war(c, x));
          if (!foes.length) return "There's nobody to infect there.";
          const vs = foes.includes(a.vs) ? a.vs : foes.length === 1 ? foes[0] : null;
          if (!vs) return "Pick whose warrior to infect.";
          if (s.used.includes("inf:" + a.c)) return "That mushroom has already infected someone this turn.";
          if (!s.fs.myco.supply) return "No thralls left.";
          if (!ctx.needAct()) return "No actions left.";
          ctx.spend(); s.used.push("inf:" + a.c);
          K.addWar(s, a.c, vs, -1); K.addWar(s, a.c, "myco", 1);
          s.log.push(["infect", a.c, vs]); return "";
        }
      },
      bot(s, K, rnd) {
        const A = [], h = s.hands.myco;
        for (let i = 0; i < 12; i++) {
          A.push({ k: "spore", c: i, w: 4 }); A.push({ k: "bloom", c: i, w: 7 });
          for (const vs of s.facs) if (vs !== "myco") A.push({ k: "infect", c: i, vs, w: 5 });
          for (const card of h) if (K.cardFits(card, K.CL[i].s)) A.push({ k: "jump", c: i, card: card.id, w: 1.5 });
        }
        return A;
      }
    }
  };
  def.roots = roots; def.quiet = quiet; def.sp = sp;

  /* ---------- the player screen ---------- */
  const FA = n => `<i class="fa-solid fa-${n}" aria-hidden="true"></i>`;
  const vsp = (v, i) => v.cl[i].tk.myco || 0;
  const vroots = v => v.cl.map((c, i) => vsp(v, i) || c.b.some(b => b.f === "myco") ? i : -1).filter(i => i >= 0);
  def.ui = {
    moments: l => ({ bloom: ["umbrella", "A mushroom blooms"], infect: ["virus", "Infected!"] })[l[0]] || null,
    /* the player board: damp loam, glowing spores */
    theme: { cls: "th-myco", dark: true, motto: "Patience. Everything rots eventually." },
    stats: x => { const m = x.F, grow = x.v.turn === "myco" ? m.grow : def.rules.growth(m); return [["seedling", "Growth", grow], ["virus", "Spores", m.spores], ["umbrella", "Mushrooms", `${m.mushrooms}/${MPTS.length}`], ["moon", "Quiet", m.quiet], ["person-walking", "Thralls", m.supply]] },
    canMove: x => x.v.acts > 0 && x.v.cl.some(c => c.w.myco),
    buttons(x) {
      x.btn("spore", `${FA("virus")} Grow (${x.F.grow})`, x.F.grow > 0, "Free: a spore next to your spores or mushrooms");
      x.btn("jump", "Drift", true, "Free: pay a card of the clearing's suit to drift a spore up to two alleys away");
      x.btn("bloom", `${FA("seedling")} Bloom`, x.v.acts > 0, `Action: ${BLOOM} spores in a clearing with a free slot become a mushroom`);
      x.btn("infect", `${FA("head-side-virus")} Infect`, x.v.acts > 0, "Action: at a mushroom, turn an enemy warrior into a thrall");
    },
    targets(mode, x, T) {
      const v = x.v, r = vroots(v);
      v.cl.forEach((c, i) => {
        if (mode === "spore" && vsp(v, i) < SPORECAP && (r.includes(i) || NM.ADJ[i].some(j => r.includes(j)))) T.add(i);
        else if (mode === "jump" && vsp(v, i) < SPORECAP && NM.dist(r)[i] <= 2 && v.hand.some(k => x.fits(k, NM.CL[i].s))) T.add(i);
        else if (mode === "bloom" && vsp(v, i) >= BLOOM && c.b.length < NM.CL[i].slots) T.add(i);
        else if (mode === "infect" && c.b.some(b => b.f === "myco") && x.warFoes(i).length && !v.used.includes("inf:" + i)) T.add(i);
      });
    },
    pick(mode, i, x) {
      if (mode === "spore" || mode === "bloom") { x.act({ k: mode, c: i }); return true }
      if (mode === "infect") { const fo = x.warFoes(i); if (fo.length > 1) x.sel.c = i; else x.act({ k: "infect", c: i, vs: fo[0] }); return true }
    },
    prompt(mode, x) {
      const c = x.sel.c; if (c == null) return;
      if (mode === "infect") return x.vsPrompt("Infect", c, x.warFoes(c), "Turn one enemy warrior at this mushroom into a thrall of yours. Once per mushroom each turn.");
      if (mode === "jump") { const sn = x.SUITN[NM.CL[c].s]; return `<div class="pick"><h3>Drift a spore into ${x.CC(c)}</h3><p class="note">A spore lands here, up to 2 alleys from your spores or mushrooms. 3 spores in a clearing with room can bloom into a mushroom.</p>${x.step(1, `Pay with a ${sn} card (the spore drifts right away)`)}${x.cardRow(x.v.hand.filter(k => x.fits(k, NM.CL[c].s)), () => false, "data-jc")}<p style="margin:8px 0 0"><button class="btn sm ghost" data-x="cancel">Cancel</button></p></div>` }
    },
    click(d, x) {
      if (d.jc) { x.act({ k: "jump", c: x.sel.c, card: +d.jc }); return true }
      if (d.vs && x.mode === "infect") { x.act({ k: "infect", c: x.sel.c, vs: d.vs }); return true }
    },
    tips: { spore: "Pick a highlighted clearing next to your spores or mushrooms.", jump: "Pick a clearing up to two alleys from your spores.", bloom: `Pick a clearing with ${BLOOM}+ spores and a free slot.`, infect: "Pick a mushroom with enemy warriors." },
    panel(x) {
      const m = x.F, grow = x.v.turn === "myco" ? m.grow : def.rules.growth(m);
      return `        <p>Next mushroom scores <b>+${MPTS[Math.min(m.mushrooms, MPTS.length - 1)]}</b> · quiet clearings now: <b>${m.quiet}</b> (scores +${Math.floor(m.quiet / m.perQuiet)} at the end of your turn; 1 per ${m.perQuiet})</p>
        <p class="note">Growth places free spores next to your spores or mushrooms. ${BLOOM} spores in a clearing with a free slot can bloom a mushroom. Mushrooms infect enemy warriors into thralls. A quiet clearing has spores, no light, and nothing of any other faction.</p>`;
    },
    words(l, x) {
      switch (l[0]) {
        case "spore": return `Spores grew in ${x.C(l[1])}`;
        case "jump": return `Spores drifted into ${x.C(l[1])}`;
        case "bloom": return `A mushroom bloomed in ${x.C(l[1])}`;
        case "infect": return `The Mycelium took over a ${x.wname(l[2]).toLowerCase()} in ${x.C(l[1])}`;
      }
    },
    sound(l, tone) { if (l[0] === "bloom") tone(660, .12); else if (l[0] === "infect") tone(180, .25, "sawtooth", .05) }
  };

  /* ---------- the board ---------- */
  const VIRUS = FA("virus");
  def.art = {
    col: 0x3fd6a6, css: "#4fe0b0", chip: "dia",
    warrior: {
      kind: "thrall", name: "Thrall", plural: "thralls",
      /* a taken-over warrior: pale and hunched, with a glowing mushroom growing from its head */
      make(tr, A) {
        const { T, M, own, glow, place } = A, g = new T.Group(), body = M(0x7d8f86), cap = own(0x3fd6a6, .7);
        g.add(place(new T.Mesh(new T.CylinderGeometry(.07, .1, .22, 6), body), [0, .12, 0], [0, 0, .12]));
        g.add(place(new T.Mesh(new T.BoxGeometry(.19, .04, .19), own(tr, .35)), [0, .17, 0], [0, 0, -.3]));
        g.add(place(new T.Mesh(new T.BoxGeometry(.1, .1, .1), M(0xa9b8a0)), [.03, .27, 0]));
        for (const z of [-1, 1]) g.add(place(new T.Mesh(new T.BoxGeometry(.012, .02, .02), glow(0x9affd8)), [.082, .28, z * .025]));
        g.add(place(new T.Mesh(new T.CylinderGeometry(.018, .025, .07, 5), M(0xe8e0c8)), [.02, .35, 0]));
        g.add(place(new T.Mesh(new T.ConeGeometry(.09, .06, 7), cap), [.02, .41, 0]));
        for (const s of [-1, 1]) g.add(place(new T.Mesh(new T.BoxGeometry(.035, .14, .035), body), [.05, .1, s * .08], [0, 0, .6]));
        g.scale.setScalar(1.55); return g;
      }
    },
    buildings: {
      /* a fruiting body: a pale stem, a glowing cap with spots, and two small ones beside it */
      mushroom(col, tr, A) {
        const { T, M, own, glow, place } = A, g = new T.Group();
        g.add(place(new T.Mesh(new T.CylinderGeometry(.06, .09, .3, 7), M(0xe8e0c8)), [0, .15, 0]));
        g.add(place(new T.Mesh(new T.SphereGeometry(.22, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2), own(col, .65)), [0, .29, 0]));
        g.add(place(new T.Mesh(new T.CylinderGeometry(.22, .2, .03, 8), M(0x2a6a58)), [0, .29, 0]));
        for (const [x, z] of [[.1, .08], [-.08, .1], [.02, -.13], [-.12, -.05]]) g.add(place(new T.Mesh(new T.BoxGeometry(.04, .02, .04), glow(0xd8fff0)), [x, .4, z]));
        for (const [x, z, k] of [[.18, .1, .5], [-.16, .12, .4]]) { g.add(place(new T.Mesh(new T.CylinderGeometry(.02, .03, .12 * k * 2, 5), M(0xe8e0c8)), [x, .06 * k * 2, z])); g.add(place(new T.Mesh(new T.ConeGeometry(.08 * k * 1.6, .06, 6), own(col, .6)), [x, .13 * k * 2 + .02, z])) }
        return g;
      }
    },
    /* spores: glowing specks hovering over the back of the plaza */
    tokens(i, n, P, A, add) {
      const { T } = A;
      for (let k = 0; k < n; k++) { const m = new T.Mesh(new T.OctahedronGeometry(.07, 0), A.glow(0x8affd6)), a = Math.PI * (1.15 + k * .35); m.position.set(P.x + Math.cos(a) * .62, .36, P.z + Math.sin(a) * .5); m.userData.bob = k * 2.1 + i; add(m, { k: "spore", n }) }
    },
    tokenChip: n => `<i class="spo" title="Spores">${VIRUS}${n}</i>`,
    tokenAria: n => `, ${n} spores`,
    tokenNames: { spore: "Spores" },
    info: {
      thrall: d => `A warrior the Mycelium took over (${d.n} here). Thralls fight and count toward ruling like any warrior. The Mycelium gets them by infecting enemy warriors at its mushrooms.`,
      mushroom: d => `The Mycelium's only building. It blooms from ${BLOOM} spores and scores. Mushrooms add growth (free spores) every turn, give a ${d.suit} pip for crafting, and can infect one enemy warrior here each turn. Wreck it and its spores die too.`,
      spore: (d, v) => `${d.n} of ${SPORECAP} here. Spores don't fight or count toward ruling. Clearings with spores and no other faction's warriors or buildings are quiet: the Mycelium scores 1 for every ${v && v.fs.myco ? v.fs.myco.perQuiet : 2} at the end of its turn. Other factions can stamp spores out where they have warriors.`
    },
    overview(i, c, v) {
      const n = c.tk.myco || 0, alone = !Object.keys(c.w).some(f => f !== "myco" && c.w[f]) && !c.b.some(b => b.f !== "myco");
      return [[`<i class="spo">${VIRUS}${n}</i>`, n ? `${n} of ${SPORECAP} spores${n >= BLOOM && c.b.length < NM.CL[i].slots ? ": enough to bloom a mushroom" : ""}. ${alone ? "A quiet clearing: it scores for the Mycelium." : "Not quiet: another faction's warriors or buildings are here."}` : "No spores."]];
    },
    legend: [
      [`<i class="w myc" style="--k:#4fe0b0">1</i>`, "<b>Thrall</b>: a taken-over warrior."],
      [`<i class="ic" style="color:#4fe0b0">${FA("seedling")}</i>`, `<b>Mushroom</b>: blooms from ${BLOOM} spores; growth, crafting, infecting.`],
      [`<i class="spo">${VIRUS}2</i>`, "<b>Spores</b>: don't fight or rule. Quiet clearings (spores, nobody else there) score."],
      [`<i class="ic">${FA("shoe-prints")}</i>`, "<b>Stamp</b>: other factions trample spores where they have warriors."]
    ],
    /* the lobby figure: a thrall with a small mushroom beside it */
    miniExtra(tr, A) { const mu = def.art.buildings.mushroom(0x3fd6a6, tr, A); mu.scale.setScalar(.42); mu.position.set(.12, 0, -.08); return mu },
    miniLight: 0x6fffd0
  };
  def.card = {
    setup: "The Mycelium's first mushroom grows in a free corner, with 2 spores, and 1 spore in two clearings next to it.",
    howto: [["Your turn", ["2 actions, plus free <b>growth</b>: spores you place for free.", "Growth with one rival: 1 spore, plus 2 for every 3 mushrooms.", "At the end of your turn, <b>quiet clearings</b> score: 1 point for every 3 clearings with your spores and no other faction's warriors or buildings.", "Then draw 1 card (2 once you have 3 mushrooms)."]], ["Actions", ["<b>Grow</b> (free, uses growth): a spore in or next to a clearing with your spores or mushrooms. A clearing holds 3 spores; you have 20.", "<b>Drift</b> (free): pay a card of the clearing's suit to put a spore up to two alleys from your spores or mushrooms.", "<b>Bloom</b> (action): 3 spores in a clearing with a free slot become a mushroom (1 spore is used up). Up to 6. The 1st to 6th score 1, 1, 1, 2, 2, 3.", "<b>Infect</b> (action): at a mushroom, turn one enemy warrior there into a thrall. Once per mushroom per turn; you have 8 thralls.", "<b>Move</b> and <b>battle</b> with thralls, and <b>craft</b> like everyone else."]], ["Your pieces", ["<b>Spores:</b> they don't fight and don't count toward ruling.", "<b>Mushrooms:</b> your only building: growth, a crafting pip of their suit, infecting.", "<b>Thralls:</b> taken-over warriors that fight like any other."]], ["Watch out", ["Any other faction can <b>stamp</b> out 1 spore where it has warriors (an action; all of them with Firecrackers).", "A wrecked mushroom kills every spore in its clearing.", "The Cats can heist mushrooms."]], ["With 3 or more factions", ["Growth is faster: 1 spore, plus 1 per mushroom, plus 1 more for every 3 mushrooms."]]],
    tag: "Unusual · area control", line: "Spreads, blooms, takes over.",
    pts: ["Grows free spores every turn: they don't fight, but they spread", "Blooms mushrooms and infects enemy warriors into thralls", "Scores for quiet clearings: spores and nobody else there"],
    pix: ["................", "....mmmmmmm.....", "..mmmwmmmwmmm...", ".mmmmmmmmmmmmm..", ".mmwmmmmmmwmmm..", "..ddddddddddd...", ".....SSSSS......", ".....SSSSS....w.", "......SSS....mmm", "......SSS....ddd", "......SsS.....S.", ".....SSSSS....S.", "....SSSSSSS...S.", "...vvvvvvvvvvvv.", "..v.v..v..v..v..", "................"],
    pal: { m: "#3fd6a6", w: "#d8fff0", d: "#2a6a58", S: "#e8e0c8", v: "#4fe0b0" }
  };
  NM.register(def);
})(typeof window !== "undefined" ? window : globalThis);
