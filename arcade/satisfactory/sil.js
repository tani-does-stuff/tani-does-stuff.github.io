/* Top-down traces of Satisfactory's buildings for the node map, drawn by hand from the buildings' layouts (own
   simplified art, not game assets). Sizes are metres from the middle of the building's box in buildings.json:
   u runs across the box (its local x), v along it (local y). The first shape is the outline; the rest are details.
     o(u0,v0,u1,v1,k)  box with corners cut by k        p([u,v,...])  polygon
     c(u,v,r)          circle                           l([u,v,...])  line            */
const SIL=(()=>{
 const o=(a,b,c,d,k=0)=>k?["p",[a+k,b,c-k,b,c,b+k,c,d-k,c-k,d,a+k,d,a,d-k,a,b+k]]:["p",[a,b,c,b,c,d,a,d]];
 const p=pts=>["p",pts],c=(u,v,r)=>["c",u,v,r],l=pts=>["l",pts];
 const ribs=(w,l2,n)=>Array.from({length:n},(_,i)=>l([-w,-l2+(i+1)*2*l2/(n+1),w,-l2+(i+1)*2*l2/(n+1)]));
 const notch=(w,l2,d,h)=>p([-w,-l2,w,-l2,w,-h,w-d,-h,w-d,h,w,h,w,l2,-w,l2,-w,h,-w+d,h,-w+d,-h,-w,-h]);
 const miner=[p([-3,-7,3,-7,3,2,2.4,7,-2.4,7,-3,2]),c(0,3.6,2.5),c(0,3.6,1.1),o(-2,-6.2,2,-1,.4),l([-3,1,3,1])];
 const pad=[o(-8,-17,8,17),l([3.4,-17,3.4,17]),l([6.4,-17,6.4,17]),l([4.9,-17,4.9,17]),o(-7,-14.5,1.6,14.5,1)];
 const split=[o(-2,-2,2,2,.6),l([-1.3,0,1.3,0]),l([0,-1.3,0,1.3])];
 const tank=[o(-3,-3,3,3,1.2),c(0,0,2),c(0,0,.8)];
 const S={
  SmelterMk1:[o(-2.5,-5,2.5,5,.8),c(0,2.3,1.6),c(0,2.3,.7),o(-1.6,-4.2,1.6,-.7,.3),l([-2.5,.2,2.5,.2])],
  ConstructorMk1:[o(-4,-5,4,5,1.2),o(-3.4,-4.2,-1.9,4.2),o(1.9,-4.2,3.4,4.2),c(0,0,1.6),o(-1,-5,1,-3.4),o(-1,3.4,1,5)],
  AssemblerMk1:[o(-4.5,-8,4.5,8,1.2),c(-1.7,-3.4,1.9),c(1.7,3.4,1.9),l([0,-8,0,8]),o(-3.8,-7.3,3.8,-6),o(-3.8,6,3.8,7.3)],
  ManufacturerMk1:[notch(10,9,1,3),c(-5,-4,2.6),c(5,-4,2.6),c(-5,4,2.6),c(5,4,2.6),o(-1.4,-9,1.4,9),l([-9,0,9,0])],
  OilRefinery:[o(-5,-11,5,11,1.5),c(0,-6,3.4),c(0,-6,1.5),c(-1.8,2,2.1),o(1,-1,4.2,8.6,.5),l([-4.2,6,1,6]),o(-3.6,7,-.6,10)],
  FoundryMk1:[o(-5,-5,5,5,1.4),c(-2.2,-1,1.8),c(2.2,-1,1.8),c(-2.2,-1,.7),c(2.2,-1,.7),o(-3.6,2.2,3.6,4.2,.4)],
  Packager:[o(-4,-4,4,4,1),o(-2.8,-2.8,2.8,.8,.4),c(0,2.5,.9)],
  Blender:[o(-9,-8,9,8,2),c(-4.6,-3,2.6),c(1,-3,2.6),c(5.6,3,2.2),o(-7.2,2,2,6.6,.6),l([-9,0,9,0])],
  HadronCollider:[o(-19,-12,19,12,3),c(0,0,10.4),c(0,0,7.8),o(-17.4,-9.5,-12.5,9.5,.8),o(12.5,-9.5,17.4,9.5,.8)],
  Converter:[o(-8,-8,8,8,3.5),c(0,0,4.4),c(0,0,2.3),o(-7,-1.2,-4.6,1.2),o(4.6,-1.2,7,1.2)],
  QuantumEncoder:[o(-11,-25,11,25,3),c(0,-12,7),c(0,-12,4),c(0,-12,1.4),o(-8,0,8,21,1.5),l([-8,7,8,7]),l([-8,14,8,14])],
  MinerMk1:miner,MinerMk2:miner,MinerMk3:miner,
  OilPump:[o(-4,-7,4,7,1),c(0,2.8,3.1),c(0,2.8,1.3),o(-3,-6.2,3,-1.6,.4)],
  WaterPump:[o(-10,-9.75,10,9.75,3),c(0,0,6),c(0,0,1.4),l([0,-6,0,6]),l([-5.2,-3,5.2,3]),l([-5.2,3,5.2,-3])],
  FrackingExtractor:[o(-2.5,-2.5,2.5,2.5,.9),c(0,0,1.3),c(0,0,.5)],
  FrackingSmasher:[o(-7.5,-7.5,7.5,7.5,3.5),c(0,0,5.4),c(0,0,3),c(0,0,1)],
  GeneratorCoal:[o(-5,-13,5,13,1.5),c(0,-8,2.9),c(0,-1.6,2.9),c(0,-8,1.2),c(0,-1.6,1.2),o(-3.6,3.8,3.6,11.4,.6)],
  GeneratorFuel:[o(-10,-10,10,10,2.5),c(-5,-5,3.1),c(5,-5,3.1),c(-5,5,3.1),c(5,5,3.1),o(-1.4,-8.4,1.4,8.4)],
  GeneratorBiomass_Automated:[o(-4,-4,4,4,1.4),c(0,0,2.4),c(0,0,1)],
  GeneratorNuclear:[o(-18,-21.5,18,21.5,3),c(-8,-10,7),c(8,-10,7),c(-8,-10,3.5),c(8,-10,3.5),o(-12.5,4,12.5,18.5,2),c(0,11.2,4)],
  GeneratorGeoThermal:[o(-10,-9.5,10,9.5,3),c(1.5,0,6.2),c(1.5,0,2.8),o(-9,-7.5,-5.4,7.5,.6)],
  PowerStorageMk1:[o(-3,-3,3,3,.8),l([-1.6,-2.4,-1.6,2.4]),l([0,-2.4,0,2.4]),l([1.6,-2.4,1.6,2.4])],
  AlienPowerBuilding:[o(-14,-14,14,14,6),c(0,0,9),c(0,0,5),c(0,0,2)],
  PipeStorageTank:tank,IndustrialTank:tank,
  StorageContainerMk1:[o(-2.5,-5.5,2.5,5.5,.5),...ribs(2.5,5.5,3)],StorageContainerMk2:[o(-2.5,-5.5,2.5,5.5,.5),...ribs(2.5,5.5,4)],
  CentralStorage:[o(-2.5,-5,2.5,5,.6),c(0,0,1.7),c(0,0,.7)],
  ConveyorAttachmentMerger:split,ConveyorAttachmentSplitter:split,ConveyorAttachmentSplitterProgrammable:split,ConveyorAttachmentSplitterSmart:split,ConveyorAttachmentMergerPriority:split,
  PipelineJunction_Cross:[o(-2,-2,2,2,1.2),c(0,0,.9)],Valve:[o(-1,-1,1,1,.3),l([-.7,0,.7,0])],
  PipelinePump:[o(-1.9,-.6,1.9,.6,.2),c(0,0,.45)],PipelinePumpMk2:[o(-2,-1,2,1,.3),c(0,0,.6)],
  DroneStation:[o(-12,-12,12,12,3),c(0,0,7),c(0,0,4.4),o(-11,-11,-8,-8),o(8,-11,11,-8),o(-11,8,-8,11),o(8,8,11,11)],
  TrainStation:[...pad,c(-2.7,0,3)],TrainDockingStation:[...pad,...ribs(6.4,13,4).map(x=>["l",[x[1][0],x[1][1],1.2,x[1][3]]])],
  TrainDockingStationLiquid:[...pad,c(-2.7,-6,2.4),c(-2.7,6,2.4)],TrainPlatformEmpty:pad,TrainPlatformEmpty_02:pad,
  TruckStation:[o(-8,-11,8,11,1.5),o(-6,-9,6,1,.8),l([-8,5,8,5]),l([-8,8,8,8])],
  TradingPost:[notch(7,13,2,4),c(0,0,3.4),c(0,0,1.4),o(-5,-11.4,5,-6,.6),o(-5,6,5,11.4,.6)],
  SpaceElevator:[o(-24,-27,24,27,6),c(0,0,14),c(0,0,9),c(0,0,4),o(-22,-25,-16,-19),o(16,-25,22,-19),o(-22,19,-16,25),o(16,19,22,25)],
  Mam:[o(-3,-4.5,3,4.5,.8),c(0,1.4,1.6),o(-2,-3.6,2,-1.2,.3)],
  RadarTower:[o(-5,-5,5,5,2),c(0,0,3.4),c(0,0,1.4)],LookoutTower:[o(-4.5,-4.5,4.5,4.5,1.8),c(0,0,2.4),l([-4.5,0,4.5,0]),l([0,-4.5,0,4.5])],
  ResourceSink:[o(-8,-6.5,8,6.5,2),c(-2.8,0,4),c(-2.8,0,1.8),o(2.8,-5,7,5,.6)],ResourceSinkShop:[o(-2,-3,2,3,.5),o(-1.3,-2,1.3,.4)],
  WorkBench:[o(-1.5,-3,1.5,3,.3),o(-1,-2.3,1,2.3)],Workshop:[o(-3.5,-5,3.5,5,.8),o(-2.6,-4,2.6,1,.4),c(0,2.8,1)],
  LandingPad:[o(-5,-5.5,5,5.5,2),c(0,0,3.8),c(0,0,1.6)],
  JumpPad:[o(-3,-3,3,3,1.2),c(0,0,2)],JumpPadTilted:[o(-3,-3,3,3,1.2),c(0,0,2),l([0,-2,0,2])],JumpPadAdjustable:[o(-3,-3,3,3,1.2),c(0,0,2),c(0,0,.8)],
  Portal:[o(-4,-4,4,4,1.6),c(0,0,3),c(0,0,1.8)],PortalSatellite:[o(-4,-4,4,4,1.6),c(0,0,2.4)],TreeGiftProducer:[o(-4,-4,4,4,1.6),c(0,0,2.5)]};
 return S})();
