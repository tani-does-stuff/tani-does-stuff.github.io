/* Night Market's TV guide: an old television with channels. Each channel is a short "recording" on a small
   top-down board built from real game states (the same rules, the same explanations as the table): it plays
   step by step, and you can hover or tap any piece and click any clearing, just like on the real board. */
(function () {
  "use strict";
  const R = NM, K = R.K;
  const $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const FA = n => `<i class="fa-solid fa-${n}" aria-hidden="true"></i>`;
  const SUIT = { L: { n: "Lantern", css: "#d8452f" }, C: { n: "Coin", css: "#d9a521" }, M: { n: "Moon", css: "#4f7fd0" }, N: { n: "Neon", css: "#b8206a" } };
  const ART = f => (R.F[f] && R.F[f].art) || {};
  const FN = f => R.F[f] ? R.F[f].name : f;
  const CHIP = { sq: "", dot: " cat", dia: " myc", tri: " tel", hex: " tram" };
  const ICON = { hall: "landmark", stall: "store", workshop: "hammer", post: "lightbulb", hideout: "campground", mushroom: "seedling", tent: "tent", depot: "ticket" };
  const WICON = { guild: "person", cats: "cat", myco: "person-walking", tellers: "eye", tram: "user-tie" };
  const lab = i => `<b class="su" style="background:${SUIT[R.CL[i].s].css}">${R.CL[i].s}${i + 1}</b>`;
  const COLS = ["#e3241b", "#1b4dff", "#ffffff", "#8a2be2"];

  /* ---------- building a scene ---------- */
  function game(facs) {
    let seed = 7; const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    return R.newGame(facs.map((f, i) => ({ name: FN(f), color: COLS[i] })), { order: facs }, rand);
  }
  function clear(s) { for (const c of s.cl) { for (const f of s.facs) c.w[f] = 0; c.b = []; c.tk = {} } }
  const put = (s, i, f, n) => { s.cl[i].w[f] = n };
  const add = (s, i, f, n) => { s.cl[i].w[f] = Math.max(0, (s.cl[i].w[f] || 0) + n) };
  const bld = (s, i, f, t) => s.cl[i].b.push({ t, f });
  const unbld = (s, i, t) => { const k = s.cl[i].b.findIndex(b => b.t === t); if (k >= 0) s.cl[i].b.splice(k, 1) };

  /* ---------- the channels ---------- */
  const CHANNELS = [
    { t: "The market", facs: ["guild", "cats", "myco"],
      text: ["Twelve clearings, joined by alleys. 2 to 4 factions, and every faction plays by its own rules.", "<b>Setup:</b> before the first turn each faction chooses where it starts, by its own rule: the Cats anywhere, the Tellers in a clearing with 2 or more slots, the Mycelium in a corner, and the Guild last, in a corner with porters up to 2 or 3 alleys around.", "The first faction to <b>30 points</b> wins.", "Each clearing has a <b>suit</b>: Lantern, Coin or Moon. Cards and crafting use it.", "The little squares are <b>building slots</b>: 1 to 3 per clearing."],
      steps: [
        { cap: "Here every faction starts in a corner (the classic start). Normally each faction chooses its own spot before the first turn, one after another, like Root: the Cats first, the Guild last.", hl: [0, 11, 8] },
        { cap: s => `Each clearing has a suit. These are the <b style="color:#ff8a70">Lantern</b> clearings: ${[2, 4, 7, 9].map(lab).join(" ")}`, hl: [2, 4, 7, 9] },
        { cap: "The squares are building slots. The two big plazas in the middle hold 3 buildings; a full clearing takes no more.", hl: [5, 6] },
        { cap: "Everything on this screen works like the real board: hover a piece, or click a clearing for its overview.", hl: [] }
      ] },
    { t: "Ruling", facs: ["guild", "cats"],
      text: ["You <b>rule</b> a clearing when you have the most pieces there: warriors <b>plus</b> buildings.", "A tie means nobody rules it.", "Tokens (crates, spores) never count.", "Ruling decides where you may move, and where the Guild may build."],
      setup(s) { clear(s); bld(s, 0, "guild", "hall"); put(s, 0, "guild", 1); put(s, 5, "guild", 2); bld(s, 5, "guild", "stall"); put(s, 5, "cats", 2); bld(s, 11, "cats", "hideout"); put(s, 11, "cats", 2) },
      steps: [
        { cap: s => `In ${lab(5)} the Guild has 2 porters and a stall: 3 pieces. The Cats have 2. <b>The Guild rules it.</b>`, hl: [5] },
        { cap: s => `A third cat arrives: 3 against 3. <b>A tie: nobody rules ${lab(5)}.</b>`, hl: [5], do: s => add(s, 5, "cats", 1) },
        { cap: s => `A fourth cat and a crate: 4 against 3. <b>The Cats rule it</b>, and the crate doesn't count.`, hl: [5], do: s => { add(s, 5, "cats", 1); s.cl[5].tk.cats = { real: true } } },
        { cap: "Click the clearing to see the count in its overview: it always tells you who rules and why.", hl: [5] }
      ] },
    { t: "Moving", facs: ["cats", "guild"],
      text: ["Move any number of your warriors along <b>one alley</b>.", "You must rule the clearing you <b>leave</b>, or the one you <b>enter</b> (or both).", "Moving costs an action (the Guild's march gives two moves for one)."],
      setup(s) { clear(s); bld(s, 11, "cats", "hideout"); put(s, 11, "cats", 4); put(s, 7, "guild", 2); put(s, 6, "guild", 4); bld(s, 6, "guild", "stall") },
      steps: [
        { cap: s => `The Cats rule ${lab(11)} (4 cats and a hideout). They can move out along any alley from there.`, hl: [11] },
        { cap: s => `3 cats move into ${lab(7)}. Allowed: they rule the clearing they left.`, hl: [11, 7], do: s => { add(s, 11, "cats", -3); add(s, 7, "cats", 3) } },
        { cap: s => `Now 3 cats against 2 porters: the Cats rule ${lab(7)} too, so every alley out of it is open.`, hl: [3, 6, 11, 2] },
        { cap: s => `They may even walk into ${lab(6)}, ruled by the Guild, because they rule ${lab(7)}. Leaving <b>and</b> entering clearings you don't rule is never allowed.`, hl: [6] }
      ] },
    { t: "Battle", facs: ["guild", "cats"],
      text: ["Battle where you have warriors. With several enemies there, pick one.", "Two dice from <b>0 to 3</b>: the attacker deals the higher roll, the defender the lower, each at most their warriors there.", "Hits take warriors first, then buildings. Every building you wreck scores <b>1</b>.", "A defender with no warriors there takes 1 extra hit.", "Before the dice, the defender may play an <b>ambush</b> card of the clearing's suit: 2 hits on the attacker first."],
      setup(s) { clear(s); put(s, 6, "guild", 3); put(s, 6, "cats", 2); bld(s, 6, "cats", "hideout"); bld(s, 0, "guild", "hall"); bld(s, 11, "cats", "hideout"); put(s, 11, "cats", 2) },
      steps: [
        { cap: s => `The Guild attacks the Cats in ${lab(6)}: 3 porters against 2 cats and a hideout.`, hl: [6] },
        { cap: "The dice show 3 and 1. The Guild (attacking) deals the higher: 3 hits. The Cats deal the lower: 1 hit.", hl: [6], dice: [3, 1] },
        { cap: "Hits take warriors first: both cats go, then the third hit wrecks the hideout (+1 point for the Guild). One porter falls.", hl: [6], dice: [3, 1], do: s => { put(s, 6, "cats", 0); unbld(s, 6, "hideout"); add(s, 6, "guild", -1); s.score.guild += 1 } },
        { cap: "Had the Cats held a Moon ambush card, they could have played it first: 2 hits on the porters before the dice.", hl: [6] }
      ] },
    { t: "Cards and crafting", facs: ["cats", "myco", "guild"],
      text: ["You keep at most <b>5 cards</b> at the end of your turn.", "<b>Craft</b> a card with your crafting buildings of its suits (hideouts, workshops, mushrooms). Each building crafts once a turn.", "<b>Items</b> score 1 to 3 points. <b>Lasting effects</b> help for the rest of the game.", "<b>Ambush</b> cards are kept for battles. <b>Neon</b> cards count as any suit."],
      setup(s) { clear(s); bld(s, 11, "cats", "hideout"); put(s, 11, "cats", 2); bld(s, 7, "cats", "hideout"); put(s, 7, "cats", 1); bld(s, 8, "myco", "mushroom"); s.cl[8].tk.myco = 2 },
      cards: [{ s: "M", t: "item", n: "Moon Cake", cost: ["M"], p: 1 }, { s: "L", t: "item", n: "Red Kite", cost: ["L", "M"], p: 2 }, { s: "C", t: "effect", n: "Rooftop Ropes", cost: ["C"], d: "Your moves ignore who rules." }, { s: "M", t: "ambush", n: "Ambush" }, { s: "N", t: "item", n: "Glow Paint", cost: ["N"], p: 1 }],
      steps: [
        { cap: "Below the screen: a hand of cards. Each card has a suit (its colour) and, if you can craft it, a cost in suits.", hl: [] },
        { cap: s => `The Cats' hideouts in ${lab(11)} (Moon) and ${lab(7)} (Lantern) can pay for a Red Kite: Lantern + Moon. That's 2 points.`, hl: [11, 7] },
        { cap: s => `The Mycelium's mushroom in ${lab(8)} gives it one Moon to craft with: enough for a Moon Cake (1 point).`, hl: [8] },
        { cap: "Rooftop Ropes is a lasting effect: once crafted, your moves ignore who rules. The ambush stays in your hand for a battle in a Moon clearing.", hl: [] }
      ] },
    { t: "The Lantern Guild", facs: ["guild", "cats"],
      text: ["3 actions a turn; once a turn, 2 coins buy a fourth.", "<b>Income:</b> 1 coin, plus 1 for each market stall <b>linked</b> to the Guild Hall (joined to it through clearings the Guild rules).", "<b>Build</b> stalls, workshops and lantern posts where it rules and is linked. Each one costs more and scores more.", "<b>Light</b> (only the Guild's): the Hall and lantern posts light their clearing and the neighbours. Porters deal +1 hit in lit battles.", "Wrecked stalls, workshops and posts score 1 for the attacker. The Hall can't be wrecked."],
      setup(s) { clear(s); bld(s, 0, "guild", "hall"); put(s, 0, "guild", 2); bld(s, 1, "guild", "stall"); put(s, 1, "guild", 1); bld(s, 4, "guild", "workshop"); put(s, 4, "guild", 1); bld(s, 11, "cats", "hideout"); put(s, 11, "cats", 3) },
      steps: [
        { cap: s => `The Guild Hall in ${lab(0)} is home. It lights ${lab(0)} and its neighbours, and can never be wrecked.`, hl: [0] },
        { cap: s => `The stall in ${lab(1)} is linked: the Guild rules every clearing between it and the Hall. It pays 1 coin each turn. Click ${lab(1)} to check.`, hl: [1] },
        { cap: s => `A porter walks to ${lab(5)} and the Guild builds a lantern post there: it rules it, and it's linked through ${lab(1)} and ${lab(4)}.`, hl: [5], do: s => { put(s, 5, "guild", 1); bld(s, 5, "guild", "post") } },
        { cap: "The post lights its clearing and every neighbour (the warm glow). In a battle in a lit clearing, porters deal 1 extra hit.", hl: [5, 1, 4, 6, 9] }
      ] },
    { t: "The Alley Cats", facs: ["cats", "guild"], views: [["As the Cats", "cats"], ["As the Guild", "guild"]],
      text: ["1 action, plus 1 for every hideout (up to 3).", "<b>Smuggle</b> (free): pay a card of the clearing's suit to drop a crate near your cats, crates or hideouts. Real crates score at once (8 of them); decoys (4) score nothing.", "Only the Cats know which crate is real. Switch the view above the screen to see it as the Guild does.", "Anyone can battle a crate, even unguarded: a real one gives 1 point, a <b>decoy</b> costs the attacker up to 2 warriors.", "<b>Hideouts</b> open on real crates: more actions and cards, crafting, recruiting, and points every turn after the first.", "<b>Heist:</b> where the Cats have cats and a crate, wreck another faction's stall, workshop, post or mushroom, and steal a card."],
      setup(s) { clear(s); bld(s, 11, "cats", "hideout"); put(s, 11, "cats", 3); s.cl[11].tk.cats = { real: true }; s.cl[7].tk.cats = { real: true }; s.cl[10].tk.cats = { real: false }; put(s, 7, "cats", 1); bld(s, 0, "guild", "hall"); put(s, 6, "guild", 3); bld(s, 6, "guild", "stall"); bld(s, 2, "guild", "workshop"); put(s, 2, "guild", 1) },
      steps: [
        { cap: s => `Three crates: ${lab(11)}, ${lab(7)} and ${lab(10)}. Switch to "As the Guild" above: from outside, every crate looks the same.`, hl: [11, 7, 10] },
        { cap: s => `The Guild marches 2 porters into ${lab(10)} and attacks the crate. It's a <b>decoy</b>: both porters are lost.`, hl: [10], do: s => { add(s, 6, "guild", -2); delete s.cl[10].tk.cats } },
        { cap: s => `The Cats open a hideout on their real crate in ${lab(7)} and 2 more cats arrive. Now they get 3 actions a turn.`, hl: [7], do: s => { bld(s, 7, "cats", "hideout"); add(s, 7, "cats", 2); s.score.cats += 1 } },
        { cap: s => `Heist: 2 cats slip into ${lab(2)} with a crate and wreck the workshop, stealing a card from the Guild.`, hl: [2], do: s => { add(s, 7, "cats", -2); put(s, 2, "cats", 2); s.cl[2].tk.cats = { real: true }; unbld(s, 2, "workshop"); delete s.cl[2].tk.cats; s.score.cats += 2 } }
      ] },
    { t: "The Mycelium", facs: ["myco", "guild", "cats"],
      text: ["2 actions a turn, plus free <b>growth</b>: spores placed in or next to clearings with its spores or mushrooms.", "<b>Spores</b> don't fight and don't count toward ruling. A clearing holds 3.", "<b>Bloom</b>: 3 spores in a clearing with a free slot become a mushroom (it scores).", "<b>Quiet clearings</b> (spores, and no other faction's warriors or buildings) score at the end of its turn.", "<b>Infect</b>: at a mushroom, turn an enemy warrior into a thrall.", "Anyone else can <b>stamp</b> out a spore where they have warriors."],
      setup(s) { clear(s); bld(s, 8, "myco", "mushroom"); s.cl[8].tk.myco = 2; s.cl[4].tk.myco = 2; s.cl[9].tk.myco = 1; put(s, 8, "myco", 1); bld(s, 0, "guild", "hall"); put(s, 5, "guild", 2) },
      steps: [
        { cap: s => `Spores around the mushroom in ${lab(8)}. They're tokens: they don't fight, and the Guild still doesn't care.`, hl: [8, 4, 9] },
        { cap: s => `Growth puts a free spore in ${lab(4)}: 3 spores, the most a clearing holds.`, hl: [4], do: s => { s.cl[4].tk.myco = 3 } },
        { cap: s => `Bloom: the spores in ${lab(4)} become a mushroom (one spore is used up). Mushrooms score and grow more spores.`, hl: [4], do: s => { bld(s, 4, "myco", "mushroom"); s.cl[4].tk.myco = 2; s.score.myco += 1 } },
        { cap: s => `Quiet clearings: spores with nobody else there. ${lab(8)}, ${lab(4)} and ${lab(9)} are quiet, and score at the end of the Mycelium's turn.`, hl: [8, 4, 9] },
        { cap: s => `A porter walks into ${lab(9)} and stamps the spore out. ${lab(9)} isn't quiet any more.`, hl: [9], do: s => { add(s, 5, "guild", -1); put(s, 9, "guild", 1); delete s.cl[9].tk.myco } }
      ] },
    { t: "The Fortune Tellers", facs: ["tellers", "guild"], views: [["As the Tellers", "tellers"], ["As the Guild", "guild"]],
      text: ["Moth seers who barely fight. They place hidden <b>omens</b> on clearings within 2 alleys of their seers or tents: predictions of what happens there before their next turn.", "Everyone sees <b>where</b> the omens are; only the Tellers know <b>what</b> they predict. Switch the view above the screen.", "At the start of their turn the omens are revealed, and the true ones score: Ruin 4, Blood 3, Change 3, Crowd 2, Rise 1, Stillness 1 (with one rival Blood, Ruin, Change and Stillness pay 1 more, and Rise pays 4 for a new token).", "Omens made true by the Tellers themselves score 1 less. Tokens only count for Rise.", "<b>Tents</b> give more omens, cards and crafting. <b>Read palms</b>: look at another hand, once a turn.", "<b>Foreseen:</b> attacked where their hidden Blood omen lies, the seers deal 1 extra hit."],
      setup(s) { clear(s); bld(s, 3, "tellers", "tent"); put(s, 3, "tellers", 3); put(s, 7, "tellers", 1); bld(s, 0, "guild", "hall"); put(s, 0, "guild", 2); put(s, 2, "guild", 2); bld(s, 2, "guild", "stall"); put(s, 6, "guild", 3) },
      steps: [
        { cap: s => `The Tellers' tent stands in ${lab(3)}. Omens may go within 2 alleys of their seers and tent.`, hl: [3, 7] },
        { cap: s => `Three omens appear over ${lab(2)}, ${lab(6)} and ${lab(11)}. Switch to "As the Guild": it only sees closed eyes.`, hl: [2, 6, 11], do: s => { s.cl[2].tk.tellers = { t: "rise" }; s.cl[6].tk.tellers = { t: "blood" }; s.cl[11].tk.tellers = { t: "still" } } },
        { cap: s => `The Guild builds a lantern post in ${lab(2)}, then marches 2 porters from ${lab(6)} into ${lab(7)} and chases the seer off.`, hl: [2, 7], do: s => { bld(s, 2, "guild", "post"); add(s, 6, "guild", -2); add(s, 7, "guild", 2); put(s, 7, "tellers", 0) } },
        { cap: s => `The Tellers' turn: the omens are revealed. Rise in ${lab(2)} came true: a new building, +1. Blood in ${lab(6)} didn't: nobody fought there. Stillness in ${lab(11)} fails: no other faction was there.`, hl: [2, 6, 11], do: s => { for (const i of [2, 6, 11]) s.cl[i].tk = {}; s.score.tellers += 1 } }
      ] },
    { t: "The Night Tram Company", facs: ["tram", "cats"],
      text: ["Conductors who lay copper <b>rails</b> along the alleys and run one <b>tram car</b>.", "<b>Timetable</b>: every Tram turn the car must run up to 3 alleys along the rails; each depot it stops at scores.", "<b>Lines</b>: rails joining two depots of different suits score 3 (4 if far apart); joining opposite corners scores 4, once.", "<b>Riding</b>: anyone on the network may move up to 3 alleys along the rails for a card (the fare). The Tram may refuse one ride a round.", "Others pull rails up by <b>stamping</b>, and can attack the car to break it down for a run."],
      setup(s) { clear(s); const T = s.fs.tram; bld(s, 3, "tram", "depot"); put(s, 3, "tram", 2); T.car = 3; T.rails = ["2-3", "3-7"]; T.depots = 1; bld(s, 11, "cats", "hideout"); put(s, 11, "cats", 3); s.cl[11].tk.cats = { real: true } },
      steps: [
        { cap: s => `The Tram's first depot stands in ${lab(3)}, with the car and two rails out of it.`, hl: [3, 2, 7] },
        { cap: s => `It lays rails on to ${lab(6)} and opens a second depot there: a Coin and a Moon depot joined by rails make a <b>line</b>: +3.`, hl: [7, 6], do: s => { const T = s.fs.tram; T.rails.push("6-7"); put(s, 6, "tram", 1); bld(s, 6, "tram", "depot"); T.depots = 2; s.score.tram += 4 } },
        { cap: s => `Timetable: the car runs ${lab(3)} → ${lab(7)} → ${lab(6)} and stops at the depot there: +1.`, hl: [6], do: s => { s.fs.tram.car = 6; s.score.tram += 1 } },
        { cap: s => `The rails reach ${lab(11)}. Two cats <b>ride</b> from there to ${lab(2)}: 3 alleys in one move, paying the Tram a card.`, hl: [11, 7, 3, 2], do: s => { s.fs.tram.rails.push("7-11"); put(s, 11, "cats", 1); put(s, 2, "cats", 2); s.fs.tram.fare.push({ s: "L", t: "item", n: "Fare" }) } },
        { cap: s => `The cats then <b>stamp</b> out the rail between ${lab(2)} and ${lab(3)}. Had they attacked the car instead, it would have broken down and skipped its next run.`, hl: [2, 3], do: s => { s.fs.tram.rails = s.fs.tram.rails.filter(r => r !== "2-3") } }
      ] },
    { t: "Winning", facs: ["guild", "cats", "myco"],
      text: ["The first faction to <b>30 points</b> wins at once.", "Everyone scores differently: the Guild builds, the Cats smuggle and steal, the Mycelium blooms and keeps clearings quiet.", "Everyone can also score by crafting items and wrecking buildings.", "Watch the score bars under the board in the game."],
      setup(s) { s.score.guild = 24; s.score.cats = 27; s.score.myco = 29 },
      steps: [
        { cap: "Late in a game: 24, 27 and 29 points. Every point counts now.", hl: [] },
        { cap: "The Mycelium's quiet clearings score at the end of its turn: 30 points. <b>The Mycelium wins!</b>", hl: [8], do: s => { s.score.myco = 30 } }
      ] }
  ];

  /* ---------- the TV ---------- */
  let ch = 0, step = 0, seatView = null, playing = true, timer = 0, cur = null, el = null, pinned = null;
  const STEP_MS = 4200;
  function build() {
    el = document.createElement("div"); el.className = "tvwrap"; el.hidden = true; el.setAttribute("role", "dialog"); el.setAttribute("aria-modal", "true"); el.setAttribute("aria-label", "Night Market TV guide");
    el.innerHTML = `<div class="tvset">
      <div class="tvtop"><span class="tvbrand">NIGHT MARKET · TV GUIDE</span><span id="tvViews" class="tvviews"></span><button class="tvx" type="button" data-tv="close" aria-label="Close">×</button></div>
      <div class="tvbody">
        <div class="tvscreen" id="tvScreen">
          <div class="tvboard nmi" id="tvBoard"></div>
          <div class="tvosd" id="tvOsd"></div>
          <div class="tvdice" id="tvDice" hidden></div>
          <div class="tvsub" id="tvSub" aria-live="polite"></div>
          <div class="nmtip nmi pin tvtip" id="tvTip" hidden></div>
          <canvas class="tvstatic" id="tvStatic" width="160" height="90"></canvas>
          <div class="tvglass"></div>
        </div>
        <div class="tvside">
          <div class="tvknob" title="Channel"><button type="button" data-tv="up" aria-label="Next channel">▲</button><span id="tvCh">01</span><button type="button" data-tv="down" aria-label="Previous channel">▼</button></div>
          <div class="tvctl"><button type="button" data-tv="restart" title="Play from the start" aria-label="Play this channel from the start">⟲</button><button type="button" data-tv="play" id="tvPlay" title="Play or pause" aria-label="Pause">❚❚</button></div>
          <div class="tvspk" aria-hidden="true"></div>
        </div>
      </div>
      <div class="tvguide"><div class="tvchans" id="tvChans" role="tablist" aria-label="Channels"></div><h3 id="tvTitle"></h3><div class="tvsteps" id="tvSteps"></div><ul id="tvText"></ul><div class="nmhand tvcards" id="tvCards"></div></div>
    </div>`;
    document.body.append(el);
    el.addEventListener("click", e => {
      const b = e.target.closest("[data-tv]");
      if (b) { const k = b.dataset.tv; if (k === "close") close(); else if (k === "up") tune(ch + 1); else if (k === "down") tune(ch - 1); else if (k === "restart") { step = 0; show(); play(true) } else if (k === "play") play(!playing); return }
      const c = e.target.closest("[data-ch]"); if (c) { tune(+c.dataset.ch); return }
      const st = e.target.closest("[data-step]"); if (st) { step = +st.dataset.step; play(false); show(); return }
      const vw = e.target.closest("[data-view]"); if (vw) { seatView = vw.dataset.view; show(); return }
      if (e.target.closest("[data-close]")) { tipHide(); return }
      if (e.target === el) close();
    });
    addEventListener("keydown", e => {
      if (el.hidden) return;
      if (e.key === "Escape") { if (!$("tvTip").hidden) tipHide(); else close() }
      else if (e.key === "ArrowRight") { step = Math.min(cur.steps.length - 1, step + 1); play(false); show() }
      else if (e.key === "ArrowLeft") { step = Math.max(0, step - 1); play(false); show() }
      else if (e.key === "ArrowUp" || e.key === "PageUp") { e.preventDefault(); tune(ch + 1) }
      else if (e.key === "ArrowDown" || e.key === "PageDown") { e.preventDefault(); tune(ch - 1) }
    });
    const scr = $("tvScreen");
    scr.addEventListener("pointermove", e => { if (pinned) return; const p = e.target.closest("[data-pc]"); p ? tipPiece(p, e, false) : tipHide() });
    scr.addEventListener("pointerleave", () => { if (!pinned) tipHide() });
    scr.addEventListener("click", e => {
      if (e.target.closest(".tvtip")) return;
      const p = e.target.closest("[data-pc]"); if (p) { play(false); tipPiece(p, e, true); return }
      const c = e.target.closest("[data-clr]"); if (c) { play(false); tipClearing(+c.dataset.clr, e); return }
      tipHide();
    });
    $("tvChans").innerHTML = CHANNELS.map((c, i) => `<button type="button" role="tab" data-ch="${i}">${String(i + 1).padStart(2, "0")} ${esc(c.t)}</button>`).join("");
  }
  function open(at) { if (!el) build(); el.hidden = false; document.body.classList.add("tvopen"); tune(at == null ? ch : at, true); $("tvScreen").focus && el.querySelector("[data-tv=close]").focus() }
  function close() { if (!el) return; el.hidden = true; document.body.classList.remove("tvopen"); clearTimeout(timer); tipHide() }
  function play(on) {
    playing = on; $("tvPlay").textContent = on ? "❚❚" : "▶"; $("tvPlay").setAttribute("aria-label", on ? "Pause" : "Play");
    clearTimeout(timer); if (on) timer = setTimeout(next, STEP_MS);
  }
  function next() { if (!cur) return; step = step + 1 >= cur.steps.length ? 0 : step + 1; show(); if (playing) timer = setTimeout(next, step === 0 ? STEP_MS : STEP_MS) }
  /* changing channel: a burst of static and a rolling picture */
  function tune(i, first) {
    ch = (i + CHANNELS.length) % CHANNELS.length; cur = CHANNELS[ch]; step = 0; seatView = cur.views ? cur.views[0][1] : null; tipHide();
    const scr = $("tvScreen"); scr.classList.remove("tuning"); void scr.offsetWidth; scr.classList.add("tuning");
    noise(first ? 260 : 520);
    $("tvCh").textContent = String(ch + 1).padStart(2, "0");
    $("tvOsd").textContent = `CH ${String(ch + 1).padStart(2, "0")} · ${cur.t.toUpperCase()}`;
    $("tvOsd").classList.remove("fade"); void $("tvOsd").offsetWidth; $("tvOsd").classList.add("fade");
    el.querySelectorAll("[data-ch]").forEach(b => b.setAttribute("aria-selected", +b.dataset.ch === ch));
    $("tvTitle").textContent = `Channel ${ch + 1}: ${cur.t}`;
    $("tvText").innerHTML = cur.text.map(t => `<li>${t}</li>`).join("");
    $("tvCards").innerHTML = (cur.cards || []).map(cardHTML).join("");
    $("tvViews").innerHTML = cur.views ? cur.views.map(([l, f]) => `<button type="button" data-view="${f}" aria-pressed="${f === seatView}">${esc(l)}</button>`).join("") : "";
    show(); play(true);
  }
  function noise(ms) {
    const cv = $("tvStatic"), x = cv.getContext("2d"), t0 = performance.now();
    cv.style.opacity = 1;
    const frame = now => {
      const k = (now - t0) / ms; if (k >= 1) { cv.style.opacity = 0; return }
      const img = x.createImageData(cv.width, cv.height);
      for (let p = 0; p < img.data.length; p += 4) { const v = Math.random() * 255 | 0; img.data[p] = img.data[p + 1] = img.data[p + 2] = v; img.data[p + 3] = 255 }
      x.putImageData(img, 0, 0); cv.style.opacity = (1 - k * k).toFixed(2);
      requestAnimationFrame(frame);
    };
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) { cv.style.opacity = 0; return }
    requestAnimationFrame(frame);
  }
  /* the state at this step: the channel's setup, then every step's change up to here */
  function stateAt(c, n) {
    const s = game(c.facs);
    if (c.setup) c.setup(s);
    for (let k = 0; k <= n; k++) if (c.steps[k].do) c.steps[k].do(s);
    return s;
  }
  let lastV = null;
  function show() {
    const c = cur, s = stateAt(c, step), seat = seatView ? s.seatOf[seatView] : 0, v = R.view(s, seat), st = c.steps[step];
    lastV = v;
    drawBoard(v, new Set(st.hl || []));
    $("tvSub").innerHTML = typeof st.cap === "function" ? st.cap(s) : st.cap;
    $("tvSub").classList.remove("in"); void $("tvSub").offsetWidth; $("tvSub").classList.add("in");
    $("tvSteps").innerHTML = c.steps.map((_, k) => `<button type="button" data-step="${k}" aria-label="Step ${k + 1}" aria-current="${k === step}"></button>`).join("") + `<span>${step + 1} / ${c.steps.length} · click a dot to jump, or use ← →</span>`;
    const d = $("tvDice");
    if (st.dice) { d.hidden = false; d.innerHTML = st.dice.map((n, k) => `<i style="--d:${.5 + k * .15}s">${n}</i>`).join("") } else d.hidden = true;
    if (pinned && pinned.c != null) tipClearing(pinned.c, null);
  }

  /* ---------- the board: alleys and plazas drawn in SVG, pieces and labels as HTML on top ---------- */
  /* the board area: x -5.4..5.4, z from -3.7 down to 5.0 (room under the bottom row for subtitles) */
  const BX = 10.8, Z0 = -3.7, BZ = 8.7, pos = (x, z) => ({ l: (x + BX / 2) / BX * 100, t: (z - Z0) / BZ * 100 });
  function slotPos(i) {
    const c = R.CL[i], n = c.slots, out = [];
    for (let k = 0; k < n; k++) { const a = Math.PI * .15 + k * Math.PI * .7 / Math.max(1, n - 1) - (n === 1 ? -Math.PI * .2 : 0); out.push({ x: c.x + Math.cos(a) * .45, z: c.z - Math.sin(a) * .42 }) }
    return out;
  }
  function drawBoard(v, hl) {
    const vb = `${-BX / 2} ${Z0} ${BX} ${BZ}`;
    let svg = `<svg class="tvsvg" viewBox="${vb}" preserveAspectRatio="none" aria-hidden="true"><defs><radialGradient id="tvlit"><stop offset="0" stop-color="#ffc85a" stop-opacity=".55"/><stop offset="1" stop-color="#ffc85a" stop-opacity="0"/></radialGradient></defs>`;
    svg += `<rect x="${-BX / 2}" y="${Z0}" width="${BX}" height="${BZ}" fill="#2a2830"/>`;
    for (const [a, b] of R.PATHS) { const A = R.CL[a], B = R.CL[b]; svg += `<line x1="${A.x}" y1="${A.z}" x2="${B.x}" y2="${B.z}" stroke="#7a5530" stroke-width=".42"/><line x1="${A.x}" y1="${A.z}" x2="${B.x}" y2="${B.z}" stroke="#5e4024" stroke-width=".06" stroke-dasharray=".12 .18"/>` }
    for (const f of v.facs) if (ART(f).svg) svg += ART(f).svg(v);
    R.CL.forEach((c, i) => {
      if (v.lit[i]) svg += `<circle cx="${c.x}" cy="${c.z}" r="1.25" fill="url(#tvlit)"/>`;
      svg += `<circle cx="${c.x}" cy="${c.z}" r=".84" fill="#5a5560" stroke="${SUIT[c.s].css}" stroke-width=".09"/>`;
      if (v.rule[i]) svg += `<circle cx="${c.x}" cy="${c.z}" r=".97" fill="none" stroke="${ART(v.rule[i]).css}" stroke-width=".05" stroke-dasharray=".18 .12"/>`;
      for (const p of slotPos(i)) svg += `<rect x="${p.x - .2}" y="${p.z - .2}" width=".4" height=".4" fill="#2a2630" stroke="#3a3540" stroke-width=".03"/>`;
      if (hl.has(i)) svg += `<circle class="tvhl" cx="${c.x}" cy="${c.z}" r="1.02" fill="none" stroke="#f2c23a" stroke-width=".1"/>`;
    });
    svg += `</svg>`;
    let html = "";
    R.CL.forEach((c, i) => {
      const P = pos(c.x, c.z), cell = v.cl[i];
      html += `<button type="button" class="tvclr" data-clr="${i}" style="left:${P.l}%;top:${P.t}%" aria-label="${SUIT[c.s].n} clearing ${i + 1}: open its overview"></button>`;
      const sp = slotPos(i);
      cell.b.forEach((b, k) => { const p = pos((sp[k] || sp[0]).x, (sp[k] || sp[0]).z); html += `<span class="tvpc tvb" data-pc="b" data-c="${i}" data-k="${b.t}" data-f="${b.f}" style="left:${p.l}%;top:${p.t}%;--k:${ART(b.f).css}" tabindex="0">${FA(ICON[b.t] || "house")}</span>` });
      const here = v.facs.filter(f => cell.w[f] > 0);
      here.forEach((f, gi) => { const p = pos(c.x + (gi - (here.length - 1) / 2) * .5, c.z + .32); html += `<span class="tvpc tvw" data-pc="w" data-c="${i}" data-f="${f}" data-n="${cell.w[f]}" style="left:${p.l}%;top:${p.t}%;--k:${ART(f).css}" tabindex="0">${FA(WICON[f] || "person")}<b>${cell.w[f]}</b></span>` });
      for (const [f, tk] of Object.entries(cell.tk)) { const p = pos(c.x - .35, c.z - .05); html += `<span class="tvpc tvt" data-pc="t" data-c="${i}" data-f="${f}" style="left:${p.l}%;top:${p.t}%" tabindex="0">${ART(f).tokenChip ? ART(f).tokenChip(tk) : ""}</span>` }
      const L = pos(c.x, c.z + .98);
      html += `<button type="button" class="nmc tvlab${hl.has(i) ? " on" : ""}" data-clr="${i}" style="left:${L.l}%;top:${L.t}%"><b class="su" style="background:${SUIT[c.s].css}">${c.s}${i + 1}</b>${v.facs.map(f => cell.w[f] ? `<i class="w${CHIP[ART(f).chip] || ""}" style="--k:${ART(f).css}">${cell.w[f]}</i>` : "").join("")}${Object.entries(cell.tk).map(([f, tk]) => ART(f).tokenChip ? ART(f).tokenChip(tk) : "").join("")}${v.facs.map(f => ART(f).labelChip ? ART(f).labelChip(i, v) : "").join("")}${v.lit[i] ? `<i class="lt">${FA("sun")}</i>` : ""}</button>`;
    });
    const scores = v.facs.map(f => `<span style="--k:${ART(f).css}"><b>${esc(R.F[f].short || FN(f))}</b> ${v.score[f]}</span>`).join("");
    $("tvBoard").innerHTML = svg + html + `<div class="tvscore">${scores}</div>`;
  }

  /* ---------- hovering and clicking, with the board's own explanations ---------- */
  function tipAt(html, e, pin) {
    const t = $("tvTip"), scr = $("tvScreen").getBoundingClientRect();
    t.innerHTML = (pin ? `<button class="x" type="button" data-close aria-label="Close">×</button>` : "") + html; t.hidden = false;
    const x = e ? e.clientX - scr.left : scr.width / 2, y = e ? e.clientY - scr.top : scr.height / 3, w = t.offsetWidth, h = t.offsetHeight;
    t.style.left = Math.max(4, Math.min(scr.width - w - 4, x + 12)) + "px";
    t.style.top = Math.max(4, y + 14 + h > scr.height ? y - h - 10 : y + 14) + "px";
  }
  function tipPiece(p, e, pin) {
    const d = p.dataset, i = +d.c, f = d.f;
    let k = d.pc === "w" ? ((ART(f).warrior || {}).kind || "warrior") : d.pc === "b" ? d.k : null, extra = {};
    if (d.pc === "w") extra.n = +d.n;
    if (d.pc === "t") { const tk = lastV.cl[i].tk[f]; if (f === "cats") { k = "crate"; extra.real = tk.real } else { k = "spore"; extra.n = tk } }
    const html = window.NMBoard && NMBoard.info ? NMBoard.info(Object.assign({ k, f, c: i }, extra), lastV) : "";
    pinned = pin ? { p: true } : null;
    if (html) tipAt(html, e, pin);
  }
  function tipClearing(i, e) {
    const html = window.NMBoard && NMBoard.overview ? NMBoard.overview(i, lastV) : "";
    if (!html) return;
    const t = $("tvTip"); const keep = e == null && !t.hidden ? { left: t.style.left, top: t.style.top } : null;
    pinned = { c: i };
    tipAt(html.replace(/<button class="x"[^>]*>×<\/button>/, ""), e, true);
    if (keep) { t.style.left = keep.left; t.style.top = keep.top }
  }
  function tipHide() { const t = $("tvTip"); if (t) t.hidden = true; pinned = null }

  const SUITC = { L: "#d8452f", C: "#d9a521", M: "#4f7fd0", N: "#b8206a" };
  function cardHTML(c) {
    const cost = c.cost ? c.cost.map(x => `<i style="background:${SUITC[x]}" title="${SUIT[x].n}"></i>`).join("") : "";
    const what = c.t === "item" ? `${c.p} point${c.p > 1 ? "s" : ""}` : c.t === "ambush" ? "Ambush: 2 hits when attacked here" : esc(c.d);
    return `<div class="nmcard" style="--s:${SUITC[c.s]}"><b>${esc(c.n)}</b><small>${SUIT[c.s].n}${c.t === "effect" ? " · lasting" : ""}</small><span class="cst">${cost}</span><small>${what}</small></div>`;
  }

  /* the TV-shaped buttons open the guide */
  document.addEventListener("click", e => { const b = e.target.closest("[data-tvopen]"); if (b) open(b.dataset.tvopen ? +b.dataset.tvopen : null) });
  window.NMTV = { open, close, CHANNELS };
})();
