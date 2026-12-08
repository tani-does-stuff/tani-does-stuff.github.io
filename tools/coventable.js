/* Coven Supper at the bar: host + 1 guest + 2 bots on ?net=local. Plays the whole game with the bot brain for the
   humans, takes screenshots (desktop + phone) and fails on page errors.  node tools/coventable.js */
const { launch, backRoom, joinGuests, shot } = require("./browser");
(async () => {
  const B = await launch();
  const h = await backRoom(B, "coven", { name: "Tani" });
  await h.evaluate(() => window.__covBotDelay = 30);
  const [g] = await joinGuests(B, h, ["Guest"]);
  await h.click('#covBots button[data-v="2"]').catch(() => {});
  await h.click('#covFam button[data-v="1"]').catch(() => {});
  await h.waitForTimeout(300); await shot(h, "coven-lobby.png");
  await h.click("#startGo"); await h.waitForSelector("#pCov:not([hidden])"); await g.waitForSelector("#pCov:not([hidden])");
  await h.waitForTimeout(1500);
  await shot(h, "coven-start.png");
  /* the humans' turns: let the bot brain pick their actions through the real clients */
  const play = async (p, seat) => p.evaluate(seat => { const H = window.__bg.cv && window.__bg.cv(); const v = window.__bg.view(); if (!v || v.over || v.turn !== seat) return 0;
    const a = COV.bot(H ? H.state : null, seat); if (a) window.__bg.act(a); return 1 }, seat);
  let n = 0, shotMid = false;
  for (let k = 0; k < 4000; k++) {
    const over = await h.evaluate(() => { const v = window.__bg.view(); return v && v.over });
    if (over) break;
    const v = await h.evaluate(() => window.__bg.view());
    if (!shotMid && v.round >= 3 && v.turn === 0 && !v.pending) {
      shotMid = true; await h.waitForTimeout(800); await shot(h, "coven-mid.png"); await shot(g, "coven-guest.png");
      const hb = await h.$('#cvActs [data-act="hold"]'); if (hb) { await hb.click(); await h.click('#cvHand [data-act="pocket"]'); await h.waitForTimeout(200); await (await h.$("#pCov")).screenshot({ path: require("path").join(__dirname, "out", "coven-hold.png") }); await h.click('#cvActs [data-act="unhold"]') }
    }
    if (v.turn === 0) { await h.evaluate(() => { const H = window.__bg.cv(); const a = COV.bot(H.state, 0); if (a) window.__bg.act(a) }); n++ }
    else if (v.turn === 1) { await g.evaluate(() => 0); await h.evaluate(() => { const H = window.__bg.cv(); const a = COV.bot(H.state, 1); if (a) { const e = H.apply(1, a); if (e) throw new Error(e) } }); n++ }
    await h.waitForTimeout(40);
  }
  await h.waitForTimeout(1200); await shot(h, "coven-end.png");
  const res = await h.evaluate(() => { const v = window.__bg.view(); return { over: v.over, rounds: v.round, rank: v.rank.map(i => v.seats[i].name + " " + v.ps[i].fl) } });
  console.log("actions", n, JSON.stringify(res));
  /* phone */
  const P = await launch({ viewport: { width: 390, height: 844 } });
  const p = await backRoom(P, "coven", { name: "Phone" });
  await p.evaluate(() => window.__covBotDelay = 30);
  await p.click('#covBots button[data-v="3"]').catch(() => {});
  await p.click("#startGo"); await p.waitForSelector("#pCov:not([hidden])"); await p.waitForTimeout(1500);
  const sw = await p.evaluate(() => document.documentElement.scrollWidth);
  await p.screenshot({ path: require("path").join(__dirname, "out", "coven-phone.png"), fullPage: true });
  console.log("phone scrollWidth", sw);
  /* five witches: are the far-side hands visible? */
  const F = await launch();
  const f = await backRoom(F, "coven", { name: "Five", seats: 5 });
  await f.click('#covBots button[data-v="4"]').catch(() => {});
  await f.click("#startGo"); await f.waitForSelector("#pCov:not([hidden])"); await f.waitForTimeout(1500);
  await shot(await f.$("#screen"), "coven-five.png");
  const errs = [...B.errors, ...P.errors, ...F.errors];
  console.log(errs.length ? "ERRORS\n" + errs.join("\n") : "no page errors");
  await B.close(); await P.close(); await F.close(); process.exit(errs.length || !res.over ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1) });
