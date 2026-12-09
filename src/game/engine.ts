import { audio } from './audio';
import {
  DEFAULT_EQUIPMENT,
  getEquipmentBonuses,
  getStationDef,
  isStationType,
} from './crafting';
import {
  canPlaceDecorAt,
  getDecorMeta,
  getShipInteriorLayout,
  isInteriorTileWalkable,
  ShipInteriorLayout,
} from './shipInterior';
import {
  bakeChunkCanvas,
  bakeUndergroundCanvas,
  drawLootDropPixel,
  drawPlayerPixel,
  drawProceduralMobPixel,
  drawPropPixel,
  drawShipDecorPixel,
  drawShipInteriorMap,
  drawSpaceAnomalyPixel,
  drawSpacePiratePixel,
  drawSpaceshipPixel,
  drawSurfaceMachinePixel,
  getSpacePlanetSprite,
} from './sprites';
import {
  ChunkData,
  ControlInput,
  DirectionalScanFilter,
  DirectionalScanSnapshot,
  DirectionalScanTarget,
  DiscoveryEntry,
  EquipmentState,
  GalaxyInfo,
  GameMode,
  HudActionButton,
  HudSnapshot,
  LandmarkCelebration,
  LandingValidation,
  MachineType,
  MobEntity,
  PlacedShipDecor,
  PlacedSurfaceMachine,
  PlanetData,
  ResourceId,
  ShipDecorType,
  SpaceAnomaly,
  SpaceAsteroid,
  SpacePirate,
  StarSystem,
  UndergroundMap,
  Upgrades,
  WeaponId,
  WeaponLoadout,
  WeatherPhase,
  WorldProp,
} from './types';
import {
  DEFAULT_WEAPONS,
  getWeaponDef,
  getWeaponRuntimeStats,
} from './weapons';
import {
  canStepBetween,
  CHUNK_SIZE,
  findLandmarksInRange,
  findNearestUndiscoveredLandmark,
  generateCaveMap,
  generateChunk,
  generateDungeonMap,
  generateSpaceAnomalies,
  generateSpaceAsteroids,
  generateSpacePirates,
  getElevationAt,
  RESOURCE_META,
  SHIP_CLASSES,
  STAR_COLOR_META,
  TILE_SIZE,
} from './worldGen';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
}

interface FloatingText {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

interface Projectile {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  fromPlayer: boolean;
  damage: number;
  color: string;
  weaponId?: WeaponId;
  aoeRadius?: number;
  chainTargets?: number;
  slowSeconds?: number;
  size?: number;
}

interface ArcBolt {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  life: number;
  maxLife: number;
  color: string;
}

interface LightningStrike {
  targetX: number; // world px
  targetY: number;
  timer: number;
  maxTimer: number;
  radius: number;
  color: string;
}

interface WeatherDrop {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  phase: number;
}

interface MeteorImpact {
  targetX: number; // world px
  targetY: number; // world px
  z: number; // height above ground in px (drops to 0)
  maxZ: number;
  speed: number;
  radius: number;
}

interface WarpRequest {
  galaxy: GalaxyInfo;
  system: StarSystem;
  planetIndex: number;
  isIntergalactic: boolean;
}

interface LootDrop {
  id: string;
  x: number; // tile coords
  y: number;
  vx: number;
  vy: number;
  z: number; // px height bounce
  vz: number;
  kind: 'resource' | 'units';
  resource?: ResourceId;
  amount: number;
  rarity: 'common' | 'rare' | 'epic' | 'legendary';
  color: string;
  label: string;
  life: number;
  isUnderground: boolean;
  rejectCooldown?: number;
}

interface CelebrationRing {
  x: number; // world px
  y: number;
  radius: number;
  maxRadius: number;
  color: string;
}

export interface EngineCallbacks {
  onCollectResource: (resource: ResourceId, amount: number, target?: 'player' | 'ship') => boolean;
  onAddUnits: (amount: number) => void;
  onConsumeThrusterFuel: () => boolean;
  onShipFuelChange: (fuel: number) => void;
  onPropMined: (propId: string, kind?: WorldProp['kind'], resource?: ResourceId) => void;
  onDiscovery: (entry: DiscoveryEntry) => void;
  onStatEvent: (kind: 'jump' | 'mob' | 'boss' | 'asteroid') => void;
  onPlayerDeath: (inSpace: boolean) => void;
  onModeChange: (mode: GameMode, planetIndex: number) => void;
  onPlanetLanded: (planet: PlanetData) => void;
  onSystemArrived: (galaxyIndex: number, sectorX: number, sectorY: number, systemIndexInSector: number, planetIndex: number) => void;
  onOpenStation: () => void;
  onOpenShipHangar: () => void;
  onOpenInventory: () => void;
  onOpenGalaxy: () => void;
  onOpenMachine: (machine: MachineType) => void;
  onDecorTileTap: (tx: number, ty: number, canPlace: boolean, existingDecor: PlacedShipDecor | null) => void;
  onSurfaceBuildTap: (tx: number, ty: number, canPlace: boolean, reason: string | null) => void;
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onToast: (message: string) => void;
}

export class AstroEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private callbacks: EngineCallbacks;

  private mode: GameMode = 'TITLE';
  private galaxy: GalaxyInfo;
  private system: StarSystem;
  private planet: PlanetData;
  private upgrades: Upgrades;
  private minedPropIds: Set<string>;
  private discoveredIds: Set<string>;

  // Surface Chunks & Underground Maps cache
  private chunks = new Map<string, ChunkData>();
  private undergroundCache = new Map<string, UndergroundMap>();
  private activeUnderground: UndergroundMap | null = null;

  // Player state (in tile coords)
  private playerX = 0;
  private playerY = 3.9;
  private playerDir = 0;
  private walkPhase = 0;
  private shield = 100;
  private maxShield = 100;
  private playerLevel = 1;
  private jetpack = 100;
  private maxJetpack = 100;
  private hurtFlash = 0;
  private invulnTimer = 0;

  // Planet Ship state (tile coords)
  private shipSurfaceX = 0;
  private shipSurfaceY = 0;
  private shipSurfaceVx = 0;
  private shipSurfaceVy = 0;
  private shipSurfaceAngle = -Math.PI / 2;

  // Ship Fuel & Engine Ignition State
  private shipFuel = 55; // 0..100%
  private shipEngineRunning = false;
  private shipIgnitionTimer = 0; // >0 while starting up
  private shipIgnitionDuration = 1.15;
  private engineOffHintCooldown = 0;

  // Walkable Expandable Ship Interior & Custom Decorations
  private interiorLayout: ShipInteriorLayout = getShipInteriorLayout(1);
  private interiorPlayerX = 5.5;
  private interiorPlayerY = 6.2;
  private shipDecorations: PlacedShipDecor[] = [];
  private decorMode = false;
  private selectedDecorType: ShipDecorType | null = null;
  private decorRemoveMode = false;

  // Physical Mob Loot Drops & Landmark Discovery Celebration
  private lootDrops: LootDrop[] = [];
  private landmarkCelebration: LandmarkCelebration | null = null;
  private landmarkCelebrationTimer = 0;
  private celebrationRings: CelebrationRing[] = [];

  // Orbital Space state (vast logical pixel space!)
  private spaceX = 0;
  private spaceY = 1280;
  private spaceVx = 0;
  private spaceVy = 0;
  private spaceAngle = -Math.PI / 2;
  private asteroids: SpaceAsteroid[] = [];
  private anomalies: SpaceAnomaly[] = [];
  private pirates: SpacePirate[] = [];
  private fireCooldown = 0;
  private stationAngle = 0.7;
  private stationOrbitRadius = 680;

  // Pulse Drive / Interplanetary Navigation
  private navTargetPlanetIndex: number | null = null;
  private pulseAutoPilot = false;
  private currentSpeedDisplay = 0;

  // Cinematic Transition Animations (Takeoff, Atmospheric Entry, Hyperspace Warp)
  private animTimer = 0;
  private animDuration = 2.1;
  private animBanner: string | null = null;
  private atmospherePhaseLabel: string | null = null;
  private altitudeKm: number | null = null;
  private landingDustSpawned = false;
  private pendingWarp: WarpRequest | null = null;
  private pendingPulseAfterTakeoff: number | null = null;
  private landingTargetPlanet: PlanetData | null = null;
  private warpStars: { angle: number; dist: number; speed: number; color: string; size: number }[] = [];

  // Dynamic Biome-Specific Weather Event State
  private weatherPhase: WeatherPhase = 'calm';
  private weatherTimer = 22;
  private weatherIntensity = 0; // 0..1 smooth blend
  private weatherAlert: string | null = null;
  private lightningFlash = 0;
  private lightningStrikeTimer = 0;
  private lightningStrikes: LightningStrike[] = [];
  private meteorSpawnTimer = 0;
  private meteors: MeteorImpact[] = [];
  private cameraShake = 0;

  // Weapons, Equipment & Outdoor Upgrade Machines
  private weapons: WeaponLoadout = {
    equipped: DEFAULT_WEAPONS.equipped,
    levels: { ...DEFAULT_WEAPONS.levels },
  };
  private equipment: EquipmentState = {
    ...DEFAULT_EQUIPMENT,
    unlockedOutfits: [...DEFAULT_EQUIPMENT.unlockedOutfits],
    unlockedTools: [...DEFAULT_EQUIPMENT.unlockedTools],
    unlockedAccessories: [...DEFAULT_EQUIPMENT.unlockedAccessories],
    equippedAccessories: [...DEFAULT_EQUIPMENT.equippedAccessories],
  };
  private surfaceMachines: PlacedSurfaceMachine[] = [];
  private surfaceBuildMode = false;
  private selectedSurfaceMachine: MachineType = 'basic_bench';
  private arcBolts: ArcBolt[] = [];

  // Camera
  private camX = 0;
  private camY = 0;
  private currentZoom = 1;
  private userZoom = 1;
  private titlePanX = 0;
  private titlePanY = 0;

  // Projectiles, Particles & Effects
  private projectiles: Projectile[] = [];
  private particles: Particle[] = [];
  private floatingTexts: FloatingText[] = [];
  private weatherDrops: WeatherDrop[] = [];
  private scanWaveRadius = 0;
  private scanWaveMax = 140;
  private scanActive = false;
  private scanHighlightTimer = 0;
  private scanCooldown = 0;
  private directionalScanActive = false;
  private directionalScanFilter: DirectionalScanFilter = 'all';
  private directionalAimAngle = Math.PI / 2;
  private pointerAimActive = false;
  private pointerLogicalX = 160;
  private pointerLogicalY = 120;
  private directionalPingTimer = 0;
  private directionalLockId: string | null = null;
  private directionalAnalyzeProgress = 0;
  private directionalConeHits: Array<{
    id: string;
    x: number;
    y: number;
    kind: DirectionalScanTarget['kind'];
    label: string;
    dist: number;
    angle: number;
    bearingLabel: string;
    strength: number;
    discovered: boolean;
    color: string;
    prop?: WorldProp;
    mob?: MobEntity;
  }> = [];
  private directionalSnapshot: DirectionalScanSnapshot = {
    active: false,
    filter: 'all',
    aimBearingLabel: 'Sul',
    aimDeg: 180,
    lockedTarget: null,
    targetsInCone: 0,
    offAxisHint: null,
  };
  private transitionFlash = 0;
  private activeBeamTarget: { x: number; y: number } | null = null;

  // Input
  private input: ControlInput = {
    moveX: 0,
    moveY: 0,
    mining: false,
    jetpack: false,
    scanTriggered: false,
    actionTriggered: false,
    secondaryTriggered: false,
  };

  // Loop
  private rafId = 0;
  private lastFrameTime = 0;
  private time = 0;
  private hudTimer = 0;
  private fpsFrames = 0;
  private fpsTimer = 0;
  private currentFps = 60;
  private logicalW = 320;
  private logicalH = 240;
  private basePixelScale = 3;

  private stars: { x: number; y: number; depth: number; color: string; size: number }[] = [];

