# Jump-start (Production Line)

Early Satisfactory is slow: hand-feeding smelters, walking ore back, tier after tier of plates and rods.
Jump-start skips that. Two parts:

- **A. Jump-start a save** (node map page): edit a real `.sav` so you start at Tier 3 with steel unlocked
  and a stock of parts to build with. Build this first.
- **B. Starter base** (planner page): a ready-made set of linked factories sized for a Tier 3 start, plus
  a tier filter. Draft only; decide before building.

---

## A. Jump-start a save

### What the player does
1. Start a **new game with "Skip Onboarding" on** (this already skips Tier 0 and builds the HUB), land, save.
2. Open the node map page, drop that save, press **Jump-start**.
3. Pick a kit with tap-cards: **Light / Standard / Generous**. The kit list is shown, item by item.
4. Download `<name>-jumpstart.sav`, put it in the save folder, load it.

The page explains where the save folder is, and that the original file is never changed. If the save is
not a fresh one (it has more than a HUB and a few buildings), the page warns before going ahead.

### What the edit does
1. **Unlocks Tiers 1–3:** every milestone in them (Base Building, Logistics, Field Research, Part Assembly,
   Obstacle Clearing, Jump Pads, Resource Sink Bonus Program, Logistics Mk.2, Coal Power, Vehicular
   Transport, Basic Steel Production, Enhanced Asset Security).
2. **Sets the game phase to Phase 2** (Space Elevator Phase 1 done). Tier 3 is locked behind it, so tiers
   alone are not enough.
3. **Places a row of Storage Containers** filled with the kit, a few metres from where the player stands,
   facing them. A Storage Container is 24 stacks and the Industrial one only comes in Tier 4, so the kit
   is spread over several containers, one per group:

| Container | Standard kit (stacks) |
|---|---|
| Iron | Iron Plate 2,000 (10), Iron Rod 2,000 (10), Screw 3,000 (6) |
| Electric | Wire 2,000 (4), Cable 1,600 (8), Copper Sheet 600 (3) |
| Building | Concrete 3,000 (6), Reinforced Iron Plate 600 (6), Rotor 400 (4), Modular Frame 200 (4) |
| Steel | Steel Beam 600 (3), Steel Pipe 600 (3), Iron Ingot 1,000 (10) |
| Fuel | Solid Biofuel 1,000 (5), Coal 1,000 (10) |

That's about 92 stacks in 5 containers. Light is half of that, and Generous is double (10 containers). The real numbers get tuned to what a
first coal plant + steel line + a few constructors/assemblers actually cost to build (see B: the kit can be
"exactly enough to build the Starter base").

### How it's built
- New worker `save-writer.js`, bundled like `save-worker.js` from `src/save-writer.js` with the same
  parser (`@etothepii/satisfactory-file-parser` 4.1.2, which reads *and* writes saves). Reading stays in the
  existing worker; the writer is only loaded when you press Jump-start.
- Steps: parse → edit the schematic manager (purchased schematics), the game phase manager, and whatever
  else the game keeps per unlock (available recipes, inventory slot count, hand slots) → add container
  actors + their inventory components → write → hand back a Blob to download.
- The exact object names and properties are copied from real saves, not guessed: diff a fresh
  skip-onboarding save against a save that reached Tier 3 the normal way, and make the edit produce the
  same state. The containers are copied from one built in a real save.
- Check before handing it over: read the written file back with the parser and confirm the tiers, the phase
  and the container contents. If anything fails, no file is offered.

### Risks
- **A broken save won't load.** That's why we check by reading it back, keep the original untouched, and
  have the page say "keep your original".
- **Game updates** can change the save format. The parser writes the same version it reads, so a save
  from the current game comes back in the same version.
