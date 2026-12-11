/* Jump-start: edit a parsed save so a new game starts at Tier 3 with a stock of parts. Used by the save worker.
   What it does (everything copied from real saves, see ideas/JUMPSTART.md):
   - buys every Tier 1–3 milestone (schematic manager) and adds their recipes (recipe manager)
   - marks Space Elevator phase 1 as done (game phase manager), which Tier 3 needs
   - adds the one-off rewards: inventory slots, a hand slot, the map and the customizer
   - places a row of Storage Containers filled with the kit in front of the player
   New objects copy the shape of objects already in the same save, so they match its version. */
const FG = '/Game/FactoryGame/';
const full = p => FG + p + '.' + p.split('/').pop() + '_C';
const clone = o => JSON.parse(JSON.stringify(o));

/* Tier 1–3 milestones. Logistics Mk.2 (Tier 2, newer games) isn't here: its class name isn't known yet, so its
   recipes are added directly below and the milestone stays in the HUB to buy. */
export const MILESTONES = ['1-1', '1-2', '1-3', '2-1', '2-2', '2-3', '2-5', '3-1', '3-2', '3-3', '3-4']
  .map(n => full('Schematics/Progression/Schematic_' + n));
/* one-off rewards per milestone: inventory slots, hand slots, unlock flags */
const REWARDS = { '1-3': { inv: 3, flag: 'mIsMapUnlocked' }, '2-2': { inv: 3 }, '2-5': { flag: 'mIsCustomizerUnlocked' }, '3-2': { inv: 3 }, '3-4': { inv: 3, arm: 1 } };
/* recipes these milestones unlock (buildings, parts, equipment), from the game data */
const RECIPES = [
  "Buildable/-Shared/Customization/Swatches/Recipe_Swatch_Custom",
  "Buildable/-Shared/Customization/Swatches/Recipe_Swatch_ProjectAssembly",
  "Buildable/-Shared/Customization/Swatches/Recipe_Swatch_Slot0",
  "Buildable/-Shared/Customization/Swatches/Recipe_Swatch_Slot1",
  "Buildable/-Shared/Customization/Swatches/Recipe_Swatch_Slot10",
  "Buildable/-Shared/Customization/Swatches/Recipe_Swatch_Slot11",
  "Buildable/-Shared/Customization/Swatches/Recipe_Swatch_Slot12",
  "Buildable/-Shared/Customization/Swatches/Recipe_Swatch_Slot13",
  "Buildable/-Shared/Customization/Swatches/Recipe_Swatch_Slot14",
  "Buildable/-Shared/Customization/Swatches/Recipe_Swatch_Slot15",
  "Buildable/-Shared/Customization/Swatches/Recipe_Swatch_Slot16",
  "Buildable/-Shared/Customization/Swatches/Recipe_Swatch_Slot17",
  "Buildable/-Shared/Customization/Swatches/Recipe_Swatch_Slot18",
  "Buildable/-Shared/Customization/Swatches/Recipe_Swatch_Slot19",
  "Buildable/-Shared/Customization/Swatches/Recipe_Swatch_Slot2",
  "Buildable/-Shared/Customization/Swatches/Recipe_Swatch_Slot20",
  "Buildable/-Shared/Customization/Swatches/Recipe_Swatch_Slot3",
  "Buildable/-Shared/Customization/Swatches/Recipe_Swatch_Slot4",
  "Buildable/-Shared/Customization/Swatches/Recipe_Swatch_Slot5",
  "Buildable/-Shared/Customization/Swatches/Recipe_Swatch_Slot6",
  "Buildable/-Shared/Customization/Swatches/Recipe_Swatch_Slot7",
  "Buildable/-Shared/Customization/Swatches/Recipe_Swatch_Slot8",
  "Buildable/-Shared/Customization/Swatches/Recipe_Swatch_Slot9",
  "Buildable/Building/Foundation/GripMetal/Recipe_Foundation_Metal_8x1",
  "Buildable/Building/Foundation/GripMetal/Recipe_Foundation_Metal_8x2",
  "Buildable/Building/Foundation/GripMetal/Recipe_Foundation_Metal_8x4",
  "Buildable/Building/Foundation/GripMetal/Recipe_InvertedRamp_DCorner_Metal_8x1",
  "Buildable/Building/Foundation/GripMetal/Recipe_InvertedRamp_DCorner_Metal_8x2",
  "Buildable/Building/Foundation/GripMetal/Recipe_InvertedRamp_DCorner_Metal_8x4",
  "Buildable/Building/Foundation/GripMetal/Recipe_InvertedRamp_Metal_8x1",
  "Buildable/Building/Foundation/GripMetal/Recipe_InvertedRamp_Metal_8x2",
  "Buildable/Building/Foundation/GripMetal/Recipe_InvertedRamp_Metal_8x4",
  "Buildable/Building/Foundation/GripMetal/Recipe_InvertedRamp_UCorner_Metal_8x1",
  "Buildable/Building/Foundation/GripMetal/Recipe_InvertedRamp_UCorner_Metal_8x2",
  "Buildable/Building/Foundation/GripMetal/Recipe_InvertedRamp_UCorner_Metal_8x4",
  "Buildable/Building/Foundation/GripMetal/Recipe_QuarterPipeMiddleInCorner_Grip_8x1",
  "Buildable/Building/Foundation/GripMetal/Recipe_QuarterPipeMiddleInCorner_Grip_8x2",
  "Buildable/Building/Foundation/GripMetal/Recipe_QuarterPipeMiddleInCorner_Grip_8x4",
  "Buildable/Building/Foundation/GripMetal/Recipe_QuarterPipeMiddleOutCorner_Grip_4x1",
  "Buildable/Building/Foundation/GripMetal/Recipe_QuarterPipeMiddleOutCorner_Grip_4x2",
  "Buildable/Building/Foundation/GripMetal/Recipe_QuarterPipeMiddleOutCorner_Grip_4x4",
  "Buildable/Building/Foundation/GripMetal/Recipe_QuarterPipeMiddle_Grip_8x1",
  "Buildable/Building/Foundation/GripMetal/Recipe_QuarterPipeMiddle_Grip_8x2",
  "Buildable/Building/Foundation/GripMetal/Recipe_QuarterPipeMiddle_Grip_8x4",
  "Buildable/Building/Foundation/GripMetal/Recipe_RampDouble_Metal_8x1",
  "Buildable/Building/Foundation/GripMetal/Recipe_RampDouble_Metal_8x2",
  "Buildable/Building/Foundation/GripMetal/Recipe_RampDouble_Metal_8x4",
  "Buildable/Building/Foundation/GripMetal/Recipe_Ramp_DownCorner_Metal_8x1",
  "Buildable/Building/Foundation/GripMetal/Recipe_Ramp_DownCorner_Metal_8x2",
  "Buildable/Building/Foundation/GripMetal/Recipe_Ramp_DownCorner_Metal_8x4",
  "Buildable/Building/Foundation/GripMetal/Recipe_Ramp_Metal_8x1",
  "Buildable/Building/Foundation/GripMetal/Recipe_Ramp_Metal_8x2",
  "Buildable/Building/Foundation/GripMetal/Recipe_Ramp_Metal_8x4",
  "Buildable/Building/Foundation/GripMetal/Recipe_Ramp_UpCorner_Metal_8x1",
  "Buildable/Building/Foundation/GripMetal/Recipe_Ramp_UpCorner_Metal_8x2",
  "Buildable/Building/Foundation/GripMetal/Recipe_Ramp_UpCorner_Metal_8x4",
  "Buildable/Building/Foundation/GripMetal/Recipe_Stair_GripMetal_8x1",
  "Buildable/Building/Foundation/GripMetal/Recipe_Stair_GripMetal_8x2",
  "Buildable/Building/Foundation/GripMetal/Recipe_Stair_GripMetal_8x4",
  "Recipes/Assembler/Recipe_ModularFrame",
  "Recipes/Assembler/Recipe_Rotor",
  "Recipes/Buildings/Foundations/Recipe_Foundation_8x1_01",
  "Recipes/Buildings/Foundations/Recipe_Foundation_8x2_01",
  "Recipes/Buildings/Foundations/Recipe_Foundation_8x4_01",
  "Recipes/Buildings/Ramps/Recipe_Ramp_8x1_01",
  "Recipes/Buildings/Ramps/Recipe_Ramp_8x2_01",
  "Recipes/Buildings/Ramps/Recipe_Ramp_8x4_01",
  "Recipes/Buildings/Recipe_AssemblerMk1",
  "Recipes/Buildings/Recipe_ConveyorAttachmentMerger",
  "Recipes/Buildings/Recipe_ConveyorAttachmentSplitter",
  "Recipes/Buildings/Recipe_ConveyorBeltMk2",
  "Recipes/Buildings/Recipe_ConveyorLiftMk1",
  "Recipes/Buildings/Recipe_ConveyorLiftMk2",
  "Recipes/Buildings/Recipe_ConveyorPoleStackable",
  "Recipes/Buildings/Recipe_GeneratorCoal",
  "Recipes/Buildings/Recipe_JumpPadAdjustable",
  "Recipes/Buildings/Recipe_LookoutTower",
  "Recipes/Buildings/Recipe_PipeStorageTank",
  "Recipes/Buildings/Recipe_PipeSupport",
  "Recipes/Buildings/Recipe_Pipeline",
  "Recipes/Buildings/Recipe_PipelineJunction_Cross",
  "Recipes/Buildings/Recipe_PipelinePump",
  "Recipes/Buildings/Recipe_ResourceSink",
  "Recipes/Buildings/Recipe_ResourceSinkShop",
  "Recipes/Buildings/Recipe_SmelterMk1",
  "Recipes/Buildings/Recipe_TruckStation",
  "Recipes/Buildings/Recipe_UJellyLandingPad",
  "Recipes/Buildings/Recipe_WaterPump",
  "Recipes/Buildings/Walls/Recipe_Wall_8x4_01",
  "Recipes/Buildings/Walls/Recipe_Wall_Orange_8x1",
  "Recipes/Constructor/Recipe_Biofuel",
  "Recipes/Constructor/Recipe_CopperSheet",
  "Recipes/Constructor/Recipe_SteelBeam",
  "Recipes/Constructor/Recipe_SteelPipe",
  "Recipes/Equipment/Recipe_Chainsaw",
  "Recipes/Equipment/Recipe_XenoBasher",
  "Recipes/Smelter/Recipe_IngotSteel",
  "Recipes/SpaceElevatorParts/Recipe_SpaceElevatorPart_1",
  "Recipes/SpaceElevatorParts/Recipe_SpaceElevatorPart_2",
  "Recipes/Vehicle/Recipe_Tractor"
].map(full);

