/* Night Spike: rules, physics and the CPU player.
   The game is 2D underneath: x runs across the court (0..800, net at 400), y is height above the sand.
   One tick is 1/60 s. The host runs this; online guests only predict their own player with movePlayer(). */
(function (root) {
  const C = {
    W: 800, NET: 400, NETH: 120, BR: 12, DT: 1 / 60,
    GB: 620,      // ball gravity
    GP: 1500,     // player gravity
    RUN: 270, JUMP: 560, MAXV: 900,
    HIST: 64      // ticks of ball history kept for lag compensation
  };
  /* input bits: held keys, plus "pressed this tick" edges so a tap is never lost */
  const B = { L: 1, R: 2, JUMP: 4, DOWN: 8, HIT: 16, PJUMP: 32, PHIT: 64 };

  const dirOf = team => team ? -1 : 1;
  const sideMin = team => team ? C.NET + 22 : 18;
  const sideMax = team => team ? C.W - 18 : C.NET - 22;

  function home(m, p) {
    const mates = m.players.filter(q => q.team === p.team);
    let x = 200;
    if (mates.length > 1) x = mates[0] === p ? 130 : 300;
    return p.team ? C.W - x : x;
  }

  /* seats: [{team, kind:'local'|'net'|'cpu', name}] */
  function newMatch(seats, target) {
    const m = {
      tick: 0, state: "serve", timer: 0, paused: false,
      score: [0, 0], target: target || 15,
      touches: 0, touchTeam: -1, touchSeq: 0, lastToucher: -1,
      serveTeam: 0, serveIdx: [0, 0], server: 0, winner: -1,
      ball: { x: 60, y: 120, vx: 0, vy: 0 },
      players: seats.map((s, i) => ({
        seat: i, team: s.team, kind: s.kind, name: s.name,
        x: 0, y: 0, vx: 0, vy: 0, ground: true, face: dirOf(s.team),
        armed: 0, armSeen: 0, cool: 0, swing: 0, jbuf: 0, bump: 0,
        ai: { err: 0, seq: -1, wait: 0 }
      })),
      hist: new Array(C.HIST), events: []
    };
    resetRally(m);
    return m;
  }

  function teamOf(m, t) { return m.players.filter(p => p.team === t); }

  function resetRally(m) {
    for (const p of m.players) { p.x = home(m, p); p.y = 0; p.vx = p.vy = 0; p.ground = true; p.armed = 0; p.cool = 0; p.swing = 0; p.face = dirOf(p.team) }
    const t = teamOf(m, m.serveTeam), s = t[m.serveIdx[m.serveTeam] % t.length];
    m.server = s.seat;
    s.x = s.team ? C.W - 60 : 60;
    m.state = "serve"; m.timer = 0; m.touches = 0; m.touchTeam = -1; m.lastToucher = -1;
    holdBall(m);
  }

  function holdBall(m) {
    const s = m.players[m.server];
    m.ball.x = s.x + dirOf(s.team) * 16; m.ball.y = s.y + 92; m.ball.vx = m.ball.vy = 0;
  }

  /* -------- players -------- */
  function movePlayer(p, b) {
    const mv = (b & B.R ? 1 : 0) - (b & B.L ? 1 : 0);
    if (mv) p.face = mv;
    if (p.ground) p.vx = mv * C.RUN; else p.vx += (mv * C.RUN - p.vx) * 0.12;
    if (b & B.PJUMP) p.jbuf = 7;               // jump pressed a little early still counts
    if (p.jbuf > 0) { p.jbuf--; if (p.ground) { p.vy = C.JUMP; p.ground = false; p.jbuf = 0 } }
    p.x += p.vx * C.DT;
    if (!p.ground) { p.vy -= C.GP * C.DT; p.y += p.vy * C.DT; if (p.y <= 0) { p.y = 0; p.vy = 0; p.ground = true } }
    p.x = Math.max(sideMin(p.team), Math.min(sideMax(p.team), p.x));
    if (p.cool > 0) p.cool--;
    if (p.swing > 0) p.swing--;
    if (p.bump > 0) p.bump--;
  }

  /* generous reach box above and around the player */
  function reaches(p, bx, by) {
    const dx = bx - p.x, dy = by - p.y;
    return Math.abs(dx) <= 48 && dy >= 4 && dy <= 116;
  }

  /* what a hit does: bump on the ground, set with down held, spike or lob in the air */
  function hitVelocity(p, b, by) {
    const d = dirOf(p.team), mv = (b & B.R ? 1 : 0) - (b & B.L ? 1 : 0), toward = mv * d;
    if (p.ground) {
      if (b & B.DOWN) return { kind: "set", vx: d * 40 + mv * 70, vy: 640 };
      return { kind: "bump", vx: d * 120 + mv * 85, vy: 500 };
    }
    if (by - p.y > 62) {
      if (toward < 0) return { kind: "lob", vx: d * 250, vy: 330 };
      return { kind: "spike", vx: d * (560 + toward * 150), vy: -120 - toward * 170 };
    }
    return { kind: "bump", vx: d * 200 + mv * 60, vy: 390 };
  }

  /* -------- ball -------- */
  function ballOnly(m, b) {
    b.vy -= C.GB * C.DT;
    const sp = Math.hypot(b.vx, b.vy); if (sp > C.MAXV) { b.vx *= C.MAXV / sp; b.vy *= C.MAXV / sp }
    const px = b.x;
    b.x += b.vx * C.DT; b.y += b.vy * C.DT;
    if (b.x < C.BR) { b.x = C.BR; b.vx = Math.abs(b.vx) * 0.8 }
    if (b.x > C.W - C.BR) { b.x = C.W - C.BR; b.vx = -Math.abs(b.vx) * 0.8 }
    /* net: a thin post up to NETH with a rounded top */
    if (b.y < C.NETH && Math.abs(b.x - C.NET) < C.BR + 3) {
      const s = px < C.NET ? -1 : 1; b.x = C.NET + s * (C.BR + 3); b.vx = s * Math.abs(b.vx) * 0.45;
    }
    const tx = b.x - C.NET, ty = b.y - C.NETH, td = Math.hypot(tx, ty);
    if (td < C.BR + 3 && td > 0) {
      const nx = tx / td, ny = ty / td, vn = b.vx * nx + b.vy * ny;
      if (vn < 0) { b.vx -= 1.6 * vn * nx; b.vy -= 1.6 * vn * ny }
      b.x = C.NET + nx * (C.BR + 3); b.y = C.NETH + ny * (C.BR + 3);
    }
    if (b.y < C.BR) b.y = C.BR;
  }

  function touch(m, p, kind) {
    if (m.touchTeam === p.team) m.touches++; else { m.touchTeam = p.team; m.touches = 1 }
    m.lastToucher = p.seat; m.touchSeq++;
    m.events.push(["hit", p.seat, kind]);
    if (m.touches > 3) point(m, 1 - p.team, "4 touches");
  }

  function point(m, team, why) {
    if (m.state !== "play") return;
    m.score[team]++; m.state = "point"; m.timer = 0;
    m.events.push(["pt", team, why || ""]);
    if (m.score[team] >= m.target && m.score[team] - m.score[1 - team] >= 2) { m.winner = team; m.events.push(["win", team]) }
  }

  /* lag compensation: try the hit against the ball as this player saw it (up to 20 ticks ago),
     as long as nobody touched the ball since. If it connects, replay the ball forward from there. */
  function tryHit(m, p, b, seen) {
    if (m.state !== "play" || p.cool > 0) return false;
    let k = Math.max(m.tick - 20, Math.min(m.tick, seen | 0)), h = null;
    /* the ball may have bounced off this same player's body before their press arrived:
       the press replaces that bounce, as long as nothing else touched the ball since */
    const bb = p.bounce && p.bounce.tick > k && p.bounce.seqAfter === m.touchSeq ? p.bounce : null;
    if (k < m.tick) { h = m.hist[k % C.HIST]; if (!h || h.tick !== k || h.seq !== (bb ? bb.seqBefore : m.touchSeq)) h = null }
    let ok = false, src = null;
    if (h && reaches(p, h.x, h.y)) { ok = true; src = h }
    else if (reaches(p, m.ball.x, m.ball.y)) { ok = true; src = m.ball; k = m.tick }
    if (!ok) return false;
    const v = hitVelocity(p, b, src.y);
    const nb = { x: src.x, y: src.y, vx: v.vx, vy: v.vy };
    for (let i = k; i < m.tick; i++) ballOnly(m, nb);
    Object.assign(m.ball, nb);
    if (bb && src === h) { m.touchTeam = bb.tt; m.touches = bb.tc; p.bounce = null }
    p.cool = 14; p.swing = 10; p.armed = 0;
    touch(m, p, v.kind);
    return true;
  }

  /* inputs: per seat {b, seen} (seen = tick the player was looking at when they pressed) */
  function step(m, inputs) {
    m.events.length = 0;
    if (m.paused) return;
    m.tick++;
    const ps = m.players;
    for (const p of ps) {
      const inp = inputs[p.seat] || { b: 0, seen: m.tick };
      if (p.kind === "cpu") { inp.b = ai(m, p); inp.seen = m.tick }
      movePlayer(p, inp.b);
      if (inp.b & B.PHIT) { p.armed = 9; p.armSeen = inp.seen; p.swing = 10;
        if (m.state === "serve" && m.server === p.seat) serve(m, p, inp.b) }
      p.lastB = inp.b;
    }
    if (m.state === "serve") {
      holdBall(m); m.timer++;
      const s = ps[m.server];
      if (m.timer > (s.kind === "cpu" ? 70 : 300)) serve(m, s, 0);  // auto serve after 5 s
    } else if (m.state === "play") {
      /* buffered hit presses: a press counts for 9 ticks, so pressing a bit early still connects */
      for (const p of ps) if (p.armed > 0) { const el = 9 - p.armed; tryHit(m, p, p.lastB, p.armSeen + el); if (p.armed > 0) p.armed-- }
      if (m.state === "play") {
        ballOnly(m, m.ball);
        for (const p of ps) bodyBounce(m, p);
        if (m.state === "play" && m.ball.y <= C.BR + 0.01) point(m, m.ball.x < C.NET ? 1 : 0, "ground");
      }
    } else if (m.state === "point") {
      m.timer++;
      if (m.ball.y > C.BR) ballOnly(m, m.ball); else { m.ball.vx *= 0.9; m.ball.vy = 0 }
      if (m.timer > 90) {
        if (m.winner >= 0) { m.state = "over"; m.timer = 0 }
        else {
          const scorer = m.lastPoint;
          if (scorer !== m.serveTeam) { m.serveTeam = scorer; m.serveIdx[scorer]++ }
          resetRally(m);
        }
      }
    } else if (m.state === "over") m.timer++;
    for (const e of m.events) if (e[0] === "pt") m.lastPoint = e[1];
    m.hist[m.tick % C.HIST] = { tick: m.tick, x: m.ball.x, y: m.ball.y, vx: m.ball.vx, vy: m.ball.vy, seq: m.touchSeq };
  }

  function serve(m, p, b) {
    const d = dirOf(p.team), mv = (b & B.R ? 1 : 0) - (b & B.L ? 1 : 0);
    m.ball.vx = d * (300 + mv * d * 40); m.ball.vy = 470;
    m.state = "play"; m.timer = 0; p.swing = 10; p.cool = 14; p.bump = 20;
    m.touchTeam = p.team; m.touches = 3;     // the serve must go over: the receiving side starts fresh
    m.lastToucher = p.seat; m.touchSeq++;
    m.events.push(["serve", p.seat]);
  }

  /* the ball bounces off bodies too (counts as a touch) */
  function bodyBounce(m, p) {
    if (p.bump > 0 || m.state !== "play") return;
    const cx = p.x, cy = p.y + 38, b = m.ball, dx = b.x - cx, dy = b.y - cy, d = Math.hypot(dx, dy), R = 28 + C.BR;
    if (d >= R || d === 0) return;
    const nx = dx / d, ny = dy / d, rv = (b.vx - p.vx) * nx + (b.vy - p.vy) * ny;
    if (rv < 0) { b.vx -= 1.5 * rv * nx; b.vy -= 1.5 * rv * ny; b.vx += p.vx * 0.3; b.vy += Math.max(0, p.vy) * 0.3 }
    b.x = cx + nx * R; b.y = Math.max(C.BR, cy + ny * R);
    p.bump = 12;
    if (m.lastToucher !== p.seat || m.touchTeam !== p.team || p.cool <= 0) {
      p.bounce = { tick: m.tick, seqBefore: m.touchSeq, tt: m.touchTeam, tc: m.touches };
      touch(m, p, "body");
      p.bounce.seqAfter = m.touchSeq;
    }
  }

  /* -------- CPU -------- */
  /* where will the ball come down to hitting height on this side? */
  function predict(m, team, h) {
    const b = { ...m.ball };
    for (let i = 0; i < 200; i++) {
      ballOnly(m, b);
      const mine = team ? b.x > C.NET : b.x < C.NET;
      if (b.vy < 0 && b.y <= h) return mine ? { x: b.x, t: i } : null;
    }
    return null;
  }

  /* CPU: bump, set, then jump and spike; makes human-sized mistakes so rallies end */
  function ai(m, p) {
    const d = dirOf(p.team), A = p.ai, ball = m.ball;
    let b = 0;
    if (m.state === "serve") return (m.server === p.seat && m.timer > 50 && m.timer % 20 === 0) ? (B.PHIT | B.HIT | (Math.random() < .5 ? (d > 0 ? B.R : B.L) : 0)) : 0;
    if (A.seq !== m.touchSeq) {
      A.seq = m.touchSeq; A.wait = 5 + (Math.random() * 8 | 0);
      A.err = (Math.random() - 0.5) * 40 + (Math.random() < 0.14 ? (Math.random() < .5 ? -1 : 1) * (60 + Math.random() * 50) : 0);
    }
    if (A.wait > 0) { A.wait--; return p.lastB & (B.L | B.R) }
    let tx = home(m, p);
    const mates = teamOf(m, p.team), myT = m.touchTeam === p.team ? m.touches : 0;
    const low = m.state === "play" ? predict(m, p.team, 55) : null;
    /* on the last touches, meet the ball high near the net instead of under it */
    const high = m.state === "play" && myT >= 1 ? predict(m, p.team, 175) : null;
    const attack = high && Math.abs(high.x - C.NET) < 230 && high.t > 14;
    const tgt = attack ? high : low;
    const mine = tgt && mates.reduce((a, q) => Math.abs(q.x - tgt.x) < Math.abs(a.x - tgt.x) ? q : a) === p;
    if (mine) tx = tgt.x - d * (attack ? 18 : 10) + A.err;
    if (tx > p.x + 6) b |= B.R; else if (tx < p.x - 6) b |= B.L;
    if (m.state !== "play") return b;
    const onSide = p.team ? ball.x > C.NET : ball.x < C.NET;
    const by = ball.y - p.y, bx = ball.x - p.x;
    if (attack && mine && p.ground && high.t < 24 && Math.abs(tx - p.x) < 40) b |= B.JUMP | B.PJUMP;
    if (onSide && p.cool <= 0 && reaches(p, ball.x, ball.y) && (ball.vy < 0 || by < 80)) {
      b &= ~(B.L | B.R);
      const toNet = d > 0 ? B.R : B.L, away = d > 0 ? B.L : B.R;
      if (!p.ground) b |= Math.random() < .8 ? toNet : 0;           // spike, sometimes a flatter one
      else if (myT === 0) b |= mates.length > 1 ? 0 : away;         // dig: keep it on our side
      else if (myT === 1) b |= B.DOWN | (Math.abs(ball.x - C.NET) > 200 ? toNet : 0);  // set toward the net
      else b |= toNet;                                              // last touch: get it over
      b |= B.PHIT | B.HIT;
    }
    return b;
  }

  root.NS = { C, B, newMatch, step, movePlayer, reaches, hitVelocity, ballOnly, dirOf, home, predict };
})(typeof window !== "undefined" ? window : globalThis);
