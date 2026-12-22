# Dev tools (not part of the site)

Setup once per session: `cd tools && npm install`, then serve the site from the repo root with
`python3 -m http.server 8765`.

| Script | What it does |
|---|---|
| `smoke.js` | Opens the main pages and a Hexfield table (3 players, all small expansions); exits 1 on page errors. Run before pushing to main. |
| `hexsim.js [games] [players] [layout] [exp,…]` | Headless Hexfield bot games: finish rate, length, rule errors, Guild Masters win rates. |
| `hexbot.js` | The Hexfield bot used by hexsim (`play(players, opts, seed)`). |
| `nmsim.js [seed] [games] [players]` | Night Market: every faction line-up played by bots, win rates. |
| `covensim.js [games] [players] [seed]` | Coven Supper: bot suppers; length, where renown comes from, seat/mood/familiar win rates, brew table. Env switches in the file header; `MODS=all` (or `MODS=ladle,hex`) turns brew tricks on. |
| `coventv.js` | Coven Supper's TV guide: plays every step of every channel, screenshots desktop + phone; exits 1 on page errors. |
| `coventable.js` | Coven Supper at the bar: host, a guest and 2 bots play a whole supper online (`?net=local`), screenshots desktop + 390px phone; exits 1 on page errors. |
| `covendraft.js [players]` | Coven Supper rough draft page: plays to round 3 and to the end, screenshots desktop + phone; exits 1 on page errors. |
| `flowshot.js tag [width] [smooth\|jagged]` | Production Line flow diagram: screenshots the whole diagram for 5 test plans (steel, aluminium, recycle loop, oil) into `out/`. Width under 640 = phone layout. |
| `maptrace.py map.png out.json [levels]` | Traces the node map's terrain (`arcade/satisfactory/terrain.json`: water, out of bounds, height levels) from a top-down map image covering the playable square. Needs scipy, scikit-image, Pillow (pip). The image isn't kept in the repo. |
| `bldsizes.py [--dry]` | Corrects building footprints in `arcade/satisfactory/buildings.json` with the sizes on the Satisfactory Wiki (needs network to satisfactory.wiki.gg). |
| `silimport.py [file.json]` | Rebuilds `arcade/satisfactory/sil-shapes.js` (machine outlines for the map's traced view) from the Satisfactory Calculator map's shapes, used with its owner's permission (needs network to static.satisfactory-calculator.com). |
| `sketchcheck.js [items] [shard/of]` | Factory sketcher (`arcade/satisfactory/sketch.js`): lays out many items on several belt tiers, manifold and balancer, and checks flow, belt limits and overlaps. `150 1/4` … `150 4/4` side by side covers every item. |
| `zfight.js [page]` | Lists near-coplanar surfaces (z-fighting) in the site's 3D scenes. `GAP=0.04` for tighter. |
| `browser.js` | Playwright helpers for new tests: `launch`, `backRoom`, `joinGuests`, `startHexGame`, `shot`. |

Screenshots and scratch output go to `tools/out/` (git-ignored).
