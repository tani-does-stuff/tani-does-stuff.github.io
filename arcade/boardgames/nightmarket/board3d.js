/* Night Market's board on the bar table, PSX style: a cobbled market at night, alleys between plazas.
   The board is faction-agnostic: every faction's models, label icons, hover texts and overview rows come
   from its own file (factions/*.js, def.art). Every clearing also gets a sharp label that doubles as a button. */
(function () {
  "use strict";
  const noop = () => {};
  if (!window.BAR || !BAR.ctx) { window.NMBoard = { show: noop, hide: noop, update: noop, onPick: noop, roll: noop, minis: noop }; return }
  const { scene, T, X, M, TB, canvas, cam } = BAR.ctx;
  const R = NM;
  const S = .27;   /* the long table has room for a big board */
  const root = new T.Group(); root.position.set(TB.x, TB.y + .08, TB.z); root.scale.setScalar(S); root.visible = false; scene.add(root);
  const statics = new T.Group(), pieces = new T.Group(); root.add(statics, pieces);
  const rnd = X.rng(31);
  const SUIT = { L: { n: "Lantern", c: 0xd8452f, css: "#d8452f" }, C: { n: "Coin", c: 0xd9a521, css: "#d9a521" }, M: { n: "Moon", c: 0x4f7fd0, css: "#4f7fd0" } };
  const own = (c, k) => M(c, { emissive: new T.Color(c).multiplyScalar(k == null ? .25 : k) });
  const glow = c => new T.MeshBasicMaterial({ color: c });
  const box = (w, h, d, m, x, y, z, p) => { const o = new T.Mesh(new T.BoxGeometry(w, h, d), m); o.position.set(x, y, z); (p || pieces).add(o); return o };
  /* set a mesh's position (and rotation) in one go */
  const place = (m, p, r) => { m.position.set(p[0], p[1], p[2]); if (r) m.rotation.set(r[0], r[1], r[2]); return m };
  let onPick = noop;
  /* each faction has its own look (from its file); the player's seat colour is the trim (sash, collar, pennant) */
  const ART = f => (R.F[f] && R.F[f].art) || {};
  const FCOL = f => ART(f).col || 0x999999, FCSS = f => ART(f).css || "#999";
  const FN = f => R.F[f] ? R.F[f].name : f;
  let trim = {};
  const A = { T, M, X, own: (c, k) => own(c, k), glow: c => glow(c), place: (m, p, r) => place(m, p, r) };

  /* ---------- the street (built once) ---------- */
  const cobble = X.tex([32, 32], (x, w, h) => { x.fillStyle = "#3b3a44"; x.fillRect(0, 0, w, h); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { x.fillStyle = `hsl(240,6%,${24 + ((i * 7 + j * 13) % 9)}%)`; x.fillRect(i * 8 + (j % 2) * 4, j * 8, 7, 7) } }, [3, 3]);
  const plaza = X.tex([32, 32], (x, w, h) => { x.fillStyle = "#5a5560"; x.fillRect(0, 0, w, h); for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) { x.fillStyle = `hsl(30,8%,${36 + ((i * 5 + j * 11) % 10)}%)`; x.fillRect(i * 5 + (j % 2) * 2, j * 5, 4, 4) } });
  function buildStatic() {
    statics.clear();
    const base = new T.Mesh(new T.BoxGeometry(10.6, .3, 7.2), X.mat({ map: cobble })); base.position.y = -.15; statics.add(base);
    const rim = new T.Mesh(new T.BoxGeometry(10.9, .26, 7.5), M(0x2a180c)); rim.position.y = -.2; statics.add(rim);
    /* alleys: plank walkways with a low wall on each side */
    for (const [a, b] of R.PATHS) {
      const A = R.CL[a], B = R.CL[b], len = Math.hypot(B.x - A.x, B.z - A.z), ang = -Math.atan2(B.z - A.z, B.x - A.x);
      const g = new T.Group(); g.position.set((A.x + B.x) / 2, 0, (A.z + B.z) / 2); g.rotation.y = ang; statics.add(g);
      g.add(place(new T.Mesh(new T.BoxGeometry(len, .05, .42), own(0x7a5530, .15)), [0, .02, 0]));
      for (const sd of [-1, 1]) { const w = new T.Mesh(new T.BoxGeometry(len - 1.2, .14, .06), M(0x4a3a30)); w.position.set(0, .07, sd * .26); g.add(w) }
    }
    /* plazas: stone discs trimmed in their suit colour, with a suit banner */
    R.CL.forEach((c, i) => {
      const g = new T.Group(); g.position.set(c.x, 0, c.z); statics.add(g);
      const d = new T.Mesh(new T.CylinderGeometry(.82, .86, .12, 18), X.mat({ map: plaza })); d.position.y = .04; g.add(d); g.userData.clr = i;
      const ring = new T.Mesh(new T.TorusGeometry(.84, .05, 4, 18), own(SUIT[c.s].c, .5)); ring.rotation.x = Math.PI / 2; ring.position.y = .1; g.add(ring);
      const pole = new T.Mesh(new T.BoxGeometry(.04, .7, .04), M(0x2a180c)); pole.position.set(-.62, .35, -.5); g.add(pole);
      const flag = new T.Mesh(new T.BoxGeometry(.02, .26, .22), own(SUIT[c.s].c, .45)); flag.position.set(-.62, .58, -.38); g.add(flag);
      /* building slots: dashed pads */
      R.CL[i].slots && slotPos(i).forEach(p => { const pad = new T.Mesh(new T.BoxGeometry(.4, .02, .4), M(0x2a2630)); pad.position.set(p.x - c.x, .11, p.z - c.z); g.add(pad) });
    });
  }
  function slotPos(i) {
    const c = R.CL[i], n = c.slots, out = [];
    for (let k = 0; k < n; k++) { const a = Math.PI * .15 + k * Math.PI * .7 / Math.max(1, n - 1) - (n === 1 ? -Math.PI * .2 : 0); out.push({ x: c.x + Math.cos(a) * .45, z: c.z - Math.sin(a) * .42 }) }
    return out;
  }

  /* ---------- models (each faction draws its own) ---------- */
  function warrior(f) { const w = ART(f).warrior; return w && w.make ? w.make(trim[f] || 0x888888, A) : place(new T.Mesh(new T.BoxGeometry(.15, .3, .15), own(FCOL(f), .3)), [0, .15, 0]) }
  function building(f, t) {
    const make = ART(f).buildings && ART(f).buildings[t], tr = trim[f] || 0x888888;
    const g = make ? make(FCOL(f), tr, A) : (() => { const o = new T.Group(); o.add(place(new T.Mesh(new T.BoxGeometry(.3, .25, .3), own(FCOL(f), .3)), [0, .125, 0])); return o })();
    /* a little pennant in the player's colour on every building */
    if (!g.userData.noPennant) { g.add(place(new T.Mesh(new T.BoxGeometry(.015, .3, .015), M(0x2a180c)), [-.2, .3, -.12])); g.add(place(new T.Mesh(new T.BoxGeometry(.12, .07, .012), own(tr, .4)), [-.14, .41, -.12])) }
    g.scale.multiplyScalar(1.2);
    return g;
  }

  /* ---------- sharp labels that are also buttons ---------- */
  const layer = document.createElement("div"); layer.className = "nml"; canvas.parentElement.append(layer);
  const anchors = R.CL.map(c => { const o = new T.Object3D(); o.position.set(c.x, .1, c.z + .95); root.add(o); return o });
  const chips = R.CL.map((c, i) => {
    const b = document.createElement("button"); b.className = "nmc"; b.type = "button"; b.dataset.c = i; b.tabIndex = -1;
    b.addEventListener("click", () => {
      if (b.classList.contains("on")) { closeOverview(); onPick(i); return }
      const r = layer.getBoundingClientRect(), br = b.getBoundingClientRect();
      ovr === i ? closeOverview() : openOverview(i, { x: br.right - r.left - 10, y: br.top - r.top });
    });
    layer.append(b); return b;
  });
  const v3 = new T.Vector3();
  BAR.ctx.frame(() => {
    if (!root.visible) return;
    anchors.forEach((a, i) => {
      a.getWorldPosition(v3); v3.project(cam);
      const off = v3.z > 1 || Math.abs(v3.x) > 1.05 || Math.abs(v3.y) > 1.05;
      chips[i].style.display = off ? "none" : "";
      if (!off) { chips[i].style.left = ((v3.x + 1) * 50).toFixed(2) + "%"; chips[i].style.top = ((1 - v3.y) * 50).toFixed(2) + "%" }
    });
    const t = performance.now() / 1000;
    pieces.children.forEach(o => { if (o.userData.bob != null) { o.position.y = .36 + Math.sin(t * 1.8 + o.userData.bob) * .05; o.rotation.y = t + o.userData.bob } });
    pieces.children.forEach(o => { if (o.userData.flicker) o.userData.flicker.material.color.setHex(Math.random() < .03 ? 0xb88a3a : 0xffd27a) });
  });

  /* ---------- the pieces (rebuilt on every update) ---------- */
  const LITC = new T.MeshBasicMaterial({ color: 0xffc85a, transparent: true, opacity: .22, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
  /* warriors stand in tidy groups at the front of each plaza, one group per faction */
  const SOLO = [], DUO = [], TRIO = [], QUAD = [];
  for (let r = 0; r < 2; r++) for (let k = 0; k < 3; k++) SOLO.push({ x: -.3 + k * .3, z: .24 + r * .3 });
  for (let r = 0; r < 3; r++) for (let k = 0; k < 2; k++) DUO.push({ x: .17 + k * .28, z: .1 + r * .25 });
  for (let r = 0; r < 2; r++) for (let k = 0; k < 2; k++) TRIO.push({ x: -.11 + k * .22, z: .16 + r * .26 });
  for (let r = 0; r < 3; r++) QUAD.push({ x: 0, z: .08 + r * .23 });
  const CHIP = { sq: "", dot: " cat", dia: " myc", tri: " tel", hex: " tram" };
  const war = (c, f) => c.w[f] || 0;
  function update(v, targets, me) {
    lastV = v; hov = null; olClear();
    if (ovr != null) { const h = overviewHTML(ovr), dock = document.getElementById("nmInfo"); if (!tip.hidden && tip._h !== h) { tip.innerHTML = h; tip._h = h } if (dock && !dock.hidden && dock._h !== h) { dock.innerHTML = h; dock._h = h } }
    pieces.clear();
    const facs = v.facs;
    /* anything a faction draws on its own (the Tram's rails and car) */
    for (const f of facs) if (ART(f).extras) ART(f).extras(v, A, (m, info) => { if (info) m.userData.info = Object.assign({ f }, info); pieces.add(m) });
    v.cl.forEach((c, i) => {
      const P = R.CL[i];
      /* light: a warm pool on lit plazas */
      if (v.lit[i]) { const pool = new T.Mesh(new T.CircleGeometry(1.05, 18), LITC); pool.rotation.x = -Math.PI / 2; pool.position.set(P.x, .115, P.z); pieces.add(pool) }
      /* buildings on the slots */
      const sp = slotPos(i);
      c.b.forEach((b, k) => { const m = building(b.f, b.t); m.userData.info = { k: b.t, f: b.f, c: i }; const p = sp[k] || sp[0]; m.position.set(p.x, .11, p.z); m.rotation.y = rnd() * .4 - .2; pieces.add(m) });
      /* warriors: one figure per piece in tidy groups (the label has the exact count) */
      const here = facs.filter(f => war(c, f) > 0);
      here.forEach((f, gi) => {
        const n = war(c, f);
        let spots, rot;
        if (here.length === 1) { const L = n === 1 ? [1] : n === 2 ? [0, 2] : n === 3 ? [0, 1, 2] : [0, 1, 2, 3, 4, 5]; spots = L.slice(0, Math.min(6, n)).map(k => SOLO[k]); rot = -Math.PI / 2 + .25 }
        else if (here.length === 2) { const sd = gi ? 1 : -1; spots = DUO.slice(0, Math.min(6, n)).map(p => ({ x: sd * p.x, z: p.z })); rot = gi ? Math.PI + .25 : -.25 }
        else if (here.length === 3) { const cx = (gi - 1) * .5; spots = TRIO.slice(0, Math.min(4, n)).map(p => ({ x: cx + p.x, z: p.z })); rot = -Math.PI / 2 }
        else { const cx = -.54 + gi * .36; spots = QUAD.slice(0, Math.min(3, n)).map(p => ({ x: cx, z: p.z })); rot = -Math.PI / 2 }
        spots.forEach(p => { const w = warrior(f); w.userData.info = { k: (ART(f).warrior || {}).kind || "warrior", f, c: i, n }; w.position.set(P.x + p.x, .11, P.z + p.z); w.rotation.y = rot; pieces.add(w) });
      });
      /* tokens (crates, spores...): drawn by their faction */
      for (const [f, tk] of Object.entries(c.tk)) if (ART(f).tokens) ART(f).tokens(i, tk, P, A, (m, info) => { m.userData.info = Object.assign({ f, c: i }, info); pieces.add(m) });
      /* the label */
      const ch = chips[i], tg = targets && targets.has(i);
      const html = `<b class="su" style="background:${SUIT[P.s].css}" title="${SUIT[P.s].n}">${SUIT[P.s].n[0]}${i + 1}</b>${facs.map(f => war(c, f) ? `<i class="w${CHIP[ART(f).chip] || ""}" style="--k:${FCSS(f)}" title="${(ART(f).warrior || {}).plural || FN(f)}">${war(c, f)}</i>` : "").join("")}${Object.entries(c.tk).map(([f, tk]) => ART(f).tokenChip ? ART(f).tokenChip(tk) : "").join("")}${facs.map(f => ART(f).labelChip ? ART(f).labelChip(i, v) : "").join("")}${v.lit[i] ? `<i class="lt" title="Lit"><i class="fa-solid fa-sun" aria-hidden="true"></i></i>` : ""}`;
      if (ch._h !== html) { ch.innerHTML = html; ch._h = html }
      ch.classList.toggle("on", !!tg); ch.tabIndex = 0;
      ch.setAttribute("aria-label", `${SUIT[P.s].n} clearing ${i + 1}: ${facs.map(f => `${war(c, f)} ${(ART(f).warrior || {}).plural || FN(f)}`).join(", ")}${Object.entries(c.tk).map(([f, tk]) => ART(f).tokenAria ? ART(f).tokenAria(tk) : "").join("")}${v.lit[i] ? ", lit" : ""}${tg ? ". Click to choose." : ". Click for an overview."}`);
      ch.title = `${SUIT[P.s].n} clearing · ${P.slots} building slot${P.slots > 1 ? "s" : ""}${v.rule[i] ? ` · ruled by the ${FN(v.rule[i])}` : ""}`;
    });
  }
  const css = h => "#" + new T.Color(h).getHexString();

  /* ---------- dice in a small tray ---------- */
  const tray = new T.Group(); tray.position.set(TB.x - 1.64, TB.y + .01, TB.z + .55); tray.visible = false; scene.add(tray);
  tray.add(new T.Mesh(new T.BoxGeometry(.2, .015, .26), M(0x3b2414)));
  for (const [w, d, x, z] of [[.2, .02, 0, -.13], [.2, .02, 0, .13], [.02, .26, -.1, 0], [.02, .26, .1, 0]]) { const e = new T.Mesh(new T.BoxGeometry(w, .04, d), M(0x5a371c)); e.position.set(x, .02, z); tray.add(e) }
  const faceTex = n => { const c = document.createElement("canvas"); c.width = c.height = 16; const x = c.getContext("2d"); x.fillStyle = "#f6ecd0"; x.fillRect(0, 0, 16, 16); x.fillStyle = "#1d140c"; x.font = "bold 12px Arial"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText(n, 8, 9); const t = new T.CanvasTexture(c); t.magFilter = t.minFilter = T.NearestFilter; return t };
  /* four-sided battle dice: 0, 1, 2, 3 (shown on cubes with the value on top) */
  const dice = [0, 1].map(i => { const d = new T.Mesh(new T.BoxGeometry(.05, .05, .05), [0, 1, 2, 3, 0, 1].map(n => X.mat({ map: faceTex(n) }))); d.position.set(TB.x - 1.64, TB.y + .05, TB.z + .5 + i * .1); d.visible = false; scene.add(d); return d });
  let rollT = 0, rollV = [0, 0];
  BAR.ctx.frame(dt => {
    if (rollT <= 0) return; rollT -= dt;
    dice.forEach((d, i) => {
      if (rollT > 0) { d.rotation.x += dt * 13; d.rotation.z += dt * (10 + i * 3); d.position.y = TB.y + .05 + Math.abs(Math.sin(rollT * 9)) * .1 * rollT }
      else { d.rotation.set(0, i * .6, 0); d.position.y = TB.y + .05; const up = rollV[i]; d.material.forEach((m, k) => { if (k === 2) m.map = faceTex(up), m.map.needsUpdate = true }) }
    });
  });

  /* ---------- hover (or tap) a piece: it gets an outline and a short explanation ---------- */
  let lastV = null, hov = null, ols = [], pinned = false;
  const OLM = new T.MeshBasicMaterial({ color: 0xfff2b0, side: T.BackSide });
  const tip = document.createElement("div"); tip.className = "nmtip nmi"; tip.hidden = true; tip.setAttribute("role", "tooltip"); layer.append(tip);
  function olClear() { for (const o of ols) o.parent && o.parent.remove(o); ols = [] }
  function outline(g) {
    olClear(); const ms = [];
    g.traverse(o => { if (o.isMesh) ms.push(o) });
    for (const m of ms) { const o = new T.Mesh(m.geometry, OLM); o.position.copy(m.position); o.rotation.copy(m.rotation); o.scale.copy(m.scale).multiplyScalar(1.22); o.userData.ol = 1; m.parent.add(o); ols.push(o) }
  }
  /* names of a faction's pieces, for titles */
  function pieceName(f, k) {
    const a = ART(f);
    if (a.warrior && a.warrior.kind === k) return a.warrior.name;
    const b = R.F[f] && R.F[f].rules.buildings && R.F[f].rules.buildings[k]; if (b) return b.n;
    return (a.tokenNames && a.tokenNames[k]) || k;
  }
  function infoHTML(d, vv) {
    const v = vv || lastV, P = R.CL[d.c], where = `${SUIT[P.s].n} clearing ${d.c + 1}`, me = v && v.fac, f = d.f;
    const fn = ART(f).info && ART(f).info[d.k]; if (!fn) return "";
    const txt = fn(Object.assign({ suit: SUIT[P.s].n }, d), v), tag = me ? (f === me ? "yours" : "theirs") : FN(f);
    return `<b>${pieceName(f, d.k)}</b> <small style="color:${FCSS(f)}">${FN(f)}${me ? ` · ${tag}` : ""}</small><small>${where}</small><span>${txt}</span>`;
  }
  function pickPiece(e) {
    const r = canvas.getBoundingClientRect(), { ray, ndc } = BAR.ctx;
    ndc.set((e.clientX - r.left) / r.width * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, cam);
    for (const h of ray.intersectObjects(pieces.children, true)) {
      if (h.object.userData.ol) continue;
      let o = h.object; while (o && o !== pieces && !o.userData.info) o = o.parent;
      if (o && o.userData.info) return o;
    }
    return null;
  }
  /* ---------- clearing overview: click a clearing (its ground or its label) ---------- */
  let ovr = null;   /* the clearing whose overview is open */
  const sb = i => `<i class="su" style="background:${SUIT[R.CL[i].s].css}">${SUIT[R.CL[i].s].n[0]}${i + 1}</i>`;
  const plural = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;
  function overviewHTML(i, vv) {
    const v = vv || lastV; if (!v) return "";
    const P = R.CL[i], c = v.cl[i], me = v.fac, facs = v.facs;
    const bdef = b => (R.F[b.f] && R.F[b.f].rules.buildings[b.t]) || {};
    const cnt = facs.map(f => [f, war(c, f) + c.b.filter(b => b.f === f).length]).filter(x => x[1]).sort((a, b) => b[1] - a[1]), top = cnt.length ? cnt[0][1] : 0;
    const lightBy = [i, ...R.ADJ[i]].map(j => { const b = v.cl[j].b.find(b => bdef(b).light); return b ? (j === i ? `the ${bdef(b).n.toLowerCase()} here` : `a ${bdef(b).n.toLowerCase()} in ${sb(j)}`) : null }).filter(Boolean);
    const notes = k => facs.map(f => ART(f).litNote && ART(f).litNote[k]).filter(Boolean);
    const join = a => a.length > 1 ? a.slice(0, -1).join(", ") + " and " + a[a.length - 1] : a[0] || "";
    const bl = c.b.map(b => `${bdef(b).n || b.t}${facs.length > 2 ? ` (${R.F[b.f].short})` : ""}`).join(", ");
    const rows = facs.map(f => [`<i class="w${CHIP[ART(f).chip] || ""}" style="--k:${FCSS(f)}">${war(c, f)}</i>`, war(c, f) ? `${war(c, f)} ${war(c, f) === 1 ? (ART(f).warrior || {}).name || "warrior" : (ART(f).warrior || {}).plural || "warriors"}${f === me ? " (yours)" : ""}.` : `No ${(ART(f).warrior || {}).plural || "warriors"}.`]);
    rows.push([`<i class="ic"><i class="fa-solid fa-flag" aria-hidden="true"></i></i>`, v.rule[i] ? `Ruled by the <b style="color:${FCSS(v.rule[i])}">${FN(v.rule[i])}</b>${v.rule[i] === me ? " (you)" : ""}: ${cnt.map(([f, n]) => `${n} ${f === v.rule[i] ? "pieces" : "for the " + FN(f)}`).join(", ")}. Warriors and buildings count; tokens don't.` : top ? `Nobody rules it: a tie at ${top} pieces.` : "Nobody rules it: no warriors or buildings."]);
    rows.push(v.lit[i] ? [`<i class="lt"><i class="fa-solid fa-sun" aria-hidden="true"></i></i>`, `Lit by ${join(lightBy)}.${notes("lit").length ? " " + cap(join(notes("lit"))) + "." : ""}`]
      : [`<i class="ic dk"><i class="fa-solid fa-moon" aria-hidden="true"></i></i>`, `Dark.${notes("dark").length ? " " + cap(join(notes("dark"))) + "." : ""}`]);
    rows.push([`<i class="ic"><i class="fa-solid fa-house" aria-hidden="true"></i></i>`, `${c.b.length} of ${P.slots} building slot${P.slots > 1 ? "s" : ""} used${bl ? `: ${bl}` : ""}.`]);
    for (const f of facs) if (ART(f).overview) rows.push(...ART(f).overview(i, c, v));
    rows.push([`<i class="ic"><i class="fa-solid fa-route" aria-hidden="true"></i></i>`, `Alleys lead to ${R.ADJ[i].map(sb).join(" ")}`]);
    return `<button class="x" type="button" data-close aria-label="Close">×</button><b>${sb(i)} ${SUIT[P.s].n} clearing ${i + 1}</b><small>${SUIT[P.s].n} suit: cards, crafting and suit costs here use ${SUIT[P.s].n} (or Neon).</small><ul class="ov">${rows.map(([a, b]) => `<li>${a}<span>${b}</span></li>`).join("")}</ul>`;
  }
  const cap = t => t ? t[0].toUpperCase() + t.slice(1) : t;

  /* one card: a piece's explanation, or a clearing's overview. Phones put it in a box under the board. */
  function card(h, at, sticky) {
    const dock = document.getElementById("nmInfo");
    tip.classList.toggle("pin", !!sticky);
    if (!h) { tip.hidden = true; if (dock) dock.hidden = true; return }
    if (dock && layer.clientWidth < 560) { if (dock._h !== h) { dock.innerHTML = h; dock._h = h } dock.hidden = false; tip.hidden = true; return }
    if (dock) dock.hidden = true;
    if (tip._h !== h) { tip.innerHTML = h; tip._h = h }
    tip.hidden = false;
    const r = layer.getBoundingClientRect(), w = tip.offsetWidth, ht = tip.offsetHeight;
    tip.style.left = Math.max(4, Math.min(r.width - w - 4, at.x + 14)) + "px";
    tip.style.top = Math.max(4, at.y + 16 + ht > r.height ? at.y - ht - 12 : at.y + 16) + "px";
  }
  const atEvent = e => { const r = layer.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top } };
  function setHover(g, e) {
    if (g !== hov) { hov = g; if (g) outline(g); else olClear() }
    if (ovr != null) return;   /* an open overview stays until it's closed */
    card(g ? infoHTML(g.userData.info) : "", e && atEvent(e), pinned);
    canvas.style.cursor = g ? "help" : "";
  }
  function openOverview(i, at) { ovr = i; hov = null; olClear(); pinned = true; card(overviewHTML(i), at, true) }
  function closeOverview() { if (ovr == null) return; ovr = null; pinned = false; card("") }
  document.addEventListener("click", e => { if (e.target.closest("[data-close]") && (tip.contains(e.target) || (document.getElementById("nmInfo") || tip).contains(e.target))) closeOverview() });
  document.addEventListener("keydown", e => { if (e.key === "Escape") closeOverview() });
  function pickClearing(e) {
    for (const h of BAR.ctx.ray.intersectObjects(statics.children, true)) { let o = h.object; while (o && o !== statics && o.userData.clr == null) o = o.parent; if (o && o.userData.clr != null) return o.userData.clr }
    return null;
  }
  const live = () => root.visible && BAR.ctx.view() === "board";
  canvas.addEventListener("pointermove", e => { if (!live() || e.pointerType === "touch" || e.buttons) return; if (ovr == null) pinned = false; setHover(pickPiece(e), e) });
  canvas.addEventListener("pointerleave", () => { if (!pinned) setHover(null) });
  /* click or tap: a piece explains itself; the ground of a clearing opens its overview; anywhere else closes */
  BAR.ctx.click(e => {
    if (!live()) return;
    const g = pickPiece(e);
    if (g) { closeOverview(); pinned = true; hov = null; setHover(g, e); return }
    const i = pickClearing(e);
    if (i != null) { openOverview(i, atEvent(e)); return }
    closeOverview(); pinned = false; setHover(null);
  });
  /* in the lobby: each faction's figure stands on the table in front of whoever plays it */
  const miniG = new T.Group(); miniG.visible = false; scene.add(miniG);
  let miniKey = "";
  /* order: the faction each seat plays (null: not picked yet); tr: trim colour per faction */
  function minis(on, order, tr) {
    const key = on ? JSON.stringify([order, tr]) : "";
    miniG.visible = !!on; if (!on || key === miniKey) return; miniKey = key;
    miniG.clear();
    const make = (f, seat) => {
      const sp = BAR.ctx.seatPos(seat, order.length), dx = sp.x - TB.x, dz = sp.z - TB.z;
      const end = Math.abs(dx) / (TB.w / 2) > Math.abs(dz) / (TB.d / 2);
      const x = end ? Math.sign(dx) * (TB.w / 2 - .42) : dx, z = end ? 0 : Math.sign(dz) * (TB.d / 2 - .4);
      const g = new T.Group(); g.position.set(TB.x + x, TB.y + .03, TB.z + z); miniG.add(g);
      const base = new T.Mesh(new T.CylinderGeometry(.2, .22, .04, 12), M(0x2a180c)); base.position.y = .02; g.add(base);
      const ring = new T.Mesh(new T.TorusGeometry(.21, .018, 4, 16), own(f ? FCOL(f) : 0x5a5048, .5)); ring.rotation.x = Math.PI / 2; ring.position.y = .04; g.add(ring);
      const fig = new T.Group(); fig.position.y = .04; g.add(fig);
      if (!f) return;   /* an empty base: this seat hasn't picked a faction yet */
      const saved = trim; trim = Object.assign({}, trim, { [f]: tr[f] });
      const m = warrior(f); m.scale.multiplyScalar(.6); m.rotation.y = -Math.PI / 2 + (x < 0 ? .5 : x > 0 ? -.5 : 0); fig.add(m);
      if (ART(f).miniExtra) fig.add(ART(f).miniExtra(tr[f], A));
      trim = saved;
      if (ART(f).miniLight) { const l = new T.PointLight(ART(f).miniLight, .5, .9); l.position.set(0, .35, .1); g.add(l) }
    };
    order.forEach((f, seat) => make(f, seat));
  }
  BAR.ctx.frame((dt, now) => { if (miniG.visible) miniG.children.forEach((g, i) => { g.children[2].position.y = .04 + Math.abs(Math.sin(now / 400 + i * 1.7)) * .02 }) });

  window.NMBoard = {
    show(v, cols) {
      if (!statics.children.length) buildStatic();
      if (cols) trim = cols;
      minis(false);
      BAR.ctx.boardCam({ dist: 2.55, min: 1.05, max: 3.7 });
      root.visible = true; tray.visible = true; layer.hidden = false; dice.forEach(d => { d.visible = true });
    },
    hide() { ovr = null; pinned = false; setHover(null); if (root.visible) BAR.ctx.boardCam(null); root.visible = false; tray.visible = false; layer.hidden = true; dice.forEach(d => { d.visible = false }) },
    minis, css: FCSS,
    /* the same explanations the board shows, for any view (the TV guide uses them) */
    info: (d, v) => infoHTML(d, v), overview: (i, v) => overviewHTML(i, v), pieceName,
    update, onPick(f) { onPick = f },
    roll(a, b) { rollV = [a, b]; rollT = matchMedia("(prefers-reduced-motion: reduce)").matches ? .01 : .7 }
  };
})();
