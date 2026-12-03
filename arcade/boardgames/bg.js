/* The Back Room: the shelf, the chalkboard, and hosting / joining a table.
   Networking (codes, the Allow screen, safety checks) is the arcade's shared net.js. */
(function () {
  "use strict";
  const N = NSNet, $ = id => document.getElementById(id);
  const LS = "tds.arcade.backroom.";
  const store = { get(k, d) { try { const v = localStorage.getItem(LS + k); return v == null ? d : v } catch (_) { return d } }, set(k, v) { try { localStorage.setItem(LS + k, v) } catch (_) {} } };
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

  /* ---------- the games (working titles; boards and rules come later) ---------- */
  const hexCover = () => {
    const tiles = ["#2f7d4f", "#c9a24a", "#9a4a2a", "#8c9a9e", "#e3c25b", "#3f8f5f", "#b8703a", "#cfd8c8", "#2f7d4f", "#e3c25b", "#9a4a2a", "#3f8f5f", "#c9a24a", "#8c9a9e", "#b8703a", "#e3c25b", "#2f7d4f", "#9a4a2a", "#3f8f5f"];
    const pts = (cx, cy, r) => [0, 1, 2, 3, 4, 5].map(i => { const a = Math.PI / 3 * i + Math.PI / 6; return (cx + r * Math.cos(a)).toFixed(1) + "," + (cy + r * Math.sin(a)).toFixed(1) }).join(" ");
    let hx = "", k = 0;
    const rows = [3, 4, 5, 4, 3], r = 13, w = r * Math.sqrt(3);
    rows.forEach((n, j) => { for (let i = 0; i < n; i++) { const cx = 75 - (n - 1) * w / 2 + i * w, cy = 92 + (j - 2) * r * 1.5; hx += `<polygon points="${pts(cx, cy, r - .8)}" fill="${tiles[k++ % tiles.length]}" stroke="#1d140c" stroke-width="1.2"/>` } });
    return `<svg viewBox="0 0 150 190" aria-hidden="true"><rect width="150" height="190" fill="#1f4f74"/><path d="M0 150 Q40 140 75 152 T150 148 V190 H0Z" fill="#183e5c"/>
      <polygon points="${pts(75, 92, 62)}" fill="#e7d3a0" stroke="#1d140c" stroke-width="2"/>${hx}
      <rect x="0" y="0" width="150" height="34" fill="#c0392b"/><text x="75" y="24" font-family="Archivo Black,Arial Black,sans-serif" font-size="19" fill="#fff6dc" text-anchor="middle" letter-spacing="1">HEXFIELD</text>
      <text x="75" y="178" font-family="Archivo,Arial,sans-serif" font-weight="700" font-size="10" fill="#fff6dc" text-anchor="middle">trade · build · settle</text></svg>`;
  };
  const frontCover = () => `<svg viewBox="0 0 150 190" aria-hidden="true"><rect width="150" height="190" fill="#3d4a2c"/>
    <g fill="#7f8f55" stroke="#1d140c" stroke-width="1.5"><path d="M18 62 q12-14 30-8 q10 10 4 22 q-14 8-26 2 q-12-6-8-16z"/><path d="M62 52 q20-10 34 0 q6 14-6 20 q-16 6-26-4 q-6-8-2-16z"/>
    <path d="M104 64 q18-6 28 8 q4 16-10 22 q-16 2-22-10 q-4-12 4-20z"/><path d="M34 104 q14-8 24 4 q4 16-8 26 q-14 4-18-10 q-4-12 2-20z"/><path d="M80 100 q22-6 34 10 q4 18-14 22 q-20 2-24-14 q-2-12 4-18z"/></g>
    <g stroke="#d8321f" stroke-width="4" fill="none" stroke-linecap="round"><path d="M50 70 Q60 60 70 62"/><path d="M96 74 Q104 86 100 102"/></g>
    <polygon points="75,138 79,149 91,149 81,156 85,168 75,160 65,168 69,156 59,149 71,149" fill="#f2c23a" stroke="#1d140c" stroke-width="1.5"/>
    <rect x="0" y="0" width="150" height="34" fill="#1d140c"/><text x="75" y="24" font-family="Archivo Black,Arial Black,sans-serif" font-size="17" fill="#f2c23a" text-anchor="middle" letter-spacing="1">FRONTLINES</text>
    <text x="75" y="184" font-family="Archivo,Arial,sans-serif" font-weight="700" font-size="10" fill="#f6ecd0" text-anchor="middle">conquer the map</text></svg>`;
  const dustyCover = () => `<svg viewBox="0 0 150 190" aria-hidden="true"><rect width="150" height="190" fill="#5a5048"/><rect x="10" y="10" width="130" height="170" fill="none" stroke="#7d7064" stroke-width="3" stroke-dasharray="6 5"/>
    <text x="75" y="100" font-family="Archivo Black,Arial Black,sans-serif" font-size="44" fill="#7d7064" text-anchor="middle">?</text>
    <text x="75" y="140" font-family="Archivo,Arial,sans-serif" font-weight="700" font-size="11" fill="#a89878" text-anchor="middle">more games soon</text></svg>`;
  const GAMES = {
    hexfield: { title: "Hexfield", tag: "trade · build · settle", min: 3, max: 4, time: "60–90 min", cover: hexCover,
      blurb: "Settle a hex island. Gather timber, clay, grain, wool and stone, trade with the table, build roads and towns, and race to ten points." },
    frontlines: { title: "Frontlines", tag: "conquer the map", min: 2, max: 6, time: "60–120 min", cover: frontCover,
      blurb: "Command armies across a world map. Reinforce, attack with the dice, and hold whole regions for bonus troops. Last one standing wins." }
  };
  const COLORS = [["Red", "#d8321f"], ["Blue", "#2a8fd8"], ["Gold", "#f2c23a"], ["Green", "#2f9a5c"], ["Pink", "#b8206a"], ["White", "#f6ecd0"]];

  /* ---------- the shelf ---------- */
  const BOTTLE = ["#3f7d4c", "#7a3b2a", "#c9a24a", "#2a5a7a", "#6b2a4a", "#3f7d4c", "#9a6a2a", "#2a5a7a", "#7a3b2a", "#c9a24a", "#3f7d4c", "#6b2a4a"];
  $("bottles").innerHTML = BOTTLE.map((c, i) => `<i style="height:${34 + (i * 37 % 26)}px;background:linear-gradient(90deg,${c},#0006 70%)"></i>`).join("");
  let picked = null;
  function shelf() {
    $("boxes").innerHTML = Object.entries(GAMES).map(([id, g]) => `<button class="gbox" data-g="${id}" aria-pressed="${picked === id}" aria-label="${esc(g.title)}: ${g.min} to ${g.max} players">${g.cover()}<span class="lbl">${esc(g.title)}</span></button>`).join("")
      + `<div class="gbox dusty" aria-hidden="true">${dustyCover()}<span class="lbl">Coming soon</span></div>`;
  }
  function chalk() {
    const g = GAMES[picked];
    $("chalk").innerHTML = g ? `<h3>${esc(g.title)}</h3><p class="tag">${esc(g.tag)}</p><p>${esc(g.blurb)}</p>
      <ul><li>${g.min}–${g.max} players</li><li>${g.time}</li></ul><span class="soon">Board and rules coming soon</span>
      <div class="row"><button class="btn red" id="chalkHost">Host a table</button></div><p class="note" style="color:#cfe8d6;margin:0">You can already open a table and seat your friends.</p>`
      : `<h3>Tonight</h3><p class="hint">Pick a box off the shelf to see what it is.</p><p class="hint">Got a code from a friend? Join their table at the counter below.</p>`;
    const b = $("chalkHost"); if (b) b.onclick = () => openHost();
  }
  $("boxes").addEventListener("click", e => {
    const b = e.target.closest(".gbox[data-g]"); if (!b) return;
    if (room) return;   /* already at a table */
    picked = picked === b.dataset.g ? null : b.dataset.g; shelf(); chalk();
    const nb = document.querySelector(`.gbox[data-g="${picked}"]`); if (nb) nb.focus();
    if (!picked) show("pMain");
  });
  shelf(); chalk();

  /* ---------- panels ---------- */
  const panels = [...document.querySelectorAll(".panel")];
  function show(id) { for (const p of panels) p.hidden = p.id !== id }
  document.addEventListener("click", e => { const g = e.target.closest("[data-go]"); if (g) { if (g.dataset.go === "pMain" && room) leave(); else show(g.dataset.go) } });
  const say = (el, t, ok) => { el.className = "msg " + (ok ? "ok" : "err"); el.textContent = t };

  /* one name, editable at the counter and on the host screen */
  const nameIns = [...document.querySelectorAll(".nameIn")];
  nameIns.forEach(el => {
    el.value = store.get("name", "");
    el.addEventListener("input", () => { for (const o of nameIns) if (o !== el) o.value = el.value });
    el.addEventListener("change", () => { const v = el.value.trim() ? N.cleanName(el.value) : ""; for (const o of nameIns) o.value = v; store.set("name", v) });
  });
  const myName = () => N.cleanName(nameIns[0].value);
  const peerOK = () => window.Peer || (N.DEV && new URLSearchParams(location.search).get("net") === "local");

  /* ---------- the table drawing ---------- */
  function drawTable(svg, players, max, me) {
    const cx = 200, cy = 150, rx = 120, ry = 78;
    let h = `<ellipse cx="${cx}" cy="${cy + 10}" rx="${rx + 18}" ry="${ry + 18}" fill="#1a0f07"/><ellipse cx="${cx}" cy="${cy}" rx="${rx + 14}" ry="${ry + 14}" fill="#5a371c" stroke="#000" stroke-width="3"/>
      <ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="#1d5a3a" stroke="#0f3a24" stroke-width="3"/>`;
    for (let i = 0; i < max; i++) {
      const a = -Math.PI / 2 + i * 2 * Math.PI / max, x = cx + (rx + 40) * Math.cos(a), y = cy + (ry + 40) * Math.sin(a), p = players[i];
      const col = p ? COLORS[p.c] ? COLORS[p.c][1] : "#888" : "none";
      h += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="20" fill="${p ? col : "#2a180c"}" stroke="${p && i === me ? "#f2c23a" : "#000"}" stroke-width="${p && i === me ? 5 : 3}" ${p ? "" : 'stroke-dasharray="5 4"'}/>`;
      if (p) {
        h += `<text x="${x.toFixed(1)}" y="${(y + 36).toFixed(1)}" font-family="Archivo,Arial,sans-serif" font-weight="700" font-size="13" fill="#f6ecd0" text-anchor="middle" paint-order="stroke" stroke="#000" stroke-width="3">${esc(p.n)}${p.h ? " ★" : ""}</text>`;
        if (p.r) h += `<text x="${x.toFixed(1)}" y="${(y + 5).toFixed(1)}" font-family="Archivo Black,Arial Black,sans-serif" font-size="14" fill="#000" text-anchor="middle">✓</text>`;
      } else h += `<text x="${x.toFixed(1)}" y="${(y + 4).toFixed(1)}" font-family="VT323,monospace" font-size="15" fill="#b9a98a" text-anchor="middle">open</text>`;
    }
    svg.innerHTML = h;
  }
  function swatches(el, mine, taken, onPick) {
    el.innerHTML = COLORS.map(([n, c], i) => `<button style="background:${c}" data-c="${i}" aria-label="${n}" aria-pressed="${i === mine}" ${taken.includes(i) && i !== mine ? "disabled" : ""}></button>`).join("");
    el.onclick = e => { const b = e.target.closest("button[data-c]"); if (b && !b.disabled) onPick(+b.dataset.c) };
  }

  /* ---------- hosting ---------- */
  let room = null, reqQ = [], curReq = null, reqTimer = 0;
  function openHost() {
    if (!picked) return;
    const g = GAMES[picked];
    $("hostH").textContent = `Host a table of ${g.title}`;
    const seg = $("hostSeats");
    seg.innerHTML = Array.from({ length: g.max - g.min + 1 }, (_, i) => g.min + i).map(n => `<button data-v="${n}" aria-pressed="${n === g.max}">${n}</button>`).join("");
    seg.onclick = e => { const b = e.target.closest("button"); if (b) seg.querySelectorAll("button").forEach(x => x.setAttribute("aria-pressed", x === b)) };
    say($("hostMsg"), "", 1);
    show("pHost");
  }
  $("hostGo").onclick = () => {
    if (!peerOK()) { say($("hostMsg"), "Online play couldn't load. Check your connection or ad blocker and reload.", 0); return }
    for (const el of nameIns) el.dispatchEvent(new Event("change"));
    const max = +$("hostSeats").querySelector("[aria-pressed=true]").dataset.v;
    say($("hostMsg"), "Opening the table…", 1);
    room = { game: picked, max, me: { n: myName(), c: 0, r: true, h: true }, H: null, playing: false };
    room.H = N.Host({
      onOpen(code) { const again = !!room.code; room.code = code; $("roomCode").textContent = N.fmtCode(code); if (!room.playing) show("pRoom");
        say($("roomMsg"), again ? "New code ready. The old one no longer works; everyone at the table stays." : "Table open. Send the code or link to your friends.", 1); renderRoom() },
      onError(msg) { say($("hostMsg"), msg, 0); say($("roomMsg"), msg, 0) },
      onRequest(g) { reqQ.push(g); nextReq() },
      onAutoLock() { $("lock").checked = true; say($("roomMsg"), "Table locked after several declined requests. Unlock it, or make a new code, if you're expecting someone.", 0) },
      onChange() { renderRoom(); lobbyOut() },
      onMsg(g, d) {
        /* the only things a seated guest may change: their colour and whether they're ready */
        if (d.t === "col" && N.num(d.c, 0, COLORS.length - 1) && !taken(g).includes(d.c | 0)) { g.c = d.c | 0; renderRoom(); lobbyOut() }
        else if (d.t === "rdy" && typeof d.r === "boolean") { g.r = d.r; renderRoom(); lobbyOut() }
      },
      onGone(g) {
        reqQ = reqQ.filter(x => x !== g); if (curReq === g) closeReq();
        if (room && room.playing && g.state === "in") toastRoom(`${g.name} left the table.`);
        renderRoom(); lobbyOut();
      }
    });
    room.H.full = () => 1 + room.H.inside().length >= room.max;
    shelf();
  };
  const taken = except => [room.me.c, ...room.H.inside().filter(g => g !== except).map(g => g.c)];
  const firstFree = () => { const t = taken(); return COLORS.findIndex((_, i) => !t.includes(i)) };
  const seated = () => [room.me, ...room.H.inside().map(g => ({ n: g.name, c: g.c, r: !!g.r, h: false, g }))];
  function nextReq() {
    if (curReq || !reqQ.length || !room) return;
    curReq = reqQ.shift();
    if (room.H.full()) { room.H.decline(curReq, "The table is full."); curReq = null; nextReq(); return }
    $("reqName").textContent = curReq.name;
    let left = 60; $("reqT").textContent = left;
    reqTimer = setInterval(() => { left--; $("reqT").textContent = Math.max(0, left); if (left <= 0) closeReq() }, 1000);
    if (!$("req").open) $("req").showModal();
    $("reqNo").focus();
  }
  function closeReq() { clearInterval(reqTimer); curReq = null; if ($("req").open) $("req").close(); setTimeout(nextReq, 150) }
  $("reqYes").onclick = () => {
    const g = curReq; if (!g) return;
    if (room.H.full()) { room.H.decline(g, "The table is full."); closeReq(); return }
    g.c = firstFree(); g.r = false;
    if (room.H.allow(g)) say($("roomMsg"), `${g.name} sat down.`, 1);
    closeReq(); renderRoom(); lobbyOut();
  };
  $("reqNo").onclick = () => { if (curReq) room.H.decline(curReq); closeReq() };
  $("req").addEventListener("cancel", e => { e.preventDefault(); $("reqNo").click() });

  function renderRoom() {
    if (!room || !room.H) return;
    const g = GAMES[room.game], ps = seated();
    $("roomH").textContent = `Your ${g.title} table`;
    const who = $("who"); who.textContent = "";
    for (const p of ps) {
      const li = document.createElement("li"), s = document.createElement("span"), dot = document.createElement("span"), sm = document.createElement("small");
      dot.className = "dot"; dot.style.background = COLORS[p.c][1]; s.append(dot, document.createTextNode(p.n + " "));
      sm.textContent = p.h ? "(you, host)" : (p.r ? "ready" : "not ready") + (p.g.rtt ? ` · ${Math.round(p.g.rtt)} ms` : ""); s.append(sm); li.append(s);
      if (p.g) { const k = document.createElement("button"); k.className = "x"; k.textContent = "Kick"; k.onclick = () => { room.H.kick(p.g); room.H.blocked.add(p.g.conn.peer) }; li.append(k) }
      who.append(li);
    }
    drawTable($("tableSvg"), ps, room.max, 0);
    swatches($("hostSw"), room.me.c, taken(), c => { room.me.c = c; renderRoom(); lobbyOut() });
    const need = Math.max(0, g.min - ps.length), waiting = ps.filter(p => !p.r).map(p => p.n);
    $("startGo").disabled = need > 0 || waiting.length > 0;
    $("startNote").textContent = need ? `${g.title} needs at least ${g.min} players: ${need} more to go.` : waiting.length ? `Waiting for ${waiting.join(", ")} to be ready.` : `Everyone's ready.`;
  }
  function lobbyOut() {
    if (!room || !room.H) return;
    const ps = seated().map(p => ({ n: p.n, c: p.c, r: p.r, h: p.h }));
    room.H.inside().forEach((g, i) => room.H.send(g, { t: "lobby", game: room.game, max: room.max, players: ps, you: i + 1 }));
  }
  $("lock").onchange = e => { if (room) room.H.locked = e.target.checked };
  $("newCode").onclick = () => { if (!room) return; $("roomCode").textContent = "····-····"; room.H.rotate() };
  $("copyLink").onclick = () => copy(location.origin + location.pathname + "#join=" + room.code, "Invite link copied.");
  $("copyCode").onclick = () => copy(N.fmtCode(room.code), "Code copied.");
  function copy(t, ok) { (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(() => say($("roomMsg"), ok, 1), () => say($("roomMsg"), t, 1)) }
  $("startGo").onclick = () => {
    if (!room || $("startGo").disabled) return;
    room.playing = true; room.H.inGame = true;
    const ps = seated().map(p => ({ n: p.n, c: p.c, r: p.r, h: p.h }));
    room.H.inside().forEach((g, i) => room.H.send(g, { t: "go", game: room.game, players: ps, you: i + 1 }));
    playView(room.game, ps, 0, true);
  };
  function backToLobby() { if (!room) return; room.playing = false; room.H.inGame = false; for (const g of room.H.inside()) g.r = false; show("pRoom"); renderRoom(); lobbyOut() }
  function closeRoom() { if (room && room.H) room.H.close(); room = null; reqQ = []; if ($("req").open) closeReq(); shelf(); show("pMain") }
  $("roomClose").onclick = closeRoom;
  setInterval(() => { if (room && room.H) { room.H.ping(); if (!$("pRoom").hidden) renderRoom() } }, 1500);
  function toastRoom(t) { $("playP").textContent = t; $("live").textContent = t }

  /* ---------- the game view (placeholder for now) ---------- */
  function playView(game, players, me, host) {
    const g = GAMES[game] || { title: "the game" };
    $("playH").textContent = `${g.title}: the box is open`;
    $("playP").textContent = "Everyone's connected and seated. The board and rules for this game are coming next.";
    drawTable($("playSvg"), players, players.length, me);
    const row = $("playRow"); row.textContent = "";
    const btn = (t, cls, f) => { const b = document.createElement("button"); b.className = "btn " + cls; b.textContent = t; b.onclick = f; row.append(b) };
    if (host) { btn("Back to the lobby", "", backToLobby); btn("Close the table", "red", closeRoom) }
    else btn("Leave the table", "ghost", leave);
    show("pTable");
  }

  /* ---------- joining ---------- */
  $("joinCode").addEventListener("input", e => { const c = N.cleanCode(e.target.value); e.target.value = c.length > 4 ? N.fmtCode(c) : c });
  $("joinF").onsubmit = e => {
    e.preventDefault();
    const code = N.cleanCode($("joinCode").value);
    if (code.length !== 8) { say($("joinMsg"), "Table codes have 8 characters, like ABCD-EFGH.", 0); return }
    if (!peerOK()) { say($("joinMsg"), "Online play couldn't load. Check your connection or ad blocker and reload.", 0); return }
    for (const el of nameIns) el.dispatchEvent(new Event("change"));
    say($("joinMsg"), "", 1);
    $("waitH").textContent = "Connecting…"; $("waitP").textContent = "Looking for the table."; $("gExtra").hidden = true; $("gTableSvg").hidden = true;
    show("pWait");
    room = { G: null, guest: true, ready: false };
    room.G = N.Guest({
      code, name: myName(),
      onWait() { $("waitH").textContent = "Waiting for the host…"; $("waitP").textContent = `The host has to let you sit down. They'll see you as "${myName()}".` },
      onMsg: guestMsg,
      onClose(why) { const was = room && room.seatedOnce; room = null; shelf(); $("msgH").textContent = was ? "You left the table" : "Couldn't join"; $("msgP").textContent = why; show("pMsg") }
    });
  };
  function guestMsg(d) {
    if (!room || !room.guest) return;
    if ((d.t === "lobby" || d.t === "go") && Array.isArray(d.players) && d.players.length <= 6) {
      const ps = d.players.slice(0, 6).map(p => ({ n: N.cleanName(p && p.n), c: N.num(p && p.c, 0, 5) ? p.c | 0 : 0, r: !!(p && p.r), h: !!(p && p.h) }));
      const you = N.num(d.you, 0, 5) ? d.you | 0 : -1, g = GAMES[d.game] || { title: "a game", min: 2 }, max = N.num(d.max, 2, 6) ? d.max | 0 : ps.length;
      room.seatedOnce = true;
      if (d.t === "go") { playView(d.game, ps, you, false); return }
      $("waitH").textContent = `You're at the ${g.title} table`;
      $("waitP").textContent = "Pick a colour and say when you're ready. The host starts the game.";
      $("gExtra").hidden = false; $("gTableSvg").hidden = false;
      drawTable($("gTableSvg"), ps, max, you);
      const mine = ps[you] ? ps[you].c : 0;
      swatches($("guestSw"), mine, ps.map(p => p.c), c => room.G.send({ t: "col", c }));
      $("ready").checked = !!(ps[you] && ps[you].r);
      show("pWait");
    }
  }
  $("ready").onchange = e => { if (room && room.G) room.G.send({ t: "rdy", r: e.target.checked }) };
  function leave() { if (room && room.H) { closeRoom(); return } if (room && room.G) room.G.leave(); room = null; shelf(); show("pMain") }
  $("leaveRoom").onclick = leave;

  /* invite links: #join=CODE fills in the code */
  const jm = location.hash.match(/join=([0-9A-Za-z-]{8,9})/);
  if (jm) { $("joinCode").value = N.fmtCode(N.cleanCode(jm[1])); history.replaceState(null, "", location.pathname + location.search); (nameIns[0].value ? $("joinCode") : nameIns[0]).focus() }
  show("pMain");
  addEventListener("beforeunload", () => { if (room && room.H) room.H.close(); if (room && room.G) room.G.leave() });
})();
