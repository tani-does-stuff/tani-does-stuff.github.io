/* Hexfield's TV guide, in the same old television as the Night Market's. Each channel is a short "recording" made
   from real game states (the same rules engine as the table, step by step), drawn on a small top-down board you can
   hover and click. It speaks the lobby's theme: Sky Islands players hear about Cloudwood and the Storm Gull,
   Gunsmoke players about Walnut and the Outlaw Gang. Channels 9-11 explain the Far Reaches expansion. */
(function () {
  "use strict";
  const R = HexRules, $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const FA = n => `<i class="fa-solid fa-${n}" aria-hidden="true"></i>`;
  const hexCss = n => "#" + (n >>> 0).toString(16).padStart(6, "0");
  const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
  const an = w => (/^[aeiou]/i.test(w) ? "an " : "a ") + w;
  const PL = [{ name: "Red", color: "#e3241b" }, { name: "Blue", color: "#1b4dff" }, { name: "Teal", color: "#14a89a" }];
  const pipsOf = n => 6 - Math.abs(7 - n);

  /* ---------- building a scene from the real rules ---------- */
  function newG(layout, sea) {
    let seed = 11; const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    return R.newGame(PL, { layout, fair: true, exp: { reaches: !!sea } }, rand);
  }
  /* dice that come up a and b */
  const dice = (a, b) => { const q = [(a - .5) / 6, (b - .5) / 6]; let i = 0; return () => q[i++ % 2] };
  const G = s => R.geo(s.layout);
  const landPips = (s, v) => G(s).verts[v].hexes.reduce((a, h) => a + (R.PIPS[s.hexes[h].num] || 0), 0);
  const coastal = (s, v) => G(s).verts[v].hexes.some(h => s.hexes[h].t === "sea");
  /* one placement of the setup: the best spot by its numbers (the second one on the coast, on a sea map) */
  function setupOne(s) {
    const L = R.legal(s, s.turn), p = s.turn;
    if (s.setup.need === "stall") {
      const sc = v => landPips(s, v) + (s.ship && s.setup.step >= s.n && coastal(s, v) ? 6 : 0);
      R.apply(s, p, { k: "place", v: L.stall.slice().sort((a, b) => sc(b) - sc(a))[0] });
    } else R.apply(s, p, { k: "road", e: L.road[0] });
  }
  function setupAll(s) { for (let k = 0; k < 40 && s.phase === "setup"; k++) setupOne(s); s.turn = 0; s.phase = "main" }
  /* act as a player right now, whatever the turn (the scene is staged) */
  function as(s, p, a, rich) { s.turn = p; if (s.phase !== "robber" && s.phase !== "steal") s.phase = "main"; if (rich) s.players[p].res = [9, 9, 9, 9, 9]; return R.apply(s, p, a) }
  const mine = (s, p) => s.vert.map((b, v) => b && b.p === p ? v : -1).filter(v => v >= 0);
  const hexWith = (s, n) => s.hexes.findIndex((h, i) => h.num === n && i !== s.robber);
  /* sail p's ships toward the nearest land that isn't a home island (or the fog), k steps */
  function sail(s, p, k) {
    const g = G(s), far = g.hexes.map((_, i) => i).filter(i => g.hexes[i].k !== "h" && (s.hexes[i].t !== "sea" || s.hexes[i].fog));
    for (let n = 0; n < k; n++) {
      const L = g.edges.map((_, e) => e).filter(e => R.shipOk(s, p, e)); if (!L.length) return;
      const d = e => Math.min(...far.map(i => Math.hypot(g.hexes[i].x - g.edges[e].mx, g.hexes[i].z - g.edges[e].mz)));
      as(s, p, { k: "ship", e: L.sort((a, b) => d(a) - d(b))[0] }, true);
    }
  }
  /* a free spot on land that one of p's ships touches */
  const shoreSpot = (s, p) => R.legal((as(s, p, { k: "noop" }, true), s), p).stall.find(v => G(s).verts[v].hexes.some(h => G(s).hexes[h].k !== "h"));

  /* ---------- the channels ---------- */
  const RN = (th, r) => th.res[r].n;
  const chipR = (th, r, n) => `<b class="su" style="background:${th.res[r].c};color:#1d140c">${n ? n + " " : ""}${esc(RN(th, r))}</b>`;
  const costTxt = (th, c) => c.map((n, r) => n ? chipR(th, r, n) : "").filter(Boolean).join(" ");
  const CHANNELS = [
    { t: "The island", layout: "classic",
      text: th => [`The island is made of tiles. Each produces one resource: ${[0, 1, 2, 3, 4].map(r => `<b>${esc(th.tile[["wood", "brick", "wool", "grain", "ore"][r]].n)}</b> gives ${esc(RN(th, r))}`).join(", ")}. The ${esc(th.tile.desert.n.toLowerCase())} gives nothing.`, "Every tile has a <b>number</b>. When the dice roll it, the tile pays everyone with a building on its corners.", "The dots show how often a number comes up: <b>6</b> and <b>8</b> (in red) the most, 2 and 12 the least.", `The first player to <b>10 ${esc(th.vp)}</b> on their own turn wins.`],
      setup(s) { setupAll(s); for (const v of mine(s, 0).concat(mine(s, 1), mine(s, 2))) s.vert[v] = null; s.edge.fill(-1) },
      steps: [
        { cap: (s, th) => { const h = s.hexes.findIndex(x => x.t === "wood"); return `This is ${an(esc(th.tile.wood.n.toLowerCase()))}: it produces <b>${esc(RN(th, 0))}</b>.` }, hl: s => [s.hexes.findIndex(x => x.t === "wood")] },
        { cap: () => "The red numbers, 6 and 8, come up most often: 5 rolls in 36 each. They're never next to each other.", hl: s => s.hexes.map((h, i) => h.num === 6 || h.num === 8 ? i : -1).filter(i => i >= 0) },
        { cap: (s, th) => `The ${esc(th.tile.desert.n.toLowerCase())} has no number and produces nothing. ${esc(cap(th.robber))} starts there.`, hl: s => [s.robber] },
        { cap: () => "Hover or click any tile on this screen: it tells you what it is and how often it pays.", hl: () => [] }
      ] },
    { t: "Setting up", layout: "classic",
      text: th => [`Everyone places a <b>${esc(th.piece.stall)}</b> and a <b>${esc(th.piece.road)}</b> next to it, in turn: 1, 2, 3, then back 3, 2, 1.`, `A ${esc(th.piece.stall)} goes on a corner of the tiles. No other building may stand on a <b>neighbouring corner</b> (the distance rule).`, `Your <b>second</b> ${esc(th.piece.stall)} pays its tiles' resources straight away.`, "Spread over different resources and good numbers: you'll need all five."],
      steps: [
        { cap: (s, th) => `Red goes first: a ${esc(th.piece.stall)} on a corner of three good numbers, and a ${esc(th.piece.road)} beside it.`, do: s => { setupOne(s); setupOne(s) }, hv: s => mine(s, 0) },
        { cap: () => "Blue, then Teal. The corners next to Red's are now closed: the distance rule.", do: s => { for (let k = 0; k < 4; k++) setupOne(s) }, hv: s => mine(s, 1).concat(mine(s, 2)) },
        { cap: (s, th) => `Back the other way: Teal places a second ${esc(th.piece.stall)} and collects one card from each of its tiles.`, do: s => { setupOne(s); setupOne(s) }, hv: s => mine(s, 2) },
        { cap: () => "Then Blue, then Red. Everyone starts with two buildings, two roads and a few cards. Red rolls first.", do: s => { for (let k = 0; k < 4; k++) setupOne(s) }, hv: s => mine(s, 0) }
      ] },
    { t: "Rolling", layout: "classic",
      text: th => ["Each turn starts with a roll of <b>two dice</b>.", `Every tile with that number pays: <b>1</b> resource to each ${esc(th.piece.stall)} on its corners, <b>2</b> to each ${esc(th.piece.city)}.`, "Everyone collects, not only the player who rolled.", `A tile with ${esc(th.robber)} on it pays nobody.`],
      setup(s) { setupAll(s) },
      steps: [
        { cap: () => "Red rolls...", hl: () => [] },
        { cap: (s) => { const got = s.log.filter(l => l[0] === "prod").map(l => `${PL[l[1]].name} gets ${l[3]} ${esc(CUR.res[l[2]].n)}`); return `<b>8!</b> Every tile with an 8 pays. ${got.length ? got.join(", ") + "." : "Nobody has a building on an 8 this time."}` }, dice: [3, 5], do: s => { s.phase = "roll"; s.turn = 0; R.apply(s, 0, { k: "roll" }, dice(3, 5)) }, hl: s => s.hexes.map((h, i) => h.num === 8 ? i : -1).filter(i => i >= 0) },
        { cap: (s, th) => `${cap(an(esc(th.piece.city)))} would have collected 2. Click a tile to see who it pays.`, hl: s => s.hexes.map((h, i) => h.num === 8 ? i : -1).filter(i => i >= 0) }
      ] },
    { t: "Building", layout: "classic",
      text: th => [`<b>${cap(esc(th.piece.road))}</b>: ${costTxt(th, R.COST.road)}. It joins your other ${esc(th.pieces.road)} or buildings.`, `<b>${cap(esc(th.piece.stall))}</b> (1 ${esc(th.vp)}): ${costTxt(th, R.COST.stall)}. On a corner your ${esc(th.piece.road)} reaches, keeping the distance rule.`, `<b>${cap(esc(th.piece.city))}</b> (2 ${esc(th.vp)}): ${costTxt(th, R.COST.city)}. Upgrades one of your ${esc(th.pieces.stall)}; it then collects 2.`, `<b>${esc(th.card)}</b>: ${costTxt(th, R.COST.dev)}. See channel 7.`],
      setup(s) { setupAll(s) },
      steps: [
        { cap: (s, th) => `Red builds two ${esc(th.pieces.road)} out from a ${esc(th.piece.stall)}, toward a free corner.`, do: s => { for (let k = 0; k < 2; k++) { const L = R.legal((as(s, 0, { k: "noop" }, true), s), 0).road; as(s, 0, { k: "road", e: L[0] }, true) } }, he: s => s.edge.map((p, e) => p === 0 ? e : -1).filter(e => e >= 0) },
        { cap: (s, th) => `Two ${esc(th.pieces.road)} along, the corner is far enough from every building: a new ${esc(th.piece.stall)}. +1 ${esc(th.vp)}.`, do: s => { const L = R.legal((as(s, 0, { k: "noop" }, true), s), 0).stall; if (L.length) as(s, 0, { k: "stall", v: L[0] }, true) }, hv: s => mine(s, 0) },
        { cap: (s, th) => `And an upgrade: one ${esc(th.piece.stall)} becomes ${an(esc(th.piece.city))}. Its tiles now pay it 2.`, do: s => { as(s, 0, { k: "city", v: mine(s, 0)[0] }, true) }, hv: s => [mine(s, 0)[0]] }
      ] },
    { t: "Trading", layout: "classic",
      text: th => ["On your turn, trade with anyone: offer cards, others accept or not, and you pick who to trade with.", `Or trade with ${esc(th.bank)}: <b>4</b> of one resource for 1 of any other.`, `A <b>${esc(th.port)}</b> makes the bank cheaper: <b>3:1</b> for anything, or <b>2:1</b> for its one resource.`, `You use a ${esc(th.port)} by having a building on one of its two corners.`],
      setup(s) { setupAll(s) },
      steps: [
        { cap: (s, th) => `The labels around the coast are the ${esc(th.port)}s.`, hl: () => [], hports: true },
        { cap: (s, th) => `Blue builds a ${esc(th.piece.stall)} on a ${esc(th.port)}'s corner: from now on Blue trades at that rate.`, do: s => { const g = G(s), pt = s.ports.find(p => p.type >= 0) || s.ports[0], e = g.edges[pt.e]; for (const v of [e.a, e.b]) if (!s.vert[v] && g.verts[v].adj.every(a => !s.vert[a])) { s.vert[v] = { p: 1, city: false }; break } }, hv: s => mine(s, 1), hports: true },
        { cap: () => "Trading happens on the window over the board: tap the cards you give and want, then offer it to the table.", hl: () => [] }
      ] },
    { t: "The 7", layout: "classic",
      text: th => ["A <b>7</b> pays nobody.", `Anyone with more than <b>7 cards</b> drops half of them.`, `Then the roller moves <b>${esc(th.robber)}</b> to another tile: it pays nobody while ${esc(th.robber)} is there.`, `And takes one random card from a player with a building on that tile.`],
      setup(s) { setupAll(s) },
      steps: [
        { cap: () => "Red rolls a 7. Nobody gets anything this time.", dice: [3, 4] },
        { cap: (s, th) => { const h = s.robber; return `Red sends ${esc(th.robber)} to a busy tile with Blue's building on it: that tile pays nobody now.` }, dice: [3, 4], do: s => { const g = G(s); const h = s.hexes.map((_, i) => i).filter(i => i !== s.robber && g.hexes[i].v.some(v => s.vert[v] && s.vert[v].p === 1)).sort((a, b) => pipsOf(s.hexes[b].num) - pipsOf(s.hexes[a].num))[0]; s.players[1].res = [1, 1, 0, 1, 0]; s.phase = "robber"; s.turn = 0; R.apply(s, 0, { k: "robber", h }); if (s.phase === "steal") R.apply(s, 0, { k: "steal", p: s.steal[0] }) }, hl: s => [s.robber] },
        { cap: (s, th) => `And takes a random card from Blue. On a 7, hold on to 7 cards or fewer!`, hl: s => [s.robber] }
      ] },
    { t: "Cards and titles", layout: "classic",
      text: th => [`Buy <b>${esc(th.cards_)}</b> (${costTxt(th, R.COST.dev)}): play one per turn, not the turn you buy it.`, ...["knight", "roads", "plenty", "monopoly", "vp"].map(k => `<b>${esc(th.cards[k].n)}</b>: ${esc(th.cards[k].d)}`), `<b>${esc(th.longest)}</b>: the longest unbroken line of 5+ ${esc(th.pieces.road)}, +2 ${esc(th.vp)}. <b>${esc(th.army)}</b>: the most ${esc(th.cards.knight.n)}s played (3+), +2.`],
      setup(s) { setupAll(s) },
      steps: [
        { cap: (s, th) => `Red builds a long line of ${esc(th.pieces.road)}: five in a row earns the <b>${esc(th.longest)}</b>, worth 2.`, do: s => { for (let k = 0; k < 4; k++) { const L = R.legal((as(s, 0, { k: "noop" }, true), s), 0).road; const e = L.find(x => { const ed = G(s).edges[x]; return [ed.a, ed.b].some(v => G(s).verts[v].edges.some(y => s.edge[y] === 0)) }) ?? L[0]; as(s, 0, { k: "road", e }, true) } }, he: s => s.edge.map((p, e) => p === 0 ? e : -1).filter(e => e >= 0) },
        { cap: (s, th) => `Titles can change hands: someone with a longer line, or more ${esc(th.cards.knight.n)}s, takes it over.`, he: s => s.edge.map((p, e) => p === 0 ? e : -1).filter(e => e >= 0) }
      ] },
    { t: "Winning", layout: "classic",
      text: th => [`${esc(cap(th.vp))}: ${esc(th.piece.stall)} 1, ${esc(th.piece.city)} 2, each title 2, and every <b>${esc(th.cards.vp.n)}</b> card 1 (kept hidden).`, `Reach <b>10</b> on your own turn and you win at once (the lobby can set 8 or 12).`, "Everyone sees each other's points except the hidden cards: keep an eye on the leader."],
      setup(s) { setupAll(s); const g = G(s); let n = 0; for (let v = 0; v < g.verts.length && n < 3; v++) if (!s.vert[v] && g.verts[v].adj.every(a => !s.vert[a])) { s.vert[v] = { p: 2, city: true }; n++ } },
      steps: [
        { cap: (s, th) => `Late in a game: Teal has three ${esc(th.pieces.city)} and two ${esc(th.pieces.stall)}. Watch the score in the corner.`, hv: s => mine(s, 2) },
        { cap: (s, th) => `Teal reveals a hidden ${esc(th.cards.vp.n)}... and reaches 10. <b>Teal wins!</b>`, do: s => { s.players[2].dev.push({ k: "vp", t: 0 }); s.players[2].dev.push({ k: "vp", t: 0 }) }, hv: s => mine(s, 2) }
      ] },
    /* ---------- Far Reaches ---------- */
    { t: "Far Reaches: ships", layout: "horizons", sea: true,
      text: th => { const sh = (th.exp && th.exp.ship) || "ship"; return [`<b>Far Reaches</b> (a full expansion): islands across the ${esc((th.exp && th.exp.sea) || "sea")}. Tick it in the lobby; it plays on its own scenario maps.`, `<b>${cap(esc(sh))}</b>: ${costTxt(th, R.COST.ship)}. It goes on an edge along the ${esc((th.exp && th.exp.sea) || "sea")}, next to your building or your last ${esc(sh)}.`, `${cap(esc(th.pieces.road))} and ${esc(sh)}s count together for the ${esc(th.longest)}, but a line only turns from land to sea at your own building.`, `Everyone starts on the home island. Settle another island and earn <b>+2 ${esc(th.vp)}</b> (once per island).`] },
      setup(s) { setupAll(s) },
      steps: [
        { cap: (s, th) => `Red's ${esc(th.piece.stall)} by the coast: ${esc(an((th.exp && th.exp.ship) || "ship"))} can set out from there.`, hv: s => mine(s, 0).filter(v => coastal(s, v)) },
        { cap: (s, th) => `Red builds a line of ${esc(((th.exp && th.exp.ship) || "ship") + "s")} across the ${esc((th.exp && th.exp.sea) || "sea")}, toward the islands.`, do: s => sail(s, 0, 4), he: s => s.ship.map((p, e) => p === 0 ? e : -1).filter(e => e >= 0) },
        { cap: (s, th) => `Land! Red settles the new island: +2 ${esc(th.vp)} for the first ${esc(th.piece.stall)} there.`, do: s => { sail(s, 0, 3); const v = shoreSpot(s, 0); if (v != null) as(s, 0, { k: "stall", v }, true) }, hv: s => mine(s, 0).filter(v => G(s).verts[v].hexes.some(h => G(s).hexes[h].k !== "h")), he: s => s.ship.map((p, e) => p === 0 ? e : -1).filter(e => e >= 0) }
      ] },
    { t: "Far Reaches: the pirate", layout: "horizons", sea: true,
      text: th => { const sh = (th.exp && th.exp.ship) || "ship", pi = (th.exp && th.exp.pirate) || "the pirate"; return [`Once a turn you may <b>move</b> one ${esc(sh)} for free: the one at the open end of a line (not one built this turn).`, `<b>${esc(cap(pi))}</b> sail the ${esc((th.exp && th.exp.sea) || "sea")}. On a 7 or ${an(esc(th.cards.knight.n))}, move ${esc(th.robber)} on land <b>or</b> ${esc(pi)} at sea.`, `${esc(cap(pi))} take a card from someone with ${an(esc(sh))} beside them, and nobody can build or move ${esc(sh)}s next to them.`] },
      setup(s) { setupAll(s); sail(s, 1, 3); sail(s, 0, 2) },
      steps: [
        { cap: (s, th) => `Blue's line of ${esc(((th.exp && th.exp.ship) || "ship") + "s")} heads out to sea.`, he: s => s.ship.map((p, e) => p === 1 ? e : -1).filter(e => e >= 0) },
        { cap: (s, th) => `Red rolls a 7 and moves ${esc((th.exp && th.exp.pirate) || "the pirate")} (the skull) right next to Blue's ${esc(((th.exp && th.exp.ship) || "ship") + "s")}...`, dice: [5, 2], do: s => { const g = G(s); const h = s.hexes.map((_, i) => i).find(i => s.hexes[i].t === "sea" && i !== s.pirate && g.hexes[i].e.some(e => s.ship[e] === 1)); s.players[1].res = [1, 0, 1, 1, 0]; s.phase = "robber"; s.turn = 0; if (h != null) R.apply(s, 0, { k: "robber", h }); if (s.phase === "steal") R.apply(s, 0, { k: "steal", p: s.steal[0] }) }, hl: s => [s.pirate] },
        { cap: (s, th) => `Blue loses a card. And while the skull stays there, nobody can build or move ${esc(((th.exp && th.exp.ship) || "ship") + "s")} on its edges.`, hl: s => [s.pirate] }
      ] },
    { t: "Far Reaches: gold and fog", layout: "fog", sea: true,
      text: th => [`<b>${esc((th.tile.gold || { n: "Gold" }).n)}</b>: a gold field. When its number rolls, you pick <b>any</b> resource for each building there.`, `<b>Fog</b> (the "?" tiles) hides land or open ${esc((th.exp && th.exp.sea) || "sea")}. A ${esc(th.piece.road)} or ${esc((th.exp && th.exp.ship) || "ship")} that reaches it turns it over; land pays its finder 1 of its resource.`, "The scenarios: <b>New Horizons</b> (13 to win), <b>Into the Fog</b> (12), <b>Scattered Isles</b> (13), each for 3–4 or 5–6 players."],
      setup(s) { setupAll(s) },
      steps: [
        { cap: () => "East of the home island: a bank of fog. Nobody knows what's under it.", hl: s => s.hexes.map((h, i) => h.fog ? i : -1).filter(i => i >= 0) },
        { cap: (s, th) => `Red sails into the fog: each tile its ${esc(((th.exp && th.exp.ship) || "ship") + "s")} touch is turned over.`, do: s => { for (let n = 0; n < 12 && !s.log.some(l => l[0] === "reveal" && l[3] !== "sea"); n++) sail(s, 0, 1) }, he: s => s.ship.map((p, e) => p === 0 ? e : -1).filter(e => e >= 0) },
        { cap: (s) => { const f = s.log.filter(l => l[0] === "reveal"); const land = f.filter(l => l[4] >= 0); return f.length ? `Found: ${f.map(l => esc((CUR.tile[l[3]] || { n: l[3] }).n)).join(", ")}.${land.length ? ` Red keeps ${land.length} card${land.length > 1 ? "s" : ""} for the land it found.` : ""}` : "Nothing turned over yet: keep sailing." }, hl: s => s.log.filter(l => l[0] === "reveal").map(l => l[2]) }
      ] }
  ];

  /* ---------- the TV ---------- */
  let CUR = null, themeKey = "sky", ch = 0, step = 0, playing = true, timer = 0, cur = null, el = null, pinned = false, lastS = null;
  const STEP_MS = 4600;
  function build() {
    el = document.createElement("div"); el.className = "tvwrap"; el.hidden = true; el.setAttribute("role", "dialog"); el.setAttribute("aria-modal", "true"); el.setAttribute("aria-label", "Hexfield TV guide");
    el.innerHTML = `<div class="tvset">
      <div class="tvtop"><span class="tvbrand" id="hxTvBrand">HEXFIELD · TV GUIDE</span><span class="tvviews"></span><button class="tvx" type="button" data-tv="close" aria-label="Close">×</button></div>
      <div class="tvbody">
        <div class="tvscreen" id="hxTvScreen">
          <div class="tvboard" id="hxTvBoard"></div>
          <div class="tvosd" id="hxTvOsd"></div>
          <div class="tvdice" id="hxTvDice" hidden></div>
          <div class="tvsub" id="hxTvSub" aria-live="polite"></div>
          <div class="nmtip nmi pin tvtip" id="hxTvTip" hidden></div>
          <canvas class="tvstatic" id="hxTvStatic" width="160" height="90"></canvas>
          <div class="tvglass"></div>
        </div>
        <div class="tvside">
          <div class="tvknob" title="Channel"><button type="button" data-tv="up" aria-label="Next channel">▲</button><span id="hxTvCh">01</span><button type="button" data-tv="down" aria-label="Previous channel">▼</button></div>
          <div class="tvctl"><button type="button" data-tv="restart" title="Play from the start" aria-label="Play this channel from the start">⟲</button><button type="button" data-tv="play" id="hxTvPlay" title="Play or pause" aria-label="Pause">❚❚</button></div>
          <div class="tvspk" aria-hidden="true"></div>
        </div>
      </div>
      <div class="tvguide"><div class="tvchans" id="hxTvChans" role="tablist" aria-label="Channels"></div><h3 id="hxTvTitle"></h3><div class="tvsteps" id="hxTvSteps"></div><ul id="hxTvText"></ul></div>
    </div>`;
    document.body.append(el);
    el.addEventListener("click", e => {
      const b = e.target.closest("[data-tv]");
      if (b) { const k = b.dataset.tv; if (k === "close") close(); else if (k === "up") tune(ch + 1); else if (k === "down") tune(ch - 1); else if (k === "restart") { step = 0; show(); play(true) } else if (k === "play") play(!playing); return }
      const c = e.target.closest("[data-ch]"); if (c) { tune(+c.dataset.ch); return }
      const st = e.target.closest("[data-step]"); if (st) { step = +st.dataset.step; play(false); show(); return }
      if (e.target.closest("[data-close]")) { tipHide(); return }
      if (e.target === el) close();
    });
    addEventListener("keydown", e => {
      if (!el || el.hidden) return;
      if (e.key === "Escape") { if (!$("hxTvTip").hidden) tipHide(); else close() }
      else if (e.key === "ArrowRight") { step = Math.min(cur.steps.length - 1, step + 1); play(false); show() }
      else if (e.key === "ArrowLeft") { step = Math.max(0, step - 1); play(false); show() }
      else if (e.key === "ArrowUp" || e.key === "PageUp") { e.preventDefault(); tune(ch + 1) }
      else if (e.key === "ArrowDown" || e.key === "PageDown") { e.preventDefault(); tune(ch - 1) }
    });
    const scr = $("hxTvScreen");
    scr.addEventListener("pointermove", e => { if (pinned) return; const h = e.target.closest("[data-hx]"); h ? tipHex(+h.dataset.hx, e, false) : tipHide() });
    scr.addEventListener("pointerleave", () => { if (!pinned) tipHide() });
    scr.addEventListener("click", e => { if (e.target.closest(".tvtip")) return; const h = e.target.closest("[data-hx]"); if (h) { play(false); tipHex(+h.dataset.hx, e, true) } else tipHide() });
  }
  function open(at, key) {
    if (!el) build();
    themeKey = key && HexThemes[key] ? key : themeKey; CUR = HexThemes[themeKey] || HexThemes.sky;
    $("hxTvBrand").textContent = `HEXFIELD · ${CUR.name.toUpperCase()} · TV GUIDE`;
    $("hxTvChans").innerHTML = CHANNELS.map((c, i) => `<button type="button" role="tab" data-ch="${i}">${String(i + 1).padStart(2, "0")} ${esc(c.t)}${c.sea ? ' <span class="xtag">SEA</span>' : ""}</button>`).join("");
    el.hidden = false; document.body.classList.add("tvopen"); tune(at == null ? ch : at, true); el.querySelector("[data-tv=close]").focus();
  }
  function close() { if (!el) return; el.hidden = true; document.body.classList.remove("tvopen"); clearTimeout(timer); tipHide() }
  function play(on) { playing = on; $("hxTvPlay").textContent = on ? "❚❚" : "▶"; $("hxTvPlay").setAttribute("aria-label", on ? "Pause" : "Play"); clearTimeout(timer); if (on) timer = setTimeout(next, STEP_MS) }
  function next() { if (!cur) return; step = step + 1 >= cur.steps.length ? 0 : step + 1; show(); if (playing) timer = setTimeout(next, STEP_MS) }
  function tune(i, first) {
    ch = (i + CHANNELS.length) % CHANNELS.length; cur = CHANNELS[ch]; step = 0; tipHide();
    const scr = $("hxTvScreen"); scr.classList.remove("tuning"); void scr.offsetWidth; scr.classList.add("tuning");
    noise(first ? 260 : 520);
    $("hxTvCh").textContent = String(ch + 1).padStart(2, "0");
    $("hxTvOsd").textContent = `CH ${String(ch + 1).padStart(2, "0")} · ${cur.t.toUpperCase()}`;
    $("hxTvOsd").classList.remove("fade"); void $("hxTvOsd").offsetWidth; $("hxTvOsd").classList.add("fade");
    el.querySelectorAll("[data-ch]").forEach(b => b.setAttribute("aria-selected", +b.dataset.ch === ch));
    $("hxTvTitle").innerHTML = `Channel ${ch + 1}: ${esc(cur.t)}${cur.sea ? ' <span class="xtag">SEA</span>' : ""}`;
    $("hxTvText").innerHTML = cur.text(CUR).map(t => `<li>${t}</li>`).join("");
    show(); play(true);
  }
  function noise(ms) {
    const cv = $("hxTvStatic"), x = cv.getContext("2d"), t0 = performance.now();
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) { cv.style.opacity = 0; return }
    cv.style.opacity = 1;
    const frame = now => {
      const k = (now - t0) / ms; if (k >= 1) { cv.style.opacity = 0; return }
      const img = x.createImageData(cv.width, cv.height);
      for (let p = 0; p < img.data.length; p += 4) { const v = Math.random() * 255 | 0; img.data[p] = img.data[p + 1] = img.data[p + 2] = v; img.data[p + 3] = 255 }
      x.putImageData(img, 0, 0); cv.style.opacity = (1 - k * k).toFixed(2); requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }
  /* the scene at this step: a fresh game, the channel's setup, then every step's change up to here */
  function stateAt(c, n) {
    const s = newG(c.layout, c.sea);
    if (c.setup) c.setup(s);
    for (let k = 0; k <= n; k++) if (c.steps[k].do) { s.log = s.log.slice(-0); if (k === n) s.log = []; c.steps[k].do(s) }
    return s;
  }
  function show() {
    const c = cur, s = stateAt(c, step), st = c.steps[step];
    lastS = s;
    const f = fn => typeof fn === "function" ? fn(s) || [] : [];
    draw(s, { hexes: new Set(f(st.hl)), verts: new Set(f(st.hv)), edges: new Set(f(st.he)), ports: !!st.hports });
    $("hxTvSub").innerHTML = st.cap(s, CUR);
    $("hxTvSub").classList.remove("in"); void $("hxTvSub").offsetWidth; $("hxTvSub").classList.add("in");
    $("hxTvSteps").innerHTML = c.steps.map((_, k) => `<button type="button" data-step="${k}" aria-label="Step ${k + 1}" aria-current="${k === step}"></button>`).join("") + `<span>${step + 1} / ${c.steps.length} · click a dot to jump, or use ← →</span>`;
    const d = $("hxTvDice");
    if (st.dice) { d.hidden = false; d.innerHTML = st.dice.map((n, k) => `<i style="--d:${.5 + k * .15}s">${n}</i>`).join("") } else d.hidden = true;
  }

  /* ---------- the board, top-down: hexes and roads in SVG, tokens and pieces as HTML on top ---------- */
  function draw(s, hl) {
    const g = G(s), th = CUR;
    /* fit the island in the screen's shape (10.8 : 8.7), with room under it for the subtitles */
    const xs = g.hexes.map(h => h.x), zs = g.hexes.map(h => h.z);
    let x0 = Math.min(...xs) - 1.1, x1 = Math.max(...xs) + 1.1, z0 = Math.min(...zs) - 1.1, z1 = Math.max(...zs) + 1.1 + (Math.max(...zs) - Math.min(...zs) + 2.2) * .28;
    let W = x1 - x0, H = z1 - z0; const A = 10.8 / 8.7;
    if (W / H < A) { const d = H * A - W; x0 -= d / 2; W += d } else { const d = W / A - H; z0 -= d * .3; H += d }
    const P = (x, z) => ({ l: (x - x0) / W * 100, t: (z - z0) / H * 100 });
    const col = t => hexCss((th.tile[t] || { c: 0x888888 }).c);
    const poly = (h, r) => [...Array(6)].map((_, i) => { const a = Math.PI / 180 * (60 * i - 30); return (h.x + r * Math.cos(a)).toFixed(3) + "," + (h.z + r * Math.sin(a)).toFixed(3) }).join(" ");
    let svg = `<svg class="tvsvg" viewBox="${x0} ${z0} ${W} ${H}" preserveAspectRatio="none" aria-hidden="true"><rect x="${x0}" y="${z0}" width="${W}" height="${H}" fill="#14202a"/>`;
    s.hexes.forEach((h, i) => {
      const G0 = g.hexes[i], t = h.fog ? "fog" : h.t;
      svg += `<polygon points="${poly(G0, .985)}" fill="${t === "fog" ? "#9aa0aa" : col(t)}" stroke="#0e0c10" stroke-width=".05"/>`;
      if (hl.hexes.has(i)) svg += `<polygon class="tvhl" points="${poly(G0, .9)}" fill="none" stroke="#f2c23a" stroke-width=".12"/>`;
    });
    /* roads and ships */
    const line = (e, c, w, dash) => { const ed = g.edges[e], a = g.verts[ed.a], b = g.verts[ed.b], k = .16; const ax = a.x + (b.x - a.x) * k, az = a.z + (b.z - a.z) * k, bx = b.x + (a.x - b.x) * k, bz = b.z + (a.z - b.z) * k; return `<line x1="${ax}" y1="${az}" x2="${bx}" y2="${bz}" stroke="${c}" stroke-width="${w}" stroke-linecap="round"${dash ? ` stroke-dasharray="${dash}"` : ""}/>` };
    s.edge.forEach((p, e) => { if (p < 0) return; svg += line(e, "#0e0c10", .26) + line(e, PL[p].color, .16) });
    if (s.ship) s.ship.forEach((p, e) => { if (p < 0) return; svg += line(e, "#0e0c10", .24) + line(e, PL[p].color, .14, ".18 .1") });
    for (const e of hl.edges) svg += `<g class="tvhl">${line(e, "#f2c23a", .08)}</g>`;
    svg += `</svg>`;
    let html = "";
    /* tokens */
    s.hexes.forEach((h, i) => {
      const G0 = g.hexes[i], p = P(G0.x, G0.z);
      html += `<button type="button" class="hxtvhex" data-hx="${i}" style="left:${p.l}%;top:${p.t}%;width:${1.5 / W * 100}%;height:${1.5 / H * 100}%" aria-label="Tile ${i + 1}: what it is"></button>`;
      if (h.fog) html += `<span class="hxtvq" style="left:${p.l}%;top:${p.t}%">?</span>`;
      else if (h.num) html += `<span class="hxtvtok${h.num === 6 || h.num === 8 ? " hot" : ""}${i === s.robber ? " robbed" : ""}" style="left:${p.l}%;top:${p.t}%">${h.num}<i>${"•".repeat(pipsOf(h.num))}</i></span>`;
    });
    /* docks */
    s.ports.forEach(pt => { const e = g.edges[pt.e]; if (!e.out) return; const p = P(e.mx + e.out[0] * .55, e.mz + e.out[1] * .55); html += `<span class="hxtvdock${hl.ports ? " on" : ""}" style="left:${p.l}%;top:${p.t}%${pt.type >= 0 ? `;border-color:${th.res[pt.type].c}` : ""}">${pt.type < 0 ? "3:1" : "2:1 " + esc(th.res[pt.type].n)}</span>` });
    /* buildings */
    s.vert.forEach((b, v) => { if (!b) return; const w = g.verts[v], p = P(w.x, w.z); html += `<span class="hxtvb${b.city ? " city" : ""}${hl.verts.has(v) ? " on" : ""}" style="left:${p.l}%;top:${p.t}%;--k:${PL[b.p].color}" title="${esc(PL[b.p].name)}'s ${esc(b.city ? th.piece.city : th.piece.stall)}">${FA(b.city ? "city" : "house")}</span>` });
    /* the robber and the pirate */
    { const G0 = g.hexes[s.robber], p = P(G0.x + .38, G0.z - .38); html += `<span class="hxtvrob" style="left:${p.l}%;top:${p.t}%" title="${esc(th.robber)}">${FA(th.robberIcon || "user-secret")}</span>` }
    if (s.pirate >= 0) { const G0 = g.hexes[s.pirate], p = P(G0.x, G0.z); html += `<span class="hxtvrob pir" style="left:${p.l}%;top:${p.t}%" title="${esc((th.exp && th.exp.pirate) || "The pirate")}">${FA("skull-crossbones")}</span>` }
    const scores = s.players.map((q, i) => `<span style="--k:${PL[i].color}"><b>${PL[i].name}</b> ${R.vpTotal(s, i)}</span>`).join("");
    $("hxTvBoard").innerHTML = svg + html + `<div class="tvscore">${scores}</div>`;
    /* tokens and fog marks size with the hexes (a tile's width as a share of the screen), so they read on every map */
    $("hxTvBoard").style.setProperty("--hx", (1.73 / W * 100).toFixed(2));
  }

  /* ---------- hovering and clicking a tile ---------- */
  function tipHex(i, e, pin) {
    const s = lastS, h = s.hexes[i], th = CUR, g = G(s);
    let html;
    if (h.fog) html = `<b>Fog</b><br>Unexplored: land or ${esc((th.exp && th.exp.sea) || "sea")}. Reach it with a ${esc(th.piece.road)} or ${esc((th.exp && th.exp.ship) || "ship")} to turn it over.`;
    else if (h.t === "sea") html = `<b>${esc((th.tile.sea || { n: "Sea" }).n)}</b><br>Open water: ${esc(((th.exp && th.exp.ship) || "ship") + "s")} sail along its edges.${i === s.pirate ? ` ${esc(cap((th.exp && th.exp.pirate) || "the pirate"))} are here.` : ""}`;
    else {
      const name = (th.tile[h.t] || { n: h.t }).n, res = h.t in R.TRES ? th.res[R.TRES[h.t]].n : h.t === "gold" ? "any resource you pick" : null;
      const who = g.hexes[i].v.map(v => s.vert[v]).filter(Boolean).map(b => `${PL[b.p].name} (${b.city ? 2 : 1})`);
      html = `<b>${esc(name)}</b>${h.num ? ` · ${h.num}` : ""}<br>${res ? `Produces <b>${esc(res)}</b>` : "Produces nothing"}${h.num ? `, on a roll of ${h.num}: ${pipsOf(h.num)} roll${pipsOf(h.num) > 1 ? "s" : ""} in 36.` : "."}${i === s.robber ? `<br>${esc(cap(th.robber))} is here: it pays nobody.` : ""}${who.length ? `<br>Pays: ${who.join(", ")}` : ""}`;
    }
    const t = $("hxTvTip"), scr = $("hxTvScreen").getBoundingClientRect();
    t.innerHTML = (pin ? `<button class="x" type="button" data-close aria-label="Close">×</button>` : "") + html; t.hidden = false; pinned = !!pin;
    const x = e ? e.clientX - scr.left : scr.width / 2, y = e ? e.clientY - scr.top : scr.height / 3, w = t.offsetWidth, hh = t.offsetHeight;
    t.style.left = Math.max(4, Math.min(scr.width - w - 4, x + 12)) + "px";
    t.style.top = Math.max(4, y + 14 + hh > scr.height ? y - hh - 10 : y + 14) + "px";
  }
  function tipHide() { const t = $("hxTvTip"); if (t) t.hidden = true; pinned = false }

  /* buttons with data-hxtv open the guide (data-hxtv="9" opens a channel); the lobby's theme is used */
  document.addEventListener("click", e => { const b = e.target.closest("[data-hxtv]"); if (!b) return; const th = document.getElementById("hxTheme"); open(b.dataset.hxtv ? +b.dataset.hxtv - 1 : null, b.dataset.theme || (window.__hxThemeKey) || (th && th.value) || "sky") });
  window.HXTV = { open, close, CHANNELS };
})();
