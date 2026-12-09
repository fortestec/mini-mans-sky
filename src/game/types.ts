export type BiomeType =
  | 'lush'
  | 'desert'
  | 'frozen'
  | 'volcanic'
  | 'toxic'
  | 'crystalline'
  | 'oceanic'
  | 'anomalous';

export type ResourceId =
  | 'carbon'
  | 'iron'
  | 'silicon'
  | 'ether'
  | 'thrusterFuel'
  | 'warpFuel'
  | 'ancientCore'
  | 'refinedAlloy'
  | 'synthFiber'
  | 'precisionCircuit'
  | 'armorWeave'
  | 'resonantCrystal';

export type SellableResourceId = Exclude<ResourceId, 'warpFuel'>;

export type StarColor = 'yellow' | 'red' | 'green' | 'blue';

export type SecurityLevel = 'safe' | 'contested' | 'lawless';

export type EconomyType = 'mining' | 'tech' | 'energy' | 'black_market';

export type GameMode =
  | 'TITLE'
  | 'SURFACE'
  | 'SURFACE_SHIP'
  | 'SHIP_INTERIOR'
  | 'CAVE'
  | 'DUNGEON'
  | 'SPACE'
  | 'ANIM_TAKEOFF'
  | 'ANIM_LANDING'
  | 'ANIM_WARP';

export type ShipPaintId = 'pioneer' | 'cobalt' | 'crimson' | 'imperial' | 'obsidian';

export type UndergroundArchetype =
  | 'crystal'
  | 'magma'
  | 'fungal'
  | 'abyssal'
  | 'clockwork'
  | 'shadow';

export type BossAttackPattern = 'spread' | 'nova' | 'charge' | 'spiral';

export type WeaponId =
  | 'pulse_laser'
  | 'plasma_shotgun'
  | 'cryo_rifle'
  | 'arc_cannon'
  | 'singularity_lance';

export type MachineType =
  | 'basic_bench'
  | 'tool_bench'
  | 'tailor_bench'
  | 'accessory_bench'
  | 'suit_forge'
  | 'weapon_bench'
  | 'ship_yard';

export type OutfitId =
  | 'pioneer_suit'
  | 'polar_parka'
  | 'hazmat_rig'
  | 'titan_plate'
  | 'nebula_mantle';

export type ToolId =
  | 'basic_cutter'
  | 'plasma_pick'
  | 'titanium_drill'
  | 'quantum_extractor';

export type AccessoryId =
  | 'pack_tactical'
  | 'pack_quantum'
  | 'boots_grav'
  | 'core_aegis'
  | 'visor_omni'
  | 'magnet_coil';

export interface EquipmentState {
  equippedOutfit: OutfitId;
  unlockedOutfits: OutfitId[];
  equippedTool: ToolId;
  unlockedTools: ToolId[];
  equippedAccessories: AccessoryId[]; // up to 2 slots
  unlockedAccessories: AccessoryId[];
}

export type ShipDecorType =
  | 'storage_crate'
  | 'basic_bench'
  | 'tool_bench'
  | 'tailor_bench'
  | 'accessory_bench'
  | 'suit_forge'
  | 'weapon_bench'
  | 'ship_yard'
  | 'fuel_bench'
  | 'alien_plant'
  | 'captain_bed'
  | 'holo_table'
  | 'plasma_lamp'
  | 'star_rug'
  | 'crystal_pedestal'
  | 'boss_trophy';

export interface PlacedShipDecor {
  id: string;
  type: ShipDecorType;
  tx: number;
  ty: number;
}

export interface PlacedSurfaceMachine {
  id: string;
  type: MachineType;
  planetId: string;
  tx: number;
  ty: number;
}

export interface WeaponLoadout {
  equipped: WeaponId;
  levels: Record<WeaponId, number>; // 0 = locked/uncrafted, 1..5 = upgrade level
}

export interface LandingValidation {
  canLand: boolean;
  reason: string | null;
}

export type TileKind =
  | 'deepWater'
  | 'shallowWater'
  | 'shore'
  | 'ground'
  | 'groundAlt'
  | 'highland'
  | 'cliff';

