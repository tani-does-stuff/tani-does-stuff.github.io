/* Night Market's board on the bar table, PSX style: a cobbled market at night, alleys between plazas,
   Guild stalls, workshops and lantern posts that light the streets, cats, hideouts and crates.
   Every clearing also gets a sharp label (suit, who's there, light, contraband) that doubles as a button. */
(function () {
  "use strict";
  const noop = () => {};
  if (!window.BAR || !BAR.ctx) { window.NMBoard = { show: noop, hide: noop, update: noop, onPick: noop, roll: noop, minis: noop }; return }
  const { scene, T, X, M, TB, canvas, cam } = BAR.ctx;
  const R = NMRules;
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
  /* each faction has its own look; the player's seat colour is the trim (sash, collar, pennant) */
  const FCOL = { guild: 0xe2a33a, cats: 0x7a5cc8, myco: 0x3fd6a6 }, FCSS = { guild: "#e2a33a", cats: "#9a7ce8", myco: "#4fe0b0" };
  let trim = { guild: 0xd8452f, cats: 0x2a8fd8, myco: 0x2fa84f };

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

  /* ---------- models ---------- */
  /* a lantern porter: gold coat, straw hat, a sash in the player's colour, a lit lantern on a pole */
  function porter(tr) {
    const g = new T.Group(), m = own(FCOL.guild, .3);
    g.add(place(new T.Mesh(new T.CylinderGeometry(.075, .105, .24, 6), m), [0, .13, 0]));
    g.add(place(new T.Mesh(new T.BoxGeometry(.2, .045, .2), own(tr, .35)), [0, .2, 0], [0, 0, .35]));
    g.add(place(new T.Mesh(new T.BoxGeometry(.1, .1, .1), M(0xe8b48c)), [0, .3, 0]));
    g.add(place(new T.Mesh(new T.BoxGeometry(.012, .02, .06), glow(0x1d140c)), [.051, .31, 0]));
    g.add(place(new T.Mesh(new T.ConeGeometry(.095, .06, 8), M(0x6a4526)), [0, .38, 0]));
    g.add(place(new T.Mesh(new T.BoxGeometry(.016, .34, .016), M(0x5a371c)), [.1, .22, .04]));
    g.add(place(new T.Mesh(new T.BoxGeometry(.06, .07, .06), glow(0xffcf6a)), [.1, .4, .04]));
    g.scale.setScalar(1.55); return g;
  }
  /* an alley cat: dusk-purple fur, glowing eyes, a collar in the player's colour, tail up */
  function cat(tr) {
    const g = new T.Group(), m = own(FCOL.cats, .35);
    g.add(place(new T.Mesh(new T.BoxGeometry(.2, .1, .1), m), [0, .08, 0]));
    for (const x of [-.07, .07]) for (const z of [-.035, .035]) g.add(place(new T.Mesh(new T.BoxGeometry(.03, .05, .03), m), [x, .025, z]));
    g.add(place(new T.Mesh(new T.BoxGeometry(.1, .1, .1), m), [.12, .17, 0]));
    g.add(place(new T.Mesh(new T.BoxGeometry(.035, .11, .11), own(tr, .35)), [.075, .13, 0]));
    for (const z of [-1, 1]) g.add(place(new T.Mesh(new T.ConeGeometry(.028, .06, 4), m), [.12, .25, z * .033]));
    for (const z of [-1, 1]) g.add(place(new T.Mesh(new T.BoxGeometry(.012, .022, .022), glow(0xc8ff6a)), [.172, .185, z * .025]));
    g.add(place(new T.Mesh(new T.BoxGeometry(.028, .18, .028), m), [-.12, .17, 0], [0, 0, .35]));
    g.scale.setScalar(1.6); return g;
  }
  /* a thrall: a taken-over warrior, pale and hunched, with a glowing mushroom growing from its head */
  function thrall(tr) {
    const g = new T.Group(), body = M(0x7d8f86), cap = own(FCOL.myco, .7);
    g.add(place(new T.Mesh(new T.CylinderGeometry(.07, .1, .22, 6), body), [0, .12, 0], [0, 0, .12]));
    g.add(place(new T.Mesh(new T.BoxGeometry(.19, .04, .19), own(tr, .35)), [0, .17, 0], [0, 0, -.3]));
    g.add(place(new T.Mesh(new T.BoxGeometry(.1, .1, .1), M(0xa9b8a0)), [.03, .27, 0]));
    for (const z of [-1, 1]) g.add(place(new T.Mesh(new T.BoxGeometry(.012, .02, .02), glow(0x9affd8)), [.082, .28, z * .025]));
    g.add(place(new T.Mesh(new T.CylinderGeometry(.018, .025, .07, 5), M(0xe8e0c8)), [.02, .35, 0]));
    g.add(place(new T.Mesh(new T.ConeGeometry(.09, .06, 7), cap), [.02, .41, 0]));
    for (const s of [-1, 1]) g.add(place(new T.Mesh(new T.BoxGeometry(.035, .14, .035), body), [.05, .1, s * .08], [0, 0, .6]));
    g.scale.setScalar(1.55); return g;
  }
  const SPOREM = new T.MeshBasicMaterial({ color: 0x8affd6 });
  function spore() { const m = new T.Mesh(new T.OctahedronGeometry(.07, 0), SPOREM); m.userData.bob = Math.random() * 6; return m }
  function building(t, col, tr) {
    const g = new T.Group(), m = own(col, .3), wood = M(0x5a371c);
    /* a little pennant in the player's colour on every building */
    if (t !== "post") { g.add(place(new T.Mesh(new T.BoxGeometry(.015, .3, .015), M(0x2a180c)), [-.2, .3, -.12])); g.add(place(new T.Mesh(new T.BoxGeometry(.12, .07, .012), own(tr, .4)), [-.14, .41, -.12])) }
    g.scale.setScalar(1.2);
    if (t === "hall") {
      g.add(place(new T.Mesh(new T.BoxGeometry(.5, .32, .44), m), [0, .16, 0]));
      g.add(place(new T.Mesh(new T.ConeGeometry(.42, .2, 4), M(0x7a1e1e)), [0, .42, 0], [0, Math.PI / 4, 0]));
      g.add(place(new T.Mesh(new T.ConeGeometry(.24, .16, 4), M(0x7a1e1e)), [0, .58, 0], [0, Math.PI / 4, 0]));
      for (const s of [-1, 1]) g.add(place(new T.Mesh(new T.BoxGeometry(.07, .09, .07), glow(0xffb84a)), [s * .2, .3, .25]));
    } else if (t === "stall") {
      g.add(place(new T.Mesh(new T.BoxGeometry(.36, .14, .22), wood), [0, .07, 0]));
      for (const sx of [-.16, .16]) g.add(place(new T.Mesh(new T.BoxGeometry(.03, .3, .03), wood), [sx, .22, .1]));
      for (let k = 0; k < 4; k++) g.add(place(new T.Mesh(new T.BoxGeometry(.1, .025, .3), k % 2 ? M(0xf6ecd0) : m), [-.15 + k * .1, .38, .02], [.35, 0, 0]));
      g.add(place(new T.Mesh(new T.BoxGeometry(.07, .05, .07), glow(0xffcf6a)), [.12, .17, .05]));
    } else if (t === "workshop") {
      g.add(place(new T.Mesh(new T.BoxGeometry(.34, .26, .3), m), [0, .13, 0]));
      g.add(place(new T.Mesh(new T.BoxGeometry(.38, .04, .34), M(0x3b2414)), [0, .28, 0]));
      g.add(place(new T.Mesh(new T.BoxGeometry(.07, .18, .07), M(0x6b6b6b)), [.1, .38, -.06]));
      g.add(place(new T.Mesh(new T.BoxGeometry(.08, .1, .02), glow(0xff8a3a)), [-.06, .1, .16]));
    } else if (t === "post") {
      g.add(place(new T.Mesh(new T.BoxGeometry(.04, .6, .04), M(0x2a2630)), [0, .3, 0]));
      g.add(place(new T.Mesh(new T.BoxGeometry(.18, .03, .03), M(0x2a2630)), [.07, .58, 0]));
      g.add(place(new T.Mesh(new T.BoxGeometry(.1, .13, .1), glow(0xffd27a)), [.14, .5, 0]));
      g.add(place(new T.Mesh(new T.BoxGeometry(.13, .02, .13), m), [.14, .58, 0]));
    } else if (t === "mushroom") {
      /* a fruiting body: a pale stem, a glowing cap with spots, and two small ones beside it */
      g.add(place(new T.Mesh(new T.CylinderGeometry(.06, .09, .3, 7), M(0xe8e0c8)), [0, .15, 0]));
      g.add(place(new T.Mesh(new T.SphereGeometry(.22, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2), own(col, .65)), [0, .29, 0]));
      g.add(place(new T.Mesh(new T.CylinderGeometry(.22, .2, .03, 8), M(0x2a6a58)), [0, .29, 0]));
      for (const [x, z] of [[.1, .08], [-.08, .1], [.02, -.13], [-.12, -.05]]) g.add(place(new T.Mesh(new T.BoxGeometry(.04, .02, .04), glow(0xd8fff0)), [x, .4, z]));
      for (const [x, z, k] of [[.18, .1, .5], [-.16, .12, .4]]) { g.add(place(new T.Mesh(new T.CylinderGeometry(.02, .03, .12 * k * 2, 5), M(0xe8e0c8)), [x, .06 * k * 2, z])); g.add(place(new T.Mesh(new T.ConeGeometry(.08 * k * 1.6, .06, 6), own(col, .6)), [x, .13 * k * 2 + .02, z])) }
    } else if (t === "hideout") {
      g.add(place(new T.Mesh(new T.ConeGeometry(.26, .32, 4), own(col, .3)), [0, .16, 0], [0, Math.PI / 4, 0]));
      g.add(place(new T.Mesh(new T.BoxGeometry(.14, .14, .14), M(0x7a5530)), [.2, .07, .1]));
      g.add(place(new T.Mesh(new T.BoxGeometry(.1, .1, .1), M(0x6a4528)), [.2, .19, .1]));
      g.add(place(new T.Mesh(new T.BoxGeometry(.06, .08, .02), glow(0x7aff9a)), [0, .08, .17]));
    }
    return g;
  }
  function crate(c) {
    const g = new T.Group();
    g.add(place(new T.Mesh(new T.BoxGeometry(.2, .16, .16), M(0x8a5a2b)), [0, .08, 0]));
    g.add(place(new T.Mesh(new T.BoxGeometry(.21, .03, .17), M(0x3b2414)), [0, .1, 0]));
    g.add(place(new T.Mesh(new T.BoxGeometry(.22, .02, .02), M(0x2a180c)), [0, .16, 0]));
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
  const LITC = new T.MeshBasicMaterial({ color: 0xffc85a, transparent: true, opacity: .22, depthWrite: false });
  /* warriors stand in tidy rows at the front of each plaza: Guild on the left, Cats on the right */
  const SOLO = [], DUO = [];
  for (let r = 0; r < 2; r++) for (let k = 0; k < 3; k++) SOLO.push({ x: -.3 + k * .3, z: .24 + r * .3 });
  for (let r = 0; r < 3; r++) for (let k = 0; k < 2; k++) DUO.push({ x: .17 + k * .28, z: .1 + r * .25 });
  const TRIO = []; for (let r = 0; r < 2; r++) for (let k = 0; k < 2; k++) TRIO.push({ x: -.11 + k * .22, z: .16 + r * .26 });
  const war = (c, f) => f === "guild" ? c.g : f === "cats" ? c.c : (c.m || 0);
  function update(v, targets, me) {
    lastV = v; hov = null; olClear();
    if (ovr != null) { const h = overviewHTML(ovr), dock = document.getElementById("nmInfo"); if (!tip.hidden && tip._h !== h) { tip.innerHTML = h; tip._h = h } if (dock && !dock.hidden && dock._h !== h) { dock.innerHTML = h; dock._h = h } }
    pieces.clear();
    const facs = v.facs || ["guild", "cats"];
    v.cl.forEach((c, i) => {
      const P = R.CL[i];
      /* light: a warm pool on lit plazas */
      if (v.lit[i]) { const pool = new T.Mesh(new T.CircleGeometry(1.05, 18), LITC); pool.rotation.x = -Math.PI / 2; pool.position.set(P.x, .115, P.z); pieces.add(pool) }
      /* buildings on the slots */
      const sp = slotPos(i);
      c.b.forEach((b, k) => { const o = R.OWN[b.t] || "guild", m = building(b.t, FCOL[o], trim[o]); m.userData.info = { k: b.t, c: i }; const p = sp[k] || sp[0]; m.position.set(p.x, .11, p.z); m.rotation.y = rnd() * .4 - .2; pieces.add(m); if (b.t === "post") m.userData.flicker = m.children[2] });
      /* warriors: one figure per piece in tidy groups (the label has the exact count) */
      const here = facs.filter(f => war(c, f) > 0), MAKE = { guild: porter, cats: cat, myco: thrall }, KIND = { guild: "porter", cats: "cat", myco: "thrall" };
      here.forEach((f, gi) => {
        const n = war(c, f);
        let spots, rot;
        if (here.length === 1) { const L = n === 1 ? [1] : n === 2 ? [0, 2] : n === 3 ? [0, 1, 2] : [0, 1, 2, 3, 4, 5]; spots = L.slice(0, Math.min(6, n)).map(k => SOLO[k]); rot = -Math.PI / 2 + (f === "cats" ? -.25 : .25) }
        else if (here.length === 2) { const sd = gi ? 1 : -1; spots = DUO.slice(0, Math.min(6, n)).map(p => ({ x: sd * p.x, z: p.z })); rot = gi ? Math.PI + .25 : -.25 }
        else { const cx = (gi - 1) * .5; spots = TRIO.slice(0, Math.min(4, n)).map(p => ({ x: cx + p.x, z: p.z })); rot = -Math.PI / 2 }
        spots.forEach(p => { const w = MAKE[f](trim[f]); w.userData.info = { k: KIND[f], c: i, n }; w.position.set(P.x + p.x, .11, P.z + p.z); w.rotation.y = rot; pieces.add(w) });
      });
      /* spores: glowing specks hovering over the back of the plaza */
      for (let k = 0; k < (c.sp || 0); k++) { const m = spore(), a = Math.PI * (1.15 + k * .35); m.position.set(P.x + Math.cos(a) * .62, .36, P.z + Math.sin(a) * .5); m.userData.info = { k: "spore", c: i, n: c.sp }; pieces.add(m) }
      if (c.cb) { const cr = crate(c.cb); cr.userData.info = { k: "crate", c: i, real: c.cb.real }; cr.scale.setScalar(1.3); cr.position.set(P.x, .11, P.z - .04); cr.rotation.y = .3; pieces.add(cr) }
      /* the label */
      const ch = chips[i], tg = targets && targets.has(i);
      const crateTxt = c.cb ? (c.cb.real === true ? `<i class="cb real" title="Real contraband"><i class="fa-solid fa-box" aria-hidden="true"></i> real</i>` : c.cb.real === false ? `<i class="cb decoy" title="Decoy"><i class="fa-solid fa-box" aria-hidden="true"></i> decoy</i>` : `<i class="cb" title="Contraband (real or decoy?)"><i class="fa-solid fa-box" aria-hidden="true"></i> ?</i>`) : "";
      const html = `<b class="su" style="background:${SUIT[P.s].css}" title="${SUIT[P.s].n}">${SUIT[P.s].n[0]}${i + 1}</b>${c.g ? `<i class="w" style="--k:${FCSS.guild}" title="Porters">${c.g}</i>` : ""}${c.c ? `<i class="w cat" style="--k:${FCSS.cats}" title="Cats">${c.c}</i>` : ""}${c.m ? `<i class="w myc" style="--k:${FCSS.myco}" title="Thralls">${c.m}</i>` : ""}${c.sp ? `<i class="spo" title="Spores"><i class="fa-solid fa-virus" aria-hidden="true"></i>${c.sp}</i>` : ""}${crateTxt}${v.lit[i] ? `<i class="lt" title="Lit"><i class="fa-solid fa-sun" aria-hidden="true"></i></i>` : ""}`;
      if (ch._h !== html) { ch.innerHTML = html; ch._h = html }
      ch.classList.toggle("on", !!tg); ch.tabIndex = 0;
      ch.setAttribute("aria-label", `${SUIT[P.s].n} clearing ${i + 1}: ${c.g} porters, ${c.c} cats${c.m ? `, ${c.m} thralls` : ""}${c.sp ? `, ${c.sp} spores` : ""}${c.cb ? ", contraband" : ""}${v.lit[i] ? ", lit" : ""}${tg ? ". Click to choose." : ". Click for an overview."}`);
      ch.title = `${SUIT[P.s].n} clearing · ${P.slots} building slot${P.slots > 1 ? "s" : ""}${v.rule[i] ? ` · ruled by the ${FN[v.rule[i]]}` : ""}`;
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
  const FN = { guild: "Lantern Guild", cats: "Alley Cats", myco: "Mycelium" };
  function infoHTML(d) {
    const v = lastV, P = R.CL[d.c], where = `${SUIT[P.s].n} clearing ${d.c + 1}`, me = v && v.fac;
    const T2 = {
      porter: ["Lantern porter", "guild", `A Guild warrior (${d.n} here). Porters fight in battles and count toward ruling a clearing: whoever has more pieces (warriors + buildings) rules it. The Guild recruits more at the Hall and its lantern posts.`],
      cat: ["Alley cat", "cats", `A Cats warrior (${d.n} here). Cats fight in battles and count toward ruling a clearing. The Cats recruit more at their hideouts.`],
      hall: ["Guild Hall", "guild", "The Guild's home: it can't be destroyed. Market stalls linked to it through Guild-ruled clearings pay coins every turn. It lights its streets and recruits a porter."],
      stall: ["Market stall", "guild", "Pays the Guild 1 coin every turn while it's linked to the Hall. Building one scores points. If it's destroyed, the attacker scores 1."],
      workshop: ["Workshop", "guild", `Lets the Guild craft cards: it gives one ${SUIT[P.s].n} pip each turn. If it's destroyed, the attacker scores 1.`],
      post: ["Lantern post", "guild", "Lights this clearing and the ones next to it. The Guild can only raid crates in lit clearings, and the Cats can't smuggle or hide there. Recruits a porter."],
      hideout: ["Hideout", "cats", `Gives the Cats +1 action and an extra card each turn, and a ${SUIT[P.s].n} pip for crafting. Every hideout after the first scores 1 each turn. Recruit cats here. If it's destroyed, the Cats lose half their hand.`],
      thrall: ["Thrall", "myco", `A warrior the Mycelium took over (${d.n} here). Thralls fight and count toward ruling like any warrior. The Mycelium gets them by infecting enemy warriors at its mushrooms.`],
      mushroom: ["Mushroom", "myco", `The Mycelium's only building. It blooms from ${R.BLOOM} spores in a dark clearing and scores. Each one gives 1 extra spore of growth a turn and a ${SUIT[P.s].n} pip for crafting, and it can infect one enemy warrior here each turn. Wreck it and its spores die too.`],
      spore: ["Spores", "myco", `${d.n} of ${R.SPORECAP} here. Spores don't fight or count toward ruling. Dark clearings with spores and no enemy warriors are quiet: the Mycelium scores 1 for every ${R.QUIET} at the end of its turn. Guild and Cats can stamp spores out where they have warriors.`],
      crate: ["Contraband crate", "cats", d.real === true ? "Real contraband: it scored when it was smuggled in, and a hideout can open on it. The Guild sees only a mystery crate." : d.real === false ? "A decoy: worth nothing, but if the Guild raids it, they lose up to 2 porters. The Guild can't tell it from a real crate." : "Real goods or a decoy? Raid it with porters in a lit clearing: a real crate gives you 1 point, a decoy costs you up to 2 porters."]
    }[d.k];
    if (!T2) return "";
    const [n, f, txt] = T2, tag = me ? (f === me ? "yours" : "theirs") : FN[f];
    return `<b>${n}</b> <small style="color:${FCSS[f]}">${FN[f]}${me ? ` · ${tag}` : ""}</small><small>${where}</small><span>${txt}</span>`;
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
  function overviewHTML(i) {
    const v = lastV; if (!v) return "";
    const P = R.CL[i], c = v.cl[i], me = v.fac;
    const cnt = (v.facs || ["guild", "cats"]).map(f => [f, war(c, f) + c.b.filter(b => R.OWN[b.t] === f).length]).filter(x => x[1]).sort((a, b) => b[1] - a[1]), top = cnt.length ? cnt[0][1] : 0;
    const lightBy = [i, ...R.ADJ[i]].filter(j => v.cl[j].b.some(b => b.t === "post" || b.t === "hall")).map(j => {
      const what = v.cl[j].b.some(b => b.t === "hall") ? "the Guild Hall" : "a lantern post"; return j === i ? `${what} here` : `${what} in ${sb(j)}`;
    });
    const bl = c.b.map(b => BN[b.t]).join(", ");
    const rows = [
      [`<i class="w" style="--k:${FCSS.guild}">${c.g}</i>`, c.g ? `${plural(c.g, "Guild porter")}.` : "No Guild porters."],
      [`<i class="w cat" style="--k:${FCSS.cats}">${c.c}</i>`, c.c ? `${plural(c.c, "alley cat")}.` : "No alley cats."],
      ...((v.facs || []).includes("myco") ? [
        [`<i class="w myc" style="--k:${FCSS.myco}">${c.m}</i>`, c.m ? `${plural(c.m, "thrall")} of the Mycelium.` : "No thralls."],
        [`<i class="spo"><i class="fa-solid fa-virus" aria-hidden="true"></i>${c.sp}</i>`, c.sp ? `${c.sp} of ${R.SPORECAP} spores${c.sp >= R.BLOOM && !v.lit[i] && c.b.length < P.slots ? ": enough to bloom a mushroom" : ""}.${c.sp && !c.g && !c.c && !v.lit[i] ? " A quiet clearing: it scores for the Mycelium." : c.sp ? " Not quiet: " + (v.lit[i] ? "it's lit." : "enemy warriors are here.") : ""}` : "No spores."]
      ] : []),
      [`<i class="ic"><i class="fa-solid fa-flag" aria-hidden="true"></i></i>`, v.rule[i] ? `Ruled by the <b style="color:${FCSS[v.rule[i]]}">${FN[v.rule[i]]}</b>${v.rule[i] === me ? " (you)" : ""}: ${cnt.map(([f, n]) => `${n} ${f === v.rule[i] ? "pieces" : "for the " + FN[f]}`).join(", ")}. Warriors and buildings count, spores don't.` : top ? `Nobody rules it: a tie at ${top} pieces.` : "Nobody rules it: no warriors or buildings."],
      v.lit[i] ? [`<i class="lt"><i class="fa-solid fa-sun" aria-hidden="true"></i></i>`, `Lit by ${lightBy.join(" and ")}. The Guild can raid crates here; the Cats can't smuggle or open a hideout here${(v.facs || []).includes("myco") ? ", and no mushroom can bloom" : ""}.`]
        : [`<i class="ic dk"><i class="fa-solid fa-moon" aria-hidden="true"></i></i>`, `Dark. The Cats can smuggle crates and open hideouts here${(v.facs || []).includes("myco") ? ", mushrooms can bloom" : ""}; the Guild can't raid here until a lantern post lights it.`],
      [`<i class="ic"><i class="fa-solid fa-house" aria-hidden="true"></i></i>`, `${c.b.length} of ${P.slots} building slot${P.slots > 1 ? "s" : ""} used${bl ? `: ${bl}` : ""}.`]
    ];
    if (c.cb) rows.push([`<i class="cb${c.cb.real === true ? " real" : c.cb.real === false ? " decoy" : ""}"><i class="fa-solid fa-box" aria-hidden="true"></i></i>`, c.cb.real === true ? "A real contraband crate (only the Cats know)." : c.cb.real === false ? "A decoy crate (only the Cats know): a trap for raiders." : "A contraband crate: real goods or a decoy? Only the Cats know."]);
    rows.push([`<i class="ic"><i class="fa-solid fa-link" aria-hidden="true"></i></i>`, v.linked.includes(i) ? "Linked to the Guild Hall: the Guild can build here if it rules it, and stalls here pay coins." : "Not linked to the Guild Hall: the Guild can't build here, and stalls here don't pay."]);
    rows.push([`<i class="ic"><i class="fa-solid fa-route" aria-hidden="true"></i></i>`, `Alleys lead to ${R.ADJ[i].map(sb).join(" ")}`]);
    return `<button class="x" type="button" data-close aria-label="Close">×</button><b>${sb(i)} ${SUIT[P.s].n} clearing ${i + 1}</b><small>${SUIT[P.s].n} suit: cards, crafting and smuggling here use ${SUIT[P.s].n} (or Neon).</small><ul class="ov">${rows.map(([a, b]) => `<li>${a}<span>${b}</span></li>`).join("")}</ul>`;
  }
  const BN = { hall: "Guild Hall", stall: "market stall", workshop: "workshop", post: "lantern post", hideout: "hideout", mushroom: "mushroom" };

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
  /* in the lobby: a big porter and a big cat stand on the table in front of whoever plays them */
  const miniG = new T.Group(); miniG.visible = false; scene.add(miniG);
  let miniKey = "";
  /* order: the faction each seat plays; tr: trim colour per faction */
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
      const ring = new T.Mesh(new T.TorusGeometry(.21, .018, 4, 16), own(FCOL[f], .5)); ring.rotation.x = Math.PI / 2; ring.position.y = .04; g.add(ring);
      const m = (f === "guild" ? porter : f === "cats" ? cat : thrall)(tr[f]); m.scale.multiplyScalar(.6); m.position.y = .04; m.rotation.y = -Math.PI / 2 + (x < 0 ? .5 : x > 0 ? -.5 : 0); g.add(m);
      if (f === "myco") { const mu = building("mushroom", FCOL.myco, tr[f]); mu.scale.multiplyScalar(.35); mu.position.set(.12, .04, -.08); g.add(mu) }
      if (f !== "cats") { const l = new T.PointLight(f === "guild" ? 0xffc85a : 0x6fffd0, .5, .9); l.position.set(0, .35, .1); g.add(l) }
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
    minis, FCSS,
    update, onPick(f) { onPick = f },
    roll(a, b) { rollV = [a, b]; rollT = matchMedia("(prefers-reduced-motion: reduce)").matches ? .01 : .7 }
  };
})();
