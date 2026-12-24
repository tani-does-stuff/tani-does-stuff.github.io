/* Smoke test: opens the main pages and a Hexfield table with every expansion, and fails on page errors.
   usage (site served on :8765): node tools/smoke.js   ·   screenshots land in tools/out/ */
const T = require("./browser.js");
(async () => {
  const B = await T.launch();
  for (const url of ["/?time=2130", "/arcade/brew/", "/arcade/doodle/", "/arcade/volley/", "/arcade/rooftop/", "/arcade/satisfactory/codex.html"]) {
    const p = await B.page(url); await p.waitForTimeout(1500); await T.shot(p, "smoke" + url.replace(/[^a-z]+/g, "-") + ".png"); await p.close();
  }
  const h = await T.backRoom(B, "hexfield", { theme: "neon" });
  for (const k of ["orders", "omens", "council", "guilds"]) await h.check(`#hxExp input[data-exp=${k}]`);
  await T.joinGuests(B, h, ["Ana", "Ben"]);
  await T.startHexGame(h);
  await T.shot(h, "smoke-hexfield.png");
  console.log(B.errors.length ? "ERRORS:\n" + B.errors.join("\n") : "OK: no page errors");
  await B.close(); process.exit(B.errors.length ? 1 : 0);
})().catch(e => { console.log("FAIL", e.message); process.exit(1) });
