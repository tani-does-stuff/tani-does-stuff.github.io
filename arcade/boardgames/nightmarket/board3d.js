/* Night Market's board on the bar table, PSX style: a cobbled market at night, alleys between plazas,
   Guild stalls, workshops and lantern posts that light the streets, cats, hideouts and crates.
   Every clearing also gets a sharp label (suit, who's there, light, contraband) that doubles as a button. */
(function () {
  "use strict";
  const noop = () => {};
  if (!window.BAR || !BAR.ctx) { window.NMBoard = { show: noop, hide: noop, update: noop, onPick: noop, roll: noop }; return }
  const { scene, T, X, M, TB, canvas, cam } = BAR.ctx;
  const R = NMRules;
  const S = .165;
  const root = new T.Group(); root.position.set(TB.x, TB.y + .08, TB.z); root.scale.setScalar(S); root.visible = false; scene.add(root);
  const statics = new T.Group(), pieces = new T.Group(); root.add(statics, pieces);
  const rnd = X.rng(31);
  const SUIT = { L: { n: "Lantern", c: 0xd8452f, css: "#d8452f" }, C: { n: "Coin", c: 0xd9a521, css: "#d9a521" }, M: { n: "Moon", c: 0x4f7fd0, css: "#4f7fd0" } };
  const own = (c, k) => M(c, { emissive: new T.Color(c).multiplyScalar(k == null ? .25 : k) });
  const glow = c => new T.MeshBasicMaterial({ color: c });
  const box = (w, h, d, m, x, y, z, p) => { const o = new T.Mesh(new T.BoxGeometry(w, h, d), m); o.position.set(x, y, z); (p || pieces).add(o); return o };
  /* set a mesh's position (and rotation) in one go */
  const place = (m, p, r) => { m.position.set(p[0], p[1], p[2]); if (r) m.rotation.set(r[0], r[1], r[2]); return m };
  let onPick = noop, colors = { guild: 0xf2c23a, cats: 0x2a8fd8 };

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
      const d = new T.Mesh(new T.CylinderGeometry(.82, .86, .12, 18), X.mat({ map: plaza })); d.position.y = .04; g.add(d);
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
  function porter(col) {
    const g = new T.Group(), m = own(col, .3);
    const body = new T.Mesh(new T.CylinderGeometry(.07, .1, .22, 6), m); body.position.y = .13; g.add(body);
    const head = new T.Mesh(new T.BoxGeometry(.1, .1, .1), M(0xe8b48c)); head.position.y = .29; g.add(head);
    const hat = new T.Mesh(new T.ConeGeometry(.12, .07, 8), M(0xd9b46a)); hat.position.y = .37; g.add(hat);
    const pole = new T.Mesh(new T.BoxGeometry(.015, .3, .015), M(0x5a371c)); pole.position.set(.09, .2, 0); g.add(pole);
    const lamp = new T.Mesh(new T.BoxGeometry(.05, .06, .05), glow(0xffcf6a)); lamp.position.set(.09, .36, 0); g.add(lamp);
    return g;
  }
  function cat(col) {
    const g = new T.Group(), m = own(col, .3);
    const body = new T.Mesh(new T.BoxGeometry(.2, .1, .1), m); body.position.y = .08; g.add(body);
    const head = new T.Mesh(new T.BoxGeometry(.09, .09, .09), m); head.position.set(.11, .17, 0); g.add(head);
    for (const s of [-1, 1]) { const ear = new T.Mesh(new T.ConeGeometry(.025, .05, 4), m); ear.position.set(.11, .24, s * .03); g.add(ear) }
    const eye = new T.Mesh(new T.BoxGeometry(.01, .015, .07), glow(0xc8ff6a)); eye.position.set(.156, .18, 0); g.add(eye);
    const tail = new T.Mesh(new T.BoxGeometry(.025, .16, .025), m); tail.position.set(-.11, .16, 0); tail.rotation.z = .4; g.add(tail);
    return g;
  }
  function building(t, col) {
    const g = new T.Group(), m = own(col, .3), wood = M(0x5a371c);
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
    b.addEventListener("click", () => { if (b.classList.contains("on")) onPick(i) });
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
    pieces.children.forEach(o => { if (o.userData.flicker) o.userData.flicker.material.color.setHex(Math.random() < .03 ? 0xb88a3a : 0xffd27a) });
  });

  /* ---------- the pieces (rebuilt on every update) ---------- */
  const LITC = new T.MeshBasicMaterial({ color: 0xffc85a, transparent: true, opacity: .22, depthWrite: false });
  function update(v, targets, me) {
    pieces.clear();
    const gc = colors.guild, cc = colors.cats;
    v.cl.forEach((c, i) => {
      const P = R.CL[i];
      /* light: a warm pool on lit plazas */
      if (v.lit[i]) { const pool = new T.Mesh(new T.CircleGeometry(1.05, 18), LITC); pool.rotation.x = -Math.PI / 2; pool.position.set(P.x, .115, P.z); pieces.add(pool) }
      /* buildings on the slots */
      const sp = slotPos(i);
      c.b.forEach((b, k) => { const m = building(b.t, b.t === "hideout" ? cc : gc); const p = sp[k] || sp[0]; m.position.set(p.x, .11, p.z); m.rotation.y = rnd() * .4 - .2; pieces.add(m); if (b.t === "post") m.userData.flicker = m.children[2] });
      /* warriors: up to 4 figures each, side by side */
      for (let k = 0; k < Math.min(4, c.g); k++) { const w = porter(gc); w.position.set(P.x - .5 + k * .16, .11, P.z + .4); w.rotation.y = -.3; pieces.add(w) }
      for (let k = 0; k < Math.min(4, c.c); k++) { const w = cat(cc); w.position.set(P.x + .12 + k * .15, .11, P.z + .42 - (k % 2) * .08); w.rotation.y = Math.PI * .85; pieces.add(w) }
      if (c.cb) { const cr = crate(c.cb); cr.position.set(P.x - .05, .11, P.z - .05); cr.rotation.y = .3; pieces.add(cr) }
      /* the label */
      const ch = chips[i], tg = targets && targets.has(i);
      const crateTxt = c.cb ? (c.cb.real === true ? `<i class="cb real" title="Real contraband">▣ real</i>` : c.cb.real === false ? `<i class="cb decoy" title="Decoy">▣ decoy</i>` : `<i class="cb" title="Contraband (real or decoy?)">▣ ?</i>`) : "";
      const html = `<b class="su" style="background:${SUIT[P.s].css}" title="${SUIT[P.s].n}">${SUIT[P.s].n[0]}${i + 1}</b>${c.g ? `<i class="w" style="--k:${css(gc)}">${c.g}</i>` : ""}${c.c ? `<i class="w cat" style="--k:${css(cc)}">${c.c}</i>` : ""}${crateTxt}${v.lit[i] ? `<i class="lt" title="Lit">☀</i>` : ""}`;
      if (ch._h !== html) { ch.innerHTML = html; ch._h = html }
      ch.classList.toggle("on", !!tg); ch.tabIndex = tg ? 0 : -1;
      ch.setAttribute("aria-label", `${SUIT[P.s].n} clearing ${i + 1}: ${c.g} porters, ${c.c} cats${c.cb ? ", contraband" : ""}${v.lit[i] ? ", lit" : ""}${tg ? ". Click to choose." : ""}`);
      ch.title = `${SUIT[P.s].n} clearing · ${P.slots} building slot${P.slots > 1 ? "s" : ""}${v.rule[i] ? ` · ruled by the ${v.rule[i] === "guild" ? "Guild" : "Cats"}` : ""}`;
    });
  }
  const css = h => "#" + new T.Color(h).getHexString();

  /* ---------- dice in a small tray ---------- */
  const tray = new T.Group(); tray.position.set(TB.x - .82, TB.y + .01, TB.z + .12); tray.visible = false; scene.add(tray);
  tray.add(new T.Mesh(new T.BoxGeometry(.2, .015, .26), M(0x3b2414)));
  for (const [w, d, x, z] of [[.2, .02, 0, -.13], [.2, .02, 0, .13], [.02, .26, -.1, 0], [.02, .26, .1, 0]]) { const e = new T.Mesh(new T.BoxGeometry(w, .04, d), M(0x5a371c)); e.position.set(x, .02, z); tray.add(e) }
  const faceTex = n => { const c = document.createElement("canvas"); c.width = c.height = 16; const x = c.getContext("2d"); x.fillStyle = "#f6ecd0"; x.fillRect(0, 0, 16, 16); x.fillStyle = "#1d140c"; x.font = "bold 12px Arial"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText(n, 8, 9); const t = new T.CanvasTexture(c); t.magFilter = t.minFilter = T.NearestFilter; return t };
  /* four-sided battle dice: 0, 1, 2, 3 (shown on cubes with the value on top) */
  const dice = [0, 1].map(i => { const d = new T.Mesh(new T.BoxGeometry(.05, .05, .05), [0, 1, 2, 3, 0, 1].map(n => X.mat({ map: faceTex(n) }))); d.position.set(TB.x - .82, TB.y + .05, TB.z + .07 + i * .1); d.visible = false; scene.add(d); return d });
  let rollT = 0, rollV = [0, 0];
  BAR.ctx.frame(dt => {
    if (rollT <= 0) return; rollT -= dt;
    dice.forEach((d, i) => {
      if (rollT > 0) { d.rotation.x += dt * 13; d.rotation.z += dt * (10 + i * 3); d.position.y = TB.y + .05 + Math.abs(Math.sin(rollT * 9)) * .1 * rollT }
      else { d.rotation.set(0, i * .6, 0); d.position.y = TB.y + .05; const up = rollV[i]; d.material.forEach((m, k) => { if (k === 2) m.map = faceTex(up), m.map.needsUpdate = true }) }
    });
  });

  window.NMBoard = {
    show(v, cols) {
      if (!statics.children.length) buildStatic();
      if (cols) colors = cols;
      root.visible = true; tray.visible = true; layer.hidden = false; dice.forEach(d => { d.visible = true });
    },
    hide() { root.visible = false; tray.visible = false; layer.hidden = true; dice.forEach(d => { d.visible = false }) },
    update, onPick(f) { onPick = f },
    roll(a, b) { rollV = [a, b]; rollT = matchMedia("(prefers-reduced-motion: reduce)").matches ? .01 : .7 }
  };
})();
