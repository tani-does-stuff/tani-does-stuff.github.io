/* Coven Supper's TV guide: the same old television as Hexfield and Night Market. Each channel is a short
   "recording" of a small top-down coven table, built from real game states and real moves (the rules engine,
   COV.apply), played step by step. Hover or tap any brew to read it. */
(function () {
  "use strict";
  if (!window.COV) return;
  const D = COV.D, $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const FA = n => `<i class="fa-solid fa-${n}" aria-hidden="true"></i>`;
  const ICON = { ea: "seedling", wa: "droplet", fi: "fire", ai: "wind", ch: "wand-sparkles" };
  const ELC = { ea: "#9fc46a", wa: "#5aa8d8", fi: "#e8743a", ai: "#b9a6e8", ch: "#e8c84a" };
  const icon = d => d.hexcard ? "ghost" : d.k === "salt" ? "cube" : d.k === "nettle" ? "mug-hot" : d.k === "granny" ? "book" : d.k === "crumpet" ? "skull" : ICON[d.co] || "wand-sparkles";
  const elName = d => d.hexcard ? "Hex" : d.co ? COV.COURSE[d.co] : d.plain ? "Plain" : "Jinx";
  /* the four witches on every channel; you are the first */
  const WITCH = [["You", "#f2c23a"], ["Rowan", "#5aa8d8"], ["Hazel", "#9fc46a"], ["Briar", "#e8743a"]];
  const W = i => `<b style="color:${WITCH[i][1]}">${WITCH[i][0]}</b>`;
  const B = k => `<b>${esc(D[k].n)}</b>`;

  /* ---------- building a scene ---------- */
  function game() {
    const s = COV.newGame(WITCH.map(([name, color]) => ({ name, color })), { mods: Object.fromEntries(Object.keys(COV.MODS).map(k => [k, true])) }, 11);
    s.ps.forEach(P => { P.fl = 0; P.src.start = 0 });
    return s;
  }
  const mk = (s, k, o) => ({ id: ++s.uid, k, o });
  const hand = (s, list) => { const P = s.ps[s.turn]; P.hand = list.map(([k, o]) => mk(s, k, o)); P.ff = [] };
  const rack = (s, keys) => { s.pantry = keys.map(k => mk(s, k, null)) };
  const find = (s, k, o) => s.ps[s.turn].hand.find(c => c.k === k && (o == null || c.o === o));
  const eat = (s, k, o) => { const c = find(s, k, o); if (c) COV.apply(s, s.turn, { k: "eat", id: c.id }) };

  /* ---------- the channels ---------- */
  const CHANNELS = [
    { t: "Words",
      text: ["<b>Renown:</b> the score. <b>Praise:</b> renown you get when a rival drinks your brew (+1, or 2 for a heart brew; once per rival per turn).",
        "<b>Brew:</b> a card. Its top band is its <b>brewer's</b> colour. <b>Brewer line:</b> what it does for its brewer. <b>Guest line:</b> what it does for anyone else.",
        "<b>Element:</b> Earth, Water, Fire, Air or Charm. Plain brews and the Cursed Crumpet have none. <b>Full circle:</b> an Earth, a Water, a Fire and an Air brew in your colour (Charms don't count): 4 renown at the end.",
        "<b>Heart:</b> 2 praise. <b>Skull</b> (jinxed): guests lose renown. <b>Plain:</b> no praise.",
        "<b>Silver:</b> money for this turn only. <b>Buy:</b> how many brews you may buy this turn (usually 1).",
        "<b>Cauldron:</b> the shared deck. <b>Draw:</b> take the top brew of the Cauldron into your hand. <b>Dregs:</b> the discard pile, stirred back in when the Cauldron runs out.",
        "<b>Herb Rack:</b> the brews for sale. <b>Herbs left:</b> the pile that refills it; when it's empty, the last round starts. <b>Wilt:</b> at each round's end the oldest herb on the rack is removed.",
        "<b>Brewing:</b> where a brew you bought waits until the round ends. <b>Pocket:</b> a brew you keep for your next turn. <b>By crow:</b> a brew you send to the witch on your left.",
        "<b>Drunk this turn:</b> brews you've drunk since your turn began (some brews count them). <b>Banish:</b> remove a brew from the game for good.",
        "<b>Asks:</b> the Coven Mother's goals. <b>Familiar:</b> an optional always-on power. <b>Hedge Witch:</b> a stand-in that joins 2-witch suppers.",
        "<b>Brew tricks</b> (lobby switches): <b>Ladle</b> a brew onto the Cauldron for the next witch. A <b>Ward</b> works by itself from your Pocket. <b>Later:</b> a simmering brew pays at the start of your next turn. <b>Bubbles:</b> happens when anyone draws it. A <b>Hex</b> is a dead brew; −1 renown if you hold it at the end. A <b>toast</b> gives every witch something."],
      setup(s) { rack(s, ["ember", "dew", "cloud", "mandrake", "scour"]); s.reqs = ["three", "water", "browse"]; s.ps.forEach((P, i) => { P.fl = [5, 7, 4, 6][i] }); s.oven.push(mk(s, "cloud", 0)); s.side.push(mk(s, "salt", 2)); hand(s, [["ember", 0], ["dew", 1], ["hearthcakes", 2], ["crumpet", 3], ["salt", 0]]); eat(s, "ember", 0) },
      steps: [
        { cap: "<b>Renown</b> is the score, next to each name. Most renown at the end wins.", hl: ["seats"] },
        { cap: "Each card is a <b>brew</b>. Its top band is its <b>brewer's</b> colour: yellow is yours, the others are your rivals'. A tick means it was <b>drunk this turn</b>.", hl: ["hand"] },
        { cap: "Every brew has two lines. The <b>Brewer line</b> is for its brewer; the <b>Guest line</b> is for anyone else. Hover a brew to read both.", hl: ["hand"] },
        { cap: "The coloured middle shows its <b>element</b>: Earth, Water, Fire, Air, or Charm. One of each of the first four in your colour is a <b>full circle</b>.", hl: ["hand"] },
        { cap: "A <b>heart</b> gives its brewer 2 praise. A <b>skull</b> (jinxed) hurts guests. <b>Plain</b> brews, like Pinch of Salt, give no praise.", hl: ["hand"] },
        { cap: "<b>Praise:</b> when you drink a rival's brew, its brewer gets renown. Each rival at most once per turn.", hl: ["seat1"], do: s => eat(s, "dew", 1) },
        { cap: "<b>Silver</b> pays for brews, this turn only. <b>Buys</b> say how many brews you may buy.", hl: ["purse"] },
        { cap: "The <b>Cauldron</b> is the shared deck. To <b>draw</b> is to take its top brew into your hand.", hl: ["cauldron"] },
        { cap: "The <b>Dregs</b> are the discard pile. When the Cauldron is empty, they're stirred back in.", hl: ["dregs"] },
        { cap: "<b>Brewing:</b> brews bought this round wait here, then join the Dregs.", hl: ["brewing"] },
        { cap: "The <b>Herb Rack</b> sells brews. <b>Herbs left</b> refill it; the oldest herb <b>wilts</b> (is removed) at each round's end.", hl: ["rack"] },
        { cap: "<b>Asks</b> are the Coven Mother's goals: meet one in a turn for renown.", hl: ["asks"] },
        { cap: "<b>Pocket:</b> a brew you keep for next turn. <b>By crow:</b> a brew you send to the witch on your left. <b>Banish:</b> remove a brew from the game for good.", hl: ["hand"], mark: { crumpet: "BY CROW" } }
      ] },
    { t: "The supper",
      text: ["Have the most <b>renown</b> when the herbs run out.", "The coven shares one deck: the <b>Cauldron</b>. Every brew has its brewer's colour on the band at the top.", "2 to 5 witches. With 2, a Hedge Witch joins without a seat: she adds plain brews and buys a herb each round."],
      setup(s) { rack(s, ["ember", "dew", "cloud", "mandrake", "scour"]); s.reqs = ["three", "fire", "browse"] },
      steps: [
        { cap: "Four witches, each with a colour. The number next to each name is their <b>renown</b>: the score.", hl: ["seats"] },
        { cap: "The <b>Cauldron</b> is the one deck everyone draws from. It starts with 5 plain brews per witch, all mixed together.", hl: ["cauldron"] },
        { cap: "The <b>Herb Rack</b> sells brews with silver. When one is bought, a new herb fills the gap, until the herbs run out.", hl: ["rack"] },
        { cap: "Drunk brews go to the <b>Dregs</b>. When the Cauldron is empty, the Dregs are stirred back in.", hl: ["dregs"] },
        { cap: "The <b>Coven Mother's asks</b>: small goals worth renown. Meet one in your turn to claim it.", hl: ["asks"] },
        { cap: "Hover or tap any brew on this screen to read it.", hl: [] }
      ] },
    { t: "Drinking",
      text: ["Draw up to 5 brews at the start of your turn.", "Drink them one at a time. <b>Your</b> colour: its Brewer line. <b>A rival's</b> colour: its Guest line, and its brewer gets <b>praise</b> (+1 renown).", "A <b>heart</b> brew gives its brewer 2 praise. <b>Plain</b> brews earn no praise.", "You praise each rival at most <b>once a turn</b>."],
      setup(s) { rack(s, ["phoenix", "dew", "cloud", "stream", "scour"]); hand(s, [["ember", 0], ["dew", 1], ["hearthcakes", 2], ["mothwing", 1], ["salt", 3]]) },
      steps: [
        { cap: "Your hand: 5 brews from the Cauldron. The band on each is its brewer's colour. Only one is yours.", hl: ["hand"] },
        { cap: `${B("ember")} is yours: you get its Brewer line, <b>+3 silver</b>.`, hl: ["hand"], do: s => eat(s, "ember", 0) },
        { cap: `${B("dew")} is ${W(1)}'s: you get its Guest line (draw 1), and ${W(1)} gets <b>praise: +1 renown</b>.`, hl: ["seat1"], do: s => eat(s, "dew", 1) },
        { cap: `${B("hearthcakes")} has a heart: ${W(2)} gets <b>2 praise</b>.`, hl: ["seat2"], do: s => eat(s, "hearthcakes", 2) },
        { cap: `Another of ${W(1)}'s brews: it still works for you, but you praise each rival only <b>once a turn</b>.`, hl: ["seat1"], do: s => eat(s, "mothwing", 1) },
        { cap: `${B("salt")} is plain: it gives silver, but nobody gets praise for it.`, hl: ["seat3"], do: s => eat(s, "salt", 3) }
      ] },
    { t: "Buying",
      text: ["Silver comes from the brews you drink. It doesn't carry over: spend it this turn.", "<b>Buy</b> from the Herb Rack (most turns you have 1 buy). Pinch of Salt and Nettle Tea are always for sale.", "A new brew goes to <b>Brewing</b> in your colour. At the end of the round it joins the Dregs, then the Cauldron.", "Anyone can draw it later: when a rival drinks it, <b>you</b> get the praise."],
      setup(s) { rack(s, ["ember", "wassail", "cloud", "stream", "scour"]); hand(s, [["ember", 0], ["salt", 0], ["granny", 2], ["cloud", 3], ["nettle", 1]]) },
      steps: [
        { cap: "Drink first, to collect silver.", hl: ["hand"], do: s => { eat(s, "ember", 0); eat(s, "salt", 0) } },
        { cap: "4 silver and 1 buy. The price is in the yellow coin on each herb.", hl: ["rack", "purse"] },
        { cap: `You buy ${B("ember")} for 4. It goes to <b>Brewing</b>, in your colour.`, hl: ["brewing"], do: s => { const c = s.pantry.find(c => c.k === "ember"); COV.apply(s, 0, { k: "buy", from: "pantry", id: c.id }) } },
        { cap: "A new herb comes out of the pile to fill the gap on the rack.", hl: ["rack"] },
        { cap: "End of the round: Brewing pours into the <b>Dregs</b>, and the oldest herb on the rack wilts.", hl: ["dregs", "rack"], do: s => { s.side.push(...s.oven); s.oven = []; s.pantry.shift(); if (s.pile.length) s.pantry.push(s.pile.pop()) } }
      ] },
    { t: "Hold one back",
      text: ["When you're done drinking, you may <b>hold back one brew</b>:", "keep it in your <b>Pocket</b> for your next turn, or <b>send it by crow</b> to the witch on your left (it joins their next hand).", "Everything else in your hand is <b>drunk now</b>, good or bad.", "A <b>skull</b> brew hurts guests: lose 2 renown."],
      setup(s) { rack(s, ["ember", "dew", "cloud", "stream", "scour"]); s.reqs = ["browse", "three", "water"]; s.ps[0].fl = 4; hand(s, [["salt", 0], ["crumpet", 1], ["pasty", 0], ["plenty", 2], ["cloud", 0]]) },
      steps: [
        { cap: `A tricky hand: ${W(1)}'s ${B("crumpet")} has a skull. As a guest you'd lose 2 renown.`, hl: ["hand"] },
        { cap: "Drink what you want first.", hl: ["hand"], do: s => { eat(s, "salt", 0); eat(s, "cloud", 0) } },
        { cap: `Done drinking. You hold back the Crumpet and <b>send it by crow</b> to ${W(1)}, on your left. (You could have kept one in your Pocket instead.)`, hl: ["hand"], mark: { crumpet: "BY CROW" } },
        { cap: `The rest is drunk: the ${B("pasty")} (+1 silver) and ${W(2)}'s ${B("plenty")} (+2 renown for you, 2 praise for ${W(2)}). The Crumpet waits in ${W(1)}'s next hand (their own brew: harmless to them), and you met the ask <b>Just looking</b>: +4.`, hl: ["seat1", "seat2", "asks"], do: s => { const c = find(s, "crumpet", 1); COV.apply(s, 0, { k: "done", keep: [], pass: c.id }) } }
      ] },
    { t: "Asks",
      text: ["The Coven Mother always has <b>3 asks</b> out, worth 4 to 6 renown.", "Meet one during your turn and claim it as you end your turn. <b>One per turn</b>; a new ask takes its place.", "They change what you want to drink and buy: an Earth, a Fire and an Air brew in one turn, two Water brews, spend 8 silver…"],
      setup(s) { rack(s, ["ember", "dew", "cloud", "stream", "scour"]); s.reqs = ["three", "water", "browse"]; s.ps[0].fl = 3; hand(s, [["mandrake", 0], ["ember", 1], ["cloud", 2], ["salt", 0], ["nettle", 3]]) },
      steps: [
        { cap: "Three asks are out. <b>Three elements</b>: drink an Earth, a Fire and an Air brew in one turn.", hl: ["asks"] },
        { cap: `Earth: ${B("mandrake")}. Fire: ${W(1)}'s ${B("ember")}.`, hl: ["hand"], do: s => { eat(s, "mandrake", 0); eat(s, "ember", 1) } },
        { cap: `Air: ${W(2)}'s ${B("cloud")}. The ask is met!`, hl: ["asks"], do: s => eat(s, "cloud", 2) },
        { cap: "You end your turn and claim it: <b>+6 renown</b>. A new ask comes out.", hl: ["seat0", "asks"], do: s => COV.apply(s, 0, { k: "done", keep: [], pass: null, req: "three" }) }
      ] },
    { t: "The end",
      text: ["When the herbs run out, finish the round, so everyone has the same number of turns.", "Each <b>full circle</b> you own (an Earth, a Water, a Fire and an Air brew in your colour, anywhere) is worth <b>4 renown</b>.", "Later seats start with a little renown, because the first witch picks first.", "Most renown wins. A tie goes to the witch with fewer brews in play."],
      setup(s) { rack(s, ["ember", "dew", "cloud", "stream", "scour"]); s.ps.forEach((P, i) => { P.fl = [27, 29, 25, 28][i] }); hand(s, [["mandrake", 0], ["dew", 0], ["ember", 0], ["cloud", 0], ["salt", 0]]); s.pile = s.pile.slice(0, 1) },
      steps: [
        { cap: "One herb left in the pile. Once it's out, this is the last round.", hl: ["rack"] },
        { cap: "These brews are all yours: Earth, Water, Fire and Air. That's a <b>full circle</b>.", hl: ["hand"] },
        { cap: `A full circle is worth <b>4 renown</b>: 27 becomes 31, ahead of ${W(1)}'s 29. <b>You lead the coven!</b>`, hl: ["seat0"], do: s => { s.ps[0].fl += 4 } }
      ] },
    { t: "Brew tricks",
      text: ["Six switches in the lobby add new kinds of brew. They're all on unless the host turns some off.",
        "<b>Ladle:</b> put a brew from your hand face up on top of the Cauldron. The next witch draws it.",
        "<b>Wards:</b> keep one in your Pocket. On a rival's turn it works by itself when its moment comes, then goes to the Dregs.",
        "<b>Simmer:</b> a brew with <b>Later</b> stays in front of you when you end your turn, and pays at the start of your next one.",
        "<b>Bubbling:</b> its <b>Bubbles</b> line happens as soon as anyone draws it, before it's drunk.",
        "<b>Hexes:</b> some brews send a <b>Hex</b> by crow to a rival. Drinking it does nothing. Each Hex still in your hand, Pocket or crow pile at the end costs 1 renown. Banishing gets rid of it.",
        "<b>Toasts:</b> brews that give every witch something, with a bit more for you."],
      setup(s) {
        s.tricks = true; rack(s, ["saltring", "moontea", "smoke", "bottle", "boil"]); s.reqs = ["three", "water", "browse"];
        s.ps.forEach((P, i) => { P.fl = [8, 12, 6, 9][i] }); s.ps[1].fridge.push(mk(s, "saltring", 1));
        hand(s, [["ladle", 0], ["hexbag", 0], ["slowpot", 0], ["fizz", 1], ["wround", 2]]);
      },
      steps: [
        { cap: "The host switches brew tricks on in the lobby. Here every trick is on. Hover a brew to read its extra line.", hl: ["hand"] },
        { cap: `<b>Ladle:</b> ${B("ladle")} gives +2 silver, and you ladle ${W(1)}'s ${B("fizz")} face up onto the Cauldron. ${W(1)} is next, so they'll draw it.`, hl: ["cauldron"], do: s => { eat(s, "ladle", 0); const c = find(s, "fizz", 1); COV.apply(s, 0, { k: "pick", ids: [c.id] }) } },
        { cap: `<b>Hexes:</b> ${B("hexbag")} hexes every rival with more renown than you. ${W(1)}'s <b>Ward</b>, a Salt Ring in their Pocket, banishes theirs. ${W(3)}'s Hex flies by crow into their next hand.`, hl: ["seat1", "seat3"], do: s => eat(s, "hexbag", 0) },
        { cap: `<b>Toasts:</b> ${W(2)}'s ${B("wround")}: every witch gets +1 renown, and ${W(2)} gets praise.`, hl: ["seats"], do: s => eat(s, "wround", 2) },
        { cap: `<b>Simmer:</b> ${B("slowpot")} does nothing now. When you end your turn it stays in front of you…`, hl: ["hand"], do: s => eat(s, "slowpot", 0) },
        { cap: `…and pays <b>Later</b>: +4 silver at the start of your next turn. You end your turn; it simmers.`, hl: ["hand"], do: s => COV.apply(s, 0, { k: "done", keep: [], pass: null }) },
        { cap: `<b>Bubbling:</b> ${W(1)} draws the ladled ${B("fizz")}. It bubbles at once: every witch gets +1 silver on their next turn.`, hl: ["seat1", "cauldron"] }
      ] },
    { t: "Familiars",
      text: ["An option in the lobby: each witch gets a <b>familiar</b>, a small power that's always on.", ...Object.values(COV.CHEFS).map(f => `<b>${esc(f.n)}:</b> ${esc(f.d)}`)],
      setup(s) { rack(s, ["ember", "dew", "cloud", "stream", "scour"]); hand(s, [["salt", 1], ["dew", 0], ["ember", 2], ["cloud", 0], ["salt", 3]]) },
      steps: [
        { cap: "Familiars are off unless the host turns them on. Each witch gets a different one, at random.", hl: ["seats"] },
        { cap: `The <b>Black Cat</b> could banish ${W(1)}'s ${B("salt")} from this hand and draw a new brew instead.`, hl: ["hand"] },
        { cap: "The <b>Crow</b> earns 2 renown each time you send a brew by crow. Hover any brew to read it.", hl: [] }
      ] }
  ];

  /* ---------- the TV ---------- */
  let ch = 0, step = 0, playing = true, timer = 0, cur = null, el = null, pinned = false, lastS = null;
  const STEP_MS = 4800;
  function build() {
    el = document.createElement("div"); el.className = "tvwrap"; el.hidden = true; el.setAttribute("role", "dialog"); el.setAttribute("aria-modal", "true"); el.setAttribute("aria-label", "Coven Supper TV guide");
    el.innerHTML = `<div class="tvset">
      <div class="tvtop"><span class="tvbrand">COVEN SUPPER · TV GUIDE</span><span class="tvviews"></span><button class="tvx" type="button" data-tv="close" aria-label="Close">×</button></div>
      <div class="tvbody">
        <div class="tvscreen" id="cvTvScreen">
          <div class="tvboard cvtv" id="cvTvBoard"></div>
          <div class="tvosd" id="cvTvOsd"></div>
          <div class="tvsub" id="cvTvSub" aria-live="polite"></div>
          <div class="nmtip nmi pin tvtip" id="cvTvTip" hidden></div>
          <canvas class="tvstatic" id="cvTvStatic" width="160" height="90"></canvas>
          <div class="tvglass"></div>
        </div>
        <div class="tvside">
          <div class="tvknob" title="Channel"><button type="button" data-tv="up" aria-label="Next channel">▲</button><span id="cvTvCh">01</span><button type="button" data-tv="down" aria-label="Previous channel">▼</button></div>
          <div class="tvctl"><button type="button" data-tv="restart" title="Play from the start" aria-label="Play this channel from the start">⟲</button><button type="button" data-tv="play" id="cvTvPlay" title="Play or pause" aria-label="Pause">❚❚</button></div>
          <div class="tvspk" aria-hidden="true"></div>
        </div>
      </div>
      <div class="tvguide"><div class="tvchans" id="cvTvChans" role="tablist" aria-label="Channels"></div><h3 id="cvTvTitle"></h3><div class="tvsteps" id="cvTvSteps"></div><ul id="cvTvText"></ul></div>
    </div>`;
    document.body.append(el);
    $("cvTvChans").innerHTML = CHANNELS.map((c, i) => `<button type="button" role="tab" data-ch="${i}">${String(i + 1).padStart(2, "0")} ${esc(c.t)}</button>`).join("");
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
      if (e.key === "Escape") { if (!$("cvTvTip").hidden) tipHide(); else close() }
      else if (e.key === "ArrowRight") { step = Math.min(cur.steps.length - 1, step + 1); play(false); show() }
      else if (e.key === "ArrowLeft") { step = Math.max(0, step - 1); play(false); show() }
      else if (e.key === "ArrowUp" || e.key === "PageUp") { e.preventDefault(); tune(ch + 1) }
      else if (e.key === "ArrowDown" || e.key === "PageDown") { e.preventDefault(); tune(ch - 1) }
    });
    const scr = $("cvTvScreen");
    scr.addEventListener("pointermove", e => { if (pinned) return; const c = e.target.closest("[data-k]"); c ? tip(c, e, false) : tipHide() });
    scr.addEventListener("pointerleave", () => { if (!pinned) tipHide() });
    scr.addEventListener("click", e => { if (e.target.closest(".tvtip")) return; const c = e.target.closest("[data-k]"); if (c) { play(false); tip(c, e, true) } else tipHide() });
  }
  function open(at) { if (!el) build(); el.hidden = false; document.body.classList.add("tvopen"); tune(at == null ? ch : at, true); el.querySelector("[data-tv=close]").focus() }
  function close() { if (!el) return; el.hidden = true; document.body.classList.remove("tvopen"); clearTimeout(timer); tipHide() }
  function play(on) { playing = on; $("cvTvPlay").textContent = on ? "❚❚" : "▶"; $("cvTvPlay").setAttribute("aria-label", on ? "Pause" : "Play"); clearTimeout(timer); if (on) timer = setTimeout(next, STEP_MS) }
  function next() { if (!cur) return; step = step + 1 >= cur.steps.length ? 0 : step + 1; show(); if (playing) timer = setTimeout(next, STEP_MS) }
  function tune(i, first) {
    ch = (i + CHANNELS.length) % CHANNELS.length; cur = CHANNELS[ch]; step = 0; tipHide();
    const scr = $("cvTvScreen"); scr.classList.remove("tuning"); void scr.offsetWidth; scr.classList.add("tuning");
    noise(first ? 260 : 520);
    $("cvTvCh").textContent = String(ch + 1).padStart(2, "0");
    $("cvTvOsd").textContent = `CH ${String(ch + 1).padStart(2, "0")} · ${cur.t.toUpperCase()}`;
    $("cvTvOsd").classList.remove("fade"); void $("cvTvOsd").offsetWidth; $("cvTvOsd").classList.add("fade");
    el.querySelectorAll("[data-ch]").forEach(b => b.setAttribute("aria-selected", +b.dataset.ch === ch));
    $("cvTvTitle").textContent = `Channel ${ch + 1}: ${cur.t}`;
    $("cvTvText").innerHTML = cur.text.map(t => `<li>${t}</li>`).join("");
    show(); play(true);
  }
  function noise(ms) {
    const cv = $("cvTvStatic"), x = cv.getContext("2d"), t0 = performance.now();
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
  /* the scene at this step: a fresh supper, the channel's setup, then every step's move up to here */
  function stateAt(c, n) {
    const s = game();
    if (c.setup) c.setup(s);
    for (let k = 0; k <= n; k++) if (c.steps[k].do) c.steps[k].do(s);
    return s;
  }
  function show() {
    const c = cur, s = stateAt(c, step), st = c.steps[step];
    lastS = s;
    draw(s, new Set(st.hl || []), st.mark || {});
    $("cvTvSub").innerHTML = st.cap;
    $("cvTvSub").classList.remove("in"); void $("cvTvSub").offsetWidth; $("cvTvSub").classList.add("in");
    $("cvTvSteps").innerHTML = c.steps.map((_, k) => `<button type="button" data-step="${k}" aria-label="Step ${k + 1}" aria-current="${k === step}"></button>`).join("") + `<span>${step + 1} / ${c.steps.length} · click a dot to jump, or use ← →</span>`;
  }

  /* ---------- the table, top-down ---------- */
  const col = o => o == null ? "#e8dcc0" : o === -2 ? "#6f6a7a" : o === -1 ? "#c9bfa9" : WITCH[o] ? WITCH[o][1] : "#888";
  function card(c, x = {}) {
    const d = D[c.k]; if (!d) return "";
    return `<span class="ctc${x.dim ? " dim" : ""}" style="--band:${col(c.o)};--el:${ELC[d.co] || "#c9bfa9"}" data-k="${c.k}" data-o="${c.o == null ? "" : c.o}" tabindex="0">
      <span class="nm">${esc(d.n)}</span><span class="ic">${FA(icon(d))}${d.gen ? `<i class="fa-solid fa-heart gen" aria-hidden="true"></i>` : ""}${d.jinx ? `<i class="fa-solid fa-skull" aria-hidden="true"></i>` : ""}</span>
      ${x.cost ? `<span class="cost">${d.cost}</span>` : ""}${x.stamp ? `<span class="stamp">${x.stamp}</span>` : ""}${x.dim ? `<span class="ok">${FA("check")}</span>` : ""}</span>`;
  }
  function draw(s, hl, mark) {
    const on = z => hl.has(z) ? " on" : "", me = 0, P = s.ps[me];
    const seats = s.seats.map((x, i) => {
      const p = s.ps[i], crow = p.passIn.length;
      return `<span class="cts${s.turn === i && !s.over ? " now" : ""}${on("seat" + i)}" style="--sc:${x.color}"><i class="sw"></i>${esc(x.name)}<b>${p.fl}</b>${crow ? `<em>${FA("feather-pointed")}${crow}</em>` : ""}</span>`;
    }).join("");
    const last = [...s.log].reverse().find(l => l[0] === "eat"), liq = last && D[last[2]] && ELC[D[last[2]].co] || "#8fdc6a";
    const top = s.side[s.side.length - 1];
    const asks = s.reqs.map(k => { const r = COV.req(k); return r ? `<span class="cta">${FA("scroll")}<span><b>${esc(r.n)}</b><small>${esc(r.d)}</small></span><b class="v">+${r.v}</b></span>` : "" }).join("");
    const mine = P.played.map(c => card(c, { dim: 1 })).join("") + P.hand.map(c => card(c, { stamp: mark[c.k] })).join("");
    const pocket = P.fridge.map(c => card(c, { stamp: "POCKET" })).join("") + (P.simmer || []).map(x => card(x.c, { stamp: "LATER" })).join("");
    const ttop = s.table[s.table.length - 1], ladled = s.ladled && ttop && ttop.id === s.ladled ? ttop : null;
    $("cvTvBoard").innerHTML = `
      <div class="ctz seats${on("seats")}">${seats}</div>
      <div class="ctz dregs${on("dregs")}"><span class="lab">Dregs · ${s.side.length}</span>${top ? card(top) : `<span class="empty"></span>`}</div>
      <div class="ctz cauldron${on("cauldron")}"><span class="pot" style="--liq:${liq}"><i></i></span><span class="lab">Cauldron · ${s.table.length}</span>${ladled ? `<span class="ladled">${card(ladled, { stamp: "LADLED" })}</span>` : ""}</div>
      <div class="ctz brewing${on("brewing")}"><span class="lab">Brewing</span><span class="bottles">${s.oven.map(c => `<i style="--b:${col(c.o)}" title="${esc(D[c.k].n)}"></i>`).join("") || "<small>empty</small>"}</span></div>
      <div class="ctz asks${on("asks")}"><span class="lab">The Coven Mother asks</span>${asks}</div>
      <div class="ctz rack${on("rack")}"><span class="lab">Herb Rack · ${s.pile.length} herbs left${s.tricks ? ` · ${s.hexes} Hexes` : ""}</span><div class="crow">${s.pantry.map(c => card(c, { cost: 1 })).join("")}</div></div>
      <div class="ctz hand${on("hand")}"><span class="lab">${s.turn === me && !s.over ? "Your hand" : "Your turn is over"}<span class="purse${on("purse")}">${FA("coins")} ${P.coins} · ${FA("basket-shopping")} ${P.buys}</span></span><div class="crow">${mine || `<small>${s.turn !== me ? `${esc(s.seats[s.turn].name)} is drinking now.` : "empty"}</small>`}${pocket ? `<span class="pk">${pocket}</span>` : ""}</div></div>`;
  }

  /* ---------- hovering and tapping a brew ---------- */
  function tip(elc, e, pin) {
    const d = D[elc.dataset.k]; if (!d) return;
    const o = elc.dataset.o === "" ? null : +elc.dataset.o;
    const who = o == null ? `For sale: ${d.cost} silver` : o === -2 ? "Nobody's" : o === 0 ? "Yours" : `${WITCH[o] ? WITCH[o][0] : "?"}'s`;
    const html = `<b>${esc(d.n)}</b><small>${elName(d)} · ${who}${d.gen ? " · heart: 2 praise" : ""}${d.jinx ? " · skull" : ""}${d.plain ? " · plain: no praise" : ""}</small><span>Brewer: ${esc(d.ct)}</span><span>Guest: ${esc(d.gt)}</span>${d.wt ? `<span>Ward: ${esc(d.wt)}</span>` : ""}${d.bt ? `<span>Bubbles: ${esc(d.bt)}</span>` : ""}${d.hexcard ? "<span>−1 renown if you still hold it at the end</span>" : ""}`;
    const t = $("cvTvTip"), scr = $("cvTvScreen").getBoundingClientRect();
    t.innerHTML = (pin ? `<button class="x" type="button" data-close aria-label="Close">×</button>` : "") + html; t.hidden = false; pinned = !!pin;
    const x = e ? e.clientX - scr.left : scr.width / 2, y = e ? e.clientY - scr.top : scr.height / 3, w = t.offsetWidth, h = t.offsetHeight;
    t.style.left = Math.max(4, Math.min(scr.width - w - 4, x + 12)) + "px";
    t.style.top = Math.max(4, y + 14 + h > scr.height ? y - h - 10 : y + 14) + "px";
  }
  function tipHide() { const t = $("cvTvTip"); if (t) t.hidden = true; pinned = false }

  /* buttons with data-cvtv open the guide (data-cvtv="3" opens channel 3) */
  document.addEventListener("click", e => { const b = e.target.closest("[data-cvtv]"); if (b) open(b.dataset.cvtv ? +b.dataset.cvtv - 1 : null) });
  window.CovTV = { open, close, CHANNELS };
})();
