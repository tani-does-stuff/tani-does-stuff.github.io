/* Shared Playwright setup for testing the site locally.
   Needs: `npm install` in tools/ once (three.js + Font Awesome served locally), and the site served from the repo
   root: `python3 -m http.server 8765`. Playwright and Chromium are preinstalled in the cloud sessions.
   - launch(opts)        -> { browser, ctx, page(), errors, close() }; routes three.js, Font Awesome, stubs PeerJS
   - backRoom(page, game, {name, theme, seats})  host a table in The Back Room (?net=local) and wait for the lobby
   - joinGuests(ctx, host, names, errors) guests join the host's table, get accepted, tick ready
   - startHexGame(host, guests)            start, then play the setup with the rules engine (window.__bg)
   - shot(el|page, file)                   screenshot into tools/out/ */
const path = require("path"), fs = require("fs");
const { chromium } = require("playwright");
const ROOT = "http://localhost:" + (process.env.PORT || 8765);
const NM = p => path.join(__dirname, "node_modules", p);
const OUT = path.join(__dirname, "out"); fs.mkdirSync(OUT, { recursive: true });

async function launch(o = {}) {
  const browser = await chromium.launch({ args: ["--use-gl=swiftshader", "--ignore-gpu-blocklist"] });
  const ctx = await browser.newContext(o.device || { viewport: o.viewport || { width: 1400, height: 1000 } });
  const three = NM("three/build/three.min.js");
  if (!fs.existsSync(three)) throw new Error("Run `npm install` in tools/ first");
  await ctx.route(/cdnjs.*three/, r => r.fulfill({ path: three }));
  await ctx.route(/jsdelivr.*peerjs/, r => r.fulfill({ body: "", contentType: "text/javascript" }));
  await ctx.route(/font-awesome\/[\d.]+\/(css|webfonts)\/(.+)$/, r => { const m = r.request().url().match(/font-awesome\/[\d.]+\/(css|webfonts)\/(.+)$/); r.fulfill({ path: NM("@fortawesome/fontawesome-free/" + m[1] + "/" + m[2]) }) });
  const errors = [];
  const page = async (url) => {
    const p = await ctx.newPage();
    p.on("pageerror", e => errors.push(e.message));
    p.on("console", m => { if (m.type() === "error" && !/favicon|ERR_|fonts\.g/.test(m.text())) errors.push(m.text().slice(0, 200)) });
    if (url) { await p.goto(ROOT + url); await p.waitForTimeout(500) }
    return p;
  };
  return { browser, ctx, page, errors, close: () => browser.close() };
}
async function backRoom(B, game, o = {}) {
  const h = await B.page("/arcade/boardgames/?net=local");
  await h.click(`.gpick[data-g="${game}"]`); await h.click("#boxHost"); await h.fill("#pHost .nameIn", o.name || "Host");
  if (o.seats) await h.click(`#hostSeats button[data-v="${o.seats}"]`);
  await h.click("#hostGo");
  await h.waitForSelector("#pRoom:not([hidden])");
  if (o.theme && game === "hexfield") { await h.selectOption("#hxTheme", o.theme); await h.waitForTimeout(200) }
  return h;
}
async function joinGuests(B, h, names) {
  const code = (await h.textContent("#roomCode")).trim(), gs = [];
  for (const n of names) {
    const g = await B.page("/arcade/boardgames/?net=local");
    await g.fill("#pMain .nameIn", n); await g.fill("#joinCode", code); await g.click("#joinF .btn");
    await h.waitForSelector("#req[open]"); await h.click("#reqYes");
    await g.waitForFunction(() => !document.getElementById("gExtra").hidden);
    await g.check("#ready"); gs.push(g);
  }
  return gs;
}
async function startHexGame(h) {
  await h.waitForTimeout(300); await h.click("#startGo"); await h.waitForSelector("#pGame:not([hidden])"); await h.waitForTimeout(600);
  await h.evaluate(() => { const H = window.__bg.hx(), s = H.state; for (let k = 0; k < 60 && s.phase === "draft"; k++) HexRules.apply(s, s.turn, { k: "pick", c: s.draft.offer[0] }); for (let k = 0; k < 40 && s.phase === "setup"; k++) { const L = HexRules.legal(s, s.turn); HexRules.apply(s, s.turn, s.setup.need === "stall" ? { k: "place", v: L.stall[0] } : { k: "road", e: L.road[0] }) } H.publish() });
  await h.waitForTimeout(600);
}
const shot = (el, name) => el.screenshot({ path: path.join(OUT, name) });
module.exports = { launch, backRoom, joinGuests, startHexGame, shot, ROOT, OUT };
