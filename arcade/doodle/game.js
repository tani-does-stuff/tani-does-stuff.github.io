/* Doodle Dash: draw-and-guess on a 32 x 32 pixel canvas, 2 to 8 players online.
   The host runs the game (words, timer, scores); everyone else sends guesses, their word pick and, when it's
   their turn, the drawing. The drawing travels as 1024 hex digits (one colour per pixel), a few times a second.
   Safety: guests only send guesses (max 40 characters), a word pick, and a drawing on their own turn; the host
   checks all of it. Names and guesses are only ever shown as text. */
(function () {
  "use strict";
  const $ = id => document.getElementById(id), N = NSNet;
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const PAL = ["#fff6dc", "#1d140c", "#8a8a8a", "#ffffff", "#e3241b", "#ff8a3a", "#f2c23a", "#3aa84a", "#00b894", "#5ce1f5", "#1b4dff", "#8a2be2", "#ff3fb4", "#8a5a2b", "#e8c08a", "#1f5a3a"];
  const PALN = ["background", "ink", "grey", "white", "red", "orange", "yellow", "green", "jade", "sky", "blue", "purple", "pink", "brown", "tan", "dark green"];
  const COLS = ["#e3241b", "#1b4dff", "#00b894", "#f2c23a", "#8a2be2", "#ff3fb4", "#ff8a3a", "#5ce1f5"];
  const S = 32, CELLS = S * S, MAXP = 8, CHOOSE = 12000, REVEAL = 5500;
  const WORDS = { en: [...new Set(DD_WORDS.en)], nl: [...new Set(DD_WORDS.nl)] };
  const store = { get(k, d) { try { const v = localStorage.getItem("dd-" + k); return v == null ? d : v } catch (_) { return d } }, set(k, v) { try { localStorage.setItem("dd-" + k, v) } catch (_) {} } };

  /* ---------- panels ---------- */
  const panels = [...document.querySelectorAll(".panel")];
  const show = id => panels.forEach(p => { p.hidden = p.id !== id });
  document.addEventListener("click", e => { const b = e.target.closest("[data-go]"); if (b) { if (b.dataset.go === "pHost") openHost(); else show(b.dataset.go) } });
  $("name").value = store.get("name", "");
  $("name").addEventListener("change", () => store.set("name", N.cleanName($("name").value)));
  const myName = () => N.cleanName($("name").value || "Player");
  $("mute").checked = store.get("mute", "") === "1";
  $("mute").onchange = () => store.set("mute", $("mute").checked ? "1" : "");

  /* ---------- sound ---------- */
  let AC = null;
  addEventListener("pointerdown", () => { if (!AC) try { AC = new (window.AudioContext || window.webkitAudioContext)() } catch (_) {} if (AC && AC.state === "suspended") AC.resume() });
  function tone(f, d, type, v) { if (!AC || $("mute").checked) return; const t = AC.currentTime, o = AC.createOscillator(), g = AC.createGain(); o.type = type || "square"; o.frequency.value = f; g.gain.setValueAtTime(v || .05, t); g.gain.exponentialRampToValueAtTime(.001, t + d); o.connect(g).connect(AC.destination); o.start(t); o.stop(t + d) }
  const sfx = k => ({ ok: () => [660, 880, 1320].forEach((f, i) => setTimeout(() => tone(f, .12), i * 80)), tick: () => tone(1200, .04), go: () => [440, 660].forEach((f, i) => setTimeout(() => tone(f, .1), i * 90)), join: () => tone(520, .08), end: () => [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, .18), i * 130)) })[k]();

  /* ---------- the pad: draws a grid of colour indices; can be drawn on when it's your turn ---------- */
  const pad = $("pad"), pctx = pad.getContext("2d"), padw = $("padw");
  let grid = new Uint8Array(CELLS), canDraw = false, tool = "pen", colour = 1, undoStack = [], dirty = false, onDrawn = null;
  const toStr = g => Array.from(g, v => v.toString(16)).join("");
  const fromStr = s => Uint8Array.from(s, c => parseInt(c, 16));
  const RGB = PAL.map(h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)));
  function paint() { const img = pctx.createImageData(S, S); for (let i = 0; i < CELLS; i++) { const c = RGB[grid[i]]; img.data[i * 4] = c[0]; img.data[i * 4 + 1] = c[1]; img.data[i * 4 + 2] = c[2]; img.data[i * 4 + 3] = 255 } pctx.putImageData(img, 0, 0) }
  const setCell = (x, y, c) => { if (x >= 0 && y >= 0 && x < S && y < S && grid[y * S + x] !== c) { grid[y * S + x] = c; dirty = true } };
  function stamp(x, y) { const c = tool === "erase" ? 0 : colour; setCell(x, y, c); if (tool === "thick") { setCell(x + 1, y, c); setCell(x, y + 1, c); setCell(x + 1, y + 1, c) } }
  function line(x0, y0, x1, y1) { const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1; let e = dx + dy; for (;;) { stamp(x0, y0); if (x0 === x1 && y0 === y1) break; const e2 = 2 * e; if (e2 >= dy) { e += dy; x0 += sx } if (e2 <= dx) { e += dx; y0 += sy } } }
  function fill(x, y) { const from = grid[y * S + x], to = colour; if (from === to) return; const q = [[x, y]]; while (q.length) { const [a, b] = q.pop(); if (a < 0 || b < 0 || a >= S || b >= S || grid[b * S + a] !== from) continue; grid[b * S + a] = to; q.push([a + 1, b], [a - 1, b], [a, b + 1], [a, b - 1]) } dirty = true }
  const cellAt = e => { const r = pad.getBoundingClientRect(); return [Math.min(S - 1, Math.max(0, Math.floor((e.clientX - r.left) / r.width * S))), Math.min(S - 1, Math.max(0, Math.floor((e.clientY - r.top) / r.height * S)))] };
  let last = null;
  const pushUndo = () => { undoStack.push(grid.slice()); if (undoStack.length > 40) undoStack.shift() };
  padw.addEventListener("pointerdown", e => { if (!canDraw) return; e.preventDefault(); padw.setPointerCapture(e.pointerId); pushUndo(); const [x, y] = cellAt(e); if (tool === "fill") { fill(x, y); last = null } else { stamp(x, y); last = [x, y] } flush() });
  padw.addEventListener("pointermove", e => { if (!canDraw || !last) return; const [x, y] = cellAt(e); line(last[0], last[1], x, y); last = [x, y]; flush() });
  const up = () => { last = null };
  padw.addEventListener("pointerup", up); padw.addEventListener("pointercancel", up);
  /* paint now; tell the others at most every 90 ms */
  let sendT = 0;
  function flush() { if (!dirty) return; paint(); if (!sendT) sendT = setTimeout(() => { sendT = 0; if (dirty && onDrawn) { dirty = false; onDrawn(toStr(grid)) } }, 90) }
  function setGrid(s) { grid = fromStr(s); paint() }
  function clearPad() { grid = new Uint8Array(CELLS); undoStack = []; paint() }
  /* the tools */
  $("pal").innerHTML = PAL.map((c, i) => `<button type="button" style="background:${c}" data-c="${i}" aria-label="${PALN[i]}" aria-pressed="${i === colour}"></button>`).join("");
  const pickColour = i => { colour = i; $("pal").querySelectorAll("button").forEach(b => b.setAttribute("aria-pressed", +b.dataset.c === i)); if (tool === "erase") pickTool("pen") };
  const pickTool = t => { tool = t; document.querySelectorAll("[data-tool]").forEach(b => b.setAttribute("aria-pressed", b.dataset.tool === t)) };
  $("pal").onclick = e => { const b = e.target.closest("[data-c]"); if (b) pickColour(+b.dataset.c) };
  document.querySelectorAll("[data-tool]").forEach(b => { b.onclick = () => pickTool(b.dataset.tool) });
  $("undo").onclick = () => { if (!canDraw || !undoStack.length) return; grid = undoStack.pop(); dirty = true; flush() };
  $("clear").onclick = () => { if (!canDraw) return; pushUndo(); grid = new Uint8Array(CELLS); dirty = true; flush() };
  addEventListener("keydown", e => {
    if (!canDraw || e.target.closest("input,textarea") || e.ctrlKey && e.key.toLowerCase() !== "z") return;
    const k = e.key.toLowerCase();
    const keys = { b: "pen", e: "erase", f: "fill", t: "thick" };
    if (k === "z") { e.preventDefault(); $("undo").click() } else if (keys[k]) pickTool(keys[k]);
  });
  paint();
  /* on narrow screens the tools sit right under the canvas, so a drawer never scrolls between them */
  const toolsHome = $("tools").parentNode, narrow = matchMedia("(max-width:760px)");
  const placeTools = () => { if (narrow.matches) padw.after($("tools")); else toolsHome.prepend($("tools")) };
  placeTools(); narrow.addEventListener ? narrow.addEventListener("change", placeTools) : narrow.addListener(placeTools);

  /* ---------- words ---------- */
  const norm = s => String(s).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9 ]/g, "").replace(/\s+/g, " ").trim();
  function lev(a, b) { const m = a.length, n = b.length; if (Math.abs(m - n) > 1) return 2; let p = Array.from({ length: n + 1 }, (_, j) => j); for (let i = 1; i <= m; i++) { const c = [i]; for (let j = 1; j <= n; j++) c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); p = c } return p[n] }
  function pool(lang) { return lang === "nl" ? WORDS.nl : lang === "mix" ? WORDS.en.concat(WORDS.nl) : WORDS.en }
  function threeWords(lang, used) { const list = pool(lang).filter(w => !used.has(w)), out = []; while (out.length < 3 && list.length) out.push(list.splice(Math.floor(Math.random() * list.length), 1)[0]); return out }
  const hintOf = (w, shown) => [...w].map((ch, i) => ch === " " ? "  " : shown.has(i) ? ch : "_").join(" ");

  /* ---------- the game, run by the host ---------- */
  function Game(players, opts, send) {
    /* players: [{id, n, c}]; send(id, view) delivers a view to a player; sendGrid(str, exceptId) */
    const g = { ph: "choose", players: players.map(p => Object.assign({ s: 0, ok: false, gain: 0 }, p)), order: players.map(p => p.id), ti: -1, round: 1, rounds: opts.rounds, time: opts.time * 1000, lang: opts.lang,
      word: "", choices: [], ends: 0, shown: new Set(), feed: [], grid: toStr(new Uint8Array(CELLS)), used: new Set(), gains: [], hinted: 0 };
    const P = id => g.players.find(p => p.id === id);
    const drawer = () => g.order[g.ti];
    const now = () => performance.now();
    const feed = f => { g.feed.push(f); if (g.feed.length > 80) g.feed.shift() };
    function view(id) {
      const d = drawer(), me = P(id), know = id === d || (me && me.ok) || g.ph === "reveal" || g.ph === "over";
      return {
        ph: g.ph, r: g.round, R: g.rounds, left: Math.max(0, g.ends - now()), total: g.ph === "draw" ? g.time : g.ph === "choose" ? CHOOSE : REVEAL, drawer: d, me: id,
        players: g.players.map(p => ({ id: p.id, n: p.n, c: p.c, s: p.s, ok: p.ok })),
        word: know && g.word ? g.word : null, hint: g.word ? hintOf(g.word, g.shown) : "",
        choices: id === d && g.ph === "choose" ? g.choices : null,
        feed: g.feed.filter(f => !f.to || f.to === id).filter(f => f.vis !== "ok" || id === d || (me && me.ok) || g.ph !== "draw").slice(-40).map(f => ({ k: f.k, n: f.n || "", c: f.c || "", x: f.x })),
        gains: g.ph === "reveal" || g.ph === "over" ? g.gains : null
      };
    }
    const push = () => { for (const p of g.players) send(p.id, view(p.id)) };
    function nextTurn() {
      g.ti++;
      if (g.ti >= g.order.length) { g.ti = 0; g.round++ }
      if (g.round > g.rounds || g.players.length < 2) return over();
      if (!P(drawer())) return nextTurn();       /* they left */
      g.ph = "choose"; g.word = ""; g.choices = threeWords(g.lang, g.used); g.shown = new Set(); g.hinted = 0; g.ends = now() + CHOOSE;
      g.players.forEach(p => { p.ok = false; p.gain = 0 });
      g.grid = toStr(new Uint8Array(CELLS)); sendGrid(g.grid, null);
      feed({ k: "sys", x: `${P(drawer()).n} is picking a word.` });
      push();
    }
    function pick(id, i) {
      if (g.ph !== "choose" || id !== drawer() || !Number.isInteger(i) || i < 0 || i >= g.choices.length) return;
      g.word = g.choices[i]; g.used.add(g.word); g.ph = "draw"; g.ends = now() + g.time;
      feed({ k: "sys", x: `${P(id).n} is drawing. Start guessing!` });
      push(); sfxAll("go");
    }
    function endTurn(why) {
      if (g.ph !== "draw" && g.ph !== "choose") return;
      if (g.ph === "choose") { g.word = g.choices[0] || "" }
      g.ph = "reveal"; g.ends = now() + REVEAL;
      g.gains = g.players.filter(p => p.gain).map(p => ({ n: p.n, c: p.c, p: p.gain })).sort((a, b) => b.p - a.p);
      feed({ k: "sys", x: `${why} The word was “${g.word}”.` });
      push();
    }
    function over() {
      g.ph = "over"; g.ends = 0;
      g.gains = g.players.map(p => ({ n: p.n, c: p.c, p: p.s })).sort((a, b) => b.p - a.p);
      feed({ k: "sys", x: "Game over!" });
      push(); sfxAll("end");
    }
    function guess(id, text) {
      const p = P(id); if (!p || typeof text !== "string") return;
      const raw = text.replace(/[\u0000-\u001f]/g, "").slice(0, 40).trim(); if (!raw) return;
      if (g.ph === "draw" && id !== drawer() && !p.ok) {
        const a = norm(raw), w = norm(g.word);
        if (a === w) {
          p.ok = true; const pts = 50 + Math.round(100 * Math.max(0, g.ends - now()) / g.time); p.s += pts; p.gain += pts;
          const d = P(drawer()); if (d) { d.s += 25; d.gain += 25 }
          feed({ k: "ok", n: p.n, c: p.c, x: `guessed it! +${pts}` });
          send(id, view(id), "ok");
          if (g.players.every(q => q.id === drawer() || q.ok)) return endTurn("Everyone got it!");
          push(); return;
        }
        if (w.length >= 4 && lev(a, w) === 1) { feed({ k: "close", to: id, x: `“${raw}” is close!` }); feed({ k: "g", n: p.n, c: p.c, x: raw }); push(); return }
      }
      /* plain chat: players who already know the word (and the drawer) only talk among themselves */
      feed({ k: "g", n: p.n, c: p.c, x: raw, vis: g.ph === "draw" && (p.ok || id === drawer()) ? "ok" : undefined });
      push();
    }
    function drawn(id, s) { if (g.ph !== "draw" || id !== drawer() || typeof s !== "string" || !/^[0-9a-f]{1024}$/.test(s)) return; g.grid = s; sendGrid(s, id) }
    function tick() {
      if (g.ph === "over") return;
      const t = now();
      if (g.ph === "choose" && t >= g.ends) return pick(drawer(), 0);
      if (g.ph === "draw") {
        const frac = 1 - (g.ends - t) / g.time, letters = [...g.word].map((c, i) => c === " " ? -1 : i).filter(i => i >= 0);
        const want = (frac > .5 ? 1 : 0) + (frac > .75 && letters.length >= 5 ? 1 : 0);
        if (want > g.hinted) { g.hinted = want; const hidden = letters.filter(i => !g.shown.has(i)); if (hidden.length > 1) { g.shown.add(hidden[Math.floor(Math.random() * hidden.length)]); push() } }
        if (t >= g.ends) return endTurn("Time's up!");
      }
      if (g.ph === "reveal" && t >= g.ends) return nextTurn();
    }
    function leave(id) {
      const i = g.players.findIndex(p => p.id === id); if (i < 0) return;
      feed({ k: "sys", x: `${g.players[i].n} left.` });
      const wasDrawer = id === drawer() && (g.ph === "draw" || g.ph === "choose");
      g.players.splice(i, 1);
      if (g.ph === "over") return push();
      if (g.players.length < 2) return over();
      if (wasDrawer) return endTurn("The drawer left.");
      if (g.ph === "draw" && g.players.every(q => q.id === drawer() || q.ok)) return endTurn("Everyone got it!");
      push();
    }
    let sendGrid = () => {}, sfxAll = () => {};
    const api = { view, pick, guess, drawn, tick, leave, push, start() { nextTurn() }, get grid() { return g.grid }, set onGrid(f) { sendGrid = f }, set onSfx(f) { sfxAll = f }, get over() { return g.ph === "over" } };
    return api;
  }

  /* ---------- rendering a view (the same for host and guests) ---------- */
  let V = null, endLocal = 0, lastBeep = -1, mode = "menu";
  function render(v, cue) {
    V = v; endLocal = performance.now() + v.left;
    const drawing = v.ph === "draw" && v.drawer === v.me;
    canDraw = drawing; padw.classList.toggle("drawing", drawing);
    $("tools").hidden = !drawing; $("gridl").hidden = !drawing;
    const d = v.players.find(p => p.id === v.drawer), dn = d ? d.n : "?";
    const w = $("word");
    if (drawing || (v.ph === "choose" && v.drawer === v.me)) { w.className = "word draw"; w.textContent = v.word ? `Draw: ${v.word}` : "Your turn to draw" }
    else if (v.word) { w.className = "word"; w.textContent = v.word }
    else { w.className = "word"; w.textContent = v.ph === "draw" ? v.hint : `${dn} is up` }
    $("roundL").textContent = v.ph === "over" ? "" : `Round ${v.r} of ${v.R}`;
    $("who").innerHTML = v.players.slice().sort((a, b) => b.s - a.s).map(p => `<li class="${p.id === v.drawer && v.ph !== "over" ? "drawer" : ""}${p.ok ? " ok" : ""}"><i style="background:${p.c}"></i><b>${esc(p.n)}${p.id === v.me ? " (you)" : ""}${p.id === v.drawer && v.ph !== "over" ? " ✎" : ""}</b><em>${p.s}</em></li>`).join("");
    const fd = $("feed"), stick = fd.scrollTop + fd.clientHeight >= fd.scrollHeight - 30;
    fd.innerHTML = v.feed.map(f => f.k === "g" ? `<li><span class="n" style="color:${f.c}">${esc(f.n)}:</span> ${esc(f.x)}</li>` : f.k === "ok" ? `<li class="ok"><b style="color:${f.c}">${esc(f.n)}</b> ${esc(f.x)}</li>` : `<li class="${f.k === "close" ? "close" : "sys"}">${esc(f.x)}</li>`).join("");
    if (stick) fd.scrollTop = fd.scrollHeight;
    const me = v.players.find(p => p.id === v.me), canGuess = v.ph === "draw" && v.drawer !== v.me;
    $("guessIn").disabled = $("guessB").disabled = !(canGuess || v.ph === "reveal" || v.ph === "over" || v.ph === "choose");
    $("guessIn").placeholder = canGuess ? (me && me.ok ? "You got it! Chat with the others who did…" : "Type a guess…") : "Chat…";
    /* the overlay over the pad */
    const o = $("over");
    if (v.ph === "choose") { o.hidden = false; o.innerHTML = v.choices ? `<div><h2>Pick a word to draw</h2><div class="choices">${v.choices.map((c, i) => `<button type="button" data-pick="${i}">${esc(c)}</button>`).join("")}</div><p style="margin-top:10px">or one is picked for you</p></div>` : `<div><h2>${esc(dn)} is picking a word…</h2></div>` }
    else if (v.ph === "reveal") { o.hidden = false; o.innerHTML = `<div><p>The word was</p><h2>${esc(v.word || "")}</h2>${v.gains && v.gains.length ? `<table>${v.gains.map(x => `<tr><td style="color:${x.c}">${esc(x.n)}</td><td class="p">+${x.p}</td></tr>`).join("")}</table>` : "<p>Nobody got it this time.</p>"}</div>` }
    else if (v.ph === "over") { o.hidden = false; o.innerHTML = `<div><h2>${v.gains && v.gains[0] ? esc(v.gains[0].n) + " wins!" : "Game over"}</h2><table>${(v.gains || []).map((x, i) => `<tr><td>${i + 1}.</td><td style="color:${x.c}">${esc(x.n)}</td><td class="p">${x.p}</td></tr>`).join("")}</table>${room && room.host ? `<div class="choices" style="margin-top:12px"><button type="button" data-lobby="1">Back to the lobby</button></div>` : `<p style="margin-top:10px">Waiting for the host…</p>`}</div>` }
    else o.hidden = true;
    $("playP").textContent = drawing ? "Draw it! Others guess in the box. Z undo · B pen · T thick · E eraser · F fill." : v.ph === "draw" ? `${dn} is drawing. Type your guesses on the screen.` : "";
    if (cue === "ok") sfx("ok");
  }
  $("over").onclick = e => {
    const b = e.target.closest("[data-pick]"); if (b) { act({ t: "pk", i: +b.dataset.pick }); return }
    if (e.target.closest("[data-lobby]") && room && room.host) backToLobby();
  };
  /* the clock */
  setInterval(() => {
    if (mode === "practice") { const left = Math.max(0, Math.ceil((endLocal - performance.now()) / 1000)); $("clock").textContent = left; $("clock").classList.toggle("low", left <= 10); if (!left && canDraw) { canDraw = false; $("word").textContent = "Time! New word?" } return }
    if (!V || V.ph === "over") { $("clock").textContent = "--"; $("clock").classList.remove("low"); return }
    const left = Math.max(0, Math.ceil((endLocal - performance.now()) / 1000));
    $("clock").textContent = left; $("clock").classList.toggle("low", V.ph === "draw" && left <= 10);
    if (V.ph === "draw" && left <= 5 && left > 0 && left !== lastBeep) { lastBeep = left; sfx("tick") }
    if (room && room.game) room.game.tick();
  }, 200);

  /* guesses and chat */
  $("guessF").onsubmit = e => { e.preventDefault(); const t = $("guessIn").value.trim(); if (!t) return; $("guessIn").value = ""; act({ t: "g", s: t.slice(0, 40) }) };

  /* ---------- rooms ---------- */
  let room = null, reqQ = [], curReq = null;
  /* what this screen does: on the host it goes straight into the game; on a guest it's sent to the host */
  function act(a) {
    if (!room) return;
    if (room.host) { const G = room.game; if (!G) return; if (a.t === "g") G.guess("h", a.s); else if (a.t === "pk") G.pick("h", a.i) }
    else room.G.send(a);
  }
  const seated = () => [{ id: "h", n: myName() }].concat(room.H.inside().map(g => ({ id: g.id, n: g.name, g })));
  function openHost() {
    if (!window.Peer && !N.DEV) { show("pMsg"); $("msgH").textContent = "Online play couldn't load"; $("msgP").textContent = "Check your connection or ad blocker and reload."; return }
    store.set("name", myName());
    room = { host: true, opts: { rounds: 3, time: 60, lang: "en" }, game: null };
    room.H = N.Host({
      name: myName(),
      onOpen(code) { room.code = code; $("code").textContent = N.fmtCode(code); say($("hostMsg"), "Room open. Send the code or the link to your friends.", 1); lobby() },
      onRequest(g) { reqQ.push(g); sfx("join"); nextReq() },
      onChange() { lobby() },
      onGone(g) { if (curReq === g) closeReq(); if (room && room.game) room.game.leave(g.id); else lobby() },
      onError(m) { say($("hostMsg"), m, 0) },
      onMsg(g, d) {
        const G = room && room.game; if (!G) return;
        if (d.t === "g" && typeof d.s === "string") G.guess(g.id, d.s);
        else if (d.t === "pk" && N.num(d.i, 0, 2)) G.pick(g.id, d.i | 0);
        else if (d.t === "gr" && typeof d.g === "string") G.drawn(g.id, d.g);
      }
    });
    room.H.full = () => 1 + room.H.inside().length >= MAXP;
    show("pHost"); lobby();
  }
  function say(el, t, ok) { el.textContent = t; el.className = "msg " + (ok ? "ok" : "err") }
  function lobby() {
    if (!room || !room.host) return;
    const ps = seated();
    $("pCount").textContent = ps.length;
    $("plist").innerHTML = ps.map((p, i) => `<li><i class="dot" style="background:${COLS[i]}"></i><span>${esc(p.n)}</span><small>${p.id === "h" ? "you, host" : ""}</small>${p.g ? `<button class="x" data-kick="${esc(p.id)}">Kick</button>` : ""}</li>`).join("");
    $("start").disabled = ps.length < 2;
    $("startNote").textContent = ps.length < 2 ? "You need at least 2 players (3 or more is more fun)." : `${ps.length} players ready.`;
    const list = ps.map((p, i) => ({ n: p.n, c: COLS[i] }));
    room.H.inside().forEach((g, i) => room.H.send(g, { t: "lob", players: list, you: i + 1 }));
  }
  $("plist").onclick = e => { const b = e.target.closest("[data-kick]"); if (!b || !room) return; const g = room.H.inside().find(x => x.id === b.dataset.kick); if (g) { room.H.kick(g); room.H.blocked.add(g.conn.peer) } };
  for (const [id, key, num] of [["oRounds", "rounds", 1], ["oTime", "time", 1], ["oLang", "lang", 0]]) $(id).onclick = e => { const b = e.target.closest("button"); if (!b || !room) return; $(id).querySelectorAll("button").forEach(x => x.setAttribute("aria-pressed", x === b)); room.opts[key] = num ? +b.dataset.v : b.dataset.v };
  $("copy").onclick = () => { const t = location.origin + location.pathname + "#join=" + (room && room.code || ""); (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(() => say($("hostMsg"), "Invite link copied.", 1), () => say($("hostMsg"), t, 1)) };
  $("closeRoom").onclick = () => { if (room && room.H) room.H.close(); room = null; show("pMenu") };
  /* join requests, one at a time */
  function nextReq() { if (curReq || !reqQ.length) return; curReq = reqQ.shift(); if (!room || !room.H.guests.has(curReq.id)) { curReq = null; return nextReq() } $("reqName").textContent = curReq.name; const d = $("req"); d.showModal ? d.showModal() : d.setAttribute("open", "") }
  function closeReq() { const d = $("req"); if (d.open) d.close(); curReq = null; setTimeout(nextReq, 200) }
  $("reqYes").onclick = () => { if (curReq && room) room.H.allow(curReq); closeReq() };
  $("reqNo").onclick = () => { if (curReq && room) room.H.decline(curReq); closeReq() };
  $("req").addEventListener("cancel", e => { e.preventDefault(); $("reqNo").click() });
  /* start */
  $("start").onclick = () => {
    if (!room || !room.host || $("start").disabled) return;
    const ps = seated().map((p, i) => ({ id: p.id, n: p.n, c: COLS[i] }));
    room.H.inGame = true;
    const G = room.game = Game(ps, room.opts, (id, v, cue) => {
      if (id === "h") return render(v, cue);
      const g = room.H.inside().find(x => x.id === id); if (g) room.H.send(g, { t: "st", s: v, cue });
    });
    G.onGrid = (s, except) => { if (except !== "h") setGrid(s); room.H.inside().forEach(g => { if (g.id !== except) room.H.send(g, { t: "gr", g: s }) }) };
    G.onSfx = k => { sfx(k); room.H.broadcast({ t: "fx", k }) };
    onDrawn = s => room.game && room.game.drawn("h", s);
    mode = "play"; show("pPlay"); clearPad(); G.start();
  };
  function backToLobby() { if (!room || !room.host) return; room.game = null; room.H.inGame = false; V = null; mode = "lobby"; resetScreen(); room.H.broadcast({ t: "back" }); show("pHost"); lobby() }
  function resetScreen() { canDraw = false; $("over").hidden = true; $("tools").hidden = true; $("word").className = "word"; $("word").textContent = "DOODLE DASH"; $("roundL").textContent = ""; $("who").innerHTML = ""; $("feed").innerHTML = ""; clearPad() }
  /* guests */
  $("joinF").onsubmit = e => {
    e.preventDefault();
    const code = N.cleanCode($("joinCode").value); if (code.length !== 8) { say($("joinMsg"), "A room code has 8 letters and digits.", 0); return }
    if (!window.Peer && !N.DEV) { say($("joinMsg"), "Online play couldn't load. Check your connection and reload.", 0); return }
    store.set("name", myName());
    say($("joinMsg"), "Knocking…", 1);
    room = { host: false };
    room.G = N.Guest({
      code, name: myName(),
      onWait() { show("pWait"); $("waitH").textContent = "Waiting for the host"; $("waitP").textContent = "The host has to allow you in."; $("wlist").innerHTML = "" },
      onMsg(d) {
        if (d.t === "lob" && Array.isArray(d.players)) { show("pWait"); mode = "lobby"; $("waitH").textContent = "You're in!"; $("waitP").textContent = "Waiting for the host to start the game."; $("wlist").innerHTML = d.players.slice(0, MAXP).map(p => `<li><i class="dot" style="background:${/^#[0-9a-f]{6}$/i.test(p.c) ? p.c : "#888"}"></i><span>${esc(N.cleanName(p.n))}</span></li>`).join(""); return }
        if (d.t === "st" && d.s && typeof d.s === "object") { const v = clean(d.s); if (!v) return; if (mode !== "play") { mode = "play"; show("pPlay"); clearPad() } if (v.ph === "choose") clearPad(); render(v, d.cue === "ok" ? "ok" : null); return }
        if (d.t === "gr" && typeof d.g === "string" && /^[0-9a-f]{1024}$/.test(d.g)) { if (!canDraw) setGrid(d.g); return }
        if (d.t === "fx" && ["go", "end"].includes(d.k)) { sfx(d.k); return }
        if (d.t === "back") { V = null; resetScreen(); show("pWait"); $("waitH").textContent = "Back in the lobby"; $("waitP").textContent = "Waiting for the host to start another game."; return }
      },
      onClose(why) { room = null; V = null; mode = "menu"; resetScreen(); show("pMsg"); $("msgH").textContent = "Disconnected"; $("msgP").textContent = why || "The room closed." },
      onError(m) { say($("joinMsg"), m, 0) }
    });
    onDrawn = s => room && room.G && room.G.send({ t: "gr", g: s });
  };
  $("leaveW").onclick = $("leave").onclick = () => {
    if (mode === "practice") { mode = "menu"; resetScreen(); $("newWord").hidden = true; show("pMenu"); return }
    if (!room) { show("pMenu"); return }
    if (room.host) { room.H.close() } else room.G.leave();
    room = null; V = null; mode = "menu"; resetScreen(); show("pMenu");
  };
  /* a view from the host is checked before it's drawn: plain values only */
  function clean(s) {
    const str = (x, n) => typeof x === "string" ? x.slice(0, n) : "", col = c => /^#[0-9a-f]{6}$/i.test(c) ? c : "#888888";
    if (!["choose", "draw", "reveal", "over"].includes(s.ph) || !Array.isArray(s.players) || !Array.isArray(s.feed)) return null;
    return {
      ph: s.ph, r: s.r | 0, R: s.R | 0, left: N.num(s.left, 0, 3e5) ? s.left : 0, drawer: str(s.drawer, 20), me: str(s.me, 20),
      players: s.players.slice(0, MAXP).map(p => ({ id: str(p.id, 20), n: N.cleanName(p.n), c: col(p.c), s: p.s | 0, ok: !!p.ok })),
      word: s.word ? str(s.word, 40) : null, hint: str(s.hint, 120),
      choices: Array.isArray(s.choices) ? s.choices.slice(0, 3).map(c => str(c, 40)) : null,
      feed: s.feed.slice(-40).map(f => ({ k: ["g", "ok", "sys", "close"].includes(f.k) ? f.k : "sys", n: str(f.n, 14), c: col(f.c), x: str(f.x, 120) })),
      gains: Array.isArray(s.gains) ? s.gains.slice(0, MAXP).map(x => ({ n: N.cleanName(x.n), c: col(x.c), p: x.p | 0 })) : null
    };
  }

  /* ---------- practice: draw a random prompt on your own ---------- */
  function practice() {
    mode = "practice"; room = null; V = null; resetScreen(); show("pPlay"); $("newWord").hidden = false;
    const lang = store.get("lang", "en"), w = pool(lang)[Math.floor(Math.random() * pool(lang).length)];
    canDraw = true; padw.classList.add("drawing"); $("tools").hidden = false; $("gridl").hidden = false; onDrawn = null;
    $("word").className = "word draw"; $("word").textContent = `Draw: ${w}`; $("roundL").textContent = "Practice";
    endLocal = performance.now() + 60000;
    $("feed").innerHTML = `<li class="sys">Practice pad: draw the word in 60 seconds. Nobody is guessing; this is for warming up.</li>`;
    $("playP").textContent = "Z undo · B pen · T thick · E eraser · F fill.";
  }
  $("practice").onclick = practice;
  $("newWord").onclick = () => { clearPad(); practice() };

  /* invite links: #join=CODE */
  const m = /join=([0-9A-Za-z-]{8,9})/.exec(location.hash);
  if (m) { $("joinCode").value = N.fmtCode(N.cleanCode(m[1])); show("pJoin") }
  /* for tests on localhost only */
  if (N.DEV) window.__dd = { view: () => V, act, game: () => room && room.game, grid: () => toStr(grid) };
})();
