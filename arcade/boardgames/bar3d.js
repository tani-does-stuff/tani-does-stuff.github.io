/* The Back Room in PSX 3D: the bar, a bookcase with the game boxes, a chalkboard, and the table with the players.
   bg.js drives it through window.BAR: setGames, pick, view, table, onPick. */
(function () {
  "use strict";
  /* if three.js couldn't load, the menus still work without the scene */
  const noop = () => {};
  if (!window.PSX || !window.THREE) { window.BAR = { setGames: noop, setChalk: noop, pick: noop, view: noop, table: noop, onPick: noop, ctx: null }; return }
  const X = window.PSX, T = X.T;
  const canvas = document.getElementById("gl");
  const R3 = new T.WebGLRenderer({ canvas, antialias: false });
  R3.setPixelRatio(1);
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(50, 16 / 9, .05, 60);
  scene.background = new T.Color(0x120a06); scene.fog = new T.Fog(0x120a06, 7, 16);
  /* the low internal resolution that gives the PSX look: about one scene pixel per 2 screen pixels,
     so a bigger window (or full screen) keeps the same chunky look instead of stretching 300 rows */
  const IH_MIN = 300, IH_MAX = 540;
  function fit() { const r = canvas.parentElement.getBoundingClientRect(), a = Math.max(.5, r.width / Math.max(1, r.height)), ih = Math.round(Math.min(IH_MAX, Math.max(IH_MIN, r.height / 2))); R3.setSize(Math.round(ih * a), ih, false); cam.aspect = a; cam.updateProjectionMatrix() }
  new ResizeObserver(fit).observe(canvas.parentElement); fit();
  X.bayer(document.getElementById("dith"), .35);
  const rnd = X.rng(5);
  const M = (c, o) => X.mat(Object.assign({ color: c }, o || {}));
  const box = (w, h, d, mat, x, y, z, parent) => { const m = new T.Mesh(new T.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); (parent || scene).add(m); return m };

  /* ---------- light ---------- */
  scene.add(new T.AmbientLight(0x7a5c48, .8));
  const lampT = new T.PointLight(0xffc27a, 2, 7, 1.4); lampT.position.set(0, 2.9, .3); scene.add(lampT);
  const lampS = new T.PointLight(0xffb060, 1.4, 6, 1.4); lampS.position.set(-1.2, 2.4, -2.6); scene.add(lampS);
  const neonL = new T.PointLight(0xff5fa2, .8, 4, 2); neonL.position.set(.9, 2.4, -3.6); scene.add(neonL);

  /* ---------- room ---------- */
  const planks = X.tex([64, 64], (x, w, h) => { for (let i = 0; i < 8; i++) { x.fillStyle = ["#3b2414", "#432a17", "#35200f", "#4a2e18"][i % 4]; x.fillRect(0, i * 8, w, 8); x.fillStyle = "#1e1209"; x.fillRect(0, i * 8, w, 1); x.fillRect((i * 23) % w, i * 8, 1, 8) } }, [6, 6]);
  const floor = new T.Mesh(new T.PlaneGeometry(14, 14, 7, 7), X.mat({ map: planks })); floor.rotation.x = -Math.PI / 2; scene.add(floor);
  const panel = X.tex([64, 64], (x, w, h) => { x.fillStyle = "#4a2c16"; x.fillRect(0, 0, w, h); for (let i = 0; i < w; i += 16) { x.fillStyle = "#2a180c"; x.fillRect(i, 0, 2, h); x.fillStyle = "#5a371c"; x.fillRect(i + 2, 0, 1, h) } x.fillStyle = "#2a180c"; x.fillRect(0, 40, w, 3) }, [6, 2]);
  const back = new T.Mesh(new T.PlaneGeometry(14, 4, 7, 2), X.mat({ map: panel })); back.position.set(0, 2, -4); scene.add(back);
  for (const s of [-1, 1]) { const w = new T.Mesh(new T.PlaneGeometry(14, 4, 7, 2), X.mat({ map: panel })); w.position.set(s * 4.5, 2, 3); w.rotation.y = -s * Math.PI / 2; scene.add(w) }
  const beam = M(0x2a180c);
  for (const x of [-3, 0, 3]) box(.2, .2, 9, beam, x, 3.6, 0);

  /* neon sign */
  const neonTex = X.tex([128, 32], (x, w, h) => { x.fillStyle = "#1a0d10"; x.fillRect(0, 0, w, h); x.font = "bold 17px Arial Black, Arial, sans-serif"; x.textAlign = "center"; x.textBaseline = "middle"; x.shadowColor = "#ff5fa2"; x.shadowBlur = 6; x.fillStyle = "#ffd6ea"; x.fillText("BOARD GAMES", 64, 14); x.font = "9px monospace"; x.shadowColor = "#5fe3ff"; x.fillStyle = "#d6fbff"; x.fillText("★ TABLES OPEN LATE ★", 64, 27) });
  const neonM = new T.MeshBasicMaterial({ map: neonTex });
  const neon = new T.Mesh(new T.PlaneGeometry(1.6, .4), neonM); neon.position.set(.95, 2.75, -3.93); scene.add(neon);

  /* ---------- the bookcase ---------- */
  const SH = { x: -1.25, z: -3.8, w: 1.7, h: 2.3, d: .4 };   /* its back flat against the wall */
  const wood = M(0x5a371c), woodD = M(0x3b2414);
  const shelfG = new T.Group(); shelfG.position.set(SH.x, 0, SH.z); scene.add(shelfG);
  box(SH.w, SH.h, .04, woodD, 0, SH.h / 2, -SH.d / 2 + .02, shelfG);
  for (const s of [-1, 1]) box(.06, SH.h, SH.d, wood, s * (SH.w / 2 - .03), SH.h / 2, 0, shelfG);
  const LEVELS = [.08, .62, 1.18, 1.74, SH.h - .03];
  for (const y of LEVELS) box(SH.w, .05, SH.d, wood, 0, y, 0, shelfG);
  /* other games on the shelves, for the feel of a real bar shelf (not clickable) */
  const FILL = [0x7a2a1e, 0x1f4f74, 0x3d4a2c, 0x6b2a4a, 0x8a5a2b, 0x2a5a4a, 0x5a2a6a, 0x9a6a2a, 0x2f3d6b, 0x6a6a5a];
  const BW = .36, BGAP = .1, DUSTY = 3;   /* box width and gap; the shelf above the games keeps room for 3 empty boxes */
  for (const [lv, flat] of [[0, true], [2, false], [3, true]]) {
    let x = -SH.w / 2 + .1 + (lv === 2 ? DUSTY * (BW + BGAP) - .02 : 0), y0 = LEVELS[lv] + .025;
    while (x < SH.w / 2 - .25) {
      const c = M(FILL[(rnd() * FILL.length) | 0]);
      if (flat) { const n = 1 + (rnd() * 3 | 0), w = .28 + rnd() * .12, d = .26 + rnd() * .06; for (let k = 0; k < n; k++) box(w, .07, d, c, x + w / 2, y0 + .035 + k * .072, 0, shelfG).rotation.y = (rnd() - .5) * .12; x += w + .05 }
      else { const w = .06 + rnd() * .05, h = .32 + rnd() * .16; box(w, h, .3, c, x + w / 2, y0 + h / 2, 0, shelfG); x += w + .012 }
    }
  }
  /* the playable boxes stand on the second shelf, covers facing out */
  const games = [], gameMeshes = [];
  let picked = null, hover = null;
  function coverTexture(svg, w, h) {
    const c = document.createElement("canvas"); c.width = w; c.height = h;
    const x = c.getContext("2d"); x.fillStyle = "#3b2414"; x.fillRect(0, 0, w, h);
    const t = new T.CanvasTexture(c); t.magFilter = t.minFilter = T.NearestFilter; t.generateMipmaps = false;
    const img = new Image();
    img.onload = () => { x.imageSmoothingEnabled = true; x.drawImage(img, 0, 0, w, h); t.needsUpdate = true };
    img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg.replace("<svg ", '<svg xmlns="http://www.w3.org/2000/svg" '));
    return t;
  }
  function setGames(list) {
    const bh = .46, bd = .09;
    /* the games stand on the second shelf, centred (squeezed to fit if there are many); empty boxes on the shelf above, from the left */
    const real = list.filter(g => !g.dusty), dusty = list.filter(g => g.dusty).slice(0, DUSTY), inner = SH.w - .16;
    const fit = n => { const gap = Math.min(BGAP, n > 1 ? (inner - n * BW) / (n - 1) : BGAP), bw = gap < .02 ? (inner - (n - 1) * .02) / n : BW; return { bw, gap: Math.max(.02, gap) } };
    const place = [];
    { const { bw, gap } = fit(real.length), start = -(real.length * bw + (real.length - 1) * gap) / 2 + bw / 2; real.forEach((g, i) => place.push([g, bw, start + i * (bw + gap), LEVELS[1]])) }
    dusty.forEach((g, i) => place.push([g, BW, -SH.w / 2 + .1 + BW / 2 + i * (BW + BGAP), LEVELS[2]]));
    place.forEach(([g, bw, px, lvY]) => {
      const y0 = lvY + .025;
      const front = coverTexture(g.svg, 60, 76);
      const side = M(g.spine || 0x3b2414), mats = [side, side, side, side, X.mat({ map: front }), side];
      const m = new T.Mesh(new T.BoxGeometry(bw, bh, bd), mats);
      const home = new T.Vector3(SH.x + px, y0 + bh / 2, SH.z + .02);
      m.position.copy(home); m.rotation.x = -.05; scene.add(m);
      m.userData = { id: g.id, home, dusty: !!g.dusty, t: 0 };
      games.push(m); if (!g.dusty) gameMeshes.push(m);
    });
  }

  /* ---------- chalkboard ---------- */
  const chalkC = document.createElement("canvas"); chalkC.width = 160; chalkC.height = 120;
  const chalkT = new T.CanvasTexture(chalkC); chalkT.magFilter = chalkT.minFilter = T.NearestFilter; chalkT.generateMipmaps = false;
  box(1.22, .92, .05, wood, .95, 1.65, -3.975);
  const chalk = new T.Mesh(new T.PlaneGeometry(1.12, .84), new T.MeshBasicMaterial({ map: chalkT, color: 0xd8d8d8, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 })); chalk.position.set(.95, 1.65, -3.89); scene.add(chalk);
  function setChalk(lines) {
    const x = chalkC.getContext("2d");
    x.fillStyle = "#26302b"; x.fillRect(0, 0, 160, 120);
    for (let i = 0; i < 260; i++) { x.fillStyle = `rgba(255,255,255,${(rnd() * .05).toFixed(3)})`; x.fillRect(rnd() * 160 | 0, rnd() * 120 | 0, 2, 1) }
    x.textBaseline = "top"; x.fillStyle = "#f4f4ee";
    let y = 8;
    lines.forEach((l, i) => {
      x.font = i === 0 ? "bold 16px Arial Black, Arial, sans-serif" : "11px monospace";
      x.fillStyle = i === 0 ? "#ffffff" : l.c && l.c !== "#161616" ? l.c : "#dfe7df";
      for (const part of wrap(x, l.t || l, 146)) { x.fillText(part, 8, y); y += i === 0 ? 20 : 13 }
      if (i === 0) y += 2;
    });
    chalkT.needsUpdate = true;
  }
  function wrap(x, t, w) { const out = []; let line = ""; for (const word of String(t).split(" ")) { const tst = line ? line + " " + word : word; if (x.measureText(tst).width > w && line) { out.push(line); line = word } else line = tst } if (line) out.push(line); return out }

  /* ---------- the bar counter ---------- */
  box(.6, 1.05, 3.2, woodD, 3.4, .52, -1.6); box(.75, .06, 3.3, wood, 3.35, 1.07, -1.6);
  const BOT = [0x3f7d4c, 0x7a3b2a, 0xc9a24a, 0x2a5a7a, 0x6b2a4a];
  for (let i = 0; i < 9; i++) { const c = new T.Mesh(new T.CylinderGeometry(.04, .05, .26 + rnd() * .12, 6), M(BOT[i % BOT.length])); c.position.set(3.5 + (rnd() - .5) * .2, 1.24, -2.9 + i * .3); scene.add(c) }
  for (let i = 0; i < 3; i++) stool(2.75, -2.6 + i * 1, .75);

  /* ---------- the table ---------- */
  const TB = { x: 0, z: .3, r: .95, y: .76, w: 3.7, d: 2.3 };   /* r: the round table; w x d: the long table some games use */
  const feltM = M(0x1d5a3a);
  /* round table (Hexfield and the lobby default) */
  const roundT = new T.Group(); scene.add(roundT);
  /* the wooden top is a rim around the felt (side, top ring, bottom ring) with no wood under the felt: a full wooden
     disc just under the felt fought it from low angles (z-fighting). Rings start at -90 degrees so their corners
     line up with the 18-sided cylinders. */
  const top = new T.Group(); top.position.set(TB.x, TB.y - .02, TB.z); roundT.add(top);
  top.add(new T.Mesh(new T.CylinderGeometry(TB.r + .08, TB.r + .08, .08, 18, 1, true), wood));
  for (const s of [1, -1]) { const ring = new T.Mesh(new T.RingGeometry(TB.r, TB.r + .08, 18, 1, -Math.PI / 2, Math.PI * 2), wood); ring.rotation.x = -s * Math.PI / 2; ring.position.y = s * .04; top.add(ring) }
  const felt = new T.Mesh(new T.CylinderGeometry(TB.r, TB.r, .085, 18), feltM); felt.position.set(TB.x, TB.y - .015, TB.z); roundT.add(felt);
  const leg = new T.Mesh(new T.CylinderGeometry(.08, .12, TB.y - .05, 8), woodD); leg.position.set(TB.x, (TB.y - .05) / 2, TB.z); roundT.add(leg);
  const foot = new T.Mesh(new T.CylinderGeometry(.4, .45, .06, 10), woodD); foot.position.set(TB.x, .03, TB.z); roundT.add(foot);
  const shade = new T.Mesh(new T.ConeGeometry(.32, .22, 10, 1, true), M(0x1a110a, { side: T.DoubleSide })); shade.position.set(TB.x, 3.15, TB.z); roundT.add(shade);
  const bulb = new T.Mesh(new T.SphereGeometry(.07, 6, 4), X.basic({ color: 0xffe2a6 })); bulb.position.set(TB.x, 3.06, TB.z); roundT.add(bulb);
  roundT.add(box(.01, .5, .01, X.basic({ color: 0x111111 }), TB.x, 3.45, TB.z));
  /* long table: a big wooden war-game table with a felt top, a raised rail and a billiard-style lamp */
  const longT = new T.Group(); longT.visible = false; scene.add(longT);
  { const W = TB.w, D = TB.d, add = (w, h, d, m, x, y, z) => longT.add(box(w, h, d, m, TB.x + x, y, TB.z + z));
    add(W + .16, .08, D + .16, wood, 0, TB.y - .02, 0);
    add(W - .1, .085, D - .1, feltM, 0, TB.y - .015, 0);
    for (const [x, z, w, d] of [[0, -D / 2, W + .16, .08], [0, D / 2, W + .16, .08], [-W / 2, 0, .08, D + .16], [W / 2, 0, .08, D + .16]]) add(w, .05, d, woodD, x, TB.y + .03, z);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) add(.12, TB.y - .06, .12, woodD, sx * (W / 2 - .12), (TB.y - .06) / 2, sz * (D / 2 - .12));
    for (const sz of [-1, 1]) add(W - .3, .06, .06, woodD, 0, .18, sz * (D / 2 - .12));
    add(1.9, .1, .32, M(0x1f4a2a), 0, 2.95, 0);
    for (const sx of [-.6, 0, .6]) { add(.16, .03, .16, X.basic({ color: 0xffe2a6 }), sx, 2.89, 0) }
    for (const sx of [-.8, .8]) add(.01, .7, .01, X.basic({ color: 0x111111 }), sx, 3.35, 0);
  }
  let shape = "round";
  function stool(x, z, h) { const g = new T.Group(); g.position.set(x, 0, z); const s = new T.Mesh(new T.CylinderGeometry(.19, .19, .06, 10), M(0x7a2a1e)); s.position.y = h; g.add(s); const l = new T.Mesh(new T.CylinderGeometry(.04, .06, h, 6), woodD); l.position.y = h / 2; g.add(l); scene.add(g); return g }
  const SEATR = TB.r + .5, stools = [];
  for (let i = 0; i < 6; i++) stools.push(stool(0, 0, .5));
  /* the game box lying on the table, and its lid when the game starts */
  let tableBox = null, tableLid = null;

  /* ---------- players: chunky low-poly figures, sitting ---------- */
  const SKIN = [0xf1c7a0, 0x8d5a3b, 0xd9a273, 0x5e3a24, 0xe8b48c, 0xb87850], HAIR = [0x1d140c, 0x3a2414, 0xf2c23a, 0x6b3d1e];
  let figs = [];
  function nameTag(text, you, col) {
    const c = document.createElement("canvas"); c.width = 160; c.height = 32;
    const x = c.getContext("2d"); x.font = "bold 18px Archivo, Arial, sans-serif"; x.textAlign = "center"; x.textBaseline = "middle";
    const w = Math.min(156, x.measureText(text).width + 16);
    x.fillStyle = you ? "#f2c23a" : "rgba(7,10,8,.82)"; x.fillRect(80 - w / 2, 4, w, 24);
    x.fillStyle = you ? "#1d140c" : col; x.fillText(text, 80, 17);
    const t = new T.CanvasTexture(c); t.magFilter = t.minFilter = T.NearestFilter;
    const s = new T.Sprite(new T.SpriteMaterial({ map: t, depthTest: false, transparent: true })); s.scale.set(.62, .124, 1); s.renderOrder = 5; return s;
  }
  function figure(i, col, label, you) {
    const g = new T.Group(), b = new T.Group(), m = c => X.mat({ color: c }), skin = SKIN[(i * 3 + 1) % SKIN.length], shirt = new T.Color(col);
    const pants = shirt.clone().multiplyScalar(.45);
    /* sitting: thighs forward, shins down */
    for (const s of [-1, 1]) {
      const th = new T.Mesh(new T.BoxGeometry(.24, .09, .09), m(pants.getHex())); th.position.set(.1, .3, s * .06); b.add(th);
      const sh = new T.Mesh(new T.BoxGeometry(.08, .28, .05), m(SKIN[i % SKIN.length])); sh.position.set(.21, .16, s * .06); b.add(sh);
    }
    const torso = new T.Mesh(new T.BoxGeometry(.24, .3, .2), m(shirt.getHex())); torso.position.y = .5; b.add(torso);
    const head = new T.Mesh(new T.BoxGeometry(.2, .2, .2), m(skin)); head.position.y = .76; b.add(head);
    /* hair: a cap over the top and back of the head; none of its faces line up with the head's (no z-fighting) */
    const hair = new T.Mesh(new T.BoxGeometry(.21, .09, .26), m(HAIR[i % HAIR.length])); hair.position.set(-.035, .865, 0); b.add(hair);
    const eyeM = X.basic({ color: 0x1d140c }); eyeM.polygonOffset = true; eyeM.polygonOffsetFactor = -2; eyeM.polygonOffsetUnits = -4;
    /* two eyes, apart, standing just proud of the face */
    for (const z of [-.045, .045]) { const eye = new T.Mesh(new T.BoxGeometry(.03, .045, .035), eyeM); eye.position.set(.11, .785, z); b.add(eye) }
    const arms = [-1, 1].map(s => { const p = new T.Group(); p.position.set(0, .62, s * .15); const a = new T.Mesh(new T.BoxGeometry(.07, .26, .07), m(skin)); a.position.y = -.12; p.add(a); p.rotation.z = .9; b.add(p); return p });
    b.scale.setScalar(1.15); g.add(b);
    const tag = nameTag(label, you, col); tag.position.y = 1.2; g.add(tag);
    scene.add(g);
    return { g, b, arms, phase: rnd() * 6 };
  }
  /* players: [{n, c (css colour), r ready, h host}], max seats, me (index) */
  let tableKey = "";
  function seatPos(i, max) {
    if (shape === "long") {
      /* two players face each other across the ends; more sit along the long sides */
      if (max <= 2) return { x: TB.x + (i ? 1 : -1) * (TB.w / 2 + .45), z: TB.z };
      if (max === 3) return i < 2 ? { x: TB.x + (i ? 1 : -1) * (TB.w / 2 + .45), z: TB.z } : { x: TB.x, z: TB.z - (TB.d / 2 + .75) };
      if (max === 4) return i < 2 ? { x: TB.x + (i ? 1 : -1) * (TB.w / 2 + .45), z: TB.z } : { x: TB.x + (i === 2 ? -.9 : .9), z: TB.z - (TB.d / 2 + .75) };
      const side = i % 2, k = i >> 1, per = Math.ceil(max / 2);
      return { x: TB.x + (k - (per - 1) / 2) * (TB.w / per), z: TB.z + (side ? 1 : -1) * (TB.d / 2 + .45) };
    }
    const a = -Math.PI / 2 + i * 2 * Math.PI / max;   // seat 1 on the far side, facing the camera
    return { x: TB.x + SEATR * Math.cos(a), z: TB.z + SEATR * Math.sin(a) };
  }
  function table(players, max, me, game, open, noBox, shp) {
    shp = shp === "long" ? "long" : "round";
    const key = JSON.stringify([players, max, me, game, open, noBox, shp]);
    if (key === tableKey) return; tableKey = key;
    shape = shp; roundT.visible = shp === "round"; longT.visible = shp === "long";
    for (const f of figs) scene.remove(f.g); figs = [];
    stools.forEach((s, i) => {
      s.visible = i < max;
      const sp = seatPos(i, max);
      s.position.set(sp.x, 0, sp.z);
      const p = players[i]; if (!p || i >= max) return;
      const f = figure(i, p.c, p.n + (p.h ? " ★" : "") + (p.r && !p.h ? " ✓" : ""), i === me);
      f.g.position.set(s.position.x, .5, s.position.z);
      f.b.rotation.y = Math.atan2(-(TB.z - s.position.z), TB.x - s.position.x);   // face the table
      figs.push(f);
    });
    if (tableBox) { scene.remove(tableBox); tableBox = null } if (tableLid) { scene.remove(tableLid); tableLid = null }
    const src = noBox ? null : games.find(m => m.userData.id === game);
    if (src) {
      tableBox = new T.Mesh(src.geometry, src.material); tableBox.rotation.set(-Math.PI / 2, 0, .3); tableBox.position.set(TB.x, TB.y + .07, TB.z); scene.add(tableBox);
      if (open) {
        /* the lid comes off: the box shows an empty board inside for now */
        tableLid = new T.Mesh(src.geometry, src.material); tableLid.rotation.set(-Math.PI / 2, 0, -.5); tableLid.position.set(TB.x + .42, TB.y + .07, TB.z + .2); scene.add(tableLid);
        tableBox.material = M(0xe7d3a0); tableBox.position.x -= .15;
      }
    }
  }

  /* ---------- camera: glides between the shelf and the table ---------- */
  const VIEWS = {
    shelf: { p: new T.Vector3(-.25, 1.45, -1.25), l: new T.Vector3(-.35, 1.2, -3.9) },
    table: { p: new T.Vector3(0, 3.55, 3.05), l: new T.Vector3(0, .45, .05) },   // high enough that the nearest player never blocks the table
    board: { p: new T.Vector3(0, 2.15, 1.1), l: new T.Vector3(0, .86, .28) }      // looking down at a game board on the table
  };
  let view = "shelf", camP = VIEWS.shelf.p.clone(), camL = VIEWS.shelf.l.clone();
  cam.position.copy(camP); cam.lookAt(camL);
  /* narrow screens: step back so the whole shelf and table stay in frame */
  const backOff = () => Math.max(0, (1.6 - cam.aspect) * 1.4);

  /* ---------- picking boxes ---------- */
  const ray = new T.Raycaster(), ndc = new T.Vector2();
  let onPick = () => {};
  function hit(e) {
    const r = canvas.getBoundingClientRect();
    ndc.set((e.clientX - r.left) / r.width * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, cam);
    const h = ray.intersectObjects(gameMeshes)[0];
    return h ? h.object : null;
  }
  canvas.addEventListener("pointermove", e => { if (view !== "shelf") { canvas.style.cursor = ""; hover = null; return } hover = hit(e); canvas.style.cursor = hover ? "pointer" : "" });
  const clickHooks = [];
  /* ---------- board camera: tilt, turn, pan and zoom ----------
     drag: tilt (up/down) and turn around the table (left/right)
     right-drag, shift-drag or middle-drag, or two fingers: pan across the table (two fingers also pinch-zoom)
     wheel: zoom toward the cursor. keys (with the pointer on the board, or in full screen): W A S D pan, Q E turn, Z X zoom, R recentre */
  const BCD = { pitch: Math.atan2(1.29, .82), dist: 1.53, min: .72, max: 2.2 };
  let BC0 = { ...BCD }, BC = { pitch: BC0.pitch, dist: BC0.dist, yaw: 0, px: 0, pz: 0 };
  const PITCH = [.5, 1.5], DIST = [.72, 2.2];
  /* a game with a bigger board sets its own zoom range (null: the default) */
  function boardCam(o) { const n = { ...BCD, ...(o || {}) }; if (JSON.stringify(n) === JSON.stringify(BC0)) return; BC0 = n; DIST[0] = n.min; DIST[1] = n.max; recentre() }
  function recentre() { Object.assign(BC, { pitch: BC0.pitch, dist: BC0.dist, yaw: 0, px: 0, pz: 0 }) }
  const clampBC = () => {
    BC.pitch = Math.min(PITCH[1], Math.max(PITCH[0], BC.pitch)); BC.dist = Math.min(DIST[1], Math.max(DIST[0], BC.dist));
    /* panning stays over the board: about its radius (games with bigger boards set a bigger default zoom) */
    const R = BC0.dist * .42, r = Math.hypot(BC.px, BC.pz); if (r > R) { BC.px *= R / r; BC.pz *= R / r }
    BC.yaw = Math.atan2(Math.sin(BC.yaw), Math.cos(BC.yaw));
  };
  /* move the look point by a screen-space amount (pixels), in the camera's own directions */
  function panBy(dx, dy) {
    const h = canvas.clientHeight || 400, k = BC.dist * 1.15 / h;
    const rx = Math.cos(BC.yaw), rz = -Math.sin(BC.yaw), fx = -Math.sin(BC.yaw), fz = -Math.cos(BC.yaw);
    BC.px -= (rx * dx - fx * dy / Math.max(.35, Math.sin(BC.pitch))) * k; BC.pz -= (rz * dx - fz * dy / Math.max(.35, Math.sin(BC.pitch))) * k;
    clampBC();
  }
  /* the point on the table under a screen position (for zooming toward the cursor) */
  const tablePlane = new T.Plane(new T.Vector3(0, 1, 0), 0), tmpV = new T.Vector3();
  function underCursor(e) {
    const r = canvas.getBoundingClientRect(); tablePlane.constant = -VIEWS.board.l.y;
    ndc.set((e.clientX - r.left) / r.width * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); ray.setFromCamera(ndc, cam);
    return ray.ray.intersectPlane(tablePlane, tmpV) ? tmpV.clone() : null;
  }
  function zoomBy(f, e) {
    const before = BC.dist; BC.dist *= f; clampBC();
    const p = e && underCursor(e); if (!p) return;
    /* move the look point toward the cursor by the share we zoomed in (and away when zooming out) */
    const t = 1 - BC.dist / before, L = VIEWS.board.l;
    BC.px += (p.x - (L.x + BC.px)) * t; BC.pz += (p.z - (L.z + BC.pz)) * t; clampBC();
  }
  const ptrs = new Map(); let dragged = false, pinch0 = 0, start = null, mid0 = null;
  canvas.addEventListener("contextmenu", e => { if (view === "board") e.preventDefault() });
  canvas.addEventListener("pointerdown", e => {
    if (view !== "board") return;
    ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    start = { x: e.clientX, y: e.clientY, pitch: BC.pitch, yaw: BC.yaw, moved: 0, pan: e.button === 1 || e.button === 2 || e.shiftKey, lx: e.clientX, ly: e.clientY }; dragged = false;
    if (e.button === 1) e.preventDefault();
    if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinch0 = Math.hypot(a.x - b.x, a.y - b.y) * BC.dist; mid0 = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } }
    hideHint();
  });
  canvas.addEventListener("pointermove", e => {
    if (view !== "board" || !ptrs.has(e.pointerId)) return;
    ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (ptrs.size === 2) {
      /* two fingers: pinch to zoom, move together to pan */
      const [a, b] = [...ptrs.values()], d = Math.hypot(a.x - b.x, a.y - b.y), m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      if (pinch0 && d) BC.dist = pinch0 / d;
      if (mid0) { panBy(m.x - mid0.x, m.y - mid0.y); mid0 = m }
      dragged = true; clampBC(); return;
    }
    const dx = e.clientX - start.x, dy = e.clientY - start.y; start.moved = Math.max(start.moved, Math.hypot(dx, dy));
    if (start.moved <= 6) return;
    dragged = true;
    if (start.pan) { panBy(e.clientX - start.lx, e.clientY - start.ly); start.lx = e.clientX; start.ly = e.clientY }
    else { BC.pitch = start.pitch + dy * .006; BC.yaw = start.yaw - dx * .006; clampBC() }
  });
  const up = e => { ptrs.delete(e.pointerId); if (ptrs.size < 2) { pinch0 = 0; mid0 = null } if (ptrs.size === 1) { const [a] = [...ptrs.values()]; start = { x: a.x, y: a.y, pitch: BC.pitch, yaw: BC.yaw, moved: 99, pan: false, lx: a.x, ly: a.y } } };
  canvas.addEventListener("pointerup", up); canvas.addEventListener("pointercancel", up);
  canvas.addEventListener("wheel", e => { if (view !== "board") return; e.preventDefault(); zoomBy(Math.exp(e.deltaY * .0012), e); hideHint() }, { passive: false });
  /* keys work while the pointer is over the board, or in full screen, so they never steal the page's arrow keys */
  let overBoard = false;
  canvas.addEventListener("pointerenter", () => { overBoard = true }); canvas.addEventListener("pointerleave", () => { overBoard = false });
  const held = new Set();
  addEventListener("keydown", e => {
    if (view !== "board" || e.ctrlKey || e.metaKey || e.altKey || /INPUT|SELECT|TEXTAREA/.test(e.target.tagName || "")) return;
    if (!overBoard && !document.fullscreenElement) return;
    const k = e.key.toLowerCase();
    if ("wasdqezx".includes(k) && k.length === 1 || (document.fullscreenElement && /^arrow/.test(k))) { held.add(k); e.preventDefault(); hideHint() }
    else if (k === "r") recentre();
  });
  addEventListener("keyup", e => held.delete(e.key.toLowerCase()));
  addEventListener("blur", () => held.clear());
  function keysStep(dt) {
    if (!held.size || view !== "board") return;
    const p = 420 * dt, has = k => held.has(k);
    panBy((has("a") || has("arrowleft") ? p : 0) - (has("d") || has("arrowright") ? p : 0), (has("w") || has("arrowup") ? p : 0) - (has("s") || has("arrowdown") ? p : 0));
    if (has("q")) BC.yaw += 1.6 * dt; if (has("e")) BC.yaw -= 1.6 * dt;
    if (has("z")) BC.dist *= Math.exp(-1.4 * dt); if (has("x")) BC.dist *= Math.exp(1.4 * dt);
    clampBC();
  }
  /* a one-time hint the first few times the board opens, until the player moves the camera */
  let hintEl = null, hintShown = false;
  function showHint() {
    let n = 0; try { n = +localStorage.getItem("bg.camhint") || 0 } catch (_) {}
    if (hintShown || n >= 3) return; hintShown = true;
    try { localStorage.setItem("bg.camhint", n + 1) } catch (_) {}
    hintEl = document.createElement("div"); hintEl.className = "camhint"; hintEl.setAttribute("role", "note");
    hintEl.innerHTML = matchMedia("(pointer: coarse)").matches ? "<b>Look around:</b> drag to tilt and turn · two fingers to pan and zoom" : "<b>Look around:</b> drag to tilt and turn · right-drag to pan · scroll to zoom · WASD QE";
    canvas.parentElement.append(hintEl); setTimeout(hideHint, 9000);
  }
  function hideHint() { if (hintEl) { hintEl.classList.add("out"); const h = hintEl; hintEl = null; setTimeout(() => h.remove(), 400) } }
  /* full screen: the board and the game panel together (the panel moves beside the board) */
  function toggleFull() {
    const el = canvas.closest(".body") || canvas.parentElement;
    if (document.fullscreenElement) document.exitFullscreen && document.exitFullscreen();
    else if (el.requestFullscreen) el.requestFullscreen().catch(() => {});
    else if (el.webkitRequestFullscreen) el.webkitRequestFullscreen();
  }
  addEventListener("keydown", e => { if (e.key.toLowerCase() === "f" && view === "board" && !e.ctrlKey && !e.metaKey && !e.altKey && !/INPUT|SELECT|TEXTAREA/.test(e.target.tagName || "")) toggleFull() });
  const camctl = document.getElementById("camctl");
  if (camctl) camctl.addEventListener("click", e => {
    const b = e.target.closest("[data-cam]"); if (!b) return;
    const c = b.dataset.cam;
    if (c === "full") { toggleFull(); return }
    if (c === "in") BC.dist *= .85; else if (c === "out") BC.dist /= .85; else if (c === "up") BC.pitch += .12; else if (c === "down") BC.pitch -= .12;
    else if (c === "left") BC.yaw += Math.PI / 8; else if (c === "right") BC.yaw -= Math.PI / 8; else recentre();
    clampBC();
  });
  canvas.addEventListener("click", e => {
    if (dragged) { dragged = false; return }    /* that was a tilt, not a click */
    if (view === "shelf") { const h = hit(e); if (h) onPick(h.userData.id); return }
    for (const f of clickHooks) f(e);
  });
  canvas.addEventListener("pointerleave", () => { hover = null });

  /* ---------- loop ---------- */
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const frameHooks = [];
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(.1, (now - last) / 1000); last = now;
    const V = VIEWS[view], k = 1 - Math.pow(.02, dt);
    let want, look = V.l;
    if (view === "board") {
      /* the board camera: fixed heading, players choose the tilt and the zoom */
      keysStep(dt);
      const d = BC.dist + backOff() * .7, c = Math.cos(BC.pitch) * d;
      look = V.l.clone().add(new T.Vector3(BC.px, 0, BC.pz));
      want = look.clone().add(new T.Vector3(Math.sin(BC.yaw) * c, Math.sin(BC.pitch) * d, Math.cos(BC.yaw) * c));
    } else {
      /* narrow screens step back level (not up), so the camera never rises into the beams */
      const bo = backOff(), dir = V.p.clone().sub(V.l); dir.y = 0;
      want = V.p.clone().add(dir.lengthSq() ? dir.normalize().multiplyScalar(bo * 1.3) : dir);
    }
    /* stay inside the room: below the beams (3.5 m), inside the side walls, in front of the back wall */
    want.y = Math.min(want.y, 3.3); want.x = Math.max(-4.2, Math.min(4.2, want.x)); want.z = Math.max(-3.7, Math.min(7, want.z));
    camP.lerp(want, reduce ? 1 : k); camL.lerp(look, reduce ? 1 : k);
    cam.position.copy(camP); cam.lookAt(camL);
    /* the picked box slides out of the shelf and turns to you; hovering nudges a box */
    for (const m of games) {
      const u = m.userData, t = u.id === picked ? 1 : 0, hv = m === hover && !t ? 1 : 0;
      u.t += (t - u.t) * (reduce ? 1 : Math.min(1, dt * 8));
      m.position.set(u.home.x, u.home.y + u.t * .06 + hv * .02, u.home.z + u.t * .34 + hv * .05);
      m.rotation.set(-.05 + u.t * .1, u.t * .25 * Math.sin(now / 900), 0);
    }
    /* neon flicker and breathing figures */
    if (!reduce) { const f = Math.random() < .015 ? .4 : 1; neonM.color.setScalar(f); neonL.intensity = .8 * f }
    for (const f of figs) { f.phase += dt; f.b.position.y = Math.sin(f.phase * 2) * .006; f.arms.forEach((a, i) => { a.rotation.z = .9 + Math.sin(f.phase * 1.3 + i) * .05 }) }
    for (const f of frameHooks) f(dt, now);
    R3.render(scene, cam);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  window.BAR = {
    setGames, setChalk,
    pick(id) { picked = id },
    view(v) {
      if (!VIEWS[v]) return;
      /* full screen is for the board and its panel: leaving the board (a game ends) leaves full screen too */
      if (v !== "board" && document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(() => {}); if (v === "board" && view !== "board") { recentre(); setTimeout(showHint, 1200) } view = v; if (camctl) camctl.hidden = v !== "board"; canvas.style.touchAction = v === "board" ? "none" : "" },
    table,
    onPick(f) { onPick = f },
    /* for game boards built on top of the bar (hexfield/board3d.js) */
    ctx: { scene, T, X, M, TB, cam, boardCam, seatPos: (i, max) => { const o = shape; shape = "long"; const p = seatPos(i, max); shape = o; return p }, shape: () => shape, canvas, ray, ndc, reduce, frame: f => frameHooks.push(f), click: f => clickHooks.push(f), view: () => view }
  };
})();
