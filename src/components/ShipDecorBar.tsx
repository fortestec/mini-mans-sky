import React from 'react';
import { Check, Hammer, Lock, Paintbrush, Trash2, X } from 'lucide-react';
import {
  formatCraftCostParts,
  getMissingStationReqs,
  getStationDef,
} from '../game/crafting';
import { canAffordDecor, SHIP_DECOR_CATALOG } from '../game/shipInterior';
import { Inventory, MachineType, ShipDecorType } from '../game/types';
import { SHIP_CLASSES } from '../game/worldGen';

interface ShipDecorBarProps {
  hullLevel: number;
  decorCount: number;
  decorMode: boolean;
  selectedType: ShipDecorType;
  removeMode: boolean;
  inventory: Inventory;
  builtStations: Set<MachineType>;
  onToggleDecorMode: () => void;
  onSelectType: (type: ShipDecorType) => void;
  onToggleRemoveMode: () => void;
  onPlaceFront: () => void;
}

export const ShipDecorBar: React.FC<ShipDecorBarProps> = ({
  hullLevel,
  decorCount,
  decorMode,
  selectedType,
  removeMode,
  inventory,
  builtStations,
  onToggleDecorMode,
  onSelectType,
  onToggleRemoveMode,
  onPlaceFront,
}) => {
  const shipClass = SHIP_CLASSES[hullLevel - 1] || SHIP_CLASSES[0];
  const selectedMeta =
    SHIP_DECOR_CATALOG.find((item) => item.type === selectedType) || SHIP_DECOR_CATALOG[0];

  if (!decorMode) {
    return (
      <div className="pointer-events-none fixed inset-x-0 top-20 z-20 flex justify-center px-3 sm:top-16">
        <div className="pointer-events-auto flex items-center gap-2.5 rounded-xl border border-slate-700/70 bg-[#0B0E17]/90 px-3 py-1.5 backdrop-blur-md">
          <span className="hidden text-xs text-slate-300 sm:inline">
            Interior <strong className="text-sky-300">{shipClass.name}</strong> ·{' '}
            <span className="font-mono-num text-slate-400">{decorCount} itens</span>
          </span>
          <button
            type="button"
            onClick={onToggleDecorMode}
            className="flex min-h-[38px] items-center gap-1.5 rounded-lg border border-amber-400/60 bg-amber-500/15 px-3 text-xs font-semibold text-amber-200 transition-colors hover:bg-amber-500/25 active:scale-95 whitespace-nowrap"
          >
            <Paintbrush className="h-3.5 w-3.5 shrink-0" />
            <span>Decorar / Máquinas</span>
            <span className="hidden font-mono-num text-[11px] text-amber-300/75 sm:inline">[C]</span>
          </button>
        </div>
      </div>
    );
  }

  const selectedMissing = selectedMeta.stationType
    ? getMissingStationReqs(selectedMeta.stationType, builtStations)
    : [];
  const canAffordSelected =
    selectedMissing.length === 0 && canAffordDecor(inventory, selectedMeta);

  return (
    <div className="pointer-events-none fixed inset-x-0 top-20 z-30 flex justify-center px-2.5 sm:top-16 sm:px-4">
      <div className="pointer-events-auto flex w-full max-w-3xl flex-col gap-2 rounded-2xl border border-amber-400/50 bg-[#0B0E17]/94 p-2.5 shadow-2xl backdrop-blur-md sm:p-3">
        {/* Top bar: Status + Place/Remove/Done */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs font-semibold text-amber-200">
              <Paintbrush className="h-3.5 w-3.5 shrink-0 text-amber-400" />
              <span className="truncate">
                {removeMode
                  ? 'Modo Remover · Toque em um móvel ou pressione F (reembolsa 100%)'
                  : `${selectedMeta.name} · ${selectedMeta.desc}`}
              </span>
            </div>
            <p className="mt-0.5 truncate text-[11px] text-slate-400">
              {selectedMissing.length > 0 && !removeMode
                ? `Bloqueada · Construa primeiro: ${selectedMissing.map((r) => getStationDef(r).name).join(' + ')}`
                : 'Toque no piso da cabine ou use Colocar [F] · Evolua o Casco para expandir a nave.'}
            </p>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onPlaceFront}
              disabled={!removeMode && !canAffordSelected}
              className={`flex min-h-[40px] items-center gap-1.5 rounded-xl px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
                removeMode
                  ? 'bg-rose-500 text-white hover:bg-rose-400 active:scale-95'
                  : canAffordSelected
                    ? 'bg-amber-400 text-slate-950 hover:bg-amber-300 active:scale-95'
                    : 'cursor-not-allowed bg-slate-800 text-slate-500'
              }`}
            >
              {removeMode ? <Trash2 className="h-3.5 w-3.5" /> : <Hammer className="h-3.5 w-3.5" />}
              <span>{removeMode ? 'Remover [F]' : 'Colocar [F]'}</span>
            </button>

            <button
              type="button"
              onClick={onToggleRemoveMode}
              className={`flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
                removeMode
                  ? 'border-rose-400 bg-rose-500/20 text-rose-200'
                  : 'border-slate-700 bg-slate-900 text-slate-300 hover:border-slate-500'
              }`}
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>{removeMode ? 'Removendo' : 'Remover'}</span>
            </button>

            <button
              type="button"
              onClick={onToggleDecorMode}
              aria-label="Concluir decoração"
              className="flex min-h-[40px] items-center gap-1 rounded-xl border border-emerald-400/50 bg-emerald-500/15 px-3 text-xs font-semibold text-emerald-300 transition-colors hover:bg-emerald-500/25 active:scale-95 whitespace-nowrap"
            >
              <Check className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Concluir</span>
              <X className="h-3.5 w-3.5 sm:hidden" />
            </button>
          </div>
        </div>

        {/* Scrollable Decor & Stations Catalog Row */}
        <div className="custom-scroll flex gap-1.5 overflow-x-auto pb-0.5">
          {SHIP_DECOR_CATALOG.map((item) => {
            const missingReqs = item.stationType
              ? getMissingStationReqs(item.stationType, builtStations)
              : [];
            const affordable = canAffordDecor(inventory, item);
            const active = !removeMode && selectedType === item.type;
            const costParts = formatCraftCostParts(item.cost, inventory);
            return (
              <button
                key={item.type}
                type="button"
                onClick={() => {
                  if (removeMode) onToggleRemoveMode();
                  onSelectType(item.type);
                }}
                className={`flex min-w-[144px] shrink-0 flex-col items-start rounded-xl border px-2.5 py-2 text-left transition-colors ${
                  active
                    ? 'border-amber-400 bg-amber-500/18 text-white'
                    : missingReqs.length > 0
                      ? 'border-slate-800/80 bg-slate-950/60 text-slate-500 opacity-75'
                      : affordable
                        ? 'border-slate-700/80 bg-slate-900/75 text-slate-200 hover:border-slate-500'
                        : 'border-slate-800 bg-slate-950/60 text-slate-500'
                }`}
              >
                <div className="flex w-full items-center justify-between gap-1.5">
                  <span className="truncate text-xs font-semibold">{item.name}</span>
                  {missingReqs.length > 0 ? (
                    <Lock className="h-3 w-3 shrink-0 text-rose-400" />
                  ) : (
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-sm"
                      style={{ backgroundColor: item.accentColor }}
                    />
                  )}
                </div>
                <div className="font-mono-num mt-1 flex flex-wrap gap-x-1.5 gap-y-0.5 text-[10px]">
                  {costParts.map((p) => (
                    <span
                      key={p.label}
                      className={p.hasEnough ? 'text-slate-300' : 'text-rose-400/90'}
                    >
                      {p.amount}
                      {p.label}
                    </span>
                  ))}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
