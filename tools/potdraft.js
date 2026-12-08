/* Potluck rough draft (arcade/boardgames/potluck/draft.html): screenshots of a hand, a pick popup and a finished
   evening on desktop and phone; fails on page errors. usage: node tools/potdraft.js [players=4] */
const { launch, shot } = require("./browser");
const N = process.argv[2] || "4";
(async () => {
  const B = await launch();
  for (const [tag, vp] of [["desktop", { width: 1280, height: 1000 }], ["phone", { width: 390, height: 844 }]]) {
    const p = await B.page();
    await p.setViewportSize(vp);
    await p.goto("http://localhost:8765/arcade/boardgames/potluck/draft.html?fast");
    await p.click(`#segN [data-n="${N}"]`); await p.click("#go"); await p.waitForTimeout(200);
    /* play your own turns with the bot until round 3, then screenshot your hand */
    for (let i = 0; i < 2000; i++) {
      const st = await p.evaluate(() => { const s = window.__pl(); return { t: s.turn, r: s.round, pend: !!s.pending } });
      if (st.t !== 0) { await p.waitForTimeout(20); continue }
      if (st.r >= 3) break;
      await p.evaluate(() => { const s = window.__pl(), a = PL.bot(s, 0, "selfish");
        if (a.k !== "done") { PL.apply(s, 0, a); window.__render(); return }
        PL.apply(s, 0, a); window.__render(); window.__tick() });
    }
    /* eat one dish by hand, so a coin or a pick shows */
    await p.click("#hand .pc"); await p.waitForTimeout(100);
    await shot(p, `potluck-${tag}-hand.png`);
    await p.goto("http://localhost:8765/arcade/boardgames/potluck/draft.html?auto&fast");
    await p.click(`#segN [data-n="${N}"]`); await p.click("#go");
    await p.waitForFunction(() => window.__pl() && window.__pl().over, null, { timeout: 60000 });
    await p.waitForTimeout(200);
    await shot(p, `potluck-${tag}-end.png`);
  }
  console.log(B.errors.length ? "page errors:\n" + B.errors.join("\n") : "no page errors");
  await B.close(); process.exit(B.errors.length ? 1 : 0);
})();
