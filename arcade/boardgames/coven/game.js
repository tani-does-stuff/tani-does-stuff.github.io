/* Coven Supper at the table: the host engine (runs the rules and the bots, sends each witch only what they may see)
   and the player screen (#pCov). The 3D table is board3d.js (CovBoard); the rules are core.js (COV). */
(function () {
  "use strict";
  const D = COV.D, $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const setHTML = (el, h) => { if (el && el._h !== h) { el.innerHTML = h; el._h = h } };
  const FA = n => `<i class="fa-solid fa-${n}" aria-hidden="true"></i>`;
  const ICON = { ea: "seedling", wa: "droplet", fi: "fire", ai: "wind", ch: "wand-sparkles" };
  const ELC = { ea: "#d6e3b5", wa: "#c4def0", fi: "#f6cdb0", ai: "#e4ddf5", ch: "#f1e3a6" };
  const MOODS = ["generous", "selfish", "tidy", "mean"];
  /* dark text or light text on a colour (seat colours range from black to yellow) */
  const lum = h => { const n = parseInt(String(h).slice(1), 16), f = v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4) }; return .2126 * f(n >> 16 & 255) + .7152 * f(n >> 8 & 255) + .0722 * f(n & 255) };
  const inkOn = h => lum(h) > .18 ? "#1d140c" : "#fff6dc";
  const icon = d => d.hexcard ? "ghost" : d.k === "salt" ? "cube" : d.k === "nettle" ? "mug-hot" : d.k === "granny" ? "book" : d.k === "crumpet" ? "skull" : ICON[d.co] || "wand-sparkles";

  /* ---------- host: the rules, the bots, and what each seat may see ---------- */
  function Host(players, opts, deliver) {
    opts = opts || {};
    const fams = Object.keys(COV.CHEFS).sort(() => Math.random() - .5);
    const s = COV.newGame(players.map((p, i) => ({ name: p.name, color: p.color, bot: !!p.bot, chef: opts.fam ? fams[i % fams.length] : null })),
      { pilePer: opts.length === "short" ? 9 : 12, mods: opts.mods || {} }, 1 + Math.floor(Math.random() * 1e9));
    const moods = players.map(() => MOODS[Math.floor(Math.random() * MOODS.length)]);
    let sent = 0, timer = 0, dead = false;
    const delay = () => opts.botDelay != null ? opts.botDelay : 650;
    function publish() {
      const n = s.logN || 0, fresh = s.log.slice(Math.max(0, s.log.length - (n - sent))); sent = n;
      for (let i = 0; i < s.n; i++) if (!s.seats[i].bot) deliver(i, COV.view(s, i), fresh);
      botLater();
    }
    function botLater() {
      if (dead || s.over || timer || !s.seats[s.turn].bot) return;
      timer = setTimeout(() => {
        timer = 0; if (dead || s.over || !s.seats[s.turn].bot) return;
        const seat = s.turn, a = COV.bot(s, seat, moods[seat]);
        if (COV.apply(s, seat, a)) COV.apply(s, seat, s.pending ? { k: "pick", ids: s.pending.ids.slice(0, s.pending.min) } : { k: "done", keep: [], pass: null });
        publish();
      }, delay());
    }
    return {
      state: s,
      apply(seat, a) { if (s.seats[seat] && s.seats[seat].bot) return "a bot plays that seat"; const e = COV.apply(s, seat, a); if (!e) publish(); return e },
      publish,
      /* a witch left: a bot finishes the supper for them */
      botify(seat) { if (!s.seats[seat] || s.seats[seat].bot) return; s.seats[seat].bot = true; s.seats[seat].name += " (bot)"; publish() },
      stop() { dead = true; clearTimeout(timer) }
    };
  }

  /* ---------- the player screen ---------- */
  function Client(o) {
    let v = null, lines = [], hold = null, picks = [], err = "", errT = 0, momT = 0, seenOver = false;
    const me = o.seat;
    const P = () => v.ps[me];
    const mine = () => v && !v.over && v.turn === me;
    const name = i => i === -1 ? "the Hedge Witch" : i === -2 ? "the Hex" : i === me ? "you" : v.seats[i] ? v.seats[i].name : "someone";
    const whose = i => i === -1 ? "Hedge Witch's" : i === -2 ? "Nobody's" : i === me ? "Yours" : (v.seats[i] ? v.seats[i].name.replace(" (bot)", "") : "?") + "'s";
    const colOf = i => i === -1 ? "#c9bfa9" : i === -2 ? "#6f6a7a" : i == null ? "#e8dcc0" : v.seats[i] ? v.seats[i].color : "#888";
    const cap = t => t ? t[0].toUpperCase() + t.slice(1) : t;
    const plural = (n, w) => n + " " + w + (n === 1 ? "" : "s");

    const elName = d => d.hexcard ? "Hex" : d.co ? COV.COURSE[d.co] : d.plain ? "Plain" : "Jinx";
    /* the brew tricks: a Ward (works from your Pocket), Bubbles (when it is drawn), a Hex (−1 renown at the end) */
    const tricks = d => (d.wt ? `<span class="tk" title="Ward: keep it in your Pocket; it works by itself on a rival's turn">${FA("shield-halved")} Ward: ${esc(d.wt)}</span>` : "")
      + (d.bt ? `<span class="tk" title="Bubbles: happens as soon as anyone draws it">${FA("bolt")} Bubbles: ${esc(d.bt)}</span>` : "")
      + (d.hexcard ? `<span class="tk" title="Hex">${FA("ghost")} −1 renown if you still hold it at the end</span>` : "");
    const trickTxt = d => [d.wt && "Ward: " + d.wt, d.bt && "Bubbles: " + d.bt, d.hexcard && "−1 renown if you still hold it at the end"].filter(Boolean).join(". ");
    const badges = d => (d.gen ? `<i class="fa-solid fa-heart gen" title="Generous: its brewer gets 2 praise" aria-hidden="true"></i>` : "") + (d.jinx ? `<i class="fa-solid fa-skull jx" title="Jinxed: bad for guests" aria-hidden="true"></i>` : "");
    /* a brew in your hand: its brewer's colour on top, and only the line that applies to you */
    function card(c, x = {}) {
      const d = D[c.k]; if (!d) return "";
      const own = c.o === me, band = colOf(c.o), line = own ? d.ct : d.gt;
      return `<button type="button" class="cvc ${x.sel ? "sel" : ""}" style="--band:${band};--bink:${inkOn(band)};--el:${ELC[d.co] || "#efe4c8"}" data-id="${esc(c.id)}" ${x.dis ? "disabled" : ""}
        aria-label="${esc(d.n)}, ${esc(whose(c.o).toLowerCase())}. ${own ? "Brewer" : "Guest"}: ${esc(line)}${d.wt || d.bt || d.hexcard ? ". " + esc(trickTxt(d)) : ""}" title="Brewer: ${esc(d.ct)}&#10;Guest: ${esc(d.gt)}${d.wt || d.bt ? "&#10;" + esc(trickTxt(d)) : ""}">
        <span class="nm">${esc(d.n)}</span>
        <span class="art">${FA(icon(d))}<span>${elName(d)}</span>${badges(d)}</span>
        <span class="ln"><em>${own ? "Yours" : whose(c.o)}</em>${esc(d.hexcard ? "Does nothing." : line)}</span>${tricks(d)}
        ${x.stamp ? `<span class="stamp">${x.stamp}</span>` : ""}
      </button>`;
    }
    /* a brew for sale (or to pick): one row, both lines, the price */
    function row(c, x = {}) {
      const d = D[c.k]; if (!d) return "";
      return `<button type="button" class="cvr ${x.sel ? "sel" : ""}" style="--el:${ELC[d.co] || "#efe4c8"}" data-id="${esc(c.id)}" ${x.dis ? "disabled" : ""}
        aria-label="${esc(d.n)}, ${elName(d)}${x.price === false ? "" : ", costs " + d.cost + " silver"}. When you drink it: ${esc(d.ct)}. When a rival drinks it: ${esc(d.gt)}${d.wt || d.bt ? ". " + esc(trickTxt(d)) : ""}">
        <span class="ic">${FA(icon(d))}</span>
        <span class="tx"><b>${esc(d.n)}</b> ${badges(d)}<small><span class="you">You: ${esc(d.ct)}</span> · Others: ${esc(d.gt)}</small>${tricks(d)}</span>
        ${x.price === false ? "" : `<span class="cost" title="Silver">${d.cost}</span>`}
      </button>`;
    }

    function logText(l) {
      const [t, a, b, c, d] = l;
      if (t === "eat") { if (!D[b]) return ""; return c === a ? `${cap(name(a))} drank ${a === me ? "your" : "their"} own ${D[b].n}.` : `${cap(name(a))} drank ${c === me ? "your" : whose(c)} ${D[b].n}.` }
      if (t === "comp" && D[c]) return `${FA("heart")} ${cap(name(a))} ${a === me ? "get" : "gets"} ${d} praise: ${name(b)} drank ${D[c].n}.`;
      if (t === "buy" && D[b]) return `${cap(name(a))} bought ${D[b].n}.`;
      if (t === "gain" && D[b]) return `${cap(name(a))} summoned ${D[b].n} from the Herb Rack.`;
      if (t === "bin" && D[b]) return `${cap(name(a))} banished ${c === me ? "your" : c === a ? "their own" : whose(c)} ${D[b].n}.`;
      if (t === "steal" && D[b]) return `${cap(name(a))} copied the spell: ${D[b].n} is now ${a === me ? "yours" : "theirs"}.`;
      if (t === "req") { const r = COV.req(b); return r ? `${FA("scroll")} ${cap(name(a))} met an ask: ${esc(r.n)} (+${c}).` : "" }
      if (t === "ladle" && D[b]) return `${FA("spoon")} ${cap(name(a))} ladled ${c === a ? (a === me ? "your" : "their") : whose(c)} ${D[b].n} onto the Cauldron for ${name(d)}.`;
      if (t === "hex") return `${FA("ghost")} ${cap(name(a))} hexed ${name(b)}.`;
      if (t === "ward" && D[b]) return `${FA("shield-halved")} ${cap(name(a))} ${a === me ? "reveal" : "reveals"} ${D[b].n}: ${esc(D[b].wt)}.`;
      if (t === "bubble" && D[b]) return `${FA("bolt")} ${D[b].n} bubbled up for ${name(a)}: ${esc(D[b].bt)}.`;
      if (t === "later" && D[b]) return `${FA("clock")} ${cap(name(a))}'s ${D[b].n} finished simmering.`;
      if (t === "shuffle") return "The Dregs were stirred back into the Cauldron.";
      if (t === "over") return "The supper is over.";
      return "";
    }

    function moment(text) {
      const scr = $("screen"); if (!scr) return;
      let m = scr.querySelector(".cvmom");
      if (!m) { m = document.createElement("div"); m.className = "cvmom"; m.setAttribute("role", "status"); scr.append(m) }
      m.innerHTML = text; m.classList.add("show");
      clearTimeout(momT); momT = setTimeout(() => m.classList.remove("show"), 2600);
    }

    const left = () => name((me + 1) % v.seats.length);
    const keepMax = () => Math.max(1, (P().t && P().t.keep) || 1);
    function status() {
      if (v.over) { const w = v.rank[0]; return [w === me ? "You lead the coven!" : `${v.seats[w].name} leads the coven.`, "The supper is over."] }
      if (err) return [err, ""];
      if (v.pending && v.turn === me) return [`${D[v.pending.k] ? D[v.pending.k].n : ""}: ${v.pending.prompt}.`, "Pick below."];
      if (mine()) return hold ? ["Hold back one brew?", `Keep one in your Pocket for next turn, or send one by crow to ${left()}. The rest are drunk when you end your turn.`]
        : ["Your turn", "Tap a brew to drink it. Buy from the Herb Rack while you have silver. Then tap Done drinking."];
      return [`${v.seats[v.turn].name} is drinking…`, Array.isArray(P().hand) && P().hand.length ? "" : "Your hand is dealt when your turn comes."];
    }

    function render() {
      if (!v) return;
      const me_ = P(), st = status(), pd = v.pending && v.turn === me ? v.pending : null;
      setHTML($("cvStatus"), esc(st[0]) + (st[1] ? `<small>${esc(st[1])}</small>` : ""));
      /* the witches: one chip each */
      setHTML($("cvSeats"), v.seats.map((x, i) => {
        const p = v.ps[i], fam = x.chef && COV.CHEFS[x.chef];
        const sim = (p.simmer || []).length;
        const tip = `${plural(p.owned, "brew")} in play, ${plural(p.menus, "full circle")}${sim ? `, ${sim} simmering` : ""}${fam ? `. Familiar: ${fam.n}: ${fam.d}` : ""}`;
        return `<div class="cvw ${v.turn === i && !v.over ? "now" : ""}" style="--sc:${x.color}" title="${esc(tip)}"><i class="sw"></i><b>${esc(i === me ? "You" : x.name.replace(" (bot)", ""))}</b>${x.bot ? `<small>bot</small>` : ""}${sim ? `<span class="sm" title="${sim} simmering">${FA("clock")}${sim}</span>` : ""}<span class="rn" aria-label="renown">${p.fl}</span></div>`;
      }).join("") + (v.neighbour ? `<div class="cvw" style="--sc:#c9bfa9" title="Buys the cheapest herb each round"><i class="sw"></i><b>Hedge Witch</b></div>` : ""));
      /* a brew asks for a choice */
      if (pd) {
        const all = [me_.hand, me_.played, v.side, v.pantry, pd.cards || []].flat();
        const cs = pd.ids.map(id => all.find(c => c.id === id)).filter(Boolean), ok = picks.length >= pd.min && picks.length <= pd.max;
        setHTML($("cvPick"), `<div class="cvpick"><h3>${esc(D[pd.k] ? D[pd.k].n : "")}</h3><p class="note">${esc(pd.prompt)} · pick ${pd.min === pd.max ? pd.min : pd.min + " to " + pd.max}</p>
          <div class="cvlist" data-zone="pick">${cs.map(c => row(c, { sel: picks.includes(c.id), price: pd.kind === "gain" })).join("")}</div>
          <div class="row"><button class="btn" type="button" data-act="pick" ${ok ? "" : "disabled"}>${pd.min === 0 && !picks.length ? "Skip" : "Choose"}</button></div></div>`);
      } else setHTML($("cvPick"), "");
      /* the turn bar: silver, buys, the next step */
      let acts = "";
      if (v.over) acts = o.host ? `<button class="btn" type="button" data-act="back">Back to the lobby</button>` : `<button class="btn ghost" type="button" data-act="leave">Leave the table</button>`;
      else if (mine() && !pd) {
        const purse = `<span class="cvchip" title="Silver to spend this turn">${FA("coins")}<b>${me_.coins}</b><small>silver</small></span><span class="cvchip" title="Buys left">${FA("basket-shopping")}<b>${me_.buys}</b><small>${me_.buys === 1 ? "buy" : "buys"}</small></span>`;
        if (hold) { const n = Object.keys(hold).length; acts = `<button class="btn ghost" type="button" data-act="unhold">${FA("arrow-left")} Back</button><button class="btn" type="button" data-act="end">${FA("moon")} ${n ? "End turn" : "End turn, drink the rest"}</button>` }
        else {
          const cat = v.seats[me].chef === "cat" && !(me_.t && me_.t.picky) && (me_.hand || []).some(c => c.k === "salt" && c.o !== me);
          acts = purse + (cat ? `<button class="btn ghost sm" type="button" data-act="cat" title="${esc(COV.CHEFS.cat.d)}">${FA("cat")} Swap a rival's Salt</button>` : "") + `<button class="btn" type="button" data-act="hold">Done drinking ${FA("arrow-right")}</button>`;
        }
      }
      setHTML($("cvActs"), acts);
      /* your hand */
      const hand = Array.isArray(me_.hand) ? me_.hand : [];
      const pocket = me_.fridge && me_.fridge.length ? me_.fridge.map(c => D[c.k].n).join(", ") : "", fam = v.seats[me].chef && COV.CHEFS[v.seats[me].chef];
      const simm = (me_.simmer || []).map(x => D[x.c.k].n).join(", ");
      setHTML($("cvHandN"), esc([pocket && "Pocket: " + pocket, simm && "Simmering: " + simm, v.ladled && D[v.ladled.k] && "Ladled on the Cauldron: " + D[v.ladled.k].n, fam && "Familiar: " + fam.n].filter(Boolean).join(" · ")));
      if ($("cvHandN")) $("cvHandN").title = fam ? fam.d : "";
      setHTML($("cvHand"), hand.length ? hand.map(c => {
        const h = hold && hold[c.id];
        return `<div class="cvslot">${card(c, { dis: !mine() || !!pd || !!hold, sel: !!h, stamp: h === "P" ? "POCKET" : h === "C" ? "BY CROW" : "" })}${hold ? `<div class="cvhold"><button type="button" class="${h === "P" ? "on" : ""}" data-act="pocket" data-id="${c.id}" aria-pressed="${h === "P"}">${FA("bag-shopping")} Pocket</button><button type="button" class="${h === "C" ? "on" : ""}" data-act="crow" data-id="${c.id}" aria-pressed="${h === "C"}" title="Send it to ${esc(left())}">${FA("feather-pointed")} Crow</button></div>` : ""}</div>`;
      }).join("") : `<p class="note">${mine() ? "Your hand is empty." : "Nothing in your hand yet."}</p>`);
      /* the Herb Rack: one row per brew */
      const canBuy = c => mine() && !pd && !hold && me_.buys > 0 && me_.coins >= D[c.k].cost;
      setHTML($("cvRack"), v.pantry.map(c => row(c, { dis: !canBuy(c) })).join("")
        + `<p class="cvsub">Always on the rack</p>` + COV.BASICS.map(k => row({ k, id: "b:" + k }, { dis: !canBuy({ k }) })).join(""));
      setHTML($("cvRackN"), `${v.pile.count} herbs left`);
      /* asks */
      setHTML($("cvAsks"), v.reqs.map(k => { const r = COV.req(k); return r ? `<div class="cvr ask">${`<span class="ic">${FA("scroll")}</span>`}<span class="tx"><b>${esc(r.n)}</b><small>${esc(r.d)} this turn</small></span><span class="pts">+${r.v}</span></div>` : "" }).join("") || `<p class="note">No asks left.</p>`);
      /* results */
      if (v.over) setHTML($("cvEnd"), `<ol class="cvres">${v.rank.map(i => { const r = v.ps[i].src; return `<li><b>${esc(v.seats[i].name)}</b> ${v.ps[i].fl} renown <small>brewer ${r.cook} · guest ${r.guest} · praise ${r.comp} · asks ${r.req} · circles ${r.menu} · head start ${r.start || 0}${r.lost ? ` · jinxed −${r.lost}` : ""}</small></li>` }).join("")}</ol>`);
      else setHTML($("cvEnd"), "");
      setHTML($("cvLog"), lines.slice(-60).reverse().map(l => `<li>${l}</li>`).join(""));
      setHTML($("cvFoot"), o.host ? `<button class="btn sm ${v.over ? "red" : "ghost"}" type="button" data-act="leave">Close the table</button>` : v.over ? "" : `<button class="btn sm ghost" type="button" data-act="leave">Leave the table</button>`);
      if (window.CovBoard) CovBoard.update(v, me, { canBuy: c => canBuy(c) });
    }

    function send(a) { err = ""; o.send(a) }
    const buy = id => send(String(id).startsWith("b:") ? { k: "buy", from: "basic", key: String(id).slice(2) } : { k: "buy", from: "pantry", id: +id });
    $("pCov").onclick = e => {
      const b = e.target.closest("button"); if (!b || !v || b.disabled) return;
      const act = b.dataset.act, id = b.dataset.id;
      if (act === "back") { o.onBack && o.onBack(); return }
      if (act === "leave") { if (!v.over && !confirm(o.host ? "Close the table for everyone?" : "Leave the table? A bot takes your seat.")) return; o.onLeave && o.onLeave(); return }
      if (act === "hold") { hold = {}; render(); return }
      if (act === "unhold") { hold = null; render(); return }
      if (act === "cat") { const c = P().hand.find(c => c.k === "salt" && c.o !== me); if (c) send({ k: "picky", id: c.id }); return }
      if (act === "pocket" || act === "crow") {
        const want = act === "pocket" ? "P" : "C";
        if (hold[id] === want) delete hold[id];
        else {
          if (want === "C") for (const k in hold) if (hold[k] === "C") delete hold[k];   /* the crow carries one */
          const pk = Object.keys(hold).filter(k => hold[k] === "P" && k !== id).length, max = keepMax();
          if (want === "P" && pk >= max) for (const k in hold) if (hold[k] === "P") { delete hold[k]; break }
          hold[id] = want;
          /* one brew held back in all, unless a brew lets you keep more */
          const all = Object.keys(hold); if (all.length > max) for (const k of all) if (k !== id) { delete hold[k]; if (Object.keys(hold).length <= max) break }
        }
        render(); return;
      }
      if (act === "end") {
        const keep = Object.keys(hold).filter(k => hold[k] === "P").map(Number), pass = Object.keys(hold).filter(k => hold[k] === "C").map(Number);
        hold = null; send({ k: "done", keep, pass: pass[0] || null }); return;
      }
      if (act === "pick") { const ids = picks; picks = []; send({ k: "pick", ids }); return }
      const zone = b.closest("[data-zone]"), z = zone && zone.dataset.zone;
      if (!z || id == null) return;
      if (z === "pick") { const n = +id, pd = v.pending; picks = picks.includes(n) ? picks.filter(x => x !== n) : pd.max === 1 ? [n] : picks.concat(n); render(); return }
      if (z === "hand") { send({ k: "eat", id: +id }); return }
      if (z === "rack") buy(id);
    };
    if (window.CovBoard) CovBoard.onPick(id => {
      if (!v || !mine() || v.pending || hold) return;
      const c = String(id).startsWith("b:") ? { k: String(id).slice(2) } : v.pantry.find(c => c.id === id);
      if (c && D[c.k] && P().coins >= D[c.k].cost && P().buys > 0) buy(id);
    });

    return {
      receive(nv, fresh) {
        const turnWas = v && v.turn;
        v = nv;
        for (const l of fresh || []) { const t = logText(l); if (t) lines.push(t); if (l[0] === "comp" && l[1] === me) moment(`${FA("heart")} <b>${esc(cap(name(l[2])))} drank your ${esc(D[l[3]] ? D[l[3]].n : "brew")}</b><small>+${l[4]} renown</small>`);
          if (l[0] === "hex" && l[2] === me) moment(`${FA("ghost")} <b>${esc(cap(name(l[1])))} hexed you</b><small>A Hex joins your next hand: −1 renown at the end unless you banish it</small>`);
          if (l[0] === "ward" && l[1] === me && D[l[2]]) moment(`${FA("shield-halved")} <b>Your ${esc(D[l[2]].n)} worked</b><small>${esc(D[l[2]].wt)}</small>`);
          if (l[0] === "ladle" && l[4] === me && D[l[2]]) moment(`${FA("spoon")} <b>${esc(cap(name(l[1])))} ladled ${esc(D[l[2]].n)} for you</b><small>It is on top of the Cauldron</small>`) }
        if (lines.length > 200) lines = lines.slice(-200);
        if (turnWas !== v.turn) hold = null;
        if (!v.pending) picks = [];
        if (v.turn === me && turnWas !== me && !v.over) moment(`${FA("hand-sparkles")} <b>Your turn</b><small>${plural(Array.isArray(P().hand) ? P().hand.length : 0, "brew")} in your hand</small>`);
        if (v.over && !seenOver) { seenOver = true; moment(`${FA("crown")} <b>${esc(v.rank[0] === me ? "You lead the coven!" : v.seats[v.rank[0]].name + " leads the coven")}</b>`) }
        render();
      },
      error(e) { err = "Not allowed: " + e; clearTimeout(errT); errT = setTimeout(() => { err = ""; render() }, 4000); render() },
      view: () => v,
      act: a => send(a)
    };
  }

  window.COVGame = { Host, Client };
})();