/* the kit: groups fill containers in order. Standard = 5 full Storage Containers (24 stacks each) */
const ITEM = {
  IronPlate: ['Parts/IronPlate/Desc_IronPlate', 200], IronRod: ['Parts/IronRod/Desc_IronRod', 200],
  IronScrew: ['Parts/IronScrew/Desc_IronScrew', 500], Wire: ['Parts/Wire/Desc_Wire', 500],
  Cable: ['Parts/Cable/Desc_Cable', 200], CopperSheet: ['Parts/CopperSheet/Desc_CopperSheet', 200],
  Cement: ['Parts/Cement/Desc_Cement', 500], IronPlateReinforced: ['Parts/IronPlateReinforced/Desc_IronPlateReinforced', 100],
  ModularFrame: ['Parts/ModularFrame/Desc_ModularFrame', 50], Rotor: ['Parts/Rotor/Desc_Rotor', 100],
  SteelPlate: ['Parts/SteelPlate/Desc_SteelPlate', 200], SteelPipe: ['Parts/SteelPipe/Desc_SteelPipe', 200],
  IronIngot: ['Parts/IronIngot/Desc_IronIngot', 100], CopperIngot: ['Parts/CopperIngot/Desc_CopperIngot', 100],
  Biofuel: ['Parts/BioFuel/Desc_Biofuel', 200]
};
export const KIT = [
  ['IronPlate', 1600], ['IronRod', 1600], ['IronScrew', 4000],
  ['Wire', 4000], ['Cable', 2400], ['CopperSheet', 800],
  ['Cement', 6000], ['IronPlateReinforced', 800], ['ModularFrame', 200],
  ['Rotor', 800], ['SteelPlate', 1600], ['SteelPipe', 1600],
  ['IronIngot', 600], ['CopperIngot', 600], ['Biofuel', 2400]
];
export const SIZES = { light: 0.5, standard: 1, generous: 2 };
const SLOTS = 24;
const CONTAINER = 'Buildable/Factory/StorageContainerMk1/Build_StorageContainerMk1';

