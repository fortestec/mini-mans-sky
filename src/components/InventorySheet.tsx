import React, { useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  Boxes,
  Check,
  CloudLightning,
  Flame,
  Fuel,
  Gauge,
  Hammer,
  HeartPulse,
  Leaf,
  Lock,
  Orbit,
  Package,
  Radar,
  Rocket,
  RotateCcw,
  Shield,
  Sparkles,
  Swords,
  Wrench,
  X,
} from 'lucide-react';
import {
  combineInventories,
  getMaxPlayerCargoCapacity,
  getStationDef,
} from '../game/crafting';
import { drawMobBlueprintPreview, drawSpaceshipPixel } from '../game/sprites';
import {
  AccessoryId,
  DiscoveryEntry,
  EquipmentState,
  ExplorerStats,
  GameMode,
  Inventory,
  MachineType,
  MobBlueprint,
  OutfitId,
  PlanetData,
  ResourceId,
  ShipPaintId,
  StarSystem,
  ToolId,
  Upgrades,
  WeaponId,
  WeaponLoadout,
} from '../game/types';
import {
  canAffordCost,
  getWeaponRuntimeStats,
  WEAPONS_CATALOG,
} from '../game/weapons';
import {
  CARGO_CAPACITIES,
  getMaxCargoCapacity,
  getShipHyperdriveRange,
  getTotalCargoUsed,
  SHIP_CLASSES,
  SHIP_PAINTS,
} from '../game/worldGen';
import { RagnarokInventoryView } from './RagnarokInventoryView';

export type NumericUpgradeKey = Exclude<keyof Upgrades, 'shipPaint'>;
export type InventorySheetTab = 'resources' | 'weapons' | 'ship' | 'suit' | 'codex';

interface InventorySheetProps {
  initialTab?: InventorySheetTab;
  activeMachine: MachineType | null;
  currentMode: GameMode;
  currentSystem: StarSystem;
  currentPlanet: PlanetData;
  playerInventory: Inventory;
  shipInventory: Inventory;
  nearShip: boolean;
  shipDistanceTiles: number | null;
  equipment: EquipmentState;
  shipFuel: number;
  upgrades: Upgrades;
  weapons: WeaponLoadout;
  discoveries: DiscoveryEntry[];
  stats: ExplorerStats;
  onClose: () => void;
  onOpenCraft: () => void;
  onTransferResource: (resource: ResourceId, from: 'player' | 'ship', amount: number) => void;
  onTransferAllToShip: () => void;
  onCraftThrusterFuel: () => void;
  onRefuelShip: () => void;
  onCraftWarpFuel: () => void;
  onRechargeShield: () => void;
  onSellResource: (
    resource: Exclude<ResourceId, 'warpFuel'>,
    amount: number,
    source: 'player' | 'ship'
  ) => void;
  onBuyUpgrade: (key: NumericUpgradeKey) => void;
  onChangeShipPaint: (paint: ShipPaintId) => void;
  onEquipWeapon: (id: WeaponId) => void;
  onEquipOutfit: (id: OutfitId) => void;
  onEquipTool: (id: ToolId) => void;
  onToggleAccessory: (id: AccessoryId) => void;
  onCraftOrUpgradeWeapon: (id: WeaponId) => void;
  onStartSurfaceBuild: (machine: MachineType) => void;
  onResetSave: () => void;
}

export interface UpgradeRecipe {
  key: NumericUpgradeKey;
  group: 'ship' | 'suit';
  maxLevel: number;
  title: string;
  desc: string;
  icon: React.ReactNode;
  costs: { iron: number; carbon: number; silicon: number; ether: number; units: number }[];
}

export const RESOURCE_SELL_PRICE: Record<Exclude<ResourceId, 'warpFuel'>, number> = {
  carbon: 4,
  iron: 6,
  silicon: 8,
  ether: 12,
  thrusterFuel: 35,
  ancientCore: 250,
  refinedAlloy: 18,
  synthFiber: 18,
  precisionCircuit: 45,
  armorWeave: 45,
  resonantCrystal: 55,
};

