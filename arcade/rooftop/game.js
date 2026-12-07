/* Rooftop Tag: input, the PSX night scene, game sessions (demo, solo, host, guest) and the menus. */
(function () {
  "use strict";
  const { C, B, CH, MAPS, mapOf, roofAt, newMatch, step, movePlayer, viewFor, neonOn } = RT;
  const N = NSNet, X = window.PSX, T = X.T;
  const $ = id => document.getElementById(id);
  const LS = "tds.arcade.rooftop.";
  const store = { get(k, d) { try { const v = localStorage.getItem(LS + k); return v == null ? d : v } catch (_) { return d } }, set(k, v) { try { localStorage.setItem(LS + k, v) } catch (_) {} } };
  const chOk = c => Object.prototype.hasOwnProperty.call(CH, c) ? c : "chrome";
  const COLS = ["#e3241b", "#1b4dff", "#ffffff", "#2fd06a", "#9a4dff", "#ff3fb4"];
  const CPUN = ["Ash", "Rin", "Juno", "Mo", "Kit"];
  const TICK = 1000 / 60, SNAP_EVERY = 3;
  const coarse = () => matchMedia("(pointer:coarse)").matches;
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  function cpuChars(n, not) { const ids = Object.keys(CH).filter(c => !not.includes(c)), o = []; while (o.length < n) { const pool = ids.filter(c => !o.includes(c)); const src = pool.length ? pool : Object.keys(CH); o.push(src[Math.floor(Math.random() * src.length)]) } return o }

  /* ================= input ================= */
  const keys = new Set(), touchK = new Set(), tapped = new Set();
  const KM = { KeyA: "L", ArrowLeft: "L", KeyD: "R", ArrowRight: "R", KeyW: "U", ArrowUp: "U", KeyS: "D", ArrowDown: "D", Space: "JUMP", ShiftLeft: "SPRINT", ShiftRight: "SPRINT",
    KeyK: "SLIDE", ControlLeft: "SLIDE", ControlRight: "SLIDE", KeyE: "USE", KeyQ: "ABIL", KeyF: "LIGHT" };
  let playing = false, prevHeld = 0, padStart = false, stickBits = 0;
  const X_SLIDE = 1 << 16, X_USE = 1 << 17, X_ABIL = 1 << 18, X_LIGHT = 1 << 19;   /* local only: held one-shot buttons */
  addEventListener("keydown", e => {
    unlockAudio();
    if (!playing) return;
    if (e.target.closest && e.target.closest("input,select,textarea,dialog")) return;
    if (e.code === "Escape" || e.code === "KeyP") { e.preventDefault(); togglePause(); return }
    const k = KM[e.code];
    if (k && !$("pPlay").hidden) { if (!e.repeat) tapped.add(k); keys.add(k); e.preventDefault() }
  });
  addEventListener("keyup", e => { const k = KM[e.code]; if (k) keys.delete(k) });
  addEventListener("blur", () => { keys.clear(); touchK.clear(); stickBits = 0; document.querySelectorAll(".pad .on").forEach(b => b.classList.remove("on")) });
  const fingers = new Map();
  document.querySelectorAll(".pad button").forEach(btn => {
    const k = btn.dataset.k;
    const up = e => { if (fingers.get(e.pointerId) === k) { fingers.delete(e.pointerId); if (![...fingers.values()].includes(k)) { touchK.delete(k); btn.classList.remove("on") } } };
    btn.addEventListener("pointerdown", e => { unlockAudio(); e.preventDefault(); try { btn.setPointerCapture(e.pointerId) } catch (_) {} fingers.set(e.pointerId, k); touchK.add(k); tapped.add(k); btn.classList.add("on") });
    btn.addEventListener("pointerup", up); btn.addEventListener("pointercancel", up); btn.addEventListener("lostpointercapture", up);
    btn.addEventListener("contextmenu", e => e.preventDefault());
  });
  const stick = $("stick"), knob = $("knob");
  let stickId = null;
  function stickMove(e) {
    const r = stick.getBoundingClientRect(), R = r.width / 2;
    let dx = (e.clientX - r.left - R) / R, dy = (e.clientY - r.top - R) / R;
    const n = Math.hypot(dx, dy); if (n > 1) { dx /= n; dy /= n }
    knob.style.transform = `translate(${dx * R * .55}px,${dy * R * .55}px)`;
    stickBits = (dx < -.38 ? B.L : dx > .38 ? B.R : 0) | (dy < -.38 ? B.U : dy > .38 ? B.D : 0) | (n > .92 ? B.SPRINT : 0);
  }
  stick.addEventListener("pointerdown", e => { unlockAudio(); e.preventDefault(); stickId = e.pointerId; try { stick.setPointerCapture(e.pointerId) } catch (_) {} stickMove(e) });
  stick.addEventListener("pointermove", e => { if (e.pointerId === stickId) stickMove(e) });
  const stickUp = e => { if (e.pointerId !== stickId) return; stickId = null; stickBits = 0; knob.style.transform = "" };
  stick.addEventListener("pointerup", stickUp); stick.addEventListener("pointercancel", stickUp); stick.addEventListener("lostpointercapture", stickUp);
  function heldBits() {
    let b = stickBits;
    const has = k => keys.has(k) || touchK.has(k) || tapped.has(k);
    if (has("L")) b |= B.L; if (has("R")) b |= B.R; if (has("U")) b |= B.U; if (has("D")) b |= B.D;
    if (has("JUMP")) b |= B.JUMP; if (has("SPRINT")) b |= B.SPRINT;
    if (has("SLIDE")) b |= X_SLIDE; if (has("USE")) b |= X_USE; if (has("ABIL")) b |= X_ABIL; if (has("LIGHT")) b |= X_LIGHT;
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    let start = false;
    for (const g of pads) {
      if (!g) continue;
      const bt = i => g.buttons[i] && g.buttons[i].pressed, ax = g.axes[0] || 0, ay = g.axes[1] || 0;
      if (ax < -.35 || bt(14)) b |= B.L; if (ax > .35 || bt(15)) b |= B.R;
      if (ay < -.35 || bt(12)) b |= B.U; if (ay > .35 || bt(13)) b |= B.D;
      if (bt(0)) b |= B.JUMP; if (bt(7) || bt(5)) b |= B.SPRINT; if (bt(1)) b |= X_SLIDE; if (bt(2)) b |= X_USE; if (bt(3)) b |= X_ABIL; if (bt(4) || bt(6)) b |= X_LIGHT;
      if (bt(9)) start = true;
    }
    if (start && !padStart && playing) setTimeout(togglePause);
    padStart = start;
    return b;
  }
  function readBits() {
    const h = $("pPlay").hidden ? 0 : heldBits();
    let b = h & (B.L | B.R | B.U | B.D | B.JUMP | B.SPRINT);
    const edge = x => (h & x) && !(prevHeld & x);
    if (edge(B.JUMP)) b |= B.PJUMP;
    if (edge(X_SLIDE)) b |= B.PSLIDE; if (edge(X_USE)) b |= B.PUSE; if (edge(X_ABIL)) b |= B.PABIL; if (edge(X_LIGHT)) b |= B.PLIGHT;
    prevHeld = h; tapped.clear();
    return b;
  }

  /* ================= sound ================= */
  let AC = null, muted = store.get("mute", "0") === "1";
  $("mute").checked = muted;
  $("mute").onchange = e => { muted = e.target.checked; store.set("mute", muted ? "1" : "0") };
  function unlockAudio() { if (!AC) try { AC = new (window.AudioContext || window.webkitAudioContext)() } catch (_) {} if (AC && AC.state === "suspended") AC.resume() }
  function tone(f, d, type, vol, slide) {
    if (muted || !AC) return;
    const t = AC.currentTime, o = AC.createOscillator(), g = AC.createGain();
    o.type = type || "square"; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + d);
    g.gain.setValueAtTime(vol || .1, t); g.gain.exponentialRampToValueAtTime(.001, t + d);
    o.connect(g).connect(AC.destination); o.start(t); o.stop(t + d);
  }
  function noise(d, vol) {
    if (muted || !AC) return;
    const n = AC.sampleRate * d, buf = AC.createBuffer(1, n, AC.sampleRate), ch = buf.getChannelData(0);
    for (let i = 0; i < n; i++) ch[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const s = AC.createBufferSource(), g = AC.createGain(); g.gain.value = vol || .15; s.buffer = buf; s.connect(g).connect(AC.destination); s.start();
  }
  function sfx(k) {
    if (k === "tag") { noise(.08, .2); tone(220, .2, "square", .12, 90) }
    else if (k === "tagged") { [660, 440, 330].forEach((f, i) => setTimeout(() => tone(f, .12, "square", .1), i * 90)) }
    else if (k === "jump") tone(300, .08, "triangle", .06, 520);
    else if (k === "fall") tone(500, .5, "triangle", .1, 80);
    else if (k === "zip") tone(900, .4, "sawtooth", .04, 300);
    else if (k === "sky") tone(200, .2, "triangle", .1, 600);
    else if (k === "item") [880, 1175].forEach((f, i) => setTimeout(() => tone(f, .08, "square", .07), i * 70));
    else if (k === "fire") { noise(.3, .3); tone(90, .3, "square", .12, 40) }
    else if (k === "spot") tone(1200, .1, "square", .05, 900);
    else if (k === "hiss") noise(.25, .08);
    else if (k === "super") [523, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, .1, "square", .08), i * 60));
    else if (k === "shove") { noise(.1, .2); tone(140, .15, "square", .1, 70) }
    else if (k === "go") [523, 659, 784].forEach((f, i) => setTimeout(() => tone(f, .14, "square", .08), i * 110));
    else if (k === "end") [784, 659, 523, 392].forEach((f, i) => setTimeout(() => tone(f, .16, "square", .08), i * 130));
    else if (k === "join") tone(880, .1, "triangle", .12, 1320);
  }

  /* ================= the scene ================= */
  const canvas = $("gl"), R3 = new T.WebGLRenderer({ canvas, antialias: false });
  R3.setPixelRatio(1);
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(42, 16 / 9, .1, 160);
  const SKY = 0x0b0a1a; scene.background = new T.Color(SKY); scene.fog = new T.Fog(SKY, 20, 60);
  const IH = 320;
  function fit() { const r = canvas.parentElement.getBoundingClientRect(), a = Math.max(.5, r.width / Math.max(1, r.height)); R3.setSize(Math.round(IH * a), IH, false); cam.aspect = a; cam.updateProjectionMatrix() }
  new ResizeObserver(fit).observe(canvas.parentElement); fit();
  X.bayer($("dith"), .35);
  const amb = new T.AmbientLight(0x6a6aa8, .75); scene.add(amb);
  const moon = new T.DirectionalLight(0xa8b8ff, .55); moon.position.set(-8, 20, 6); scene.add(moon);
  const rnd = X.rng(23);
  /* stars and a moon */
  { const g = new T.BufferGeometry(), sp = []; for (let i = 0; i < 260; i++) { const a = rnd() * Math.PI * 2, r = 60 + rnd() * 20; sp.push(Math.cos(a) * r, 18 + rnd() * 30, Math.sin(a) * r - 20) } g.setAttribute("position", new T.Float32BufferAttribute(sp, 3)); scene.add(new T.Points(g, new T.PointsMaterial({ color: 0xd9e5ff, size: 2, sizeAttenuation: false, fog: false }))) }
  const moonM = new T.Mesh(new T.CircleGeometry(4, 16), new T.MeshBasicMaterial({ color: 0xf6ecd0, fog: false })); moonM.position.set(-30, 34, -60); scene.add(moonM);
  /* textures */
  const wallT = X.tex([32, 32], (x, w, h) => {
    x.fillStyle = "#2a2238"; x.fillRect(0, 0, w, h); x.fillStyle = "#231c30"; for (let i = 0; i < h; i += 4) x.fillRect(0, i, w, 1);
    for (const [wx, wy] of [[4, 6], [18, 6], [4, 20], [18, 20]]) { const on = rnd() < .45; x.fillStyle = on ? (rnd() < .5 ? "#ffd27a" : "#ff9a5a") : "#141020"; x.fillRect(wx, wy, 9, 8); x.fillStyle = "#0d0a16"; x.fillRect(wx + 4, wy, 1, 8) }
  });
  wallT.wrapS = wallT.wrapT = T.RepeatWrapping;
  const roofT = X.tex([32, 32], (x, w, h) => { x.fillStyle = "#4a3f5c"; x.fillRect(0, 0, w, h); for (let i = 0; i < 90; i++) { x.fillStyle = rnd() < .5 ? "#41374f" : "#544868"; x.fillRect(rnd() * w | 0, rnd() * h | 0, 2, 2) } x.fillStyle = "#3a3048"; for (let i = 0; i < w; i += 8) x.fillRect(i, 0, 1, h) });
  roofT.wrapS = roofT.wrapT = T.RepeatWrapping;
  const woodT = X.tex([16, 16], (x, w, h) => { x.fillStyle = "#8a5a2b"; x.fillRect(0, 0, w, h); x.fillStyle = "#6b4220"; for (let i = 0; i < h; i += 4) x.fillRect(0, i, w, 1) });
  woodT.wrapS = woodT.wrapT = T.RepeatWrapping;
  const brickT = X.tex([16, 16], (x, w, h) => { x.fillStyle = "#6b3a2a"; x.fillRect(0, 0, w, h); x.fillStyle = "#4a261a"; for (let i = 0; i < h; i += 4) { x.fillRect(0, i, w, 1); x.fillRect((i / 4) % 2 ? 4 : 10, i, 1, 4) } });
  brickT.wrapS = brickT.wrapT = T.RepeatWrapping;
  /* a box with UVs scaled to its size, so textures tile instead of stretching */
  function sizedBox(w, h, d, mats, scale) {
    const g = new T.BoxGeometry(w, h, d), uv = g.attributes.uv, s = scale || 4;
    const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
    for (let f = 0; f < 6; f++) for (let k = 0; k < 4; k++) { const i = f * 4 + k; uv.setXY(i, uv.getX(i) * dims[f][0] / s, uv.getY(i) * dims[f][1] / s) }
    uv.needsUpdate = true;
    return new T.Mesh(g, mats);
  }
  const world = new T.Group(); scene.add(world);
  let builtMap = "", neonMs = [], crateMs = [], skyMs = [];
  function buildMap(id) {
    world.clear(); neonMs = []; crateMs = []; skyMs = [];
    const M = mapOf(id), bd = M.bounds, rr = X.rng(id.length * 7 + 3);
    const wallM = X.mat({ map: wallT }), roofM = X.mat({ map: roofT }), dark = X.mat({ color: 0x14101e });
    /* the alleys far below, and the city around */
    const ground = new T.Mesh(new T.PlaneGeometry(bd.x1 - bd.x0 + 80, bd.z1 - bd.z0 + 80), X.mat({ color: 0x0c0a14 })); ground.rotation.x = -Math.PI / 2; ground.position.set((bd.x0 + bd.x1) / 2, 0, (bd.z0 + bd.z1) / 2); world.add(ground);
    for (let i = 0; i < 40; i++) {
      const a = rr() * Math.PI * 2, r = Math.max(bd.x1 - bd.x0, bd.z1 - bd.z0) * .5 + 10 + rr() * 18, w = 4 + rr() * 7, h = 3 + rr() * 9;
      const m = sizedBox(w, h, w, [wallM, wallM, dark, dark, wallM, wallM], 5); m.position.set(Math.cos(a) * r, h / 2, Math.sin(a) * r); world.add(m);
    }
    for (const b of M.boxes) {
      const w = b.x1 - b.x0, d = b.z1 - b.z0, h = b.y1 - b.y0, cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2;
      let m;
      if (b.k === "roof") {
        const tint = X.mat({ map: roofT, color: new T.Color().setHSL(.72 + rr() * .1, .25, .55 + rr() * .2) });
        m = sizedBox(w, h, d, [wallM, wallM, tint, dark, wallM, wallM], 4);
        /* a parapet edge so roofs read as roofs */
        const lip = X.mat({ color: 0x1d1628 });
        for (const [lw, ld, lx, lz] of [[w, .2, cx, b.z0 + .1], [w, .2, cx, b.z1 - .1], [.2, d, b.x0 + .1, cz], [.2, d, b.x1 - .1, cz]]) { const l = new T.Mesh(new T.BoxGeometry(lw, .18, ld), lip); l.position.set(lx, b.y1 + .09, lz); world.add(l) }
      } else if (b.k === "plank") m = sizedBox(w, h, d, X.mat({ map: woodT }), 1);
      else if (b.k === "chim") m = sizedBox(w, h, d, X.mat({ map: brickT }), 1);
      else if (b.k === "ac") { m = new T.Mesh(new T.BoxGeometry(w, h, d), X.mat({ color: 0x7d8494 })); const fan = new T.Mesh(new T.CircleGeometry(Math.min(w, d) * .35, 10), X.basic({ color: 0x2a2e38, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 })); fan.rotation.x = -Math.PI / 2; fan.position.set(cx, b.y1 + .03, cz); world.add(fan) }
      else if (b.k === "tank") { m = new T.Mesh(new T.CylinderGeometry(w / 2, w / 2, h * .7, 10), X.mat({ color: 0x5a3a22 })); m.position.set(cx, b.y0 + h * .3 + h * .35, cz); world.add(m); const cone = new T.Mesh(new T.ConeGeometry(w / 2 + .05, h * .3, 10), X.mat({ color: 0x3a2414 })); cone.position.set(cx, b.y1 - h * .15 + .1, cz); world.add(cone); continue }
      else if (b.k === "shrine") { m = new T.Mesh(new T.BoxGeometry(w, h, d), X.mat({ color: 0xa8261a })); const top = new T.Mesh(new T.ConeGeometry(w * .9, .9, 4), X.mat({ color: 0xc9a24a })); top.rotation.y = Math.PI / 4; top.position.set(cx, b.y1 + .4, cz); world.add(top) }
      else if (b.k === "line") {
        /* a washing line: rope and some laundry */
        const rope = new T.Mesh(new T.BoxGeometry(w + .02, .03, d + .02), X.basic({ color: 0xf6ecd0 })); rope.position.set(cx, b.y1, cz); world.add(rope);
        const along = w > d ? "x" : "z", L = Math.max(w, d), n = Math.floor(L / 1.3);
        for (let i = 0; i < n; i++) {
          const c = [0xff5fa2, 0x5fe3ff, 0xf6ecd0, 0xf2c23a, 0x7aff9a][Math.floor(rr() * 5)], cl = new T.Mesh(new T.PlaneGeometry(.8, .5), new T.MeshLambertMaterial({ color: c, side: T.DoubleSide }));
          const t = (i + .5) / n; if (along === "x") { cl.position.set(b.x0 + t * w, b.y1 - .27, cz) } else { cl.position.set(cx, b.y1 - .27, b.z0 + t * d); cl.rotation.y = Math.PI / 2 }
          world.add(cl);
        }
        for (const e of along === "x" ? [b.x0, b.x1] : [b.z0, b.z1]) { const p = new T.Mesh(new T.BoxGeometry(.08, 1.5, .08), X.mat({ color: 0x5a4a3a })); if (along === "x") p.position.set(e, b.y1 - .73, cz); else p.position.set(cx, b.y1 - .73, e); world.add(p) }
        continue;
      }
      else m = new T.Mesh(new T.BoxGeometry(w, h, d), X.mat({ color: 0x3a3048 }));
      m.position.set(cx, (b.y0 + b.y1) / 2, cz); world.add(m);
    }
    /* string lights over some alleys */
    for (let i = 0; i < 6; i++) {
      const a = M.roofs[Math.floor(rr() * M.roofs.length)], l = M.links[a.id].filter(x => x.k === "jump")[0]; if (!l) continue;
      const b = M.roofs[l.to], y = Math.min(a.y1, b.y1) - .4;
      for (let k = 0; k <= 8; k++) { const t = k / 8, x = l.ex + (l.tx - l.ex) * t, z = l.ez + (l.tz - l.ez) * t; const bulb = new T.Mesh(new T.BoxGeometry(.14, .18, .14), X.basic({ color: [0xffd27a, 0xff5fa2, 0x5fe3ff][k % 3] })); bulb.position.set(x, y - Math.sin(t * Math.PI) * .5, z); world.add(bulb) }
    }
    /* neon signs and their glow */
    for (const nz of M.neon) {
      const r = roofAt(M, nz.x, nz.z), y = r ? r.y1 : 5, col = new T.Color(nz.col);
      const pool = new T.Mesh(new T.CircleGeometry(nz.r, 24), new T.MeshBasicMaterial({ color: col, transparent: true, opacity: .32, depthWrite: false, blending: T.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 })); pool.rotation.x = -Math.PI / 2; pool.position.set(nz.x, y + .03, nz.z); world.add(pool);
      const sign = new T.Mesh(new T.BoxGeometry(1.8, .9, .12), X.basic({ color: col })); sign.position.set(nz.x, y + 2.4, nz.z - .2); world.add(sign);
      const pole = new T.Mesh(new T.BoxGeometry(.1, 2, .1), X.mat({ color: 0x2a2238 })); pole.position.set(nz.x, y + 1, nz.z - .2); world.add(pole);
      const lt = new T.PointLight(col, 1.1, nz.r * 2.4); lt.position.set(nz.x, y + 2.2, nz.z); world.add(lt);
      neonMs.push({ nz, pool, sign, lt });
    }
    /* skylights, ziplines, crates */
    for (const s of M.sky) for (const a of [s.a, s.b]) { const r = roofAt(M, a.x, a.z); const m = new T.Mesh(new T.PlaneGeometry(1.2, 1.2), X.basic({ color: 0x2fd0ff, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 })); m.rotation.x = -Math.PI / 2; m.position.set(a.x, (r ? r.y1 : 5) + .05, a.z); world.add(m); skyMs.push(m) }
    for (const zp of M.zips) {
      const dx = zp.b.x - zp.a.x, dy = zp.b.y - zp.a.y, dz = zp.b.z - zp.a.z, L = Math.hypot(dx, dy, dz);
      const rope = new T.Mesh(new T.BoxGeometry(L, .04, .04), X.basic({ color: 0xf6ecd0 }));
      rope.position.set((zp.a.x + zp.b.x) / 2, (zp.a.y + zp.b.y) / 2, (zp.a.z + zp.b.z) / 2);
      rope.rotation.order = "YZX"; rope.rotation.y = -Math.atan2(dz, dx); rope.rotation.z = Math.atan2(dy, Math.hypot(dx, dz)); world.add(rope);
      for (const e of [zp.a, zp.b]) { const p = new T.Mesh(new T.BoxGeometry(.12, 1.8, .12), X.mat({ color: 0xc9a24a })); p.position.set(e.x, e.y - .9, e.z); world.add(p) }
      const flag = new T.Mesh(new T.PlaneGeometry(.5, .3), X.basic({ color: 0xf2c23a, side: T.DoubleSide })); flag.position.set(zp.a.x, zp.a.y + .1, zp.a.z); world.add(flag);
    }
    for (const c of M.crates) { const m = new T.Mesh(new T.BoxGeometry(.7, .7, .7), X.mat({ map: woodT })); m.position.set(c.x, c.y + .35, c.z); world.add(m); const q = new T.Mesh(new T.BoxGeometry(.3, .3, .3), X.basic({ color: 0xf2c23a })); q.position.set(c.x, c.y + 1, c.z); world.add(q); crateMs.push([m, q]) }
    builtMap = id;
  }

  /* ---------- figures ---------- */
  const SKIN = [0xf1c7a0, 0x8d5a3b, 0xd9a273, 0x5e3a24, 0xe8b48c, 0xb87850], HAIR = [0x1d140c, 0x3a2414, 0xf2c23a, 0x6b3d1e];
  function nameTag(text, you, col) {
    const c = document.createElement("canvas"); c.width = 160; c.height = 32;
    const x = c.getContext("2d"); x.imageSmoothingEnabled = false;
    x.font = "bold 18px Archivo, Arial, sans-serif"; x.textAlign = "center"; x.textBaseline = "middle";
    const w = Math.min(156, x.measureText(text).width + 16);
    x.fillStyle = you ? "#f2c23a" : "rgba(7,10,20,.82)"; x.fillRect(80 - w / 2, 4, w, 24);
    x.fillStyle = you ? "#1d140c" : col; x.fillText(text, 80, 17);
    const t = new T.CanvasTexture(c); t.magFilter = t.minFilter = T.NearestFilter;
    const s = new T.Sprite(new T.SpriteMaterial({ map: t, depthTest: false, transparent: true, fog: false })); s.scale.set(1.9, .38, 1); s.renderOrder = 5; return s;
  }
  const beamM = new T.MeshBasicMaterial({ color: 0xfff2b0, transparent: true, opacity: .3, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
  const beamShaft = new T.MeshBasicMaterial({ color: 0xfff2b0, transparent: true, opacity: .07, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide });
  function makeFig(seat, info, you) {
    const c = info.ch, g = new T.Group(), body = new T.Group(), m = col => X.mat({ color: col });
    const shirt = new T.Color(info.col).getHex(), shorts = new T.Color(info.col).multiplyScalar(.45).getHex();
    const monkey = c === "bonzo", fur = 0x6b4220, skin = monkey ? fur : SKIN[(seat * 3 + 1) % SKIN.length];
    const W = c === "hammer" ? 1.22 : c === "wall" ? 1.12 : 1, armL = monkey ? .36 : .27;
    const legs = [-1, 1].map(s => { const p = new T.Group(); p.position.set(0, .3, s * .06); const l = new T.Mesh(new T.BoxGeometry(.09, .3, .09), m(monkey ? fur : SKIN[seat % SKIN.length])); l.position.y = -.15; p.add(l); body.add(p); return p });
    const sh = new T.Mesh(new T.BoxGeometry(.24, .13, .2 * W), m(shorts)); sh.position.y = .34; body.add(sh);
    const torso = new T.Mesh(new T.BoxGeometry(.26, .27, .2 * W), m(monkey ? fur : shirt)); torso.position.y = .53; body.add(torso);
    if (monkey) { const vest = new T.Mesh(new T.BoxGeometry(.27, .14, .21), m(shirt)); vest.position.y = .58; body.add(vest) }
    const head = new T.Mesh(new T.BoxGeometry(.2, .2, .2), c === "chrome" ? X.mat({ color: 0xf6d3b0, emissive: new T.Color(0x5a3a22) }) : m(skin)); head.position.y = .77; body.add(head);
    if (c === "chrome") { const gl = new T.Mesh(new T.BoxGeometry(.08, .012, .08), X.basic({ color: 0xffffff })); gl.position.set(.02, .876, -.03); body.add(gl) }
    else if (monkey) {
      const face = new T.Mesh(new T.BoxGeometry(.03, .13, .14), m(0xd9a273)); face.position.set(.1, .75, 0); body.add(face);
      for (const s of [-1, 1]) { const ear = new T.Mesh(new T.BoxGeometry(.05, .08, .05), m(0xd9a273)); ear.position.set(0, .8, s * .13); body.add(ear) }
      const t1 = new T.Mesh(new T.BoxGeometry(.24, .04, .04), m(fur)); t1.position.set(-.2, .4, 0); t1.rotation.z = .5; body.add(t1);
    } else if (c === "silk") { const hair = new T.Mesh(new T.BoxGeometry(.22, .07, .22), m(HAIR[seat % HAIR.length])); hair.position.set(-.01, .88, 0); body.add(hair); const band = new T.Mesh(new T.BoxGeometry(.215, .03, .215), m(0xf6ecd0)); band.position.y = .84; body.add(band) }
    else if (c === "rookie") { const cap = new T.Mesh(new T.BoxGeometry(.22, .06, .22), m(shirt)); cap.position.y = .89; body.add(cap); const pk = new T.Mesh(new T.BoxGeometry(.1, .02, .16), m(shirt)); pk.position.set(.14, .87, 0); body.add(pk) }
    else if (c === "wall") { const hair = new T.Mesh(new T.BoxGeometry(.21, .1, .21), m(HAIR[seat % HAIR.length])); hair.position.y = .9; body.add(hair) }
    else { const hair = new T.Mesh(new T.BoxGeometry(.22, .07, .22), m(HAIR[seat % HAIR.length])); hair.position.set(-.01, .88, 0); body.add(hair) }
    const eye = new T.Mesh(new T.BoxGeometry(.02, .04, .1), X.basic({ color: 0x1d140c })); eye.position.set(monkey ? .117 : .1, .79, 0); body.add(eye);
    const arms = [-1, 1].map(s => { const p = new T.Group(); p.position.set(0, .64, s * .14 * W); const a = new T.Mesh(new T.BoxGeometry(.07 * W, armL, .07 * W), m(skin)); a.position.y = -armL / 2; p.add(a); body.add(p); return p });
    /* the flashlight: a torch in the hand and a beam of light */
    const torch = new T.Mesh(new T.BoxGeometry(.12, .05, .05), X.basic({ color: 0xf2c23a })); torch.position.set(.16, .5, .14); body.add(torch);
    body.scale.setScalar(c === "wall" ? 2.15 : c === "rookie" ? 1.95 : 2.05); g.add(body);
    /* the beam: a pool of light on the roof in front of IT, and a faint shaft from the torch */
    const pool = new T.Mesh(new T.CircleGeometry(C.CONE, 18, -C.CONEA, 2 * C.CONEA), beamM); pool.rotation.x = -Math.PI / 2; pool.position.y = .06;
    const shaft = new T.Mesh(new T.ConeGeometry(.9, C.CONE * .55, 10, 1, true), beamShaft); shaft.rotation.z = Math.PI / 2; shaft.position.set(C.CONE * .275 + .3, .9, 0);
    const beamG = new T.Group(); beamG.add(pool, shaft); g.add(beamG);
    const ring = new T.Mesh(new T.RingGeometry(.45, .6, 16), X.basic({ color: 0xf2c23a, transparent: true, opacity: .85, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 })); ring.rotation.x = -Math.PI / 2; ring.position.y = .04; g.add(ring);
    const tag = nameTag(info.name, you, info.col); tag.scale.set(1.4, .28, 1); tag.position.y = 2.4; g.add(tag);
    const itTag = nameTag("IT", false, "#f2c23a"); itTag.scale.set(.9, .36, 1); itTag.position.y = 2.9; g.add(itTag);
    world.add(g);
    return { g, body, legs, arms, beamG, ring, itTag, torch, phase: rnd() * 6 };
  }
  /* what IT sees: anonymous dark shapes with glowing eyes */
  function makeGhost() {
    const g = new T.Group(), dk = X.basic({ color: 0x07060c });
    const b = new T.Mesh(new T.BoxGeometry(.5, 1.3, .4), dk); b.position.y = .7; g.add(b);
    const h = new T.Mesh(new T.BoxGeometry(.38, .38, .38), dk); h.position.y = 1.55; g.add(h);
    for (const s of [-1, 1]) { const e = new T.Mesh(new T.BoxGeometry(.06, .06, .08), X.basic({ color: 0xfff2b0 })); e.position.set(.2, 1.58, s * .09); g.add(e) }
    world.add(g); return g;
  }
  function makeDecoy() {
    const g = new T.Group();
    const l = new T.Mesh(new T.BoxGeometry(.35, .45, .35), X.basic({ color: 0xff9a3a })); l.position.y = 1.5; g.add(l);
    const s = new T.Mesh(new T.BoxGeometry(.02, .5, .02), X.basic({ color: 0xf6ecd0 })); s.position.y = 1.0; g.add(s);
    world.add(g); return g;
  }
  let figs = [], ghosts = [], decoyMs = [], figKey = "";
  function setFigs(info, me) {
    for (const f of figs) world.remove(f.g); figs = [];
    info.forEach((p, i) => figs.push(makeFig(i, p, i === me)));
  }
  function poolOf(arr, n, make) { while (arr.length < n) arr.push(make()); arr.forEach((g, i) => { g.visible = i < n }); return arr }

  /* ---------- drawing a view ---------- */
  let camT = new T.Vector3(0, 6, 0), shake = 0;
  function draw(V, dt) {
    if (V.map !== builtMap) { buildMap(V.map); figKey = "" }
    const key = V.map + "|" + V.info.map(p => p.ch + p.col + p.name).join(",") + "|" + V.you;
    if (key !== figKey) { setFigs(V.info, V.you); figKey = key }
    const M = mapOf(V.map), isIt = V.you >= 0 && V.it === V.you && V.phase !== "end" && V.phase !== "over";
    /* IT hunts in near darkness; runners see the night */
    const tgtAmb = isIt ? .32 : .75;
    amb.intensity += (tgtAmb - amb.intensity) * Math.min(1, dt * 3);
    scene.fog.near = isIt ? 9 : 20; scene.fog.far = isIt ? 30 : 60;
    for (const n of neonMs) { const on = neonOn({ tick: V.tick }, n.nz); n.pool.visible = on; n.lt.intensity = on ? 1.1 : 0; n.sign.material.color.set(on ? n.nz.col : 0x2a2238) }
    crateMs.forEach(([m, q], i) => { m.visible = q.visible = !!V.crates[i]; q.rotation.y += dt * 2; q.position.y = m.position.y + .65 + Math.sin(performance.now() / 300) * .08 });
    V.players.forEach((p, i) => {
      const f = figs[i]; if (!f) return;
      f.g.visible = !!p && p.st !== "sky" && p.st !== "fall";
      if (!f.g.visible) return;
      f.g.position.set(p.x, p.y, p.z);
      f.body.rotation.y = -p.face;
      const sp = Math.hypot(p.vx, p.vz);
      f.phase += dt * Math.min(1.4, sp / 5) * 14;
      const run = p.ground ? Math.sin(f.phase) * .7 * Math.min(1, sp / 5) : 0;
      f.legs[0].rotation.z = run + (p.ground ? 0 : .6); f.legs[1].rotation.z = -run + (p.ground ? 0 : -.4);
      const up = p.st === "zip" || p.st === "climb" ? 3 : p.ground ? 0 : 1.4;
      f.arms.forEach((a, k) => { a.rotation.z += ((up || (k ? -run : run) * .6) - a.rotation.z) * .4 });
      const lie = p.st === "slide" ? 1.25 : p.stun ? 1.4 : 0;
      f.body.rotation.z += (-lie - f.body.rotation.z) * .35;
      f.body.position.y += ((lie ? .2 : 0) - f.body.position.y) * .35;
      f.beamG.visible = p.it && p.light && !p.blind; f.beamG.rotation.y = -p.face;
      f.torch.visible = p.it;
      f.ring.visible = p.it; f.itTag.visible = p.it;
      if (p.frozen) f.body.rotation.y += Math.sin(performance.now() / 60) * .15;
      if (p.ab === "brace") f.arms.forEach(a => { a.rotation.z = 1.6 });
    });
    poolOf(ghosts, V.ghosts.length, makeGhost).forEach((g, i) => { if (i < V.ghosts.length) { const q = V.ghosts[i]; g.position.set(q.x, q.y, q.z); g.rotation.y = -q.face } });
    poolOf(decoyMs, V.decoys.length, makeDecoy).forEach((g, i) => { if (i < V.decoys.length) { const q = V.decoys[i]; g.position.set(q.x, q.y + Math.sin(performance.now() / 400 + i) * .1, q.z) } });
    /* camera: above and behind (south of) whoever we follow */
    const fp = V.players[V.you >= 0 ? V.you : V.it] || V.players.find(Boolean);
    if (fp) camT.lerp(new T.Vector3(fp.x, fp.y, fp.z), Math.min(1, dt * 4));
    shake *= Math.pow(.02, dt);
    cam.position.set(camT.x + (Math.random() - .5) * shake, camT.y + 11.5 + (Math.random() - .5) * shake, camT.z + 10.5);
    cam.lookAt(camT.x, camT.y + .5, camT.z - .6);
    R3.render(scene, cam);
  }

  /* ================= HUD ================= */
  let toastT = 0, lastBanner = "";
  function toast(t, ms) { $("toast").textContent = t; $("toast").hidden = false; toastT = performance.now() + (ms || 2600) }
  function hud(V) {
    const isIt = V.you >= 0 && V.it === V.you, me = V.me;
    const left = V.phase === "play" ? Math.max(0, C.ROUND - V.timer) : V.phase === "count" ? C.ROUND : 0;
    const s = Math.ceil(left / 60); $("rClock").textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
    $("rRound").textContent = `round ${Math.min(V.round + 1, V.rounds)} of ${V.rounds} · ${mapOf(V.map).n}`;
    $("role").hidden = V.you < 0;
    if (V.you >= 0) { $("role").className = "role " + (isIt ? "it" : "run"); $("role").textContent = isIt ? "YOU ARE IT" : "RUNNER" }
    $("board").innerHTML = V.info.map((p, i) => ({ p, i })).sort((a, b) => b.p.score - a.p.score).map(({ p, i }) => `<div class="${i === V.it ? "it" : ""} ${i === V.you ? "me" : ""}"><i style="color:${esc(p.col)}">${i === V.it ? "◆ " : ""}${esc(p.name)}</i><b>${p.score}</b></div>`).join("");
    const playingMe = V.you >= 0 && me;
    $("bars").hidden = $("slot").hidden = !playingMe;
    if (playingMe) {
      const stt = CH[V.info[V.you].ch];
      $("bStam").style.width = me.stam + "%";
      $("lBatt").hidden = !isIt; $("bBatt").style.width = me.batt + "%";
      $("lMeter").hidden = !stt.meter || isIt; $("bMeter").style.width = me.meter + "%";
      $("lAb").hidden = !stt.ab || stt.ab === "super"; $("bAb").style.width = (100 - Math.min(100, me.abCd / (stt.ab === "shove" ? 360 : 540) * 100)) + "%";
      $("slotN").textContent = isIt ? (me.light ? "Light on" : "Light off") : me.item ? { fire: "Firecracker", lantern: "Lantern", cat: "Cat" }[me.item] : "empty";
      $("slotK").textContent = isIt ? (coarse() ? "LIGHT to switch" : "F to switch") : me.item ? (coarse() ? "USE to use" : "E to use") : "find a crate";
      $("aSpot").hidden = isIt || !me.seen || V.phase !== "play";
      $("aHiss").hidden = isIt || !me.hiss;
      $("blind").classList.toggle("on", isIt && me.blind > 0);
    } else { $("aSpot").hidden = $("aHiss").hidden = true; $("blind").classList.remove("on") }
    let b = "";
    if (V.paused) b = "PAUSED";
    else if (V.phase === "count") b = isIt ? `YOU ARE IT<small>count to ${Math.ceil((C.COUNT + C.ITWAIT - V.timer) / 60)} while everyone hides</small>` : V.you >= 0 ? `${Math.ceil((C.COUNT - V.timer) / 60)}<small>${esc(V.info[V.it].name)} is IT · hide!</small>` : `${mapOf(V.map).n.toUpperCase()}`;
    else if (V.phase === "play" && V.timer < 90 && isIt && me && me.frozen) b = `WAIT…<small>runners are hiding</small>`;
    else if (V.phase === "end") b = `TIME!<small>${esc(V.info[V.it].name)} was IT: −10</small>`;
    else if (V.phase === "over") b = `${esc(V.info[V.winner] ? V.info[V.winner].name : "")} WINS`;
    else if (V.phase === "play" && me && me.frozen && isIt) b = `TAGGED!<small>you're IT now</small>`;
    if (b !== lastBanner) { $("rbanner").innerHTML = b; lastBanner = b; if (b) $("live").textContent = $("rbanner").textContent }
    if (toastT && performance.now() > toastT) { $("toast").hidden = true; toastT = 0 }
  }
  function present(ev, V) {
    const me = V.you, nm = i => V.info[i] ? V.info[i].name : "?";
    const [k, a, b] = ev;
    if (k === "tag") { sfx(b === me ? "tagged" : "tag"); shake = b === me || a === me ? .4 : .15; toast(b === me ? `${nm(a)} tagged you: you're IT!` : a === me ? `You tagged ${nm(b)}! +5` : `${nm(a)} tagged ${nm(b)}`) }
    else if (k === "go") sfx("go");
    else if (k === "end") sfx("end");
    else if (k === "round") toast(`Round ${a}: ${mapOf(b).n}`);
    else if (k === "fall" && a === me) { sfx("fall"); toast("You fell! Climbing back up…") }
    else if (k === "zip" && a === me) sfx("zip");
    else if (k === "skyin" && a === me) sfx("sky");
    else if (k === "item" && a === me) { sfx("item"); toast(b === "battery" ? "Fresh battery!" : `Got a ${{ fire: "firecracker", lantern: "paper lantern", cat: "cat" }[b]}: press E`) }
    else if (k === "fire") { sfx("fire"); shake = .3; if (V.it === me && b) toast("BANG! Blinded!") }
    else if (k === "spot" && a === me) sfx("spot");
    else if (k === "super") sfx("super");
    else if (k === "shove" || k === "shoved") sfx("shove");
    else if (k === "brace" && V.it === me) toast(`${nm(a)} braced: you bounced off!`);
    else if (k === "cat" && a === me) toast("A cat follows you. It hisses when IT comes near.");
  }

  /* ================= sessions ================= */
  /* sess.kind: demo | solo | host | guest */
  let sess = null, acc = 0, lastT = performance.now(), hissT = 0;
  function startLocal(kind, seats, opts, me) {
    stopSession();
    const m = newMatch(seats, opts);
    sess = { kind, m, me, seats, opts, sent: [] };
    prevHeld = 0; keys.clear();
    if (kind !== "demo") { playing = true; show("pPlay") }
  }
  function startDemo() {
    const cs = cpuChars(4, []);
    startLocal("demo", cs.map((c, i) => ({ kind: "cpu", name: CH[c].n, ch: c, col: COLS[i] })), { map: MAPS[Math.floor(Math.random() * MAPS.length)].id, rounds: 1 }, -1);
  }
  function stopSession() { if (sess && sess.pingI) clearInterval(sess.pingI); sess = null; playing = false; keys.clear(); touchK.clear(); stickBits = 0 }
  function localView() {
    const m = sess.m;
    let seat = sess.me;
    if (seat < 0) seat = m.players.findIndex(p => p.seat !== m.it);   /* the demo: a runner's view sees everything */
    const V = viewFor(m, seat); V.paused = m.paused;
    if (sess.me < 0) V.you = -1;
    return V;
  }
  function localTick() {
    const m = sess.m, inputs = {};
    if (sess.me >= 0) inputs[sess.me] = readBits();
    if (sess.kind === "host") for (const g of room.H.inside()) if (g.seat >= 0 && m.players[g.seat] && m.players[g.seat].kind === "net") inputs[g.seat] = room.H.nextInput(g).b;
    if (m.paused) { if (sess.kind === "host") { for (const g of room.H.inside()) g.q.length = 0; if (m.tick % 6 === 0) sendSnap() } return }
    step(m, inputs);
    if (m.events.length) { const V = localView(); for (const e of m.events) present(e, V) }
    if (sess.kind === "host") { for (const e of m.events) sess.sent.push(e); if (m.tick % SNAP_EVERY === 0) sendSnap() }
    if (sess.me >= 0 && m.players[sess.me].hiss && performance.now() > hissT) { sfx("hiss"); hissT = performance.now() + 1600 }
    if (m.phase === "over" && m.timer === 0 && !sess.overShown && sess.kind !== "demo") { sess.overShown = true; setTimeout(onOver, 1500) }
    if (sess.kind === "demo" && m.phase === "over") startDemo();
  }

  /* ---------- host side ---------- */
  const r2 = v => Math.round(v * 100) / 100;
  function pack(V) {
    const P = p => p && [r2(p.x), r2(p.y), r2(p.z), r2(p.vx), r2(p.vy), r2(p.vz), r2(p.face), (p.ground ? 1 : 0) | (p.it ? 2 : 0) | (p.light ? 4 : 0) | (p.blind ? 8 : 0) | (p.stun ? 16 : 0) | (p.frozen ? 32 : 0) | (p.spot ? 64 : 0), p.st, p.ab];
    return { k: V.tick, ph: V.phase, tm: V.timer, rd: V.round, rs: V.rounds, mp: V.map, it: V.it, w: V.winner, p: V.players.map(P), gh: V.ghosts.map(q => [r2(q.x), r2(q.y), r2(q.z), r2(q.face)]), dk: V.decoys.map(q => [r2(q.x), r2(q.y), r2(q.z)]), cr: V.crates.map(x => x ? 1 : 0), inf: V.info, me: V.me };
  }
  function sendSnap() {
    const m = sess.m, ev = sess.sent; sess.sent = [];
    for (const g of room.H.inside()) {
      if (g.seat < 0) continue;
      const V = viewFor(m, g.seat), o = pack(V), p = m.players[g.seat];
      o.t = "s"; o.a = g.ack; o.pa = m.paused ? 1 : 0;
      /* everything needed to predict your own runner */
      o.self = { x: p.x, y: p.y, z: p.z, vx: p.vx, vy: p.vy, vz: p.vz, face: p.face, ground: p.ground, st: p.st, stT: p.stT, hold: p.hold, jbuf: p.jbuf, dj: p.dj, ix: p.ix, iz: p.iz, stam: p.stam, abT: p.abT, ab: p.ab, frozen: p.frozen, stun: p.stun, roof: p.roof, climb: p.climb || null };
      /* events only about what this player may know */
      o.ev = ev.filter(e => !(V.it === g.seat && (e[0] === "skyin" || e[0] === "sky" || e[0] === "zip" || e[0] === "back")));
      room.H.send(g, o);
    }
  }

  /* ---------- guest side ---------- */
  function startGuest(d) {
    stopSession();
    sess = { kind: "guest", me: d.you | 0, latest: null, prev: null, arr: 0, own: null, hist: [], seq: 0 };
    prevHeld = 0; playing = true; show("pPlay");
  }
  function unpack(d) {
    const P = a => Array.isArray(a) ? { x: +a[0] || 0, y: +a[1] || 0, z: +a[2] || 0, vx: +a[3] || 0, vy: +a[4] || 0, vz: +a[5] || 0, face: +a[6] || 0, ground: !!(a[7] & 1), it: !!(a[7] & 2), light: !!(a[7] & 4), blind: !!(a[7] & 8), stun: !!(a[7] & 16), frozen: !!(a[7] & 32), spot: !!(a[7] & 64), st: String(a[8] || ""), ab: String(a[9] || "") } : null;
    const info = (Array.isArray(d.inf) ? d.inf : []).map((x, i) => ({ name: N.cleanName(x && x.name), ch: chOk(x && x.ch), col: COLS.includes(x && x.col) ? x.col : COLS[i % COLS.length], score: +(x && x.score) || 0, tags: +(x && x.tags) || 0 }));
    const xyz = a => Array.isArray(a) ? { x: +a[0] || 0, y: +a[1] || 0, z: +a[2] || 0, face: +a[3] || 0 } : null;
    return {
      tick: +d.k || 0, phase: ["count", "play", "end", "over"].includes(d.ph) ? d.ph : "play", timer: +d.tm || 0, round: +d.rd || 0, rounds: +d.rs || 3, map: mapOf(d.mp).id, it: +d.it || 0, winner: +d.w, you: sess.me,
      players: (Array.isArray(d.p) ? d.p : []).map(P), ghosts: (Array.isArray(d.gh) ? d.gh : []).map(xyz).filter(Boolean), decoys: (Array.isArray(d.dk) ? d.dk : []).map(xyz).filter(Boolean),
      crates: (Array.isArray(d.cr) ? d.cr : []).map(x => !!x), info, me: d.me && typeof d.me === "object" ? d.me : {}, paused: !!d.pa
    };
  }
  function onSnap(d) {
    if (!sess || sess.kind !== "guest") return;
    const V = unpack(d); if (!V.players.length) return;
    sess.prev = sess.latest; sess.latest = V; sess.arr = performance.now();
    for (const e of Array.isArray(d.ev) ? d.ev : []) if (Array.isArray(e)) present(e, V);
    if (V.phase === "over" && !sess.overShown) { sess.overShown = true; setTimeout(() => onOverGuest(V), 1500) }
    /* own runner: take the host's word, then replay the inputs it hasn't seen yet */
    const s = d.self;
    if (s && typeof s === "object" && typeof d.a === "number") {
      if (!sess.own) sess.own = { seat: sess.me, ch: V.info[sess.me] ? V.info[sess.me].ch : "chrome", ai: {} };
      const o = sess.own;
      for (const k of ["x", "y", "z", "vx", "vy", "vz", "face", "stT", "hold", "jbuf", "dj", "ix", "iz", "stam", "abT", "frozen", "stun", "roof"]) o[k] = +s[k] || 0;
      o.ground = !!s.ground; o.st = String(s.st || ""); o.ab = String(s.ab || ""); o.climb = s.climb && typeof s.climb === "object" ? s.climb : null;
      sess.hist = sess.hist.filter(h => h.q > d.a);
      if (canPredict(o)) for (const h of sess.hist) movePlayer({ map: V.map, it: V.it }, o, h.b);
    }
  }
  const canPredict = o => (o.st === "" || o.st === "slide" || o.st === "climb") && !o.frozen && !o.stun;
  function guestTick() {
    const L = sess.latest; if (!L) return;
    if (L.paused) { readBits(); room.G.send({ t: "i", q: ++sess.seq, b: 0, v: L.tick }); sess.hist.push({ q: sess.seq, b: 0 }); return }
    const bits = readBits();
    sess.seq++;
    room.G.send({ t: "i", q: sess.seq, b: bits, v: L.tick });
    sess.hist.push({ q: sess.seq, b: bits }); if (sess.hist.length > 120) sess.hist.shift();
    const o = sess.own;
    if (o && canPredict(o) && L.phase !== "end" && L.phase !== "over") movePlayer({ map: L.map, it: L.it }, o, bits & ~(B.PUSE | B.PABIL | B.PLIGHT));
  }
  function guestView() {
    const L = sess.latest, P = sess.prev; if (!L) return null;
    const f = P ? Math.min(1, (performance.now() - sess.arr) / (TICK * SNAP_EVERY)) : 1;
    const lerp = (a, b) => a + (b - a) * f;
    const V = Object.assign({}, L);
    V.players = L.players.map((p, i) => {
      if (!p) return null;
      if (i === sess.me && sess.own && canPredict(sess.own)) { const o = sess.own; return Object.assign({}, p, { x: o.x, y: o.y, z: o.z, vx: o.vx, vz: o.vz, face: o.face, ground: o.ground, st: o.st }) }
      const q = P && P.players[i];
      return q ? Object.assign({}, p, { x: lerp(q.x, p.x), y: lerp(q.y, p.y), z: lerp(q.z, p.z) }) : p;
    });
    if (P && P.ghosts.length === L.ghosts.length) V.ghosts = L.ghosts.map((g, i) => ({ x: lerp(P.ghosts[i].x, g.x), y: lerp(P.ghosts[i].y, g.y), z: lerp(P.ghosts[i].z, g.z), face: g.face }));
    return V;
  }

  /* ================= main loops ================= */
  setInterval(() => {
    const now = performance.now(); acc += now - lastT; lastT = now;
    let n = 0;
    while (acc >= TICK && n < 8) { acc -= TICK; n++; if (!sess) continue; if (sess.kind === "guest") guestTick(); else localTick() }
    if (acc > TICK * 8) acc = 0;
  }, 4);
  let lastF = performance.now();
  function frame(now) {
    const dt = Math.min(.1, (now - lastF) / 1000); lastF = now;
    const V = !sess ? null : sess.kind === "guest" ? guestView() : localView();
    if (V) { draw(V, dt); hud(V) }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  /* ================= menus ================= */
  const panels = [...document.querySelectorAll(".deck .panel")];
  let ctlFrom = "pMenu";
  function show(id) {
    for (const p of panels) p.hidden = p.id !== id;
    document.body.classList.toggle("playing", id === "pPlay");
    if (id === "pControls") $("ctlBack").textContent = ctlFrom === "pPause" ? "Back to pause" : "Back";
  }
  document.addEventListener("click", e => {
    const g = e.target.closest("[data-go]"); if (!g) return;
    unlockAudio();
    const id = g.dataset.go;
    if (id === "pControls") ctlFrom = panels.find(p => !p.hidden).id;
    if (id === "pMenu" && sess && sess.kind !== "demo") { leave(); return }
    show(id);
    if (id === "pJoin") ($("joinCode").value ? $("pJoin").querySelector(".nameIn") : $("joinCode")).focus();
  });
  $("ctlBack").onclick = () => show(ctlFrom === "pPause" ? "pPause" : "pMenu");
  function seg(id) {
    const el = $(id);
    el.addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; el.querySelectorAll("button").forEach(x => x.setAttribute("aria-pressed", x === b)) });
    return () => el.querySelector("[aria-pressed=true]").dataset.v;
  }
  const soloCpu = seg("soloCpu"), soloRounds = seg("soloRounds"), soloMap = seg("soloMap"), hostRounds = seg("hostRounds"), hostMap = seg("hostMap"), hostFill = seg("hostFill");
  const nameIns = [...document.querySelectorAll(".nameIn")];
  nameIns.forEach(el => {
    el.value = store.get("name", "");
    el.addEventListener("input", () => { for (const o of nameIns) if (o !== el) o.value = el.value });
    el.addEventListener("change", () => { const v = el.value.trim() ? N.cleanName(el.value) : ""; for (const o of nameIns) o.value = v; store.set("name", v) });
  });
  const myName = () => N.cleanName(nameIns[0].value);
  /* characters: one picker on every screen where you might choose */
  let myCh = chOk(store.get("ch", "chrome"));
  function renderChars() {
    for (const box of document.querySelectorAll(".chpick")) {
      box.textContent = "";
      for (const [id, c] of Object.entries(CH)) {
        const b = document.createElement("button"); b.type = "button"; b.className = "chb"; b.setAttribute("aria-pressed", id === myCh); b.dataset.c = id;
        const h = document.createElement("b"); h.textContent = c.n; const p = document.createElement("small"); p.textContent = c.d; b.append(h, p); box.append(b);
      }
    }
  }
  renderChars();
  for (const box of document.querySelectorAll(".chpick")) box.onclick = e => { const b = e.target.closest("button[data-c]"); if (!b) return; myCh = chOk(b.dataset.c); store.set("ch", myCh); renderChars(); if (room && room.G) room.G.send({ t: "ch", c: myCh }); if (room && room.H) { renderRoom(); lobbyOut() } };

  $("soloGo").onclick = () => {
    const n = +soloCpu(), cs = cpuChars(n, [myCh]);
    const seats = [{ kind: "local", name: myName(), ch: myCh, col: COLS[0] }].concat(cs.map((c, i) => ({ kind: "cpu", name: "CPU " + CH[c].n, ch: c, col: COLS[i + 1] })));
    startLocal("solo", seats, { map: soloMap(), rounds: +soloRounds() }, 0);
  };

  function togglePause() {
    if (!sess || sess.kind === "demo") return;
    if (!$("pPause").hidden || (!$("pControls").hidden && ctlFrom === "pPause")) { resume(); return }
    if (sess.kind !== "guest") sess.m.paused = true;
    $("pauseP").textContent = sess.kind === "guest" ? "The game keeps going for the others while this menu is open." : sess.kind === "host" ? "The game is paused for everyone." : "";
    keys.clear(); touchK.clear(); stickBits = 0; show("pPause");
  }
  function resume() { if (sess && sess.kind !== "guest") sess.m.paused = false; prevHeld = heldBits(); show("pPlay") }
  $("pauseBtn").onclick = togglePause; $("resume").onclick = resume;
  $("quit").onclick = () => leave();
  function leave() {
    if (sess && sess.kind === "host") { closeRoom(); return }
    if (sess && sess.kind === "guest" && room) { room.G.leave(); room = null }
    stopSession(); startDemo(); show("pMenu");
  }
  function scoreTable(info, me) {
    const rows = info.map((p, i) => ({ p, i })).sort((a, b) => b.p.score - a.p.score);
    $("overT").innerHTML = `<tr><th></th><th>Player</th><th>Points</th><th>Tags</th></tr>` + rows.map(({ p, i }, k) => `<tr><td>${k + 1}</td><td><b style="color:${esc(p.col === "#ffffff" ? "#1d140c" : p.col)}">${esc(p.name)}</b>${i === me ? " (you)" : ""} <small>${esc(CH[p.ch].n)}</small></td><td>${Math.floor(p.score)}</td><td>${p.tags}</td></tr>`).join("");
    return rows;
  }
  function onOver() {
    if (!sess || !sess.m) return;
    const m = sess.m, info = viewFor(m, Math.max(0, sess.me)).info, rows = scoreTable(info, sess.me);
    $("overH").textContent = rows[0].i === sess.me ? "You win!" : `${rows[0].p.name} wins`;
    const row = $("overRow"); row.textContent = "";
    const btn = (t, cls, f) => { const b = document.createElement("button"); b.className = "btn " + cls; b.textContent = t; b.onclick = f; row.append(b) };
    if (sess.kind === "solo") { const seats = sess.seats, o = sess.opts; btn("▶︎ Rematch", "", () => startLocal("solo", seats, o, 0)); btn("Menu", "ghost", () => { stopSession(); startDemo(); show("pMenu") }) }
    if (sess.kind === "host") { btn("▶︎ Rematch", "", startMatch); btn("Back to the room", "ghost", backToRoom); btn("Close room", "red", closeRoom) }
    playing = false; show("pOver");
  }
  function onOverGuest(V) {
    const rows = scoreTable(V.info, sess.me);
    $("overH").textContent = rows[0].i === sess.me ? "You win!" : `${rows[0].p.name} wins`;
    $("overRow").textContent = "";
    const b = document.createElement("button"); b.className = "btn ghost"; b.textContent = "Leave"; b.onclick = () => leave(); $("overRow").append(b);
    const p = document.createElement("p"); p.className = "note"; p.textContent = "Waiting for the host: a rematch starts here automatically."; $("overRow").append(p);
    playing = false; show("pOver");
  }

  /* ---------- hosting ---------- */
  let room = null, reqQ = [];
  const peerOK = () => window.Peer || (N.DEV && new URLSearchParams(location.search).get("net") === "local");
  $("hostGo").onclick = () => {
    if (!peerOK()) { say($("hostMsg"), "Online play couldn't load. Check your connection or ad blocker and reload.", 0); return }
    say($("hostMsg"), "Opening a room…", 1);
    room = { opts: { map: hostMap(), rounds: +hostRounds() }, fill: +hostFill(), H: null };
    room.H = N.Host({
      onOpen(code) { const again = !!room.code; room.code = code; $("roomCode").textContent = N.fmtCode(code); if (!sess || sess.kind !== "host") show("pRoom"); renderRoom();
        say($("roomMsg"), again ? "New code ready. The old one no longer works; everyone inside stays." : "Room open. Send the code or link to your friends.", 1) },
      onError(msg) { say($("hostMsg"), msg, 0); say($("roomMsg"), msg, 0) },
      onRequest(g) { reqQ.push(g); sfx("join"); nextReq() },
      onAutoLock() { $("lock").checked = true; say($("roomMsg"), "Room locked after several declined requests. Unlock it, or make a new code, if you're expecting someone.", 0) },
      onChange() { renderRoom(); lobbyOut() },
      onMsg(g, d) { if (d.t === "ch" && typeof d.c === "string" && Object.prototype.hasOwnProperty.call(CH, d.c)) { g.ch = d.c; renderRoom(); lobbyOut() } },
      onGone(g) {
        reqQ = reqQ.filter(x => x !== g); if (curReq === g) closeReq();
        if (sess && sess.kind === "host" && g.seat >= 0 && sess.m.players[g.seat]) { sess.m.players[g.seat].kind = "cpu"; toast(`${g.name} left. The CPU takes over.`) }
        renderRoom(); lobbyOut();
      }
    });
    room.H.full = () => room.H.inside().length >= 5;
  };
  let curReq = null, reqTimer = 0;
  function nextReq() {
    if (curReq || !reqQ.length) return;
    curReq = reqQ.shift();
    if (room.H.inside().length >= 5) { room.H.decline(curReq, "The room is full."); curReq = null; nextReq(); return }
    $("reqName").textContent = curReq.name;
    let left = 60; $("reqT").textContent = left;
    reqTimer = setInterval(() => { left--; $("reqT").textContent = Math.max(0, left); if (left <= 0) closeReq() }, 1000);
    if (!$("req").open) $("req").showModal();
    $("reqNo").focus();
  }
  function closeReq() { clearInterval(reqTimer); curReq = null; if ($("req").open) $("req").close(); setTimeout(nextReq, 150) }
  $("reqYes").onclick = () => { const g = curReq; if (!g) return; if (room.H.inside().length >= 5) { room.H.decline(g, "The room is full."); closeReq(); return } if (room.H.allow(g)) say($("roomMsg"), `${g.name} joined.`, 1); closeReq(); renderRoom(); lobbyOut() };
  $("reqNo").onclick = () => { if (curReq) room.H.decline(curReq); closeReq() };
  $("req").addEventListener("cancel", e => { e.preventDefault(); $("reqNo").click() });
  const lineup = () => {
    const gs = room.H.inside(), people = [{ name: myName(), ch: myCh, kind: "host" }].concat(gs.map(g => ({ name: g.name, ch: chOk(g.ch), kind: "guest", g })));
    /* CPUs keep their characters between refreshes; one only changes if a person picks the same character */
    const cpus = Math.max(0, Math.min(6, room.fill) - people.length), taken = people.map(p => p.ch);
    room.cpus = (room.cpus || []).filter(c => !taken.includes(c));
    if (room.cpus.length < cpus) room.cpus = room.cpus.concat(cpuChars(cpus - room.cpus.length, taken.concat(room.cpus)));
    return people.concat(room.cpus.slice(0, cpus).map(c => ({ name: "CPU " + CH[c].n, ch: c, kind: "cpu" })));
  };
  function renderRoom() {
    if (!room || !room.H) return;
    const who = $("who"); who.textContent = "";
    const L = lineup();
    L.forEach((p, i) => {
      const l = document.createElement("li"), dot = document.createElement("span"), s = document.createElement("span"), sm = document.createElement("small");
      dot.className = "dot"; dot.style.background = COLS[i]; s.textContent = p.name + " "; sm.textContent = p.kind === "cpu" ? "fills a spot" : `${CH[p.ch].n}${p.kind === "host" ? " · you, host" : p.g && p.g.rtt ? ` · ${Math.round(p.g.rtt)} ms` : ""}`; s.append(sm); l.append(dot, s);
      if (p.g) { const k = document.createElement("button"); k.className = "x"; k.textContent = "Kick"; k.onclick = () => { room.H.kick(p.g); room.H.blocked.add(p.g.conn.peer) }; l.append(k) }
      who.append(l);
    });
    $("seatNote").textContent = `${L.length} players · ${room.opts.rounds} round${room.opts.rounds > 1 ? "s" : ""} · ${room.opts.map === "rotate" ? "all three maps" : mapOf(room.opts.map).n}${L.length < 2 ? " · you need at least one more player or CPU" : ""}`;
    $("startGo").disabled = L.length < 2;
  }
  function lobbyOut() {
    if (!room || !room.H) return;
    const L = lineup().map((p, i) => ({ name: p.name, ch: p.ch, cpu: p.kind === "cpu" ? 1 : 0, col: COLS[i] }));
    for (const g of room.H.inside()) room.H.send(g, { t: "lobby", players: L, opts: room.opts });
  }
  $("lock").onchange = e => { if (room) room.H.locked = e.target.checked };
  $("newCode").onclick = () => { if (!room) return; $("roomCode").textContent = "····-····"; room.H.rotate() };
  $("copyLink").onclick = () => copy(location.origin + location.pathname + "#join=" + room.code, "Invite link copied.");
  $("copyCode").onclick = () => copy(N.fmtCode(room.code), "Code copied.");
  function copy(t, ok) { (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(() => say($("roomMsg"), ok, 1), () => say($("roomMsg"), t, 1)) }
  $("startGo").onclick = startMatch;
  function startMatch() {
    if (!room) return;
    const L = lineup(); if (L.length < 2) return;
    const seats = L.map((p, i) => ({ kind: p.kind === "host" ? "local" : p.kind === "guest" ? "net" : "cpu", name: p.name, ch: p.ch, col: COLS[i] }));
    for (const g of room.H.inside()) { const i = L.findIndex(p => p.g === g); g.seat = i; g.q = []; g.last = 0; g.ack = 0 }
    room.H.inGame = true;
    for (const g of room.H.inside()) room.H.send(g, { t: "go", you: g.seat });
    startLocal("host", seats, room.opts, 0);
    sess.pingI = setInterval(() => room && room.H.ping(), 1000);
  }
  function backToRoom() { stopSession(); room.H.inGame = false; for (const g of room.H.inside()) { g.seat = -1; room.H.send(g, { t: "lobbyback" }) } startDemo(); show("pRoom"); renderRoom(); lobbyOut() }
  function closeRoom() { if (room && room.H) room.H.close(); room = null; reqQ = []; if ($("req").open) closeReq(); stopSession(); startDemo(); show("pMenu") }
  $("roomClose").onclick = closeRoom;
  setInterval(() => { if (room && room.H && !room.H.inGame && !$("pRoom").hidden) { room.H.ping(); renderRoom() } }, 2000);

  /* ---------- joining ---------- */
  $("joinCode").addEventListener("input", e => { const c = N.cleanCode(e.target.value); e.target.value = c.length > 4 ? N.fmtCode(c) : c });
  $("joinF").onsubmit = e => {
    e.preventDefault();
    const code = N.cleanCode($("joinCode").value);
    if (code.length !== 8) { say($("joinMsg"), "Room codes have 8 characters, like ABCD-EFGH.", 0); return }
    if (!peerOK()) { say($("joinMsg"), "Online play couldn't load. Check your connection or ad blocker and reload.", 0); return }
    for (const el of nameIns) el.dispatchEvent(new Event("change"));
    say($("joinMsg"), "Connecting…", 1);
    $("waitH").textContent = "Connecting…"; $("waitP").textContent = "Looking for the room."; $("gWho").textContent = "";
    show("pWait");
    room = { G: null };
    room.G = N.Guest({
      code, name: myName(),
      onWait() { $("waitH").textContent = "Waiting for the host…"; $("waitP").textContent = `The host has to let you in. They'll see you as "${myName()}".` },
      onMsg: guestMsg,
      onClose(why) { const wasIn = !!sess && sess.kind === "guest"; room = null; stopSession(); startDemo(); $("msgH").textContent = wasIn ? "Game over" : "Couldn't join"; $("msgP").textContent = why; show("pMsg") }
    });
  };
  function guestMsg(d) {
    if (d.t === "s") return onSnap(d);
    if (d.t === "lobby" && Array.isArray(d.players)) {
      if (!room.sentCh) { room.sentCh = 1; room.G.send({ t: "ch", c: myCh }) }
      if (sess && sess.kind === "guest") { stopSession(); startDemo() }
      $("waitH").textContent = "You're in!";
      const o = d.opts || {};
      $("waitP").textContent = `${(o.rounds | 0) || 3} rounds · ${o.map === "rotate" ? "all three maps" : mapOf(o.map).n}. Waiting for the host to start.`;
      const box = $("gWho"); box.textContent = "";
      d.players.slice(0, 6).forEach((p, i) => { const l = document.createElement("li"), dot = document.createElement("span"), s = document.createElement("span"); dot.className = "dot"; dot.style.background = COLS[i]; s.textContent = p.cpu ? `${N.cleanName(p.name)} (fills a spot)` : `${N.cleanName(p.name)} · ${CH[chOk(p.ch)].n}`; l.append(dot, s); box.append(l) });
      show("pWait"); return;
    }
    if (d.t === "lobbyback") { if (sess && sess.kind === "guest") { stopSession(); startDemo() } show("pWait"); return }
    if (d.t === "go") { if ((d.you | 0) < 0) { $("waitH").textContent = "Watching"; $("waitP").textContent = "The host didn't give you a spot this game."; return } startGuest(d) }
  }
  $("leaveRoom").onclick = () => { if (room && room.G) room.G.leave(); room = null; show("pMenu") };
  function say(el, t, ok) { el.className = "msg " + (ok ? "ok" : "err"); el.textContent = t }

  const jm = location.hash.match(/join=([0-9A-Za-z-]{8,9})/);
  startDemo();
  if (jm) { $("joinCode").value = N.fmtCode(N.cleanCode(jm[1])); show("pJoin"); history.replaceState(null, "", location.pathname + location.search) }
  else show("pMenu");
  /* read-only peek for automated tests, only on localhost */
  if (N.DEV) window.__rt = () => sess ? (sess.kind === "guest" ? { guest: true, view: sess.latest, own: sess.own } : { kind: sess.kind, m: sess.m }) : null;
  addEventListener("beforeunload", () => { if (room && room.H) room.H.close(); if (room && room.G) room.G.leave() });
})();
