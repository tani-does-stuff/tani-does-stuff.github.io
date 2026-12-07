/* Hexfield's board in the bar, PSX style: floating islands over clouds, docks with balloons, rope bridges,
   windmill huts, airship docks, the Storm Gull, and glowing spots you can click to build. */
(function () {
  "use strict";
  const noop = () => {};
  if (!window.BAR || !BAR.ctx) { window.HexBoard = { show: noop, hide: noop, update: noop, onPick: noop, roll: noop }; return }
  const { scene, T, X, M, TB, cam, canvas, ray, ndc, reduce } = BAR.ctx;
  const R = HexRules; let G = R.G;
  const S = .135;                                   /* board units (hex radius 1) to metres */
  const root = new T.Group(); root.position.set(TB.x, TB.y + .25, TB.z);   /* floats above the felt */ root.scale.setScalar(S); root.visible = false; scene.add(root);
  const statics = new T.Group(), pieces = new T.Group(), marks = new T.Group(); root.add(statics, pieces, marks);
  const rnd = X.rng(9);
  let theme = null, picks = [], onPick = noop, spin = [], tokens = [], gull = null, pirate = null, built = "", robberHex = -1;
  /* sharp labels over the low-res scene: numbers and docks must be readable */
  const layer = document.createElement("div"); layer.className = "hxl"; layer.setAttribute("aria-hidden", "true"); canvas.parentElement.append(layer);
  let labels = [];   /* {el, obj (Object3D to follow), dy} */
  const v3 = new T.Vector3();
  function label(cls, html, obj, dy) { const el = document.createElement("span"); el.className = cls; el.innerHTML = html; layer.append(el); labels.push({ el, obj, dy: dy || 0 }); return el }

  /* the bar's lamp is warm; a bit of self-glow keeps each island its own colour */
  const own = (c, k) => M(c, { emissive: new T.Color(c).multiplyScalar(k || .3) });
  const own2 = (c, k) => own(c, k);
  const dark = c => new T.Color(c).multiplyScalar(.62).getHex();
  const basic = (c, o) => new T.MeshBasicMaterial(Object.assign({ color: c }, o || {}));
  function textTex(draw, w, h) { const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d"), w, h); const t = new T.CanvasTexture(c); t.magFilter = t.minFilter = T.NearestFilter; t.generateMipmaps = false; return t }
  function sprite(text, bg, fg, w) {
    const t = textTex((x, W, H) => { x.fillStyle = bg; x.fillRect(0, 0, W, H); x.fillStyle = fg; x.font = "bold 20px Archivo, Arial, sans-serif"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText(text, W / 2, H / 2 + 1) }, 64, 28);
    const s = new T.Sprite(new T.SpriteMaterial({ map: t, depthTest: false, transparent: true })); s.scale.set(w || 1, (w || 1) * 28 / 64, 1); s.renderOrder = 6; return s;
  }

  /* ---------- theme kits ----------
     a theme's kit (themes.js: kit: H => ({...})) builds what's under the board, each tile's body and props,
     the road / settlement / city models, the robber and the docks. Anything a kit leaves out comes from
     Sky Islands (below). H: the helpers a kit gets. */
  let animFns = [];
  const H = {
    T, M, own, dark, basic, rnd: () => rnd(),
    /* add a mesh: H.add(parent, geometry, material, x, y, z) */
    add: (parent, geo, mat, x, y, z) => { const m = new T.Mesh(geo, mat); m.position.set(x || 0, y || 0, z || 0); parent.add(m); return m },
    /* run something every frame while this board is built (spinning drills, blinking lights...) */
    anim: f => animFns.push(f),
    /* the felt under the board and the table's edge, in board units (set before a backdrop is built):
       scenery stands on H.floor and stays inside H.edge so nothing pokes through or off the table */
    floor: -1.6, edge: 7,
    /* a spot for scenery: angle a, r (0..1+) of the board's half-size sw x sd, pulled inside the table's edge (minus room) */
    spot: (a, r, sw, sd, room) => { let x = Math.cos(a) * r * sw, z = Math.sin(a) * r * sd; const d = Math.hypot(x, z), m = H.edge - (room || .5); if (d > m) { x *= m / d; z *= m / d } return [x, z] },
    /* where the 3 props on a tile go */
    at: k => { const a = Math.PI / 6 + k * 2 * Math.PI / 3; return [Math.cos(a) * .55, Math.sin(a) * .55] }
  };
  const add0 = (parent, geo, mat, x, y, z) => H.add(parent, geo, mat, x, y, z);
  const SKY = {
    backdrop(g, sw, sd) {
      /* clouds underneath */
      const cloudM = own(0xdfe6f2, .4), cloudD = own(0xa9b8d4, .35);
      const R0 = Math.min(sw, H.edge - .2), sea = new T.Mesh(new T.CylinderGeometry(R0, R0 - .4, .2, 24), own(0x5d7398, .35)); sea.scale.z = Math.min(1, sd / sw); sea.position.y = H.floor + .1; g.add(sea);
      for (let i = 0, nc = Math.round(34 * sw * sd / 31); i < nc; i++) {
        const a = rnd() * Math.PI * 2, r = .3 + rnd() * .75, c = new T.Mesh(new T.IcosahedronGeometry(.6 + rnd() * .7, 0), rnd() < .5 ? cloudM : cloudD);
        const [x, z] = H.spot(a, r, sw, sd, 1.2); c.position.set(x, H.floor + .55 + rnd() * .4, z); c.scale.set(1.4, .55, 1.1); g.add(c);
      }
    },
    island(isl, col) {
      isl.add(new T.Mesh(new T.CylinderGeometry(.97, .97, .26, 6), own(col)));
      const rock = new T.Mesh(new T.ConeGeometry(.92, .9 + rnd() * .5, 6), M(0x5a4a3c)); rock.rotation.x = Math.PI; rock.position.y = -.6; isl.add(rock);
    },
    props(isl, t) {
      for (let k = 0; k < 3; k++) {
        const [x, z] = H.at(k);
        let m;
        if (t === "wood") { m = new T.Mesh(new T.ConeGeometry(.16, .45, 5), M(0x2a6a42)); m.position.set(x, .35, z) }
        else if (t === "brick") { m = new T.Mesh(new T.BoxGeometry(.22, .16, .18), M(0xf2a46a)); m.position.set(x, .21, z); m.rotation.y = rnd() }
        else if (t === "wool") { m = new T.Mesh(new T.SphereGeometry(.12, 6, 4), M(0xf6f2e6)); m.position.set(x, .2, z); m.scale.set(1.3, .7, 1) }
        else if (t === "grain") { m = new T.Mesh(new T.CylinderGeometry(.05, .07, .32, 5), M(0xf2d27a)); m.position.set(x, .29, z) }
        else if (t === "ore") { m = new T.Mesh(new T.ConeGeometry(.12, .5, 4), own(0xd6e2ee, .25)); m.position.set(x, .38, z); m.rotation.z = (rnd() - .5) * .4 }
        else { m = new T.Mesh(new T.IcosahedronGeometry(.2, 0), M(0xffffff)); m.position.set(x, .25, z); m.scale.set(1.3, .7, 1.1) }
        isl.add(m);
      }
    },
    /* a road along x, .78 long, centred on the origin (the caller places and turns it) */
    road(c) {
      const g = new T.Group();
      g.add(new T.Mesh(new T.BoxGeometry(.78, .08, .14), M(c)));
      for (const s of [-1, 1]) H.add(g, new T.BoxGeometry(.78, .02, .02), M(0xf6ecd0), 0, .13, s * .08);
      return g;
    },
    stall(c) {
      /* a plain cottage: walls and roof both in the owner's colour, so it's obvious whose it is */
      const g = new T.Group();
      H.add(g, new T.BoxGeometry(.4, .04, .4), M(0x1d140c), 0, .02, 0);
      H.add(g, new T.BoxGeometry(.32, .26, .32), own(c, .35), 0, .17, 0);
      const roof = H.add(g, new T.ConeGeometry(.29, .2, 4), own(dark(c), .3), 0, .4, 0); roof.rotation.y = Math.PI / 4;
      H.add(g, new T.BoxGeometry(.02, .12, .08), M(0x1d140c), .165, .1, 0);
      return g;
    },
    city(c) {
      const g = new T.Group();
      H.add(g, new T.BoxGeometry(.5, .04, .5), M(0x1d140c), 0, .02, 0);
      H.add(g, new T.BoxGeometry(.38, .5, .38), own(c, .35), 0, .29, 0);
      H.add(g, new T.BoxGeometry(.5, .05, .5), own(dark(c), .3), 0, .56, 0);
      H.add(g, new T.SphereGeometry(.2, 8, 6), own(c, .35), 0, .98, 0).scale.set(1.5, .9, .9);
      H.add(g, new T.BoxGeometry(.18, .07, .1), M(0x1d140c), 0, .74, 0);
      return g;
    },
    /* the robber: a group, hovering at .y; tick(now, dt) animates it */
    robber() {
      const g = new T.Group();
      H.add(g, new T.BoxGeometry(.42, .2, .2), M(0xe8ecf0));
      H.add(g, new T.BoxGeometry(.16, .16, .16), M(0xffffff), .26, .08, 0);
      H.add(g, new T.BoxGeometry(.12, .05, .06), M(0xf2a23a), .38, .06, 0);
      const wings = [-1, 1].map(sd => H.add(g, new T.BoxGeometry(.24, .04, .5), M(0xb8c0c8), 0, .06, sd * .3));
      H.add(g, new T.IcosahedronGeometry(.32, 0), M(0x4a5260), 0, .55, 0).scale.set(1.6, .6, 1.2);
      g.y = .9;
      g.tick = (now, dt) => { g.position.y = g.y + Math.sin(now / 400) * .05; g.rotation.y += dt * .6; wings.forEach((w, i) => { w.rotation.x = Math.sin(now / 120) * .5 * (i ? 1 : -1) }) };
      return g;
    },
    /* Far Reaches: a sea tile (the cloud sea), a ship (an airship) and the sea robber (the Sky Pirates) */
    sea(isl) {
      add0(isl, new T.CylinderGeometry(.97, .97, .06, 6), own(0x4f7ab8, .3), 0, -.12, 0);
      for (let k = 0; k < 2; k++) { const [x, z] = H.at(k * 1.5); add0(isl, new T.IcosahedronGeometry(.18 + rnd() * .1, 0), own(0xf2f6fc, .5), x * .8, -.02, z * .8).scale.set(1.6, .5, 1.1) }
    },
    ship(c) {
      const g = new T.Group();
      add0(g, new T.SphereGeometry(.2, 8, 6), own(c, .35), 0, .32, 0).scale.set(1.9, .9, .9);
      add0(g, new T.BoxGeometry(.24, .07, .1), M(0x6b4220), 0, .1, 0);
      for (const s of [-1, 1]) add0(g, new T.CylinderGeometry(.006, .006, .16, 3), M(0x3a2a1a), s * .1, .2, 0);
      add0(g, new T.BoxGeometry(.06, .12, .02), own(dark(c), .3), -.4, .34, 0);
      const ph = rnd() * 6; g.tick = now => { g.position.y = g.y0 + Math.sin(now / 500 + ph) * .03 };
      return g;
    },
    pirate() {
      const g = new T.Group();
      add0(g, new T.SphereGeometry(.28, 8, 6), M(0x2a2630), 0, .5, 0).scale.set(1.9, .85, .9);
      add0(g, new T.BoxGeometry(.34, .1, .14), M(0x3a2a1a), 0, .16, 0);
      add0(g, new T.BoxGeometry(.18, .12, .01), basic(0xc0392b), -.55, .5, 0);
      add0(g, new T.BoxGeometry(.05, .05, .02), basic(0xf6ecd0), -.55, .5, .01);
      g.y = .45; g.tick = (now, dt) => { g.position.y = g.y + Math.sin(now / 420) * .05; g.rotation.y += dt * .35 };
      return g;
    },
    /* a gold field's props: glowing nuggets */
    gold(isl) { for (let k = 0; k < 3; k++) { const [x, z] = H.at(k); const n = add0(isl, new T.IcosahedronGeometry(.13, 0), own(0xf2c23a, .7), x, .24, z); n.rotation.set(rnd() * 3, rnd() * 3, 0) } },
    /* an unexplored hex: a bank of fog */
    fog(isl) {
      add0(isl, new T.CylinderGeometry(.97, .97, .08, 6), own(0xb8bcc4, .4), 0, -.08, 0);
      for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + rnd(), r = rnd() * .45; add0(isl, new T.IcosahedronGeometry(.3 + rnd() * .15, 0), basic(0xe6e8ee, { transparent: true, opacity: .8 }), Math.cos(a) * r, .12 + rnd() * .15, Math.sin(a) * r).scale.set(1.3, .6, 1.1) }
    },
    /* a dock: a pier toward the board and a marker in the trade's colour; returns the label's height */
    port(dock, col, nx, nz) {
      const plank = H.add(dock, new T.BoxGeometry(.75, .05, .22), M(0x8a5a2b), -nx * .38, .05, -nz * .38); plank.rotation.y = -Math.atan2(nz, nx);
      H.add(dock, new T.SphereGeometry(.26, 8, 6), M(col), 0, .85, 0).scale.y = 1.2;
      H.add(dock, new T.BoxGeometry(.18, .12, .18), M(0x6b4220), 0, .4, 0);
      return 1.3;
    }
  };
  let kit = SKY, pieceTicks = [];
  function useKit(th) { const k = th && typeof th.kit === "function" ? th.kit(H) : {}; kit = Object.assign({}, SKY, k) }

  /* ---------- the islands (built once per game) ---------- */
  function buildStatic(v) {
    statics.clear(); tokens = []; spin = []; animFns = []; layer.textContent = ""; labels = [];
    useKit(theme);
    const sc = root.scale.x, top = TB.y + .0275;   /* the felt's top (bar3d: felt at TB.y - .015, .085 thick) */
    const tile = theme.tile;
    const sw = G.w + 1.2, sd = G.d + 1.2;
    /* the scenery under the board is built at the normal board size, whatever this board's scale: its layers
       (and their gaps over the felt) stay as thick as they were designed, so a shrunken sea map doesn't make them
       fight each other or the felt. It also floats 1.5 cm over the felt. */
    const f = sc / S, bd = new T.Group(); bd.scale.setScalar(1 / f); statics.add(bd);
    H.floor = (top + .015 - root.position.y) / S; H.edge = (TB.r - .03) / S;
    kit.backdrop(bd, sw * f, sd * f);
    /* the islands themselves use this board's own units (pylons and legs reach down to the felt) */
    H.floor = (top - root.position.y) / sc; H.edge = (TB.r - .03) / sc;
    v.hexes.forEach((h, i) => {
      const g = G.hexes[i], isl = new T.Group(); isl.position.set(g.x, 0, g.z); statics.add(isl);
      if (h.t === "sea") { kit.sea(isl); return }
      if (h.t === "fog") { kit.fog(isl); const q = new T.Object3D(); q.position.y = .45; isl.add(q); label("fogq", "?", q, 0); return }
      if (h.t === "gold") { kit.island(isl, (tile.gold && tile.gold.c) || 0xd6a21e, "gold"); kit.gold(isl) }
      else { kit.island(isl, tile[h.t].c, h.t); kit.props(isl, h.t) }
      if (h.num) {
        const hot = h.num === 6 || h.num === 8;
        const tex = textTex((x, W, H) => {
          x.fillStyle = "#f6ecd0"; x.beginPath(); x.arc(W / 2, H / 2, W / 2 - 1, 0, 7); x.fill();
          x.fillStyle = hot ? "#c0392b" : "#1d140c"; x.font = "bold 26px Archivo Black, Arial Black, sans-serif"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText(h.num, W / 2, H / 2 - 3);
          const pips = 6 - Math.abs(7 - h.num); for (let k = 0; k < pips; k++) { x.beginPath(); x.arc(W / 2 + (k - (pips - 1) / 2) * 5, H / 2 + 13, 1.8, 0, 7); x.fill() }
        }, 48, 48);
        const tok = new T.Group(); tok.position.y = .16; isl.add(tok);
        const rim = new T.Mesh(new T.CylinderGeometry(.34, .34, .05, 14), M(0xb8a888)); tok.add(rim);
        const face = new T.Mesh(new T.CircleGeometry(.32, 16), basic(0xf6ecd0, { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 })); face.rotation.x = -Math.PI / 2; face.position.y = .04; tok.add(face);
        const pips = 6 - Math.abs(7 - h.num);
        const el = label("tok" + (hot ? " hot" : ""), `${h.num}<i>${"•".repeat(pips)}</i>`, tok, .05);
        tokens.push({ m: tok, num: h.num, t: 0, el, hex: i });
      }
    });
    /* docks: a little pier and a balloon showing the trade */
    v.ports.forEach(p => {
      const e = G.edges[p.e], mx = e.mx, mz = e.mz, nx = e.out[0], nz = e.out[1];
      const dock = new T.Group(); dock.position.set(mx + nx * .75, 0, mz + nz * .75); statics.add(dock);
      const col = p.type < 0 ? 0xf6ecd0 : new T.Color(theme.res[p.type].c).getHex();
      const anchor = new T.Object3D(); anchor.position.y = kit.port(dock, col, nx, nz) || 1.3; dock.add(anchor);
      const el = label("dkl", p.type < 0 ? "3:1 any" : `2:1 ${theme.res[p.type].n}`, anchor);
      if (p.type >= 0) el.style.borderColor = theme.res[p.type].c;

    });
    /* the robber (the Storm Gull in Sky Islands) */
    gull = kit.robber();
    statics.add(gull);
    pirate = v.sea ? kit.pirate() : null; if (pirate) statics.add(pirate);
  }
  /* ---------- pieces (rebuilt on every update; cheap) ---------- */
  const colOf = (v, p) => new T.Color(v.players[p].color).getHex();
  function buildPieces(v) {
    pieces.clear(); pieceTicks = [];
    v.edge.forEach((p, e) => {
      if (p < 0) return;
      const ed = G.edges[e], a = G.verts[ed.a], b = G.verts[ed.b];
      const r = kit.road(colOf(v, p)); r.position.set((a.x + b.x) / 2, .17, (a.z + b.z) / 2); r.rotation.y = -Math.atan2(b.z - a.z, b.x - a.x); pieces.add(r); if (r.tick) pieceTicks.push(r.tick);
    });
    v.vert.forEach((b, vi) => {
      if (!b) return;
      const w = G.verts[vi], c = colOf(v, b.p), g = new T.Group(); g.position.set(w.x, .13, w.z); pieces.add(g);
      const m = b.city ? kit.city(c) : kit.stall(c); g.add(m); if (m.tick) pieceTicks.push(m.tick);
    });
    if (v.ship) v.ship.forEach((p, e) => {
      if (p < 0) return;
      const ed = G.edges[e], a = G.verts[ed.a], b = G.verts[ed.b];
      const m = kit.ship(colOf(v, p)); m.y0 = .12; m.position.set((a.x + b.x) / 2, m.y0, (a.z + b.z) / 2); m.rotation.y = -Math.atan2(b.z - a.z, b.x - a.x); pieces.add(m); if (m.tick) pieceTicks.push(m.tick);
    });
    if (pirate && v.pirate >= 0) { const ph = G.hexes[v.pirate]; pirate.position.set(ph.x, pirate.y || .45, ph.z) }
    const gh = G.hexes[v.robber]; gull.position.set(gh.x, gull.y || .9, gh.z);
    robberHex = v.robber; for (const t of tokens) t.el.classList.toggle("gull", t.hex === robberHex);
  }

  /* ---------- glowing spots you can click ---------- */
  const markM = basic(0xf2c23a, { transparent: true, opacity: .85, depthTest: false }), hitM = basic(0xffffff, { visible: false });
  function buildMarks(hl) {
    marks.clear(); picks = [];
    if (!hl) return;
    const col = hl.color ? new T.Color(hl.color) : null;
    for (const vi of hl.verts || []) {
      const w = G.verts[vi], m = new T.Mesh(new T.SphereGeometry(.13, 8, 6), markM); m.position.set(w.x, .3, w.z); m.renderOrder = 7; marks.add(m);
      const hit = new T.Mesh(new T.SphereGeometry(.34, 6, 4), hitM); hit.position.copy(m.position); hit.userData = { kind: "vert", i: vi }; marks.add(hit); picks.push(hit);
    }
    for (const ei of hl.edges || []) {
      const ed = G.edges[ei], a = G.verts[ed.a], b = G.verts[ed.b];
      const m = new T.Mesh(new T.BoxGeometry(.6, .06, .12), markM); m.position.set((a.x + b.x) / 2, .24, (a.z + b.z) / 2); m.rotation.y = -Math.atan2(b.z - a.z, b.x - a.x); m.renderOrder = 7; marks.add(m);
      const hit = new T.Mesh(new T.BoxGeometry(.7, .3, .4), hitM); hit.position.copy(m.position); hit.rotation.copy(m.rotation); hit.userData = { kind: "edge", i: ei }; marks.add(hit); picks.push(hit);
    }
    for (const hi of hl.hexes || []) {
      const g = G.hexes[hi], m = new T.Mesh(new T.RingGeometry(.7, .86, 6), markM); m.rotation.x = -Math.PI / 2; m.rotation.z = Math.PI / 6; m.position.set(g.x, .16, g.z); m.renderOrder = 7; marks.add(m);
      const hit = new T.Mesh(new T.CylinderGeometry(.9, .9, .6, 6), hitM); hit.position.set(g.x, .1, g.z); hit.userData = { kind: "hex", i: hi }; marks.add(hit); picks.push(hit);
    }
    if (col && col.getHSL({}).l > .2) markM.color.copy(col); else markM.color.set(0xf2c23a);
  }
  BAR.ctx.click(e => {
    if (!root.visible || !picks.length || BAR.ctx.view() !== "board") return;
    const r = canvas.getBoundingClientRect();
    ndc.set((e.clientX - r.left) / r.width * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, cam);
    const h = ray.intersectObjects(picks)[0];
    if (h) onPick(h.object.userData);
  });
  canvas.addEventListener("pointermove", e => {
    if (!root.visible || BAR.ctx.view() !== "board") return;
    const r = canvas.getBoundingClientRect();
    ndc.set((e.clientX - r.left) / r.width * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, cam);
    canvas.style.cursor = picks.length && ray.intersectObjects(picks).length ? "pointer" : "";
  });

  /* ---------- a roll: the dice show in the dice window (game.js); the board lights up the rolled number ---------- */
  let glowNum = 0, glowT = 0;
  function roll(a, b) { glowNum = a + b; glowT = 2.2 }

  /* ---------- animation ---------- */
  BAR.ctx.frame((dt, now) => {
    if (!root.visible) return;

    if (gull && gull.tick) gull.tick(now, dt);
    if (pirate && pirate.tick) pirate.tick(now, dt);
    for (const f of animFns) f(now, dt);
    if (!reduce) for (const f of pieceTicks) f(now, dt);
    const pulse = 1 + Math.sin(now / 160) * .12; marks.children.forEach(m => { if (m.material === markM) m.scale.setScalar(pulse) });
    if (glowT > 0) { glowT -= dt; for (const t of tokens) { const on = t.num === glowNum && glowT > 0; t.m.scale.setScalar(on ? 1 + Math.abs(Math.sin(now / 150)) * .35 : 1); t.m.position.y = on ? .22 : .16; t.el.classList.toggle("on", on) } }
    /* keep the sharp labels on top of their 3D spots */
    for (const l of labels) {
      l.obj.getWorldPosition(v3); v3.y += l.dy; v3.project(cam);
      const off = v3.z > 1 || Math.abs(v3.x) > 1.05 || Math.abs(v3.y) > 1.05;
      l.el.style.display = off ? "none" : "";
      if (!off) { l.el.style.left = ((v3.x + 1) * 50).toFixed(2) + "%"; l.el.style.top = ((1 - v3.y) * 50).toFixed(2) + "%" }
    }
  });

  window.HexBoard = {
    /* v: a HexRules view; th: a theme; hl: {verts, edges, hexes, color} to light up */
    show(v, th) { theme = th; const key = JSON.stringify([th && th.name, v.layout, v.hexes, v.ports]); if (key !== built) { G = R.geo(v.layout || "classic"); const f = G.sea ? Math.min(1, 4.7 / G.w, 3.4 / G.d) : Math.min(1, 5.8 / G.w, 4.4 / G.d); root.scale.setScalar(S * f);
        /* the sharp labels shrink with the board (numbers on a big map shouldn't cover their tiles) */
        layer.style.setProperty("--k", Math.max(.55, f).toFixed(3)); buildStatic(v); built = key } root.visible = true; layer.hidden = false },
    /* a preview of the island on the lobby table: no dice, no pieces, nothing to click */
    preview(v, th) { this.show(v, th); layer.hidden = true; buildPieces(v); buildMarks(null) },
    hide() { root.visible = false; layer.hidden = true; picks = []; marks.clear() },
    update(v, hl) { buildPieces(v); buildMarks(hl) },
    roll, onPick(f) { onPick = f }
  };
})();