export interface BiomePalette {
  deepWater: string;
  shallowWater: string;
  waterShimmer: string;
  shore: string;
  ground: string;
  groundAlt: string;
  groundSpeck: string;
  highland: string;
  highlandSpeck: string;
  cliff: string;
  cliffFace: string;
  cliffFaceDark: string;
  cliffTop: string;
  floraPrimary: string;
  floraSecondary: string;
  floraTrunk: string;
  mineralPrimary: string;
  mineralGlow: string;
  ambientTint: string;
  weatherColor: string;
  spaceColorA: string;
  spaceColorB: string;
  atmosphereColor: string;
}

export type WeatherType = 'none' | 'spores' | 'dust' | 'snow' | 'embers' | 'acidRain' | 'shards';

export type WeatherEventKind =
  | 'spore_storm'
  | 'sandstorm'
  | 'blizzard'
  | 'meteor_shower'
  | 'acid_storm'
  | 'prism_storm'
  | 'typhoon'
  | 'gravity_storm';

export type WeatherPhase = 'calm' | 'incoming' | 'active' | 'clearing';

export interface AtmosphereProfile {
  composition: string;
  density: 'Rarefeita' | 'Moderada' | 'Densa' | 'Espessa';
  skyToneLabel: string;
  breathable: boolean;
}

export interface WeatherEventProfile {
  kind: WeatherEventKind;
  name: string;
  briefHint: string;
  effectSummary: string;
  tempDeltaC: number;
  shieldDrainPerSec: number;
  jetpackBonus: boolean;
}

export type MobBodyShape =
  | 'quadruped'
  | 'arachnid'
  | 'slime'
  | 'biped'
  | 'floating_eye'
  | 'beetle';

export type MobHeadStyle =
  | 'horned'
  | 'crowned'
  | 'cyclops'
  | 'mandibles'
  | 'antennae'
  | 'masked';

export interface MobBlueprint {
  id: string;
  speciesName: string;
  hostile: boolean;
  habitat: 'surface' | 'underground' | 'boss';
  bodyShape: MobBodyShape;
  headStyle: MobHeadStyle;
  limbs: number;
  hasWings: boolean;
  hasSpikes: boolean;
  hasTail: boolean;
  attackStyle: 'none' | 'melee' | 'ranged';
  bossPattern?: BossAttackPattern;
  isCaveBoss?: boolean;
  colorPrimary: string;
  colorSecondary: string;
  eyeColor: string;
  projectileColor: string;
  sizeScale: number;
  maxHp: number;
  damage: number;
  speed: number;
  dropResource: ResourceId;
  dropAmount: number;
  unitReward: number;
}

export interface PlanetData {
  id: string;
  systemId: string;
  index: number;
  seed: number;
  name: string;
  biome: BiomeType;
  biomeLabel: string;
  description: string;
  hazardLevel: 'Seguro' | 'Moderado' | 'Extremo';
  temperatureC: number;
  gravity: number;
  weather: WeatherType;
  atmosphere: AtmosphereProfile;
  climateLabel: string;
  floraDensityLabel: string;
  faunaDensityLabel: string;
  subBiomes: string[];
  floraTrait: string;
  weatherEvent: WeatherEventProfile;
  palette: BiomePalette;
  primaryResource: ResourceId;
  secondaryResource: ResourceId;
  orbitRadius: number;
  orbitAngle: number;
  visualRadius: number;
  hasRing: boolean;
  ringColor: string;
  floraSpeciesName: string;
  peacefulMob: MobBlueprint;
  hostileSurfaceMob: MobBlueprint;
  hostileCaveMob: MobBlueprint;
  dungeonBossMob: MobBlueprint;
}

export interface GalaxyInfo {
  index: number; // 0 = Galáxia #1 (Euclides Pixel), 1 = Hilbert Prime, etc.
  name: string;
  archetype: 'Equilibrada' | 'Exuberante' | 'Hostil' | 'Ancestral';
  nebulaColorA: string;
  nebulaColorB: string;
  threatMultiplier: number;
}

export interface StarSystem {
  id: string;
  galaxyIndex: number;
  sectorX: number;
  sectorY: number;
  systemIndexInSector: number;
  seed: number;
  name: string;
  starType: string;
  starColor: StarColor;
  starHex: string;
  starGlow: string;
  securityLevel: SecurityLevel;
  economyType: EconomyType;
  priceMultipliers: Record<SellableResourceId, number>;
  economyTier: 1 | 2 | 3;
  conflictLevel: 'Pacífico' | 'Moderado' | 'Alto';
  gx: number; // -95..95 within sector map
  gy: number;
  planets: PlanetData[];
}

