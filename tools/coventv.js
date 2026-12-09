/* Coven Supper's TV guide: opens it from the lobby, plays every step of every channel, screenshots each channel's
   last step (desktop) and one at phone width; fails on page errors.  node tools/coventv.js */
const path = require("path");
const { launch, backRoom } = require("./browser");
(async () => {
  for (const [vp, tag] of [[{ width: 1400, height: 1000 }, "desk"], [{ width: 390, height: 844 }, "phone"]]) {
    const B = await launch({ viewport: vp });
    const h = await backRoom(B, "coven", { name: "Tani" });
    await h.click("#covOpts [data-cvtv]"); await h.waitForSelector(".tvwrap:not([hidden])");
    const n = await h.evaluate(() => CovTV.CHANNELS.length);
    for (let c = 0; c < n; c++) {
      await h.click(`[data-ch="${c}"]`); await h.waitForTimeout(150);
      const steps = await h.evaluate(c => CovTV.CHANNELS[c].steps.length, c);
      for (let k = 0; k < steps; k++) { await h.click(`[data-step="${k}"]`); await h.waitForTimeout(60) }
      if (tag === "desk" || c === 1) await h.screenshot({ path: path.join(__dirname, "out", `coventv-${tag}-${c + 1}.png`) });
    }
    /* hover a brew for its tooltip */
    const b = await h.$("#cvTvBoard [data-k]"); if (b) { await b.click(); await h.waitForTimeout(150); await (await h.$("#cvTvScreen")).screenshot({ path: path.join(__dirname, "out", `coventv-${tag}-tip.png`) }) }
    const sw = await h.evaluate(() => document.documentElement.scrollWidth);
    console.log(tag, "channels", n, "scrollWidth", sw, B.errors.length ? "ERRORS\n" + B.errors.join("\n") : "no page errors");
    await B.close(); if (B.errors.length) process.exit(1);
  }
})().catch(e => { console.error(e); process.exit(1) });
