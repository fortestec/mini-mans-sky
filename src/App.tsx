import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CraftModal, CraftTab } from './components/CraftModal';
import { DirectionalScannerHud } from './components/DirectionalScannerHud';
import { GalaxyModal } from './components/GalaxyModal';
import { GameHud } from './components/GameHud';
import {
  InventorySheet,
  InventorySheetTab,
  NumericUpgradeKey,
  RESOURCE_SELL_PRICE,
  UPGRADE_RECIPES,
} from './components/InventorySheet';
import { PlanetBriefingModal } from './components/PlanetBriefingModal';
import { PlanetLandingOverlay } from './components/PlanetLandingOverlay';
import { SettingsModal } from './components/SettingsModal';
import { ShipDecorBar } from './components/ShipDecorBar';
import { SurfaceBuildBar } from './components/SurfaceBuildBar';
import { TitleScreen } from './components/TitleScreen';
import { TouchControls } from './components/TouchControls';
import { WeaponBar } from './components/WeaponBar';
import { audio } from './game/audio';
import {
  canAffordCraftCost,
  combineInventories,
  COMPONENT_RECIPES,
  CraftCost,
  deductCraftCostFromPools,
  DEFAULT_EQUIPMENT,
  getAccessoryDef,
  getMaxPlayerCargoCapacity,
  getMissingStationReqs,
  getOutfitDef,
  getStationDef,
  getToolDef,
  isStationType,
} from './game/crafting';
import { AstroEngine } from './game/engine';
import {
  DEFAULT_KEY_BINDINGS,
  GameSettings,
  getDefaultSettings,
  KeyActionId,
  loadGameSettings,
  saveGameSettings,
} from './game/settings';
import { canAffordDecor, getDecorMeta } from './game/shipInterior';
import {
  AccessoryId,
  DiscoveryEntry,
  EquipmentState,
  ExplorerStats,
  GameMode,
  HudSnapshot,
  Inventory,
  MachineType,
  OutfitId,
  PlacedShipDecor,
  PlacedSurfaceMachine,
  PlanetData,
  ResourceId,
  SaveState,
  ShipDecorType,
  ShipPaintId,
  ToolId,
  Upgrades,
  WeaponId,
  WeaponLoadout,
} from './game/types';
import {
  DEFAULT_WEAPONS,
  getWeaponDef,
  WEAPONS_CATALOG,
} from './game/weapons';
import {
  generateSectorSystems,
  getGalaxyInfo,
  getMaxCargoCapacity,
  getRequiredHyperdriveForStar,
  getTotalCargoUsed,
  getXpForNextLevel,
  RESOURCE_META,
  STAR_COLOR_META,
} from './game/worldGen';

const STORAGE_KEY = 'astropixel_save_v3';

const EMPTY_INVENTORY: Inventory = {
  carbon: 0,
  iron: 0,
  silicon: 0,
  ether: 0,
  thrusterFuel: 0,
  ancientCore: 0,
  warpFuel: 0,
  refinedAlloy: 0,
  synthFiber: 0,
  precisionCircuit: 0,
  armorWeave: 0,
  resonantCrystal: 0,
  units: 0,
};

const DEFAULT_PLAYER_INVENTORY: Inventory = {
  ...EMPTY_INVENTORY,
  carbon: 14,
  iron: 14,
  silicon: 6,
  ether: 4,
  units: 160,
};

const DEFAULT_SHIP_INVENTORY: Inventory = {
  ...EMPTY_INVENTORY,
  carbon: 10,
  iron: 8,
  silicon: 6,
  ether: 6,
  thrusterFuel: 1,
  warpFuel: 2,
};

const DEFAULT_UPGRADES: Upgrades = {
  miningLevel: 1,
  jetpackLevel: 1,
  scannerLevel: 1,
  shieldLevel: 1,
  shipHullLevel: 1,
  shipEngineLevel: 1,
  shipCargoLevel: 1,
  shipHyperdriveLevel: 1,
  shipPaint: 'pioneer',
};

const DEFAULT_STATS: ExplorerStats = {
  level: 1,
  xp: 0,
  totalJumps: 0,
  mobsDefeated: 0,
  bossesDefeated: 0,
  asteroidsMined: 0,
  galaxiesVisited: [0],
};

function getResourceUnitWeight(resource: ResourceId): number {
  if (resource === 'warpFuel') return 4;
  if (
    resource === 'thrusterFuel' ||
    resource === 'ancientCore' ||
    resource === 'refinedAlloy' ||
    resource === 'synthFiber' ||
    resource === 'precisionCircuit' ||
    resource === 'armorWeave' ||
    resource === 'resonantCrystal'
  ) {
    return 2;
  }
  return 1;
}

function loadSavedState(): SaveState | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SaveState>;
    if (!parsed || typeof parsed.galaxySeed !== 'string') return null;
    const savedMode: 'SURFACE' | 'SPACE' | 'SHIP_INTERIOR' =
      parsed.mode === 'SPACE'
        ? 'SPACE'
        : parsed.mode === 'SHIP_INTERIOR'
          ? 'SHIP_INTERIOR'
          : 'SURFACE';
    const savedWeapons: WeaponLoadout = {
      equipped: parsed.weapons?.equipped || 'pulse_laser',
      levels: {
        ...DEFAULT_WEAPONS.levels,
        ...(parsed.weapons?.levels || {}),
      },
    };
    if ((savedWeapons.levels[savedWeapons.equipped] || 0) <= 0) {
      savedWeapons.equipped = 'pulse_laser';
    }
    const savedEquipment: EquipmentState = {
      equippedOutfit: parsed.equipment?.equippedOutfit || DEFAULT_EQUIPMENT.equippedOutfit,
      unlockedOutfits: Array.isArray(parsed.equipment?.unlockedOutfits)
        ? parsed.equipment.unlockedOutfits
        : [...DEFAULT_EQUIPMENT.unlockedOutfits],
      equippedTool: parsed.equipment?.equippedTool || DEFAULT_EQUIPMENT.equippedTool,
      unlockedTools: Array.isArray(parsed.equipment?.unlockedTools)
        ? parsed.equipment.unlockedTools
        : [...DEFAULT_EQUIPMENT.unlockedTools],
      equippedAccessories: Array.isArray(parsed.equipment?.equippedAccessories)
        ? parsed.equipment.equippedAccessories.slice(0, 2)
        : [],
      unlockedAccessories: Array.isArray(parsed.equipment?.unlockedAccessories)
        ? parsed.equipment.unlockedAccessories
        : [],
    };
    const savedPlayerInv: Inventory = {
      ...EMPTY_INVENTORY,
      ...(parsed.inventory || DEFAULT_PLAYER_INVENTORY),
    };
    const savedShipInv: Inventory = parsed.shipInventory
      ? { ...EMPTY_INVENTORY, ...parsed.shipInventory, units: 0 }
      : { ...EMPTY_INVENTORY };

    return {
      galaxySeed: parsed.galaxySeed,
      galaxyIndex: parsed.galaxyIndex || 0,
      sectorX: parsed.sectorX || 0,
      sectorY: parsed.sectorY || 0,
      currentSystemIndex: parsed.currentSystemIndex || 0,
      currentPlanetIndex: parsed.currentPlanetIndex || 0,
      mode: savedMode,
      shipFuel: typeof parsed.shipFuel === 'number' ? parsed.shipFuel : 55,
      shipDecorations: Array.isArray(parsed.shipDecorations) ? parsed.shipDecorations : [],
      surfaceMachines: Array.isArray(parsed.surfaceMachines) ? parsed.surfaceMachines : [],
      weapons: savedWeapons,
      equipment: savedEquipment,
      inventory: savedPlayerInv,
      shipInventory: savedShipInv,
      upgrades: { ...DEFAULT_UPGRADES, ...(parsed.upgrades || {}) },
      discoveries: parsed.discoveries || [],
      discoveredPlanetIds: parsed.discoveredPlanetIds || [],
      minedPropIds: parsed.minedPropIds || [],
      stats: {
        ...DEFAULT_STATS,
        ...(parsed.stats || {}),
        level:
          typeof parsed.stats?.level === 'number' &&
          Number.isFinite(parsed.stats.level) &&
          parsed.stats.level >= 1
            ? Math.floor(parsed.stats.level)
            : 1,
        xp:
          typeof parsed.stats?.xp === 'number' &&
          Number.isFinite(parsed.stats.xp) &&
          parsed.stats.xp >= 0
            ? Math.floor(parsed.stats.xp)
            : 0,
      },
    };
  } catch {
    return null;
  }
}

