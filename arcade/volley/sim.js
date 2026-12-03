/* Night Spike: rules, physics and the CPU player. Units are metres and seconds, 60 ticks a second.
   Court: x runs along the court (net at x = 0, left team on x < 0), z across it, y up.
   The host runs this; online guests only predict their own player with movePlayer() and computeHit(). */
(function (root) {
  const C = {
    HL: 8, HW: 4,            // half length / half width of the court (16 x 8 m)
    NETH: 2.24, NETB: 1.0,   // net top height, and height of the net band (below it the ball passes under)
    ANT: 4.3,                // the ball must cross the net between the antennas, |z| < ANT
    R: .11, G: 11, DT: 1 / 60, SUB: 4,
    RUN: 6.2, ACC: 45, JUMP: 4.7, GP: 15,
    HIST: 64,
    SWING: 14,               // ticks a swing stays "live" looking for the ball
    WHIFF: 20, AFTER: 26,    // recovery after a missed swing / after a contact
    SLIDE: 20, SLIDEV: 9.5, DOWN: 28   // slide: ticks of lunge, its speed, then ticks lying on the sand
  };
  /* input bits: held keys, plus "pressed this tick" edges so a tap is never lost */
  const B = { L: 1, R: 2, U: 4, D: 8, JUMP: 16, HIT: 32, SET: 64, PJUMP: 128, PHIT: 256, PSET: 512, PSLIDE: 1024 };
  const HELD = 127, PRESS = 1920;

  const dirOf = team => team ? -1 : 1;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  /* deterministic scatter so a guest's prediction of their own hit matches the host */
  function rng(seed) { let s = (seed * 2654435761) >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296 } }
  const gauss = r => (r() + r() + r() - 1.5) / .5;

  function home(m, p) {
    const d = dirOf(p.team), mates = m.players.filter(q => q.team === p.team);
    if (mates.length < 2) return { x: -d * 5, z: 0 };
    return mates[0] === p ? { x: -d * 5.2, z: -1.8 } : { x: -d * 4.6, z: 1.8 };
  }

  /* seats: [{team, kind:'local'|'net'|'cpu', name}] */
  function newMatch(seats, target) {
    const m = {
      tick: 0, state: "serve", timer: 0, paused: false,
      score: [0, 0], target: target || 11,
      touches: 0, touchTeam: -1, touchSeq: 0, lastToucher: -1, lastKind: "", blocked: false,
      serveTeam: 0, serveIdx: [0, 0], server: 0, winner: -1, lastPoint: -1, why: "",
      ball: { x: -9, y: 1, z: 0, vx: 0, vy: 0, vz: 0, held: true },
      players: seats.map((s, i) => ({
        seat: i, team: s.team, kind: s.kind, name: s.name,
        x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, ground: true, face: 0,
        swing: 0, swingK: "hit", swingSeen: 0, cool: 0, jbuf: 0, lastB: 0, slide: 0, down: 0, sdx: 1, sdz: 0, slideSeen: 0,
        ai: { seq: -1, wait: 0, ex: 0, ez: 0, leave: false, block: false, aim: [0, 0] }
      })),
      hist: new Array(C.HIST), events: []
    };
    m.teamSize = [0, 1].map(t => m.players.filter(p => p.team === t).length);
    resetRally(m);
    return m;
  }

  function resetRally(m) {
    for (const p of m.players) { const h = home(m, p); p.x = h.x; p.z = h.z; p.y = 0; p.vx = p.vy = p.vz = 0; p.ground = true; p.swing = 0; p.cool = 0; p.slide = 0; p.down = 0; p.face = p.team ? Math.PI : 0 }
    const t = m.players.filter(p => p.team === m.serveTeam), s = t[m.serveIdx[m.serveTeam] % t.length];
    m.server = s.seat; s.x = -dirOf(s.team) * (C.HL + 1); s.z = 1.2;
    m.state = "serve"; m.timer = 0; m.touches = 0; m.touchTeam = -1; m.lastToucher = -1; m.blocked = false;
    m.ball.held = true; holdBall(m);
  }
  function holdBall(m) {
    const s = m.players[m.server], b = m.ball;
    b.x = s.x + dirOf(s.team) * .35; b.y = s.y + 1.1; b.z = s.z; b.vx = b.vy = b.vz = 0;
  }

  /* ---------------- players ---------------- */
  function movePlayer(p, b, serving) {
    let mx = (b & B.R ? 1 : 0) - (b & B.L ? 1 : 0), mz = (b & B.D ? 1 : 0) - (b & B.U ? 1 : 0);
    const n = Math.hypot(mx, mz); if (n) { mx /= n; mz /= n }
    /* slide: a fast lunge along the sand, then a moment lying down before you can move again */
    if ((b & B.PSLIDE) && p.ground && !p.slide && !p.down && !p.swing && !serving) {
      if (n) { p.sdx = mx; p.sdz = mz } else { p.sdx = Math.cos(p.face); p.sdz = Math.sin(p.face) }
      p.face = Math.atan2(p.sdz, p.sdx); p.slide = C.SLIDE; p.jbuf = 0;
    }
    if (p.slide || p.down) {
      const v = p.slide ? C.SLIDEV * (.45 + .55 * p.slide / C.SLIDE) : 0;
      p.vx += (p.sdx * v - p.vx) * (p.slide ? .5 : .25); p.vz += (p.sdz * v - p.vz) * (p.slide ? .5 : .25);
      if (p.slide && --p.slide === 0) p.down = C.DOWN; else if (p.down) p.down--;
      mx = mz = 0; b &= ~(B.PJUMP | B.JUMP); p.jbuf = 0;
    } else if (n) p.face = Math.atan2(mz, mx);
    const ctl = p.ground ? 1 : .25, sp = p.swing > 0 && p.ground ? .45 : 1, a = C.ACC * C.DT * ctl;
    if (!p.slide && !p.down) { p.vx += clamp(mx * C.RUN * sp - p.vx, -a, a); p.vz += clamp(mz * C.RUN * sp - p.vz, -a, a) }
    if (b & B.PJUMP) p.jbuf = 7;               // a jump pressed just before landing still counts
    if (p.jbuf > 0) { p.jbuf--; if (p.ground) { p.vy = C.JUMP; p.ground = false; p.jbuf = 0 } }
    p.x += p.vx * C.DT; p.z += p.vz * C.DT;
    if (!p.ground) { p.vy -= C.GP * C.DT; p.y += p.vy * C.DT; if (p.y <= 0) { p.y = 0; p.vy = 0; p.ground = true } }
    /* own half only, with room beyond the lines to chase balls; the server stays behind the baseline */
    const d = dirOf(p.team);
    if (serving) p.x = d > 0 ? clamp(p.x, -C.HL - 3, -C.HL - .2) : clamp(p.x, C.HL + .2, C.HL + 3);
    else p.x = d > 0 ? clamp(p.x, -C.HL - 3, -.35) : clamp(p.x, .35, C.HL + 3);
    p.z = clamp(p.z, -C.HW - 2.5, C.HW + 2.5);
    if (p.cool > 0) p.cool--;
    if (p.swing > 0) { p.swing--; if (p.swing === 0 && p.cool === 0) p.cool = C.WHIFF }
  }

  /* can a player reach the ball, and how cleanly (q 0..1, -1 = out of reach) */
  function reach(p, kind, bx, by, bz) {
    if (kind === "dig") {
      /* sliding: arms stretched out in front, close to the sand */
      const dh = Math.hypot(bx - (p.x + p.sdx * .6), bz - (p.z + p.sdz * .6)), rel = by - p.y;
      if (dh > 1.3 || rel < 0 || rel > 1.15) return -1;
      return clamp(.6 - .35 * dh / 1.3, 0, .6);
    }
    const dh = Math.hypot(bx - p.x, bz - p.z), rel = by - p.y;
    let max, lo, hi, mid;
    if (!p.ground) { max = 1.05; lo = 1.2; hi = 3.1; mid = 2.4 }
    else if (kind === "set") { max = 1.05; lo = .8; hi = 2.9; mid = 1.9 }
    else { max = 1.2; lo = .15; hi = 2.0; mid = .85 }
    if (dh > max || rel < lo || rel > hi) return -1;
    return clamp(1 - .55 * dh / max - .45 * Math.abs(rel - mid) / ((hi - lo) / 2), 0, 1);
  }

  /* launch the ball from where it is so it reaches a target in T seconds */
  function launch(b, tx, ty, tz, T) { b.vx = (tx - b.x) / T; b.vz = (tz - b.z) / T; b.vy = (ty - b.y + .5 * C.G * T * T) / T }
  /* raise the arc until it clears the net (if it crosses it) */
  function clearNet(b, tx, ty, tz, T) {
    for (let i = 0; i < 40; i++) {
      launch(b, tx, ty, tz, T);
      if ((b.x < 0) === (tx < 0) || Math.abs(b.vx) < 1e-6) return;
      const t0 = -b.x / b.vx, y0 = b.y + b.vy * t0 - .5 * C.G * t0 * t0;
      if (y0 > C.NETH + .3) return;
      T += .05;
    }
  }

  /* what a contact does. ctx needs {touchTeam, touches, touchSeq, players}. Pure, so a guest can predict it. */
  function computeHit(ctx, p, bits, ball, q, kind) {
    const d = dirOf(p.team), r = rng(ctx.touchSeq * 31 + p.seat * 7 + 1);
    const mates = ctx.players.filter(o => o.team === p.team && o.seat !== p.seat);
    const myT = ctx.touchTeam === p.team ? ctx.touches : 0;
    /* aim: toward the net = deeper, away = shorter; up/down on screen = across the court */
    const ax = ((bits & B.R ? 1 : 0) - (bits & B.L ? 1 : 0)) * d, az = (bits & B.D ? 1 : 0) - (bits & B.U ? 1 : 0);
    const b = { x: ball.x, y: ball.y, z: ball.z };
    const err = s => gauss(r) * s * (1 - q);
    let out;
    if (kind === "serve") {
      const jump = !p.ground;
      clearNet(b, d * (5 + ax * 2.2) + err(1.6), 0, az * 2.6 + err(1.6), jump ? .9 : 1.35);
      out = jump ? "spike" : "serve";
    } else if (!p.ground && kind === "hit" && ball.y > C.NETH + .1) {
      clearNet(b, d * (4.6 + ax * 2.4) + err(1.8), 0, az * 3 + p.z * .15 + err(1.8), .42 + Math.abs(ball.x) * .015);
      out = "spike";
    } else if (!p.ground) {
      if (kind === "set") clearNet(b, d * (1.4 + r() * .6), 0, az * 2.4 + err(1), .85);
      else clearNet(b, d * (3.6 + ax * 2) + err(1.4), 0, az * 2.8 + err(1.4), 1);
      out = kind === "set" ? "tip" : "roll";
    } else if (myT >= 2) {
      clearNet(b, d * (5.5 + ax * 1.5) + err(2), 0, az * 2.5 + err(2), 1.4);
      out = "free";
    } else if (kind === "set" && kind !== "dig") {
      const who = mates.length ? mates.reduce((a, o) => Math.abs(o.x) < Math.abs(a.x) ? o : a, mates[0]) : p;
      const tz = clamp((who === p ? p.z : who.z) + az * 1.2, -3, 3);
      launch(b, -d * 1.1 + err(.9), 2.4, tz + err(.9), 1.15);
      out = "set";
    } else {
      const tz = clamp(p.z * .35 + az * 1.2, -2.5, 2.5);
      launch(b, -d * 2 + err(1.6), 1.5, tz + err(1.6), kind === "dig" ? 1.4 : 1.25);
      out = kind === "dig" ? "dig" : "pass";
    }
    return { vx: b.vx, vy: b.vy, vz: b.vz, kind: out };
  }

  /* ---------------- ball ---------------- */
  /* one tick in four small steps, checking the path between steps so the ball can't skip through the net.
     Returns "ground", "net", or a fault: "antenna" / "under". */
  function ballStep(b) {
    const h = C.DT / C.SUB;
    let hitNet = "";
    for (let i = 0; i < C.SUB; i++) {
      const px = b.x, py = b.y;
      b.vy -= C.G * h;
      b.x += b.vx * h; b.y += b.vy * h; b.z += b.vz * h;
      if ((px < 0) !== (b.x < 0)) {
        const f = px / (px - b.x), y = py + (b.y - py) * f;
        if (Math.abs(b.z) > C.ANT && y > C.NETH - C.NETB) return "antenna";
        if (y < C.NETH - C.NETB - C.R) return "under";
        if (y < C.NETH + C.R) {
          if (y > C.NETH - C.R * .5) { b.vy = Math.abs(b.vy) * .3 + 1.2; b.vx *= .45 }     // clips the tape and dribbles over
          else { b.x = px > 0 ? C.R + .01 : -C.R - .01; b.vx = -b.vx * .3; b.vz *= .6; b.vy *= .5; hitNet = "net" }
        }
      }
      if (b.y <= C.R) { b.y = C.R; return "ground" }
    }
    return hitNet;
  }
  const isIn = b => Math.abs(b.x) <= C.HL + C.R && Math.abs(b.z) <= C.HW + C.R;

  function touch(m, p, kind) {
    const team = p.team;
    if (m.touchTeam === team) {
      if (m.teamSize[team] > 1 && m.lastToucher === p.seat && m.lastKind !== "block") { fault(m, team, "Double touch"); return false }
      m.touches++;
    } else { m.touchTeam = team; m.touches = 1 }
    m.blocked = false;
    m.lastToucher = p.seat; m.lastKind = kind; m.touchSeq++;
    m.events.push(["hit", p.seat, kind]);
    if (m.touches > 3) { fault(m, team, "Four touches"); return false }
    return true;
  }
  const fault = (m, team, why) => point(m, 1 - team, why);
  function point(m, team, why) {
    if (m.state !== "play") return;
    m.score[team]++; m.state = "point"; m.timer = 0; m.lastPoint = team; m.why = why || "";
    m.events.push(["pt", team, m.why]);
    if (m.score[team] >= m.target && m.score[team] - m.score[1 - team] >= 2) { m.winner = team; m.events.push(["win", team]) }
  }

  /* a live swing tries to meet the ball. Lag compensation: check against the ball as this player saw it
     (up to 20 ticks ago) if nobody touched it since, then replay the ball forward from that moment. */
  function trySwing(m, p, bits, seen, kind) {
    kind = kind || p.swingK;
    let k = Math.max(m.tick - 20, Math.min(m.tick, seen | 0)), h = null, q = -1, src = null;
    if (k < m.tick) { h = m.hist[k % C.HIST]; if (!h || h.tick !== k || h.seq !== m.touchSeq) h = null }
    if (h) { q = reach(p, kind, h.x, h.y, h.z); if (q >= 0) src = h }
    if (!src) { q = reach(p, kind, m.ball.x, m.ball.y, m.ball.z); if (q >= 0) { src = m.ball; k = m.tick } }
    if (!src) return;
    if (kind === "dig" && m.lastToucher === p.seat && m.touchTeam === p.team && m.touchSeq === p.digSeq) return;
    const v = computeHit(m, p, bits, src, q, kind);
    p.swing = 0; p.cool = C.AFTER; if (kind === "dig") p.digSeq = m.touchSeq + 1;
    if (!touch(m, p, v.kind)) return;
    const nb = { x: src.x, y: src.y, z: src.z, vx: v.vx, vy: v.vy, vz: v.vz };
    for (let i = k; i < m.tick; i++) if (ballStep(nb)) break;
    Object.assign(m.ball, nb);
  }

  /* blocks: a player in the air at the net stops a ball crossing in front of them */
  function tryBlock(m, prevX) {
    const b = m.ball;
    if ((prevX < 0) === (b.x < 0) || m.blocked) return;
    for (const p of m.players) {
      if (p.ground || Math.abs(p.x) > 1.1 || Math.abs(p.z - b.z) > .8) continue;
      if ((b.x < 0) !== (p.team === 0) || m.touchTeam === p.team) continue;
      if (b.y < C.NETH || b.y > p.y + 3.05) continue;
      const d = dirOf(p.team);
      b.x = -d * .25; b.vx = -d * (2 + Math.abs(b.vx) * .25); b.vy = -1.5; b.vz *= .4;
      /* a block isn't one of the three touches */
      m.blocked = true; m.touchTeam = p.team; m.touches = 0; m.lastToucher = p.seat; m.lastKind = "block"; m.touchSeq++;
      m.events.push(["hit", p.seat, "block"]);
      return;
    }
  }

  /* serving: the first press tosses the ball, the next press hits it while it's in reach */
  function serveAction(m, p, bits) {
    const ball = m.ball;
    if (ball.held) { ball.held = false; ball.vx = ball.vz = 0; ball.vy = 5.2; p.swing = 0; p.cool = 10; m.events.push(["toss", p.seat]); return }
    const q = Math.max(reach(p, "set", ball.x, ball.y, ball.z), reach(p, "hit", ball.x, ball.y, ball.z));
    if (q >= 0) serveHit(m, p, bits, q);
  }
  function serveHit(m, p, bits, q) {
    const v = computeHit(m, p, bits, m.ball, q, "serve");
    m.ball.vx = v.vx; m.ball.vy = v.vy; m.ball.vz = v.vz; m.ball.held = false;
    m.state = "play"; m.timer = 0; p.swing = 0; p.cool = C.AFTER;
    m.touchTeam = p.team; m.touches = 3; m.lastToucher = p.seat; m.lastKind = "serve"; m.touchSeq++;   // the serving side can't touch it again
    m.events.push(["hit", p.seat, v.kind]);
  }

  /* inputs: per seat {b, seen} (seen = the tick the player was looking at when they pressed) */
  function step(m, inputs) {
    m.events.length = 0;
    if (m.paused) return;
    m.tick++;
    const ps = m.players;
    for (const p of ps) {
      const inp = inputs[p.seat] || { b: 0, seen: m.tick };
      let b = inp.b, seen = inp.seen;
      if (p.kind === "cpu") { b = ai(m, p); seen = m.tick }
      const wasSliding = p.slide;
      movePlayer(p, b, m.state === "serve" && p.seat === m.server);
      if (p.slide && !wasSliding) p.slideSeen = seen;
      p.lastB = b;
      /* a new swing only once the last one has finished and recovered: no spamming */
      if ((b & (B.PHIT | B.PSET)) && p.swing === 0 && p.cool === 0 && !p.slide && !p.down) {
        p.swing = C.SWING; p.swingK = b & B.PHIT ? "hit" : "set"; p.swingSeen = seen;
        if (m.state === "serve" && m.server === p.seat) serveAction(m, p, b);
      }
    }
    if (m.state === "serve") {
      m.timer++;
      const b = m.ball, s = ps[m.server];
      if (b.held) holdBall(m);
      else { ballStep(b); if (b.vy < 0 && b.y < s.y + .9) { b.held = true; holdBall(m) } }    // missed the toss: catch it, try again
      if (m.timer > 480 && b.held) { b.held = false; b.vy = 5.2 }                             // auto serve after 8 s
      else if (m.timer > 480 && b.vy < 0 && b.y < s.y + 2.3) serveHit(m, s, s.lastB, .7);
    } else if (m.state === "play") {
      for (const p of ps) if (p.swing > 0 && m.state === "play") trySwing(m, p, p.lastB, p.swingSeen + (C.SWING - p.swing));
      /* sliding players dig anything low in front of them */
      for (const p of ps) if (p.slide > 0 && m.state === "play") trySwing(m, p, p.lastB, p.slideSeen + (C.SLIDE - p.slide), "dig");
      if (m.state === "play") {
        const px = m.ball.x, r = ballStep(m.ball), lt = ps[m.lastToucher];
        if (r === "antenna") fault(m, lt ? lt.team : m.serveTeam, "Outside the antenna");
        else if (r === "under") fault(m, lt ? lt.team : m.serveTeam, "Under the net");
        else { tryBlock(m, px); if (r === "net") m.events.push(["net"]) }
        if (m.state === "play" && m.ball.y <= C.R + 1e-6) {
          if (isIn(m.ball)) point(m, m.ball.x < 0 ? 1 : 0, "In");
          else point(m, lt ? 1 - lt.team : 1 - m.serveTeam, "Out");
        }
      }
    } else if (m.state === "point") {
      m.timer++;
      const b = m.ball;
      if (b.y > C.R + 1e-6) ballStep(b); else { b.vx *= .85; b.vz *= .85; b.vy = 0; b.x += b.vx * C.DT; b.z += b.vz * C.DT }
      if (m.timer > 120) {
        if (m.winner >= 0) { m.state = "over"; m.timer = 0 }
        else { if (m.lastPoint !== m.serveTeam) { m.serveTeam = m.lastPoint; m.serveIdx[m.lastPoint]++ } resetRally(m) }
      }
    } else if (m.state === "over") m.timer++;
    m.hist[m.tick % C.HIST] = { tick: m.tick, x: m.ball.x, y: m.ball.y, z: m.ball.z, seq: m.touchSeq };
  }

  /* ---------------- CPU ---------------- */
  /* follow the ball forward: when and where does it come down to height h */
  function predict(m, h, maxT) {
    const b = { ...m.ball };
    for (let i = 1; i < (maxT || 240); i++) {
      const r = ballStep(b);
      if (r === "antenna" || r === "under") return null;
      if ((b.vy < 0 && b.y <= h) || r === "ground") return { x: b.x, z: b.z, t: i };
    }
    return null;
  }
  function ai(m, p) {
    const d = dirOf(p.team), A = p.ai, ball = m.ball, mates = m.players.filter(o => o.team === p.team);
    let b = 0;
    const go = (x, z, tol) => { tol = tol || .18; if (x > p.x + tol) b |= B.R; else if (x < p.x - tol) b |= B.L; if (z > p.z + tol) b |= B.D; else if (z < p.z - tol) b |= B.U };
    const aimBits = () => (A.aim[0] > 0 ? (d > 0 ? B.R : B.L) : A.aim[0] < 0 ? (d > 0 ? B.L : B.R) : 0) | (A.aim[1] < 0 ? B.U : A.aim[1] > 0 ? B.D : 0);
    if (A.seq !== m.touchSeq) {
      A.seq = m.touchSeq; A.wait = Math.hypot(ball.vx, ball.vz) > 11 ? 2 + (Math.random() * 4 | 0) : 5 + (Math.random() * 9 | 0);
      const big = Math.random() < .1 ? 1 : 0; A.ex = (Math.random() - .5) * (.6 + big * 2.2); A.ez = (Math.random() - .5) * (.6 + big * 2.2);
      A.leave = Math.random() < .85; A.block = Math.random() < .55; A.dive = Math.random() < .8; A.aim = [(Math.random() * 3 | 0) - 1, (Math.random() * 3 | 0) - 1];
    }
    if (m.state === "serve") {
      if (m.server === p.seat) {
        if (ball.held) return m.timer > 60 ? B.PHIT | B.HIT : 0;
        if (ball.vy < 0 && ball.y - p.y < 2.2) return B.PHIT | B.HIT | (Math.random() < .5 ? aimBits() : 0);
        return 0;
      }
      const h = home(m, p); go(h.x, h.z); return b;
    }
    if (m.state !== "play") { const h = home(m, p); go(h.x, h.z, .4); return b }
    if (A.wait > 0) { A.wait--; return p.lastB & (B.L | B.R | B.U | B.D) }
    const myT = m.touchTeam === p.team ? m.touches : 0;
    const land = predict(m, .1), mine = land && (land.x < 0) === (p.team === 0);
    if (mine && m.touchTeam !== p.team) {
      /* receive: the closest player goes; clearly-out balls are left to drop */
      const low = predict(m, .9) || land;
      const out = Math.abs(land.x) > C.HL + .35 || Math.abs(land.z) > C.HW + .35;
      const who = mates.reduce((a, o) => Math.hypot(o.x - low.x, o.z - low.z) < Math.hypot(a.x - low.x, a.z - low.z) ? o : a);
      if (out && A.leave) { const h = home(m, p); go(h.x, h.z); return b }
      if (who === p) {
        go(low.x - d * .25 + A.ex * .5, low.z + A.ez * .5, .1);
        /* too far to run to in time: dive for it */
        const far = Math.hypot(low.x - p.x, low.z - p.z), t = low.t / 60;
        if (p.ground && !p.slide && !p.down && far > C.RUN * t + .7 && far < C.RUN * t + 2.8 && low.t < 24 && A.dive) b |= B.PSLIDE;
      } else { const h = home(m, p); go(h.x * .8, h.z) }
      if (p.ground && ball.vy < 0 && reach(p, "hit", ball.x, ball.y, ball.z) > .15) b |= B.PHIT | B.HIT;
      return b;
    }
    if (m.touchTeam === p.team && myT === 1) {
      /* setter: whoever didn't pass (or me, alone) meets the ball and sets */
      const setter = mates.length > 1 ? mates.find(o => o.seat !== m.lastToucher) : p;
      const sp = predict(m, 1.9) || land;
      if (setter === p && sp) { go(sp.x - d * .15 + A.ex * .3, sp.z + A.ez * .3, .1); if (ball.vy < 0 && reach(p, "set", ball.x, ball.y, ball.z) > .2) b |= B.PSET | B.SET }
      else go(-d * 3, p.z > 0 ? 2 : -2);
      return b;
    }
    if (m.touchTeam === p.team && myT === 2) {
      /* attacker: get under the set, jump, spike */
      const att = mates.length > 1 ? mates.find(o => o.seat !== m.lastToucher) : p;
      const hit = predict(m, 2.75), apexT = C.JUMP / C.GP * 60;
      if (att === p && hit) {
        go(hit.x - d * .45, hit.z, .1);
        if (p.ground && hit.t <= apexT + 3 && Math.hypot(hit.x - d * .45 - p.x, hit.z - p.z) < .9) b |= B.PJUMP | B.JUMP;
        if (!p.ground && reach(p, "hit", ball.x, ball.y, ball.z) >= 0) b = B.PHIT | B.HIT | aimBits();
      } else if (p.ground && reach(p, "hit", ball.x, ball.y, ball.z) > .1) b |= B.PHIT | B.HIT;   // bad set: just get it over
      else if (att !== p) go(-d * 4.5, -p.z * .2);
      return b;
    }
    /* the ball is on the other side: defend, and sometimes block their attack */
    const oppAttack = m.touchTeam === 1 - p.team && m.touches >= 2 && Math.abs(ball.x) < 4;
    const front = mates.reduce((a, o) => Math.abs(o.x) < Math.abs(a.x) ? o : a);
    if (oppAttack && front === p && A.block) {
      go(-d * .7, clamp(ball.z, -3.5, 3.5), .12);
      const attacker = m.players.find(o => o.team !== p.team && !o.ground && Math.abs(o.x) < 2.5);
      if (attacker && p.ground && Math.abs(p.x) < 1.3) b |= B.PJUMP | B.JUMP;   // jump with the attacker
    } else { const h = home(m, p); go(h.x, clamp(h.z + ball.z * .3, -3.5, 3.5), .3) }
    return b;
  }

  root.NS = { C, B, HELD, PRESS, newMatch, step, movePlayer, reach, computeHit, ballStep, isIn, dirOf, home, predict };
})(typeof window !== "undefined" ? window : globalThis);
