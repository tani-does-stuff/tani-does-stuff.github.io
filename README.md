# tani-does-stuff.github.io

Portfolio of Guus van der Snel. A static site with no build step: `index.html`, `psx.js` (PSX-style helpers for three.js r128, which loads from cdnjs) and `assets/`.

- Contact form posts to Formspree (`FORM_ENDPOINT` in `index.html`).
- Deploy: push to `main`. GitHub Pages serves from the repo root.

## Arcade

Small static web apps for games, shown as cabinets on the Arcade stall (`CABINETS` in `index.html`). Each one lives in `arcade/<id>/`.

- `arcade/satisfactory/`: Production Line, a Satisfactory planner (`index.html`) and node map (`map.html`). Shared model and solver live in `core.js`. `data.json` is generated from the 1.0 game data in [SatisfactoryTools](https://github.com/greeny/SatisfactoryTools) (MIT); no game icons are included. Plans are saved in the visitor's browser (localStorage) and can be shared as a link (`#p=…`) or exported as a JSON file. A plan can list supplies (items it already has), typed in or linked to another saved plan's targets or leftovers, with an amount or percentage held back for storage. Share links and exports bundle the linked plans. The flow view pans and zooms (drag, wheel, pinch), and boxes moved by hand are saved with the plan (`layout`, per orientation).
- Node map: `nodes.json` comes from the MIT-licensed node dataset in [satisfactory-logistics](https://github.com/rockfactory/satisfactory-logistics) (`src/recipes/WorldResourceNodes.json`). Saves are read in a Web Worker, `save-worker.js`, bundled from `src/save-worker.js` with esbuild (`npm i @etothepii/satisfactory-file-parser@4.1.2 esbuild` then `npx esbuild src/save-worker.js --bundle --minify --format=iife --legal-comments=eof --outfile=save-worker.js`). Only tapped nodes, node overrides, player positions and a 10 m building footprint are kept, in localStorage. Saves from worlds with random nodes (1.2) work too: the node overrides are applied, and the tooltip shows what each node normally is.
- `geo.json` holds the map outline and biome labels. The outline is traced from node and pickup positions, so it's an approximation, not official map art. Biome names and their grid positions come from the [Satisfactory Wiki World page](https://satisfactory.wiki.gg/wiki/World) (CC BY-NC-SA 3.0).
