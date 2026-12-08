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
  const icon = d => d.k === "salt" ? "cube" : d.k === "nettle" ? "mug-hot" : d.k === "granny" ? "book" : d.k === "crumpet" ? "skull" : ICON[d.co] || "wand-sparkles";

  /* ---------- host: the rules, the bots, and what each seat may see ---------- */
  function Host(players, opts, deliver) {
    opts = opts || {};
    const fams = Object.keys(COV.CHEFS).sort(() => Math.random() - .5);
    const s = COV.newGame(players.map((p, i) => ({ name: p.name, color: p.color, bot: !!p.bot, chef: opts.fam ? fams[i % fams.length] : null })),
      { pilePer: opts.length === "short" ? 9 : 12 }, 1 + Math.floor(Math.random() * 1e9));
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
    const name = i => i === -1 ? "the Hedge Witch" : i === me ? "you" : v.seats[i] ? v.seats[i].name : "someone";
    const whose = i => i === -1 ? "Hedge Witch's" : i === me ? "Yours" : (v.seats[i] ? v.seats[i].name : "?") + "'s";
    const colOf = i => i === -1 ? "#c9bfa9" : i == null ? "#e8dcc0" : v.seats[i] ? v.seats[i].color : "#888";
    const cap = t => t ? t[0].toUpperCase() + t.slice(1) : t;
    const plural = (n, w) => n + " " + w + (n === 1 ? "" : "s");

    function card(c, x = {}) {
      const d = D[c.k]; if (!d) return "";
      const own = c.o === me, band = x.shop ? "#e8dcc0" : colOf(c.o), brewOn = x.shop || own, guestOn = !x.shop && !own;
      return `<button type="button" class="cvc ${x.sel ? "sel" : ""} ${x.cant ? "cant" : ""}" style="--band:${band};--bink:${inkOn(band)};--el:${ELC[d.co] || "#efe4c8"}" data-id="${esc(c.id)}" ${x.dis ? "disabled" : ""}
        aria-label="${esc(d.n)}${x.shop ? ", costs " + d.cost + " silver" : ", " + whose(c.o)}. Brewer: ${esc(d.ct)}. Guest: ${esc(d.gt)}">
        <span class="nm">${esc(d.n)}</span>
        <span class="art">${FA(icon(d))}<span>${d.co ? COV.COURSE[d.co] : d.plain ? "Plain" : "Jinx"}</span></span>
        <span class="ln ${brewOn ? "on" : ""}"><em>Brewer</em>${esc(d.ct)}</span>
        <span class="ln ${guestOn ? "on" : ""}"><em>Guest</em>${esc(d.gt)}</span>
        <span class="ft">${x.shop ? `<span class="cost" title="Silver">${d.cost}</span>` : `<span class="who">${esc(whose(c.o))}</span>`}<span class="bd">${d.gen ? FA("heart") : ""}${d.jinx ? FA("skull") : ""}${d.plain ? "plain" : ""}</span></span>
        ${x.stamp ? `<span class="stamp">${x.stamp}</span>` : ""}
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

    function status() {
      if (v.over) { const w = v.rank[0]; return w === me ? "You lead the coven! The supper is over." : `${v.seats[w].name} leads the coven. The supper is over.` }
      if (err) return err;
      if (v.pending && v.turn === me) return `${D[v.pending.k] ? D[v.pending.k].n : ""}: ${v.pending.prompt}.`;
      if (mine()) return hold ? "Hold back one brew: tap it once for your Pocket, twice to send it by crow. Everything else is drunk when you end your turn."
        : `Your turn: drink your brews (tap them) and buy from the Herb Rack. ${P().coins} silver, ${plural(P().buys, "buy")}.`;
      return `${v.seats[v.turn].name} is drinking…`;
    }

    function render() {
      if (!v) return;
      const me_ = P();
      setHTML($("cvStatus"), esc(status()));
      /* the witches */
      setHTML($("cvSeats"), v.seats.map((x, i) => {
        const p = v.ps[i], fam = x.chef && COV.CHEFS[x.chef];
        return `<div class="cvseat ${v.turn === i && !v.over ? "now" : ""}" style="--sc:${x.color}"><b>${esc(x.name)}${i === me ? " (you)" : ""}</b><span class="rn">${p.fl}</span>
          <small>${plural(p.owned, "brew")} · ${plural(p.menus, "circle")}${fam ? ` · <span title="${esc(fam.d)}">${esc(fam.n)}</span>` : ""}${x.bot ? " · bot" : ""}</small></div>`;
      }).join("") + (v.neighbour ? `<div class="cvseat" style="--sc:#c9bfa9"><b>Hedge Witch</b><small>buys the cheapest herb each round</small></div>` : ""));
      /* a brew asks for a choice */
      const pd = v.pending && v.turn === me ? v.pending : null;
      if (pd) {
        const all = [me_.hand, me_.played, v.side, v.pantry, pd.cards || []].flat();
        const cs = pd.ids.map(id => all.find(c => c.id === id)).filter(Boolean);
        setHTML($("cvPick"), `<div class="cvpick"><h3>${esc(D[pd.k] ? D[pd.k].n : "")}: ${esc(pd.prompt)}</h3><p class="note">Pick ${pd.min === pd.max ? pd.min : pd.min + " to " + pd.max}.</p>
          <div class="cvrow" data-zone="pick">${cs.map(c => card(c, { sel: picks.includes(c.id), shop: pd.kind === "gain" })).join("")}</div>
          <div class="row"><button class="btn" type="button" data-act="pick" ${picks.length < pd.min || picks.length > pd.max ? "disabled" : ""}>${pd.min === 0 && !picks.length ? "Skip" : "Choose"}</button></div></div>`);
      } else setHTML($("cvPick"), "");
      /* your hand */
      const hand = Array.isArray(me_.hand) ? me_.hand : [];
      setHTML($("cvHand"), hand.length ? hand.map(c => card(c, { dis: !mine() || !!pd, stamp: hold && hold[c.id] === "P" ? "POCKET" : hold && hold[c.id] === "C" ? "BY CROW" : "" })).join("")
        : `<p class="note">${mine() ? "Your hand is empty." : "Your next hand is dealt on your turn."}${me_.fridge && me_.fridge.length ? ` In your Pocket: ${me_.fridge.map(c => D[c.k].n).join(", ")}.` : ""}</p>`);
      /* buttons */
      let acts = "";
      if (v.over) acts = (o.host ? `<button class="btn" type="button" data-act="back">Back to the lobby</button><button class="btn red" type="button" data-act="leave">Close the table</button>` : `<button class="btn ghost" type="button" data-act="leave">Leave the table</button>`);
      else if (mine() && !pd) acts = hold
        ? `<button class="btn ghost" type="button" data-act="unhold">Back</button><button class="btn" type="button" data-act="end">${FA("moon")} End turn</button>`
        : `<span class="cvchip" title="Silver">${FA("coins")} <b>${me_.coins}</b></span><span class="cvchip" title="Buys left">${FA("basket-shopping")} <b>${me_.buys}</b></span><button class="btn ghost" type="button" data-act="hold">Done drinking</button>`;
      if (!v.over && o.host) acts += `<button class="btn sm ghost" type="button" data-act="leave" title="Close the table for everyone">Close the table</button>`;
      setHTML($("cvActs"), acts);
      /* the Herb Rack */
      const canBuy = c => mine() && !pd && !hold && me_.buys > 0 && me_.coins >= D[c.k].cost;
      setHTML($("cvRack"), v.pantry.map(c => card(c, { shop: 1, dis: !canBuy(c), cant: !canBuy(c) })).join("")
        + COV.BASICS.map(k => card({ k, o: null, id: "b:" + k }, { shop: 1, dis: !canBuy({ k }), cant: !canBuy({ k }) })).join(""));
      setHTML($("cvRackN"), `${v.pile.count} herbs left · ${v.table.count} in the Cauldron · ${v.side.length} in the Dregs · ${v.oven.length} brewing`);
      /* asks */
      setHTML($("cvAsks"), v.reqs.map(k => { const r = COV.req(k); return r ? `<div class="cvask"><b>${esc(r.n)}</b><span class="rn">+${r.v}</span><small>${esc(r.d)} this turn</small></div>` : "" }).join("") || `<p class="note">No asks left.</p>`);
      /* results */
      if (v.over) setHTML($("cvEnd"), `<ol class="cvres">${v.rank.map(i => { const r = v.ps[i].src; return `<li><b>${esc(v.seats[i].name)}</b> ${v.ps[i].fl} renown <small>brewer ${r.cook} · guest ${r.guest} · praise ${r.comp} · asks ${r.req} · circles ${r.menu} · head start ${r.start || 0}${r.lost ? ` · jinxed −${r.lost}` : ""}</small></li>` }).join("")}</ol>`);
      else setHTML($("cvEnd"), "");
      setHTML($("cvLog"), lines.slice(-60).reverse().map(l => `<li>${l}</li>`).join(""));
      if (window.CovBoard) CovBoard.update(v, me);
    }

    function send(a) { err = ""; o.send(a) }
    $("pCov").onclick = e => {
      const b = e.target.closest("button"); if (!b || !v) return;
      const act = b.dataset.act;
      if (act === "back") { o.onBack && o.onBack(); return }
      if (act === "leave") { if (o.host && !v.over && !confirm("Close the table for everyone?")) return; o.onLeave && o.onLeave(); return }
      if (act === "hold") { hold = {}; render(); return }
      if (act === "unhold") { hold = null; render(); return }
      if (act === "end") {
        const keep = Object.keys(hold).filter(k => hold[k] === "P").map(Number), pass = Object.keys(hold).filter(k => hold[k] === "C").map(Number);
        if (pass.length > 1) { err = "The crow carries only one brew."; render(); return }
        hold = null; send({ k: "done", keep, pass: pass[0] || null }); return;
      }
      if (act === "pick") { const ids = picks; picks = []; send({ k: "pick", ids }); return }
      if (!b.classList.contains("cvc") || b.disabled) return;
      const zone = b.closest("[data-zone]"), z = zone && zone.dataset.zone, id = b.dataset.id;
      if (z === "pick") { const n = +id, pd = v.pending; picks = picks.includes(n) ? picks.filter(x => x !== n) : pd.max === 1 ? [n] : picks.concat(n); render(); return }
      if (z === "hand") {
        if (hold) { const c = hold[id]; hold[id] = !c ? "P" : c === "P" ? "C" : undefined; render(); return }
        send({ k: "eat", id: +id }); return;
      }
      if (z === "rack") send(id.startsWith("b:") ? { k: "buy", from: "basic", key: id.slice(2) } : { k: "buy", from: "pantry", id: +id });
    };
    if (window.CovBoard) CovBoard.onPick(id => { if (!v || !mine() || v.pending || hold) return; const c = v.pantry.find(c => c.id === id); if (c && P().coins >= D[c.k].cost && P().buys > 0) send({ k: "buy", from: "pantry", id }) });

    return {
      receive(nv, fresh) {
        const turnWas = v && v.turn;
        v = nv;
        for (const l of fresh || []) { const t = logText(l); if (t) lines.push(t); if (l[0] === "comp" && l[1] === me) moment(`${FA("heart")} <b>${esc(cap(name(l[2])))} drank your ${esc(D[l[3]] ? D[l[3]].n : "brew")}</b><small>+${l[4]} renown</small>`) }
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
