import React from 'react';
import {
  Check,
  Gem,
  Hammer,
  Lock,
  Pickaxe,
  Rocket,
  Shield,
  Shirt,
  Swords,
  X,
} from 'lucide-react';
import {
  canAffordCraftCost,
  formatCraftCostParts,
  getMissingStationReqs,
  getStationDef,
  STATION_CATALOG,
} from '../game/crafting';
import { Inventory, MachineType } from '../game/types';

interface SurfaceBuildBarProps {
  selectedMachine: MachineType;
  inventory: Inventory;
  builtStations: Set<MachineType>;
  onSelectMachine: (machine: MachineType) => void;
  onPlaceFront: () => void;
  onClose: () => void;
}

export const SurfaceBuildBar: React.FC<SurfaceBuildBarProps> = ({
  selectedMachine,
  inventory,
  builtStations,
  onSelectMachine,
  onPlaceFront,
  onClose,
}) => {
  const renderIcon = (id: MachineType) => {
    switch (id) {
      case 'basic_bench':
        return <Hammer className="h-3.5 w-3.5 shrink-0 text-amber-400" />;
      case 'tool_bench':
        return <Pickaxe className="h-3.5 w-3.5 shrink-0 text-yellow-400" />;
      case 'tailor_bench':
        return <Shirt className="h-3.5 w-3.5 shrink-0 text-emerald-400" />;
      case 'accessory_bench':
        return <Gem className="h-3.5 w-3.5 shrink-0 text-purple-400" />;
      case 'suit_forge':
        return <Shield className="h-3.5 w-3.5 shrink-0 text-sky-400" />;
      case 'weapon_bench':
        return <Swords className="h-3.5 w-3.5 shrink-0 text-pink-400" />;
      case 'ship_yard':
        return <Rocket className="h-3.5 w-3.5 shrink-0 text-orange-400" />;
    }
  };

  const selectedDef = getStationDef(selectedMachine);
  const selectedMissing = getMissingStationReqs(selectedMachine, builtStations);
  const canAffordSelected =
    selectedMissing.length === 0 && canAffordCraftCost(inventory, selectedDef.cost);

  return (
    <div className="pointer-events-none fixed inset-x-0 top-[84px] z-30 flex justify-center px-2.5 sm:top-[76px] sm:px-4">
      <div className="pointer-events-auto flex w-full max-w-3xl flex-col gap-2.5 rounded-2xl border border-amber-400/55 bg-[#0B0E17]/95 p-3 shadow-2xl backdrop-blur-md">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <Hammer className="h-4 w-4 shrink-0 text-amber-400" />
              <span className="font-pixel truncate text-xs font-bold text-amber-200">
                Construção · {selectedDef.name} (Nv.{selectedDef.tier})
              </span>
            </div>
            <p className="mt-0.5 truncate text-[11px] text-slate-400">
              {selectedMissing.length > 0
                ? `Bloqueada · Construa primeiro: ${selectedMissing.map((r) => getStationDef(r).name).join(' + ')}`
                : `${selectedDef.desc} · Toque no terreno ou pressione [F]`}
            </p>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onPlaceFront}
              disabled={!canAffordSelected}
              className={`flex min-h-[40px] items-center gap-1.5 rounded-xl px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
                canAffordSelected
                  ? 'bg-amber-400 text-slate-950 hover:bg-amber-300 active:scale-95'
                  : 'cursor-not-allowed bg-slate-800 text-slate-500'
              }`}
            >
              <Check className="h-3.5 w-3.5" />
              <span>Construir [F]</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Sair do modo construção"
              className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl border border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="custom-scroll flex gap-2 overflow-x-auto pb-0.5">
          {STATION_CATALOG.map((st) => {
            const active = selectedMachine === st.type;
            const missingReqs = getMissingStationReqs(st.type, builtStations);
            const affordable = canAffordCraftCost(inventory, st.cost);
            const parts = formatCraftCostParts(st.cost, inventory);
            return (
              <button
                key={st.type}
                type="button"
                onClick={() => onSelectMachine(st.type)}
                className={`flex min-w-[152px] shrink-0 flex-col items-start gap-1 rounded-xl border p-2.5 text-left transition-colors ${
                  active
                    ? 'border-amber-400 bg-amber-500/15'
                    : missingReqs.length > 0
                      ? 'border-slate-800/80 bg-slate-950/60 opacity-75'
                      : 'border-slate-800 bg-slate-900/60 hover:border-slate-600'
                }`}
              >
                <div className="flex w-full items-center justify-between gap-1.5">
                  <div className="flex min-w-0 items-center gap-1.5">
                    {renderIcon(st.type)}
                    <span className="truncate text-xs font-semibold text-slate-100">
                      {st.shortName}
                    </span>
                  </div>
                  {missingReqs.length > 0 ? (
                    <Lock className="h-3 w-3 shrink-0 text-rose-400" />
                  ) : !affordable ? (
                    <span className="shrink-0 text-[10px] font-semibold text-rose-400">Falta</span>
                  ) : (
                    <span className="font-mono-num shrink-0 text-[10px] text-slate-400">
                      T{st.tier}
                    </span>
                  )}
                </div>
                <div className="font-mono-num flex flex-wrap gap-x-1.5 gap-y-0.5 text-[10px]">
                  {parts.map((p) => (
                    <span key={p.label} className={p.hasEnough ? 'text-slate-300' : 'text-rose-400'}>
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
