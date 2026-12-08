/* Hexfield headless simulation: bots play full games; reports finishes, length, rule errors and (with guilds)
   each character's win rate. usage: node tools/hexsim.js [games] [players] [layout] [expansions,comma,separated]
   e.g. node tools/hexsim.js 100 4 classic guilds,orders   ·   node tools/hexsim.js 20 4 horizons reaches */
const { play, X } = require("./hexbot.js");
const N = +process.argv[2] || 50, P = +process.argv[3] || 4, layout = process.argv[4] || "classic";
const exp = Object.fromEntries((process.argv[5] || "").split(",").filter(Boolean).map(k => [k, true]));
let done = 0, turns = 0; const errs = new Map(), win = {}, games = {};
for (let k = 0; k < N; k++) {
  const r = play(P, { layout, fair: true, exp }, 1000 + k);
  if (r.winner >= 0) { done++; turns += r.turns }
  for (const e of r.errs) errs.set(e, (errs.get(e) || 0) + 1);
  if (exp.guilds) r.s.players.forEach((p, i) => { games[p.ch] = (games[p.ch] || 0) + 1; if (i === r.winner) win[p.ch] = (win[p.ch] || 0) + 1 });
}
console.log(`${layout}, ${P} players, ${Object.keys(exp).join("+") || "base game"}: finished ${done}/${N}, avg ${(turns / Math.max(1, done)).toFixed(0)} turns`);
if (errs.size) console.log("rule errors:", [...errs].slice(0, 8).map(([e, c]) => `${c}x ${e}`).join(" | "));
if (exp.guilds) for (const c of X.ROSTER) console.log(`  ${c.padEnd(14)} ${(100 * (win[c] || 0) / Math.max(1, games[c] || 0)).toFixed(1)}% of ${games[c] || 0}`);