export type PropKind =
  | 'flora'
  | 'mineral'
  | 'crystal'
  | 'monolith'
  | 'caveEntrance'
  | 'dungeonEntrance'
  | 'chest';

export interface WorldProp {
  id: string;
  kind: PropKind;
  variant: number;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  resource: ResourceId;
  yieldAmount: number;
  solid: boolean;
  radius: number;
  scanned: boolean;
  opened?: boolean;
  hitFlash: number;
  label: string;
  entranceSeed?: number;
}

export interface MobEntity {
  id: string;
  blueprint: MobBlueprint;
  x: number;
  y: number;
  vx: number;
  vy: number;
  hp: number;
  maxHp: number;
  dir: number;
  animTimer: number;
  aiTimer: number;
  attackCooldown: number;
  hitFlash: number;
  slowTimer?: number;
  aiState: 'idle' | 'wander' | 'chase' | 'flee';
  scanned: boolean;
}

export interface ChunkData {
  key: string;
  cx: number;
  cy: number;
  tiles: TileKind[];
  levels: number[];
  ramps: boolean[];
  props: WorldProp[];
  mobs: MobEntity[];
  canvas: HTMLCanvasElement | null;
}

export type UndergroundTile = 'void' | 'wall' | 'floor' | 'floorAlt' | 'water' | 'exit';

export interface UndergroundMap {
  id: string;
  kind: 'CAVE' | 'DUNGEON';
  archetype: UndergroundArchetype;
  archetypeLabel: string;
  themeColors: {
    wall: string;
    wallTop: string;
    floor: string;
    floorAlt: string;
    accent: string;
  };
  name: string;
  width: number;
  height: number;
  tiles: UndergroundTile[];
  spawnX: number;
  spawnY: number;
  returnSurfaceX: number;
  returnSurfaceY: number;
  props: WorldProp[];
  mobs: MobEntity[];
  canvas: HTMLCanvasElement | null;
}

export interface SpaceAsteroid {
  id: string;
  x: number;
  y: number;
  radius: number;
  hp: number;
  maxHp: number;
  resource: ResourceId;
  variant: number;
  angle: number;
  rotSpeed: number;
  hitFlash: number;
}

export interface SpaceAnomaly {
  id: string;
  x: number;
  y: number;
  kind: 'freighter' | 'beacon';
  name: string;
  looted: boolean;
  rewardUnits: number;
  rewardEther: number;
}

export interface SpacePirate {
  id: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  hp: number;
  maxHp: number;
  fireCooldown: number;
  hitFlash: number;
  rewardUnits: number;
}

export interface Inventory {
  carbon: number;
  iron: number;
  silicon: number;
  ether: number;
  thrusterFuel: number;
  warpFuel: number;
  ancientCore: number;
  refinedAlloy: number;
  synthFiber: number;
  precisionCircuit: number;
  armorWeave: number;
  resonantCrystal: number;
  units: number;
}

export interface Upgrades {
  // Exosuit & Multitool (1..4)
  miningLevel: number;
  jetpackLevel: number;
  scannerLevel: number;
  shieldLevel: number;
  // Spaceship Evolution (1..5)
  shipHullLevel: number; // 1..5 -> physically grows ship size, wings, cannons & visual class!
  shipEngineLevel: number; // 1..5 -> planetary flight speed, orbital speed & pulse cruise!
  shipCargoLevel: number; // 1..5 -> max resource storage capacity!
  shipHyperdriveLevel: number; // 1..5 -> warp jump distance & intergalactic jumps!
  shipPaint: ShipPaintId;
}

export interface DiscoveryEntry {
  id: string;
  category: 'planet' | 'flora' | 'fauna' | 'hostile' | 'monolith' | 'dungeon' | 'galaxy' | 'weather';
  name: string;
  subtitle: string;
  planetName: string;
  reward: number;
  discoveredAt: number;
}

export interface ExplorerStats {
  level: number;
  xp: number;
  totalJumps: number;
  mobsDefeated: number;
  bossesDefeated: number;
  asteroidsMined: number;
  galaxiesVisited: number[];
}

