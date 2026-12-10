/* Coven Supper balance sim: bots play whole suppers and report length, where renown comes from, win rates and brews.
   usage: node tools/covensim.js [games=400] [players=3,4,5] [seed=1]
   env:   MOODS=generous,selfish,tidy,mean (seats get random moods from this list)  PILE=12 (Herb Rack pile per witch)
          JINX=0 (no jinxed brews)  FAM=1 (random familiars)  SPOIL=0  CARDS=1 (brew table for every count)  REQS=0
          HEAD=0/1/1/2 (head start)  CLEAR=0 (don't drain cups)
          MODS=all or MODS=ladle,ward,simmer,bubble,hex,toast (brew tricks from COVEN-SUPPER-2.md; default none) */
const path = require("path"), dir = path.join(__dirname, "../arcade/boardgames/coven");
for (const f of ["cards.js", "core.js", "bot.js"]) require(path.join(dir, f));
const COV = globalThis.COV, D = COV.D;

const G = +process.argv[2] || 400;
const COUNTS = (process.argv[3] || "3,4,5").split(",").map(Number);
let seed = +process.argv[4] || 1;
const rnd = () => (seed = (seed * 16807) % 2147483647, (seed - 1) / 2147483646);
const MOODS = (process.env.MOODS || "generous,selfish,tidy,mean").split(",");
const CHEFS = Object.keys(COV.CHEFS);
const MODS = {}; for (const m of (process.env.MODS === "all" ? Object.keys(COV.MODS) : (process.env.MODS || "").split(",").filter(Boolean))) MODS[m] = true;
const pct = (a, b) => b ? Math.round(a / b * 100) + "%" : "-";

function cardsIn(s) {
  return s.table.length + s.side.length + s.oven.length + s.bin.length + s.pantry.length + s.pile.length +
    s.ps.reduce((a, P) => a + P.hand.length + P.fridge.length + P.passIn.length + P.played.length + (P.simmer || []).length, 0) + (s.hexes || 0);
}

