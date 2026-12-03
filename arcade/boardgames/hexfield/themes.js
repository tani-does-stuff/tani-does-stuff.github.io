/* Hexfield themes. The rules only know resources 0..4, tile kinds and piece kinds; a theme names and colours them.
   Add a theme by adding an entry here (the lobby lists them all). */
(function (root) {
  "use strict";
  root.HexThemes = {
    sky: {
      name: "Sky Islands",
      blurb: "Islands drifting above the clouds, tied together with rope bridges.",
      res: [
        { n: "Cloudwood", c: "#3f8f5f", d: "timber from the cloud forests" },
        { n: "Stone", c: "#a3a8b0", d: "blocks cut from quarry islands" },
        { n: "Feathers", c: "#7cc4e8", d: "shed by the giant sky birds" },
        { n: "Sky wheat", c: "#e3c25b", d: "grown on the windy terraces" },
        { n: "Crystal", c: "#9a6ad8", d: "mined from the crystal peaks" }
      ],
      tile: {
        wood: { n: "Cloudwood forest", c: 0x2f8a3a }, brick: { n: "Stone quarry", c: 0x6f7686 }, wool: { n: "Feather nests", c: 0x3d9ccc },
        grain: { n: "Sky wheat fields", c: 0xd6a21e }, ore: { n: "Crystal peaks", c: 0x7036c8 }, desert: { n: "Cloud bank", c: 0xf4f6fa }
      },
      piece: { road: "rope bridge", stall: "windmill hut", city: "airship dock" },
      pieces: { road: "rope bridges", stall: "windmill huts", city: "airship docks" },
      robber: "the Storm Gull",
      cards: {
        knight: { n: "Sky Rider", d: "Move the Storm Gull and take a card from someone next to it. Three or more Sky Riders can earn the Sky Patrol." },
        roads: { n: "Bridge Crew", d: "Build two rope bridges for free." },
        plenty: { n: "Tailwind", d: "Take any two resources from the bank." },
        monopoly: { n: "Trade Winds", d: "Name a resource: everyone gives you all of theirs." },
        vp: { n: "Landmark", d: "Worth 1 glory. Kept hidden until you win." }
      },
      landmarks: ["Great Lighthouse", "Cloud Library", "Sky Garden", "Grand Aerodrome", "Wind Temple"],
      card: "Wind card", cards_: "wind cards",
      longest: "Longest Bridge", army: "Sky Patrol", vp: "glory",
      port: "dock", bank: "the bank"
    }
  };
})(typeof window !== "undefined" ? window : globalThis);