export const UPGRADE_RECIPES: UpgradeRecipe[] = [
  // ================= SPACESHIP EVOLUTION (1..5) =================
  {
    key: 'shipHullLevel',
    group: 'ship',
    maxLevel: 5,
    title: 'Casco, Classe e Cabine',
    desc: 'Deixa a nave maior, expande o interior caminhável para decorar e adiciona novos canhões laser.',
    icon: <Rocket className="h-4 w-4 text-orange-400" />,
    costs: [
      { iron: 20, carbon: 12, silicon: 10, ether: 6, units: 180 },
      { iron: 40, carbon: 20, silicon: 24, ether: 16, units: 420 },
      { iron: 70, carbon: 35, silicon: 42, ether: 32, units: 850 },
      { iron: 110, carbon: 55, silicon: 70, ether: 55, units: 1500 },
    ],
  },
  {
    key: 'shipEngineLevel',
    group: 'ship',
    maxLevel: 5,
    title: 'Propulsores e Motor de Pulso',
    desc: 'Aumenta velocidade de voo planetário, orbital e aceleração do Motor de Pulso.',
    icon: <Gauge className="h-4 w-4 text-sky-400" />,
    costs: [
      { iron: 16, carbon: 14, silicon: 12, ether: 6, units: 150 },
      { iron: 32, carbon: 24, silicon: 24, ether: 14, units: 360 },
      { iron: 54, carbon: 36, silicon: 38, ether: 28, units: 720 },
      { iron: 85, carbon: 50, silicon: 60, ether: 46, units: 1250 },
    ],
  },
  {
    key: 'shipCargoLevel',
    group: 'ship',
    maxLevel: 5,
    title: 'Porão de Carga da Nave',
    desc: 'Expande o armazenamento total de recursos (120 → 260 → 460 → 760 → 1250).',
    icon: <Boxes className="h-4 w-4 text-emerald-400" />,
    costs: [
      { iron: 18, carbon: 12, silicon: 8, ether: 4, units: 130 },
      { iron: 36, carbon: 20, silicon: 20, ether: 12, units: 310 },
      { iron: 62, carbon: 34, silicon: 36, ether: 24, units: 640 },
      { iron: 95, carbon: 50, silicon: 56, ether: 42, units: 1120 },
    ],
  },
  {
    key: 'shipHyperdriveLevel',
    group: 'ship',
    maxLevel: 5,
    title: 'Hiperpropulsor Intergaláctico',
    desc: 'Amplia alcance de salto entre sistemas/setores e libera saltos entre Galáxias (Nv. 3+).',
    icon: <Orbit className="h-4 w-4 text-pink-400" />,
    costs: [
      { iron: 16, carbon: 14, silicon: 16, ether: 12, units: 200 },
      { iron: 34, carbon: 24, silicon: 28, ether: 26, units: 480 },
      { iron: 58, carbon: 38, silicon: 46, ether: 44, units: 920 },
      { iron: 90, carbon: 54, silicon: 68, ether: 68, units: 1650 },
    ],
  },

  // ================= EXOSUIT & MULTITOOL (1..4) =================
  {
    key: 'miningLevel',
    group: 'suit',
    maxLevel: 4,
    title: 'Multitool (Laser e Combate)',
    desc: 'Aumenta dano contra monstros, velocidade de mineração e recursos coletados.',
    icon: <Swords className="h-4 w-4 text-sky-400" />,
    costs: [
      { iron: 15, carbon: 10, silicon: 0, ether: 0, units: 100 },
      { iron: 30, carbon: 15, silicon: 15, ether: 8, units: 260 },
      { iron: 45, carbon: 25, silicon: 30, ether: 22, units: 520 },
    ],
  },
  {
    key: 'jetpackLevel',
    group: 'suit',
    maxLevel: 4,
    title: 'Propulsor a Jato',
    desc: 'Maior energia para escalar relevos, desviar de ataques e usar turbo na nave.',
    icon: <Flame className="h-4 w-4 text-amber-400" />,
    costs: [
      { iron: 10, carbon: 15, silicon: 5, ether: 0, units: 100 },
      { iron: 20, carbon: 25, silicon: 15, ether: 10, units: 260 },
      { iron: 35, carbon: 35, silicon: 25, ether: 20, units: 500 },
    ],
  },
  {
    key: 'scannerLevel',
    group: 'suit',
    maxLevel: 4,
    title: 'Visor de Escaneamento',
    desc: 'Detecta cavernas, dungeons, cristais e monstros a distâncias maiores.',
    icon: <Radar className="h-4 w-4 text-emerald-400" />,
    costs: [
      { iron: 10, carbon: 0, silicon: 12, ether: 6, units: 120 },
      { iron: 20, carbon: 0, silicon: 24, ether: 15, units: 280 },
      { iron: 30, carbon: 0, silicon: 36, ether: 28, units: 540 },
    ],
  },
  {
    key: 'shieldLevel',
    group: 'suit',
    maxLevel: 4,
    title: 'Escudo do Exotraje',
    desc: 'Aumenta vida máxima e reduz dano de monstros, piratas espaciais e climas extremos.',
    icon: <Shield className="h-4 w-4 text-indigo-400" />,
    costs: [
      { iron: 18, carbon: 10, silicon: 8, ether: 0, units: 110 },
      { iron: 32, carbon: 15, silicon: 20, ether: 12, units: 280 },
      { iron: 50, carbon: 25, silicon: 30, ether: 24, units: 560 },
    ],
  },
];

// Live Pixel-Art Spaceship Hangar Preview Canvas
const ShipHangarPreview: React.FC<{
  hullLevel: number;
  engineLevel: number;
  paintId: ShipPaintId;
}> = ({ hullLevel, engineLevel, paintId }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let raf = 0;
    let angle = -0.35;
    const render = () => {
      angle += 0.012;
      ctx.imageSmoothingEnabled = false;
      ctx.fillStyle = '#070B16';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Subtle hangar grid
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.1)';
      ctx.lineWidth = 1;
      for (let x = 0; x < canvas.width; x += 18) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, canvas.height);
        ctx.stroke();
      }
      for (let y = 0; y < canvas.height; y += 18) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(canvas.width, y);
        ctx.stroke();
      }

      ctx.save();
      ctx.scale(2.2, 2.2);
      drawSpaceshipPixel(
        ctx,
        canvas.width / 4.4,
        canvas.height / 4.4,
        angle,
        true,
        0,
        hullLevel,
        engineLevel,
        paintId,
        1.05
      );
      ctx.restore();

      raf = requestAnimationFrame(render);
    };
    raf = requestAnimationFrame(render);
    return () => cancelAnimationFrame(raf);
  }, [hullLevel, engineLevel, paintId]);

  return (
    <canvas
      ref={canvasRef}
      width={240}
      height={144}
      className="pixelated h-36 w-full rounded-xl border border-slate-800 bg-[#070B16] object-contain sm:w-60"
    />
  );
};

// Pixel-art Creature Preview (shows silhouette until discovered)
const MobCodexThumb: React.FC<{ blueprint: MobBlueprint; discovered: boolean }> = ({
  blueprint,
  discovered,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let raf = 0;
    const start = performance.now();
    const render = (now: number) => {
      const t = (now - start) / 1000;
      ctx.imageSmoothingEnabled = false;
      ctx.fillStyle = '#080C17';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      ctx.save();
      ctx.scale(1.45, 1.45);
      drawMobBlueprintPreview(
        ctx,
        blueprint,
        canvas.width / 2.9,
        canvas.height / 2.9 + 2,
        discovered ? t : 0,
        !discovered,
        blueprint.habitat === 'boss' ? 0.7 : 0.9
      );
      ctx.restore();

      if (discovered) {
        raf = requestAnimationFrame(render);
      }
    };
    raf = requestAnimationFrame(render);
    return () => cancelAnimationFrame(raf);
  }, [blueprint, discovered]);

  return (
    <canvas
      ref={canvasRef}
      width={48}
      height={48}
      className="pixelated h-10 w-10 shrink-0 rounded-lg border border-slate-800 bg-[#080C17]"
    />
  );
};