for (const n of COUNTS) {
  const st = { rounds: 0, cap: 0, win: 0, avg: 0, margin: 0, src: {}, seatW: Array(n).fill(0), moodW: {}, moodN: {}, chefW: {}, chefN: {},
    dish: {}, errs: 0, turns: 0, eaten: 0 };
  for (let g = 0; g < G; g++) {
    const moods = Array.from({ length: n }, () => MOODS[Math.floor(rnd() * MOODS.length)]);
    const chefs = process.env.FAM === "1" ? Array.from({ length: n }, () => CHEFS[Math.floor(rnd() * CHEFS.length)]) : [];
    const s = COV.newGame(moods.map((m, i) => ({ name: "P" + i, chef: chefs[i] || null })),
      { pilePer: +process.env.PILE || 12, noJinx: process.env.JINX === "0", spoil: process.env.SPOIL !== "0", requests: process.env.REQS !== "0", clearPlate: process.env.CLEAR !== "0", ...(process.env.OPTS ? JSON.parse(process.env.OPTS) : {}), mods: MODS, headStart: process.env.HEAD ? process.env.HEAD.split("/").map(Number) : undefined },
      Math.floor(rnd() * 1e9));
    let basics = 0, steps = 0;
    const total0 = cardsIn(s), bought = [];
    while (!s.over && steps < 20000) {
      const seat = s.turn, a = COV.bot(s, seat, moods[seat]);
      if (a.k === "eat") { const c = s.ps[seat].hand.find(c => c.id === a.id); const r = st.dish[c.k] = st.dish[c.k] || { b: 0, bw: 0, e: 0, g: 0 }; r.e++; if (c.o !== seat) r.g++; st.eaten++ }
      if (a.k === "buy") { const k = a.from === "basic" ? a.key : s.pantry.find(c => c.id === a.id).k; bought.push([k, seat]); if (a.from === "basic") basics++ }
      if (a.k === "done") st.turns++;
      const e = COV.apply(s, seat, a);
      if (e) { st.errs++; if (st.errs < 5) console.log("  rule error:", e, JSON.stringify(a)); COV.apply(s, seat, s.pending ? { k: "pick", ids: s.pending.ids.slice(0, s.pending.min) } : { k: "done", keep: [], pass: null }) }
      steps++;
      if (cardsIn(s) !== total0 + basics) throw new Error("cards not conserved " + cardsIn(s) + " vs " + (total0 + basics));
      if (s.ps.some(P => P.coins < 0 || P.fl < 0)) throw new Error("negative coins or flavour");
    }
    if (!s.over) { st.errs++; continue }
    st.rounds += s.round; if (s.round >= 30) st.cap++;
    const fl = s.ps.map(P => P.fl).sort((a, b) => b - a);
    st.win += fl[0]; st.avg += fl.reduce((a, b) => a + b, 0) / n; st.margin += fl[0] - fl[1];
    for (const P of s.ps) for (const k in P.src) st.src[k] = (st.src[k] || 0) + P.src[k];
    st.seatW[s.winner]++;
    moods.forEach((m, i) => { st.moodN[m] = (st.moodN[m] || 0) + 1; if (i === s.winner) st.moodW[m] = (st.moodW[m] || 0) + 1 });
    chefs.forEach((c, i) => { st.chefN[c] = (st.chefN[c] || 0) + 1; if (i === s.winner) st.chefW[c] = (st.chefW[c] || 0) + 1 });
    for (const [k, seat] of bought) { const r = st.dish[k] = st.dish[k] || { b: 0, bw: 0, e: 0, g: 0 }; r.b++; if (seat === s.winner) r.bw++ }
  }
  const tot = Object.entries(st.src).filter(([k]) => k !== "lost").reduce((a, [, v]) => a + v, 0);
  console.log(`\n== ${n} players, ${G} suppers ==`);
  console.log(`rounds ${(st.rounds / G).toFixed(1)} (hit the cap: ${st.cap}) · brews drunk per turn ${(st.eaten / st.turns).toFixed(1)} · rule errors ${st.errs}`);
  console.log(`renown: winner ${(st.win / G).toFixed(1)}, average ${(st.avg / G).toFixed(1)}, winning margin ${(st.margin / G).toFixed(1)}`);
  console.log("where renown comes from: " + [["cook","brewer"], ["guest","guest"], ["comp","praise"], ["req","asks"], ["menu","circles"]].map(([k, w]) => w + " " + pct(st.src[k], tot)).join(" · ") + ` · lost to jinxes ${(st.src.lost / G / n).toFixed(1)} per witch`);
  console.log("wins by seat: " + st.seatW.map((w, i) => "P" + (i + 1) + " " + pct(w, G)).join("  ") + `  (fair: ${pct(1, n)})`);
  console.log("wins by mood: " + Object.keys(st.moodN).map(m => m + " " + pct(st.moodW[m] || 0, st.moodN[m])).join("  "));
  if (process.env.FAM === "1") console.log("wins by familiar: " + Object.keys(st.chefN).map(m => COV.CHEFS[m].n + " " + pct(st.chefW[m] || 0, st.chefN[m])).join("  "));
  if (process.env.CARDS === "1" || n === COUNTS[COUNTS.length - 1]) {
    console.log(`brews (bought per supper · share of buys by the winner, fair ${pct(1, n)} · drunk per supper · drunk as guest):`);
    const rows = Object.entries(st.dish).filter(([k]) => D[k]).sort((a, b) => (b[1].bw / Math.max(1, b[1].b)) - (a[1].bw / Math.max(1, a[1].b)));
    for (const [k, r] of rows) console.log("  " + D[k].n.padEnd(20) + String((r.b / G).toFixed(2)).padStart(6) + pct(r.bw, r.b).padStart(6) + String((r.e / G).toFixed(1)).padStart(7) + pct(r.g, r.e).padStart(6));
  }
}