- **Unlocks that only fire when a milestone is bought** (inventory slots, the HUB's MAM/storage changes)
  may need extra edits. The Tier 3 save diff shows which.
- Only the owner can test it in the game. We can't run Satisfactory here.

### What I need from you
1. **A fresh save**: new game, Skip Onboarding on, save right after landing.
2. **A save that's past Tier 3**, reached normally (any of your own). It's only used to see what the
   game stores; it never leaves this session.
3. After the first build: load the jump-started save in the game and tell me what's missing.

### As built (2026-12-11)
Node map page, step 4. Code: `arcade/satisfactory/src/jumpstart.js`, run by `save-worker.js` (same rewrite path as
waypoints: parse → edit → write → read back before offering the file).

Learnt from the owner's two saves (a fresh 1.1+ save, version 60, and a late 1.0 save, version 52):
- **Milestones:** `SchematicManager.mPurchasedSchematics` gets `Schematics/Progression/Schematic_1-1 … 3-4`
  (1-1/2/3, 2-1/2/3/5, 3-1/2/3/4). Logistics Mk.2 (Tier 2) has no schematic in the 1.0 save, so its class name is
  unknown; its recipes are added, and the milestone stays in the HUB.
- **Recipes:** `RecipeManager.mAvailableRecipes` gets the 100 recipes those milestones unlock (from the wiki's game
  data, full paths from the late save). 27 newer recipes (steel wall set, vehicle paths, pipe T-junction) aren't in
  the 1.0 save and are left out. If the game re-applies milestone unlocks on load, they come back by themselves.
- **Phase:** `GamePhaseManager` current `GP_Project_Assembly_Phase_1`, target `…_Phase_2` (phase 1 done; Tier 3 needs
  it). The late save (at Tier 8) has current 3 / target 4, which fits "current = phases done".
- **One-off rewards** (stored, not recomputed): `unlockSubsystem.mNumTotalInventorySlots` +12 (Field Research,
  Obstacle Clearing, Vehicular Transport, Enhanced Asset Security), `mNumTotalArmEquipmentSlots` +1, and every
  player's inventory/arm slot component grows by the same (`mAdjustedSizeDiff` + empty stacks). `mIsMapUnlocked` and
  `mIsCustomizerUnlocked` set.
- **Containers:** `Build_StorageContainerMk1` actors (parent: BuildableSubsystem) with `StorageInventory` and
  `powerInfo` components, shaped like the save's own player inventory. Rows of 5, 12 m apart, from 15 m in front of
  the player, facing their heading, at their feet.
- **Parser quirk:** in v60 saves a BoolProperty's value is the tag's flag 0x10; parser 4.1.2 reads it as false but
  writes the flags back, so new true bools are written with `flags: 16`.
- Kit: Standard = 5 full containers (table above was the draft; real numbers in `KIT`), Light ×0.5 (3), Generous ×2 (10).

Tested here: the edit round-trips (the written file reads back; writing it again gives the same bytes), counts,
phase, slots and container contents check out, and the map page reads the result (5 buildings). **Not tested:
loading it in the game.**

---

## B. Starter base (draft for review)

**Status (2026-12-11): on hold.** The owner likes Jump-start (A) but wants to rethink B before anything is built.

Visual draft: `ideas/starter-base-mockup.html` (numbers from the planner's solver, Standard size).

### Idea
One **Jump-start** button in the planner's Plans panel creates a small set of saved factories, already
linked with Supplies, sized for a Tier 3 start (Mk.1 miners, Mk.1/Mk.2 belts, coal power). You get a
working plan for "what to build first", with machine counts, power and the flow diagram, and every piece
can be edited like any other plan.

### The factories (Standard size)
Numbers below are the targets; the solver works out machines and power as usual.

| Plan | Inputs (raw) | Targets /min | Feeds |
|---|---|---|---|
| **Iron Works** | Iron Ore 240 (2 pure or 4 normal nodes, Mk.1) | Iron Plate 60, Iron Rod 45, Screw 120 | Parts Yard, you |
| **Copper Works** | Copper Ore 120 | Wire 90, Cable 30, Copper Sheet 15 | Parts Yard, you |
| **Concrete** | Limestone 120 | Concrete 40 | you |
| **Steel Mill** | Iron Ore 90, Coal 90 | Steel Beam 15, Steel Pipe 20 | you |
| **Parts Yard** | (from Iron/Copper Works via Supplies) | Reinforced Iron Plate 5, Rotor 4, Modular Frame 2 | you |
| **Coal Power** | Coal 60, Water 180 (extractors) | 4 Coal Generators ≈ 300 MW | everyone |

Coal Power is the odd one out: the planner plans items, not power. Two options:
- (a) make it a plan whose "target" is power: needs a small new feature (generator recipes as power targets);
- (b) leave it out and just show the line's total power next to the button: "needs ~X MW: 4 coal generators".
  **Pick (b) for a first version.**

### Size cards
Tap-cards above the button: **Small ×0.5 / Standard ×1 / Big ×2**. They scale every target. No stepper.

### Tier filter (comes with it)
- A tier picker in the planner: tap-cards **T1–T2 · T3 · T4 · T5–6 · T7–8 · T9 · All**. The default is All,
  so nothing changes for existing users. Jump-start sets it to T3.
- With a tier set, the solver only uses recipes unlocked by then. Items it can't make yet show as
  "Import" (mined or brought in), with a small "T5" tag so you see why.
- Alternate recipes come from the MAM and hard drives, not tiers. A filter of "≤ T3" hides them unless you
  pick them by hand.
- Needs a tier for every recipe in `data.json`. It's not there today; add it with a one-off script from
  the game's Docs file (same source as `buildings.json`).
- Saved per plan (`tier` in the plan, packed as `r`), so share links keep it.

### Where it lives
- Planner page, Plans panel: a **Jump-start** row with the size cards and one mustard button. If plans
  with the starter names already exist, it asks before adding a second set (it never overwrites).
- The created plans get the starter names above, and the first one (Parts Yard) opens.
- A short "what to build first" note at the top of each plan's screen: miners → smelters → constructors,
  then the steel mill, then power.

### Link to A
The A kit can be computed from B: the building cost of the Standard starter base (machines, belts,
foundations at a rough count), rounded up. Then the containers hold "everything to build this". That
needs building costs, which `buildings.json` doesn't hold yet (same Docs file has them). Optional, later.

### Open questions for you
1. Is the factory list right, or do you want different first factories (e.g. Smart Plating for the Space
   Elevator, Versatile Framework)?
2. Coal power: (a) or (b)?
3. Tier filter: worth it on its own, or only as part of Jump-start?
4. Should A's kit be tied to B ("exactly enough to build it"), or just generous fixed numbers?