export const InventorySheet: React.FC<InventorySheetProps> = ({
  initialTab = 'resources',
  activeMachine,
  currentMode,
  currentSystem,
  currentPlanet,
  playerInventory,
  shipInventory,
  nearShip,
  shipDistanceTiles,
  equipment,
  shipFuel,
  upgrades,
  weapons,
  discoveries,
  stats,
  onClose,
  onOpenCraft,
  onTransferResource,
  onTransferAllToShip,
  onCraftThrusterFuel,
  onRefuelShip,
  onCraftWarpFuel,
  onRechargeShield,
  onSellResource,
  onBuyUpgrade,
  onChangeShipPaint,
  onEquipWeapon,
  onEquipOutfit,
  onEquipTool,
  onToggleAccessory,
  onCraftOrUpgradeWeapon,
  onStartSurfaceBuild,
  onResetSave,
}) => {
  const [tab, setTab] = useState<InventorySheetTab>(initialTab);
  const [confirmReset, setConfirmReset] = useState(false);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  // Combined accessible inventory pool (Player only when distant; Player + Ship when near ship!)
  const inventory = combineInventories(playerInventory, nearShip ? shipInventory : null);

  const hasShipYard = activeMachine === 'ship_yard';
  const hasSuitForge = activeMachine === 'suit_forge';
  const hasWeaponBench = activeMachine === 'weapon_bench';

  const playerCargoUsed = getTotalCargoUsed(playerInventory);
  const playerCargoMax = getMaxPlayerCargoCapacity(equipment);
  const playerCargoPct = Math.min(100, Math.round((playerCargoUsed / playerCargoMax) * 100));

  const shipCargoUsed = getTotalCargoUsed(shipInventory);
  const shipCargoMax = getMaxCargoCapacity(upgrades.shipCargoLevel);
  const shipCargoPct = Math.min(100, Math.round((shipCargoUsed / shipCargoMax) * 100));
  const fuelPct = Math.max(0, Math.min(100, Math.round(shipFuel)));

  const canCraftThruster = inventory.carbon >= 8 && inventory.silicon >= 6;
  const canRefuelTank = nearShip && inventory.thrusterFuel >= 1 && fuelPct < 100;
  const canCraftFuel = inventory.carbon >= 10 && inventory.ether >= 8;
  const canRechargeShield = inventory.carbon >= 6;

  const shipClass = SHIP_CLASSES[upgrades.shipHullLevel - 1] || SHIP_CLASSES[0];
  const paintIds: ShipPaintId[] = ['pioneer', 'cobalt', 'crimson', 'imperial', 'obsidian'];

  const discoveredIdSet = new Set(discoveries.map((d) => d.id));
  const floraDiscovered = discoveredIdSet.has(`flora:${currentPlanet.id}`);
  const weatherDiscovered = discoveredIdSet.has(`weather:${currentPlanet.id}`);
  const planetMobEntries = [
    {
      mob: currentPlanet.peacefulMob,
      discovered: discoveredIdSet.has(`fauna:${currentPlanet.peacefulMob.id}`),
      role: 'Fauna Pacífica',
      hint: 'Use o Scan perto de criaturas na superfície',
    },
    {
      mob: currentPlanet.hostileSurfaceMob,
      discovered: discoveredIdSet.has(`hostile:${currentPlanet.hostileSurfaceMob.id}`),
      role: 'Predador de Superfície',
      hint: 'Escaneie ou enfrente na superfície',
    },
    {
      mob: currentPlanet.hostileCaveMob,
      discovered: discoveredIdSet.has(`hostile:${currentPlanet.hostileCaveMob.id}`),
      role: 'Criatura Subterrânea',
      hint: 'Explore cavernas naturais do planeta',
    },
    {
      mob: currentPlanet.dungeonBossMob,
      discovered: discoveredIdSet.has(`hostile:${currentPlanet.dungeonBossMob.id}`),
      role: 'Guardião de Dungeon',
      hint: 'Invada uma Dungeon Ancestral',
    },
  ];
  const planetSurveyCount =
    (floraDiscovered ? 1 : 0) +
    (weatherDiscovered ? 1 : 0) +
    planetMobEntries.filter((e) => e.discovered).length;

  const renderMachineBanner = (required: MachineType) => {
    const isConnected = activeMachine === required;
    const def = getStationDef(required);

    if (isConnected) {
      return (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-500/45 bg-emerald-950/25 px-3.5 py-2.5 text-xs text-emerald-200">
          <div className="flex items-center gap-2">
            <Check className="h-4 w-4 shrink-0 text-emerald-400" />
            <span>
              Conectado à <strong>{def.name}</strong> · Fabricação e melhorias liberadas.
            </span>
          </div>
        </div>
      );
    }

    return (
      <div className="flex flex-col items-start justify-between gap-2.5 rounded-xl border border-amber-500/45 bg-amber-950/20 p-3.5 sm:flex-row sm:items-center">
        <div className="flex items-start gap-2.5">
          <Lock className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
          <div className="min-w-0">
            <div className="text-xs font-semibold text-amber-200">
              Requer {def.name} (Estação Nível {def.tier})
            </div>
            <p className="mt-0.5 text-[11px] text-slate-300">
              Abra a <strong className="text-amber-300">Oficina de Craft [K]</strong> para ver os
              pré-requisitos, construir a máquina e interagir com <strong className="text-amber-300">[F]</strong>.
            </p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={onOpenCraft}
            className="flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-xl bg-amber-400 px-3 text-xs font-semibold text-slate-950 transition-colors hover:bg-amber-300 active:scale-95 whitespace-nowrap"
          >
            <Wrench className="h-3.5 w-3.5" />
            <span>Abrir Craft</span>
          </button>
          {currentMode === 'SURFACE' && (
            <button
              type="button"
              onClick={() => onStartSurfaceBuild(required)}
              className="flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-xl border border-amber-400/50 bg-amber-500/15 px-3 text-xs font-semibold text-amber-200 transition-colors hover:bg-amber-500/25 active:scale-95 whitespace-nowrap"
            >
              <Hammer className="h-3.5 w-3.5" />
              <span>Construir</span>
            </button>
          )}
        </div>
      </div>
    );
  };

  const renderUpgradeList = (group: 'ship' | 'suit') => {
    const unlocked = group === 'ship' ? hasShipYard : hasSuitForge;
    return (
      <div className="flex flex-col divide-y divide-slate-800/80 rounded-xl border border-slate-800 bg-slate-900/40">
        {UPGRADE_RECIPES.filter((r) => r.group === group).map((recipe) => {
          const level = upgrades[recipe.key];
          const isMax = level >= recipe.maxLevel;
          const cost = !isMax ? recipe.costs[level - 1] : null;
          const canAfford =
            cost !== null &&
            inventory.iron >= cost.iron &&
            inventory.carbon >= cost.carbon &&
            inventory.silicon >= cost.silicon &&
            inventory.ether >= cost.ether &&
            inventory.units >= cost.units;
          const canClick = unlocked && !isMax && canAfford;

          return (
            <div
              key={recipe.key}
              className="flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-center"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  {recipe.icon}
                  <h3 className="text-sm font-semibold text-slate-100">{recipe.title}</h3>
                  <span className="font-mono-num text-xs text-slate-400">
                    · Nv. {level}/{recipe.maxLevel}
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-400">{recipe.desc}</p>
                {cost && (
                  <div className="font-mono-num mt-1.5 flex flex-wrap items-center gap-2 text-[11px] text-slate-300">
                    {cost.iron > 0 && (
                      <span className={inventory.iron < cost.iron ? 'text-rose-400' : ''}>
                        {cost.iron} Fe
                      </span>
                    )}
                    {cost.carbon > 0 && (
                      <span className={inventory.carbon < cost.carbon ? 'text-rose-400' : ''}>
                        {cost.carbon} C
                      </span>
                    )}
                    {cost.silicon > 0 && (
                      <span className={inventory.silicon < cost.silicon ? 'text-rose-400' : ''}>
                        {cost.silicon} Si
                      </span>
                    )}
                    {cost.ether > 0 && (
                      <span className={inventory.ether < cost.ether ? 'text-rose-400' : ''}>
                        {cost.ether} Et
                      </span>
                    )}
                    <span
                      className={inventory.units < cost.units ? 'text-rose-400' : 'text-amber-300'}
                    >
                      {cost.units} U
                    </span>
                  </div>
                )}
              </div>

              <button
                type="button"
                disabled={!canClick}
                onClick={() => onBuyUpgrade(recipe.key)}
                className={`flex min-h-[42px] shrink-0 items-center justify-center gap-1.5 rounded-xl px-4 text-xs font-semibold transition-colors whitespace-nowrap ${
                  isMax
                    ? 'bg-emerald-500/15 text-emerald-400'
                    : !unlocked
                      ? 'cursor-not-allowed border border-slate-700/80 bg-slate-900 text-slate-500'
                      : canAfford
                        ? 'bg-sky-500 text-slate-950 hover:bg-sky-400 active:scale-95'
                        : 'cursor-not-allowed bg-slate-800 text-slate-500'
                }`}
              >
                {isMax ? (
                  'Nível Máximo'
                ) : !unlocked ? (
                  <>
                    <Lock className="h-3.5 w-3.5" />
                    <span>Usar Máquina</span>
                  </>
                ) : (
                  'Melhorar'
                )}
              </button>
            </div>
          );
        })}
      </div>
    );
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-end justify-center bg-black/70 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-3xl border border-slate-700/80 bg-[#0D1220] shadow-2xl transition-[max-width] duration-200 sm:rounded-2xl ${
          tab === 'resources' ? 'max-w-4xl' : 'max-w-2xl'
        }`}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-slate-800 px-5 py-3.5">
          <div className="min-w-0">
            <h2 className="font-pixel text-sm font-bold text-slate-100 sm:text-base">
              {activeMachine ? getStationDef(activeMachine).name : 'Inventário, Hangar e Codex'}
            </h2>
            <p className="mt-0.5 font-mono-num text-xs text-slate-400">
              <span className="text-amber-300">{playerInventory.units} U</span>
              {' · '}
              <span className={playerCargoPct >= 95 ? 'text-rose-400' : 'text-slate-300'}>
                Mochila {playerCargoUsed}/{playerCargoMax}
              </span>
              {nearShip ? (
                <>
                  {' · '}
                  <span className={shipCargoPct >= 95 ? 'text-rose-400' : 'text-emerald-300'}>
                    Nave {shipCargoUsed}/{shipCargoMax}
                  </span>
                </>
              ) : (
                <>
                  {' · '}
                  <span className="text-amber-400">
                    Nave distante{shipDistanceTiles !== null ? ` (${shipDistanceTiles}m)` : ''}
                  </span>
                </>
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar inventário"
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-slate-400 transition-colors hover:bg-slate-800 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Segmented Filter Tabs */}
        <div className="border-b border-slate-800 px-4 py-2.5">
          <div className="grid grid-cols-5 gap-1 rounded-xl bg-slate-900/90 p-1">
            <button
              type="button"
              onClick={() => setTab('resources')}
              className={`flex min-h-[40px] items-center justify-center gap-1 rounded-lg px-1 text-[11px] font-semibold transition-colors sm:text-xs whitespace-nowrap ${
                tab === 'resources'
                  ? 'bg-slate-800 text-white shadow-sm'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Package className="h-3.5 w-3.5 shrink-0" />
              <span>Inventário</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('weapons')}
              className={`flex min-h-[40px] items-center justify-center gap-1 rounded-lg px-1 text-[11px] font-semibold transition-colors sm:text-xs whitespace-nowrap ${
                tab === 'weapons'
                  ? 'bg-slate-800 text-white shadow-sm'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Swords className="h-3.5 w-3.5 shrink-0 text-sky-400" />
              <span>Armas</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('ship')}
              className={`flex min-h-[40px] items-center justify-center gap-1 rounded-lg px-1 text-[11px] font-semibold transition-colors sm:text-xs whitespace-nowrap ${
                tab === 'ship'
                  ? 'bg-slate-800 text-white shadow-sm'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Rocket className="h-3.5 w-3.5 shrink-0 text-orange-400" />
              <span>Nave</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('suit')}
              className={`flex min-h-[40px] items-center justify-center gap-1 rounded-lg px-1 text-[11px] font-semibold transition-colors sm:text-xs whitespace-nowrap ${
                tab === 'suit'
                  ? 'bg-slate-800 text-white shadow-sm'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Wrench className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
              <span>Traje</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('codex')}
              className={`flex min-h-[40px] items-center justify-center gap-1 rounded-lg px-1 text-[11px] font-semibold transition-colors sm:text-xs whitespace-nowrap ${
                tab === 'codex'
                  ? 'bg-slate-800 text-white shadow-sm'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <BookOpen className="h-3.5 w-3.5 shrink-0" />
              <span>Codex</span>
            </button>
          </div>
        </div>

        {/* Tab Body */}
        <div className="custom-scroll flex-1 overflow-y-auto p-4 sm:p-5">
          {tab === 'resources' && (
            <div className="flex flex-col gap-3">
              <RagnarokInventoryView
                currentSystem={currentSystem}
                playerInventory={playerInventory}
                shipInventory={shipInventory}
                nearShip={nearShip}
                shipDistanceTiles={shipDistanceTiles}
                equipment={equipment}
                weapons={weapons}
                shipFuel={shipFuel}
                upgrades={upgrades}
                onOpenCraft={onOpenCraft}
                onTransferResource={onTransferResource}
                onTransferAllToShip={onTransferAllToShip}
                onSellResource={onSellResource}
                onRefuelShip={onRefuelShip}
                onRechargeShield={onRechargeShield}
                onEquipWeapon={onEquipWeapon}
                onEquipOutfit={onEquipOutfit}
                onEquipTool={onEquipTool}
                onToggleAccessory={onToggleAccessory}
              />

              {/* Compact Quick-Action Consumables Strip */}
              <div className="grid grid-cols-1 gap-2 rounded-lg border border-slate-700/75 bg-[#090D19] p-2.5 sm:grid-cols-3">
                <div className="flex items-center justify-between gap-2 rounded-md border border-orange-500/30 bg-orange-950/15 px-2.5 py-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1 text-[11px] font-bold text-orange-200">
                      <Fuel className="h-3.5 w-3.5 shrink-0 text-orange-400" />
                      <span className="truncate">Combustível</span>
                    </div>
                    <div className="font-mono-num text-[10px] text-slate-400">
                      8C · 6Si · Tanque {fuelPct}%
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      disabled={!canCraftThruster}
                      onClick={onCraftThrusterFuel}
                      className="min-h-[34px] whitespace-nowrap rounded bg-orange-400 px-2 text-[11px] font-bold text-slate-950 transition hover:bg-orange-300 disabled:bg-slate-800 disabled:text-slate-500"
                    >
                      +1
                    </button>
                    {canRefuelTank && (
                      <button
                        type="button"
                        onClick={onRefuelShip}
                        className="min-h-[34px] whitespace-nowrap rounded border border-orange-400/60 bg-orange-500/20 px-2 text-[11px] font-bold text-orange-200 transition hover:bg-orange-500/35"
                      >
                        Abast.
                      </button>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 rounded-md border border-emerald-500/30 bg-emerald-950/15 px-2.5 py-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1 text-[11px] font-bold text-emerald-200">
                      <HeartPulse className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                      <span className="truncate">Escudo 100%</span>
                    </div>
                    <div className="font-mono-num text-[10px] text-slate-400">6 Carbono</div>
                  </div>
                  <button
                    type="button"
                    disabled={!canRechargeShield}
                    onClick={onRechargeShield}
                    className="min-h-[34px] shrink-0 whitespace-nowrap rounded bg-emerald-500 px-2.5 text-[11px] font-bold text-slate-950 transition hover:bg-emerald-400 disabled:bg-slate-800 disabled:text-slate-500"
                  >
                    Recarregar
                  </button>
                </div>

                <div className="flex items-center justify-between gap-2 rounded-md border border-pink-500/30 bg-pink-950/15 px-2.5 py-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1 text-[11px] font-bold text-pink-200">
                      <Sparkles className="h-3.5 w-3.5 shrink-0 text-pink-400" />
                      <span className="truncate">Célula Dobra</span>
                    </div>
                    <div className="font-mono-num text-[10px] text-slate-400">10C · 8Éter</div>
                  </div>
                  <button
                    type="button"
                    disabled={!canCraftFuel}
                    onClick={onCraftWarpFuel}
                    className="min-h-[34px] shrink-0 whitespace-nowrap rounded bg-pink-500 px-2.5 text-[11px] font-bold text-slate-950 transition hover:bg-pink-400 disabled:bg-slate-800 disabled:text-slate-500"
                  >
                    Criar +1
                  </button>
                </div>
              </div>
            </div>
          )}

          {tab === 'weapons' && (
            <div className="flex flex-col gap-3.5">
              {renderMachineBanner('weapon_bench')}

              <div className="flex flex-col divide-y divide-slate-800/80 rounded-xl border border-slate-800 bg-slate-900/40">
                {WEAPONS_CATALOG.map((w, idx) => {
                  const lvl = weapons.levels[w.id] || 0;
                  const unlocked = lvl > 0;
                  const isMax = lvl >= 5;
                  const isEquipped = weapons.equipped === w.id;
                  const nextCost = !unlocked ? w.craftCost : !isMax ? w.upgradeCosts[lvl - 1] : null;
                  const affordable = nextCost !== null && canAffordCost(inventory, nextCost);
                  const runtime = getWeaponRuntimeStats(w.id, Math.max(1, lvl));
                  const shotsPerSec = (1 / Math.max(0.08, runtime.cooldown)).toFixed(1);

                  return (
                    <div key={w.id} className="flex flex-col gap-3 p-4">
                      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className="h-3 w-3 shrink-0 rounded-sm"
                              style={{ backgroundColor: w.color }}
                            />
                            <h3 className="text-sm font-semibold text-slate-100">
                              [{idx + 1}] {w.name}
                            </h3>
                            <span className="font-mono-num text-xs text-slate-400">
                              {unlocked ? `Nv. ${lvl}/5` : `Tier ${w.tier} · Não fabricada`}
                            </span>
                            {isEquipped && (
                              <span
                                className="text-[11px] font-bold"
                                style={{ color: w.color }}
                              >
                                · Equipada
                              </span>
                            )}
                          </div>

                          <p className="mt-1 text-xs text-slate-400">{w.desc}</p>

                          <div className="font-mono-num mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-300">
                            <span>
                              Dano:{' '}
                              <strong className="text-slate-100">
                                {runtime.damage}
                                {runtime.pellets > 1 ? `×${runtime.pellets}` : ''}
                              </strong>
                            </span>
                            <span>
                              Cadência: <strong className="text-slate-100">{shotsPerSec}/s</strong>
                            </span>
                            <span>
                              Alcance: <strong className="text-slate-100">{w.rangeTiles.toFixed(1)}m</strong>
                            </span>
                            <span style={{ color: w.color }}>{w.role}</span>
                          </div>

                          {nextCost && (
                            <div className="font-mono-num mt-1.5 flex flex-wrap items-center gap-2 text-[11px] text-slate-300">
                              <span className="text-slate-500">
                                {unlocked ? `Nv.${lvl}→${lvl + 1}:` : 'Fabricação:'}
                              </span>
                              {nextCost.iron > 0 && (
                                <span className={inventory.iron < nextCost.iron ? 'text-rose-400' : ''}>
                                  {nextCost.iron} Fe
                                </span>
                              )}
                              {nextCost.carbon > 0 && (
                                <span
                                  className={inventory.carbon < nextCost.carbon ? 'text-rose-400' : ''}
                                >
                                  {nextCost.carbon} C
                                </span>
                              )}
                              {nextCost.silicon > 0 && (
                                <span
                                  className={inventory.silicon < nextCost.silicon ? 'text-rose-400' : ''}
                                >
                                  {nextCost.silicon} Si
                                </span>
                              )}
                              {nextCost.ether > 0 && (
                                <span
                                  className={inventory.ether < nextCost.ether ? 'text-rose-400' : ''}
                                >
                                  {nextCost.ether} Et
                                </span>
                              )}
                              {nextCost.ancientCore > 0 && (
                                <span
                                  className={
                                    inventory.ancientCore < nextCost.ancientCore
                                      ? 'text-rose-400'
                                      : 'text-amber-300'
                                  }
                                >
                                  {nextCost.ancientCore} Núcleo Ancestral
                                </span>
                              )}
                              {nextCost.units > 0 && (
                                <span
                                  className={
                                    inventory.units < nextCost.units
                                      ? 'text-rose-400'
                                      : 'text-amber-300'
                                  }
                                >
                                  {nextCost.units} U
                                </span>
                              )}
                            </div>
                          )}
                        </div>

                        <div className="flex shrink-0 flex-wrap items-center gap-2">
                          {unlocked && (
                            <button
                              type="button"
                              disabled={isEquipped}
                              onClick={() => onEquipWeapon(w.id)}
                              className={`min-h-[40px] rounded-xl border px-3.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                                isEquipped
                                  ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                                  : 'border-slate-600 bg-slate-800 text-slate-100 hover:border-sky-400 hover:text-sky-300 active:scale-95'
                              }`}
                            >
                              {isEquipped ? 'Equipada' : 'Equipar'}
                            </button>
                          )}

                          <button
                            type="button"
                            disabled={isMax || !hasWeaponBench || !affordable}
                            onClick={() => onCraftOrUpgradeWeapon(w.id)}
                            className={`flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                              isMax
                                ? 'bg-emerald-500/15 text-emerald-400'
                                : !hasWeaponBench
                                  ? 'cursor-not-allowed border border-slate-700/80 bg-slate-900 text-slate-500'
                                  : affordable
                                    ? 'bg-sky-500 text-slate-950 hover:bg-sky-400 active:scale-95'
                                    : 'cursor-not-allowed bg-slate-800 text-slate-500'
                            }`}
                          >
                            {isMax ? (
                              'Nv. Máx'
                            ) : !hasWeaponBench ? (
                              <>
                                <Lock className="h-3.5 w-3.5" />
                                <span>Bancada</span>
                              </>
                            ) : unlocked ? (
                              `Melhorar Nv.${lvl + 1}`
                            ) : (
                              'Fabricar'
                            )}
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {tab === 'ship' && (
            <div className="flex flex-col gap-4">
              {renderMachineBanner('ship_yard')}

              {/* Live Ship Showcase & Specs */}
              <div className="flex flex-col gap-4 rounded-xl border border-slate-800 bg-slate-900/40 p-4 sm:flex-row sm:items-center">
                <ShipHangarPreview
                  hullLevel={upgrades.shipHullLevel}
                  engineLevel={upgrades.shipEngineLevel}
                  paintId={upgrades.shipPaint}
                />
                <div className="flex flex-1 flex-col gap-2">
                  <div>
                    <h3 className="font-pixel text-sm font-bold text-slate-100">
                      {shipClass.name}
                    </h3>
                    <p className="text-xs text-slate-400">
                      {shipClass.role} · {shipClass.sizeLabel}
                    </p>
                  </div>

                  <div className="font-mono-num grid grid-cols-2 gap-x-4 gap-y-1 text-xs text-slate-300">
                    <div>
                      Canhões: <span className="text-sky-300">{shipClass.cannons}x Laser</span>
                    </div>
                    <div>
                      Porão:{' '}
                      <span className="text-emerald-300">
                        {CARGO_CAPACITIES[upgrades.shipCargoLevel - 1]}
                      </span>
                    </div>
                    <div>
                      Velocidade:{' '}
                      <span className="text-amber-300">Nv. {upgrades.shipEngineLevel}/5</span>
                    </div>
                    <div>
                      Dobra:{' '}
                      <span className="text-pink-300">
                        {getShipHyperdriveRange(upgrades.shipHyperdriveLevel)} AL
                      </span>
                    </div>
                  </div>

                  {/* Paint / Visual Customization Selector */}
                  <div className="mt-1">
                    <div className="text-[11px] font-medium text-slate-400">
                      Pintura da Nave · {SHIP_PAINTS[upgrades.shipPaint].name}
                      {!hasShipYard && ' (Requer Estação Naval)'}
                    </div>
                    <div className="mt-1.5 flex flex-wrap items-center gap-2">
                      {paintIds.map((pid) => {
                        const p = SHIP_PAINTS[pid];
                        const active = upgrades.shipPaint === pid;
                        return (
                          <button
                            key={pid}
                            type="button"
                            disabled={!hasShipYard}
                            onClick={() => onChangeShipPaint(pid)}
                            title={hasShipYard ? p.name : 'Use a Estação Naval para repintar'}
                            className={`flex h-9 w-9 items-center justify-center rounded-lg border transition-transform ${
                              !hasShipYard
                                ? 'cursor-not-allowed opacity-45'
                                : 'active:scale-95'
                            } ${
                              active
                                ? 'border-white ring-2 ring-sky-400/60'
                                : 'border-slate-700 hover:border-slate-500'
                            }`}
                            style={{ backgroundColor: p.trim }}
                          >
                            <span
                              className="h-4 w-4 rounded-sm"
                              style={{ backgroundColor: p.accent }}
                            />
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>

              {/* Ship Tank Quick Fuel Controls */}
              <div className="flex flex-col items-start justify-between gap-3 rounded-xl border border-orange-500/35 bg-orange-950/15 p-3.5 sm:flex-row sm:items-center">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-xs font-semibold text-orange-200">
                    <Fuel className="h-4 w-4 text-orange-400" />
                    <span>Tanque da Nave · {fuelPct}%</span>
                    <span className="font-mono-num text-slate-400">
                      ({inventory.thrusterFuel} células no porão)
                    </span>
                  </div>
                  <p className="mt-0.5 text-[11px] text-slate-400">
                    Sem combustível o motor não dá partida · Fabricação: 8 Carbono + 6 Silício.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={!canCraftThruster}
                    onClick={onCraftThrusterFuel}
                    className={`min-h-[40px] rounded-xl px-3.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                      canCraftThruster
                        ? 'bg-orange-400 text-slate-950 hover:bg-orange-300 active:scale-95'
                        : 'cursor-not-allowed bg-slate-800 text-slate-500'
                    }`}
                  >
                    Fabricar +1
                  </button>
                  <button
                    type="button"
                    disabled={!canRefuelTank}
                    onClick={onRefuelShip}
                    className={`min-h-[40px] rounded-xl border px-3.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                      canRefuelTank
                        ? 'border-orange-400/70 bg-orange-500/20 text-orange-200 hover:bg-orange-500/30 active:scale-95'
                        : 'cursor-not-allowed border-slate-800 bg-slate-900 text-slate-600'
                    }`}
                  >
                    Abastecer (+45%)
                  </button>
                </div>
              </div>

              {/* Ship Upgrade Tracks */}
              {renderUpgradeList('ship')}
            </div>
          )}

          {tab === 'suit' && (
            <div className="flex flex-col gap-3.5">
              {renderMachineBanner('suit_forge')}
              {renderUpgradeList('suit')}
            </div>
          )}

          {tab === 'codex' && (
            <div className="flex flex-col gap-4">
              {/* Long-Term Career Milestones */}
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-3">
                  <div className="text-[11px] text-slate-400">Galáxias</div>
                  <div className="font-mono-num mt-1 text-lg font-bold text-pink-300">
                    {stats.galaxiesVisited.length}
                  </div>
                </div>
                <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-3">
                  <div className="text-[11px] text-slate-400">Saltos Estelares</div>
                  <div className="font-mono-num mt-1 text-lg font-bold text-sky-300">
                    {stats.totalJumps}
                  </div>
                </div>
                <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-3">
                  <div className="text-[11px] text-slate-400">Hostis Abatidos</div>
                  <div className="font-mono-num mt-1 text-lg font-bold text-rose-300">
                    {stats.mobsDefeated}
                  </div>
                </div>
                <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-3">
                  <div className="text-[11px] text-slate-400">Chefes Derrotados</div>
                  <div className="font-mono-num mt-1 text-lg font-bold text-amber-300">
                    {stats.bossesDefeated}
                  </div>
                </div>
              </div>

              {/* Current Planet's Procedural Ecosystem Roster (Mystery-driven!) */}
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xs font-semibold text-slate-300">
                    Pesquisa Planetária · {currentPlanet.name} ({currentPlanet.biomeLabel})
                  </h3>
                  <span className="font-mono-num text-xs font-semibold text-sky-300">
                    {planetSurveyCount}/6
                  </span>
                </div>
                <p className="mt-0.5 text-[11px] text-slate-400">
                  Atmosfera: {currentPlanet.atmosphere.composition} · Clima: {currentPlanet.climateLabel}
                </p>

                <div className="mt-2 flex flex-col divide-y divide-slate-800/80 rounded-xl border border-slate-800 bg-slate-900/40">
                  {planetMobEntries.map(({ mob, discovered, role, hint }) => (
                    <div key={mob.id} className="flex items-center justify-between gap-3 px-3.5 py-2.5">
                      <div className="flex min-w-0 items-center gap-3">
                        <MobCodexThumb blueprint={mob} discovered={discovered} />
                        <div className="min-w-0">
                          <div className="truncate text-sm font-semibold text-slate-100">
                            {discovered ? mob.speciesName : `??? · ${role}`}
                          </div>
                          <div className="text-xs text-slate-400">
                            {discovered ? (
                              <>
                                {role} ·{' '}
                                {mob.hostile
                                  ? mob.attackStyle === 'ranged'
                                    ? 'Ataque à distância'
                                    : 'Corpo-a-corpo'
                                  : 'Inofensiva'}
                              </>
                            ) : (
                              hint
                            )}
                          </div>
                        </div>
                      </div>
                      <span
                        className={`font-mono-num shrink-0 text-xs font-semibold ${
                          !discovered
                            ? 'text-slate-500'
                            : mob.hostile
                              ? 'text-rose-400'
                              : 'text-emerald-400'
                        }`}
                      >
                        {discovered ? `HP ${mob.maxHp}` : '???'}
                      </span>
                    </div>
                  ))}

                  {/* Flora & Weather Event rows */}
                  <div className="flex items-center justify-between gap-3 px-3.5 py-2.5">
                    <div className="flex min-w-0 items-center gap-3">
                      <div
                        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border ${
                          floraDiscovered
                            ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                            : 'border-slate-800 bg-[#080C17] text-slate-500'
                        }`}
                      >
                        {floraDiscovered ? <Leaf className="h-4 w-4" /> : <Lock className="h-4 w-4" />}
                      </div>
                      <div className="min-w-0">
                        <div className="truncate text-sm font-semibold text-slate-100">
                          {floraDiscovered ? currentPlanet.floraSpeciesName : '??? · Flora Nativa'}
                        </div>
                        <div className="text-xs text-slate-400">
                          {floraDiscovered
                            ? currentPlanet.floraTrait
                            : 'Use o Scan próximo à vegetação do planeta'}
                        </div>
                      </div>
                    </div>
                    <span className="shrink-0 text-xs font-semibold text-emerald-400">
                      {floraDiscovered ? 'Flora' : '???'}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-3 px-3.5 py-2.5">
                    <div className="flex min-w-0 items-center gap-3">
                      <div
                        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border ${
                          weatherDiscovered
                            ? 'border-amber-500/40 bg-amber-500/10 text-amber-300'
                            : 'border-slate-800 bg-[#080C17] text-slate-500'
                        }`}
                      >
                        <CloudLightning className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="truncate text-sm font-semibold text-slate-100">
                          {weatherDiscovered
                            ? currentPlanet.weatherEvent.name
                            : '??? · Evento Climático'}
                        </div>
                        <div className="text-xs text-slate-400">
                          {weatherDiscovered
                            ? currentPlanet.weatherEvent.effectSummary
                            : currentPlanet.weatherEvent.briefHint}
                        </div>
                      </div>
                    </div>
                    <span className="shrink-0 text-xs font-semibold text-amber-300">
                      {weatherDiscovered ? 'Clima' : '???'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Discovery Log */}
              <div>
                <h3 className="text-xs font-semibold text-slate-300">
                  Registro de Descobertas ({discoveries.length})
                </h3>
                {discoveries.length === 0 ? (
                  <div className="mt-2 rounded-xl border border-slate-800 bg-slate-900/40 p-5 text-center text-xs text-slate-400">
                    Use o botão <strong className="text-slate-200">Scan</strong> para catalogar criaturas, flora e monólitos.
                  </div>
                ) : (
                  <div className="mt-2 flex flex-col divide-y divide-slate-800/80 rounded-xl border border-slate-800 bg-slate-900/40">
                    {discoveries.slice(0, 40).map((entry) => (
                      <div
                        key={entry.id}
                        className="flex items-center justify-between gap-3 px-4 py-2.5"
                      >
                        <div className="min-w-0">
                          <div className="truncate text-sm font-semibold text-slate-100">
                            {entry.name}
                          </div>
                          <div className="mt-0.5 text-xs text-slate-400">
                            {entry.subtitle} · {entry.planetName}
                          </div>
                        </div>
                        <span className="font-mono-num shrink-0 text-xs font-semibold text-amber-300">
                          +{entry.reward} U
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Reset Save Control */}
              <div className="flex items-center justify-between rounded-xl border border-slate-800/80 bg-slate-900/30 px-4 py-3">
                <span className="text-xs text-slate-400">
                  Progresso salvo localmente neste dispositivo.
                </span>
                {!confirmReset ? (
                  <button
                    type="button"
                    onClick={() => setConfirmReset(true)}
                    className="flex min-h-[38px] items-center gap-1.5 rounded-lg px-3 text-xs font-medium text-rose-400 hover:bg-rose-500/10 whitespace-nowrap"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>Reiniciar</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmReset(false);
                      onResetSave();
                    }}
                    className="min-h-[38px] rounded-lg bg-rose-500 px-3 text-xs font-semibold text-white whitespace-nowrap"
                  >
                    Confirmar Reset
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
