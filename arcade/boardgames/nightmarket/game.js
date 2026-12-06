/* Night Market at the table: the host engine (runs the rules, sends each player only what they may see)
   and the player screen. The screen handles what every faction shares (moving, battles, stamping,
   crafting, ambushes, discarding); each faction's own buttons, highlights, prompts, panel and log lines
   come from its file (factions/*.js, def.ui). Practice mode: one person plays every side on one screen. */
(function () {
  "use strict";
  const R = NM, $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const setHTML = (el, h) => { if (el && el._h !== h) { el.innerHTML = h; el._h = h } };
  const SUITN = { L: "Lantern", C: "Coin", M: "Moon", N: "Neon (any)" }, SUITC = { L: "#d8452f", C: "#d9a521", M: "#4f7fd0", N: "#b8206a" };
  const FA = n => `<i class="fa-solid fa-${n}" aria-hidden="true"></i>`;
  const FN = f => R.F[f] ? R.F[f].name : f;
  const UI = f => (R.F[f] && R.F[f].ui) || {};
  const ART = f => (R.F[f] && R.F[f].art) || {};
  /* the faction's 16x16 pixel icon, from its lobby card */
  const pix = f => { const card = R.F[f].card || {}, C = Object.assign({ s: ART(f).css }, card.pal || {}); let r = ""; (card.pix || []).forEach((row, y) => [...row].forEach((ch, x) => { if (C[ch]) r += `<rect x="${x}" y="${y}" width="1" height="1" fill="${C[ch]}"/>` })); return `<svg viewBox="0 0 16 16" aria-hidden="true" shape-rendering="crispEdges">${r}</svg>` };

  /* ---------- host ---------- */
  function Host(players, opts, deliver) {
    const s = R.newGame(players, opts);
    let sent = 0;
    const actor = () => s.phase === "ambush" ? s.seatOf[s.battle.def] : s.phase === "ride" ? s.seatOf[s.ride.owner] : s.seatOf[s.turn];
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

  /* ---------- the legend: shared label icons plus every faction in this game ---------- */
  const LEG0 = [
    [`<i class="su" style="background:#d8452f">L3</i>`, `Suit and number. <b style="color:#ff8a70">L</b>antern, <b style="color:#e8c05a">C</b>oin or <b style="color:#8ab0f0">M</b>oon: cards and crafting use the suit.`],
    [`<i class="lt">${FA("sun")}</i>`, "Lit by the Lantern Guild's Hall or a lantern post, here or next door. Only the Guild cares: its porters deal +1 hit in battles there."],
    [`<i class="ic" style="color:#f2c23a">${FA("circle-dot")}</i>`, "A pulsing label: you can pick it now."]
  ];
  const CHIP = { sq: "", dot: " cat", dia: " myc", tri: " tel", hex: " tram" };
  function legend(v) {
    const col = (h, c, items) => `<div><h4 style="color:${c}">${h}</h4><ul>${items.map(([a, b]) => `<li>${a}<span>${b}</span></li>`).join("")}</ul></div>`;
    return col("Clearing labels", "#fff2b0", LEG0.concat(v.facs.map(f => [`<i class="w${CHIP[ART(f).chip] || ""}" style="--k:${ART(f).css}">2</i>`, `${esc(FN(f))}: ${esc((ART(f).warrior || {}).plural || "warriors")} here.`])))
      + v.facs.map(f => col(esc(FN(f)), ART(f).css, ART(f).legend || [])).join("");
  }

  /* ---------- the dice window: a close-up of the dice tray, in front of the board ---------- */
  let rollWin = null, rollT = 0;
  const FACE = ["rotateY(0deg)", "rotateY(90deg)", "rotateY(180deg)", "rotateY(-90deg)", "rotateX(90deg)", "rotateX(-90deg)"];
  function die(v, k) {
    /* a cube with the rolled value on the front; the other faces show the rest of 0 to 3 */
    const others = [0, 1, 2, 3].filter(n => n !== v), faces = [v, ...others, others[0], others[1]];
    return `<div class="dcube" style="--d:${.9 + k * .25}s"><div class="dspin">${faces.map((n, i) => `<i style="transform:${FACE[i]} translateZ(var(--h))">${n}</i>`).join("")}</div></div>`;
  }
  function showRoll(b, l) {
    const scr = $("screen"); if (!scr) return;
    if (!rollWin) {
      rollWin = document.createElement("div"); rollWin.className = "nmroll"; rollWin.setAttribute("role", "dialog"); rollWin.setAttribute("aria-label", "Battle dice");
      rollWin.addEventListener("click", () => hideRoll()); scr.append(rollWin);
      addEventListener("keydown", e => { if (e.key === "Escape") hideRoll() });
    }
    const [, att, c, d0, d1, ah, dh] = l, hi = Math.max(d0, d1), lo = Math.min(d0, d1), def = b && b.def;
    const col = f => ART(f).css || "#fff";
    rollWin.innerHTML = `<div class="win"><div class="tb"><span>BATTLE · ${esc(`${SUITN[R.CL[c].s]} clearing ${c + 1}`.toUpperCase())}</span><button type="button" aria-label="Close">×</button></div>
      <p class="vs"><b style="color:${col(att)}">${esc(FN(att))}</b> attack${def ? ` the <b style="color:${col(def)}">${esc(FN(def))}</b>` : ""}${b && b.amb ? ` <span class="amb">after an ambush!</span>` : ""}</p>
      <div class="tray"><div class="slot">${die(d0, 0)}</div><div class="slot">${die(d1, 1)}</div></div>
      <div class="res"><div style="--c:${col(att)}"><b>${hi}</b> high die → <b>${esc(FN(att))}</b> deal <b>${ah}</b> hit${ah === 1 ? "" : "s"}</div>${def ? `<div style="--c:${col(def)}"><b>${lo}</b> low die → <b>${esc(FN(def))}</b> deal <b>${dh}</b> hit${dh === 1 ? "" : "s"}</div>` : ""}</div>
      <p class="hint">Hits are capped by warriors there, plus any bonuses. Click to close.</p></div>`;
    rollWin.classList.remove("show"); void rollWin.offsetWidth; rollWin.classList.add("show");
    clearTimeout(rollT); rollT = setTimeout(hideRoll, 4200);
  }
  /* ---------- popups over the board ----------
     the dock: a choice to make (how many to move, which card, an ambush...) opens over the board,
     so nobody has to scroll down to the panel. Interruptions (ambush, a ride request, discarding)
     dim the board. moments: big events (a heist, a new line, an omen coming true) get a card
     in the style of the faction it belongs to. */
  let dock = null, moment = null, momQ = [], momT = 0;
  const boardEl = () => $("screen");
  function popEls() {
    const scr = boardEl(); if (!scr) return false;
    if (!dock || !scr.contains(dock)) {
      dock = document.createElement("div"); dock.className = "nmdock"; dock.hidden = true; dock.setAttribute("role", "dialog");
      dock.addEventListener("click", e => { const p = $("pNM"); if (p && p.onclick) p.onclick(e) });
        /* the pop-in plays once: later updates rebuild the window and must not replay it */
        dock.addEventListener("animationend", () => dock.classList.remove("in"));
      moment = document.createElement("div"); moment.className = "nmmom"; moment.setAttribute("role", "status");
      moment.addEventListener("click", nextMoment);
      scr.append(dock, moment);
      addEventListener("keydown", e => { if (e.key === "Escape" && !dock.hidden) { const x = dock.querySelector(".dx"); if (x) x.click() } });
      /* leaving the game hides the popups */
      new MutationObserver(() => { if ($("pNM").hidden) { dock.hidden = true; momQ = []; moment.classList.remove("show") } }).observe($("pNM"), { attributes: true, attributeFilter: ["hidden"] });
    }
    return true;
  }
  function theme(el, f) { const th = UI(f).theme || {}; el.className = el.className.replace(/ ?(th-\w+|dark)/g, "") + ` ${th.cls || ""}${th.dark ? " dark" : ""}`; el.style.setProperty("--fac", ART(f).css) }
  function showDock(html, f, urgent, title) {
    if (!popEls()) return false;
    const was = !dock.hidden && dock._h;
    if (!html) { dock.hidden = true; dock._h = ""; return true }
    theme(dock, f); dock.classList.toggle("urgent", !!urgent);
    const h = `<div class="dwin"><div class="dtb"><span class="nmfi">${pix(f)}</span><b>${esc(title)}</b>${urgent ? "" : `<button type="button" class="dx" data-x="cancel" aria-label="Cancel">×</button>`}</div><div class="dbody">${html}</div></div>`;
    setHTML(dock, h); dock.hidden = false;
    if (!was) {
      dock.classList.remove("in"); void dock.offsetWidth; dock.classList.add("in");
      /* bring the board into view if the player is down at the panel */
      const r = boardEl().getBoundingClientRect(); if (r.bottom < 80 || r.top > innerHeight - 120) boardEl().scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
    return true;
  }
  function addMoment(f, ic, t, d) {
    if (!popEls()) return;
    /* a new turn makes any older turn card stale */
    const turn = ic === "bell";
    if (turn) { momQ = momQ.filter(m => !m.turn); if (moment._turn && moment.classList.contains("show")) { momQ.unshift({ f, ic, t, d, turn }); nextMoment(); return } }
    momQ.push({ f, ic, t, d, turn }); if (momQ.length > 4) momQ.splice(1, momQ.length - 4);
    if (!moment.classList.contains("show")) nextMoment();
  }
  function nextMoment() {
    clearTimeout(momT);
    const m = momQ.shift();
    if (!m) { moment.classList.remove("show"); moment._turn = false; return }
    theme(moment, m.f); moment._turn = !!m.turn;
    moment.innerHTML = `<div class="mwin"><span class="mic"><i class="fa-solid fa-${m.ic}" aria-hidden="true"></i></span><span><small>${esc(FN(m.f))}</small><b>${esc(m.t)}</b>${m.d ? `<span>${m.d}</span>` : ""}</span></div>`;
    moment.classList.remove("show"); void moment.offsetWidth; moment.classList.add("show");
    momT = setTimeout(nextMoment, momQ.length ? 1900 : 2900);
  }
  function hideRoll() { if (rollWin) rollWin.classList.remove("show"); clearTimeout(rollT) }

  /* ---------- player screen ---------- */
  /* o: {seat, host, hotseat, send(action), onLeave(), onBack()} */
  function Client(o) {
    let v = null, mode = null, sel = {}, err = "", log = [], picks = [], lastUp = null;
    const me = () => v.fac;
    const act = a => { err = ""; mode = null; sel = {}; picks = []; o.send(a) };
    const pname = f => esc(v.players[v.seatOf[f]].name);
    const myTurn = () => v.turn === v.fac && v.phase === "main";
    const has = (f, i) => v.cl[i].w[f] || 0;
    const piecesOf = (f, i) => has(f, i) + v.cl[i].b.filter(b => b.f === f).length;
    /* who you can attack here: anyone with pieces, or a token that can be attacked (a crate) */
    const foesAt = (f, i) => v.facs.filter(x => x !== f && (piecesOf(x, i) || (R.F[x].rules.onRaid && R.F[x].rules.raidable && R.F[x].rules.raidable(v, i))));
    const fx = e => v.fs[me()].fx.includes(e);
    const canLeaveOrEnter = (a, b) => fx("ropes") || v.rule[a] === me() || v.rule[b] === me();
    /* rides: longer moves along another faction's routes (rails...), up to its limit; shortest path to each clearing */
    function rides(from) {
      const out = {};
      for (const x of v.facs) {
        const rt = R.F[x].rules.routes && R.F[x].rules.routes(v, me()); if (!rt) continue;
        const prev = { [from]: null }, q = [[from, 0]];
        while (q.length) { const [c, d] = q.shift(); if (d >= rt.max) continue; for (const j of R.ADJ[c]) if (!(j in prev) && rt.alleys.has(R.alleyKey(c, j))) { prev[j] = c; q.push([j, d + 1]) } }
        for (const k in prev) { const t = +k; if (t === from || out[t]) continue; const p = []; for (let c = t; c != null; c = prev[c]) p.unshift(c); if (p.length > 2 && canLeaveOrEnter(from, t)) out[t] = { path: p, owner: x } }
      }
      return out;
    }
    const fits = (card, suit) => card.s === suit || card.s === "N";
    const C = i => `${SUITN[R.CL[i].s]} clearing ${i + 1}`;
    /* for popups: the clearing's name plus its board label (L3, C1, M2) */
    const CC = i => `${C(i)} <span class="nmclab" style="--s:${SUITC[R.CL[i].s]}">${R.CL[i].s}${i + 1}</span>`;
    /* a numbered step, and a row of cards to tap */
    const step = (n, t) => `<p class="lbl"><b>${n}</b> ${t}</p>`;
    const cardRow = (list, on, attr) => list.length ? `<div class="row">${list.map(k => `<button class="btn sm${on(k) ? "" : " ghost"}" ${attr}="${k.id}">${esc(k.n)} <small>${SUITN[k.s]}</small></button>`).join("")}</div>` : `<p class="note">You have no card that fits.</p>`;
    const plural = f => (ART(f).warrior || {}).plural || "warriors";
    const bname = (f, t) => (R.F[f] && R.F[f].rules.buildings[t] && R.F[f].rules.buildings[t].n) || t;
    const wname = f => (ART(f).warrior || {}).name || "warrior";
    /* pests another faction can stamp out here (spores...) */
    const pests = i => v.facs.filter(x => x !== me() && R.F[x].rules.pests && v.cl[i].tk[x]);
    function myPips() {
      const out = [];
      v.cl.forEach((c, i) => c.b.forEach((b, k) => { if (b.f === me() && R.K.bdef(b).pip && !v.used.includes(i + ":" + k)) out.push({ s: R.CL[i].s, key: i + ":" + k }) }));
      return out;
    }
    const canCraft = card => card.t !== "ambush" && !(card.t === "effect" && fx(card.e)) && !!R.assign(card.cost, myPips());
    const vsPrompt = (verb, c, list, note) => `<div class="pick"><h3>${verb} in ${CC(c)}</h3>${note ? `<p class="note">${note}</p>` : ""}${step(1, "Pick who")}<div class="row">${list.map(f => `<button class="btn sm red" data-vs="${f}">${esc(FN(f))}${has(f, c) ? ` <small>${has(f, c)} ${esc(plural(f))}</small>` : ""}</button>`).join("")}</div><p style="margin:8px 0 0"><button class="btn sm ghost" data-x="cancel">Cancel</button></p></div>`;
    /* everything a faction's screen code may use */
    function X() {
      const A = [];
      return {
        v, me: me(), F: v.fs[me()], mode, sel, picks, act, has, fits, C, CC, step, cardRow, esc, FA, SUITN, pname, render, FN, bname, wname, vsPrompt,
        warFoes: i => v.facs.filter(f => f !== me() && has(f, i)),
        foes: i => foesAt(me(), i),
        btn: (m, label, ok, title) => A.push(`<button class="btn sm${mode === m ? "" : " ghost"}" data-mode="${m}" aria-pressed="${mode === m}" ${myTurn() && ok ? "" : "disabled"} title="${title || ""}">${label}</button>`),
        xbtn: (k, label, ok, title, cls) => A.push(`<button class="btn sm ${cls || "ghost"}" data-x="${k}" ${myTurn() && ok ? "" : "disabled"} title="${title || ""}">${label}</button>`),
        buttons: A
      };
    }

    /* which clearings light up for the current step */
    function targets() {
      const T = new Set(), f = me(), all = R.CL.map((_, i) => i);
      if (v && v.phase === "setup") { if (v.turn === f) for (const i of v.homeOptions || []) T.add(i); return T }
      if (!v || !myTurn() || !mode) return T;
      if (mode === "move") {
        if (sel.from == null) all.forEach(i => { if (has(f, i) && R.ADJ[i].some(j => canLeaveOrEnter(i, j))) T.add(i) });
        else { R.ADJ[sel.from].forEach(j => { if (canLeaveOrEnter(sel.from, j)) T.add(j) }); for (const t in rides(sel.from)) T.add(+t) }
      } else if (mode === "battle") all.forEach(i => { if (has(f, i) && foesAt(f, i).length) T.add(i) });
      else if (mode === "stamp") all.forEach(i => { if (has(f, i) && pests(i).length) T.add(i) });
      else if (UI(f).targets) UI(f).targets(mode, X(), T);
      return T;
    }
    NMBoard.onPick(i => {
      if (v && v.phase === "setup" && v.turn === v.fac) { unlock(); act({ k: "home", c: i }); return }
      if (!v || !myTurn()) return;
      unlock();
      const f = me();
      if (mode === "move") { if (sel.from == null) { sel.from = i; sel.n = has(f, i) } else sel.to = i }
      else if (mode === "battle") { const fo = foesAt(f, i); if (fo.length > 1) sel.c = i; else act({ k: "battle", c: i, vs: fo[0] }) }
      else if (mode === "stamp") { const p = pests(i); if (p.length > 1) sel.c = i; else act({ k: "stamp", c: i, vs: p[0] }) }
      else if (!(UI(f).pick && UI(f).pick(mode, i, X()))) sel.c = i;
      render();
    });

    /* log lines: shared ones here, the rest from whichever faction knows them */
    function words(l) {
      const plural = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;
      switch (l[0]) {
        case "move": return `${FN(l[1])} moved ${l[2]} from ${C(l[3])} to ${C(l[4])}`;
        case "battle": return `${FN(l[1])} attacked ${l[3] ? `the ${FN(l[3])} ` : ""}in ${C(l[2])}`;
        case "dice": return `Dice ${l[3]} and ${l[4]}: ${FN(l[1])} dealt ${plural(l[5], "hit")}, took ${l[6]}`;
        case "ambush": return `${FN(l[1])} sprang an ambush in ${C(l[2])}!`;
        case "destroy": return `${FN(l[1])} wrecked a ${bname(l[4], l[2]).toLowerCase()} in ${C(l[3])}`;
        case "stamp": return `${FN(l[1])} stamped out ${l[3]} of the ${FN(l[4])}'s pests in ${C(l[2])}`;
        case "craft": return `${FN(l[1])} crafted ${esc(l[2])}`;
        case "pts": return `${FN(l[1])} +${l[2]} (${esc(l[3])})`;
        case "end": return `${FN(l[1])} ended their turn`;
        case "home": return `${FN(l[1])} start in ${C(l[2])}`;
        case "ride": return `${FN(l[1])} rode ${l[2]} from ${C(l[3])} to ${C(l[4])} on the ${FN(l[5])}'s line (${l[6]} alleys)`;
        case "rideAsk": return `${FN(l[1])} asked to ride the ${FN(l[2])}'s line from ${C(l[3])} to ${C(l[4])}`;
        case "refused": return `The ${FN(l[1])} refused the ${FN(l[2])}'s ride`;
        case "win": return `${FN(l[1])} win!`;
      }
      const x = { C, esc, FN, bname, wname };
      for (const f of v.facs) { const w = UI(f).words && UI(f).words(l, x); if (w) return w }
      return "";
    }

    function receive(view, lines) {
      for (const p of view.players) { p.color = /^#[0-9a-f]{6}$/i.test(p.color) ? p.color : "#888888"; p.name = String(p.name).slice(0, 14) }
      if (v && (v.fac !== view.fac)) { mode = null; sel = {}; picks = [] }   /* practice mode switched sides */
      v = view;
      let lastB = null;
      for (const l of lines || []) {
        if (l[0] === "battle") lastB = { att: l[1], c: l[2], def: l[3] };
        else if (l[0] === "ambush" && lastB) lastB.amb = true;
        if (l[0] === "dice") showRoll(lastB, l);
        if (l[0] === "dice") { NMBoard.roll(l[3], l[4]); for (let k = 0; k < 4; k++) setTimeout(() => tone(200 + Math.random() * 300, .05, "square", .04), k * 70) }
        else if (l[0] === "win") [523, 659, 784, 1046].forEach((f, k) => setTimeout(() => tone(f, .2, "square", .06), k * 130));
        else for (const f of v.facs) if (UI(f).sound) UI(f).sound(l, tone);
        const w = words(l); if (w) log.push(w);
        if (w) for (const [f, m] of moments(l)) addMoment(f, m[0], m[1], w);
      }
      /* a new turn: say whose it is (online: when it's yours; practice: whichever side is up now) */
      const up = v.phase === "over" || v.phase === "setup" ? null : v.turn;
      if (up && up !== lastUp) { if (o.hotseat || v.turn === v.fac) addMoment(v.turn, "bell", o.hotseat ? "Your go" : "Your turn!", esc(UI(v.turn).theme ? UI(v.turn).theme.motto : "")); }
      lastUp = up;
      if (log.length > 150) log = log.slice(-150);
      if (!myTurn()) { mode = null; sel = {} }
      render();
    }
    function error(m) { err = m; render() }
    /* which faction a big moment belongs to, and its [icon, title] */
    function moments(l) {
      const out = [];
      if (l[0] === "ambush") out.push([l[1], ["burst", "Ambush!"]]);
      else if (l[0] === "refused") out.push([l[1], ["hand", "Ride refused"]]);
      else if (l[0] === "destroy") out.push([l[1], ["hammer", "Wrecked!"]]);
      else for (const f of v.facs) { const m = UI(f).moments && UI(f).moments(l); if (m) { out.push([f, m]); break } }
      return out;
    }

    /* ---------- the panel ---------- */
    function cardHTML(c, extra) {
      const cost = c.cost ? c.cost.map(x => `<i style="background:${SUITC[x]}" title="${SUITN[x]}"></i>`).join("") : "";
      const what = c.t === "item" ? `${c.p} point${c.p > 1 ? "s" : ""}` : c.t === "ambush" ? "Ambush: 2 hits when attacked here" : esc(R.EFFECTS[c.e].d);
      return `<div class="nmcard" style="--s:${SUITC[c.s]}"><b>${esc(c.n)}</b><small>${SUITN[c.s]}${c.t === "effect" ? " · lasting" : ""}</small><span class="cst">${cost}</span><small>${what}</small>${extra || ""}</div>`;
    }
    function render() {
      if (!v) return;
      const f = me(), F = v.fs[f], turnF = v.turn, cols = {}, u = UI(f);
      for (const x of v.facs) cols[x] = v.players[v.seatOf[x]].color;
      NMBoard.show(v, Object.fromEntries(v.facs.map(x => [x, parseInt(cols[x].slice(1), 16)])));
      NMBoard.update(v, targets(), f);
      setHTML($("nmLegCols"), legend(v));
      /* each faction's rules, in bullet points (allowed tags only: <b>) */
      const safe = t => esc(t).replace(/&lt;(\/?)b&gt;/g, "<$1b>");
      setHTML($("nmHowF"), v.facs.map(x => { const h = (R.F[x].card || {}).howto || []; return `<div class="howf" style="--f:${ART(x).css}"><h4>${esc(FN(x))}${x === f ? " <small>(you)</small>" : ""}</h4>${(Array.isArray(h) ? h : [["", [h]]]).map(([t, list]) => `${t ? `<p class="hh${/3 or more/.test(t) ? " multi" : ""}">${esc(t)}${/3 or more/.test(t) && v.facs.length >= 3 ? " <small>· this game</small>" : ""}</p>` : ""}<ul>${list.map(li => `<li>${safe(li)}</li>`).join("")}</ul>`).join("")}</div>` }).join(""));
      /* status */
      let st;
      if (v.phase === "over") st = `${FN(v.winner)} win! ${v.winner === f ? "Well played." : ""}`;
      else if (v.phase === "setup") st = turnF === f ? `Setup: choose where the ${FN(f)} start<small>${esc((R.F[f].card || {}).setup || "")} Click a highlighted clearing.</small>` : `Setup: the ${FN(turnF)} are choosing where to start…<small>Setup order: ${(v.setupOrder || []).map(x => FN(x)).join(", then ")}.</small>`;
      else if (v.phase === "ride") st = v.ride.owner === f ? `A ride request on your line` : `Waiting: will the ${FN(v.ride.owner)} let the ${FN(v.ride.f)} ride?`;
      else if (v.phase === "ambush") st = v.battle.def === f ? `Ambush? The ${FN(v.battle.att)} attack you in ${C(v.battle.c)}` : "Waiting: will they spring an ambush?";
      else if (v.phase === "discard") st = turnF === f ? `Too many cards: keep ${R.HAND}` : `${pname(turnF)} is discarding…`;
      else st = turnF === f ? `Your turn (${FN(f)}): ${v.acts} action${v.acts === 1 ? "" : "s"} left${u.status ? u.status(X()) : ""}` : `${pname(turnF)}'s turn (${FN(turnF)})`;
      setHTML($("nmStatus"), `${st}${err ? `<small class="bad">${esc(err)}</small>` : ""}${o.hotseat && v.phase !== "over" ? `<small>Practice: you play ${v.facs.length === 2 ? "both" : "all " + v.facs.length} sides. Now playing the ${FN(f)}.</small>` : ""}`);
      /* score */
      setHTML($("nmScore"), v.facs.map(x => `<div class="nms${turnF === x && v.phase !== "over" ? " turn" : ""}"><span class="who"><span class="dot" style="background:${cols[x]}"></span><b>${esc(FN(x))}</b> <small>${pname(x)} · ${v.handCount[x]} cards</small></span><span class="bar"><i style="width:${Math.min(100, v.score[x] / R.WIN * 100)}%;background:${ART(x).css}"></i></span><b class="pt">${v.score[x]} / ${R.WIN}</b></div>`).join(""));
      /* faction board */
      const th = u.theme || {}, stats = u.stats ? u.stats(X()) : [];
      $("pNM").className = `panel nmth ${th.cls || ""}${th.dark ? " dark" : ""}`;
      $("pNM").style.setProperty("--fac", ART(f).css);
      setHTML($("nmFac"), `<div class="nmf"><div class="nmfh"><span class="nmfi">${pix(f)}</span><span><h3>${esc(FN(f))}</h3>${th.motto ? `<i class="motto">${esc(th.motto)}</i>` : ""}</span></div>${stats.length ? `<div class="nmst">${stats.map(([ic, k, n]) => `<div class="st"><i class="fa-solid fa-${ic}" aria-hidden="true"></i><b>${esc(String(n))}</b><small>${esc(k)}</small></div>`).join("")}</div>` : ""}<div class="nmfb">${u.panel ? u.panel(X()) : ""}${F.fx.length ? `<p>Lasting: ${F.fx.map(e => esc(R.EFFECTS[e].n)).join(", ")}</p>` : ""}</div></div>`);
      /* hand */
      const can = myTurn(), pipName = R.F[f].rules.pipName || "crafting buildings";
      setHTML($("nmHand"), v.hand.length ? v.hand.map(c => cardHTML(c, can && c.t !== "ambush" ? `<button class="btn sm" data-craft="${c.id}" ${canCraft(c) ? "" : "disabled"} title="Uses free ${pipName} of these suits">Craft</button>` : "")).join("") : `<p class="note">No cards.</p>`);
      /* actions */
      let A = [];
      if (v.phase === "setup") A = [];
      else if (v.phase === "over") { if (o.host) A.push(`<button class="btn" data-x="back">Back to the lobby</button>`); A.push(`<button class="btn ghost" data-x="leave">${o.host ? "Close the table" : "Leave the table"}</button>`) }
      else {
        const x = X();
        x.btn("move", u.moveLabel || "Move", u.canMove ? u.canMove(x) : v.acts > 0, u.moveTitle || "");
        x.btn("battle", "Battle", v.acts > 0);
        if (v.facs.some(g => g !== f && R.F[g].rules.pests)) x.btn("stamp", `${FA("shoe-prints")} Stamp`, v.acts > 0, "Trample another faction's pests (spores...) where you have warriors: 1, or all with Firecrackers");
        if (u.buttons) u.buttons(x);
        x.xbtn("end", "End turn", true, "", "red");
        A = x.buttons;
      }
      setHTML($("nmActs"), A.join(""));
      const P = prompt(), urgent = (v.phase === "ambush" && v.battle.def === f) || (v.phase === "ride" && v.ride && v.ride.owner === f) || (v.phase === "discard" && v.turn === f);
      const title = v.phase === "ambush" && urgent ? "Under attack!" : v.phase === "ride" && urgent ? "A ride request" : v.phase === "discard" && urgent ? "Too many cards" : FN(f);
      if (/^<div class="pick/.test(P) && showDock(P, f, urgent, title)) setHTML($("nmPrompt"), `<p class="note">${FA("arrow-up-right-from-square")} Make your choice in the window over the board.</p>`);
      else { showDock("", f); setHTML($("nmPrompt"), P) }
      setHTML($("nmLog"), log.slice(-50).reverse().map(l => `<li>${l}</li>`).join(""));
      const hint = $("hint3d"); if (hint) hint.textContent = mode && myTurn() ? (mode === "move" && sel.from != null ? "now pick where to go" : "pick a highlighted clearing") : "";
    }
    function prompt() {
      const f = me(), u = UI(f);
      if (v.phase === "ambush" && v.battle.def === f) {
        const c = v.battle.c, amb = v.hand.filter(k => k.t === "ambush" && fits(k, R.CL[c].s));
        return `<div class="pick"><h3>The ${esc(FN(v.battle.att))} attack you in ${CC(c)}</h3><p class="note">An ambush card deals <b>2 hits</b> to them before the dice are rolled. It must match the clearing's suit (${SUITN[R.CL[c].s]}) or be Neon.</p><div class="row">${amb.map(k => `<button class="btn sm red" data-amb="${k.id}">Spring the ambush <small>${esc(k.n)}</small></button>`).join("")}<button class="btn sm ghost" data-x="noamb">Don't ambush</button></div></div>`;
      }
      if (v.phase === "ride" && v.ride && v.ride.owner === f) {
        const q = v.ride, canNo = !R.F[f].rules.canRefuse || R.F[f].rules.canRefuse(v);
        return `<div class="pick"><h3>The ${esc(FN(q.f))} want to ride your line</h3><p class="note">${q.n} ${esc(plural(q.f))} from ${CC(q.from)} to ${CC(q.to)}.</p><p class="note"><b>Let them ride:</b> you get their fare card. <b>Refuse</b> (once a round): they keep the card and walk just 1 alley, if they're allowed to.</p><div class="row"><button class="btn sm" data-rideok="1">Let them ride</button><button class="btn sm red" data-rideok="0" ${canNo ? "" : "disabled"}>Refuse${canNo ? "" : " (used this round)"}</button></div></div>`;
      }
      if (v.phase === "discard" && v.turn === f) {
        const need = v.hand.length - R.HAND;
        return `<div class="pick"><h3>Too many cards: throw away ${need}</h3><p class="note">You can keep ${R.HAND} cards at the end of your turn.</p>${step(1, `Tap ${need} card${need === 1 ? "" : "s"} to throw away (${picks.length}/${need})`)}${cardRow(v.hand, k => picks.includes(k.id), "data-pk")}<p style="margin:8px 0 0"><button class="btn sm" data-x="discard" ${picks.length === need ? "" : "disabled"}>Throw away ${need}</button></p></div>`;
      }
      if (!myTurn() || !mode) return "";
      if (mode === "move" && sel.from != null && sel.to != null && !R.ADJ[sel.from].includes(sel.to)) {
        const r = rides(sel.from)[sel.to], max = has(f, sel.from); if (!r) return "";
        const free = r.owner === f, stepper = `<span class="step"><button data-n="-1">−</button><b>${sel.n}</b><button data-n="1" ${sel.n >= max ? "disabled" : ""}>+</button></span> of ${max}`;
        return `<div class="pick"><h3>Ride from ${CC(sel.from)} to ${CC(sel.to)}</h3><p class="note">${r.path.length - 1} alleys along ${free ? "your own rails" : `the ${esc(FN(r.owner))}'s rails`}, in one move.${free ? "" : ` It costs one card as a fare${R.F[r.owner].rules.refusable ? `, and they may refuse (once a round): then you keep the card and walk just 1 alley` : ""}.`}</p>
          ${step(1, `How many ${esc(plural(f))} ride?`)}${stepper}
          ${free ? "" : step(2, `Pick a card to pay the ${esc(FN(r.owner))}`) + cardRow(v.hand, k => sel.fare === k.id, "data-fare")}
          <p style="margin:8px 0 0"><button class="btn sm" data-x="doride" ${free || sel.fare != null ? "" : "disabled"}>Ride</button> <button class="btn sm ghost" data-x="cancel">Cancel</button></p></div>`;
      }
      if (mode === "move" && sel.from != null && sel.to != null) {
        const max = has(f, sel.from);
        return `<div class="pick"><h3>Move from ${CC(sel.from)} to ${CC(sel.to)}</h3>${step(1, `How many ${esc(plural(f))}?`)}<span class="step"><button data-n="-1">−</button><b>${sel.n}</b><button data-n="1" ${sel.n >= max ? "disabled" : ""}>+</button></span> of ${max}<p style="margin:8px 0 0"><button class="btn sm" data-x="domove">Move ${sel.n}</button> <button class="btn sm ghost" data-x="cancel">Cancel</button></p></div>`;
      }
      if (mode === "battle" && sel.c != null) return vsPrompt("Battle", sel.c, foesAt(f, sel.c), "Several factions are here: pick who to attack. Dice decide the hits.");
      if (mode === "stamp" && sel.c != null) return vsPrompt("Stamp out pests", sel.c, pests(sel.c), "Pick whose tokens to stamp out here.");
      const own = u.prompt && u.prompt(mode, X()); if (own) return own;
      const tips = Object.assign({ move: "Pick a highlighted clearing to move from.", battle: "Pick a clearing to attack in.", stamp: "Pick a clearing with pests and your warriors." }, u.tips || {});
      return `<p class="note">${tips[mode] || ""} <button class="btn sm ghost" data-x="cancel">Cancel</button></p>`;
    }

    $("pNM").onclick = e => {
      const b = e.target.closest("button"); if (!b || b.disabled || !v) return;
      unlock(); const d = b.dataset, f = me(), u = UI(f);
      if (d.mode) { mode = mode === d.mode ? null : d.mode; sel = {}; picks = []; render(); return }
      if (d.craft) { act({ k: "craft", card: +d.craft }); return }
      if (d.amb) { act({ k: "ambush", card: +d.amb }); return }
      if (d.pk) { const id = +d.pk, max = v.phase === "discard" ? 99 : (u.maxPicks ? u.maxPicks(mode) || 99 : 99); picks = picks.includes(id) ? picks.filter(x => x !== id) : picks.concat(id); if (picks.length > max) picks.shift(); render(); return }
      if (d.n) { sel.n = Math.max(1, Math.min(has(f, sel.from), sel.n + +d.n)); render(); return }
      if (d.fare) { sel.fare = +d.fare; render(); return }
      if (d.rideok) { act({ k: "ride", ok: d.rideok === "1" }); return }
      if (d.vs && (mode === "battle" || mode === "stamp")) { act({ k: mode, c: sel.c, vs: d.vs }); return }
      if (u.click && u.click(d, X())) return;
      switch (d.x) {
        case "end": act({ k: "end" }); break;
        case "noamb": act({ k: "noambush" }); break;
        case "discard": act({ k: "discard", cards: picks }); break;
        case "domove": act({ k: "move", from: sel.from, to: sel.to, n: sel.n }); break;
        case "doride": { const r = rides(sel.from)[sel.to]; if (r) act({ k: "move", from: sel.from, to: sel.to, n: sel.n, via: r.path, fare: r.owner === f ? null : sel.fare }); break }
        case "cancel": mode = null; sel = {}; picks = []; render(); break;
        case "back": o.onBack(); break;
        case "leave": o.onLeave(); break;
      }
    };
    return { receive, error, view: () => v, act };
  }

  window.NMGame = { Host, Client };
})();
