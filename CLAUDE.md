# tani-does-stuff.github.io

Static GitHub Pages site: a PSX-style 3D "night market" corridor (index.html) with stalls and an arcade of
cabinets. No build step, no framework: plain HTML/CSS/JS, three.js r128 from cdnjs, PeerJS for online rooms.

## Workflow (the owner's rules)
- Work on the session's branch; commit + push there. **"push to main"** = fast-forward `origin main` to HEAD
  (`git fetch origin main && git merge-base --is-ancestor origin/main HEAD && git push origin HEAD:main`).
  Only push to main when asked in that message.
- No pull requests. No model names in commits.
- Release notes = the `NEWS` array in `index.html` (newest first, `{d,a,t,x,h}`). Add one for player-facing
  features unless told "no release notes". Bug/glitch fixes: no note.
- Games are original takes on a genre (own names, rules text, art), never copies of a published game.
- Owner dislikes +/- steppers (use tap-cards), likes compact uniform UI, wants themes consistent.
- Reply style: short, plain; say what was tested and what wasn't.

## Map
- `index.html` — corridor, stalls (STALLS), arcade cabinets (CABINETS + CABICON), NEWS, time-of-day (TOD).
- `arcade/<game>/` — one folder per cabinet: doodle, volley (Night Spike), rooftop, brew (MTG deck builder),
  satisfactory planner, boardgames (The Back Room).
  (satisfactory: core.js = solver, checks.js = belt check + hard drive advisor, both usable in node.)
- `arcade/shared/net.js` — PeerJS host/guest rooms (`NSNet`).
- `arcade/boardgames/` — the 3D bar (`bar3d.js`), lobby (`bg.js`), page (`index.html`, markup only).
  - `hexfield/` — rules.js (engine, `HexRules`; host-authoritative, `view(s,p)` per seat), game.js (Host +
    Client UI), board3d.js (3D board, theme kits), themes.js (4 themes: sky, neon, foundry, gunsmoke), exp.js
    (expansions data/words: Commissions, Omens, Council, Guild Masters, Far Reaches), tv.js (how-to-play TV),
    EXPANSIONS.md + CUSTOM-EXPANSIONS.md (plans/as-built notes).
  - `style.css` — all of The Back Room's CSS (lobby, game panels, popups, TV guides); index.html is markup only.
  - `nightmarket/` — core.js (engine), factions/, game.js, board3d.js, tv.js (the TV guide this one copies).
  - `coven/` — Coven Supper, a shared-deck deckbuilder: cards.js (data), core.js (engine, `COV`), bot.js, game.js
    (Host + Client UI, bots fill seats; brew tricks = lobby switches in `COV.MODS`), board3d.js (the table at the bar), tv.js (how-to-play TV), draft.html (old one-page draft vs bots).
    Design + sim: `ideas/COVEN-SUPPER.md`; `tools/covensim.js`, `tools/coventable.js`.
