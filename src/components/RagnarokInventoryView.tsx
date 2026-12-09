import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Coins,
  Flame,
  Hammer,
  HeartPulse,
  Lock,
  PackageCheck,
  Rocket,
  Sparkles,
} from 'lucide-react';
import {
  ACCESSORIES_CATALOG,
  getAccessoryDef,
  getMaxPlayerCargoCapacity,
  getOutfitDef,
  getToolDef,
  OUTFITS_CATALOG,
  TOOLS_CATALOG,
} from '../game/crafting';
import { drawPlayerPixel } from '../game/sprites';
import {
  AccessoryId,
  EquipmentState,
  Inventory,
  OutfitId,
  ResourceId,
  SellableResourceId,
  StarSystem,
  ToolId,
  Upgrades,
  WeaponId,
  WeaponLoadout,
} from '../game/types';
import { getWeaponDef, getWeaponRuntimeStats, WEAPONS_CATALOG } from '../game/weapons';
import {
  ECONOMY_META,
  getMaxCargoCapacity,
  getTotalCargoUsed,
  RESOURCE_META,
  STAR_COLOR_META,
} from '../game/worldGen';
import { PixelIconSpec, PixelItemIcon } from './PixelItemIcon';

export type RoCharCategory = 'all' | 'raw' | 'parts' | 'equip';
export type RoShipCategory = 'all' | 'raw' | 'parts';

const RAW_RESOURCES: ResourceId[] = ['carbon', 'iron', 'silicon', 'ether', 'ancientCore'];
const PART_RESOURCES: ResourceId[] = [
  'thrusterFuel',
  'warpFuel',
  'refinedAlloy',
  'synthFiber',
  'precisionCircuit',
  'armorWeave',
  'resonantCrystal',
];

const RESOURCE_WEIGHT: Record<ResourceId, number> = {
  carbon: 1,
  iron: 1,
  silicon: 1,
  ether: 1,
  thrusterFuel: 2,
  warpFuel: 4,
  ancientCore: 3,
  refinedAlloy: 2,
  synthFiber: 2,
  precisionCircuit: 2,
  armorWeave: 2,
  resonantCrystal: 2,
};

const RESOURCE_DESC: Record<ResourceId, string> = {
  carbon: 'Biomassa energética básica. Usado em combustível, bancadas e recarga de escudo.',
  iron: 'Minério metálico estrutural. Base para ligas refinadas, armas e casco da nave.',
  silicon: 'Mineral semicondutor dourado. Essencial para fibras, circuitos e sensores.',
  ether: 'Energia cristalina rara de cavernas e asteroides. Alimenta dobras e itens avançados.',
  thrusterFuel: 'Combustível refinado de propulsão. Abastece a nave para decolar e voar.',
  warpFuel: 'Célula hiperespacial. Permite saltos entre sistemas solares e galáxias.',
  ancientCore: 'Relíquia rara deixada por chefes de dungeons. Usada nos equipamentos supremos.',
  refinedAlloy: 'Liga metálica industrial fundida na Bancada Básica.',
  synthFiber: 'Tecido sintético resistente fabricado na Bancada Básica.',
  precisionCircuit: 'Microcircuito exclusivo da Mesa de Ferramentas. Requisito para armas e nave.',
  armorWeave: 'Malha balística exclusiva da Estação de Roupas. Requisito para trajes pesados.',
  resonantCrystal: 'Cristal exclusivo da Bancada de Acessórios. Requisito para engenharia naval.',
};

const SELL_PRICES: Partial<Record<ResourceId, number>> = {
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

interface RoSlotEntry {
  key: string;
  source: 'player' | 'ship';
  spec: PixelIconSpec;
  name: string;
  categoryLabel: string;
  desc: string;
  bonusLabel?: string;
  quantity?: number;
  weightEach: number;
  equipped?: boolean;
  badgeText?: string;
  accentColor: string;
}

interface RagnarokInventoryViewProps {
  currentSystem: StarSystem;
  playerInventory: Inventory;
  shipInventory: Inventory;
  nearShip: boolean;
  shipDistanceTiles: number | null;
  equipment: EquipmentState;
  weapons: WeaponLoadout;
  shipFuel: number;
  upgrades: Upgrades;
  onOpenCraft: () => void;
  onTransferResource: (resource: ResourceId, from: 'player' | 'ship', amount: number) => void;
  onTransferAllToShip: () => void;
  onSellResource: (
    resource: Exclude<ResourceId, 'warpFuel'>,
    amount: number,
    source: 'player' | 'ship'
  ) => void;
  onRefuelShip: () => void;
  onRechargeShield: () => void;
  onEquipWeapon: (id: WeaponId) => void;
  onEquipOutfit: (id: OutfitId) => void;
  onEquipTool: (id: ToolId) => void;
  onToggleAccessory: (id: AccessoryId) => void;
}

const ExplorerLivePortrait: React.FC<{ outfitId: OutfitId; weaponId: WeaponId }> = ({
  outfitId,
  weaponId,
}) => {
  const ref = useRef<HTMLCanvasElement | null>(null);
  const wColor = getWeaponDef(weaponId).color;

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let raf = 0;
    const start = performance.now();
    const render = (now: number) => {
      const t = (now - start) / 1000;
      ctx.imageSmoothingEnabled = false;
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      // Subtle classic RO pedestal shadow & grid floor
      ctx.fillStyle = '#0B1224';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = 'rgba(56, 189, 248, 0.12)';
      ctx.fillRect(10, 44, 36, 8);
      ctx.fillStyle = 'rgba(56, 189, 248, 0.22)';
      ctx.fillRect(14, 46, 28, 4);

      ctx.save();
      ctx.scale(2.5, 2.5);
      drawPlayerPixel(ctx, 11.2, 16.2, 0, t * 0.45, false, 0, t, wColor, outfitId);
      ctx.restore();

      raf = requestAnimationFrame(render);
    };
    raf = requestAnimationFrame(render);
    return () => cancelAnimationFrame(raf);
  }, [outfitId, wColor]);

  return (
    <canvas
      ref={ref}
      width={56}
      height={56}
      className="h-14 w-14 shrink-0 rounded-md border border-slate-600/80 bg-[#0B1224]"
      style={{ imageRendering: 'pixelated' }}
    />
  );
};

