/* Hexfield at the table: the host engine (runs the rules, sends each player only what they may see)
   and the player screen (status, hand, cards, building, trading, the log, clicks on the 3D board). */
(function () {
  "use strict";
  const R = HexRules, $ = id => document.getElementById(id);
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
    let sent = 0, autoT = 0;
    function publish() {
      const fresh = s.log.slice(sent); sent = s.log.length;
      for (let i = 0; i < s.n; i++) deliver(i, R.view(s, i), fresh.map(l => R.viewLog(l, i)), [...away]);
      clearTimeout(autoT); autoT = setTimeout(autopilot, 700);
    }
    /* someone left: their turns play themselves (roll, nothing fancy, end) so the game can go on */
    function autopilot() {
      for (const p of away) {
        const v = R.view(s, p), L = v.legal, me = s.players[p];
        let a = null;
        if (s.phase === "discard" && s.discard[p]) { const res = [0, 0, 0, 0, 0]; let n = s.discard[p]; for (let r = 0; n; r = (r + 1) % 5) if (me.res[r] > res[r]) { res[r]++; n-- } a = { k: "discard", res } }
        else if (s.trade && s.trade.from !== p && s.trade.resp[p] == null) a = { k: "decline", id: s.trade.id };
        else if (s.turn === p) {
          if (s.phase === "setup") a = s.setup.need === "stall" ? { k: "place", v: L.stall[0] } : { k: "road", e: L.road[0] };
          else if (s.phase === "roll") a = { k: "roll" };
          else if (s.phase === "robber") a = { k: "robber", h: L.robber[0] };
          else if (s.phase === "steal") a = { k: "steal", p: s.steal[0] };
          else if (s.phase === "roads") a = L.road.length ? { k: "road", e: L.road[0] } : null;
          else if (s.phase === "main") a = s.trade ? { k: "cancel" } : { k: "end" };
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
    const NAME = i => v.players[i].name + (i === o.seat ? " (you)" : "");
    const RN = r => th.res[r].n;
    const resList = arr => arr.map((n, r) => n ? `${n} ${RN(r)}` : "").filter(Boolean).join(", ");
    const tileName = h => th.tile[v.hexes[h].t].n + (v.hexes[h].num ? ` (${v.hexes[h].num})` : "");
    const act = a => { err = ""; o.send(a) };

    HexBoard.onPick(p => {
      if (!v) return;
      const me = o.seat, myTurn = v.turn === me;
      if (!myTurn) return;
      if (p.kind === "vert") {
        if (v.phase === "setup") act({ k: "place", v: p.i });
        else if (mode === "city") act({ k: "city", v: p.i });
        else act({ k: "stall", v: p.i });
      } else if (p.kind === "edge") act({ k: "road", e: p.i });
      else if (p.kind === "hex") act({ k: "robber", h: p.i });
      mode = null;
    });

    function highlights() {
      if (!v || v.turn !== o.seat) return null;
      const L = v.legal, col = v.players[o.seat].color;
      if (v.phase === "setup") return v.setup.need === "stall" ? { verts: L.stall, color: col } : { edges: L.road, color: col };
      if (v.phase === "robber") return { hexes: L.robber };
      if (v.phase === "roads") return { edges: L.road, color: col };
      if (v.phase === "main" && mode === "road") return { edges: L.road, color: col };
      if (v.phase === "main" && mode === "stall") return { verts: L.stall, color: col };
      if (v.phase === "main" && mode === "city") return { verts: L.city, color: col };
      return null;
    }

    /* a line of the log in words */
    function words(l) {
      const P = i => i >= 0 && v.players[i] ? esc(v.players[i].name) : "nobody";
      switch (l[0]) {
        case "roll": return `${P(l[1])} rolled ${l[2]} + ${l[3]} = ${l[2] + l[3]}`;
        case "prod": return `${P(l[1])} got ${l[3]} ${RN(l[2])}`;
        case "build": return `${P(l[1])} built a ${th.piece[l[2]]}`;
        case "discard": return `${P(l[1])} dropped ${l[2]} cards in the wind`;
        case "robber": return `${P(l[1])} sent ${th.robber} to ${esc(tileName(l[2]))}`;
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
      turnEl.innerHTML = `<b>YOUR TURN</b><small>${v.phase === "setup" ? `Place a ${esc(th.piece.stall)}` : "Roll the dice"}</small>`;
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
    addEventListener("keydown", e => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z" && v && v.canUndo && !/INPUT|SELECT|TEXTAREA/.test((e.target.tagName || ""))) { e.preventDefault(); act({ k: "undo" }); mode = null } });

    function receive(view, lines, away) {
      /* what arrives from the host is shown as text only; colours must be plain #rrggbb */
      for (const p of view.players) { p.color = /^#[0-9a-f]{6}$/i.test(p.color) ? p.color : "#888888"; p.name = String(p.name).slice(0, 14) }
      v = view; awayList = Array.isArray(away) ? away.filter(Number.isInteger) : [];
      const prevTurn = lastTurn; lastTurn = v.phase === "over" ? -1 : v.turn;
      let rolled = null; const got = [];
      for (const l of lines || []) {
        if (l[0] === "roll") { HexBoard.roll(l[2], l[3]); clatter(); rolled = l; got.length = 0 }
        else if (rolled && (l[0] === "prod" || l[0] === "short")) got.push(l);
        else if (l[0] === "build") tone(l[2] === "road" ? 520 : 660, .12);
        else if (l[0] === "win") [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, .2, "square", .07), i * 130));
        const w = words(l); if (w) log.push(w);
      }
      if (log.length > 120) log = log.slice(-120);
      if (v.phase !== "discard" || !v.discard[o.seat]) pickRes = pickRes && pickRes.kind === "discard" ? null : pickRes;
      if (v.turn !== o.seat || v.phase !== "main") mode = null;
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
      else if (v.phase === "robber") st = myTurn ? `Move ${th.robber}: click an island` : `${esc(cur.name)} is moving ${th.robber}…`;
      else if (v.phase === "steal") st = myTurn ? "Take a card from…" : `${esc(cur.name)} is picking who to take a card from…`;
      else if (v.phase === "roads") st = myTurn ? `Place ${v.freeRoads} free ${v.freeRoads === 1 ? th.piece.road : th.pieces.road}` : `${esc(cur.name)} is building bridges…`;
      else if (v.phase === "main") st = myTurn ? (mode ? `Click a glowing spot to build a ${th.piece[mode]}` : "Build, trade, or end your turn") : `${esc(cur.name)}'s turn`;
      if (v.dice && v.phase !== "setup") sub = sub || `Last roll: ${v.dice[0]} + ${v.dice[1]} = ${v.dice[0] + v.dice[1]}`;
      if (awayList.length) sub += ` · ${awayList.map(i => esc(v.players[i].name)).join(", ")} left; their turns play themselves.`;
      setHTML($("gStatus"), `${st}${sub || err ? `<small>${err ? `<b style="color:#a01e10">${esc(err)}</b> ` : ""}${sub}</small>` : ""}`);
      /* players */
      setHTML($("gPlayers"), v.players.map((p, i) => `<div class="gp${i === v.turn && v.phase !== "over" ? " turn" : ""}"><span class="dot" style="background:${esc(p.color)}"></span>
        <span><b>${esc(p.name)}</b>${i === o.seat ? " (you)" : ""}<br><span class="st">${p.vp} ${th.vp} · ${p.cards} cards · ${p.devs} ${th.cards_}${p.knights ? ` · ${p.knights} ${th.cards.knight.n}s` : ""}</span>
        ${v.longest.p === i ? ` <span class="badge">${th.longest}</span>` : ""}${v.army.p === i ? ` <span class="badge">${th.army}</span>` : ""}${awayList.includes(i) ? ' <span class="badge">away</span>' : ""}</span></div>`).join(""));
      /* hand */
      setHTML($("gHand"), me.res.map((n, r) => `<div class="rc" style="background:${th.res[r].c}" title="${esc(RN(r))}: ${esc(th.res[r].d)}"><b>${n}</b>${esc(RN(r))}</div>`).join(""));
      /* wind cards */
      const canPlay = d => !d.fresh && d.k !== "vp" && !v.devPlayed && myTurn && (v.phase === "main" || (v.phase === "roll" && d.k === "knight"));
      setHTML($("gDevs"), (me.dev || []).map((d, i) => `<div class="dv"><span><b>${esc(th.cards[d.k].n)}</b>${d.fresh ? " (new: playable next turn)" : ""}<small>${esc(th.cards[d.k].d)}</small></span>${d.k !== "vp" ? `<button class="btn sm" data-play="${d.k}" ${canPlay(d) ? "" : "disabled"}>Play</button>` : ""}</div>`).join(""));
      /* turn buttons */
      const A = [];
      if (v.phase === "over") {
        if (o.host) A.push(`<button class="btn" data-x="back">Back to the lobby</button>`);
        A.push(`<button class="btn ghost" data-x="leave">${o.host ? "Close the table" : "Leave the table"}</button>`);
      } else {
        const rollOk = myTurn && v.phase === "roll", mainOk = myTurn && v.phase === "main";
        A.push(`<button class="btn${rollOk ? "" : " ghost"}" data-x="roll" ${rollOk ? "" : "disabled"}><i class="fa-solid fa-dice" aria-hidden="true"></i> Roll</button>`);
        A.push(`<button class="btn sm ghost" data-x="trade" aria-pressed="${!!(pickRes && pickRes.kind === "trade")}" ${mainOk ? "" : "disabled"}>Trade</button>`);
        A.push(`<button class="btn sm red" data-x="end" ${mainOk ? "" : "disabled"}>End turn</button>`);
        if (myTurn && (v.phase === "main" || v.phase === "setup" || v.phase === "roads")) A.push(`<button class="btn sm ghost" data-x="undo" title="Take back your last build (Ctrl+Z)" ${v.canUndo ? "" : "disabled"}><i class="fa-solid fa-rotate-left" aria-hidden="true"></i> Undo build</button>`);
      }
      setHTML($("gActs"), A.join(""));
      /* the build menu is always open, so everyone can plan: costs, what you can afford, and pieces left */
      const L = v.legal, mainOk = myTurn && v.phase === "main";
      const chips = c => c.map((n, r) => n ? `<span class="cc" style="background:${th.res[r].c}" title="${esc(RN(r))}">${n > 1 ? n + "×" : ""}${esc(RN(r))}</span>` : "").join("");
      const row = (key, label, cost, left, total, can, data) => {
        const afford = has(me.res, cost);
        return `<div class="bm${afford ? " ok" : ""}"><button class="btn sm${mode === key ? "" : " ghost"}" ${data} aria-pressed="${mode === key}" ${can ? "" : "disabled"}>${label}</button>
          <span class="bc">${chips(cost)}</span><span class="bl">${left}${total ? ` of ${total}` : ""} left</span></div>`;
      };
      setHTML($("gBuild"), `<h3 class="gh">Build <small>${mainOk ? "pick one, then click a glowing spot" : myTurn ? "" : "on your turn"}</small></h3>
        ${row("road", cap(th.piece.road), R.COST.road, me.left.road, R.SUPPLY.road, mainOk && L.road.length > 0, 'data-mode="road"')}
        ${row("stall", cap(th.piece.stall), R.COST.stall, me.left.stall, R.SUPPLY.stall, mainOk && L.stall.length > 0, 'data-mode="stall"')}
        ${row("city", cap(th.piece.city) + ` <small>(upgrades a ${esc(th.piece.stall)})</small>`, R.COST.city, me.left.city, R.SUPPLY.city, mainOk && L.city.length > 0, 'data-mode="city"')}
        ${row("dev", cap(th.card), R.COST.dev, v.deck, 0, mainOk && has(me.res, R.COST.dev) && v.deck > 0, 'data-x="buy"')}`);
      /* prompts */
      setHTML($("gPrompt"), prompt(me, myTurn));
      setHTML($("gLog"), log.slice(-40).reverse().map(l => `<li>${l}</li>`).join(""));
    }

    function steppers(key, vals, max) {
      return `<div class="steps">${vals.map((n, r) => `<span class="step"><i style="background:${th.res[r].c}"></i>${esc(RN(r))}<button data-st="${key}" data-r="${r}" data-d="-1" aria-label="Less ${esc(RN(r))}">−</button><b>${n}</b><button data-st="${key}" data-r="${r}" data-d="1" aria-label="More ${esc(RN(r))}" ${max && n >= max[r] ? "disabled" : ""}>+</button></span>`).join("")}</div>`;
    }
    function prompt(me, myTurn) {
      /* drop cards */
      if (v.phase === "discard" && v.discard[o.seat]) {
        if (!pickRes || pickRes.kind !== "discard") pickRes = { kind: "discard", a: [0, 0, 0, 0, 0] };
        const need = v.discard[o.seat], got = total(pickRes.a);
        return `<div class="pick"><h3>Drop ${need} cards (${got} picked)</h3>${steppers("a", pickRes.a, me.res)}<button class="btn sm" data-x="discard" ${got === need ? "" : "disabled"}>Drop them</button></div>`;
      }
      if (myTurn && v.phase === "steal") return `<div class="pick"><h3>Take a card from</h3>${v.steal.map(i => `<button class="btn sm ghost" data-steal="${i}">${esc(v.players[i].name)} (${v.players[i].cards} cards)</button>`).join(" ")}</div>`;
      if (pickRes && pickRes.kind === "plenty") return `<div class="pick"><h3>${esc(th.cards.plenty.n)}: pick two</h3>${steppers("a", pickRes.a)}<button class="btn sm" data-x="plenty" ${total(pickRes.a) === 2 ? "" : "disabled"}>Take them</button> <button class="btn sm ghost" data-x="close">Cancel</button></div>`;
      if (pickRes && pickRes.kind === "monopoly") return `<div class="pick"><h3>${esc(th.cards.monopoly.n)}: which resource?</h3>${[0, 1, 2, 3, 4].map(r => `<button class="btn sm ghost" data-mono="${r}">${esc(RN(r))}</button>`).join(" ")} <button class="btn sm ghost" data-x="close">Cancel</button></div>`;
      /* a trade offer on the table */
      const t = v.trade;
      if (t) {
        const from = v.players[t.from];
        if (t.from === o.seat) {
          const rows = v.players.map((p, i) => i === o.seat ? "" : `<li>${esc(p.name)}: ${t.resp[i] === 1 ? `accepts <button class="btn sm" data-with="${i}">Trade with ${esc(p.name)}</button>` : t.resp[i] === -1 ? "declined" : "thinking…"}</li>`).join("");
          return `<div class="pick"><h3>Your offer: ${esc(resList(t.give))} for ${esc(resList(t.want))}</h3><ul class="who">${rows}</ul><button class="btn sm ghost" data-x="cancel">Take the offer back</button></div>`;
        }
        const mine = t.resp[o.seat];
        return `<div class="pick"><h3>${esc(from.name)} offers ${esc(resList(t.give))} for your ${esc(resList(t.want))}</h3>${mine == null ? `<button class="btn sm" data-x="accept" ${has(me.res, t.want) ? "" : "disabled"}>Accept</button> <button class="btn sm ghost" data-x="decline">No thanks</button>${has(me.res, t.want) ? "" : " <small>You don't have those.</small>"}` : mine === 1 ? "You accepted. Waiting for them to choose." : "You declined."}</div>`;
      }
      /* trade panel */
      if (myTurn && v.phase === "main" && pickRes && pickRes.kind === "trade") {
        const rates = v.rates;
        return `<div class="pick"><h3>Offer to the table</h3><p class="note" style="margin:0">You give</p>${steppers("give", pickRes.give, me.res)}<p class="note" style="margin:0">You want</p>${steppers("want", pickRes.want)}
          <button class="btn sm" data-x="offer" ${total(pickRes.give) && total(pickRes.want) ? "" : "disabled"}>Offer it</button>
          <h3 style="margin-top:12px">Trade with ${esc(th.bank)} or a ${esc(th.port)}</h3>
          <div class="row" style="margin:4px 0"><label class="f">Give<select class="sel" id="bkGive">${me.res.some((n, r) => n >= rates[r]) ? "" : `<option value="" selected disabled>Not enough of anything yet</option>`}${[0, 1, 2, 3, 4].map(r => `<option value="${r}" ${me.res[r] < rates[r] ? "disabled" : ""}>${rates[r]} ${esc(RN(r))}</option>`).join("")}</select></label>
          <label class="f">Get<select class="sel" id="bkGet">${[0, 1, 2, 3, 4].map(r => `<option value="${r}">1 ${esc(RN(r))}</option>`).join("")}</select></label>
          <button class="btn sm" data-x="bank" style="align-self:end" ${me.res.some((n, r) => n >= rates[r]) ? "" : "disabled"}>Trade</button></div>
          <button class="btn sm ghost" data-x="close">Close</button></div>`;
      }
      return "";
    }

    /* clicks in the panel */
    $("pGame").onclick = e => {
      const b = e.target.closest("button"); if (!b || b.disabled || !v) return;
      unlock();
      const d = b.dataset;
      if (d.mode) { mode = mode === d.mode ? null : d.mode; render(); return }
      if (d.st) { const arr = pickRes[d.st], r = +d.r; arr[r] = Math.max(0, arr[r] + +d.d); render(); return }
      if (d.play) {
        if (d.play === "plenty") pickRes = { kind: "plenty", a: [0, 0, 0, 0, 0] };
        else if (d.play === "monopoly") pickRes = { kind: "monopoly" };
        else act({ k: "play", card: d.play });
        render(); return;
      }
      if (d.steal) { act({ k: "steal", p: +d.steal }); return }
      if (d.mono) { act({ k: "play", card: "monopoly", r: +d.mono }); pickRes = null; return }
      if (d.with) { act({ k: "confirm", id: v.trade.id, with: +d.with }); return }
      switch (d.x) {
        case "roll": act({ k: "roll" }); break;
        case "end": act({ k: "end" }); pickRes = null; break;
        case "undo": act({ k: "undo" }); mode = null; break;
        case "buy": act({ k: "buy" }); break;
        case "trade": pickRes = pickRes && pickRes.kind === "trade" ? null : { kind: "trade", give: [0, 0, 0, 0, 0], want: [0, 0, 0, 0, 0] }; render(); break;
        case "offer": act({ k: "offer", give: pickRes.give, want: pickRes.want }); pickRes = null; break;
        case "bank": act({ k: "bank", give: +$("bkGive").value, get: +$("bkGet").value }); break;
        case "cancel": act({ k: "cancel" }); break;
        case "accept": act({ k: "accept", id: v.trade.id }); break;
        case "decline": act({ k: "decline", id: v.trade.id }); break;
        case "discard": act({ k: "discard", res: pickRes.a }); break;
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
