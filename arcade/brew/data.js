/* Brew Stall data layer: Scryfall (cards, search) and EDHREC (what real decks play), with a polite request
   queue and a cache on the device. Card data is trimmed to what the builder needs.
   EDHREC has no official API: these are the JSON files its own site loads (they allow other sites to read
   them). If they fail, everything still works without the suggestions. */
(function () {
  "use strict";
  const SF = "https://api.scryfall.com", ED = "https://json.edhrec.com/pages";
  const sleep = ms => new Promise(r => setTimeout(r, ms));

  /* ---------- cache on the device (with an expiry), plus memory ---------- */
  const mem = new Map();
  const store = {
    get(k) { if (mem.has(k)) return mem.get(k); try { const v = JSON.parse(localStorage.getItem("bs:" + k)); if (v && v.e > Date.now()) { mem.set(k, v.d); return v.d } } catch (_) {} return null },
    set(k, d, hours) { mem.set(k, d); try { localStorage.setItem("bs:" + k, JSON.stringify({ e: Date.now() + hours * 3600e3, d })) } catch (_) { prune() } }
  };
  /* when the device storage is full, drop the oldest cached pages */
  function prune() { try { const ks = Object.keys(localStorage).filter(k => k.startsWith("bs:")); ks.slice(0, Math.ceil(ks.length / 2)).forEach(k => localStorage.removeItem(k)) } catch (_) {} }

  /* ---------- one queue per site, so we never flood them ---------- */
  function queue(gap) { let last = 0, chain = Promise.resolve(); return f => (chain = chain.then(async () => { const w = last + gap - Date.now(); if (w > 0) await sleep(w); last = Date.now(); return f() }).catch(e => { throw e })) }
  const qSF = queue(110), qED = queue(150);
  async function get(q, url, opts) {
    return q(async () => { const r = await fetch(url, opts); if (r.status === 404) return null; if (!r.ok) throw new Error(r.status + " " + url); return r.json() });
  }

  /* ---------- cards ---------- */
  /* a Scryfall card, trimmed: name, costs, types, text, colour identity, images, price, legality */
  function trim(c) {
    const f = c.card_faces || [], f0 = f[0] || {};
    const img = c.image_uris || f0.image_uris || {};
    const text = c.oracle_text != null ? c.oracle_text : f.map(x => x.oracle_text || "").join("\n//\n");
    const type = c.type_line || f.map(x => x.type_line).join(" // ");
    const cost = c.mana_cost != null && c.mana_cost !== "" ? c.mana_cost : (f0.mana_cost || "");
    const isCmdr = /Legendary/.test(type) && /Creature/.test(type.split("//")[0]) || /can be your commander/i.test(text) || /Legendary.*(Vehicle|Spacecraft)/.test(type) && /can be your commander/i.test(text);
    return {
      id: c.id, name: c.name, mv: c.cmc || 0, cost, type, text, ci: c.color_identity || [],
      img: img.normal || "", small: img.small || "", art: img.art_crop || "",
      eur: +(c.prices && (c.prices.eur || c.prices.eur_foil)) || 0, usd: +(c.prices && (c.prices.usd || c.prices.usd_foil)) || 0,
      legal: c.legalities ? c.legalities.commander : "legal", rank: c.edhrec_rank || 99999,
      cmdr: isCmdr, partner: /\bPartner\b|Friends forever|Choose a Background|Doctor's companion/i.test(text), bg: /Background/.test(type),
      kw: (c.keywords || []).map(k => k.toLowerCase()), any: /A deck can have any number of cards named/i.test(text), basic: /Basic/.test(type) && /Land/.test(type)
    };
  }
  const ck = n => "c2:" + n.toLowerCase();
  function remember(c) { store.set(ck(c.name), c, 24 * 7); if (c.name.includes(" // ")) store.set(ck(c.name.split(" // ")[0]), c, 24 * 7); return c }
  const cached = n => store.get(ck(n));

  /* many cards by name: from the cache, the rest in batches of 75 */
  async function cards(names) {
    const out = new Map(), need = [];
    for (const n of new Set(names)) { const c = cached(n); if (c) out.set(n.toLowerCase(), c); else need.push(n) }
    for (let i = 0; i < need.length; i += 75) {
      const part = need.slice(i, i + 75);
      const r = await get(qSF, SF + "/cards/collection", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ identifiers: part.map(name => ({ name })) }) });
      for (const c of (r && r.data) || []) { const t = remember(trim(c)); out.set(t.name.toLowerCase(), t); if (t.name.includes(" // ")) out.set(t.name.split(" // ")[0].toLowerCase(), t) }
    }
    /* names the batch lookup missed (split cards, typos): one by one, fuzzy */
    for (const n of names.filter(n => !out.has(n.toLowerCase())).slice(0, 12)) { try { const c = await named(n); if (c) out.set(n.toLowerCase(), c) } catch (_) {} }
    return names.map(n => out.get(n.toLowerCase()) || null);
  }
  const card = async n => (await cards([n]))[0];
  async function named(n) { const c = cached(n); if (c) return c; const r = await get(qSF, SF + "/cards/named?fuzzy=" + encodeURIComponent(n)); return r ? remember(trim(r)) : null }

  /* a Scryfall search (one page, up to 175 cards), only Commander-legal cards; searchT also says how many match in all */
  async function searchT(q, order) {
    const k = "s2:" + q + "|" + (order || ""), hit = store.get(k);
    if (hit) { const list = hit.n.map(n => cached(n)).filter(Boolean); if (list.length >= hit.n.length * 0.9) return { list, total: hit.t } }
    const r = await get(qSF, SF + "/cards/search?" + new URLSearchParams({ q: q + " legal:commander", order: order || "edhrec", unique: "cards" }));
    const list = ((r && r.data) || []).map(c => remember(trim(c)));
    store.set(k, { n: list.map(c => c.name), t: (r && r.total_cards) || 0 }, 12);
    return { list, total: (r && r.total_cards) || 0 };
  }
  const search = async (q, order) => (await searchT(q, order)).list;
  async function autocomplete(q) { if (q.length < 2) return []; const r = await get(qSF, SF + "/cards/autocomplete?q=" + encodeURIComponent(q)); return (r && r.data) || [] }

  /* ---------- EDHREC ---------- */
  const slug = n => n.split(" // ")[0].toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9 -]/g, "").trim().replace(/\s+/g, "-").replace(/-+/g, "-");
  /* a commander's page: its cards (synergy, how many decks play them) and its themes. theme / "budget" optional */
  async function edhrec(cmdrName, sub) {
    const path = "commanders/" + slug(cmdrName) + (sub ? "/" + sub : ""), k = "e:" + path, hit = store.get(k); if (hit) return hit;
    let j; try { j = await get(qED, ED + "/" + path + ".json") } catch (e) { return null }
    if (!j || !j.container) return null;
    const lists = (j.container.json_dict.cardlists || []).map(l => ({ head: l.header, cards: (l.cardviews || []).map(c => ({ name: c.name, syn: +c.synergy || 0, inc: c.potential_decks ? c.num_decks / c.potential_decks : 0, decks: c.num_decks || 0 })) }));
    const themes = ((j.panels && j.panels.taglinks) || []).map(t => ({ slug: t.slug, name: t.value, decks: t.count }));
    const out = { lists, themes, decks: (j.container.json_dict.card && j.container.json_dict.card.num_decks) || 0 };
    store.set(k, out, 24);
    return out;
  }
  /* a theme across all commanders: the commanders that build around it (EDHREC tag page) */
  async function tag(t) {
    const k = "t:" + t, hit = store.get(k); if (hit) return hit;
    let j; try { j = await get(qED, ED + "/tags/" + t + ".json") } catch (e) { return null }
    if (!j || !j.container) return null;
    const out = (j.container.json_dict.cardlists || []).filter(l => /commanders/i.test(l.header)).flatMap(l => (l.cardviews || []).map(c => c.name));
    store.set(k, out, 24);
    return out;
  }
  /* a card's own page: what decks with it also play (lift = how much more often than usual) and its top commanders */
  async function cardPage(name) {
    const k = "p:" + slug(name), hit = store.get(k); if (hit) return hit;
    let j; try { j = await get(qED, ED + "/cards/" + slug(name) + ".json") } catch (e) { return null }
    if (!j || !j.container) return null;
    const ls = j.container.json_dict.cardlists || [], out = { cmdrs: [], cards: [] }, seen = new Set();
    for (const l of ls) {
      if (/^new /i.test(l.header)) continue;
      if (/commanders/i.test(l.header)) { out.cmdrs.push(...(l.cardviews || []).map(c => c.name)); continue }
      for (const c of l.cardviews || []) if (!seen.has(c.name)) { seen.add(c.name); out.cards.push({ name: c.name, inc: c.potential_decks ? c.num_decks / c.potential_decks : 0, lift: +c.lift || 1 }) }
    }
    store.set(k, out, 24);
    return out;
  }
  /* EDHREC's name for a commander or a pair of partners (alphabetical) */
  const key = cs => cs.map(c => (c.name || c).split(" // ")[0]).sort().join(" ");
  /* all cards on a page, best first, one entry per name */
  function pool(page) { const m = new Map(); for (const l of page ? page.lists.filter(l => !/new cards/i.test(l.head)) : []) for (const c of l.cards) if (!m.has(c.name) || m.get(c.name).syn < c.syn) m.set(c.name, Object.assign({ list: l.head }, c)); return [...m.values()] }

  /* ---------- roles: what a card does, from its rules text ---------- */
  const R = {
    ramp: /add \{|add one mana|add (two|three) mana|mana of any|search your library for (a|up to \w+) (basic )?(land|forest|plains|island|swamp|mountain)|put (a|that|those|up to \w+) (basic )?land cards? onto the battlefield|play an additional land/i,
    draw: /draw (a|two|three|x|\w+) cards?|draws? a card|look at the top .* put .* into your hand|exile the top .* you may (play|cast)/i,
    removal: /(destroy|exile) target (?!.*you control)|counter target|deals? \d+ damage to (any|another) target|target .* fights|return target (creature|nonland permanent) .* owner's hand/i,
    wipe: /(destroy|exile) all (creatures|nonland|permanents|artifacts|enchantments)|each creature gets -|all creatures get -|return all (creatures|nonland)/i
  };
  function roles(c) {
    if (/Land/.test(c.type.split("//")[0]) && !/Creature/.test(c.type)) return ["land"];
    const out = [];
    for (const [k, re] of Object.entries(R)) if (re.test(c.text)) out.push(k);
    if (out.includes("wipe")) { const i = out.indexOf("removal"); if (i >= 0 && !/target/.test(c.text)) out.splice(i, 1) }
    return out;
  }
  const TARGET = { land: 37, ramp: 10, draw: 10, removal: 8, wipe: 2.5 };

  /* ---------- themes: your words to rules-text patterns, and to EDHREC theme pages ---------- */
  const THEMES = [
    ["landfall", "Landfall", /landfall|land enters|lands? you control|play an additional land|from your graveyard.*land/i],
    ["tokens", "Tokens", /create .* token|tokens? you control|populate/i],
    ["plus-1-plus-1-counters", "+1/+1 Counters", /\+1\/\+1 counter|proliferate/i],
    ["aristocrats", "Aristocrats", /sacrifice (a|another)|whenever .* dies|dies,/i],
    ["spellslinger", "Spellslinger", /instant or sorcery|whenever you cast .* (instant|noncreature)|copy target (instant|sorcery)/i],
    ["reanimator", "Reanimator", /from (a|your) graveyard (on)?to the battlefield|return target creature card from your graveyard|mill/i],
    ["voltron", "Voltron", /equipped creature|enchanted creature|aura|equipment|double strike/i],
    ["artifacts", "Artifacts", /artifact/i], ["enchantress", "Enchantress", /enchantment/i],
    ["lifegain", "Lifegain", /gain \w+ life|lifelink|whenever you gain life/i], ["mill", "Mill", /mills?\b|into (their|his or her) graveyard from (the top|their library)/i],
    ["blink", "Blink", /exile .* return (it|that card|them) to the battlefield|flicker|enters the battlefield/i], ["graveyard", "Graveyard", /graveyard/i],
    ["dragons", "Dragons", /\bdragons?\b/i], ["elves", "Elves", /\belf|elves\b/i], ["zombies", "Zombies", /zombies?/i], ["goblins", "Goblins", /goblins?/i], ["vampires", "Vampires", /vampires?/i], ["dinosaurs", "Dinosaurs", /dinosaurs?/i], ["cats", "Cats", /\bcats?\b/i], ["pirates", "Pirates", /pirates?|treasure/i]
  ];
  function themeOf(words) {
    const w = (words || "").toLowerCase(), out = [];
    for (const [s, n, re] of THEMES) if (w.includes(s.replace(/-/g, " ")) || w.includes(n.toLowerCase()) || w.includes(n.toLowerCase().replace(/s$/, ""))) out.push({ slug: s, name: n, re });
    /* words not in the list still count: matched as plain words in rules text */
    const extra = w.split(/[^a-z+/0-9]+/).filter(x => x.length > 3 && !out.some(t => t.name.toLowerCase().includes(x)) && !/with|that|make|every|into|them|they|your|deck|wide|good|play/.test(x));
    return { themes: out, words: extra };
  }
  const themeScore = (c, th) => (th.themes.some(t => t.re.test(c.text) || t.re.test(c.type)) ? 1 : 0) + Math.min(1, th.words.filter(x => c.text.toLowerCase().includes(x) || c.type.toLowerCase().includes(x)).length * .5);

  window.BS = { tag, key, cardPage, searchT, cards, card, named, search, autocomplete, edhrec, pool, roles, TARGET, THEMES, themeOf, themeScore, slug, cached };
})();
