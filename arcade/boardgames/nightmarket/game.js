/* Night Market at the table: the host engine (runs the rules, sends each player only what they may see)
   and the player screen. Practice mode: one person plays every side on one screen. */
(function () {
  "use strict";
  const R = NMRules, $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const setHTML = (el, h) => { if (el._h !== h) { el.innerHTML = h; el._h = h } };
  const SUITN = { L: "Lantern", C: "Coin", M: "Moon", N: "Neon (any)" }, SUITC = { L: "#d8452f", C: "#d9a521", M: "#4f7fd0", N: "#b8206a" };
  const FAC = { guild: "Lantern Guild", cats: "Alley Cats", myco: "Mycelium" };
  const BN = { stall: "Market stall", workshop: "Workshop", post: "Lantern post", hall: "Guild Hall", hideout: "Hideout", mushroom: "Mushroom" };
  const WK = { guild: "g", cats: "c", myco: "m" };
  const FA = n => `<i class="fa-solid fa-${n}" aria-hidden="true"></i>`;

  /* ---------- host ---------- */
  function Host(players, opts, deliver) {
    const s = R.newGame(players, opts);
    let sent = 0;
    const actor = () => s.phase === "ambush" ? s.seatOf[s.battle.def] : s.seatOf[s.turn];
    function publish() {
      const fresh = s.log.slice(sent); sent = s.log.length;
      for (let i = 0; i < s.players.length; i++) deliver(i, R.view(s, i), fresh.map(l => R.viewLog(l, i, s)), actor());
    }
    return { state: s, actor, apply(seat, a) { const e = R.apply(s, seat, a); if (!e) publish(); return e }, publish };
  }

  /* ---------- sounds ---------- */
  let AC = null;
  const unlock = () => { if (!AC) try { AC = new (window.AudioContext || window.webkitAudioContext)() } catch (_) {} if (AC && AC.state === "suspended") AC.resume() };
  addEventListener("pointerdown", unlock);
  function tone(f, d, type, vol) { if (!AC) return; const t = AC.currentTime, o = AC.createOscillator(), g = AC.createGain(); o.type = type || "triangle"; o.frequency.value = f; g.gain.setValueAtTime(vol || .07, t); g.gain.exponentialRampToValueAtTime(.001, t + d); o.connect(g).connect(AC.destination); o.start(t); o.stop(t + d) }

  /* ---------- player screen ---------- */
  /* o: {seat, host, hotseat, send(action), colors:{guild,cats}, onLeave(), onBack()} */
  function Client(o) {
    let v = null, mode = null, sel = {}, err = "", log = [], picks = [];
    const me = () => v.fac, mine = () => v[v.fac];
    const act = a => { err = ""; mode = null; sel = {}; picks = []; o.send(a) };
    const pname = f => esc(v.players[v.seatOf[f]].name);
    const myTurn = () => v.turn === v.fac && v.phase === "main";
    const has = (f, i) => v.cl[i][WK[f]] || 0;
    const facs = () => v.facs || ["guild", "cats"];
    const piecesOf = (f, i) => has(f, i) + v.cl[i].b.filter(b => R.OWN[b.t] === f).length;
    const foesAt = (f, i) => facs().filter(x => x !== f && piecesOf(x, i));
    const warFoesAt = (f, i) => facs().filter(x => x !== f && has(x, i));
    const enemyPieces = (f, i) => foesAt(f, i).length;
    const roots = () => v.cl.map((c, i) => c.sp || c.b.some(b => b.t === "mushroom") ? i : -1).filter(i => i >= 0);
    const fx = e => mine().fx.includes(e);
    const canLeaveOrEnter = (a, b) => fx("ropes") || v.rule[a] === me() || v.rule[b] === me();
    const fits = (card, suit) => card.s === suit || card.s === "N";
    function myPips() {
      const out = [];
      const T = { guild: "workshop", cats: "hideout", myco: "mushroom" }[me()];
      v.cl.forEach((c, i) => c.b.forEach((b, k) => { if (b.t === T && !v.used.includes(i + ":" + k)) out.push({ s: R.CL[i].s, key: i + ":" + k }) }));
      return out;
    }
    const canCraft = card => card.t !== "ambush" && !(card.t === "effect" && fx(card.e)) && !!R.assign(card.cost, myPips());

    /* which clearings light up for the current step */
    function targets() {
      const T = new Set(), f = me(), all = R.CL.map((_, i) => i);
      if (!v || !myTurn()) return T;
      if (mode === "move") {
        if (sel.from == null) all.forEach(i => { if (has(f, i) && R.ADJ[i].some(j => canLeaveOrEnter(i, j))) T.add(i) });
        else R.ADJ[sel.from].forEach(j => { if (canLeaveOrEnter(sel.from, j)) T.add(j) });
      } else if (mode === "battle") all.forEach(i => { if (has(f, i) && enemyPieces(f, i)) T.add(i) });
      else if (mode === "build") all.forEach(i => { if (v.rule[i] === "guild" && v.linked.includes(i) && v.cl[i].b.length < R.CL[i].slots) T.add(i) });
      else if (mode === "raid") all.forEach(i => { if (v.cl[i].cb && v.cl[i].g && v.lit[i]) T.add(i) });
      else if (mode === "spread") all.forEach(i => { const c = v.cl[i]; if (!c.cb && !v.lit[i] && (c.c || c.b.some(b => b.t === "hideout") || R.ADJ[i].some(j => v.cl[j].cb || v.cl[j].b.some(b => b.t === "hideout"))) && v.hand.some(x => fits(x, R.CL[i].s))) T.add(i) });
      else if (mode === "hideout") all.forEach(i => { const c = v.cl[i]; if (c.cb && c.cb.real && !v.lit[i] && c.b.length < R.CL[i].slots && v.hand.filter(x => fits(x, R.CL[i].s)).length >= 2 && !v.cl.some((x, j) => x.b.some(b => b.t === "hideout") && R.CL[j].s === R.CL[i].s)) T.add(i) });
      else if (mode === "heist") all.forEach(i => { const c = v.cl[i]; if (c.c && c.cb && c.b.some(b => ["stall", "workshop", "post"].includes(b.t))) T.add(i) });
      else if (mode === "crecruit") all.forEach(i => { if (v.cl[i].b.some(b => b.t === "hideout")) T.add(i) });
      else if (mode === "stamp") all.forEach(i => { if (has(f, i) && v.cl[i].sp) T.add(i) });
      else if (mode === "spore") { const r = roots(); all.forEach(i => { if (v.cl[i].sp < R.SPORECAP && (r.includes(i) || R.ADJ[i].some(j => r.includes(j)))) T.add(i) }) }
      else if (mode === "jump") { const d = R.dist(roots()); all.forEach(i => { if (v.cl[i].sp < R.SPORECAP && d[i] <= 2 && v.hand.some(x => fits(x, R.CL[i].s))) T.add(i) }) }
      else if (mode === "bloom") all.forEach(i => { if (v.cl[i].sp >= R.BLOOM && !v.lit[i] && v.cl[i].b.length < R.CL[i].slots) T.add(i) });
      else if (mode === "infect") all.forEach(i => { if (v.cl[i].b.some(b => b.t === "mushroom") && warFoesAt(f, i).length && !v.used.includes("inf:" + i)) T.add(i) });
      return T;
    }
    NMBoard.onPick(i => {
      if (!v || !myTurn()) return;
      unlock();
      if (mode === "move") { if (sel.from == null) { sel.from = i; sel.n = has(me(), i) } else { sel.to = i } }
      else if (mode === "battle") { const fo = foesAt(me(), i); if (fo.length > 1) sel.c = i; else act({ k: "battle", c: i, vs: fo[0] }) }
      else if (mode === "infect") { const fo = warFoesAt(me(), i); if (fo.length > 1) sel.c = i; else act({ k: "infect", c: i, vs: fo[0] }) }
      else if (mode === "spore") act({ k: "spore", c: i });
      else if (mode === "bloom") act({ k: "bloom", c: i });
      else if (mode === "stamp") act({ k: "stamp", c: i });
      else if (mode === "raid") act({ k: "raid", c: i });
      else if (mode === "crecruit") act({ k: "recruit", c: i });
      else if (mode === "build") act({ k: "build", c: i, t: sel.t });
      else sel.c = i;
      render();
    });

    function words(l) {
      const C = i => `${SUITN[R.CL[i].s]} clearing ${i + 1}`;
      switch (l[0]) {
        case "income": return `The Guild collects ${l[1]} coin${l[1] === 1 ? "" : "s"}`;
        case "move": return `${FAC[l[1]]} moved ${l[2]} from ${C(l[3])} to ${C(l[4])}`;
        case "battle": return `${FAC[l[1]]} attacked ${l[3] ? `the ${FAC[l[3]]} ` : ""}in ${C(l[2])}`;
        case "spore": return `Spores grew in ${C(l[1])}`;
        case "jump": return `Spores drifted into ${C(l[1])}`;
        case "bloom": return `A mushroom bloomed in ${C(l[1])}`;
        case "infect": return `The Mycelium took over a ${l[2] === "guild" ? "porter" : "cat"} in ${C(l[1])}`;
        case "stamp": return `${FAC[l[1]]} stamped out ${l[3]} spore${l[3] === 1 ? "" : "s"} in ${C(l[2])}`;
        case "dice": return `Dice ${l[3]} and ${l[4]}: ${FAC[l[1]]} dealt ${l[5]} hit${l[5] === 1 ? "" : "s"}, took ${l[6]}`;
        case "ambush": return `${FAC[l[1]]} sprang an ambush in ${C(l[2])}!`;
        case "destroy": return `${FAC[l[1]]} destroyed a ${BN[l[2]].toLowerCase()} in ${C(l[3])}`;
        case "scatter": return `The hideout fell: the Cats lost ${l[1]} card${l[1] === 1 ? "" : "s"}`;
        case "build": return `The Guild built a ${BN[l[1]].toLowerCase()} in ${C(l[2])}`;
        case "recruit": return l[1] === "guild" ? `The Guild hired ${l[2]} porter${l[2] === 1 ? "" : "s"}` : `A cat joined at ${C(l[3])}`;
        case "raid": return l[2] ? `The Guild raided ${C(l[1])} and seized real contraband` : `The Guild raided ${C(l[1])}: it was a decoy! A trap took ${l[3]} porter${l[3] === 1 ? "" : "s"}`;
        case "overtime": return "The Guild paid for overtime";
        case "spread": return `The Cats smuggled a crate into ${C(l[1])}`;
        case "hideout": return `The Cats opened a hideout in ${C(l[1])}`;
        case "heist": return `Heist! The Cats wrecked a ${BN[l[2]].toLowerCase()} in ${C(l[1])}${l[3] ? ` and stole ${l[3]} coin${l[3] === 1 ? "" : "s"}` : ""}`;
        case "craft": return `${FAC[l[1]]} crafted ${esc(l[2])}`;
        case "pts": return `${FAC[l[1]]} +${l[2]} (${esc(l[3])})`;
        case "end": return `${FAC[l[1]]} ended their turn`;
        case "win": return `${FAC[l[1]]} win!`;
      }
      return "";
    }

    function receive(view, lines) {
      for (const p of view.players) { p.color = /^#[0-9a-f]{6}$/i.test(p.color) ? p.color : "#888888"; p.name = String(p.name).slice(0, 14) }
      if (v && (v.fac !== view.fac)) { mode = null; sel = {}; picks = [] }   /* practice mode switched sides */
      v = view;
      for (const l of lines || []) {
        if (l[0] === "dice") { NMBoard.roll(l[3], l[4]); for (let k = 0; k < 4; k++) setTimeout(() => tone(200 + Math.random() * 300, .05, "square", .04), k * 70) }
        else if (l[0] === "build" || l[0] === "hideout" || l[0] === "bloom") tone(660, .12);
        else if (l[0] === "infect") tone(180, .25, "sawtooth", .05);
        else if (l[0] === "raid") tone(l[2] ? 880 : 140, .2, l[2] ? "triangle" : "square");
        else if (l[0] === "win") [523, 659, 784, 1046].forEach((f, k) => setTimeout(() => tone(f, .2, "square", .06), k * 130));
        const w = words(l); if (w) log.push(w);
      }
      if (log.length > 150) log = log.slice(-150);
      if (!myTurn()) { mode = null; sel = {} }
      render();
    }
    function error(m) { err = m; render() }

    /* ---------- the panel ---------- */
    function cardHTML(c, extra) {
      const cost = c.cost ? c.cost.map(x => `<i style="background:${SUITC[x]}" title="${SUITN[x]}"></i>`).join("") : "";
      const what = c.t === "item" ? `${c.p} point${c.p > 1 ? "s" : ""}` : c.t === "ambush" ? "Ambush: 2 hits when attacked here" : esc(R.EFFECTS[c.e].d);
      return `<div class="nmcard" style="--s:${SUITC[c.s]}"><b>${esc(c.n)}</b><small>${SUITN[c.s]}${c.t === "effect" ? " · lasting" : ""}</small><span class="cst">${cost}</span><small>${what}</small>${extra || ""}</div>`;
    }
    function render() {
      if (!v) return;
      const f = me(), F = mine(), turnF = v.turn, cols = {};
      for (const x of facs()) cols[x] = v.players[v.seatOf[x]].color;
      NMBoard.show(v, Object.fromEntries(facs().map(x => [x, parseInt(cols[x].slice(1), 16)])));
      const lm = $("nmLegMyco"); if (lm) lm.hidden = !facs().includes("myco");
      NMBoard.update(v, targets(), f);
      /* status */
      let st;
      if (v.phase === "over") st = `${FAC[v.winner]} win! ${v.winner === f ? "Well played." : ""}`;
      else if (v.phase === "ambush") st = v.battle.def === f ? `Ambush? ${FAC[v.battle.att]} attack you in ${SUITN[R.CL[v.battle.c].s]} clearing ${v.battle.c + 1}` : "Waiting: will they spring an ambush?";
      else if (v.phase === "discard") st = turnF === f ? `Too many cards: keep ${R.HAND}` : `${pname(turnF)} is discarding…`;
      else st = turnF === f ? `Your turn (${FAC[f]})${o.hotseat ? "" : ""}: ${v.acts} action${v.acts === 1 ? "" : "s"} left${f === "guild" && v.guild.march ? " + 1 free move" : ""}` : `${pname(turnF)}'s turn (${FAC[turnF]})`;
      setHTML($("nmStatus"), `${st}${err ? `<small class="bad">${esc(err)}</small>` : ""}${o.hotseat && v.phase !== "over" ? `<small>Practice: you play ${facs().length === 2 ? "both" : "all three"} sides. Now playing the ${FAC[f]}.</small>` : ""}`);
      /* score */
      setHTML($("nmScore"), facs().map(x => `<div class="nms${turnF === x && v.phase !== "over" ? " turn" : ""}"><span class="who"><span class="dot" style="background:${cols[x]}"></span><b>${FAC[x]}</b> <small>${pname(x)} · ${v.handCount[x]} cards</small></span><span class="bar"><i style="width:${Math.min(100, v.score[x] / R.WIN * 100)}%;background:${(NMBoard.FCSS || cols)[x]}"></i></span><b class="pt">${v.score[x]} / ${R.WIN}</b></div>`).join(""));
      /* faction board */
      let fb = "";
      if (f === "guild") {
        const g = v.guild;
        fb = `<div class="nmf" style="border-left:10px solid #e2a33a"><h3>Lantern Guild</h3><p><b>${g.coins}</b> coins · income ${v.income}/turn · ${g.supply} porters in reserve</p>
          <table><tr><th>Building</th><th>Built</th><th>Next costs</th><th>Scores</th></tr>${["stall", "workshop", "post"].map(t => { const n = g.built[t]; return `<tr><td>${BN[t]}</td><td>${n}/5</td><td>${n < 5 ? R.BCOST[n] + (R.BCOST[n] === 1 ? " coin" : " coins") : "–"}</td><td>${n < 5 ? "+" + R.BPTS[n] : "–"}</td></tr>` }).join("")}</table>
          <p class="note">Stalls earn coins (if linked to the Hall) · workshops craft cards · lantern posts light streets and hire porters.</p>${g.fx.length ? `<p>Lasting: ${g.fx.map(e => esc(R.EFFECTS[e].n)).join(", ")}</p>` : ""}</div>`;
      } else if (f === "myco") {
        const m = v.myco;
        fb = `<div class="nmf" style="border-left:10px solid #3fd6a6"><h3>Mycelium</h3><p>Growth left: <b>${v.turn === "myco" ? m.grow : 1 + m.mushrooms}</b> spore${(v.turn === "myco" ? m.grow : 1 + m.mushrooms) === 1 ? "" : "s"} · mushrooms ${m.mushrooms}/${R.MPTS.length} · ${m.spores} spores and ${m.supply} thralls in reserve</p>
          <p>Next mushroom scores <b>+${R.MPTS[Math.min(m.mushrooms, R.MPTS.length - 1)]}</b> · quiet clearings now: <b>${v.quiet}</b> (scores +${Math.floor(v.quiet / R.QUIET)} at the end of your turn)</p>
          <p class="note">Growth places free spores next to your spores or mushrooms. ${R.BLOOM} spores in a dark clearing can bloom a mushroom. Mushrooms infect enemy warriors into thralls. A quiet clearing has spores, no enemy warriors and no light: every ${R.QUIET} of them score 1.</p>${m.fx.length ? `<p>Lasting: ${m.fx.map(e => esc(R.EFFECTS[e].n)).join(", ")}</p>` : ""}</div>`;
      } else {
        const c = v.cats;
        fb = `<div class="nmf" style="border-left:10px solid #7a5cc8"><h3>Alley Cats</h3><p>${c.supply} cats in reserve · hideouts ${c.hideouts}/3 · crates left: ${c.real != null ? `${c.real} real, ${c.decoy} decoy` : c.left}</p>
          <p>Next real crate scores <b>+${R.CPTS[c.placed] || 4}</b> · each hideout after the first fences +1 at the start of your turn</p>
          <p class="note">Smuggle crates into dark clearings · heists wreck Guild buildings · decoys trap Guild raids.</p>${c.fx.length ? `<p>Lasting: ${c.fx.map(e => esc(R.EFFECTS[e].n)).join(", ")}</p>` : ""}</div>`;
      }
      setHTML($("nmFac"), fb);
      /* hand */
      const can = myTurn();
      setHTML($("nmHand"), v.hand.length ? v.hand.map(c => cardHTML(c, can && c.t !== "ambush" ? `<button class="btn sm" data-craft="${c.id}" ${canCraft(c) ? "" : "disabled"} title="Uses free ${{ guild: "workshops", cats: "hideouts", myco: "mushrooms" }[f]} of these suits">Craft</button>` : "")).join("") : `<p class="note">No cards.</p>`);
      /* actions */
      const A = [];
      if (v.phase === "over") { if (o.host) A.push(`<button class="btn" data-x="back">Back to the lobby</button>`); A.push(`<button class="btn ghost" data-x="leave">${o.host ? "Close the table" : "Leave the table"}</button>`) }
      else {
        const b = (m, label, ok, title) => A.push(`<button class="btn sm${mode === m ? "" : " ghost"}" data-mode="${m}" aria-pressed="${mode === m}" ${can && ok ? "" : "disabled"} title="${title || ""}">${label}</button>`);
        const acts = v.acts > 0 || (f === "guild" && v.guild.march > 0);
        b("move", f === "guild" ? "March" : "Move", acts && (f !== "myco" || v.cl.some(c => c.m)), f === "guild" ? "An action gives two moves" : "");
        b("battle", "Battle", v.acts > 0);
        if (f !== "myco" && facs().includes("myco")) b("stamp", `${FA("shoe-prints")} Stamp`, v.acts > 0, "Trample spores where you have warriors (1 spore; Firecrackers burn them all)");
        if (f === "guild") {
          b("build", "Build", v.acts > 0);
          A.push(`<button class="btn sm ghost" data-x="grecruit" ${can && v.acts > 0 && !v.guild.recruited ? "" : "disabled"} title="One porter at every lantern post and the Hall, once per turn">Hire porters</button>`);
          b("raid", "Raid", v.acts > 0, "Search a lit clearing's crate: real scores, a decoy springs a trap");
          A.push(`<button class="btn sm ghost" data-x="overtime" ${can && !v.guild.overtime && v.guild.coins >= 2 ? "" : "disabled"} title="Pay 2 coins for one more action, once per turn">Overtime (2 coins)</button>`);
        } else if (f === "myco") {
          b("spore", `${FA("virus")} Grow (${v.myco.grow})`, v.myco.grow > 0, "Free: a spore next to your spores or mushrooms");
          b("jump", "Drift", true, "Free: pay a card of the clearing's suit to drift a spore up to two alleys away");
          b("bloom", `${FA("seedling")} Bloom`, v.acts > 0, `Action: ${R.BLOOM} spores in a dark clearing become a mushroom`);
          b("infect", `${FA("head-side-virus")} Infect`, v.acts > 0, "Action: at a mushroom, turn an enemy warrior into a thrall");
        } else {
          b("spread", "Smuggle", true, "Pay a card of the clearing's suit (free action)");
          b("hideout", "Hideout", true, "Two cards of the clearing's suit (free action)");
          b("heist", "Heist", v.acts > 0, "Cats + a crate in a clearing with a Guild building");
          b("crecruit", "Recruit", v.acts > 0, "A cat at one of your hideouts");
        }
        A.push(`<button class="btn sm red" data-x="end" ${can ? "" : "disabled"}>End turn</button>`);
      }
      setHTML($("nmActs"), A.join(""));
      setHTML($("nmPrompt"), prompt());
      setHTML($("nmLog"), log.slice(-50).reverse().map(l => `<li>${l}</li>`).join(""));
      const hint = $("hint3d"); if (hint) hint.textContent = mode && myTurn() ? (mode === "move" && sel.from != null ? "now pick where to go" : "pick a highlighted clearing") : "";
    }
    function prompt() {
      const f = me();
      if (v.phase === "ambush" && v.battle.def === f) {
        const amb = v.hand.filter(c => c.t === "ambush" && fits(c, R.CL[v.battle.c].s));
        return `<div class="pick"><h3>Spring an ambush? It deals 2 hits before the dice.</h3>${amb.map(c => `<button class="btn sm red" data-amb="${c.id}">Play ${SUITN[c.s]} ambush</button>`).join(" ")} <button class="btn sm ghost" data-x="noamb">Let it go</button></div>`;
      }
      if (v.phase === "discard" && v.turn === f) {
        const need = v.hand.length - R.HAND;
        return `<div class="pick"><h3>Discard ${need} (${picks.length} picked)</h3><div class="row">${v.hand.map(c => `<button class="btn sm${picks.includes(c.id) ? "" : " ghost"}" data-pk="${c.id}">${esc(c.n)} <small>${SUITN[c.s]}</small></button>`).join("")}</div><button class="btn sm" data-x="discard" ${picks.length === need ? "" : "disabled"}>Discard</button></div>`;
      }
      if (!myTurn() || !mode) return "";
      if (mode === "move" && sel.from != null && sel.to != null) {
        const max = has(f, sel.from);
        return `<div class="pick"><h3>Move from clearing ${sel.from + 1} to ${sel.to + 1}</h3><span class="step"><button data-n="-1">−</button><b>${sel.n}</b><button data-n="1" ${sel.n >= max ? "disabled" : ""}>+</button></span> of ${max} <button class="btn sm" data-x="domove">Move</button> <button class="btn sm ghost" data-x="cancel">Cancel</button></div>`;
      }
      if (mode === "build" && !sel.t) return `<div class="pick"><h3>Build what?</h3>${["stall", "workshop", "post"].map(t => { const n = v.guild.built[t]; return `<button class="btn sm ghost" data-bt="${t}" ${n < 5 && v.guild.coins >= R.BCOST[n] ? "" : "disabled"}>${BN[t]} (${n < 5 ? R.BCOST[n] + (R.BCOST[n] === 1 ? " coin" : " coins") : "none left"})</button>` }).join(" ")}</div>`;
      if (mode === "spread" && sel.c != null) {
        const ok = v.hand.filter(c => fits(c, R.CL[sel.c].s));
        return `<div class="pick"><h3>Smuggle into clearing ${sel.c + 1}: pay with a ${SUITN[R.CL[sel.c].s]} card</h3><div class="row">${ok.map(c => `<button class="btn sm${sel.card === c.id ? "" : " ghost"}" data-sc="${c.id}">${esc(c.n)}</button>`).join("")}</div>
          <div class="row"><button class="btn sm" data-real="1" ${sel.card != null && v.cats.real ? "" : "disabled"}>Real crate (+${R.CPTS[v.cats.placed] || 4})</button><button class="btn sm ghost" data-real="0" ${sel.card != null && v.cats.decoy ? "" : "disabled"}>Decoy (a trap for raids)</button> <button class="btn sm ghost" data-x="cancel">Cancel</button></div></div>`;
      }
      if (mode === "hideout" && sel.c != null) {
        const ok = v.hand.filter(c => fits(c, R.CL[sel.c].s));
        return `<div class="pick"><h3>Hideout in clearing ${sel.c + 1}: pick two ${SUITN[R.CL[sel.c].s]} cards (${picks.length}/2)</h3><div class="row">${ok.map(c => `<button class="btn sm${picks.includes(c.id) ? "" : " ghost"}" data-pk="${c.id}">${esc(c.n)}</button>`).join("")}</div><button class="btn sm" data-x="dohide" ${picks.length === 2 ? "" : "disabled"}>Open the hideout</button> <button class="btn sm ghost" data-x="cancel">Cancel</button></div>`;
      }
      if (mode === "heist" && sel.c != null) {
        const ts = [...new Set(v.cl[sel.c].b.map(b => b.t).filter(t => ["stall", "workshop", "post"].includes(t)))];
        return `<div class="pick"><h3>Heist in clearing ${sel.c + 1}: wreck what?</h3>${ts.map(t => `<button class="btn sm red" data-ht="${t}">${BN[t]}</button>`).join(" ")} <button class="btn sm ghost" data-x="cancel">Cancel</button></div>`;
      }
      if ((mode === "battle" || mode === "infect") && sel.c != null) {
        const fo = mode === "battle" ? foesAt(f, sel.c) : warFoesAt(f, sel.c);
        return `<div class="pick"><h3>${mode === "battle" ? "Attack" : "Infect"} who in clearing ${sel.c + 1}?</h3>${fo.map(x => `<button class="btn sm red" data-vs="${x}">${FAC[x]}</button>`).join(" ")} <button class="btn sm ghost" data-x="cancel">Cancel</button></div>`;
      }
      if (mode === "jump" && sel.c != null) {
        const ok = v.hand.filter(c => fits(c, R.CL[sel.c].s));
        return `<div class="pick"><h3>Drift a spore into clearing ${sel.c + 1}: pay with a ${SUITN[R.CL[sel.c].s]} card</h3><div class="row">${ok.map(c => `<button class="btn sm ghost" data-jc="${c.id}">${esc(c.n)}</button>`).join("")}</div><button class="btn sm ghost" data-x="cancel">Cancel</button></div>`;
      }
      const tips = { stamp: "Pick a clearing with spores and your warriors.", spore: "Pick a highlighted clearing next to your spores or mushrooms.", jump: "Pick a clearing up to two alleys from your spores.", bloom: `Pick a dark clearing with ${R.BLOOM}+ spores and a free slot.`, infect: "Pick a mushroom with enemy warriors.", move: "Pick a highlighted clearing to move from.", battle: "Pick a clearing to attack in.", build: "Pick a highlighted clearing (ruled by you, linked to the Hall).", raid: "Pick a lit clearing with a crate and your porters.", spread: "Pick a dark clearing next to your crates, hideouts or cats.", hideout: "Pick a dark clearing with a real crate.", heist: "Pick a clearing with your cats, a crate and a Guild building.", crecruit: "Pick one of your hideouts." };
      return `<p class="note">${tips[mode] || ""} <button class="btn sm ghost" data-x="cancel">Cancel</button></p>`;
    }

    $("pNM").onclick = e => {
      const b = e.target.closest("button"); if (!b || b.disabled || !v) return;
      unlock(); const d = b.dataset;
      if (d.mode) { mode = mode === d.mode ? null : d.mode; sel = {}; picks = []; render(); return }
      if (d.craft) { act({ k: "craft", card: +d.craft }); return }
      if (d.amb) { act({ k: "ambush", card: +d.amb }); return }
      if (d.pk) { const id = +d.pk; picks = picks.includes(id) ? picks.filter(x => x !== id) : picks.concat(id); if (mode === "hideout" && picks.length > 2) picks.shift(); render(); return }
      if (d.n) { sel.n = Math.max(1, Math.min(has(me(), sel.from), sel.n + +d.n)); render(); return }
      if (d.bt) { sel.t = d.bt; render(); return }
      if (d.sc) { sel.card = +d.sc; render(); return }
      if (d.real) { act({ k: "spread", c: sel.c, card: sel.card, real: d.real === "1" }); return }
      if (d.ht) { act({ k: "heist", c: sel.c, t: d.ht }); return }
      if (d.vs) { act({ k: mode === "infect" ? "infect" : "battle", c: sel.c, vs: d.vs }); return }
      if (d.jc) { act({ k: "jump", c: sel.c, card: +d.jc }); return }
      switch (d.x) {
        case "end": act({ k: "end" }); break;
        case "grecruit": act({ k: "recruit" }); break;
        case "overtime": act({ k: "overtime" }); break;
        case "noamb": act({ k: "noambush" }); break;
        case "discard": act({ k: "discard", cards: picks }); break;
        case "domove": act({ k: "move", from: sel.from, to: sel.to, n: sel.n }); break;
        case "dohide": act({ k: "hideout", c: sel.c, cards: picks }); break;
        case "cancel": mode = null; sel = {}; picks = []; render(); break;
        case "back": o.onBack(); break;
        case "leave": o.onLeave(); break;
      }
    };
    return { receive, error, view: () => v, act };
  }

  window.NMGame = { Host, Client };
})();
