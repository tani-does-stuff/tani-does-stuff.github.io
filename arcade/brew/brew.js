/* Brew Stall's brewing: Auto-brew (draft a deck, or fill the gaps of yours) and Help me pick a commander.
   No AI: every card gets a score from EDHREC (synergy, how many decks play it), your theme words, your own
   cards and its popularity, then a greedy fill meets the role targets (lands, ramp, draw, removal, wipes).
   It only ever proposes: the page shows the result with a reason per card and you choose what to keep. */
(function () {
  "use strict";
  const B = window.BS;
  const fits = (c, ci) => c.ci.every(x => ci.includes(x));
  const idq = ci => (ci.length ? ci.join("").toLowerCase() : "c");
  const ROLE_Q = {
    ramp: '(o:"add {" or o:"search your library for a basic land" or o:"search your library for up to two basic land") -t:land',
    draw: '(o:"draw a card" or o:"draw two cards" or o:"draw three cards" or o:"draws a card") -t:land',
    removal: '(o:"destroy target" or o:"exile target" or o:"counter target spell") -t:land',
    wipe: '(o:"destroy all" or o:"exile all" or o:"each creature gets -")'
  };
  const THEME_Q = {
    landfall: '(o:landfall or o:"land enters")', tokens: "o:token", "plus-1-plus-1-counters": 'o:"+1/+1 counter"', aristocrats: "(o:sacrifice or o:dies)",
    spellslinger: 'o:"instant or sorcery"', reanimator: '(o:"from your graveyard" o:battlefield)', voltron: "(t:equipment or t:aura)",
    artifacts: "(t:artifact or o:artifact)", enchantress: "(t:enchantment or o:enchantment)", lifegain: '(o:"gain" o:"life")', mill: "o:mill",
    blink: '(o:exile o:return o:battlefield)', graveyard: "o:graveyard", dragons: "t:dragon", elves: "t:elf", zombies: "t:zombie", goblins: "t:goblin",
    vampires: "t:vampire", dinosaurs: "t:dinosaur", cats: "t:cat", pirates: "(t:pirate or o:treasure)"
  };
  const ROLE_NAME = { ramp: "Ramp", draw: "Draw", removal: "Removal", wipe: "Wipes", land: "Lands", theme: "Theme & synergy" };
  const BASIC = { W: "Plains", U: "Island", B: "Swamp", R: "Mountain", G: "Forest" };
  const pct = x => Math.round(x * 100) + "%";

  /* a search query for your theme: the matching themes plus up to three plain words */
  function themeQuery(th) {
    const parts = th.themes.map(t => THEME_Q[t.slug]).filter(Boolean).concat(th.words.slice(0, 3).map(w => 'o:"' + w.replace(/"/g, "") + '"'));
    return parts.length ? "(" + parts.join(" or ") + ")" : "";
  }
  /* what your own cards have in common: their themes and creature types, to link other cards to them */
  function seedTheme(seeds) {
    const themes = B.THEMES.filter(([, , re]) => seeds.filter(c => re.test(c.text) || re.test(c.type)).length >= Math.max(2, seeds.length / 3)).map(([slug, name, re]) => ({ slug, name, re }));
    const sub = {}; for (const c of seeds) for (const w of (c.type.split("—")[1] || "").toLowerCase().split(/\s+/).filter(w => w.length > 2)) sub[w] = (sub[w] || 0) + 1;
    return { themes, words: Object.keys(sub).filter(w => sub[w] >= 2) };
  }
  /* EDHREC page(s) for a commander: the themed one if your words match one of its themes, the budget one under a budget */
  async function pages(cmdrs, th, budget) {
    const k = B.key(cmdrs), plain = await B.edhrec(k);
    let used = null, themed = null;
    if (plain && (th.themes.length || th.words.length)) {
      const want = th.themes.map(t => t.slug), ws = th.words;
      const hit = plain.themes.find(t => want.includes(t.slug)) || plain.themes.find(t => th.themes.some(x => t.name.toLowerCase().includes(x.name.toLowerCase().replace(/s$/, "")))) || plain.themes.find(t => ws.some(w => t.name.toLowerCase().includes(w)));
      if (hit) { themed = await B.edhrec(k, hit.slug); if (themed) used = hit }
    }
    const budgetPage = budget && !themed ? await B.edhrec(k, "budget") : null;
    return { plain, themed, budgetPage, used };
  }

  /* ---------- Auto-brew ----------
     o: { cmdrs:[card], locked:[card] (stay in, e.g. your deck or your seeds), seeds:[card], words, budget (€ per card, 0 = none), jitter } */
  async function autobrew(o, progress) {
    const say = progress || (() => {});
    const cmdrs = o.cmdrs, ci = [...new Set(cmdrs.flatMap(c => c.ci))], th = B.themeOf(o.words || ""), notes = [], out = [];
    const cmdrNames = new Set(cmdrs.map(c => c.name));
    say("Reading what " + cmdrs.map(c => c.name.split(",")[0]).join(" & ") + " decks play on EDHREC…");
    const pg = await pages(cmdrs, th, o.budget);
    if (!pg.plain) notes.push("EDHREC didn't answer (or has no page for this commander), so this brew uses Scryfall only: your theme, the roles and popularity.");
    if (pg.used) notes.push("Used EDHREC's " + pg.used.name + " page for this commander.");
    /* the pool: EDHREC cards (themed page counts extra) + Scryfall searches per role and theme, in the commander's colours */
    const info = new Map();
    const addPage = (page, bonus) => { for (const c of B.pool(page)) { const p = info.get(c.name); if (!p || p.syn < c.syn + bonus) info.set(c.name, { syn: c.syn + bonus, inc: c.inc }) } };
    addPage(pg.plain, 0); addPage(pg.budgetPage, 0.05); addPage(pg.themed, 0.15);
    say("Searching Scryfall for ramp, draw, removal, wipes" + (th.themes.length || th.words.length ? " and your theme" : "") + "…");
    const base = "id<=" + idq(ci) + " -t:basic" + (o.budget ? " eur<=" + o.budget : "");
    const qs = Object.values(ROLE_Q).map(q => base + " " + q), tq = themeQuery(th);
    if (tq) qs.push(base + " " + tq, base + " " + tq + " t:creature");
    const found = [];
    for (const q of qs) { try { found.push(...await B.search(q)) } catch (_) {} }
    say("Looking up " + info.size + " cards…");
    const fromEd = (await B.cards([...info.keys()])).filter(Boolean);
    const all = new Map(); for (const c of [...fromEd, ...found]) if (!all.has(c.name)) all.set(c.name, c);
    /* your cards: in, unless they break a rule */
    const locked = [];
    for (const c of o.locked || []) {
      if (cmdrNames.has(c.name)) continue;
      if (!fits(c, ci)) out.push({ name: c.name, why: "outside " + cmdrs.map(x => x.name.split(",")[0]).join(" & ") + "'s colours" });
      else if (c.legal !== "legal") out.push({ name: c.name, why: c.legal === "banned" ? "banned in Commander" : "not legal in Commander" });
      else locked.push(c);
    }
    const sth = seedTheme(o.seeds || []), seedNames = new Set((o.seeds || []).map(c => c.name));
    const score = c => {
      const e = info.get(c.name) || { syn: 0, inc: 0 }, ts = B.themeScore(c, th), ss = (o.seeds || []).length ? B.themeScore(c, sth) : 0;
      let s = 3 * e.syn + 1.5 * e.inc + 2 * Math.min(1, ts) + Math.min(1, ss) + 0.5 * (1 - Math.min(1, c.rank / 15000)) - 0.1 * Math.log2(1 + (c.eur || c.usd));
      if (o.jitter) s += (Math.random() - 0.5) * 0.45;
      return { s, e, ts };
    };
    const why = (c, sc, role) => {
      const bits = [];
      if (role && role !== "theme") bits.push(ROLE_NAME[role].toLowerCase());
      if (sc.ts > 0 && (th.themes.length || th.words.length)) bits.push("fits your theme");
      if (sc.e.syn > 0.05 || sc.e.inc > 0.05) bits.push("synergy " + pct(sc.e.syn) + " · in " + pct(sc.e.inc) + " of decks");
      else if (!bits.length) bits.push("popular in Commander");
      return bits.join(" · ");
    };
    const ok = c => !cmdrNames.has(c.name) && fits(c, ci) && c.legal === "legal" && !c.basic && (!o.budget || (c.eur || c.usd) <= o.budget);
    const deck = new Map(locked.map(c => [c.name, c])), picks = [];
    const scored = [...all.values()].filter(ok).map(c => ({ c, sc: score(c) })).sort((a, b) => b.sc.s - a.sc.s);
    const isLand = c => B.roles(c)[0] === "land";
    const has = (role) => [...deck.values()].filter(c => B.roles(c).includes(role)).length;
    const take = (x, role) => { deck.set(x.c.name, x.c); picks.push({ c: x.c, why: why(x.c, x.sc, role), group: ROLE_NAME[role] || ROLE_NAME.theme, s: x.sc.s }) };
    const slots = 100 - cmdrs.length, fixed = o.fixedLands || 0;
    if (deck.size + fixed >= slots) notes.push("Your cards already fill " + (deck.size + fixed) + " of " + slots + " slots, so there's nothing to add.");
    /* 1. roles first, the emptiest first */
    say("Filling the roles…");
    const order = ["ramp", "draw", "removal", "wipe"].sort((a, b) => has(a) / B.TARGET[a] - has(b) / B.TARGET[b]);
    let landT = 36;
    const nonlandRoom = () => slots - Math.max(landT, fixed + [...deck.values()].filter(isLand).length) - [...deck.values()].filter(c => !isLand(c)).length;
    for (const role of order) {
      const want = Math.round(role === "wipe" ? 2 : B.TARGET[role]);
      for (const x of scored) { if (has(role) >= want || nonlandRoom() <= 0) break; if (!deck.has(x.c.name) && !isLand(x.c) && B.roles(x.c).includes(role)) take(x, role) }
    }
    /* 2. the best of the rest */
    for (const x of scored) { if (nonlandRoom() <= 0) break; if (!deck.has(x.c.name) && !isLand(x.c)) take(x, "theme") }
    /* 3. land count from the deck: cheap ramp means fewer lands, a high curve one more */
    const spells = [...deck.values()].filter(c => !isLand(c)), avg = spells.reduce((a, c) => a + c.mv, 0) / Math.max(1, spells.length);
    const cheapRamp = spells.filter(c => c.mv <= 2 && B.roles(c).includes("ramp")).length;
    landT = Math.max(33, Math.min(39, 37 - Math.floor(cheapRamp / 3) + (avg > 3.6 ? 1 : 0)));
    /* too many spells for that land count: drop the lowest scored picks */
    while (nonlandRoom() < 0) { const i = picks.map((p, i) => [p, i]).filter(([p]) => p.group !== "Lands").sort((a, b) => a[0].s - b[0].s)[0]; if (!i) break; deck.delete(i[0].c.name); picks.splice(i[1], 1) }
    while (nonlandRoom() > 0) { const x = scored.find(x => !deck.has(x.c.name) && !isLand(x.c)); if (!x) break; take(x, "theme") }
    /* 4. lands: EDHREC's lands first (fewer in one colour), then basics by colour pips */
    say("Choosing lands…");
    const landsIn = () => fixed + [...deck.values()].filter(isLand).length;
    const nonbasicMax = Math.round(landT * (ci.length <= 1 ? 0.2 : ci.length === 2 ? 0.4 : 0.55));
    for (const x of scored) { if (landsIn() >= Math.min(landT, nonbasicMax) && !(x.c.name === "Command Tower" && ci.length > 1)) continue; if (landsIn() >= landT) break; if (!deck.has(x.c.name) && isLand(x.c) && info.has(x.c.name)) take(x, "land") }
    let need = Math.max(0, landT - landsIn());
    const basics = [];
    if (need) {
      const pips = {}; for (const c of [...deck.values(), ...cmdrs]) { for (const m of (c.cost.match(/\{[^}]+\}/g) || [])) { const cs = m.replace(/[{}]/g, "").split("/").filter(x => BASIC[x]); for (const x of cs) pips[x] = (pips[x] || 0) + 1 / cs.length } }
      const cols = ci.filter(x => BASIC[x]);
      if (!cols.length) basics.push({ name: "Wastes", q: need });
      else {
        const tot = cols.reduce((a, x) => a + (pips[x] || 0.5), 0), share = cols.map(x => ({ x, f: need * (pips[x] || 0.5) / tot }));
        share.forEach(s => s.q = Math.floor(s.f)); let left = need - share.reduce((a, s) => a + s.q, 0);
        share.sort((a, b) => (b.f - b.q) - (a.f - a.q)).forEach(s => { if (left > 0) { s.q++; left-- } });
        for (const s of share) if (s.q) basics.push({ name: BASIC[s.x], q: s.q });
      }
      const bc = await B.cards(basics.map(b => b.name));
      basics.forEach((b, i) => { if (bc[i]) picks.push({ c: bc[i], q: b.q, why: b.q + " × basic, by your colour pips", group: "Lands", s: -1 }) });
    }
    const total = cmdrs.length + deck.size + fixed + basics.reduce((a, b) => a + b.q, 0);
    if (total < 100 && deck.size + fixed < slots) notes.push("Only found enough cards for " + total + "; add a few by hand or loosen the budget.");
    return { cmdrs, picks, out, notes, landT, theme: pg.used, total };
  }

  /* ---------- Help me pick a commander ----------
     o: { seeds:[card], words } → up to 8 commanders with a fit score (0–100) and reasons */
  async function pick(o, progress) {
    const say = progress || (() => {});
    const seeds = o.seeds || [], th = B.themeOf(o.words || ""), n = seeds.length;
    const u = [...new Set(seeds.flatMap(c => c.ci))];
    const id = u.length ? " id>=" + idq(u) : "", tq = themeQuery(th);
    say("Finding commanders in your cards' colours…");
    const lists = [];
    if (tq) { try { lists.push(await B.search("is:commander" + id + " " + tq)) } catch (_) {} }
    try { lists.push(await B.search("is:commander" + id)) } catch (_) {}
    if (th.themes.length) {
      const names = await B.tag(th.themes[0].slug);
      if (names && names.length) lists.unshift((await B.cards(names.slice(0, 30))).filter(c => c && c.cmdr && fits({ ci: u }, c.ci)));
    }
    const cand = new Map(); for (let i = 0; i < 60; i++) for (const l of lists) if (l[i] && !cand.has(l[i].name) && l[i].legal === "legal") cand.set(l[i].name, l[i]);
    const pre = [...cand.values()].map(c => {
      const cov = n ? seeds.filter(s => fits(s, c.ci)).length / n : 1, tm = Math.min(1, B.themeScore(c, th) + (lists[0] && lists[0].includes(c) && th.themes.length ? 0.5 : 0));
      return { c, cov, tm, pop: 1 - Math.min(1, c.rank / 6000), p: 40 * cov + 15 * tm + 10 * (1 - Math.min(1, c.rank / 6000)) + (c.ci.length === u.length ? 3 : 0) };
    }).sort((a, b) => b.p - a.p).slice(0, 10);
    const res = [];
    for (const [i, x] of pre.entries()) {
      say("Checking EDHREC for " + x.c.name + " (" + (i + 1) + " of " + pre.length + ")…");
      const page = await B.edhrec(B.key([x.c])), pool = new Map(B.pool(page).map(e => [e.name, e]));
      const listed = seeds.filter(s => pool.has(s.name)), syn = listed.length ? listed.reduce((a, s) => a + pool.get(s.name).syn, 0) / listed.length : 0;
      const fit = Math.round(40 * x.cov + (n ? 30 * listed.length / n : 15) + 15 * x.tm + 10 * Math.max(0, Math.min(1, syn * 2.5)) + 5 * x.pop);
      const why = [];
      if (n) why.push(x.cov === 1 ? "fits all " + n + " of your cards' colours" : "covers " + Math.round(x.cov * n) + " of your " + n + " cards");
      if (n && page) why.push("its EDHREC page lists " + listed.length + " of your cards" + (listed.length ? " (synergy " + pct(syn) + ")" : ""));
      const tn = th.themes.filter(t => t.re.test(x.c.text) || t.re.test(x.c.type)).map(t => t.name);
      if (tn.length) why.push(tn.join(", ") + " in its text");
      if (page && page.decks) why.push(page.decks.toLocaleString("en") + " decks on EDHREC");
      res.push({ c: x.c, fit: Math.min(100, fit), why, listed: listed.map(s => s.name), themes: page ? page.themes.slice(0, 4).map(t => t.name) : [] });
    }
    return res.sort((a, b) => b.fit - a.fit).slice(0, 8);
  }

  window.Brew = { autobrew, pick, fits, ROLE_NAME, ROLE_Q, idq, pages };
})();