  constructor(
    canvas: HTMLCanvasElement,
    galaxy: GalaxyInfo,
    system: StarSystem,
    planetIndex: number,
    upgrades: Upgrades,
    minedPropIds: Set<string>,
    discoveredIds: Set<string>,
    callbacks: EngineCallbacks
  ) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false })!;
    this.galaxy = galaxy;
    this.system = system;
    this.planet = system.planets[planetIndex] || system.planets[0];
    this.upgrades = { ...upgrades };
    this.minedPropIds = new Set(minedPropIds);
    this.discoveredIds = new Set(discoveredIds);
    this.callbacks = callbacks;

    this.initStars();
    this.initWarpStars();
    this.initWeather();
    this.rebuildSpaceEntities();
    this.positionShipNearPlanet(this.planet);
    this.resize();
    this.updateUpgrades(upgrades);
    this.canvas.addEventListener('pointermove', this.handlePointerMove);
  }

  private handlePointerMove = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse') return;
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const nx = (e.clientX - rect.left) / rect.width;
    const ny = (e.clientY - rect.top) / rect.height;
    this.pointerLogicalX = nx * this.logicalW;
    this.pointerLogicalY = ny * this.logicalH;
    this.pointerAimActive = true;
  };

  private initStars() {
    this.stars = [];
    const starColors = ['#F8FAFC', '#BAE6FD', '#FDE68A', '#CBD5E1', '#C4B5FD'];
    for (let i = 0; i < 180; i++) {
      this.stars.push({
        x: (Math.random() - 0.5) * 3200,
        y: (Math.random() - 0.5) * 3200,
        depth: 0.12 + Math.random() * 0.72,
        color: starColors[i % starColors.length],
        size: i % 9 === 0 ? 2 : 1,
      });
    }
  }

  private initWarpStars() {
    this.warpStars = [];
    const cols = ['#F8FAFC', '#38BDF8', '#A78BFA', '#FDE047', '#F472B6'];
    for (let i = 0; i < 110; i++) {
      this.warpStars.push({
        angle: Math.random() * Math.PI * 2,
        dist: 4 + Math.random() * 190,
        speed: 140 + Math.random() * 300,
        color: cols[i % cols.length],
        size: i % 4 === 0 ? 2 : 1,
      });
    }
  }

  private initWeather() {
    this.weatherDrops = [];
    for (let i = 0; i < 96; i++) {
      this.weatherDrops.push({
        x: Math.random() * 520,
        y: Math.random() * 340,
        vx: -18 - Math.random() * 24,
        vy: 24 + Math.random() * 34,
        size: Math.random() > 0.72 ? 2 : 1,
        phase: Math.random() * Math.PI * 2,
      });
    }
  }

  private resetWeatherForPlanet() {
    this.weatherPhase = 'calm';
    const calmFactor = STAR_COLOR_META[this.system.starColor].stormCalmFactor;
    // Higher-risk star zones trigger planetary storms significantly faster!
    this.weatherTimer = (18 + Math.random() * 8) * calmFactor;
    this.weatherIntensity = 0;
    this.weatherAlert = null;
    this.lightningFlash = 0;
    this.meteors = [];
    this.meteorSpawnTimer = 0;
  }

  private rebuildSpaceEntities() {
    this.asteroids = generateSpaceAsteroids(this.system);
    this.anomalies = generateSpaceAnomalies(this.system);
    this.pirates = generateSpacePirates(this.system);
  }

  public resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = this.canvas.getBoundingClientRect();
    const cssW = Math.max(300, rect.width || window.innerWidth);
    const cssH = Math.max(240, rect.height || window.innerHeight);

    this.canvas.width = Math.floor(cssW * dpr);
    this.canvas.height = Math.floor(cssH * dpr);

    const minDim = Math.min(cssW, cssH);
    const scale = minDim < 460 ? 2 : minDim < 760 ? 2.5 : 3;
    this.basePixelScale = scale * dpr;
    this.updateLogicalSize();
  }

  private updateLogicalSize() {
    const effectiveScale = this.basePixelScale * this.currentZoom;
    this.logicalW = Math.ceil(this.canvas.width / effectiveScale);
    this.logicalH = Math.ceil(this.canvas.height / effectiveScale);
  }

  public start() {
    this.lastFrameTime = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - this.lastFrameTime) / 1000);
      this.lastFrameTime = now;
      this.update(dt);
      this.render();
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  public stop() {
    cancelAnimationFrame(this.rafId);
    this.canvas.removeEventListener('pointermove', this.handlePointerMove);
  }

  public adjustUserZoom(factor: number): number {
    const next = Math.max(0.55, Math.min(1.85, Math.round(this.userZoom * factor * 1000) / 1000));
    if (next !== this.userZoom) {
      this.userZoom = next;
      this.emitHud();
    }
    return this.userZoom;
  }

  public setUserZoom(nextZoom: number): number {
    const next = Math.max(0.55, Math.min(1.85, Math.round(nextZoom * 1000) / 1000));
    if (next !== this.userZoom) {
      this.userZoom = next;
      this.emitHud();
    }
    return this.userZoom;
  }

  public toggleDirectionalScan(force?: boolean): boolean {
    const canUse =
      this.mode === 'SURFACE' ||
      this.mode === 'SURFACE_SHIP' ||
      this.mode === 'CAVE' ||
      this.mode === 'DUNGEON';
    const next = force !== undefined ? force && canUse : !this.directionalScanActive && canUse;
    if (next !== this.directionalScanActive) {
      this.directionalScanActive = next;
      this.directionalPingTimer = 0.15;
      this.directionalLockId = null;
      this.directionalAnalyzeProgress = 0;
      if (!next) {
        this.directionalConeHits = [];
      }
      audio.playVisorToggle(next);
      this.emitHud();
    }
    return this.directionalScanActive;
  }

  public setDirectionalScanFilter(filter: DirectionalScanFilter) {
    this.directionalScanFilter = filter;
    this.directionalLockId = null;
    this.directionalAnalyzeProgress = 0;
    this.directionalPingTimer = 0.12;
    audio.playPickup();
    this.emitHud();
  }

  public cycleDirectionalScanFilter(): DirectionalScanFilter {
    const order: DirectionalScanFilter[] = ['all', 'landmarks', 'minerals', 'life'];
    const idx = order.indexOf(this.directionalScanFilter);
    const next = order[(idx + 1) % order.length];
    this.setDirectionalScanFilter(next);
    return next;
  }

  public setMode(mode: GameMode) {
    this.mode = mode;
    this.projectiles = [];
    this.activeBeamTarget = null;
    this.pulseAutoPilot = false;

    if (mode === 'SURFACE') {
      this.transitionFlash = 0.45;
      this.activeUnderground = null;
      this.decorMode = false;
      this.camX = this.playerX * TILE_SIZE;
      this.camY = this.playerY * TILE_SIZE;
      this.registerPlanetDiscovery(this.planet);
    } else if (mode === 'SHIP_INTERIOR') {
      this.transitionFlash = 0.25;
      this.activeUnderground = null;
      this.interiorLayout = getShipInteriorLayout(this.upgrades.shipHullLevel);
      this.interiorPlayerX = this.interiorLayout.spawnX;
      this.interiorPlayerY = this.interiorLayout.spawnY;
      this.playerDir = 1; // face cockpit
      this.camX = (this.interiorLayout.width * TILE_SIZE) / 2;
      this.camY = (this.interiorLayout.height * TILE_SIZE) / 2;
    } else if (mode === 'SURFACE_SHIP') {
      this.transitionFlash = 0.2;
      this.decorMode = false;
      this.shipSurfaceVx = 0;
      this.shipSurfaceVy = 0;
      // Engine always starts OFF when entering cockpit — player must ignite!
      this.shipEngineRunning = false;
      this.shipIgnitionTimer = 0;
      this.camX = this.shipSurfaceX * TILE_SIZE;
      this.camY = this.shipSurfaceY * TILE_SIZE;
    } else if (mode === 'SPACE') {
      this.transitionFlash = 0.45;
      this.activeUnderground = null;
      this.decorMode = false;
      this.shipEngineRunning = true;
      this.camX = this.spaceX;
      this.camY = this.spaceY;
    }
    this.emitHud();
  }

  public setShipFuel(fuel: number) {
    this.shipFuel = Math.max(0, Math.min(100, fuel));
    this.emitHud();
  }

  public refuelShipTank(amount: number) {
    this.shipFuel = Math.max(0, Math.min(100, this.shipFuel + amount));
    this.callbacks.onShipFuelChange(Math.round(this.shipFuel));
    this.emitHud();
  }

  public setShipDecorations(items: PlacedShipDecor[]) {
    this.shipDecorations = items;
  }

  public setSurfaceMachines(items: PlacedSurfaceMachine[]) {
    this.surfaceMachines = items;
  }

  public setWeapons(loadout: WeaponLoadout) {
    this.weapons = {
      equipped: loadout.equipped,
      levels: { ...loadout.levels },
    };
    this.emitHud();
  }

  public setSurfaceBuildState(active: boolean, machineType: MachineType) {
    this.surfaceBuildMode = active;
    this.selectedSurfaceMachine = machineType;
  }

  public setDecorState(active: boolean, selectedType: ShipDecorType | null, removeMode: boolean) {
    this.decorMode = active;
    this.selectedDecorType = selectedType;
    this.decorRemoveMode = removeMode;
  }

  private getInteriorFrontTile(): { tx: number; ty: number } {
    let fx = Math.floor(this.interiorPlayerX);
    let fy = Math.floor(this.interiorPlayerY);
    if (this.playerDir === 0) fy += 1;
    else if (this.playerDir === 1) fy -= 1;
    else if (this.playerDir === 2) fx -= 1;
    else if (this.playerDir === 3) fx += 1;
    return { tx: fx, ty: fy };
  }

  private getSurfaceFrontTile(): { tx: number; ty: number } {
    let fx = Math.floor(this.playerX);
    let fy = Math.floor(this.playerY);
    if (this.playerDir === 0) fy += 1;
    else if (this.playerDir === 1) fy -= 1;
    else if (this.playerDir === 2) fx -= 1;
    else if (this.playerDir === 3) fx += 1;
    return { tx: fx, ty: fy };
  }

  private checkSurfaceMachinePlacement(tx: number, ty: number): { ok: boolean; reason: string | null } {
    const elev = getElevationAt(this.planet, tx, ty);
    if (elev.level === 0) return { ok: false, reason: 'Não é possível construir sobre água.' };
    const shipRadius = 2.6 + (this.upgrades.shipHullLevel - 1) * 0.45;
    if (Math.hypot(tx + 0.5 - this.shipSurfaceX, ty + 0.5 - this.shipSurfaceY) < shipRadius) {
      return { ok: false, reason: 'Muito próximo ao casco da nave.' };
    }
    const existing = this.surfaceMachines.find(
      (m) => m.planetId === this.planet.id && m.tx === tx && m.ty === ty
    );
    if (existing) return { ok: false, reason: 'Já existe uma máquina neste local.' };

    const props = this.collectNearbySurfaceProps();
    for (const p of props) {
      if (Math.hypot(tx + 0.5 - p.x, ty + 0.5 - p.y) < p.radius + 0.75) {
        return { ok: false, reason: 'Local obstruído por vegetação ou rocha.' };
      }
    }
    return { ok: true, reason: null };
  }

  public triggerSurfaceBuildAtFrontTile() {
    if (this.mode !== 'SURFACE') return;
    const { tx, ty } = this.getSurfaceFrontTile();
    const res = this.checkSurfaceMachinePlacement(tx, ty);
    this.callbacks.onSurfaceBuildTap(tx, ty, res.ok, res.reason);
  }

  public triggerDecorAtFrontTile() {
    if (this.mode !== 'SHIP_INTERIOR') return;
    const { tx, ty } = this.getInteriorFrontTile();
    const existing = this.shipDecorations.find((d) => d.tx === tx && d.ty === ty) || null;
    const canPlace = canPlaceDecorAt(this.interiorLayout, tx, ty, this.shipDecorations);
    this.callbacks.onDecorTileTap(tx, ty, canPlace, existing);
  }

  public handleCanvasPointerTap(clientX: number, clientY: number) {
    const rect = this.canvas.getBoundingClientRect();
    const dpr = this.canvas.width / Math.max(1, rect.width);
    const effectiveScale = this.basePixelScale * this.currentZoom;
    const lx = ((clientX - rect.left) * dpr) / effectiveScale;
    const ly = ((clientY - rect.top) * dpr) / effectiveScale;

    const halfW = Math.floor(this.logicalW / 2);
    const halfH = Math.floor(this.logicalH / 2);
    const ox = Math.round(halfW - this.camX);
    const oy = Math.round(halfH - this.camY);

    const tx = Math.floor((lx - ox) / TILE_SIZE);
    const ty = Math.floor((ly - oy) / TILE_SIZE);

    if (this.mode === 'SHIP_INTERIOR' && this.decorMode) {
      if (tx < 0 || tx >= this.interiorLayout.width || ty < 0 || ty >= this.interiorLayout.height) {
        return;
      }
      const existing = this.shipDecorations.find((d) => d.tx === tx && d.ty === ty) || null;
      const canPlace = canPlaceDecorAt(this.interiorLayout, tx, ty, this.shipDecorations);
      this.callbacks.onDecorTileTap(tx, ty, canPlace, existing);
      return;
    }

    if (this.mode === 'SURFACE' && this.surfaceBuildMode) {
      if (Math.hypot(tx + 0.5 - this.playerX, ty + 0.5 - this.playerY) > 6.5) {
        this.callbacks.onToast('Aproxime-se mais para construir a máquina neste local.');
        return;
      }
      const res = this.checkSurfaceMachinePlacement(tx, ty);
      this.callbacks.onSurfaceBuildTap(tx, ty, res.ok, res.reason);
    }
  }

  // Immediate load (only used for New Game / Continue / Seed Reset)
  public loadWorldImmediate(
    galaxy: GalaxyInfo,
    system: StarSystem,
    planetIndex: number,
    enterMode: 'SURFACE' | 'SPACE' | 'SHIP_INTERIOR',
    resetProgress = false
  ) {
    if (resetProgress) {
      this.discoveredIds.clear();
      this.minedPropIds.clear();
      this.shipFuel = 55;
      this.shipDecorations = [];
    }
    this.galaxy = galaxy;
    this.system = system;
    this.planet = system.planets[planetIndex] || system.planets[0];
    this.chunks.clear();
    this.undergroundCache.clear();
    this.activeUnderground = null;
    this.particles = [];
    this.floatingTexts = [];
    this.projectiles = [];
    this.arcBolts = [];
    this.lightningStrikes = [];
    this.lootDrops = [];
    this.celebrationRings = [];
    this.landmarkCelebration = null;
    this.landmarkCelebrationTimer = 0;
    this.pendingWarp = null;
    this.pendingPulseAfterTakeoff = null;
    this.navTargetPlanetIndex = null;
    this.pulseAutoPilot = false;
    this.shipSurfaceX = 0;
    this.shipSurfaceY = 0;
    this.shipEngineRunning = false;
    this.shipIgnitionTimer = 0;
    this.playerX = 0;
    this.playerY = 3.9;
    this.resetWeatherForPlanet();
    this.rebuildSpaceEntities();
    this.positionShipNearPlanet(this.planet);
    this.setMode(enterMode);
  }

  // =========================================================
  // CINEMATIC TRAVEL TRIGGERS (NO MORE INSTANT TELEPORT!)
  // =========================================================
  public startTakeoffToOrbit(pulsePlanetIndexAfter: number | null = null) {
    if (this.mode === 'ANIM_TAKEOFF' || this.mode === 'ANIM_LANDING' || this.mode === 'ANIM_WARP') {
      return;
    }
    this.activeUnderground = null;
    this.pendingPulseAfterTakeoff = pulsePlanetIndexAfter;
    this.mode = 'ANIM_TAKEOFF';
    this.animTimer = 0;
    this.animDuration = 2.25;
    this.animBanner = `DECOLANDO DE ${this.planet.name.toUpperCase()}...`;
    this.atmospherePhaseLabel = 'ATRAVESSANDO ATMOSFERA · SUBIDA ORBITAL';
    this.altitudeKm = 0;
    this.projectiles = [];
    this.arcBolts = [];
    this.lightningStrikes = [];
    this.shipSurfaceAngle = -Math.PI / 2;
    audio.playLaunchOrLand(true);
    this.callbacks.onModeChange('ANIM_TAKEOFF', this.planet.index);
    this.emitHud();
  }

  public startLandingOnPlanet(planetIndex: number) {
    if (this.mode === 'ANIM_TAKEOFF' || this.mode === 'ANIM_LANDING' || this.mode === 'ANIM_WARP') {
      return;
    }
    const target = this.system.planets[planetIndex];
    if (!target) return;
    this.landingTargetPlanet = target;
    this.planet = target;
    this.chunks.clear();
    this.undergroundCache.clear();
    this.resetWeatherForPlanet();
    this.shipSurfaceX = 0;
    this.shipSurfaceY = 0;
    this.playerX = 0;
    this.playerY = 3.9;
    this.navTargetPlanetIndex = null;
    this.pulseAutoPilot = false;
    this.landingDustSpawned = false;

    // Pre-generate spawn chunks so final cloud break shows crisp live pixel terrain!
    for (let cy = -1; cy <= 1; cy++) {
      for (let cx = -1; cx <= 1; cx++) {
        this.getOrCreateChunk(cx, cy);
      }
    }

    this.mode = 'ANIM_LANDING';
    this.animTimer = 0;
    this.animDuration = 3.6;
    this.animBanner = `ENTRADA ATMOSFÉRICA · ${target.name.toUpperCase()}`;
    this.atmospherePhaseLabel = 'EXOSFERA · APROXIMAÇÃO ORBITAL';
    this.altitudeKm = 140;
    this.projectiles = [];
    this.arcBolts = [];
    this.lightningStrikes = [];
    audio.playAtmosphereReentry();
    this.callbacks.onModeChange('ANIM_LANDING', target.index);
    this.emitHud();
  }

  public startPulseRouteToPlanet(planetIndex: number) {
    const target = this.system.planets[planetIndex];
    if (!target) return;
    this.navTargetPlanetIndex = planetIndex;

    if (this.mode === 'SPACE') {
      this.pulseAutoPilot = true;
      audio.playPulseEngage();
      this.callbacks.onToast(`Motor de Pulso ativado: rota para ${target.name}!`);
      this.emitHud();
    } else if (this.mode === 'SURFACE' || this.mode === 'SURFACE_SHIP') {
      // Automatically performs cinematic Takeoff from planet, THEN engages Pulse Drive in space!
      this.startTakeoffToOrbit(planetIndex);
    } else {
      this.callbacks.onToast('Saia da caverna/dungeon para decolar até outro planeta.');
    }
  }

  public startHyperspaceWarp(
    targetGalaxy: GalaxyInfo,
    targetSystem: StarSystem,
    targetPlanetIndex: number,
    isIntergalactic: boolean
  ) {
    if (this.mode === 'CAVE' || this.mode === 'DUNGEON') {
      this.callbacks.onToast('Volte à superfície para acionar o Hiperpropulsor.');
      return;
    }

    this.pendingWarp = {
      galaxy: targetGalaxy,
      system: targetSystem,
      planetIndex: targetPlanetIndex,
      isIntergalactic,
    };

    if (this.mode === 'SURFACE' || this.mode === 'SURFACE_SHIP') {
      // First animate Takeoff out of the atmosphere, then chain directly into Hyperspace Warp!
      this.startTakeoffToOrbit(null);
    } else {
      this.beginWarpTunnel();
    }
  }

  private beginWarpTunnel() {
    if (!this.pendingWarp) return;
    this.mode = 'ANIM_WARP';
    this.animTimer = 0;
    this.animDuration = this.pendingWarp.isIntergalactic ? 3.8 : 3.0;
    this.animBanner = this.pendingWarp.isIntergalactic
      ? `ATRAVESSANDO O NÚCLEO · GALÁXIA ${this.pendingWarp.galaxy.name.toUpperCase()}`
      : `SALTO HIPERESPACIAL · SISTEMA ${this.pendingWarp.system.name.toUpperCase()}`;
    this.projectiles = [];
    this.pulseAutoPilot = false;
    this.navTargetPlanetIndex = null;
    audio.playWarp();
    this.callbacks.onModeChange('ANIM_WARP', this.pendingWarp.planetIndex);
    this.emitHud();
  }

  private recalculateMaxShield(grantDelta = false) {
    const prevMax = this.maxShield;
    const eq = getEquipmentBonuses(this.equipment);
    const levelBonus = Math.max(0, this.playerLevel - 1) * 4;
    this.maxShield =
      100 +
      (this.upgrades.shieldLevel - 1) * 45 +
      (this.upgrades.shipHullLevel - 1) * 20 +
      eq.shieldBonus +
      levelBonus;
    if (grantDelta && this.maxShield > prevMax) {
      this.shield = Math.min(this.maxShield, this.shield + (this.maxShield - prevMax));
    } else {
      this.shield = Math.min(this.shield, this.maxShield);
    }
  }

  public setPlayerLevel(level: number) {
    const sanitized = Math.max(1, Math.floor(level));
    const leveledUp = sanitized > this.playerLevel;
    this.playerLevel = sanitized;
    this.recalculateMaxShield(leveledUp);
    this.emitHud();
  }

  public updateUpgrades(upgrades: Upgrades) {
    const prevHull = this.upgrades?.shipHullLevel ?? 1;
    this.upgrades = { ...upgrades };
    this.recalculateMaxShield(false);
    this.maxJetpack = 100 + (upgrades.jetpackLevel - 1) * 35;
    this.jetpack = Math.min(this.jetpack, this.maxJetpack);
    if (upgrades.shipHullLevel !== prevHull) {
      this.interiorLayout = getShipInteriorLayout(upgrades.shipHullLevel);
      if (this.mode === 'SHIP_INTERIOR') {
        this.interiorPlayerX = Math.max(
          1.5,
          Math.min(this.interiorLayout.width - 1.5, this.interiorPlayerX)
        );
        this.interiorPlayerY = Math.max(
          1.5,
          Math.min(this.interiorLayout.height - 1.5, this.interiorPlayerY)
        );
      }
    }
  }

  public setEquipment(equipment: EquipmentState) {
    this.equipment = {
      ...equipment,
      unlockedOutfits: [...equipment.unlockedOutfits],
      unlockedTools: [...equipment.unlockedTools],
      unlockedAccessories: [...equipment.unlockedAccessories],
      equippedAccessories: [...equipment.equippedAccessories],
    };
    this.recalculateMaxShield(false);
    this.emitHud();
  }

  public getNearbyStationTypes(): MachineType[] {
    const found = new Set<MachineType>();
    const nearShip = this.isPlayerNearShip();
    if (this.mode === 'SHIP_INTERIOR' || nearShip) {
      for (const d of this.shipDecorations) {
        if (isStationType(d.type)) found.add(d.type);
      }
    }
    if (this.mode === 'SURFACE') {
      for (const sm of this.surfaceMachines) {
        if (sm.planetId !== this.planet.id) continue;
        if (Math.hypot(sm.tx + 0.5 - this.playerX, sm.ty + 0.5 - this.playerY) <= 4.6) {
          found.add(sm.type);
        }
      }
    }
    return Array.from(found);
  }

  private isPlayerNearShip(): boolean {
    if (
      this.mode === 'SHIP_INTERIOR' ||
      this.mode === 'SURFACE_SHIP' ||
      this.mode === 'SPACE'
    ) {
      return true;
    }
    if (this.mode === 'SURFACE') {
      return Math.hypot(this.playerX - this.shipSurfaceX, this.playerY - this.shipSurfaceY) <= 7.5;
    }
    return false;
  }

  public refillVitals() {
    this.shield = this.maxShield;
    this.jetpack = this.maxJetpack;
    this.emitHud();
  }

  public setInput(partial: Partial<ControlInput>) {
    if (partial.moveX !== undefined) this.input.moveX = partial.moveX;
    if (partial.moveY !== undefined) this.input.moveY = partial.moveY;
    if (partial.mining !== undefined) this.input.mining = partial.mining;
    if (partial.jetpack !== undefined) this.input.jetpack = partial.jetpack;
    if (partial.scanTriggered) this.input.scanTriggered = true;
    if (partial.actionTriggered) this.input.actionTriggered = true;
    if (partial.secondaryTriggered) this.input.secondaryTriggered = true;
  }

  private positionShipNearPlanet(planet: PlanetData) {
    const px = Math.cos(planet.orbitAngle) * planet.orbitRadius;
    const py = Math.sin(planet.orbitAngle) * planet.orbitRadius;
    this.spaceX = px + planet.visualRadius + 70;
    this.spaceY = py;
    this.spaceVx = 0;
    this.spaceVy = 0;
    this.spaceAngle = 0;
  }

  private registerPlanetDiscovery(planet: PlanetData) {
    const id = `planet:${planet.id}`;
    if (this.discoveredIds.has(id)) return;
    this.discoveredIds.add(id);
    this.callbacks.onDiscovery({
      id,
      category: 'planet',
      name: planet.name,
      subtitle: `Planeta ${planet.biomeLabel} · ${planet.temperatureC}°C`,
      planetName: planet.name,
      reward: 120 + this.galaxy.index * 45,
      discoveredAt: Date.now(),
    });
  }

  private getOrCreateChunk(cx: number, cy: number): ChunkData {
    const key = `${cx},${cy}`;
    const existing = this.chunks.get(key);
    if (existing) return existing;

    const chunk = generateChunk(
      this.planet,
      cx,
      cy,
      this.minedPropIds,
      this.discoveredIds,
      this.system.securityLevel
    );
    bakeChunkCanvas(this.planet, chunk);
    this.chunks.set(key, chunk);

    if (this.chunks.size > 56) {
      const oldestKey = this.chunks.keys().next().value;
      if (oldestKey) this.chunks.delete(oldestKey);
    }
    return chunk;
  }

  private enterUnderground(
    kind: 'CAVE' | 'DUNGEON',
    entranceId: string,
    entranceSeed: number
  ) {
    let map = this.undergroundCache.get(entranceId);
    if (!map) {
      map =
        kind === 'CAVE'
          ? generateCaveMap(
              this.planet,
              entranceId,
              entranceSeed,
              this.playerX,
              this.playerY + 1.2,
              this.discoveredIds
            )
          : generateDungeonMap(
              this.planet,
              entranceId,
              entranceSeed,
              this.playerX,
              this.playerY + 1.2,
              this.discoveredIds
            );
      bakeUndergroundCanvas(this.planet, map);
      this.undergroundCache.set(entranceId, map);

      if (kind === 'DUNGEON') {
        const discId = `dungeon:${entranceId}`;
        if (!this.discoveredIds.has(discId)) {
          this.discoveredIds.add(discId);
          this.callbacks.onDiscovery({
            id: discId,
            category: 'dungeon',
            name: map.name,
            subtitle: `Guardião: ${this.planet.dungeonBossMob.speciesName}`,
            planetName: this.planet.name,
            reward: 160 + this.galaxy.index * 60,
            discoveredAt: Date.now(),
          });
        }
      }
    }

    this.activeUnderground = map;
    this.mode = kind;
    this.playerX = map.spawnX;
    this.playerY = map.spawnY;
    this.camX = this.playerX * TILE_SIZE;
    this.camY = this.playerY * TILE_SIZE;
    this.projectiles = [];
    this.transitionFlash = 0.5;
    audio.playPortal();
    this.callbacks.onModeChange(kind, this.planet.index);
    this.callbacks.onToast(
      kind === 'CAVE' ? `Explorando ${map.name}` : `Entrando em ${map.name} — Cuidado com o Guardião!`
    );
    this.emitHud();
  }

  private exitUnderground() {
    if (!this.activeUnderground) return;
    const rx = this.activeUnderground.returnSurfaceX;
    const ry = this.activeUnderground.returnSurfaceY;
    this.activeUnderground = null;
    this.playerX = rx;
    this.playerY = ry;
    this.mode = 'SURFACE';
    this.camX = this.playerX * TILE_SIZE;
    this.camY = this.playerY * TILE_SIZE;
    this.projectiles = [];
    this.transitionFlash = 0.45;
    audio.playPortal();
    this.callbacks.onModeChange('SURFACE', this.planet.index);
    this.emitHud();
  }

  private damagePlayer(amount: number, knockX = 0, knockY = 0) {
    if (this.invulnTimer > 0) return;
    const mitigation = 1 - (this.upgrades.shieldLevel - 1) * 0.14;
    const finalDmg = Math.max(3, Math.round(amount * mitigation));
    this.shield = Math.max(0, this.shield - finalDmg);
    this.hurtFlash = 0.25;
    this.invulnTimer = 0.55;
    audio.playPlayerHurt();

    const fx = this.mode === 'SPACE' ? this.spaceX : this.playerX * TILE_SIZE;
    const fy = this.mode === 'SPACE' ? this.spaceY - 14 : this.playerY * TILE_SIZE - 14;
    this.floatingTexts.push({
      x: fx,
      y: fy,
      text: `-${finalDmg}`,
      color: '#F87171',
      life: 0.9,
      maxLife: 0.9,
    });

    if (this.mode !== 'SPACE' && (knockX !== 0 || knockY !== 0)) {
      const nx = this.playerX + knockX * 0.55;
      const ny = this.playerY + knockY * 0.55;
      if (this.canPlayerStepTo(nx, ny, false)) {
        this.playerX = nx;
        this.playerY = ny;
      }
    }

    if (this.shield <= 0) {
      if (this.mode === 'SPACE') {
        // Emergency jump to Space Station (light penalty handled in App, NEVER loses items)
        this.spaceX = Math.cos(this.stationAngle) * this.stationOrbitRadius + 40;
        this.spaceY = Math.sin(this.stationAngle) * this.stationOrbitRadius;
        this.spaceVx = 0;
        this.spaceVy = 0;
        this.shield = this.maxShield;
        this.transitionFlash = 0.7;
        this.callbacks.onPlayerDeath(true);
      } else {
        this.activeUnderground = null;
        this.mode = 'SURFACE';
        this.playerX = this.shipSurfaceX;
        this.playerY = this.shipSurfaceY + 2.2;
        this.camX = this.playerX * TILE_SIZE;
        this.camY = this.playerY * TILE_SIZE;
        this.shield = this.maxShield;
        this.projectiles = [];
        this.transitionFlash = 0.7;
        this.callbacks.onModeChange('SURFACE', this.planet.index);
        this.callbacks.onPlayerDeath(false);
      }
    }
  }

  private update(dt: number) {
    this.time += dt;
    this.fpsFrames++;
    this.fpsTimer += dt;
    if (this.fpsTimer >= 0.6) {
      this.currentFps = Math.round(this.fpsFrames / this.fpsTimer);
      this.fpsFrames = 0;
      this.fpsTimer = 0;
    }

    if (this.transitionFlash > 0) this.transitionFlash = Math.max(0, this.transitionFlash - dt * 1.9);
    if (this.hurtFlash > 0) this.hurtFlash = Math.max(0, this.hurtFlash - dt);
    if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    if (this.lightningFlash > 0) this.lightningFlash = Math.max(0, this.lightningFlash - dt * 2.8);
    if (this.cameraShake > 0) this.cameraShake = Math.max(0, this.cameraShake - dt * 4.5);
    if (this.engineOffHintCooldown > 0) this.engineOffHintCooldown = Math.max(0, this.engineOffHintCooldown - dt);
    if (this.landmarkCelebrationTimer > 0) {
      this.landmarkCelebrationTimer = Math.max(0, this.landmarkCelebrationTimer - dt);
      if (this.landmarkCelebrationTimer === 0) {
        this.landmarkCelebration = null;
      }
    }
    for (let i = this.celebrationRings.length - 1; i >= 0; i--) {
      const r = this.celebrationRings[i];
      r.radius += dt * 115;
      if (r.radius >= r.maxRadius) this.celebrationRings.splice(i, 1);
    }
    for (let i = this.arcBolts.length - 1; i >= 0; i--) {
      this.arcBolts[i].life -= dt;
      if (this.arcBolts[i].life <= 0) this.arcBolts.splice(i, 1);
    }

    // Dynamic zoom: mode base zoom * user zoom (cinematic cutscenes keep scripted framing)
    let targetZoom = 1.0;
    let applyUserZoom = false;
    if (this.mode === 'SURFACE' || this.mode === 'CAVE' || this.mode === 'DUNGEON') {
      targetZoom = 1.0;
      applyUserZoom = true;
    } else if (this.mode === 'SURFACE_SHIP') {
      targetZoom = Math.max(0.48, 0.64 - (this.upgrades.shipHullLevel - 1) * 0.035);
      applyUserZoom = true;
    } else if (this.mode === 'SHIP_INTERIOR') {
      targetZoom = this.upgrades.shipHullLevel >= 4 ? 0.92 : 1.08;
      applyUserZoom = true;
    } else if (this.mode === 'SPACE') {
      targetZoom = this.pulseAutoPilot ? 0.72 : 0.88;
      applyUserZoom = true;
    } else if (this.mode === 'ANIM_TAKEOFF') {
      const t = Math.min(1, this.animTimer / this.animDuration);
      targetZoom = 0.82 - t * 0.44;
    } else if (this.mode === 'ANIM_LANDING') {
      const t = Math.min(1, this.animTimer / this.animDuration);
      targetZoom = t < 0.68 ? 0.52 : 0.52 + ((t - 0.68) / 0.32) * 0.48;
    }

    if (applyUserZoom) {
      targetZoom = Math.max(0.32, Math.min(2.2, targetZoom * this.userZoom));
    }

    if (Math.abs(this.currentZoom - targetZoom) > 0.0015) {
      this.currentZoom += (targetZoom - this.currentZoom) * Math.min(1, dt * 9);
      this.updateLogicalSize();
    } else if (this.currentZoom !== targetZoom) {
      this.currentZoom = targetZoom;
      this.updateLogicalSize();
    }

    if (this.mode === 'TITLE') {
      this.titlePanX += dt * 16;
      this.titlePanY += dt * 7;
      this.camX = this.titlePanX;
      this.camY = this.titlePanY;
      this.updateWeather(dt);
      return;
    }

    if (this.mode === 'ANIM_TAKEOFF') {
      this.updateTakeoffAnim(dt);
    } else if (this.mode === 'ANIM_LANDING') {
      this.updateLandingAnim(dt);
    } else if (this.mode === 'ANIM_WARP') {
      this.updateWarpAnim(dt);
    } else if (this.mode === 'SURFACE') {
      this.updateSurfaceOnFoot(dt);
    } else if (this.mode === 'SHIP_INTERIOR') {
      this.updateShipInterior(dt);
    } else if (this.mode === 'SURFACE_SHIP') {
      this.updateSurfaceShipFlight(dt);
    } else if (this.mode === 'CAVE' || this.mode === 'DUNGEON') {
      this.updateUnderground(dt);
    } else if (this.mode === 'SPACE') {
      this.updateSpace(dt);
    }

    this.updateDirectionalScanner(dt);
    this.updateParticles(dt);

    this.input.scanTriggered = false;
    this.input.actionTriggered = false;
    this.input.secondaryTriggered = false;

    this.hudTimer += dt;
    if (this.hudTimer >= 0.1) {
      this.hudTimer = 0;
      this.emitHud();
    }
  }

  // =========================================================
  // CINEMATIC ANIMATION UPDATES (TAKEOFF / ATMOSPHERIC ENTRY / WARP)
  // =========================================================
  private updateTakeoffAnim(dt: number) {
    this.animTimer += dt;
    const t = Math.min(1, this.animTimer / this.animDuration);
    this.altitudeKm = Math.round(t * t * 140);
    this.atmospherePhaseLabel =
      t < 0.45
        ? 'DECOLAGEM · CAMADA DE NUVENS'
        : t < 0.8
          ? 'ESCAPANDO DA ATMOSFERA'
          : 'ENTRANDO EM ÓRBITA';

    if (Math.random() < 0.85) {
      this.particles.push({
        x: this.shipSurfaceX * TILE_SIZE + (Math.random() - 0.5) * 14,
        y: this.shipSurfaceY * TILE_SIZE + 8 - t * 65,
        vx: (Math.random() - 0.5) * 35,
        vy: 55 + Math.random() * 45,
        life: 0.45,
        maxLife: 0.45,
        color: t > 0.5 ? '#38BDF8' : Math.random() > 0.4 ? '#F59E0B' : '#CBD5E1',
        size: 3,
      });
    }
    this.camX = this.shipSurfaceX * TILE_SIZE;
    this.camY = this.shipSurfaceY * TILE_SIZE - t * 40;

    if (this.animTimer >= this.animDuration) {
      this.animBanner = null;
      this.atmospherePhaseLabel = null;
      this.altitudeKm = null;
      if (this.pendingWarp) {
        this.beginWarpTunnel();
        return;
      }
      this.positionShipNearPlanet(this.planet);
      this.callbacks.onModeChange('SPACE', this.planet.index);
      this.setMode('SPACE');
      if (this.pendingPulseAfterTakeoff !== null) {
        const idx = this.pendingPulseAfterTakeoff;
        this.pendingPulseAfterTakeoff = null;
        this.navTargetPlanetIndex = idx;
        this.pulseAutoPilot = true;
        audio.playPulseEngage();
        this.callbacks.onToast(`Órbita atingida! Pulso acionado para ${this.system.planets[idx].name}.`);
      }
    }
  }

  private updateLandingAnim(dt: number) {
    this.animTimer += dt;
    const t = Math.min(1, this.animTimer / this.animDuration);
    this.camX = this.shipSurfaceX * TILE_SIZE;
    this.camY = this.shipSurfaceY * TILE_SIZE;

    // Smooth atmospheric altitude & phase progression
    if (t < 0.34) {
      this.altitudeKm = Math.round(140 - (t / 0.34) * 92);
      this.atmospherePhaseLabel = `EXOSFERA · ${this.planet.atmosphere.skyToneLabel.toUpperCase()}`;
    } else if (t < 0.58) {
      this.altitudeKm = Math.round(48 - ((t - 0.34) / 0.24) * 36);
      this.atmospherePhaseLabel = 'REENTRADA TÉRMICA · ESCUDO DE PLASMA ATIVO';
    } else if (t < 0.78) {
      this.altitudeKm = Math.round(12 - ((t - 0.58) / 0.2) * 10);
      this.atmospherePhaseLabel = 'ATRAVESSANDO CAMADA DE NUVENS';
    } else {
      this.altitudeKm = Math.max(0, Math.round(2 * (1 - (t - 0.78) / 0.22)));
      this.atmospherePhaseLabel = 'PROPULSORES REVERSOS · POUSO FINAL';
    }

    // Touchdown dust ring burst as landing struts touch ground!
    if (t >= 0.88 && !this.landingDustSpawned) {
      this.landingDustSpawned = true;
      audio.playThunderOrImpact();
      for (let i = 0; i < 20; i++) {
        const ang = (i / 20) * Math.PI * 2;
        const spd = 28 + Math.random() * 44;
        this.particles.push({
          x: this.shipSurfaceX * TILE_SIZE,
          y: this.shipSurfaceY * TILE_SIZE + 6,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd * 0.65,
          life: 0.55,
          maxLife: 0.55,
          color: i % 2 === 0 ? this.planet.palette.shore : this.planet.palette.atmosphereColor,
          size: 2,
        });
      }
    }

    if (this.animTimer >= this.animDuration) {
      this.animBanner = null;
      this.atmospherePhaseLabel = null;
      this.altitudeKm = null;
      this.landingTargetPlanet = null;
      this.callbacks.onModeChange('SURFACE', this.planet.index);
      this.setMode('SURFACE');
      this.callbacks.onPlanetLanded(this.planet);
    }
  }

  private updateWarpAnim(dt: number) {
    this.animTimer += dt;
    for (const ws of this.warpStars) {
      ws.dist += ws.speed * dt * (1.2 + (this.animTimer / this.animDuration) * 1.6);
      if (ws.dist > 260) {
        ws.dist = 3 + Math.random() * 16;
        ws.angle = Math.random() * Math.PI * 2;
      }
    }

    if (this.animTimer >= this.animDuration && this.pendingWarp) {
      const req = this.pendingWarp;
      this.pendingWarp = null;
      this.animBanner = null;
      this.galaxy = req.galaxy;
      this.system = req.system;
      this.planet = req.system.planets[req.planetIndex] || req.system.planets[0];
      this.chunks.clear();
      this.undergroundCache.clear();
      this.activeUnderground = null;
      this.rebuildSpaceEntities();
      this.positionShipNearPlanet(this.planet);
      this.navTargetPlanetIndex = req.planetIndex;
      this.transitionFlash = 0.9;
      this.callbacks.onStatEvent('jump');

      if (req.isIntergalactic) {
        const gDiscId = `galaxy:${req.galaxy.index}`;
        if (!this.discoveredIds.has(gDiscId)) {
          this.discoveredIds.add(gDiscId);
          this.callbacks.onDiscovery({
            id: gDiscId,
            category: 'galaxy',
            name: `Galáxia ${req.galaxy.name}`,
            subtitle: `Galáxia #${req.galaxy.index + 1} (${req.galaxy.archetype})`,
            planetName: req.system.name,
            reward: 500 + req.galaxy.index * 200,
            discoveredAt: Date.now(),
          });
        }
      }

      this.callbacks.onSystemArrived(
        req.galaxy.index,
        req.system.sectorX,
        req.system.sectorY,
        req.system.systemIndexInSector,
        this.planet.index
      );
      this.callbacks.onModeChange('SPACE', this.planet.index);
      this.setMode('SPACE');
      this.callbacks.onToast(
        req.isIntergalactic
          ? `Bem-vindo à Galáxia ${req.galaxy.name}! Sistema ${req.system.name}.`
          : `Chegou ao Sistema ${req.system.name} (${req.system.planets.length} planetas).`
      );
    }
  }

  // =========================================================
  // SURFACE ON FOOT (RELIEF, DEEP WEATHER IMPACTS, COMBAT, MACHINES)
  // =========================================================
  private updateSurfaceOnFoot(dt: number) {
    const mx = this.input.moveX;
    const my = this.input.moveY;
    const mag = Math.hypot(mx, my);
    const evt = this.planet.weatherEvent;
    const wi = this.weatherIntensity;

    const distToShip = Math.hypot(
      this.playerX - this.shipSurfaceX,
      this.playerY - this.shipSurfaceY
    );
    const sheltered = distToShip < 4.8;
    const stormActive = wi > 0.32 && !sheltered;

    const isGravityStorm = stormActive && evt.kind === 'gravity_storm';
    const isBlizzard = stormActive && evt.kind === 'blizzard';
    const isSandstorm = stormActive && evt.kind === 'sandstorm';
    const isTyphoon = stormActive && evt.kind === 'typhoon';
    const isAcidStorm = stormActive && evt.kind === 'acid_storm';
    const isJetpackBoostStorm = stormActive && evt.jetpackBonus;

    const usingJetpack = this.input.jetpack && this.jetpack > 4 && mag > 0.05;
    if (usingJetpack) {
      const jetDrain = isGravityStorm
        ? 12
        : isBlizzard
          ? 56
          : isAcidStorm
            ? 46
            : isJetpackBoostStorm
              ? 20
              : 36;
      this.jetpack = Math.max(0, this.jetpack - dt * jetDrain);
      if (Math.random() < 0.65) {
        this.particles.push({
          x: this.playerX * TILE_SIZE + (Math.random() - 0.5) * 6,
          y: this.playerY * TILE_SIZE + 2,
          vx: -mx * 24 + (Math.random() - 0.5) * 14,
          vy: -my * 24 + 12,
          life: 0.35,
          maxLife: 0.35,
          color: isGravityStorm ? '#C084FC' : Math.random() > 0.4 ? '#F59E0B' : '#FEF08A',
          size: 2,
        });
      }
    } else {
      const rechargeRate =
        (24 + (this.upgrades.jetpackLevel - 1) * 8) *
        (isJetpackBoostStorm ? 1.65 : isBlizzard ? 0.6 : 1);
      this.jetpack = Math.min(this.maxJetpack, this.jetpack + dt * rechargeRate);
    }

    const eq = getEquipmentBonuses(this.equipment);
    const curElev = getElevationAt(this.planet, Math.floor(this.playerX), Math.floor(this.playerY));
    let speed =
      (usingJetpack ? (isGravityStorm ? 9.1 : 6.6) : isGravityStorm ? 5.9 : 4.25) * eq.speedMult;
    if (curElev.tile === 'shallowWater' && !usingJetpack) speed *= 0.68;
    // Deep climate movement modifiers!
    if (isBlizzard) speed *= 0.68; // Freezing cold slows movement by 32%!
    if (isSandstorm) speed *= 0.82; // Heavy sand drags walking!

    // Directional wind push during Sandstorm & Typhoon!
    let windPushX = 0;
    let windPushY = 0;
    if (isSandstorm) {
      windPushX = -1.65 * wi;
      windPushY = 0.38 * wi;
    } else if (isTyphoon) {
      windPushX = -1.95 * wi;
      windPushY = 0.85 * wi;
    }

    let stepX = windPushX * dt;
    let stepY = windPushY * dt;

    if (mag > 0.05) {
      const nx = mx / Math.max(1, mag);
      const ny = my / Math.max(1, mag);
      this.playerDir = Math.abs(nx) > Math.abs(ny) ? (nx < 0 ? 2 : 3) : ny < 0 ? 1 : 0;
      stepX += nx * speed * dt;
      stepY += ny * speed * dt;
      this.walkPhase += dt * (usingJetpack ? 0.5 : isBlizzard ? 0.95 : 1.35);
    }

    if (Math.abs(stepX) > 0.0001) {
      const nextX = this.playerX + stepX;
      if (this.canPlayerStepTo(nextX, this.playerY, usingJetpack)) this.playerX = nextX;
    }
    if (Math.abs(stepY) > 0.0001) {
      const nextY = this.playerY + stepY;
      if (this.canPlayerStepTo(this.playerX, nextY, usingJetpack)) this.playerY = nextY;
    }

    const stormDrain = stormActive ? Math.max(evt.shieldDrainPerSec, isAcidStorm ? 6.5 : isBlizzard ? 5.2 : 0) * wi : 0;
    const outfitStormMit = Math.max(0.15, 1 - eq.stormResistPct);
    if (sheltered) {
      // Sheltered beside spaceship: regenerates shield even during extreme storms!
      this.shield = Math.min(this.maxShield, this.shield + dt * 26);
    } else if (stormDrain > 0) {
      const mitigation = Math.max(0.18, 1 - (this.upgrades.shieldLevel - 1) * 0.2) * outfitStormMit;
      this.shield = Math.max(0, this.shield - dt * stormDrain * mitigation);
      if (this.shield <= 0) this.damagePlayer(1);
    } else if (this.planet.hazardLevel === 'Seguro' && !isAcidStorm) {
      this.shield = Math.min(this.maxShield, this.shield + dt * 4);
    } else {
      const baseDrain = this.planet.hazardLevel === 'Extremo' ? 3.0 : 0.9;
      const mitigation = Math.max(0.18, 1 - (this.upgrades.shieldLevel - 1) * 0.2) * outfitStormMit;
      this.shield = Math.max(0, this.shield - dt * baseDrain * mitigation);
      if (this.shield <= 0) this.damagePlayer(1);
    }

    this.camX += (this.playerX * TILE_SIZE - this.camX) * Math.min(1, dt * 10);
    this.camY += (this.playerY * TILE_SIZE - this.camY) * Math.min(1, dt * 10);

    if (this.surfaceBuildMode) {
      if (this.input.actionTriggered) {
        this.triggerSurfaceBuildAtFrontTile();
      }
      this.updateWeather(dt);
      return;
    }

    this.handleFootCombatAndMining(dt);
    this.handleScanner(dt);

    const { primary } = this.computeActions();
    if (this.input.actionTriggered && primary) {
      if (primary.type === 'use_surface_machine' && primary.machineType) {
        audio.playPickup();
        this.callbacks.onOpenMachine(primary.machineType);
        return;
      }
      if (primary.type === 'board_ship') {
        audio.playPortal();
        this.callbacks.onModeChange('SHIP_INTERIOR', this.planet.index);
        this.setMode('SHIP_INTERIOR');
        const shipCls = SHIP_CLASSES[this.upgrades.shipHullLevel - 1] || SHIP_CLASSES[0];
        this.callbacks.onToast(`Bem-vindo à cabine da ${shipCls.name}! Vá ao Cockpit ou construa máquinas dentro.`);
        return;
      }
      if (primary.type === 'enter_cave' && primary.entranceId && primary.entranceSeed !== undefined) {
        this.enterUnderground('CAVE', primary.entranceId, primary.entranceSeed);
        return;
      }
      if (
        primary.type === 'enter_dungeon' &&
        primary.entranceId &&
        primary.entranceSeed !== undefined
      ) {
        this.enterUnderground('DUNGEON', primary.entranceId, primary.entranceSeed);
        return;
      }
    }

    this.checkNearbyLandmarkDiscovery(this.playerX, this.playerY);
    this.updateLootDrops(dt, false);

    const visibleMobs = this.collectNearbySurfaceMobs();
    this.updateMobs(dt, visibleMobs, false);
    this.updateProjectiles(dt, visibleMobs, false);
    this.updateWeather(dt);
  }

  // =========================================================
  // WALKABLE & CUSTOMIZABLE SHIP INTERIOR CABIN
  // =========================================================
  private updateShipInterior(dt: number) {
    const layout = this.interiorLayout;
    const mx = this.input.moveX;
    const my = this.input.moveY;
    const mag = Math.hypot(mx, my);

    // Shield safely regenerates inside the pressurized starship cabin!
    this.shield = Math.min(this.maxShield, this.shield + dt * 20);
    this.jetpack = Math.min(this.maxJetpack, this.jetpack + dt * 35);

    if (mag > 0.05) {
      const nx = mx / Math.max(1, mag);
      const ny = my / Math.max(1, mag);
      this.playerDir = Math.abs(nx) > Math.abs(ny) ? (nx < 0 ? 2 : 3) : ny < 0 ? 1 : 0;
      const speed = 4.2;

      const tryX = this.interiorPlayerX + nx * speed * dt;
      const tryY = this.interiorPlayerY + ny * speed * dt;
      if (isInteriorTileWalkable(layout, Math.floor(tryX), Math.floor(this.interiorPlayerY), this.shipDecorations)) {
        this.interiorPlayerX = tryX;
      }
      if (isInteriorTileWalkable(layout, Math.floor(this.interiorPlayerX), Math.floor(tryY), this.shipDecorations)) {
        this.interiorPlayerY = tryY;
      }
      this.walkPhase += dt * 1.4;
    }

    // Center camera smoothly on the cabin (or follow slightly on huge Tier 4-5 capital decks!)
    const targetCamX =
      layout.width >= 15
        ? this.interiorPlayerX * TILE_SIZE * 0.45 + (layout.width * TILE_SIZE * 0.5) * 0.55
        : (layout.width * TILE_SIZE) / 2;
    const targetCamY =
      layout.height >= 13
        ? this.interiorPlayerY * TILE_SIZE * 0.45 + (layout.height * TILE_SIZE * 0.5) * 0.55
        : (layout.height * TILE_SIZE) / 2;
    this.camX += (targetCamX - this.camX) * Math.min(1, dt * 8);
    this.camY += (targetCamY - this.camY) * Math.min(1, dt * 8);

    // If in Decoration Mode, pressing Action [F] places or removes at the front highlighted tile!
    if (this.decorMode) {
      if (this.input.actionTriggered) {
        this.triggerDecorAtFrontTile();
      }
      return;
    }

    const { primary } = this.computeActions();
    if (this.input.actionTriggered && primary) {
      if (primary.type === 'sit_cockpit') {
        audio.playPickup();
        this.callbacks.onModeChange('SURFACE_SHIP', this.planet.index);
        this.setMode('SURFACE_SHIP');
        this.callbacks.onToast('Assento do piloto assumido! Dê a partida [F] para ligar os motores.');
        return;
      }
      if (primary.type === 'exit_ship_interior') {
        audio.playPortal();
        const exitOffset = 3.6 + (this.upgrades.shipHullLevel - 1) * 0.55;
        this.playerX = this.shipSurfaceX;
        this.playerY = this.shipSurfaceY + exitOffset;
        if (!this.canPlayerStepTo(this.playerX, this.playerY, false)) {
          this.playerY = this.shipSurfaceY - exitOffset;
          if (!this.canPlayerStepTo(this.playerX, this.playerY, false)) {
            this.playerY = this.shipSurfaceY + 2.4;
          }
        }
        this.callbacks.onModeChange('SURFACE', this.planet.index);
        this.setMode('SURFACE');
        return;
      }
      if (primary.type === 'open_ship_hangar') {
        this.callbacks.onOpenShipHangar();
        return;
      }
      if (primary.type === 'use_decor_item' && primary.decorId) {
        const item = this.shipDecorations.find((d) => d.id === primary.decorId);
        if (item) {
          const meta = getDecorMeta(item.type);
          if (meta.interactiveAction && isStationType(meta.interactiveAction)) {
            this.callbacks.onOpenMachine(meta.interactiveAction);
          } else if (meta.interactiveAction === 'cargo') {
            this.callbacks.onOpenInventory();
          } else if (meta.interactiveAction === 'fuel') {
            this.callbacks.onOpenShipHangar();
          } else if (meta.interactiveAction === 'galaxy') {
            this.callbacks.onOpenGalaxy();
          } else if (meta.interactiveAction === 'heal') {
            this.refillVitals();
            audio.playDiscovery();
            this.callbacks.onToast('Você descansou na cabine! Escudo e energia restaurados para 100%.');
          } else if (meta.interactiveAction === 'trophy') {
            audio.playRareLoot();
            this.callbacks.onToast('Troféu de Guardião Ancestral brilha com energia cósmica!');
          }
        }
        return;
      }
    }
  }

  // =========================================================
  // PLANETARY SHIP FLIGHT (REQUIRES IGNITION & CRAFTED FUEL!)
  // =========================================================
  private updateSurfaceShipFlight(dt: number) {
    const mx = this.input.moveX;
    const my = this.input.moveY;
    const mag = Math.hypot(mx, my);

    this.shield = Math.min(this.maxShield, this.shield + dt * 18);

    // Handle active Engine Ignition warm-up sequence (~1.15s)
    if (this.shipIgnitionTimer > 0) {
      this.shipIgnitionTimer += dt;
      this.cameraShake = 0.22;
      if (Math.random() < 0.7) {
        this.particles.push({
          x: this.shipSurfaceX * TILE_SIZE - Math.cos(this.shipSurfaceAngle) * (16 + this.upgrades.shipHullLevel * 3),
          y: this.shipSurfaceY * TILE_SIZE - Math.sin(this.shipSurfaceAngle) * (16 + this.upgrades.shipHullLevel * 3),
          vx: -Math.cos(this.shipSurfaceAngle) * 28 + (Math.random() - 0.5) * 22,
          vy: -Math.sin(this.shipSurfaceAngle) * 28 + (Math.random() - 0.5) * 22,
          life: 0.32,
          maxLife: 0.32,
          color: Math.random() > 0.4 ? '#F59E0B' : '#38BDF8',
          size: 2,
        });
      }

      if (this.shipIgnitionTimer >= this.shipIgnitionDuration) {
        this.shipIgnitionTimer = 0;
        this.shipEngineRunning = true;
        this.shipFuel = Math.max(0, this.shipFuel - 6);
        this.callbacks.onShipFuelChange(Math.round(this.shipFuel));
        const cls = SHIP_CLASSES[this.upgrades.shipHullLevel - 1] || SHIP_CLASSES[0];
        this.callbacks.onToast(`${cls.name}: Motores ligados! Pronto para voar.`);
      }
      this.updateWeather(dt);
      return;
    }

    // ENGINE OFF STATE: Parked safely on planet until ignited!
    if (!this.shipEngineRunning) {
      this.shipSurfaceVx *= Math.pow(0.02, dt);
      this.shipSurfaceVy *= Math.pow(0.02, dt);
      this.currentSpeedDisplay = 0;
      this.camX += (this.shipSurfaceX * TILE_SIZE - this.camX) * Math.min(1, dt * 8);
      this.camY += (this.shipSurfaceY * TILE_SIZE - this.camY) * Math.min(1, dt * 8);

      if (mag > 0.25 && this.engineOffHintCooldown <= 0) {
        this.engineOffHintCooldown = 2.4;
        audio.playEngineFail();
        this.callbacks.onToast(
          this.shipFuel < 6
            ? 'Tanque vazio! Fabrique e abasteça Combustível de Nave.'
            : 'Motor desligado! Dê a partida [F] antes de voar.'
        );
      }

      const { primary, secondary } = this.computeActions();
      if (this.input.actionTriggered && primary) {
        if (primary.type === 'start_engine') {
          if (this.shipFuel < 6) {
            audio.playEngineFail();
            this.callbacks.onToast('Sem combustível! Fabrique Combustível de Nave na Carga ou Cabine.');
          } else {
            this.shipIgnitionTimer = 0.01;
            audio.playEngineIgnition();
          }
          return;
        }
        if (primary.type === 'refuel_ship') {
          if (this.callbacks.onConsumeThrusterFuel()) {
            this.refuelShipTank(45);
            audio.playPickup();
            this.callbacks.onToast(`Tanque abastecido! Combustível: ${Math.round(this.shipFuel)}%`);
          } else {
            audio.playEngineFail();
            this.callbacks.onToast('Você não tem Combustível de Nave! Fabrique na aba Carga/Nave (8 C + 6 Si).');
          }
          return;
        }
      }

      if (this.input.secondaryTriggered && secondary?.type === 'enter_ship_interior') {
        audio.playPortal();
        this.callbacks.onModeChange('SHIP_INTERIOR', this.planet.index);
        this.setMode('SHIP_INTERIOR');
        return;
      }

      this.updateWeather(dt);
      return;
    }

    // ENGINE RUNNING: Airborne planetary flight burning fuel!
    const eng = this.upgrades.shipEngineLevel; // 1..5
    const turbo = this.input.jetpack && this.jetpack > 4 && mag > 0.05;
    if (turbo) {
      this.jetpack = Math.max(0, this.jetpack - dt * 26);
    } else {
      this.jetpack = Math.min(this.maxJetpack, this.jetpack + dt * (26 + eng * 4));
    }

    const baseMax = 5.4 + (eng - 1) * 1.65;
    const turboMax = 8.4 + (eng - 1) * 2.4;
    const maxSpeed = turbo ? turboMax : baseMax;
    const accel = (turbo ? 19 : 12.5) + (eng - 1) * 3.2;

    if (mag > 0.08) {
      const nx = mx / Math.max(1, mag);
      const ny = my / Math.max(1, mag);
      this.shipSurfaceVx += nx * accel * dt;
      this.shipSurfaceVy += ny * accel * dt;

      const targetAngle = Math.atan2(ny, nx);
      let diff = targetAngle - this.shipSurfaceAngle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.shipSurfaceAngle += diff * Math.min(1, dt * 8.5);

      // Consume crafted thruster fuel while actively thrusting
      const fuelBurn = (turbo ? 3.2 : 1.55) * (1 - (eng - 1) * 0.08);
      const prevRounded = Math.round(this.shipFuel);
      this.shipFuel = Math.max(0, this.shipFuel - dt * fuelBurn);
      if (Math.round(this.shipFuel) !== prevRounded) {
        this.callbacks.onShipFuelChange(Math.round(this.shipFuel));
      }

      if (this.shipFuel <= 0) {
        this.shipEngineRunning = false;
        audio.playEngineFail();
        this.callbacks.onToast('Combustível esgotado! Pousando em modo de emergência.');
      }

      if (Math.random() < 0.7) {
        const tailDist = 18 + this.upgrades.shipHullLevel * 3;
        this.particles.push({
          x: this.shipSurfaceX * TILE_SIZE - Math.cos(this.shipSurfaceAngle) * tailDist,
          y: this.shipSurfaceY * TILE_SIZE - Math.sin(this.shipSurfaceAngle) * tailDist,
          vx: -Math.cos(this.shipSurfaceAngle) * 35 + (Math.random() - 0.5) * 14,
          vy: -Math.sin(this.shipSurfaceAngle) * 35 + (Math.random() - 0.5) * 14,
          life: 0.28,
          maxLife: 0.28,
          color: turbo ? '#F59E0B' : '#38BDF8',
          size: turbo ? 2 : 1,
        });
      }
    } else {
      const drag = Math.pow(0.06, dt);
      this.shipSurfaceVx *= drag;
      this.shipSurfaceVy *= drag;
    }

    // Storm wind turbulence also pushes the starship in flight!
    const evt = this.planet.weatherEvent;
    if (this.weatherIntensity > 0.35 && (evt.kind === 'sandstorm' || evt.kind === 'typhoon')) {
      const gust = evt.kind === 'typhoon' ? 3.6 : 2.6;
      this.shipSurfaceVx -= gust * this.weatherIntensity * dt;
      this.shipSurfaceVy += (evt.kind === 'typhoon' ? 1.5 : 0.6) * this.weatherIntensity * dt;
    }

    const curSpeed = Math.hypot(this.shipSurfaceVx, this.shipSurfaceVy);
    if (curSpeed > maxSpeed) {
      this.shipSurfaceVx = (this.shipSurfaceVx / curSpeed) * maxSpeed;
      this.shipSurfaceVy = (this.shipSurfaceVy / curSpeed) * maxSpeed;
    }
    this.currentSpeedDisplay = Math.round(curSpeed * 12);

    this.shipSurfaceX += this.shipSurfaceVx * dt;
    this.shipSurfaceY += this.shipSurfaceVy * dt;
    this.playerX = this.shipSurfaceX;
    this.playerY = this.shipSurfaceY;

    this.camX += (this.shipSurfaceX * TILE_SIZE - this.camX) * Math.min(1, dt * 8);
    this.camY += (this.shipSurfaceY * TILE_SIZE - this.camY) * Math.min(1, dt * 8);

    // Spot rare caves/dungeons from low-altitude flight!
    this.checkNearbyLandmarkDiscovery(this.shipSurfaceX, this.shipSurfaceY);

    if (this.fireCooldown > 0) this.fireCooldown -= dt;
    if (this.input.mining && this.fireCooldown <= 0) {
      this.fireCooldown = 0.19;
      this.fireShipCannons(
        this.shipSurfaceX * TILE_SIZE,
        this.shipSurfaceY * TILE_SIZE,
        this.shipSurfaceAngle,
        260,
        0.72,
        18 + (this.upgrades.miningLevel - 1) * 8 + (this.upgrades.shipHullLevel - 1) * 5
      );
      audio.playLaserBolt();
    }

    this.handleScanner(dt);

    const { primary, secondary } = this.computeActions();
    if (this.input.actionTriggered && primary?.type === 'land_on_planet') {
      const check = this.validateLandingSpot(this.shipSurfaceX, this.shipSurfaceY);
      if (!check.canLand) {
        audio.playEngineFail();
        this.callbacks.onToast(`Pouso bloqueado: ${check.reason}`);
        return;
      }
      this.shipEngineRunning = false;
      this.shipSurfaceVx = 0;
      this.shipSurfaceVy = 0;
      audio.playLaunchOrLand(false);
      this.callbacks.onToast('Nave pousada em terreno seguro! R para entrar na cabine ou F para religar.');
      return;
    }

    if (this.input.secondaryTriggered && secondary?.type === 'launch_orbit') {
      if (this.shipFuel < 15) {
        audio.playEngineFail();
        this.callbacks.onToast('Precisa de pelo menos 15% de Combustível para decolar à órbita!');
        return;
      }
      this.shipFuel = Math.max(0, this.shipFuel - 15);
      this.callbacks.onShipFuelChange(Math.round(this.shipFuel));
      this.startTakeoffToOrbit(null);
      return;
    }

    const visibleMobs = this.collectNearbySurfaceMobs();
    this.updateProjectiles(dt, visibleMobs, false);
    this.updateWeather(dt);
  }

  private validateLandingSpot(cx: number, cy: number): LandingValidation {
    const hull = this.upgrades.shipHullLevel;
    const radius = 1.65 + (hull - 1) * 0.34;
    const rCeil = Math.ceil(radius);
    const centerTx = Math.floor(cx);
    const centerTy = Math.floor(cy);

    let minLevel = 99;
    let maxLevel = -1;
    let hasRamp = false;

    for (let dy = -rCeil; dy <= rCeil; dy++) {
      for (let dx = -rCeil; dx <= rCeil; dx++) {
        if (Math.hypot(dx, dy) > radius) continue;
        const s = getElevationAt(this.planet, centerTx + dx, centerTy + dy);
        if (s.level === 0) {
          return { canLand: false, reason: 'Água sob o casco' };
        }
        if (s.level < minLevel) minLevel = s.level;
        if (s.level > maxLevel) maxLevel = s.level;
        if (s.isRamp) hasRamp = true;
      }
    }

    if (minLevel !== maxLevel || hasRamp) {
      return { canLand: false, reason: 'Terreno irregular (busque área plana)' };
    }
    if (maxLevel >= 3) {
      return { canLand: false, reason: 'Pico rochoso íngreme demais' };
    }

    // Check props inside landing footprint
    const props = this.collectNearbySurfaceProps();
    for (const p of props) {
      const d = Math.hypot(p.x - cx, p.y - cy);
      if ((p.kind === 'caveEntrance' || p.kind === 'dungeonEntrance') && d < radius + 1.5) {
        return { canLand: false, reason: 'Muito próximo a caverna/dungeon' };
      }
      if (p.solid && d < radius + p.radius + 0.15) {
        return { canLand: false, reason: 'Obstruído por rochas ou flora' };
      }
    }

    // Check outdoor upgrade machines
    for (const m of this.surfaceMachines) {
      if (m.planetId !== this.planet.id) continue;
      if (Math.hypot(m.tx + 0.5 - cx, m.ty + 0.5 - cy) < radius + 0.8) {
        return { canLand: false, reason: 'Máquina de superfície na área de pouso' };
      }
    }

    // Extreme wind storms require slowing down before touchdown!
    const evt = this.planet.weatherEvent;
    if (
      this.weatherIntensity > 0.78 &&
      (evt.kind === 'typhoon' || evt.kind === 'sandstorm') &&
      Math.hypot(this.shipSurfaceVx, this.shipSurfaceVy) > 2.4
    ) {
      return { canLand: false, reason: 'Desacelere para pousar na tempestade' };
    }

    return { canLand: true, reason: null };
  }

  private fireShipCannons(
    originX: number,
    originY: number,
    angle: number,
    boltSpeed: number,
    life: number,
    damage: number
  ) {
    const hull = this.upgrades.shipHullLevel;
    const offsets =
      hull >= 5
        ? [-12, -5, 5, 12]
        : hull >= 4
          ? [-9, 0, 9]
          : hull >= 2
            ? [-6, 6]
            : [0];
    const perpX = -Math.sin(angle);
    const perpY = Math.cos(angle);
    const fwdX = Math.cos(angle);
    const fwdY = Math.sin(angle);

    for (const off of offsets) {
      this.projectiles.push({
        x: originX + fwdX * (12 + hull * 2) + perpX * off,
        y: originY + fwdY * (12 + hull * 2) + perpY * off,
        vx: fwdX * boltSpeed,
        vy: fwdY * boltSpeed,
        life,
        fromPlayer: true,
        damage: Math.round(damage / Math.sqrt(offsets.length)),
        color: hull >= 4 ? '#F59E0B' : '#38BDF8',
      });
    }
  }

  // =========================================================
  // UNDERGROUND (CAVE & DUNGEON EXPLORATION)
  // =========================================================
  private updateUnderground(dt: number) {
    const map = this.activeUnderground;
    if (!map) return;

    const mx = this.input.moveX;
    const my = this.input.moveY;
    const mag = Math.hypot(mx, my);

    const usingJetpack = this.input.jetpack && this.jetpack > 4 && mag > 0.05;
    if (usingJetpack) {
      this.jetpack = Math.max(0, this.jetpack - dt * 36);
    } else {
      const rechargeRate = 24 + (this.upgrades.jetpackLevel - 1) * 8;
      this.jetpack = Math.min(this.maxJetpack, this.jetpack + dt * rechargeRate);
    }

    const eq = getEquipmentBonuses(this.equipment);
    const speed = (usingJetpack ? 6.2 : 4.3) * eq.speedMult;
    if (mag > 0.05) {
      const nx = mx / Math.max(1, mag);
      const ny = my / Math.max(1, mag);
      this.playerDir = Math.abs(nx) > Math.abs(ny) ? (nx < 0 ? 2 : 3) : ny < 0 ? 1 : 0;

      const nextX = this.playerX + nx * speed * dt;
      const nextY = this.playerY + ny * speed * dt;
      if (this.canPlayerStepTo(nextX, this.playerY, false)) this.playerX = nextX;
      if (this.canPlayerStepTo(this.playerX, nextY, false)) this.playerY = nextY;
      this.walkPhase += dt * 1.4;
    }

    this.camX += (this.playerX * TILE_SIZE - this.camX) * Math.min(1, dt * 10);
    this.camY += (this.playerY * TILE_SIZE - this.camY) * Math.min(1, dt * 10);

    for (const prop of map.props) {
      if (prop.kind === 'chest' && !prop.opened) {
        if (Math.hypot(prop.x - this.playerX, prop.y - this.playerY) < 1.35) {
          this.openChest(prop);
        }
      }
      if (prop.hitFlash > 0) prop.hitFlash = Math.max(0, prop.hitFlash - dt);
    }

    this.handleFootCombatAndMining(dt);
    this.handleScanner(dt);

    const { primary } = this.computeActions();
    if (this.input.actionTriggered && primary?.type === 'exit_underground') {
      this.exitUnderground();
      return;
    }

    this.updateLootDrops(dt, true);
    this.updateMobs(dt, map.mobs, true);
    this.updateProjectiles(dt, map.mobs, true);
  }

  private openChest(prop: WorldProp) {
    prop.opened = true;
    audio.playChestOpen();
    const isBossRelic = prop.variant === 1;
    const etherAmt = prop.yieldAmount;
    const unitAmt = (isBossRelic ? 260 : 110) + this.galaxy.index * 55;
    this.callbacks.onCollectResource('ether', etherAmt);
    this.callbacks.onAddUnits(unitAmt);
    if (isBossRelic) {
      this.callbacks.onCollectResource('warpFuel', 1);
      this.callbacks.onToast(`Relíquia aberta! +${etherAmt} Éter, +1 Célula de Dobra, +${unitAmt} U`);
    } else {
      this.callbacks.onToast(`Baú aberto! +${etherAmt} Éter, +${unitAmt} U`);
    }

    this.floatingTexts.push({
      x: prop.x * TILE_SIZE,
      y: prop.y * TILE_SIZE - 12,
      text: `+${etherAmt} Éter · +${unitAmt} U`,
      color: '#FDE047',
      life: 1.8,
      maxLife: 1.8,
    });

    for (let i = 0; i < 14; i++) {
      this.particles.push({
        x: prop.x * TILE_SIZE,
        y: prop.y * TILE_SIZE - 4,
        vx: (Math.random() - 0.5) * 80,
        vy: (Math.random() - 0.5) * 80,
        life: 0.55,
        maxLife: 0.55,
        color: i % 2 === 0 ? '#FDE047' : '#38BDF8',
        size: 2,
      });
    }
  }

  private handleFootCombatAndMining(dt: number) {
    this.activeBeamTarget = null;
    if (this.fireCooldown > 0) this.fireCooldown -= dt;
    if (!this.input.mining) return;

    const weaponLevel = Math.max(1, this.weapons.levels[this.weapons.equipped] || 1);
    const wStats = getWeaponRuntimeStats(this.weapons.equipped, weaponLevel);
    const evt = this.planet.weatherEvent;
    const isSurfaceStorm = this.mode === 'SURFACE' && this.weatherIntensity > 0.38;

    const mobs =
      this.mode === 'CAVE' || this.mode === 'DUNGEON'
        ? this.activeUnderground?.mobs || []
        : this.collectNearbySurfaceMobs();

    let bestHostile: { mob: MobEntity; dist: number } | null = null;
    for (const m of mobs) {
      if (!m.blueprint.hostile) continue;
      const d = Math.hypot(m.x - this.playerX, m.y - this.playerY);
      if (d < wStats.def.rangeTiles && (!bestHostile || d < bestHostile.dist)) {
        bestHostile = { mob: m, dist: d };
      }
    }

    if (bestHostile) {
      if (this.fireCooldown <= 0) {
        // Acid/Meteor overheat slightly slows firing cadence; Gravity storm boosts bolt speed!
        const weatherCdMult =
          isSurfaceStorm && (evt.kind === 'acid_storm' || evt.kind === 'meteor_shower') ? 1.2 : 1;
        this.fireCooldown = wStats.cooldown * weatherCdMult;

        const baseAng = Math.atan2(
          bestHostile.mob.y - this.playerY,
          bestHostile.mob.x - this.playerX
        );
        const boltSpeed =
          wStats.def.projectileSpeed * (isSurfaceStorm && evt.kind === 'gravity_storm' ? 1.25 : 1);

        const count = wStats.pellets;
        for (let pIdx = 0; pIdx < count; pIdx++) {
          const offset =
            count === 1
              ? 0
              : ((pIdx / (count - 1)) - 0.5) * wStats.def.spreadRad;
          const ang = baseAng + offset;
          this.projectiles.push({
            x: this.playerX * TILE_SIZE,
            y: this.playerY * TILE_SIZE - 4,
            vx: Math.cos(ang) * boltSpeed,
            vy: Math.sin(ang) * boltSpeed,
            life: wStats.def.projectileLife,
            fromPlayer: true,
            damage: wStats.damage,
            color: wStats.def.color,
            weaponId: wStats.def.id,
            aoeRadius: wStats.aoeRadius,
            chainTargets: wStats.chainTargets,
            slowSeconds: wStats.slowSeconds,
            size: wStats.def.id === 'singularity_lance' ? 7 : wStats.def.id === 'plasma_shotgun' ? 5 : 4,
          });
        }
        audio.playLaserBolt();
      }
      return;
    }

    const eq = getEquipmentBonuses(this.equipment);
    const target = this.findNearestMineableProp();
    if (target) {
      this.activeBeamTarget = { x: target.prop.x * TILE_SIZE, y: target.prop.y * TILE_SIZE - 4 };
      const dps = (28 + (this.upgrades.miningLevel - 1) * 16) * eq.miningSpeedMult;
      target.prop.hp -= dps * dt;
      target.prop.hitFlash = 0.14;
      audio.playMineTick();

      if (Math.random() < 0.5) {
        this.particles.push({
          x: target.prop.x * TILE_SIZE + (Math.random() - 0.5) * 6,
          y: target.prop.y * TILE_SIZE - 4,
          vx: (Math.random() - 0.5) * 52,
          vy: -15 - Math.random() * 35,
          life: 0.35,
          maxLife: 0.35,
          color: RESOURCE_META[target.prop.resource].color,
          size: 2,
        });
      }

      if (target.prop.hp <= 0) {
        const idx = target.list.indexOf(target.prop);
        if (idx >= 0) target.list.splice(idx, 1);
        this.minedPropIds.add(target.prop.id);
        this.callbacks.onPropMined(target.prop.id, target.prop.kind, target.prop.resource);
        // Spore storm grants +50% flora/carbon yield; Prism storm grants +50% ether yield!
        let stormYieldBonus = 1;
        if (isSurfaceStorm && evt.kind === 'spore_storm' && target.prop.resource === 'carbon') {
          stormYieldBonus = 1.5;
        } else if (isSurfaceStorm && evt.kind === 'prism_storm' && target.prop.resource === 'ether') {
          stormYieldBonus = 1.5;
        }
        const amount = Math.round(
          (target.prop.yieldAmount + (this.upgrades.miningLevel - 1) * 2 + eq.miningYieldBonus) *
            stormYieldBonus
        );
        const added = this.callbacks.onCollectResource(target.prop.resource, amount, 'player');
        audio.playPickup();

        this.floatingTexts.push({
          x: target.prop.x * TILE_SIZE,
          y: target.prop.y * TILE_SIZE - 10,
          text: added
            ? `+${amount} ${RESOURCE_META[target.prop.resource].name}`
            : 'MOCHILA CHEIA!',
          color: added ? RESOURCE_META[target.prop.resource].color : '#F87171',
          life: 1.2,
          maxLife: 1.2,
        });

        for (let i = 0; i < 10; i++) {
          this.particles.push({
            x: target.prop.x * TILE_SIZE,
            y: target.prop.y * TILE_SIZE - 4,
            vx: (Math.random() - 0.5) * 70,
            vy: (Math.random() - 0.5) * 70,
            life: 0.45,
            maxLife: 0.45,
            color: RESOURCE_META[target.prop.resource].color,
            size: 2,
          });
        }
      }
    }
  }

  private handleScanner(dt: number) {
    if (this.scanCooldown > 0) this.scanCooldown = Math.max(0, this.scanCooldown - dt);
    if (this.scanHighlightTimer > 0) this.scanHighlightTimer = Math.max(0, this.scanHighlightTimer - dt);

    if (this.input.scanTriggered && this.scanCooldown <= 0) {
      const eq = getEquipmentBonuses(this.equipment);
      this.scanActive = true;
      this.scanWaveRadius = 6;
      this.scanWaveMax = 125 + (this.upgrades.scannerLevel - 1) * 35 + eq.scanRangeBonus * 1.4;
      this.scanHighlightTimer = 6.0;
      this.scanCooldown = Math.max(1.8, 3.6 - (this.upgrades.scannerLevel - 1) * 0.5);
      audio.playScanPulse();

      // Long-range radar hint for rare undiscovered caves & dungeons!
      if (this.mode === 'SURFACE' || this.mode === 'SURFACE_SHIP') {
        const rangeTiles = 58 + (this.upgrades.scannerLevel - 1) * 24 + eq.scanRangeBonus;
        const nearest = findNearestUndiscoveredLandmark(
          this.planet,
          this.playerX,
          this.playerY,
          rangeTiles,
          this.discoveredIds
        );
        if (nearest) {
          const kindLabel = nearest.kind === 'dungeon' ? 'Dungeon Ancestral' : 'Caverna';
          this.callbacks.onToast(
            `Radar: sinal de ${kindLabel} a ${nearest.dirLabel} (~${Math.round(nearest.dist)}m)`
          );
        }
      }
    }

    if (this.scanActive) {
      this.scanWaveRadius += dt * 200;
      this.checkScanDiscoveries();
      if (this.scanWaveRadius >= this.scanWaveMax) {
        this.scanActive = false;
      }
    }
  }

  private angleToCompass(rad: number): { label: string; deg: number } {
    const dirs = ['Leste', 'Sudeste', 'Sul', 'Sudoeste', 'Oeste', 'Noroeste', 'Norte', 'Nordeste'];
    const idx = ((Math.round((rad / (Math.PI * 2)) * 8) % 8) + 8) % 8;
    // Compass degrees: 0 = North (-PI/2), 90 = East (0), 180 = South (+PI/2), 270 = West (PI)
    const rawDeg = ((rad * 180) / Math.PI + 90 + 360) % 360;
    return { label: dirs[idx], deg: Math.round(rawDeg) };
  }

  private normalizeAngleDiff(a: number, b: number): number {
    let diff = a - b;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    return diff;
  }

  private updateDirectionalScanner(dt: number) {
    const supportedMode =
      this.mode === 'SURFACE' ||
      this.mode === 'SURFACE_SHIP' ||
      this.mode === 'CAVE' ||
      this.mode === 'DUNGEON';

    if (!supportedMode) {
      if (this.directionalScanActive) {
        this.directionalScanActive = false;
        this.directionalConeHits = [];
      }
      this.directionalSnapshot = {
        active: false,
        filter: this.directionalScanFilter,
        aimBearingLabel: 'Norte',
        aimDeg: 0,
        lockedTarget: null,
        targetsInCone: 0,
        offAxisHint: null,
      };
      return;
    }

    const originX = this.mode === 'SURFACE_SHIP' ? this.shipSurfaceX : this.playerX;
    const originY = this.mode === 'SURFACE_SHIP' ? this.shipSurfaceY : this.playerY;

    // Determine desired aim angle: mouse pointer on desktop, or movement/facing vector on keyboard/touch
    let desiredAngle = this.directionalAimAngle;
    const moveMag = Math.hypot(this.input.moveX, this.input.moveY);

    if (this.pointerAimActive) {
      const halfW = this.logicalW / 2;
      const halfH = this.logicalH / 2;
      const ox = halfW - this.camX;
      const oy = halfH - this.camY;
      const srcScreenX = ox + originX * TILE_SIZE;
      const srcScreenY = oy + originY * TILE_SIZE - 4;
      const pdx = this.pointerLogicalX - srcScreenX;
      const pdy = this.pointerLogicalY - srcScreenY;
      if (Math.hypot(pdx, pdy) > 4) {
        desiredAngle = Math.atan2(pdy, pdx);
      }
    } else if (this.mode === 'SURFACE_SHIP') {
      desiredAngle = this.shipSurfaceAngle;
    } else if (moveMag > 0.15) {
      desiredAngle = Math.atan2(this.input.moveY, this.input.moveX);
    } else {
      // Fallback to discrete 4-way facing
      desiredAngle =
        this.playerDir === 0
          ? Math.PI / 2
          : this.playerDir === 1
            ? -Math.PI / 2
            : this.playerDir === 2
              ? Math.PI
              : 0;
    }

    // Smooth rotational tracking so cone glides cleanly
    const diff = this.normalizeAngleDiff(desiredAngle, this.directionalAimAngle);
    this.directionalAimAngle += diff * Math.min(1, dt * 16);

    const aimCompass = this.angleToCompass(this.directionalAimAngle);

    if (!this.directionalScanActive) {
      this.directionalConeHits = [];
      this.directionalLockId = null;
      this.directionalAnalyzeProgress = 0;
      this.directionalSnapshot = {
        active: false,
        filter: this.directionalScanFilter,
        aimBearingLabel: aimCompass.label,
        aimDeg: aimCompass.deg,
        lockedTarget: null,
        targetsInCone: 0,
        offAxisHint: null,
      };
      return;
    }

    const eq = getEquipmentBonuses(this.equipment);
    const scannerLvl = this.upgrades.scannerLevel;
    const coneHalfAngle = 0.50; // ~57 deg cone total
    const localRange = 28 + (scannerLvl - 1) * 8 + eq.scanRangeBonus * 0.45;
    const landmarkRange = 105 + (scannerLvl - 1) * 35 + eq.scanRangeBonus * 1.4;
    const filter = this.directionalScanFilter;
    const isUnder = this.mode === 'CAVE' || this.mode === 'DUNGEON';

    const hits: typeof this.directionalConeHits = [];
    let bestOffAxis: { label: string; dirLabel: string; dist: number; priority: number } | null = null;

    const considerCandidate = (cand: {
      id: string;
      x: number;
      y: number;
      kind: DirectionalScanTarget['kind'];
      label: string;
      dist: number;
      discovered: boolean;
      color: string;
      priority: number;
      prop?: WorldProp;
      mob?: MobEntity;
    }) => {
      const ang = Math.atan2(cand.y - originY, cand.x - originX);
      const angDiff = Math.abs(this.normalizeAngleDiff(ang, this.directionalAimAngle));
      const bearing = this.angleToCompass(ang).label;

      if (angDiff <= coneHalfAngle) {
        const strength = Math.max(0.08, 1 - angDiff / coneHalfAngle);
        hits.push({
          id: cand.id,
          x: cand.x,
          y: cand.y,
          kind: cand.kind,
          label: cand.label,
          dist: cand.dist,
          angle: ang,
          bearingLabel: bearing,
          strength,
          discovered: cand.discovered,
          color: cand.color,
          prop: cand.prop,
          mob: cand.mob,
        });
      } else if (
        !bestOffAxis ||
        cand.priority > bestOffAxis.priority ||
        (cand.priority === bestOffAxis.priority && cand.dist < bestOffAxis.dist)
      ) {
        bestOffAxis = {
          label: cand.label,
          dirLabel: bearing,
          dist: cand.dist,
          priority: cand.priority,
        };
      }
    };

    // 1. Long-range Caves & Ancient Dungeons on surface
    if (!isUnder && (filter === 'all' || filter === 'landmarks')) {
      const landmarks = findLandmarksInRange(
        this.planet,
        originX,
        originY,
        landmarkRange,
        this.discoveredIds
      );
      for (const lm of landmarks) {
        const isDungeon = lm.kind === 'dungeon';
        considerCandidate({
          id: lm.id,
          x: lm.tx,
          y: lm.ty,
          kind: isDungeon ? 'dungeon' : 'cave',
          label: isDungeon ? 'Dungeon Ancestral' : 'Caverna Subterrânea',
          dist: lm.dist,
          discovered: lm.discovered,
          color: isDungeon ? '#F59E0B' : '#A78BFA',
          priority: isDungeon ? (lm.discovered ? 4 : 10) : lm.discovered ? 3 : 8,
        });
      }
    }

    // 2. Nearby props (minerals, flora, monoliths, chests)
    const props = isUnder
      ? this.activeUnderground?.props || []
      : this.collectNearbySurfaceProps();

    for (const prop of props) {
      const dist = Math.hypot(prop.x - originX, prop.y - originY);
      if (dist > localRange) continue;

      if (prop.kind === 'mineral' || prop.kind === 'crystal') {
        if (filter !== 'all' && filter !== 'minerals') continue;
        const meta = prop.resource ? RESOURCE_META[prop.resource] : null;
        considerCandidate({
          id: prop.id,
          x: prop.x,
          y: prop.y,
          kind: 'mineral',
          label: meta ? `Depósito de ${meta.name}` : prop.label,
          dist,
          discovered: true,
          color: meta ? meta.color : '#38BDF8',
          priority: prop.resource === 'ether' ? 5 : 2,
          prop,
        });
      } else if (prop.kind === 'flora') {
        if (filter !== 'all' && filter !== 'life') continue;
        const disc = this.discoveredIds.has(`flora:${this.planet.id}`);
        considerCandidate({
          id: `flora:${prop.id}`,
          x: prop.x,
          y: prop.y,
          kind: 'flora',
          label: disc ? this.planet.floraSpeciesName : 'Flora Desconhecida',
          dist,
          discovered: disc,
          color: '#4ADE80',
          priority: disc ? 1 : 6,
          prop,
        });
      } else if (prop.kind === 'monolith') {
        if (filter !== 'all' && filter !== 'landmarks') continue;
        const disc = this.discoveredIds.has(`monolith:${prop.id}`);
        considerCandidate({
          id: `monolith:${prop.id}`,
          x: prop.x,
          y: prop.y,
          kind: 'dungeon',
          label: disc ? 'Monólito Catalogado' : 'Monólito Ancestral',
          dist,
          discovered: disc,
          color: '#E879F9',
          priority: disc ? 2 : 9,
          prop,
        });
      } else if (prop.kind === 'chest' && !prop.opened) {
        if (filter !== 'all' && filter !== 'landmarks' && filter !== 'minerals') continue;
        considerCandidate({
          id: prop.id,
          x: prop.x,
          y: prop.y,
          kind: 'chest',
          label: 'Baú de Relíquias',
          dist,
          discovered: false,
          color: '#FACC15',
          priority: 9,
          prop,
        });
      } else if (
        (prop.kind === 'caveEntrance' || prop.kind === 'dungeonEntrance') &&
        (filter === 'all' || filter === 'landmarks')
      ) {
        // Attach prop reference to matching landmark hit if present
        const existing = hits.find((h) => h.id === prop.id);
        if (existing) existing.prop = prop;
      }
    }

    // 3. Nearby creatures (fauna / hostiles / bosses)
    if (filter === 'all' || filter === 'life') {
      const mobs = isUnder
        ? this.activeUnderground?.mobs || []
        : this.collectNearbySurfaceMobs();
      for (const m of mobs) {
        const dist = Math.hypot(m.x - originX, m.y - originY);
        if (dist > localRange) continue;
        const cat = m.blueprint.hostile ? 'hostile' : 'fauna';
        const discId = `${cat}:${m.blueprint.id}`;
        const disc = this.discoveredIds.has(discId);
        considerCandidate({
          id: `mob:${m.id}`,
          x: m.x,
          y: m.y,
          kind: m.blueprint.hostile ? 'hostile' : 'fauna',
          label: disc
            ? m.blueprint.speciesName
            : m.blueprint.hostile
              ? 'Predador Desconhecido'
              : 'Fauna Desconhecida',
          dist,
          discovered: disc,
          color: m.blueprint.hostile ? '#FB7185' : '#34D399',
          priority: disc ? 3 : 7,
          mob: m,
        });
      }
    }

    // Rank hits in cone: prioritize centered alignment + rarity + closeness
    hits.sort((a, b) => {
      const score = (h: typeof a) => {
        const rareBonus =
          h.kind === 'dungeon' || h.kind === 'chest'
            ? 1.15
            : h.kind === 'cave'
              ? 0.9
              : !h.discovered
                ? 0.75
                : 0.25;
        const distPenalty = h.dist / (h.kind === 'dungeon' || h.kind === 'cave' ? landmarkRange : localRange);
        return h.strength * 1.45 + rareBonus - distPenalty * 0.65;
      };
      return score(b) - score(a);
    });

    this.directionalConeHits = hits.slice(0, 14);
    const top = this.directionalConeHits[0] || null;

    // Auto-analyze nearby unscanned target when held inside the directional visor!
    if (top && !top.discovered && top.strength >= 0.48 && top.dist <= 16) {
      if (this.directionalLockId === top.id) {
        this.directionalAnalyzeProgress = Math.min(1, this.directionalAnalyzeProgress + dt / 0.85);
      } else {
        this.directionalLockId = top.id;
        this.directionalAnalyzeProgress = 0;
      }

      if (this.directionalAnalyzeProgress >= 1) {
        this.completeDirectionalAnalysis(top);
        this.directionalAnalyzeProgress = 0;
        this.directionalLockId = null;
      }
    } else {
      this.directionalLockId = top?.id || null;
      this.directionalAnalyzeProgress = 0;
    }

    // Rhythmic directional sonar ping when locked onto a signal
    if (top) {
      this.directionalPingTimer -= dt;
      if (this.directionalPingTimer <= 0) {
        const isRare = top.kind === 'dungeon' || top.kind === 'cave' || top.kind === 'chest' || !top.discovered;
        audio.playDirectionalPing(top.strength, isRare);
        // Faster beep when aimed straight at the target!
        this.directionalPingTimer = 1.05 - top.strength * 0.65;
      }
    } else {
      this.directionalPingTimer = Math.min(this.directionalPingTimer, 0.2);
    }

    this.directionalSnapshot = {
      active: true,
      filter,
      aimBearingLabel: aimCompass.label,
      aimDeg: aimCompass.deg,
      lockedTarget: top
        ? {
            id: top.id,
            kind: top.kind,
            label: top.label,
            distanceTiles: Math.round(top.dist),
            bearingLabel: top.bearingLabel,
            signalStrength: top.strength,
            discovered: top.discovered,
            color: top.color,
            analyzeProgress: this.directionalAnalyzeProgress,
          }
        : null,
      targetsInCone: this.directionalConeHits.length,
      offAxisHint:
        !top && bestOffAxis
          ? `Sinal fraco de ${(bestOffAxis as { label: string; dirLabel: string; dist: number }).label} a ${(bestOffAxis as { label: string; dirLabel: string; dist: number }).dirLabel} (~${Math.round((bestOffAxis as { label: string; dirLabel: string; dist: number }).dist)}m)`
          : null,
    };
  }

  private completeDirectionalAnalysis(hit: (typeof this.directionalConeHits)[number]) {
    if (hit.prop) {
      const prop = hit.prop;
      if (prop.kind === 'flora' && !this.discoveredIds.has(`flora:${this.planet.id}`)) {
        const id = `flora:${this.planet.id}`;
        this.discoveredIds.add(id);
        prop.scanned = true;
        audio.playDiscovery();
        this.callbacks.onDiscovery({
          id,
          category: 'flora',
          name: this.planet.floraSpeciesName,
          subtitle: `Flora nativa (${this.planet.biomeLabel})`,
          planetName: this.planet.name,
          reward: 85,
          discoveredAt: Date.now(),
        });
      } else if (prop.kind === 'monolith' && !this.discoveredIds.has(`monolith:${prop.id}`)) {
        const id = `monolith:${prop.id}`;
        this.discoveredIds.add(id);
        prop.scanned = true;
        audio.playDiscovery();
        this.callbacks.onDiscovery({
          id,
          category: 'monolith',
          name: `Monólito de ${this.planet.name}`,
          subtitle: 'Relíquia ancestral catalogada',
          planetName: this.planet.name,
          reward: 250,
          discoveredAt: Date.now(),
        });
        this.callbacks.onCollectResource('ether', 8);
      } else if (
        (prop.kind === 'caveEntrance' || prop.kind === 'dungeonEntrance') &&
        !this.discoveredIds.has(prop.id)
      ) {
        this.triggerLandmarkCelebration(prop);
      }
    } else if (hit.mob) {
      const m = hit.mob;
      const cat = m.blueprint.hostile ? 'hostile' : 'fauna';
      const id = `${cat}:${m.blueprint.id}`;
      if (!this.discoveredIds.has(id)) {
        this.discoveredIds.add(id);
        m.scanned = true;
        audio.playDiscovery();
        this.callbacks.onDiscovery({
          id,
          category: cat,
          name: m.blueprint.speciesName,
          subtitle: m.blueprint.hostile
            ? `Hostil (${m.blueprint.attackStyle === 'ranged' ? 'À Distância' : 'Corpo-a-Corpo'})`
            : `Fauna Pacífica de ${this.planet.name}`,
          planetName: this.planet.name,
          reward: m.blueprint.hostile ? 110 : 140,
          discoveredAt: Date.now(),
        });
        this.floatingTexts.push({
          x: m.x * TILE_SIZE,
          y: m.y * TILE_SIZE - 16,
          text: `${m.blueprint.speciesName}!`,
          color: m.blueprint.hostile ? '#FB7185' : '#34D399',
          life: 1.6,
          maxLife: 1.6,
        });
      }
    }
  }

  private checkNearbyLandmarkDiscovery(fromX: number, fromY: number) {
    const props = this.collectNearbySurfaceProps();
    for (const prop of props) {
      if (prop.kind !== 'caveEntrance' && prop.kind !== 'dungeonEntrance') continue;
      if (this.discoveredIds.has(prop.id)) continue;
      if (Math.hypot(prop.x - fromX, prop.y - fromY) < 8.5) {
        this.triggerLandmarkCelebration(prop);
      }
    }
  }

  private triggerLandmarkCelebration(prop: WorldProp) {
    if (this.discoveredIds.has(prop.id)) return;
    this.discoveredIds.add(prop.id);
    prop.scanned = true;
    const isDungeon = prop.kind === 'dungeonEntrance';
    const reward = isDungeon ? 280 : 165;

    audio.playLandmarkDiscovery(isDungeon);
    this.cameraShake = isDungeon ? 0.55 : 0.35;
    this.transitionFlash = isDungeon ? 0.3 : 0.18;

    this.landmarkCelebration = {
      kind: isDungeon ? 'dungeon' : 'cave',
      title: isDungeon ? 'DUNGEON ANCESTRAL ENCONTRADA!' : 'NOVA CAVERNA DESCOBERTA!',
      subtitle: prop.label,
      reward,
    };
    this.landmarkCelebrationTimer = 4.2;

    const wx = prop.x * TILE_SIZE;
    const wy = prop.y * TILE_SIZE;
    this.celebrationRings.push({
      x: wx,
      y: wy,
      radius: 6,
      maxRadius: isDungeon ? 92 : 68,
      color: isDungeon ? '#F59E0B' : '#A78BFA',
    });

    const cols = isDungeon
      ? ['#F59E0B', '#FEF08A', '#C084FC', '#FFFFFF']
      : ['#A78BFA', '#38BDF8', '#E0F2FE', '#4ADE80'];
    for (let i = 0; i < 34; i++) {
      const ang = (i / 34) * Math.PI * 2 + Math.random() * 0.2;
      const spd = 28 + Math.random() * 68;
      this.particles.push({
        x: wx,
        y: wy - 4,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 12,
        life: 0.75 + Math.random() * 0.45,
        maxLife: 1.2,
        color: cols[i % cols.length],
        size: i % 3 === 0 ? 3 : 2,
      });
    }

    this.callbacks.onDiscovery({
      id: prop.id,
      category: 'dungeon',
      name: prop.label,
      subtitle: isDungeon ? 'Dungeon Ancestral descoberta!' : 'Caverna rara descoberta!',
      planetName: this.planet.name,
      reward,
      discoveredAt: Date.now(),
    });
  }

  private checkScanDiscoveries() {
    const radiusTiles = this.scanWaveRadius / TILE_SIZE;
    const isUnder = this.mode === 'CAVE' || this.mode === 'DUNGEON';
    const props = isUnder
      ? this.activeUnderground?.props || []
      : this.collectNearbySurfaceProps();
    const mobs = isUnder
      ? this.activeUnderground?.mobs || []
      : this.collectNearbySurfaceMobs();

    for (const prop of props) {
      const dist = Math.hypot(prop.x - this.playerX, prop.y - this.playerY);
      if (dist > radiusTiles) continue;

      if (prop.kind === 'flora' && !this.discoveredIds.has(`flora:${this.planet.id}`)) {
        const id = `flora:${this.planet.id}`;
        this.discoveredIds.add(id);
        prop.scanned = true;
        audio.playDiscovery();
        this.callbacks.onDiscovery({
          id,
          category: 'flora',
          name: this.planet.floraSpeciesName,
          subtitle: `Flora nativa (${this.planet.biomeLabel})`,
          planetName: this.planet.name,
          reward: 85,
          discoveredAt: Date.now(),
        });
      } else if (prop.kind === 'monolith' && !prop.scanned) {
        const id = `monolith:${prop.id}`;
        if (!this.discoveredIds.has(id)) {
          this.discoveredIds.add(id);
          prop.scanned = true;
          audio.playDiscovery();
          this.callbacks.onDiscovery({
            id,
            category: 'monolith',
            name: `Monólito de ${this.planet.name}`,
            subtitle: 'Relíquia ancestral catalogada',
            planetName: this.planet.name,
            reward: 250,
            discoveredAt: Date.now(),
          });
          this.callbacks.onCollectResource('ether', 8);
        }
      } else if (
        (prop.kind === 'caveEntrance' || prop.kind === 'dungeonEntrance') &&
        !this.discoveredIds.has(prop.id)
      ) {
        this.triggerLandmarkCelebration(prop);
      }
    }

    for (const m of mobs) {
      const dist = Math.hypot(m.x - this.playerX, m.y - this.playerY);
      if (dist > radiusTiles) continue;
      const cat = m.blueprint.hostile ? 'hostile' : 'fauna';
      const id = `${cat}:${m.blueprint.id}`;
      if (!this.discoveredIds.has(id)) {
        this.discoveredIds.add(id);
        m.scanned = true;
        audio.playDiscovery();
        this.callbacks.onDiscovery({
          id,
          category: cat,
          name: m.blueprint.speciesName,
          subtitle: m.blueprint.hostile
            ? `Hostil (${m.blueprint.attackStyle === 'ranged' ? 'À Distância' : 'Corpo-a-Corpo'})`
            : `Fauna Pacífica de ${this.planet.name}`,
          planetName: this.planet.name,
          reward: m.blueprint.hostile ? 110 : 140,
          discoveredAt: Date.now(),
        });
        this.floatingTexts.push({
          x: m.x * TILE_SIZE,
          y: m.y * TILE_SIZE - 16,
          text: `${m.blueprint.speciesName}!`,
          color: m.blueprint.hostile ? '#FB7185' : '#34D399',
          life: 1.6,
          maxLife: 1.6,
        });
      } else {
        m.scanned = true;
      }
    }
  }

  private updateMobs(dt: number, mobs: MobEntity[], isUnderground: boolean) {
    for (const m of mobs) {
      if (m.hitFlash > 0) m.hitFlash = Math.max(0, m.hitFlash - dt);
      if (m.attackCooldown > 0) m.attackCooldown = Math.max(0, m.attackCooldown - dt);

      const dx = this.playerX - m.x;
      const dy = this.playerY - m.y;
      const dist = Math.hypot(dx, dy);

      if (m.blueprint.hostile) {
        const aggroRange = m.blueprint.habitat === 'boss' ? 11 : 7.8;
        if (dist < aggroRange) {
          m.aiState = 'chase';
          const ang = Math.atan2(dy, dx);

          if (m.blueprint.attackStyle === 'ranged' && dist < 6.4) {
            if (dist < 2.6) {
              m.vx = -Math.cos(ang) * m.blueprint.speed * 0.6;
              m.vy = -Math.sin(ang) * m.blueprint.speed * 0.6;
            } else {
              m.vx = Math.cos(ang + Math.PI / 2) * m.blueprint.speed * 0.45;
              m.vy = Math.sin(ang + Math.PI / 2) * m.blueprint.speed * 0.45;
            }

            if (m.attackCooldown <= 0) {
              const isBoss = m.blueprint.habitat === 'boss';
              const pat = m.blueprint.bossPattern || 'spread';
              if (isBoss && pat === 'nova') {
                m.attackCooldown = 1.65;
                for (let k = 0; k < 8; k++) {
                  const a = (k / 8) * Math.PI * 2 + this.time;
                  this.projectiles.push({
                    x: m.x * TILE_SIZE,
                    y: m.y * TILE_SIZE - 4,
                    vx: Math.cos(a) * 105,
                    vy: Math.sin(a) * 105,
                    life: 1.7,
                    fromPlayer: false,
                    damage: m.blueprint.damage,
                    color: m.blueprint.projectileColor,
                  });
                }
              } else if (isBoss && pat === 'spiral') {
                m.attackCooldown = 0.72;
                const spin = Math.sin(this.time * 3) * 0.35;
                for (const off of [-0.18 + spin, 0.18 + spin]) {
                  this.projectiles.push({
                    x: m.x * TILE_SIZE,
                    y: m.y * TILE_SIZE - 4,
                    vx: Math.cos(ang + off) * 124,
                    vy: Math.sin(ang + off) * 124,
                    life: 1.65,
                    fromPlayer: false,
                    damage: Math.round(m.blueprint.damage * 0.85),
                    color: m.blueprint.projectileColor,
                  });
                }
              } else if (isBoss && pat === 'charge') {
                m.attackCooldown = 1.45;
                m.vx = Math.cos(ang) * m.blueprint.speed * 2.5;
                m.vy = Math.sin(ang) * m.blueprint.speed * 2.5;
                for (const off of [-0.35, 0, 0.35]) {
                  this.projectiles.push({
                    x: m.x * TILE_SIZE,
                    y: m.y * TILE_SIZE - 4,
                    vx: Math.cos(ang + off) * 112,
                    vy: Math.sin(ang + off) * 112,
                    life: 1.35,
                    fromPlayer: false,
                    damage: m.blueprint.damage,
                    color: m.blueprint.projectileColor,
                  });
                }
              } else {
                m.attackCooldown = isBoss ? 1.15 : 1.75;
                const spread = isBoss ? [-0.24, 0, 0.24] : [0];
                for (const off of spread) {
                  this.projectiles.push({
                    x: m.x * TILE_SIZE,
                    y: m.y * TILE_SIZE - 4,
                    vx: Math.cos(ang + off) * 118,
                    vy: Math.sin(ang + off) * 118,
                    life: 1.6,
                    fromPlayer: false,
                    damage: m.blueprint.damage,
                    color: m.blueprint.projectileColor,
                  });
                }
              }
            }
          } else {
            m.vx = Math.cos(ang) * m.blueprint.speed;
            m.vy = Math.sin(ang) * m.blueprint.speed;
          }

          const hitDist = 0.72 * m.blueprint.sizeScale;
          if (dist < hitDist && m.attackCooldown <= 0) {
            m.attackCooldown = 0.9;
            this.damagePlayer(m.blueprint.damage, dx / (dist || 1), dy / (dist || 1));
          }
        } else {
          m.aiTimer -= dt;
          if (m.aiTimer <= 0) {
            m.aiTimer = 1.4 + Math.random() * 2;
            if (Math.random() < 0.4) {
              m.vx = 0;
              m.vy = 0;
            } else {
              const a = Math.random() * Math.PI * 2;
              m.vx = Math.cos(a) * m.blueprint.speed * 0.45;
              m.vy = Math.sin(a) * m.blueprint.speed * 0.45;
            }
          }
        }
      } else {
        m.aiTimer -= dt;
        if (m.aiTimer <= 0) {
          if (Math.random() < 0.45) {
            m.aiState = 'idle';
            m.vx = 0;
            m.vy = 0;
            m.aiTimer = 1.2 + Math.random() * 2.2;
          } else {
            m.aiState = 'wander';
            const a = Math.random() * Math.PI * 2;
            m.vx = Math.cos(a) * m.blueprint.speed;
            m.vy = Math.sin(a) * m.blueprint.speed;
            m.aiTimer = 1.6 + Math.random() * 2.4;
          }
        }
      }

      if (m.slowTimer && m.slowTimer > 0) {
        m.slowTimer = Math.max(0, m.slowTimer - dt);
      }

      // Prism Storm energizes surface hostile mobs (+28% speed); Cryo Rifle slows mobs by 55%!
      const isPrismEnrage =
        !isUnderground &&
        m.blueprint.hostile &&
        this.planet.weatherEvent.kind === 'prism_storm' &&
        this.weatherIntensity > 0.45;
      const moveScale = (m.slowTimer && m.slowTimer > 0 ? 0.45 : 1) * (isPrismEnrage ? 1.28 : 1);

      if (Math.abs(m.vx) > 0.05 || Math.abs(m.vy) > 0.05) {
        m.dir = Math.abs(m.vx) > Math.abs(m.vy) ? (m.vx < 0 ? 2 : 3) : m.vy < 0 ? 1 : 0;
        const nx = m.x + m.vx * moveScale * dt;
        const ny = m.y + m.vy * moveScale * dt;
        if (this.canMobStepTo(m.x, m.y, nx, ny, isUnderground, m.blueprint.hasWings)) {
          m.x = nx;
          m.y = ny;
          m.animTimer += dt * moveScale;
        } else {
          m.vx = -m.vx * 0.5;
          m.vy = -m.vy * 0.5;
        }
      }
    }
  }

  private updateProjectiles(dt: number, mobs: MobEntity[], isUnderground: boolean) {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;

      const tx = p.x / TILE_SIZE;
      const ty = p.y / TILE_SIZE;
      let hit = false;

      if (isUnderground && this.activeUnderground) {
        const ix = Math.floor(tx);
        const iy = Math.floor(ty);
        const uTile =
          ix >= 0 && iy >= 0 && ix < this.activeUnderground.width && iy < this.activeUnderground.height
            ? this.activeUnderground.tiles[iy * this.activeUnderground.width + ix]
            : 'wall';
        if (uTile === 'wall' || uTile === 'void') hit = true;
      }

      if (!hit && p.fromPlayer) {
        for (const m of mobs) {
          const r = 0.65 * m.blueprint.sizeScale;
          if (Math.hypot(tx - m.x, ty - m.y) < r) {
            hit = true;
            m.hp -= p.damage;
            m.hitFlash = 0.14;
            if (p.slowSeconds && p.slowSeconds > 0) {
              m.slowTimer = Math.max(m.slowTimer || 0, p.slowSeconds);
            }
            audio.playMobHit();

            for (let k = 0; k < 5; k++) {
              this.particles.push({
                x: p.x,
                y: p.y,
                vx: (Math.random() - 0.5) * 65,
                vy: (Math.random() - 0.5) * 65,
                life: 0.3,
                maxLife: 0.3,
                color: p.slowSeconds ? '#67E8F9' : m.blueprint.colorPrimary,
                size: 2,
              });
            }

            // Tier 4 Arc Cannon: Chain lightning leaps to nearby enemies!
            if (p.chainTargets && p.chainTargets > 0) {
              let jumps = 0;
              const chainDmg = Math.round(p.damage * 0.68);
              for (const other of [...mobs]) {
                if (other === m || other.hp <= 0 || !other.blueprint.hostile) continue;
                if (Math.hypot(other.x - m.x, other.y - m.y) < 4.8) {
                  other.hp -= chainDmg;
                  other.hitFlash = 0.16;
                  this.arcBolts.push({
                    x1: m.x * TILE_SIZE,
                    y1: m.y * TILE_SIZE - 4,
                    x2: other.x * TILE_SIZE,
                    y2: other.y * TILE_SIZE - 4,
                    life: 0.22,
                    maxLife: 0.22,
                    color: '#C084FC',
                  });
                  if (other.hp <= 0) this.killMob(other, isUnderground);
                  jumps++;
                  if (jumps >= p.chainTargets) break;
                }
              }
            }

            // Tier 5 Singularity Lance: Gravity AoE Explosion!
            if (p.aoeRadius && p.aoeRadius > 0) {
              this.cameraShake = Math.max(this.cameraShake, 0.35);
              this.celebrationRings.push({
                x: p.x,
                y: p.y,
                radius: 4,
                maxRadius: p.aoeRadius * TILE_SIZE,
                color: '#F472B6',
              });
              const splashDmg = Math.round(p.damage * 0.72);
              for (const other of [...mobs]) {
                if (other === m || other.hp <= 0 || !other.blueprint.hostile) continue;
                if (Math.hypot(other.x - tx, other.y - ty) <= p.aoeRadius) {
                  other.hp -= splashDmg;
                  other.hitFlash = 0.16;
                  if (other.hp <= 0) this.killMob(other, isUnderground);
                }
              }
            }

            if (m.hp <= 0) {
              this.killMob(m, isUnderground);
            }
            break;
          }
        }
      } else if (!hit && !p.fromPlayer && this.mode !== 'SURFACE_SHIP') {
        if (Math.hypot(tx - this.playerX, ty - this.playerY) < 0.62) {
          hit = true;
          this.damagePlayer(p.damage);
        }
      }

      if (hit || p.life <= 0) {
        this.projectiles.splice(i, 1);
      }
    }
  }

  private killMob(mob: MobEntity, isUnderground: boolean) {
    if (isUnderground && this.activeUnderground) {
      const idx = this.activeUnderground.mobs.indexOf(mob);
      if (idx >= 0) this.activeUnderground.mobs.splice(idx, 1);
    } else {
      for (const chunk of this.chunks.values()) {
        const idx = chunk.mobs.indexOf(mob);
        if (idx >= 0) {
          chunk.mobs.splice(idx, 1);
          break;
        }
      }
    }

    const bp = mob.blueprint;
    const isBoss = bp.habitat === 'boss';
    const isDungeonBoss = isBoss && !bp.isCaveBoss;

    // Auto-discover species in Planet Survey when defeated!
    const cat = bp.hostile ? 'hostile' : 'fauna';
    const discId = `${cat}:${bp.id}`;
    if (!this.discoveredIds.has(discId)) {
      this.discoveredIds.add(discId);
      this.callbacks.onDiscovery({
        id: discId,
        category: cat,
        name: bp.speciesName,
        subtitle: bp.hostile
          ? `Hostil catalogado em combate (${isDungeonBoss ? 'Chefe de Dungeon' : isBoss ? 'Guardião de Caverna' : bp.habitat === 'underground' ? 'Subsolo' : 'Superfície'})`
          : `Fauna de ${this.planet.name}`,
        planetName: this.planet.name,
        reward: isDungeonBoss ? 320 : isBoss ? 220 : bp.hostile ? 110 : 100,
        discoveredAt: Date.now(),
      });
    }

    this.callbacks.onStatEvent(isBoss ? 'boss' : 'mob');
    this.spawnMobLootDrops(mob, isUnderground);

    if (isBoss) {
      audio.playLandmarkDiscovery(isDungeonBoss);
      this.callbacks.onToast(
        isDungeonBoss
          ? `${bp.speciesName} derrotado! Loot Lendário derrubado!`
          : `${bp.speciesName} derrotado! Loot Épico derrubado!`
      );
      this.celebrationRings.push({
        x: mob.x * TILE_SIZE,
        y: mob.y * TILE_SIZE,
        radius: 6,
        maxRadius: 110,
        color: isDungeonBoss ? '#FBBF24' : '#C084FC',
      });
    } else {
      audio.playPickup();
    }

    const burstCount = isBoss ? 28 : 14;
    for (let i = 0; i < burstCount; i++) {
      this.particles.push({
        x: mob.x * TILE_SIZE,
        y: mob.y * TILE_SIZE - 4,
        vx: (Math.random() - 0.5) * (isBoss ? 140 : 90),
        vy: (Math.random() - 0.5) * (isBoss ? 140 : 90),
        life: isBoss ? 0.85 : 0.55,
        maxLife: isBoss ? 0.85 : 0.55,
        color: i % 2 === 0 ? bp.colorPrimary : bp.colorSecondary,
        size: isBoss ? 3 : 2,
      });
    }
  }

  private spawnLootDrop(
    tileX: number,
    tileY: number,
    kind: 'resource' | 'units',
    amount: number,
    rarity: 'common' | 'rare' | 'epic' | 'legendary',
    isUnderground: boolean,
    resource?: ResourceId
  ) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 1.4 + Math.random() * 2.2;
    const meta = resource ? RESOURCE_META[resource] : null;
    const color =
      kind === 'units'
        ? '#FDE047'
        : rarity === 'legendary'
          ? '#FBBF24'
          : meta?.color || '#38BDF8';
    const label =
      kind === 'units' ? `+${amount} U` : `+${amount} ${meta?.short || ''}`;

    this.lootDrops.push({
      id: `loot_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      x: tileX,
      y: tileY,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      z: 6 + Math.random() * 6,
      vz: 48 + Math.random() * 34,
      kind,
      resource,
      amount,
      rarity,
      color,
      label,
      life: 48,
      isUnderground,
    });
  }

  private spawnMobLootDrops(mob: MobEntity, isUnderground: boolean) {
    const bp = mob.blueprint;
    const isBoss = bp.habitat === 'boss';
    const isDungeonBoss = isBoss && !bp.isCaveBoss;

    if (isDungeonBoss) {
      // Exclusive Dungeon Boss — Legendary Loot Fountain!
      this.spawnLootDrop(mob.x, mob.y, 'resource', 2, 'legendary', isUnderground, 'ancientCore');
      this.spawnLootDrop(mob.x, mob.y, 'resource', 1, 'epic', isUnderground, 'warpFuel');
      this.spawnLootDrop(mob.x, mob.y, 'resource', 2, 'rare', isUnderground, 'thrusterFuel');
      this.spawnLootDrop(mob.x, mob.y, 'resource', bp.dropAmount, 'epic', isUnderground, bp.dropResource);
      this.spawnLootDrop(mob.x, mob.y, 'resource', 12, 'rare', isUnderground, 'silicon');
      this.spawnLootDrop(mob.x, mob.y, 'units', Math.round(bp.unitReward * 0.5), 'legendary', isUnderground);
      this.spawnLootDrop(mob.x, mob.y, 'units', Math.round(bp.unitReward * 0.5), 'epic', isUnderground);
      return;
    }

    if (isBoss) {
      // Cave Archetype Guardian Boss — Epic Loot Fountain!
      this.spawnLootDrop(mob.x, mob.y, 'resource', 1, 'epic', isUnderground, 'ancientCore');
      this.spawnLootDrop(mob.x, mob.y, 'resource', 1, 'rare', isUnderground, 'thrusterFuel');
      this.spawnLootDrop(mob.x, mob.y, 'resource', bp.dropAmount, 'rare', isUnderground, bp.dropResource);
      this.spawnLootDrop(mob.x, mob.y, 'resource', 8, 'common', isUnderground, 'iron');
      this.spawnLootDrop(mob.x, mob.y, 'units', bp.unitReward, 'epic', isUnderground);
      return;
    }

    // Standard Hostile or Peaceful Mob — Physical Drops!
    this.spawnLootDrop(
      mob.x,
      mob.y,
      'resource',
      bp.dropAmount,
      bp.habitat === 'underground' ? 'rare' : 'common',
      isUnderground,
      bp.dropResource
    );
    this.spawnLootDrop(mob.x, mob.y, 'units', bp.unitReward, 'common', isUnderground);

    // Bonus chance to drop refined ship thruster fuel or rare ether
    if (bp.hostile && Math.random() < (bp.habitat === 'underground' ? 0.34 : 0.18)) {
      this.spawnLootDrop(mob.x, mob.y, 'resource', 1, 'rare', isUnderground, 'thrusterFuel');
    } else if (bp.hostile && Math.random() < 0.25) {
      this.spawnLootDrop(mob.x, mob.y, 'resource', 3, 'rare', isUnderground, 'ether');
    }
  }

  private updateLootDrops(dt: number, isUnderground: boolean) {
    for (let i = this.lootDrops.length - 1; i >= 0; i--) {
      const drop = this.lootDrops[i];
      if (drop.isUnderground !== isUnderground) continue;

      drop.life -= dt;
      if (drop.life <= 0) {
        this.lootDrops.splice(i, 1);
        continue;
      }

      // Bounce physics
      drop.x += drop.vx * dt;
      drop.y += drop.vy * dt;
      drop.vx *= Math.pow(0.06, dt);
      drop.vy *= Math.pow(0.06, dt);
      drop.vz -= 210 * dt;
      drop.z += drop.vz * dt;
      if (drop.z < 0) {
        drop.z = 0;
        drop.vz = Math.abs(drop.vz) > 14 ? -drop.vz * 0.42 : 0;
      }

      if (drop.rejectCooldown && drop.rejectCooldown > 0) {
        drop.rejectCooldown = Math.max(0, drop.rejectCooldown - dt);
      }

      // Magnetic pickup into player (boosted by Magnet Coil accessory)
      const eq = getEquipmentBonuses(this.equipment);
      const magnetRadius = 3.0 * eq.pickupRadiusMult;
      const dx = this.playerX - drop.x;
      const dy = this.playerY - drop.y;
      const dist = Math.hypot(dx, dy);
      const canTryPickup = !drop.rejectCooldown || drop.rejectCooldown <= 0;

      if (canTryPickup && dist < magnetRadius && drop.z < 10) {
        const pull = Math.min(11, 4.5 + (magnetRadius - dist) * 3.8);
        drop.x += (dx / Math.max(0.05, dist)) * pull * dt;
        drop.y += (dy / Math.max(0.05, dist)) * pull * dt;
      }

      if (canTryPickup && dist < 0.72) {
        if (drop.kind === 'units') {
          this.callbacks.onAddUnits(drop.amount);
        } else if (drop.resource) {
          const ok = this.callbacks.onCollectResource(drop.resource, drop.amount, 'player');
          if (!ok) {
            // Backpack full: gently bounce drop away on the ground and pause magnet so it never sticks to player feet
            const angle = Math.atan2(drop.y - this.playerY, drop.x - this.playerX) || Math.random() * Math.PI * 2;
            drop.vx = Math.cos(angle) * 3.4;
            drop.vy = Math.sin(angle) * 3.4;
            drop.vz = 52;
            drop.rejectCooldown = 2.4;
            continue;
          }
        }

        if (drop.rarity === 'epic' || drop.rarity === 'legendary') {
          audio.playRareLoot();
        } else {
          audio.playPickup();
        }

        this.floatingTexts.push({
          x: drop.x * TILE_SIZE,
          y: drop.y * TILE_SIZE - 10,
          text: drop.label,
          color: drop.color,
          life: 1.35,
          maxLife: 1.35,
        });

        this.lootDrops.splice(i, 1);
      }
    }
  }

  private canPlayerStepTo(nx: number, ny: number, isJetpacking: boolean): boolean {
    if (this.mode === 'CAVE' || this.mode === 'DUNGEON') {
      const map = this.activeUnderground;
      if (!map) return false;
      const ix = Math.floor(nx);
      const iy = Math.floor(ny);
      if (ix < 1 || iy < 1 || ix >= map.width - 1 || iy >= map.height - 1) return false;
      const t = map.tiles[iy * map.width + ix];
      if (t === 'wall' || t === 'void') return false;
      for (const prop of map.props) {
        if (!prop.solid) continue;
        if (Math.hypot(nx - prop.x, ny - prop.y) < prop.radius + 0.22) return false;
      }
      return true;
    }

    if (
      !canStepBetween(
        this.planet,
        Math.floor(this.playerX),
        Math.floor(this.playerY),
        Math.floor(nx),
        Math.floor(ny),
        isJetpacking
      )
    ) {
      return false;
    }

    const cx = Math.floor(nx / CHUNK_SIZE);
    const cy = Math.floor(ny / CHUNK_SIZE);
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const chunk = this.chunks.get(`${cx + dx},${cy + dy}`);
        if (!chunk) continue;
        for (const prop of chunk.props) {
          if (!prop.solid) continue;
          if (Math.hypot(nx - prop.x, ny - prop.y) < prop.radius + 0.24) return false;
        }
      }
    }
    return true;
  }

  private canMobStepTo(
    fromX: number,
    fromY: number,
    nx: number,
    ny: number,
    isUnderground: boolean,
    canFly: boolean
  ): boolean {
    if (isUnderground && this.activeUnderground) {
      const map = this.activeUnderground;
      const ix = Math.floor(nx);
      const iy = Math.floor(ny);
      if (ix < 1 || iy < 1 || ix >= map.width - 1 || iy >= map.height - 1) return false;
      const t = map.tiles[iy * map.width + ix];
      return t !== 'wall' && t !== 'void';
    }
    return canStepBetween(
      this.planet,
      Math.floor(fromX),
      Math.floor(fromY),
      Math.floor(nx),
      Math.floor(ny),
      canFly
    );
  }

  private collectNearbySurfaceMobs(): MobEntity[] {
    const out: MobEntity[] = [];
    const pcx = Math.floor(this.playerX / CHUNK_SIZE);
    const pcy = Math.floor(this.playerY / CHUNK_SIZE);
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const chunk = this.chunks.get(`${pcx + dx},${pcy + dy}`);
        if (chunk) out.push(...chunk.mobs);
      }
    }
    return out;
  }

  private collectNearbySurfaceProps(): WorldProp[] {
    const out: WorldProp[] = [];
    const pcx = Math.floor(this.playerX / CHUNK_SIZE);
    const pcy = Math.floor(this.playerY / CHUNK_SIZE);
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const chunk = this.chunks.get(`${pcx + dx},${pcy + dy}`);
        if (chunk) out.push(...chunk.props);
      }
    }
    return out;
  }

  private findNearestMineableProp(): { prop: WorldProp; list: WorldProp[] } | null {
    const eq = getEquipmentBonuses(this.equipment);
    const maxDist = 3.5 + (this.upgrades.miningLevel - 1) * 0.45 + eq.miningRangeBonus;
    const fx = this.playerDir === 2 ? -1 : this.playerDir === 3 ? 1 : 0;
    const fy = this.playerDir === 1 ? -1 : this.playerDir === 0 ? 1 : 0;

    const lists: WorldProp[][] = [];
    if (this.mode === 'CAVE' || this.mode === 'DUNGEON') {
      if (this.activeUnderground) lists.push(this.activeUnderground.props);
    } else {
      const pcx = Math.floor(this.playerX / CHUNK_SIZE);
      const pcy = Math.floor(this.playerY / CHUNK_SIZE);
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const chunk = this.chunks.get(`${pcx + dx},${pcy + dy}`);
          if (chunk) lists.push(chunk.props);
        }
      }
    }

    let best: { prop: WorldProp; list: WorldProp[]; score: number } | null = null;
    for (const list of lists) {
      for (const prop of list) {
        if (
          prop.kind === 'monolith' ||
          prop.kind === 'caveEntrance' ||
          prop.kind === 'dungeonEntrance' ||
          prop.kind === 'chest'
        ) {
          continue;
        }
        const dist = Math.hypot(prop.x - this.playerX, prop.y - this.playerY);
        if (dist > maxDist) continue;
        const dot = ((prop.x - this.playerX) * fx + (prop.y - this.playerY) * fy) / (dist || 1);
        const score = dist - dot * 1.1;
        if (!best || score < best.score) best = { prop, list, score };
      }
    }

    return best ? { prop: best.prop, list: best.list } : null;
  }

  // =========================================================
  // VAST ORBITAL SPACE FLIGHT + PULSE DRIVE + PIRATES + ANOMALIES
  // =========================================================
  private updateSpace(dt: number) {
    const mx = this.input.moveX;
    const my = this.input.moveY;
    const mag = Math.hypot(mx, my);
    const eng = this.upgrades.shipEngineLevel; // 1..5

    // Manual steering cancels Pulse Autopilot immediately
    if (mag > 0.25 && this.pulseAutoPilot) {
      this.pulseAutoPilot = false;
    }

    let boosting = this.input.jetpack && this.jetpack > 5 && mag > 0.05;

    if (this.pulseAutoPilot && this.navTargetPlanetIndex !== null) {
      const target = this.system.planets[this.navTargetPlanetIndex];
      if (target) {
        const px = Math.cos(target.orbitAngle) * target.orbitRadius;
        const py = Math.sin(target.orbitAngle) * target.orbitRadius;
        const dx = px - this.spaceX;
        const dy = py - this.spaceY;
        const dist = Math.hypot(dx, dy);

        if (dist <= target.visualRadius + 110) {
          this.pulseAutoPilot = false;
          this.spaceVx *= 0.25;
          this.spaceVy *= 0.25;
          this.callbacks.onToast(`Chegou à órbita de ${target.name}! Pressione F para pousar.`);
        } else {
          const ang = Math.atan2(dy, dx);
          let diff = ang - this.spaceAngle;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          this.spaceAngle += diff * Math.min(1, dt * 8);

          const pulseSpeed = 520 + (eng - 1) * 165;
          const slowDown = dist < 420 ? Math.max(0.28, dist / 420) : 1;
          this.spaceVx = Math.cos(this.spaceAngle) * pulseSpeed * slowDown;
          this.spaceVy = Math.sin(this.spaceAngle) * pulseSpeed * slowDown;
          boosting = true;
        }
      } else {
        this.pulseAutoPilot = false;
      }
    } else {
      // Controlled manual flight: slower at Lv1, scales dramatically with Engine upgrades!
      const cruiseMax = 88 + (eng - 1) * 32;
      const boostMax = 240 + (eng - 1) * 85;
      const maxSpeed = boosting ? boostMax : cruiseMax;
      const accel = (boosting ? 320 : 175) + (eng - 1) * 48;

      if (boosting) {
        this.jetpack = Math.max(0, this.jetpack - dt * 24);
      } else {
        this.jetpack = Math.min(this.maxJetpack, this.jetpack + dt * (24 + eng * 5));
      }

      if (mag > 0.08) {
        const nx = mx / Math.max(1, mag);
        const ny = my / Math.max(1, mag);
        this.spaceVx += nx * accel * dt;
        this.spaceVy += ny * accel * dt;

        const targetAngle = Math.atan2(ny, nx);
        let diff = targetAngle - this.spaceAngle;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        this.spaceAngle += diff * Math.min(1, dt * 9);
      } else {
        const drag = Math.pow(0.12, dt);
        this.spaceVx *= drag;
        this.spaceVy *= drag;
      }

      const curSpeed = Math.hypot(this.spaceVx, this.spaceVy);
      if (curSpeed > maxSpeed) {
        this.spaceVx = (this.spaceVx / curSpeed) * maxSpeed;
        this.spaceVy = (this.spaceVy / curSpeed) * maxSpeed;
      }
    }

    this.shield = Math.min(this.maxShield, this.shield + dt * 7);

    const curSpeed = Math.hypot(this.spaceVx, this.spaceVy);
    this.currentSpeedDisplay = Math.round(curSpeed);

    if (curSpeed > 30 && Math.random() < (boosting ? 0.9 : 0.55)) {
      this.particles.push({
        x: this.spaceX - Math.cos(this.spaceAngle) * (12 + this.upgrades.shipHullLevel * 2),
        y: this.spaceY - Math.sin(this.spaceAngle) * (12 + this.upgrades.shipHullLevel * 2),
        vx: -Math.cos(this.spaceAngle) * 55 + (Math.random() - 0.5) * 18,
        vy: -Math.sin(this.spaceAngle) * 55 + (Math.random() - 0.5) * 18,
        life: 0.3,
        maxLife: 0.3,
        color: this.pulseAutoPilot ? '#F472B6' : boosting ? '#F59E0B' : '#38BDF8',
        size: boosting ? 2 : 1,
      });
    }

    this.spaceX += this.spaceVx * dt;
    this.spaceY += this.spaceVy * dt;

    const maxSystemRadius =
      (this.system.planets[this.system.planets.length - 1]?.orbitRadius || 6500) + 1200;
    const distCenter = Math.hypot(this.spaceX, this.spaceY);
    if (distCenter > maxSystemRadius) {
      this.spaceX *= maxSystemRadius / distCenter;
      this.spaceY *= maxSystemRadius / distCenter;
    }

    this.camX += (this.spaceX - this.camX) * Math.min(1, dt * 8);
    this.camY += (this.spaceY - this.camY) * Math.min(1, dt * 8);

    // Space Ship Cannons (mine asteroids & fight space pirates!)
    if (this.fireCooldown > 0) this.fireCooldown -= dt;
    if (this.input.mining && this.fireCooldown <= 0 && !this.pulseAutoPilot) {
      this.fireCooldown = Math.max(0.13, 0.23 - (this.upgrades.miningLevel - 1) * 0.025);
      this.fireShipCannons(
        this.spaceX,
        this.spaceY,
        this.spaceAngle,
        390 + curSpeed * 0.35,
        0.95,
        16 + (this.upgrades.miningLevel - 1) * 6 + (this.upgrades.shipHullLevel - 1) * 5
      );
      audio.playLaserBolt();
    }

    // Update Space Pirates AI
    for (const pir of this.pirates) {
      if (pir.hitFlash > 0) pir.hitFlash = Math.max(0, pir.hitFlash - dt);
      if (pir.fireCooldown > 0) pir.fireCooldown -= dt;
      const dx = this.spaceX - pir.x;
      const dy = this.spaceY - pir.y;
      const dist = Math.hypot(dx, dy);

      if (dist < 360 && !this.pulseAutoPilot) {
        const ang = Math.atan2(dy, dx);
        pir.angle = ang;
        const desiredSpeed = dist > 120 ? 95 : 40;
        pir.vx += (Math.cos(ang) * desiredSpeed - pir.vx) * Math.min(1, dt * 3);
        pir.vy += (Math.sin(ang) * desiredSpeed - pir.vy) * Math.min(1, dt * 3);
        if (pir.fireCooldown <= 0 && dist < 290) {
          pir.fireCooldown = 1.45;
          this.projectiles.push({
            x: pir.x + Math.cos(ang) * 10,
            y: pir.y + Math.sin(ang) * 10,
            vx: Math.cos(ang) * 210,
            vy: Math.sin(ang) * 210,
            life: 1.4,
            fromPlayer: false,
            damage: 11 + this.galaxy.index * 3,
            color: '#EF4444',
          });
        }
      } else {
        pir.vx *= Math.pow(0.25, dt);
        pir.vy *= Math.pow(0.25, dt);
      }
      pir.x += pir.vx * dt;
      pir.y += pir.vy * dt;
    }

    // Update Space Projectiles
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const b = this.projectiles[i];
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.life -= dt;
      let hit = false;

      if (b.fromPlayer) {
        // Hit Space Pirates
        for (let j = this.pirates.length - 1; j >= 0; j--) {
          const pir = this.pirates[j];
          if (Math.hypot(b.x - pir.x, b.y - pir.y) < 15) {
            hit = true;
            pir.hp -= b.damage;
            pir.hitFlash = 0.12;
            audio.playMobHit();
            if (pir.hp <= 0) {
              this.pirates.splice(j, 1);
              this.callbacks.onAddUnits(pir.rewardUnits);
              this.callbacks.onCollectResource('ether', 6, 'ship');
              this.callbacks.onStatEvent('mob');
              audio.playPickup();
              this.floatingTexts.push({
                x: pir.x,
                y: pir.y - 10,
                text: `Pirata abatido! +${pir.rewardUnits} U`,
                color: '#FDE047',
                life: 1.5,
                maxLife: 1.5,
              });
              for (let k = 0; k < 14; k++) {
                this.particles.push({
                  x: pir.x,
                  y: pir.y,
                  vx: (Math.random() - 0.5) * 110,
                  vy: (Math.random() - 0.5) * 110,
                  life: 0.5,
                  maxLife: 0.5,
                  color: k % 2 === 0 ? '#F97316' : '#FEF08A',
                  size: 2,
                });
              }
            }
            break;
          }
        }

        // Hit Asteroids
        if (!hit) {
          for (let j = this.asteroids.length - 1; j >= 0; j--) {
            const ast = this.asteroids[j];
            if (Math.hypot(b.x - ast.x, b.y - ast.y) < ast.radius + 4) {
              hit = true;
              ast.hp -= b.damage;
              ast.hitFlash = 0.12;
              if (ast.hp <= 0) {
                this.asteroids.splice(j, 1);
                const amt = 7 + Math.floor(Math.random() * 6);
                const added = this.callbacks.onCollectResource(ast.resource, amt, 'ship');
                this.callbacks.onStatEvent('asteroid');
                audio.playPickup();
                this.floatingTexts.push({
                  x: ast.x,
                  y: ast.y - 8,
                  text: added ? `+${amt} ${RESOURCE_META[ast.resource].name}` : 'PORÃO CHEIO!',
                  color: added ? RESOURCE_META[ast.resource].color : '#F87171',
                  life: 1.2,
                  maxLife: 1.2,
                });
              }
              break;
            }
          }
        }
      } else {
        // Pirate bolt hitting player ship
        if (Math.hypot(b.x - this.spaceX, b.y - this.spaceY) < 12 + this.upgrades.shipHullLevel * 2) {
          hit = true;
          this.damagePlayer(b.damage);
        }
      }

      if (hit || b.life <= 0) this.projectiles.splice(i, 1);
    }

    for (const ast of this.asteroids) {
      ast.angle += ast.rotSpeed * dt;
      if (ast.hitFlash > 0) ast.hitFlash = Math.max(0, ast.hitFlash - dt);
    }

    // Space Contextual Actions (Land with Reentry Animation, Dock Station, Loot Anomaly, Toggle Pulse)
    const { primary, secondary } = this.computeActions();
    if (this.input.actionTriggered && primary) {
      if (primary.type === 'land_from_space' && primary.planetIndex !== undefined) {
        this.startLandingOnPlanet(primary.planetIndex);
        return;
      }
      if (primary.type === 'dock_station') {
        this.refillVitals();
        audio.playDiscovery();
        this.callbacks.onOpenStation();
        return;
      }
      if (primary.type === 'loot_anomaly' && primary.anomalyId) {
        const anom = this.anomalies.find((a) => a.id === primary.anomalyId);
        if (anom && !anom.looted) {
          anom.looted = true;
          this.callbacks.onAddUnits(anom.rewardUnits);
          this.callbacks.onCollectResource('ether', anom.rewardEther, 'ship');
          audio.playChestOpen();
          this.callbacks.onToast(
            `${anom.name} saqueado! +${anom.rewardEther} Éter · +${anom.rewardUnits} U`
          );
        }
        return;
      }
    }

    if (this.input.secondaryTriggered && secondary?.type === 'toggle_pulse') {
      if (this.pulseAutoPilot) {
        this.pulseAutoPilot = false;
      } else if (secondary.planetIndex !== undefined) {
        this.navTargetPlanetIndex = secondary.planetIndex;
        this.pulseAutoPilot = true;
        audio.playPulseEngage();
        this.callbacks.onToast(`Pulso acionado até ${this.system.planets[secondary.planetIndex].name}!`);
      }
    }
  }

  private updateWeather(dt: number) {
    const evt = this.planet.weatherEvent;

    // Dynamic biome-specific weather event cycle on active planet surface!
    if (this.mode === 'SURFACE' || this.mode === 'SURFACE_SHIP') {
      this.weatherTimer -= dt;
      if (this.weatherPhase === 'calm') {
        this.weatherIntensity = Math.max(0, this.weatherIntensity - dt * 0.5);
        this.weatherAlert = null;
        if (this.weatherTimer <= 0) {
          this.weatherPhase = 'incoming';
          this.weatherTimer = 6.0;
          this.weatherAlert = `ALERTA CLIMÁTICO: ${evt.name} se aproximando!`;
          audio.playWeatherAlert();
          this.callbacks.onToast(this.weatherAlert);
        }
      } else if (this.weatherPhase === 'incoming') {
        this.weatherIntensity = Math.min(0.65, this.weatherIntensity + dt * 0.12);
        if (this.weatherTimer <= 0) {
          this.weatherPhase = 'active';
          const stormFactor = STAR_COLOR_META[this.system.starColor].stormCalmFactor;
          this.weatherTimer = (24 + Math.random() * 12) / Math.max(0.68, stormFactor);
          this.weatherAlert = `${evt.name} ATIVA!`;
          // Catalog planet's signature weather event on first encounter!
          const wId = `weather:${this.planet.id}`;
          if (!this.discoveredIds.has(wId)) {
            this.discoveredIds.add(wId);
            audio.playDiscovery();
            this.callbacks.onDiscovery({
              id: wId,
              category: 'weather',
              name: evt.name,
              subtitle: `Fenômeno climático de ${this.planet.name}`,
              planetName: this.planet.name,
              reward: 115,
              discoveredAt: Date.now(),
            });
          }
        }
      } else if (this.weatherPhase === 'active') {
        this.weatherIntensity = Math.min(1, this.weatherIntensity + dt * 0.35);

        // Biome-specific real environmental hazard strikes!
        if (evt.kind === 'spore_storm' || evt.kind === 'typhoon' || evt.kind === 'prism_storm') {
          this.lightningStrikeTimer -= dt;
          if (this.lightningStrikeTimer <= 0) {
            this.lightningStrikeTimer = 2.1 + Math.random() * 1.9;
            const ang = Math.random() * Math.PI * 2;
            const distPx = 16 + Math.random() * 92;
            this.lightningStrikes.push({
              targetX: this.playerX * TILE_SIZE + Math.cos(ang) * distPx,
              targetY: this.playerY * TILE_SIZE + Math.sin(ang) * distPx,
              timer: 1.05,
              maxTimer: 1.05,
              radius: 17,
              color: evt.kind === 'prism_storm' ? '#C084FC' : '#38BDF8',
            });
          }
        }

        // Volcanic Meteor Shower: real falling pixel lava meteors with ground warning rings!
        if (evt.kind === 'meteor_shower') {
          this.meteorSpawnTimer -= dt;
          if (this.meteorSpawnTimer <= 0) {
            this.meteorSpawnTimer = 1.25 + Math.random() * 1.05;
            const ang = Math.random() * Math.PI * 2;
            const distPx = 24 + Math.random() * 110;
            this.meteors.push({
              targetX: this.playerX * TILE_SIZE + Math.cos(ang) * distPx,
              targetY: this.playerY * TILE_SIZE + Math.sin(ang) * distPx,
              z: 190,
              maxZ: 190,
              speed: 145,
              radius: 18,
            });
          }
        }

        if (this.weatherTimer <= 0) {
          this.weatherPhase = 'clearing';
          this.weatherTimer = 5.5;
          this.weatherAlert = `${evt.name} dissipando...`;
        }
      } else if (this.weatherPhase === 'clearing') {
        this.weatherIntensity = Math.max(0, this.weatherIntensity - dt * 0.22);
        if (this.weatherTimer <= 0) {
          this.weatherPhase = 'calm';
          const calmFactor = STAR_COLOR_META[this.system.starColor].stormCalmFactor;
          this.weatherTimer = (42 + Math.random() * 24) * calmFactor;
          this.weatherAlert = null;
        }
      }
    }

    // Update targeted storm lightning strikes (affect BOTH explorer and mobs!)
    for (let i = this.lightningStrikes.length - 1; i >= 0; i--) {
      const st = this.lightningStrikes[i];
      st.timer -= dt;
      if (st.timer <= 0) {
        this.lightningStrikes.splice(i, 1);
        this.lightningFlash = 0.85;
        this.cameraShake = 0.45;
        audio.playThunderOrImpact();
        this.arcBolts.push({
          x1: st.targetX + (Math.random() - 0.5) * 18,
          y1: st.targetY - 140,
          x2: st.targetX,
          y2: st.targetY,
          life: 0.26,
          maxLife: 0.26,
          color: st.color,
        });
        for (let k = 0; k < 12; k++) {
          this.particles.push({
            x: st.targetX,
            y: st.targetY,
            vx: (Math.random() - 0.5) * 105,
            vy: (Math.random() - 0.5) * 90,
            life: 0.4,
            maxLife: 0.4,
            color: k % 2 === 0 ? '#FFFFFF' : st.color,
            size: 2,
          });
        }
        if (this.mode === 'SURFACE') {
          const distShip = Math.hypot(
            this.playerX - this.shipSurfaceX,
            this.playerY - this.shipSurfaceY
          );
          const dp = Math.hypot(
            this.playerX * TILE_SIZE - st.targetX,
            this.playerY * TILE_SIZE - st.targetY
          );
          if (dp < st.radius + 5 && distShip >= 4.8) {
            this.damagePlayer(16);
            this.callbacks.onToast('Atingido por descarga elétrica da tempestade!');
          }
          // Lightning also zaps surface mobs!
          const mobs = this.collectNearbySurfaceMobs();
          for (const mob of mobs) {
            if (Math.hypot(mob.x * TILE_SIZE - st.targetX, mob.y * TILE_SIZE - st.targetY) < st.radius + 8) {
              mob.hp -= 35;
              mob.hitFlash = 0.2;
              if (mob.hp <= 0) this.killMob(mob, false);
            }
          }
        }
      }
    }

    // Update falling volcanic meteors (damage & knockback BOTH explorer and mobs!)
    for (let i = this.meteors.length - 1; i >= 0; i--) {
      const m = this.meteors[i];
      m.z -= m.speed * dt;
      if (m.z <= 0) {
        this.meteors.splice(i, 1);
        this.cameraShake = 0.6;
        audio.playThunderOrImpact();
        for (let k = 0; k < 14; k++) {
          this.particles.push({
            x: m.targetX,
            y: m.targetY,
            vx: (Math.random() - 0.5) * 95,
            vy: (Math.random() - 0.5) * 85,
            life: 0.5,
            maxLife: 0.5,
            color: k % 3 === 0 ? '#FEF08A' : k % 2 === 0 ? '#F97316' : '#EF4444',
            size: 2,
          });
        }
        if (this.mode === 'SURFACE') {
          const distShip = Math.hypot(
            this.playerX - this.shipSurfaceX,
            this.playerY - this.shipSurfaceY
          );
          const d = Math.hypot(
            this.playerX * TILE_SIZE - m.targetX,
            this.playerY * TILE_SIZE - m.targetY
          );
          if (d < m.radius + 7 && distShip >= 4.8) {
            this.damagePlayer(22);
            const pushAng = Math.atan2(
              this.playerY * TILE_SIZE - m.targetY,
              this.playerX * TILE_SIZE - m.targetX
            );
            const nx = this.playerX + Math.cos(pushAng) * 1.1;
            const ny = this.playerY + Math.sin(pushAng) * 1.1;
            if (this.canPlayerStepTo(nx, ny, false)) {
              this.playerX = nx;
              this.playerY = ny;
            }
          } else if (d < 85 && Math.random() < 0.45) {
            const res = Math.random() > 0.5 ? 'iron' : 'silicon';
            this.callbacks.onCollectResource(res, 3);
            this.floatingTexts.push({
              x: m.targetX,
              y: m.targetY - 8,
              text: `+3 ${RESOURCE_META[res].short} Meteórico`,
              color: '#FDE047',
              life: 1.3,
              maxLife: 1.3,
            });
          }
          // Meteors also blast surface mobs!
          const mobs = this.collectNearbySurfaceMobs();
          for (const mob of mobs) {
            if (Math.hypot(mob.x * TILE_SIZE - m.targetX, mob.y * TILE_SIZE - m.targetY) < m.radius + 10) {
              mob.hp -= 45;
              mob.hitFlash = 0.2;
              if (mob.hp <= 0) this.killMob(mob, false);
            }
          }
        }
      }
    }

    // Animate screen-space weather droplets scaled by live storm intensity!
    const speedMult = 1 + this.weatherIntensity * 2.6;
    for (const d of this.weatherDrops) {
      if (evt.kind === 'gravity_storm' && this.weatherIntensity > 0.2) {
        // Upward-floating antigravity motes!
        d.x += Math.sin(this.time * 2.5 + d.phase) * 14 * dt;
        d.y -= (24 + this.weatherIntensity * 65) * dt;
        if (d.y < -4) {
          d.y = this.logicalH + 4;
          d.x = Math.random() * this.logicalW;
        }
      } else if (this.planet.weather === 'embers') {
        d.x += Math.sin(this.time * 2.5 + d.phase) * 12 * dt - this.weatherIntensity * 32 * dt;
        d.y -= (22 + this.weatherIntensity * 48) * dt;
        if (d.y < -4 || d.x < -4) {
          d.y = this.logicalH + 4;
          d.x = Math.random() * (this.logicalW + 40);
        }
      } else if (evt.kind === 'sandstorm' || this.planet.weather === 'dust') {
        d.x -= (48 + this.weatherIntensity * 195) * dt;
        d.y += (8 + this.weatherIntensity * 18) * dt;
        if (d.x < -8) {
          d.x = this.logicalW + 8;
          d.y = Math.random() * this.logicalH;
        }
      } else if (evt.kind === 'typhoon' || evt.kind === 'acid_storm' || evt.kind === 'blizzard') {
        d.x += (d.vx * speedMult - this.weatherIntensity * 55) * dt;
        d.y += d.vy * speedMult * dt;
        if (d.y > this.logicalH + 6 || d.x < -6) {
          d.x = Math.random() * (this.logicalW + 90);
          d.y = -6;
        }
      } else {
        // Spores & Prism shards
        d.x += Math.sin(this.time * 1.8 + d.phase) * (14 + this.weatherIntensity * 26) * dt;
        d.y += (12 + this.weatherIntensity * 45) * dt;
        if (d.y > this.logicalH + 4) {
          d.y = -4;
          d.x = Math.random() * this.logicalW;
        }
      }
    }
  }

  private updateParticles(dt: number) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0) this.particles.splice(i, 1);
    }

    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.y -= 18 * dt;
      ft.life -= dt;
      if (ft.life <= 0) this.floatingTexts.splice(i, 1);
    }
  }

  private computeActions(): {
    primary: HudActionButton | null;
    secondary: HudActionButton | null;
  } {
    if (this.mode === 'ANIM_TAKEOFF' || this.mode === 'ANIM_LANDING' || this.mode === 'ANIM_WARP') {
      return { primary: null, secondary: null };
    }

    if (this.mode === 'SURFACE') {
      if (this.surfaceBuildMode) {
        const { tx, ty } = this.getSurfaceFrontTile();
        const check = this.checkSurfaceMachinePlacement(tx, ty);
        const mDef = getStationDef(this.selectedSurfaceMachine);
        return {
          primary: {
            type: 'use_surface_machine',
            label: check.ok ? `Construir ${mDef.shortName}` : 'Local Bloqueado',
            targetName: mDef.name,
            disabledReason: check.reason || undefined,
            machineType: this.selectedSurfaceMachine,
          },
          secondary: null,
        };
      }

      // Check outdoor crafting & upgrade stations placed on this planet
      for (const sm of this.surfaceMachines) {
        if (sm.planetId !== this.planet.id) continue;
        if (Math.hypot(sm.tx + 0.5 - this.playerX, sm.ty + 0.5 - this.playerY) < 1.9) {
          const mDef = getStationDef(sm.type);
          return {
            primary: {
              type: 'use_surface_machine',
              label: `Usar ${mDef.name}`,
              targetName: mDef.unlocksLabel,
              machineType: sm.type,
            },
            secondary: null,
          };
        }
      }

      const props = this.collectNearbySurfaceProps();
      for (const prop of props) {
        if (prop.kind === 'caveEntrance' || prop.kind === 'dungeonEntrance') {
          if (Math.hypot(prop.x - this.playerX, prop.y - this.playerY) < 1.9) {
            return {
              primary: {
                type: prop.kind === 'caveEntrance' ? 'enter_cave' : 'enter_dungeon',
                label: prop.kind === 'caveEntrance' ? 'Entrar na Caverna' : 'Entrar na Dungeon',
                targetName: prop.label,
                entranceId: prop.id,
                entranceSeed: prop.entranceSeed || 12345,
              },
              secondary: null,
            };
          }
        }
      }

      const distShip = Math.hypot(
        this.playerX - this.shipSurfaceX,
        this.playerY - this.shipSurfaceY
      );
      const boardRadius = 3.9 + (this.upgrades.shipHullLevel - 1) * 0.55;
      if (distShip < boardRadius) {
        return {
          primary: {
            type: 'board_ship',
            label: 'Entrar na Nave',
            targetName: SHIP_CLASSES[this.upgrades.shipHullLevel - 1]?.name || 'Nave',
          },
          secondary: null,
        };
      }
      return { primary: null, secondary: null };
    }

    if (this.mode === 'SHIP_INTERIOR') {
      if (this.decorMode) {
        const { tx, ty } = this.getInteriorFrontTile();
        const existing = this.shipDecorations.find((d) => d.tx === tx && d.ty === ty);
        const canPlace = canPlaceDecorAt(this.interiorLayout, tx, ty, this.shipDecorations);
        if (this.decorRemoveMode && existing) {
          return {
            primary: {
              type: 'use_decor_item',
              label: `Remover ${getDecorMeta(existing.type).name}`,
              targetName: 'Decoração',
              decorId: existing.id,
            },
            secondary: null,
          };
        }
        if (!this.decorRemoveMode && this.selectedDecorType && canPlace) {
          return {
            primary: {
              type: 'use_decor_item',
              label: `Colocar ${getDecorMeta(this.selectedDecorType).name}`,
              targetName: 'Decoração',
            },
            secondary: null,
          };
        }
        return { primary: null, secondary: null };
      }

      const l = this.interiorLayout;
      if (Math.hypot(this.interiorPlayerX - (l.cockpitX + 0.5), this.interiorPlayerY - (l.cockpitY + 0.5)) < 1.6) {
        return {
          primary: {
            type: 'sit_cockpit',
            label: 'Assumir Cockpit (Pilotar)',
            targetName: SHIP_CLASSES[this.upgrades.shipHullLevel - 1]?.name || 'Nave',
          },
          secondary: null,
        };
      }
      if (Math.hypot(this.interiorPlayerX - (l.airlockX + 0.5), this.interiorPlayerY - (l.airlockY + 0.5)) < 1.6) {
        return {
          primary: {
            type: 'exit_ship_interior',
            label: 'Sair para o Planeta',
            targetName: this.planet.name,
          },
          secondary: null,
        };
      }
      if (Math.hypot(this.interiorPlayerX - (l.consoleX + 0.5), this.interiorPlayerY - (l.consoleY + 0.5)) < 1.7) {
        return {
          primary: {
            type: 'open_ship_hangar',
            label: 'Console de Combustível e Status',
            targetName: 'Hangar',
          },
          secondary: null,
        };
      }

      for (const d of this.shipDecorations) {
        const meta = getDecorMeta(d.type);
        if (!meta.interactiveAction) continue;
        if (Math.hypot(this.interiorPlayerX - (d.tx + 0.5), this.interiorPlayerY - (d.ty + 0.5)) < 1.65) {
          const actionLabel = isStationType(meta.interactiveAction)
            ? `Usar ${getStationDef(meta.interactiveAction).name}`
            : meta.interactiveAction === 'cargo'
              ? 'Abrir Baú de Carga'
              : meta.interactiveAction === 'fuel'
                ? 'Bancada de Combustível'
                : meta.interactiveAction === 'heal'
                  ? 'Descansar na Cama (+100% Escudo)'
                  : meta.interactiveAction === 'galaxy'
                    ? 'Abrir Mapa Holográfico'
                    : 'Admirar Troféu';
          return {
            primary: {
              type: 'use_decor_item',
              label: actionLabel,
              targetName: meta.name,
              decorId: d.id,
            },
            secondary: null,
          };
        }
      }
      return { primary: null, secondary: null };
    }

    if (this.mode === 'SURFACE_SHIP') {
      if (this.shipIgnitionTimer > 0) {
        return { primary: null, secondary: null };
      }
      if (!this.shipEngineRunning) {
        return {
          primary:
            this.shipFuel < 6
              ? {
                  type: 'refuel_ship',
                  label: 'Abastecer Nave (+45%)',
                  targetName: 'Combustível de Nave',
                }
              : {
                  type: 'start_engine',
                  label: 'Dar Partida no Motor',
                  targetName: `Combustível ${Math.round(this.shipFuel)}%`,
                },
          secondary: {
            type: 'enter_ship_interior',
            label: 'Entrar na Cabine',
            targetName: 'Interior da Nave',
          },
        };
      }

      const landing = this.validateLandingSpot(this.shipSurfaceX, this.shipSurfaceY);
      return {
        primary: {
          type: 'land_on_planet',
          label: landing.canLand ? 'Pousar e Desligar' : `Pouso Bloqueado`,
          targetName: landing.reason || this.planet.name,
          disabledReason: landing.reason || undefined,
        },
        secondary: {
          type: 'launch_orbit',
          label: 'Decolar para Órbita (-15%)',
          targetName: `Sistema ${this.system.name}`,
        },
      };
    }

    if ((this.mode === 'CAVE' || this.mode === 'DUNGEON') && this.activeUnderground) {
      const distExit = Math.hypot(
        this.playerX - this.activeUnderground.spawnX,
        this.playerY - (this.activeUnderground.spawnY - 1.0)
      );
      if (distExit < 1.8) {
        return {
          primary: {
            type: 'exit_underground',
            label: 'Voltar à Superfície',
            targetName: this.planet.name,
          },
          secondary: null,
        };
      }
      return { primary: null, secondary: null };
    }

    if (this.mode === 'SPACE') {
      let primary: HudActionButton | null = null;

      // Space Station docking
      const stX = Math.cos(this.stationAngle) * this.stationOrbitRadius;
      const stY = Math.sin(this.stationAngle) * this.stationOrbitRadius;
      if (Math.hypot(this.spaceX - stX, this.spaceY - stY) < 75) {
        primary = {
          type: 'dock_station',
          label: 'Atracar na Estação',
          targetName: 'Estação Orbital',
        };
      }

      // Space Anomaly salvaging
      if (!primary) {
        for (const anom of this.anomalies) {
          if (!anom.looted && Math.hypot(this.spaceX - anom.x, this.spaceY - anom.y) < 70) {
            primary = {
              type: 'loot_anomaly',
              label: `Saquear ${anom.kind === 'freighter' ? 'Cargueiro' : 'Farol'}`,
              targetName: anom.name,
              anomalyId: anom.id,
            };
            break;
          }
        }
      }

      // Planet orbital descent
      if (!primary) {
        for (const p of this.system.planets) {
          const px = Math.cos(p.orbitAngle) * p.orbitRadius;
          const py = Math.sin(p.orbitAngle) * p.orbitRadius;
          if (Math.hypot(this.spaceX - px, this.spaceY - py) < p.visualRadius + 78) {
            primary = {
              type: 'land_from_space',
              label: `Pousar em ${p.name}`,
              targetName: `${p.name} (${p.biomeLabel})`,
              planetIndex: p.index,
            };
            break;
          }
        }
      }

      // Secondary: Pulse Drive to next / targeted distant planet!
      let pulseIdx = this.navTargetPlanetIndex;
      if (pulseIdx === null || !this.system.planets[pulseIdx]) {
        // Pick nearest planet that is NOT the one we're already right beside
        let bestIdx = 0;
        let bestD = Infinity;
        for (const p of this.system.planets) {
          const px = Math.cos(p.orbitAngle) * p.orbitRadius;
          const py = Math.sin(p.orbitAngle) * p.orbitRadius;
          const d = Math.hypot(this.spaceX - px, this.spaceY - py);
          if (d > p.visualRadius + 160 && d < bestD) {
            bestD = d;
            bestIdx = p.index;
          }
        }
        pulseIdx = bestIdx;
      }

      const targetP = this.system.planets[pulseIdx];
      const targetDist = targetP
        ? Math.hypot(
            this.spaceX - Math.cos(targetP.orbitAngle) * targetP.orbitRadius,
            this.spaceY - Math.sin(targetP.orbitAngle) * targetP.orbitRadius
          )
        : 0;

      const secondary: HudActionButton | null =
        targetP && targetDist > targetP.visualRadius + 140
          ? {
              type: 'toggle_pulse',
              label: this.pulseAutoPilot
                ? 'Desligar Pulso'
                : `Pulso: ${targetP.name}`,
              targetName: targetP.name,
              planetIndex: targetP.index,
            }
          : null;

      return { primary, secondary };
    }

    return { primary: null, secondary: null };
  }

  private emitHud() {
    const { primary, secondary } = this.computeActions();
    const elev =
      this.mode === 'SURFACE' || this.mode === 'SURFACE_SHIP'
        ? getElevationAt(this.planet, Math.floor(this.playerX), Math.floor(this.playerY)).level
        : 1;

    const currentTempC = Math.round(
      this.planet.temperatureC + this.planet.weatherEvent.tempDeltaC * this.weatherIntensity
    );

    let zoneSubtitle = `${this.planet.biomeLabel} · ${currentTempC}°C · Alt ${elev}`;
    if (this.mode === 'SHIP_INTERIOR') {
      const cls = SHIP_CLASSES[this.upgrades.shipHullLevel - 1] || SHIP_CLASSES[0];
      zoneSubtitle = `Interior · ${cls.name} (${cls.sizeLabel})`;
    } else if (this.mode === 'SURFACE_SHIP') {
      const cls = SHIP_CLASSES[this.upgrades.shipHullLevel - 1] || SHIP_CLASSES[0];
      zoneSubtitle = this.shipEngineRunning
        ? `${cls.name} · ${this.currentSpeedDisplay} u/s`
        : this.shipIgnitionTimer > 0
          ? `${cls.name} · Ligando Motor...`
          : `${cls.name} · Motor Desligado`;
    } else if (this.mode === 'CAVE') {
      zoneSubtitle = `Caverna ${this.activeUnderground?.archetypeLabel || ''} · ${this.planet.name}`;
    } else if (this.mode === 'DUNGEON') {
      const boss = this.activeUnderground?.mobs.find((m) => m.blueprint.habitat === 'boss');
      zoneSubtitle = boss
        ? `Dungeon ${this.activeUnderground?.archetypeLabel || ''} · ${boss.blueprint.speciesName}`
        : `Dungeon ${this.activeUnderground?.archetypeLabel || ''} · Conquistada`;
    } else if (this.mode === 'SPACE') {
      zoneSubtitle = `Galáxia ${this.galaxy.name} · ${this.currentSpeedDisplay} u/s`;
    } else if (this.mode === 'ANIM_TAKEOFF' || this.mode === 'ANIM_LANDING' || this.mode === 'ANIM_WARP') {
      zoneSubtitle = this.animBanner || 'Em trânsito...';
    }

    let navTargetName: string | null = null;
    let navTargetDist: number | null = null;
    if (this.mode === 'SPACE' && this.navTargetPlanetIndex !== null) {
      const tp = this.system.planets[this.navTargetPlanetIndex];
      if (tp) {
        navTargetName = tp.name;
        navTargetDist = Math.round(
          Math.hypot(
            this.spaceX - Math.cos(tp.orbitAngle) * tp.orbitRadius,
            this.spaceY - Math.sin(tp.orbitAngle) * tp.orbitRadius
          )
        );
      }
    }

    const isSheltered =
      this.mode === 'SHIP_INTERIOR' ||
      this.mode === 'CAVE' ||
      this.mode === 'DUNGEON' ||
      (this.mode === 'SURFACE' &&
        Math.hypot(this.playerX - this.shipSurfaceX, this.playerY - this.shipSurfaceY) < 4.8);

    const activeWeatherEffects: string[] = [];
    if ((this.mode === 'SURFACE' || this.mode === 'SURFACE_SHIP') && this.weatherIntensity > 0.32) {
      if (isSheltered && this.mode === 'SURFACE') {
        activeWeatherEffects.push('Abrigado perto da Nave');
      } else {
        const k = this.planet.weatherEvent.kind;
        if (k === 'sandstorm') activeWeatherEffects.push('Vento Forte', 'Visibilidade Baixa', 'Movimento -18%');
        else if (k === 'blizzard') activeWeatherEffects.push('Frio Extremo', 'Movimento -32%', 'Jato -55%', 'Dreno Escudo');
        else if (k === 'acid_storm') activeWeatherEffects.push('Chuva Corrosiva', 'Escudo -6/s', 'Armas -20%');
        else if (k === 'meteor_shower') activeWeatherEffects.push('Chuva de Meteoros', 'Impacto c/ Empurrão', 'Armas Aquecidas');
        else if (k === 'typhoon') activeWeatherEffects.push('Rajadas Extremas', 'Raios no Terreno', 'Turbulência');
        else if (k === 'spore_storm') activeWeatherEffects.push('Neblina Densa', 'Raios', 'Carbono +50%');
        else if (k === 'prism_storm') activeWeatherEffects.push('Hostis +28% Vel.', 'Raios Prismáticos', 'Éter +50%');
        else if (k === 'gravity_storm') activeWeatherEffects.push('Baixa Gravidade', 'Velocidade +45%', 'Jato Econômico');
      }
    }

    const landingStatus =
      this.mode === 'SURFACE_SHIP' && this.shipEngineRunning
        ? this.validateLandingSpot(this.shipSurfaceX, this.shipSurfaceY)
        : null;

    const shipDistanceTiles =
      this.mode === 'SURFACE'
        ? Math.round(Math.hypot(this.playerX - this.shipSurfaceX, this.playerY - this.shipSurfaceY))
        : this.mode === 'SHIP_INTERIOR' || this.mode === 'SURFACE_SHIP' || this.mode === 'SPACE'
          ? 0
          : null;
    const nearShip = this.isPlayerNearShip();

    this.callbacks.onHudUpdate({
      mode: this.mode,
      galaxyName: this.galaxy.name,
      galaxyIndex: this.galaxy.index,
      sectorLabel: `Setor [${this.system.sectorX}, ${this.system.sectorY}]`,
      systemName: this.system.name,
      starColor: this.system.starColor,
      starHex: this.system.starHex,
      securityLevel: this.system.securityLevel,
      economyType: this.system.economyType,
      planetName:
        this.mode === 'CAVE' || this.mode === 'DUNGEON'
          ? this.activeUnderground?.name || this.planet.name
          : this.planet.name,
      zoneSubtitle,
      biomeLabel: this.planet.biomeLabel,
      hazardLevel: this.planet.hazardLevel,
      temperatureC: this.planet.temperatureC,
      currentTempC,
      weatherPhase: this.weatherPhase,
      weatherEventName: this.planet.weatherEvent.name,
      weatherIntensity: this.weatherIntensity,
      weatherAlert: this.weatherAlert,
      activeWeatherEffects,
      isSheltered,
      landingStatus,
      equippedWeapon: this.weapons.equipped,
      atmospherePhaseLabel: this.atmospherePhaseLabel,
      altitudeKm: this.altitudeKm,
      shipFuel: Math.round(this.shipFuel),
      shipEngineRunning: this.shipEngineRunning,
      shipIgnitionProgress:
        this.shipIgnitionTimer > 0
          ? Math.min(1, this.shipIgnitionTimer / this.shipIgnitionDuration)
          : 0,
      landmarkCelebration: this.landmarkCelebration,
      playerTileX: Math.round(this.playerX),
      playerTileY: Math.round(this.playerY),
      elevationLevel: elev,
      shield: Math.round(this.shield),
      maxShield: this.maxShield,
      jetpack: Math.round(this.jetpack),
      maxJetpack: this.maxJetpack,
      shipSpeedLabel: `${this.currentSpeedDisplay} u/s`,
      pulseActive: this.pulseAutoPilot,
      navTargetName,
      navTargetDist,
      transitionBanner: this.animBanner,
      contextAction: primary,
      secondaryAction: secondary,
      scanCooldown: this.scanCooldown,
      directionalScan: this.directionalSnapshot,
      cameraZoom: this.userZoom,
      fps: this.currentFps,
      nearShip,
      shipDistanceTiles,
    });
  }

  // =========================================================
  // RENDERING PIPELINE
  // =========================================================
  private render() {
    const ctx = this.ctx;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    const effectiveScale = this.basePixelScale * this.currentZoom;
    ctx.scale(effectiveScale, effectiveScale);

    if (this.mode === 'ANIM_TAKEOFF') {
      this.renderTakeoffAnim(ctx);
    } else if (this.mode === 'ANIM_LANDING') {
      this.renderLandingAnim(ctx);
    } else if (this.mode === 'ANIM_WARP') {
      this.renderWarpAnim(ctx);
    } else if (this.mode === 'SHIP_INTERIOR') {
      this.renderShipInterior(ctx);
    } else if (this.mode === 'SURFACE' || this.mode === 'SURFACE_SHIP' || this.mode === 'TITLE') {
      this.renderSurface(ctx);
    } else if (this.mode === 'CAVE' || this.mode === 'DUNGEON') {
      this.renderUnderground(ctx);
    } else {
      this.renderSpace(ctx);
    }

    if (this.transitionFlash > 0) {
      ctx.fillStyle = `rgba(224, 242, 254, ${this.transitionFlash})`;
      ctx.fillRect(0, 0, this.logicalW, this.logicalH);
    }

    ctx.restore();
  }

  private renderTakeoffAnim(ctx: CanvasRenderingContext2D) {
    const t = Math.min(1, this.animTimer / this.animDuration);
    const ease = t * t;

    // Render shrinking surface underneath for the first 75% of ascent
    if (t < 0.8) {
      this.renderSurface(ctx);
    } else {
      ctx.fillStyle = '#070A14';
      ctx.fillRect(0, 0, this.logicalW, this.logicalH);
    }

    // Atmosphere-to-space darkening curtain + rushing pixel cloud bands
    const spaceFade = Math.max(0, Math.min(1, (t - 0.15) * 1.25));
    ctx.fillStyle = this.planet.palette.atmosphereColor;
    ctx.globalAlpha = Math.sin(t * Math.PI) * 0.35;
    ctx.fillRect(0, 0, this.logicalW, this.logicalH);

    ctx.fillStyle = '#070A14';
    ctx.globalAlpha = spaceFade * 0.92;
    ctx.fillRect(0, 0, this.logicalW, this.logicalH);
    ctx.globalAlpha = 1;

    // Rushing stars emerging in upper atmosphere
    if (t > 0.35) {
      ctx.fillStyle = '#F8FAFC';
      ctx.globalAlpha = (t - 0.35) / 0.65;
      for (let i = 0; i < 45; i++) {
        const sx = (i * 73) % this.logicalW;
        const sy = ((i * 41 + this.animTimer * 260) % this.logicalH);
        ctx.fillRect(sx, Math.round(sy), 1, 5);
      }
      ctx.globalAlpha = 1;
    }

    // Passing pixel clouds
    if (t < 0.72) {
      ctx.fillStyle = '#F8FAFC';
      ctx.globalAlpha = Math.sin((t / 0.72) * Math.PI) * 0.5;
      for (let i = 0; i < 8; i++) {
        const cx = ((i * 97) % (this.logicalW + 40)) - 20;
        const cy = ((i * 53 + this.animTimer * 180) % (this.logicalH + 40)) - 20;
        ctx.fillRect(Math.round(cx), Math.round(cy), 38, 10);
        ctx.fillRect(Math.round(cx) + 6, Math.round(cy) - 4, 24, 16);
      }
      ctx.globalAlpha = 1;
    }

    // Ascending Spaceship shaking with intense thrust!
    const halfW = Math.floor(this.logicalW / 2);
    const halfH = Math.floor(this.logicalH / 2);
    const shakeX = (Math.random() - 0.5) * 2.5;
    const shipY = halfH + 10 - ease * (halfH * 0.55);

    drawSpaceshipPixel(
      ctx,
      halfW + shakeX,
      shipY,
      -Math.PI / 2,
      true,
      t < 0.3 ? Math.round(14 + t * 50) : 0,
      this.upgrades.shipHullLevel,
      this.upgrades.shipEngineLevel,
      this.upgrades.shipPaint,
      1.15 - ease * 0.25
    );
  }

  private renderLandingAnim(ctx: CanvasRenderingContext2D) {
    const t = Math.min(1, this.animTimer / this.animDuration);
    const halfW = Math.floor(this.logicalW / 2);
    const halfH = Math.floor(this.logicalH / 2);
    const p = this.planet.palette;

    if (t < 0.34) {
      // =====================================================
      // PHASE 1: EXOSPHERE & CURVED PLANET ATMOSPHERE APPROACH
      // =====================================================
      const p1 = t / 0.34;
      const ease1 = p1 * p1;
      ctx.fillStyle = '#050812';
      ctx.fillRect(0, 0, this.logicalW, this.logicalH);

      // Rushing stars receding upward as ship dives toward planet
      ctx.fillStyle = '#F8FAFC';
      for (let i = 0; i < 65; i++) {
        const sx = (i * 79) % this.logicalW;
        const sy = this.logicalH - (((i * 47 + this.animTimer * 75) % this.logicalH));
        ctx.globalAlpha = 0.4 + (i % 3) * 0.25;
        ctx.fillRect(sx, Math.round(sy), 1, 1 + Math.floor(p1 * 3));
      }
      ctx.globalAlpha = 1;

      // Giant rising curved planet limb + glowing atmospheric halo!
      const limbR = Math.max(this.logicalW, this.logicalH) * 0.95;
      const limbY = this.logicalH + limbR - (24 + ease1 * (this.logicalH * 0.72));

      // Outer Rayleigh atmosphere glow bands
      for (let g = 4; g >= 1; g--) {
        ctx.fillStyle = p.atmosphereColor;
        ctx.globalAlpha = (0.12 + p1 * 0.14) / g;
        ctx.beginPath();
        ctx.arc(halfW, limbY, limbR + g * 8, Math.PI, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // Planet surface dome
      ctx.fillStyle = p.spaceColorB;
      ctx.beginPath();
      ctx.arc(halfW, limbY, limbR, Math.PI, Math.PI * 2);
      ctx.fill();

      // Atmospheric bright crescent rim
      ctx.strokeStyle = p.atmosphereColor;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(halfW, limbY, limbR + 1, Math.PI, Math.PI * 2);
      ctx.stroke();

      // Ship diving nose-down into upper atmosphere
      const shipY = 22 + ease1 * (halfH - 18);
      drawSpaceshipPixel(
        ctx,
        halfW,
        shipY,
        Math.PI / 2,
        true,
        0,
        this.upgrades.shipHullLevel,
        this.upgrades.shipEngineLevel,
        this.upgrades.shipPaint,
        0.78 + p1 * 0.25,
        Math.max(0, (p1 - 0.65) / 0.35) * 0.55
      );
      return;
    }

    if (t < 0.72) {
      // =====================================================
      // PHASE 2: THERMOSPHERE PLASMA REENTRY & CLOUD DECK BREAK
      // =====================================================
      const p2 = (t - 0.34) / 0.38;
      // Blend sky from dark upper atmosphere into vibrant planet sky & reveal terrain late
      if (p2 > 0.6) {
        this.renderSurface(ctx);
      }

      const skyGrad = ctx.createLinearGradient(0, 0, 0, this.logicalH);
      skyGrad.addColorStop(0, '#090F22');
      skyGrad.addColorStop(0.45, p.atmosphereColor);
      skyGrad.addColorStop(1, p.spaceColorA);
      ctx.fillStyle = skyGrad;
      ctx.globalAlpha = p2 > 0.6 ? Math.max(0, 1 - (p2 - 0.6) / 0.4) * 0.92 : 0.94;
      ctx.fillRect(0, 0, this.logicalW, this.logicalH);
      ctx.globalAlpha = 1;

      // Blazing atmospheric plasma friction streaks rushing upward!
      const reentryPower = Math.sin(p2 * Math.PI);
      const streakCount = 46;
      for (let i = 0; i < streakCount; i++) {
        const sx = (i * 53 + Math.floor(Math.sin(i) * 19)) % this.logicalW;
        const speed = 260 + (i % 5) * 65;
        const sy = this.logicalH - (((i * 37 + this.animTimer * speed) % (this.logicalH + 40)) - 20);
        const len = 8 + Math.floor(reentryPower * 18);
        ctx.fillStyle = i % 3 === 0 ? '#FEF08A' : i % 2 === 0 ? '#FB923C' : p.atmosphereColor;
        ctx.globalAlpha = 0.35 + reentryPower * 0.55;
        ctx.fillRect(sx, Math.round(sy), i % 4 === 0 ? 2 : 1, len);
      }
      ctx.globalAlpha = 1;

      // Dense multi-layered pixel clouds rushing upward past the ship!
      const cloudAlpha = Math.sin(p2 * Math.PI) * 0.72;
      const cloudColor =
        this.planet.biome === 'toxic'
          ? '#D9F99D'
          : this.planet.biome === 'volcanic'
            ? '#78716C'
            : this.planet.biome === 'desert'
              ? '#FDE68A'
              : '#F8FAFC';
      ctx.fillStyle = cloudColor;
      ctx.globalAlpha = cloudAlpha;
      for (let i = 0; i < 12; i++) {
        const cx = ((i * 67) % (this.logicalW + 50)) - 25;
        const cy =
          this.logicalH - (((i * 59 + this.animTimer * (210 + (i % 3) * 55)) % (this.logicalH + 50)) - 25);
        ctx.fillRect(Math.round(cx), Math.round(cy), 46, 12);
        ctx.fillRect(Math.round(cx) + 8, Math.round(cy) - 5, 28, 22);
      }
      ctx.globalAlpha = 1;

      // Ship rattling intensely with thermal plasma bow-shock!
      const shakeX = (Math.random() - 0.5) * 3.4 * (0.4 + reentryPower);
      const shakeY = (Math.random() - 0.5) * 2.2 * reentryPower;

      // Hot radial plasma glow halo around ship nose
      const glowR = 20 + this.upgrades.shipHullLevel * 4;
      const plasmaGrad = ctx.createRadialGradient(
        halfW + shakeX,
        halfH + 8 + shakeY,
        3,
        halfW + shakeX,
        halfH + 8 + shakeY,
        glowR
      );
      plasmaGrad.addColorStop(0, `rgba(254, 240, 138, ${(reentryPower * 0.85).toFixed(2)})`);
      plasmaGrad.addColorStop(0.5, `rgba(249, 115, 22, ${(reentryPower * 0.6).toFixed(2)})`);
      plasmaGrad.addColorStop(1, 'rgba(249, 115, 22, 0)');
      ctx.fillStyle = plasmaGrad;
      ctx.fillRect(halfW - glowR - 4, halfH - glowR + 4, glowR * 2 + 8, glowR * 2 + 8);

      drawSpaceshipPixel(
        ctx,
        halfW + shakeX,
        halfH + shakeY,
        Math.PI / 2,
        true,
        0,
        this.upgrades.shipHullLevel,
        this.upgrades.shipEngineLevel,
        this.upgrades.shipPaint,
        1.08,
        reentryPower
      );
      return;
    }

    // =====================================================
    // PHASE 3: CLOUD BREAK, RETRO-THRUSTERS & FINAL TOUCHDOWN
    // =====================================================
    const p3 = (t - 0.72) / 0.28;
    const ease3 = 1 - Math.pow(1 - p3, 3);

    this.renderSurface(ctx);

    // Parting low clouds fading out
    if (p3 < 0.55) {
      ctx.fillStyle = '#F8FAFC';
      ctx.globalAlpha = (1 - p3 / 0.55) * 0.35;
      for (let i = 0; i < 6; i++) {
        const cx = ((i * 89) % (this.logicalW + 40)) - 20;
        const cy = this.logicalH - (((i * 61 + this.animTimer * 180) % (this.logicalH + 40)) - 20);
        ctx.fillRect(Math.round(cx), Math.round(cy), 42, 10);
      }
      ctx.globalAlpha = 1;
    }

    const shipY = halfH - (1 - ease3) * (halfH * 0.52);
    // Smoothly rotate from nose-down dive into upright landing stance (-PI/2)
    const shipAngle = Math.PI / 2 - ease3 * Math.PI;
    drawSpaceshipPixel(
      ctx,
      halfW,
      shipY,
      shipAngle,
      p3 < 0.88,
      Math.max(5, Math.round((1 - ease3) * 32)),
      this.upgrades.shipHullLevel,
      this.upgrades.shipEngineLevel,
      this.upgrades.shipPaint,
      1.0 + (1 - ease3) * 0.14,
      0
    );
  }

  private renderWarpAnim(ctx: CanvasRenderingContext2D) {
    const halfW = Math.floor(this.logicalW / 2);
    const halfH = Math.floor(this.logicalH / 2);
    const t = Math.min(1, this.animTimer / this.animDuration);
    const destGal = this.pendingWarp?.galaxy || this.galaxy;

    // Deep nebula gradient backdrop
    const grad = ctx.createRadialGradient(halfW, halfH, 8, halfW, halfH, Math.max(halfW, halfH) * 1.2);
    grad.addColorStop(0, '#FFFFFF');
    grad.addColorStop(0.14, this.pendingWarp?.system.starGlow || '#38BDF8');
    grad.addColorStop(0.45, destGal.nebulaColorA);
    grad.addColorStop(1, '#05070F');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, this.logicalW, this.logicalH);

    // Expanding pixel warp rings rushing past
    for (let r = 0; r < 6; r++) {
      const phase = ((this.animTimer * 1.6 + r * 0.17) % 1);
      const radius = phase * Math.max(halfW, halfH) * 1.3;
      ctx.strokeStyle = r % 2 === 0 ? '#38BDF8' : '#F472B6';
      ctx.globalAlpha = (1 - phase) * 0.45;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(halfW, halfH, radius, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // Radial streaking starlight tunnel
    for (const ws of this.warpStars) {
      const x1 = halfW + Math.cos(ws.angle) * ws.dist;
      const y1 = halfH + Math.sin(ws.angle) * ws.dist;
      const len = 10 + ws.dist * 0.28;
      const x2 = halfW + Math.cos(ws.angle) * (ws.dist + len);
      const y2 = halfH + Math.sin(ws.angle) * (ws.dist + len);
      ctx.strokeStyle = ws.color;
      ctx.lineWidth = ws.size;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    }

    // Player's upgraded ship flying through the Hyperspace Tunnel!
    const shakeX = (Math.random() - 0.5) * 2.5;
    const shakeY = (Math.random() - 0.5) * 2.5;
    drawSpaceshipPixel(
      ctx,
      halfW + shakeX,
      halfH + 14 + shakeY,
      -Math.PI / 2,
      true,
      0,
      this.upgrades.shipHullLevel,
      this.upgrades.shipEngineLevel,
      this.upgrades.shipPaint,
      1.15
    );

    // Arrival whiteout crescendo
    if (t > 0.85) {
      ctx.fillStyle = `rgba(240, 249, 255, ${(t - 0.85) / 0.15})`;
      ctx.fillRect(0, 0, this.logicalW, this.logicalH);
    }
  }

  private renderSurface(ctx: CanvasRenderingContext2D) {
    const halfW = Math.floor(this.logicalW / 2);
    const halfH = Math.floor(this.logicalH / 2);
    const shakeOffX = this.cameraShake > 0 ? Math.round((Math.random() - 0.5) * this.cameraShake * 5) : 0;
    const shakeOffY = this.cameraShake > 0 ? Math.round((Math.random() - 0.5) * this.cameraShake * 5) : 0;
    const ox = Math.round(halfW - this.camX) + shakeOffX;
    const oy = Math.round(halfH - this.camY) + shakeOffY;

    ctx.fillStyle = this.planet.palette.deepWater;
    ctx.fillRect(0, 0, this.logicalW, this.logicalH);

    const chunkPx = CHUNK_SIZE * TILE_SIZE;
    const minCx = Math.floor((this.camX - halfW) / chunkPx) - 1;
    const maxCx = Math.floor((this.camX + halfW) / chunkPx) + 1;
    const minCy = Math.floor((this.camY - halfH) / chunkPx) - 1;
    const maxCy = Math.floor((this.camY + halfH) / chunkPx) + 1;

    const visibleChunks: ChunkData[] = [];
    for (let cy = minCy; cy <= maxCy; cy++) {
      for (let cx = minCx; cx <= maxCx; cx++) {
        const chunk = this.getOrCreateChunk(cx, cy);
        visibleChunks.push(chunk);
        if (chunk.canvas) {
          ctx.drawImage(chunk.canvas, ox + cx * chunkPx, oy + cy * chunkPx);
        }
      }
    }

    const shimmerPhase = Math.floor(this.time * 2.5);
    ctx.fillStyle = this.planet.palette.waterShimmer;
    ctx.globalAlpha = 0.45;
    for (const chunk of visibleChunks) {
      for (let ly = 0; ly < CHUNK_SIZE; ly += 2) {
        for (let lx = 0; lx < CHUNK_SIZE; lx += 2) {
          const tile = chunk.tiles[ly * CHUNK_SIZE + lx];
          if (tile === 'deepWater' || tile === 'shallowWater') {
            if (((lx * 7 + ly * 13 + shimmerPhase) & 7) === 0) {
              const sx = ox + (chunk.cx * CHUNK_SIZE + lx) * TILE_SIZE + ((shimmerPhase * 3) % 10);
              const sy = oy + (chunk.cy * CHUNK_SIZE + ly) * TILE_SIZE + 6;
              ctx.fillRect(sx, sy, 4, 1);
            }
          }
        }
      }
    }
    ctx.globalAlpha = 1;

    // Drifting high-altitude pixel cloud shadows gliding across the landscape!
    if (this.planet.atmosphere.density !== 'Rarefeita') {
      ctx.fillStyle = `rgba(6, 10, 22, ${(0.1 + this.weatherIntensity * 0.14).toFixed(2)})`;
      const driftX = this.time * (8 + this.weatherIntensity * 22);
      const driftY = this.time * 3;
      for (let i = 0; i < 5; i++) {
        const cx = ((i * 137 - driftX - this.camX * 0.4) % (this.logicalW + 120) + (this.logicalW + 120)) % (this.logicalW + 120) - 60;
        const cy = ((i * 93 + driftY - this.camY * 0.4) % (this.logicalH + 90) + (this.logicalH + 90)) % (this.logicalH + 90) - 45;
        ctx.fillRect(Math.round(cx), Math.round(cy), 54, 18);
        ctx.fillRect(Math.round(cx) + 10, Math.round(cy) - 7, 34, 32);
      }
    }

    // Volcanic Meteor impact warning rings on terrain
    for (const m of this.meteors) {
      const mx = Math.round(ox + m.targetX);
      const my = Math.round(oy + m.targetY);
      const progress = 1 - m.z / m.maxZ;
      ctx.strokeStyle = '#EF4444';
      ctx.lineWidth = 1;
      ctx.globalAlpha = 0.4 + progress * 0.55;
      ctx.beginPath();
      ctx.arc(mx, my, m.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = 'rgba(239, 68, 68, 0.25)';
      ctx.beginPath();
      ctx.arc(mx, my, Math.max(2, m.radius * progress), 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }

    // Targeted Storm Lightning Warning Rings on terrain!
    for (const st of this.lightningStrikes) {
      const sx = Math.round(ox + st.targetX);
      const sy = Math.round(oy + st.targetY);
      const prog = 1 - st.timer / st.maxTimer;
      ctx.strokeStyle = st.color;
      ctx.lineWidth = 1;
      ctx.globalAlpha = 0.45 + prog * 0.55;
      ctx.beginPath();
      ctx.arc(sx, sy, st.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = st.color;
      ctx.globalAlpha = 0.16 + prog * 0.22;
      ctx.beginPath();
      ctx.arc(sx, sy, Math.max(2, st.radius * prog), 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }

    // Surface Build Mode placement preview tile
    if (this.mode === 'SURFACE' && this.surfaceBuildMode) {
      const { tx, ty } = this.getSurfaceFrontTile();
      const check = this.checkSurfaceMachinePlacement(tx, ty);
      const px = Math.round(ox + tx * TILE_SIZE);
      const py = Math.round(oy + ty * TILE_SIZE);
      ctx.fillStyle = check.ok ? 'rgba(74, 222, 128, 0.25)' : 'rgba(251, 113, 133, 0.28)';
      ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
      ctx.strokeStyle = check.ok ? '#4ADE80' : '#FB7185';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(px + 0.5, py + 0.5, TILE_SIZE - 1, TILE_SIZE - 1);
    }

    type DrawItem = { y: number; draw: () => void };
    const drawList: DrawItem[] = [];
    const windStrength = 1 + this.weatherIntensity * 2.4;
    const weaponColor = getWeaponDef(this.weapons.equipped).color;

    // Outdoor Upgrade Machines placed on this planet
    for (const sm of this.surfaceMachines) {
      if (sm.planetId !== this.planet.id) continue;
      const sx = ox + (sm.tx + 0.5) * TILE_SIZE;
      const sy = oy + (sm.ty + 0.5) * TILE_SIZE;
      if (sx < -28 || sx > this.logicalW + 28 || sy < -28 || sy > this.logicalH + 28) continue;
      drawList.push({
        y: (sm.ty + 0.7) * TILE_SIZE,
        draw: () => drawSurfaceMachinePixel(ctx, sm.type, sx, sy, this.time),
      });
    }

    if (this.mode === 'SURFACE') {
      drawList.push({
        y: this.shipSurfaceY * TILE_SIZE,
        draw: () => {
          // Truly imposing, proportionally massive starship beside the explorer!
          drawSpaceshipPixel(
            ctx,
            ox + this.shipSurfaceX * TILE_SIZE,
            oy + this.shipSurfaceY * TILE_SIZE,
            this.shipSurfaceAngle,
            false,
            9,
            this.upgrades.shipHullLevel,
            this.upgrades.shipEngineLevel,
            this.upgrades.shipPaint,
            2.55
          );
        },
      });

      drawList.push({
        y: this.playerY * TILE_SIZE,
        draw: () => {
          drawPlayerPixel(
            ctx,
            ox + this.playerX * TILE_SIZE,
            oy + this.playerY * TILE_SIZE,
            this.playerDir,
            this.walkPhase,
            this.input.jetpack &&
              this.jetpack > 4 &&
              Math.hypot(this.input.moveX, this.input.moveY) > 0.05,
            this.hurtFlash,
            this.time,
            weaponColor,
            this.equipment.equippedOutfit
          );
        },
      });
    }

    for (const chunk of visibleChunks) {
      for (const prop of chunk.props) {
        const px = ox + prop.x * TILE_SIZE;
        const py = oy + prop.y * TILE_SIZE;
        if (px < -28 || px > this.logicalW + 28 || py < -28 || py > this.logicalH + 28) continue;
        drawList.push({
          y: prop.y * TILE_SIZE,
          draw: () => {
            drawPropPixel(
              ctx,
              this.planet.biome,
              this.planet.palette,
              prop.kind,
              prop.variant,
              px,
              py,
              prop.hitFlash,
              this.time,
              prop.scanned,
              prop.opened,
              windStrength
            );
            if (
              prop.hp < prop.maxHp &&
              prop.kind !== 'monolith' &&
              prop.kind !== 'caveEntrance' &&
              prop.kind !== 'dungeonEntrance'
            ) {
              const ratio = Math.max(0, prop.hp / prop.maxHp);
              ctx.fillStyle = '#0F172A';
              ctx.fillRect(Math.round(px) - 7, Math.round(py) - 18, 14, 3);
              ctx.fillStyle = '#F59E0B';
              ctx.fillRect(Math.round(px) - 6, Math.round(py) - 17, Math.round(12 * ratio), 1);
            }
            if (
              this.scanHighlightTimer > 0 &&
              (prop.kind === 'crystal' ||
                prop.kind === 'monolith' ||
                prop.kind === 'caveEntrance' ||
                prop.kind === 'dungeonEntrance')
            ) {
              ctx.strokeStyle =
                prop.kind === 'dungeonEntrance'
                  ? '#F59E0B'
                  : prop.kind === 'caveEntrance'
                    ? '#A78BFA'
                    : '#38BDF8';
              ctx.lineWidth = 1;
              ctx.strokeRect(Math.round(px) - 9, Math.round(py) - 16, 18, 18);
            }
          },
        });
      }

      for (const m of chunk.mobs) {
        const mx = ox + m.x * TILE_SIZE;
        const my = oy + m.y * TILE_SIZE;
        if (mx < -24 || mx > this.logicalW + 24 || my < -24 || my > this.logicalH + 24) continue;
        drawList.push({
          y: m.y * TILE_SIZE,
          draw: () => {
            drawProceduralMobPixel(ctx, m, mx, my, this.time);
            if (this.scanHighlightTimer > 0) {
              ctx.strokeStyle = m.blueprint.hostile ? '#FB7185' : '#34D399';
              ctx.lineWidth = 1;
              ctx.strokeRect(Math.round(mx) - 7, Math.round(my) - 11, 14, 13);
            }
          },
        });
      }
    }

    // Physical surface loot drops
    for (const drop of this.lootDrops) {
      if (drop.isUnderground) continue;
      const dx = ox + drop.x * TILE_SIZE;
      const dy = oy + drop.y * TILE_SIZE;
      drawList.push({
        y: drop.y * TILE_SIZE,
        draw: () =>
          drawLootDropPixel(ctx, dx, dy, drop.z, drop.color, drop.rarity, drop.kind, drop.resource, this.time),
      });
    }

    drawList.sort((a, b) => a.y - b.y);
    for (const item of drawList) item.draw();

    // Expanding discovery celebration shockwave rings
    for (const ring of this.celebrationRings) {
      const alpha = Math.max(0, 1 - ring.radius / ring.maxRadius);
      ctx.strokeStyle = ring.color;
      ctx.globalAlpha = alpha * 0.9;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(Math.round(ox + ring.x), Math.round(oy + ring.y), ring.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    if (this.mode === 'SURFACE_SHIP') {
      const hovering = this.shipEngineRunning;
      const igniting = this.shipIgnitionTimer > 0;
      const hoverBob = hovering ? Math.sin(this.time * 5) * 1.8 : 0;
      const liftY = hovering ? -16 : igniting ? -4 * (this.shipIgnitionTimer / this.shipIgnitionDuration) : 0;
      const groundX = ox + this.shipSurfaceX * TILE_SIZE;
      const groundY = oy + this.shipSurfaceY * TILE_SIZE;
      const sx = groundX;
      const sy = groundY + liftY + hoverBob;

      // Live Holographic Landing Zone Footprint underneath the flying ship!
      if (hovering) {
        const check = this.validateLandingSpot(this.shipSurfaceX, this.shipSurfaceY);
        const footR = (1.65 + (this.upgrades.shipHullLevel - 1) * 0.34) * TILE_SIZE;
        const bx = Math.round(groundX - footR);
        const by = Math.round(groundY - footR);
        const bw = Math.round(footR * 2);
        const bh = Math.round(footR * 2);
        const col = check.canLand ? '#4ADE80' : '#FB7185';
        ctx.fillStyle = check.canLand ? 'rgba(74, 222, 128, 0.12)' : 'rgba(251, 113, 133, 0.16)';
        ctx.fillRect(bx, by, bw, bh);
        ctx.strokeStyle = col;
        ctx.lineWidth = 1.5;
        const cLen = 8;
        // 4 tactical corner brackets
        ctx.beginPath();
        ctx.moveTo(bx, by + cLen); ctx.lineTo(bx, by); ctx.lineTo(bx + cLen, by);
        ctx.moveTo(bx + bw - cLen, by); ctx.lineTo(bx + bw, by); ctx.lineTo(bx + bw, by + cLen);
        ctx.moveTo(bx, by + bh - cLen); ctx.lineTo(bx, by + bh); ctx.lineTo(bx + cLen, by + bh);
        ctx.moveTo(bx + bw - cLen, by + bh); ctx.lineTo(bx + bw, by + bh); ctx.lineTo(bx + bw, by + bh - cLen);
        ctx.stroke();

        ctx.fillStyle = col;
        ctx.font = 'bold 6px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(check.canLand ? 'POUSO LIBERADO' : 'POUSO BLOQUEADO', Math.round(groundX), by + bh + 9);
      }

      drawSpaceshipPixel(
        ctx,
        sx,
        sy,
        this.shipSurfaceAngle,
        (hovering && Math.hypot(this.input.moveX, this.input.moveY) > 0.08) || igniting,
        hovering ? 24 : 9,
        this.upgrades.shipHullLevel,
        this.upgrades.shipEngineLevel,
        this.upgrades.shipPaint,
        2.55
      );

      // Ignition charge ring right around ship while starting engines!
      if (igniting) {
        const prog = Math.min(1, this.shipIgnitionTimer / this.shipIgnitionDuration);
        ctx.strokeStyle = '#F59E0B';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(Math.round(sx), Math.round(sy), 34 + this.upgrades.shipHullLevel * 5, -Math.PI / 2, -Math.PI / 2 + prog * Math.PI * 2);
        ctx.stroke();
      }
    }

    // Falling lava meteor fireballs overhead!
    for (const m of this.meteors) {
      const fx = Math.round(ox + m.targetX + m.z * 0.35);
      const fy = Math.round(oy + m.targetY - m.z);
      ctx.fillStyle = '#EA580C';
      ctx.fillRect(fx - 4, fy - 4, 8, 8);
      ctx.fillStyle = '#FACC15';
      ctx.fillRect(fx - 2, fy - 2, 5, 5);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(fx - 1, fy - 1, 2, 2);
      ctx.fillStyle = 'rgba(251, 146, 60, 0.55)';
      ctx.fillRect(fx + 2, fy - 10, 4, 7);
      ctx.fillRect(fx + 5, fy - 16, 3, 6);
    }

    this.renderBeamScanAndProjectiles(ctx, ox, oy);
    this.renderParticlesAndText(ctx, ox, oy);

    // Subtle Atmospheric Sky Tint & Sunbeams / Biome Storm Overlays
    this.renderSurfaceAtmosphereAndWeather(ctx);
    this.renderDirectionalScanner(ctx, ox, oy);

    if (this.mode === 'SURFACE') {
      const dx = this.shipSurfaceX - this.playerX;
      const dy = this.shipSurfaceY - this.playerY;
      if (Math.hypot(dx, dy) > 8) {
        const ang = Math.atan2(dy, dx);
        const r = Math.min(halfW, halfH) - 26;
        const ax = Math.round(halfW + Math.cos(ang) * r);
        const ay = Math.round(halfH + Math.sin(ang) * r);
        ctx.fillStyle = '#0F172A';
        ctx.fillRect(ax - 12, ay - 6, 24, 12);
        ctx.strokeStyle = '#F97316';
        ctx.lineWidth = 1;
        ctx.strokeRect(ax - 12, ay - 6, 24, 12);
        ctx.fillStyle = '#F8FAFC';
        ctx.font = '6px monospace';
        ctx.textAlign = 'center';
        ctx.fillText('NAVE', ax, ay + 2);
      }
    }
  }

  private renderSurfaceAtmosphereAndWeather(ctx: CanvasRenderingContext2D) {
    const p = this.planet.palette;
    const evt = this.planet.weatherEvent;
    const wi = this.weatherIntensity;

    // 1. Base ambient tint + soft top atmospheric sky scatter glow
    ctx.fillStyle = p.ambientTint;
    ctx.fillRect(0, 0, this.logicalW, this.logicalH);

    const skyHaze = ctx.createLinearGradient(0, 0, 0, Math.round(this.logicalH * 0.42));
    skyHaze.addColorStop(0, p.atmosphereColor);
    skyHaze.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.save();
    ctx.globalAlpha = 0.08 + wi * 0.14;
    ctx.fillStyle = skyHaze;
    ctx.fillRect(0, 0, this.logicalW, Math.round(this.logicalH * 0.42));
    ctx.restore();

    // 2. Calm-weather diagonal sunbeams on vibrant worlds
    if (
      wi < 0.25 &&
      (this.planet.biome === 'lush' || this.planet.biome === 'oceanic' || this.planet.biome === 'crystalline')
    ) {
      ctx.save();
      ctx.fillStyle = p.atmosphereColor;
      ctx.globalAlpha = 0.045 * (1 - wi * 4);
      for (let i = 0; i < 3; i++) {
        const bx = ((i * 115 + Math.sin(this.time * 0.3 + i) * 14) % this.logicalW);
        ctx.beginPath();
        ctx.moveTo(bx, 0);
        ctx.lineTo(bx + 26, 0);
        ctx.lineTo(bx - 42, this.logicalH);
        ctx.lineTo(bx - 68, this.logicalH);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }

    // 3. Biome-specific active storm atmosphere veil!
    if (wi > 0.05) {
      if (evt.kind === 'sandstorm') {
        ctx.fillStyle = `rgba(217, 119, 6, ${(wi * 0.34).toFixed(2)})`;
        ctx.fillRect(0, 0, this.logicalW, this.logicalH);
      } else if (evt.kind === 'blizzard') {
        ctx.fillStyle = `rgba(186, 230, 253, ${(wi * 0.24).toFixed(2)})`;
        ctx.fillRect(0, 0, this.logicalW, this.logicalH);
        // Creeping icy frost border vignette!
        ctx.strokeStyle = `rgba(224, 242, 254, ${(wi * 0.55).toFixed(2)})`;
        ctx.lineWidth = 8;
        ctx.strokeRect(0, 0, this.logicalW, this.logicalH);
      } else if (evt.kind === 'acid_storm') {
        ctx.fillStyle = `rgba(132, 204, 22, ${(wi * 0.24).toFixed(2)})`;
        ctx.fillRect(0, 0, this.logicalW, this.logicalH);
      } else if (evt.kind === 'meteor_shower') {
        ctx.fillStyle = `rgba(153, 27, 27, ${(wi * 0.26).toFixed(2)})`;
        ctx.fillRect(0, 0, this.logicalW, this.logicalH);
      } else if (evt.kind === 'gravity_storm') {
        ctx.fillStyle = `rgba(124, 58, 237, ${(wi * 0.2).toFixed(2)})`;
        ctx.fillRect(0, 0, this.logicalW, this.logicalH);
      } else if (evt.kind === 'typhoon' || evt.kind === 'spore_storm') {
        ctx.fillStyle = `rgba(15, 23, 42, ${(wi * 0.22).toFixed(2)})`;
        ctx.fillRect(0, 0, this.logicalW, this.logicalH);
      }
    }

    // 4. Weather particles (count scales dynamically with storm intensity!)
    const activeCount = Math.min(
      this.weatherDrops.length,
      Math.round(28 + wi * (this.weatherDrops.length - 28))
    );
    ctx.globalAlpha = 0.52 + wi * 0.38;
    for (let i = 0; i < activeCount; i++) {
      const d = this.weatherDrops[i];
      const rx = Math.round(d.x);
      const ry = Math.round(d.y);

      if (evt.kind === 'sandstorm' && wi > 0.25) {
        ctx.fillStyle = i % 2 === 0 ? '#FDE68A' : '#F59E0B';
        ctx.fillRect(rx, ry, 5 + Math.round(wi * 12), 1);
      } else if (evt.kind === 'typhoon' && wi > 0.2) {
        ctx.fillStyle = '#BAE6FD';
        ctx.fillRect(rx, ry, 1, 5 + Math.round(wi * 5));
      } else if (evt.kind === 'acid_storm' || this.planet.weather === 'acidRain') {
        ctx.fillStyle = '#BEF264';
        ctx.fillRect(rx, ry, 1, 4 + Math.round(wi * 5));
      } else if (evt.kind === 'gravity_storm' && wi > 0.2) {
        ctx.fillStyle = i % 2 === 0 ? '#E9D5FF' : '#FDE047';
        ctx.fillRect(rx, ry, 2, 2 + Math.round(wi * 4));
      } else if (evt.kind === 'prism_storm' && wi > 0.2) {
        ctx.fillStyle = i % 3 === 0 ? '#38BDF8' : i % 3 === 1 ? '#F472B6' : '#FDE047';
        ctx.fillRect(rx, ry, 2, 2);
      } else {
        ctx.fillStyle = p.weatherColor;
        ctx.fillRect(rx, ry, d.size, d.size);
      }
    }
    ctx.globalAlpha = 1;

    // 5. Dense Storm Low-Visibility Visor Light Cone (Sandstorm, Blizzard, Spore Storm, Typhoon)!
    if (
      wi > 0.35 &&
      (evt.kind === 'sandstorm' || evt.kind === 'blizzard' || evt.kind === 'spore_storm' || evt.kind === 'typhoon')
    ) {
      const cx = Math.floor(this.logicalW / 2);
      const cy = Math.floor(this.logicalH / 2);
      const visRadius = Math.max(58, (1 - wi * 0.45) * Math.min(this.logicalW, this.logicalH) * 0.72);
      const fogColor =
        evt.kind === 'sandstorm'
          ? 'rgba(120, 53, 15, '
          : evt.kind === 'blizzard'
            ? 'rgba(148, 197, 232, '
            : evt.kind === 'spore_storm'
              ? 'rgba(20, 48, 38, '
              : 'rgba(10, 18, 34, ';
      const grad = ctx.createRadialGradient(cx, cy, visRadius * 0.35, cx, cy, visRadius);
      grad.addColorStop(0, `${fogColor}0)`);
      grad.addColorStop(1, `${fogColor}${(wi * 0.62).toFixed(2)})`);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, this.logicalW, this.logicalH);
    }

    // 6. Electric lightning flash!
    if (this.lightningFlash > 0) {
      ctx.fillStyle =
        evt.kind === 'prism_storm'
          ? `rgba(192, 132, 252, ${(this.lightningFlash * 0.35).toFixed(2)})`
          : `rgba(224, 242, 254, ${(this.lightningFlash * 0.45).toFixed(2)})`;
      ctx.fillRect(0, 0, this.logicalW, this.logicalH);
    }
  }

  private renderUnderground(ctx: CanvasRenderingContext2D) {
    const map = this.activeUnderground;
    if (!map) return;

    const halfW = Math.floor(this.logicalW / 2);
    const halfH = Math.floor(this.logicalH / 2);
    const ox = Math.round(halfW - this.camX);
    const oy = Math.round(halfH - this.camY);

    ctx.fillStyle = '#060810';
    ctx.fillRect(0, 0, this.logicalW, this.logicalH);

    if (map.canvas) {
      ctx.drawImage(map.canvas, ox, oy);
    }

    type DrawItem = { y: number; draw: () => void };
    const drawList: DrawItem[] = [];

    drawList.push({
      y: this.playerY * TILE_SIZE,
      draw: () => {
        drawPlayerPixel(
          ctx,
          ox + this.playerX * TILE_SIZE,
          oy + this.playerY * TILE_SIZE,
          this.playerDir,
          this.walkPhase,
          this.input.jetpack &&
            this.jetpack > 4 &&
            Math.hypot(this.input.moveX, this.input.moveY) > 0.05,
          this.hurtFlash,
          this.time,
          getWeaponDef(this.weapons.equipped).color,
          this.equipment.equippedOutfit
        );
      },
    });

    for (const prop of map.props) {
      const px = ox + prop.x * TILE_SIZE;
      const py = oy + prop.y * TILE_SIZE;
      drawList.push({
        y: prop.y * TILE_SIZE,
        draw: () => {
          drawPropPixel(
            ctx,
            this.planet.biome,
            this.planet.palette,
            prop.kind,
            prop.variant,
            px,
            py,
            prop.hitFlash,
            this.time,
            prop.scanned,
            prop.opened
          );
        },
      });
    }

    for (const m of map.mobs) {
      const mx = ox + m.x * TILE_SIZE;
      const my = oy + m.y * TILE_SIZE;
      drawList.push({
        y: m.y * TILE_SIZE,
        draw: () => drawProceduralMobPixel(ctx, m, mx, my, this.time),
      });
    }

    for (const drop of this.lootDrops) {
      if (!drop.isUnderground) continue;
      const dx = ox + drop.x * TILE_SIZE;
      const dy = oy + drop.y * TILE_SIZE;
      drawList.push({
        y: drop.y * TILE_SIZE,
        draw: () =>
          drawLootDropPixel(ctx, dx, dy, drop.z, drop.color, drop.rarity, drop.kind, drop.resource, this.time),
      });
    }

    drawList.sort((a, b) => a.y - b.y);
    for (const item of drawList) item.draw();

    this.renderBeamScanAndProjectiles(ctx, ox, oy);
    this.renderParticlesAndText(ctx, ox, oy);

    const px = Math.round(ox + this.playerX * TILE_SIZE);
    const py = Math.round(oy + this.playerY * TILE_SIZE - 4);
    const lightRadius = Math.max(95, Math.min(this.logicalW, this.logicalH) * 0.65);
    const grad = ctx.createRadialGradient(px, py, 24, px, py, lightRadius);
    grad.addColorStop(0, 'rgba(0, 0, 0, 0)');
    grad.addColorStop(0.65, 'rgba(6, 8, 16, 0.36)');
    grad.addColorStop(1, 'rgba(6, 8, 16, 0.84)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, this.logicalW, this.logicalH);

    this.renderDirectionalScanner(ctx, ox, oy);
  }

  private renderShipInterior(ctx: CanvasRenderingContext2D) {
    const layout = this.interiorLayout;
    const halfW = Math.floor(this.logicalW / 2);
    const halfH = Math.floor(this.logicalH / 2);
    const ox = Math.round(halfW - this.camX);
    const oy = Math.round(halfH - this.camY);

    // Planet sky/surface backdrop visible around the hull silhouette
    ctx.fillStyle = '#070B16';
    ctx.fillRect(0, 0, this.logicalW, this.logicalH);
    ctx.fillStyle = this.planet.palette.atmosphereColor;
    ctx.globalAlpha = 0.08;
    ctx.fillRect(0, 0, this.logicalW, this.logicalH);
    ctx.globalAlpha = 1;

    // Subtle stars outside hull
    for (let i = 0; i < 40; i++) {
      const sx = (i * 97 + 13) % this.logicalW;
      const sy = (i * 53 + 19) % this.logicalH;
      ctx.fillStyle = i % 3 === 0 ? 'rgba(224,242,254,0.45)' : 'rgba(148,163,184,0.28)';
      ctx.fillRect(sx, sy, 1, 1);
    }

    // Draw metallic starship cabin floor, walls, cockpit, airlock & fuel console
    drawShipInteriorMap(
      ctx,
      layout,
      this.upgrades.shipPaint,
      ox,
      oy,
      this.time,
      this.planet.palette.atmosphereColor
    );

    // Draw walkable rugs first (underneath player & solid furniture)
    for (const d of this.shipDecorations) {
      if (d.type === 'star_rug') {
        drawShipDecorPixel(ctx, d.type, ox + d.tx * TILE_SIZE, oy + d.ty * TILE_SIZE, this.time);
      }
    }

    // Subtle floor room labels
    ctx.font = '5px monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(148, 163, 184, 0.45)';
    for (const lbl of layout.roomLabels) {
      ctx.fillText(lbl.label, Math.round(ox + (lbl.tx + 0.5) * TILE_SIZE), Math.round(oy + (lbl.ty + 0.7) * TILE_SIZE));
    }

    // Decoration mode grid & placement highlight
    if (this.decorMode) {
      for (let y = 1; y < layout.height - 1; y++) {
        for (let x = 1; x < layout.width - 1; x++) {
          if (canPlaceDecorAt(layout, x, y, this.shipDecorations)) {
            ctx.strokeStyle = 'rgba(56, 189, 248, 0.22)';
            ctx.lineWidth = 1;
            ctx.strokeRect(Math.round(ox + x * TILE_SIZE) + 0.5, Math.round(oy + y * TILE_SIZE) + 0.5, TILE_SIZE - 1, TILE_SIZE - 1);
          }
        }
      }

      const { tx, ty } = this.getInteriorFrontTile();
      const existing = this.shipDecorations.find((d) => d.tx === tx && d.ty === ty);
      const valid = this.decorRemoveMode
        ? existing !== undefined
        : canPlaceDecorAt(layout, tx, ty, this.shipDecorations);
      ctx.strokeStyle = this.decorRemoveMode
        ? valid ? '#FB7185' : 'rgba(148,163,184,0.4)'
        : valid ? '#4ADE80' : '#FB7185';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(
        Math.round(ox + tx * TILE_SIZE) + 1,
        Math.round(oy + ty * TILE_SIZE) + 1,
        TILE_SIZE - 2,
        TILE_SIZE - 2
      );
    }

    // Y-sorted solid furniture + explorer
    type DrawItem = { y: number; draw: () => void };
    const drawList: DrawItem[] = [];

    for (const d of this.shipDecorations) {
      if (d.type === 'star_rug') continue;
      drawList.push({
        y: (d.ty + 0.8) * TILE_SIZE,
        draw: () =>
          drawShipDecorPixel(ctx, d.type, ox + d.tx * TILE_SIZE, oy + d.ty * TILE_SIZE, this.time),
      });
    }

    drawList.push({
      y: this.interiorPlayerY * TILE_SIZE,
      draw: () =>
        drawPlayerPixel(
          ctx,
          ox + this.interiorPlayerX * TILE_SIZE,
          oy + this.interiorPlayerY * TILE_SIZE,
          this.playerDir,
          this.walkPhase,
          false,
          0,
          this.time,
          getWeaponDef(this.weapons.equipped).color,
          this.equipment.equippedOutfit
        ),
    });

    drawList.sort((a, b) => a.y - b.y);
    for (const item of drawList) item.draw();

    this.renderParticlesAndText(ctx, ox, oy);
  }

  private renderBeamScanAndProjectiles(ctx: CanvasRenderingContext2D, ox: number, oy: number) {
    if (this.activeBeamTarget) {
      const startX = Math.round(ox + this.playerX * TILE_SIZE);
      const startY = Math.round(oy + this.playerY * TILE_SIZE - 5);
      const endX = Math.round(ox + this.activeBeamTarget.x);
      const endY = Math.round(oy + this.activeBeamTarget.y);

      ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(startX, startY);
      ctx.lineTo(endX, endY);
      ctx.stroke();

      ctx.strokeStyle = '#E0F2FE';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(startX, startY);
      ctx.lineTo(endX, endY);
      ctx.stroke();

      ctx.fillStyle = '#38BDF8';
      ctx.fillRect(endX - 2, endY - 2, 4, 4);
    }

    if (this.scanActive) {
      const px = Math.round(ox + this.playerX * TILE_SIZE);
      const py = Math.round(oy + this.playerY * TILE_SIZE - 4);
      const alpha = Math.max(0, 1 - this.scanWaveRadius / this.scanWaveMax);
      ctx.strokeStyle = `rgba(56, 189, 248, ${alpha.toFixed(2)})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(px, py, Math.round(this.scanWaveRadius), 0, Math.PI * 2);
      ctx.stroke();
    }

    // Jagged Chain Lightning / Storm Strike Arcs
    for (const arc of this.arcBolts) {
      const alpha = Math.max(0, arc.life / arc.maxLife);
      ctx.strokeStyle = arc.color;
      ctx.globalAlpha = alpha;
      ctx.lineWidth = 2;
      const sx1 = ox + arc.x1;
      const sy1 = oy + arc.y1;
      const sx2 = ox + arc.x2;
      const sy2 = oy + arc.y2;
      const midX = (sx1 + sx2) / 2 + (Math.random() - 0.5) * 12;
      const midY = (sy1 + sy2) / 2 + (Math.random() - 0.5) * 12;
      ctx.beginPath();
      ctx.moveTo(sx1, sy1);
      ctx.lineTo(midX, midY);
      ctx.lineTo(sx2, sy2);
      ctx.stroke();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    for (const p of this.projectiles) {
      const sx = Math.round(ox + p.x);
      const sy = Math.round(oy + p.y);
      const sz = p.size || 4;
      const half = Math.floor(sz / 2);
      if (p.weaponId === 'singularity_lance') {
        // Gravity Singularity glowing orb
        ctx.fillStyle = 'rgba(244, 114, 182, 0.35)';
        ctx.fillRect(sx - half - 2, sy - half - 2, sz + 4, sz + 4);
        ctx.fillStyle = p.color;
        ctx.fillRect(sx - half, sy - half, sz, sz);
        ctx.fillStyle = '#FDE047';
        ctx.fillRect(sx - 1, sy - 1, 3, 3);
      } else {
        ctx.fillStyle = p.color;
        ctx.fillRect(sx - half, sy - half, sz, sz);
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(sx - 1, sy - 1, 2, 2);
      }
    }
  }

  private renderDirectionalScanner(ctx: CanvasRenderingContext2D, ox: number, oy: number) {
    if (!this.directionalScanActive) return;

    const originX = this.mode === 'SURFACE_SHIP' ? this.shipSurfaceX : this.playerX;
    const originY = this.mode === 'SURFACE_SHIP' ? this.shipSurfaceY : this.playerY;
    const sx = Math.round(ox + originX * TILE_SIZE);
    const sy = Math.round(oy + originY * TILE_SIZE - 4);
    const aim = this.directionalAimAngle;
    const halfCone = 0.50;
    const coneLen = this.mode === 'SURFACE_SHIP' ? 148 : 112;

    ctx.save();

    // 1. Translucent tactical directional wedge
    const grad = ctx.createRadialGradient(sx, sy, 8, sx, sy, coneLen);
    grad.addColorStop(0, 'rgba(56, 189, 248, 0.24)');
    grad.addColorStop(0.55, 'rgba(56, 189, 248, 0.11)');
    grad.addColorStop(1, 'rgba(56, 189, 248, 0.0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.arc(sx, sy, coneLen, aim - halfCone, aim + halfCone);
    ctx.closePath();
    ctx.fill();

    // 2. Cone boundary rays + range arcs
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.42)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx + Math.cos(aim - halfCone) * coneLen, sy + Math.sin(aim - halfCone) * coneLen);
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx + Math.cos(aim + halfCone) * coneLen, sy + Math.sin(aim + halfCone) * coneLen);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(125, 211, 252, 0.25)';
    ctx.beginPath();
    ctx.arc(sx, sy, coneLen * 0.45, aim - halfCone, aim + halfCone);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(sx, sy, coneLen * 0.85, aim - halfCone, aim + halfCone);
    ctx.stroke();

    // 3. Sweeping internal radar scanline
    const sweepOffset = Math.sin(this.time * 4.2) * (halfCone * 0.92);
    const sweepAng = aim + sweepOffset;
    ctx.strokeStyle = 'rgba(186, 230, 253, 0.65)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx + Math.cos(sweepAng) * coneLen * 0.95, sy + Math.sin(sweepAng) * coneLen * 0.95);
    ctx.stroke();

    // 4. Target lock brackets for every visible target in the cone + edge beacon for offscreen locked target
    const halfW = this.logicalW / 2;
    const halfH = this.logicalH / 2;
    const margin = 20;

    for (let i = 0; i < this.directionalConeHits.length; i++) {
      const hit = this.directionalConeHits[i];
      const isPrimary = i === 0;
      const tx = Math.round(ox + hit.x * TILE_SIZE);
      const ty = Math.round(oy + hit.y * TILE_SIZE - 4);
      const onScreen =
        tx >= 8 && tx <= this.logicalW - 8 && ty >= 8 && ty <= this.logicalH - 8;

      if (onScreen) {
        const box = isPrimary ? 9 : 7;
        const cLen = 3;
        ctx.strokeStyle = hit.color;
        ctx.lineWidth = isPrimary ? 1.4 : 1;
        ctx.beginPath();
        // 4 crisp sci-fi reticle corners
        ctx.moveTo(tx - box, ty - box + cLen); ctx.lineTo(tx - box, ty - box); ctx.lineTo(tx - box + cLen, ty - box);
        ctx.moveTo(tx + box - cLen, ty - box); ctx.lineTo(tx + box, ty - box); ctx.lineTo(tx + box, ty - box + cLen);
        ctx.moveTo(tx - box, ty + box - cLen); ctx.lineTo(tx - box, ty + box); ctx.lineTo(tx - box + cLen, ty + box);
        ctx.moveTo(tx + box - cLen, ty + box); ctx.lineTo(tx + box, ty + box); ctx.lineTo(tx + box, ty + box - cLen);
        ctx.stroke();

        // Auto-analysis lock-on progress ring!
        if (isPrimary && this.directionalAnalyzeProgress > 0) {
          ctx.strokeStyle = '#38BDF8';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(
            tx,
            ty,
            box + 4,
            -Math.PI / 2,
            -Math.PI / 2 + this.directionalAnalyzeProgress * Math.PI * 2
          );
          ctx.stroke();
        }

        if (isPrimary) {
          const tag = `${Math.round(hit.dist)}m`;
          ctx.font = 'bold 6px monospace';
          ctx.textAlign = 'center';
          ctx.fillStyle = 'rgba(7, 11, 22, 0.8)';
          ctx.fillRect(tx - 12, ty - box - 9, 24, 8);
          ctx.fillStyle = hit.color;
          ctx.fillText(tag, tx, ty - box - 3);
        }
      } else if (isPrimary) {
        // Off-screen locked target directional beacon pinned cleanly along screen edge!
        const ang = Math.atan2(ty - halfH, tx - halfW);
        const rx = halfW - margin;
        const ry = halfH - margin;
        const cos = Math.cos(ang);
        const sin = Math.sin(ang);
        const scale = Math.min(
          Math.abs(cos) > 0.001 ? rx / Math.abs(cos) : 9999,
          Math.abs(sin) > 0.001 ? ry / Math.abs(sin) : 9999
        );
        const bx = Math.round(halfW + cos * scale);
        const by = Math.round(halfH + sin * scale);

        // Directional arrow chevron pointing toward target
        ctx.save();
        ctx.translate(bx, by);
        ctx.rotate(ang);
        ctx.fillStyle = hit.color;
        ctx.beginPath();
        ctx.moveTo(6, 0);
        ctx.lineTo(-4, -4);
        ctx.lineTo(-2, 0);
        ctx.lineTo(-4, 4);
        ctx.closePath();
        ctx.fill();
        ctx.restore();

        // Compact distance readout beside chevron
        const shortTag =
          hit.kind === 'dungeon'
            ? 'DUNGEON'
            : hit.kind === 'cave'
              ? 'CAVERNA'
              : hit.kind === 'chest'
                ? 'BAU'
                : 'SINAL';
        const label = `${shortTag} ${Math.round(hit.dist)}m`;
        const lx = Math.max(26, Math.min(this.logicalW - 26, bx - Math.cos(ang) * 16));
        const ly = Math.max(18, Math.min(this.logicalH - 12, by - Math.sin(ang) * 14));
        ctx.font = 'bold 6px monospace';
        ctx.textAlign = 'center';
        const tw = label.length * 4 + 6;
        ctx.fillStyle = 'rgba(7, 11, 22, 0.85)';
        ctx.fillRect(Math.round(lx - tw / 2), Math.round(ly - 5), tw, 9);
        ctx.strokeStyle = hit.color;
        ctx.lineWidth = 0.8;
        ctx.strokeRect(Math.round(lx - tw / 2), Math.round(ly - 5), tw, 9);
        ctx.fillStyle = '#F8FAFC';
        ctx.fillText(label, Math.round(lx), Math.round(ly + 2));
      }
    }

    ctx.restore();
  }

  private renderSpace(ctx: CanvasRenderingContext2D) {
    const halfW = Math.floor(this.logicalW / 2);
    const halfH = Math.floor(this.logicalH / 2);
    const ox = Math.round(halfW - this.camX);
    const oy = Math.round(halfH - this.camY);

    // Galaxy-colored deep space nebula backdrop
    const bg = ctx.createLinearGradient(0, 0, this.logicalW, this.logicalH);
    bg.addColorStop(0, this.galaxy.nebulaColorA);
    bg.addColorStop(0.5, '#070A14');
    bg.addColorStop(1, this.galaxy.nebulaColorB);
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, this.logicalW, this.logicalH);

    // Parallax starfield (stretches into speedlines during Pulse Drive!)
    const speedMag = Math.hypot(this.spaceVx, this.spaceVy);
    const streakLen = this.pulseAutoPilot ? 18 : speedMag > 210 ? 7 : 0;
    for (const s of this.stars) {
      const sx = ((s.x - this.camX * s.depth) % this.logicalW + this.logicalW) % this.logicalW;
      const sy = ((s.y - this.camY * s.depth) % this.logicalH + this.logicalH) % this.logicalH;
      ctx.fillStyle = s.color;
      ctx.globalAlpha = 0.4 + s.depth * 0.6;
      if (streakLen > 0) {
        ctx.strokeStyle = s.color;
        ctx.lineWidth = s.size;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(
          sx - Math.cos(this.spaceAngle) * streakLen * s.depth,
          sy - Math.sin(this.spaceAngle) * streakLen * s.depth
        );
        ctx.stroke();
      } else {
        ctx.fillRect(Math.round(sx), Math.round(sy), s.size, s.size);
      }
    }
    ctx.globalAlpha = 1;

    // Vast orbital rings
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
    ctx.lineWidth = 1;
    for (const p of this.system.planets) {
      ctx.beginPath();
      ctx.arc(ox, oy, p.orbitRadius, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Monumental Central Star
    if (ox > -180 && ox < this.logicalW + 180 && oy > -180 && oy < this.logicalH + 180) {
      const pulse = Math.sin(this.time * 3) * 5;
      ctx.fillStyle = this.system.starGlow;
      ctx.globalAlpha = 0.18;
      ctx.beginPath();
      ctx.arc(ox, oy, 128 + pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 0.38;
      ctx.beginPath();
      ctx.arc(ox, oy, 98, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.fillStyle = this.system.starHex;
      ctx.beginPath();
      ctx.arc(ox, oy, 78, 0, Math.PI * 2);
      ctx.fill();
    }

    // Orbital Space Station
    const stX = Math.round(ox + Math.cos(this.stationAngle) * this.stationOrbitRadius);
    const stY = Math.round(oy + Math.sin(this.stationAngle) * this.stationOrbitRadius);
    if (stX > -40 && stX < this.logicalW + 40 && stY > -40 && stY < this.logicalH + 40) {
      ctx.fillStyle = '#334155';
      ctx.fillRect(stX - 18, stY - 10, 36, 20);
      ctx.fillStyle = '#94A3B8';
      ctx.fillRect(stX - 12, stY - 15, 24, 30);
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(stX - 8, stY - 6, 16, 12);
      ctx.fillStyle = '#38BDF8';
      ctx.fillRect(stX - 5, stY - 2, 10, 4);
      ctx.fillStyle = '#BAE6FD';
      ctx.font = '6px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('ESTAÇÃO ORBITAL', stX, stY + 24);
    }

    // Space Anomalies / Derelict Freighters
    for (const anom of this.anomalies) {
      const ax = ox + anom.x;
      const ay = oy + anom.y;
      if (ax < -40 || ax > this.logicalW + 40 || ay < -40 || ay > this.logicalH + 40) continue;
      drawSpaceAnomalyPixel(ctx, anom, ax, ay, this.time);
    }

    // Planets (large, distant, monumental)
    for (const p of this.system.planets) {
      const px = Math.round(ox + Math.cos(p.orbitAngle) * p.orbitRadius);
      const py = Math.round(oy + Math.sin(p.orbitAngle) * p.orbitRadius);
      if (
        px < -p.visualRadius * 2 - 20 ||
        px > this.logicalW + p.visualRadius * 2 + 20 ||
        py < -p.visualRadius * 2 - 20 ||
        py > this.logicalH + p.visualRadius * 2 + 20
      ) {
        continue;
      }
      const sprite = getSpacePlanetSprite(p);
      ctx.drawImage(sprite, px - Math.floor(sprite.width / 2), py - Math.floor(sprite.height / 2));

      ctx.fillStyle = '#E2E8F0';
      ctx.font = 'bold 6px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(p.name, px, py + p.visualRadius + 12);
      ctx.fillStyle = p.palette.atmosphereColor;
      ctx.fillText(p.biomeLabel, px, py + p.visualRadius + 19);
    }

    // Asteroid Belts
    for (const ast of this.asteroids) {
      const ax = Math.round(ox + ast.x);
      const ay = Math.round(oy + ast.y);
      if (ax < -28 || ax > this.logicalW + 28 || ay < -28 || ay > this.logicalH + 28) continue;
      ctx.fillStyle = ast.hitFlash > 0 ? '#FFFFFF' : '#64748B';
      const r = Math.round(ast.radius * 0.7);
      ctx.fillRect(ax - r, ay - r + 1, r * 2, r * 2 - 2);
      ctx.fillRect(ax - r + 2, ay - r, r * 2 - 4, r * 2);
      ctx.fillStyle = RESOURCE_META[ast.resource].color;
      ctx.fillRect(ax - 2, ay - 2, 3, 2);
    }

    // Space Pirates
    for (const pir of this.pirates) {
      const px = ox + pir.x;
      const py = oy + pir.y;
      if (px < -30 || px > this.logicalW + 30 || py < -30 || py > this.logicalH + 30) continue;
      drawSpacePiratePixel(ctx, pir, px, py);
    }

    // Laser Bolts
    for (const b of this.projectiles) {
      ctx.fillStyle = b.color;
      ctx.fillRect(Math.round(ox + b.x) - 1, Math.round(oy + b.y) - 1, 3, 3);
    }

    // Player's Evolving Spaceship
    drawSpaceshipPixel(
      ctx,
      ox + this.spaceX,
      oy + this.spaceY,
      this.spaceAngle,
      this.pulseAutoPilot || Math.hypot(this.input.moveX, this.input.moveY) > 0.08,
      0,
      this.upgrades.shipHullLevel,
      this.upgrades.shipEngineLevel,
      this.upgrades.shipPaint
    );

    this.renderParticlesAndText(ctx, ox, oy);

    // Off-screen Directional Planet Compass with Distances!
    for (const p of this.system.planets) {
      const worldPx = Math.cos(p.orbitAngle) * p.orbitRadius;
      const worldPy = Math.sin(p.orbitAngle) * p.orbitRadius;
      const screenX = ox + worldPx;
      const screenY = oy + worldPy;
      if (screenX < 14 || screenX > this.logicalW - 14 || screenY < 14 || screenY > this.logicalH - 14) {
        const dx = worldPx - this.spaceX;
        const dy = worldPy - this.spaceY;
        const dist = Math.hypot(dx, dy);
        const ang = Math.atan2(dy, dx);
        const rx = halfW - 24;
        const ry = halfH - 26;
        const ix = Math.round(halfW + Math.cos(ang) * Math.min(rx, ry));
        const iy = Math.round(halfH + Math.sin(ang) * Math.min(rx, ry));
        const isNavTarget = this.navTargetPlanetIndex === p.index;

        ctx.fillStyle = isNavTarget ? '#F59E0B' : p.palette.atmosphereColor;
        ctx.fillRect(ix - 2, iy - 2, isNavTarget ? 5 : 4, isNavTarget ? 5 : 4);
        if (isNavTarget || dist < 4200) {
          ctx.fillStyle = isNavTarget ? '#FDE047' : '#CBD5E1';
          ctx.font = '5px monospace';
          ctx.textAlign = 'center';
          const km = dist >= 1000 ? `${(dist / 1000).toFixed(1)}k` : `${Math.round(dist)}`;
          ctx.fillText(`${p.name.split(' ')[0]} ${km}`, ix, iy + 9);
        }
      }
    }

    // Crisp Pixel System Mini-Radar (top-right, clear of HUD & mobile thumbs)
    this.renderSpaceRadar(ctx);
  }

  private renderSpaceRadar(ctx: CanvasRenderingContext2D) {
    const rSize = 34;
    const cx = this.logicalW - rSize - 10;
    const cy = 54 + rSize;
    if (cy + rSize > this.logicalH - 20) return;

    const maxOrbit =
      (this.system.planets[this.system.planets.length - 1]?.orbitRadius || 6500) + 600;
    const scale = (rSize - 4) / maxOrbit;

    ctx.save();
    ctx.fillStyle = 'rgba(7, 10, 20, 0.78)';
    ctx.beginPath();
    ctx.arc(cx, cy, rSize, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Star center
    ctx.fillStyle = this.system.starHex;
    ctx.fillRect(cx - 2, cy - 2, 4, 4);

    // Station blip
    const stX = cx + Math.cos(this.stationAngle) * this.stationOrbitRadius * scale;
    const stY = cy + Math.sin(this.stationAngle) * this.stationOrbitRadius * scale;
    ctx.fillStyle = '#38BDF8';
    ctx.fillRect(Math.round(stX) - 1, Math.round(stY) - 1, 2, 2);

    // Planets on radar
    for (const p of this.system.planets) {
      const px = cx + Math.cos(p.orbitAngle) * p.orbitRadius * scale;
      const py = cy + Math.sin(p.orbitAngle) * p.orbitRadius * scale;
      ctx.fillStyle = p.palette.atmosphereColor;
      ctx.fillRect(Math.round(px) - 1, Math.round(py) - 1, 3, 3);
      if (this.navTargetPlanetIndex === p.index) {
        ctx.strokeStyle = '#FDE047';
        ctx.strokeRect(Math.round(px) - 3, Math.round(py) - 3, 6, 6);
      }
    }

    // Unlooted Anomalies
    ctx.fillStyle = '#F59E0B';
    for (const a of this.anomalies) {
      if (a.looted) continue;
      ctx.fillRect(Math.round(cx + a.x * scale), Math.round(cy + a.y * scale), 2, 2);
    }

    // Pirates
    ctx.fillStyle = '#EF4444';
    for (const pir of this.pirates) {
      ctx.fillRect(Math.round(cx + pir.x * scale), Math.round(cy + pir.y * scale), 2, 2);
    }

    // Player Ship blip
    const sx = cx + this.spaceX * scale;
    const sy = cy + this.spaceY * scale;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(Math.round(sx) - 1, Math.round(sy) - 1, 3, 3);

    ctx.restore();
  }

  private renderParticlesAndText(ctx: CanvasRenderingContext2D, ox: number, oy: number) {
    for (const p of this.particles) {
      ctx.fillStyle = p.color;
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillRect(Math.round(ox + p.x), Math.round(oy + p.y), p.size, p.size);
    }
    ctx.globalAlpha = 1;

    ctx.font = 'bold 6px monospace';
    ctx.textAlign = 'center';
    for (const ft of this.floatingTexts) {
      ctx.globalAlpha = Math.max(0, ft.life / ft.maxLife);
      ctx.fillStyle = '#070A14';
      ctx.fillText(ft.text, Math.round(ox + ft.x) + 1, Math.round(oy + ft.y) + 1);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, Math.round(ox + ft.x), Math.round(oy + ft.y));
    }
    ctx.globalAlpha = 1;
  }
}
