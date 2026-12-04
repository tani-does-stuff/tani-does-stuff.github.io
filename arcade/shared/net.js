/* Arcade networking, shared by the online cabinets (Night Spike, The Back Room).
   Each cabinet calls NSNet.config({prefix, proto}) so their rooms never mix.
   Players connect peer to peer with WebRTC (PeerJS). The free PeerJS server only introduces the two
   browsers; game data then goes directly between them. The host runs the match; guests send inputs.

   Safety:
   - Rooms have a random 8-character code (about 850 billion combinations), shared only by the host.
   - Nobody gets in without the host pressing Allow. Until then the host ignores everything they send.
   - The room is closed once a match starts or every seat is taken; the host can also lock it.
   - Every message is checked: known types only, plain numbers and short strings, and a rate limit.
     Names are cleaned and only ever drawn as text, never as HTML.
   - Guests only send button presses; the host decides what happens, so a guest can't fake the score. */
(function (root) {
  const ALPHA = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
  let PREFIX = "tds-nightspike-";
  let PROTO = 5;
  /* which input bits are held buttons (repeated while nothing new arrives) and which are one-off presses (never lost) */
  let HELD = 2175, PRESS = 1920;

  function newCode() {
    const a = new Uint32Array(8); crypto.getRandomValues(a);
    return [...a].map(v => ALPHA[v % ALPHA.length]).join("");
  }
  const cleanCode = s => String(s || "").toUpperCase().replace(/[^0-9A-Z]/g, "").replace(/[01IOL]/g, "").slice(0, 8);
  const fmtCode = c => c.slice(0, 4) + "-" + c.slice(4);
  function cleanName(s) {
    const t = String(s == null ? "" : s).normalize("NFKC").replace(/[\u0000-\u001f\u007f-\u009f​-‏‪-‮⁦-⁩]/g, "").trim().slice(0, 14);
    return t || "Player";
  }
  const num = (v, lo, hi) => typeof v === "number" && isFinite(v) && v >= lo && v <= hi;

  /* ---------- transports ---------- */
  /* Local test transport: tabs of the same browser talk over BroadcastChannel, with optional fake lag.
     Only switched on for localhost (?net=local&lag=120), so it can't be used on the live site. */
  const DEV = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  const QS = new URLSearchParams(location.search);
  function localTransport() {
    const lag = +QS.get("lag") || 0, jit = +QS.get("jit") || 0;
    const ch = new BroadcastChannel("tds-nightspike-local");
    const later = f => setTimeout(f, Math.max(0, lag / 2 + (Math.random() - .5) * jit));
    function Emitter() { const h = {}; return { on(e, f) { (h[e] = h[e] || []).push(f); return this }, emit(e, ...a) { (h[e] || []).forEach(f => f(...a)) } } }
    return function LocalPeer(id) {
      const me = Emitter(), conns = new Map();
      id = id || "guest-" + newCode();
      me.id = id;
      function mkConn(cid, remote) {
        const c = Emitter(); c.peer = remote; c.open = false;
        const post = msg => { try { ch.postMessage(msg) } catch (_) {} };
        c.send = d => { const s = JSON.stringify(d); later(() => post({ to: remote, from: id, cid, k: "d", s })) };
        c.close = () => { if (!conns.has(cid)) return; conns.delete(cid); post({ to: remote, from: id, cid, k: "x" }); c.emit("close") };
        conns.set(cid, c); return c;
      }
      ch.onmessage = ({ data: m }) => {
        if (m.to !== id) return;
        if (m.k === "c") { if (me.off) return; const c = mkConn(m.cid, m.from); ch.postMessage({ to: m.from, from: id, cid: m.cid, k: "a" }); me.emit("connection", c); setTimeout(() => { c.open = true; c.emit("open") }) }
        else { const c = conns.get(m.cid); if (!c) return;
          if (m.k === "a") { c.open = true; c.emit("open") }
          if (m.k === "d") c.emit("data", JSON.parse(m.s));
          if (m.k === "x") { conns.delete(m.cid); c.emit("close") } }
      };
      me.connect = remote => { const cid = newCode() + newCode(), c = mkConn(cid, remote); ch.postMessage({ to: remote, from: id, cid, k: "c" });
        setTimeout(() => { if (!c.open) me.emit("error", { type: "peer-unavailable" }) }, 3000); return c };
      me.disconnect = () => { me.off = true };   /* like PeerJS: stop taking new connections, keep the open ones */
      me.destroy = () => { for (const c of [...conns.values()]) c.close(); ch.close() };
      setTimeout(() => me.emit("open", id));
      return me;
    };
  }
  function makePeer(id) {
    if (DEV && QS.get("net") === "local") return localTransport()(id);
    if (!root.Peer) throw new Error("PeerJS failed to load");
    const opts = { debug: 0 };
    /* a local PeerJS server, for testing only */
    if (DEV && QS.get("peerhost")) { const [h, p] = QS.get("peerhost").split(":"); Object.assign(opts, { host: h, port: +p || 9000, path: "/", secure: false }) }
    return id ? new root.Peer(id, opts) : new root.Peer(opts);
  }

  /* ---------- host ---------- */
  function Host(o) {
    /* o: {name, onOpen(code), onRequest(guest), onChange(), onInput(), onError(msg), onGone(guest)} */
    const H = { code: null, guests: new Map(), locked: false, inGame: false, blocked: new Set(), peer: null, peers: [], closed: false, declines: [] };
    let tries = 0;
    function open() {
      H.code = newCode();
      const peer = H.peer = makePeer(PREFIX + H.code); H.peers.push(peer);
      peer.on("open", () => o.onOpen(H.code));
      peer.on("error", e => {
        if (e && e.type === "unavailable-id" && tries++ < 4) { peer.destroy(); open(); return }
        o.onError(errText(e));
      });
      peer.on("disconnected", () => { if (!H.closed && !H.inGame) try { peer.reconnect() } catch (_) {} });
      peer.on("connection", conn => accept(conn));
    }
    function accept(conn) {
      const g = { id: newCode(), conn, name: "?", state: "new", seat: -1, q: [], last: 0, ack: 0, rtt: 0, n: 0, t0: performance.now(), lastSeen: performance.now() };
      const pending = [...H.guests.values()].filter(x => x.state === "pending").length;
      const refuse = why => { H.guests.delete(g.id); try { conn.send({ t: "no", why }) } catch (_) {} setTimeout(() => conn.close(), 300) };
      H.guests.set(g.id, g);
      conn.on("open", () => {
        if (H.blocked.has(conn.peer)) return refuse("The host declined.");
        if (H.locked || H.inGame) return refuse(H.inGame ? "A game is already running." : "The room is locked.");
        if (H.full && H.full()) return refuse("The room is full.");
        if (pending >= 3) return refuse("The host is busy, try again.");
        /* the guest must say hello within 5 s */
        g.helloTimer = setTimeout(() => { if (g.state === "new") drop(g, "") }, 5000);
      });
      conn.on("data", d => onData(g, d));
      conn.on("close", () => { if (H.guests.has(g.id)) { H.guests.delete(g.id); clearTimeout(g.reqTimer); o.onGone(g) } });
      conn.on("error", () => {});
    }
    function onData(g, d) {
      if (!H.guests.has(g.id)) return;
      /* rate limit: inputs come 60 times a second; far above that is not a real player */
      const now = performance.now();
      if (now - g.t0 > 1000) { g.t0 = now; g.n = 0 }
      if (++g.n > 200) { H.blocked.add(g.conn.peer); return drop(g, "Too many messages.") }
      if (!d || typeof d !== "object" || typeof d.t !== "string") return;
      g.lastSeen = now;
      if (g.state === "new") {
        if (d.t !== "hi" || d.v !== PROTO) return drop(g, "This page is out of date, reload it.");
        clearTimeout(g.helloTimer);
        g.name = cleanName(d.n); g.state = "pending";
        g.conn.send({ t: "wait" });
        g.reqTimer = setTimeout(() => { if (g.state === "pending") decline(g, "The host didn't answer in time.") }, 60000);
        o.onRequest(g);
        return;
      }
      if (g.state !== "in") return;          // waiting guests can't do anything
      if (d.t === "i" && num(d.q, 0, 1e9) && num(d.b, 0, 4095) && num(d.v, 0, 1e9)) {
        g.q.push({ q: d.q | 0, b: d.b | 0, v: d.v | 0 });
        /* keep latency low: if inputs pile up, drop the oldest but keep their button presses */
        while (g.q.length > 6) { const x = g.q.shift(); g.q[0].b |= x.b & PRESS }
      } else if (d.t === "po" && num(d.ts, 0, 1e13)) g.rtt = g.rtt ? g.rtt * .7 + (now - d.ts) * .3 : now - d.ts;
      else if (o.onMsg) o.onMsg(g, d);   /* anything else: the cabinet checks it */
    }
    function drop(g, why) { if (why) try { g.conn.send({ t: "no", why }) } catch (_) {} H.guests.delete(g.id); clearTimeout(g.reqTimer); setTimeout(() => g.conn.close(), 300); o.onGone(g) }
    function decline(g, why) {
      H.blocked.add(g.conn.peer); drop(g, why || "The host declined.");
      /* someone hammering the door: three declines in two minutes locks the room */
      const now = Date.now(); H.declines = H.declines.filter(t => now - t < 120000); H.declines.push(now);
      if (!why && H.declines.length >= 3 && !H.locked) { H.locked = true; if (o.onAutoLock) o.onAutoLock() }
    }
    /* new code: stop listening on the old one (people already inside stay connected) */
    function rotate() { try { H.peer.disconnect() } catch (_) {} tries = 0; open() }
    function allow(g) { if (g.state !== "pending" || !H.guests.has(g.id)) return false; clearTimeout(g.reqTimer); g.state = "in"; o.onChange(); return true }
    /* one input per tick, in order; when nothing new arrived, keep holding the same buttons */
    function nextInput(g) {
      const x = g.q.shift();
      if (x) { g.ack = x.q; g.last = x.b & HELD; return { b: x.b, seen: x.v } }
      return { b: g.last, seen: 0, stale: true };
    }
    H.open = open; H.rotate = rotate; H.allow = allow; H.decline = decline; H.kick = g => drop(g, "The host removed you from the room.");
    H.nextInput = nextInput;
    H.inside = () => [...H.guests.values()].filter(g => g.state === "in");
    H.send = (g, msg) => { try { g.conn.send(msg) } catch (_) {} };
    H.broadcast = msg => { for (const g of H.inside()) H.send(g, msg) };
    H.ping = () => { const ts = performance.now(); H.broadcast({ t: "pi", ts }) };
    H.close = () => { H.closed = true; H.broadcast({ t: "no", why: "The host closed the room." }); setTimeout(() => { for (const p of H.peers) try { p.destroy() } catch (_) {} }, 300) };
    open();
    return H;
  }

  /* ---------- guest ---------- */
  function Guest(o) {
    /* o: {code, name, onWait(), onMsg(d), onClose(why), onError(msg)} */
    const G = { peer: null, conn: null, closed: false, rtt: 0 };
    const peer = G.peer = makePeer(null);
    let done = false;
    const end = why => { if (done) return; done = true; o.onClose(why); try { peer.destroy() } catch (_) {} };
    peer.on("error", e => end(errText(e, true)));
    peer.on("open", () => {
      const conn = G.conn = peer.connect(PREFIX + o.code, { reliable: true, serialization: "json" });
      const t = setTimeout(() => { if (!conn.open) end("Couldn't reach that room. Check the code, and that the host still has it open.") }, 15000);
      conn.on("open", () => { clearTimeout(t); conn.send({ t: "hi", v: PROTO, n: cleanName(o.name) }) });
      conn.on("data", d => {
        if (!d || typeof d !== "object") return;
        if (d.t === "no") return end(typeof d.why === "string" ? d.why.slice(0, 120) : "Disconnected.");
        if (d.t === "wait") return o.onWait();
        if (d.t === "pi" && num(d.ts, 0, 1e13)) { conn.send({ t: "po", ts: d.ts }); return }
        o.onMsg(d);
      });
      conn.on("close", () => end("The connection to the host closed."));
      conn.on("error", () => {});
    });
    G.send = msg => { try { if (G.conn && G.conn.open) G.conn.send(msg) } catch (_) {} };
    G.leave = () => { done = true; try { peer.destroy() } catch (_) {} };
    return G;
  }

  function errText(e, guest) {
    const t = e && e.type;
    if (t === "peer-unavailable") return "Couldn't find that room. Check the code, and that the host still has it open.";
    if (t === "browser-incompatible") return "This browser can't do online play. Try a recent Chrome, Firefox or Safari.";
    if (t === "network" || t === "server-error" || t === "socket-error" || t === "socket-closed") return "Couldn't reach the matchmaking server. Check your connection and try again.";
    if (t === "webrtc") return "The direct connection failed. Some school, work or mobile networks block it.";
    return guest ? "Connection failed." : "Couldn't open a room.";
  }

  function config(c) { if (c.prefix) PREFIX = String(c.prefix); if (c.proto) PROTO = c.proto | 0; if (c.held != null) HELD = c.held | 0; if (c.press != null) PRESS = c.press | 0 }
  root.NSNet = { Host, Guest, config, newCode, cleanCode, fmtCode, cleanName, num, DEV };
})(window);
