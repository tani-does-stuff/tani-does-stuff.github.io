# tani-does-stuff.github.io

Portfolio of Guus van der Snel. A static site with no build step: `index.html`, `psx.js` (PSX-style helpers for three.js r128, which loads from cdnjs) and `assets/`.

- Contact form posts to Formspree (`FORM_ENDPOINT` in `index.html`).
- Deploy: push to `main`. GitHub Pages serves from the repo root.

## Arcade

Small static web apps for games, shown as cabinets on the Arcade stall (`CABINETS` in `index.html`). Each one lives in `arcade/<id>/`.

- `arcade/satisfactory/`: Production Line, a Satisfactory planner. `data.json` is generated from the 1.0 game data in [SatisfactoryTools](https://github.com/greeny/SatisfactoryTools) (MIT); no game icons are included. Plans are saved in the visitor's browser (localStorage) and can be shared as a link (`#p=…`) or exported as a JSON file. A plan can list supplies (items it already has), typed in or linked to another saved plan's targets or leftovers, with an amount or percentage held back for storage. Share links and exports bundle the linked plans.