export interface SaveState {
  galaxySeed: string;
  galaxyIndex: number;
  sectorX: number;
  sectorY: number;
  currentSystemIndex: number;
  currentPlanetIndex: number;
  mode: 'SURFACE' | 'SPACE' | 'SHIP_INTERIOR';
  shipFuel: number;
  shipDecorations: PlacedShipDecor[];
  surfaceMachines: PlacedSurfaceMachine[];
  weapons: WeaponLoadout;
  equipment?: EquipmentState;
  inventory: Inventory; // Player backpack inventory (legacy key preserved for migration)
  shipInventory?: Inventory; // Dedicated ship cargo hold
  upgrades: Upgrades;
  discoveries: DiscoveryEntry[];
  discoveredPlanetIds: string[];
  minedPropIds: string[];
  stats: ExplorerStats;
}

export interface HudActionButton {
  type:
    | 'board_ship'
    | 'enter_ship_interior'
    | 'exit_ship_interior'
    | 'sit_cockpit'
    | 'start_engine'
    | 'refuel_ship'
    | 'open_ship_hangar'
    | 'use_decor_item'
    | 'use_surface_machine'
    | 'land_on_planet'
    | 'launch_orbit'
    | 'enter_cave'
    | 'enter_dungeon'
    | 'exit_underground'
    | 'open_chest'
    | 'land_from_space'
    | 'dock_station'
    | 'loot_anomaly'
    | 'toggle_pulse';
  label: string;
  targetName: string;
  disabledReason?: string;
  planetIndex?: number;
  entranceId?: string;
  entranceSeed?: number;
  anomalyId?: string;
  decorId?: string;
  machineType?: MachineType;
}

export interface LandmarkCelebration {
  kind: 'cave' | 'dungeon';
  title: string;
  subtitle: string;
  reward: number;
}

export type DirectionalScanFilter = 'all' | 'landmarks' | 'minerals' | 'life';

export interface DirectionalScanTarget {
  id: string;
  kind: 'dungeon' | 'cave' | 'mineral' | 'flora' | 'fauna' | 'hostile' | 'chest';
  label: string;
  distanceTiles: number;
  bearingLabel: string;
  signalStrength: number; // 0..1
  discovered: boolean;
  color: string;
  analyzeProgress: number; // 0..1
}

export interface DirectionalScanSnapshot {
  active: boolean;
  filter: DirectionalScanFilter;
  aimBearingLabel: string;
  aimDeg: number;
  lockedTarget: DirectionalScanTarget | null;
  targetsInCone: number;
  offAxisHint: string | null;
}

export interface HudSnapshot {
  mode: GameMode;
  galaxyName: string;
  galaxyIndex: number;
  sectorLabel: string;
  systemName: string;
  starColor: StarColor;
  starHex: string;
  securityLevel: SecurityLevel;
  economyType: EconomyType;
  planetName: string;
  zoneSubtitle: string;
  biomeLabel: string;
  hazardLevel: string;
  temperatureC: number;
  currentTempC: number;
  weatherPhase: WeatherPhase;
  weatherEventName: string;
  weatherIntensity: number;
  weatherAlert: string | null;
  activeWeatherEffects: string[];
  isSheltered: boolean;
  landingStatus: LandingValidation | null;
  equippedWeapon: WeaponId;
  nearShip: boolean;
  shipDistanceTiles: number | null;
  atmospherePhaseLabel: string | null;
  altitudeKm: number | null;
  shipFuel: number;
  shipEngineRunning: boolean;
  shipIgnitionProgress: number;
  landmarkCelebration: LandmarkCelebration | null;
  playerTileX: number;
  playerTileY: number;
  elevationLevel: number;
  shield: number;
  maxShield: number;
  jetpack: number;
  maxJetpack: number;
  shipSpeedLabel: string;
  pulseActive: boolean;
  navTargetName: string | null;
  navTargetDist: number | null;
  transitionBanner: string | null;
  contextAction: HudActionButton | null;
  secondaryAction: HudActionButton | null;
  scanCooldown: number;
  directionalScan: DirectionalScanSnapshot;
  cameraZoom: number;
  fps: number;
}

export interface ControlInput {
  moveX: number; // -1..1
  moveY: number; // -1..1
  mining: boolean;
  jetpack: boolean;
  scanTriggered: boolean;
  actionTriggered: boolean;
  secondaryTriggered: boolean;
}
