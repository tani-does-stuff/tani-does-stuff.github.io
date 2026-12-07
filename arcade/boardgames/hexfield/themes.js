/* Hexfield themes. The rules only know resources 0..4, tile kinds and piece kinds; a theme names and colours them,
   and its kit (optional) builds its own 3D look: kit: H => ({ backdrop, island, props, road, stall, city, robber, port }).
   Anything a kit leaves out comes from Sky Islands (board3d.js). H gives T (three.js), M (a PSX material), own (a
   material with some self-glow), dark (a darker colour), basic (an unlit material), rnd, add (add a mesh), anim (run
   something every frame) and at (where a tile's 3 props go). See EXPANSIONS.md for the plan.
   Resource colours: dark card text must stay readable on every one (contrast at least 4.5:1 against #1d140c),
   and the five must stay apart, also for colour-blind players (rescheck.py checks both).
   ui: the popup bar and accent for the game panel. exp: what each future expansion's pieces are called. */
(function (root) {
  "use strict";
  root.HexThemes = {
    sky: {
      name: "Sky Islands",
      blurb: "Islands drifting above the clouds, tied together with rope bridges.",
      res: [
        { n: "Cloudwood", i: "tree", c: "#4f9a62", d: "timber from the cloud forests" },
        { n: "Stone", i: "cube", c: "#e8834a", d: "blocks cut from quarry islands" },
        { n: "Feathers", i: "feather", c: "#9ad8f5", d: "shed by the giant sky birds" },
        { n: "Sky wheat", i: "wheat-awn", c: "#f5dd78", d: "grown on the windy terraces" },
        { n: "Crystal", i: "gem", c: "#9c8ee0", d: "mined from the crystal peaks" }
      ],
      tile: {
        wood: { n: "Cloudwood forest", c: 0x2f8a3a }, brick: { n: "Stone quarry", c: 0xf25a14 }, wool: { n: "Feather nests", c: 0x3d9ccc },
        grain: { n: "Sky wheat fields", c: 0xd6a21e }, ore: { n: "Crystal peaks", c: 0x7d9be0 }, desert: { n: "Cloud bank", c: 0xf4f6fa },
        sea: { n: "Cloud sea", c: 0x4f7ab8 }, gold: { n: "Sun-gold isle", c: 0xe8b830 }, fog: { n: "Unexplored clouds", c: 0xb8bcc4 }
      },
      piece: { road: "rope bridge", stall: "cottage", city: "airship dock" },
      pieces: { road: "rope bridges", stall: "cottages", city: "airship docks" },
      robber: "the Storm Gull", robberShort: "gull", robberIcon: "feather-pointed",
      cards: {
        knight: { n: "Sky Rider", d: "Move the Storm Gull and take a card from someone next to it. Three or more Sky Riders can earn the Sky Patrol." },
        roads: { n: "Bridge Crew", d: "Build two rope bridges for free." },
        plenty: { n: "Tailwind", d: "Take any two resources from the bank." },
        monopoly: { n: "Trade Winds", d: "Name a resource: everyone gives you all of theirs." },
        vp: { n: "Landmark", d: "Worth 1 glory. Kept hidden until you win." }
      },
      cardIcons: { knight: "shield-halved", roads: "bridge", plenty: "wind", monopoly: "tornado", vp: "landmark" },
      landmarks: ["Great Lighthouse", "Cloud Library", "Sky Garden", "Grand Aerodrome", "Wind Temple"],
      card: "Wind card", cards_: "wind cards",
      longest: "Longest Bridge", army: "Sky Patrol", vp: "glory",
      port: "dock", bank: "the bank",
      ui: { hd: "linear-gradient(#8a5a2b,#5e3a1a)", acc: "#d8641e" },
      exp: { sea: "cloud sea", ship: "airship", gold: "sun-gold isle", pirate: "Sky Pirates", goods: ["Charts", "Silk", "Coin"], attack: "the Storm", guard: "Wardens", deck: "Winds" }
    },

    /* ---------- a megacity at night: districts on pylons over a glowing undercity ---------- */
    neon: {
      name: "Neon Sprawl",
      blurb: "A rain-soaked megacity at night. Wire up districts on pylons above the undercity, dodge the Corp Drone, and become a street legend.",
      res: [
        { n: "Wire", i: "plug", c: "#ff8a3a", d: "stripped from the scrapyards" },
        { n: "Concrete", i: "cubes", c: "#a9a9b6", d: "broken out of old blocks" },
        { n: "Data", i: "database", c: "#5ce1f5", d: "skimmed off the server farms" },
        { n: "Synth", i: "flask", c: "#dcf77a", d: "grown in the vat farms" },
        { n: "Chips", i: "microchip", c: "#d46ae8", d: "printed in the fab plants" }
      ],
      tile: {
        wood: { n: "Scrapyard", c: 0x8a4a22 }, brick: { n: "Rubble blocks", c: 0x5c5c6a }, wool: { n: "Server farm", c: 0x1f5a78 },
        grain: { n: "Vat farm", c: 0x4a6a22 }, ore: { n: "Fab plant", c: 0x5a2a6a }, desert: { n: "Dead zone", c: 0x2a2630 },
        sea: { n: "Undercity", c: 0x0c0a1a }, gold: { n: "Crypto vault", c: 0xd6a21e }, fog: { n: "Dead signal", c: 0x2a2a3a }
      },
      piece: { road: "cable run", stall: "safehouse", city: "arcology" },
      pieces: { road: "cable runs", stall: "safehouses", city: "arcologies" },
      robber: "the Corp Drone", robberShort: "drone", robberIcon: "satellite",
      cards: {
        knight: { n: "Runner", d: "Move the Corp Drone and lift a card from someone next to it. Three or more Runners can earn the Runner Crew." },
        roads: { n: "Line Crew", d: "Lay two cable runs for free." },
        plenty: { n: "Black Market", d: "Take any two resources from the Exchange." },
        monopoly: { n: "Hostile Takeover", d: "Name a resource: everyone hands you all of theirs." },
        vp: { n: "Street Legend", d: "Worth 1 rep. Kept hidden until you win." }
      },
      cardIcons: { knight: "user-ninja", roads: "network-wired", plenty: "mask", monopoly: "building-circle-arrow-right", vp: "star" },
      landmarks: ["Street Legend"],
      card: "Hack", cards_: "hacks",
      longest: "Longest Network", army: "Runner Crew", vp: "rep",
      port: "fence", bank: "the Exchange",
      ui: { hd: "linear-gradient(90deg,#2a1240,#12304a)", acc: "#c042e0" },
      exp: { sea: "the undercity", ship: "drone", gold: "crypto vault", pirate: "Rogue AI", goods: ["Code", "Implants", "Crypto"], attack: "the Corp Sweep", guard: "Netrunners", deck: "News Feed" },
      kit: H => {
        const { T, M, own, basic, add, at } = H, rnd = H.rnd;
        const glow = c => basic(c);
        return {
          backdrop(g, sw, sd) {
            const F = H.floor, R0 = H.edge - .1;
            add(g, new T.CylinderGeometry(R0, R0, .04, 24), own(0x120e24, .4), 0, F + .02, 0);
            /* glowing street grid of the undercity, inside the table's edge */
            for (let i = -5; i <= 5; i++) {
              const o = i * R0 / 6, len = 2 * Math.sqrt(Math.max(0, R0 * R0 - o * o)) * .95;
              add(g, new T.BoxGeometry(.05, .02, len), glow(i % 3 ? 0x2a6aa0 : 0xc042e0), o, F + .05, 0);
              add(g, new T.BoxGeometry(len, .02, .05), glow(i % 3 ? 0x2a6aa0 : 0x5ce1f5), 0, F + .05, o);
            }
            /* towers around and under the board, with lit window strips */
            for (let i = 0; i < 46; i++) {
              const a = rnd() * Math.PI * 2, r = .35 + rnd() * .9, h = .4 + rnd() * .9, w = .3 + rnd() * .5;   /* tops stay well under the board */
              const [x, z] = H.spot(a, r, sw, sd, w), tw = add(g, new T.BoxGeometry(w, h, w), own(0x1c1830, .3), x, F + h / 2, z);
              const c = [0xff4fd8, 0x5ce1f5, 0xffb03a][i % 3];
              for (let k = 0; k < 3; k++) if (rnd() < .7) add(g, new T.BoxGeometry(w + .02, .04, w + .02), glow(c), x, F + h * (.3 + k * .25), z);
              tw.rotation.y = rnd();
            }
          },
          island(isl, col) {
            add(isl, new T.CylinderGeometry(.97, .97, .22, 6), own(col, .2));
            add(isl, new T.CylinderGeometry(.99, .99, .05, 6), glow(0x5ce1f5), 0, -.12, 0);
            add(isl, new T.CylinderGeometry(.75, .6, .3, 6), own(0x24202e, .2), 0, -.3, 0);
            add(isl, new T.CylinderGeometry(.14, .14, -.45 - H.floor, 6), own(0x302a3c, .2), 0, (H.floor - .45) / 2, 0);   /* a pylon down to the table */
          },
          props(isl, t) {
            for (let k = 0; k < 3; k++) {
              const [x, z] = at(k);
              if (t === "wood") { const s = add(isl, new T.CylinderGeometry(.14, .14, .12, 10), own(0xd06a2a, .35), x, .22, z); s.rotation.x = Math.PI / 2; s.rotation.z = rnd() * 3; add(isl, new T.CylinderGeometry(.06, .06, .14, 6), M(0x3a2a1a), x, .22, z).rotation.x = Math.PI / 2 }
              else if (t === "brick") { for (let j = 0; j < 3; j++) add(isl, new T.BoxGeometry(.26 - j * .04, .07, .16), M(0x9a9aa8), x, .15 + j * .075, z).rotation.y = rnd() * .5 }
              else if (t === "wool") { add(isl, new T.BoxGeometry(.16, .4, .14), M(0x1a1e28), x, .31, z); for (let j = 0; j < 4; j++) add(isl, new T.BoxGeometry(.17, .025, .15), glow(j % 2 ? 0x5ce1f5 : 0x2ac0ff), x, .17 + j * .08, z) }
              else if (t === "grain") { add(isl, new T.CylinderGeometry(.12, .12, .3, 8), own(0xa8e060, .6), x, .26, z); add(isl, new T.CylinderGeometry(.13, .13, .04, 8), M(0x3a3a44), x, .42, z) }
              else if (t === "ore") { add(isl, new T.BoxGeometry(.2, .32, .2), M(0x2a2236), x, .27, z); add(isl, new T.BoxGeometry(.22, .04, .22), glow(0xff4fd8), x, .45, z); add(isl, new T.CylinderGeometry(.01, .01, .25, 4), M(0x888899), x, .6, z) }
              else { add(isl, new T.IcosahedronGeometry(.14, 0), M(0x3a3640), x, .2, z).scale.set(1.3, .6, 1); if (k === 0) add(isl, new T.BoxGeometry(.24, .1, .03), glow(0xff3a5a), x, .36, z).rotation.z = .5 }
            }
          },
          road(c) { const g = new T.Group(); add(g, new T.BoxGeometry(.78, .05, .1), M(0x14121c)); add(g, new T.BoxGeometry(.76, .04, .06), own(c, .9), 0, .04, 0); return g },
          stall(c) {
            const g = new T.Group();
            add(g, new T.BoxGeometry(.4, .04, .4), M(0x14121c), 0, .02, 0);
            add(g, new T.BoxGeometry(.3, .3, .3), own(c, .35), 0, .19, 0);
            add(g, new T.BoxGeometry(.32, .04, .32), glow(c), 0, .36, 0);
            add(g, new T.CylinderGeometry(.008, .008, .2, 4), M(0xaaaaaa), .1, .48, .1);
            return g;
          },
          city(c) {
            const g = new T.Group();
            add(g, new T.BoxGeometry(.5, .04, .5), M(0x14121c), 0, .02, 0);
            [[.42, .3, .19], [.32, .3, .49], [.2, .28, .78]].forEach(([w, h, y]) => { add(g, new T.BoxGeometry(w, h, w), own(c, .35), 0, y, 0); add(g, new T.BoxGeometry(w + .02, .03, w + .02), glow(c), 0, y + h / 2, 0) });
            add(g, new T.CylinderGeometry(.01, .01, .3, 4), M(0xcccccc), 0, 1.07, 0);
            return g;
          },
          robber() {
            const g = new T.Group();
            add(g, new T.BoxGeometry(.3, .08, .3), M(0x22222a));
            add(g, new T.BoxGeometry(.08, .05, .08), glow(0xff2a3a), .15, -.02, 0);
            const rot = [[-1, -1], [-1, 1], [1, -1], [1, 1]].map(([a, b]) => add(g, new T.BoxGeometry(.28, .01, .04), M(0x888899), a * .2, .06, b * .2));
            const beam = add(g, new T.ConeGeometry(.55, 1, 12, 1, true), basic(0xfff3a0, { transparent: true, opacity: .16, depthWrite: false }), 0, -.5, 0);
            g.y = .95;
            g.tick = (now, dt) => { g.position.y = g.y + Math.sin(now / 300) * .04; g.rotation.y = Math.sin(now / 900) * .6; rot.forEach(r => { r.rotation.y += dt * 40 }); beam.material.opacity = .13 + Math.sin(now / 200) * .04 };
            return g;
          },
          /* Far Reaches: the undercity (sea), drones (ships), the Rogue AI (the sea robber) */
          sea(isl) {
            add(isl, new T.CylinderGeometry(.97, .97, .04, 6), own(0x0c0a1a, .3), 0, -.14, 0);
            add(isl, new T.CylinderGeometry(.9, .9, .02, 6), glow(0x1a3a6a), 0, -.11, 0);
            for (const a of [0, Math.PI / 3, -Math.PI / 3]) add(isl, new T.BoxGeometry(1.5, .015, .03), glow(0x2a6aa0), 0, -.09, 0).rotation.y = a;
          },
          ship(c) {
            const g = new T.Group();
            add(g, new T.BoxGeometry(.16, .07, .16), M(0x1c1830), 0, .26, 0);
            add(g, new T.BoxGeometry(.17, .02, .17), glow(c), 0, .3, 0);
            const rot = [[-1, -1], [-1, 1], [1, -1], [1, 1]].map(([a, b]) => add(g, new T.BoxGeometry(.14, .01, .03), glow(c), a * .13, .31, b * .13));
            add(g, new T.BoxGeometry(.03, .1, .03), glow(0xfff3a0), 0, .18, 0);
            const ph = rnd() * 6; g.tick = (now, dt) => { g.position.y = g.y0 + Math.sin(now / 350 + ph) * .03; rot.forEach(r => { r.rotation.y += dt * 30 }) };
            return g;
          },
          pirate() {
            const g = new T.Group();
            const core = add(g, new T.OctahedronGeometry(.3, 0), glow(0xff2a3a), 0, .5, 0);
            const ring = add(g, new T.TorusGeometry(.42, .03, 4, 12), glow(0xff8a3a), 0, .5, 0); ring.rotation.x = Math.PI / 2;
            g.y = .3; g.tick = (now, dt) => { g.position.y = g.y + Math.sin(now / 300) * .05; core.rotation.y += dt * 1.6; ring.rotation.z += dt * .8 };
            return g;
          },
          fog(isl) { add(isl, new T.CylinderGeometry(.97, .97, .1, 6), own(0x2a2a3a, .3), 0, -.06, 0); for (let k = 0; k < 6; k++) add(isl, new T.BoxGeometry(.08, .02, .5), glow(k % 2 ? 0x3a3a5a : 0x5a5a7a), (k - 2.5) * .22, .01, 0) },
          port(dock, col, nx, nz) {
            add(dock, new T.BoxGeometry(.75, .04, .18), M(0x22202a), -nx * .38, .05, -nz * .38).rotation.y = -Math.atan2(nz, nx);
            add(dock, new T.CylinderGeometry(.025, .025, .7, 4), M(0x555566), 0, .4, 0);
            add(dock, new T.BoxGeometry(.42, .2, .05), basic(col), 0, .8, 0).rotation.y = -Math.atan2(nz, nx) + Math.PI / 2;
            return 1.15;
          }
        };
      }
    },

    /* ---------- an alien planet turned into one giant factory: resource nodes, miners, conveyor belts ---------- */
    foundry: {
      name: "Planet Foundry",
      blurb: "You've been dropped on an alien world with a quota to hit. Put miners on the resource nodes, run conveyor belts between outposts, build factories, and keep the Nest Crab off your production line.",
      res: [
        { n: "Iron Ore", i: "mountain", c: "#7f9fd6", d: "drilled out of iron nodes" },
        { n: "Limestone", i: "cubes-stacked", c: "#efe4c0", d: "cut from the pale quarries, for concrete" },
        { n: "Copper Ore", i: "coins", c: "#e07a40", d: "drilled out of copper nodes, for wire" },
        { n: "Biomass", i: "seedling", c: "#c9ef7a", d: "chopped from the alien flora, for fuel" },
        { n: "Quartz", i: "gem", c: "#f2a2e2", d: "cracked out of crystal caves" }
      ],
      tile: {
        wood: { n: "Iron node", c: 0x4a5a7a }, brick: { n: "Limestone quarry", c: 0xb8ae90 }, wool: { n: "Copper node", c: 0x8a4a2a },
        grain: { n: "Alien jungle", c: 0x3a7a3a }, ore: { n: "Quartz cave", c: 0x7a4a7a }, desert: { n: "Crash site", c: 0x5a5048 },
        sea: { n: "Acid lake", c: 0x1fa889 }, gold: { n: "Anomaly", c: 0xc8a8ff }, fog: { n: "Uncharted", c: 0xb8bcc4 }
      },
      piece: { road: "conveyor belt", stall: "outpost", city: "factory" },
      pieces: { road: "conveyor belts", stall: "outposts", city: "factories" },
      robber: "the Nest Crab", robberShort: "crab", robberIcon: "bug",
      cards: {
        knight: { n: "Security Bot", d: "Move the Nest Crab and take a card from someone next to it. Three or more Security Bots can earn the Security Detail." },
        roads: { n: "Belt Crew", d: "Build two conveyor belts for free." },
        plenty: { n: "Supply Drop", d: "Take any two resources from HQ." },
        monopoly: { n: "Corporate Audit", d: "Name a resource: everyone hands you all of theirs." },
        vp: { n: "Employee of the Month", d: "Worth 1 quota point. Kept hidden until you win." }
      },
      cardIcons: { knight: "robot", roads: "arrows-left-right", plenty: "parachute-box", monopoly: "file-invoice", vp: "award" },
      landmarks: ["Employee of the Month", "Perfect Ratio", "Zero Waste Award", "Tidy Belts Commendation", "Overclock Medal"],
      card: "Memo", cards_: "memos",
      longest: "Longest Belt", army: "Security Detail", vp: "quota",
      port: "freight station", bank: "HQ",
      ui: { hd: "linear-gradient(#3a3630,#1e1c18)", acc: "#e8841e", stripe: true },
      exp: { sea: "acid lakes", ship: "freight barge", gold: "anomaly", pirate: "the Swarm", goods: ["Frames", "Wire", "Circuits"], attack: "the Swarm", guard: "Security Bots", deck: "Ticker Tape" },
      kit: H => {
        const { T, M, own, basic, add, at, anim } = H, rnd = H.rnd;
        const ORANGE = 0xf08a20, STEEL = 0x6a6e78;
        /* a miner on a node: an orange machine whose drill spins */
        function miner(isl, x, z) {
          add(isl, new T.BoxGeometry(.2, .16, .2), M(0x8a8e98), x, .22, z);
          add(isl, new T.BoxGeometry(.21, .035, .21), own(ORANGE, .35), x, .27, z);
          add(isl, new T.BoxGeometry(.06, .2, .06), M(STEEL), x, .4, z);
          const d = add(isl, new T.ConeGeometry(.07, .16, 6), M(0xc8ccd4), x, .1, z); d.rotation.x = Math.PI;
          const fan = add(isl, new T.BoxGeometry(.18, .02, .04), M(0x2a2620), x, .51, z);
          anim((now, dt) => { fan.rotation.y += dt * 6; d.rotation.y += dt * 9 });
        }
        return {
          backdrop(g, sw, sd) {
            /* alien ground far below, with giant plants and glowing mushrooms */
            const F = H.floor, R0 = H.edge - .1;
            add(g, new T.CylinderGeometry(R0, R0, .04, 24), own(0x23402c, .3), 0, F + .02, 0);
            for (let i = 0; i < 30; i++) {
              const a = rnd() * Math.PI * 2, r = .35 + rnd() * .9, h = .5 + rnd() * .8, [x, z] = H.spot(a, r, sw, sd, .6);
              add(g, new T.CylinderGeometry(.06, .1, h, 5), M(0x6a5a3a), x, F + h / 2, z);
              const cap = add(g, new T.SphereGeometry(.35 + rnd() * .3, 7, 5), own(rnd() < .5 ? 0x3ad0a0 : 0xa05ae0, .5), x, F + h, z); cap.scale.y = .35; cap.scale.x = cap.scale.z = .8;
            }
            /* a giant pipeline running under the board */
            for (let i = 0; i < 8; i++) add(g, new T.CylinderGeometry(.12, .12, sw * .5, 8), own(0xd8d0c0, .3), -sw * .4 + i * sw * .11, F + .4, (i % 2 ? .3 : -.3) * sd).rotation.z = Math.PI / 2;
          },
          island(isl, col) {
            /* a concrete foundation on steel legs, the node's ground in the middle */
            add(isl, new T.CylinderGeometry(.97, .97, .16, 6), own(0xb6b0a2, .25), 0, -.02, 0);
            add(isl, new T.CylinderGeometry(.84, .84, .06, 6), own(col, .35), 0, .08, 0);
            for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3, L = -.1 - H.floor; add(isl, new T.BoxGeometry(.08, L, .08), M(STEEL), Math.cos(a) * .7, -.1 - L / 2, Math.sin(a) * .7) }   /* legs down to the table */
            add(isl, new T.CylinderGeometry(.99, .99, .04, 6), basic(0xf0c020), 0, -.11, 0);
          },
          props(isl, t) {
            const rock = (x, z, c, glowK) => { const m = add(isl, new T.IcosahedronGeometry(.14, 0), glowK ? own(c, glowK) : M(c), x, .17, z); m.scale.set(1.2, .7, 1); m.rotation.y = rnd() * 3; return m };
            for (let k = 0; k < 3; k++) {
              const [x, z] = at(k);
              if (t === "wood") { rock(x, z, 0x8a98b8); rock(x + .1, z + .05, 0x6a7a98); if (k === 0) miner(isl, x * .5, z * .5) }
              else if (t === "brick") { for (let j = 0; j < 2; j++) add(isl, new T.BoxGeometry(.2, .1, .16), M(0xe6dcc0), x + j * .05, .16 + j * .1, z).rotation.y = rnd() }
              else if (t === "wool") { rock(x, z, 0xc8703a); add(isl, new T.SphereGeometry(.04, 5, 4), own(0x3ad0a0, .5), x + .06, .24, z); if (k === 0) miner(isl, x * .5, z * .5) }
              else if (t === "grain") { for (let j = 0; j < 3; j++) { const f = add(isl, new T.ConeGeometry(.05, .3, 4), own(0x9ad84a, .35), x + (j - 1) * .07, .26, z); f.rotation.z = (j - 1) * .5 } }
              else if (t === "ore") { for (let j = 0; j < 2; j++) { const c = add(isl, new T.ConeGeometry(.07, .34, 5), own(0xf2a2e2, .45), x + j * .08, .28, z); c.rotation.z = (j - .5) * .6 } }
              else { if (k === 0) { const pod = add(isl, new T.CylinderGeometry(.14, .18, .3, 6), own(0xe8e4dc, .2), x, .2, z); pod.rotation.z = .9; add(isl, new T.BoxGeometry(.1, .1, .1), own(ORANGE, .4), x + .1, .1, z) } else rock(x, z, 0x4a443e) }
            }
          },
          /* a conveyor belt in the owner's colour, with crates riding along it */
          road(c) {
            const g = new T.Group();
            add(g, new T.BoxGeometry(.8, .06, .2), M(0x34363c));
            add(g, new T.BoxGeometry(.78, .025, .15), own(c, .45), 0, .04, 0);
            for (const s of [-1, 1]) add(g, new T.BoxGeometry(.8, .05, .025), M(0xf0c020), 0, .045, s * .1);
            const crate = add(g, new T.BoxGeometry(.08, .07, .08), own(0xe8c080, .3), 0, .09, 0);
            const off = Math.random() * 10;
            g.tick = now => { crate.position.x = ((now / 1600 + off) % 1) * .7 - .35 };
            return g;
          },
          stall(c) {
            const g = new T.Group();
            add(g, new T.BoxGeometry(.42, .05, .42), M(0x8a8478), 0, .025, 0);
            add(g, new T.BoxGeometry(.32, .24, .32), own(c, .35), 0, .17, 0);
            add(g, new T.BoxGeometry(.34, .04, .34), M(0xf0c020), 0, .31, 0);
            add(g, new T.CylinderGeometry(.04, .04, .18, 6), M(STEEL), .1, .42, .1);
            return g;
          },
          city(c) {
            const g = new T.Group();
            add(g, new T.BoxGeometry(.56, .05, .5), M(0x8a8478), 0, .025, 0);
            add(g, new T.BoxGeometry(.48, .34, .42), own(c, .35), 0, .22, 0);
            for (let i = 0; i < 3; i++) { const t = add(g, new T.BoxGeometry(.16, .1, .42), own(H.dark(c), .3), -.16 + i * .16, .43, 0); t.rotation.z = .5 }
            const smoke = [];
            for (const x of [-.15, .15]) { add(g, new T.CylinderGeometry(.04, .05, .36, 6), M(STEEL), x, .58, .14); smoke.push(add(g, new T.SphereGeometry(.06, 5, 4), basic(0xd8d4cc, { transparent: true, opacity: .7 }), x, .8, .14)) }
            const off = Math.random() * 10;
            g.tick = now => smoke.forEach((s, i) => { const u = ((now / 1400 + off + i * .5) % 1); s.position.y = .8 + u * .35; s.scale.setScalar(.6 + u * 1.4); s.material.opacity = .7 * (1 - u) });
            return g;
          },
          robber() {
            /* the Nest Crab sits on the tile and shuffles */
            const g = new T.Group();
            add(g, new T.SphereGeometry(.24, 8, 6), own(0xa03a5a, .3), 0, .12, 0).scale.set(1.3, .6, 1);
            const legs = [];
            for (let i = 0; i < 6; i++) { const s = i < 3 ? -1 : 1, l = add(g, new T.BoxGeometry(.04, .04, .26), M(0x6a2a3e), (i % 3 - 1) * .14, .06, s * .24); l.rotation.x = s * .5; legs.push(l) }
            for (const s of [-1, 1]) { add(g, new T.BoxGeometry(.12, .07, .08), own(0xd04a6a, .3), .3, .14, s * .14); add(g, new T.SphereGeometry(.035, 5, 4), basic(0x80ffb0), .2, .26, s * .07) }
            g.y = .2;
            g.tick = now => { g.position.y = g.y + Math.abs(Math.sin(now / 160)) * .02; g.rotation.y = Math.sin(now / 700) * .5; legs.forEach((l, i) => { l.rotation.y = Math.sin(now / 90 + i) * .35 }) };
            return g;
          },
          /* Far Reaches: acid lakes (sea), freight barges (ships), the Swarm (the sea robber) */
          sea(isl) {
            add(isl, new T.CylinderGeometry(.97, .97, .06, 6), own(0x3a6a2a, .2), 0, -.16, 0);
            add(isl, new T.CylinderGeometry(.88, .88, .04, 6), own(0x1fa889, .55), 0, -.12, 0);
            for (let k = 0; k < 3; k++) { const [x, z] = H.at(k); add(isl, new T.SphereGeometry(.05 + rnd() * .04, 5, 4), own(0xc8ff7a, .8), x * .7, -.08, z * .7) }
          },
          ship(c) {
            const g = new T.Group();
            add(g, new T.BoxGeometry(.46, .08, .2), own(c, .35), 0, .06, 0);
            add(g, new T.BoxGeometry(.48, .03, .22), M(0x2a2a30), 0, .02, 0);
            add(g, new T.BoxGeometry(.12, .1, .12), M(0xd6a21e), -.1, .15, 0); add(g, new T.BoxGeometry(.12, .1, .12), M(0x8a8a90), .06, .15, 0);
            add(g, new T.BoxGeometry(.06, .14, .1), own(H.dark(c), .3), .18, .17, 0);
            return g;
          },
          pirate() {
            const g = new T.Group(), bugs = [];
            for (let k = 0; k < 6; k++) bugs.push(add(g, new T.SphereGeometry(.09, 5, 4), M(0x3a1a4a), 0, 0, 0));
            add(g, new T.SphereGeometry(.14, 6, 5), own(0x8a2ac0, .6), 0, .45, 0);
            g.y = .1; g.tick = (now) => { g.position.y = g.y; bugs.forEach((b, i) => { const a = now / 500 + i * Math.PI / 3; b.position.set(Math.cos(a) * .4, .35 + Math.sin(now / 200 + i) * .08, Math.sin(a) * .4) }) };
            return g;
          },
          port(dock, col, nx, nz) {
            const a = -Math.atan2(nz, nx);
            add(dock, new T.BoxGeometry(.75, .05, .26), M(0x8a8478), -nx * .38, .05, -nz * .38).rotation.y = a;
            add(dock, new T.BoxGeometry(.4, .05, .4), M(0x8a8478), 0, .06, 0);
            add(dock, new T.BoxGeometry(.34, .22, .2), own(col, .35), 0, .2, 0).rotation.y = a;
            add(dock, new T.BoxGeometry(.05, .6, .05), M(0xf0c020), .18, .35, .18);
            return 1.0;
          }
        };
      }
    },

    /* ---------- a frontier boomtown of gunsmiths, outlaws and dust ---------- */
    gunsmoke: {
      name: "Gunsmoke Gulch",
      blurb: "A frontier boomtown on the mesas. Cut walnut for gunstocks, mix powder, forge steel, and keep the Outlaw Gang off your claim.",
      res: [
        { n: "Walnut", i: "tree", c: "#5a9a70", d: "cut in the groves, for gunstocks and cabins" },
        { n: "Adobe", i: "cubes", c: "#e08055", d: "sun-baked bricks from the clay flats" },
        { n: "Leather", i: "cow", c: "#f5d98a", d: "from the cattle ranches" },
        { n: "Powder", i: "bomb", c: "#f4f1ea", d: "mixed from the saltpetre flats" },
        { n: "Steel", i: "hammer", c: "#9ab0f0", d: "forged from the mountain mines" }
      ],
      tile: {
        wood: { n: "Walnut grove", c: 0x3f7a3a }, brick: { n: "Clay flats", c: 0xc0502a }, wool: { n: "Cattle ranch", c: 0xd8b84a },
        grain: { n: "Saltpetre flats", c: 0xf0ece0 }, ore: { n: "Mountain mine", c: 0x56607e }, desert: { n: "Badlands", c: 0x7a5440 },
        sea: { n: "Open prairie", c: 0x7d8f4e }, gold: { n: "Gold seam", c: 0xe8b830 }, fog: { n: "Uncharted territory", c: 0xc8bca0 }
      },
      piece: { road: "trail", stall: "homestead", city: "boomtown" },
      pieces: { road: "trails", stall: "homesteads", city: "boomtowns" },
      robber: "the Outlaw Gang", robberShort: "outlaws", robberIcon: "hat-cowboy",
      cards: {
        knight: { n: "Deputy", d: "Run the Outlaw Gang off and take a card from someone next to where they land. Three or more Deputies can earn the Posse." },
        roads: { n: "Trailblazers", d: "Blaze two trails for free." },
        plenty: { n: "Supply Wagon", d: "Take any two resources from the General Store." },
        monopoly: { n: "Gold Rush", d: "Name a resource: everyone hands you all of theirs." },
        vp: { n: "Wanted Poster", d: "Worth 1 renown. Kept hidden until you win." }
      },
      cardIcons: { knight: "star", roads: "route", plenty: "truck-ramp-box", monopoly: "coins", vp: "scroll" },
      landmarks: ["Wanted Poster"],
      card: "Telegram", cards_: "telegrams",
      longest: "Longest Trail", army: "Posse", vp: "renown",
      port: "trading post", bank: "the General Store",
      ui: { hd: "linear-gradient(#a0522d,#5e2e14)", acc: "#c0562a" },
      exp: { sea: "open prairie", ship: "stagecoach", gold: "gold seam", pirate: "Bandit Riders", goods: ["Rifles", "Saddles", "Silver"], attack: "the Outlaw Raid", guard: "Deputies", deck: "Telegraph" },
      kit: H => {
        const { T, M, own, add, at } = H, rnd = H.rnd;
        const WOOD = 0x6a4220;
        const cactus = (p, x, y, z, s) => { add(p, new T.CylinderGeometry(.05 * s, .06 * s, .4 * s, 6), M(0x4a8a4a), x, y + .2 * s, z); for (const d of [-1, 1]) { add(p, new T.CylinderGeometry(.03 * s, .03 * s, .14 * s, 5), M(0x4a8a4a), x + d * .08 * s, y + .26 * s, z); add(p, new T.BoxGeometry(.08 * s, .03 * s, .03 * s), M(0x4a8a4a), x + d * .04 * s, y + .19 * s, z) } };
        return {
          backdrop(g, sw, sd) {
            const F = H.floor, R0 = H.edge - .1;
            add(g, new T.CylinderGeometry(R0, R0, .04, 24), own(0x9a6a3a, .2), 0, F + .02, 0);
            /* mesas and cacti on the desert floor */
            for (let i = 0; i < 9; i++) {
              const a = rnd() * Math.PI * 2, r = .7 + rnd() * .4, h = .3 + rnd() * .4, w = .3 + rnd() * .35, [x, z] = H.spot(a, r, sw, sd, w * 1.3);
              add(g, new T.CylinderGeometry(w, w * 1.25, h, 7), own(0x9a4a2a, .15), x, F + h / 2, z);
              add(g, new T.CylinderGeometry(w * 1.02, w * 1.02, .05, 7), own(0xc0703a, .2), x, F + h * .6, z);
            }
            for (let i = 0; i < 24; i++) { const a = rnd() * Math.PI * 2, r = .3 + rnd() * .8, [x, z] = H.spot(a, r, sw, sd, .4); cactus(g, x, F, z, 1 + rnd() * .6) }
          },
          island(isl, col) {
            /* a mesa: the tile on a column of banded red rock */
            add(isl, new T.CylinderGeometry(.97, .97, .2, 6), own(col, .3));
            add(isl, new T.CylinderGeometry(.95, .78, .9, 6), M(0xa84e2c), 0, -.55, 0);
            add(isl, new T.CylinderGeometry(.92, .9, .08, 6), M(0xd8884a), 0, -.35, 0);
          },
          props(isl, t) {
            for (let k = 0; k < 3; k++) {
              const [x, z] = at(k);
              if (t === "wood") { add(isl, new T.CylinderGeometry(.03, .04, .18, 5), M(WOOD), x, .19, z); add(isl, new T.SphereGeometry(.15, 6, 5), M(0x3a7a3a), x, .36, z).scale.y = .8 }
              else if (t === "brick") { add(isl, new T.BoxGeometry(.24, .14, .2), M(0xe0905a), x, .17, z); add(isl, new T.BoxGeometry(.06, .04, .02), M(0x3a2a1a), x, .17, z + .1) }
              else if (t === "wool") { add(isl, new T.BoxGeometry(.2, .1, .1), M(k % 2 ? 0x5a3a22 : 0xf0e8dc), x, .2, z); add(isl, new T.BoxGeometry(.07, .07, .07), M(0x4a2a14), x + .12, .23, z); for (const d of [-1, 1]) add(isl, new T.BoxGeometry(.03, .06, .03), M(0x3a2414), x + d * .07, .12, z) }
              else if (t === "grain") { if (k === 0) { add(isl, new T.CylinderGeometry(.08, .09, .16, 8), M(WOOD), x, .18, z); add(isl, new T.CylinderGeometry(.091, .091, .025, 8), M(0xc0392b), x, .18, z) } else add(isl, new T.ConeGeometry(.15, .14, 6), own(0xf4f1ea, .25), x, .17, z) }
              else if (t === "ore") { if (k === 0) { add(isl, new T.BoxGeometry(.26, .22, .12), M(0x2a2420), x, .21, z); add(isl, new T.BoxGeometry(.3, .04, .14), M(WOOD), x, .33, z); for (const d of [-1, 1]) add(isl, new T.BoxGeometry(.04, .22, .14), M(WOOD), x + d * .13, .21, z) } else add(isl, new T.IcosahedronGeometry(.13, 0), M(0x7a8098), x, .17, z).scale.y = .7 }
              else { if (k === 1) cactus(isl, x, .1, z, .9); else add(isl, new T.IcosahedronGeometry(.09, 0), M(0xa07840), x, .16, z) }
            }
          },
          /* a wagon trail in the owner's colour, with two wheel ruts */
          road(c) {
            const g = new T.Group();
            add(g, new T.BoxGeometry(.78, .05, .16), own(c, .35));
            for (const s of [-1, 1]) add(g, new T.BoxGeometry(.78, .015, .025), M(0x3a2414), 0, .03, s * .045);
            for (const x of [-.36, .36]) add(g, new T.BoxGeometry(.04, .14, .04), M(WOOD), x, .07, .09);
            return g;
          },
          stall(c) {
            const g = new T.Group();
            add(g, new T.BoxGeometry(.4, .04, .4), M(0x3a2414), 0, .02, 0);
            add(g, new T.BoxGeometry(.32, .22, .28), own(c, .35), 0, .15, 0);
            const roof = add(g, new T.CylinderGeometry(.01, .22, .14, 4, 1), own(H.dark(c), .3), 0, .33, 0); roof.rotation.y = Math.PI / 4; roof.scale.z = .8;
            add(g, new T.BoxGeometry(.05, .14, .05), M(0x5a4a40), .1, .38, .08);
            return g;
          },
          city(c) {
            /* a false-front saloon and a water tower */
            const g = new T.Group();
            add(g, new T.BoxGeometry(.56, .04, .5), M(0x3a2414), 0, .02, 0);
            add(g, new T.BoxGeometry(.4, .3, .32), own(c, .35), -.04, .19, 0);
            add(g, new T.BoxGeometry(.04, .44, .38), own(H.dark(c), .3), .17, .26, 0);
            add(g, new T.BoxGeometry(.06, .02, .38), M(WOOD), .2, .12, 0);
            add(g, new T.CylinderGeometry(.09, .09, .14, 8), M(WOOD), -.14, .52, -.1);
            for (const [dx, dz] of [[-.06, -.06], [.06, -.06], [-.06, .06], [.06, .06]]) add(g, new T.BoxGeometry(.02, .3, .02), M(WOOD), -.14 + dx, .3, -.1 + dz);
            return g;
          },
          robber() {
            /* an outlaw: hat, bandana, long coat */
            const g = new T.Group();
            for (const d of [-1, 1]) add(g, new T.BoxGeometry(.06, .16, .06), M(0x2a2420), 0, .08, d * .05);
            add(g, new T.BoxGeometry(.16, .2, .2), M(0x3a2a22), 0, .26, 0);
            add(g, new T.BoxGeometry(.1, .1, .1), M(0xd8a878), 0, .41, 0);
            add(g, new T.BoxGeometry(.105, .04, .105), M(0xc0392b), 0, .38, 0);
            add(g, new T.CylinderGeometry(.13, .13, .02, 10), M(0x2a1e16), 0, .47, 0);
            add(g, new T.CylinderGeometry(.06, .07, .07, 8), M(0x2a1e16), 0, .5, 0);
            g.y = .15;
            g.tick = now => { g.rotation.y = Math.sin(now / 1100) * 1.2; g.rotation.z = Math.sin(now / 500) * .04 };
            return g;
          },
          /* Far Reaches: open prairie (sea), stagecoaches (ships), the Bandit Riders (the sea robber) */
          sea(isl) {
            add(isl, new T.CylinderGeometry(.97, .97, .06, 6), M(0x7d8f4e), 0, -.12, 0);
            for (let k = 0; k < 5; k++) { const a = rnd() * 6.28, r = rnd() * .7; add(isl, new T.ConeGeometry(.05, .14, 4), M(0x7a8a3a), Math.cos(a) * r, -.03, Math.sin(a) * r) }
          },
          ship(c) {
            const g = new T.Group();
            add(g, new T.BoxGeometry(.3, .16, .17), own(c, .35), 0, .17, 0);
            add(g, new T.BoxGeometry(.34, .03, .2), M(0x3a2414), 0, .27, 0);
            for (const [x, z] of [[-.1, -.1], [-.1, .1], [.1, -.1], [.1, .1]]) { const w = add(g, new T.CylinderGeometry(.06, .06, .02, 8), M(0x2a1a10), x, .07, z); w.rotation.x = Math.PI / 2 }
            add(g, new T.BoxGeometry(.14, .1, .06), M(0x6a4a2a), .25, .1, 0);
            return g;
          },
          pirate() {
            const g = new T.Group();
            for (const z of [-.15, .15]) {
              add(g, new T.BoxGeometry(.3, .12, .1), M(0x2a1a10), 0, .2, z);
              add(g, new T.BoxGeometry(.07, .16, .07), M(0x1a1410), 0, .34, z);
              add(g, new T.BoxGeometry(.08, .04, .08), H.basic(0xc0392b), 0, .38, z);
              add(g, new T.BoxGeometry(.16, .03, .16), M(0x1a1410), 0, .44, z);
            }
            g.y = .05; g.tick = (now, dt) => { g.position.y = g.y + Math.abs(Math.sin(now / 160)) * .03; g.rotation.y += dt * .25 };
            return g;
          },
          port(dock, col, nx, nz) {
            add(dock, new T.BoxGeometry(.75, .04, .2), M(WOOD), -nx * .38, .05, -nz * .38).rotation.y = -Math.atan2(nz, nx);
            add(dock, new T.BoxGeometry(.3, .22, .26), M(0x8a5a30), 0, .15, 0);
            add(dock, new T.CylinderGeometry(.012, .012, .5, 4), M(0x3a2414), .12, .5, 0);
            add(dock, new T.BoxGeometry(.02, .12, .18), M(col), .12, .66, .09);
            return 1.0;
          }
        };
      }
    }
  };
})(typeof window !== "undefined" ? window : globalThis);
