/* Coven Supper's table in the bar, PSX style: the Cauldron bubbling over a fire in the middle, the Dregs and the
   Brewing shelf beside it, the Herb Rack along the near edge (click a brew to buy it), the Coven Mother's asks as
   scrolls, and in front of every witch her hand (face down), her renown, and what she drank this turn. */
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
      x.fillStyle = "#1d140c"; x.font = "bold 14px Archivo, Arial, sans-serif"; x.textAlign = "center"; x.fillText((ELN[d.co] || (d.plain ? "Plain" : "Jinx")).toUpperCase(), w / 2, 52); x.textAlign = "left";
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
    const s = new T.Sprite(new T.SpriteMaterial({ map: t, depthTest: false })); s.scale.set(.48, .1, 1); s.renderOrder = 5; return s;
  }

  /* ---------- the cauldron, the fire, the shelves (built once) ---------- */
  const CX = TB.x, CZ = TB.z + .12, SZ = TB.z - .42;   /* cauldron centre; the Herb Rack shelf behind it */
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
    /* the Brewing shelf: a little plank to the right of the cauldron */
    const sh = new T.Mesh(new T.BoxGeometry(.62, .03, .16), M(0x4a2e18)); sh.position.set(CX + .62, Y + .015, CZ + .04); fixed.add(sh);
    const shl = label("Brewing", "#cfe8d6"); shl.position.set(CX + .62, Y + .2, CZ + .2); shl.scale.multiplyScalar(.7); fixed.add(shl);
    /* the Herb Rack: a two-tier shelf behind the cauldron; herbs stand on the low tier, the asks hang on the high one */
    const wood = M(0x3b2414), woodD = M(0x2a180c);
    for (const [y, h] of [[.015, .03], [.4, .025], [.78, .03]]) { const b = new T.Mesh(new T.BoxGeometry(2.3, h, .16), wood); b.position.set(TB.x, Y + y, SZ - .04); fixed.add(b) }
    for (const e of [-1, 1]) { const p = new T.Mesh(new T.BoxGeometry(.05, .8, .16), woodD); p.position.set(TB.x + e * 1.17, Y + .4, SZ - .04); fixed.add(p) }
    const bk = new T.Mesh(new T.BoxGeometry(2.3, .78, .02), woodD); bk.position.set(TB.x, Y + .4, SZ - .12); fixed.add(bk);
  }
  const lbl = { cauldron: null, dregs: null };

  /* ---------- per update: everything that changes ---------- */
  let key = "", lastEl = "ea";
  function update(v, me) {
    if (!root.visible || !v) return;
    const k2 = JSON.stringify([v.turn, v.round, v.pantry.map(c => c.id), v.oven.map(c => c.o), v.side.length, v.table.count, v.reqs, v.ps.map(p => [p.fl, Array.isArray(p.hand) ? p.hand.length : p.hand.count, p.played.map(c => c.id), p.fridge.length || p.fridge.count]), v.over]);
    const lastEat = [...(v.log || [])].reverse().find(l => l[0] === "eat");
    if (lastEat && D[lastEat[2]]) lastEl = D[lastEat[2]].co || lastEl;
    liquid.material.color.set(ELC[lastEl] || "#6ad27a");
    bubbles.forEach(b => b.material.color.set(new T.Color(ELC[lastEl] || "#6ad27a").lerp(new T.Color(0xffffff), .45)));
    if (k2 === key) return; key = k2;
    live.clear(); rack = [];
    const n = v.seats.length;
    /* the Herb Rack: 5 herbs + the two plain brews always on sale */
    const items = v.pantry.map(c => ({ c, shop: 1 })).concat(COV.BASICS.map(k => ({ c: { k, id: "b:" + k }, shop: 1, basic: 1 })));
    items.forEach((it, i) => {
      const x = TB.x + (i - (items.length - 1) / 2) * .3, sc = it.basic ? .85 : 1;
      const m = mesh(cardGeo, X.basic({ map: faceTex(it.c.k, "#e8dcc0", 1) }), x, Y + .03 + CD * sc / 2, SZ); m.scale.setScalar(sc); m.rotation.x = -.12;
      m.userData.buy = it.c.id; rack.push(m);
    });
    const rl = label(`Herb Rack · ${v.pile.count} herbs left`, "#f2c23a"); rl.position.set(TB.x, Y + .86, SZ); rl.scale.multiplyScalar(.85); live.add(rl);
    /* the Cauldron's count and the Dregs */
    const cl = label(`Cauldron · ${v.table.count}`, "#d6f5c8", true); cl.position.set(CX, Y + .55, CZ); live.add(cl);
    const dh = Math.min(.14, .004 * v.side.length + .004);
    const dregs = mesh(new T.BoxGeometry(CW * .8, dh, CD * .8), M(0x3a2a52), CX - .55, Y + dh / 2, CZ);
    if (v.side.length) { const top = v.side[v.side.length - 1]; const tm = cardMesh(faceTex(top.k, colOf(v, top.o), 0), CX - .55, CZ, .8, 0, Y + dh + .012) }
    const dl = label(`Dregs · ${v.side.length}`, "#e4ddf5"); dl.position.set(CX - .55, Y + dh + .17, CZ - .05); dl.scale.multiplyScalar(.7); live.add(dl);
    /* Brewing: a bottle per brew bought this round, in its brewer's colour */
    v.oven.slice(0, 12).forEach((c, i) => {
      const x = CX + .36 + (i % 6) * .1, z = CZ + (i < 6 ? -.01 : .09), col = colOf(v, c.o);
      mesh(new T.CylinderGeometry(.028, .032, .09, 6), X.mat({ color: col, emissive: new T.Color(col).multiplyScalar(.25) }), x, Y + .075, z);
      mesh(new T.CylinderGeometry(.01, .012, .04, 5), M(0x8a7a62), x, Y + .14, z);
    });
    /* the asks: three scrolls hanging on the shelf's high tier */
    v.reqs.forEach((rk, i) => {
      const r = COV.req(rk); if (!r) return;
      const x = TB.x + (i - (v.reqs.length - 1) / 2) * .62, z = SZ - .1;
      const t = X.tex([160, 64], (c, w, h) => { c.fillStyle = "#f6ecd0"; c.fillRect(0, 0, w, h); c.fillStyle = "#c8b892"; c.fillRect(0, 0, w, 6); c.fillRect(0, h - 6, w, 6); c.fillStyle = "#1d140c"; c.font = "bold 16px Archivo, Arial, sans-serif"; c.textBaseline = "top"; c.fillText(r.n, 8, 12); c.font = "bold 18px Archivo, Arial"; c.fillStyle = "#5b3a8c"; c.textAlign = "right"; c.fillText("+" + r.v, w - 8, 36); c.textAlign = "left"; c.fillStyle = "#5a4a36"; c.font = "11px Archivo, Arial"; c.fillText(wrap(c, r.d, 110)[0], 8, 34); c.strokeStyle = "#000"; c.lineWidth = 3; c.strokeRect(0, 0, w, h) });
      mesh(new T.PlaneGeometry(.52, .21), X.basic({ map: t }), x, Y + .58, z + .02);
      const rod = mesh(new T.CylinderGeometry(.014, .014, .58, 6), M(0x5a371c), x, Y + .69, z + .03); rod.rotation.z = Math.PI / 2;
    });
    /* each witch: hand (face down), renown, and what she drank this turn */
    for (let i = 0; i < n; i++) {
      const sp = BAR.ctx.seatPos(i, n), hx = Math.max(TB.x - TB.w / 2 + .32, Math.min(TB.x + TB.w / 2 - .32, sp.x)), hz = Math.max(TB.z - TB.d / 2 + .26, Math.min(TB.z + TB.d / 2 - .26, sp.z));
      const toC = Math.atan2(CX - hx, CZ - hz), p = v.ps[i], cnt = Array.isArray(p.hand) ? p.hand.length : p.hand.count || 0;
      for (let j = 0; j < cnt; j++) { const a = (j - (cnt - 1) / 2) * .14; cardMesh(backTex, hx + Math.sin(toC + Math.PI / 2) * (j - (cnt - 1) / 2) * .07, hz + Math.cos(toC + Math.PI / 2) * (j - (cnt - 1) / 2) * .07, .55, toC + Math.PI + a, Y + .02 + j * .003) }
      const pk = Array.isArray(p.fridge) ? p.fridge.length : p.fridge.count || 0;
      if (pk) cardMesh(backTex, hx + Math.sin(toC - Math.PI / 2) * .26, hz + Math.cos(toC - Math.PI / 2) * .26, .45, toC + Math.PI, Y + .02);
      const s = v.seats[i], now = v.turn === i && !v.over;
      const rl2 = label(`${s.name} · ${p.fl}`, now ? "#f2c23a" : s.color); rl2.position.set(hx, Y + .2, hz); rl2.scale.multiplyScalar(.75); live.add(rl2);
      if (now) { const ring = mesh(new T.TorusGeometry(.2, .012, 4, 18), basic(0xf2c23a), hx, Y + .012, hz); ring.rotation.x = Math.PI / 2 }
      /* this turn's brews, face up, between her and the cauldron */
      p.played.slice(-6).forEach((c, j, arr) => {
        const dd = Math.hypot(CX - hx, CZ - hz) || 1, mx = hx + (CX - hx) / dd * .3, mz = hz + (CZ - hz) / dd * .3, off = (j - (arr.length - 1) / 2) * .12;
        cardMesh(faceTex(c.k, colOf(v, c.o), 0), mx + Math.sin(toC + Math.PI / 2) * off, mz + Math.cos(toC + Math.PI / 2) * off, .6, toC + Math.PI, Y + .022 + j * .002);
      });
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
    if (h && typeof h.object.userData.buy === "number") onPick(h.object.userData.buy);
  });
  BAR.ctx.canvas.addEventListener("pointermove", e => {
    if (!root.visible || BAR.ctx.view() !== "board" || e.pointerType === "touch" || e.buttons) return;
    const r = BAR.ctx.canvas.getBoundingClientRect();
    BAR.ctx.ndc.set((e.clientX - r.left) / r.width * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    BAR.ctx.ray.setFromCamera(BAR.ctx.ndc, cam);
    const h = BAR.ctx.ray.intersectObjects(rack)[0];
    BAR.ctx.canvas.style.cursor = h && typeof h.object.userData.buy === "number" ? "pointer" : "";
  });

  window.CovBoard = {
    show() { if (!liquid) build(); key = ""; root.visible = true; BAR.ctx.boardCam({ dist: 2.45, min: 1, max: 3.6 }) },
    hide() { if (root.visible) BAR.ctx.boardCam(null); root.visible = false },
    update, onPick(f) { onPick = f }
  };
})();
