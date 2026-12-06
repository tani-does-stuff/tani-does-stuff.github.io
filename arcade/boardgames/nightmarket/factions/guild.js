/* The Lantern Guild: wealthy stall-builders. Income from stalls linked to the Hall, three actions a turn,
   lantern posts that light the streets: porters fight better in their own light. Light only matters to the Guild. */
(function (root) {
  "use strict";
  const NM = root.NM;
  const BCOST = [1, 2, 2, 3, 4], BPTS = [0, 1, 2, 2, 3];      /* the nth building of a type: cost and points */
  const TYPES = ["stall", "workshop", "post"];
  /* clearings joined to the Hall through clearings the Guild rules (its supply line) */
  function connected(s, K) {
    const seen = new Set(), hall = s.cl.findIndex(c => c.b.some(b => b.f === "guild" && b.t === "hall"));
    if (hall < 0 || K.ruler(s, hall) !== "guild") return seen;
    const q = [hall]; seen.add(hall);
    while (q.length) { const i = q.shift(); for (const j of K.ADJ[i]) if (!seen.has(j) && K.ruler(s, j) === "guild") { seen.add(j); q.push(j) } }
    return seen;
  }
  /* income: 1 coin (2 with three or more factions, when the Guild is squeezed), plus 1 per stall linked to the Hall */
  function income(s, K) { const con = connected(s, K); let n = s.facs.length >= 3 ? 2 : 1; s.cl.forEach((c, i) => { if (con.has(i)) n += c.b.filter(b => b.f === "guild" && b.t === "stall").length }); return n }

  const def = {
    id: "guild", name: "Lantern Guild", short: "Guild", min: 2, order: 1,
    rules: {
      home: 0, warriors: 20, pipName: "workshops", BCOST, BPTS,
      buildings: { hall: { n: "Guild Hall", light: true, tough: true }, stall: { n: "Market stall", loot: true }, workshop: { n: "Workshop", pip: true, loot: true }, post: { n: "Lantern post", light: true, loot: true } },
      hitOrder: ["stall", "workshop", "post"],
      /* with three or more factions the Guild starts squeezed: a little more money to build with */
      state: s => ({ coins: s.facs.length >= 3 ? 6 : 2, built: { stall: 0, workshop: 0, post: 0 }, recruited: false, overtime: false, march: 0 }),
      setupOrder: 4, homeOk: i => [0, 3, 8, 11].includes(i),
      setup(s, home, K) {
        K.build(s, home, "guild", "hall");
        /* classic corners: a porter everywhere except other homes and their neighbours. Chosen starts (the Guild goes
           last): up to 2 alleys from the Hall (3 with more rivals), except other factions' homes, like a Root garrison moving in around them */
        const others = new Set(s.facs.filter(f => f !== "guild").map(f => s.homes[f])), d = K.dist([home]);
        const reach = s.facs.length === 2 ? 2 : 3, skip = i => s.setupOrder ? others.has(i) || d[i] > reach : K.reserved(s, "guild").has(i);
        s.cl.forEach((c, i) => { if (!skip(i)) K.addWar(s, i, "guild", i === home ? 2 : 1) });
      },
      startTurn(s, K) { const g = s.fs.guild, inc = income(s, K); g.coins += inc; s.log.push(["income", inc]); g.recruited = false; g.overtime = false; g.march = 0; s.acts = 3 },
      /* porters fight better in their own light */
      hitBonus: (s, i, attacking, K) => K.lit(s, i) ? 1 : 0,
      onSpend(s, k) { if (k !== "move") s.fs.guild.march = 0 },
      /* marching: one action buys two moves */
      payMove(s) { const g = s.fs.guild; if (g.march > 0) { g.march--; return "" } if (s.acts < 1) return "No actions left."; s.acts--; g.march = 1; return "" },
      actions: {
        build(s, a, ctx, K) {
          if (!K.inRange(a.c) || !TYPES.includes(a.t)) return "Pick a clearing and a building.";
          const g = s.fs.guild, n = g.built[a.t];
          if (n >= 5) return "You've built all of those.";
          if (K.ruler(s, a.c) !== "guild" || !connected(s, K).has(a.c)) return "Build where you rule, linked to the Guild Hall.";
          if (K.freeSlots(s, a.c) < 1) return "No room left there.";
          if (g.coins < BCOST[n]) return `That costs ${BCOST[n]} coins.`;
          if (!ctx.needAct()) return "No actions left.";
          ctx.spend(); g.coins -= BCOST[n]; g.built[a.t]++; K.build(s, a.c, "guild", a.t);
          s.log.push(["build", a.t, a.c]); K.gain(s, "guild", BPTS[n], "built a " + def.rules.buildings[a.t].n.toLowerCase()); return "";
        },
        recruit(s, a, ctx, K) {
          const g = s.fs.guild;
          if (g.recruited) return "You've already recruited this turn.";
          const at = s.cl.map((c, i) => c.b.some(b => b.f === "guild" && (b.t === "post" || b.t === "hall")) ? i : -1).filter(i => i >= 0);
          if (!g.supply) return "No porters left.";
          if (!ctx.needAct()) return "No actions left.";
          ctx.spend(); g.recruited = true;
          let n = 0; for (const i of at) if (g.supply) { K.addWar(s, i, "guild", 1); n++ }
          s.log.push(["recruit", "guild", n]); return "";
        },
        overtime(s, a, ctx) {
          const g = s.fs.guild;
          if (g.overtime) return "Only once per turn.";
          if (g.coins < 2) return "Overtime costs 2 coins.";
          g.coins -= 2; g.overtime = true; s.acts++; s.log.push(["overtime"]); return "";
        }
      },
      view(s, priv, mine, K) { priv.linked = [...connected(s, K)]; priv.income = income(s, K); return priv },
      /* for bots: a list of actions worth trying */
      bot(s, K, rnd) {
        const A = [{ k: "recruit", w: 2 }, { k: "overtime", w: 1 }];
        for (let i = 0; i < 12; i++) { for (const t of TYPES) A.push({ k: "build", c: i, t, w: 4 }) }
        return A;
      }
    }
  };
  def.connected = connected; def.income = income;

  /* ---------- the player screen ---------- */
  const BN = { stall: "Market stall", workshop: "Workshop", post: "Lantern post", hall: "Guild Hall" };
  def.ui = {
    /* big moments get a card over the board: [icon, title] */
    moments: l => l[0] === "build" ? [{ stall: "store", workshop: "hammer", post: "lightbulb" }[l[1]] || "store", `New ${BN[l[1]].toLowerCase()}`] : l[0] === "overtime" ? ["clock", "Overtime!"] : null,
    /* the player board: a guild ledger on warm parchment */
    theme: { cls: "th-guild", motto: "Lamps lit, ledgers balanced." },
    stats: x => { const g = x.F; return [["coins", "Coins", g.coins], ["arrow-trend-up", "Income", `+${g.income}`], ["person", "Porters", g.supply], ["store", "Stalls", `${g.built.stall}/5`], ["hammer", "Workshops", `${g.built.workshop}/5`], ["lightbulb", "Posts", `${g.built.post}/5`]] },
    moveLabel: "March", moveTitle: "An action gives two moves",
    canMove: x => x.v.acts > 0 || x.F.march > 0,
    status: x => x.F.march ? " + 1 free move" : "",
    buttons(x) {
      x.btn("build", "Build", x.v.acts > 0);
      x.xbtn("grecruit", "Hire porters", x.v.acts > 0 && !x.F.recruited, "One porter at every lantern post and the Hall, once per turn");
      x.xbtn("overtime", "Overtime (2 coins)", !x.F.overtime && x.F.coins >= 2, "Pay 2 coins for one more action, once per turn");
    },
    targets(mode, x, T) {
      const v = x.v;
      if (mode === "build") v.cl.forEach((c, i) => { if (v.rule[i] === "guild" && x.F.linked.includes(i) && c.b.length < NM.CL[i].slots) T.add(i) });
    },
    pick(mode, i, x) {
      if (mode === "build") { x.act({ k: "build", c: i, t: x.sel.t }); return true }
    },
    prompt(mode, x) {
      if (mode === "build" && !x.sel.t) {
        const what = { stall: "earns coins every turn while it's linked to the Hall", workshop: "lets you craft cards of its suit", post: "lights the streets around it (porters +1 hit there) and hires porters" };
        return `<div class="pick"><h3>Build</h3><p class="note">Pick what to build, then a glowing clearing you rule that's linked to your Hall. Buildings get pricier as you build more of a kind.</p>${x.step(1, "What to build?")}<div class="bopts">${TYPES.map(t => { const n = x.F.built[t], ok = n < 5 && x.F.coins >= BCOST[n]; return `<button class="btn sm ghost" data-bt="${t}" ${ok ? "" : "disabled"}><span>${BN[t]} <small>${n < 5 ? `${BCOST[n]} coin${BCOST[n] === 1 ? "" : "s"} · ${BPTS[n] ? `+${BPTS[n]} point${BPTS[n] === 1 ? "" : "s"}` : "no points"}` : "none left"}</small></span><small>${what[t]}</small></button>` }).join("")}</div><p class="note">You have <b>${x.F.coins}</b> coin${x.F.coins === 1 ? "" : "s"}.</p><button class="btn sm ghost" data-x="cancel">Cancel</button></div>`;
      }
    },
    click(d, x) {
      if (d.bt) { x.sel.t = d.bt; x.render(); return true }
      if (d.x === "grecruit") { x.act({ k: "recruit" }); return true }
      if (d.x === "overtime") { x.act({ k: "overtime" }); return true }
    },
    tips: { build: "Pick a highlighted clearing (ruled by you, linked to the Hall)." },
    litNote: { lit: "Guild porters deal +1 hit in battles here", dark: "the Guild gets no light bonus here" },
    panel(x) {
      const g = x.F;
      return `<table><tr><th>Building</th><th>Built</th><th>Next costs</th><th>Scores</th></tr>${TYPES.map(t => { const n = g.built[t]; return `<tr><td>${BN[t]}</td><td>${n}/5</td><td>${n < 5 ? BCOST[n] + (BCOST[n] === 1 ? " coin" : " coins") : "–"}</td><td>${n < 5 ? "+" + BPTS[n] : "–"}</td></tr>` }).join("")}</table>
        <p class="note">Stalls earn coins (if linked to the Hall) · workshops craft cards · lantern posts light streets (+1 hit for porters in battles there) and hire porters.</p>`;
    },
    words(l, x) {
      switch (l[0]) {
        case "income": return `The Guild collects ${l[1]} coin${l[1] === 1 ? "" : "s"}`;
        case "build": return `The Guild built a ${BN[l[1]].toLowerCase()} in ${x.C(l[2])}`;
        case "recruit": if (l[1] === "guild") return `The Guild hired ${l[2]} porter${l[2] === 1 ? "" : "s"}`; break;
        case "overtime": return "The Guild paid for overtime";
      }
    },
    sound(l, tone) { if (l[0] === "build") tone(660, .12) }
  };

  /* ---------- the board ---------- */
  def.art = {
    col: 0xe2a33a, css: "#e2a33a", chip: "sq",
    warrior: {
      kind: "porter", name: "Lantern porter", plural: "Guild porters",
      /* gold coat, straw hat, a sash in the player's colour, a lit lantern on a pole */
      make(tr, A) {
        const { T, M, own, glow, place } = A, g = new T.Group(), m = own(0xe2a33a, .3);
        g.add(place(new T.Mesh(new T.CylinderGeometry(.075, .105, .24, 6), m), [0, .13, 0]));
        g.add(place(new T.Mesh(new T.BoxGeometry(.2, .045, .2), own(tr, .35)), [0, .2, 0], [0, 0, .35]));
        g.add(place(new T.Mesh(new T.BoxGeometry(.1, .1, .1), M(0xe8b48c)), [0, .3, 0]));
        g.add(place(new T.Mesh(new T.BoxGeometry(.012, .02, .06), glow(0x1d140c)), [.051, .31, 0]));
        g.add(place(new T.Mesh(new T.ConeGeometry(.095, .06, 8), M(0x6a4526)), [0, .38, 0]));
        g.add(place(new T.Mesh(new T.BoxGeometry(.016, .34, .016), M(0x5a371c)), [.1, .22, .04]));
        g.add(place(new T.Mesh(new T.BoxGeometry(.06, .07, .06), glow(0xffcf6a)), [.1, .4, .04]));
        g.scale.setScalar(1.55); return g;
      }
    },
    buildings: {
      hall(col, tr, A) {
        const { T, M, own, glow, place } = A, g = new T.Group(), m = own(col, .3);
        g.add(place(new T.Mesh(new T.BoxGeometry(.5, .32, .44), m), [0, .16, 0]));
        g.add(place(new T.Mesh(new T.ConeGeometry(.42, .2, 4), M(0x7a1e1e)), [0, .42, 0], [0, Math.PI / 4, 0]));
        g.add(place(new T.Mesh(new T.ConeGeometry(.24, .16, 4), M(0x7a1e1e)), [0, .58, 0], [0, Math.PI / 4, 0]));
        for (const s of [-1, 1]) g.add(place(new T.Mesh(new T.BoxGeometry(.07, .09, .07), glow(0xffb84a)), [s * .2, .3, .25]));
        return g;
      },
      stall(col, tr, A) {
        const { T, M, own, glow, place } = A, g = new T.Group(), m = own(col, .3), wood = M(0x5a371c);
        g.add(place(new T.Mesh(new T.BoxGeometry(.36, .14, .22), wood), [0, .07, 0]));
        for (const sx of [-.16, .16]) g.add(place(new T.Mesh(new T.BoxGeometry(.03, .3, .03), wood), [sx, .22, .1]));
        for (let k = 0; k < 4; k++) g.add(place(new T.Mesh(new T.BoxGeometry(.1, .025, .3), k % 2 ? M(0xf6ecd0) : m), [-.15 + k * .1, .38, .02], [.35, 0, 0]));
        g.add(place(new T.Mesh(new T.BoxGeometry(.07, .05, .07), glow(0xffcf6a)), [.12, .17, .05]));
        return g;
      },
      workshop(col, tr, A) {
        const { T, M, own, glow, place } = A, g = new T.Group();
        g.add(place(new T.Mesh(new T.BoxGeometry(.34, .26, .3), own(col, .3)), [0, .13, 0]));
        g.add(place(new T.Mesh(new T.BoxGeometry(.38, .04, .34), M(0x3b2414)), [0, .28, 0]));
        g.add(place(new T.Mesh(new T.BoxGeometry(.07, .18, .07), M(0x6b6b6b)), [.1, .38, -.06]));
        g.add(place(new T.Mesh(new T.BoxGeometry(.08, .1, .02), glow(0xff8a3a)), [-.06, .1, .16]));
        return g;
      },
      post(col, tr, A) {
        const { T, M, own, glow, place } = A, g = new T.Group();
        g.add(place(new T.Mesh(new T.BoxGeometry(.04, .6, .04), M(0x2a2630)), [0, .3, 0]));
        g.add(place(new T.Mesh(new T.BoxGeometry(.18, .03, .03), M(0x2a2630)), [.07, .58, 0]));
        const lamp = place(new T.Mesh(new T.BoxGeometry(.1, .13, .1), glow(0xffd27a)), [.14, .5, 0]); g.add(lamp);
        g.add(place(new T.Mesh(new T.BoxGeometry(.13, .02, .13), own(tr, .4)), [.14, .58, 0]));
        g.userData.flicker = lamp; g.userData.noPennant = true;
        return g;
      }
    },
    info: {
      porter: d => `A Guild warrior (${d.n} here). Porters fight in battles and count toward ruling a clearing: whoever has more pieces (warriors + buildings) rules it. The Guild hires more at the Hall and its lantern posts.`,
      hall: () => "The Guild's home: it can't be destroyed. Market stalls linked to it through Guild-ruled clearings pay coins every turn. It lights its streets and hires a porter.",
      stall: () => "Pays the Guild 1 coin every turn while it's linked to the Hall. Building one scores points. If it's wrecked, the attacker scores 1.",
      workshop: d => `Lets the Guild craft cards: it gives one ${d.suit} pip each turn. If it's wrecked, the attacker scores 1.`,
      post: () => "Lights this clearing and the ones next to it: Guild porters deal +1 hit in battles in lit clearings, attacking or defending. Hires a porter."
    },
    overview(i, c, v) {
      const F = v.fs.guild;
      return [[`<i class="ic"><i class="fa-solid fa-link" aria-hidden="true"></i></i>`, F.linked.includes(i) ? "Linked to the Guild Hall: the Guild can build here if it rules it, and stalls here pay coins." : "Not linked to the Guild Hall: the Guild can't build here, and stalls here don't pay."]];
    },
    legend: [
      [`<i class="ic"><i class="fa-solid fa-person" aria-hidden="true"></i></i>`, "<b>Porter</b>: warrior."],
      [`<i class="ic"><i class="fa-solid fa-landmark" aria-hidden="true"></i></i>`, "<b>Guild Hall</b>: home, can't be destroyed, lights and hires."],
      [`<i class="ic"><i class="fa-solid fa-store" aria-hidden="true"></i></i>`, "<b>Market stall</b>: +1 coin a turn when linked to the Hall."],
      [`<i class="ic"><i class="fa-solid fa-hammer" aria-hidden="true"></i></i>`, "<b>Workshop</b>: crafts cards of its suit."],
      [`<i class="ic" style="color:#ffd27a"><i class="fa-solid fa-lightbulb" aria-hidden="true"></i></i>`, "<b>Lantern post</b>: lights its clearing and neighbours, hires."]
    ],
    miniLight: 0xffc85a
  };
  def.card = {
    setup: "The Guild sets up last: its Hall goes in a free corner, with 2 porters, and 1 porter in every clearing up to 2 alleys away (3 with three or more factions) that isn't another faction's home.",
    howto: [["Your turn", ["Collect income: 1 coin, plus 1 for every market stall linked to the Guild Hall (linked: joined to the Hall through clearings you rule).", "3 actions.", "<b>March:</b> one action gives two moves.", "<b>Overtime:</b> once a turn, pay 2 coins for 1 extra action.", "At the end of your turn, draw 1 card."]], ["Actions", ["<b>Build</b> a market stall, workshop or lantern post in a clearing you rule that's linked to the Hall and has a free slot. Up to 5 of each.", "Each type gets pricier and scores more: the 1st to 5th cost 1, 2, 2, 3, 4 coins and score 0, 1, 2, 2, 3 points.", "<b>Hire porters</b> (once a turn): 1 porter at the Hall and at every lantern post.", "<b>Move</b>, <b>battle</b> and <b>craft</b> like everyone else."]], ["Your pieces", ["<b>Guild Hall:</b> your home. It can't be wrecked.", "<b>Market stalls:</b> +1 coin a turn while linked to the Hall.", "<b>Workshops:</b> one crafting pip of their suit each turn.", "<b>Lantern posts:</b> light their clearing and its neighbours (so does the Hall), and hire porters."]], ["Light (yours alone)", ["Your porters deal <b>+1 hit</b> in battles in lit clearings, attacking or defending.", "Light doesn't affect any other faction."]], ["Watch out", ["Wrecked stalls, workshops and posts score 1 for the attacker.", "Lose the Hall's clearing and nothing is linked: no stall income, no building."]], ["With 3 or more factions", ["You start with <b>6 coins</b> instead of 2.", "Your base income is <b>2 coins</b> instead of 1."]]],
    tag: "Easier to learn", line: "Builds, earns coins, lights the streets.",
    pts: ["3 actions a turn, and 2 coins buy one more", "Market stalls linked to the Guild Hall pay coins every turn", "Lantern posts light the streets: porters fight better in the light"],
    pix: ["................", "......####......", ".....######.....", "...##########...", "......cccc....LL", "......c#cc....LL", "......cccc....|.", ".....gggggg...|.", "....gssggggg..|.", "....ggssgggg..|.", "....gggssggg..|.", "....gggggsgg..|.", ".....gggggg...|.", ".....gg..gg.....", ".....kk..kk.....", "................"],
    pal: { "#": "#b08a4a", c: "#e8b48c", L: "#ffcf6a", "|": "#5a371c", g: "#e2a33a", k: "#2a180c" }
  };
  NM.register(def);
})(typeof window !== "undefined" ? window : globalThis);