export default function App() {
  const initialSave = useMemo(() => loadSavedState(), []);

  const [hasSavedGame, setHasSavedGame] = useState<boolean>(initialSave !== null);
  const [galaxySeed, setGalaxySeed] = useState<string>(initialSave?.galaxySeed || 'ASTRO-2026');
  const [galaxyIndex, setGalaxyIndex] = useState<number>(initialSave?.galaxyIndex || 0);
  const [sectorX, setSectorX] = useState<number>(initialSave?.sectorX || 0);
  const [sectorY, setSectorY] = useState<number>(initialSave?.sectorY || 0);
  const [currentSystemIndex, setCurrentSystemIndex] = useState<number>(
    initialSave?.currentSystemIndex || 0
  );
  const [currentPlanetIndex, setCurrentPlanetIndex] = useState<number>(
    initialSave?.currentPlanetIndex || 0
  );
  const [mode, setMode] = useState<GameMode>('TITLE');
  const [shipFuel, setShipFuel] = useState<number>(initialSave?.shipFuel ?? 55);
  const [shipDecorations, setShipDecorations] = useState<PlacedShipDecor[]>(
    initialSave?.shipDecorations || []
  );
  const [surfaceMachines, setSurfaceMachines] = useState<PlacedSurfaceMachine[]>(
    initialSave?.surfaceMachines || []
  );
  const [weapons, setWeapons] = useState<WeaponLoadout>(
    initialSave?.weapons || {
      equipped: DEFAULT_WEAPONS.equipped,
      levels: { ...DEFAULT_WEAPONS.levels },
    }
  );
  const [equipment, setEquipment] = useState<EquipmentState>(
    initialSave?.equipment || {
      ...DEFAULT_EQUIPMENT,
      unlockedOutfits: [...DEFAULT_EQUIPMENT.unlockedOutfits],
      unlockedTools: [...DEFAULT_EQUIPMENT.unlockedTools],
      unlockedAccessories: [...DEFAULT_EQUIPMENT.unlockedAccessories],
      equippedAccessories: [...DEFAULT_EQUIPMENT.equippedAccessories],
    }
  );
  const [playerInventory, setPlayerInventory] = useState<Inventory>(
    initialSave?.inventory || { ...DEFAULT_PLAYER_INVENTORY }
  );
  const [shipInventory, setShipInventory] = useState<Inventory>(
    initialSave?.shipInventory || { ...DEFAULT_SHIP_INVENTORY }
  );
  const [upgrades, setUpgrades] = useState<Upgrades>(
    initialSave?.upgrades || { ...DEFAULT_UPGRADES }
  );
  const [discoveries, setDiscoveries] = useState<DiscoveryEntry[]>(
    initialSave?.discoveries || []
  );
  const [minedPropIds, setMinedPropIds] = useState<string[]>(
    initialSave?.minedPropIds || []
  );
  const [stats, setStats] = useState<ExplorerStats>(
    initialSave?.stats || { ...DEFAULT_STATS }
  );

  // Ship Interior Decoration State
  const [decorMode, setDecorMode] = useState<boolean>(false);
  const [selectedDecorType, setSelectedDecorType] = useState<ShipDecorType>('basic_bench');
  const [decorRemoveMode, setDecorRemoveMode] = useState<boolean>(false);

  // Outdoor Surface Machine Build State
  const [surfaceBuildMode, setSurfaceBuildMode] = useState<boolean>(false);
  const [selectedSurfaceMachine, setSelectedSurfaceMachine] = useState<MachineType>('basic_bench');
  const [activeMachine, setActiveMachine] = useState<MachineType | null>(null);
  const [craftInitialTab, setCraftInitialTab] = useState<CraftTab>('stations');

  // UI overlays & Persistent Settings
  const [activeModal, setActiveModal] = useState<
    | null
    | 'galaxy'
    | 'craft'
    | 'inventory'
    | 'weapons'
    | 'ship'
    | 'suit'
    | 'station'
    | 'briefing'
    | 'settings'
  >(null);
  const [settings, setSettings] = useState<GameSettings>(() => loadGameSettings());
  const settingsRef = useRef<GameSettings>(settings);
  settingsRef.current = settings;

  const [activeHotbarSlot, setActiveHotbarSlot] = useState<number>(() => {
    const idx = WEAPONS_CATALOG.findIndex((w) => w.id === (initialSave?.weapons?.equipped || 'pulse_laser'));
    return idx >= 0 ? idx + 1 : 1;
  });
  const activeHotbarSlotRef = useRef<number>(activeHotbarSlot);
  activeHotbarSlotRef.current = activeHotbarSlot;
  const [hotbarScrollHint, setHotbarScrollHint] = useState<string | null>(null);
  const hotbarHintTimerRef = useRef<number | null>(null);
  const lastWheelTimeRef = useRef<number>(0);

  const showHotbarHint = useCallback((text: string) => {
    setHotbarScrollHint(text);
    if (hotbarHintTimerRef.current) window.clearTimeout(hotbarHintTimerRef.current);
    hotbarHintTimerRef.current = window.setTimeout(() => {
      setHotbarScrollHint(null);
      hotbarHintTimerRef.current = null;
    }, 2000);
  }, []);

  const updateSettings = useCallback((patch: Partial<GameSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleRebindKey = useCallback((action: KeyActionId, code: string) => {
    setSettings((prev) => ({
      ...prev,
      keyBindings: {
        ...prev.keyBindings,
        [action]: code,
      },
    }));
  }, []);

  const handleResetKeyBindings = useCallback(() => {
    setSettings((prev) => ({
      ...prev,
      keyBindings: { ...DEFAULT_KEY_BINDINGS },
    }));
  }, []);

  const handleResetAllSettings = useCallback(() => {
    setSettings(getDefaultSettings());
  }, []);

  const [toast, setToast] = useState<string | null>(null);
  const toastTimeoutRef = useRef<number | null>(null);
  const [landingOverlayPlanet, setLandingOverlayPlanet] = useState<PlanetData | null>(null);
  const [landingOverlayVisible, setLandingOverlayVisible] = useState<boolean>(false);
  const landingFadeTimerRef = useRef<number | null>(null);
  const landingClearTimerRef = useRef<number | null>(null);

  const dismissLandingOverlay = useCallback(() => {
    if (landingFadeTimerRef.current) {
      window.clearTimeout(landingFadeTimerRef.current);
      landingFadeTimerRef.current = null;
    }
    if (landingClearTimerRef.current) {
      window.clearTimeout(landingClearTimerRef.current);
      landingClearTimerRef.current = null;
    }
    setLandingOverlayVisible(false);
    setLandingOverlayPlanet(null);
  }, []);

  const triggerLandingOverlay = useCallback((planet: PlanetData) => {
    if (!settingsRef.current.showLandingOverlay) return;
    if (landingFadeTimerRef.current) window.clearTimeout(landingFadeTimerRef.current);
    if (landingClearTimerRef.current) window.clearTimeout(landingClearTimerRef.current);
    setLandingOverlayPlanet(planet);
    setLandingOverlayVisible(true);
    landingFadeTimerRef.current = window.setTimeout(() => {
      setLandingOverlayVisible(false);
      landingFadeTimerRef.current = null;
    }, 7000);
    landingClearTimerRef.current = window.setTimeout(() => {
      setLandingOverlayPlanet(null);
      landingClearTimerRef.current = null;
    }, 7600);
  }, []);

  // Sync settings to localStorage, audio engine & camera zoom
  useEffect(() => {
    saveGameSettings(settings);
    audio.setMuted(settings.muted);
    audio.setVolume(settings.sfxVolume);
    engineRef.current?.setUserZoom(settings.cameraZoom);
  }, [settings]);

  useEffect(() => {
    if (
      mode === 'SPACE' ||
      mode === 'TITLE' ||
      mode === 'ANIM_TAKEOFF' ||
      mode === 'ANIM_WARP' ||
      activeModal === 'briefing'
    ) {
      dismissLandingOverlay();
    }
  }, [mode, activeModal, dismissLandingOverlay]);

  useEffect(() => {
    return () => {
      if (landingFadeTimerRef.current) window.clearTimeout(landingFadeTimerRef.current);
      if (landingClearTimerRef.current) window.clearTimeout(landingClearTimerRef.current);
      if (hotbarHintTimerRef.current) window.clearTimeout(hotbarHintTimerRef.current);
    };
  }, []);

  const currentGalaxy = useMemo(
    () => getGalaxyInfo(galaxySeed, galaxyIndex),
    [galaxySeed, galaxyIndex]
  );
  const systems = useMemo(
    () => generateSectorSystems(galaxySeed, galaxyIndex, sectorX, sectorY),
    [galaxySeed, galaxyIndex, sectorX, sectorY]
  );
  const currentSystem = systems[currentSystemIndex] || systems[0];
  const currentPlanet = currentSystem.planets[currentPlanetIndex] || currentSystem.planets[0];
  const currentSystemRef = useRef(currentSystem);
  currentSystemRef.current = currentSystem;
  const currentPlanetRef = useRef(currentPlanet);
  currentPlanetRef.current = currentPlanet;

  const [hud, setHud] = useState<HudSnapshot>({
    mode: 'TITLE',
    galaxyName: currentGalaxy.name,
    galaxyIndex: currentGalaxy.index,
    sectorLabel: `Setor [${sectorX}, ${sectorY}]`,
    systemName: currentSystem.name,
    starColor: currentSystem.starColor,
    starHex: currentSystem.starHex,
    securityLevel: currentSystem.securityLevel,
    economyType: currentSystem.economyType,
    planetName: currentPlanet.name,
    zoneSubtitle: `${currentPlanet.biomeLabel} · ${currentPlanet.temperatureC}°C`,
    biomeLabel: currentPlanet.biomeLabel,
    hazardLevel: currentPlanet.hazardLevel,
    temperatureC: currentPlanet.temperatureC,
    currentTempC: currentPlanet.temperatureC,
    weatherPhase: 'calm',
    weatherEventName: currentPlanet.weatherEvent.name,
    weatherIntensity: 0,
    weatherAlert: null,
    activeWeatherEffects: [],
    isSheltered: false,
    landingStatus: null,
    equippedWeapon: weapons.equipped,
    atmospherePhaseLabel: null,
    altitudeKm: null,
    shipFuel: initialSave?.shipFuel ?? 55,
    shipEngineRunning: false,
    shipIgnitionProgress: 0,
    landmarkCelebration: null,
    playerTileX: 0,
    playerTileY: 2,
    elevationLevel: 1,
    shield: 100,
    maxShield: 100,
    jetpack: 100,
    maxJetpack: 100,
    shipSpeedLabel: '0 u/s',
    pulseActive: false,
    navTargetName: null,
    navTargetDist: null,
    transitionBanner: null,
    contextAction: null,
    secondaryAction: null,
    scanCooldown: 0,
    directionalScan: {
      active: false,
      filter: 'all',
      aimBearingLabel: 'Sul',
      aimDeg: 180,
      lockedTarget: null,
      targetsInCone: 0,
      offAxisHint: null,
    },
    fps: 60,
    cameraZoom: 1,
    nearShip: true,
    shipDistanceTiles: 3,
  });

  // Built crafting stations across cabin + planets (unlocks Tier 2/3 prerequisites)
  const builtStations = useMemo(() => {
    const set = new Set<MachineType>();
    for (const d of shipDecorations) {
      if (isStationType(d.type)) set.add(d.type);
    }
    for (const sm of surfaceMachines) {
      set.add(sm.type);
    }
    return set;
  }, [shipDecorations, surfaceMachines]);

  // Combined inventory accessible to player right now (Backpack only when distant; Backpack + Ship when near ship)
  const accessibleInventory = useMemo(
    () => combineInventories(playerInventory, hud.nearShip ? shipInventory : null),
    [playerInventory, shipInventory, hud.nearShip]
  );

  // Refs so Engine callbacks always see fresh state!
  const playerInvRef = useRef<Inventory>(playerInventory);
  playerInvRef.current = playerInventory;
  const shipInvRef = useRef<Inventory>(shipInventory);
  shipInvRef.current = shipInventory;
  const nearShipRef = useRef<boolean>(hud.nearShip);
  nearShipRef.current = hud.nearShip;
  const upgradesRef = useRef<Upgrades>(upgrades);
  upgradesRef.current = upgrades;
  const equipmentRef = useRef<EquipmentState>(equipment);
  equipmentRef.current = equipment;
  const shipDecorationsRef = useRef<PlacedShipDecor[]>(shipDecorations);
  shipDecorationsRef.current = shipDecorations;
  const surfaceMachinesRef = useRef<PlacedSurfaceMachine[]>(surfaceMachines);
  surfaceMachinesRef.current = surfaceMachines;
  const builtStationsRef = useRef<Set<MachineType>>(builtStations);
  builtStationsRef.current = builtStations;
  const weaponsRef = useRef<WeaponLoadout>(weapons);
  weaponsRef.current = weapons;
  const decorModeRef = useRef<boolean>(decorMode);
  decorModeRef.current = decorMode;
  const selectedDecorTypeRef = useRef<ShipDecorType>(selectedDecorType);
  selectedDecorTypeRef.current = selectedDecorType;
  const decorRemoveModeRef = useRef<boolean>(decorRemoveMode);
  decorRemoveModeRef.current = decorRemoveMode;
  const surfaceBuildModeRef = useRef<boolean>(surfaceBuildMode);
  surfaceBuildModeRef.current = surfaceBuildMode;
  const selectedSurfaceMachineRef = useRef<MachineType>(selectedSurfaceMachine);
  selectedSurfaceMachineRef.current = selectedSurfaceMachine;
  const statsRef = useRef<ExplorerStats>(stats);
  statsRef.current = stats;
  const prevLevelRef = useRef<number>(stats.level);
  const discoveredIdsRef = useRef<Set<string>>(new Set(discoveries.map((d) => d.id)));
  discoveredIdsRef.current = new Set(discoveries.map((d) => d.id));

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<AstroEngine | null>(null);
  const keysRef = useRef<Set<string>>(new Set());
  const joyVecRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const touchMineRef = useRef<boolean>(false);
  const touchJetRef = useRef<boolean>(false);
  const hotbarActionsRef = useRef<{
    rechargeShield: () => void;
    refuelShip: () => void;
    toggleBuildOrCraft: () => void;
    openWeaponsCraft: () => void;
    activateSlot: (slot: number) => void;
  }>({
    rechargeShield: () => {},
    refuelShip: () => {},
    toggleBuildOrCraft: () => {},
    openWeaponsCraft: () => {},
    activateSlot: () => {},
  });

  const discoveredIdSet = useMemo(
    () => new Set(discoveries.map((d) => d.id)),
    [discoveries]
  );

  // Connected stations (nearby surface stations + ship cabin stations if near ship/inside + interacted station)
  const connectedStations = useMemo(() => {
    const set = new Set<MachineType>();
    if (activeMachine) set.add(activeMachine);
    const nearby = engineRef.current?.getNearbyStationTypes() || [];
    for (const s of nearby) set.add(s);
    return set;
    // Recompute when modal opens, player moves near ship, or stations change
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeMachine, activeModal, hud.nearShip, hud.playerTileX, hud.playerTileY, builtStations]);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimeoutRef.current) window.clearTimeout(toastTimeoutRef.current);
    toastTimeoutRef.current = window.setTimeout(() => setToast(null), 3600);
  }, []);

  const grantXp = useCallback((amount: number) => {
    if (amount <= 0) return;
    setStats((prev) => {
      let nextLevel = Math.max(1, prev.level || 1);
      let nextXp = Math.max(0, prev.xp || 0) + Math.round(amount);
      while (nextXp >= getXpForNextLevel(nextLevel)) {
        nextXp -= getXpForNextLevel(nextLevel);
        nextLevel += 1;
      }
      return { ...prev, level: nextLevel, xp: nextXp };
    });
  }, []);

  // Sync player level passive shield bonus (+4 Max Shield / level) & play level-up celebration
  useEffect(() => {
    engineRef.current?.setPlayerLevel(stats.level);
    if (stats.level > prevLevelRef.current) {
      audio.playLandmarkDiscovery(false);
      showToast(
        `Subiu para Nível ${stats.level}! Bônus passivo: +4 Escudo Máximo (+${(stats.level - 1) * 4} total).`
      );
    }
    prevLevelRef.current = stats.level;
  }, [stats.level, showToast]);

  const deductAccessibleCost = useCallback((cost: CraftCost): boolean => {
    const res = deductCraftCostFromPools(
      playerInvRef.current,
      shipInvRef.current,
      nearShipRef.current,
      cost
    );
    if (!res.ok) return false;
    setPlayerInventory(res.nextPlayer);
    setShipInventory(res.nextShip);
    return true;
  }, []);

  // Automatically close build/decor modes if player switches modes
  useEffect(() => {
    if (mode !== 'SHIP_INTERIOR' && decorMode) {
      setDecorMode(false);
      setDecorRemoveMode(false);
    }
    if (mode !== 'SURFACE' && surfaceBuildMode) {
      setSurfaceBuildMode(false);
    }
  }, [mode, decorMode, surfaceBuildMode]);

  // Sync decorations, outdoor machines, weapons, equipment & build modes to Engine
  useEffect(() => {
    engineRef.current?.setShipDecorations(shipDecorations);
  }, [shipDecorations]);

  useEffect(() => {
    engineRef.current?.setSurfaceMachines(surfaceMachines);
  }, [surfaceMachines]);

  useEffect(() => {
    engineRef.current?.setWeapons(weapons);
  }, [weapons]);

  useEffect(() => {
    engineRef.current?.setEquipment(equipment);
  }, [equipment]);

  useEffect(() => {
    engineRef.current?.setDecorState(decorMode, selectedDecorType, decorRemoveMode);
  }, [decorMode, selectedDecorType, decorRemoveMode]);

  useEffect(() => {
    engineRef.current?.setSurfaceBuildState(surfaceBuildMode, selectedSurfaceMachine);
  }, [surfaceBuildMode, selectedSurfaceMachine]);

  // Persist save state to localStorage
  useEffect(() => {
    if (mode === 'TITLE') return;
    const saveMode: 'SURFACE' | 'SPACE' | 'SHIP_INTERIOR' =
      mode === 'SPACE' || mode === 'ANIM_WARP'
        ? 'SPACE'
        : mode === 'SHIP_INTERIOR'
          ? 'SHIP_INTERIOR'
          : 'SURFACE';
    const payload: SaveState = {
      galaxySeed,
      galaxyIndex,
      sectorX,
      sectorY,
      currentSystemIndex,
      currentPlanetIndex,
      mode: saveMode,
      shipFuel,
      shipDecorations,
      surfaceMachines,
      weapons,
      equipment,
      inventory: playerInventory,
      shipInventory,
      upgrades,
      discoveries,
      discoveredPlanetIds: discoveries
        .filter((d) => d.category === 'planet')
        .map((d) => d.id),
      minedPropIds: minedPropIds.slice(-400),
      stats,
    };
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
      setHasSavedGame(true);
    } catch {
      // ignore storage quota errors
    }
  }, [
    mode,
    galaxySeed,
    galaxyIndex,
    sectorX,
    sectorY,
    currentSystemIndex,
    currentPlanetIndex,
    shipFuel,
    shipDecorations,
    surfaceMachines,
    weapons,
    equipment,
    playerInventory,
    shipInventory,
    upgrades,
    discoveries,
    minedPropIds,
    stats,
  ]);

  // Mount crisp 2D Pixel Art Engine once
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const engine = new AstroEngine(
      canvas,
      currentGalaxy,
      currentSystem,
      currentPlanetIndex,
      upgrades,
      new Set(minedPropIds),
      discoveredIdSet,
      {
        onCollectResource: (resource: ResourceId, amount: number, target: 'player' | 'ship' = 'player') => {
          const unitWeight = getResourceUnitWeight(resource);
          const alwaysAccept = resource === 'warpFuel' || resource === 'ancientCore';

          if (target === 'ship') {
            const curShip = shipInvRef.current;
            const maxShip = getMaxCargoCapacity(upgradesRef.current.shipCargoLevel);
            const freeShip = Math.max(0, maxShip - getTotalCargoUsed(curShip));
            if (!alwaysAccept && freeShip < unitWeight) {
              showToast('Porão da nave cheio! Venda excedentes ou expanda o Porão.');
              return false;
            }
            const allowed = alwaysAccept
              ? amount
              : Math.min(amount, Math.floor(freeShip / unitWeight));
            if (allowed <= 0) return false;
            setShipInventory((prev) => ({
              ...prev,
              [resource]: prev[resource] + allowed,
            }));
            return true;
          }

          // Collect on foot -> Player Backpack first; overflow into Ship Cargo ONLY if near ship!
          const curPlayer = playerInvRef.current;
          const maxPlayer = getMaxPlayerCargoCapacity(equipmentRef.current);
          const freePlayer = Math.max(0, maxPlayer - getTotalCargoUsed(curPlayer));
          const toPlayer = alwaysAccept
            ? amount
            : Math.min(amount, Math.floor(freePlayer / unitWeight));

          let toShip = 0;
          const remainder = amount - toPlayer;
          if (remainder > 0 && nearShipRef.current) {
            const curShip = shipInvRef.current;
            const maxShip = getMaxCargoCapacity(upgradesRef.current.shipCargoLevel);
            const freeShip = Math.max(0, maxShip - getTotalCargoUsed(curShip));
            toShip = Math.min(remainder, Math.floor(freeShip / unitWeight));
          }

          if (toPlayer <= 0 && toShip <= 0) {
            showToast(
              nearShipRef.current
                ? 'Mochila e Porão da Nave cheios! Venda itens no Inventário.'
                : 'Mochila cheia! Volte até a nave para guardar itens no Porão.'
            );
            return false;
          }

          if (toPlayer > 0) {
            setPlayerInventory((prev) => ({
              ...prev,
              [resource]: prev[resource] + toPlayer,
            }));
          }
          if (toShip > 0) {
            setShipInventory((prev) => ({
              ...prev,
              [resource]: prev[resource] + toShip,
            }));
          }
          return true;
        },
        onAddUnits: (amount: number) => {
          setPlayerInventory((prev) => ({
            ...prev,
            units: prev.units + amount,
          }));
        },
        onConsumeThrusterFuel: () => {
          if (shipInvRef.current.thrusterFuel >= 1) {
            setShipInventory((prev) => ({
              ...prev,
              thrusterFuel: Math.max(0, prev.thrusterFuel - 1),
            }));
            return true;
          }
          if (playerInvRef.current.thrusterFuel >= 1) {
            setPlayerInventory((prev) => ({
              ...prev,
              thrusterFuel: Math.max(0, prev.thrusterFuel - 1),
            }));
            return true;
          }
          return false;
        },
        onShipFuelChange: (nextFuel: number) => {
          setShipFuel(nextFuel);
        },
        onPropMined: (propId: string, kind, resource) => {
          setMinedPropIds((prev) => [...prev, propId]);
          const xpGain =
            kind === 'crystal' || resource === 'ether' ? 14 : kind === 'mineral' ? 9 : 6;
          grantXp(xpGain);
        },
        onDiscovery: (entry: DiscoveryEntry) => {
          if (discoveredIdsRef.current.has(entry.id)) return;
          discoveredIdsRef.current.add(entry.id);
          setDiscoveries((prev) => {
            if (prev.some((d) => d.id === entry.id)) return prev;
            return [entry, ...prev];
          });
          setPlayerInventory((prev) => ({
            ...prev,
            units: prev.units + entry.reward,
          }));
          const xpByCategory: Record<DiscoveryEntry['category'], number> = {
            flora: 30,
            weather: 35,
            fauna: 35,
            hostile: 40,
            planet: 45,
            monolith: 55,
            dungeon: 60,
            galaxy: 60,
          };
          const xpGain = xpByCategory[entry.category] ?? 35;
          grantXp(xpGain);
          showToast(`Descoberta: ${entry.name} (+${entry.reward} U · +${xpGain} XP)`);
        },
        onStatEvent: (kind) => {
          setStats((prev) => {
            const xpGain =
              kind === 'boss' ? 120 : kind === 'mob' ? 20 : kind === 'asteroid' ? 12 : 0;
            let nextLevel = Math.max(1, prev.level || 1);
            let nextXp = Math.max(0, prev.xp || 0) + xpGain;
            while (nextXp >= getXpForNextLevel(nextLevel)) {
              nextXp -= getXpForNextLevel(nextLevel);
              nextLevel += 1;
            }
            return {
              ...prev,
              level: nextLevel,
              xp: nextXp,
              totalJumps: prev.totalJumps + (kind === 'jump' ? 1 : 0),
              mobsDefeated: prev.mobsDefeated + (kind === 'mob' || kind === 'boss' ? 1 : 0),
              bossesDefeated: prev.bossesDefeated + (kind === 'boss' ? 1 : 0),
              asteroidsMined: prev.asteroidsMined + (kind === 'asteroid' ? 1 : 0),
            };
          });
        },
        onPlayerDeath: (inSpace: boolean) => {
          // Light death penalty: NEVER loses backpack, ship cargo, weapons or equipment!
          const sys = currentSystemRef.current;
          const sec = sys.securityLevel;
          const unitRate = sec === 'lawless' ? 0.15 : sec === 'contested' ? 0.1 : 0.05;
          const unitCap = sec === 'lawless' ? 260 : sec === 'contested' ? 160 : 80;
          const xpRate = sec === 'lawless' ? 0.2 : sec === 'contested' ? 0.15 : 0.1;
          const xpCap = sec === 'lawless' ? 85 : sec === 'contested' ? 55 : 30;

          const curUnits = Math.max(0, playerInvRef.current.units);
          const unitsLost = Math.min(curUnits, unitCap, Math.round(curUnits * unitRate));
          const curXp = Math.max(0, statsRef.current.xp);
          const xpLost = Math.min(curXp, xpCap, Math.round(curXp * xpRate));

          if (unitsLost > 0) {
            setPlayerInventory((prev) => ({
              ...prev,
              units: Math.max(0, prev.units - unitsLost),
            }));
          }
          if (xpLost > 0) {
            setStats((prev) => ({
              ...prev,
              xp: Math.max(0, prev.xp - xpLost),
            }));
          }
          const secLabel = STAR_COLOR_META[sys.starColor].securityLabel;
          const destLabel = inSpace ? 'a Estação Orbital' : 'sua nave';
          showToast(
            `Resgate para ${destLabel} (${secLabel}): -${xpLost} XP e -${unitsLost} U. Todos os itens preservados!`
          );
        },
        onModeChange: (nextMode, nextPlanetIdx) => {
          setMode(nextMode);
          setCurrentPlanetIndex(nextPlanetIdx);
        },
        onSystemArrived: (nextGalIdx, nextSx, nextSy, nextSysIdx, nextPlanetIdx) => {
          setGalaxyIndex(nextGalIdx);
          setSectorX(nextSx);
          setSectorY(nextSy);
          setCurrentSystemIndex(nextSysIdx);
          setCurrentPlanetIndex(nextPlanetIdx);
          setStats((prev) => ({
            ...prev,
            galaxiesVisited: prev.galaxiesVisited.includes(nextGalIdx)
              ? prev.galaxiesVisited
              : [...prev.galaxiesVisited, nextGalIdx],
          }));
        },
        onPlanetLanded: () => {
          triggerLandingOverlay(currentPlanetRef.current);
        },
        onOpenStation: () => {
          setActiveMachine(null);
          setActiveModal('station');
          showToast('Estação Orbital: Escudos recarregados! Use suas bancadas para evoluir.');
        },
        onOpenShipHangar: () => {
          setActiveMachine(null);
          setActiveModal('ship');
        },
        onOpenMachine: (machine: MachineType) => {
          setActiveMachine(machine);
          audio.playPickup();
          if (machine === 'suit_forge') {
            setActiveModal('suit');
          } else if (machine === 'ship_yard') {
            setActiveModal('ship');
          } else {
            const tabMap: Record<MachineType, CraftTab> = {
              basic_bench: 'components',
              tool_bench: 'tools',
              tailor_bench: 'outfits',
              accessory_bench: 'accessories',
              weapon_bench: 'weapons',
              suit_forge: 'stations',
              ship_yard: 'stations',
            };
            setCraftInitialTab(tabMap[machine] || 'components');
            setActiveModal('craft');
          }
        },
        onOpenInventory: () => {
          setActiveMachine(null);
          setActiveModal('inventory');
        },
        onOpenGalaxy: () => {
          setActiveMachine(null);
          setActiveModal('galaxy');
        },
        onSurfaceBuildTap: (tx, ty, canPlace, reason) => {
          if (!surfaceBuildModeRef.current) return;
          if (!canPlace) {
            showToast(reason || 'Local inválido para construir.');
            audio.playEngineFail();
            return;
          }
          const def = getStationDef(selectedSurfaceMachineRef.current);
          const missingReqs = getMissingStationReqs(def.type, builtStationsRef.current);
          if (missingReqs.length > 0) {
            showToast(
              `Bloqueada! Construa primeiro: ${missingReqs.map((r) => getStationDef(r).name).join(' + ')}.`
            );
            audio.playEngineFail();
            return;
          }
          const pool = combineInventories(
            playerInvRef.current,
            nearShipRef.current ? shipInvRef.current : null
          );
          if (!canAffordCraftCost(pool, def.cost)) {
            showToast(`Materiais insuficientes para construir ${def.name}!`);
            audio.playEngineFail();
            return;
          }
          if (!deductAccessibleCost(def.cost)) return;

          const created: PlacedSurfaceMachine = {
            id: `mach_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            planetId: currentPlanetRef.current.id,
            type: def.type,
            tx,
            ty,
          };
          setSurfaceMachines((prev) => [...prev, created]);
          setSurfaceBuildMode(false);
          grantXp(10);
          audio.playDecorPlace();
          showToast(`${def.name} construída! (+10 XP) Aproxime-se e pressione [F] ou [K].`);
        },
        onDecorTileTap: (tx, ty, canPlace, existingDecor) => {
          if (!decorModeRef.current) return;

          if (decorRemoveModeRef.current) {
            if (!existingDecor) {
              showToast('Nenhum móvel neste ladrilho para remover.');
              return;
            }
            const meta = getDecorMeta(existingDecor.type);
            setShipDecorations((prev) => prev.filter((d) => d.id !== existingDecor.id));
            setShipInventory((prev) => ({
              ...prev,
              carbon: prev.carbon + (meta.cost.carbon || 0),
              iron: prev.iron + (meta.cost.iron || 0),
              silicon: prev.silicon + (meta.cost.silicon || 0),
              ether: prev.ether + (meta.cost.ether || 0),
              ancientCore: prev.ancientCore + (meta.cost.ancientCore || 0),
              refinedAlloy: prev.refinedAlloy + (meta.cost.refinedAlloy || 0),
              synthFiber: prev.synthFiber + (meta.cost.synthFiber || 0),
              precisionCircuit: prev.precisionCircuit + (meta.cost.precisionCircuit || 0),
              armorWeave: prev.armorWeave + (meta.cost.armorWeave || 0),
              resonantCrystal: prev.resonantCrystal + (meta.cost.resonantCrystal || 0),
            }));
            if (meta.cost.units) {
              setPlayerInventory((prev) => ({
                ...prev,
                units: prev.units + (meta.cost.units || 0),
              }));
            }
            audio.playDecorPlace();
            showToast(`${meta.name} removido (100% reembolsado no Porão).`);
            return;
          }

          if (!canPlace) {
            showToast('Espaço ocupado ou bloqueado pela passagem da cabine.');
            audio.playEngineFail();
            return;
          }

          const meta = getDecorMeta(selectedDecorTypeRef.current);
          if (meta.stationType) {
            const missingReqs = getMissingStationReqs(meta.stationType, builtStationsRef.current);
            if (missingReqs.length > 0) {
              showToast(
                `Bloqueada! Construa primeiro: ${missingReqs.map((r) => getStationDef(r).name).join(' + ')}.`
              );
              audio.playEngineFail();
              return;
            }
          }

          const pool = combineInventories(playerInvRef.current, shipInvRef.current);
          if (!canAffordDecor(pool, meta)) {
            showToast(`Materiais insuficientes para ${meta.name}!`);
            audio.playEngineFail();
            return;
          }

          if (!deductAccessibleCost(meta.cost)) return;
          const newItem: PlacedShipDecor = {
            id: `decor_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            type: meta.type,
            tx,
            ty,
          };
          setShipDecorations((prev) => [...prev, newItem]);
          grantXp(10);
          audio.playDecorPlace();
          showToast(`${meta.name} instalado na cabine! (+10 XP)`);
        },
        onHudUpdate: (snapshot) => {
          setHud(snapshot);
        },
        onToast: showToast,
      }
    );

    engine.setShipFuel(shipFuel);
    engine.setShipDecorations(shipDecorationsRef.current);
    engine.setSurfaceMachines(surfaceMachinesRef.current);
    engine.setWeapons(weaponsRef.current);
    engine.setEquipment(equipmentRef.current);
    engine.setPlayerLevel(statsRef.current.level);
    engine.setUserZoom(settingsRef.current.cameraZoom);
    engineRef.current = engine;
    engine.start();

    const handleResize = () => engine.resize();
    window.addEventListener('resize', handleResize);
    window.addEventListener('orientationchange', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('orientationchange', handleResize);
      engine.stop();
      engineRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    engineRef.current?.updateUpgrades(upgrades);
  }, [upgrades]);

  // Minecraft-style mouse wheel scrolling across Hotbar slots (1–9 or 1–5)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const onWheel = (e: WheelEvent) => {
      if (mode === 'TITLE' || activeModal !== null) return;
      const scrollMode = settingsRef.current.hotbarScrollMode;
      if (scrollMode === 'off') return;
      if (Math.abs(e.deltaY) < 4) return;
      e.preventDefault();

      const now = performance.now();
      if (now - lastWheelTimeRef.current < 45) return;
      lastWheelTimeRef.current = now;

      const maxSlot = scrollMode === 'weapons' ? 5 : 9;
      const dir = e.deltaY > 0 ? 1 : -1;
      const current = activeHotbarSlotRef.current;
      const clampedCurrent = current > maxSlot ? 1 : current;
      const nextSlot = ((clampedCurrent - 1 + dir + maxSlot) % maxSlot) + 1;

      setActiveHotbarSlot(nextSlot);
      if (nextSlot >= 1 && nextSlot <= 5) {
        const wDef = WEAPONS_CATALOG[nextSlot - 1];
        if (wDef) {
          const lvl = weaponsRef.current.levels[wDef.id] || 0;
          if (lvl > 0) {
            setWeapons((prev) => ({ ...prev, equipped: wDef.id }));
            audio.playPickup();
            showHotbarHint(`${wDef.name} (Nv.${lvl}) · Slot ${nextSlot}`);
          } else {
            showHotbarHint(`${wDef.name} (Bloqueada) · Botão direito / Enter para fabricar`);
          }
        }
      } else if (nextSlot === 6) {
        showHotbarHint('Slot 6 · Recarregar Escudo (-6 C) · Botão direito ou Enter');
      } else if (nextSlot === 7) {
        showHotbarHint('Slot 7 · Abastecer Nave (+45%) · Botão direito ou Enter');
      } else if (nextSlot === 8) {
        showHotbarHint('Slot 8 · Visor Direcional · Botão direito ou Enter');
      } else if (nextSlot === 9) {
        const actionLabel =
          mode === 'SURFACE'
            ? 'Construir Estação'
            : mode === 'SHIP_INTERIOR'
              ? 'Decorar Cabine'
              : 'Oficina de Craft';
        showHotbarHint(`Slot 9 · ${actionLabel} · Botão direito ou Enter`);
      }
    };
    canvas.addEventListener('wheel', onWheel, { passive: false });
    return () => {
      canvas.removeEventListener('wheel', onWheel);
    };
  }, [mode, activeModal, showHotbarHint]);

  const pushCombinedInput = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;

    if (activeModal !== null || mode === 'TITLE') {
      engine.setInput({ moveX: 0, moveY: 0, mining: false, jetpack: false });
      return;
    }

    const keys = keysRef.current;
    let kx = 0;
    let ky = 0;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) kx -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) kx += 1;
    if (keys.has('KeyW') || keys.has('ArrowUp')) ky -= 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) ky += 1;

    const jx = joyVecRef.current.x;
    const jy = joyVecRef.current.y;
    const moveX = Math.abs(jx) > 0.05 ? jx : kx;
    const moveY = Math.abs(jy) > 0.05 ? jy : ky;

    const mining = touchMineRef.current || keys.has('Space');
    const jetpack = touchJetRef.current || keys.has('ShiftLeft') || keys.has('ShiftRight');

    engine.setInput({ moveX, moveY, mining, jetpack });
  }, [activeModal, mode]);

  useEffect(() => {
    pushCombinedInput();
  }, [activeModal, mode, pushCombinedInput]);

  // Keyboard bindings (driven by customizable settings.keyBindings)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }

      const kb = settingsRef.current.keyBindings;

      if (e.code === 'Escape') {
        if (activeModal) {
          setActiveModal(null);
          setActiveMachine(null);
          return;
        }
        if (decorMode) {
          setDecorMode(false);
          setDecorRemoveMode(false);
          return;
        }
        if (surfaceBuildMode) {
          setSurfaceBuildMode(false);
          return;
        }
        if (settingsRef.current.showShortcutsHelp) {
          updateSettings({ showShortcutsHelp: false });
          return;
        }
        if (engineRef.current?.toggleDirectionalScan(false) === false) {
          return;
        }
      }

      if (mode === 'TITLE') return;

      if (e.code === kb.settings) {
        e.preventDefault();
        setActiveMachine(null);
        setActiveModal((prev) => (prev === 'settings' ? null : 'settings'));
        return;
      }

      if (e.code === kb.shortcutsHelp || e.key === '?') {
        e.preventDefault();
        updateSettings({ showShortcutsHelp: !settingsRef.current.showShortcutsHelp });
        return;
      }

      if (activeModal === 'settings') return;

      if (e.code === kb.craft) {
        setActiveMachine(null);
        setCraftInitialTab('stations');
        setActiveModal((prev) => (prev === 'craft' ? null : 'craft'));
        return;
      }
      if (e.code === kb.galaxy) {
        setActiveMachine(null);
        setActiveModal((prev) => (prev === 'galaxy' ? null : 'galaxy'));
        return;
      }
      if (e.code === kb.ship) {
        setActiveMachine(null);
        setActiveModal((prev) => (prev === 'ship' ? null : 'ship'));
        return;
      }
      if (e.code === kb.inventory || e.code === 'Tab') {
        e.preventDefault();
        setActiveMachine(null);
        setActiveModal((prev) => (prev === 'inventory' ? null : 'inventory'));
        return;
      }
      if (e.code === kb.briefing && mode !== 'SPACE') {
        setActiveMachine(null);
        setActiveModal((prev) => (prev === 'briefing' ? null : 'briefing'));
        return;
      }
      if (e.code === kb.decor && mode === 'SHIP_INTERIOR' && !activeModal) {
        setDecorMode((v) => !v);
        setDecorRemoveMode(false);
        return;
      }
      if (e.code === kb.build && mode === 'SURFACE' && !activeModal) {
        setSurfaceBuildMode((v) => !v);
        return;
      }

      if (activeModal) return;

      // Activate currently highlighted Hotbar slot via Enter
      if (e.code === 'Enter') {
        e.preventDefault();
        hotbarActionsRef.current.activateSlot(activeHotbarSlotRef.current);
        return;
      }

      // Minecraft-style Hotbar shortcuts 1..9
      if (e.code.startsWith('Digit')) {
        const slot = Number(e.code.replace('Digit', ''));
        if (slot >= 1 && slot <= 9) {
          setActiveHotbarSlot(slot);
          hotbarActionsRef.current.activateSlot(slot);
          return;
        }
      }

      if (e.code === kb.scan) {
        engineRef.current?.setInput({ scanTriggered: true });
        return;
      }
      if (e.code === kb.directionalScan) {
        engineRef.current?.toggleDirectionalScan();
        return;
      }
      if (e.code === kb.filterScan) {
        if (hud.directionalScan.active) {
          engineRef.current?.cycleDirectionalScanFilter();
        }
        return;
      }
      if (e.code === kb.interact) {
        if (mode === 'SHIP_INTERIOR' && decorMode) {
          engineRef.current?.triggerDecorAtFrontTile();
        } else if (mode === 'SURFACE' && surfaceBuildMode) {
          engineRef.current?.triggerSurfaceBuildAtFrontTile();
        } else {
          engineRef.current?.setInput({ actionTriggered: true });
        }
        return;
      }
      if (e.code === kb.secondary) {
        engineRef.current?.setInput({ secondaryTriggered: true });
        return;
      }

      keysRef.current.add(e.code);
      pushCombinedInput();
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current.delete(e.code);
      pushCombinedInput();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [activeModal, mode, decorMode, surfaceBuildMode, hud.directionalScan.active, pushCombinedInput, updateSettings]);

  const handleContinue = () => {
    const targetMode = initialSave?.mode || 'SURFACE';
    setMode(targetMode);
    engineRef.current?.setShipFuel(shipFuel);
    engineRef.current?.setShipDecorations(shipDecorations);
    engineRef.current?.setSurfaceMachines(surfaceMachines);
    engineRef.current?.setWeapons(weapons);
    engineRef.current?.setEquipment(equipment);
    engineRef.current?.setPlayerLevel(stats.level);
    engineRef.current?.loadWorldImmediate(
      currentGalaxy,
      currentSystem,
      currentPlanetIndex,
      targetMode
    );
    audio.playLaunchOrLand(false);
  };

  const handleStartNew = (newSeed: string) => {
    const nextGal = getGalaxyInfo(newSeed, 0);
    const nextSystems = generateSectorSystems(newSeed, 0, 0, 0);
    const freshWeapons: WeaponLoadout = {
      equipped: DEFAULT_WEAPONS.equipped,
      levels: { ...DEFAULT_WEAPONS.levels },
    };
    const freshEquipment: EquipmentState = {
      ...DEFAULT_EQUIPMENT,
      unlockedOutfits: [...DEFAULT_EQUIPMENT.unlockedOutfits],
      unlockedTools: [...DEFAULT_EQUIPMENT.unlockedTools],
      unlockedAccessories: [...DEFAULT_EQUIPMENT.unlockedAccessories],
      equippedAccessories: [...DEFAULT_EQUIPMENT.equippedAccessories],
    };
    setGalaxySeed(newSeed);
    setGalaxyIndex(0);
    setSectorX(0);
    setSectorY(0);
    setCurrentSystemIndex(0);
    setCurrentPlanetIndex(0);
    setShipFuel(55);
    setShipDecorations([]);
    setSurfaceMachines([]);
    setWeapons(freshWeapons);
    setEquipment(freshEquipment);
    setDecorMode(false);
    setDecorRemoveMode(false);
    setSurfaceBuildMode(false);
    setActiveMachine(null);
    setPlayerInventory({ ...DEFAULT_PLAYER_INVENTORY });
    setShipInventory({ ...DEFAULT_SHIP_INVENTORY });
    setUpgrades({ ...DEFAULT_UPGRADES });
    setDiscoveries([]);
    setMinedPropIds([]);
    prevLevelRef.current = 1;
    setStats({ ...DEFAULT_STATS });
    setMode('ANIM_LANDING');
    engineRef.current?.setSurfaceMachines([]);
    engineRef.current?.setWeapons(freshWeapons);
    engineRef.current?.setEquipment(freshEquipment);
    engineRef.current?.setPlayerLevel(1);
    engineRef.current?.loadWorldImmediate(nextGal, nextSystems[0], 0, 'SPACE', true);
    engineRef.current?.startLandingOnPlanet(0);
    showToast(`Entrando na atmosfera de ${nextSystems[0].planets[0].name} · Galáxia ${nextGal.name}`);
  };

  const handlePulseToPlanet = (targetPlanetIdx: number) => {
    setActiveModal(null);
    engineRef.current?.startPulseRouteToPlanet(targetPlanetIdx);
  };

  const handleWarpToSystem = (
    targetGalIdx: number,
    targetSx: number,
    targetSy: number,
    targetSysIdx: number,
    targetPlanetIdx: number,
    fuelCost: number
  ) => {
    if (accessibleInventory.warpFuel < fuelCost) {
      showToast(`Precisa de ${fuelCost} Célula(s) de Dobra!`);
      return;
    }

    const targetGal = getGalaxyInfo(galaxySeed, targetGalIdx);
    const targetSectorSystems = generateSectorSystems(galaxySeed, targetGalIdx, targetSx, targetSy);
    const targetSys = targetSectorSystems[targetSysIdx] || targetSectorSystems[0];

    const reqHyper = getRequiredHyperdriveForStar(targetSys.starColor);
    if (upgrades.shipHyperdriveLevel < reqHyper) {
      const starMeta = STAR_COLOR_META[targetSys.starColor];
      showToast(
        `${starMeta.label} (${starMeta.securityLabel}) exige Hiperpropulsor Nível ${reqHyper}!`
      );
      audio.playEngineFail();
      return;
    }

    // Deduct warpFuel from ship first, then player
    let rem = fuelCost;
    const fromShip = Math.min(shipInventory.warpFuel, rem);
    rem -= fromShip;
    const fromPlayer = Math.min(playerInventory.warpFuel, rem);
    if (fromShip > 0) {
      setShipInventory((prev) => ({ ...prev, warpFuel: Math.max(0, prev.warpFuel - fromShip) }));
    }
    if (fromPlayer > 0) {
      setPlayerInventory((prev) => ({
        ...prev,
        warpFuel: Math.max(0, prev.warpFuel - fromPlayer),
      }));
    }

    setActiveModal(null);
    setActiveMachine(null);
    engineRef.current?.startHyperspaceWarp(
      targetGal,
      targetSys,
      targetPlanetIdx,
      targetGalIdx !== galaxyIndex
    );
  };

  const handleTransferResource = (
    resource: ResourceId,
    from: 'player' | 'ship',
    requestedAmt: number
  ) => {
    if (!hud.nearShip) {
      showToast('Aproxime-se da nave para transferir itens!');
      audio.playEngineFail();
      return;
    }
    const unitWeight = getResourceUnitWeight(resource);
    if (from === 'player') {
      const avail = playerInventory[resource];
      const maxShip = getMaxCargoCapacity(upgrades.shipCargoLevel);
      const freeShip = Math.max(0, maxShip - getTotalCargoUsed(shipInventory));
      const maxFit = Math.floor(freeShip / unitWeight);
      const qty = Math.min(requestedAmt, avail, maxFit);
      if (qty <= 0) {
        showToast('Porão da nave sem espaço suficiente!');
        audio.playEngineFail();
        return;
      }
      setPlayerInventory((prev) => ({ ...prev, [resource]: prev[resource] - qty }));
      setShipInventory((prev) => ({ ...prev, [resource]: prev[resource] + qty }));
      audio.playPickup();
    } else {
      const avail = shipInventory[resource];
      const maxPlayer = getMaxPlayerCargoCapacity(equipment);
      const freePlayer = Math.max(0, maxPlayer - getTotalCargoUsed(playerInventory));
      const maxFit = Math.floor(freePlayer / unitWeight);
      const qty = Math.min(requestedAmt, avail, maxFit);
      if (qty <= 0) {
        showToast('Mochila sem espaço suficiente!');
        audio.playEngineFail();
        return;
      }
      setShipInventory((prev) => ({ ...prev, [resource]: prev[resource] - qty }));
      setPlayerInventory((prev) => ({ ...prev, [resource]: prev[resource] + qty }));
      audio.playPickup();
    }
  };

  const handleTransferAllToShip = () => {
    if (!hud.nearShip) return;
    const keys: ResourceId[] = [
      'carbon',
      'iron',
      'silicon',
      'ether',
      'refinedAlloy',
      'synthFiber',
      'precisionCircuit',
      'armorWeave',
      'resonantCrystal',
      'thrusterFuel',
      'warpFuel',
      'ancientCore',
    ];
    const nextP = { ...playerInventory };
    const nextS = { ...shipInventory };
    const maxShip = getMaxCargoCapacity(upgrades.shipCargoLevel);
    let shipUsed = getTotalCargoUsed(nextS);
    let movedAny = false;

    for (const k of keys) {
      const avail = nextP[k];
      if (avail <= 0) continue;
      const w = getResourceUnitWeight(k);
      const canFit = Math.floor(Math.max(0, maxShip - shipUsed) / w);
      const qty = Math.min(avail, canFit);
      if (qty > 0) {
        nextP[k] -= qty;
        nextS[k] += qty;
        shipUsed += qty * w;
        movedAny = true;
      }
    }
    if (movedAny) {
      setPlayerInventory(nextP);
      setShipInventory(nextS);
      audio.playPickup();
      showToast('Recursos transferidos para o Porão da Nave!');
    } else {
      showToast('Porão da nave já está cheio!');
    }
  };

  const handleCraftComponent = (recipeId: string) => {
    const recipe = COMPONENT_RECIPES.find((r) => r.id === recipeId);
    if (!recipe) return;
    if (recipe.station !== 'hand' && !connectedStations.has(recipe.station)) {
      showToast(`Aproxime-se da ${getStationDef(recipe.station).name} para fabricar ${recipe.name}!`);
      audio.playEngineFail();
      return;
    }
    if (!deductAccessibleCost(recipe.cost)) {
      showToast('Recursos insuficientes!');
      audio.playEngineFail();
      return;
    }

    if (recipe.outputResource === 'shield_refill') {
      engineRef.current?.refillVitals();
      audio.playDiscovery();
      showToast('Escudo recarregado para 100%!');
      return;
    }

    const resKey = recipe.outputResource;
    // Place crafted output into backpack if fits, else ship if near
    const w = getResourceUnitWeight(resKey);
    const playerFree = getMaxPlayerCargoCapacity(equipment) - getTotalCargoUsed(playerInventory);
    if (playerFree >= w * recipe.outputAmount || !hud.nearShip) {
      setPlayerInventory((prev) => ({
        ...prev,
        [resKey]: prev[resKey] + recipe.outputAmount,
      }));
    } else {
      setShipInventory((prev) => ({
        ...prev,
        [resKey]: prev[resKey] + recipe.outputAmount,
      }));
    }
    grantXp(10);
    audio.playPickup();
    showToast(`+${recipe.outputAmount} ${recipe.name} fabricado! (+10 XP)`);
  };

  const handleCraftOrEquipOutfit = (outfitId: OutfitId) => {
    const def = getOutfitDef(outfitId);
    if (equipment.unlockedOutfits.includes(outfitId)) {
      setEquipment((prev) => ({ ...prev, equippedOutfit: outfitId }));
      audio.playPickup();
      showToast(`Traje vestido: ${def.name}`);
      return;
    }
    if (!connectedStations.has('tailor_bench')) {
      showToast('Conecte-se à Estação de Roupas para fabricar este traje!');
      audio.playEngineFail();
      return;
    }
    if (!deductAccessibleCost(def.cost)) {
      showToast('Recursos insuficientes!');
      audio.playEngineFail();
      return;
    }
    setEquipment((prev) => ({
      ...prev,
      equippedOutfit: outfitId,
      unlockedOutfits: [...prev.unlockedOutfits, outfitId],
    }));
    grantXp(10);
    audio.playDiscovery();
    showToast(`${def.name} fabricado e vestido! (+10 XP)`);
  };

  const handleCraftOrEquipTool = (toolId: ToolId) => {
    const def = getToolDef(toolId);
    if (equipment.unlockedTools.includes(toolId)) {
      setEquipment((prev) => ({ ...prev, equippedTool: toolId }));
      audio.playPickup();
      showToast(`Ferramenta equipada: ${def.name}`);
      return;
    }
    if (!connectedStations.has('tool_bench')) {
      showToast('Conecte-se à Mesa de Ferramentas para fabricar esta ferramenta!');
      audio.playEngineFail();
      return;
    }
    if (!deductAccessibleCost(def.cost)) {
      showToast('Recursos insuficientes!');
      audio.playEngineFail();
      return;
    }
    setEquipment((prev) => ({
      ...prev,
      equippedTool: toolId,
      unlockedTools: [...prev.unlockedTools, toolId],
    }));
    grantXp(10);
    audio.playDiscovery();
    showToast(`${def.name} fabricada e equipada! (+10 XP)`);
  };

  const handleCraftOrToggleAccessory = (accId: AccessoryId) => {
    const def = getAccessoryDef(accId);
    if (equipment.unlockedAccessories.includes(accId)) {
      const isEq = equipment.equippedAccessories.includes(accId);
      setEquipment((prev) => {
        if (isEq) {
          return {
            ...prev,
            equippedAccessories: prev.equippedAccessories.filter((a) => a !== accId),
          };
        }
        const nextSlots =
          prev.equippedAccessories.length >= 2
            ? [prev.equippedAccessories[1], accId]
            : [...prev.equippedAccessories, accId];
        return { ...prev, equippedAccessories: nextSlots };
      });
      audio.playPickup();
      showToast(isEq ? `${def.name} removido.` : `${def.name} equipado!`);
      return;
    }
    if (!connectedStations.has('accessory_bench')) {
      showToast('Conecte-se à Bancada de Acessórios para fabricar este item!');
      audio.playEngineFail();
      return;
    }
    if (!deductAccessibleCost(def.cost)) {
      showToast('Recursos insuficientes!');
      audio.playEngineFail();
      return;
    }
    setEquipment((prev) => {
      const nextSlots =
        prev.equippedAccessories.length < 2
          ? [...prev.equippedAccessories, accId]
          : prev.equippedAccessories;
      return {
        ...prev,
        unlockedAccessories: [...prev.unlockedAccessories, accId],
        equippedAccessories: nextSlots,
      };
    });
    grantXp(10);
    audio.playDiscovery();
    showToast(`${def.name} fabricado! (+10 XP)`);
  };

  const handleStartBuildStation = (station: MachineType) => {
    const def = getStationDef(station);
    const missing = getMissingStationReqs(station, builtStations);
    if (missing.length > 0) {
      showToast(
        `Construa primeiro: ${missing.map((r) => getStationDef(r).name).join(' + ')}`
      );
      audio.playEngineFail();
      return;
    }
    setActiveModal(null);
    setActiveMachine(null);
    if (mode === 'SHIP_INTERIOR') {
      setSelectedDecorType(station);
      setDecorRemoveMode(false);
      setDecorMode(true);
      showToast(`Toque no piso da cabine ou pressione [F] para instalar ${def.name}.`);
    } else if (mode === 'SURFACE') {
      setSelectedSurfaceMachine(station);
      setSurfaceBuildMode(true);
      showToast(`Toque em terreno plano ou pressione [F] para construir ${def.name}.`);
    } else {
      showToast('Vá para a superfície do planeta ou cabine da nave para construir estações.');
    }
  };

  const handleCraftThrusterFuel = () => handleCraftComponent('craft_thruster_fuel');
  const handleCraftWarpFuel = () => handleCraftComponent('craft_warp_fuel');
  const handleRechargeShield = () => handleCraftComponent('craft_shield_cell');

  const handleRefuelShip = () => {
    if (!hud.nearShip) {
      showToast('Aproxime-se da nave para abastecer o tanque!');
      return;
    }
    if (accessibleInventory.thrusterFuel < 1 || shipFuel >= 100) return;
    if (shipInventory.thrusterFuel >= 1) {
      setShipInventory((prev) => ({
        ...prev,
        thrusterFuel: Math.max(0, prev.thrusterFuel - 1),
      }));
    } else {
      setPlayerInventory((prev) => ({
        ...prev,
        thrusterFuel: Math.max(0, prev.thrusterFuel - 1),
      }));
    }
    engineRef.current?.refuelShipTank(45);
    audio.playPickup();
    showToast('Tanque da nave abastecido (+45%)!');
  };

  const handleSellResource = (
    resource: Exclude<ResourceId, 'warpFuel'>,
    amount: number,
    source: 'player' | 'ship'
  ) => {
    if (source === 'ship' && !hud.nearShip) return;
    const pool = source === 'ship' ? shipInventory : playerInventory;
    const actual = Math.min(amount, pool[resource]);
    if (actual <= 0) return;
    const mult = currentSystem.priceMultipliers[resource] ?? 1;
    const unitPrice = Math.max(1, Math.round(RESOURCE_SELL_PRICE[resource] * mult));
    const earned = actual * unitPrice;
    if (source === 'ship') {
      setShipInventory((prev) => ({ ...prev, [resource]: prev[resource] - actual }));
      setPlayerInventory((prev) => ({ ...prev, units: prev.units + earned }));
    } else {
      setPlayerInventory((prev) => ({
        ...prev,
        [resource]: prev[resource] - actual,
        units: prev.units + earned,
      }));
    }
    audio.playPickup();
    const pctDelta = Math.round((mult - 1) * 100);
    const trendTag = pctDelta > 0 ? `+${pctDelta}%` : `${pctDelta}%`;
    showToast(
      `Vendido ${actual} ${RESOURCE_META[resource].name} por +${earned} U (${trendTag} em ${currentSystem.name})`
    );
  };

  const handleBuyUpgrade = (key: NumericUpgradeKey) => {
    const recipe = UPGRADE_RECIPES.find((r) => r.key === key);
    if (!recipe) return;

    const requiredMachine: MachineType = recipe.group === 'ship' ? 'ship_yard' : 'suit_forge';
    if (activeMachine !== requiredMachine) {
      showToast(`Construa e use a ${getStationDef(requiredMachine).name} para fazer melhorias!`);
      audio.playEngineFail();
      return;
    }

    const curLevel = upgrades[key];
    if (curLevel >= recipe.maxLevel) return;
    const cost = recipe.costs[curLevel - 1];
    if (!deductAccessibleCost(cost)) {
      showToast('Recursos insuficientes!');
      return;
    }

    setUpgrades((prev) => ({
      ...prev,
      [key]: prev[key] + 1,
    }));
    grantXp(10);
    audio.playDiscovery();
    showToast(
      key === 'shipHullLevel'
        ? `Casco e Cabine expandidos para Nível ${curLevel + 1}! (+10 XP)`
        : `${recipe.title} evoluído para Nível ${curLevel + 1}! (+10 XP)`
    );
  };

  const handleChangeShipPaint = (paint: ShipPaintId) => {
    if (activeMachine !== 'ship_yard') {
      showToast('Use a Estação Naval para repintar a nave!');
      audio.playEngineFail();
      return;
    }
    setUpgrades((prev) => ({ ...prev, shipPaint: paint }));
    audio.playPickup();
  };

  const handleEquipWeapon = (id: WeaponId) => {
    if ((weapons.levels[id] || 0) <= 0) return;
    setWeapons((prev) => ({ ...prev, equipped: id }));
    audio.playPickup();
    showToast(`Arma equipada: ${getWeaponDef(id).name}`);
  };

  const handleCraftOrUpgradeWeapon = (id: WeaponId) => {
    if (!connectedStations.has('weapon_bench')) {
      showToast('Construa e aproxime-se da Bancada de Armas para fabricar ou melhorar armas!');
      audio.playEngineFail();
      return;
    }
    const def = getWeaponDef(id);
    const curLvl = weapons.levels[id] || 0;
    if (curLvl >= 5) return;
    const cost = curLvl === 0 ? def.craftCost : def.upgradeCosts[curLvl - 1];
    if (!cost || !deductAccessibleCost(cost)) {
      showToast('Recursos insuficientes!');
      audio.playEngineFail();
      return;
    }

    setWeapons((prev) => ({
      equipped: curLvl === 0 ? id : prev.equipped,
      levels: {
        ...prev.levels,
        [id]: curLvl + 1,
      },
    }));
    grantXp(10);
    audio.playDiscovery();
    showToast(
      curLvl === 0
        ? `${def.name} fabricada e equipada! (+10 XP)`
        : `${def.name} aprimorada para Nível ${curLvl + 1}! (+10 XP)`
    );
  };

  const handleResetSave = () => {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
    setActiveModal(null);
    setActiveMachine(null);
    handleStartNew('ASTRO-2026');
  };

  const inventoryInitialTab: InventorySheetTab =
    activeModal === 'weapons'
      ? 'weapons'
      : activeModal === 'ship' || activeModal === 'station'
        ? 'ship'
        : activeModal === 'suit'
          ? 'suit'
          : 'resources';

  const showInventorySheet =
    activeModal === 'inventory' ||
    activeModal === 'weapons' ||
    activeModal === 'ship' ||
    activeModal === 'suit' ||
    activeModal === 'station';

  const handleOpenWeaponsCraft = () => {
    setActiveMachine(null);
    setCraftInitialTab('weapons');
    setActiveModal('craft');
  };

  const handleHotbarSlot9 = () => {
    if (mode === 'SURFACE') {
      setSurfaceBuildMode((v) => !v);
    } else if (mode === 'SHIP_INTERIOR') {
      setDecorMode((v) => !v);
      setDecorRemoveMode(false);
    } else {
      setActiveMachine(null);
      setCraftInitialTab('stations');
      setActiveModal('craft');
    }
  };

  const activateHotbarSlot = (slot: number) => {
    if (slot >= 1 && slot <= 5) {
      const wDef = WEAPONS_CATALOG[slot - 1];
      if (!wDef) return;
      if ((weaponsRef.current.levels[wDef.id] || 0) > 0) {
        setWeapons((prev) => ({ ...prev, equipped: wDef.id }));
        audio.playPickup();
        showHotbarHint(`${wDef.name} (Nv.${weaponsRef.current.levels[wDef.id]})`);
      } else {
        handleOpenWeaponsCraft();
        showToast(`${wDef.name} bloqueada — fabrique na Bancada de Armas!`);
      }
      return;
    }
    if (slot === 6) {
      handleRechargeShield();
      return;
    }
    if (slot === 7) {
      handleRefuelShip();
      return;
    }
    if (slot === 8) {
      engineRef.current?.toggleDirectionalScan();
      return;
    }
    if (slot === 9) {
      handleHotbarSlot9();
    }
  };

  hotbarActionsRef.current = {
    rechargeShield: handleRechargeShield,
    refuelShip: handleRefuelShip,
    toggleBuildOrCraft: handleHotbarSlot9,
    openWeaponsCraft: handleOpenWeaponsCraft,
    activateSlot: activateHotbarSlot,
  };

  const showWeaponBar =
    mode !== 'TITLE' &&
    mode !== 'ANIM_TAKEOFF' &&
    mode !== 'ANIM_LANDING' &&
    mode !== 'ANIM_WARP' &&
    !surfaceBuildMode &&
    !decorMode &&
    activeModal === null;

  return (
    <main className="relative h-[100dvh] w-full overflow-hidden bg-[#070A14]">
      <canvas
        ref={canvasRef}
        onPointerDown={(e) => {
          if (
            activeModal === null &&
            ((mode === 'SHIP_INTERIOR' && decorMode) ||
              (mode === 'SURFACE' && surfaceBuildMode))
          ) {
            engineRef.current?.handleCanvasPointerTap(e.clientX, e.clientY);
          }
        }}
        onContextMenu={(e) => {
          if (mode === 'TITLE' || activeModal !== null) return;
          e.preventDefault();
          const slot = activeHotbarSlotRef.current;
          if (slot >= 6 || (slot >= 1 && slot <= 5 && (weaponsRef.current.levels[WEAPONS_CATALOG[slot - 1]?.id] || 0) <= 0)) {
            activateHotbarSlot(slot);
          }
        }}
        className="pixelated block h-full w-full touch-none"
      />

      {mode === 'TITLE' && (
        <TitleScreen
          hasSavedGame={hasSavedGame}
          savedSeed={galaxySeed}
          onContinue={handleContinue}
          onStartNew={handleStartNew}
        />
      )}

      {mode !== 'TITLE' && (
        <>
          <GameHud
            hud={hud}
            stats={stats}
            playerInventory={playerInventory}
            shipInventory={shipInventory}
            equipment={equipment}
            upgrades={upgrades}
            surfaceBuildMode={surfaceBuildMode}
            showShortcutsHelp={settings.showShortcutsHelp}
            keyBindings={settings.keyBindings}
            onOpenGalaxy={() => {
              setActiveMachine(null);
              setActiveModal('galaxy');
            }}
            onOpenCraft={() => {
              setActiveMachine(null);
              setCraftInitialTab('stations');
              setActiveModal('craft');
            }}
            onOpenInventory={() => {
              setActiveMachine(null);
              setActiveModal('inventory');
            }}
            onOpenShipHangar={() => {
              setActiveMachine(null);
              setActiveModal('ship');
            }}
            onOpenBriefing={() => {
              setActiveMachine(null);
              setActiveModal('briefing');
            }}
            onOpenSettings={() => {
              setActiveMachine(null);
              setActiveModal('settings');
            }}
            onToggleSurfaceBuild={() => setSurfaceBuildMode((v) => !v)}
            onToggleDirectionalScan={() => engineRef.current?.toggleDirectionalScan()}
            onToggleShortcutsHelp={() =>
              updateSettings({ showShortcutsHelp: !settings.showShortcutsHelp })
            }
          />

          {activeModal === null && (
            <DirectionalScannerHud
              scan={hud.directionalScan}
              onSelectFilter={(f) => engineRef.current?.setDirectionalScanFilter(f)}
              onClose={() => engineRef.current?.toggleDirectionalScan(false)}
            />
          )}

          {showWeaponBar && (
            <WeaponBar
              mode={mode}
              activeSlot={activeHotbarSlot}
              scrollHint={hotbarScrollHint}
              weapons={weapons}
              inventory={accessibleInventory}
              nearShip={hud.nearShip}
              shipFuel={shipFuel}
              directionalScanActive={hud.directionalScan.active}
              surfaceBuildMode={surfaceBuildMode}
              decorMode={decorMode}
              showTouchControls={settings.showTouchControls}
              keyBindings={settings.keyBindings}
              onSelectSlot={setActiveHotbarSlot}
              onSelectWeapon={handleEquipWeapon}
              onOpenWeaponsCraft={handleOpenWeaponsCraft}
              onRechargeShield={handleRechargeShield}
              onRefuelShip={handleRefuelShip}
              onToggleDirectionalScan={() => engineRef.current?.toggleDirectionalScan()}
              onToggleBuildOrCraft={handleHotbarSlot9}
            />
          )}

          {mode === 'SURFACE' && surfaceBuildMode && activeModal === null && (
            <SurfaceBuildBar
              selectedMachine={selectedSurfaceMachine}
              inventory={accessibleInventory}
              builtStations={builtStations}
              onSelectMachine={setSelectedSurfaceMachine}
              onPlaceFront={() => engineRef.current?.triggerSurfaceBuildAtFrontTile()}
              onClose={() => setSurfaceBuildMode(false)}
            />
          )}

          {mode === 'SHIP_INTERIOR' && activeModal === null && (
            <ShipDecorBar
              hullLevel={upgrades.shipHullLevel}
              decorCount={shipDecorations.length}
              decorMode={decorMode}
              selectedType={selectedDecorType}
              removeMode={decorRemoveMode}
              inventory={accessibleInventory}
              builtStations={builtStations}
              onToggleDecorMode={() => {
                setDecorMode((v) => !v);
                setDecorRemoveMode(false);
              }}
              onSelectType={setSelectedDecorType}
              onToggleRemoveMode={() => setDecorRemoveMode((v) => !v)}
              onPlaceFront={() => engineRef.current?.triggerDecorAtFrontTile()}
            />
          )}

          <TouchControls
            visible={settings.showTouchControls && activeModal === null}
            hotbarVisible={showWeaponBar}
            mode={mode}
            contextAction={
              activeModal === null && !decorMode && !surfaceBuildMode
                ? hud.contextAction
                : null
            }
            secondaryAction={
              activeModal === null && !decorMode && !surfaceBuildMode
                ? hud.secondaryAction
                : null
            }
            scanCooldown={hud.scanCooldown}
            directionalScanActive={hud.directionalScan.active}
            onMove={(x, y) => {
              joyVecRef.current = { x, y };
              pushCombinedInput();
            }}
            onMineChange={(active) => {
              touchMineRef.current = active;
              pushCombinedInput();
            }}
            onJetpackChange={(active) => {
              touchJetRef.current = active;
              pushCombinedInput();
            }}
            onScan={() => engineRef.current?.setInput({ scanTriggered: true })}
            onToggleDirectionalScan={() => engineRef.current?.toggleDirectionalScan()}
            onContextAction={() => engineRef.current?.setInput({ actionTriggered: true })}
            onSecondaryAction={() => engineRef.current?.setInput({ secondaryTriggered: true })}
          />
        </>
      )}

      {landingOverlayPlanet && mode !== 'TITLE' && activeModal === null && (
        <PlanetLandingOverlay
          planet={landingOverlayPlanet}
          visible={landingOverlayVisible}
          durationMs={7000}
        />
      )}

      {toast && (
        <div className="pointer-events-none fixed inset-x-0 top-20 z-50 flex justify-center px-4 sm:top-16">
          <div className="rounded-xl border border-sky-400/50 bg-[#0B0E17]/92 px-4 py-2 text-xs font-semibold text-slate-100 shadow-lg backdrop-blur-md">
            {toast}
          </div>
        </div>
      )}

      <CraftModal
        open={activeModal === 'craft'}
        initialTab={craftInitialTab}
        mode={mode}
        nearShip={hud.nearShip}
        shipDistanceTiles={hud.shipDistanceTiles}
        accessibleInventory={accessibleInventory}
        builtStations={builtStations}
        connectedStations={connectedStations}
        equipment={equipment}
        weapons={weapons}
        onClose={() => {
          setActiveModal(null);
          setActiveMachine(null);
        }}
        onStartBuildStation={handleStartBuildStation}
        onCraftComponent={handleCraftComponent}
        onCraftOrEquipOutfit={handleCraftOrEquipOutfit}
        onCraftOrEquipTool={handleCraftOrEquipTool}
        onCraftOrToggleAccessory={handleCraftOrToggleAccessory}
        onSelectWeapon={handleEquipWeapon}
        onCraftOrUpgradeWeapon={handleCraftOrUpgradeWeapon}
      />

      {activeModal === 'galaxy' && (
        <GalaxyModal
          galaxySeed={galaxySeed}
          currentGalaxyIndex={galaxyIndex}
          currentSectorX={sectorX}
          currentSectorY={sectorY}
          currentSystemIndex={currentSystemIndex}
          currentPlanetIndex={currentPlanetIndex}
          discoveredPlanetIds={discoveredIdSet}
          inventory={accessibleInventory}
          upgrades={upgrades}
          onClose={() => {
            setActiveModal(null);
            setActiveMachine(null);
          }}
          onPulseToPlanet={handlePulseToPlanet}
          onWarpToSystem={handleWarpToSystem}
        />
      )}

      {showInventorySheet && (
        <InventorySheet
          initialTab={inventoryInitialTab}
          activeMachine={activeMachine}
          currentMode={mode}
          currentSystem={currentSystem}
          currentPlanet={currentPlanet}
          playerInventory={playerInventory}
          shipInventory={shipInventory}
          nearShip={hud.nearShip}
          shipDistanceTiles={hud.shipDistanceTiles}
          equipment={equipment}
          shipFuel={shipFuel}
          upgrades={upgrades}
          weapons={weapons}
          discoveries={discoveries}
          stats={stats}
          onClose={() => {
            setActiveModal(null);
            setActiveMachine(null);
          }}
          onOpenCraft={() => {
            setActiveMachine(null);
            setCraftInitialTab('stations');
            setActiveModal('craft');
          }}
          onTransferResource={handleTransferResource}
          onTransferAllToShip={handleTransferAllToShip}
          onCraftThrusterFuel={handleCraftThrusterFuel}
          onRefuelShip={handleRefuelShip}
          onCraftWarpFuel={handleCraftWarpFuel}
          onRechargeShield={handleRechargeShield}
          onSellResource={handleSellResource}
          onBuyUpgrade={handleBuyUpgrade}
          onChangeShipPaint={handleChangeShipPaint}
          onEquipWeapon={handleEquipWeapon}
          onEquipOutfit={handleCraftOrEquipOutfit}
          onEquipTool={handleCraftOrEquipTool}
          onToggleAccessory={handleCraftOrToggleAccessory}
          onCraftOrUpgradeWeapon={handleCraftOrUpgradeWeapon}
          onStartSurfaceBuild={handleStartBuildStation}
          onResetSave={handleResetSave}
        />
      )}

      {activeModal === 'briefing' && (
        <PlanetBriefingModal
          planet={currentPlanet}
          discoveredIds={discoveredIdSet}
          onClose={() => setActiveModal(null)}
        />
      )}

      {activeModal === 'settings' && (
        <SettingsModal
          settings={settings}
          onUpdateSettings={updateSettings}
          onRebindKey={handleRebindKey}
          onResetKeyBindings={handleResetKeyBindings}
          onResetAllSettings={handleResetAllSettings}
          onClose={() => setActiveModal(null)}
        />
      )}
    </main>
  );
}