/* stacks for a kit size, in order */
export function kitStacks(size) {
  const k = SIZES[size] || 1, out = [];
  for (const [id, n] of KIT) {
    const [p, stack] = ITEM[id];
    let left = Math.round(n * k / stack) * stack;
    while (left > 0) { const q = Math.min(stack, left); out.push([full('Resource/' + p), q]); left -= q }
  }
  return out;
}

/* in saves from 1.1 on, a true BoolProperty is flag 0x10 on the tag; older saves keep a plain value */
const boolProp = (name, like) => like && like.flags !== undefined
  ? { type: 'BoolProperty', name, propertyTagType: { name: 'BoolProperty', children: [] }, flags: 16, value: true }
  : { type: 'BoolProperty', name, propertyTagType: { name: 'BoolProperty', children: [] }, value: true };
const ref = (levelName, pathName) => ({ levelName, pathName });

export function jumpStart(save, size = 'standard') {
  const all = [], byType = re => all.filter(([, o]) => re.test(o.typePath || ''));
  for (const [ln, lvl] of Object.entries(save.levels)) for (const o of lvl.objects) all.push([ln, o]);
  const one = (re, what) => { const f = byType(re)[0]; if (!f) throw new Error("This save has no " + what + "."); return f[1] };
  const sm = one(/BP_SchematicManager\.BP_SchematicManager_C$/, 'milestone data');
  const rm = one(/FGRecipeManager$/, 'recipe data');
  const gp = one(/BP_GamePhaseManager\.BP_GamePhaseManager_C$/, 'game phase data');
  const us = one(/BP_UnlockSubsystem\.BP_UnlockSubsystem_C$/, 'unlock data');
  const players = byType(/Char_Player\.Char_Player_C$/).map(x => x[1]);
  if (!players.length) throw new Error("This save has no player in it.");
  const report = { milestones: 0, recipes: 0, containers: 0, stacks: 0, slots: 0,
    /* buildings already in the world: a fresh save has none or a few (the HUB) */
    buildings: all.filter(([, o]) => o.type === 'SaveEntity' && /\/Buildable\/Factory\//.test(o.typePath || '')).length };

  /* milestones */
  const bought = sm.properties.mPurchasedSchematics.values, have = new Set(bought.map(v => v.pathName));
  if (have.has(full('Schematics/Progression/Schematic_3-3'))) throw new Error("This save already has steel (Tier 3), so there's nothing to jump-start.");
  let inv = 0, arm = 0; const flags = [];
  for (const p of MILESTONES) if (!have.has(p)) {
    bought.push(ref('', p)); report.milestones++;
    const r = REWARDS[p.match(/Schematic_([\d-]+)\./)[1]];
    if (r) { inv += r.inv || 0; arm += r.arm || 0; if (r.flag) flags.push(r.flag) }
  }
  /* recipes */
  const rec = rm.properties.mAvailableRecipes.values, rhave = new Set(rec.map(v => v.pathName));
  for (const p of RECIPES) if (!rhave.has(p)) { rec.push(ref('', p)); report.recipes++ }

  /* game phase: phase 1 done, working on phase 2 (unlocks Tiers 3 and 4) */
  const phase = n => FG + 'GamePhases/GP_Project_Assembly_Phase_' + n + '.GP_Project_Assembly_Phase_' + n;
  const cur = +((gp.properties.mCurrentGamePhase?.value?.pathName || '').match(/Phase_(\d)/) || [0, 0])[1];
  if (cur < 1) {
    gp.properties.mCurrentGamePhase.value = ref('', phase(1));
    gp.properties.mTargetGamePhase.value = ref('', phase(2));
  }

  /* one-off rewards */
  const P = us.properties, anyBool = Object.values(save.levels).flatMap(l => l.objects).map(o => o.properties || {})
    .flatMap(p => Object.values(p)).find(v => v && v.type === 'BoolProperty');
  for (const f of flags) if (!P[f]) P[f] = boolProp(f, anyBool);
  if (inv && P.mNumTotalInventorySlots) P.mNumTotalInventorySlots.value += inv;
  if (arm && P.mNumTotalArmEquipmentSlots) P.mNumTotalArmEquipmentSlots.value += arm;
  report.slots = inv;
  for (const pl of players) {
    grow(find(all, pl.properties.mInventory?.value?.pathName), inv);
    grow(find(all, pl.properties.mArmsEquipmentSlot?.value?.pathName), arm);
  }

  /* the kit, in containers in front of the first player */
  const stacks = kitStacks(size), pl = players[0], tmpl = find(all, pl.properties.mInventory?.value?.pathName);
  if (!tmpl) throw new Error("Couldn't find the player's inventory to copy.");
  const lvlName = pl.rootObject || 'Persistent_Level', lvl = save.levels[lvlName] || save.levels[Object.keys(save.levels)[0]];
  const bs = byType(/BP_BuildableSubsystem\.BP_BuildableSubsystem_C$/)[0]?.[1];
  const names = new Set(all.map(([, o]) => o.instanceName));
  const n = Math.ceil(stacks.length / SLOTS), q = pl.transform.rotation, t = pl.transform.translation;
  const yaw = Math.atan2(2 * (q.w * q.z + q.x * q.y), 1 - 2 * (q.y * q.y + q.z * q.z));
  const fx = Math.cos(yaw), fy = Math.sin(yaw), PER_ROW = 5, GAP = 1200;
  let id = 2100000000;
  for (let c = 0; c < n; c++) {
    while (names.has(lvlName + ':PersistentLevel.Build_StorageContainerMk1_C_' + id)) id++;
    const name = lvlName + ':PersistentLevel.Build_StorageContainerMk1_C_' + id; names.add(name); id++;
    const row = Math.floor(c / PER_ROW), col = c % PER_ROW, inRow = Math.min(PER_ROW, n - row * PER_ROW);
    const side = (col - (inRow - 1) / 2) * GAP, ahead = 1500 + row * 1600;
    const pos = { x: t.x + fx * ahead - fy * side, y: t.y + fy * ahead + fx * side, z: t.z - 90 };
    /* face the player: turn the container to the player's heading */
    const rot = { x: 0, y: 0, z: Math.sin(yaw / 2), w: Math.cos(yaw / 2) };
    const mine = stacks.slice(c * SLOTS, (c + 1) * SLOTS);
    lvl.objects.push(...container(name, lvlName, pos, rot, mine, tmpl, pl, bs));
    report.containers++; report.stacks += mine.length;
  }
  /* newer saves list the items you've seen; add the kit's */
  const seen = rm.properties.mAvailableItemDescriptors?.values;
  if (seen) { const s = new Set(seen.map(v => v.pathName)); for (const [p] of stacks) if (!s.has(p)) { s.add(p); seen.push(ref('', p)) } }
  return report;
}

function find(all, name) { const f = name && all.find(([, o]) => o.instanceName === name); return f ? f[1] : null }

/* add empty slots to an inventory component (and the extra size the game keeps for it) */
function grow(c, k) {
  if (!c || !k) return;
  const p = c.properties, st = p.mInventoryStacks?.values; if (!st || !st.length) return;
  for (let i = 0; i < k; i++) {
    const e = clone(st[0]); e.properties.Item.value.itemReference = ref('', ''); e.properties.NumItems.value = 0; st.push(e);
    p.mArbitrarySlotSizes?.values.push(0);
    p.mAllowedItemDescriptors?.values.push(ref('', ''));
  }
  if (p.mAdjustedSizeDiff) p.mAdjustedSizeDiff.value += k;
}

/* a Storage Container actor and its saved components, shaped like the player's objects in the same save */
function container(name, lvlName, pos, rot, stacks, tmpl, pl, bs) {
  const objRef = (prop, path) => { const r = clone(pl.properties.mInventory); r.name = prop; r.value = ref(lvlName, path); return r };
  const comp = (sub, typePath, properties) => ({
    typePath, rootObject: tmpl.rootObject, instanceName: name + '.' + sub, flags: 262152, properties,
    specialProperties: { type: 'EmptySpecialProperties' }, trailingData: clone(tmpl.trailingData || [0, 0, 0, 0]),
    saveCustomVersion: tmpl.saveCustomVersion, shouldMigrateObjectRefsToPersistent: false, parentEntityName: name, type: 'SaveComponent'
  });
  /* the storage: 24 slots, copied from the player's inventory */
  const ip = clone(tmpl.properties); delete ip.mAdjustedSizeDiff;
  const proto = ip.mInventoryStacks.values[0];
  ip.mInventoryStacks.values = Array.from({ length: SLOTS }, (_, i) => {
    const e = clone(proto), s = stacks[i];
    e.properties.Item.value.itemReference = ref('', s ? s[0] : ''); e.properties.NumItems.value = s ? s[1] : 0; return e;
  });
  if (ip.mArbitrarySlotSizes) ip.mArbitrarySlotSizes.values = Array(SLOTS).fill(0);
  if (ip.mAllowedItemDescriptors) ip.mAllowedItemDescriptors.values = Array.from({ length: SLOTS }, () => ref('', ''));
  const storage = comp('StorageInventory', '/Script/FactoryGame.FGInventoryComponent', ip);
  const power = comp('powerInfo', '/Script/FactoryGame.FGPowerInfoComponent', {});
  const recipe = objRef('mBuiltWithRecipe', full('Recipes/Buildings/Recipe_StorageContainerMk1')); recipe.value.levelName = '';
  const actor = {
    typePath: full(CONTAINER), rootObject: pl.rootObject, instanceName: name, flags: 8,
    properties: { mStorageInventory: objRef('mStorageInventory', storage.instanceName), mPowerInfo: objRef('mPowerInfo', power.instanceName), mBuiltWithRecipe: recipe },
    specialProperties: { type: 'EmptySpecialProperties' }, trailingData: [], saveCustomVersion: pl.saveCustomVersion,
    shouldMigrateObjectRefsToPersistent: false, parentEntityName: '', type: 'SaveEntity', needTransform: true, wasPlacedInLevel: false,
    parentObject: bs ? ref(lvlName, bs.instanceName) : ref('', ''),
    transform: { rotation: rot, translation: pos, scale3d: { x: 1, y: 1, z: 1 } },
    components: [ref(lvlName, storage.instanceName), ref(lvlName, power.instanceName)]
  };
  return [actor, storage, power];
}