export const RagnarokInventoryView: React.FC<RagnarokInventoryViewProps> = ({
  currentSystem,
  playerInventory,
  shipInventory,
  nearShip,
  shipDistanceTiles,
  equipment,
  weapons,
  shipFuel,
  upgrades,
  onOpenCraft,
  onTransferResource,
  onTransferAllToShip,
  onSellResource,
  onRefuelShip,
  onRechargeShield,
  onEquipWeapon,
  onEquipOutfit,
  onEquipTool,
  onToggleAccessory,
}) => {
  const [charTab, setCharTab] = useState<RoCharCategory>('all');
  const [shipTab, setShipTab] = useState<RoShipCategory>('all');
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [dragOverTarget, setDragOverTarget] = useState<'player' | 'ship' | null>(null);

  const economyMeta = ECONOMY_META[currentSystem.economyType];
  const starMeta = STAR_COLOR_META[currentSystem.starColor];

  const getDynamicSellInfo = (resId: SellableResourceId) => {
    const base = SELL_PRICES[resId] ?? 0;
    const mult = currentSystem.priceMultipliers[resId] ?? 1;
    const price = base > 0 ? Math.max(1, Math.round(base * mult)) : 0;
    const pctDelta = Math.round((mult - 1) * 100);
    const trend: 'high' | 'low' | 'neutral' =
      mult >= 1.12 ? 'high' : mult <= 0.88 ? 'low' : 'neutral';
    return { base, mult, price, pctDelta, trend };
  };

  const playerCargoUsed = getTotalCargoUsed(playerInventory);
  const playerCargoMax = getMaxPlayerCargoCapacity(equipment);
  const playerPct = Math.min(100, Math.round((playerCargoUsed / Math.max(1, playerCargoMax)) * 100));

  const shipCargoUsed = getTotalCargoUsed(shipInventory);
  const shipCargoMax = getMaxCargoCapacity(upgrades.shipCargoLevel);
  const shipPct = Math.min(100, Math.round((shipCargoUsed / Math.max(1, shipCargoMax)) * 100));

  // Build Character Inventory slots (resources + unlocked equipment)
  const playerEntries = useMemo<RoSlotEntry[]>(() => {
    const list: RoSlotEntry[] = [];

    const addResourceSlots = (ids: ResourceId[], categoryLabel: string) => {
      for (const id of ids) {
        const qty = playerInventory[id] || 0;
        if (qty <= 0) continue;
        const meta = RESOURCE_META[id];
        list.push({
          key: `player:res:${id}`,
          source: 'player',
          spec: { kind: 'resource', id },
          name: meta.name,
          categoryLabel,
          desc: RESOURCE_DESC[id],
          quantity: qty,
          weightEach: RESOURCE_WEIGHT[id],
          accentColor: meta.color,
        });
      }
    };

    if (charTab === 'all' || charTab === 'raw') {
      addResourceSlots(RAW_RESOURCES, 'Minério / Item');
    }
    if (charTab === 'all' || charTab === 'parts') {
      addResourceSlots(PART_RESOURCES, 'Peça / Combustível');
    }
    if (charTab === 'all' || charTab === 'equip') {
      // Unlocked weapons
      for (const w of WEAPONS_CATALOG) {
        const lvl = weapons.levels[w.id] || 0;
        if (lvl <= 0) continue;
        const runtime = getWeaponRuntimeStats(w.id, lvl);
        list.push({
          key: `player:weapon:${w.id}`,
          source: 'player',
          spec: { kind: 'weapon', id: w.id },
          name: w.name,
          categoryLabel: `Arma · Nv.${lvl}`,
          desc: w.desc,
          bonusLabel: `Dano ${runtime.damage} · ${(1 / Math.max(0.08, runtime.cooldown)).toFixed(1)} tiros/s`,
          weightEach: 0,
          equipped: weapons.equipped === w.id,
          badgeText: `+${lvl}`,
          accentColor: w.color,
        });
      }
      // Unlocked outfits
      for (const o of OUTFITS_CATALOG) {
        if (!equipment.unlockedOutfits.includes(o.id)) continue;
        list.push({
          key: `player:outfit:${o.id}`,
          source: 'player',
          spec: { kind: 'outfit', id: o.id },
          name: o.name,
          categoryLabel: `Traje · Tier ${o.tier}`,
          desc: o.desc,
          bonusLabel: o.bonusLabel,
          weightEach: 0,
          equipped: equipment.equippedOutfit === o.id,
          accentColor: o.accent,
        });
      }
      // Unlocked tools
      for (const t of TOOLS_CATALOG) {
        if (!equipment.unlockedTools.includes(t.id)) continue;
        list.push({
          key: `player:tool:${t.id}`,
          source: 'player',
          spec: { kind: 'tool', id: t.id },
          name: t.name,
          categoryLabel: `Ferramenta · Tier ${t.tier}`,
          desc: t.desc,
          bonusLabel: t.bonusLabel,
          weightEach: 0,
          equipped: equipment.equippedTool === t.id,
          accentColor: t.accentColor,
        });
      }
      // Unlocked accessories
      for (const a of ACCESSORIES_CATALOG) {
        if (!equipment.unlockedAccessories.includes(a.id)) continue;
        list.push({
          key: `player:acc:${a.id}`,
          source: 'player',
          spec: { kind: 'accessory', id: a.id },
          name: a.name,
          categoryLabel: `Acessório · Tier ${a.tier}`,
          desc: a.desc,
          bonusLabel: a.bonusLabel,
          weightEach: 0,
          equipped: equipment.equippedAccessories.includes(a.id),
          accentColor: a.accentColor,
        });
      }
    }

    return list;
  }, [charTab, playerInventory, weapons, equipment]);

  // Build Ship Storage (Kafra) slots
  const shipEntries = useMemo<RoSlotEntry[]>(() => {
    if (!nearShip) return [];
    const list: RoSlotEntry[] = [];
    const addShipResources = (ids: ResourceId[], categoryLabel: string) => {
      for (const id of ids) {
        const qty = shipInventory[id] || 0;
        if (qty <= 0) continue;
        const meta = RESOURCE_META[id];
        list.push({
          key: `ship:res:${id}`,
          source: 'ship',
          spec: { kind: 'resource', id },
          name: meta.name,
          categoryLabel,
          desc: RESOURCE_DESC[id],
          quantity: qty,
          weightEach: RESOURCE_WEIGHT[id],
          accentColor: meta.color,
        });
      }
    };
    if (shipTab === 'all' || shipTab === 'raw') {
      addShipResources(RAW_RESOURCES, 'Minério / Item');
    }
    if (shipTab === 'all' || shipTab === 'parts') {
      addShipResources(PART_RESOURCES, 'Peça / Combustível');
    }
    return list;
  }, [nearShip, shipTab, shipInventory]);

  // Lookup selected item across all visible & equipped entries
  const allSelectableEntries = useMemo(() => {
    const map = new Map<string, RoSlotEntry>();
    for (const e of playerEntries) map.set(e.key, e);
    for (const e of shipEntries) map.set(e.key, e);
    // Also ensure equipped strip items are always selectable even when filtered out by tab
    const eqWeapon = getWeaponDef(weapons.equipped);
    const eqWepLvl = weapons.levels[weapons.equipped] || 1;
    const eqWepKey = `player:weapon:${weapons.equipped}`;
    if (!map.has(eqWepKey)) {
      const rt = getWeaponRuntimeStats(eqWeapon.id, eqWepLvl);
      map.set(eqWepKey, {
        key: eqWepKey,
        source: 'player',
        spec: { kind: 'weapon', id: eqWeapon.id },
        name: eqWeapon.name,
        categoryLabel: `Arma · Nv.${eqWepLvl}`,
        desc: eqWeapon.desc,
        bonusLabel: `Dano ${rt.damage} · ${(1 / Math.max(0.08, rt.cooldown)).toFixed(1)} tiros/s`,
        weightEach: 0,
        equipped: true,
        badgeText: `+${eqWepLvl}`,
        accentColor: eqWeapon.color,
      });
    }
    const eqOutfit = getOutfitDef(equipment.equippedOutfit);
    const eqOutfitKey = `player:outfit:${eqOutfit.id}`;
    if (!map.has(eqOutfitKey)) {
      map.set(eqOutfitKey, {
        key: eqOutfitKey,
        source: 'player',
        spec: { kind: 'outfit', id: eqOutfit.id },
        name: eqOutfit.name,
        categoryLabel: `Traje · Tier ${eqOutfit.tier}`,
        desc: eqOutfit.desc,
        bonusLabel: eqOutfit.bonusLabel,
        weightEach: 0,
        equipped: true,
        accentColor: eqOutfit.accent,
      });
    }
    const eqTool = getToolDef(equipment.equippedTool);
    const eqToolKey = `player:tool:${eqTool.id}`;
    if (!map.has(eqToolKey)) {
      map.set(eqToolKey, {
        key: eqToolKey,
        source: 'player',
        spec: { kind: 'tool', id: eqTool.id },
        name: eqTool.name,
        categoryLabel: `Ferramenta · Tier ${eqTool.tier}`,
        desc: eqTool.desc,
        bonusLabel: eqTool.bonusLabel,
        weightEach: 0,
        equipped: true,
        accentColor: eqTool.accentColor,
      });
    }
    for (const accId of equipment.equippedAccessories) {
      const a = getAccessoryDef(accId);
      const aKey = `player:acc:${a.id}`;
      if (!map.has(aKey)) {
        map.set(aKey, {
          key: aKey,
          source: 'player',
          spec: { kind: 'accessory', id: a.id },
          name: a.name,
          categoryLabel: `Acessório · Tier ${a.tier}`,
          desc: a.desc,
          bonusLabel: a.bonusLabel,
          weightEach: 0,
          equipped: true,
          accentColor: a.accentColor,
        });
      }
    }
    return map;
  }, [playerEntries, shipEntries, weapons, equipment]);

  const selectedEntry = useMemo<RoSlotEntry | null>(() => {
    if (selectedKey && allSelectableEntries.has(selectedKey)) {
      return allSelectableEntries.get(selectedKey) || null;
    }
    return playerEntries[0] || shipEntries[0] || null;
  }, [selectedKey, allSelectableEntries, playerEntries, shipEntries]);

  const handleSlotDoubleClick = (entry: RoSlotEntry) => {
    if (entry.spec.kind === 'resource') {
      if (!nearShip) return;
      const amt = Math.min(10, entry.quantity || 1);
      onTransferResource(entry.spec.id, entry.source, amt);
      return;
    }
    if (entry.spec.kind === 'weapon') {
      onEquipWeapon(entry.spec.id);
    } else if (entry.spec.kind === 'outfit') {
      onEquipOutfit(entry.spec.id);
    } else if (entry.spec.kind === 'tool') {
      onEquipTool(entry.spec.id);
    } else if (entry.spec.kind === 'accessory') {
      onToggleAccessory(entry.spec.id);
    }
  };

  const handleDragStart = (e: React.DragEvent, entry: RoSlotEntry) => {
    if (entry.spec.kind !== 'resource' || !nearShip) {
      e.preventDefault();
      return;
    }
    e.dataTransfer.setData(
      'application/x-astropixel-item',
      JSON.stringify({
        resource: entry.spec.id,
        from: entry.source,
        qty: entry.quantity || 1,
      })
    );
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDropOnWindow = (e: React.DragEvent, target: 'player' | 'ship') => {
    e.preventDefault();
    setDragOverTarget(null);
    if (!nearShip) return;
    const raw = e.dataTransfer.getData('application/x-astropixel-item');
    if (!raw) return;
    try {
      const parsed = JSON.parse(raw) as {
        resource: ResourceId;
        from: 'player' | 'ship';
        qty: number;
      };
      if (parsed.from === target) return;
      onTransferResource(parsed.resource, parsed.from, parsed.qty);
    } catch {
      // ignore malformed drop
    }
  };

  const charGridCount = Math.max(20, Math.ceil(playerEntries.length / 5) * 5);
  const shipGridCount = Math.max(20, Math.ceil(shipEntries.length / 5) * 5);

  const equippedOutfitDef = getOutfitDef(equipment.equippedOutfit);
  const equippedToolDef = getToolDef(equipment.equippedTool);
  const equippedWeaponDef = getWeaponDef(weapons.equipped);
  const acc0 = equipment.equippedAccessories[0] || null;
  const acc1 = equipment.equippedAccessories[1] || null;

  const renderSlotCell = (entry: RoSlotEntry | null, idx: number, prefix: string) => {
    if (!entry) {
      return (
        <div
          key={`${prefix}-empty-${idx}`}
          className="flex aspect-square min-h-[48px] items-center justify-center rounded-[5px] border border-slate-800/90 bg-[#070B15] shadow-[inset_0_2px_5px_rgba(0,0,0,0.75)]"
        />
      );
    }

    const isSelected = selectedEntry?.key === entry.key;
    const isDraggable = entry.spec.kind === 'resource' && nearShip;

    return (
      <button
        key={entry.key}
        type="button"
        draggable={isDraggable}
        onDragStart={(e) => handleDragStart(e, entry)}
        onClick={() => setSelectedKey(entry.key)}
        onDoubleClick={() => handleSlotDoubleClick(entry)}
        title={`${entry.name}${entry.quantity ? ` (${entry.quantity})` : ''}${
          isDraggable ? ' · Duplo clique ou arraste para transferir' : ''
        }`}
        className={`group relative flex aspect-square min-h-[48px] items-center justify-center rounded-[5px] border transition-colors ${
          isSelected
            ? 'border-sky-400 bg-sky-500/20 shadow-[inset_0_0_10px_rgba(56,189,248,0.28)]'
            : 'border-slate-700/85 bg-[#0A1020] shadow-[inset_0_2px_5px_rgba(0,0,0,0.7)] hover:border-slate-500 hover:bg-[#101A33]'
        }`}
      >
        <PixelItemIcon spec={entry.spec} size={30} />

        {/* Equipped corner indicator (RO style 'E') */}
        {entry.equipped && (
          <span className="font-pixel pointer-events-none absolute top-0.5 left-1 text-[8px] font-bold text-emerald-300 drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]">
            E
          </span>
        )}

        {/* Weapon upgrade level indicator (+1..+5) */}
        {entry.badgeText && (
          <span className="font-mono-num pointer-events-none absolute top-0.5 right-1 text-[9px] font-bold text-amber-300 drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]">
            {entry.badgeText}
          </span>
        )}

        {/* Stack quantity pinned bottom-right (classic RO style) */}
        {typeof entry.quantity === 'number' && (
          <span className="font-mono-num pointer-events-none absolute right-1 bottom-0.5 text-[11px] leading-none font-bold text-white drop-shadow-[0_1px_2px_rgba(0,0,0,1)]">
            {entry.quantity}
          </span>
        )}
      </button>
    );
  };

  return (
    <div className="space-y-3">
      {/* Dynamic System Economy Market Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-700/80 bg-[#090F1E] px-3 py-2 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className="h-2.5 w-2.5 shrink-0 rounded-full"
            style={{
              backgroundColor: currentSystem.starHex,
              boxShadow: `0 0 6px ${currentSystem.starHex}`,
            }}
          />
          <span className="font-bold text-slate-100">Mercado · {currentSystem.name}</span>
          <span className="text-slate-500">·</span>
          <span className="font-semibold text-sky-300">{economyMeta.label}</span>
          <span className="text-slate-500">·</span>
          <span
            className={`font-semibold ${
              currentSystem.securityLevel === 'lawless'
                ? 'text-rose-400'
                : currentSystem.securityLevel === 'contested'
                  ? 'text-amber-300'
                  : 'text-emerald-400'
            }`}
          >
            {starMeta.securityLabel}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-[11px]">
          <span className="text-emerald-400">
            Em alta:{' '}
            {economyMeta.highResources
              .slice(0, 3)
              .map((r) => RESOURCE_META[r].short)
              .join(', ')}
          </span>
          <span className="text-slate-600">·</span>
          <span className="text-rose-400">
            Em baixa:{' '}
            {economyMeta.lowResources
              .slice(0, 2)
              .map((r) => RESOURCE_META[r].short)
              .join(', ')}
          </span>
        </div>
      </div>

      {/* Dual Ragnarok Online RPG Windows */}
      <div className={`grid grid-cols-1 gap-3 ${nearShip ? 'lg:grid-cols-2' : ''}`}>
        {/* ================= WINDOW 1: CHARACTER INVENTORY (MOCHILA + EQUIP) ================= */}
        <section
          onDragOver={(e) => {
            if (!nearShip) return;
            e.preventDefault();
            setDragOverTarget('player');
          }}
          onDragLeave={() => setDragOverTarget((prev) => (prev === 'player' ? null : prev))}
          onDrop={(e) => handleDropOnWindow(e, 'player')}
          className={`flex flex-col overflow-hidden rounded-lg border bg-[#0C1222] shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] transition-colors ${
            dragOverTarget === 'player'
              ? 'border-sky-400 ring-2 ring-sky-400/40'
              : 'border-slate-600/80'
          }`}
        >
          {/* Classic RO Window Titlebar */}
          <div className="flex items-center justify-between gap-2 border-b border-slate-600/80 bg-gradient-to-r from-[#162443] via-[#1E335C] to-[#162443] px-3 py-2">
            <div className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-[2px] border border-sky-200/70 bg-sky-400" />
              <h3 className="font-pixel text-[10px] font-bold tracking-wider text-slate-100">
                INVENTÁRIO · MOCHILA
              </h3>
            </div>
            <button
              type="button"
              onClick={onOpenCraft}
              className="flex min-h-[30px] items-center gap-1 whitespace-nowrap rounded border border-amber-400/50 bg-amber-500/18 px-2.5 py-1 text-[11px] font-bold text-amber-200 transition hover:bg-amber-500/28"
            >
              <Hammer className="h-3 w-3" />
              Craft [K]
            </button>
          </div>

          {/* Classic RO Equipped Strip (Portrait + 5 Equipment Slots) */}
          <div className="flex items-center gap-2.5 border-b border-slate-700/80 bg-[#090E1B] px-2.5 py-2">
            <ExplorerLivePortrait outfitId={equipment.equippedOutfit} weaponId={weapons.equipped} />
            <div className="min-w-0 flex-1">
              <div className="mb-1 flex items-center justify-between text-[10px] font-semibold text-slate-400">
                <span>Equipamentos Ativos</span>
                <span className="font-mono-num text-slate-300">
                  {equippedOutfitDef.name}
                </span>
              </div>
              <div className="grid grid-cols-5 gap-1.5">
                {[
                  {
                    label: 'Traje',
                    key: `player:outfit:${equippedOutfitDef.id}`,
                    spec: { kind: 'outfit', id: equippedOutfitDef.id } as PixelIconSpec,
                  },
                  {
                    label: 'Ferram.',
                    key: `player:tool:${equippedToolDef.id}`,
                    spec: { kind: 'tool', id: equippedToolDef.id } as PixelIconSpec,
                  },
                  {
                    label: 'Arma',
                    key: `player:weapon:${equippedWeaponDef.id}`,
                    spec: { kind: 'weapon', id: equippedWeaponDef.id } as PixelIconSpec,
                  },
                  {
                    label: 'Aces. 1',
                    key: acc0 ? `player:acc:${acc0}` : null,
                    spec: acc0 ? ({ kind: 'accessory', id: acc0 } as PixelIconSpec) : null,
                  },
                  {
                    label: 'Aces. 2',
                    key: acc1 ? `player:acc:${acc1}` : null,
                    spec: acc1 ? ({ kind: 'accessory', id: acc1 } as PixelIconSpec) : null,
                  },
                ].map((eq, i) => {
                  const active = eq.key !== null && selectedEntry?.key === eq.key;
                  return (
                    <button
                      key={eq.label + i}
                      type="button"
                      disabled={!eq.key}
                      onClick={() => eq.key && setSelectedKey(eq.key)}
                      title={eq.label}
                      className={`flex min-h-[42px] flex-col items-center justify-center rounded border px-1 py-0.5 transition ${
                        active
                          ? 'border-sky-400 bg-sky-500/20'
                          : eq.spec
                          ? 'border-slate-700/90 bg-[#0D1529] hover:border-slate-500'
                          : 'cursor-default border-slate-800/80 bg-[#070B14] opacity-60'
                      }`}
                    >
                      {eq.spec ? (
                        <PixelItemIcon spec={eq.spec} size={22} />
                      ) : (
                        <span className="text-[9px] text-slate-600">—</span>
                      )}
                      <span className="mt-0.5 text-[8px] leading-none font-semibold text-slate-400">
                        {eq.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* RO Sidebar Tabs + Square Slot Grid */}
          <div className="flex flex-1">
            {/* Iconic RO Left Vertical Category Tabs */}
            <div className="flex w-14 shrink-0 flex-col gap-1 border-r border-slate-700/80 bg-[#090D19] p-1 sm:w-16">
              {(
                [
                  { id: 'all', label: 'Tudo' },
                  { id: 'raw', label: 'Itens' },
                  { id: 'parts', label: 'Peças' },
                  { id: 'equip', label: 'Equip' },
                ] as { id: RoCharCategory; label: string }[]
              ).map((t) => {
                const active = charTab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setCharTab(t.id)}
                    className={`flex min-h-[42px] items-center justify-center whitespace-nowrap rounded-l-[5px] border px-1 text-[11px] font-bold transition ${
                      active
                        ? 'border-sky-400/80 bg-[#14223F] text-sky-200'
                        : 'border-slate-800 bg-[#0C1222] text-slate-400 hover:border-slate-700 hover:text-slate-200'
                    }`}
                  >
                    {t.label}
                  </button>
                );
              })}
            </div>

            {/* Recessed Square Slot Grid */}
            <div className="flex-1 p-2">
              <div className="grid max-h-[248px] grid-cols-5 gap-1.5 overflow-y-auto pr-0.5">
                {Array.from({ length: charGridCount }).map((_, idx) =>
                  renderSlotCell(playerEntries[idx] || null, idx, 'char')
                )}
              </div>
            </div>
          </div>

          {/* Classic RO Footer: Weight Bar + Units (Zeny) */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-700/80 bg-[#090D19] px-3 py-2 text-[11px]">
            <div className="flex items-center gap-2">
              <span className="font-semibold text-slate-400">Peso</span>
              <span
                className={`font-mono-num font-bold ${
                  playerCargoUsed >= playerCargoMax
                    ? 'text-rose-300'
                    : playerPct >= 80
                    ? 'text-amber-300'
                    : 'text-slate-100'
                }`}
              >
                {playerCargoUsed} / {playerCargoMax}
              </span>
              <div className="h-2 w-16 overflow-hidden rounded-sm border border-slate-700 bg-slate-900">
                <div
                  className={`h-full transition-all ${
                    playerCargoUsed >= playerCargoMax
                      ? 'bg-rose-500'
                      : playerPct >= 80
                      ? 'bg-amber-400'
                      : 'bg-sky-400'
                  }`}
                  style={{ width: `${playerPct}%` }}
                />
              </div>
            </div>
            <div className="font-mono-num flex items-center gap-1 font-bold text-amber-300">
              <Coins className="h-3.5 w-3.5" />
              {playerInventory.units.toLocaleString('pt-BR')} U
            </div>
          </div>
        </section>

        {/* ================= WINDOW 2: SHIP STORAGE (ARMAZÉM DA NAVE / KAFRA) ================= */}
        {nearShip ? (
          <section
            onDragOver={(e) => {
              e.preventDefault();
              setDragOverTarget('ship');
            }}
            onDragLeave={() => setDragOverTarget((prev) => (prev === 'ship' ? null : prev))}
            onDrop={(e) => handleDropOnWindow(e, 'ship')}
            className={`flex flex-col overflow-hidden rounded-lg border bg-[#0C1222] shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] transition-colors ${
              dragOverTarget === 'ship'
                ? 'border-orange-400 ring-2 ring-orange-400/40'
                : 'border-slate-600/80'
            }`}
          >
            {/* Classic RO Kafra Storage Titlebar */}
            <div className="flex items-center justify-between gap-2 border-b border-slate-600/80 bg-gradient-to-r from-[#2B1B14] via-[#3F2417] to-[#2B1B14] px-3 py-2">
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-[2px] border border-orange-200/70 bg-orange-400" />
                <h3 className="font-pixel text-[10px] font-bold tracking-wider text-orange-100">
                  ARMAZÉM DA NAVE
                </h3>
              </div>
              <button
                type="button"
                onClick={onTransferAllToShip}
                disabled={playerCargoUsed <= 0 || shipCargoUsed >= shipCargoMax}
                className="flex min-h-[30px] items-center gap-1 whitespace-nowrap rounded border border-orange-400/50 bg-orange-500/20 px-2.5 py-1 text-[11px] font-bold text-orange-200 transition hover:bg-orange-500/32 disabled:opacity-40"
              >
                <PackageCheck className="h-3.5 w-3.5" />
                Guardar Tudo
              </button>
            </div>

            {/* Ship Status Header Strip */}
            <div className="flex items-center justify-between gap-2 border-b border-slate-700/80 bg-[#090E1B] px-3 py-2 text-[11px]">
              <div className="flex items-center gap-1.5 text-slate-300">
                <Rocket className="h-3.5 w-3.5 text-orange-300" />
                <span>Porão conectado · arraste ou toque duas vezes para mover</span>
              </div>
              <span className="font-mono-num shrink-0 font-bold text-orange-300">
                Tanque {Math.round(shipFuel)}%
              </span>
            </div>

            {/* RO Storage Sidebar Tabs + Square Slot Grid */}
            <div className="flex flex-1">
              <div className="flex w-14 shrink-0 flex-col gap-1 border-r border-slate-700/80 bg-[#090D19] p-1 sm:w-16">
                {(
                  [
                    { id: 'all', label: 'Tudo' },
                    { id: 'raw', label: 'Itens' },
                    { id: 'parts', label: 'Peças' },
                  ] as { id: RoShipCategory; label: string }[]
                ).map((t) => {
                  const active = shipTab === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setShipTab(t.id)}
                      className={`flex min-h-[42px] items-center justify-center whitespace-nowrap rounded-l-[5px] border px-1 text-[11px] font-bold transition ${
                        active
                          ? 'border-orange-400/80 bg-[#321E15] text-orange-200'
                          : 'border-slate-800 bg-[#0C1222] text-slate-400 hover:border-slate-700 hover:text-slate-200'
                      }`}
                    >
                      {t.label}
                    </button>
                  );
                })}
              </div>

              <div className="flex-1 p-2">
                <div className="grid max-h-[248px] grid-cols-5 gap-1.5 overflow-y-auto pr-0.5">
                  {Array.from({ length: shipGridCount }).map((_, idx) =>
                    renderSlotCell(shipEntries[idx] || null, idx, 'ship')
                  )}
                </div>
              </div>
            </div>

            {/* Classic RO Footer: Ship Cargo Weight */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-700/80 bg-[#090D19] px-3 py-2 text-[11px]">
              <div className="flex items-center gap-2">
                <span className="font-semibold text-slate-400">Porão</span>
                <span
                  className={`font-mono-num font-bold ${
                    shipCargoUsed >= shipCargoMax ? 'text-rose-300' : 'text-orange-200'
                  }`}
                >
                  {shipCargoUsed} / {shipCargoMax}
                </span>
                <div className="h-2 w-20 overflow-hidden rounded-sm border border-slate-700 bg-slate-900">
                  <div
                    className={`h-full transition-all ${
                      shipCargoUsed >= shipCargoMax ? 'bg-rose-500' : 'bg-orange-400'
                    }`}
                    style={{ width: `${shipPct}%` }}
                  />
                </div>
              </div>
              <span className="font-mono-num text-[10px] text-slate-400">
                Nv. Porão {upgrades.shipCargoLevel}/5
              </span>
            </div>
          </section>
        ) : (
          <div className="flex items-center justify-between gap-3 rounded-lg border border-slate-700/80 bg-[#0A101E] px-3.5 py-2.5 text-xs">
            <div className="flex items-center gap-2.5 text-slate-300">
              <Lock className="h-4 w-4 shrink-0 text-amber-300" />
              <div>
                <p className="font-bold text-slate-100">
                  Armazém da Nave fora de alcance
                  {shipDistanceTiles !== null ? (
                    <span className="font-mono-num ml-1.5 text-amber-300">
                      ({Math.round(shipDistanceTiles)}m)
                    </span>
                  ) : null}
                </p>
                <p className="text-[11px] text-slate-400">
                  Aproxime-se da nave para abrir o Armazém da Nave lado a lado com sua Mochila.
                </p>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* ================= CLASSIC RO ITEM INSPECTOR & ACTION BAR ================= */}
      <section className="rounded-lg border border-slate-600/85 bg-[#0A1120] p-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]">
        {selectedEntry ? (
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            {/* Left: Pixel Icon + Item Details */}
            <div className="flex min-w-0 items-start gap-3">
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-md border border-slate-600/80 bg-[#070B15] shadow-[inset_0_2px_6px_rgba(0,0,0,0.8)]">
                <PixelItemIcon spec={selectedEntry.spec} size={38} />
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                  <h4 className="text-sm font-bold text-slate-50">{selectedEntry.name}</h4>
                  <span className="text-[11px] font-semibold text-sky-300">
                    {selectedEntry.categoryLabel}
                  </span>
                  <span className="text-slate-600">·</span>
                  <span className="text-[11px] font-semibold text-slate-400">
                    {selectedEntry.source === 'ship' ? 'Armazém da Nave' : 'Mochila'}
                  </span>
                </div>
                <p className="mt-0.5 text-xs leading-snug text-slate-300">
                  {selectedEntry.desc}
                </p>
                <div className="font-mono-num mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-slate-400">
                  {typeof selectedEntry.quantity === 'number' && (
                    <span>
                      Qtd: <strong className="text-slate-100">{selectedEntry.quantity}</strong>
                    </span>
                  )}
                  {selectedEntry.weightEach > 0 && (
                    <span>
                      Peso: <strong className="text-slate-200">{selectedEntry.weightEach}/un</strong>
                    </span>
                  )}
                  {selectedEntry.bonusLabel && (
                    <span className="text-emerald-300">{selectedEntry.bonusLabel}</span>
                  )}
                  {selectedEntry.spec.kind === 'resource' &&
                    selectedEntry.spec.id !== 'warpFuel' &&
                    (() => {
                      const info = getDynamicSellInfo(selectedEntry.spec.id as SellableResourceId);
                      if (info.price <= 0) return null;
                      const colorClass =
                        info.trend === 'high'
                          ? 'text-emerald-400'
                          : info.trend === 'low'
                            ? 'text-rose-400'
                            : 'text-amber-300';
                      const deltaText =
                        info.pctDelta > 0
                          ? `+${info.pctDelta}% em alta`
                          : info.pctDelta < 0
                            ? `${info.pctDelta}% em baixa`
                            : 'preço padrão';
                      return (
                        <span className={`font-bold ${colorClass}`}>
                          Cotação: {info.price} U ({info.mult.toFixed(2)}x · {deltaText})
                        </span>
                      );
                    })()}
                </div>
              </div>
            </div>

            {/* Right: Contextual Actions (Touch-Friendly >=44px) */}
            <div className="flex flex-wrap items-center gap-1.5 sm:justify-end">
              {/* Resource Transfer Buttons when Near Ship */}
              {selectedEntry.spec.kind === 'resource' && nearShip && (
                <>
                  {selectedEntry.source === 'player' ? (
                    <>
                      <button
                        type="button"
                        onClick={() =>
                          onTransferResource(selectedEntry.spec.id as ResourceId, 'player', 1)
                        }
                        className="flex min-h-[40px] items-center gap-1 whitespace-nowrap rounded-md border border-orange-400/50 bg-orange-500/18 px-2.5 text-xs font-bold text-orange-200 transition hover:bg-orange-500/30"
                      >
                        Nave +1 <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                      {(selectedEntry.quantity || 0) >= 5 && (
                        <button
                          type="button"
                          onClick={() =>
                            onTransferResource(selectedEntry.spec.id as ResourceId, 'player', 10)
                          }
                          className="flex min-h-[40px] items-center gap-1 whitespace-nowrap rounded-md border border-orange-400/45 bg-orange-500/15 px-2.5 text-xs font-bold text-orange-200 transition hover:bg-orange-500/28"
                        >
                          +10
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          onTransferResource(
                            selectedEntry.spec.id as ResourceId,
                            'player',
                            selectedEntry.quantity || 1
                          )
                        }
                        className="flex min-h-[40px] items-center gap-1 whitespace-nowrap rounded-md border border-orange-400/45 bg-orange-500/12 px-2.5 text-xs font-bold text-orange-100 transition hover:bg-orange-500/25"
                      >
                        Tudo
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() =>
                          onTransferResource(selectedEntry.spec.id as ResourceId, 'ship', 1)
                        }
                        className="flex min-h-[40px] items-center gap-1 whitespace-nowrap rounded-md border border-sky-400/50 bg-sky-500/18 px-2.5 text-xs font-bold text-sky-200 transition hover:bg-sky-500/30"
                      >
                        <ArrowLeft className="h-3.5 w-3.5" /> Mochila +1
                      </button>
                      {(selectedEntry.quantity || 0) >= 5 && (
                        <button
                          type="button"
                          onClick={() =>
                            onTransferResource(selectedEntry.spec.id as ResourceId, 'ship', 10)
                          }
                          className="flex min-h-[40px] items-center gap-1 whitespace-nowrap rounded-md border border-sky-400/45 bg-sky-500/15 px-2.5 text-xs font-bold text-sky-200 transition hover:bg-sky-500/28"
                        >
                          +10
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          onTransferResource(
                            selectedEntry.spec.id as ResourceId,
                            'ship',
                            selectedEntry.quantity || 1
                          )
                        }
                        className="flex min-h-[40px] items-center gap-1 whitespace-nowrap rounded-md border border-sky-400/45 bg-sky-500/12 px-2.5 text-xs font-bold text-sky-100 transition hover:bg-sky-500/25"
                      >
                        Tudo
                      </button>
                    </>
                  )}
                </>
              )}

              {/* Special Use Actions: Refuel Ship or Recharge Shield */}
              {selectedEntry.spec.kind === 'resource' &&
                selectedEntry.spec.id === 'thrusterFuel' &&
                nearShip &&
                shipFuel < 100 && (
                  <button
                    type="button"
                    onClick={onRefuelShip}
                    className="flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-md border border-emerald-400/60 bg-emerald-500/20 px-3 text-xs font-bold text-emerald-200 transition hover:bg-emerald-500/32"
                  >
                    <Flame className="h-3.5 w-3.5" />
                    Abastecer (+45%)
                  </button>
                )}

              {selectedEntry.spec.kind === 'resource' &&
                selectedEntry.spec.id === 'carbon' &&
                (selectedEntry.quantity || 0) >= 6 && (
                  <button
                    type="button"
                    onClick={onRechargeShield}
                    className="flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-md border border-cyan-400/60 bg-cyan-500/18 px-3 text-xs font-bold text-cyan-200 transition hover:bg-cyan-500/30"
                  >
                    <HeartPulse className="h-3.5 w-3.5" />
                    Usar: Escudo (-6 C)
                  </button>
                )}

              {/* Sell Buttons for Sellable Resources with Dynamic System Price Multiplier */}
              {selectedEntry.spec.kind === 'resource' &&
                selectedEntry.spec.id !== 'warpFuel' &&
                SELL_PRICES[selectedEntry.spec.id] &&
                (() => {
                  const resId = selectedEntry.spec.id as SellableResourceId;
                  const info = getDynamicSellInfo(resId);
                  const btnStyle =
                    info.trend === 'high'
                      ? 'border-emerald-400/60 bg-emerald-500/18 text-emerald-200 hover:bg-emerald-500/30'
                      : info.trend === 'low'
                        ? 'border-rose-400/55 bg-rose-500/15 text-rose-200 hover:bg-rose-500/26'
                        : 'border-amber-400/50 bg-amber-500/14 text-amber-200 hover:bg-amber-500/26';
                  const deltaLabel =
                    info.pctDelta > 0 ? `+${info.pctDelta}%` : info.pctDelta < 0 ? `${info.pctDelta}%` : '';
                  return (
                    <>
                      <button
                        type="button"
                        onClick={() => onSellResource(resId, 1, selectedEntry.source)}
                        className={`font-mono-num flex min-h-[40px] items-center gap-1 whitespace-nowrap rounded-md border px-2.5 text-xs font-bold transition ${btnStyle}`}
                      >
                        Vender 1 (+{info.price}U{deltaLabel ? ` ${deltaLabel}` : ''})
                      </button>
                      {(selectedEntry.quantity || 0) >= 10 && (
                        <button
                          type="button"
                          onClick={() => onSellResource(resId, 10, selectedEntry.source)}
                          className={`font-mono-num flex min-h-[40px] items-center gap-1 whitespace-nowrap rounded-md border px-2.5 text-xs font-bold transition ${btnStyle}`}
                        >
                          Vender 10 (+{info.price * 10}U)
                        </button>
                      )}
                    </>
                  );
                })()}

              {/* Equip / Toggle Button for Gear */}
              {selectedEntry.spec.kind === 'weapon' && (
                <button
                  type="button"
                  disabled={selectedEntry.equipped}
                  onClick={() => onEquipWeapon(selectedEntry.spec.id as WeaponId)}
                  className="flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-md border border-emerald-400/60 bg-emerald-500/20 px-3.5 text-xs font-bold text-emerald-200 transition hover:bg-emerald-500/32 disabled:opacity-55"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  {selectedEntry.equipped ? 'Equipada' : 'Equipar Arma'}
                </button>
              )}

              {selectedEntry.spec.kind === 'outfit' && (
                <button
                  type="button"
                  disabled={selectedEntry.equipped}
                  onClick={() => onEquipOutfit(selectedEntry.spec.id as OutfitId)}
                  className="flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-md border border-emerald-400/60 bg-emerald-500/20 px-3.5 text-xs font-bold text-emerald-200 transition hover:bg-emerald-500/32 disabled:opacity-55"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  {selectedEntry.equipped ? 'Traje Equipado' : 'Vestir Traje'}
                </button>
              )}

              {selectedEntry.spec.kind === 'tool' && (
                <button
                  type="button"
                  disabled={selectedEntry.equipped}
                  onClick={() => onEquipTool(selectedEntry.spec.id as ToolId)}
                  className="flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-md border border-emerald-400/60 bg-emerald-500/20 px-3.5 text-xs font-bold text-emerald-200 transition hover:bg-emerald-500/32 disabled:opacity-55"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  {selectedEntry.equipped ? 'Equipada' : 'Equipar Ferramenta'}
                </button>
              )}

              {selectedEntry.spec.kind === 'accessory' && (
                <button
                  type="button"
                  onClick={() => onToggleAccessory(selectedEntry.spec.id as AccessoryId)}
                  className={`flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-md border px-3.5 text-xs font-bold transition ${
                    selectedEntry.equipped
                      ? 'border-rose-400/60 bg-rose-500/18 text-rose-200 hover:bg-rose-500/30'
                      : 'border-emerald-400/60 bg-emerald-500/20 text-emerald-200 hover:bg-emerald-500/32'
                  }`}
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  {selectedEntry.equipped ? 'Desequipar' : 'Equipar Acessório'}
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="py-2 text-center text-xs text-slate-400">
            Toque em qualquer slot da Mochila ou do Armazém da Nave para inspecionar, equipar, vender ou transferir.
          </div>
        )}
      </section>
    </div>
  );
};
