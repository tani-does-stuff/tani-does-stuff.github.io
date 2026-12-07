/* Brew Stall: the deck builder. Start screen (new deck, import, my decks, Help me pick, Auto-brew from your
   cards), then the builder: search · deck · insights + suggestions. Every change can be undone and is saved
   on this device. Auto-brew and suggestions only ever propose. */
(function () {
  "use strict";
  const B = window.BS, W = window.Brew, $ = s => document.querySelector(s), app = $("#app");
  const h = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const lc = s => s.toLowerCase(), pct = x => Math.round(x * 100) + "%";
  const COL = { W: "var(--W)", U: "var(--U)", B: "var(--B)", R: "var(--R)", G: "var(--G)", C: "var(--C)" };
  const CNAME = { W: "white", U: "blue", B: "black", R: "red", G: "green" };

  /* ---------- card data for the deck ---------- */
  const C = new Map();
  const cd = n => C.get(lc(n)) || B.cached(n) || null;
  async function ensure(names) {
    const need = [...new Set(names)].filter(n => !cd(n));
    if (need.length) { const got = await B.cards(need); need.forEach((n, i) => { if (got[i]) { C.set(lc(n), got[i]); C.set(lc(got[i].name), got[i]) } }) }
    return names.map(cd);
  }
  const multi = c => !!c && (c.basic || c.any);
  const pips = ci => ci.map(x => `<span class="pip" style="--p:${COL[x]}" title="${CNAME[x] || x}"></span>`).join("");
  const costHTML = cost => (cost.match(/\{[^}]+\}/g) || []).map(m => { const s = m.slice(1, -1); return COL[s] ? `<span class="pip" style="--p:${COL[s]};width:11px;height:11px" title="${s}"></span>` : `<b style="font:400 15px VT323,monospace">${h(s)}</b>` }).join("");
  const short = n => n.split(",")[0].split(" // ")[0];

  /* ---------- decks on this device ---------- */
  const DK = "brew:decks";
  const all = () => { try { return JSON.parse(localStorage.getItem(DK)) || {} } catch (_) { return {} } };
  function save(d) { const a = all(); d.t = Date.now(); a[d.id] = d; try { localStorage.setItem(DK, JSON.stringify(a)) } catch (_) { toast("Couldn't save: this browser's storage is full") } }
  function drop(id) { const a = all(); delete a[id]; try { localStorage.setItem(DK, JSON.stringify(a)) } catch (_) {} }
  const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const mkDeck = (cmdrs, cards, name) => ({ id: newId(), name: name || (cmdrs.length ? short(cmdrs[0]) + " brew" : "New deck"), cmdrs, cards: cards || [], theme: "" });

  /* ---------- state ---------- */
  const S = { d: null, undo: [], redo: [], page: null, tpage: null, bpage: null, pool: [], loading: false, budget: false, sel: null, group: "type", view: "list", tab: "deck", res: null, resNote: "", tok: 0 };
  const line = n => S.d.cards.find(x => lc(x.n) === lc(n));
  const main = () => S.d.cards.filter(x => !x.maybe);
  const count = () => S.d.cmdrs.length + main().reduce((a, x) => a + x.q, 0);
  const deckCI = () => [...new Set(S.d.cmdrs.flatMap(n => (cd(n) || { ci: [] }).ci))];
  const inDeck = n => S.d && (S.d.cmdrs.some(x => lc(x) === lc(n)) || main().some(x => lc(x.n) === lc(n)));
  function change(fn, msg) { S.undo.push(JSON.stringify(S.d)); if (S.undo.length > 150) S.undo.shift(); S.redo = []; fn(S.d); save(S.d); refresh(); if (msg) toast(msg) }
  function undo() { if (!S.undo.length) return; const before = S.d.cmdrs.join("|"); S.redo.push(JSON.stringify(S.d)); S.d = JSON.parse(S.undo.pop()); save(S.d); after(before) }
  function redo() { if (!S.redo.length) return; const before = S.d.cmdrs.join("|"); S.undo.push(JSON.stringify(S.d)); S.d = JSON.parse(S.redo.pop()); save(S.d); after(before) }
  const after = before => (S.d.cmdrs.join("|") !== before ? loadPage() : refresh());

  let tt;
  function toast(m) { let t = $(".toast"); if (!t) { t = document.createElement("div"); t.className = "toast"; t.setAttribute("role", "status"); document.body.append(t) } t.textContent = m; clearTimeout(tt); tt = setTimeout(() => t.remove(), 2800) }
  const dlg = $("#dlg");
  function openDlg(title, html) { $("#dlgT").textContent = title; $("#dlgB").innerHTML = html; if (!dlg.open) dlg.showModal(); $("#dlgB").scrollTop = 0; return $("#dlgB") }
  $("#dlgX").onclick = () => dlg.close();
  dlg.addEventListener("click", e => { if (e.target === dlg) dlg.close() });

  /* ---------- adding and moving cards ---------- */
  async function add(name, quiet) {
    const [c] = await ensure([name]); if (!c) return toast("Couldn't find " + name);
    if (S.d.cmdrs.includes(c.name)) return toast(c.name + " is your commander");
    const l = line(c.name);
    if (l && l.maybe) return change(d => { d.cards.find(x => x.n === c.name).maybe = false }, "Moved " + c.name + " into the deck");
    if (l && !multi(c)) return toast(c.name + " is already in the deck");
    change(d => { const L = d.cards.find(x => x.n === c.name); if (L) L.q++; else d.cards.push({ n: c.name, q: 1 }) }, quiet ? "" : "Added " + c.name);
  }
  function crown(n) {
    const c = cd(n); if (!c) return;
    if (!c.cmdr) return toast(c.name + " can't be a commander");
    const cur = S.d.cmdrs.map(cd).filter(Boolean);
    const pairs = cur.length === 1 && (cur[0].partner && c.partner || cur[0].bg && /Choose a Background/i.test(c.text) || c.bg && /Choose a Background/i.test(cur[0].text));
    change(d => {
      d.cards = d.cards.filter(x => x.n !== c.name);
      if (!pairs) { for (const o of d.cmdrs) d.cards.unshift({ n: o, q: 1 }); d.cmdrs = [] }
      d.cmdrs.push(c.name); if (/ brew$|^New deck$/.test(d.name)) d.name = short(d.cmdrs[0]) + " brew";
    }, pairs ? c.name + " joins as a second commander" : c.name + " is your commander");
    loadPage();
  }
  function uncrown(n) { change(d => { d.cmdrs = d.cmdrs.filter(x => x !== n); d.cards.unshift({ n, q: 1 }) }, n + " moved into the deck"); loadPage() }

  /* ---------- EDHREC for the commander ---------- */
  async function loadPage() {
    const tok = ++S.tok; S.page = S.tpage = S.bpage = null; S.pool = [];
    if (!S.d.cmdrs.length) { S.loading = false; refresh(); return }
    S.loading = true; refresh();
    await ensure(S.d.cmdrs);
    const k = B.key(S.d.cmdrs), page = await B.edhrec(k);
    const tp = page && S.d.theme ? await B.edhrec(k, S.d.theme) : null, bp = page && S.budget ? await B.edhrec(k, "budget") : null;
    if (tok !== S.tok) return;
    S.page = page; S.tpage = tp; S.bpage = bp;
    const src = B.pool(bp || tp || page).sort((a, b) => (b.syn + b.inc * 0.5) - (a.syn + a.inc * 0.5));
    await ensure(src.map(x => x.name));
    if (tok !== S.tok) return;
    S.pool = src.map(x => Object.assign({ c: cd(x.name) }, x)).filter(x => x.c && x.c.legal === "legal" && W.fits(x.c, deckCI()) && !S.d.cmdrs.includes(x.c.name));
    S.loading = false; refresh();
  }
  const synOf = n => { const p = S.pool.find(x => x.name === n); return p ? p : null };

  /* ================= start screen ================= */
  function start() {
    S.d = null; dlg.open && dlg.close(); history.replaceState(null, "", location.pathname);
    const decks = Object.values(all()).sort((a, b) => b.t - a.t);
    app.innerHTML = `<div class="start">
      <section class="panel">
        <h2>Build a deck</h2>
        <p>Pick your commander to start. Partner and Background pairs: crown the second one in the builder.</p>
        <div class="ac"><label class="note" for="cmdQ">Commander</label><input id="cmdQ" type="search" autocomplete="off" placeholder="e.g. Tatyova, Benthic Druid" aria-autocomplete="list"></div>
        <p class="msg" id="cmdMsg" aria-live="polite"></p>
        <div class="row"><button class="btn grn" data-act="pickcmd">Start building</button><button class="btn ghost sm" data-act="blank">Start without a commander</button></div>
        <div class="mode"><h3>Import a list</h3><p class="note">Paste from Moxfield, Archidekt, MTGO or plain <code>1 Card Name</code> lines. A "Commander" section (or the last 1–2 cards after a blank line) becomes the commander.</p>
          <textarea id="imp" aria-label="Deck list to import" placeholder="1 Tatyova, Benthic Druid&#10;1 Sol Ring&#10;…"></textarea>
          <div class="row" style="margin-top:8px"><button class="btn" data-act="import">Import</button><span class="msg" id="impMsg" aria-live="polite"></span></div></div>
      </section>
      <section class="panel">
        <h2>Need ideas?</h2>
        <p><b>Help me pick a commander:</b> add a few cards you'd love to play and a theme; it suggests commanders that fit, with the reasons.</p>
        <p><b>Auto-brew</b> (optional): from 5–15 of your cards and an idea it drafts a full 100 you can then edit. Nothing is added until you say so.</p>
        <div class="row"><button class="btn" data-act="seeds">Help me pick a commander</button><button class="btn grn" data-act="seeds" data-brew="1">Auto-brew from my cards</button></div>
        <h2 style="margin-top:18px">My decks</h2>
        ${decks.length ? `<div class="decks">${decks.map(d => { const c = d.cmdrs[0] && B.cached(d.cmdrs[0]); const n = d.cmdrs.length + d.cards.filter(x => !x.maybe).reduce((a, x) => a + x.q, 0); return `<div class="dkw"><button class="dk" data-open="${h(d.id)}">${c && c.art ? `<img src="${h(c.art)}" alt="" loading="lazy">` : '<span class="noimg"></span>'}<span><b>${h(d.name)}</b><small>${d.cmdrs.map(h).join(" & ") || "no commander"}<br>${n} cards · ${new Date(d.t).toLocaleDateString()}</small></span></button><button class="dkx" data-del="${h(d.id)}" title="Delete deck" aria-label="Delete ${h(d.name)}">×</button></div>` }).join("")}</div>` : `<p class="note">Decks you build are saved on this device and show up here.</p>`}
      </section></div>`;
    const inp = $("#cmdQ");
    autocomplete(inp, n => { inp.value = n; pickCmd() });
  }
  async function pickCmd() {
    const v = $("#cmdQ").value.trim(), m = $("#cmdMsg"); if (!v) { m.textContent = "Type a commander's name first."; m.className = "msg err"; return }
    m.innerHTML = '<span class="spin"></span> Looking it up…'; m.className = "msg";
    let c; try { c = await B.named(v) } catch (_) {}
    if (!c) { m.textContent = "Couldn't find “" + v + "” on Scryfall."; m.className = "msg err"; return }
    if (!c.cmdr) { m.textContent = c.name + " can't be a commander (it needs to be a legendary creature, or say it can be your commander)."; m.className = "msg err"; return }
    C.set(lc(c.name), c); openDeck(mkDeck([c.name]));
  }

  /* a small autocomplete under an input, from Scryfall's name list */
  function autocomplete(inp, pick) {
    const wrap = inp.closest(".ac"), ul = document.createElement("ul"); ul.className = "acl"; ul.hidden = true; ul.setAttribute("role", "listbox"); wrap.append(ul);
    let t, items = [], at = -1;
    const show = () => { ul.innerHTML = items.map((n, i) => `<li role="option" aria-selected="${i === at}" data-i="${i}">${h(n)}</li>`).join(""); ul.hidden = !items.length };
    inp.addEventListener("input", () => { clearTimeout(t); t = setTimeout(async () => { try { items = (await B.autocomplete(inp.value.trim())).slice(0, 10) } catch (_) { items = [] } at = -1; show() }, 220) });
    inp.addEventListener("keydown", e => {
      if (e.key === "ArrowDown" && items.length) { at = (at + 1) % items.length; show(); e.preventDefault() }
      else if (e.key === "ArrowUp" && items.length) { at = (at - 1 + items.length) % items.length; show(); e.preventDefault() }
      else if (e.key === "Enter") { e.preventDefault(); const v = at >= 0 ? items[at] : inp.value.trim(); items = []; show(); if (v) pick(v) }
      else if (e.key === "Escape") { items = []; show() }
    });
    ul.addEventListener("mousedown", e => { const li = e.target.closest("li"); if (!li) return; e.preventDefault(); const v = items[+li.dataset.i]; items = []; show(); pick(v) });
    inp.addEventListener("blur", () => setTimeout(() => { items = []; show() }, 150));
  }

  /* ---------- import ---------- */
  function parseList(text) {
    const out = { cmdrs: [], cards: [], maybe: [], side: [], tail: [] }, blocks = [[]]; let sec = "deck";
    for (const raw of text.split(/\r?\n/)) {
      let s = raw.trim();
      if (!s) { if (blocks[blocks.length - 1].length) blocks.push([]); continue }
      s = s.replace(/^(\/\/|#)\s*/, "");
      const hd = s.replace(/[:\s]+$/, "").replace(/\s*\(\d+\)$/, "").toLowerCase();
      if (/^(commanders?|command zone)$/.test(hd)) { sec = "cmdr"; continue }
      if (/^(deck|main ?board|main|library|companion)$/.test(hd)) { sec = "deck"; continue }
      if (/^(maybe ?board|maybe|considering|side ?board|sideboard|tokens?)$/.test(hd)) { sec = /^tok/.test(hd) ? "skip" : /side/.test(hd) ? "side" : "maybe"; continue }
      const m = s.match(/^(SB:\s*)?(\d+)\s*x?\s+(.+)$/i); if (!m) continue;
      const q = +m[2], tagCmdr = /\[[^\]]*commander[^\]]*\]/i.test(m[3]);
      const name = m[3].replace(/\s*\^[^^]*\^/g, "").replace(/\s*\[[^\]]*\]/g, "").replace(/\s+\*[A-Z]+\*\s*$/, "").replace(/\s+\([A-Za-z0-9]{2,6}\)(\s+[\w★-]+)?\s*$/, "").trim();
      if (!name || sec === "skip") continue;
      const e = { n: name, q };
      if (sec === "cmdr" || tagCmdr) out.cmdrs.push(name); else if (sec === "maybe") out.maybe.push(e); else if (sec === "side" || m[1]) out.side.push(e); else { out.cards.push(e); blocks[blocks.length - 1].push(e) }
    }
    /* MTGO style: the commander is in the sideboard, or the last 1–2 cards after a blank line */
    const bl = blocks.filter(b => b.length);
    out.tail = out.side.length ? out.side : bl.length > 1 ? bl[bl.length - 1] : [];
    return out;
  }
  async function importText(text, name) {
    const p = parseList(text);
    if (!p.cards.length && !p.cmdrs.length) return { err: "No card lines found (expected lines like “1 Sol Ring”)." };
    const names = [...p.cmdrs, ...p.cards.map(x => x.n), ...p.maybe.map(x => x.n), ...p.tail.map(x => x.n)];
    const got = await ensure(names), miss = names.filter((n, i) => !got[i]);
    const real = n => (cd(n) || { name: n }).name;
    let cmdrs = p.cmdrs.map(real);
    /* MTGO style: the commander is the last 1–2 cards after a blank line, or in the sideboard */
    if (!cmdrs.length && p.tail.length && p.tail.length <= 2 && p.tail.every(x => cd(x.n) && cd(x.n).cmdr)) { cmdrs = p.tail.map(x => real(x.n)); p.cards = p.cards.filter(x => !p.tail.includes(x)) }
    const merged = new Map();
    for (const x of p.cards) { const n = real(x.n); if (cmdrs.includes(n)) continue; const e = merged.get(n); if (e) e.q += x.q; else merged.set(n, { n, q: x.q }) }
    for (const x of p.maybe) { const n = real(x.n); if (!merged.has(n)) merged.set(n, { n, q: 1, maybe: true }) }
    const d = mkDeck(cmdrs, [...merged.values()], name);
    return { d, miss };
  }

  /* ---------- share links: the list, compressed, in the address ---------- */
  const b64 = u => { let s = ""; for (const x of u) s += String.fromCharCode(x); return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "") };
  const unb64 = s => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0));
  async function pack(o) {
    const s = JSON.stringify(o);
    if (window.CompressionStream) { const st = new Blob([s]).stream().pipeThrough(new CompressionStream("deflate-raw")); return "z" + b64(new Uint8Array(await new Response(st).arrayBuffer())) }
    return "p" + b64(new TextEncoder().encode(s));
  }
  async function unpack(s) {
    const u = unb64(s.slice(1));
    if (s[0] === "z") { const st = new Blob([u]).stream().pipeThrough(new DecompressionStream("deflate-raw")); return JSON.parse(await new Response(st).text()) }
    return JSON.parse(new TextDecoder().decode(u));
  }
  const shareObj = d => ({ n: d.name, c: d.cmdrs, l: d.cards.filter(x => !x.maybe).map(x => x.q > 1 ? [x.n, x.q] : x.n), m: d.cards.filter(x => x.maybe).map(x => x.n) });

  /* ================= the builder ================= */
  async function openDeck(d) {
    S.d = d; S.undo = []; S.redo = []; S.sel = null; S.res = null; S.resNote = ""; save(d);
    history.replaceState(null, "", location.pathname + "#deck=" + d.id);
    app.innerHTML = `<div class="bhead" id="hd"></div>
      <div class="ptabs seg" role="tablist" aria-label="Builder panels"><button data-tab="search">Search</button><button data-tab="deck">Deck</button><button data-tab="ins">Insights</button></div>
      <div class="three">
        <section class="panel" data-p="search" aria-label="Card search">
          <h2>Find cards</h2>
          <form id="sf" class="ac" autocomplete="off"><input id="q" type="search" placeholder="Name, or Scryfall search like o:landfall" aria-label="Search cards"></form>
          <div class="filters">
            <select id="fT" aria-label="Card type"><option value="">Any type</option>${["creature", "instant", "sorcery", "artifact", "enchantment", "planeswalker", "land", "legendary"].map(t => `<option>${t}</option>`).join("")}</select>
            <select id="fM" aria-label="Mana value"><option value="">Any mana value</option>${[["mv<=1", "MV ≤ 1"], ["mv=2", "MV 2"], ["mv=3", "MV 3"], ["mv=4", "MV 4"], ["mv=5", "MV 5"], ["mv>=6", "MV 6+"]].map(([v, t]) => `<option value="${v}">${t}</option>`).join("")}</select>
            <select id="fP" aria-label="Price"><option value="">Any price</option><option value="1">≤ €1</option><option value="5">≤ €5</option><option value="20">≤ €20</option></select>
            <label class="chk"><input type="checkbox" id="fC" checked> In my colours</label>
            <label class="chk"><input type="checkbox" id="fN" checked> Not in deck</label>
          </div>
          <p class="note" id="rn" aria-live="polite"></p>
          <div class="res" id="sr"></div>
        </section>
        <section class="panel" data-p="deck" aria-label="Your deck">
          <div class="row" style="justify-content:space-between;margin-bottom:8px"><h2 style="margin:0">Deck</h2>
            <div class="row"><div class="seg" aria-label="Group by"><button data-group="type">Type</button><button data-group="role">Role</button></div><div class="seg" aria-label="View"><button data-view="list">List</button><button data-view="img">Cards</button></div></div></div>
          <div id="dl"></div>
        </section>
        <section class="panel ins" data-p="ins" aria-label="Insights and suggestions"><div id="ins"></div><div id="sug"></div></section>
      </div>`;
    const sf = $("#sf"), q = $("#q");
    let t; q.addEventListener("input", () => { clearTimeout(t); t = setTimeout(search, 500) });
    sf.addEventListener("submit", e => { e.preventDefault(); clearTimeout(t); search() });
    for (const id of ["fT", "fM", "fP", "fC"]) $("#" + id).addEventListener("change", search);
    $("#fN").addEventListener("change", renderRes);
    await ensure([...d.cmdrs, ...d.cards.map(x => x.n)]);
    refresh(); loadPage();
  }

  function refresh() {
    if (!S.d || !$("#hd")) return;
    renderHead(); renderDeck(); renderIns(); renderSug(); renderRes();
    document.querySelectorAll("[data-group]").forEach(b => b.setAttribute("aria-pressed", b.dataset.group === S.group));
    document.querySelectorAll("[data-view]").forEach(b => b.setAttribute("aria-pressed", b.dataset.view === S.view));
    document.querySelectorAll("[data-tab]").forEach(b => b.setAttribute("aria-pressed", b.dataset.tab === S.tab));
    document.querySelectorAll(".three>section").forEach(s => s.classList.toggle("off", s.dataset.p !== S.tab));
  }

  function renderHead() {
    const cs = S.d.cmdrs.map(cd).filter(Boolean), n = count(), art = cs[0] && cs[0].art;
    $("#hd").innerHTML = `${art ? `<img class="art" src="${h(art)}" alt="${h(cs[0].name)} art" data-peek="${h(cs[0].name)}">` : '<div class="art" style="display:grid;place-items:center;color:#8a7a60;font:400 40px Archivo Black">?</div>'}
      <div class="info"><input id="dn" value="${h(S.d.name)}" aria-label="Deck name">
        <div class="cm">${cs.length ? cs.map(c => `♛ <span data-peek="${h(c.name)}">${h(c.name)}</span>`).join(" & ") + " " + pips(deckCI()) : "No commander yet: search for one and crown it ♛"}</div></div>
        <div class="row hb">
          <button class="btn sm ghost" data-act="undo" ${S.undo.length ? "" : "disabled"} title="Undo (Ctrl+Z)">↶ Undo</button>
          <button class="btn sm ghost" data-act="redo" ${S.redo.length ? "" : "disabled"} title="Redo (Ctrl+Y)">↷ Redo</button>
          <button class="btn sm ghost" data-act="export">Export / share</button>
          <button class="btn sm grn" data-act="finish" ${cs.length ? "" : "disabled"}>⚗ Auto-brew</button>
          <button class="btn sm ghost" data-act="home">My decks</button>
          <button class="btn sm ghost" data-act="delete" title="Delete this deck">Delete</button></div>
      <div class="count ${n === 100 ? "ok" : n > 100 ? "over" : ""}" aria-live="polite">${n}<small>/100</small></div>`;
    $("#dn").addEventListener("change", e => { S.d.name = e.target.value.trim() || "Untitled deck"; save(S.d) });
  }

  /* ---------- search ---------- */
  async function search() {
    if (!S.d) return;
    const q = $("#q").value.trim(), T = $("#fT").value, M = $("#fM").value, P = $("#fP").value, lock = $("#fC").checked && S.d.cmdrs.length;
    if (!q && !T && !M && !P) { S.res = null; S.resNote = ""; renderRes(); return }
    const parts = [q, lock ? "id<=" + W.idq(deckCI()) : "", T ? "t:" + T : "", M, P ? "eur<=" + P : ""].filter(Boolean);
    $("#rn").innerHTML = '<span class="spin"></span> Searching Scryfall…';
    const tok = ++S.stok;
    try { const r = await B.search(parts.join(" ")); if (tok !== S.stok) return; S.res = r; S.resNote = r.length ? r.length + (r.length >= 175 ? "+" : "") + " cards" + (lock ? " in your colours" : "") : "No cards match that search." }
    catch (e) { if (tok !== S.stok) return; S.res = []; S.resNote = "Scryfall couldn't read that search, or didn't answer." }
    renderRes();
  }
  S.stok = 0;
  const tile = (c, sub) => `<div><button type="button" class="cimg${inDeck(c.name) ? " out" : ""}" data-add="${h(c.name)}" data-peek="${h(c.name)}" aria-label="Add ${h(c.name)}">${c.img ? `<img src="${h(c.img)}" alt="" loading="lazy" decoding="async">` : ""}<span class="nm"${c.img ? " hidden" : ""}>${h(c.name)}</span>${inDeck(c.name) ? '<span class="in">IN</span>' : ""}<span class="add" aria-hidden="true">+</span></button>${sub ? `<small class="tsub">${sub}</small>` : ""}</div>`;
  function renderRes() {
    const box = $("#sr"); if (!box) return;
    const notin = $("#fN").checked;
    if (S.res) { const list = S.res.filter(c => !notin || !inDeck(c.name)); $("#rn").textContent = S.resNote; box.innerHTML = list.map(c => tile(c)).join(""); return }
    if (S.pool.length) {
      const list = S.pool.filter(x => !notin || !inDeck(x.name)).slice(0, 60);
      $("#rn").textContent = "Popular with " + S.d.cmdrs.map(short).join(" & ") + " on EDHREC. Search above for anything else.";
      box.innerHTML = list.map(x => tile(x.c, "synergy " + pct(x.syn) + " · " + pct(x.inc) + " of decks")).join("");
      return;
    }
    $("#rn").innerHTML = S.loading ? '<span class="spin"></span> Loading what decks with this commander play…' : S.d.cmdrs.length ? "Search for cards by name, or use Scryfall's search words (o:, t:, …)." : "Search for a commander (try the type filter: legendary), then crown it ♛ in the deck.";
    box.innerHTML = "";
  }

  /* ---------- the deck list ---------- */
  const TYPES = [["Creature", "Creatures"], ["Planeswalker", "Planeswalkers"], ["Battle", "Battles"], ["Artifact", "Artifacts"], ["Enchantment", "Enchantments"], ["Instant", "Instants"], ["Sorcery", "Sorceries"], ["Land", "Lands"]];
  function typeOf(c) { if (!c) return "Not found"; const t = c.type.split("//")[0]; if (/Land/.test(t) && !/Creature/.test(t)) return "Lands"; for (const [k, n] of TYPES) if (t.includes(k)) return n; return "Other" }
  const roleOf = c => { if (!c) return "Not found"; const r = B.roles(c); return r[0] ? W.ROLE_NAME[r[0]] : "Other" };
  function lineHTML(l, isCmdr) {
    const c = cd(l.n), r = c ? B.roles(c).filter(x => x !== "land") : [];
    const acts = isCmdr ? `<button class="ib" data-uncrown="${h(l.n)}" title="Move into the deck" aria-label="Move ${h(l.n)} into the deck">↓</button>`
      : `${multi(c) ? `<span class="qty"><button class="ib" data-q="-1" data-n="${h(l.n)}" aria-label="One less">−</button><b>${l.q}</b><button class="ib" data-q="1" data-n="${h(l.n)}" aria-label="One more">+</button></span>` : ""}${c && c.cmdr ? `<button class="ib" data-crown="${h(l.n)}" title="Make commander" aria-label="Make ${h(l.n)} your commander">♛</button>` : ""}<button class="ib" data-tag="${h(l.n)}" title="Tag" aria-label="Tag ${h(l.n)}">#</button><button class="ib" data-maybe="${h(l.n)}" aria-pressed="${!!l.maybe}" title="${l.maybe ? "Move into the deck" : "Move to the maybe-board"}" aria-label="Maybe-board">?</button><button class="ib" data-rm="${h(l.n)}" title="Remove" aria-label="Remove ${h(l.n)}">×</button>`;
    return `<li class="line${S.sel === l.n ? " sel" : ""}">${c && c.art ? `<img src="${h(c.art)}" alt="" loading="lazy">` : '<span class="noimg"></span>'}<span class="nm" data-sel="${h(l.n)}" data-peek="${h(l.n)}" title="${h(l.n)}">${h(l.n)}${c ? ` <small>${costHTML(c.cost)}</small>` : ' <small style="color:var(--red)">not found</small>'}${l.tag ? ` <span class="rtag">${h(l.tag)}</span>` : ""}</span><span class="rl">${r.map(x => `<span class="rtag ${x}">${x}</span>`).join(" ")}</span><span class="acts">${acts}</span></li>`;
  }
  function renderDeck() {
    const box = $("#dl"); if (!box) return;
    const groups = new Map(), order = S.group === "type" ? [...TYPES.map(t => t[1]), "Other", "Not found"] : ["Ramp", "Draw", "Removal", "Wipes", "Other", "Lands", "Not found"];
    for (const g of order) groups.set(g, []);
    for (const l of main()) { const c = cd(l.n), g = S.group === "type" ? typeOf(c) : (typeOf(c) === "Lands" ? "Lands" : roleOf(c)); (groups.get(g) || groups.get("Other")).push(l) }
    const maybe = S.d.cards.filter(x => x.maybe), sortL = ls => ls.sort((a, b) => ((cd(a.n) || {}).mv || 0) - ((cd(b.n) || {}).mv || 0) || a.n.localeCompare(b.n));
    const n = ls => ls.reduce((a, x) => a + x.q, 0);
    const body = ls => S.view === "img" ? `<div class="view">${ls.map(l => { const c = cd(l.n); return c ? `<div><button type="button" class="cimg" data-sel="${h(l.n)}" data-peek="${h(l.n)}" aria-label="${h(l.n)}">${c.img ? `<img src="${h(c.img)}" alt="" loading="lazy">` : ""}<span class="nm"${c.img ? " hidden" : ""}>${h(l.n)}</span>${l.q > 1 ? `<span class="in">×${l.q}</span>` : ""}</button></div>` : "" }).join("")}</div>` : `<ol>${ls.map(l => lineHTML(l)).join("")}</ol>`;
    let html = "";
    if (S.d.cmdrs.length) html += `<div class="grp"><h4><span>Commander</span><span>${S.d.cmdrs.length}</span></h4><ol>${S.d.cmdrs.map(nm => lineHTML({ n: nm, q: 1 }, true)).join("")}</ol></div>`;
    else {
      const can = main().filter(l => cd(l.n) && cd(l.n).cmdr);
      html += `<div class="mode" style="margin:0 0 10px"><b>No commander yet.</b> ${can.length ? "Crown one of these: " + can.slice(0, 6).map(l => `<button class="btn sm" data-crown="${h(l.n)}">♛ ${h(short(l.n))}</button>`).join(" ") : "Search for a legendary creature and add it, then crown it ♛."}</div>`;
    }
    for (const [g, ls] of groups) if (ls.length) html += `<div class="grp"><h4><span>${g}</span><span>${n(ls)}</span></h4>${body(sortL(ls))}</div>`;
    if (maybe.length) html += `<div class="grp" style="opacity:.85"><h4><span>Maybe-board (not counted)</span><span>${maybe.length}</span></h4>${body(sortL(maybe))}</div>`;
    if (!S.d.cards.length) html += `<p class="note">Your deck is empty. Add cards from the search${S.d.cmdrs.length ? ", the suggestions, or let ⚗ Auto-brew propose a full deck" : ""}.</p>`;
    box.innerHTML = html;
  }

  /* ---------- insights ---------- */
  function stats() {
    const ls = main().map(l => ({ l, c: cd(l.n) })).filter(x => x.c), cs = S.d.cmdrs.map(cd).filter(Boolean), ci = deckCI();
    const role = { land: [], ramp: [], draw: [], removal: [], wipe: [] }, curve = Array(8).fill(0), pip = {}, src = {};
    let mv = 0, spells = 0, eur = 0, noPrice = 0;
    for (const { l, c } of ls) {
      for (const r of B.roles(c)) if (role[r]) role[r].push(l);
      const land = B.roles(c)[0] === "land";
      if (!land) { curve[Math.min(7, Math.floor(c.mv))] += l.q; mv += c.mv * l.q; spells += l.q }
      for (const m of (c.cost.match(/\{[^}]+\}/g) || [])) { const p = m.slice(1, -1).split("/").filter(x => CNAME[x]); for (const x of p) pip[x] = (pip[x] || 0) + l.q / p.length }
      if (land) for (const x of ci) if (CNAME[x] && (new RegExp("\\{" + x + "\\}").test(c.text) || /any colou?r|any type/i.test(c.text) || c.type.includes({ W: "Plains", U: "Island", B: "Swamp", R: "Mountain", G: "Forest" }[x]))) src[x] = (src[x] || 0) + l.q;
      const p = c.eur || c.usd * 0.92; if (p) { if (!c.basic) eur += p * l.q } else if (!c.basic) noPrice++;
    }
    for (const c of cs) { const p = c.eur || c.usd * 0.92; eur += p }
    const roleQ = r => role[r].reduce((a, l) => a + l.q, 0);
    return { ls, cs, ci, role, roleQ, curve, pip, src, avg: spells ? mv / spells : 0, eur, noPrice };
  }
  function checks(st) {
    const out = [], n = count();
    out.push([n === 100, n === 100 ? "100 cards" : n + " / 100 cards" + (n > 100 ? " (cut " + (n - 100) + ")" : " (" + (100 - n) + " to go)")]);
    const dup = main().filter(l => l.q > 1 && !multi(cd(l.n)));
    out.push([!dup.length, dup.length ? "Singleton: more than one " + dup.map(l => l.n).join(", ") : "Singleton"]);
    const outside = st.cs.length ? st.ls.filter(x => !W.fits(x.c, st.ci)).map(x => x.l.n) : [];
    out.push([!outside.length, outside.length ? "Outside your colours: " + outside.join(", ") : "Colour identity" + (st.cs.length ? "" : " (no commander yet)")]);
    const bad = [...st.ls.filter(x => x.c.legal !== "legal"), ...st.cs.filter(c => c.legal !== "legal").map(c => ({ l: { n: c.name }, c }))];
    out.push([!bad.length, bad.length ? "Not legal: " + bad.map(x => x.l.n + (x.c.legal === "banned" ? " (banned)" : "")).join(", ") : "No banned cards"]);
    const cs = st.cs;
    const cmdOk = cs.length === 1 ? cs[0].cmdr : cs.length === 2 ? (cs[0].partner && cs[1].partner || cs.some(c => c.bg) && cs.some(c => /Choose a Background/i.test(c.text))) : false;
    out.push([cmdOk, !cs.length ? "No commander yet" : cmdOk ? "Commander" + (cs.length === 2 ? "s pair up" : " is legal") : "These two can't be commanders together"]);
    const miss = main().filter(l => !cd(l.n));
    if (miss.length) out.push([false, miss.length + " card" + (miss.length > 1 ? "s" : "") + " not found on Scryfall: " + miss.map(l => l.n).join(", ")]);
    return out;
  }
  function renderIns() {
    const box = $("#ins"); if (!box) return;
    const st = stats(), mx = Math.max(1, ...st.curve);
    const roleRow = (r, label) => { const v = st.roleQ(r), t = B.TARGET[r], top = Math.max(t * 1.5, v); return `<button class="role${v < t * 0.8 ? " low" : ""}" data-role="${r}" title="See your ${label.toLowerCase()} and ideas"><span>${label}</span><i style="--f:${(v / top) * 100}%;--t:${(t / top) * 100}%"><b></b><em></em></i><span>${v} / ~${r === "wipe" ? "2–3" : t}</span></button>` };
    const totPip = Object.values(st.pip).reduce((a, b) => a + b, 0) || 1, lands = st.roleQ("land") || 1;
    box.innerHTML = `<h2>Insights</h2>
      <ul class="checks">${checks(st).map(([ok, t]) => `<li><span class="${ok ? "ok" : "no"}">${ok ? "✓" : "✗"}</span><span>${h(t)}</span></li>`).join("")}</ul>
      <h3>Roles <small class="note" style="font:400 12px Archivo">tap one to see the cards</small></h3>
      <div class="roles">${roleRow("land", "Lands")}${roleRow("ramp", "Ramp")}${roleRow("draw", "Draw")}${roleRow("removal", "Removal")}${roleRow("wipe", "Wipes")}</div>
      <h3>Mana curve</h3>
      <div class="curve" aria-label="Mana curve">${st.curve.map(v => `<div style="height:${v / mx * 100}%"><span>${v || ""}</span></div>`).join("")}</div>
      <div class="curvek">${["0", "1", "2", "3", "4", "5", "6", "7+"].map(x => `<span>${x}</span>`).join("")}</div>
      ${st.ci.filter(x => CNAME[x]).length ? `<h3 style="margin-top:10px">Colours: costs vs. lands</h3>${st.ci.filter(x => CNAME[x]).map(x => `<div class="role" style="cursor:default"><span>${pips([x])} ${CNAME[x]}</span><i style="--f:${(st.pip[x] || 0) / totPip * 100}%;--t:${(st.src[x] || 0) / lands * 100}%;--c:${COL[x]}"><b></b><em></em></i><span>${Math.round((st.pip[x] || 0) / totPip * 100)}% · ${st.src[x] || 0}</span></div>`).join("")}<p class="note" style="font-size:12px;margin:4px 0 0">Bar: share of coloured pips in your costs. Dashed line: share of your lands that make that colour (and how many).</p>` : ""}
      <div class="stat"><span>Avg MV <b>${st.avg.toFixed(2)}</b></span><span>Price <b>≈ €${Math.round(st.eur)}</b></span>${st.noPrice ? `<span>${st.noPrice} without a price</span>` : ""}</div>`;
  }

  /* ---------- suggestions ---------- */
  function sugRow(x, btn) { return `<li><span class="nm" data-peek="${h(x.name)}" title="${h(x.name)}">${h(x.name)}</span><span class="why">${x.why}</span>${btn}</li>` }
  function gapRole() { const st = stats(); return ["ramp", "draw", "removal", "wipe", "land"].map(r => [r, st.roleQ(r) / B.TARGET[r]]).sort((a, b) => a[1] - b[1]).find(([, f]) => f < 0.9) }
  function renderSug() {
    const box = $("#sug"); if (!box) return;
    if (!S.d.cmdrs.length) { box.innerHTML = `<div class="sug"><h4>Suggestions</h4><p class="note" style="padding:8px 10px;margin:0">Crown a commander to get suggestions from EDHREC.</p></div>`; return }
    if (S.loading) { box.innerHTML = `<div class="sug"><h4>Suggestions</h4><p style="padding:8px 10px;margin:0"><span class="spin"></span> Reading EDHREC…</p></div>`; return }
    if (!S.page) { box.innerHTML = `<div class="sug"><h4>Suggestions</h4><p class="note" style="padding:8px 10px;margin:0">EDHREC has no page for this commander (or didn't answer). Search and Auto-brew still work.</p></div>`; return }
    const free = S.pool.filter(x => !inDeck(x.name)), add = n => `<button class="ib" data-add="${h(n)}" aria-label="Add ${h(n)}">+</button>`;
    let html = `<div class="sug"><h4><span>EDHREC: ${S.page.decks.toLocaleString("en")} decks</span><span>${S.tpage ? "theme on" : ""}</span></h4><div style="padding:6px 8px">
      <div class="themes" aria-label="Themes">${S.page.themes.slice(0, 12).map(t => `<button data-theme="${h(t.slug)}" aria-pressed="${S.d.theme === t.slug}">${h(t.name)}</button>`).join("")}<button data-budget aria-pressed="${S.budget}">€ Budget</button></div>
      <p class="note" style="font-size:12px;margin:0">Pick a theme to see what decks built around it play.</p></div></div>`;
    html += `<div class="sug"><h4><span>Top picks you don't have</span></h4><ol>${free.slice(0, 8).map(x => sugRow({ name: x.name, why: "syn " + pct(x.syn) + " · " + pct(x.inc) }, add(x.name))).join("") || '<li class="note">You have them all!</li>'}</ol></div>`;
    const gap = gapRole();
    if (gap) {
      const [r] = gap, list = free.filter(x => B.roles(x.c).includes(r) && (r === "land" || B.roles(x.c)[0] !== "land")).slice(0, 5);
      if (list.length) html += `<div class="sug"><h4><span>Fills a gap: ${W.ROLE_NAME[r].toLowerCase()}</span><span>${stats().roleQ(r)} / ~${B.TARGET[r]}</span></h4><ol>${list.map(x => sugRow({ name: x.name, why: "syn " + pct(x.syn) }, add(x.name))).join("")}</ol></div>`;
    }
    if (S.sel && cd(S.sel)) {
      const c = cd(S.sel), rs = B.roles(c), ty = typeOf(c);
      const list = free.filter(x => (rs.length ? B.roles(x.c).some(r => rs.includes(r)) : typeOf(x.c) === ty) && x.c.mv <= c.mv + 1).slice(0, 5);
      html += `<div class="sug"><h4><span>Swap ideas for ${h(short(S.sel))}</span></h4><ol>${list.map(x => sugRow({ name: x.name, why: "syn " + pct(x.syn) + (x.c.eur && c.eur && x.c.eur < c.eur * 0.6 ? " · cheaper" : "") }, `<button class="ib" data-swap="${h(x.name)}" title="Swap in" aria-label="Swap in ${h(x.name)}">⇄</button>`)).join("") || '<li class="note">No close swaps on EDHREC.</li>'}</ol></div>`;
    } else html += `<p class="note" style="font-size:12.5px;margin:8px 0 0">Tip: tap a card's name in your deck for swap ideas.</p>`;
    if (count() > 100) {
      const cut = main().filter(l => cd(l.n) && !cd(l.n).basic && B.roles(cd(l.n))[0] !== "land").map(l => ({ l, p: synOf(l.n) })).sort((a, b) => (a.p ? a.p.syn : -1) - (b.p ? b.p.syn : -1)).slice(0, 6);
      html += `<div class="sug"><h4><span>Cut candidates</span><span>${count() - 100} over</span></h4><ol>${cut.map(x => sugRow({ name: x.l.n, why: x.p ? "syn " + pct(x.p.syn) : "not on EDHREC's list" }, `<button class="ib" data-rm="${h(x.l.n)}" aria-label="Cut ${h(x.l.n)}">×</button>`)).join("")}</ol></div>`;
    }
    html += `<div class="brewbtn"><button class="btn grn sm" data-act="finish">⚗ Auto-brew: finish my deck</button><small>Optional. Proposes cards for the empty slots (weakest roles first); you choose what goes in.</small></div>`;
    box.innerHTML = html;
  }

  /* ---------- dialogs: role list, tag, export, card ---------- */
  function roleDlg(r) {
    const st = stats(), ls = st.role[r], free = S.pool.filter(x => !inDeck(x.name) && B.roles(x.c).includes(r) && (r === "land" || B.roles(x.c)[0] !== "land")).slice(0, 10);
    openDlg(W.ROLE_NAME[r] + ": " + st.roleQ(r) + " / ~" + (r === "wipe" ? "2–3" : B.TARGET[r]), `<div class="two"><div><h3>In your deck</h3><div class="sug" style="margin:0"><ol>${ls.map(l => sugRow({ name: l.n, why: l.q > 1 ? "×" + l.q : (cd(l.n).mv + " MV") }, "")).join("") || '<li class="note">None yet.</li>'}</ol></div></div>
      <div><h3>Ideas from EDHREC</h3><div class="sug" style="margin:0"><ol>${free.map(x => sugRow({ name: x.name, why: "syn " + pct(x.syn) + " · " + pct(x.inc) }, `<button class="ib" data-add="${h(x.name)}" aria-label="Add ${h(x.name)}">+</button>`)).join("") || '<li class="note">' + (S.page ? "Nothing new for this role on EDHREC." : "Crown a commander for ideas.") + "</li>"}</ol></div></div></div>
      <p class="note" style="margin-top:10px">Roles come from rules text (e.g. ramp: "add {", "search your library for a basic land"), so a few cards may be counted in a role they only half fill.</p>`);
  }
  function tagDlg(n) {
    const l = line(n); if (!l) return;
    const b = openDlg("Tag " + n, `<p>Your own label, e.g. <i>combo</i>, <i>wincon</i>, <i>pet card</i>. Leave empty to remove.</p><form id="tf" class="row"><input id="tv" type="text" aria-label="Tag" maxlength="24" value="${h(l.tag || "")}" style="flex:1"><button class="btn">Save</button></form>`);
    b.querySelector("#tv").focus();
    b.querySelector("#tf").addEventListener("submit", e => { e.preventDefault(); const v = b.querySelector("#tv").value.trim(); change(d => { const L = d.cards.find(x => x.n === n); if (L) L.tag = v || undefined }); dlg.close() });
  }
  function exportText(fmt) {
    const L = main().map(l => l.q + " " + l.n), Cm = S.d.cmdrs.map(n => "1 " + n), M = S.d.cards.filter(x => x.maybe).map(l => "1 " + l.n);
    if (fmt === "mtgo") return [...L, "", ...Cm].join("\n");
    if (fmt === "plain") return [...Cm, ...L].join("\n");
    return ["Commander", ...Cm, "", "Deck", ...L, ...(M.length ? ["", "Maybeboard", ...M] : [])].join("\n");
  }
  async function exportDlg() {
    const link = location.origin + location.pathname + "#d=" + await pack(shareObj(S.d));
    const b = openDlg("Export and share", `<div class="seg" style="margin-bottom:8px" id="ef"><button data-f="sec" aria-pressed="true">With sections</button><button data-f="mtgo">MTGO (commander last)</button><button data-f="plain">Plain list</button></div>
      <textarea id="et" aria-label="Deck list" readonly style="min-height:220px"></textarea>
      <div class="row" style="margin-top:8px"><button class="btn" data-x="copy">Copy list</button><button class="btn ghost" data-x="dl">Download .txt</button><button class="btn grn" data-x="link">Copy share link</button></div>
      <p class="note" style="margin-top:8px">Moxfield, Archidekt and MTGO import these lists. The share link holds the whole list (${link.length.toLocaleString("en")} characters); anyone who opens it gets a copy in their own Brew Stall.</p>`);
    let fmt = "sec"; const et = b.querySelector("#et"), set = () => { et.value = exportText(fmt); b.querySelectorAll("#ef button").forEach(x => x.setAttribute("aria-pressed", x.dataset.f === fmt)) }; set();
    b.querySelector("#ef").addEventListener("click", e => { const x = e.target.closest("button"); if (x) { fmt = x.dataset.f; set() } });
    const copy = async (s, m) => { try { await navigator.clipboard.writeText(s); toast(m) } catch (_) { et.value = s; et.select(); toast("Select and copy it from the box") } };
    b.addEventListener("click", e => {
      const x = e.target.closest("[data-x]"); if (!x) return;
      if (x.dataset.x === "copy") copy(et.value, "List copied");
      if (x.dataset.x === "link") copy(link, "Share link copied");
      if (x.dataset.x === "dl") { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([et.value], { type: "text/plain" })); a.download = (S.d.name || "deck").replace(/[^\w -]+/g, "") + ".txt"; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000) }
    });
  }
  function cardDlg(n) {
    const c = cd(n); if (!c) return;
    const l = S.d && line(n), isC = S.d && S.d.cmdrs.includes(n);
    const acts = l ? `<div class="row" style="margin-bottom:10px"><button class="btn sm ghost" data-swapfor="${h(n)}">⇄ Swap ideas</button><button class="btn sm ghost" data-maybe="${h(n)}">${l.maybe ? "Into the deck" : "To maybe-board"}</button><button class="btn sm ghost" data-tag="${h(n)}"># Tag</button>${c.cmdr ? `<button class="btn sm" data-crown="${h(n)}">♛ Commander</button>` : ""}<button class="btn sm red" data-rm="${h(n)}">Remove</button></div>` : isC ? `<div class="row" style="margin-bottom:10px"><button class="btn sm ghost" data-uncrown="${h(n)}">Move into the deck</button></div>` : "";
    openDlg(c.name, `${acts}<div class="two"><div>${c.img ? `<img src="${h(c.img)}" alt="${h(c.name)}" style="width:100%;max-width:340px;border:3px solid #000;border-radius:14px">` : ""}</div><div><p><b>${h(c.type)}</b></p><p style="white-space:pre-line">${h(c.text)}</p><p class="note">${c.eur ? "€" + c.eur.toFixed(2) : c.usd ? "$" + c.usd.toFixed(2) : ""} · <a href="https://scryfall.com/search?q=${encodeURIComponent('!"' + c.name + '"')}" target="_blank" rel="noopener">Scryfall</a> · <a href="https://edhrec.com/cards/${B.slug(c.name)}" target="_blank" rel="noopener">EDHREC</a></p></div></div>`);
  }

  /* delete a deck: asks first, and offers to bring it back for a moment after */
  function delDlg(id) {
    const dk = all()[id]; if (!dk) return;
    const n = dk.cmdrs.length + dk.cards.filter(x => !x.maybe).reduce((a, x) => a + x.q, 0);
    const b = openDlg("Delete this deck?", `<p>Delete <b>${h(dk.name)}</b> (${n} cards) from this device? Tip: Export / share first if you might want it back later.</p><div class="row"><button class="btn red" id="dy">Delete</button><button class="btn ghost" id="dn2">Keep it</button></div>`);
    b.querySelector("#dn2").onclick = () => dlg.close();
    b.querySelector("#dy").onclick = () => {
      drop(id); dlg.close(); if (S.d && S.d.id === id) start(); else if (!S.d) start();
      let t = $(".toast"); toast("Deleted " + dk.name + ". "); t = $(".toast");
      const u = document.createElement("button"); u.className = "btn sm"; u.textContent = "Undo"; u.style.marginLeft = "8px";
      u.onclick = () => { const a = all(); a[dk.id] = dk; try { localStorage.setItem(DK, JSON.stringify(a)) } catch (_) {} t.remove(); if (!S.d) start(); };
      t.append(u); clearTimeout(tt); tt = setTimeout(() => t.remove(), 6000);
    };
  }

  /* ================= seeds: Help me pick + Auto-brew from your cards ================= */
  const SD = { seeds: [], crown: [], words: "", budget: 0 };
  function seedsDlg(brew) {
    const b = openDlg(brew ? "Auto-brew from your cards" : "Help me pick a commander", `<div class="two"><div>
        <h3>Your cards <small class="note" style="font:400 12px Archivo">(${brew ? "5–15" : "a few"})</small></h3>
        <div class="ac"><input id="sq" type="search" autocomplete="off" placeholder="Add a card you want to play…" aria-label="Add a card"></div>
        <div class="seeds" id="sl"></div>
        <p class="note" style="font-size:13px">Crown ♛ a card to make it the commander, or leave it to Brew Stall.</p></div>
      <div><h3>Theme or idea</h3><input id="sw" type="text" placeholder="e.g. landfall, lots of tokens, dragons" value="${h(SD.words)}" aria-label="Theme or idea">
        <div class="themes" id="sc">${B.THEMES.slice(0, 21).map(([s, n]) => `<button data-w="${h(n)}">${h(n)}</button>`).join("")}</div>
        <h3 style="margin-top:10px">Budget</h3><select id="sb" aria-label="Budget per card" style="width:auto">${[[0, "No limit"], [1, "≤ €1 a card"], [5, "≤ €5 a card"], [20, "≤ €20 a card"]].map(([v, t]) => `<option value="${v}"${SD.budget == v ? " selected" : ""}>${t}</option>`).join("")}</select>
        <div class="row" style="margin-top:12px"><button class="btn" data-s="pick">Suggest commanders</button><button class="btn grn" data-s="brew">⚗ Brew a deck</button></div>
        <p class="msg" id="sm" aria-live="polite"></p></div></div>
      <div id="pr" style="margin-top:12px"></div>`);
    const sl = b.querySelector("#sl"), sw = b.querySelector("#sw"), sm = b.querySelector("#sm");
    const chips = () => b.querySelectorAll("#sc button").forEach(x => x.setAttribute("aria-pressed", lc(sw.value).includes(lc(x.dataset.w))));
    const draw = () => { sl.innerHTML = SD.seeds.map(n => { const c = cd(n); return `<div class="seed">${c ? `<span class="cimg" data-peek="${h(n)}" style="cursor:default">${c.img ? `<img src="${h(c.img)}" alt="${h(n)}" loading="lazy">` : `<span class="nm">${h(n)}</span>`}</span>` : ""}<button class="crown" data-cr="${h(n)}" aria-pressed="${SD.crown.includes(n)}" title="Commander" aria-label="Make ${h(n)} the commander">♛</button><button class="x" data-x="${h(n)}" aria-label="Remove ${h(n)}">×</button></div>` }).join("") || '<p class="note">No cards yet.</p>' };
    draw(); chips();
    autocomplete(b.querySelector("#sq"), async n => {
      b.querySelector("#sq").value = ""; if (SD.seeds.length >= 15) { sm.textContent = "15 cards is the most."; return }
      const [c] = await ensure([n]); if (!c) { sm.textContent = "Couldn't find " + n; sm.className = "msg err"; return }
      if (!SD.seeds.includes(c.name)) SD.seeds.push(c.name); sm.textContent = ""; draw();
    });
    sw.addEventListener("input", () => { SD.words = sw.value; chips() });
    b.querySelector("#sb").addEventListener("change", e => SD.budget = +e.target.value);
    b.querySelector("#sc").addEventListener("click", e => { const x = e.target.closest("button"); if (!x) return; const w = x.dataset.w; sw.value = lc(sw.value).includes(lc(w)) ? sw.value.replace(new RegExp(w + ",?\\s*", "i"), "").trim() : (sw.value ? sw.value.replace(/[,\s]+$/, "") + ", " : "") + w; SD.words = sw.value; chips() });
    sl.addEventListener("click", e => {
      const cr = e.target.closest("[data-cr]"), x = e.target.closest("[data-x]");
      if (cr) { const n = cr.dataset.cr, c = cd(n); if (SD.crown.includes(n)) SD.crown = SD.crown.filter(y => y !== n); else if (!c.cmdr) { sm.textContent = n + " can't be a commander."; sm.className = "msg err"; return } else { const o = SD.crown.map(cd); SD.crown = o.length === 1 && (o[0].partner && c.partner || o[0].bg !== c.bg && (o[0].bg || c.bg)) ? [o[0].name, n] : [n] } sm.textContent = ""; draw() }
      if (x) { SD.seeds = SD.seeds.filter(y => y !== x.dataset.x); SD.crown = SD.crown.filter(y => y !== x.dataset.x); draw() }
    });
    b.querySelector("[data-s=pick]").addEventListener("click", () => runPick(b));
    b.querySelector("[data-s=brew]").addEventListener("click", () => {
      if (SD.seeds.length < (SD.crown.length ? 1 : 2) && !SD.words.trim()) { sm.textContent = "Add a few cards (or a theme) first."; sm.className = "msg err"; return }
      if (SD.crown.length) brewNew(SD.crown); else runPick(b, true);
    });
  }
  async function runPick(b, brew) {
    const pr = b.querySelector("#pr"), sm = b.querySelector("#sm");
    if (!SD.seeds.length && !SD.words.trim()) { sm.textContent = "Add a few cards or a theme first."; sm.className = "msg err"; return }
    sm.className = "msg"; pr.innerHTML = "";
    const say = t => sm.innerHTML = '<span class="spin"></span> ' + h(t);
    let res; try { res = await W.pick({ seeds: SD.seeds.map(cd).filter(Boolean), words: SD.words }, say) } catch (e) { sm.textContent = "Something went wrong: " + e.message; sm.className = "msg err"; return }
    sm.textContent = res.length ? (brew ? "No commander crowned, so pick one to brew with:" : res.length + " commanders that fit:") : "No commanders found for all of those colours. Try fewer cards.";
    if (res.niche) sm.insertAdjacentHTML("afterend", `<p class="note" id="nn" style="font-size:13px">Your cards have in common: ${h(res.niche)}</p>`);
    const old = b.querySelectorAll("#nn"); if (old.length > 1) old[1].remove();
    pr.innerHTML = `<div class="picks">${res.map((x, i) => `<div class="pk${i ? "" : " best"}"><span class="cimg" data-peek="${h(x.c.name)}" style="cursor:default">${x.c.img ? `<img src="${h(x.c.img)}" alt="${h(x.c.name)}" loading="lazy">` : ""}</span><div><h4>${h(x.c.name)} ${pips(x.c.ci)}</h4>${x.c.partner ? '<span class="rtag">Partner / Background</span>' : ""}<div class="fit"><i style="--f:${x.fit}%"></i>${x.fit}</div><ul>${x.why.map(w => `<li>${h(w)}</li>`).join("")}</ul><div class="row"><button class="btn sm" data-build="${h(x.c.name)}">Build</button><button class="btn sm grn" data-brewc="${h(x.c.name)}">⚗ Brew</button></div></div></div>`).join("")}</div>`;
    pr.onclick = e => {
      const bu = e.target.closest("[data-build]"), br = e.target.closest("[data-brewc]");
      if (bu) { const n = bu.dataset.build, c = cd(n) || B.cached(n); const ci = c.ci; const seeds = SD.seeds.filter(s => s !== n && cd(s) && W.fits(cd(s), ci)); C.set(lc(n), c); dlg.close(); openDeck(mkDeck([n], seeds.map(s => ({ n: s, q: 1 })))); toast(SD.seeds.length - seeds.length - (SD.seeds.includes(n) ? 1 : 0) > 0 ? "Some of your cards are outside its colours and were left out" : "Your cards are in the deck") }
      if (br) { const n = br.dataset.brewc; C.set(lc(n), cd(n) || B.cached(n)); brewNew([n]) }
    };
  }

  /* ---------- Auto-brew: preview with checkboxes ---------- */
  const GROUPS = ["Your cards' niche", "Ramp", "Draw", "Removal", "Wipes", "Theme & synergy", "Lands"];
  async function brewNew(cmdrNames) { await ensure(cmdrNames); runBrew({ mode: "new", cmdrs: cmdrNames.map(cd), seeds: SD.seeds.filter(n => !cmdrNames.includes(n)).map(cd).filter(Boolean), words: SD.words, budget: SD.budget }) }
  function finishDlg() {
    const b = openDlg("Auto-brew: finish my deck", `<p>Proposes cards for the ${Math.max(0, 100 - count())} empty slots of <b>${h(S.d.name)}</b>, around your commander and the cards you already have (they all stay), filling the weakest roles first. You'll see every card and why before anything is added.</p>
      <div class="two"><div><h3>Theme or idea (optional)</h3><input id="fw" type="text" value="${h(S.d.theme ? (S.page && (S.page.themes.find(t => t.slug === S.d.theme) || {}).name) || "" : "")}" placeholder="e.g. landfall, tokens"></div>
      <div><h3>Budget</h3><select id="fb" style="width:auto"><option value="0">No limit</option><option value="1">≤ €1 a card</option><option value="5">≤ €5 a card</option><option value="20">≤ €20 a card</option></select></div></div>
      <div class="row" style="margin-top:12px"><button class="btn grn" id="fgo" ${count() >= 100 ? "disabled" : ""}>⚗ Brew</button>${count() >= 100 ? '<span class="note">Your deck is already full.</span>' : ""}</div>`);
    b.querySelector("#fgo").addEventListener("click", () => {
      const basics = main().filter(l => cd(l.n) && cd(l.n).basic);
      const mine = main().filter(l => cd(l.n) && !cd(l.n).basic).map(l => cd(l.n)), tagged = main().filter(l => l.tag === "seed" && cd(l.n)).map(l => cd(l.n));
      const seeds = tagged.length >= 2 ? tagged : mine.filter(c => B.roles(c)[0] !== "land").slice(0, 40);
      runBrew({ mode: "finish", cmdrs: S.d.cmdrs.map(cd), locked: mine, seeds, fixedLands: basics.reduce((a, l) => a + l.q, 0), words: b.querySelector("#fw").value, budget: +b.querySelector("#fb").value });
    });
  }
  async function runBrew(o, jitter) {
    const b = openDlg(o.mode === "new" ? "Auto-brew: " + o.cmdrs.map(c => short(c.name)).join(" & ") : "Auto-brew: finish my deck", `<p class="msg" id="bm"><span class="spin"></span> Brewing…</p>`);
    const bm = b.querySelector("#bm");
    let r; try { r = await W.autobrew({ cmdrs: o.cmdrs, locked: o.mode === "new" ? o.seeds : o.locked, seeds: o.seeds || [], fixedLands: o.fixedLands || 0, words: o.words, budget: o.budget, jitter }, t => bm.innerHTML = '<span class="spin"></span> ' + h(t)) }
    catch (e) { bm.textContent = "Something went wrong: " + e.message; bm.className = "msg err"; return }
    const by = g => r.picks.map((p, i) => [p, i]).filter(([p]) => p.group === g);
    const nAdd = r.picks.reduce((a, p) => a + (p.q || 1), 0);
    b.innerHTML = `${r.notes.map(n => `<p class="note">${h(n)}</p>`).join("")}
      <p><b>${nAdd} cards proposed</b>${o.mode === "new" ? " · " + (o.seeds.length - r.out.length) + " of your cards in · " + r.landT + " lands" : ""}. Untick anything you don't want.</p>
      ${r.out.length ? `<div class="mode" style="margin:0 0 10px"><b>Left out:</b> ${r.out.map(x => h(x.name) + " (" + h(x.why) + ")").join(", ")}</div>` : ""}
      <div class="prev">${GROUPS.map(g => { const ps = by(g); return ps.length ? `<h4 style="margin:0;padding:4px 10px;background:var(--ink);color:var(--mus);font:400 13px 'Archivo Black'">${g} · ${ps.reduce((a, [p]) => a + (p.q || 1), 0)}</h4><ol>${ps.map(([p, i]) => `<li><input type="checkbox" checked data-i="${i}" aria-label="Keep ${h(p.c.name)}">${p.c.art ? `<img src="${h(p.c.art)}" alt="" loading="lazy">` : "<span></span>"}<span data-peek="${h(p.c.name)}" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap"><b>${p.q > 1 ? p.q + "× " : ""}${h(p.c.name)}</b> <small class="note">${h(p.why)}</small></span><span>${costHTML(p.c.cost)}</span></li>`).join("")}</ol>` : "" }).join("")}</div>
      <div class="row" style="margin-top:12px"><button class="btn grn" id="bok">${o.mode === "new" ? "Open in the builder" : "Add the ticked cards"}</button><button class="btn ghost" id="bre">↻ Brew again</button><button class="btn ghost" id="bal">Untick all</button></div>
      <p class="note" style="margin-top:8px">Scores: 3·synergy + 1.5·inclusion (EDHREC) + 3.5·your cards' niche (rare mechanics they share) + 2.5·played with your cards (EDHREC lift) + 2·theme + popularity − price. Then roles first (ramp ~10, draw ~10, removal ~8, wipes 2), lands by curve and colours.</p>`;
    let allOn = true;
    b.querySelector("#bal").addEventListener("click", e => { allOn = !allOn; b.querySelectorAll(".prev input").forEach(x => x.checked = allOn); e.target.textContent = allOn ? "Untick all" : "Tick all" });
    b.querySelector("#bre").addEventListener("click", () => runBrew(o, true));
    b.querySelector("#bok").addEventListener("click", () => {
      const keep = [...b.querySelectorAll(".prev input:checked")].map(x => r.picks[+x.dataset.i]);
      for (const p of keep) C.set(lc(p.c.name), p.c);
      if (o.mode === "new") {
        const d = mkDeck(o.cmdrs.map(c => c.name), [...o.seeds.filter(c => !r.out.some(x => x.name === c.name)).map(c => ({ n: c.name, q: 1, tag: "seed" })), ...keep.map(p => ({ n: p.c.name, q: p.q || 1 }))]);
        if (SD.words.trim()) d.name = short(o.cmdrs[0].name) + " · " + SD.words.trim().slice(0, 30);
        dlg.close(); openDeck(d); toast("Brewed! Everything is yours to edit now");
      } else {
        dlg.close();
        change(d => { for (const p of keep) { const L = d.cards.find(x => x.n === p.c.name); if (L) { if (p.q) L.q += p.q; L.maybe = false } else d.cards.push({ n: p.c.name, q: p.q || 1 }) } }, "Added " + keep.reduce((a, p) => a + (p.q || 1), 0) + " cards. Undo takes them all out again");
      }
    });
  }

  /* ================= events ================= */
  app.addEventListener("click", e => { const t = e.target.closest("button,[data-sel]"); if (t) act(t) });
  function act(t) {
    const d = t.dataset;
    if (d.act === "pickcmd") return pickCmd();
    if (d.act === "blank") return openDeck(mkDeck([]));
    if (d.act === "seeds") return seedsDlg(!!d.brew);
    if (d.act === "import") return (async () => { const m = $("#impMsg"); m.innerHTML = '<span class="spin"></span> Looking up cards…'; m.className = "msg"; const r = await importText($("#imp").value); if (r.err) { m.textContent = r.err; m.className = "msg err"; return } await openDeck(r.d); if (r.miss.length) toast("Couldn't find: " + r.miss.slice(0, 5).join(", ") + (r.miss.length > 5 ? "…" : "")) })();
    if (d.open) { const dk = all()[d.open]; if (dk) openDeck(dk); return }
    if (d.del) return delDlg(d.del);
    if (!S.d) return;
    if (d.act === "undo") return undo();
    if (d.act === "redo") return redo();
    if (d.act === "export") return exportDlg();
    if (d.act === "finish") return finishDlg();
    if (d.act === "home") return start();
    if (d.act === "delete") return delDlg(S.d.id);
    if (d.add) return add(d.add);
    if (d.crown) return crown(d.crown);
    if (d.uncrown) return uncrown(d.uncrown);
    if (d.rm) return change(dd => { dd.cards = dd.cards.filter(x => x.n !== d.rm); if (S.sel === d.rm) S.sel = null }, "Removed " + d.rm);
    if (d.q) return change(dd => { const L = dd.cards.find(x => x.n === d.n); L.q += +d.q; if (L.q <= 0) dd.cards = dd.cards.filter(x => x !== L) });
    if (d.maybe) return change(dd => { const L = dd.cards.find(x => x.n === d.maybe); L.maybe = !L.maybe });
    if (d.tag) return tagDlg(d.tag);
    if (d.role) return roleDlg(d.role);
    if (d.swap) { const out = S.sel; return change(dd => { dd.cards = dd.cards.filter(x => x.n !== out); dd.cards.push({ n: d.swap, q: 1 }); S.sel = null }, "Swapped " + out + " for " + d.swap) }
    if (d.theme != null) { S.d.theme = S.d.theme === d.theme ? "" : d.theme; save(S.d); return loadPage() }
    if (d.budget != null) { S.budget = !S.budget; return loadPage() }
    if (d.group) { S.group = d.group; return refresh() }
    if (d.view) { S.view = d.view; return refresh() }
    if (d.tab) { S.tab = d.tab; return refresh() }
    if (d.swapfor) { S.sel = d.swapfor; S.tab = "ins"; refresh(); const s = $("#sug"); return s && s.scrollIntoView({ block: "start", behavior: "smooth" }) }
    if (d.sel) { if (!hover) return cardDlg(d.sel); S.sel = S.sel === d.sel ? null : d.sel; refresh(); if (S.sel) { const s = $("#sug"); s && s.scrollIntoView({ block: "nearest", behavior: "smooth" }) } }
  }
  /* the dialog's own buttons that act on the deck */
  $("#dlgB").addEventListener("click", e => {
    if (!S.d) return;
    const a = e.target.closest("[data-add]"); if (a) { add(a.dataset.add); a.disabled = true; a.textContent = "✓"; return }
    const t = e.target.closest("[data-rm],[data-maybe],[data-crown],[data-uncrown],[data-swapfor]"); if (t) { dlg.close(); act(t); return }
    const g = e.target.closest("[data-tag]"); if (g) act(g);
  });
  document.addEventListener("keydown", e => {
    if (!S.d || /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName) || dlg.open) return;
    if ((e.ctrlKey || e.metaKey) && lc(e.key) === "z") { e.preventDefault(); e.shiftKey ? redo() : undo() }
    else if ((e.ctrlKey || e.metaKey) && lc(e.key) === "y") { e.preventDefault(); redo() }
  });

  /* a bigger card image next to the pointer, on hover */
  const peek = $("#peek"), pimg = peek.querySelector("img"), hover = matchMedia("(hover:hover) and (pointer:fine)").matches;
  const place = e => { const w = peek.offsetWidth || 260, hh = w * 1.4; let x = e.clientX + 22, y = e.clientY - hh / 2; if (x + w > innerWidth - 8) x = e.clientX - w - 22; y = Math.max(8, Math.min(innerHeight - hh - 8, y)); peek.style.left = x + "px"; peek.style.top = y + "px" };
  document.addEventListener("mouseover", e => { if (!hover) return; const t = e.target.closest("[data-peek]"); const c = t && cd(t.dataset.peek); if (!c || !c.img) { peek.hidden = true; return } if (pimg.src !== c.img) pimg.src = c.img; peek.hidden = false; place(e) });
  document.addEventListener("mousemove", e => { if (!peek.hidden) place(e) });
  document.addEventListener("scroll", () => peek.hidden = true, { passive: true });

  /* ================= boot: a share link, a deck from the address, or the start screen ================= */
  (async () => {
    const m = location.hash.match(/^#d=(.+)$/), k = location.hash.match(/^#deck=(.+)$/);
    if (m) {
      try {
        const o = await unpack(m[1]);
        const lines = (o.l || []).map(x => Array.isArray(x) ? { n: x[0], q: x[1] } : { n: x, q: 1 }).concat((o.m || []).map(n => ({ n, q: 1, maybe: true })));
        const d = mkDeck(o.c || [], lines, (o.n || "Shared deck") + " (shared)");
        return openDeck(d).then(() => toast("A shared deck: saved as a copy on this device"));
      } catch (_) { toast("That share link couldn't be read") }
    }
    if (k && all()[k[1]]) return openDeck(all()[k[1]]);
    start();
  })();
})();
