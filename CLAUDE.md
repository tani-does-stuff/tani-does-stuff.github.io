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
- `arcade/shared/net.js` — PeerJS host/guest rooms (`NSNet`).
- `arcade/boardgames/` — the 3D bar (`bar3d.js`), lobby (`bg.js`), page (`index.html`, all CSS inline).
  - `hexfield/` — rules.js (engine, `HexRules`; host-authoritative, `view(s,p)` per seat), game.js (Host +
    Client UI), board3d.js (3D board, theme kits), themes.js (4 themes: sky, neon, foundry, gunsmoke), exp.js
    (expansions data/words: Commissions, Omens, Council, Guild Masters, Far Reaches), tv.js (how-to-play TV),
    EXPANSIONS.md + CUSTOM-EXPANSIONS.md (plans/as-built notes).
  - `nightmarket/` — core.js (engine), factions/, game.js, board3d.js, tv.js (the TV guide this one copies).
- `ideas/` — drafts (IDEAS.md at root, DECKBUILDERS.md, DECKBUILDER.md for Brew Stall, TIME-OF-DAY.md).

## Gotchas
- 3D z-fighting: the PSX vertex snap makes surfaces < ~1 cm apart flicker. Keep gaps, use polygonOffset, or
  remove hidden faces. Scaled-down groups shrink gaps too (Hexfield sea maps scale the board).
- Theme words: never hard-code "road"/"glory"; use `th.piece`, `th.vp`, `HexExp.words()` placeholders.
- Hexfield options flow lobby (`HX` in bg.js) → `HexGame.Host` → `newGame(opts)`; clean guest-sent options
  (`cleanExp`).

## Testing (no test suite; verify by running)
- Serve: `python3 -m http.server 8765` from the repo root.
- Browser: Playwright + preinstalled Chromium, `--use-gl=swiftshader`. Route `cdnjs…three` to a local
  three.min.js (npm `three@0.128.0`) and stub `jsdelivr…peerjs`; `?net=local` runs rooms in one browser,
  `window.__bg` exposes the host engine on localhost.
- Rules: load exp.js + rules.js in node (`global.window=globalThis; eval(...)`) and play bot games headless.
- Screenshot the result and look at it before reporting; check `pageerror`s.
