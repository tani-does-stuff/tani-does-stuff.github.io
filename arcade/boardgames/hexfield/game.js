/* Hexfield at the table: the host engine (runs the rules, sends each player only what they may see)
   and the player screen (status, hand, cards, building, trading, the log, clicks on the 3D board). */
(function () {
  "use strict";
  const R = HexRules, X = HexExp, $ = id => document.getElementById(id);
  const VOTE_MS = 45000;
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const total = r => r.reduce((a, b) => a + b, 0);
  const has = (r, c) => c.every((v, i) => r[i] >= v);
  const cap = t => t.charAt(0).toUpperCase() + t.slice(1);
  /* only touch the DOM when something changed, so a button never disappears under someone's click */
  const setHTML = (el, h) => { if (el._h !== h) { el.innerHTML = h; el._h = h } };

  /* ---------- host: owns the full state ---------- */
  /* players: [{name, color}]; deliver(seat, view, logLines) */
  function Host(players, opts, deliver) {
    const s = R.newGame(players, opts);
    const away = new Set();
    let sent = 0, autoT = 0, voteT = 0, voteId = 0;
    function publish() {
      const fresh = s.log.slice(sent); sent = s.log.length;
      for (let i = 0; i < s.n; i++) deliver(i, R.view(s, i), fresh.map(l => R.viewLog(l, i)), [...away]);
      clearTimeout(autoT); autoT = setTimeout(autopilot, 700);
      /* the Council: a vote closes after 45 seconds; anyone who hasn't voted spends nothing */
      if (s.phase === "vote" && s.vote && s.vote.id !== voteId) {
        voteId = s.vote.id; clearTimeout(voteT);
        voteT = setTimeout(() => { if (s.phase === "vote" && s.vote && s.vote.id === voteId && !R.apply(s, -1, { k: "closevote", id: voteId })) publish() }, VOTE_MS);
      }
    }
    /* someone left: their turns play themselves (roll, nothing fancy, end) so the game can go on */
    function autopilot() {
      for (const p of away) {
        const v = R.view(s, p), L = v.legal, me = s.players[p];
        let a = null;
        if (s.phase === "discard" && s.discard[p]) { const res = [0, 0, 0, 0, 0]; let n = s.discard[p]; for (let r = 0; n; r = (r + 1) % 5) if (me.res[r] > res[r]) { res[r]++; n-- } a = { k: "discard", res } }
        else if (s.trade && s.trade.from !== p && s.trade.resp[p] == null) a = { k: "decline", id: s.trade.id };
        else if (s.phase === "vote" && s.vote && !s.vote.votes[p]) a = { k: "vote", id: s.vote.id, side: "no", res: [0, 0, 0, 0, 0] };
        else if (s.phase === "gold" && s.gold && s.gold[p]) { const res = [0, 0, 0, 0, 0]; let n = Math.min(s.gold[p], total(s.bank)); while (n--) { const r = s.bank.map((b, i) => b - res[i]).reduce((bi, b, i, arr) => b > arr[bi] ? i : bi, 0); res[r]++ } a = { k: "gold", res } }
        else if (s.turn === p) {
          if (s.phase === "draft") a = { k: "pick", c: s.draft.offer[0] };
          else if (s.phase === "propose") a = { k: "propose", i: 0 };
          else if (s.phase === "setup") a = s.setup.need === "stall" ? { k: "place", v: L.stall[0] } : { k: "road", e: L.road[0] };
          else if (s.phase === "roll") a = { k: "roll" };
          else if (s.phase === "robber") a = { k: "robber", h: L.robber[0] };
          else if (s.phase === "steal") a = { k: "steal", p: s.steal[0] };
          else if (s.phase === "roads") a = L.road.length ? { k: "road", e: L.road[0] } : null;
          else if (s.phase === "main") a = s.trade ? { k: "cancel" } : { k: "end" };
          else if (s.phase === "sbp") a = { k: "pass" };
        }
        if (a && !R.apply(s, p, a)) { publish(); return }
      }
    }
    return {
      state: s,
      apply(seat, a) { const err = R.apply(s, seat, a); if (!err) publish(); return err },
      away(seat, on) { if (on) away.add(seat); else away.delete(seat); publish() },
      publish
    };
  }

  /* ---------- sounds ---------- */
  let AC = null;
  const unlock = () => { if (!AC) try { AC = new (window.AudioContext || window.webkitAudioContext)() } catch (_) {} if (AC && AC.state === "suspended") AC.resume() };
  addEventListener("pointerdown", unlock, { once: false });
  function tone(f, d, type, vol) { if (!AC) return; const t = AC.currentTime, o = AC.createOscillator(), g = AC.createGain(); o.type = type || "triangle"; o.frequency.value = f; g.gain.setValueAtTime(vol || .08, t); g.gain.exponentialRampToValueAtTime(.001, t + d); o.connect(g).connect(AC.destination); o.start(t); o.stop(t + d) }
  function clatter() { if (!AC) return; for (let i = 0; i < 5; i++) setTimeout(() => tone(180 + Math.random() * 300, .05, "square", .05), i * 70) }

  /* ---------- player screen ---------- */
  /* o: {seat, host, send(action), theme, onLeave(), onBack()} */
  function Client(o) {
    const th = o.theme;
    let v = null, mode = null, log = [], err = "", awayList = [];
    let pickRes = null;           /* discard / trade steppers */
    let lastTab = "players";      /* the trade window's last tab */
    const NAME = i => v.players[i].name + (i === o.seat ? " (you)" : "");
    const RN = r => th.res[r].n;
    /* each resource's icon in this theme; chips show the count and icon, the full name is in the tooltip */
    const ICO = r => `<em class="ri fa-solid fa-${esc(th.res[r].i || "circle")}" aria-hidden="true"></em>`;
    const chip = (r, n) => `<span class="cc ci" style="background:${th.res[r].c}" title="${n} ${esc(RN(r))}" role="img" aria-label="${n} ${esc(RN(r))}"><b>${n}</b>${ICO(r)}</span>`;
    const resList = arr => arr.map((n, r) => n ? `${n} ${RN(r)}` : "").filter(Boolean).join(", ");
    const tileName = h => th.tile[v.hexes[h].t].n + (v.hexes[h].num ? ` (${v.hexes[h].num})` : "");
    const act = a => { err = ""; o.send(a) };
    /* expansion words, with the theme's names filled in */
    const W = (t, r) => X.words(t, th, r);
    const omenN = om => om ? W(X.OMENS[om.id].n, om.r) : "", omenD = om => om ? W(X.OMENS[om.id].d, om.r) : "";
    const lawN = id => W(X.LAWS[id].n), lawD = id => W(X.LAWS[id].d);
    const charN = c => X.charName(th, c)[0], charF = c => X.charName(th, c)[1];
    const expN = k => X.expName(th, k);
    const rwN = o => W(X.ORDER_RW[o.rw]);
    const SHIP = (th.exp && th.exp.ship) || "ship", PIRATE = (th.exp && th.exp.pirate) || "the pirate";
    const pieceN = k => k === "ship" ? SHIP : th.piece[k];
    const an = w => (/^[aeiou]/i.test(w) ? "an " : "a ") + w;
    let moveFrom = null;     /* moving a ship: the one picked up */

    HexBoard.onPick(p => {
      if (!v) return;
      const me = o.seat, myTurn = v.turn === me;
      if (!myTurn) return;
      if (p.kind === "vert") {
        if (v.phase === "setup") act({ k: "place", v: p.i });
        else if (mode === "city") act({ k: "city", v: p.i });
        else act({ k: "stall", v: p.i });
      } else if (p.kind === "edge") {
        const L = v.legal;
        if (mode === "move") { if (moveFrom == null) { if (L.moves && L.moves[p.i]) { moveFrom = p.i; render() } return } act({ k: "moveship", from: moveFrom, to: p.i }); moveFrom = null }
        else if (mode === "ship" || (v.phase === "roads" && (L.ship || []).includes(p.i) && !(L.road || []).includes(p.i))) act({ k: "ship", e: p.i });
        else act({ k: "road", e: p.i });
      }
      else if (p.kind === "hex") act({ k: "robber", h: p.i });
      mode = null;
    });

    function highlights() {
      if (!v || v.turn !== o.seat) return null;
      const L = v.legal, col = v.players[o.seat].color;
      if (v.phase === "setup") return v.setup.need === "stall" ? { verts: L.stall, color: col } : { edges: L.road, color: col };
      if (v.phase === "robber") return { hexes: L.robber };
      if (v.phase === "roads") return { edges: L.road.concat(L.ship || []), color: col };
      const bld = v.phase === "main" || v.phase === "sbp";
      if (bld && mode === "road") return { edges: L.road, color: col };
      if (bld && mode === "ship") return { edges: L.ship || [], color: col };
      if (v.phase === "main" && mode === "move" && L.moves) return { edges: moveFrom == null ? Object.keys(L.moves).map(Number) : L.moves[moveFrom] || [], color: col };
      if (bld && mode === "stall") return { verts: L.stall, color: col };
      if (bld && mode === "city") return { verts: L.city, color: col };
      return null;
    }

    /* a line of the log in words */
    function words(l) {
      const P = i => i >= 0 && v.players[i] ? esc(v.players[i].name) : "nobody";
      switch (l[0]) {
        case "roll": return `${P(l[1])} rolled ${l[2]} + ${l[3]} = ${l[2] + l[3]}`;
        case "prod": return `${P(l[1])} got ${l[3]} ${RN(l[2])}`;
        case "build": return `${P(l[1])} built ${esc(an(pieceN(l[2])))}`;
        case "moveship": return `${P(l[1])} moved ${esc(an(SHIP))}`;
        case "pirate": return `${P(l[1])} sent ${esc(PIRATE)} out to the ${esc(tileName(l[2]))}`;
        case "reveal": return `${P(l[1])} explored: ${esc((th.tile[l[3]] || { n: l[3] }).n)}${l[4] >= 0 ? ` (and found 1 ${RN(l[4])})` : ""}`;
        case "isle": return `${P(l[1])} settled a new island: +${l[3]} ${th.vp}`;
        case "goldfind": return `${P(l[1])} may take ${l[2]} from the ${esc((th.tile.gold || { n: "gold field" }).n)}`;
        case "gold": return `${P(l[1])} took ${esc(resList(l[2]))} from the ${esc((th.tile.gold || { n: "gold field" }).n)}`;
        case "discard": return `${P(l[1])} dropped ${l[2]} cards in the wind`;
        case "robber": return l[1] < 0 ? `${cap(th.robber)} flew home to ${esc(tileName(l[2]))}` : `${P(l[1])} sent ${th.robber} to ${esc(tileName(l[2]))}`;
        case "omen": { const om = { id: l[1], r: l[2] }; return `${esc(expN("omens"))}: ${esc(omenN(om))}. ${esc(omenD(om))}` }
        case "tax": return `${P(l[1])} paid a card in tax to ${P(l[2])}`;
        case "tithe": return `${P(l[1])} paid the tithe`;
        case "luck": return `${P(l[1])} got lucky: 1 ${RN(l[2])}`;
        case "order": return `${P(l[1])} filled an order (${esc(resList(l[3]))}) for ${esc(rwN({ rw: l[2] }))}`;
        case "propose": return `${P(l[1])} puts “${esc(lawN(l[2]))}” to the vote`;
        case "voted": return `${P(l[1])} has voted`;
        case "law": return `“${esc(lawN(l[1]))}” ${l[4] ? "passes" : "fails"}, ${l[2]} to ${l[3]}${l[5] ? ` (it replaces “${esc(lawN(l[5]))}”)` : ""}`;
        case "pick": return `${P(l[1])} is the ${esc(charN(l[2]))}`;
        case "sig": return `${P(l[1])} used the ${esc(charN(l[2]))}'s move`;
        case "steal": return `${P(l[1])} took ${l[3] >= 0 ? "a " + RN(l[3]) : "a card"} from ${P(l[2])}`;
        case "buy": return `${P(l[1])} bought a ${th.card.toLowerCase()}${l[2] ? `: ${th.cards[l[2]].n}` : ""}`;
        case "play": return `${P(l[1])} played ${th.cards[l[2]].n}`;
        case "mono": return `${P(l[1])} gathered ${l[3]} ${RN(l[2])} with the ${th.cards.monopoly.n}`;
        case "bank": return `${P(l[1])} traded ${l[3]} ${RN(l[2])} for 1 ${RN(l[4])}`;
        case "offer": return `${P(l[1])} offers a trade`;
        case "trade": return `${P(l[1])} traded ${resList(l[3])} to ${P(l[2])} for ${resList(l[4])}`;
        case "longest": return l[1] >= 0 ? `${P(l[1])} now has the ${th.longest}` : `Nobody holds the ${th.longest} now`;
        case "army": return `${P(l[1])} now leads the ${th.army}`;
        case "short": return `The bank ran short of ${RN(l[1])}: nobody gets it`;
        case "map": return `The island this game: ${esc((R.LAYOUTS[l[1]] || R.LAYOUTS.classic).n)}`;
        case "undo": return `${P(l[1])} took back their last build`;
        case "sbp": return `${P(l[1])} may build now (special building phase)`;
        case "win": return `${P(l[1])} wins with ${l[2]} ${th.vp}!`;
      }
      return "";
    }

    /* ---------- the dice window (a close-up of the tray, like the Night Market's) ---------- */
    let rollWin = null, rollT = 0, turnEl = null, turnT = 0, titleT = 0;
    const FACE = ["rotateY(0deg)", "rotateY(90deg)", "rotateY(180deg)", "rotateY(-90deg)", "rotateX(90deg)", "rotateX(-90deg)"];
    const PIPS = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
    const pipFace = n => `<span class="pips">${[...Array(9)].map((_, i) => `<b${PIPS[n].includes(i) ? "" : ' class="no"'}></b>`).join("")}</span>`;
    function die(n, k) {
      const others = [1, 2, 3, 4, 5, 6].filter(x => x !== n), faces = [n, ...others];
      return `<div class="dcube" style="--d:${.9 + k * .25}s"><div class="dspin">${faces.map((x, i) => `<i style="transform:${FACE[i]} translateZ(var(--h))">${pipFace(x)}</i>`).join("")}</div></div>`;
    }
    function hideRoll() { if (rollWin) rollWin.classList.remove("show"); clearTimeout(rollT) }
    function showRoll(l, got) {
      const scr = $("screen"); if (!scr) return;
      if (!rollWin) {
        rollWin = document.createElement("div"); rollWin.className = "nmroll hxroll"; rollWin.setAttribute("role", "dialog"); rollWin.setAttribute("aria-label", "Dice roll");
        rollWin.addEventListener("click", hideRoll); scr.append(rollWin);
        addEventListener("keydown", e => { if (e.key === "Escape") hideRoll() });
      }
      const [, p, a, b] = l, sum = a + b, pl = v.players[p], col = i => esc(v.players[i].color);
      const per = new Map();
      for (const x of got) if (x[0] === "prod") { const m = per.get(x[1]) || [0, 0, 0, 0, 0]; m[x[2]] += x[3]; per.set(x[1], m) }
      const res = sum === 7
        ? `<div style="--c:#c0392b"><b>7!</b> ${esc(th.robber)} strikes: anyone holding more than 7 cards drops half, then ${esc(pl.name)} moves it.</div>`
        : (per.size ? [...per].map(([i, m]) => `<div style="--c:${col(i)}"><b>${esc(NAME(i))}</b> got ${esc(resList(m))}</div>`).join("") : `<div style="--c:#7a6a52">Nobody has anything on a ${sum}.</div>`)
          + got.filter(x => x[0] === "short").map(x => `<div style="--c:#7a6a52">The bank ran out of ${esc(RN(x[1]))}: nobody gets it.</div>`).join("");
      rollWin.innerHTML = `<div class="win"><div class="tb"><span>${esc(pl.name.toUpperCase())} ROLLS</span><button type="button" aria-label="Close">×</button></div>
        <div class="tray"><div class="slot">${die(a, 0)}</div><div class="slot">${die(b, 1)}</div></div>
        <p class="vs"><b class="sum">${a} + ${b} = ${sum}</b></p>
        <div class="res">${res}</div><p class="hint">Click to close.</p></div>`;
      rollWin.classList.remove("show"); void rollWin.offsetWidth; rollWin.classList.add("show");
      clearTimeout(rollT); rollT = setTimeout(hideRoll, 3800);
    }
    function yourTurn() {
      const scr = $("screen"); if (!scr) return;
      if (!turnEl) { turnEl = document.createElement("div"); turnEl.className = "yturn"; turnEl.setAttribute("role", "status"); scr.append(turnEl) }
      const c = v.players[o.seat].color;
      turnEl.innerHTML = v.phase === "sbp" ? `<b>BUILD NOW</b><small>Special building phase: build or buy, then press Done</small>` : v.phase === "draft" ? `<b>YOUR PICK</b><small>Choose your character</small>` : `<b>YOUR TURN</b><small>${v.phase === "setup" ? `Place a ${esc(th.piece.stall)}` : "Roll the dice"}</small>`;
      turnEl.style.setProperty("--c", c);
      turnEl.classList.remove("show"); void turnEl.offsetWidth; turnEl.classList.add("show");
      clearTimeout(turnT); turnT = setTimeout(() => turnEl.classList.remove("show"), 2200);
      [660, 880].forEach((f, i) => setTimeout(() => tone(f, .14, "triangle", .1), i * 120));
      if (document.hidden) {
        const t0 = document.title; let on = false; clearInterval(titleT);
        titleT = setInterval(() => { on = !on; document.title = on ? "● Your turn · Hexfield" : t0 }, 900);
        const stop = () => { if (!document.hidden) { clearInterval(titleT); document.title = t0; removeEventListener("visibilitychange", stop) } };
        addEventListener("visibilitychange", stop);
      }
    }
    /* ---------- popups over the board (the same windows as the Night Market) ----------
       the dock: a choice to make opens over the board instead of below the panel; ones that
       interrupt you (drop cards, take a card, a trade offer) dim the board. moments: big events
       (robbed, a title changes hands, a city) get a card at the top of the board. */
    let dock = null, momEl = null, momQ = [], momT = 0;
    function popEls() {
      const scr = $("screen"); if (!scr) return false;
      if (!dock || !scr.contains(dock)) {
        dock = document.createElement("div"); dock.className = "nmdock hxth" + (th.ui && th.ui.stripe ? " hxstripe" : ""); dock.hidden = true; dock.setAttribute("role", "dialog");
        dock.addEventListener("click", e => { const p = $("pGame"); if (p && p.onclick) p.onclick(e) });
        /* the pop-in plays once: later updates rebuild the window and must not replay it */
        dock.addEventListener("animationend", () => dock.classList.remove("in"));
        momEl = document.createElement("div"); momEl.className = "nmmom hxth";
        /* the theme colours the popups: their bar and accent */
        for (const el of [dock, momEl]) if (th.ui) { el.style.setProperty("--hd", th.ui.hd); el.style.setProperty("--facc", th.ui.acc); el.style.setProperty("--fac", th.ui.acc) } momEl.setAttribute("role", "status");
        momEl.addEventListener("click", nextMoment);
        scr.append(dock, momEl);
        new MutationObserver(() => { if ($("pGame").hidden) { dock.hidden = true; momQ = []; momEl.classList.remove("show") } }).observe($("pGame"), { attributes: true, attributeFilter: ["hidden"] });
        addEventListener("keydown", e => { if (e.key === "Escape" && dock && !dock.hidden) { const x = dock.querySelector(".dx"); if (x) x.click() } });
      }
      return true;
    }
    function showDock(html, title, urgent, close, wide) {
      if (!popEls()) return false;
      if (!html) { dock.hidden = true; dock._h = ""; return true }
      const was = !dock.hidden && dock._h;
      dock.classList.toggle("urgent", !!urgent); dock.classList.toggle("wide", !!wide);
      dock.style.setProperty("--pc", v.players[o.seat].color);
      const h = `<div class="dwin"><div class="dtb"><span class="hxdot"></span><b>${esc(title)}</b>${close ? `<button type="button" class="dx" data-x="${close}" aria-label="Close">×</button>` : ""}</div><div class="dbody">${html}</div></div>`;
      if (dock._h !== h) { dock.innerHTML = h; dock._h = h }
      dock.hidden = false;
      if (!was) {
        dock.classList.remove("in"); void dock.offsetWidth; dock.classList.add("in");
        const rc = $("screen").getBoundingClientRect(); if (rc.bottom < 80 || rc.top > innerHeight - 120) $("screen").scrollIntoView({ behavior: "smooth", block: "nearest" });
      }
      return true;
    }
    function moment(ic, t, d, col) {
      if (!popEls()) return;
      momQ.push({ ic, t, d, col }); if (momQ.length > 4) momQ.splice(1, momQ.length - 4);
      if (!momEl.classList.contains("show")) nextMoment();
    }
    function nextMoment() {
      clearTimeout(momT);
      const m = momQ.shift();
      if (!m) { momEl.classList.remove("show"); return }
      momEl.style.setProperty("--pc", m.col || "#f2c23a");
      momEl.innerHTML = `<div class="mwin"><span class="mic"><i class="fa-solid fa-${m.ic}" aria-hidden="true"></i></span><span><small>${esc(th.name)}</small><b>${esc(m.t)}</b>${m.d ? `<span>${m.d}</span>` : ""}</span></div>`;
      momEl.classList.remove("show"); void momEl.offsetWidth; momEl.classList.add("show");
      momT = setTimeout(nextMoment, momQ.length ? 1900 : 2900);
    }
    /* which log lines deserve a card: [icon, title, player whose colour it takes] */
    function momentOf(l) {
      const me = o.seat, nm = i => v.players[i] ? v.players[i].name : "";
      switch (l[0]) {
        case "steal": return l[2] === me ? ["hand", "Robbed!", l[1]] : l[1] === me ? ["hand-holding", "Got one!", l[1]] : null;
        case "robber": return [th.robberIcon || "feather-pointed", `${cap(th.robber)} moves`, l[1]];
        case "longest": return l[1] >= 0 ? ["route", `${th.longest}!`, l[1]] : null;
        case "army": return ["shield-halved", `${th.army}!`, l[1]];
        case "mono": return ["wind", `${th.cards.monopoly.n}!`, l[1]];
        case "build": return l[2] === "city" ? ["tower-observation", `New ${th.piece.city}`, l[1]] : null;
        case "trade": return ["handshake", "Trade done", l[1]];
        case "short": return ["triangle-exclamation", "The bank ran short", -1];
        case "omen": return ["cloud-sun", omenN({ id: l[1], r: l[2] }), -1];
        case "reveal": return ["binoculars", "Land ho!", l[1]];
        case "isle": return ["flag", "A new island!", l[1]];
        case "pirate": return ["skull-crossbones", `${cap(PIRATE)} moves`, l[1]];
        case "law": return ["landmark", l[4] ? "A new law" : "The law fails", -1];
        case "order": return ["scroll", "Order filled", l[1]];
        case "sig": return [X.ROLES[l[2]].icon, charN(l[2]) + "!", l[1]];
      }
      return null;
    }
    const chipsOf = arr => arr.map((n, r) => n ? chip(r, n) : "").join(" ") || "nothing";
    const step = (n, t) => `<p class="lbl"><b>${n}</b> ${t}</p>`;
    /* a resource as a little card: tap it. n: the number on it; tag: a small badge (a dock rate...) */
    const tcard = (r, n, attrs, opts) => { opts = opts || {}; return `<button type="button" class="tcard${opts.on ? " on" : ""}${opts.dim ? " dim" : ""}" style="--c:${th.res[r].c}" ${attrs || ""} ${opts.off ? "disabled" : ""} title="${esc(RN(r))}">${ICO(r)}${n != null ? `<b>${n}</b>` : ""}<span${RN(r).length > 8 ? ' class="lg"' : ""}>${esc(RN(r))}</span>${opts.tag ? `<i>${opts.tag}</i>` : ""}</button>` };
    /* a pile of cards for an offer: 2 Stone + 1 Feathers */
    const pile = (arr, rm) => arr.some(Boolean) ? arr.map((n, r) => n ? tcard(r, n, rm ? `data-${rm}="${r}"` : "", { tag: rm ? "×" : "" }) : "").join("") : `<span class="tempty">nothing yet</span>`;

    addEventListener("keydown", e => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z" && v && v.canUndo && !/INPUT|SELECT|TEXTAREA/.test((e.target.tagName || ""))) { e.preventDefault(); act({ k: "undo" }); mode = null } });

    function receive(view, lines, away) {
      /* what arrives from the host is shown as text only; colours must be plain #rrggbb */
      for (const p of view.players) { p.color = /^#[0-9a-f]{6}$/i.test(p.color) ? p.color : "#888888"; p.name = String(p.name).slice(0, 14) }
      v = view; awayList = Array.isArray(away) ? away.filter(Number.isInteger) : [];
      const prevTurn = lastTurn; lastTurn = v.phase === "over" ? -1 : v.turn;
      if (prevTurn !== lastTurn) err = "";   /* an old error doesn't carry into someone else's turn */
      let rolled = null; const got = [];
      for (const l of lines || []) {
        if (l[0] === "roll") { HexBoard.roll(l[2], l[3]); clatter(); rolled = l; got.length = 0 }
        else if (rolled && (l[0] === "prod" || l[0] === "short")) got.push(l);
        else if (l[0] === "build") tone(l[2] === "road" ? 520 : 660, .12);
        else if (l[0] === "win") [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, .2, "square", .07), i * 130));
        const w = words(l); if (w) log.push(w);
        const m = w && v.phase !== "setup" && momentOf(l); if (m) moment(m[0], m[1], w, m[2] >= 0 && v.players[m[2]] ? v.players[m[2]].color : null);
      }
      if (log.length > 120) log = log.slice(-120);
      if (v.phase !== "discard" || !v.discard[o.seat]) pickRes = pickRes && pickRes.kind === "discard" ? null : pickRes;
      if (pickRes && pickRes.kind === "vote" && (!v.vote || v.vote.mine || v.vote.id !== pickRes.id)) pickRes = null;
      if (pickRes && pickRes.kind === "pick3" && (v.turn !== o.seat || v.phase !== "main" || v.ordered)) pickRes = null;
      if (pickRes && pickRes.kind === "gold" && (v.phase !== "gold" || !v.gold || !v.gold[o.seat])) pickRes = null;
      if (v.turn !== o.seat || v.phase !== "main") moveFrom = null;
      if (v.turn !== o.seat || (v.phase !== "main" && v.phase !== "sbp")) mode = null;
      render();
      if (rolled) showRoll(rolled, got);
      /* your turn: a pop-up on the board, a chime, and the tab title if you're looking elsewhere */
      if (v.turn === o.seat && prevTurn !== o.seat && v.phase !== "over") yourTurn();
    }
    let lastTurn;
    function error(m) { err = m; render() }

    /* ---------- the panel ---------- */
    function render() {
      if (!v) return;
      HexBoard.show(v, th); HexBoard.update(v, highlights());
      const me = v.players[o.seat], myTurn = v.turn === o.seat, cur = v.players[v.turn];
      /* status */
      let st = "", sub = "";
      if (v.phase === "over") st = v.winner === o.seat ? `You win with ${v.players[v.winner].vp} ${th.vp}!` : `${esc(v.players[v.winner].name)} wins with ${v.players[v.winner].vp} ${th.vp}`;
      else if (v.phase === "setup") st = myTurn ? (v.setup.need === "stall" ? `Place a ${th.piece.stall} (round ${v.setup.round})` : `Place a ${th.piece.road} next to it`) : `${esc(cur.name)} is placing a ${th.piece[v.setup.need]}…`, sub = myTurn ? "Click a glowing spot on the board." + (v.setup.round === 2 && v.setup.need === "stall" ? " This one pays out its islands straight away." : "") : "";
      else if (v.phase === "roll") st = myTurn ? "Your turn: roll the dice" : `${esc(cur.name)}'s turn`;
      else if (v.phase === "discard") st = v.discard[o.seat] ? `${th.robber} is coming! Drop ${v.discard[o.seat]} cards` : "Waiting for players to drop cards…";
      else if (v.phase === "robber") st = myTurn ? (v.sea ? `Move ${th.robber} (on land) or ${esc(PIRATE)} (at sea): click a tile` : `Move ${th.robber}: click an island`) : `${esc(cur.name)} is moving ${th.robber}${v.sea ? " or " + esc(PIRATE) : ""}…`;
      else if (v.phase === "gold") st = v.gold && v.gold[o.seat] ? `Pick ${v.gold[o.seat]} from the ${esc((th.tile.gold || { n: "gold field" }).n)}` : "Waiting for gold to be picked…";
      else if (v.phase === "steal") st = myTurn ? "Take a card from…" : `${esc(cur.name)} is picking who to take a card from…`;
      else if (v.phase === "roads") st = myTurn ? `Place ${v.freeRoads} free ${v.freeRoads === 1 ? th.piece.road : th.pieces.road}` : `${esc(cur.name)} is building bridges…`;
      else if (v.phase === "sbp") { const fromN = esc(v.players[v.sbp.from].name), nextN = esc(v.players[(v.sbp.from + 1) % v.n].name); st = myTurn ? (mode ? `Click a glowing spot to build a ${th.piece[mode]}` : "Your building phase: build or buy, then press Done") : `${esc(cur.name)} is building between turns…`; sub = `Special building phase: after ${fromN}'s turn, everyone else may build in turn before ${nextN} plays (no trading or cards).` }
      else if (v.phase === "draft") st = myTurn ? `${esc(expN("guilds"))}: pick your character` : `${esc(cur.name)} is picking a character…`, sub = "Last seat picks first. Everyone's character is public.";
      else if (v.phase === "propose") st = myTurn ? `${esc(expN("council"))}: put a law to the vote` : `${esc(cur.name)} is choosing a law to put to the vote…`;
      else if (v.phase === "vote") st = v.vote && v.vote.mine ? `You voted. Waiting for ${v.n - v.vote.voted.length} more…` : `${esc(expN("council"))}: vote on “${esc(lawN(v.vote.law))}”`, sub = "Spend cards to vote (1 card = 1 vote, they go to the bank). Votes are secret until everyone has voted.";
      else if (v.phase === "main") st = myTurn ? (mode ? `Click a glowing spot to build a ${th.piece[mode]}` : "Build, trade, or end your turn") : `${esc(cur.name)}'s turn`;
      if (v.dice && v.phase !== "setup") sub = sub || `Last roll: ${v.dice[0]} + ${v.dice[1]} = ${v.dice[0] + v.dice[1]}`;
      if (awayList.length) sub += ` · ${awayList.map(i => esc(v.players[i].name)).join(", ")} left; their turns play themselves.`;
      setHTML($("gStatus"), `${st}${sub || err ? `<small>${err ? `<b style="color:#a01e10">${esc(err)}</b> ` : ""}${sub}</small>` : ""}`);
      /* players */
      setHTML($("gPlayers"), v.players.map((p, i) => `<div class="gp${i === v.turn && v.phase !== "over" ? " turn" : ""}"><span class="dot" style="background:${esc(p.color)}"></span>
        <span><b>${esc(p.name)}</b>${i === o.seat ? " (you)" : ""}<br><span class="st">${p.vp} ${th.vp} · ${p.cards} card${p.cards === 1 ? "" : "s"} · ${p.devs} ${th.cards_}${p.knights ? ` · ${p.knights} ${th.cards.knight.n}s` : ""}</span>
        ${p.ch ? ` <span class="badge" title="${esc(W(X.ROLES[p.ch].p))}">${esc(charN(p.ch))}${p.sig ? "" : " ★"}</span>` : ""}${p.ovp ? ` <span class="badge">${p.ovp} from orders</span>` : ""}${p.ivp ? ` <span class="badge">+${p.ivp} islands</span>` : ""}${v.longest.p === i ? ` <span class="badge">${th.longest}</span>` : ""}${v.army.p === i ? ` <span class="badge">${th.army}</span>` : ""}${awayList.includes(i) ? ' <span class="badge">away</span>' : ""}</span></div>`).join(""));
      /* hand */
      setHTML($("gHand"), me.res.map((n, r) => `<div class="rc" style="background:${th.res[r].c}" title="${esc(RN(r))}: ${esc(th.res[r].d)}">${ICO(r)}<b>${n}</b>${esc(RN(r))}</div>`).join(""));
      /* wind cards */
      const canPlay = d => !d.fresh && d.k !== "vp" && !v.devPlayed && myTurn && (v.phase === "main" || (v.phase === "roll" && d.k === "knight"));
      /* each wind card: what it does, and why it can't be played yet if it can't */
      const DICON = th.cardIcons || { knight: "shield-halved", roads: "bridge", plenty: "wind", monopoly: "tornado", vp: "landmark" };
      const why = d => d.fresh ? "Next turn" : !myTurn ? "On your turn" : v.devPlayed ? "1 per turn" : v.phase === "roll" ? "Roll first" : v.phase !== "main" ? "Not now" : "";
      const whyLong = { "Next turn": "You bought it this turn: it can be played from your next turn.", "On your turn": "Wind cards are played on your own turn.", "1 per turn": "You've already played a wind card this turn.", "Roll first": "Roll the dice first (only a rider can be played before rolling).", "Not now": "Finish what you're doing first." };
      setHTML($("gDevs"), (me.dev || []).map(d => { const ok = canPlay(d), w = ok ? "" : why(d); return `<div class="dv k-${d.k}${d.fresh ? " fresh" : ""}"><span class="dvi"><i class="fa-solid fa-${DICON[d.k] || "wind"}" aria-hidden="true"></i></span><span class="dvt"><b>${esc(th.cards[d.k].n)}${d.fresh ? ` <em class="dnew">NEW</em>` : ""}</b><small>${esc(th.cards[d.k].d)}</small></span>${d.k === "vp" ? `<span class="dvs">Counts for ${esc(th.vp)}</span>` : `<button class="btn sm${ok ? "" : " ghost"}" data-play="${d.k}" ${ok ? "" : `disabled title="${esc(whyLong[w] || "")}"`}>${ok ? "Play" : esc(w || "Not now")}</button>`}</div>` }).join(""));
      /* turn buttons */
      const A = [];
      if (v.phase === "over") {
        if (o.host) A.push(`<button class="btn" data-x="back">Back to the lobby</button>`);
        A.push(`<button class="btn ghost" data-x="leave">${o.host ? "Close the table" : "Leave the table"}</button>`);
      } else {
        const rollOk = myTurn && v.phase === "roll", mainOk = myTurn && v.phase === "main", sbpOk = myTurn && v.phase === "sbp";
        A.push(`<button class="btn${rollOk ? "" : " ghost"}" data-x="roll" ${rollOk ? "" : "disabled"}><i class="fa-solid fa-dice" aria-hidden="true"></i> Roll</button>`);
        A.push(`<button class="btn sm ghost" data-x="trade" aria-pressed="${!!(pickRes && pickRes.kind === "trade")}" ${mainOk ? "" : "disabled"}>Trade</button>`);
        A.push(sbpOk ? `<button class="btn sm red" data-x="pass">Done building</button>` : `<button class="btn sm red" data-x="end" ${mainOk ? "" : "disabled"}>End turn</button>`);
        if (myTurn && (v.phase === "main" || v.phase === "sbp" || v.phase === "setup" || v.phase === "roads")) A.push(`<button class="btn sm ghost" data-x="undo" title="Take back your last build (Ctrl+Z)" ${v.canUndo ? "" : "disabled"}><i class="fa-solid fa-rotate-left" aria-hidden="true"></i> Undo build</button>`);
      }
      setHTML($("gActs"), A.join(""));
      /* the build menu is always open, so everyone can plan: costs, what you can afford, and pieces left */
      const L = v.legal, mainOk = myTurn && (v.phase === "main" || v.phase === "sbp");
      const chips = c => c.map((n, r) => n ? chip(r, n) : "").join("");
      const row = (key, label, cost, left, total, can, data) => {
        const afford = has(me.res, cost);
        return `<div class="bm${afford ? " ok" : ""}"><button class="btn sm${mode === key ? "" : " ghost"}" ${data} aria-pressed="${mode === key}" ${can ? "" : "disabled"}>${label}</button>
          <span class="bc">${chips(cost)}</span><span class="bl">${left}${total ? ` of ${total}` : ""} left</span></div>`;
      };
      const C = v.cost || R.COST, fr = me.free || {};
      const freeNote = [fr.stall ? `${fr.stall} free ${esc(th.piece.stall)}` : "", fr.city ? `${fr.city} free ${esc(th.piece.city)} upgrade` : "", fr.ore ? `next ${esc(th.piece.city)}: no ${esc(RN(3))}` : "", fr.coast ? `a ${esc(th.piece.stall)} by the coast, no ${esc(th.piece.road)} needed` : ""].filter(Boolean).join(" · ");
      setHTML($("gBuild"), `<h3 class="gh">Build <small>${mainOk ? "pick one, then click a glowing spot" : myTurn ? "" : "on your turn"}</small></h3>
        ${freeNote ? `<p class="note" style="margin:0 0 6px"><b>Ready to use:</b> ${freeNote}</p>` : ""}
        ${row("road", cap(th.piece.road), C.road, me.left.road, R.SUPPLY.road, mainOk && L.road.length > 0, 'data-mode="road"')}
        ${row("stall", cap(th.piece.stall), C.stall, me.left.stall, R.SUPPLY.stall, mainOk && L.stall.length > 0, 'data-mode="stall"')}
        ${row("city", cap(th.piece.city) + ` <small>(upgrades ${esc(an(th.piece.stall))})</small>`, C.city, me.left.city, R.SUPPLY.city, mainOk && L.city.length > 0, 'data-mode="city"')}
        ${v.sea ? row("ship", cap(SHIP) + ` <small>(on the ${esc((th.exp && th.exp.sea) || "sea")})</small>`, C.ship, me.left.ship, R.SUPPLY.ship, mainOk && (L.ship || []).length > 0, 'data-mode="ship"') : ""}
        ${row("dev", cap(th.card), C.dev, v.deck, 0, mainOk && has(me.res, C.dev) && v.deck > 0, 'data-x="buy"')}
        ${v.sea ? `<div class="bm"><button class="btn sm${mode === "move" ? "" : " ghost"}" data-mode="move" aria-pressed="${mode === "move"}" ${myTurn && v.phase === "main" && L.moves && Object.keys(L.moves).length ? "" : "disabled"}>Move ${esc(an(SHIP))}</button><span class="bc"><small>${v.shipMoved ? "moved this turn" : mode === "move" ? (moveFrom == null ? "click the one at the open end of a line" : "now click where it goes") : "once a turn: the one at the open end of a line"}</small></span><span class="bl"></span></div>` : ""}`);
      renderExp(me, myTurn);
      /* prompts */
      const P = prompt(me, myTurn);
      if (P && showDock(P.html, P.title, P.urgent, P.close, P.wide)) setHTML($("gPrompt"), `<p class="note"><i class="fa-solid fa-arrow-up-right-from-square" aria-hidden="true"></i> Make your choice in the window over the board.</p>`);
      else { showDock(""); setHTML($("gPrompt"), "") }
      setHTML($("gLog"), log.slice(-40).reverse().map(l => `<li>${l}</li>`).join(""));
    }

    /* ---------- the expansions strip: this round's omen, the orders, the laws, your character ---------- */
    function renderExp(me, myTurn) {
      const E = v.exp || {}, el = $("gExp");
      if (!E.orders && !E.omens && !E.council && !E.guilds) { el.hidden = true; return }
      el.hidden = false;
      const card = (title, sub, body) => `<div class="xcard"><h4><span>${esc(title)}</span>${sub ? `<small>${sub}</small>` : ""}</h4><div class="xb">${body}</div></div>`;
      const out = [];
      if (E.omens) {
        const O = v.omen || {};
        out.push(card(expN("omens"), "one round each", O.cur ? `<p><span class="xn">Now: ${esc(omenN(O.cur))}</span><br>${esc(omenD(O.cur))}</p><p class="xsm"><b>Next round:</b> ${esc(omenN(O.next))}. ${esc(omenD(O.next))}</p>` : `<p class="xsm">The first omen comes when the first round starts.</p>`));
      }
      if (E.orders && v.orders) {
        const can = myTurn && v.phase === "main" && !v.ordered;
        out.push(card(expN("orders"), `${v.ordered ? "done this turn" : "one per turn"} · ${v.orders.left} left`, v.orders.row.map((ord, i) => {
          if (!ord) return "";
          const why = v.orders.why[i], afford = has(me.res, ord.cost), ok = can && !why && afford;
          return `<div class="xorder${why ? " no" : ""}"><span>${chipsOf(ord.cost)}</span><button class="btn sm${ok ? "" : " ghost"}" data-fulfil="${i}" ${ok ? "" : `disabled title="${esc(why || (afford ? "On your turn, after rolling" : "You don't have the cards"))}"`}>Fill</button><span class="xrw">→ <b>${esc(rwN(ord))}</b>${ord.cond ? ` <span class="xsm">(${esc(W(X.ORDER_COND[ord.cond]))})</span>` : ""}</span></div>`;
        }).join("") + `<p class="xsm" style="margin:4px 0 0">At most 2 ${esc(th.vp)} each from orders. ${v.target} ${esc(th.vp)} to win.</p>`));
      }
      if (E.council) {
        const lv = v.lastVote;
        out.push(card(expN("council"), "laws in force (max 2)", (v.laws.length ? v.laws.map(id => `<div class="xlaw"><span class="xn">${esc(lawN(id))}</span><br><span class="xsm">${esc(lawD(id))}</span></div>`).join("") : `<p class="xsm">No laws yet. After every 7 the roller puts one to the vote.</p>`)
          + (lv ? `<p class="xsm" style="margin:4px 0 0">Last vote: “${esc(lawN(lv.law))}” ${lv.pass ? "passed" : "failed"} ${lv.yes}–${lv.no}${Object.keys(lv.who).length ? ` (${Object.entries(lv.who).map(([p, b]) => `${esc(v.players[p].name)} ${b.n} ${b.side}`).join(", ")})` : ""}.</p>` : "")));
      }
      if (E.guilds) {
        const mine = me.ch, R0 = mine && X.ROLES[mine];
        const sigOk = mine && !me.sig && myTurn && (mine === "gambler" ? v.canReroll : v.phase === "main");
        const others = v.players.filter((p, i) => i !== o.seat && p.ch).map(p => `<span title="${esc(W(X.ROLES[p.ch].p))}">${esc(p.name)}: ${esc(charN(p.ch))}${p.sig ? "" : " ★"}</span>`).join("");
        out.push(card(expN("guilds"), mine ? (me.sig ? "move used" : "★ move ready") : "", mine ? `<div class="xchar" style="--pc:${esc(me.color)}"><span class="xi"><i class="fa-solid fa-${R0.icon}" aria-hidden="true"></i></span><div><p><span class="xn">${esc(charN(mine))}</span> <span class="xsm">${esc(charF(mine))}</span></p><p>${esc(W(R0.p))}</p><p class="xsm"><b>★ ${me.sig ? "Used:" : "Once per game:"}</b> ${esc(W(R0.s).replace(/^Once per game: /, ""))}</p>${me.sig ? "" : `<button class="btn sm${sigOk ? "" : " ghost"}" data-x="sig" ${sigOk ? "" : `disabled title="${mine === "gambler" ? "Straight after your own roll" : "On your turn, after rolling"}"`}>★ Use it</button>`}</div></div>${others ? `<div class="xchips" style="margin-top:6px">${others}</div>` : ""}` : `<p class="xsm">Characters are drafted before the first ${esc(th.piece.stall)} is placed.</p>`));
      }
      setHTML(el, out.join(""));
    }
    /* picking cards: tap a card to add one, tap a picked card to put it back (the same cards as the trade window).
       max: how many of each you can take (your hand or the bank); the limit on the total comes from capOf() */
    const capOf = () => !pickRes ? null : pickRes.kind === "discard" ? (v.discard[o.seat] || 0) : pickRes.kind === "plenty" ? 2 : pickRes.kind === "pick3" ? 3 : pickRes.kind === "gold" ? pickRes.n : null;
    function steppers(key, vals, max) {
      const cap = capOf(), full = cap != null && total(vals) >= cap, left = r => (max || v.bank)[r] - vals[r];
      return `<div class="trow">${[0, 1, 2, 3, 4].map(r => tcard(r, left(r), `data-pa="${r}"`, { off: full || left(r) <= 0 })).join("")}</div>
        <p class="note" style="margin:6px 0 4px">Picked${cap != null ? ` (${total(vals)}/${cap})` : ` (${total(vals)})`}: tap one to put it back.</p><div class="tpile">${pile(vals, "pr")}</div>`;
    }
    /* each choice: { title (the window's bar), html, urgent (dims the board), close (what × does) } */
    function prompt(me, myTurn) {
      const dot = i => `<span class="hxpd" style="background:${esc(v.players[i].color)}"></span>`;
      /* Far Reaches: a gold field pays what you pick */
      if (v.phase === "gold" && v.gold && v.gold[o.seat]) {
        const n = Math.min(v.gold[o.seat], total(v.bank));
        if (!pickRes || pickRes.kind !== "gold") pickRes = { kind: "gold", a: [0, 0, 0, 0, 0], n };
        const got = total(pickRes.a);
        return { title: (th.tile.gold || { n: "Gold field" }).n, urgent: true, html: `<div class="pick"><h3>Pick ${n} resource${n === 1 ? "" : "s"}</h3><p class="note">Your building by the ${esc((th.tile.gold || { n: "gold field" }).n)} pays anything you like.</p>${step(1, `Pick ${n} (${got}/${n})`)}${steppers("a", pickRes.a, v.bank)}<p style="margin:8px 0 0"><button class="btn sm" data-x="gold" ${got === n ? "" : "disabled"}>Take them</button></p></div>` };
      }
      /* Guild Masters: the draft (everyone sees the offer; the player whose pick it is clicks one) */
      if (v.phase === "draft" && v.draft) {
        const picked = v.players.filter(p => p.ch).map(p => `${dot(p.seat)}${esc(p.name)}: <b>${esc(charN(p.ch))}</b>`).join(" · ");
        return { title: `${expN("guilds")}: ${myTurn ? "pick your character" : v.players[v.turn].name + " is picking"}`, urgent: myTurn, wide: true, html: `<div class="pick"><p class="note">Each has a power that's always on and a ★ move you can use once per game. Last seat picks first.</p><div class="xdraft">${v.draft.offer.map(c => { const R0 = X.ROLES[c]; return `<button type="button" data-pickc="${c}" ${myTurn ? "" : "disabled"}><span class="xi"><i class="fa-solid fa-${R0.icon}" aria-hidden="true"></i></span><span><b>${esc(charN(c))}</b><span class="xsm">${esc(charF(c))}</span><br>${esc(W(R0.p))}<br><span class="xsm">★ once per game: ${esc(W(R0.s).replace(/^Once per game: /, ""))}</span></span></button>` }).join("")}</div>${picked ? `<p class="note" style="margin-top:8px">${picked}</p>` : ""}</div>` };
      }
      /* the Council: the roller picks one of two laws */
      if (v.phase === "propose" && myTurn && v.propose && v.propose.opts) return { title: expN("council"), urgent: true, html: `<div class="pick"><h3>Put a law to the vote</h3><p class="note">Everyone then votes in secret by spending cards. At most 2 laws are in force; a third replaces the oldest.</p><div class="xdraft">${v.propose.opts.map((id, i) => `<button type="button" data-law="${i}"><span class="xi"><i class="fa-solid fa-landmark" aria-hidden="true"></i></span><span><b>${esc(lawN(id))}</b>${esc(lawD(id))}</span></button>`).join("")}</div></div>` };
      /* the vote */
      if (v.phase === "vote" && v.vote) {
        const V = v.vote, law = `<p><b>“${esc(lawN(V.law))}”</b>: ${esc(lawD(V.law))}</p>${v.laws.length >= 2 ? `<p class="note">If it passes it replaces “${esc(lawN(v.laws[0]))}”.</p>` : ""}`;
        if (V.mine) return { title: expN("council"), html: `<div class="pick">${law}<p class="note">You voted <b>${V.mine.side}</b> with ${V.mine.n} card${V.mine.n === 1 ? "" : "s"}. Waiting for ${v.n - V.voted.length} more (the vote closes after 45 seconds).</p></div>` };
        if (!pickRes || pickRes.kind !== "vote") pickRes = { kind: "vote", id: V.id, side: null, a: [0, 0, 0, 0, 0] };
        const n = total(pickRes.a);
        return { title: `${expN("council")}: vote`, urgent: true, html: `<div class="pick">${law}${step(1, "Yes or no?")}<div class="xvote"><button class="btn sm ghost" data-vside="yes" aria-pressed="${pickRes.side === "yes"}">Yes</button><button class="btn sm ghost" data-vside="no" aria-pressed="${pickRes.side === "no"}">No</button></div>${step(2, `Spend cards: each is 1 vote (${n})`)}${steppers("a", pickRes.a, me.res)}<p class="note">Votes stay secret until everyone has voted. Spent cards go to the bank. Ties fail.</p><p style="margin:8px 0 0"><button class="btn sm" data-x="vote" ${pickRes.side ? "" : "disabled"}>Vote ${pickRes.side || "…"} with ${n} card${n === 1 ? "" : "s"}</button></p></div>` };
      }
      /* Commissions: choose the 3 resources an order pays */
      if (pickRes && pickRes.kind === "pick3") {
        const n = total(pickRes.a), ord = v.orders.row[pickRes.i];
        return { title: expN("orders"), close: "close", html: `<div class="pick"><h3>Pay ${esc(resList(ord.cost))}, take 3 resources</h3>${step(1, `Pick 3 (${n}/3)`)}${steppers("a", pickRes.a, v.bank)}<p style="margin:8px 0 0"><button class="btn sm" data-x="pick3" ${n === 3 ? "" : "disabled"}>Fill the order</button> <button class="btn sm ghost" data-x="close">Cancel</button></p></div>` };
      }
      /* drop cards */
      if (v.phase === "discard" && v.discard[o.seat]) {
        if (!pickRes || pickRes.kind !== "discard") pickRes = { kind: "discard", a: [0, 0, 0, 0, 0] };
        const need = v.discard[o.seat], got = total(pickRes.a);
        return { title: `${cap(th.robber)} is coming!`, urgent: true, html: `<div class="pick"><h3>Drop ${need} cards</h3><p class="note">A 7 was rolled: anyone holding more than ${v.handLimit || 7} cards drops half of them.</p>${step(1, `Pick ${need} cards to drop (${got}/${need})`)}${steppers("a", pickRes.a, me.res)}<p style="margin:8px 0 0"><button class="btn sm" data-x="discard" ${got === need ? "" : "disabled"}>Drop ${need}</button></p></div>` };
      }
      if (myTurn && v.phase === "steal") return { title: "Take a card", urgent: true, html: `<div class="pick"><h3>Take a card from a neighbour</h3><p class="note">These players have a ${esc(th.piece.stall)} or ${esc(th.piece.city)} next to ${esc(th.robber)}'s island. You take one of their cards at random.</p>${step(1, "Who from?")}<div class="row">${v.steal.map(i => `<button class="btn sm ghost" data-steal="${i}">${dot(i)}${esc(v.players[i].name)} <small>${v.players[i].cards} cards</small></button>`).join("")}</div></div>` };
      if (pickRes && pickRes.kind === "plenty") return { title: th.cards.plenty.n, close: "close", html: `<div class="pick"><h3>${esc(th.cards.plenty.n)}: take two resources</h3><p class="note">${esc(th.cards.plenty.d)}</p>${step(1, `Pick two (${total(pickRes.a)}/2)`)}${steppers("a", pickRes.a)}<p style="margin:8px 0 0"><button class="btn sm" data-x="plenty" ${total(pickRes.a) === 2 ? "" : "disabled"}>Take them</button> <button class="btn sm ghost" data-x="close">Cancel</button></p></div>` };
      if (pickRes && pickRes.kind === "monopoly") return { title: th.cards.monopoly.n, close: "close", html: `<div class="pick"><h3>${esc(th.cards.monopoly.n)}: name a resource</h3><p class="note">${esc(th.cards.monopoly.d)}</p>${step(1, "Which resource?")}<div class="row">${[0, 1, 2, 3, 4].map(r => `<button class="btn sm ghost" data-mono="${r}"><span class="cc" style="background:${th.res[r].c}">${esc(RN(r))}</span></button>`).join("")}</div><p style="margin:8px 0 0"><button class="btn sm ghost" data-x="close">Cancel</button></p></div>` };
      /* a trade offer on the table */
      const t = v.trade;
      if (t) {
        const from = v.players[t.from];
        if (t.from === o.seat) {
          const rows = v.players.map((p, i) => i === o.seat ? "" : `<li>${dot(i)}<b>${esc(p.name)}</b>: ${t.resp[i] === 1 ? `accepts! <button class="btn sm" data-with="${i}">Trade with ${esc(p.name)}</button>` : t.resp[i] === -1 ? "no thanks" : "thinking…"}</li>`).join("");
          return { title: "Your offer", close: "cancel", html: `<div class="pick"><h3>Waiting for answers</h3><div class="tdeal"><div><small>You give</small><div class="tpile">${pile(t.give)}</div></div><i class="fa-solid fa-right-left" aria-hidden="true"></i><div><small>You get</small><div class="tpile">${pile(t.want)}</div></div></div><ul class="who">${rows}</ul><p style="margin:8px 0 0"><button class="btn sm ghost" data-x="cancel">Take the offer back</button></p></div>` };
        }
        const mine = t.resp[o.seat], can = has(me.res, t.want);
        return { title: "A trade offer", urgent: mine == null, html: `<div class="pick"><h3>${dot(t.from)}${esc(from.name)} wants to trade</h3><div class="tdeal"><div><small>You get</small><div class="tpile">${pile(t.give)}</div></div><i class="fa-solid fa-right-left" aria-hidden="true"></i><div><small>You give <em>(you have ${t.want.map((n, r) => n ? `${me.res[r]} ${esc(RN(r))}` : "").filter(Boolean).join(", ")})</em></small><div class="tpile">${pile(t.want)}</div></div></div>${mine == null ? `<div class="row"><button class="btn sm" data-x="accept" ${can ? "" : "disabled"}>Accept</button><button class="btn sm ghost" data-x="decline">No thanks</button></div>${can ? "" : `<p class="note">You don't have those cards.</p>`}` : `<p class="note"><b>${mine === 1 ? "You accepted." : "You said no."}</b> ${mine === 1 ? "Waiting for them to pick who they trade with." : ""}</p>`}</div>` };
      }
      /* trade window: two tabs, cards you tap */
      if (myTurn && v.phase === "main" && pickRes && pickRes.kind === "trade") {
        const T = pickRes, rates = v.rates;
        const tabs = `<div class="ttabs" role="tablist"><button type="button" role="tab" data-tab="players" aria-selected="${T.tab === "players"}"><i class="fa-solid fa-people-arrows" aria-hidden="true"></i> With players</button><button type="button" role="tab" data-tab="bank" aria-selected="${T.tab === "bank"}"><i class="fa-solid fa-building-columns" aria-hidden="true"></i> With ${esc(th.bank)}</button></div>`;
        if (T.tab === "bank") {
          /* your docks, then pick what to give (with its rate) and what to get */
          const docks = [...new Set(rates.map((n, r) => n === 2 ? `2:1 ${RN(r)}` : n === 3 ? "3:1 any" : "").filter(Boolean))];
          const g = T.bg, rate = g != null ? rates[g] : 0, times = g != null && T.bt != null ? Math.floor(me.res[g] / rate) : 0;
          const ok = g != null && T.bt != null && me.res[g] >= rate && v.bank[T.bt] > 0;
          return { title: "Trade", close: "close", wide: true, html: `<div class="pick">${tabs}<p class="note">Give several of one kind, get 1 of any other. The usual rate is <b>4:1</b>; a ${esc(th.port)} touching one of your ${esc(th.pieces.stall)} or ${esc(th.pieces.city)} makes it cheaper. ${docks.length ? `Your ${esc(th.port)}s: <b>${esc(docks.join(", "))}</b>.` : `You have no ${esc(th.port)}s yet.`}</p>
            ${step(1, "Give")}<div class="trow">${[0, 1, 2, 3, 4].map(r => tcard(r, me.res[r], `data-bg="${r}"`, { on: g === r, off: me.res[r] < rates[r], tag: `${rates[r]}:1` })).join("")}</div>
            ${step(2, "Get 1")}<div class="trow">${[0, 1, 2, 3, 4].map(r => tcard(r, null, `data-bt="${r}"`, { on: T.bt === r, off: r === g || !v.bank[r], tag: v.bank[r] ? `${v.bank[r]} left` : "none left" })).join("")}</div>
            <div class="tgo"><button class="btn" data-x="bank" ${ok ? "" : "disabled"}>${g != null && T.bt != null ? `Trade ${rate} ${esc(RN(g))} for 1 ${esc(RN(T.bt))}` : "Pick what to give and get"}</button>${ok && times > 1 ? `<small>You can do this ${times} times.</small>` : ""}</div></div>` };
        }
        const can = total(T.give) && total(T.want);
        return { title: "Trade", close: "close", wide: true, html: `<div class="pick">${tabs}<p class="note">${(v.laws || []).includes("curfew") ? `<b>${esc(lawN("curfew"))}</b> is in force: no trading between players right now. The bank is open.` : "Build an offer, then send it to the table. Everyone sees it; you choose who to trade with from those who accept."}</p>
          ${step(1, "Tap your cards to give")}<div class="trow">${me.res.map((n, r) => tcard(r, n - T.give[r], `data-tg="${r}"`, { off: n - T.give[r] <= 0 || T.want[r] > 0 })).join("")}</div>
          ${step(2, "Tap what you want")}<div class="trow">${[0, 1, 2, 3, 4].map(r => tcard(r, null, `data-tw="${r}"`, { off: T.give[r] > 0 })).join("")}</div>
          <div class="tdeal"><div><small>You give</small><div class="tpile">${pile(T.give, "tgr")}</div></div><i class="fa-solid fa-right-left" aria-hidden="true"></i><div><small>You want</small><div class="tpile">${pile(T.want, "twr")}</div></div></div>
          <div class="tgo"><button class="btn" data-x="offer" ${can ? "" : "disabled"}>Offer it to the table</button>${total(T.give) || total(T.want) ? `<button class="btn sm ghost" data-x="tclear">Clear</button>` : ""}</div></div>` };
      }
      return null;
    }

    /* clicks in the panel */
    $("pGame").onclick = e => {
      const b = e.target.closest("button"); if (!b || b.disabled || !v) return;
      unlock();
      const d = b.dataset;
      if (d.mode) { mode = mode === d.mode ? null : d.mode; moveFrom = null; render(); return }
      if (d.pa != null && pickRes && pickRes.a) { const cap = capOf(); if (cap != null && total(pickRes.a) >= cap) return; pickRes.a[+d.pa]++; render(); return }
      if (d.pr != null && pickRes && pickRes.a) { pickRes.a[+d.pr] = Math.max(0, pickRes.a[+d.pr] - 1); render(); return }
      if (d.play) {
        if (d.play === "plenty") pickRes = { kind: "plenty", a: [0, 0, 0, 0, 0] };
        else if (d.play === "monopoly") pickRes = { kind: "monopoly" };
        else act({ k: "play", card: d.play });
        render(); return;
      }
      if (d.steal) { act({ k: "steal", p: +d.steal }); return }
      if (d.pickc) { act({ k: "pick", c: d.pickc }); return }
      if (d.law != null) { act({ k: "propose", i: +d.law }); return }
      if (d.vside) { pickRes.side = d.vside; render(); return }
      if (d.fulfil != null) { const ord = v.orders.row[+d.fulfil]; if (ord && ord.rw === "pick3") { pickRes = { kind: "pick3", i: +d.fulfil, a: [0, 0, 0, 0, 0] }; render() } else act({ k: "fulfil", i: +d.fulfil }); return }
      /* the trade window */
      if (pickRes && pickRes.kind === "trade") {
        const T = pickRes;
        if (d.tab) { T.tab = lastTab = d.tab; render(); return }
        if (d.tg != null) { T.give[+d.tg]++; render(); return }
        if (d.tgr != null) { T.give[+d.tgr] = Math.max(0, T.give[+d.tgr] - 1); render(); return }
        if (d.tw != null) { T.want[+d.tw]++; render(); return }
        if (d.twr != null) { T.want[+d.twr] = Math.max(0, T.want[+d.twr] - 1); render(); return }
        if (d.bg != null) { T.bg = +d.bg; if (T.bt === T.bg) T.bt = null; render(); return }
        if (d.bt != null) { T.bt = +d.bt; render(); return }
        if (d.x === "tclear") { T.give = [0, 0, 0, 0, 0]; T.want = [0, 0, 0, 0, 0]; render(); return }
      }
      if (d.mono) { act({ k: "play", card: "monopoly", r: +d.mono }); pickRes = null; return }
      if (d.with) { act({ k: "confirm", id: v.trade.id, with: +d.with }); return }
      switch (d.x) {
        case "roll": act({ k: "roll" }); break;
        case "end": act({ k: "end" }); pickRes = null; break;
        case "pass": act({ k: "pass" }); mode = null; break;
        case "undo": act({ k: "undo" }); mode = null; break;
        case "buy": act({ k: "buy" }); break;
        case "trade": pickRes = pickRes && pickRes.kind === "trade" ? null : { kind: "trade", tab: lastTab, give: [0, 0, 0, 0, 0], want: [0, 0, 0, 0, 0], bg: null, bt: null }; render(); break;
        case "offer": act({ k: "offer", give: pickRes.give, want: pickRes.want }); pickRes = null; break;
        case "bank": act({ k: "bank", give: pickRes.bg, get: pickRes.bt }); break;
        case "cancel": act({ k: "cancel" }); break;
        case "accept": act({ k: "accept", id: v.trade.id }); break;
        case "decline": act({ k: "decline", id: v.trade.id }); break;
        case "discard": act({ k: "discard", res: pickRes.a }); break;
        case "vote": act({ k: "vote", id: pickRes.id, side: pickRes.side, res: pickRes.a }); pickRes = null; break;
        case "gold": act({ k: "gold", res: pickRes.a }); pickRes = null; break;
        case "pick3": act({ k: "fulfil", i: pickRes.i, pick: pickRes.a }); pickRes = null; break;
        case "sig": act({ k: "sig" }); mode = null; break;
        case "plenty": { const rs = pickRes.a.flatMap((n, r) => Array(n).fill(r)); act({ k: "play", card: "plenty", r1: rs[0], r2: rs[1] }); pickRes = null; break }
        case "close": pickRes = null; render(); break;
        case "back": o.onBack(); break;
        case "leave": o.onLeave(); break;
      }
    };
    return { receive, error, view: () => v, act };
  }

  window.HexGame = { Host, Client };
})();
