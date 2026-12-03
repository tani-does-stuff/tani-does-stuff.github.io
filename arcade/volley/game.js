/* Night Spike: input, the PSX scene, game sessions (demo, solo, host, guest) and the menus. */
(function () {
  "use strict";
  const { C, B, newMatch, step, movePlayer, reaches, hitVelocity, ballOnly } = NS;
  const N = NSNet, X = window.PSX, T = X.T;
  const $ = id => document.getElementById(id);
  const LS = "tds.arcade.volley.";
  const store = { get(k, d) { try { const v = localStorage.getItem(LS + k); return v == null ? d : v } catch (_) { return d } }, set(k, v) { try { localStorage.setItem(LS + k, v) } catch (_) {} } };
  const STATES = ["serve", "play", "point", "over"];
  const TEAM = ["Lanterns", "Tide"];
  const TICK = 1000 / 60, INTERP = 7, SNAP_EVERY = 3;

  /* ================= input ================= */
  const keys = new Set(), touchK = new Set(), tapped = new Set();  /* tapped: pressed since the last tick, so a quick tap is never lost */
  const KM = { KeyA: "L", ArrowLeft: "L", KeyD: "R", ArrowRight: "R", KeyW: "JUMP", ArrowUp: "JUMP", Space: "JUMP", KeyS: "DOWN", ArrowDown: "DOWN", KeyJ: "HIT", KeyK: "HIT", Enter: "HIT", NumpadEnter: "HIT" };
  let playing = false, prevHeld = 0, padStart = false;
  addEventListener("keydown", e => {
    unlockAudio();
    if (!playing) return;
    if (e.target.closest && e.target.closest("input,select,textarea,dialog")) return;
    if (e.code === "Escape" || e.code === "KeyP") { e.preventDefault(); togglePause(); return }
    const k = KM[e.code];
    if (k && !$("pPlay").hidden) { if (!e.repeat) tapped.add(k); keys.add(k); e.preventDefault() }
  });
  addEventListener("keyup", e => { const k = KM[e.code]; if (k) keys.delete(k) });
  addEventListener("blur", () => { keys.clear(); touchK.clear(); document.querySelectorAll(".pad .on").forEach(b => b.classList.remove("on")) });
  /* arcade buttons on touch screens: each finger tracked on its own */
  const fingers = new Map();
  document.querySelectorAll(".pad button").forEach(btn => {
    const k = btn.dataset.k;
    const up = e => { if (fingers.get(e.pointerId) === k) { fingers.delete(e.pointerId); if (![...fingers.values()].includes(k)) { touchK.delete(k); btn.classList.remove("on") } } };
    btn.addEventListener("pointerdown", e => { unlockAudio(); e.preventDefault(); try { btn.setPointerCapture(e.pointerId) } catch (_) {} fingers.set(e.pointerId, k); touchK.add(k); tapped.add(k); btn.classList.add("on") });
    btn.addEventListener("pointerup", up); btn.addEventListener("pointercancel", up); btn.addEventListener("lostpointercapture", up);
    btn.addEventListener("contextmenu", e => e.preventDefault());
  });
  function heldBits() {
    let b = 0;
    const has = k => keys.has(k) || touchK.has(k) || tapped.has(k);
    if (has("L")) b |= B.L; if (has("R")) b |= B.R; if (has("JUMP")) b |= B.JUMP; if (has("DOWN")) b |= B.DOWN; if (has("HIT")) b |= B.HIT;
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    let start = false;
    for (const g of pads) {
      if (!g) continue;
      const bt = i => g.buttons[i] && g.buttons[i].pressed;
      const ax = g.axes[0] || 0, ay = g.axes[1] || 0;
      if (ax < -0.4 || bt(14)) b |= B.L; if (ax > 0.4 || bt(15)) b |= B.R;
      if (ay > 0.55 || bt(13)) b |= B.DOWN;
      if (bt(0) || bt(12)) b |= B.JUMP;
      if (bt(1) || bt(2) || bt(3)) b |= B.HIT;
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
    if (k === "bump" || k === "body") tone(260, .09, "square", .1, 180);
    else if (k === "set") tone(520, .12, "triangle", .14, 700);
    else if (k === "spike") { noise(.12, .2); tone(140, .15, "square", .12, 60) }
    else if (k === "lob") tone(420, .1, "triangle", .12, 560);
    else if (k === "serve") tone(330, .1, "square", .1, 440);
    else if (k === "point") { tone(660, .1, "square", .08); setTimeout(() => tone(880, .16, "square", .08), 90) }
    else if (k === "win") [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, .18, "square", .09), i * 120));
    else if (k === "join") tone(880, .1, "triangle", .12, 1320);
  }

  /* ================= the scene ================= */
  const canvas = $("gl"), R3 = new T.WebGLRenderer({ canvas, antialias: false });
  R3.setPixelRatio(1);
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(38, 16 / 9, .1, 80);
  scene.background = new T.Color(0x0a1210); scene.fog = new T.Fog(0x0a1210, 9, 24);
  const IH = 300;
  function fit() { const r = canvas.parentElement.getBoundingClientRect(), a = Math.max(.5, r.width / Math.max(1, r.height)); R3.setSize(Math.round(IH * a), IH, false); cam.aspect = a; cam.updateProjectionMatrix() }
  new ResizeObserver(fit).observe(canvas.parentElement); fit();
  X.bayer($("dith"), .35);
  const rnd = X.rng(11);
  const S = .01, wx = x => (x - C.NET) * S, wy = y => y * S;
  scene.add(new T.AmbientLight(0x7d8aa0, .75));
  const sun = new T.DirectionalLight(0xffdcae, .65); sun.position.set(3, 6, 5); scene.add(sun);
  const lampA = new T.PointLight(0xff7a40, 1.1, 9); lampA.position.set(-3.5, 3.2, 0); scene.add(lampA);
  const lampB = new T.PointLight(0x7ab8ff, .8, 9); lampB.position.set(3.5, 3.2, 0); scene.add(lampB);
  /* sand + court */
  const sand = X.tex([64, 64], (x, w, h) => { x.fillStyle = "#b8925a"; x.fillRect(0, 0, w, h); for (let i = 0; i < 260; i++) { x.fillStyle = rnd() < .5 ? "#a3804c" : "#c9a66c"; x.fillRect(rnd() * w | 0, rnd() * h | 0, 2, 1) } }, [16, 6]);
  const ground = new T.Mesh(new T.PlaneGeometry(40, 16, 20, 8), X.mat({ map: sand })); ground.rotation.x = -Math.PI / 2; ground.position.z = -3; scene.add(ground);
  const lineM = X.basic({ color: 0xf6ecd0 });
  const line = (w, d, x, z) => { const m = new T.Mesh(new T.BoxGeometry(w, .01, d), lineM); m.position.set(x, .005, z); scene.add(m) };
  line(8, .05, 0, 1.6); line(8, .05, 0, -1.6); line(.05, 3.2, -4, 0); line(.05, 3.2, 4, 0);
  /* sea and sky */
  const sea = new T.Mesh(new T.PlaneGeometry(60, 20), X.basic({ color: 0x0d2a3a })); sea.rotation.x = -Math.PI / 2; sea.position.set(0, -.02, -19); scene.add(sea);
  const starG = new T.BufferGeometry(), sp = [];
  for (let i = 0; i < 160; i++) sp.push((rnd() - .5) * 50, 5 + rnd() * 10, -18 - rnd() * 4);
  starG.setAttribute("position", new T.Float32BufferAttribute(sp, 3));
  scene.add(new T.Points(starG, new T.PointsMaterial({ color: 0xd9f5c9, size: 2, sizeAttenuation: false })));
  /* market stalls behind the court */
  const STALL = [0xd8321f, 0xf2c23a, 0x2a8fd8, 0x1f5a3a, 0xb8206a];
  for (let i = -5; i <= 5; i++) {
    const c = STALL[(i + 5) % STALL.length], x = i * 2.4, z = -7.5;
    const body = new T.Mesh(new T.BoxGeometry(2, 1.6, 1.2), X.mat({ color: 0x2a1d12 })); body.position.set(x, .8, z); scene.add(body);
    const awn = new T.Mesh(new T.BoxGeometry(2.2, .12, 1.5), X.mat({ color: c })); awn.position.set(x, 1.75, z + .2); awn.rotation.x = .25; scene.add(awn);
    const glow = new T.Mesh(new T.PlaneGeometry(1.6, .9), X.basic({ color: rnd() < .7 ? 0xffd27a : 0x3a463e })); glow.position.set(x, .9, z + .61); scene.add(glow);
  }
  /* lantern strings */
  const LAN = [0xd8321f, 0xf2c23a, 0xff8a3a, 0xb8206a];
  for (const [z, y0] of [[-3.2, 4.2], [-5, 4.6]]) for (let i = 0; i <= 26; i++) {
    const x = -10 + i * (20 / 26), y = y0 - .55 * Math.cos((x / 10) * Math.PI / 2);
    const l = new T.Mesh(new T.BoxGeometry(.16, .2, .16), X.basic({ color: LAN[i % LAN.length] })); l.position.set(x, y, z); scene.add(l);
  }
  /* net */
  const netT = X.tex([32, 32], (x, w, h) => { x.clearRect(0, 0, w, h); x.fillStyle = "rgba(240,235,220,.9)"; for (let i = 0; i < w; i += 4) { x.fillRect(i, 0, 1, h); x.fillRect(0, i, w, 1) } }, [6, 3]);
  const net = new T.Mesh(new T.PlaneGeometry(3.6, 1.16), new T.MeshBasicMaterial({ map: netT, transparent: true, alphaTest: .4, side: T.DoubleSide }));
  net.rotation.y = Math.PI / 2; net.position.set(0, .62, 0); scene.add(net);
  const band = new T.Mesh(new T.BoxGeometry(.05, .07, 3.6), X.basic({ color: 0xf6ecd0 })); band.position.set(0, 1.2, 0); scene.add(band);
  for (const z of [-1.85, 1.85]) { const p = new T.Mesh(new T.BoxGeometry(.09, 1.4, .09), X.mat({ color: 0x5d6366 })); p.position.set(0, .7, z); scene.add(p) }
  /* ball + shadow */
  const ballT = X.tex([32, 16], (x, w, h) => { x.fillStyle = "#fff6dc"; x.fillRect(0, 0, w, h); x.fillStyle = "#f2c23a"; x.fillRect(0, 5, w, 3); x.fillStyle = "#2a8fd8"; x.fillRect(0, 10, w, 2) });
  const ball = new T.Mesh(new T.IcosahedronGeometry(.13, 1), X.mat({ map: ballT })); scene.add(ball);
  const shadowM = new T.MeshBasicMaterial({ color: 0, transparent: true, opacity: .35, depthWrite: false });
  const mkShadow = r => { const s = new T.Mesh(new T.CircleGeometry(r, 10), shadowM); s.rotation.x = -Math.PI / 2; s.position.y = .012; scene.add(s); return s };
  const ballSh = mkShadow(.14);
  /* players: chunky low-poly figures */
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
    const s = new T.Sprite(new T.SpriteMaterial({ map: t, depthTest: false, transparent: true })); s.scale.set(1.1, .22, 1); s.renderOrder = 5; return s;
  }
  function makeFig(seat, team, name, you) {
    const g = new T.Group(), sh = SHIRT[team], m = c => X.mat({ color: c });
    const legs = [-1, 1].map(s => { const p = new T.Group(); p.position.set(0, .3, s * .06); const l = new T.Mesh(new T.BoxGeometry(.09, .3, .09), m(SKIN[seat % SKIN.length])); l.position.y = -.15; p.add(l); g.add(p); return p });
    const shorts = new T.Mesh(new T.BoxGeometry(.24, .13, .2), m(sh[1])); shorts.position.y = .34; g.add(shorts);
    const torso = new T.Mesh(new T.BoxGeometry(.26, .27, .2), m(sh[0])); torso.position.y = .53; g.add(torso);
    const head = new T.Mesh(new T.BoxGeometry(.2, .2, .2), m(SKIN[(seat * 3 + 1) % SKIN.length])); head.position.y = .77; g.add(head);
    const hair = new T.Mesh(new T.BoxGeometry(.22, .07, .22), m(HAIR[seat % HAIR.length])); hair.position.set(-.01, .88, 0); g.add(hair);
    const eye = new T.Mesh(new T.BoxGeometry(.02, .04, .1), X.basic({ color: 0x1d140c })); eye.position.set(.1, .79, 0); g.add(eye);
    const arms = [-1, 1].map(s => { const p = new T.Group(); p.position.set(0, .64, s * .14); const a = new T.Mesh(new T.BoxGeometry(.07, .27, .07), m(SKIN[(seat * 3 + 1) % SKIN.length])); a.position.y = -.13; p.add(a); g.add(p); return p });
    const tag = nameTag(name, you, team); tag.position.y = 1.12; g.add(tag);
    const shadow = mkShadow(.2);
    g.scale.setScalar(.92);
    scene.add(g);
    return { g, legs, arms, tag, shadow, seat, phase: rnd() * 6 };
  }
  function setFigs(players, me) {
    for (const f of figs) { scene.remove(f.g); scene.remove(f.shadow) }
    figs.length = 0;
    players.forEach((p, i) => figs.push(makeFig(i, p.team, p.name, i === me)));
  }
  let shake = 0, camX = 0;
  const v3 = new T.Vector3();
  /* draw a view: {ball:{x,y,vx}, players:[{x,y,vx,ground,swing,face,team}], ...} */
  function draw(V, dt) {
    const two = V.players.length > 2;
    V.players.forEach((p, i) => {
      const f = figs[i]; if (!f) return;
      const mates = V.players.filter(q => q.team === p.team), z = two ? (mates[0] === p ? -.45 : .45) : 0;
      f.g.position.set(wx(p.x), wy(p.y), z);
      f.g.rotation.y = p.face > 0 ? 0 : Math.PI;
      f.phase += dt * Math.min(1, Math.abs(p.vx) / 200) * 14;
      const run = p.ground ? Math.sin(f.phase) * .7 * Math.min(1, Math.abs(p.vx) / 200) : 0;
      f.legs[0].rotation.z = run + (p.ground ? 0 : .5); f.legs[1].rotation.z = -run + (p.ground ? 0 : -.3);
      const up = p.swing > 0 ? 2.8 : (p.ground ? 0 : 1.2);
      f.arms.forEach((a, k) => { a.rotation.z += ((up ? up : (k ? -run : run) * .6) - a.rotation.z) * .45 });
      f.shadow.position.set(wx(p.x), .013, z); f.shadow.scale.setScalar(Math.max(.4, 1 - p.y / 300));
    });
    ball.position.set(wx(V.ball.x), wy(V.ball.y), 0);
    ball.rotation.z -= (V.ball.vx || 0) * dt * .02;
    ballSh.position.set(wx(V.ball.x), .012, 0); ballSh.scale.setScalar(Math.max(.3, 1 - V.ball.y / 500));
    camX += (wx(V.ball.x) * .14 - camX) * Math.min(1, dt * 3);
    shake *= Math.pow(.02, dt);
    cam.position.set(camX + (Math.random() - .5) * shake, 2.1 + (Math.random() - .5) * shake, 7.0);
    cam.lookAt(camX * .6, 1.6, 0);
    R3.render(scene, cam);
    /* arrow when the ball flies above the screen */
    v3.copy(ball.position).project(cam);
    const ob = $("offb");
    if (v3.y > 1.02) { ob.style.display = "block"; ob.style.left = Math.max(3, Math.min(97, (v3.x + 1) * 50)) + "%" } else ob.style.display = "none";
  }

  /* ================= HUD ================= */
  let lastBanner = "", toastT = 0;
  function hud(V) {
    $("sL").textContent = V.score[0]; $("sR").textContent = V.score[1]; $("sTo").textContent = "to " + V.target;
    const dots = t => V.state === "play" && V.touchTeam === t ? "●".repeat(Math.min(3, V.touches)) + "○".repeat(Math.max(0, 3 - V.touches)) : "";
    $("dL").textContent = dots(0); $("dR").textContent = dots(1);
    let b = "";
    const mp = V.score.some((s, t) => s >= V.target - 1 && s > V.score[1 - t]);
    if (V.paused) b = "PAUSED";
    else if (V.state === "over") b = `${TEAM[V.winner].toUpperCase()} WIN<small>${V.score[0]} – ${V.score[1]}</small>`;
    else if (V.state === "point") b = `POINT ${TEAM[V.lastPoint] ? TEAM[V.lastPoint].toUpperCase() : ""}`;
    else if (V.state === "serve" && V.timer < 100) b = V.server === V.me ? `YOUR SERVE<small>${matchMedia("(pointer:coarse)").matches ? "Tap HIT" : "Press HIT"} to serve${mp ? " · match point" : ""}</small>` : (mp ? "MATCH POINT" : "");
    if (V.demo) b = b && !/WIN/.test(b) ? "" : b;
    if (b !== lastBanner) { $("banner").innerHTML = b; lastBanner = b; if (b) $("live").textContent = $("banner").textContent }
    $("cL").textContent = V.cornerL || ""; $("cR").textContent = V.cornerR || "";
    if (toastT && performance.now() > toastT) { $("toast").hidden = true; toastT = 0 }
  }
  function toast(t, ms) { $("toast").textContent = t; $("toast").hidden = false; toastT = performance.now() + (ms || 3500) }
  function present(ev, me) {
    if (ev[0] === "hit") { sfx(ev[2]); if (ev[2] === "spike") shake = .12 }
    else if (ev[0] === "serve") sfx("serve");
    else if (ev[0] === "pt") sfx("point");
    else if (ev[0] === "win") sfx("win");
    void me;
  }

  /* ================= sessions ================= */
  /* sess.kind: demo | solo | host | guest */
  let sess = null, acc = 0, lastT = performance.now();
  function viewOf(m, extra) {
    return Object.assign({
      ball: m.ball, players: m.players.map(p => ({ x: p.x, y: p.y, vx: p.vx, ground: p.ground, swing: p.swing, face: p.face, team: p.team })),
      score: m.score, target: m.target, state: m.state, timer: m.timer, server: m.server, touches: m.touches, touchTeam: m.touchTeam,
      winner: m.winner, lastPoint: m.lastPoint, paused: m.paused
    }, extra);
  }
  function startLocal(kind, seats, target, me) {
    stopSession();
    const m = newMatch(seats, target);
    sess = { kind, m, me, seats, sent: [] };
    setFigs(m.players, kind === "demo" ? -1 : me);
    prevHeld = 0; keys.clear();
    if (kind !== "demo") { playing = true; show("pPlay") }
  }
  function startDemo() { startLocal("demo", [0, 0, 1, 1].map((t, i) => ({ team: t, kind: "cpu", name: ["Mo", "Ash", "Rin", "Juno"][i] })), 7, -1) }
  function stopSession() {
    if (sess && sess.pingI) clearInterval(sess.pingI);
    sess = null; playing = false; keys.clear(); touchK.clear();
  }
  function localTick() {
    const m = sess.m, inputs = {};
    if (sess.me >= 0) inputs[sess.me] = { b: readBits(), seen: 1e9 };
    if (sess.kind === "host") for (const g of room.H.inside()) if (g.seat >= 0 && m.players[g.seat] && m.players[g.seat].kind === "net") {
      const x = room.H.nextInput(g); inputs[g.seat] = { b: x.b, seen: x.stale ? 1e9 : x.seen };
    }
    step(m, inputs);
    for (const e of m.events) { present(e, sess.me); if (sess.kind === "host") sess.sent.push([m.tick, ...e]) }
    if (sess.kind === "host" && m.tick % SNAP_EVERY === 0) sendSnap();
    if (m.state === "over" && m.timer === 1) onOver();
    if (sess.kind === "demo" && m.state === "over" && m.timer > 240) startDemo();
  }

  /* ---------- host side ---------- */
  const r1 = v => Math.round(v * 10) / 10;
  function sendSnap() {
    const m = sess.m, ev = sess.sent; sess.sent = [];
    const base = {
      t: "s", k: m.tick, st: STATES.indexOf(m.state), tm: m.timer, b: [r1(m.ball.x), r1(m.ball.y), r1(m.ball.vx), r1(m.ball.vy)],
      p: m.players.map(p => [r1(p.x), r1(p.y), r1(p.vx), r1(p.vy), (p.ground ? 1 : 0) | (p.swing > 0 ? 2 : 0) | (p.face > 0 ? 4 : 0)]),
      sc: m.score, tt: m.touchTeam, tc: m.touches, ts: m.touchSeq, lt: m.lastToucher, sv: m.server, w: m.winner, lp: m.lastPoint == null ? -1 : m.lastPoint,
      pa: m.paused ? 1 : 0, ev, pg: m.players.map(p => p.kind === "net" ? Math.round((seatGuest(p.seat) || {}).rtt || 0) : -1)
    };
    for (const g of room.H.inside()) if (g.seat >= 0) room.H.send(g, Object.assign({}, base, { a: g.ack }));
  }
  const seatGuest = s => room && [...room.H.inside()].find(g => g.seat === s);

  /* ---------- guest side ---------- */
  function startGuest(d) {
    stopSession();
    const seats = d.seats.map(s => ({ team: s.team ? 1 : 0, kind: s.kind === "cpu" ? "cpu" : "net", name: N.cleanName(s.name) }));
    sess = { kind: "guest", me: d.you | 0, seats, target: d.target | 0, snaps: [], off: null, own: null, hist: [], seq: 0, pred: null, armed: 0, err: { x: 0, y: 0 }, lastEvK: 0, viewBall: null, predSound: 0 };
    setFigs(seats, sess.me);
    prevHeld = 0; playing = true; show("pPlay");
  }
  const nowTicks = () => performance.now() / TICK;
  const renderTick = () => sess.off == null ? 0 : nowTicks() + sess.off - INTERP;
  function onSnap(d) {
    if (!sess || sess.kind !== "guest" || !Array.isArray(d.p) || !Array.isArray(d.b) || d.p.length !== sess.seats.length) return;
    const o = d.k - nowTicks();
    if (sess.off == null || o > sess.off) sess.off = o; else sess.off += (o - sess.off) * .02;
    sess.snaps.push(d); if (sess.snaps.length > 40) sess.snaps.shift();
    /* own player: take the host's word, then replay the presses it hasn't seen yet */
    const sp = d.p[sess.me];
    if (sp && typeof d.a === "number") {
      const was = sess.own && { x: sess.own.x, y: sess.own.y };
      if (!sess.own) sess.own = { team: sess.seats[sess.me].team, x: 0, y: 0, vx: 0, vy: 0, ground: true, face: 1, jbuf: 0, cool: 0, swing: 0, bump: 0 };
      const o2 = sess.own; o2.x = +sp[0] || 0; o2.y = +sp[1] || 0; o2.vx = +sp[2] || 0; o2.vy = +sp[3] || 0; o2.ground = !!(sp[4] & 1);
      sess.hist = sess.hist.filter(h => h.q > d.a);
      for (const h of sess.hist) movePlayer(o2, h.b);
      if (was) { const ex = was.x - o2.x, ey = was.y - o2.y; if (Math.hypot(ex, ey) > 90) sess.err = { x: 0, y: 0 }; else { sess.err.x += ex; sess.err.y += ey } }
    }
  }
  function guestTick() {
    if (!sess.own) return;
    const bits = readBits(), rt = renderTick();
    sess.seq++;
    room.G.send({ t: "i", q: sess.seq, b: bits, v: Math.max(0, Math.round(rt)) });
    sess.hist.push({ q: sess.seq, b: bits }); if (sess.hist.length > 180) sess.hist.shift();
    movePlayer(sess.own, bits);
    /* show my own hit straight away; the host confirms it a moment later */
    if (bits & B.PHIT) { sess.armed = 9; sess.own.swing = 10 }
    const vb = sess.viewBall, st = sess.lastState;
    if (sess.armed > 0) {
      sess.armed--;
      if (!sess.pred && vb && st === "play" && sess.own.cool <= 0 && reaches(sess.own, vb.x, vb.y)) {
        const v = hitVelocity(sess.own, bits | (prevHeld & B.DOWN), vb.y);
        sess.pred = { x: vb.x, y: vb.y, vx: v.vx, vy: v.vy, seq: sess.viewTs, age: 0, out: 0 };
        sess.own.cool = 14; sess.armed = 0; sfx(v.kind); sess.predSound = sess.seq;
        if (v.kind === "spike") shake = .12;
      }
    }
    if (sess.pred) { ballOnly(null, sess.pred); sess.pred.age++; if (sess.pred.age > 40 && !sess.pred.out) sess.pred.out = 1 }
  }
  /* what a guest sees: everyone else ~115 ms in the past, smoothly; their own player right now */
  function guestView(dt) {
    const sn = sess.snaps; if (!sn.length || !sess.own) return null;
    const rt = renderTick();
    let a = sn[0], b = sn[0];
    for (let i = 0; i < sn.length; i++) { if (sn[i].k <= rt) a = sn[i]; if (sn[i].k > rt) { b = sn[i]; break } b = sn[i] }
    const span = b.k - a.k, f = span > 0 ? Math.max(0, Math.min(1, (rt - a.k) / span)) : 0;
    const ext = span > 0 ? 0 : Math.max(0, Math.min(6, rt - a.k)) / 60;
    const L = (u, v) => u + (v - u) * f;
    const cur = rt >= b.k ? b : a;
    for (const s of sn) if (s.k <= rt && s.k > sess.lastEvK) { sess.lastEvK = s.k; for (const e of (Array.isArray(s.ev) ? s.ev : [])) {
      if (e[1] === "hit" && e[2] === sess.me && sess.predSound) { sess.predSound = 0; continue }
      present(e.slice(1), sess.me) } }
    let bx = L(a.b[0], b.b[0]) + a.b[2] * ext, by = Math.max(C.BR, L(a.b[1], b.b[1]) + a.b[3] * ext - 310 * ext * ext);
    sess.viewTs = cur.ts; sess.lastState = STATES[cur.st] || "play";
    sess.viewBall = { x: bx, y: by };
    /* blend my predicted hit back into the host's ball once the host has it (or turned it down) */
    const P = sess.pred;
    if (P) {
      if (!P.out && cur.ts > P.seq) P.out = 1;
      if (P.out) P.out += dt * 7;
      const k = Math.min(1, P.out ? P.out - 1 : 0);
      bx = P.x + (bx - P.x) * k; by = P.y + (by - P.y) * k;
      if (P.out >= 2) sess.pred = null;
    }
    const dec = Math.pow(.0005, dt); sess.err.x *= dec; sess.err.y *= dec;
    const players = sess.seats.map((s, i) => {
      if (i === sess.me) { const o = sess.own; return { x: o.x + sess.err.x, y: Math.max(0, o.y + sess.err.y), vx: o.vx, ground: o.ground, swing: o.swing, face: o.face, team: s.team } }
      const pa = a.p[i], pb = b.p[i];
      return { x: L(pa[0], pb[0]) + pa[2] * ext, y: L(pa[1], pb[1]), vx: pa[2], ground: !!(cur.p[i][4] & 1), swing: cur.p[i][4] & 2 ? 5 : 0, face: cur.p[i][4] & 4 ? 1 : -1, team: s.team };
    });
    const pg = Array.isArray(cur.pg) ? cur.pg : [];
    return {
      ball: { x: bx, y: by, vx: a.b[2] }, players, score: cur.sc, target: sess.target, state: STATES[cur.st] || "play", timer: cur.tm, server: cur.sv,
      touches: cur.tc, touchTeam: cur.tt, winner: cur.w, lastPoint: cur.lp, paused: !!cur.pa, me: sess.me,
      cornerL: `ping ${pg[sess.me] > 0 ? pg[sess.me] : "–"} ms`
    };
  }

  /* ================= main loops ================= */
  /* the game ticks on a timer (so a host keeps running smoothly), drawing happens on animation frames */
  setInterval(() => {
    const now = performance.now(); acc += now - lastT; lastT = now;
    let n = 0;
    while (acc >= TICK && n < 8) {
      acc -= TICK; n++;
      if (!sess) continue;
      if (sess.kind === "guest") guestTick(); else localTick();
    }
    if (acc > TICK * 8) acc = 0;
  }, 4);
  let lastF = performance.now();
  function frame(now) {
    const dt = Math.min(.1, (now - lastF) / 1000); lastF = now;
    let V = null;
    if (sess && sess.kind === "guest") V = guestView(dt);
    else if (sess) {
      const m = sess.m;
      V = viewOf(m, { me: sess.me, demo: sess.kind === "demo" });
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
    if (id === "pJoin") $("joinCode").focus();
  });
  $("ctlBack").onclick = () => show(ctlFrom === "pPause" ? "pPause" : "pMenu");
  function seg(id, cb) {
    const el = $(id);
    el.addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; el.querySelectorAll("button").forEach(x => x.setAttribute("aria-pressed", x === b)); if (cb) cb(+b.dataset.v) });
    return () => +el.querySelector("[aria-pressed=true]").dataset.v;
  }
  const soloMode = seg("soloMode"), soloPts = seg("soloPts"), hostMode = seg("hostMode"), hostPts = seg("hostPts");
  $("name").value = store.get("name", "");
  $("name").addEventListener("change", e => { e.target.value = N.cleanName(e.target.value); store.set("name", e.target.value) });
  const myName = () => N.cleanName($("name").value);

  $("soloGo").onclick = () => {
    const two = soloMode() === 2, seats = [{ team: 0, kind: "local", name: myName() }];
    if (two) seats.push({ team: 0, kind: "cpu", name: "CPU Ash" });
    seats.push({ team: 1, kind: "cpu", name: "CPU Rin" }); if (two) seats.push({ team: 1, kind: "cpu", name: "CPU Juno" });
    startLocal("solo", seats, soloPts(), 0);
  };

  function togglePause() {
    if (!sess || sess.kind === "demo") return;
    if (!$("pPause").hidden || (!$("pControls").hidden && ctlFrom === "pPause")) { resume(); return }
    if (sess.kind !== "guest") sess.m.paused = true;
    $("pauseP").textContent = sess.kind === "guest" ? "The match keeps going for the others while this menu is open." : sess.kind === "host" ? "The match is paused for everyone." : "";
    keys.clear(); touchK.clear(); show("pPause");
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
    if (sess.kind === "solo") { const seats = sess.seats, tg = m.target; btn("▶ Rematch", "", () => startLocal("solo", seats, tg, 0)); btn("Menu", "ghost", () => { stopSession(); startDemo(); show("pMenu") }) }
    if (sess.kind === "host") { btn("▶ Rematch", "", startMatch); btn("Back to the room", "ghost", backToRoom); btn("Close room", "red", closeRoom) }
    playing = false; show("pOver");
  }

  /* ---------- hosting ---------- */
  let room = null, reqQ = [];
  $("hostGo").onclick = () => {
    if (!window.Peer && !(N.DEV && new URLSearchParams(location.search).get("net") === "local")) { say($("hostMsg"), "Online play couldn't load. Check your connection or ad blocker and reload.", 0); return }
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
      onGone(g) {
        reqQ = reqQ.filter(x => x !== g); if (curReq === g) closeReq();
        const s = room && room.seats.find(x => x.gid === g.id);
        if (s) {
          s.kind = "empty"; s.gid = null;
          if (sess && sess.kind === "host" && g.seat >= 0 && sess.m.players[g.seat]) { const p = sess.m.players[g.seat]; p.kind = "cpu"; toast(`${g.name} left. The CPU takes over.`) }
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
    reqTimer = setInterval(() => { left--; $("reqT").textContent = Math.max(0, left); if (left <= 0) { closeReq() } }, 1000);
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
    li(myName(), "(you, host)");
    for (const g of gs) li(g.name, g.rtt ? `${Math.round(g.rtt)} ms` : "", g);
    /* seats: pick who plays where */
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
    $("seatNote").textContent = [room.mode === 2 ? "2 v 2" : "1 v 1", `to ${room.target}`, empties ? `Empty seats are played by the CPU.` : "", parked.length ? `Not seated (will watch the score only): ${parked.map(g => g.name).join(", ")}.` : ""].filter(Boolean).join(" · ");
    $("startGo").disabled = !room.seats.some(s => s.kind === "host");
    $("startGo").title = room.seats.some(s => s.kind === "host") ? "" : "Give yourself a seat first";
  }
  function lobbyOut() {
    if (!room || !room.H) return;
    const seats = room.seats.map(s => ({ kind: s.kind === "guest" ? "guest" : s.kind, name: s.kind === "host" ? myName() : s.kind === "guest" ? ((room.H.guests.get(s.gid) || {}).name || "?") : "" }));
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
    /* build the match: left team first, then right; empty seats become CPU players */
    const n = room.seats.length / 2, seats = [], gseat = new Map();
    room.seats.forEach((s, i) => {
      const team = i < n ? 0 : 1;
      if (s.kind === "host") seats.push({ team, kind: "local", name: myName() });
      else if (s.kind === "guest" && room.H.guests.get(s.gid)) { gseat.set(s.gid, seats.length); seats.push({ team, kind: "net", name: room.H.guests.get(s.gid).name }) }
      else seats.push({ team, kind: "cpu", name: "CPU " + ["Ash", "Rin", "Juno", "Mo"][i] });
    });
    const me = seats.findIndex(s => s.kind === "local");
    for (const g of room.H.inside()) { g.seat = gseat.has(g.id) ? gseat.get(g.id) : -1; g.q = []; g.last = 0; g.ack = 0 }
    room.H.inGame = true;
    const pub = seats.map(s => ({ team: s.team, name: s.name, kind: s.kind === "cpu" ? "cpu" : "p" }));
    for (const g of room.H.inside()) room.H.send(g, { t: "go", you: g.seat, target: room.target, seats: pub });
    startLocal("host", seats, room.target, me);
    sess.pingI = setInterval(() => room && room.H.ping(), 1000);
  }
  function backToRoom() { stopSession(); room.H.inGame = false; for (const g of room.H.inside()) g.seat = -1; startDemo(); show("pRoom"); renderRoom(); lobbyOut() }
  function closeRoom() { if (room && room.H) room.H.close(); room = null; reqQ = []; if ($("req").open) closeReq(); stopSession(); startDemo(); show("pMenu") }
  $("roomClose").onclick = closeRoom;
  setInterval(() => { if (room && room.H && !room.H.inGame && !$("pRoom").hidden) { room.H.ping(); renderRoomPings() } }, 1000);
  function renderRoomPings() { const lis = $("who").querySelectorAll("li small"); const gs = room.H.inside(); gs.forEach((g, i) => { if (lis[i + 1]) lis[i + 1].textContent = g.rtt ? `${Math.round(g.rtt)} ms` : "" }) }

  /* ---------- joining ---------- */
  $("joinCode").addEventListener("input", e => { const c = N.cleanCode(e.target.value); e.target.value = c.length > 4 ? N.fmtCode(c) : c });
  $("joinF").onsubmit = e => {
    e.preventDefault();
    const code = N.cleanCode($("joinCode").value);
    if (code.length !== 8) { say($("joinMsg"), "Room codes have 8 characters, like ABCD-EFGH.", 0); return }
    if (!window.Peer && !(N.DEV && new URLSearchParams(location.search).get("net") === "local")) { say($("joinMsg"), "Online play couldn't load. Check your connection or ad blocker and reload.", 0); return }
    say($("joinMsg"), "Connecting…", 1);
    $("waitH").textContent = "Connecting…"; $("waitP").textContent = "Looking for the room."; $("gSeats").textContent = "";
    show("pWait");
    room = { G: null };
    room.G = N.Guest({
      code, name: myName(),
      onWait() { $("waitH").textContent = "Waiting for the host…"; $("waitP").textContent = "The host has to let you in." },
      onMsg: guestMsg,
      onClose(why) { const wasIn = !!sess && sess.kind === "guest"; room = null; stopSession(); startDemo(); $("msgH").textContent = wasIn ? "Match over" : "Couldn't join"; $("msgP").textContent = why; show("pMsg") }
    });
  };
  function guestMsg(d) {
    if (d.t === "s") return onSnap(d);
    if (d.t === "lobby" && Array.isArray(d.seats)) {
      if (sess && sess.kind === "guest") { stopSession(); startDemo() }
      $("waitH").textContent = "You're in!"; $("waitP").textContent = `${d.mode === 2 ? "2 v 2" : "1 v 1"} to ${d.target | 0}. Waiting for the host to start.`;
      const box = $("gSeats"); box.textContent = "";
      const n = d.seats.length / 2;
      for (let t = 0; t < 2; t++) {
        const dv = document.createElement("div"); dv.className = "team " + (t ? "r" : "l");
        const h = document.createElement("h3"); h.textContent = TEAM[t]; dv.append(h);
        d.seats.slice(t * n, t * n + n).forEach((s, k) => { const r = document.createElement("div"); r.className = "seat"; const sp = document.createElement("span");
          sp.textContent = (s.kind === "cpu" || s.kind === "empty") ? "CPU" : N.cleanName(s.name) + (t * n + k === d.you ? " (you)" : ""); r.append(sp); dv.append(r) });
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
  if (N.DEV) window.__ns = () => sess && sess.m ? { state: sess.m.state, timer: sess.m.timer, ball: { ...sess.m.ball }, score: sess.m.score.slice() } : null;
  addEventListener("beforeunload", () => { if (room && room.H) room.H.close(); if (room && room.G) room.G.leave() });
})();
