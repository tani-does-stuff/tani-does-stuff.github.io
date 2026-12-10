/* Coven Supper's table in the bar, PSX style: the Cauldron bubbling over a fire in the middle, the Dregs on its left
   and the Brewing bottles on its right, the Herb Rack laid out in front of it (click a brew to buy it; the ones you can
   afford glow), what the current witch has drunk this turn behind it, and at every seat a hand (face down), a Pocket
   and a name tag with renown. Everything lies flat on the felt, so no seat's cards are hidden. */
(function () {
  "use strict";
  const noop = () => {};
  if (!window.BAR || !BAR.ctx) { window.CovBoard = { show: noop, hide: noop, update: noop, onPick: noop }; return }
  const { scene, T, X, M, TB, cam } = BAR.ctx;
  const D = COV.D;
  const Y = TB.y + .0275;   /* the felt's top */
  const root = new T.Group(); root.visible = false; scene.add(root);
  const fixed = new T.Group(), live = new T.Group(); root.add(fixed, live);
  let onPick = noop, rack = [];
  const ELC = { ea: "#9fc46a", wa: "#5aa8d8", fi: "#e8743a", ai: "#b9a6e8", ch: "#e8c84a" };
  const ELN = { ea: "Earth", wa: "Water", fi: "Fire", ai: "Air", ch: "Charm" };
  const basic = c => new T.MeshBasicMaterial({ color: c });
  const mesh = (g, m, x, y, z, p) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); (p || live).add(o); return o };

  /* ---------- card faces (canvas textures, cached) ---------- */
  const texCache = {};
  function wrap(x, text, w) { const out = []; let line = ""; for (const word of String(text).split(" ")) { const t = line ? line + " " + word : word; if (x.measureText(t).width > w && line) { out.push(line); line = word } else line = t } if (line) out.push(line); return out }
  function faceTex(k, band, shop) {
    const key = k + "|" + band + "|" + (shop ? 1 : 0); if (texCache[key]) return texCache[key];
    const d = D[k];
    const t = X.tex([128, 176], (x, w, h) => {
      x.fillStyle = "#fff6dc"; x.fillRect(0, 0, w, h);
      x.fillStyle = band; x.fillRect(0, 0, w, 44);
      const n = parseInt(band.slice(1), 16), light = ((n >> 16 & 255) * .3 + (n >> 8 & 255) * .59 + (n & 255) * .11) > 120;
      x.fillStyle = light ? "#1d140c" : "#fff6dc"; x.font = "bold 15px Archivo, Arial, sans-serif"; x.textBaseline = "top";
      wrap(x, d.n, w - 14).slice(0, 2).forEach((l, i) => x.fillText(l, 7, 5 + i * 17));
      x.fillStyle = ELC[d.co] || "#c9bfa9"; x.fillRect(0, 44, w, 30);
      x.fillStyle = "#1d140c"; x.font = "bold 14px Archivo, Arial, sans-serif"; x.textAlign = "center"; x.fillText((d.hexcard ? "Hex" : ELN[d.co] || (d.plain ? "Plain" : "Jinx")).toUpperCase(), w / 2, 52); x.textAlign = "left";
      x.font = "12px Archivo, Arial, sans-serif"; wrap(x, d.ct, w - 14).slice(0, 4).forEach((l, i) => x.fillText(l, 7, 80 + i * 14));
      x.fillStyle = "#8a7a62"; x.font = "11px Archivo, Arial, sans-serif"; wrap(x, "Guest: " + d.gt, w - 14).slice(0, 2).forEach((l, i) => x.fillText(l, 7, 138 + i * 13));
      if (shop) { x.fillStyle = "#f2c23a"; x.beginPath(); x.arc(w - 20, h - 20, 15, 0, 7); x.fill(); x.strokeStyle = "#000"; x.lineWidth = 3; x.stroke(); x.fillStyle = "#1d140c"; x.font = "bold 17px Archivo, Arial, sans-serif"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText(d.cost, w - 20, h - 19) }
      if (d.gen || d.jinx) { x.fillStyle = d.gen ? "#d8321f" : "#1d140c"; x.font = "bold 18px Arial"; x.textBaseline = "middle"; x.fillText(d.gen ? "♥" : "☠", 8, h - 19) }
      x.strokeStyle = "#000"; x.lineWidth = 6; x.strokeRect(0, 0, w, h);
    });
    texCache[key] = t; return t;
  }
  const backTex = X.tex([64, 88], (x, w, h) => {
    x.fillStyle = "#5b3a8c"; x.fillRect(0, 0, w, h); x.strokeStyle = "#f2c23a"; x.lineWidth = 2; x.strokeRect(5, 5, w - 10, h - 10);
    x.fillStyle = "#f2c23a"; x.beginPath(); x.arc(w / 2, h / 2, 13, 0, 7); x.fill(); x.fillStyle = "#5b3a8c"; x.beginPath(); x.arc(w / 2 + 6, h / 2 - 4, 12, 0, 7); x.fill();
    x.strokeStyle = "#000"; x.lineWidth = 4; x.strokeRect(0, 0, w, h);
  });
  const CW = .24, CD = .33;
  const cardGeo = new T.PlaneGeometry(CW, CD);
  function cardMesh(tex, x, z, s, rot, y) {
    const m = mesh(cardGeo, X.basic({ map: tex }), x, y || Y + .02, z); m.rotation.set(-Math.PI / 2, 0, rot || 0); m.scale.setScalar(s || 1); return m;
  }

  /* ---------- labels (sprites) ---------- */
  function label(text, col, big) {
    const c = document.createElement("canvas"); c.width = 192; c.height = 40;
    const x = c.getContext("2d"); x.font = `bold ${big ? 22 : 18}px Archivo, Arial, sans-serif`; x.textAlign = "center"; x.textBaseline = "middle";
    const w = Math.min(188, x.measureText(text).width + 18);
    x.fillStyle = "rgba(10,7,16,.85)"; x.fillRect(96 - w / 2, 4, w, 32); x.fillStyle = col || "#f2c23a"; x.fillText(text, 96, 21);
    const t = new T.CanvasTexture(c); t.magFilter = t.minFilter = T.NearestFilter;
    const s = new T.Sprite(new T.SpriteMaterial({ map: t, depthTest: false })); s.scale.set(.66, .1375, 1); s.renderOrder = 5; return s;
  }

  /* ---------- the cauldron, the fire, the shelves (built once) ---------- */
  const CX = TB.x, CZ = TB.z + .05, RZ = CZ + .52, PZ = CZ - .42;   /* cauldron centre; the Herb Rack in front; this turn's brews behind */
  let liquid, bubbles = [], fireL, flames = [];
  function build() {
    const iron = M(0x26222c), ironE = M(0x3a3444);
    const pot = new T.Mesh(new T.SphereGeometry(.2, 12, 8, 0, Math.PI * 2, Math.PI * .32, Math.PI * .68), X.mat({ color: 0x26222c, side: T.DoubleSide }));
    pot.position.set(CX, Y + .26, CZ); fixed.add(pot);
    const rim = new T.Mesh(new T.TorusGeometry(.172, .022, 5, 14), ironE); rim.rotation.x = Math.PI / 2; rim.position.set(CX, Y + .35, CZ); fixed.add(rim);
    liquid = new T.Mesh(new T.CircleGeometry(.158, 14), basic(0x6ad27a)); liquid.rotation.x = -Math.PI / 2; liquid.position.set(CX, Y + .325, CZ); fixed.add(liquid);
    for (let i = 0; i < 3; i++) { const a = i * Math.PI * 2 / 3 + .3, l = new T.Mesh(new T.BoxGeometry(.03, .14, .03), iron); l.position.set(CX + Math.cos(a) * .15, Y + .07, CZ + Math.sin(a) * .15); l.rotation.z = Math.cos(a) * .25; l.rotation.x = -Math.sin(a) * .25; fixed.add(l) }
    /* logs and a low-poly fire under the pot */
    for (const r of [.5, -.5]) { const lg = new T.Mesh(new T.BoxGeometry(.3, .04, .05), M(0x5a371c)); lg.position.set(CX, Y + .025, CZ); lg.rotation.y = r; fixed.add(lg) }
    for (let i = 0; i < 4; i++) { const f = new T.Mesh(new T.ConeGeometry(.04 - i * .006, .1 + (i % 2) * .03, 5), basic([0xff6a1a, 0xffb02a, 0xff8a2a, 0xffd24a][i])); f.position.set(CX + (i - 1.5) * .035, Y + .09, CZ + ((i % 2) - .5) * .03); fixed.add(f); flames.push(f) }
    fireL = new T.PointLight(0xff8a3a, .9, 1.6); fireL.position.set(CX, Y + .15, CZ + .1); fixed.add(fireL);
    for (let i = 0; i < 7; i++) { const b = new T.Mesh(new T.SphereGeometry(.014 + (i % 3) * .005, 5, 4), basic(0xb8ffc0)); b.userData = { a: i * 1.7, r: .03 + (i % 4) * .03, sp: .5 + (i % 3) * .25, ph: i / 7 }; fixed.add(b); bubbles.push(b) }
    /* the Brewing plank: a little board to the right of the cauldron */
    const sh = new T.Mesh(new T.BoxGeometry(.66, .03, .2), M(0x4a2e18)); sh.position.set(CX + .62, Y + .015, CZ); fixed.add(sh);
    /* the Herb Rack: a long dark runner the herbs lie on */
    const run = new T.Mesh(new T.BoxGeometry(2.02, .012, .36), M(0x2a1c30)); run.position.set(CX, Y + .006, RZ); fixed.add(run);
  }
  const lbl = { cauldron: null, dregs: null };

  /* ---------- per update: everything that changes ---------- */
  let key = "", lastEl = "ea";
  function update(v, me, o) {
    if (!root.visible || !v) return;
    const n0 = v.seats.length; BAR.ctx.boardCam({ dist: n0 >= 5 ? 3 : n0 === 4 ? 2.75 : 2.35, min: 1, max: 4 });
    const k2 = JSON.stringify([me, (o && o.canBuy) ? v.pantry.concat(COV.BASICS.map(k => ({ k }))).map(c => o.canBuy(c) ? 1 : 0) : 0, v.turn, v.round, v.pantry.map(c => c.id), v.oven.map(c => c.o), v.side.length, v.table.count, v.reqs, v.ps.map(p => [p.fl, Array.isArray(p.hand) ? p.hand.length : p.hand.count, p.played.map(c => c.id), p.fridge.length || p.fridge.count]), v.over]);
    const lastEat = [...(v.log || [])].reverse().find(l => l[0] === "eat");
    if (lastEat && D[lastEat[2]]) lastEl = D[lastEat[2]].co || lastEl;
    liquid.material.color.set(ELC[lastEl] || "#6ad27a");
    bubbles.forEach(b => b.material.color.set(new T.Color(ELC[lastEl] || "#6ad27a").lerp(new T.Color(0xffffff), .45)));
    if (k2 === key) return; key = k2;
    live.clear(); rack = [];
    const n = v.seats.length;
    /* the Herb Rack: 5 herbs + the two plain brews always on sale, lying on the runner, tilted up a little to read */
    const items = v.pantry.map(c => ({ c })).concat(COV.BASICS.map(k => ({ c: { k, id: "b:" + k }, basic: 1 })));
    const can = (o && o.canBuy) || (() => false);
    items.forEach((it, i) => {
      const x = CX + (i - (items.length - 1) / 2) * .28 + (it.basic ? .06 : 0), sc = it.basic ? .78 : .86, ok = can(it.c);
      const TL = .45, cy = Y + .016 + CD * sc / 2 * Math.sin(TL);
      const m = cardMesh(faceTex(it.c.k, "#e8dcc0", 1), x, RZ, sc, 0, cy); m.rotation.x = -Math.PI / 2 + TL;
      if (!ok && v.turn === me && !v.over) m.material.color.setScalar(.55);
      m.userData.buy = it.c.id; rack.push(m);
      if (ok) { const g = mesh(new T.PlaneGeometry(CW * sc + .045, CD * sc + .045), basic(0xf2c23a), x, cy - Math.cos(TL) * .015, RZ - Math.sin(TL) * .015); g.rotation.x = -Math.PI / 2 + TL }
    });
    const rl = label(`Herb Rack · ${v.pile.count} left`, "#f2c23a"); rl.position.set(CX, Y + .03, RZ + .27); rl.scale.multiplyScalar(.7); live.add(rl);
    /* the Cauldron's count and the Dregs */
    const cl = label(`Cauldron · ${v.table.count}`, "#d6f5c8"); cl.position.set(CX, Y + .5, CZ); cl.scale.multiplyScalar(.8); live.add(cl);
    const dh = Math.min(.14, .004 * v.side.length + .004);
    mesh(new T.BoxGeometry(CW * .8, dh, CD * .8), M(0x3a2a52), CX - .55, Y + dh / 2, CZ);
    if (v.side.length) { const top = v.side[v.side.length - 1]; cardMesh(faceTex(top.k, colOf(v, top.o), 0), CX - .55, CZ, .8, 0, Y + dh + .012) }
    /* a ladled brew: face up, leaning on the front of the cauldron, for the next witch */
    if (v.ladled) { const m = cardMesh(faceTex(v.ladled.k, colOf(v, v.ladled.o), 0), CX, CZ + .25, .62, 0, Y + .12); m.rotation.x = -Math.PI / 2 + .9 }
    const dl = label(`Dregs · ${v.side.length}`, "#e4ddf5"); dl.position.set(CX - .55, Y + dh + .2, CZ); dl.scale.multiplyScalar(.65); live.add(dl);
    /* Brewing: a bottle per brew bought this round, in its brewer's colour */
    v.oven.slice(0, 12).forEach((c, i) => {
      const x = CX + .36 + (i % 6) * .1, z = CZ + (i < 6 ? -.045 : .055), col = colOf(v, c.o);
      mesh(new T.CylinderGeometry(.028, .032, .09, 6), X.mat({ color: col, emissive: new T.Color(col).multiplyScalar(.25) }), x, Y + .075, z);
      mesh(new T.CylinderGeometry(.01, .012, .04, 5), M(0x8a7a62), x, Y + .14, z);
    });
    const bl = label(v.oven.length ? `Brewing · ${v.oven.length}` : "Brewing", "#cfe8d6"); bl.position.set(CX + .62, Y + .26, CZ); bl.scale.multiplyScalar(.65); live.add(bl);
    /* what the witch whose turn it is has drunk so far, face up behind the cauldron */
    const cur = v.ps[v.turn], drunk = !v.over && cur ? cur.played.slice(-8) : [];
    drunk.forEach((c, j, arr) => cardMesh(faceTex(c.k, colOf(v, c.o), 0), CX + (j - (arr.length - 1) / 2) * .2, PZ, .62, 0, Y + .02 + j * .002));
    /* each witch: hand (face down), renown, and what she drank this turn */
    for (let i = 0; i < n; i++) {
      const sp = BAR.ctx.seatPos(i, n), hx = Math.max(TB.x - TB.w / 2 + .32, Math.min(TB.x + TB.w / 2 - .32, sp.x)), hz = Math.max(TB.z - TB.d / 2 + .26, Math.min(TB.z + TB.d / 2 - .26, sp.z));
      const toC = Math.atan2(CX - hx, CZ - hz), p = v.ps[i], cnt = Array.isArray(p.hand) ? p.hand.length : p.hand.count || 0;
      for (let j = 0; j < cnt; j++) { const a = (j - (cnt - 1) / 2) * .14; cardMesh(backTex, hx + Math.sin(toC + Math.PI / 2) * (j - (cnt - 1) / 2) * .07, hz + Math.cos(toC + Math.PI / 2) * (j - (cnt - 1) / 2) * .07, .55, toC + Math.PI + a, Y + .02 + j * .003) }
      const pk = Array.isArray(p.fridge) ? p.fridge.length : p.fridge.count || 0;
      if (pk) cardMesh(backTex, hx + Math.sin(toC - Math.PI / 2) * .26, hz + Math.cos(toC - Math.PI / 2) * .26, .45, toC + Math.PI, Y + .02);
      /* simmering brews: face up on the other side, until they pay out */
      (p.simmer || []).slice(0, 3).forEach((x, j) => cardMesh(faceTex(x.c.k, colOf(v, x.c.o), 0), hx + Math.sin(toC + Math.PI / 2) * (.3 + j * .12), hz + Math.cos(toC + Math.PI / 2) * (.3 + j * .12), .42, toC + Math.PI, Y + .02 + j * .003));
      const s = v.seats[i], now = v.turn === i && !v.over;
      const rl2 = label(`${i === me ? "You" : s.name.replace(" (bot)", "")} · ${p.fl}`, now ? "#f2c23a" : s.color); rl2.position.set(hx, Y + .22, hz); rl2.scale.multiplyScalar(.95); live.add(rl2);
      if (now) { const ring = mesh(new T.TorusGeometry(.2, .012, 4, 18), basic(0xf2c23a), hx, Y + .012, hz); ring.rotation.x = Math.PI / 2 }
    }
  }
  const colOf = (v, o) => o === -1 ? "#c9bfa9" : v.seats[o] ? v.seats[o].color : "#888888";

  /* ---------- animation: bubbles, fire flicker ---------- */
  BAR.ctx.frame((dt, now) => {
    if (!root.visible || !liquid) return;
    const t = now / 1000, still = BAR.ctx.reduce;
    for (const b of bubbles) { const u = b.userData, f = still ? .4 : ((t * u.sp + u.ph) % 1); b.position.set(CX + Math.cos(u.a + t * .3) * u.r, Y + .33 + f * .12, CZ + Math.sin(u.a + t * .3) * u.r); b.scale.setScalar(still ? 1 : 1 - f * .6) }
    if (!still) { fireL.intensity = .8 + Math.sin(t * 13) * .1 + Math.sin(t * 7.3) * .08; flames.forEach((f, i) => { f.scale.y = 1 + Math.sin(t * 9 + i * 2) * .25 }) }
  });

  /* ---------- clicking a herb on the rack buys it ---------- */
  BAR.ctx.click(e => {
    if (!root.visible || BAR.ctx.view() !== "board") return;
    const r = BAR.ctx.canvas.getBoundingClientRect();
    BAR.ctx.ndc.set((e.clientX - r.left) / r.width * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    BAR.ctx.ray.setFromCamera(BAR.ctx.ndc, cam);
    const h = BAR.ctx.ray.intersectObjects(rack)[0];
    if (h && h.object.userData.buy != null) onPick(h.object.userData.buy);
  });
  BAR.ctx.canvas.addEventListener("pointermove", e => {
    if (!root.visible || BAR.ctx.view() !== "board" || e.pointerType === "touch" || e.buttons) return;
    const r = BAR.ctx.canvas.getBoundingClientRect();
    BAR.ctx.ndc.set((e.clientX - r.left) / r.width * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    BAR.ctx.ray.setFromCamera(BAR.ctx.ndc, cam);
    const h = BAR.ctx.ray.intersectObjects(rack)[0];
    BAR.ctx.canvas.style.cursor = h && h.object.userData.buy != null ? "pointer" : "";
  });

  window.CovBoard = {
    show() { if (!liquid) build(); key = ""; root.visible = true; BAR.ctx.boardCam({ dist: 2.35, min: 1, max: 4 }) },
    hide() { if (root.visible) BAR.ctx.boardCam(null); root.visible = false },
    update, onPick(f) { onPick = f }
  };
})();
