import React, { useState } from 'react';
import { Crosshair, Hammer, HeartPulse, Lock, Paintbrush, Wrench } from 'lucide-react';
import { formatKeyCode, KeyBindings } from '../game/settings';
import { GameMode, Inventory, WeaponId, WeaponLoadout } from '../game/types';
import { WEAPONS_CATALOG } from '../game/weapons';
import { PixelItemIcon } from './PixelItemIcon';

interface WeaponBarProps {
  mode: GameMode;
  activeSlot: number; // 1..9
  scrollHint: string | null;
  weapons: WeaponLoadout;
  inventory: Inventory;
  nearShip: boolean;
  shipFuel: number;
  directionalScanActive: boolean;
  surfaceBuildMode: boolean;
  decorMode: boolean;
  showTouchControls: boolean;
  keyBindings: KeyBindings;
  onSelectSlot: (slot: number) => void;
  onSelectWeapon: (id: WeaponId) => void;
  onOpenWeaponsCraft: () => void;
  onRechargeShield: () => void;
  onRefuelShip: () => void;
  onToggleDirectionalScan: () => void;
  onToggleBuildOrCraft: () => void;
}

export const WeaponBar: React.FC<WeaponBarProps> = ({
  mode,
  activeSlot,
  scrollHint,
  weapons,
  inventory,
  nearShip,
  shipFuel,
  directionalScanActive,
  surfaceBuildMode,
  decorMode,
  showTouchControls,
  keyBindings,
  onSelectSlot,
  onSelectWeapon,
  onOpenWeaponsCraft,
  onRechargeShield,
  onRefuelShip,
  onToggleDirectionalScan,
  onToggleBuildOrCraft,
}) => {
  const [hoveredLabel, setHoveredLabel] = useState<string | null>(null);

  const isOnFoot = mode === 'SURFACE' || mode === 'CAVE' || mode === 'DUNGEON';
  const canUseVisor =
    mode === 'SURFACE' || mode === 'SURFACE_SHIP' || mode === 'CAVE' || mode === 'DUNGEON';
  const canRechargeShield = inventory.carbon >= 6;
  const canRefuelNow = nearShip && inventory.thrusterFuel >= 1 && shipFuel < 100;

  const visorKeyLabel = formatKeyCode(keyBindings.directionalScan);
  const slot9KeyLabel =
    mode === 'SURFACE'
      ? formatKeyCode(keyBindings.build)
      : mode === 'SHIP_INTERIOR'
        ? formatKeyCode(keyBindings.decor)
        : formatKeyCode(keyBindings.craft);

  const slot9Label =
    mode === 'SURFACE'
      ? `Construir Estação [9 / ${slot9KeyLabel}]`
      : mode === 'SHIP_INTERIOR'
        ? `Decorar Cabine [9 / ${slot9KeyLabel}]`
        : `Oficina de Craft [9 / ${slot9KeyLabel}]`;
  const slot9Active =
    (mode === 'SURFACE' && surfaceBuildMode) || (mode === 'SHIP_INTERIOR' && decorMode);

  const bottomPositionClass = showTouchControls
    ? 'bottom-[142px] sm:bottom-[148px]'
    : 'bottom-2.5 sm:bottom-3.5';

  const floatingLabel = hoveredLabel || scrollHint;

  return (
    <div
      aria-label="Barra de Atalhos 1 a 9"
      className={`pointer-events-none fixed inset-x-0 z-20 flex flex-col items-center gap-1.5 px-2 safe-bottom ${bottomPositionClass}`}
    >
      {/* Classic Minecraft floating hotbar label (on hover or wheel scroll) */}
      {floatingLabel && (
        <div className="rounded-md border border-slate-700/70 bg-[#070B16]/82 px-2.5 py-0.5 text-[11px] font-semibold text-slate-100 shadow-md backdrop-blur-sm">
          {floatingLabel}
        </div>
      )}

      {/* Minecraft-style 9-slot recessed hotbar */}
      <div className="pointer-events-auto flex max-w-full items-center gap-1 overflow-x-auto rounded-xl border-2 border-slate-600/75 bg-[#080C17]/84 p-1 shadow-[0_6px_22px_rgba(0,0,0,0.65)] backdrop-blur-md">
        {/* Slots 1–5: Weapons */}
        {WEAPONS_CATALOG.map((def, idx) => {
          const slotNum = idx + 1;
          const level = weapons.levels[def.id] || 0;
          const unlocked = level > 0;
          const isEquipped = isOnFoot && unlocked && weapons.equipped === def.id;
          const isSelected = activeSlot === slotNum;

          return (
            <button
              key={def.id}
              type="button"
              onMouseEnter={() =>
                setHoveredLabel(
                  unlocked
                    ? `${def.name} (Nv.${level}) · Slot ${slotNum}`
                    : `${def.name} (Bloqueada) · Clique para fabricar`
                )
              }
              onMouseLeave={() => setHoveredLabel(null)}
              onClick={() => {
                onSelectSlot(slotNum);
                if (unlocked) {
                  onSelectWeapon(def.id);
                } else {
                  onOpenWeaponsCraft();
                }
              }}
              title={
                unlocked
                  ? `${def.name} Nv.${level} — Tecla ${slotNum} ou Scroll`
                  : `${def.name} bloqueada — fabrique na Bancada de Armas`
              }
              className={`relative flex h-10 w-10 shrink-0 items-center justify-center rounded-md border-2 transition-all active:scale-95 sm:h-12 sm:w-12 ${
                isSelected
                  ? 'border-white bg-slate-800/95 shadow-[0_0_12px_rgba(255,255,255,0.35)]'
                  : isEquipped
                    ? 'border-sky-400/80 bg-slate-800/85'
                    : unlocked
                      ? 'border-slate-700/90 bg-[#0C1222]/90 hover:border-slate-500'
                      : 'border-slate-800/80 bg-[#070A13]/85 opacity-55 hover:opacity-80'
              }`}
              style={
                isSelected && unlocked
                  ? {
                      borderColor: '#FFFFFF',
                      boxShadow: `0 0 0 1px ${def.color}, 0 0 12px ${def.color}66`,
                    }
                  : undefined
              }
            >
              <PixelItemIcon spec={{ kind: 'weapon', id: def.id }} size={26} />
              <span className="font-mono-num pointer-events-none absolute top-0.5 left-1 text-[9px] leading-none font-bold text-slate-300 drop-shadow-[0_1px_1px_rgba(0,0,0,1)]">
                {slotNum}
              </span>
              {unlocked ? (
                <span
                  className="font-mono-num pointer-events-none absolute right-1 bottom-0.5 text-[9px] leading-none font-bold drop-shadow-[0_1px_2px_rgba(0,0,0,1)]"
                  style={{ color: isEquipped || isSelected ? def.color : '#E2E8F0' }}
                >
                  +{level}
                </span>
              ) : (
                <Lock className="pointer-events-none absolute right-0.5 bottom-0.5 h-3 w-3 text-slate-400" />
              )}
            </button>
          );
        })}

        {/* Subtle divider between Weapons (1-5) and Utility Shortcuts (6-9) */}
        <div aria-hidden="true" className="mx-0.5 h-7 w-px shrink-0 bg-slate-700/75" />

        {/* Slot 6: Recharge Shield (-6 Carbon) */}
        <button
          type="button"
          onMouseEnter={() =>
            setHoveredLabel(`Recarregar Escudo (-6 C · Você tem ${inventory.carbon}) · Tecla 6`)
          }
          onMouseLeave={() => setHoveredLabel(null)}
          onClick={() => {
            onSelectSlot(6);
            onRechargeShield();
          }}
          title="Recarregar Escudo 100% (-6 Carbono) — Tecla 6"
          className={`relative flex h-10 w-10 shrink-0 items-center justify-center rounded-md border-2 transition-all active:scale-95 sm:h-12 sm:w-12 ${
            activeSlot === 6
              ? 'border-white bg-emerald-950/85 shadow-[0_0_12px_rgba(52,211,153,0.45)]'
              : canRechargeShield
                ? 'border-emerald-500/45 bg-[#0C171A]/90 hover:border-emerald-400'
                : 'border-slate-800/80 bg-[#070A13]/85 opacity-55'
          }`}
        >
          <PixelItemIcon spec={{ kind: 'resource', id: 'carbon' }} size={24} />
          <HeartPulse className="pointer-events-none absolute top-0.5 right-0.5 h-3 w-3 text-emerald-400 drop-shadow-[0_1px_1px_rgba(0,0,0,1)]" />
          <span className="font-mono-num pointer-events-none absolute top-0.5 left-1 text-[9px] leading-none font-bold text-slate-300 drop-shadow-[0_1px_1px_rgba(0,0,0,1)]">
            6
          </span>
          <span
            className={`font-mono-num pointer-events-none absolute right-1 bottom-0.5 text-[10px] leading-none font-bold drop-shadow-[0_1px_2px_rgba(0,0,0,1)] ${
              canRechargeShield ? 'text-white' : 'text-rose-400'
            }`}
          >
            {inventory.carbon}
          </span>
        </button>

        {/* Slot 7: Refuel Ship (+45% Fuel) */}
        <button
          type="button"
          onMouseEnter={() =>
            setHoveredLabel(
              `Abastecer Nave (+45% · ${inventory.thrusterFuel} células · Tanque ${Math.round(shipFuel)}%) · Tecla 7`
            )
          }
          onMouseLeave={() => setHoveredLabel(null)}
          onClick={() => {
            onSelectSlot(7);
            onRefuelShip();
          }}
          title="Abastecer Nave (+45% Combustível) — Tecla 7"
          className={`relative flex h-10 w-10 shrink-0 items-center justify-center rounded-md border-2 transition-all active:scale-95 sm:h-12 sm:w-12 ${
            activeSlot === 7
              ? 'border-white bg-orange-950/85 shadow-[0_0_12px_rgba(251,146,60,0.45)]'
              : canRefuelNow
                ? 'border-orange-400/70 bg-[#1B120C]/92 hover:border-orange-300'
                : 'border-slate-700/85 bg-[#0C1222]/85 opacity-70 hover:border-slate-500'
          }`}
        >
          <PixelItemIcon spec={{ kind: 'resource', id: 'thrusterFuel' }} size={24} />
          <span className="font-mono-num pointer-events-none absolute top-0.5 left-1 text-[9px] leading-none font-bold text-slate-300 drop-shadow-[0_1px_1px_rgba(0,0,0,1)]">
            7
          </span>
          <span
            className={`font-mono-num pointer-events-none absolute right-1 bottom-0.5 text-[10px] leading-none font-bold drop-shadow-[0_1px_2px_rgba(0,0,0,1)] ${
              inventory.thrusterFuel > 0 ? 'text-orange-200' : 'text-rose-400'
            }`}
          >
            {inventory.thrusterFuel}
          </span>
        </button>

        {/* Slot 8: Directional Scanner (Visor) */}
        <button
          type="button"
          onMouseEnter={() =>
            setHoveredLabel(
              canUseVisor
                ? `Scanner Direcional (${directionalScanActive ? 'Ativo' : 'Desligado'}) · Tecla 8 / ${visorKeyLabel}`
                : 'Scanner Direcional (disponível em planetas e cavernas)'
            )
          }
          onMouseLeave={() => setHoveredLabel(null)}
          onClick={() => {
            onSelectSlot(8);
            onToggleDirectionalScan();
          }}
          disabled={!canUseVisor}
          title={`Scanner Direcional (Visor) — Tecla 8 ou ${visorKeyLabel}`}
          className={`relative flex h-10 w-10 shrink-0 items-center justify-center rounded-md border-2 transition-all active:scale-95 disabled:opacity-40 sm:h-12 sm:w-12 ${
            activeSlot === 8
              ? 'border-white bg-sky-500/32 text-sky-100 shadow-[0_0_12px_rgba(56,189,248,0.55)]'
              : directionalScanActive
                ? 'border-sky-400 bg-sky-500/28 text-sky-100 shadow-[0_0_10px_rgba(56,189,248,0.45)]'
                : 'border-slate-700/90 bg-[#0C1222]/90 text-sky-300 hover:border-sky-400/70'
          }`}
        >
          <Crosshair className="h-5 w-5" />
          <span className="font-mono-num pointer-events-none absolute top-0.5 left-1 text-[9px] leading-none font-bold text-slate-300 drop-shadow-[0_1px_1px_rgba(0,0,0,1)]">
            8
          </span>
          <span className="font-mono-num pointer-events-none absolute right-1 bottom-0.5 text-[8px] leading-none font-bold text-sky-300">
            {directionalScanActive ? 'ON' : visorKeyLabel}
          </span>
        </button>

        {/* Slot 9: Build Station / Decorate Cabin / Craft */}
        <button
          type="button"
          onMouseEnter={() => setHoveredLabel(slot9Label)}
          onMouseLeave={() => setHoveredLabel(null)}
          onClick={() => {
            onSelectSlot(9);
            onToggleBuildOrCraft();
          }}
          title={slot9Label}
          className={`relative flex h-10 w-10 shrink-0 items-center justify-center rounded-md border-2 transition-all active:scale-95 sm:h-12 sm:w-12 ${
            activeSlot === 9
              ? 'border-white bg-amber-500/32 text-amber-100 shadow-[0_0_12px_rgba(251,191,36,0.5)]'
              : slot9Active
                ? 'border-amber-400 bg-amber-500/28 text-amber-100 shadow-[0_0_10px_rgba(251,191,36,0.4)]'
                : 'border-slate-700/90 bg-[#0C1222]/90 text-amber-300 hover:border-amber-400/70'
          }`}
        >
          {mode === 'SURFACE' ? (
            <Hammer className="h-5 w-5" />
          ) : mode === 'SHIP_INTERIOR' ? (
            <Paintbrush className="h-5 w-5" />
          ) : (
            <Wrench className="h-5 w-5" />
          )}
          <span className="font-mono-num pointer-events-none absolute top-0.5 left-1 text-[9px] leading-none font-bold text-slate-300 drop-shadow-[0_1px_1px_rgba(0,0,0,1)]">
            9
          </span>
          <span className="font-mono-num pointer-events-none absolute right-1 bottom-0.5 text-[8px] leading-none font-bold text-amber-300">
            {slot9KeyLabel}
          </span>
        </button>
      </div>
    </div>
  );
};