- `ideas/` — drafts (JUMPSTART.md + starter-base-mockup.html for Production Line jump-start/starter base, IDEAS.md at root, DECKBUILDERS.md + DECKBUILDERS-2.md, COVEN-SUPPER.md + COVEN-SUPPER-2.md (new mechanics draft), DECKBUILDER.md for Brew Stall, TIME-OF-DAY.md, production-line-ui.html + node-map-ui.html for the Production Line layout drafts; B was built, sub-factories.html for the factory hierarchy drafts (B, the flow board, was built), next-features.html for layout generator / belt check / hard drive advisor drafts, factory-sketcher/ = parked layout generator, engine and simpler drafts, see its README.

## Look and style (keep new work consistent)
- **Mood:** a PSX-era night market: chunky, warm, a little retro. 3D scenes are low-poly with flat/self-lit
  colours, vertex snap and a subtle scanline/CRT feel (`psx.js` at the repo root); no smooth gradients or realism.
- **Palette** (`:root`): `--bg #0b100d` (near-black green), `--ink #1d140c` (dark brown text), `--board #f6ecd0`
  and `#fff6dc` (cream panels), `--mus #f2c23a` (mustard accent / primary button), `--red #d8321f`,
  `--grn #1f5a3a`, `--blu #2a4fa8`, `--txt #efe9d8` (light text on dark). Each cabinet adds one signature colour.
- **Fonts** (Google Fonts): `Archivo Black` for headings, buttons, card names and numbers; `Archivo` 400/600 for
  body text; `VT323` for CRT/LED readouts (scores, timers, dice sums, TV on-screen text).
- **Shapes:** hard black borders (2–3px `#000`), square corners (small radius only on cards/TVs), and offset
  drop shadows with no blur (`box-shadow: 3px 3px 0 #000`). Buttons press down on click (translate + smaller
  shadow). Labels look like stickers/tags (bold, small caps feel, slight tilt on the brand only).
- **Components to reuse:** `.btn` (mustard; `.sm`, `.ghost` cream, `.red`, `.grn`), `.seg` (segmented toggle,
  pressed = ink with mustard text), `.panel` (cream board), popups over the board (`.nmdock` window with a
  themed title bar, `.nmmom` "moment" cards at the top), tap-cards (`.tcard`, resource colour + icon + count,
  tap to pick, tap the pile to put back), resource chips (`.cc.ci`: fixed 44×24, count + icon, name in the
  tooltip), small blue map/expansion tags (`.xtag` / `.seab`, e.g. SEA), the TV guide (`tvwrap`/`tvset`).
- **Hexfield themes** (`themes.js`) name and colour everything: resources (name, colour, Font Awesome icon),
  tiles, pieces, robber, cards, titles, ui bar/accent, and a 3D `kit`. Resource colours must keep dark text
  readable (contrast ≥ 4.5 against `#1d140c`, check with `hexfield/rescheck.py`).
- **Icons:** Font Awesome 6.5.2 solid (`fa-solid fa-…`) from cdnjs; only icons in that version.
- **Text:** plain, friendly English (British spelling: colour, favourite); explain rules in short sentences
  with the theme's words; buttons say what they do ("Fill", "Take them", "Done building").
- **Layout:** works at 390px phone width with no horizontal scroll; panels stack on phones; one column lists.
- **Accessibility:** real buttons, `aria-label`s on icon-only buttons, visible focus outlines (blue `--blu`),
  respect `prefers-reduced-motion`.

## Gotchas
- Archivo Black only has weight 400: every page keeps `*{font-synthesis:style}`, or a faked bold makes "i" read as "l". Its real dot gap is also under 1px at button
  sizes, so every page links `assets/ifix.css` (its own i and j) after the Google Fonts link; new pages need it too.
- 3D z-fighting: the PSX vertex snap makes surfaces < ~1 cm apart flicker. Keep gaps, use polygonOffset, or
  remove hidden faces. Scaled-down groups shrink gaps too (Hexfield sea maps scale the board).
- Theme words: never hard-code "road"/"glory"; use `th.piece`, `th.vp`, `HexExp.words()` placeholders.
- Hexfield options flow lobby (`HX` in bg.js) → `HexGame.Host` → `newGame(opts)`; clean guest-sent options
  (`cleanExp`).

## Testing (tools/ — see tools/README.md)
- Once per session: `cd tools && npm install` (three.js + Font Awesome for offline pages; Playwright and
  Chromium are preinstalled). Serve the site: `python3 -m http.server 8765` from the repo root.
- `node tools/smoke.js` — opens the main pages and a 3-player Hexfield table with every small expansion;
  fails on page errors. Run it before pushing to main. Screenshots go to `tools/out/` (git-ignored).
- `node tools/hexsim.js [games] [players] [layout] [exp,exp]` — headless bot games (rules errors, length,
  Guild Masters win rates). `node tools/nmsim.js [seed] [games] [players]` — Night Market line-up balance.
- `node tools/zfight.js [page]` — lists near-coplanar surfaces (z-fighting) in the 3D scenes.
- `tools/browser.js` — helpers for new tests: `launch`, `backRoom`, `joinGuests`, `startHexGame`, `shot`.
  `?net=local` runs online rooms inside one browser; `window.__bg` exposes the host engine on localhost.
- Look at the screenshots before reporting; say what was and wasn't tested.
