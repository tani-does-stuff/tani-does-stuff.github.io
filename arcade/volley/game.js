/* Night Spike: input, the PSX scene, game sessions (demo, solo, host, guest) and the menus. */
(function () {
  "use strict";
  const { C, B, CH, DIRS, newMatch, step, movePlayer, steerAim, reach, computeHit, passTarget, assistBits, ballStep } = NS;
  const N = NSNet, X = window.PSX, T = X.T;
  const $ = id => document.getElementById(id);
  const LS = "tds.arcade.volley.";
  const chOk = c => Object.prototype.hasOwnProperty.call(NS.CH, c) ? c : "chrome";
  function cpuChars(n, not) { const ids = Object.keys(NS.CH).filter(c => c !== not), o = []; while (o.length < n) { const pool = ids.filter(c => !o.includes(c)); o.push((pool.length ? pool : ids)[Math.floor(Math.random() * (pool.length ? pool : ids).length)]) } return o }
  const store = { get(k, d) { try { const v = localStorage.getItem(LS + k); return v == null ? d : v } catch (_) { return d } }, set(k, v) { try { localStorage.setItem(LS + k, v) } catch (_) {} } };
  const STATES = ["serve", "play", "point", "over"];
  const TEAM = ["Lanterns", "Tide"];
  const TICK = 1000 / 60, INTERP = 7, SNAP_EVERY = 3;
  const coarse = () => matchMedia("(pointer:coarse)").matches;

  /* ================= input ================= */
  const keys = new Set(), touchK = new Set(), tapped = new Set();   /* tapped: pressed since the last tick, so a quick tap is never lost */
  const KM = { KeyA: "L", ArrowLeft: "L", KeyD: "R", ArrowRight: "R", KeyW: "U", ArrowUp: "U", KeyS: "D", ArrowDown: "D", Space: "JUMP", KeyJ: "HIT", Enter: "HIT", NumpadEnter: "HIT", KeyK: "SET", ShiftLeft: "SLIDE", ShiftRight: "SLIDE", KeyL: "SLIDE" };
  let playing = false, prevHeld = 0, padStart = false, stickBits = 0;
  const SLIDE_HELD = 1 << 20;   /* local only: the slide button is held (only the press is sent) */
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
  /* touch buttons: each finger tracked on its own */
  const fingers = new Map();
  document.querySelectorAll(".pad button").forEach(btn => {
    const k = btn.dataset.k;
    const up = e => { if (fingers.get(e.pointerId) === k) { fingers.delete(e.pointerId); if (![...fingers.values()].includes(k)) { touchK.delete(k); btn.classList.remove("on") } } };
    btn.addEventListener("pointerdown", e => { unlockAudio(); e.preventDefault(); try { btn.setPointerCapture(e.pointerId) } catch (_) {} fingers.set(e.pointerId, k); touchK.add(k); tapped.add(k); btn.classList.add("on") });
    btn.addEventListener("pointerup", up); btn.addEventListener("pointercancel", up); btn.addEventListener("lostpointercapture", up);
    btn.addEventListener("contextmenu", e => e.preventDefault());
  });
  /* touch joystick */
  const stick = $("stick"), knob = $("knob");
  let stickId = null;
  function stickMove(e) {
    const r = stick.getBoundingClientRect(), R = r.width / 2;
    let dx = (e.clientX - r.left - R) / R, dy = (e.clientY - r.top - R) / R;
    const n = Math.hypot(dx, dy); if (n > 1) { dx /= n; dy /= n }
    knob.style.transform = `translate(${dx * R * .55}px,${dy * R * .55}px)`;
    stickBits = (dx < -.38 ? B.L : dx > .38 ? B.R : 0) | (dy < -.38 ? B.U : dy > .38 ? B.D : 0);
  }
  stick.addEventListener("pointerdown", e => { unlockAudio(); e.preventDefault(); stickId = e.pointerId; try { stick.setPointerCapture(e.pointerId) } catch (_) {} stickMove(e) });
  stick.addEventListener("pointermove", e => { if (e.pointerId === stickId) stickMove(e) });
  const stickUp = e => { if (e.pointerId !== stickId) return; stickId = null; stickBits = 0; knob.style.transform = "" };
  stick.addEventListener("pointerup", stickUp); stick.addEventListener("pointercancel", stickUp); stick.addEventListener("lostpointercapture", stickUp);
  function heldBits() {
    let b = stickBits;
    const has = k => keys.has(k) || touchK.has(k) || tapped.has(k);
    if (has("L")) b |= B.L; if (has("R")) b |= B.R; if (has("U")) b |= B.U; if (has("D")) b |= B.D;
    if (has("JUMP")) b |= B.JUMP; if (has("HIT")) b |= B.HIT; if (has("SET")) b |= B.SET; if (has("SLIDE")) b |= SLIDE_HELD;
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    let start = false;
    for (const g of pads) {
      if (!g) continue;
      const bt = i => g.buttons[i] && g.buttons[i].pressed, ax = g.axes[0] || 0, ay = g.axes[1] || 0;
      if (ax < -.35 || bt(14)) b |= B.L; if (ax > .35 || bt(15)) b |= B.R;
      if (ay < -.35 || bt(12)) b |= B.U; if (ay > .35 || bt(13)) b |= B.D;
      if (bt(0)) b |= B.JUMP; if (bt(2) || bt(3)) b |= B.HIT; if (bt(1)) b |= B.SET; if (bt(4) || bt(5) || bt(7)) b |= SLIDE_HELD;
      if (bt(9)) start = true;
    }
    if (start && !padStart && playing) setTimeout(togglePause);
    padStart = start;
    return b;
  }
  /* read once per tick: held buttons plus "pressed this tick" edges */
  function readBits() {
    const h = $("pPlay").hidden ? 0 : heldBits();
    let b = h;
    if ((h & B.JUMP) && !(prevHeld & B.JUMP)) b |= B.PJUMP;
    if ((h & B.HIT) && !(prevHeld & B.HIT)) b |= B.PHIT;
    if ((h & B.SET) && !(prevHeld & B.SET)) b |= B.PSET;
    if ((h & SLIDE_HELD) && !(prevHeld & SLIDE_HELD)) b |= B.PSLIDE;
    prevHeld = h; tapped.clear();
    return (b & ~SLIDE_HELD) | (pro ? 0 : B.ASSIST);
  }

  /* ================= sound ================= */
  let pro = store.get("pro", "0") === "1";
  $("pro").checked = pro;
  $("pro").onchange = e => { pro = e.target.checked; store.set("pro", pro ? "1" : "0") };
  let AC = null, muted = store.get("mute", "0") === "1";
  $("mute").checked = muted;
  $("mute").onchange = e => { muted = e.target.checked; store.set("mute", muted ? "1" : "0") };
  function unlockAudio() { if (!AC) try { AC = new (window.AudioContext || window.webkitAudioContext)() } catch (_) {} if (AC && AC.state === "suspended") AC.resume() }
  function tone(f, d, type, vol, slide) {
    if (muted || !AC) return;
    const t = AC.currentTime, o = AC.createOscillator(), g = AC.createGain();
    o.type = type || "square"; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + d);
    g.gain.setValueAtTime(vol || .12, t); g.gain.exponentialRampToValueAtTime(.001, t + d);
    o.connect(g).connect(AC.destination); o.start(t); o.stop(t + d);
  }
  function noise(d, vol) {
    if (muted || !AC) return;
    const n = AC.sampleRate * d, buf = AC.createBuffer(1, n, AC.sampleRate), ch = buf.getChannelData(0);
    for (let i = 0; i < n; i++) ch[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const s = AC.createBufferSource(), g = AC.createGain(); g.gain.value = vol || .15; s.buffer = buf; s.connect(g).connect(AC.destination); s.start();
  }
  function sfx(k) {
    if (k === "dig") { noise(.07, .1); tone(200, .1, "square", .1, 150) }
    else if (k === "pass" || k === "free" || k === "roll") tone(260, .09, "square", .1, 180);
    else if (k === "set" || k === "tip") tone(520, .12, "triangle", .14, 700);
    else if (k === "spike") { noise(.12, .2); tone(140, .15, "square", .12, 60) }
    else if (k === "super") { noise(.2, .25); tone(110, .3, "square", .14, 40); [880, 1175, 1568].forEach((f, i) => setTimeout(() => tone(f, .1, "square", .08), 60 + i * 60)) }
    else if (k === "block") { noise(.08, .18); tone(220, .12, "square", .12, 110) }
    else if (k === "serve") tone(330, .1, "square", .1, 440);
    else if (k === "toss") tone(600, .06, "triangle", .08, 800);
    else if (k === "net") noise(.1, .08);
    else if (k === "point") { tone(660, .1, "square", .08); setTimeout(() => tone(880, .16, "square", .08), 90) }
    else if (k === "win") [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, .18, "square", .09), i * 120));
    else if (k === "join") tone(880, .1, "triangle", .12, 1320);
  }

  /* ================= the scene ================= */
  const canvas = $("gl"), R3 = new T.WebGLRenderer({ canvas, antialias: false });
  R3.setPixelRatio(1);
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(38, 16 / 9, .1, 120);
  scene.background = new T.Color(0x0a1210); scene.fog = new T.Fog(0x0a1210, 22, 48);
  const IH = 320;
  function fit() { const r = canvas.parentElement.getBoundingClientRect(), a = Math.max(.5, r.width / Math.max(1, r.height)); R3.setSize(Math.round(IH * a), IH, false); cam.aspect = a; cam.updateProjectionMatrix() }
  new ResizeObserver(fit).observe(canvas.parentElement); fit();
  X.bayer($("dith"), .35);
  const rnd = X.rng(11);
  scene.add(new T.AmbientLight(0x7d8aa0, .8));
  const sun = new T.DirectionalLight(0xffdcae, .6); sun.position.set(4, 10, 8); scene.add(sun);
  const lampA = new T.PointLight(0xff7a40, 1.2, 16); lampA.position.set(-6, 5, -2); scene.add(lampA);
  const lampB = new T.PointLight(0x7ab8ff, .9, 16); lampB.position.set(6, 5, -2); scene.add(lampB);
  /* sand and court */
  const sand = X.tex([64, 64], (x, w, h) => { x.fillStyle = "#b8925a"; x.fillRect(0, 0, w, h); for (let i = 0; i < 260; i++) { x.fillStyle = rnd() < .5 ? "#a3804c" : "#c9a66c"; x.fillRect(rnd() * w | 0, rnd() * h | 0, 2, 1) } }, [14, 9]);
  const ground = new T.Mesh(new T.PlaneGeometry(56, 36, 28, 18), X.mat({ map: sand })); ground.rotation.x = -Math.PI / 2; ground.position.z = -4; scene.add(ground);
  /* markings lying on the sand: a depth bias keeps them on top of it at low camera angles (the PSX snapping
     shifts big ground triangles by a pixel, which is centimetres of depth when the court is seen edge-on) */
  const DECAL = { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 };
  const lineM = X.basic(Object.assign({ color: 0xf6ecd0 }, DECAL));
  const line = (w, d, x, z) => { const m = new T.Mesh(new T.BoxGeometry(w, .02, d), lineM); m.position.set(x, .01, z); scene.add(m) };
  line(16.1, .1, 0, C.HW); line(16.1, .1, 0, -C.HW); line(.1, 8.1, -C.HL, 0); line(.1, 8.1, C.HL, 0);
  /* sea, sky, stalls, lanterns */
  const sea = new T.Mesh(new T.PlaneGeometry(90, 30), X.basic({ color: 0x0d2a3a })); sea.rotation.x = -Math.PI / 2; sea.position.set(0, -.02, -36); scene.add(sea);
  const starG = new T.BufferGeometry(), sp = [];
  for (let i = 0; i < 200; i++) sp.push((rnd() - .5) * 90, 8 + rnd() * 18, -40 - rnd() * 6);
  starG.setAttribute("position", new T.Float32BufferAttribute(sp, 3));
  scene.add(new T.Points(starG, new T.PointsMaterial({ color: 0xd9f5c9, size: 2, sizeAttenuation: false })));
  const STALL = [0xd8321f, 0xf2c23a, 0x2a8fd8, 0x1f5a3a, 0xb8206a];
  for (let i = -6; i <= 6; i++) {
    const c = STALL[(i + 6) % STALL.length], x = i * 3.6, z = -12;
    const body = new T.Mesh(new T.BoxGeometry(3, 2.4, 1.8), X.mat({ color: 0x2a1d12 })); body.position.set(x, 1.2, z); scene.add(body);
    const awn = new T.Mesh(new T.BoxGeometry(3.3, .18, 2.2), X.mat({ color: c })); awn.position.set(x, 2.6, z + .3); awn.rotation.x = .25; scene.add(awn);
    const glow = new T.Mesh(new T.PlaneGeometry(2.4, 1.3), X.basic({ color: rnd() < .7 ? 0xffd27a : 0x3a463e })); glow.position.set(x, 1.3, z + .97); scene.add(glow);
  }
  const LAN = [0xd8321f, 0xf2c23a, 0xff8a3a, 0xb8206a];
  for (const [z, y0] of [[-7, 5.6], [-10, 6.2]]) for (let i = 0; i <= 30; i++) {
    const x = -16 + i * (32 / 30), y = y0 - .9 * Math.cos((x / 16) * Math.PI / 2);
    const l = new T.Mesh(new T.BoxGeometry(.26, .32, .26), X.basic({ color: LAN[i % LAN.length] })); l.position.set(x, y, z); scene.add(l);
  }
  /* net, posts, antennas */
  const netT = X.tex([32, 32], (x, w, h) => { x.clearRect(0, 0, w, h); x.fillStyle = "rgba(240,235,220,.9)"; for (let i = 0; i < w; i += 4) { x.fillRect(i, 0, 1, h); x.fillRect(0, i, w, 1) } }, [9, 1]);
  const net = new T.Mesh(new T.PlaneGeometry(9, C.NETB), new T.MeshBasicMaterial({ map: netT, transparent: true, alphaTest: .4, side: T.DoubleSide }));
  net.rotation.y = Math.PI / 2; net.position.set(0, C.NETH - C.NETB / 2, 0); scene.add(net);
  const band = new T.Mesh(new T.BoxGeometry(.08, .12, 9.6), X.basic({ color: 0xf6ecd0 })); band.position.set(0, C.NETH - .06, 0); scene.add(band);
  const low = new T.Mesh(new T.BoxGeometry(.05, .05, 9.6), X.basic({ color: 0xc8bfa8 })); low.position.set(0, C.NETH - C.NETB, 0); scene.add(low);
  const cl = new T.Mesh(new T.BoxGeometry(.12, .02, 8.1), lineM); cl.position.set(0, .01, 0); scene.add(cl);
  for (const z of [-4.9, 4.9]) { const p = new T.Mesh(new T.BoxGeometry(.12, C.NETH + .15, .12), X.mat({ color: 0x5d6366 })); p.position.set(0, (C.NETH + .15) / 2, z); scene.add(p) }
  const antT = X.tex([4, 16], (x, w, h) => { for (let i = 0; i < h; i += 2) { x.fillStyle = (i / 2) % 2 ? "#f6ecd0" : "#d8321f"; x.fillRect(0, i, w, 2) } });
  for (const z of [-C.ANT, C.ANT]) { const a = new T.Mesh(new T.BoxGeometry(.04, 1.8, .04), X.basic({ map: antT })); a.position.set(0, C.NETH - C.NETB + .9, z); scene.add(a) }
  /* ball, shadow, landing ring */
  const ballT = X.tex([32, 16], (x, w, h) => { x.fillStyle = "#fff6dc"; x.fillRect(0, 0, w, h); x.fillStyle = "#f2c23a"; x.fillRect(0, 5, w, 3); x.fillStyle = "#2a8fd8"; x.fillRect(0, 10, w, 2) });
  const ball = new T.Mesh(new T.IcosahedronGeometry(.17, 1), X.mat({ map: ballT })); scene.add(ball);
  const shadowM = new T.MeshBasicMaterial(Object.assign({ color: 0, transparent: true, opacity: .35, depthWrite: false }, DECAL));
  const mkShadow = r => { const s = new T.Mesh(new T.CircleGeometry(r, 10), shadowM); s.rotation.x = -Math.PI / 2; s.position.y = .015; scene.add(s); return s };
  const ballSh = mkShadow(.18);
  /* landing marker: a target in the colour of the side it's coming down on, a ring that closes in as the
     ball arrives, a thin post up to the ball's height, and a dotted line along the rest of its flight */
  const mk = new T.Group(); scene.add(mk);
  const flat = (geo, c, o) => { const m = new T.Mesh(geo, new T.MeshBasicMaterial(Object.assign({ color: c, transparent: true, opacity: o, depthWrite: false, side: T.DoubleSide }, DECAL))); m.rotation.x = -Math.PI / 2; mk.add(m); return m };
  const mkFill = flat(new T.CircleGeometry(.5, 24), 0xffffff, .22), mkRing = flat(new T.RingGeometry(.44, .56, 28), 0xffffff, .95), mkDot = flat(new T.CircleGeometry(.11, 12), 0xffffff, 1);
  const mkTime = flat(new T.RingGeometry(.92, 1, 32), 0xffffff, .85);
  mk.position.y = .03;
  const pathN = 28, pathG = new T.BufferGeometry(); pathG.setAttribute("position", new T.Float32BufferAttribute(new Float32Array(pathN * 3), 3));
  const pathM = new T.PointsMaterial({ color: 0xf6ecd0, size: 4, sizeAttenuation: false, transparent: true, opacity: .9, depthTest: false });
  const path = new T.Points(pathG, pathM); path.renderOrder = 4; scene.add(path);
  const TEAMC = [new T.Color(0xff6a50), new T.Color(0x6cc0ff)];
  /* my crosshair on the other half while I attack or serve */
  const cross = new T.Group(); scene.add(cross); cross.position.y = .04;
  const cm = new T.MeshBasicMaterial(Object.assign({ color: 0xf2c23a, transparent: true, opacity: .95, depthWrite: false, side: T.DoubleSide }, DECAL));
  const cring = new T.Mesh(new T.RingGeometry(.42, .54, 24), cm); cring.rotation.x = -Math.PI / 2; cross.add(cring);
  for (const [w, d] of [[1.5, .09], [.09, 1.5]]) { const bar = new T.Mesh(new T.PlaneGeometry(w, d), cm); bar.rotation.x = -Math.PI / 2; cross.add(bar) }
  /* an opponent winding up: a rough zone where they're aiming */
  const zone = new T.Mesh(new T.CircleGeometry(1.4, 24), new T.MeshBasicMaterial(Object.assign({ color: 0xffffff, transparent: true, opacity: .16, depthWrite: false, side: T.DoubleSide }, DECAL)));
  zone.rotation.x = -Math.PI / 2; zone.position.y = .025; scene.add(zone);
  /* where my pass (J) and set (K) would go */
  const prev = ["pass", "set"].map((k, i) => { const g = new T.Group(); scene.add(g); g.position.y = .035;
    const m = new T.MeshBasicMaterial(Object.assign({ color: i ? 0xf2c23a : 0xf6ecd0, transparent: true, opacity: .8, depthWrite: false, side: T.DoubleSide }, DECAL));
    const r = new T.Mesh(new T.RingGeometry(.2, .28, 16), m); r.rotation.x = -Math.PI / 2; g.add(r);
    const lab = (() => { const c = document.createElement("canvas"); c.width = 32; c.height = 32; const x = c.getContext("2d"); x.fillStyle = i ? "#f2c23a" : "#f6ecd0"; x.font = "bold 26px Archivo, Arial"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText(i ? "K" : "J", 16, 17);
      const t = new T.CanvasTexture(c); t.magFilter = t.minFilter = T.NearestFilter; const s = new T.Sprite(new T.SpriteMaterial({ map: t, transparent: true, depthTest: false })); s.scale.set(.42, .42, 1); s.position.y = .45; s.renderOrder = 6; return s })();
    g.add(lab); return g });
  /* players: chunky low-poly figures, about 1.9 m tall */
  const SKIN = [0xf1c7a0, 0x8d5a3b, 0xd9a273, 0x5e3a24, 0xe8b48c, 0xb87850];
  const SHIRT = [[0xd8321f, 0x7a1a10], [0x2a8fd8, 0x16466e]], HAIR = [0x1d140c, 0x3a2414, 0xf2c23a, 0x6b3d1e];
  const figs = [];
  function nameTag(text, you, team) {
    const c = document.createElement("canvas"); c.width = 160; c.height = 32;
    const x = c.getContext("2d"); x.imageSmoothingEnabled = false;
    x.font = "bold 18px Archivo, Arial, sans-serif"; x.textAlign = "center"; x.textBaseline = "middle";
    const w = Math.min(156, x.measureText(text).width + 16);
    x.fillStyle = you ? "#f2c23a" : "rgba(7,17,11,.8)"; x.fillRect(80 - w / 2, 4, w, 24);
    x.fillStyle = you ? "#1d140c" : (team ? "#8cc8ff" : "#ff8a70"); x.fillText(text, 80, 17);
    const t = new T.CanvasTexture(c); t.magFilter = t.minFilter = T.NearestFilter;
    const s = new T.Sprite(new T.SpriteMaterial({ map: t, depthTest: false, transparent: true })); s.scale.set(1.9, .38, 1); s.renderOrder = 5; return s;
  }
  /* each character has its own build: c = character id */
  function makeFig(seat, team, name, you, c) {
    const g = new T.Group(), body = new T.Group(), sh = SHIRT[team], m = c => X.mat({ color: c });
    const monkey = c === "bonzo", fur = 0x6b4220;
    let skin = monkey ? fur : SKIN[(seat * 3 + 1) % SKIN.length];
    const W = c === "hammer" ? 1.22 : c === "wall" ? 1.12 : 1, armL = monkey ? .36 : .27;
    const legs = [-1, 1].map(s => { const p = new T.Group(); p.position.set(0, .3, s * .06); const l = new T.Mesh(new T.BoxGeometry(.09, .3, .09), m(monkey ? fur : SKIN[seat % SKIN.length])); l.position.y = -.15; p.add(l); body.add(p); return p });
    const shorts = new T.Mesh(new T.BoxGeometry(.24, .13, .2 * W), m(sh[1])); shorts.position.y = .34; body.add(shorts);
    const torso = new T.Mesh(new T.BoxGeometry(.26, .27, .2 * W), m(monkey ? fur : sh[0])); torso.position.y = .53; body.add(torso);
    if (monkey) { const vest = new T.Mesh(new T.BoxGeometry(.27, .14, .21), m(sh[0])); vest.position.y = .58; body.add(vest) }
    const head = new T.Mesh(new T.BoxGeometry(.2, .2, .2), c === "chrome" ? X.mat({ color: 0xf6d3b0, emissive: new T.Color(0x5a3a22) }) : m(skin)); head.position.y = .77; body.add(head);
    if (c === "chrome") { const glint = new T.Mesh(new T.BoxGeometry(.08, .012, .08), X.basic({ color: 0xffffff })); glint.position.set(.02, .876, -.03); body.add(glint) }
    else if (monkey) {
      const face = new T.Mesh(new T.BoxGeometry(.03, .13, .14), m(0xd9a273)); face.position.set(.1, .75, 0); body.add(face);
      for (const s of [-1, 1]) { const ear = new T.Mesh(new T.BoxGeometry(.05, .08, .05), m(0xd9a273)); ear.position.set(0, .8, s * .13); body.add(ear) }
      const tail = new T.Group(); tail.position.set(-.11, .36, 0); body.add(tail);
      const t1 = new T.Mesh(new T.BoxGeometry(.04, .04, .24), m(fur)); t1.rotation.y = Math.PI / 2; t1.position.x = -.1; t1.rotation.z = .5; tail.add(t1);
      const t2 = new T.Mesh(new T.BoxGeometry(.04, .16, .04), m(fur)); t2.position.set(-.21, .08, 0); tail.add(t2);
    } else if (c === "silk") {
      const hair = new T.Mesh(new T.BoxGeometry(.22, .07, .22), m(HAIR[seat % HAIR.length])); hair.position.set(-.01, .88, 0); body.add(hair);
      const band = new T.Mesh(new T.BoxGeometry(.215, .03, .215), m(0xf6ecd0)); band.position.y = .84; body.add(band);
    } else if (c === "rookie") {
      const cap = new T.Mesh(new T.BoxGeometry(.22, .06, .22), m(sh[0])); cap.position.y = .89; body.add(cap);
      const peak = new T.Mesh(new T.BoxGeometry(.1, .02, .16), m(sh[0])); peak.position.set(.14, .87, 0); body.add(peak);
    } else if (c === "wall") {
      const hair = new T.Mesh(new T.BoxGeometry(.21, .1, .21), m(HAIR[seat % HAIR.length])); hair.position.set(0, .9, 0); body.add(hair);
    } else {
      const hair = new T.Mesh(new T.BoxGeometry(.22, .07, .22), m(HAIR[seat % HAIR.length])); hair.position.set(-.01, .88, 0); body.add(hair);
    }
    const eye = new T.Mesh(new T.BoxGeometry(.02, .04, .1), X.basic({ color: 0x1d140c })); eye.position.set(monkey ? .117 : .1, .79, 0); body.add(eye);
    const arms = [-1, 1].map(s => { const p = new T.Group(); p.position.set(0, .64, s * .14 * W); const a = new T.Mesh(new T.BoxGeometry(.07 * W, armL, .07 * W), m(skin)); a.position.y = -armL / 2; p.add(a); body.add(p); return p });
    body.scale.setScalar(c === "wall" ? 2.2 : c === "rookie" ? 1.95 : 2.05); g.add(body);
    const tag = nameTag(name, you, team); tag.position.y = 2.45; g.add(tag);
    /* the Rookie's super meter, over his head */
    let meter = null;
    if (c === "rookie") {
      const bg = new T.Sprite(new T.SpriteMaterial({ color: 0x000000, depthTest: false })); bg.scale.set(1.24, .16, 1); bg.position.y = 2.18; bg.renderOrder = 5; g.add(bg);
      const fill = new T.Sprite(new T.SpriteMaterial({ color: 0x5bd1ff, depthTest: false })); fill.center.set(0, .5); fill.scale.set(.01, .1, 1); fill.position.set(-.59, 2.18, 0); fill.renderOrder = 6; g.add(fill);
      meter = fill;
    }
    const shadow = mkShadow(.38);
    scene.add(g);
    return { g, body, legs, arms, shadow, meter, phase: rnd() * 6 };
  }
  function setFigs(players, me) {
    for (const f of figs) { scene.remove(f.g); scene.remove(f.shadow) }
    figs.length = 0;
    players.forEach((p, i) => figs.push(makeFig(i, p.team, p.name, i === me, p.ch)));
  }
  let shake = 0, camX = 0;
  const v3 = new T.Vector3();
  /* where will the ball land (for the ring on the sand) */
  function landing(b) {
    const s = { x: b.x, y: b.y, z: b.z, vx: b.vx || 0, vy: b.vy || 0, vz: b.vz || 0 }, pts = [];
    for (let i = 1; i < 300; i++) {
      const r = ballStep(s);
      if (i % 2 === 0) pts.push(s.x, s.y, s.z);
      if (r === "ground") return { x: s.x, z: s.z, t: i, pts };
      if (r === "antenna" || r === "under") return null;
    }
    return null;
  }
  function draw(V, dt) {
    V.players.forEach((p, i) => {
      const f = figs[i]; if (!f) return;
      f.g.position.set(p.x, p.y, p.z);
      f.body.rotation.y = -p.face;
      const sp = Math.hypot(p.vx, p.vz);
      f.phase += dt * Math.min(1, sp / 5) * 14;
      const run = p.ground ? Math.sin(f.phase) * .7 * Math.min(1, sp / 5) : 0;
      f.legs[0].rotation.z = run + (p.ground ? 0 : .5); f.legs[1].rotation.z = -run + (p.ground ? 0 : -.3);
      const up = p.swing ? (p.ground ? 1.6 : 2.9) : (p.ground ? 0 : p.aim && p.aim.on ? 2.3 : 1.2);   // arm cocked while lining up an attack
      f.arms.forEach((a, k) => { a.rotation.z += ((up ? up : (k ? -run : run) * .6) - a.rotation.z) * .45 });
      /* sliding / lying on the sand: tip the whole body forward */
      const lie = p.slide ? 1.25 : 0;
      f.body.rotation.z += (-lie - f.body.rotation.z) * .35;
      f.body.position.y += ((p.slide ? .22 : 0) - f.body.position.y) * .35;
      if (p.slide) { f.arms.forEach(a => { a.rotation.z = 2.9 }); f.legs.forEach(l => { l.rotation.z = 0 }) }
      if (f.meter) {
        const k = Math.max(0, Math.min(100, p.meter || 0)) / 100;
        f.meter.scale.x = Math.max(.01, 1.18 * k);
        f.meter.material.color.setHex(k >= 1 ? (Math.floor(performance.now() / 120) % 2 ? 0xffe14d : 0xff4d8a) : 0x5bd1ff);
      }
      f.shadow.position.set(p.x, .015, p.z); f.shadow.scale.setScalar(Math.max(.4, 1 - p.y / 3));
    });
    ball.position.set(V.ball.x, V.ball.y, V.ball.z);
    ball.rotation.z -= (V.ball.vx || 0) * dt * .8; ball.rotation.x += (V.ball.vz || 0) * dt * .8;
    ballSh.position.set(V.ball.x, .015, V.ball.z); ballSh.scale.setScalar(Math.max(.3, 1 - V.ball.y / 8));
    const L = V.state === "play" && V.ball.y > .4 ? landing(V.ball) : null;
    mk.visible = path.visible = !!L;
    if (L) {
      mk.position.x = L.x; mk.position.z = L.z;
      const c = TEAMC[L.x < 0 ? 0 : 1];
      for (const o of [mkFill, mkRing, mkDot, mkTime]) o.material.color.copy(c);
      /* the outer ring closes in on the target as the ball comes down */
      const k = Math.min(1, L.t / 70); mkTime.scale.setScalar(.55 + k * 1.1); mkTime.material.opacity = .9 - k * .5;
      mkRing.scale.setScalar(1 + Math.sin(performance.now() / 120) * .06);
      /* dotted path: spread the predicted points evenly over the dots */
      const arr = pathG.attributes.position.array, n = L.pts.length / 3;
      for (let i = 0; i < pathN; i++) { const j = Math.min(n - 1, Math.floor(i * n / pathN)) * 3; arr[i * 3] = L.pts[j]; arr[i * 3 + 1] = L.pts[j + 1]; arr[i * 3 + 2] = L.pts[j + 2] }
      pathG.attributes.position.needsUpdate = true; pathM.color.copy(c).lerp(new T.Color(0xffffff), .45);
    }
    /* crosshair, opponent's aim zone, pass and set previews */
    const meP = V.me >= 0 ? V.players[V.me] : null;
    cross.visible = !!(meP && meP.aim && meP.aim.on);
    if (cross.visible) { cross.position.x = meP.aim.x; cross.position.z = meP.aim.z; cross.rotation.y = performance.now() / 900 }
    const foe = V.players.find(p => p.aim && p.aim.on && !p.ground && (!meP || p.team !== meP.team));
    zone.visible = !!foe && V.state === "play";
    if (zone.visible) { zone.position.x = foe.aim.x; zone.position.z = foe.aim.z; zone.material.color.copy(TEAMC[foe.team]) }
    const showPrev = meP && meP.ground && V.state === "play" && L && (L.x < 0) === (meP.team === 0) && (V.touchTeam !== meP.team || V.touches < 2);
    prev.forEach((g, i) => {
      g.visible = !!showPrev;
      if (!showPrev) return;
      const t = passTarget({ players: V.players.map((p, k) => ({ seat: k, team: p.team, x: p.x, z: p.z })) }, { seat: V.me, team: meP.team, x: meP.x, z: meP.z }, i ? "set" : "pass", 1);
      g.position.x = t.x; g.position.z = t.z;
    });
    camX += (V.ball.x * .25 - camX) * Math.min(1, dt * 2.5);
    shake *= Math.pow(.02, dt);
    /* very wide screens (phones held sideways) put the court higher, clear of the thumb controls */
    const wide = cam.aspect > 1.95;
    cam.position.set(camX + (Math.random() - .5) * shake, (wide ? 8.6 : 7.6) + (Math.random() - .5) * shake, wide ? 14.2 : 15.2);
    cam.lookAt(camX * .7, wide ? -1.3 : .9, -.4);
    R3.render(scene, cam);
    v3.copy(ball.position).project(cam);
    const ob = $("offb");
    if (v3.y > 1.02) { ob.style.display = "block"; ob.style.left = Math.max(3, Math.min(97, (v3.x + 1) * 50)) + "%" } else ob.style.display = "none";
  }

  /* ================= HUD ================= */
  let lastBanner = "", toastT = 0;
  function hud(V) {
    $("sL").textContent = V.score[0]; $("sR").textContent = V.score[1]; $("sTo").textContent = "to " + V.target;
    const dots = t => V.state === "play" && V.touchTeam === t && V.touches <= 3 && V.lastKind !== "serve" ? "●".repeat(V.touches) + "○".repeat(3 - V.touches) : "";
    $("dL").textContent = dots(0); $("dR").textContent = dots(1);
    let b = "";
    const mp = V.score.some((s, t) => s >= V.target - 1 && s > V.score[1 - t]);
    const why = { In: "IN", Out: "OUT", "Double touch": "DOUBLE TOUCH", "Four touches": "FOUR TOUCHES", "Outside the antenna": "OUTSIDE THE ANTENNA", "Under the net": "UNDER THE NET" }[V.why] || "";
    if (V.paused) b = "PAUSED";
    else if (V.state === "over") b = `${TEAM[V.winner].toUpperCase()} WIN<small>${V.score[0]} – ${V.score[1]}</small>`;
    else if (V.state === "point") b = `${why}<small>point ${TEAM[V.lastPoint] || ""}</small>`;
    else if (V.state === "serve" && V.server === V.me) b = V.held ? `YOUR SERVE<small>${coarse() ? "Tap" : "Press"} HIT to toss${mp ? " · match point" : ""}</small>` : `<small>HIT again while the ball is up</small>`;
    else if (V.state === "serve" && V.timer < 90 && mp) b = "MATCH POINT";
    if (V.demo && !/WIN/.test(b)) b = V.state === "point" ? b : "";
    if (b !== lastBanner) { $("banner").innerHTML = b; lastBanner = b; if (b) $("live").textContent = $("banner").textContent }
    $("cL").textContent = V.cornerL || ""; $("cR").textContent = V.cornerR || "";
    if (toastT && performance.now() > toastT) { $("toast").hidden = true; toastT = 0 }
    if (gradeT && performance.now() > gradeT) { $("grade").hidden = true; gradeT = 0 }
  }
  function toast(t, ms) { $("toast").textContent = t; $("toast").hidden = false; toastT = performance.now() + (ms || 3500) }
  let gradeT = 0;
  function showGrade(g) {
    if (!g) return;
    const el = $("grade"); el.textContent = g; el.className = "grade " + g.toLowerCase(); el.hidden = false; gradeT = performance.now() + 900;
  }
  function present(ev, me) {
    if (ev[0] === "hit") { sfx(ev[2]); if (ev[2] === "spike" || ev[2] === "block") shake = .18; if (ev[2] === "super") { shake = .45; showGrade("SUPER") } else if (ev[1] === me && ev[3]) showGrade(ev[3]) }
    else if (ev[0] === "toss") sfx("toss");
    else if (ev[0] === "net") sfx("net");
    else if (ev[0] === "pt") sfx("point");
    else if (ev[0] === "win") sfx("win");
  }

  /* ================= sessions ================= */
  /* sess.kind: demo | solo | host | guest */
  let sess = null, acc = 0, lastT = performance.now();
  const viewOf = (m, extra) => Object.assign({
    ball: m.ball, held: m.ball.held, players: m.players, score: m.score, target: m.target, state: m.state, timer: m.timer, server: m.server,
    touches: m.touches, touchTeam: m.touchTeam, lastKind: m.lastKind, winner: m.winner, lastPoint: m.lastPoint, why: m.why, paused: m.paused
  }, extra);
  function startLocal(kind, seats, target, me) {
    stopSession();
    const m = newMatch(seats, target);
    sess = { kind, m, me, seats, sent: [] };
    setFigs(m.players, kind === "demo" ? -1 : me);
    prevHeld = 0; keys.clear();
    if (kind !== "demo") { playing = true; show("pPlay") }
  }
  function startDemo() { const cs = cpuChars(4); startLocal("demo", [0, 0, 1, 1].map((t, i) => ({ team: t, kind: "cpu", name: CH[cs[i]].n, ch: cs[i] })), 7, -1) }
  function stopSession() { if (sess && sess.pingI) clearInterval(sess.pingI); sess = null; playing = false; keys.clear(); touchK.clear(); stickBits = 0 }
  function localTick() {
    const m = sess.m, inputs = {};
    if (sess.me >= 0) inputs[sess.me] = { b: readBits(), seen: 1e9 };
    if (sess.kind === "host") for (const g of room.H.inside()) if (g.seat >= 0 && m.players[g.seat] && m.players[g.seat].kind === "net") {
      const x = room.H.nextInput(g);
      inputs[g.seat] = { b: x.b, seen: x.stale ? 1e9 : x.seen };
    }
    /* paused: inputs that arrive are thrown away, so nothing happens on resume */
    if (m.paused) { if (sess.kind === "host") { for (const g of room.H.inside()) g.q.length = 0; sendSnap() } return step(m, inputs) }   /* sendSnap throttles itself while paused */
    step(m, inputs);
    for (const e of m.events) { present(e, sess.me); if (sess.kind === "host") sess.sent.push([m.tick, ...e]) }
    if (sess.kind === "host" && m.tick % SNAP_EVERY === 0) sendSnap();
    if (m.state === "over" && m.timer === 1 && sess.kind !== "demo") onOver();
    if (sess.kind === "demo" && m.state === "over" && m.timer > 240) startDemo();
  }

  /* ---------- host side ---------- */
  const r2 = v => Math.round(v * 100) / 100;
  let pauseSnapT = 0;
  function sendSnap() {
    const m = sess.m;
    if (m.paused) { const t = performance.now(); if (t - pauseSnapT < 100) return; pauseSnapT = t }
    const ev = sess.sent; sess.sent = [];
    const b = m.ball;
    const base = {
      t: "s", k: m.tick, st: STATES.indexOf(m.state), tm: m.timer, b: [r2(b.x), r2(b.y), r2(b.z), r2(b.vx), r2(b.vy), r2(b.vz), b.held ? 1 : 0],
      p: m.players.map(p => [r2(p.x), r2(p.y), r2(p.z), r2(p.vx), r2(p.vy), r2(p.vz), (p.ground ? 1 : 0) | (p.swing > 0 ? 2 : 0) | (p.slide || p.down ? 4 : 0) | (p.aim.on ? 8 : 0) | (p.dj ? 16 : 0), r2(p.face), r2(p.aim.x), r2(p.aim.z), r2(p.ix), r2(p.iz), p.runT, p.meter | 0]),
      sc: m.score, tt: m.touchTeam, tc: m.touches, ts: m.touchSeq, lt: m.lastToucher, lk: m.lastKind, sv: m.server, w: m.winner, lp: m.lastPoint, wy: m.why,
      pa: m.paused ? 1 : 0, ev, pg: m.players.map(p => p.kind === "net" ? Math.round((seatGuest(p.seat) || {}).rtt || 0) : -1)
    };
    for (const g of room.H.inside()) if (g.seat >= 0) room.H.send(g, Object.assign({}, base, { a: g.ack }));
  }
  const seatGuest = s => room && room.H.inside().find(g => g.seat === s);

  /* ---------- guest side ---------- */
  function startGuest(d) {
    stopSession();
    const seats = d.seats.map((s, i) => ({ seat: i, team: s.team ? 1 : 0, kind: s.kind === "cpu" ? "cpu" : "net", name: N.cleanName(s.name), ch: chOk(s.ch) }));
    sess = { kind: "guest", me: d.you | 0, seats, target: d.target | 0, snaps: [], off: null, own: null, hist: [], seq: 0, pred: null, err: { x: 0, z: 0 }, lastEvK: 0, cur: null, viewBall: null, predHit: 0 };
    setFigs(seats, sess.me);
    prevHeld = 0; playing = true; show("pPlay");
  }
  const nowTicks = () => performance.now() / TICK;
  const renderTick = () => sess.off == null ? 0 : nowTicks() + sess.off - INTERP;
  function onSnap(d) {
    if (!sess || sess.kind !== "guest" || !Array.isArray(d.p) || !Array.isArray(d.b) || d.p.length !== sess.seats.length || !d.p.every(Array.isArray)) return;
    const o = d.k - nowTicks();
    if (sess.off == null || o > sess.off) sess.off = o; else sess.off += (o - sess.off) * .02;
    sess.snaps.push(d); if (sess.snaps.length > 40) sess.snaps.shift();
    sess.latest = d;
    /* own player: take the host's word, then replay the inputs it hasn't seen yet */
    const sp = d.p[sess.me];
    if (sp && typeof d.a === "number") {
      const was = sess.own && { x: sess.own.x, z: sess.own.z };
      if (!sess.own) sess.own = { seat: sess.me, team: sess.seats[sess.me].team, ch: sess.seats[sess.me].ch, meter: 0, dj: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, ground: true, face: 0, jbuf: 0, cool: 0, swing: 0, swingK: "hit", swingLen: C.SWING, slide: 0, down: 0, sdx: 1, sdz: 0, digSeq: -1, sv0: 0, ix: 0, iz: 0, runT: 0, aim: { on: false, x: 0, z: 0 } };
      const o2 = sess.own, serving = STATES[d.st] === "serve" && d.sv === sess.me;
      o2.x = +sp[0] || 0; o2.y = +sp[1] || 0; o2.z = +sp[2] || 0; o2.vx = +sp[3] || 0; o2.vy = +sp[4] || 0; o2.vz = +sp[5] || 0; o2.ground = !!(sp[6] & 1); o2.dj = sp[6] & 16 ? 1 : 0; o2.meter = Math.max(0, Math.min(100, +sp[13] || 0));
      o2.ix = +sp[10] || 0; o2.iz = +sp[11] || 0; o2.runT = +sp[12] || 0;
      sess.hist = sess.hist.filter(h => h.q > d.a);
      /* the host's slide timers aren't sent; replaying from them would restart a slide, so keep ours */
      const keep = { swing: o2.swing, cool: o2.cool, slide: o2.slide, down: o2.down, sdx: o2.sdx, sdz: o2.sdz, sv0: o2.sv0, face: o2.face, aim: o2.aim };
      for (const h of sess.hist) movePlayer(o2, h.b & ~B.PSLIDE, serving);
      Object.assign(o2, keep);
      if (was) { const ex = was.x - o2.x, ez = was.z - o2.z; if (Math.hypot(ex, ez) > 2) sess.err = { x: 0, z: 0 }; else { sess.err.x += ex; sess.err.z += ez } }
    }
  }
  function guestTick() {
    if (!sess.own || !sess.latest) return;
    const L = sess.latest;
    /* host paused: don't move or swing, and don't send presses that would land after the pause */
    if (L.pa) { readBits(); room.G.send({ t: "i", q: ++sess.seq, b: 0, v: Math.max(0, Math.round(renderTick())) }); sess.hist.push({ q: sess.seq, b: 0 }); return }
    const bits = readBits(), rt = renderTick();
    sess.seq++;
    room.G.send({ t: "i", q: sess.seq, b: bits, v: Math.max(0, Math.round(rt)) });
    sess.hist.push({ q: sess.seq, b: bits }); if (sess.hist.length > 180) sess.hist.shift();
    const o = sess.own, cur = sess.cur, serving = cur && STATES[cur.st] === "serve" && cur.sv === sess.me, vb = sess.viewBall;
    /* the same crosshair and assist rules as the host, from what this guest can see */
    const playing = cur && STATES[cur.st] === "play";
    steerAim(o, bits, (playing && !o.ground && vb && (vb.x < 0) === (o.team === 0)) || (serving && cur && !cur.b[6]));
    let mb = bits;
    if ((bits & B.ASSIST) && !(bits & DIRS) && playing && o.ground && !o.slide && !o.down && vb && (cur.tt !== o.team || cur.tc < 2)) {
      const mates = sess.seats.map((s, i) => i === sess.me ? o : { team: s.team, x: cur.p[i][0], z: cur.p[i][2] }).filter(q => q.team === o.team);
      mb |= assistBits(vb, o, mates, cur.tt === o.team && cur.tc === 1);
    }
    movePlayer(o, mb & ~(B.PHIT | B.PSET), serving);
    /* same swing rules as the host: one swing at a time, then a recovery */
    if ((bits & (B.PHIT | B.PSET)) && o.swing === 0 && o.cool === 0 && !o.slide && !o.down) { o.swingLen = bits & B.ASSIST ? C.SWING_ASSIST : C.SWING; o.swing = o.swingLen; o.swingK = bits & B.PHIT ? "hit" : "set" }
    const kind = o.slide > 0 ? "dig" : o.swingK;
    if ((o.swing > 0 || o.slide > 0) && !sess.pred && vb && cur && STATES[cur.st] === "play" && !(kind === "dig" && cur.lt === sess.me && cur.tt === o.team) && !((cur.lk === "serve" || cur.lk === "super") && cur.tt === o.team)) {
      const q = reach(o, kind, vb.x, vb.y, vb.z, Math.hypot(vb.vx, vb.vy, vb.vz) > 11);
      if (q >= 0) {
        /* show my own hit straight away; the host confirms it a moment later */
        const ctx = { touchTeam: cur.tt, touches: cur.tc, touchSeq: cur.ts, lastKind: cur.lk, players: sess.seats.map((s, i) => ({ seat: i, team: s.team, x: i === sess.me ? o.x : cur.p[i][0], z: i === sess.me ? o.z : cur.p[i][2] })) };
        const v = computeHit(ctx, o, bits, vb, q, kind);
        sess.pred = { x: vb.x, y: vb.y, z: vb.z, vx: v.vx, vy: v.vy, vz: v.vz, seq: cur.ts, age: 0, out: 0 };
        o.swing = 0; o.cool = C.AFTER; sfx(v.kind); sess.predHit = 1; showGrade(v.grade);
        if (v.kind === "spike") shake = .18;
      }
    }
    if (sess.pred) { if (ballStep(sess.pred) === "ground") sess.pred.vx = sess.pred.vy = sess.pred.vz = 0; sess.pred.age++; if (sess.pred.age > 40 && !sess.pred.out) sess.pred.out = 1 }
  }
  /* what a guest sees: everyone else ~115 ms in the past, smoothly; their own player right now */
  function guestView(dt) {
    const sn = sess.snaps; if (!sn.length || !sess.own) return null;
    const rt = renderTick();
    let a = sn[0], b = sn[0];
    for (let i = 0; i < sn.length; i++) { if (sn[i].k <= rt) a = sn[i]; if (sn[i].k > rt) { b = sn[i]; break } b = sn[i] }
    const span = b.k - a.k, f = span > 0 ? Math.max(0, Math.min(1, (rt - a.k) / span)) : 0;
    const ext = span > 0 || a.pa ? 0 : Math.max(0, Math.min(6, rt - a.k)) / 60;
    const Lp = (u, v) => u + (v - u) * f;
    const cur = sess.cur = rt >= b.k ? b : a;
    for (const s of sn) if (s.k <= rt && s.k > sess.lastEvK) {
      sess.lastEvK = s.k;
      for (const e of (Array.isArray(s.ev) ? s.ev : [])) { if (e[1] === "hit" && e[2] === sess.me && sess.predHit) { sess.predHit = 0; continue } present(e.slice(1), sess.me) }
    }
    let bx = Lp(a.b[0], b.b[0]) + a.b[3] * ext, by = Math.max(C.R, Lp(a.b[1], b.b[1]) + a.b[4] * ext - 5.5 * ext * ext), bz = Lp(a.b[2], b.b[2]) + a.b[5] * ext;
    sess.viewBall = { x: bx, y: by, z: bz, vx: a.b[3], vy: a.b[4], vz: a.b[5] };
    let bv = { vx: a.b[3], vy: a.b[4], vz: a.b[5] };
    /* blend my predicted hit back into the host's ball once the host has it (or turned it down) */
    const P = sess.pred;
    if (P) {
      if (!P.out && cur.ts > P.seq) P.out = 1;
      if (P.out) P.out += dt * 7;
      const k = Math.min(1, P.out ? P.out - 1 : 0);
      bx = P.x + (bx - P.x) * k; by = P.y + (by - P.y) * k; bz = P.z + (bz - P.z) * k;
      if (k < .5) bv = P;
      if (P.out >= 2) sess.pred = null;
    }
    const dec = Math.pow(.0005, dt); sess.err.x *= dec; sess.err.z *= dec;
    const players = sess.seats.map((s, i) => {
      if (i === sess.me) { const o = sess.own; return { x: o.x + sess.err.x, y: o.y, z: o.z + sess.err.z, vx: o.vx, vz: o.vz, ground: o.ground, swing: o.swing > 0, slide: !!(o.slide || o.down), face: o.face, team: s.team, meter: o.meter, aim: o.aim } }
      const pa = a.p[i], pb = b.p[i], pc = cur.p[i];
      return { x: Lp(pa[0], pb[0]) + pa[3] * ext, y: Lp(pa[1], pb[1]), z: Lp(pa[2], pb[2]) + pa[5] * ext, vx: pa[3], vz: pa[5], ground: !!(pc[6] & 1), swing: !!(pc[6] & 2), slide: !!(pc[6] & 4), face: +pc[7] || 0, team: s.team, meter: +pc[13] || 0, aim: { on: !!(pc[6] & 8), x: +pc[8] || 0, z: +pc[9] || 0 } };
    });
    const pg = Array.isArray(cur.pg) ? cur.pg : [];
    return {
      ball: { x: bx, y: by, z: bz, vx: bv.vx, vy: bv.vy, vz: bv.vz }, held: !!cur.b[6], players, score: cur.sc, target: sess.target, state: STATES[cur.st] || "play", timer: cur.tm, server: cur.sv,
      touches: cur.tc, touchTeam: cur.tt, lastKind: cur.lk, winner: cur.w, lastPoint: cur.lp, why: cur.wy, paused: !!(sess.latest && sess.latest.pa), me: sess.me,
      cornerL: `ping ${pg[sess.me] > 0 ? pg[sess.me] : "–"} ms`
    };
  }

  /* ================= main loops ================= */
  /* the game ticks on a timer (so a host keeps running smoothly); drawing happens on animation frames */
  setInterval(() => {
    const now = performance.now(); acc += now - lastT; lastT = now;
    let n = 0;
    while (acc >= TICK && n < 8) { acc -= TICK; n++; if (!sess) continue; if (sess.kind === "guest") guestTick(); else localTick() }
    if (acc > TICK * 8) acc = 0;
  }, 4);
  let lastF = performance.now();
  function frame(now) {
    const dt = Math.min(.1, (now - lastF) / 1000); lastF = now;
    let V = null;
    if (sess && sess.kind === "guest") V = guestView(dt);
    else if (sess) {
      V = viewOf(sess.m, { me: sess.me, demo: sess.kind === "demo" });
      V.players = sess.m.players.map(p => ({ x: p.x, y: p.y, z: p.z, vx: p.vx, vz: p.vz, ground: p.ground, swing: p.swing > 0, slide: !!(p.slide || p.down), face: p.face, team: p.team, meter: p.meter, aim: { on: p.aim.on, x: p.aim.x, z: p.aim.z } }));
      if (sess.kind === "demo") V.cornerL = "DEMO";
      if (sess.kind === "host") V.cornerL = "hosting · " + room.H.inside().filter(g => g.seat >= 0).map(g => `${g.name} ${Math.round(g.rtt)} ms`).join(" · ");
    }
    if (V) { draw(V, dt); hud(V) }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  /* ================= menus ================= */
  const panels = [...document.querySelectorAll(".panel")];
  let ctlFrom = "pMenu";
  function show(id) {
    const was = panels.find(p => !p.hidden);
    for (const p of panels) p.hidden = p.id !== id;
    if (!was || was.id !== id) { const dk = document.querySelector(".body>.deck"); if (dk) dk.scrollTop = 0 }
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
    return () => +el.querySelector("[aria-pressed=true]").dataset.v;
  }
  const soloMode = seg("soloMode"), soloPts = seg("soloPts"), hostMode = seg("hostMode"), hostPts = seg("hostPts");
  /* one name, editable from the menu, the host screen and the join screen */
  const nameIns = [...document.querySelectorAll(".nameIn")];
  nameIns.forEach(el => {
    el.value = store.get("name", "");
    el.addEventListener("input", () => { for (const o of nameIns) if (o !== el) o.value = el.value });
    el.addEventListener("change", () => { const v = el.value.trim() ? N.cleanName(el.value) : ""; for (const o of nameIns) o.value = v; store.set("name", v) });
  });
  const myName = () => N.cleanName(nameIns[0].value);
  /* characters: pick one on the menu (remembered); CPUs get different ones at random */
  let myCh = chOk(store.get("ch", "chrome"));
  function renderChars() {
    /* the picker appears on the menu, the host and join screens and the waiting room */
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
    const two = soloMode() === 2, seats = [{ team: 0, kind: "local", name: myName(), ch: myCh }], cs = cpuChars(3, myCh);
    const cpu = (team, c) => seats.push({ team, kind: "cpu", name: "CPU " + CH[c].n, ch: c });
    if (two) cpu(0, cs[0]);
    cpu(1, cs[1]); if (two) cpu(1, cs[2]);
    startLocal("solo", seats, soloPts(), 0);
  };

  function togglePause() {
    if (!sess || sess.kind === "demo") return;
    if (!$("pPause").hidden || (!$("pControls").hidden && ctlFrom === "pPause")) { resume(); return }
    if (sess.kind !== "guest") sess.m.paused = true;
    $("pauseP").textContent = sess.kind === "guest" ? "The match keeps going for the others while this menu is open." : sess.kind === "host" ? "The match is paused for everyone." : "";
    keys.clear(); touchK.clear(); stickBits = 0; show("pPause");
  }
  function resume() { if (sess && sess.kind !== "guest") sess.m.paused = false; prevHeld = heldBits(); show("pPlay") }
  $("pauseBtn").onclick = togglePause; $("resume").onclick = resume;
  $("quit").onclick = () => leave();
  function leave() {
    if (sess && sess.kind === "host") { closeRoom(); return }
    if (sess && sess.kind === "guest") { room.G.leave(); room = null }
    stopSession(); startDemo(); show("pMenu");
  }

  function onOver() {
    const m = sess.m, won = sess.me >= 0 && m.players[sess.me].team === m.winner;
    $("overH").textContent = sess.me >= 0 ? (won ? "You win!" : "Good game") : `${TEAM[m.winner]} win`;
    $("overP").textContent = `${TEAM[0]} ${m.score[0]} – ${m.score[1]} ${TEAM[1]}`;
    const row = $("overRow"); row.textContent = "";
    const btn = (t, cls, f) => { const b = document.createElement("button"); b.className = "btn " + cls; b.textContent = t; b.onclick = f; row.append(b) };
    if (sess.kind === "solo") { const seats = sess.seats, tg = m.target; btn("▶︎ Rematch", "", () => startLocal("solo", seats, tg, 0)); btn("Menu", "ghost", () => { stopSession(); startDemo(); show("pMenu") }) }
    if (sess.kind === "host") { btn("▶︎ Rematch", "", startMatch); btn("Back to the room", "ghost", backToRoom); btn("Close room", "red", closeRoom) }
    playing = false; show("pOver");
  }

  /* ---------- hosting ---------- */
  let room = null, reqQ = [];
  const peerOK = () => window.Peer || (N.DEV && new URLSearchParams(location.search).get("net") === "local");
  $("hostGo").onclick = () => {
    if (!peerOK()) { say($("hostMsg"), "Online play couldn't load. Check your connection or ad blocker and reload.", 0); return }
    say($("hostMsg"), "Opening a room…", 1);
    const mode = hostMode(), seats = mode === 2 ? ["host", "empty", "empty", "empty"] : ["host", "empty"];
    room = { mode, target: hostPts(), seats: seats.map(k => ({ kind: k, gid: null })), H: null };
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
        const s = room && room.seats.find(x => x.gid === g.id);
        if (s) {
          s.kind = "empty"; s.gid = null;
          if (sess && sess.kind === "host" && g.seat >= 0 && sess.m.players[g.seat]) { sess.m.players[g.seat].kind = "cpu"; toast(`${g.name} left. The CPU takes over.`) }
        }
        renderRoom(); lobbyOut();
      }
    });
    room.H.full = () => humans() >= room.seats.length;
  };
  const humans = () => room.seats.filter(s => s.kind === "host" || s.kind === "guest").length;
  /* the confirmation screen for join requests */
  let curReq = null, reqTimer = 0;
  function nextReq() {
    if (curReq || !reqQ.length) return;
    curReq = reqQ.shift();
    if (humans() >= room.seats.length) { room.H.decline(curReq, "The room is full."); curReq = null; nextReq(); return }
    $("reqName").textContent = curReq.name;
    let left = 60; $("reqT").textContent = left;
    reqTimer = setInterval(() => { left--; $("reqT").textContent = Math.max(0, left); if (left <= 0) closeReq() }, 1000);
    if (!$("req").open) $("req").showModal();
    $("reqNo").focus();
  }
  function closeReq() { clearInterval(reqTimer); curReq = null; if ($("req").open) $("req").close(); setTimeout(nextReq, 150) }
  $("reqYes").onclick = () => {
    const g = curReq; if (!g) return;
    if (humans() >= room.seats.length) { room.H.decline(g, "The room is full."); closeReq(); return }
    if (room.H.allow(g)) {
      const order = room.mode === 2 ? [2, 1, 3] : [1];
      const i = order.find(k => room.seats[k].kind === "empty" || room.seats[k].kind === "cpu");
      if (i != null) room.seats[i] = { kind: "guest", gid: g.id };
      say($("roomMsg"), `${g.name} joined.`, 1);
    }
    closeReq(); renderRoom(); lobbyOut();
  };
  $("reqNo").onclick = () => { if (curReq) room.H.decline(curReq); closeReq() };
  $("req").addEventListener("cancel", e => { e.preventDefault(); $("reqNo").click() });

  function renderRoom() {
    if (!room) return;
    const gs = room.H.inside();
    const who = $("who"); who.textContent = "";
    const li = (name, sub, g) => { const l = document.createElement("li"), s = document.createElement("span"); s.textContent = name + " "; const sm = document.createElement("small"); sm.textContent = sub; s.append(sm); l.append(s);
      if (g) { const k = document.createElement("button"); k.className = "x"; k.textContent = "Kick"; k.onclick = () => { room.H.kick(g); room.H.blocked.add(g.conn.peer) }; l.append(k) } who.append(l) };
    li(myName(), `(you, host) · ${CH[myCh].n}`);
    for (const g of gs) li(g.name, `${CH[chOk(g.ch)].n}${g.rtt ? ` · ${Math.round(g.rtt)} ms` : ""}`, g);
    const box = $("seats"); box.textContent = "";
    const n = room.seats.length / 2;
    for (let t = 0; t < 2; t++) {
      const d = document.createElement("div"); d.className = "team " + (t ? "r" : "l");
      const h = document.createElement("h3"); h.textContent = TEAM[t] + (t ? " (right)" : " (left)"); d.append(h);
      for (let k = 0; k < n; k++) {
        const idx = t * n + k, s = room.seats[idx], row = document.createElement("div"); row.className = "seat";
        const sel = document.createElement("select"); sel.setAttribute("aria-label", `${TEAM[t]} seat ${k + 1}`);
        const opt = (v, txt) => { const o = document.createElement("option"); o.value = v; o.textContent = txt; sel.append(o) };
        opt("host", `${myName()} (you)`); for (const g of gs) opt("g:" + g.id, g.name); opt("cpu", "CPU"); opt("empty", "Empty");
        sel.value = s.kind === "guest" ? "g:" + s.gid : s.kind;
        sel.onchange = () => {
          const v = sel.value, nv = v.startsWith("g:") ? { kind: "guest", gid: v.slice(2) } : { kind: v, gid: null };
          if (nv.kind === "host" || nv.kind === "guest") room.seats.forEach((o, j) => { if (j !== idx && o.kind === nv.kind && o.gid === nv.gid) room.seats[j] = { kind: "empty", gid: null } });
          room.seats[idx] = nv; renderRoom(); lobbyOut();
        };
        row.append(sel); d.append(row);
      }
      box.append(d);
    }
    const parked = gs.filter(g => !room.seats.some(s => s.gid === g.id));
    const empties = room.seats.filter(s => s.kind === "empty").length;
    $("seatNote").textContent = [room.mode === 2 ? "2 v 2" : "1 v 1", `to ${room.target}`, empties ? "Empty seats are played by the CPU." : "", parked.length ? `Not seated: ${parked.map(g => g.name).join(", ")}.` : ""].filter(Boolean).join(" · ");
    $("startGo").disabled = !room.seats.some(s => s.kind === "host");
    $("startGo").title = $("startGo").disabled ? "Give yourself a seat first" : "";
  }
  function lobbyOut() {
    if (!room || !room.H) return;
    const seats = room.seats.map(s => ({ kind: s.kind, name: s.kind === "host" ? myName() : s.kind === "guest" ? ((room.H.guests.get(s.gid) || {}).name || "?") : "", ch: s.kind === "host" ? myCh : s.kind === "guest" ? chOk((room.H.guests.get(s.gid) || {}).ch) : "" }));
    for (const g of room.H.inside()) room.H.send(g, { t: "lobby", mode: room.mode, target: room.target, seats, you: room.seats.findIndex(s => s.gid === g.id) });
  }
  $("lock").onchange = e => { if (room) room.H.locked = e.target.checked };
  $("newCode").onclick = () => { if (!room) return; $("roomCode").textContent = "····-····"; room.H.rotate() };
  $("copyLink").onclick = () => copy(location.origin + location.pathname + "#join=" + room.code, "Invite link copied.");
  $("copyCode").onclick = () => copy(N.fmtCode(room.code), "Code copied.");
  function copy(t, ok) { (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(() => say($("roomMsg"), ok, 1), () => say($("roomMsg"), t, 1)) }
  $("startGo").onclick = startMatch;
  function startMatch() {
    if (!room) return;
    /* left team first, then right; empty seats become CPU players */
    const n = room.seats.length / 2, seats = [], gseat = new Map(), taken = room.seats.map(s => s.kind === "host" ? myCh : s.kind === "guest" ? chOk((room.H.guests.get(s.gid) || {}).ch) : null).filter(Boolean);
    room.seats.forEach((s, i) => {
      const team = i < n ? 0 : 1;
      if (s.kind === "host") seats.push({ team, kind: "local", name: myName(), ch: myCh });
      else if (s.kind === "guest" && room.H.guests.get(s.gid)) { const gg = room.H.guests.get(s.gid); gseat.set(s.gid, seats.length); seats.push({ team, kind: "net", name: gg.name, ch: chOk(gg.ch) }) }
      else { const free = Object.keys(CH).filter(c => !taken.includes(c)), c = free.length ? free[Math.floor(Math.random() * free.length)] : cpuChars(1)[0]; taken.push(c); seats.push({ team, kind: "cpu", name: "CPU " + CH[c].n, ch: c }) }
    });
    const me = seats.findIndex(s => s.kind === "local");
    for (const g of room.H.inside()) { g.seat = gseat.has(g.id) ? gseat.get(g.id) : -1; g.q = []; g.last = 0; g.ack = 0 }
    room.H.inGame = true;
    const pub = seats.map(s => ({ team: s.team, name: s.name, kind: s.kind === "cpu" ? "cpu" : "p", ch: s.ch }));
    for (const g of room.H.inside()) room.H.send(g, { t: "go", you: g.seat, target: room.target, seats: pub });
    startLocal("host", seats, room.target, me);
    sess.pingI = setInterval(() => room && room.H.ping(), 1000);
  }
  function backToRoom() { stopSession(); room.H.inGame = false; for (const g of room.H.inside()) g.seat = -1; startDemo(); show("pRoom"); renderRoom(); lobbyOut() }
  function closeRoom() { if (room && room.H) room.H.close(); room = null; reqQ = []; if ($("req").open) closeReq(); stopSession(); startDemo(); show("pMenu") }
  $("roomClose").onclick = closeRoom;
  setInterval(() => { if (room && room.H && !room.H.inGame && !$("pRoom").hidden) { room.H.ping(); renderRoomPings() } }, 1000);
  function renderRoomPings() { const lis = $("who").querySelectorAll("li small"); room.H.inside().forEach((g, i) => { if (lis[i + 1]) lis[i + 1].textContent = `${CH[chOk(g.ch)].n}${g.rtt ? ` · ${Math.round(g.rtt)} ms` : ""}` }) }

  /* ---------- joining ---------- */
  $("joinCode").addEventListener("input", e => { const c = N.cleanCode(e.target.value); e.target.value = c.length > 4 ? N.fmtCode(c) : c });
  $("joinF").onsubmit = e => {
    e.preventDefault();
    const code = N.cleanCode($("joinCode").value);
    if (code.length !== 8) { say($("joinMsg"), "Room codes have 8 characters, like ABCD-EFGH.", 0); return }
    if (!peerOK()) { say($("joinMsg"), "Online play couldn't load. Check your connection or ad blocker and reload.", 0); return }
    for (const el of nameIns) el.dispatchEvent(new Event("change"));
    say($("joinMsg"), "Connecting…", 1);
    $("waitH").textContent = "Connecting…"; $("waitP").textContent = "Looking for the room."; $("gSeats").textContent = "";
    show("pWait");
    room = { G: null };
    room.G = N.Guest({
      code, name: myName(),
      onWait() { $("waitH").textContent = "Waiting for the host…"; $("waitP").textContent = `The host has to let you in. They'll see you as "${myName()}".` },
      onMsg: guestMsg,
      onClose(why) { const wasIn = !!sess && sess.kind === "guest"; room = null; stopSession(); startDemo(); $("msgH").textContent = wasIn ? "Match over" : "Couldn't join"; $("msgP").textContent = why; show("pMsg") }
    });
  };
  function guestMsg(d) {
    if (d.t === "s") return onSnap(d);
    if (d.t === "lobby" && Array.isArray(d.seats)) {
      if (sess && sess.kind === "guest") { stopSession(); startDemo() }
      if (!room.sentCh) { room.sentCh = 1; room.G.send({ t: "ch", c: myCh }) }
      $("waitH").textContent = "You're in!"; $("waitP").textContent = `${d.mode === 2 ? "2 v 2" : "1 v 1"} to ${d.target | 0}. Waiting for the host to start.`;
      const box = $("gSeats"); box.textContent = "";
      const n = d.seats.length / 2;
      for (let t = 0; t < 2; t++) {
        const dv = document.createElement("div"); dv.className = "team " + (t ? "r" : "l");
        const h = document.createElement("h3"); h.textContent = TEAM[t]; dv.append(h);
        d.seats.slice(t * n, t * n + n).forEach((s, k) => { const r = document.createElement("div"); r.className = "seat"; const sp = document.createElement("span");
          sp.textContent = (s.kind === "cpu" || s.kind === "empty") ? "CPU" : N.cleanName(s.name) + (t * n + k === d.you ? " (you)" : "") + (s.ch ? " · " + CH[chOk(s.ch)].n : ""); r.append(sp); dv.append(r) });
        box.append(dv);
      }
      show("pWait"); return;
    }
    if (d.t === "go" && Array.isArray(d.seats) && d.seats.length >= 2 && d.seats.length <= 4) {
      if ((d.you | 0) < 0 || (d.you | 0) >= d.seats.length) { $("waitH").textContent = "Watching"; $("waitP").textContent = "The host didn't give you a seat this match."; return }
      startGuest(d);
    }
  }
  $("leaveRoom").onclick = () => { if (room && room.G) room.G.leave(); room = null; show("pMenu") };

  function say(el, t, ok) { el.className = "msg " + (ok ? "ok" : "err"); el.textContent = t }

  /* invite links: #join=CODE opens the join form with the code filled in */
  const jm = location.hash.match(/join=([0-9A-Za-z-]{8,9})/);
  startDemo();
  if (jm) { $("joinCode").value = N.fmtCode(N.cleanCode(jm[1])); show("pJoin"); history.replaceState(null, "", location.pathname + location.search) }
  else show("pMenu");
  /* read-only peek for automated tests, only on localhost */
  if (N.DEV) window.__ns = () => sess && sess.m ? { state: sess.m.state, timer: sess.m.timer, ball: { ...sess.m.ball }, score: sess.m.score.slice(), paused: sess.m.paused, players: sess.m.players.map(p => ({ x: p.x, z: p.z, y: p.y, aim: { ...p.aim } })) } : sess && sess.kind === "guest" ? { guest: true, own: sess.own && { x: sess.own.x, z: sess.own.z }, paused: !!(sess.latest && sess.latest.pa) } : null;
  addEventListener("beforeunload", () => { if (room && room.H) room.H.close(); if (room && room.G) room.G.leave() });
})();
