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
  const nmCover = () => `<svg viewBox="0 0 150 190" aria-hidden="true"><rect width="150" height="190" fill="#15121c"/>
    <g fill="#2a2440"><rect x="0" y="60" width="38" height="90"/><rect x="40" y="44" width="30" height="106"/><rect x="74" y="70" width="34" height="80"/><rect x="112" y="52" width="38" height="98"/></g>
    <path d="M0 64 Q38 78 75 66 T150 62" stroke="#3a3350" stroke-width="1.5" fill="none"/>
    <g>${[8, 22, 36, 50, 64, 78, 92, 106, 120, 134].map((x, i) => `<rect x="${x}" y="${64 + Math.round(Math.sin(i) * 4)}" width="7" height="9" rx="2" fill="${["#d8452f", "#f2c23a", "#ff8a3a"][i % 3]}"/>`).join("")}</g>
    <rect x="0" y="150" width="150" height="40" fill="#3b3a44"/>
    <g transform="translate(22 128)"><rect x="0" y="10" width="22" height="12" fill="#2a8fd8"/><rect x="18" y="2" width="10" height="10" fill="#2a8fd8"/><path d="M19 2 l2 -5 l2 5 M25 2 l2 -5 l2 5" fill="#2a8fd8"/><rect x="24" y="5" width="3" height="2" fill="#c8ff6a"/><rect x="-6" y="4" width="4" height="12" fill="#2a8fd8" transform="rotate(-20)"/></g>
    <g transform="translate(96 112)"><rect x="0" y="16" width="34" height="22" fill="#5a371c"/><path d="M-4 18 L17 2 L38 18Z" fill="#f2c23a"/><rect x="13" y="24" width="8" height="14" fill="#ffcf6a"/></g>
    <rect x="0" y="0" width="150" height="34" fill="#f2c23a"/><text x="75" y="24" font-family="Archivo Black,Arial Black,sans-serif" font-size="17" fill="#1d140c" text-anchor="middle" letter-spacing="1">NIGHT MARKET</text>
    <text x="75" y="182" font-family="Archivo,Arial,sans-serif" font-weight="700" font-size="10" fill="#f6ecd0" text-anchor="middle">lanterns vs alley cats</text></svg>`;
  const dustyCover = () => `<svg viewBox="0 0 150 190" aria-hidden="true"><rect width="150" height="190" fill="#5a5048"/><rect x="10" y="10" width="130" height="170" fill="none" stroke="#7d7064" stroke-width="3" stroke-dasharray="6 5"/>
    <text x="75" y="100" font-family="Archivo Black,Arial Black,sans-serif" font-size="44" fill="#7d7064" text-anchor="middle">?</text>
    <text x="75" y="140" font-family="Archivo,Arial,sans-serif" font-weight="700" font-size="11" fill="#a89878" text-anchor="middle">more games soon</text></svg>`;
  /* bright potion green so it stands apart from Night Market's dark box; a big black cauldron, violet brew, orange fire */
  const covCover = () => `<svg viewBox="0 0 150 190" aria-hidden="true"><rect width="150" height="190" fill="#7fd36a"/>
    <g fill="#b9f0a0">${[[16, 52], [130, 60], [22, 100], [126, 108], [104, 46]].map(([x, y]) => `<rect x="${x}" y="${y}" width="5" height="5"/>`).join("")}</g>
    <path d="M30 46 L20 70 L40 70Z" fill="#1d140c"/><rect x="14" y="68" width="32" height="5" fill="#1d140c"/>
    <circle cx="118" cy="80" r="13" fill="#fff6dc"/><circle cx="124" cy="75" r="11" fill="#7fd36a"/>
    <circle cx="62" cy="72" r="6" fill="#b07aff" stroke="#000" stroke-width="2"/><circle cx="84" cy="60" r="4" fill="#b07aff" stroke="#000" stroke-width="2"/><circle cx="74" cy="84" r="5" fill="#b07aff" stroke="#000" stroke-width="2"/>
    <path d="M22 104 Q75 90 128 104 L120 150 Q75 166 30 150Z" fill="#141018" stroke="#000" stroke-width="3"/>
    <rect x="16" y="98" width="118" height="12" rx="6" fill="#26222c" stroke="#000" stroke-width="3"/>
    <ellipse cx="75" cy="101" rx="52" ry="5" fill="#b07aff"/>
    <rect x="40" y="150" width="8" height="14" fill="#141018"/><rect x="102" y="150" width="8" height="14" fill="#141018"/>
    <path d="M52 168 l8 -16 l7 12 l8 -18 l8 18 l7 -12 l8 16Z" fill="#ff8a2a" stroke="#000" stroke-width="2"/><path d="M66 168 l9 -12 l9 12Z" fill="#ffd24a"/>
    <rect x="0" y="0" width="150" height="34" fill="#5b3a8c"/><rect x="0" y="34" width="150" height="3" fill="#000"/>
    <text x="75" y="24" font-family="Archivo Black,Arial Black,sans-serif" font-size="14" fill="#f2c23a" text-anchor="middle" letter-spacing=".5">COVEN SUPPER</text>
    <rect x="0" y="172" width="150" height="18" fill="#5b3a8c"/><text x="75" y="185" font-family="Archivo,Arial,sans-serif" font-weight="700" font-size="9" fill="#fff6dc" text-anchor="middle">brew together · drink each other's</text></svg>`;
  const GAMES = {
    hexfield: { title: "Hexfield", tag: "trade · build · settle", min: 3, max: 6, def: 4, time: "60–90 min", cover: hexCover, spine: 0xc0392b, playable: true,
      blurb: "Settle hex islands, trade with the table, build roads and towns, and race to ten points. Four themes: Sky Islands, Neon Sprawl, Planet Foundry and Gunsmoke Gulch. 3 to 6 players: with 5 or 6 the island grows and everyone gets a building phase between turns." },
    nightmarket: { title: "Night Market", tag: "pick a faction · 2 to 4 players", min: 2, max: Math.min(4, (window.NM && NM.ROSTER.length) || 2),   /* seats grow with the roster, up to 4 */ time: "45–75 min", cover: nmCover, spine: 0x2a2440, playable: true, table: "long",
      blurb: "Every faction plays by its own rules: pick yours. The Lantern Guild builds stalls and lights up the streets; the Alley Cats smuggle crates through the dark (some are decoys); the Mycelium spreads spores and takes over warriors. Any line-up for 2 to 4 players." },
    coven: { title: "Coven Supper", tag: "a shared-deck brewing game · 2 to 5 witches", min: 2, max: 5, def: 4, time: "30–45 min", cover: covCover, spine: 0x4fae4a, playable: true, beta: true, table: "long",
      blurb: "The coven shares one Cauldron: every brew you buy goes in with your colour. Drink your own for full strength; drink a rival's for a weaker sip, and they earn praise. Meet the Coven Mother's asks and collect full circles of Earth, Water, Fire and Air. Empty seats can be filled with bots." }
  };
  const COLORS = [["Red", "#e3241b"], ["Blue", "#1b4dff"], ["Jade", "#00b894"], ["Black", "#161616"], ["Purple", "#8a2be2"], ["Pink", "#ff3fb4"]];

  /* ---------- the shelf (3D, in bar3d.js) ---------- */
  BAR.setGames([...Object.entries(GAMES).map(([id, g]) => ({ id, svg: g.cover(), spine: g.spine })), ...[1, 2, 3].map(k => ({ id: "dusty" + k, svg: dustyCover(), spine: 0x5a5048, dusty: true }))]);
  let picked = null;
  const CHALK0 = [{ t: "Tonight" }, { t: "Pick a box off the shelf to see what it is." }, { t: "Got a code from a friend? Join their table below.", c: "#ffe9a8" }];
  BAR.setChalk(CHALK0);
  function gamesList() {
    $("games").innerHTML = Object.entries(GAMES).map(([id, g]) => `<button class="gpick" data-g="${id}" aria-pressed="${picked === id}">${g.cover()}${esc(g.title)}${g.beta ? `<span class="betatag" title="New and still being tuned">Beta</span>` : ""}</button>`).join("");
  }
  function pick(id) {
    if (room) return;   /* already at a table */
    picked = id; BAR.pick(id); gamesList();
    const g = GAMES[id];
    if (!g) { BAR.setChalk(CHALK0); show("pMain"); return }
    const note = g.playable ? (g.beta ? "Beta: playable, still being tuned" : "Ready to play") : "Board and rules coming soon";
    BAR.setChalk([{ t: g.title }, { t: g.tag, c: "#cfe8d6" }, { t: `${g.min}-${g.max} players · ${g.time}`, c: "#ffe9a8" }, { t: note, c: "#ffe9a8" }]);
    $("boxInfo").innerHTML = `<h3>${esc(g.title)}${g.beta ? ` <span class="betatag">Beta</span>` : ""}</h3><p class="tag">${esc(g.tag)}</p><p>${esc(g.blurb)}</p><ul><li>${g.min}–${g.max} players</li><li>${g.time}</li></ul><span class="soon">${note}</span>`;
    show("pBox");
  }
  BAR.onPick(id => pick(picked === id ? null : id));
  $("games").addEventListener("click", e => { const b = e.target.closest(".gpick"); if (b) pick(picked === b.dataset.g ? null : b.dataset.g) });
  $("boxHost").onclick = () => openHost();
  $("boxBack").onclick = () => pick(null);
  gamesList();

  /* ---------- panels ---------- */
  const panels = [...document.querySelectorAll(".panel")];
  function show(id) {
    const was = panels.find(p => !p.hidden);
    for (const p of panels) p.hidden = p.id !== id;
    /* a new panel starts at its top (the side column scrolls on its own on wide screens) */
    if (!was || was.id !== id) { const dk = document.querySelector(".body>.deck"); if (dk) dk.scrollTop = 0 }
    /* the camera follows: the shelf while browsing, the table once you're sitting at one */
    const atTable = id === "pRoom" || id === "pTable" || (id === "pWait" && !$("gExtra").hidden);
    BAR.view(id === "pGame" || id === "pNM" || id === "pCov" ? "board" : atTable ? "table" : "shelf");
    if (id !== "pCov") CovBoard.hide();
    if (id !== "pGame") HexBoard.hide();
    if (id !== "pNM") NMBoard.hide();
    if (id !== "pRoom" && id !== "pWait") NMBoard.minis(false);
    /* a game starts from a button low on the page: bring the board back into view */
    if ((id === "pNM" || id === "pGame" || id === "pCov") && $("screen") && $("screen").getBoundingClientRect().top < 0) $("screen").scrollIntoView({ block: "start" });
    $("hint3d").textContent = id === "pMain" ? "click a box on the shelf" : "";
  }
  document.addEventListener("click", e => { const g = e.target.closest("[data-go]"); if (g) { if (g.dataset.go === "pMain" && room) leave(); else if (g.dataset.go === "pMain") pick(null); else show(g.dataset.go) } });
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

  /* ---------- the table (3D) ---------- */
  const table3d = (players, max, me, game, open, noBox) => BAR.table(players.map(p => ({ n: p.n, c: COLORS[p.c] ? COLORS[p.c][1] : "#888", r: p.r, h: p.h })), max, me, game, !!open, !!noBox, GAMES[game] && GAMES[game].table);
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
    seg.innerHTML = Array.from({ length: g.max - g.min + 1 }, (_, i) => g.min + i).map(n => `<button data-v="${n}" aria-pressed="${n === (g.def || g.max)}">${n}</button>`).join("");
    seg.onclick = e => { const b = e.target.closest("button"); if (b) seg.querySelectorAll("button").forEach(x => x.setAttribute("aria-pressed", x === b)) };
    say($("hostMsg"), "", 1);
    show("pHost");
    $("hostBack").onclick = () => pick(picked);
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
        else if (d.t === "nmpick" && room.game === "nightmarket" && !room.playing && (d.f === null || (typeof d.f === "string" && NM.F[d.f]))) { if (nmClaim(g, d.f)) { renderRoom(); lobbyOut() } }
        /* a move in the game: the rules check everything */
        else if (d.t === "nm" && room.nm && g.seat > 0 && d.a && typeof d.a === "object" && !Array.isArray(d.a)) {
          const e = room.nm.apply(g.seat, d.a); if (e) room.H.send(g, { t: "nmerr", m: e });
        }
        else if (d.t === "cv" && room.cv && g.seat > 0 && d.a && typeof d.a === "object" && !Array.isArray(d.a)) {
          const e = room.cv.apply(g.seat, d.a); if (e) room.H.send(g, { t: "cverr", m: e });
        }
        else if (d.t === "hx" && room.hx && g.seat > 0 && d.a && typeof d.a === "object" && !Array.isArray(d.a)) {
          const e = room.hx.apply(g.seat, d.a); if (e) room.H.send(g, { t: "hxerr", m: e });
        }
      },
      onGone(g) {
        reqQ = reqQ.filter(x => x !== g); if (curReq === g) closeReq();
        if (room && room.playing && g.state === "in") { toastRoom(`${g.name} left the table.`); if (room.hx && g.seat > 0) room.hx.away(g.seat, true); if (room.cv && g.seat > 0) room.cv.botify(g.seat) }
        renderRoom(); lobbyOut();
      }
    });
    room.H.full = () => 1 + room.H.inside().length + (room.game === "coven" ? COVO.bots : 0) >= room.max;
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

  /* Hexfield options (host) */
  const HX = { theme: "sky", layout: "classic", board: "random", target: 10, friendly: false, fair: true, exp: { reaches: false, orders: false, omens: false, council: false, guilds: false } };
  const EXP_KEYS = ["reaches", "orders", "omens", "council", "guilds"];
  /* the expansion switches, named by the theme */
  /* the expansions, in two tabs: small additions (rule modules) and full expansions (they bring their own maps,
     and carry the same tag as their maps in the picker) */
  const FULL = { reaches: "SEA" };
  let hxExpTab = "small";
  function hxExpBoxes() {
    const t = HexThemes[HX.theme] || HexThemes.sky;
    const keys = EXP_KEYS.filter(k => (hxExpTab === "full") === !!FULL[k]);
    const on = full => EXP_KEYS.filter(k => !!FULL[k] === full && HX.exp[k]).length;
    $("hxExpTabs").innerHTML = [["small", "Small additions", false], ["full", "Full expansions", true]].map(([id, label, full]) => `<button type="button" role="tab" data-xtab="${id}" aria-pressed="${hxExpTab === id}" aria-selected="${hxExpTab === id}">${label}${on(full) ? `<small aria-label="${on(full)} on">${on(full)}</small>` : ""}</button>`).join("");
    $("hxExp").innerHTML = keys.map(k => `<label><input type="checkbox" data-exp="${k}" ${HX.exp[k] ? "checked" : ""}><b>${esc(HexExp.expName(t, k))}${FULL[k] ? `<span class="xtag">${FULL[k]}</span>` : ""}</b><small>${esc(HexExp.words(HexExp.BLURB[k], t))}</small></label>`).join("");
  }

  /* options from the host, checked before use */
  const cleanExp = e => Object.fromEntries(EXP_KEYS.map(k => [k, !!(e && e[k])]));
  $("hxTheme").innerHTML = Object.entries(HexThemes).map(([id, t]) => `<option value="${id}">${esc(t.name)}</option>`).join("");
  /* what the picked theme is: its blurb and its five resources, and its names in the other options */
  function hxThemeInfo() {
    const t = HexThemes[HX.theme] || HexThemes.sky; window.__hxThemeKey = HX.theme;   /* the TV guide speaks this theme */
    $("hxThemeD").innerHTML = `<p>${esc(t.blurb)}</p><div class="sw">${t.res.map(r => `<span style="background:${r.c}">${esc(r.n)}</span>`).join("")}</div>`;
    $("hxTargetL").textContent = `${t.vp.charAt(0).toUpperCase() + t.vp.slice(1)} to win`;
    hxExpBoxes();
    $("hxFriendlyL").textContent = `Friendly ${t.robberShort || "robber"}: it can't target anyone with 2 ${t.vp} or less`;
  }
  $("hxTheme").onchange = e => { HX.theme = e.target.value; hxThemeInfo(); lobbyOut() };
  hxThemeInfo();
  /* map picker: a small silhouette of every island */
  const mapSvg = id => {
    const G = HexRules.geo(id), w = G.w + .3, d = G.d + .3, r = .97;
    const poly = h => [...Array(6)].map((_, i) => { const a = Math.PI / 180 * (60 * i - 30); return (h.x + r * Math.cos(a)).toFixed(2) + "," + (h.z + r * Math.sin(a)).toFixed(2) }).join(" ");
    const cls = { "~": "sea", f: "fog", g: "gold" };
    return `<svg viewBox="${-w} ${-d} ${2 * w} ${2 * d}" preserveAspectRatio="xMidYMid meet" aria-hidden="true">${G.hexes.map(h => `<polygon points="${poly(h)}"${cls[h.k] ? ` class="${cls[h.k]}"` : ""}/>`).join("")}</svg>`;
  };
  $("hxLayout").innerHTML = Object.entries(HexRules.LAYOUTS).map(([id, l]) => `<button type="button" role="radio" data-v="${id}" title="${esc(l.d)}" aria-checked="${id === HX.layout}">${l.big ? `<span class="big56">5–6</span>` : ""}${l.sea ? `<span class="seab">SEA</span>` : ""}${mapSvg(id)}${esc(l.n)}</button>`).join("")
    + `<button type="button" role="radio" data-v="random" title="A different island every game" aria-checked="${HX.layout === "random"}"><span class="rnd" aria-hidden="true">?</span>Random</button>`;
  $("hxLayout").onclick = e => { const b = e.target.closest("button[data-v]"); if (!b) return; HX.layout = b.dataset.v; $("hxLayout").querySelectorAll("button").forEach(x => x.setAttribute("aria-checked", x === b)); $("hxLayoutD").textContent = layoutNote(HX.layout); lobbyOut() };
  const layoutNote = id => (id === "random" ? "A different island shape every game, sized for the number of players." : (HexRules.LAYOUTS[id] || HexRules.LAYOUTS.classic).d + ` ${HexRules.geo(id).hexes.length} islands.`);
  /* the island on the table while everyone sits down: the picked theme and map (random ones show an example) */
  let prevKey = "", prevSeed = 1;
  function hxPreview(opts, n) {
    if (!window.HexBoard || !HexBoard.preview) return;
    n = Math.max(3, Math.min(6, n));
    const key = JSON.stringify([opts.theme, opts.layout, opts.board, opts.fair, !!(opts.exp && opts.exp.reaches), n]);
    if (key !== prevKey) { prevKey = key; prevSeed = 1 + Math.floor(Math.random() * 1e9) }
    let sd = prevSeed; const rnd = () => { sd = sd + 0x6D2B79F5 >>> 0; let t = sd; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296 };
    const s = HexRules.newGame(Array.from({ length: n }, (_, i) => ({ name: "Seat " + (i + 1), color: "#888888" })), { layout: opts.layout, board: opts.board, fair: opts.fair !== false, exp: { reaches: !!(opts.exp && opts.exp.reaches) } }, rnd);
    HexBoard.preview(HexRules.view(s, 0), HexThemes[opts.theme] || HexThemes.sky);
  }
  $("hxLayoutD").textContent = layoutNote(HX.layout);
  /* only the maps that fit the players at the table can be picked: the big ones need 5 or 6 */
  let hxSeats = 3;
  function hxMapsFor(n) {
    hxSeats = n = n || hxSeats;
    const big = n >= 5, sea = !!HX.exp.reaches;
    $("hxLayout").querySelectorAll("button[data-v]").forEach(b => {
      const l = HexRules.LAYOUTS[b.dataset.v]; if (!l) return;
      const ok = !!l.big === big && !!l.sea === sea;
      b.disabled = !ok; b.classList.toggle("off", !ok);
      b.hidden = !!l.sea !== sea;
      b.title = ok ? l.d : l.big ? "Needs 5 or 6 players" : "With 5 or 6 players, pick one of the big islands";
    });
    const cur = HexRules.LAYOUTS[HX.layout];
    if (cur && (!!cur.big !== big || !!cur.sea !== sea)) {
      HX.layout = sea ? (big ? "horizons56" : "horizons") : big ? "grand" : "classic";
      $("hxLayout").querySelectorAll("button[data-v]").forEach(x => x.setAttribute("aria-checked", x.dataset.v === HX.layout));
      $("hxLayoutD").textContent = layoutNote(HX.layout);
    }
  }
  for (const [id, key, num] of [["hxBoard", "board", false], ["hxTarget", "target", true]]) $(id).onclick = e => { const b = e.target.closest("button"); if (!b) return; $(id).querySelectorAll("button").forEach(x => x.setAttribute("aria-pressed", x === b)); HX[key] = num ? +b.dataset.v : b.dataset.v; lobbyOut() };
  $("hxFriendly").onchange = e => { HX.friendly = e.target.checked; lobbyOut() };
  $("hxFair").onchange = e => { HX.fair = e.target.checked; lobbyOut() };
  $("hxExp").onchange = e => { const k = e.target.dataset.exp; if (k) { HX.exp[k] = e.target.checked; hxExpBoxes(); if (k === "reaches") { hxMapsFor(); hxPreview(HX, hxSeats) } lobbyOut() } };
  $("hxExpTabs").onclick = e => { const b = e.target.closest("[data-xtab]"); if (!b) return; hxExpTab = b.dataset.xtab; hxExpBoxes() };
  /* Night Market draft: every player picks a faction card. The host's table checks a pick is free and allowed
     for this many players; seats that haven't picked get a random free faction when the game starts. */
  const NMD = { mine: null };
  const pickOf = p => p.h ? NMD.mine : (p.g && p.g.nmPick) || null;
  const nmPicks = () => seated().map(pickOf);
  const nmOk = (f, n) => !!(NM.F[f] && NM.F[f].min <= n);
  function nmClaim(who, f) {
    const ps = seated();
    if (f !== null && (!NM.F[f] || ps.some(p => pickOf(p) === f && (p.h ? who !== "host" : p.g !== who)))) return false;
    if (who === "host") NMD.mine = f; else who.nmPick = f;
    return true;
  }
  /* the final line-up: everyone's pick (if still allowed), random free factions for the rest */
  function nmFill(picks) {
    const n = picks.length, used = new Set();
    const order = picks.map(f => { if (f && nmOk(f, n) && !used.has(f)) { used.add(f); return f } return null });
    const free = NM.ROSTER.filter(f => !used.has(f) && nmOk(f, n));
    for (let i = free.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1));[free[i], free[j]] = [free[j], free[i]] }
    return order.map(f => f || free.shift());
  }
  function pixSVG(f, trim) {
    const card = NM.F[f].card, C = Object.assign({ s: trim }, card.pal || {});
    let r = ""; (card.pix || []).forEach((row, y) => [...row].forEach((ch, x) => { if (C[ch]) r += `<rect x="${x}" y="${y}" width="1" height="1" fill="${C[ch]}"/>` }));
    return `<svg viewBox="0 0 16 16" aria-hidden="true" shape-rendering="crispEdges">${r}</svg>`;
  }
  /* picks: the faction per seat (or null). names, cols: per seat. me: my seat. live: I can click a card */
  function nmPicker(el, picks, names, cols, me, live) {
    const n = Math.max(2, picks.length);
    const html = NM.ROSTER.map(f => {
      const F = NM.F[f], I = F.card, seat = picks.indexOf(f), mine = seat >= 0 && seat === me, taken = seat >= 0 && !mine, allowed = F.min <= n;
      const can = live && allowed && !taken, tag = can ? "button" : "div";
      const who = seat >= 0 ? `Played by <b>${esc(names[seat] || "?")}</b>` : allowed ? "Free: click to play it" : `Needs at least ${F.min} players`;
      return `<${tag} class="fcard${allowed ? "" : " off"}${taken ? " taken" : ""}" style="--f:${F.art.css}" data-f="${f}"${tag === "button" ? ` type="button" role="radio" aria-checked="${mine}"` : ""}>${mine ? `<span class="you">YOU</span>` : ""}${pixSVG(f, (seat >= 0 && cols[seat]) || "#888")}<h4>${esc(F.name)}</h4><span class="pl">${who}</span><span class="tag">${esc(I.tag || "")}</span><ul><li><b>${esc(I.line || "")}</b></li>${(I.pts || []).map(p => `<li>${esc(p)}</li>`).join("")}</ul></${tag}>`;
    }).join("");
    if (el._h !== html) { el.innerHTML = html; el._h = html }
  }
  const hexOf = p => p ? parseInt(COLORS[p.c][1].slice(1), 16) : 0x888888;
  const trimsOf = (ps, order) => Object.fromEntries(order.map((f, i) => [f, hexOf(ps[i])]).filter(e => e[0]));
  function nmSides() {
    if (!room || room.game !== "nightmarket") return;
    const ps = seated(), picks = nmPicks();
    nmPicker($("nmSide"), picks, ps.map(p => p.n), ps.map(p => COLORS[p.c][1]), 0, true);
    const open = ps.length - picks.filter(Boolean).length;
    $("nmDraftNote").textContent = open ? `${open} player${open === 1 ? " hasn't" : "s haven't"} picked yet: they'll get a random free faction when the game starts.` : "Everyone has picked a faction.";
    const pr = $("nmPracticeBtns"); if (pr && !pr._done) { pr._done = 1; pr.innerHTML = [2, 3, 4].filter(n => NM.ROSTER.filter(f => nmOk(f, n)).length >= n).map(n => `<button class="btn sm ghost" data-pn="${n}" type="button">Practice: ${n} sides</button>`).join(" ") }
    NMBoard.minis(true, picks.concat(Array(Math.max(0, room.max - picks.length)).fill(null)).slice(0, Math.max(2, room.max)), trimsOf(ps, picks));
  }
  $("nmSide").onclick = e => { const b = e.target.closest("button[data-f]"); if (!b || !room) return; nmClaim("host", NMD.mine === b.dataset.f ? null : b.dataset.f); renderRoom(); lobbyOut() };
  $("nmShuffle").onclick = () => { if (!room) return; const ps = seated(), order = nmFill(ps.map(() => null)); ps.forEach((p, i) => { if (p.h) NMD.mine = order[i]; else p.g.nmPick = order[i] }); renderRoom(); lobbyOut() };
  /* starting spots: chosen in setup like Root (default), or the classic fixed corners */
  let nmStarts = "pick";
  $("nmStarts").onclick = e => { const b = e.target.closest("button[data-v]"); if (!b) return; nmStarts = b.dataset.v; $("nmStarts").querySelectorAll("button").forEach(x => x.setAttribute("aria-pressed", x === b)); lobbyOut() };
  const nmOpts = start => start ? { order: nmFill(nmPicks()), starts: nmStarts } : { picks: nmPicks(), starts: nmStarts };
  function practice(n) {
    if (!room || room.H.inside().length) return;
    room.playing = true; room.H.inGame = true;
    const ps = [{ n: myName(), c: room.me.c, r: true, h: true }];
    for (let k = 1; k < n; k++) ps.push({ n: "Practice " + k, c: (room.me.c + k) % COLORS.length, r: true, h: false });
    startNM(ps, 0, { order: nmFill([NMD.mine && nmOk(NMD.mine, n) ? NMD.mine : null, ...Array(n - 1).fill(null)]), starts: nmStarts }, true, true);
  }
  $("nmPracticeBtns").onclick = e => { const b = e.target.closest("[data-pn]"); if (b) practice(+b.dataset.pn) };
  /* guests pick on their own screen; the host checks it */
  $("nmWho").onclick = e => { const b = e.target.closest("button[data-f]"); if (!b || !room || !room.G) return; room.G.send({ t: "nmpick", f: b.classList.contains("mine") ? null : b.dataset.f }) };
  const hxSummary = o => { const t = HexThemes[o.theme] || HexThemes.sky, ex = EXP_KEYS.filter(k => o.exp && o.exp[k]).map(k => HexExp.expName(t, k)); return `${t.name} · ${o.layout === "random" ? "random map" : (HexRules.LAYOUTS[o.layout] || HexRules.LAYOUTS.classic).n + " map"} · ${o.board === "balanced" ? "balanced" : "random"} tiles${o.fair ? " (fair)" : ""} · ${o.target + (o.exp && o.exp.orders ? 1 : 0)} ${t.vp} to win${o.friendly ? ` · friendly ${t.robberShort || "robber"}` : ""}${ex.length ? " · " + ex.join(", ") : ""}` };

  /* ---------- Coven Supper: options and bots ---------- */
  const COV_MODS = [["ladle", "Ladle"], ["ward", "Wards"], ["simmer", "Simmer"], ["bubble", "Bubbling"], ["hex", "Hexes"], ["toast", "Toasts"]];
  const COVO = { fam: false, length: "normal", bots: 0, mods: Object.fromEntries(COV_MODS.map(m => [m[0], true])) };
  const cleanMods = m => Object.fromEntries(COV_MODS.map(([k]) => [k, !!(m && m[k])]));
  const BOTN = ["Hazel", "Rowan", "Morwen", "Briar"];
  const covBots = () => { const t = taken(); let k = 0; return Array.from({ length: COVO.bots }, (_, i) => { while (t.includes(k)) k++; const c = k++; return { n: BOTN[i] + " (bot)", c: c % COLORS.length, r: true, h: false, b: true } }) };
  const covSummary = o => { const on = COV_MODS.filter(([k]) => o.mods && o.mods[k]).map(m => m[1].toLowerCase()); return `${o.fam ? "familiars on" : "no familiars"} · ${o.length === "short" ? "short" : "normal"} supper · ${on.length === COV_MODS.length ? "all brew tricks" : on.length ? on.join(", ") : "no brew tricks"}${o.bots ? ` · ${o.bots} bot${o.bots > 1 ? "s" : ""}` : ""}` };
  function covOptsUI() {
    const free = Math.max(0, room.max - 1 - room.H.inside().length);
    if (COVO.bots > free) COVO.bots = free;
    const seg = (id, vals, cur) => { $(id).innerHTML = vals.map(([v, l]) => `<button type="button" data-v="${v}" aria-pressed="${String(cur) === String(v)}">${l}</button>`).join("") };
    seg("covBots", Array.from({ length: free + 1 }, (_, i) => [i, i ? String(i) : "None"]), COVO.bots);
    seg("covFam", [[0, "Off"], [1, "On"]], COVO.fam ? 1 : 0);
    seg("covLen", [["short", "Short"], ["normal", "Normal"]], COVO.length);
    $("covMods").innerHTML = COV_MODS.map(([k, l]) => `<button type="button" data-v="${k}" aria-pressed="${!!COVO.mods[k]}">${l}</button>`).join("");
  }
  $("covOpts").onclick = e => {
    const b = e.target.closest("button[data-v]"); if (!b || !room || !room.H) return;
    const g = b.parentElement.id, v = b.dataset.v;
    if (g === "covBots") COVO.bots = +v; else if (g === "covFam") COVO.fam = v === "1"; else if (g === "covLen") COVO.length = v === "short" ? "short" : "normal"; else if (g === "covMods") COVO.mods[v] = !COVO.mods[v];
    renderRoom(); lobbyOut();
  };
  function startCov(ps, me, opts, host) {
    table3d(ps, ps.length, me, "coven", true, true);
    CovBoard.show();
    room.ctrl = COVGame.Client({
      seat: me, host,
      send: host ? (a => { const e = room.cv.apply(0, a); if (e) room.ctrl.error(e) }) : (a => room.G.send({ t: "cv", a })),
      onBack: backToLobby, onLeave: host ? closeRoom : leave
    });
    if (host) {
      const players = ps.map(p => ({ name: p.n, color: COLORS[p.c][1], bot: !!p.b }));
      room.cv = COVGame.Host(players, { fam: !!opts.fam, length: opts.length, mods: cleanMods(opts.mods), botDelay: window.__covBotDelay }, (seat, v, fresh) => {
        if (seat === 0) { if (room && room.ctrl) room.ctrl.receive(v, fresh); return }
        const g = room.H.inside().find(x => x.seat === seat); if (g) room.H.send(g, { t: "cv", v, log: fresh });
      });
      room.cv.publish();
    }
    show("pCov");
  }

  function renderRoom() {
    if (!room || !room.H) return;
    const g = GAMES[room.game], ps = seated();
    $("hxOpts").hidden = room.game !== "hexfield";
    $("nmOpts").hidden = room.game !== "nightmarket";
    $("covOpts").hidden = room.game !== "coven";
    if (room.game === "coven") covOptsUI();
    $("nmPracticeP").hidden = ps.length > 1;
    if (room.game === "nightmarket") nmSides(); else NMBoard.minis(false);
    $("roomH").textContent = `Your ${g.title} table`;
    const who = $("who"); who.textContent = "";
    for (const p of ps) {
      const li = document.createElement("li"), s = document.createElement("span"), dot = document.createElement("span"), sm = document.createElement("small");
      dot.className = "dot"; dot.style.background = COLORS[p.c][1]; s.append(dot, document.createTextNode(p.n + " "));
      sm.textContent = p.h ? "(you, host)" : (p.r ? "ready" : "not ready") + (p.g.rtt ? ` · ${Math.round(p.g.rtt)} ms` : ""); s.append(sm); li.append(s);
      if (p.g) { const k = document.createElement("button"); k.className = "x"; k.textContent = "Kick"; k.onclick = () => { room.H.kick(p.g); room.H.blocked.add(p.g.conn.peer) }; li.append(k) }
      who.append(li);
    }
    const bots = room.game === "coven" ? covBots() : [];
    for (const p of bots) { const li = document.createElement("li"), dot = document.createElement("span"), sm = document.createElement("small"); dot.className = "dot"; dot.style.background = COLORS[p.c][1]; sm.textContent = "(bot)"; const sp = document.createElement("span"); sp.append(dot, document.createTextNode(p.n.replace(" (bot)", "") + " "), sm); li.append(sp); who.append(li) }
    table3d(ps.concat(bots), room.max, 0, room.game, false, room.game === "hexfield");
    if (room.game === "hexfield") { hxMapsFor(ps.length); hxPreview(HX, ps.length) } else HexBoard.hide();
    swatches($("hostSw"), room.me.c, taken(), c => { room.me.c = c; renderRoom(); lobbyOut() });
    const need = Math.max(0, g.min - ps.length - bots.length), waiting = ps.filter(p => !p.r).map(p => p.n);
    $("startGo").disabled = need > 0 || waiting.length > 0;
    $("startNote").textContent = need ? `${g.title} needs at least ${g.min} players: ${need} more to go.` : waiting.length ? `Waiting for ${waiting.join(", ")} to be ready.` : `Everyone's ready.`;
  }
  function lobbyOut() {
    if (!room || !room.H) return;
    const ps = seated().map(p => ({ n: p.n, c: p.c, r: p.r, h: p.h }));
    const lp = room.game === "coven" ? ps.concat(covBots()) : ps;
    room.H.inside().forEach((g, i) => room.H.send(g, { t: "lobby", game: room.game, max: room.max, players: lp, you: i + 1, opts: room.game === "hexfield" ? HX : room.game === "nightmarket" ? nmOpts(false) : room.game === "coven" ? COVO : null }));
    if (room.game === "hexfield" && !room.playing) hxPreview(HX, ps.length);
  }
  $("lock").onchange = e => { if (room) room.H.locked = e.target.checked };
  $("newCode").onclick = () => { if (!room) return; $("roomCode").textContent = "····-····"; room.H.rotate() };
  $("copyLink").onclick = () => copy(location.origin + location.pathname + "#join=" + room.code, "Invite link copied.");
  $("copyCode").onclick = () => copy(N.fmtCode(room.code), "Code copied.");
  function copy(t, ok) { (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(() => say($("roomMsg"), ok, 1), () => say($("roomMsg"), t, 1)) }
  $("startGo").onclick = () => {
    if (!room || $("startGo").disabled) return;
    room.playing = true; room.H.inGame = true;
    const nmo = room.game === "nightmarket" ? nmOpts(true) : null;
    const ps = seated().map(p => ({ n: p.n, c: p.c, r: p.r, h: p.h })).concat(room.game === "coven" ? covBots() : []);
    room.H.inside().forEach((g, i) => { g.seat = i + 1; room.H.send(g, { t: "go", game: room.game, players: ps, you: i + 1, opts: room.game === "hexfield" ? HX : room.game === "nightmarket" ? nmo : room.game === "coven" ? COVO : null }) });
    if (room.game === "hexfield") startHex(ps, 0, HX, true);
    else if (room.game === "coven") startCov(ps, 0, COVO, true);
    else if (room.game === "nightmarket") startNM(ps, 0, nmo, true, false);
    else playView(room.game, ps, 0, true);
  };
  /* ---------- Night Market ---------- */
  function startNM(ps, me, opts, host, practice) {
    table3d(ps, ps.length, me, "nightmarket", true, true);
    room.ctrl = NMGame.Client({
      seat: me, host, hotseat: !!practice,
      send: host ? (a => { const e = room.nm.apply(practice ? room.nm.actor() : 0, a); if (e) room.ctrl.error(e) }) : (a => room.G.send({ t: "nm", a })),
      onBack: backToLobby, onLeave: host ? closeRoom : leave
    });
    if (host) {
      const players = ps.map(p => ({ name: p.n, color: COLORS[p.c][1] }));
      room.nm = NMGame.Host(players, { order: opts && opts.order, starts: opts && opts.starts === "classic" ? "classic" : "pick" }, (seat, v, lines, actor) => {
        if (practice) { if (seat === actor && room && room.ctrl) room.ctrl.receive(v, lines); return }   /* one screen: show whoever acts now */
        if (seat === 0) { if (room && room.ctrl) room.ctrl.receive(v, lines); return }
        const g = room.H.inside().find(x => x.seat === seat); if (g) room.H.send(g, { t: "nm", v, log: lines });
      });
      room.nm.publish();
    }
    show("pNM");
  }
  /* ---------- Hexfield ---------- */
  function startHex(ps, me, opts, host) {
    const theme = HexThemes[opts && opts.theme] || HexThemes.sky; if (HexThemes[opts && opts.theme]) window.__hxThemeKey = String(opts.theme);
    table3d(ps, ps.length, me, "hexfield", true, true);
    room.ctrl = HexGame.Client({
      seat: me, host, theme,
      send: host ? (a => { const e = room.hx.apply(0, a); if (e) room.ctrl.error(e) }) : (a => room.G.send({ t: "hx", a })),
      onBack: backToLobby, onLeave: host ? closeRoom : leave
    });
    if (host) {
      const players = ps.map(p => ({ name: p.n, color: COLORS[p.c][1] }));
      room.hx = HexGame.Host(players, { board: opts.board, layout: opts.layout, target: opts.target, friendly: opts.friendly, fair: opts.fair !== false, exp: cleanExp(opts.exp) }, (seat, v, lines, away) => {
        if (seat === 0) { if (room && room.ctrl) room.ctrl.receive(v, lines, away); return }
        const g = room.H.inside().find(x => x.seat === seat); if (g) room.H.send(g, { t: "hx", v, log: lines, away });
      });
      room.hx.publish();
    }
    show("pGame");
  }
  function backToLobby() { if (!room) return; room.playing = false; room.H.inGame = false; if (room.cv) room.cv.stop(); room.hx = null; room.nm = null; room.cv = null; room.ctrl = null; for (const g of room.H.inside()) g.r = false; show("pRoom"); renderRoom(); lobbyOut() }
  function closeRoom() { if (room && room.cv) room.cv.stop(); if (room && room.H) room.H.close(); room = null; reqQ = []; if ($("req").open) closeReq(); pick(null) }
  $("roomClose").onclick = closeRoom;
  setInterval(() => { if (room && room.H) { room.H.ping(); if (!$("pRoom").hidden) renderRoom() } }, 1500);
  function toastRoom(t) { $("playP").textContent = t; $("live").textContent = t }

  /* ---------- the game view (placeholder for now) ---------- */
  function playView(game, players, me, host) {
    const g = GAMES[game] || { title: "the game" };
    $("playH").textContent = `${g.title}: the box is open`;
    $("playP").textContent = "Everyone's connected and seated. The board and rules for this game are coming next.";
    table3d(players, players.length, me, game, true);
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
    $("waitH").textContent = "Connecting…"; $("waitP").textContent = "Looking for the table."; $("gExtra").hidden = true;
    show("pWait");
    room = { G: null, guest: true, ready: false };
    room.G = N.Guest({
      code, name: myName(),
      onWait() { $("waitH").textContent = "Waiting for the host…"; $("waitP").textContent = `The host has to let you sit down. They'll see you as "${myName()}".` },
      onMsg: guestMsg,
      onClose(why) { const was = room && room.seatedOnce; room = null; $("msgH").textContent = was ? "You left the table" : "Couldn't join"; $("msgP").textContent = why; show("pMsg") }
    });
  };
  function guestMsg(d) {
    if (!room || !room.guest) return;
    if (d.t === "hx" && room.ctrl && d.v && typeof d.v === "object" && Array.isArray(d.v.players)) { room.ctrl.receive(d.v, Array.isArray(d.log) ? d.log : [], d.away); return }
    if (d.t === "hxerr" && room.ctrl) { room.ctrl.error(String(d.m || "").slice(0, 140)); return }
    if (d.t === "nm" && room.ctrl && d.v && typeof d.v === "object" && Array.isArray(d.v.cl) && Array.isArray(d.v.hand)) { room.ctrl.receive(d.v, Array.isArray(d.log) ? d.log : []); return }
    if (d.t === "nmerr" && room.ctrl) { room.ctrl.error(String(d.m || "").slice(0, 140)); return }
    if (d.t === "cv" && room.ctrl && d.v && typeof d.v === "object" && Array.isArray(d.v.seats) && Array.isArray(d.v.ps)) { room.ctrl.receive(d.v, Array.isArray(d.log) ? d.log.filter(Array.isArray) : []); return }
    if (d.t === "cverr" && room.ctrl) { room.ctrl.error(String(d.m || "").slice(0, 140)); return }
    if ((d.t === "lobby" || d.t === "go") && Array.isArray(d.players) && d.players.length <= 6) {
      const ps = d.players.slice(0, 6).map(p => ({ n: N.cleanName(p && p.n), c: N.num(p && p.c, 0, 5) ? p.c | 0 : 0, r: !!(p && p.r), h: !!(p && p.h), b: !!(p && p.b) }));
      const you = N.num(d.you, 0, 5) ? d.you | 0 : -1, g = GAMES[d.game] || { title: "a game", min: 2 }, max = N.num(d.max, 2, 6) ? d.max | 0 : ps.length;
      room.seatedOnce = true;
      if (d.t === "go") { if (d.game === "coven") { startCov(ps, you, {}, false); return } if (d.game === "hexfield") startHex(ps, you, d.opts || {}, false); else if (d.game === "nightmarket") startNM(ps, you, d.opts || {}, false, false); else playView(d.game, ps, you, false); return }
      room.ctrl = null;
      $("waitH").textContent = `You're at the ${g.title} table`;
      $("waitP").textContent = "Pick a colour and say when you're ready. The host starts the game." + (d.opts && d.game === "coven" ? ` (${covSummary({ fam: !!d.opts.fam, length: d.opts.length === "short" ? "short" : "normal", mods: cleanMods(d.opts.mods), bots: N.num(d.opts.bots, 0, 4) ? d.opts.bots | 0 : 0 })})` : "") + (d.opts && d.game === "hexfield" ? ` (${hxSummary({ theme: String(d.opts.theme), layout: String(d.opts.layout), board: d.opts.board === "balanced" ? "balanced" : "random", target: N.num(d.opts.target, 3, 20) ? d.opts.target | 0 : 10, friendly: !!d.opts.friendly, fair: !!d.opts.fair, exp: cleanExp(d.opts.exp) })})` : "");
      $("gExtra").hidden = false;
      table3d(ps, max, you, d.game, false, d.game === "hexfield");
      $("nmWhoG").hidden = d.game !== "nightmarket";
      if (d.game === "nightmarket") {
        /* the host sends everyone's pick; keep only known factions */
        const picks = ps.map((_, i) => { const f = d.opts && Array.isArray(d.opts.picks) ? d.opts.picks[i] : null; return typeof f === "string" && NM.F[f] ? f : null });
        nmPicker($("nmWho"), picks, ps.map(p => p.n), ps.map(p => COLORS[p.c][1]), you, true);
        [...$("nmWho").querySelectorAll("[data-f]")].forEach(b => b.classList.toggle("mine", picks[you] === b.dataset.f));
        NMBoard.minis(true, picks.concat(Array(Math.max(0, max - picks.length)).fill(null)).slice(0, Math.max(2, max)), trimsOf(ps, picks));
      } else NMBoard.minis(false);
      const mine = ps[you] ? ps[you].c : 0;
      swatches($("guestSw"), mine, ps.map(p => p.c), c => room.G.send({ t: "col", c }));
      $("ready").checked = !!(ps[you] && ps[you].r);
      show("pWait");
      $("hxTvG").hidden = d.game !== "hexfield";
      if (d.game === "hexfield" && d.opts && HexThemes[d.opts.theme]) window.__hxThemeKey = String(d.opts.theme);
      if (d.game === "hexfield" && d.opts) hxPreview({ theme: HexThemes[d.opts.theme] ? String(d.opts.theme) : "sky", layout: HexRules.LAYOUTS[d.opts.layout] ? String(d.opts.layout) : "random", board: d.opts.board === "balanced" ? "balanced" : "random", exp: cleanExp(d.opts.exp) }, ps.length);
    }
  }
  $("ready").onchange = e => { if (room && room.G) room.G.send({ t: "rdy", r: e.target.checked }) };
  function leave() { if (room && room.H) { closeRoom(); return } if (room && room.G) room.G.leave(); room = null; pick(null) }
  $("leaveRoom").onclick = leave;

  /* invite links: #join=CODE fills in the code */
  const jm = location.hash.match(/join=([0-9A-Za-z-]{8,9})/);
  if (jm) { $("joinCode").value = N.fmtCode(N.cleanCode(jm[1])); history.replaceState(null, "", location.pathname + location.search); (nameIns[0].value ? $("joinCode") : nameIns[0]).focus() }
  show("pMain");
  /* for automated tests on localhost only: see this player's game view and act as them */
  if (N.DEV) window.__bg = { view: () => room && room.ctrl && room.ctrl.view(), act: a => room && room.ctrl && room.ctrl.act(a), hx: () => room && room.hx, cv: () => room && room.cv };
  addEventListener("beforeunload", () => { if (room && room.H) room.H.close(); if (room && room.G) room.G.leave() });
})();
