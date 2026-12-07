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
  /* ---------- what your cards have in common, and how niche it is ----------
     Candidates: named tokens ("Powerstone token"), mechanics (keywords), types, and words / two-word phrases from
     the rules text that at least a quarter of your cards share. Scryfall then says how many cards in all of Magic
     have each one: shared AND rare means niche. EDHREC's page for each of your cards adds what decks with that
     card play unusually often (lift), and which commanders they use. */
  const GRAM = new Set("a an the of to and or your you target each that this it its with for from on in into onto up at as by be is are was can may then if when whenever where until under another other any one two three four five six seven x all those them their his her has have had not no do does don't instead also only than more less equal number same way time times there what who".split(" "));
  const COMMON = new Set("creature creatures card cards spell spells permanent permanents battlefield turn turns player players opponent opponents control controls controller mana cost costs damage deals deal draw draws put puts return returns get gets gain gains life library graveyard hand top bottom exile exiled discard sacrifice destroy tap taps untap tapped untapped attack attacks attacking block blocks blocking cast casts choose create creates token tokens counter counters enters enter dies end step beginning upkeep combat add pay power toughness colorless white blue black red green artifact artifacts enchantment enchantments land lands nonland noncreature first flying trample haste vigilance deathtouch lifelink reach menace each still would could next equal amount instead under owner's owner's".split(" "));
  const EVERGREEN = new Set(["flying", "trample", "haste", "vigilance", "deathtouch", "lifelink", "reach", "menace", "first strike", "double strike", "hexproof", "indestructible", "ward", "flash", "defender", "equip", "enchant", "scry", "fight", "protection", "transform", "mill", "surveil"]);
  const NOTTOK = /^(\d.*|x|a|an|the|tapped|untapped|that|those|this|of|create|copy|colorless|white|blue|black|red|green|legendary|another|additional|more|token|those|one|two|three|four|five|six|seven|eight|nine|ten|many|its|their|your)$/;
  const cap = s => s.replace(/(^|\s)\w/g, m => m.toUpperCase());
  const esc = s => s.replace(/"/g, "");
  function normText(c) {
    let t = (c.text || "").toLowerCase().replace(/\([^)]*\)/g, " ");
    const nm = c.name.toLowerCase().split(" // ")[0], fn = nm.split(",")[0];
    t = t.split(nm).join(" ~ "); if (fn.length > 3) t = t.split(fn).join(" ~ ");
    return t;
  }
  function seedTerms(c) {
    const t = normText(c), out = new Map();
    const put = (key, o) => { if (!out.has(key)) out.set(key, o) };
    for (const m of t.matchAll(/([a-z'-]+) (?:(?:artifact|creature|enchantment|land|legendary|snow) )*tokens?\b/g)) { const w = m[1]; if (!NOTTOK.test(w) && w.length > 2) put("tok:" + w, { kind: "tok", base: w, label: cap(w) + " tokens", q: 'o:"' + esc(w) + '"' }) }
    for (const k of c.kw || []) if (!EVERGREEN.has(k)) put("kw:" + k, { kind: "kw", base: k, label: cap(k), q: 'keyword:"' + esc(k) + '"' });
    if (!/Land/.test(c.type.split("—")[0])) for (const w of (c.type.split("—")[1] || "").toLowerCase().split(/[\s/]+/).filter(w => w.length > 2)) put("t:" + w, { kind: "t", base: w, label: cap(w) + "s", q: "(t:" + esc(w) + " or o:" + esc(w) + ")" });
    const ws = t.split(/[^a-z0-9+/'~-]+/).filter(Boolean);
    for (let i = 0; i < ws.length; i++) {
      const a = ws[i], b = ws[i + 1];
      if (a.length > 3 && !GRAM.has(a) && !COMMON.has(a) && a !== "~" && !/^\d/.test(a)) put("w:" + a, { kind: "w", base: a, label: "“" + a + "”", q: 'o:"' + esc(a) + '"' });
      if (b && a !== "~" && b !== "~" && !GRAM.has(a) && !GRAM.has(b) && !(COMMON.has(a) && COMMON.has(b)) && a.length > 2 && b.length > 2) put("b:" + a + " " + b, { kind: "b", base: a + " " + b, label: "“" + a + " " + b + "”", q: 'o:"' + esc(a + " " + b) + '"' });
    }
    return out;
  }
  const rx = w => new RegExp("\\b" + w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "s?\\b", "i");
  function termTest(t) {
    const r = rx(t.base);
    if (t.kind === "kw") return c => (c.kw || []).includes(t.base) || r.test(c.text);
    if (t.kind === "t") return c => r.test(c.type) || r.test(c.text);
    return c => r.test(normText(c));
  }
  async function profile(seeds, opt, say) {
    say = say || (() => {}); opt = opt || {};
    const n = seeds.length, P = { n, terms: [], co: new Map(), cmdrs: new Map(), pages: 0 };
    if (!n) return P;
    say("Looking at what your " + n + " cards have in common…");
    const df = new Map();
    for (const c of seeds) for (const [k, o] of seedTerms(c)) { const e = df.get(k) || Object.assign({ df: 0 }, o); e.df++; df.set(k, e) }
    const minDf = n <= 2 ? 1 : Math.max(2, Math.ceil(n * 0.25)), pri = { tok: 0, kw: 1, t: 2, b: 3, w: 4 };
    let cand = [...df.values()].filter(e => e.df >= minDf).sort((a, b) => b.df - a.df || pri[a.kind] - pri[b.kind]);
    /* a word already covered by a token, mechanic or type isn't counted twice */
    const bases = new Set(cand.filter(e => e.kind !== "w" && e.kind !== "b").map(e => e.base));
    cand = cand.filter(e => !(e.kind === "w" && (bases.has(e.base) || bases.has(e.base.replace(/s$/, ""))))).slice(0, 14);
    for (const e of cand) {
      say("How rare is " + e.label + "? Asking Scryfall…");
      let r; try { r = await B.searchT(e.q) } catch (_) { continue }
      if (!r.total) continue;
      const idf = Math.max(0, Math.log(25000 / Math.max(r.total, 6)) / Math.log(25000 / 6));
      const w = (e.df / n) * idf * (e.kind === "tok" || e.kind === "kw" ? 1.25 : e.kind === "b" ? 1.1 : 1);
      if (idf < 0.25 || w < 0.12) continue;
      P.terms.push(Object.assign(e, { w, total: r.total, list: r.list }));
    }
    P.terms.sort((a, b) => b.w - a.w);
    /* drop a phrase that only repeats a stronger term */
    P.terms = P.terms.filter((t, i) => !P.terms.slice(0, i).some(u => t.base.includes(u.base) || u.base.includes(t.base))).slice(0, 6);
    P.terms.forEach(t => t.test = termTest(t));
    if (opt.coplay !== false && n <= 15) {
      for (const [i, c] of seeds.entries()) {
        say("Reading EDHREC: what decks with " + c.name + " also play (" + (i + 1) + " of " + n + ")…");
        const pg = await B.cardPage(c.name); if (!pg) continue; P.pages++;
        for (const x of pg.cards) {
          const v = 0.7 * Math.min(1, Math.log2(Math.max(1, x.lift)) / 4) + 0.3 * Math.min(1, x.inc * 2), e = P.co.get(x.name) || { sum: 0, k: 0, lift: 1 };
          e.sum += v; e.k++; e.lift = Math.max(e.lift, x.lift); P.co.set(x.name, e);
        }
        for (const m of pg.cmdrs) P.cmdrs.set(m, (P.cmdrs.get(m) || 0) + 1);
      }
    }
    return P;
  }
  const nicheOf = (P, c) => { if (!P.terms.length) return { v: 0, hits: [] }; const hits = P.terms.filter(t => t.test(c)); return { v: Math.min(1, hits.reduce((a, t) => a + t.w, 0) / P.terms[0].w), hits } };
  const coOf = (P, name) => { const e = P.co.get(name); return e && P.pages ? { v: e.sum / P.pages, k: e.k, lift: e.lift } : { v: 0, k: 0, lift: 1 } };
  const describe = P => P.terms.map(t => t.label + " (" + t.df + " of " + P.n + " cards; " + t.total.toLocaleString("en") + " in all of Magic)").join(" · ");

  /* EDHREC page(s) for a commander: the themed one if your words match one of its themes, the budget one under a budget */
  async function pages(cmdrs, th, budget, P) {
    if (P && P.terms.length) th = { themes: th.themes, words: [...P.terms.map(t => t.base.replace(/s$/, "")), ...th.words] };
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
    const seedsIn = (o.seeds || []).filter(c => c && !cmdrNames.has(c.name));
    const P = await profile(seedsIn, { coplay: seedsIn.length <= 15 }, say);
    if (P.terms.length) notes.push("What your cards have in common: " + describe(P) + ". Cards with these get a big boost.");
    else if (seedsIn.length >= 3) notes.push("Your cards don't share a rare mechanic, so the brew leans on " + (P.pages ? "what decks with your cards play, " : "") + "the commander and your theme.");
    if (P.pages) notes.push("Read EDHREC's pages for " + P.pages + " of your cards: cards those decks play unusually often get a boost.");
    say("Reading what " + cmdrs.map(c => c.name.split(",")[0]).join(" & ") + " decks play on EDHREC…");
    const pg = await pages(cmdrs, th, o.budget, P);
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
    /* your niche: every card with it (all of Magic if there are few, else a search in your colours) */
    const found = [];
    for (const t of P.terms) { found.push(...t.list); if (t.total > t.list.length) qs.push(base + " " + t.q) }
    for (const q of qs) { try { found.push(...await B.search(q)) } catch (_) {} }
    const coNames = [...P.co.entries()].map(([n, e]) => [n, e.sum / Math.max(1, P.pages)]).filter(([, v]) => v >= 0.12).sort((a, b) => b[1] - a[1]).slice(0, 160).map(([n]) => n);
    say("Looking up " + (info.size + coNames.length) + " cards…");
    const fromEd = (await B.cards([...new Set([...info.keys(), ...coNames])])).filter(Boolean);
    const all = new Map(); for (const c of [...fromEd, ...found]) if (!all.has(c.name)) all.set(c.name, c);
    /* your cards: in, unless they break a rule */
    const locked = [];
    for (const c of o.locked || []) {
      if (cmdrNames.has(c.name)) continue;
      if (!fits(c, ci)) out.push({ name: c.name, why: "outside " + cmdrs.map(x => x.name.split(",")[0]).join(" & ") + "'s colours" });
      else if (c.legal !== "legal") out.push({ name: c.name, why: c.legal === "banned" ? "banned in Commander" : "not legal in Commander" });
      else locked.push(c);
    }
    const sth = seedTheme(seedsIn), seedNames = new Set((o.seeds || []).map(c => c.name));
    const score = c => {
      const e = info.get(c.name) || { syn: 0, inc: 0 }, ts = B.themeScore(c, th), ss = seedsIn.length ? B.themeScore(c, sth) : 0, ni = nicheOf(P, c), co = coOf(P, c.name);
      let s = 3 * e.syn + 1.5 * e.inc + 2 * Math.min(1, ts) + 0.5 * Math.min(1, ss) + 3.5 * ni.v + 2.5 * Math.min(1, co.v * 1.5) + 0.5 * (1 - Math.min(1, c.rank / 15000)) - 0.1 * Math.log2(1 + (c.eur || c.usd));
      if (o.jitter) s += (Math.random() - 0.5) * 0.45;
      return { s, e, ts, ni, co };
    };
    const why = (c, sc, role) => {
      const bits = [];
      if (ROLE_NAME[role] && role !== "theme") bits.push(ROLE_NAME[role].toLowerCase());
      if (sc.ni.hits.length) bits.push(sc.ni.hits.map(t => t.label).join(", "));
      if (sc.co.k >= 1 && sc.co.v >= 0.12) bits.push("played with " + sc.co.k + " of your cards" + (sc.co.lift >= 50 ? " (far more than usual)" : sc.co.lift >= 2 ? " (" + Math.round(sc.co.lift) + "× as often)" : ""));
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
    const take = (x, role) => { deck.set(x.c.name, x.c); picks.push({ c: x.c, why: why(x.c, x.sc, role), group: role === "niche" ? "Your cards' niche" : ROLE_NAME[role] || ROLE_NAME.theme, s: x.sc.s }) };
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
    /* 2. your niche: cards that share your cards' rare mechanics, or that decks with your cards play unusually often */
    if (P.terms.length || P.pages) {
      say("Adding cards from your cards' niche…");
      let k = 0;
      for (const x of scored) { if (k >= 38 || nonlandRoom() <= 0) break; if (!deck.has(x.c.name) && !isLand(x.c) && (x.sc.ni.v >= 0.5 || x.sc.co.v >= 0.35)) { take(x, "niche"); k++ } }
    }
    /* 3. the best of the rest */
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
    const P = await profile(seeds, { coplay: n <= 15 }, say);
    say("Finding commanders in your cards' colours…");
    const lists = [];
    /* commanders that EDHREC lists on your cards' own pages: the strongest hint */
    const named = [...P.cmdrs.entries()].sort((a, b) => b[1] - a[1]).slice(0, 18).map(([m]) => m);
    if (named.length) lists.push((await B.cards(named)).filter(c => c && c.cmdr && u.every(x => c.ci.includes(x))));
    const nq = P.terms.slice(0, 3).map(t => t.q);
    if (nq.length) { try { lists.push(await B.search("is:commander" + id + " (" + nq.join(" or ") + ")")) } catch (_) {} }
    if (tq) { try { lists.push(await B.search("is:commander" + id + " " + tq)) } catch (_) {} }
    try { lists.push(await B.search("is:commander" + id)) } catch (_) {}
    if (th.themes.length) {
      const names = await B.tag(th.themes[0].slug);
      if (names && names.length) lists.unshift((await B.cards(names.slice(0, 30))).filter(c => c && c.cmdr && u.every(x => c.ci.includes(x))));
    }
    const cand = new Map(); for (let i = 0; i < 60; i++) for (const l of lists) if (l[i] && !cand.has(l[i].name) && l[i].legal === "legal") cand.set(l[i].name, l[i]);
    const pre = [...cand.values()].map(c => {
      const cov = n ? seeds.filter(s => fits(s, c.ci)).length / n : 1, ni = nicheOf(P, c), pc = n ? (P.cmdrs.get(c.name) || 0) / n : 0;
      const tm = Math.min(1, Math.max(ni.v, B.themeScore(c, th) + (th.themes.length && lists.some(l => l.includes(c)) ? 0.3 : 0)));
      return { c, cov, tm, ni, pc, pop: 1 - Math.min(1, c.rank / 6000), p: 40 * cov + 25 * pc + 15 * tm + 8 * (1 - Math.min(1, c.rank / 6000)) + (c.ci.length === u.length ? 3 : 0) };
    }).sort((a, b) => b.p - a.p).slice(0, 10);
    const res = [];
    for (const [i, x] of pre.entries()) {
      say("Checking EDHREC for " + x.c.name + " (" + (i + 1) + " of " + pre.length + ")…");
      const page = await B.edhrec(B.key([x.c])), pool = new Map(B.pool(page).map(e => [e.name, e]));
      const listed = seeds.filter(s => pool.has(s.name)), syn = listed.length ? listed.reduce((a, s) => a + pool.get(s.name).syn, 0) / listed.length : 0;
      /* how much of the commander's EDHREC page shares your niche */
      const nicheShare = P.terms.length && page ? (await B.cards(B.pool(page).sort((a, b) => b.inc - a.inc).slice(0, 120).map(e => e.name))).filter(c => c && nicheOf(P, c).v >= 0.5).length / 120 : 0;
      const fit = Math.round(30 * x.cov + (n ? 20 * listed.length / n : 10) + 15 * x.pc + 15 * x.tm + 10 * Math.min(1, nicheShare * 5) + 5 * Math.max(0, Math.min(1, syn * 2.5)) + 5 * x.pop);
      const why = [];
      if (n) why.push(x.cov === 1 ? "fits all " + n + " of your cards' colours" : "covers " + Math.round(x.cov * n) + " of your " + n + " cards");
      if (x.pc) why.push(Math.round(x.pc * n) + " of your cards' EDHREC pages name it a top commander");
      if (n && page) why.push("its EDHREC page lists " + listed.length + " of your cards" + (listed.length ? " (synergy " + pct(syn) + ")" : ""));
      if (x.ni.hits.length) why.push(x.ni.hits.map(t => t.label).join(", ") + " in its text");
      const tn = th.themes.filter(t => t.re.test(x.c.text) || t.re.test(x.c.type)).map(t => t.name);
      if (tn.length) why.push(tn.join(", ") + " in its text");
      if (nicheShare >= 0.05) why.push(Math.round(nicheShare * 120) + " of its top 120 cards share your niche");
      if (page && page.decks) why.push(page.decks.toLocaleString("en") + " decks on EDHREC");
      res.push({ c: x.c, fit: Math.min(100, fit), why, listed: listed.map(s => s.name), themes: page ? page.themes.slice(0, 4).map(t => t.name) : [] });
    }
    const top = res.sort((a, b) => b.fit - a.fit).slice(0, 8);
    top.niche = P.terms.length ? describe(P) : "";
    return top;
  }

  window.Brew = { profile, autobrew, pick, fits, ROLE_NAME, ROLE_Q, idq, pages };
})();
