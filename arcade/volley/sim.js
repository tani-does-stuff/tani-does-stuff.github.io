/* Night Spike: rules, physics and the CPU player. Units are metres and seconds, 60 ticks a second.
   Court: x runs along the court (net at x = 0, left team on x < 0), z across it, y up.
   The host runs this; online guests predict their own player with movePlayer(), steerAim(), assistBits() and computeHit(). */
(function (root) {
  const C = {
    HL: 8, HW: 4,            // half length / half width of the court (16 x 8 m)
    NETH: 2.24, NETB: 1.0,   // net top height, and height of the net band (below it the ball passes under)
    ANT: 4.3,                // the ball must cross the net between the antennas, |z| < ANT
    R: .11, G: 11, DT: 1 / 60, SUB: 4,
    RUN: 5.9, SPRINT: 6.9, ACC: 30, DEC: 46, TURN: 62, FACE: 13, JUMP: 4.7, GP: 15,
    HIST: 64,
    SWING: 14, SWING_ASSIST: 24,   // ticks a swing stays live looking for the ball (longer with assist)
    WHIFF: 20, AFTER: 26,          // recovery after a missed swing / after a contact
    SLIDE: 22, DOWN: 22, GETUP: 9,   // slide ticks, ticks on the sand, of which the last GETUP allow a slow start
    AIMV: 9,                       // crosshair speed, m/s
    GRACE: 12                      // ticks a landing next to an online player waits for their late save
  };
  /* input bits: held keys, "pressed this tick" edges (never lost), and the player's assist setting */
  const B = { L: 1, R: 2, U: 4, D: 8, JUMP: 16, HIT: 32, SET: 64, PJUMP: 128, PHIT: 256, PSET: 512, PSLIDE: 1024, ASSIST: 2048, SOFT: 4096 };   // SOFT: the direction bits come from assist (never sent over the network)
  const HELD = 127 | 2048, PRESS = 1920, DIRS = 15;

  /* characters: multipliers on the base player (1 = normal). set: +1 great setter, negative = poor; block: wide high blocks;
     serve: serve quality; meter: builds a super meter; dbl: a second jump in mid-air. */
  const CH = {
    chrome: { n: "Chrome", d: "A solid all-rounder with a head that catches the floodlights. Nothing fancy, nothing missing." },
    silk: { n: "Silk", d: "Sets like silk: every set lands perfectly, even off a hard ball. Can barely get off the ground.", jump: .62, set: 1 },
    rookie: { n: "Rookie", d: "A little weaker at everything, but every touch fills a super meter. When it's full, the next smash or jump serve is an unblockable SUPER.", spd: .94, jump: .93, power: .88, reach: .94, meter: 1 },
    hammer: { n: "Hammer", d: "The hardest smashes on the beach. Heavy on his feet, and his aim is twitchy.", power: 1.22, acc: .8, aimv: 1.35 },
    bonzo: { n: "Bonzo", d: "Monkey. Long arms, springy legs and a second jump in mid-air (press jump again). Monkey hands make his sets a bit wild.", jump: 1.08, reach: 1.18, dbl: 1, set: -.3, spd: 1.03 },
    wall: { n: "The Wall", d: "Blocks are wider, higher and slam the ball straight down. Sets and serves like a fridge.", block: 1, set: -.85, serve: .55 }
  };
  const ST0 = { spd: 1, jump: 1, power: 1, reach: 1, acc: 1, aimv: 1, set: 0, serve: 1, block: 0, meter: 0, dbl: 0 };
  for (const k in CH) CH[k] = Object.assign({}, ST0, CH[k]);
  const st = p => CH[p.ch] || CH.chrome;
  const jv = p => C.JUMP * st(p).jump;

  const dirOf = team => team ? -1 : 1;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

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
      serveTeam: 0, serveIdx: [0, 0], server: 0, winner: -1, lastPoint: -1, why: "", grace: null,
      ball: { x: -9, y: 1, z: 0, vx: 0, vy: 0, vz: 0, held: true },
      players: seats.map((s, i) => ({
        seat: i, team: s.team, kind: s.kind, name: s.name, ch: CH[s.ch] ? s.ch : "chrome", meter: 0, dj: 0,
        x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, ground: true, face: 0,
        swing: 0, swingK: "hit", swingSeen: 0, swingLen: C.SWING, cool: 0, jbuf: 0, lastB: 0,
        slide: 0, down: 0, sdx: 1, sdz: 0, sv0: 0, slideSeen: 0, digSeq: -1, ix: 0, iz: 0, runT: 0,
        aim: { on: false, x: 0, z: 0 },
        ai: { seq: -1, wait: 0, ex: 0, ez: 0, leave: false, block: false, dive: false, tx: 0, tz: 0 }
      })),
      hist: new Array(C.HIST), events: []
    };
    m.teamSize = [0, 1].map(t => m.players.filter(p => p.team === t).length);
    resetRally(m);
    return m;
  }

  function resetRally(m) {
    for (const p of m.players) {
      const h = home(m, p); p.x = h.x; p.z = h.z; p.y = 0; p.vx = p.vy = p.vz = 0; p.ground = true;
      p.swing = 0; p.cool = 0; p.slide = 0; p.down = 0; p.aim.on = false; p.face = p.team ? Math.PI : 0; p.ix = p.iz = 0; p.runT = 0;
    }
    const t = m.players.filter(p => p.team === m.serveTeam), s = t[m.serveIdx[m.serveTeam] % t.length];
    m.server = s.seat; s.x = -dirOf(s.team) * (C.HL + 1); s.z = 1.2;
    m.state = "serve"; m.timer = 0; m.served = false; m.touches = 0; m.touchTeam = -1; m.lastToucher = -1; m.lastKind = ""; m.blocked = false; m.grace = null;
    m.ball.held = true; holdBall(m);
  }
  function holdBall(m) {
    const s = m.players[m.server], b = m.ball;
    b.x = s.x + dirOf(s.team) * .35; b.y = s.y + 1.1; b.z = s.z; b.vx = b.vy = b.vz = 0;
  }

  /* ---------------- players ---------------- */
  /* movement with weight: speed builds over a moment (and a bit more on a longer run), braking is quick but not
     instant, reversing turns sharply, the body turns toward where it's going, and slides carry your running speed */
  const angTo = (a, b) => { let d = b - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d };
  function movePlayer(p, b, serving) {
    let mx = (b & B.R ? 1 : 0) - (b & B.L ? 1 : 0), mz = (b & B.D ? 1 : 0) - (b & B.U ? 1 : 0);
    const n = Math.hypot(mx, mz); if (n) { mx /= n; mz /= n }
    const S = st(p);
    if (b & B.SOFT) { mx *= .45; mz *= .45 }   /* assist only nudges you along, at under half speed */
    const spd = Math.hypot(p.vx, p.vz);
    /* slide: launched from your running speed, steerable a little, easing out */
    if ((b & B.PSLIDE) && p.ground && !p.slide && !p.down && !p.swing && !serving) {
      if (n) { p.sdx = mx; p.sdz = mz } else if (spd > .5) { p.sdx = p.vx / spd; p.sdz = p.vz / spd } else { p.sdx = Math.cos(p.face); p.sdz = Math.sin(p.face) }
      p.sv0 = clamp(Math.max(7.4, spd * 1.35), 7.4, 9.8); p.slide = C.SLIDE; p.jbuf = 0; p.runT = 0;
      p.face = Math.atan2(p.sdz, p.sdx);
    }
    if (p.slide) {
      if (n) { const t = angTo(Math.atan2(p.sdz, p.sdx), Math.atan2(mz, mx)), r = Math.atan2(p.sdz, p.sdx) + clamp(t, -.035, .035); p.sdx = Math.cos(r); p.sdz = Math.sin(r) }
      const f = p.slide / C.SLIDE, v = p.sv0 * (1 - .78 * (1 - f) * (1 - f));   // eases out toward the end
      p.vx += (p.sdx * v - p.vx) * .7; p.vz += (p.sdz * v - p.vz) * .7;
      p.face = Math.atan2(p.sdz, p.sdx);
      if (--p.slide === 0) p.down = C.DOWN;
      mx = mz = 0; b &= ~(B.PJUMP | B.JUMP); p.jbuf = 0;
    } else if (p.down) {
      /* on the sand: skid to a stop, then push back up (a slow first step is allowed at the end) */
      p.down--;
      const up = p.down < C.GETUP;
      if (!up) { p.vx *= .82; p.vz *= .82; mx = mz = 0 }
      b &= ~(B.PJUMP | B.JUMP); p.jbuf = 0;
      if (up) { mx *= .45; mz *= .45 }
    }
    /* in the air (or holding a tossed serve) the direction keys steer the crosshair, not the player */
    if (p.aim.on) mx = mz = 0;
    /* eased input: switching between straight and diagonal doesn't jerk */
    p.ix += (mx - p.ix) * .4; p.iz += (mz - p.iz) * .4;
    if (!p.slide && !(p.down && p.down >= C.GETUP)) {
      const il = Math.hypot(p.ix, p.iz), moving = il > .2;
      p.runT = moving ? Math.min(40, p.runT + 1) : Math.max(0, p.runT - 4);
      let top = (C.RUN + (C.SPRINT - C.RUN) * clamp((p.runT - 14) / 26, 0, 1)) * S.spd;
      if (p.swing > 0 && p.ground) top *= .6;
      if (p.down) top *= .45;
      const tx = il > 1 ? p.ix / il * top : p.ix * top, tz = il > 1 ? p.iz / il * top : p.iz * top;
      let dvx = tx - p.vx, dvz = tz - p.vz;
      /* which kind of change: speeding up, braking, or turning against the current run */
      const dot = p.vx * tx + p.vz * tz;
      let acc = (!moving ? C.DEC : dot < 0 ? C.TURN : C.ACC) * S.acc;
      if (moving && dot < 0) p.runT = Math.min(p.runT, 8);
      if (!p.ground) acc *= p.aim.on ? .06 : .22;
      const dl = Math.hypot(dvx, dvz), lim = acc * C.DT;
      if (dl > lim) { dvx *= lim / dl; dvz *= lim / dl }
      p.vx += dvx; p.vz += dvz;
    }
    /* face where you're going, turning smoothly */
    const sp2 = Math.hypot(p.vx, p.vz);
    if (!p.slide && sp2 > .6) p.face += clamp(angTo(p.face, Math.atan2(p.vz, p.vx)), -C.FACE * C.DT, C.FACE * C.DT);
    if (b & B.PJUMP) {
      if (S.dbl && !p.ground && !p.dj) { p.vy = Math.max(p.vy, jv(p) * .8); p.dj = 1 }   // a second jump in mid-air
      else p.jbuf = 7;                          // a jump pressed just before landing still counts
    }
    if (p.jbuf > 0) { p.jbuf--; if (p.ground) { p.vy = jv(p); p.ground = false; p.jbuf = 0 } }
    p.x += p.vx * C.DT; p.z += p.vz * C.DT;
    if (!p.ground) { p.vy -= C.GP * C.DT; p.y += p.vy * C.DT; if (p.y <= 0) { p.y = 0; p.vy = 0; p.ground = true; p.dj = 0 } }
    const d = dirOf(p.team), ox = p.x;
    if (serving) p.x = d > 0 ? clamp(p.x, -C.HL - 3, -C.HL - .2) : clamp(p.x, C.HL + .2, C.HL + 3);
    else p.x = d > 0 ? clamp(p.x, -C.HL - 3, -.35) : clamp(p.x, .35, C.HL + 3);
    if (p.x !== ox) p.vx = 0;
    const oz = p.z; p.z = clamp(p.z, -C.HW - 2.5, C.HW + 2.5); if (p.z !== oz) p.vz = 0;
    if (p.cool > 0) p.cool--;
    if (p.swing > 0) { p.swing--; if (p.swing === 0 && p.cool === 0) p.cool = C.WHIFF }
  }

  /* crosshair on the other half of the court, steered with the direction keys while it's active */
  function steerAim(p, b, active) {
    const d = dirOf(p.team);
    if (!active) { p.aim.on = false; return }
    if (!p.aim.on) { p.aim.on = true; p.aim.x = d * 4.6; p.aim.z = clamp(-p.z * .4, -2.5, 2.5) }
    const mx = (b & B.R ? 1 : 0) - (b & B.L ? 1 : 0), mz = (b & B.D ? 1 : 0) - (b & B.U ? 1 : 0), n = Math.hypot(mx, mz) || 1;
    const av = C.AIMV * st(p).aimv;
    p.aim.x += mx / n * av * C.DT; p.aim.z += mz / n * av * C.DT;
    p.aim.x = d > 0 ? clamp(p.aim.x, 1.2, C.HL + .6) : clamp(p.aim.x, -C.HL - .6, -1.2);
    p.aim.z = clamp(p.aim.z, -C.HW - .6, C.HW + .6);
  }

  /* can a player reach the ball, and how cleanly (q 0..1, -1 = out of reach). Fast balls are easier to get a hand to. */
  function reach(p, kind, bx, by, bz, fast) {
    if (kind === "dig") {
      const dh = Math.hypot(bx - (p.x + p.sdx * .6), bz - (p.z + p.sdz * .6)), rel = by - p.y, max = (fast ? 1.6 : 1.3) * st(p).reach;
      if (dh > max || rel < 0 || rel > 1.15) return -1;
      return clamp(.6 - .35 * dh / max, 0, .6);
    }
    const dh = Math.hypot(bx - p.x, bz - p.z), rel = by - p.y;
    let max, lo, hi, mid;
    if (!p.ground) { max = 1.15; lo = 1.2; hi = 3.15; mid = 2.4 }
    else if (kind === "set") { max = 1.05; lo = .8; hi = 2.9; mid = 1.9 }
    else { max = fast ? 1.6 : 1.2; lo = fast ? .05 : .15; hi = 2.0; mid = .85 }
    max *= st(p).reach;
    if (dh > max || rel < lo || rel > hi) return -1;
    return clamp(1 - .55 * dh / max - .45 * Math.abs(rel - mid) / ((hi - lo) / 2), 0, 1);
  }
  /* jump timing: anything within about 1.2 m/s of the top of the jump counts as perfect */
  const jumpTiming = p => 1 - clamp((Math.abs(p.vy) - 1.2) / (Math.max(2, jv(p)) - 1.2), 0, 1);
  /* early or late, for the feedback popup */
  function grade(p, kind, by, q, tq) {
    const g = tq == null ? q : .5 * q + .5 * tq;
    if (g >= .78) return "PERFECT";
    if (g >= .5) return "GOOD";
    if (tq != null) return p.vy > 0 ? "EARLY" : "LATE";
    const mid = kind === "set" ? 1.9 : .85;
    return by - p.y > mid ? "EARLY" : "LATE";
  }

  function launch(b, tx, ty, tz, T) { b.vx = (tx - b.x) / T; b.vz = (tz - b.z) / T; b.vy = (ty - b.y + .5 * C.G * T * T) / T }
  function clearNet(b, tx, ty, tz, T) {
    for (let i = 0; i < 40; i++) {
      launch(b, tx, ty, tz, T);
      if ((b.x < 0) === (tx < 0) || Math.abs(b.vx) < 1e-6) return T;
      const t0 = -b.x / b.vx, y0 = b.y + b.vy * t0 - .5 * C.G * t0 * t0;
      if (y0 > C.NETH + .3) return T;
      T += .05;
    }
    return T;
  }

  /* where a pass or set from this player would go (also drawn as a preview before you touch the ball) */
  function passTarget(ctx, p, kind, q) {
    const d = dirOf(p.team);
    q = q == null ? 1 : q;
    if (kind === "set") {
      const mates = ctx.players.filter(o => o.team === p.team && o.seat !== p.seat);
      const who = mates.length ? mates.reduce((a, o) => Math.abs(o.x) < Math.abs(a.x) ? o : a, mates[0]) : p;
      return { x: -d * (1.2 + (1 - q) * .9), z: clamp(who.z, -2.5, 2.5), y: 2.4, T: 1.15 };
    }
    return { x: -d * (2 + (1 - q) * 1.8), z: clamp(p.z * .35, -2.5, 2.5), y: 1.5, T: 1.25 - (1 - q) * .2 };
  }

  /* what a contact does. ctx = {touchTeam, touches, touchSeq, lastKind, players}. No randomness, so a guest predicts it exactly. */
  function computeHit(ctx, p, bits, ball, q, kind) {
    const d = dirOf(p.team), myT = ctx.touchTeam === p.team ? ctx.touches : 0, S = st(p);
    const b = { x: ball.x, y: ball.y, z: ball.z };
    let tgt = p.aim && p.aim.on ? p.aim : { x: d * 4.6, z: clamp(-p.z * .4, -2.5, 2.5) };
    const sup = S.meter && p.meter >= 100 && !p.ground && (kind === "serve" || kind === "hit");
    let out, gr;
    if (sup) {
      /* SUPER: a full-power smash straight at the crosshair, whatever the timing */
      clearNet(b, tgt.x, 0, tgt.z, kind === "serve" ? .78 : .5 + Math.max(0, Math.abs(ball.x) - 3) * .05);
      out = "super"; gr = "SUPER";
    } else if (kind === "serve") {
      const jump = !p.ground, tq = jump ? jumpTiming(p) : null;
      /* a poor server floats it toward the middle */
      if (S.serve < 1) { q *= S.serve; tgt = { x: d * 4.6 + (tgt.x - d * 4.6) * S.serve, z: tgt.z * S.serve } }
      clearNet(b, tgt.x, 0, tgt.z, (jump ? 1.08 : 1.4) + (1 - q) * .3 + (jump ? (1 - tq) * .25 : 0) + (1 - S.serve) * .5);
      out = jump && S.serve >= 1 ? "spike" : "serve"; gr = grade(p, "hit", ball.y, q, tq);
    } else if (!p.ground && kind === "hit") {
      /* attack: power from timing at the top of the jump, from a real set, and from being close to the net */
      const tq = jumpTiming(p), fromSet = ctx.touchTeam === p.team && ctx.lastKind === "set";
      const high = ball.y > C.NETH + .1;
      let power = (.48 + .3 * q + .22 * tq) * (fromSet ? 1 : .6) * (high ? 1 : .55) * S.power;
      const T = Math.max(.5, .66 + (1 - power) * .6 + Math.max(0, Math.abs(ball.x) - 3) * .07);
      clearNet(b, tgt.x, 0, tgt.z, T);
      out = power > .68 ? "spike" : "attack"; gr = grade(p, "hit", ball.y, q, tq);
    } else if (!p.ground) {
      clearNet(b, d * Math.min(Math.abs(tgt.x), 2.2) * Math.sign(tgt.x * d || 1), 0, tgt.z, .9 + (1 - q) * .2);
      out = "tip"; gr = grade(p, "set", ball.y, q, null);
    } else if (myT >= 2 && kind !== "dig") {
      clearNet(b, d * 5, 0, clamp(-p.z * .5, -2.5, 2.5), 1.4);
      out = "free"; gr = grade(p, kind, ball.y, q, null);
    } else {
      /* receiving the other side's ball: the harder it comes in, the less clean the touch, and it pushes your ball
         along its own direction. Setting a hard ball overhead is much harder than passing it. */
      let qq = q, ox = 0, oz = 0;
      if (myT === 0) {
        const vin = Math.hypot(ball.vx || 0, ball.vy || 0, ball.vz || 0), hard = clamp((vin - 6) / 9, 0, 1), setting = kind === "set";
        qq = clamp(q * (1 - hard * (setting ? .8 : .4)) - (setting ? .12 : 0), 0, 1);
        const hv = Math.hypot(ball.vx || 0, ball.vz || 0) || 1;
        let push = hard * (setting ? 2.2 : 1.1);
        if (setting && S.set > 0) push *= .2; else if (setting && S.set < 0) push *= 1 - S.set * .6;
        ox = (ball.vx || 0) / hv * push; oz = (ball.vz || 0) / hv * push;
      }
      /* the character's hands */
      if (kind === "set" && S.set > 0) qq = Math.max(qq, .95);
      else if (kind === "set" && S.set < 0) {
        qq *= 1 + S.set * .55;
        /* a bad set drifts off sideways too (no dice: the same touch always goes the same way) */
        oz += (p.z > 0 ? -1 : 1) * -S.set * 1.1 * (1 - qq); ox += d * -S.set * .8 * (1 - qq);
      }
      const t = passTarget(ctx, p, kind === "set" ? "set" : "pass", qq);
      launch(b, t.x + ox, t.y, clamp(t.z + oz, -C.HW - 1, C.HW + 1), kind === "dig" ? t.T + .15 : t.T);
      out = kind === "dig" ? "dig" : kind === "set" ? "set" : "pass"; gr = grade(p, kind, ball.y, qq, null);
    }
    return { vx: b.vx, vy: b.vy, vz: b.vz, kind: out, grade: gr };
  }

  /* ---------------- ball ---------------- */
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
          if (y > C.NETH - C.R * .5) { b.vy = Math.abs(b.vy) * .3 + 1.2; b.vx *= .45 }
          else { b.x = px > 0 ? C.R + .01 : -C.R - .01; b.vx = -b.vx * .3; b.vz *= .6; b.vy *= .5; hitNet = "net" }
        }
      }
      if (b.y <= C.R) { b.y = C.R; return "ground" }
    }
    return hitNet;
  }
  const isIn = b => Math.abs(b.x) <= C.HL + C.R && Math.abs(b.z) <= C.HW + C.R;
  const speed = b => Math.hypot(b.vx || 0, b.vy || 0, b.vz || 0);

  function touch(m, p, kind, gr) {
    const team = p.team;
    m.served = false;
    if (m.touchTeam === team) {
      if (m.teamSize[team] > 1 && m.lastToucher === p.seat && m.lastKind !== "block") { fault(m, team, "Double touch"); return false }
      m.touches++;
    } else { m.touchTeam = team; m.touches = 1 }
    m.blocked = false; m.grace = null;
    m.lastToucher = p.seat; m.lastKind = kind; m.touchSeq++;
    if (st(p).meter) p.meter = kind === "super" ? 0 : Math.min(100, p.meter + (gr === "PERFECT" ? 6 : 3));
    m.events.push(["hit", p.seat, kind, gr || ""]);
    if (m.touches > 3) { fault(m, team, "Four touches"); return false }
    return true;
  }
  const fault = (m, team, why) => point(m, 1 - team, why);
  function point(m, team, why) {
    if (m.state !== "play") return;
    m.score[team]++; m.state = "point"; m.timer = 0; m.lastPoint = team; m.why = why || ""; m.grace = null;
    m.events.push(["pt", team, m.why]);
    if (m.score[team] >= m.target && m.score[team] - m.score[1 - team] >= 2) { m.winner = team; m.events.push(["win", team]) }
  }

  /* a live swing tries to meet the ball. Lag compensation: check the ball as this player saw it (up to 20 ticks ago)
     if nobody touched it since, then replay the ball forward from that moment. */
  function trySwing(m, p, bits, seen, kind) {
    kind = kind || p.swingK;
    let k = Math.max(m.tick - 20, Math.min(m.tick, seen | 0)), h = null, q = -1, src = null;
    if (k < m.tick) { h = m.hist[k % C.HIST]; if (!h || h.tick !== k || h.seq !== m.touchSeq || (m.grace && h.tick >= m.grace.tick)) h = null }
    if (h) { q = reach(p, kind, h.x, h.y, h.z, p.kind !== "cpu" && speed(h) > 11); if (q >= 0) src = h }
    if (!src && !m.grace) { q = reach(p, kind, m.ball.x, m.ball.y, m.ball.z, p.kind !== "cpu" && speed(m.ball) > 11); if (q >= 0) { src = m.ball; k = m.tick } }
    if (!src) return;
    if (m.served && m.touchTeam === p.team) return;   /* nobody on the serving side may touch their own serve */
    if (kind === "dig" && p.digSeq === m.touchSeq) return;
    const v = computeHit(m, p, bits, src, q, kind);
    p.swing = 0; p.cool = C.AFTER; if (kind === "dig") p.digSeq = m.touchSeq + 1;
    if (!touch(m, p, v.kind, v.grade)) return;
    const nb = { x: src.x, y: src.y, z: src.z, vx: v.vx, vy: v.vy, vz: v.vz };
    for (let i = k; i < m.tick; i++) if (ballStep(nb)) break;
    Object.assign(m.ball, nb);
  }

  /* blocks: a player in the air at the net stops a ball crossing in front of them */
  function tryBlock(m, prevX) {
    const b = m.ball;
    if ((prevX < 0) === (b.x < 0) || m.blocked || m.served || m.lastKind === "serve" || m.lastKind === "super") return;   /* serves and supers can't be blocked */
    for (const p of m.players) {
      /* hands have to be up at the net, close to the ball, and above it: a short jumper only stops low balls.
         The Wall gets the wide window everyone used to have. */
      const W = st(p).block;
      if (p.ground || Math.abs(p.x) > (W ? 1.4 : .8) || Math.abs(p.z - b.z) > (W ? 1.05 : .5)) continue;
      if ((b.x < 0) !== (p.team === 0) || m.touchTeam === p.team) continue;
      if (b.y < C.NETH - .05 || b.y > p.y + (W ? 3.25 : 2.45)) continue;
      const d = dirOf(p.team);
      b.x = -d * .25; b.vx = -d * (2 + Math.abs(b.vx) * (W ? .4 : .25)); b.vy = W ? -4 : -1.5; b.vz *= .4;
      m.blocked = true; m.touchTeam = p.team; m.touches = 0; m.lastToucher = p.seat; m.lastKind = "block"; m.touchSeq++;
      m.events.push(["hit", p.seat, "block", ""]);
      return;
    }
  }

  function serveAction(m, p, bits) {
    const ball = m.ball;
    if (ball.held) { ball.held = false; ball.vx = ball.vz = 0; ball.vy = 5.2; p.swing = 0; p.cool = 10; m.events.push(["toss", p.seat]); return }
    const q = Math.max(reach(p, "set", ball.x, ball.y, ball.z), reach(p, "hit", ball.x, ball.y, ball.z));
    if (q >= 0) serveHit(m, p, bits, q);
  }
  function serveHit(m, p, bits, q) {
    const v = computeHit(m, p, bits, m.ball, q, "serve");
    m.ball.vx = v.vx; m.ball.vy = v.vy; m.ball.vz = v.vz; m.ball.held = false;
    m.state = "play"; m.timer = 0; p.swing = 0; p.cool = C.AFTER; p.aim.on = false;
    m.touchTeam = p.team; m.touches = 3; m.lastToucher = p.seat; m.lastKind = v.kind === "super" ? "super" : "serve"; m.touchSeq++; m.served = true;
    if (st(p).meter) p.meter = v.kind === "super" ? 0 : Math.min(100, p.meter + 2);
    m.events.push(["hit", p.seat, v.kind, v.grade]);
  }

  /* assist: when you're not steering and the ball is coming to you, walk toward where you can play it */
  function assistBits(ball, p, mates, setting) {
    const h = setting ? 1.9 : .9, b = { x: ball.x, y: ball.y, z: ball.z, vx: ball.vx || 0, vy: ball.vy || 0, vz: ball.vz || 0 };
    let pt = null;
    for (let i = 1; i < 150; i++) { const r = ballStep(b); if (r === "antenna" || r === "under") return 0; if ((b.vy < 0 && b.y <= h) || r === "ground") { pt = b; break } }
    if (!pt || (pt.x < 0) !== (p.team === 0)) return 0;
    if (Math.abs(pt.x) > C.HL + .5 || Math.abs(pt.z) > C.HW + .5) return 0;            // going out: leave it
    if (mates.some(o => o !== p && Math.hypot(o.x - pt.x, o.z - pt.z) < Math.hypot(p.x - pt.x, p.z - pt.z) - .3)) return 0;
    const tx = pt.x - dirOf(p.team) * .2, dx = tx - p.x, dz = pt.z - p.z;
    if (Math.hypot(dx, dz) > 3.5 || Math.hypot(dx, dz) < .5) return 0;
    return B.SOFT | (dx > .25 ? B.R : dx < -.25 ? B.L : 0) | (dz > .25 ? B.D : dz < -.25 ? B.U : 0);
  }

  /* inputs: per seat {b, seen} (seen = the tick the player was looking at when they pressed) */
  function step(m, inputs) {
    m.events.length = 0;
    if (m.paused) return;
    m.tick++;
    const ps = m.players, ball = m.ball;
    for (const p of ps) {
      const inp = inputs[p.seat] || { b: 0, seen: m.tick };
      let b = inp.b, seen = inp.seen;
      if (p.kind === "cpu") { b = ai(m, p); seen = m.tick }
      const serving = m.state === "serve" && p.seat === m.server;
      /* crosshair: while attacking in the air on our side, or after tossing a serve */
      const attacking = m.state === "play" && !p.ground && (ball.x < 0) === (p.team === 0);
      steerAim(p, b, attacking || (serving && !ball.held));
      if ((b & B.ASSIST) && !(b & DIRS) && m.state === "play" && p.ground && !p.slide && !p.down && (m.touchTeam !== p.team || m.touches < 2))
        b |= assistBits(ball, p, ps.filter(o => o.team === p.team), m.touchTeam === p.team && m.touches === 1);
      const wasSliding = p.slide;
      movePlayer(p, b, serving);
      if (p.slide && !wasSliding) p.slideSeen = seen;
      p.lastB = b;
      if ((b & (B.PHIT | B.PSET)) && p.swing === 0 && p.cool === 0 && !p.slide && !p.down) {
        p.swingLen = b & B.ASSIST ? C.SWING_ASSIST : C.SWING;
        p.swing = p.swingLen; p.swingK = b & B.PHIT ? "hit" : "set"; p.swingSeen = seen;
        if (serving) serveAction(m, p, b);
      }
    }
    if (m.state === "serve") {
      m.timer++;
      const s = ps[m.server];
      if (ball.held) holdBall(m);
      else { ballStep(ball); if (ball.vy < 0 && ball.y < s.y + .9) { ball.held = true; s.aim.on = false; holdBall(m) } }
      if (m.timer > 480 && ball.held) { ball.held = false; ball.vy = 5.2 }
      else if (m.timer > 480 && ball.vy < 0 && ball.y < s.y + 2.3) serveHit(m, s, s.lastB, .7);
    } else if (m.state === "play") {
      for (const p of ps) if (p.swing > 0 && m.state === "play") trySwing(m, p, p.lastB, p.swingSeen + (p.swingLen - p.swing));
      for (const p of ps) if (p.slide > 0 && m.state === "play") trySwing(m, p, p.lastB, p.slideSeen + (C.SLIDE - p.slide), "dig");
      if (m.state === "play" && m.grace) {
        /* the ball is down next to an online player: give their late save a moment to arrive */
        if (--m.grace.left <= 0) land(m);
      } else if (m.state === "play") {
        const px = ball.x, r = ballStep(ball), lt = ps[m.lastToucher];
        if (r === "antenna") fault(m, lt ? lt.team : m.serveTeam, "Outside the antenna");
        else if (r === "under") fault(m, lt ? lt.team : m.serveTeam, "Under the net");
        else { tryBlock(m, px); if (r === "net") m.events.push(["net"]) }
        if (m.state === "play" && ball.y <= C.R + 1e-6) {
          const side = ball.x < 0 ? 0 : 1;
          if (ps.some(p => p.team === side && p.kind === "net" && Math.hypot(p.x - ball.x, p.z - ball.z) < 2.6)) {
            m.grace = { tick: m.tick, left: C.GRACE, x: ball.x, z: ball.z };
            ball.vx = ball.vy = ball.vz = 0;
          } else land(m);
        }
      }
    } else if (m.state === "point") {
      m.timer++;
      if (ball.y > C.R + 1e-6) ballStep(ball); else { ball.vx *= .85; ball.vz *= .85; ball.vy = 0; ball.x += ball.vx * C.DT; ball.z += ball.vz * C.DT }
      if (m.timer > 120) {
        if (m.winner >= 0) { m.state = "over"; m.timer = 0 }
        else { if (m.lastPoint !== m.serveTeam) { m.serveTeam = m.lastPoint; m.serveIdx[m.lastPoint]++ } resetRally(m) }
      }
    } else if (m.state === "over") m.timer++;
    m.hist[m.tick % C.HIST] = { tick: m.tick, x: ball.x, y: ball.y, z: ball.z, vx: ball.vx, vy: ball.vy, vz: ball.vz, seq: m.touchSeq };
  }
  function land(m) {
    const ball = m.ball, lt = m.players[m.lastToucher];
    m.grace = null;
    if (isIn(ball)) point(m, ball.x < 0 ? 1 : 0, "In");
    else point(m, lt ? 1 - lt.team : 1 - m.serveTeam, "Out");
  }

  /* ---------------- CPU ---------------- */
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
    /* steer the crosshair toward the spot this CPU picked */
    const aimTo = () => { if (A.tx > p.aim.x + .2) b |= B.R; else if (A.tx < p.aim.x - .2) b |= B.L; if (A.tz > p.aim.z + .2) b |= B.D; else if (A.tz < p.aim.z - .2) b |= B.U };
    if (A.seq !== m.touchSeq) {
      A.seq = m.touchSeq; A.wait = Math.hypot(ball.vx, ball.vz) > 11 ? 4 + (Math.random() * 7 | 0) : 5 + (Math.random() * 9 | 0);
      /* fast attacks are hard to read: the CPU misjudges them often, like a person would */
      const big = Math.random() < (Math.hypot(ball.vx, ball.vz) > 10 ? .42 : .18) ? 1 : 0; A.ex = (Math.random() - .5) * (1.2 + big * 2.6); A.ez = (Math.random() - .5) * (1.2 + big * 2.6);
      A.leave = Math.random() < .85; A.block = Math.random() < .35; A.dive = Math.random() < .7;
      A.tx = d * (2.5 + Math.random() * 5.2); A.tz = (Math.random() - .5) * 7.4;
      if (Math.random() < .12) { A.tx = d * (6.8 + Math.random() * 1.8); A.tz = (Math.random() < .5 ? -1 : 1) * (3.2 + Math.random() * 1.2) }   // goes for the line, sometimes misses
    }
    if (m.state === "serve") {
      if (m.server === p.seat) {
        if (ball.held) return m.timer > 60 ? B.PHIT | B.HIT : 0;
        aimTo();
        if (ball.vy < 0 && ball.y - p.y < 2.2) b |= B.PHIT | B.HIT;
        return b;
      }
      const h = home(m, p); go(h.x, h.z); return b;
    }
    if (m.state !== "play") { const h = home(m, p); go(h.x, h.z, .4); return b }
    if (!p.ground && p.aim.on) { aimTo(); if (reach(p, "hit", ball.x, ball.y, ball.z) >= 0 && Math.abs(p.vy) < 1.6) b |= B.PHIT | B.HIT; return b }
    if (A.wait > 0) { A.wait--; return p.lastB & DIRS }
    const myT = m.touchTeam === p.team ? m.touches : 0;
    const land = predict(m, .1), mine = land && (land.x < 0) === (p.team === 0);
    if (mine && m.touchTeam !== p.team) {
      const low = predict(m, .9) || land;
      const out = Math.abs(land.x) > C.HL + .35 || Math.abs(land.z) > C.HW + .35;
      const who = mates.reduce((a, o) => Math.hypot(o.x - low.x, o.z - low.z) < Math.hypot(a.x - low.x, a.z - low.z) ? o : a);
      if (out && A.leave) { const h = home(m, p); go(h.x, h.z); return b }
      if (who === p) {
        go(low.x - d * .25 + A.ex * .5, low.z + A.ez * .5, .1);
        const far = Math.hypot(low.x - p.x, low.z - p.z), t = low.t / 60;
        if (p.ground && !p.slide && !p.down && far > C.RUN * t + .7 && far < C.RUN * t + 2.8 && low.t < 24 && A.dive) b |= B.PSLIDE;
      } else { const h = home(m, p); go(h.x * .8, h.z) }
      if (p.ground && ball.vy < 0 && reach(p, "hit", ball.x, ball.y, ball.z) > .15) b |= B.PHIT | B.HIT;
      return b;
    }
    if (m.touchTeam === p.team && myT === 1) {
      const setter = mates.length > 1 ? mates.find(o => o.seat !== m.lastToucher) : p;
      const sp = predict(m, 1.9) || land;
      if (setter === p && sp) { go(sp.x - d * .15 + A.ex * .3, sp.z + A.ez * .3, .1); if (ball.vy < 0 && reach(p, "set", ball.x, ball.y, ball.z) > .2) b |= B.PSET | B.SET }
      else go(-d * 3, p.z > 0 ? 2 : -2);
      return b;
    }
    if (m.touchTeam === p.team && myT === 2) {
      const att = mates.length > 1 ? mates.find(o => o.seat !== m.lastToucher) : p;
      const hit = predict(m, Math.min(2.75, 1.95 + jv(p) * jv(p) / (2 * C.GP) + .3)), apexT = jv(p) / C.GP * 60;
      if (att === p && hit) {
        go(hit.x - d * .45, hit.z, .1);
        if (p.ground && hit.t <= apexT + 3 && Math.hypot(hit.x - d * .45 - p.x, hit.z - p.z) < .9) b |= B.PJUMP | B.JUMP;
      } else if (p.ground && reach(p, "hit", ball.x, ball.y, ball.z) > .1) b |= B.PHIT | B.HIT;
      else if (att !== p) go(-d * 4.5, -p.z * .2);
      return b;
    }
    const oppAttack = m.touchTeam === 1 - p.team && m.touches >= 2 && Math.abs(ball.x) < 4;
    const front = mates.reduce((a, o) => Math.abs(o.x) < Math.abs(a.x) ? o : a);
    if (oppAttack && front === p && A.block) {
      go(-d * .7, clamp(ball.z, -3.5, 3.5), .12);
      const attacker = m.players.find(o => o.team !== p.team && !o.ground && Math.abs(o.x) < 2.5);
      if (attacker && p.ground && Math.abs(p.x) < 1.3) b |= B.PJUMP | B.JUMP;
    } else { const h = home(m, p); go(h.x, clamp(h.z + ball.z * .3, -3.5, 3.5), .3) }
    return b;
  }

  root.NS = { C, B, CH, HELD, PRESS, DIRS, newMatch, step, movePlayer, steerAim, reach, computeHit, passTarget, assistBits, ballStep, isIn, dirOf, home, predict };
})(typeof window !== "undefined" ? window : globalThis);
