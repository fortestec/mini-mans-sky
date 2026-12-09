import React, { useEffect, useState } from 'react';
import {
  Check,
  Cog,
  Compass,
  Gem,
  Hammer,
  Lock,
  Pickaxe,
  Rocket,
  Shield,
  Shirt,
  Swords,
  Wrench,
  X,
} from 'lucide-react';
import {
  ACCESSORIES_CATALOG,
  canAffordCraftCost,
  COMPONENT_RECIPES,
  CraftCost,
  formatCraftCostParts,
  getMissingStationReqs,
  getStationDef,
  OUTFITS_CATALOG,
  STATION_CATALOG,
  TOOLS_CATALOG,
} from '../game/crafting';
import {
  AccessoryId,
  EquipmentState,
  GameMode,
  Inventory,
  MachineType,
  OutfitId,
  ToolId,
  WeaponId,
  WeaponLoadout,
} from '../game/types';
import {
  getWeaponRuntimeStats,
  WEAPONS_CATALOG,
} from '../game/weapons';

export type CraftTab =
  | 'stations'
  | 'components'
  | 'outfits'
  | 'tools'
  | 'accessories'
  | 'weapons';

interface CraftModalProps {
  open: boolean;
  initialTab: CraftTab;
  mode: GameMode;
  nearShip: boolean;
  shipDistanceTiles: number | null;
  accessibleInventory: Inventory;
  builtStations: Set<MachineType>;
  connectedStations: Set<MachineType>;
  equipment: EquipmentState;
  weapons: WeaponLoadout;
  onClose: () => void;
  onStartBuildStation: (station: MachineType) => void;
  onCraftComponent: (recipeId: string) => void;
  onCraftOrEquipOutfit: (outfitId: OutfitId) => void;
  onCraftOrEquipTool: (toolId: ToolId) => void;
  onCraftOrToggleAccessory: (accId: AccessoryId) => void;
  onSelectWeapon: (weaponId: WeaponId) => void;
  onCraftOrUpgradeWeapon: (weaponId: WeaponId) => void;
}

function CostRow({ cost, inventory }: { cost: CraftCost; inventory: Inventory }) {
  const parts = formatCraftCostParts(cost, inventory);
  return (
    <div className="font-mono-num flex flex-wrap gap-x-2.5 gap-y-0.5 text-[11px]">
      {parts.map((p) => (
        <span key={p.label} className={p.hasEnough ? 'text-slate-300' : 'text-rose-400'}>
          {p.amount} {p.label}
        </span>
      ))}
    </div>
  );
}

export const CraftModal: React.FC<CraftModalProps> = ({
  open,
  initialTab,
  mode,
  nearShip,
  shipDistanceTiles,
  accessibleInventory,
  builtStations,
  connectedStations,
  equipment,
  weapons,
  onClose,
  onStartBuildStation,
  onCraftComponent,
  onCraftOrEquipOutfit,
  onCraftOrEquipTool,
  onCraftOrToggleAccessory,
  onSelectWeapon,
  onCraftOrUpgradeWeapon,
}) => {
  const [tab, setTab] = useState<CraftTab>(initialTab);

  useEffect(() => {
    if (open) setTab(initialTab);
  }, [open, initialTab]);

  if (!open) return null;

  const canBuildHere = mode === 'SURFACE' || mode === 'SHIP_INTERIOR';
  const connectedList = Array.from(connectedStations).map((st) => getStationDef(st).shortName);

  const renderStationIcon = (type: MachineType) => {
    switch (type) {
      case 'basic_bench':
        return <Hammer className="h-4 w-4 shrink-0 text-amber-400" />;
      case 'tool_bench':
        return <Pickaxe className="h-4 w-4 shrink-0 text-yellow-400" />;
      case 'tailor_bench':
        return <Shirt className="h-4 w-4 shrink-0 text-emerald-400" />;
      case 'accessory_bench':
        return <Gem className="h-4 w-4 shrink-0 text-purple-400" />;
      case 'weapon_bench':
        return <Swords className="h-4 w-4 shrink-0 text-pink-400" />;
      case 'suit_forge':
        return <Shield className="h-4 w-4 shrink-0 text-sky-400" />;
      case 'ship_yard':
        return <Rocket className="h-4 w-4 shrink-0 text-orange-400" />;
    }
  };

  const tabs: { id: CraftTab; label: string; icon: React.ReactNode }[] = [
    { id: 'stations', label: 'Estações', icon: <Hammer className="h-3.5 w-3.5" /> },
    { id: 'components', label: 'Peças', icon: <Cog className="h-3.5 w-3.5" /> },
    { id: 'outfits', label: 'Roupas', icon: <Shirt className="h-3.5 w-3.5" /> },
    { id: 'tools', label: 'Ferramentas', icon: <Pickaxe className="h-3.5 w-3.5" /> },
    { id: 'accessories', label: 'Acessórios', icon: <Gem className="h-3.5 w-3.5" /> },
    { id: 'weapons', label: 'Armas', icon: <Swords className="h-3.5 w-3.5" /> },
  ];

  const handRecipes = COMPONENT_RECIPES.filter((r) => r.station === 'hand');
  const stationRecipes = COMPONENT_RECIPES.filter(
    (r): r is typeof r & { station: MachineType } => r.station !== 'hand'
  );

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-2.5 backdrop-blur-sm sm:p-5">
      <div className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-700/80 bg-[#0B0E17] shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-800 px-4 py-3 sm:px-5">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
              <Wrench className="h-4 w-4 shrink-0 text-amber-400" />
              <h2 className="font-pixel text-sm font-bold text-slate-100">Oficina de Craft</h2>
              <span className="text-slate-600">·</span>
              <span
                className={`text-xs font-medium ${
                  nearShip ? 'text-emerald-300' : 'text-amber-300'
                }`}
              >
                {nearShip
                  ? 'Mochila + Porão da Nave'
                  : `Apenas Mochila${shipDistanceTiles !== null ? ` (Nave a ${shipDistanceTiles}m)` : ' (Subterrâneo)'}`}
              </span>
            </div>
            <p className="mt-1 text-xs text-slate-400">
              {connectedList.length > 0
                ? `Estações conectadas: ${connectedList.join(' · ')}`
                : 'Craft manual ativo · Construa e aproxime-se de bancadas para receitas avançadas.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar oficina de craft"
            className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl border border-slate-700 bg-slate-900 text-slate-300 transition-colors hover:bg-slate-800 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Segmented Navigation Tabs */}
        <div className="custom-scroll flex gap-1.5 overflow-x-auto border-b border-slate-800 px-3 py-2 sm:px-5">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
                tab === t.id
                  ? 'bg-amber-400 text-slate-950'
                  : 'bg-slate-900/70 text-slate-300 hover:bg-slate-800 hover:text-white'
              }`}
            >
              {t.icon}
              <span>{t.label}</span>
            </button>
          ))}
        </div>

        {/* Main Content */}
        <div className="custom-scroll flex-1 overflow-y-auto p-4 sm:p-5">
          {/* TAB 1: TIERED STATIONS TECH TREE */}
          {tab === 'stations' && (
            <div className="space-y-5">
              <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-3 text-xs text-slate-300">
                <strong className="text-amber-300">Progressão de Bancadas:</strong> Construa a{' '}
                <strong className="text-slate-100">Bancada Básica</strong> primeiro. Ela fabrica{' '}
                <em>Liga Refinada</em> e <em>Fibra Sintética</em> para liberar as estações de{' '}
                <strong>Nível 2</strong> (Ferramentas, Roupas, Acessórios), que por sua vez criam
                peças exclusivas exigidas pelas estações de <strong>Nível 3</strong> (Armas,
                Exotraje, Estação Naval).
              </div>

              {([1, 2, 3] as const).map((tier) => {
                const tierStations = STATION_CATALOG.filter((s) => s.tier === tier);
                const tierHeading =
                  tier === 1
                    ? 'Nível 1 · Estação Inicial'
                    : tier === 2
                      ? 'Nível 2 · Estações Especializadas (Requer Bancada Básica)'
                      : 'Nível 3 · Estações Avançadas (Requer Nível 2 + Peças Exclusivas)';
                return (
                  <div key={tier} className="space-y-2.5">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                      {tierHeading}
                    </h3>
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      {tierStations.map((st) => {
                        const isBuilt = builtStations.has(st.type);
                        const isConnected = connectedStations.has(st.type);
                        const missingReqs = getMissingStationReqs(st.type, builtStations);
                        const affordable = canAffordCraftCost(accessibleInventory, st.cost);
                        const canStart = canBuildHere && missingReqs.length === 0;

                        return (
                          <div
                            key={st.type}
                            className={`flex flex-col justify-between gap-3 rounded-xl border p-3.5 ${
                              isConnected
                                ? 'border-emerald-500/45 bg-emerald-950/15'
                                : missingReqs.length > 0
                                  ? 'border-slate-800/80 bg-slate-950/50 opacity-85'
                                  : 'border-slate-800 bg-slate-900/60'
                            }`}
                          >
                            <div className="space-y-1.5">
                              <div className="flex items-start justify-between gap-2">
                                <div className="flex min-w-0 items-center gap-2">
                                  {renderStationIcon(st.type)}
                                  <span className="truncate text-sm font-bold text-slate-100">
                                    {st.name}
                                  </span>
                                </div>
                                <span
                                  className={`shrink-0 text-[11px] font-semibold ${
                                    isConnected
                                      ? 'text-emerald-400'
                                      : isBuilt
                                        ? 'text-sky-400'
                                        : missingReqs.length > 0
                                          ? 'text-rose-400'
                                          : 'text-amber-300'
                                  }`}
                                >
                                  {isConnected
                                    ? 'Conectada'
                                    : isBuilt
                                      ? 'Construída'
                                      : missingReqs.length > 0
                                        ? 'Bloqueada'
                                        : 'Liberada'}
                                </span>
                              </div>

                              <p className="text-xs text-slate-400">{st.desc}</p>
                              <p className="text-[11px] font-medium text-sky-300">
                                Libera: {st.unlocksLabel}
                              </p>

                              {missingReqs.length > 0 && (
                                <div className="flex items-center gap-1.5 text-[11px] font-medium text-rose-300">
                                  <Lock className="h-3 w-3 shrink-0" />
                                  <span>
                                    Requer:{' '}
                                    {missingReqs.map((r) => getStationDef(r).name).join(' + ')}
                                  </span>
                                </div>
                              )}
                            </div>

                            <div className="space-y-2 border-t border-slate-800/80 pt-2.5">
                              <CostRow cost={st.cost} inventory={accessibleInventory} />
                              <button
                                type="button"
                                disabled={!canStart || !affordable}
                                onClick={() => onStartBuildStation(st.type)}
                                className={`flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
                                  canStart && affordable
                                    ? 'bg-amber-400 text-slate-950 hover:bg-amber-300 active:scale-[0.98]'
                                    : 'cursor-not-allowed bg-slate-800 text-slate-500'
                                }`}
                              >
                                {missingReqs.length > 0 ? (
                                  <>
                                    <Lock className="h-3.5 w-3.5" />
                                    <span>Construa pré-requisito</span>
                                  </>
                                ) : !canBuildHere ? (
                                  <>
                                    <Compass className="h-3.5 w-3.5" />
                                    <span>Vá à superfície ou cabine</span>
                                  </>
                                ) : !affordable ? (
                                  <span>Recursos insuficientes</span>
                                ) : (
                                  <>
                                    <Hammer className="h-3.5 w-3.5" />
                                    <span>
                                      {mode === 'SHIP_INTERIOR'
                                        ? 'Instalar na Cabine'
                                        : 'Construir no Terreno'}
                                    </span>
                                  </>
                                )}
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* TAB 2: HAND & STATION COMPONENTS */}
          {tab === 'components' && (
            <div className="space-y-5">
              <div className="space-y-2.5">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Craft Manual · Disponível em Qualquer Lugar
                </h3>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                  {handRecipes.map((r) => {
                    const affordable = canAffordCraftCost(accessibleInventory, r.cost);
                    const owned =
                      r.outputResource === 'shield_refill'
                        ? null
                        : accessibleInventory[r.outputResource] || 0;
                    return (
                      <div
                        key={r.id}
                        className="flex flex-col justify-between gap-3 rounded-xl border border-slate-800 bg-slate-900/60 p-3.5"
                      >
                        <div className="space-y-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-bold text-slate-100">{r.name}</span>
                            {owned !== null && (
                              <span className="font-mono-num text-xs text-slate-400">
                                Possui {owned}
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-slate-400">{r.desc}</p>
                        </div>
                        <div className="space-y-2 border-t border-slate-800/80 pt-2.5">
                          <CostRow cost={r.cost} inventory={accessibleInventory} />
                          <button
                            type="button"
                            disabled={!affordable}
                            onClick={() => onCraftComponent(r.id)}
                            className={`flex min-h-[40px] w-full items-center justify-center rounded-xl px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
                              affordable
                                ? 'bg-sky-400 text-slate-950 hover:bg-sky-300 active:scale-[0.98]'
                                : 'cursor-not-allowed bg-slate-800 text-slate-500'
                            }`}
                          >
                            {affordable
                              ? `Fabricar +${r.outputAmount}`
                              : 'Recursos insuficientes'}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2.5">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Peças Exclusivas de Bancadas · Materiais para Estações e Equipamentos
                </h3>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {stationRecipes.map((r) => {
                    const reqSt = r.station;
                    const stDef = getStationDef(reqSt);
                    const connected = connectedStations.has(reqSt);
                    const affordable = canAffordCraftCost(accessibleInventory, r.cost);
                    const owned =
                      r.outputResource === 'shield_refill'
                        ? 0
                        : accessibleInventory[r.outputResource] || 0;
                    return (
                      <div
                        key={r.id}
                        className={`flex flex-col justify-between gap-3 rounded-xl border p-3.5 ${
                          connected
                            ? 'border-slate-700 bg-slate-900/70'
                            : 'border-slate-800/70 bg-slate-950/50 opacity-85'
                        }`}
                      >
                        <div className="space-y-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-bold text-slate-100">{r.name}</span>
                            <span className="font-mono-num text-xs text-slate-300">
                              Possui {owned}
                            </span>
                          </div>
                          <p className="text-xs text-slate-400">{r.desc}</p>
                          <div
                            className={`flex items-center gap-1.5 text-[11px] font-medium ${
                              connected ? 'text-emerald-400' : 'text-amber-300'
                            }`}
                          >
                            {connected ? (
                              <Check className="h-3.5 w-3.5 shrink-0" />
                            ) : (
                              <Lock className="h-3 w-3 shrink-0" />
                            )}
                            <span>
                              {connected
                                ? `Conectado: ${stDef.name}`
                                : `Requer estar junto à ${stDef.name}`}
                            </span>
                          </div>
                        </div>
                        <div className="space-y-2 border-t border-slate-800/80 pt-2.5">
                          <CostRow cost={r.cost} inventory={accessibleInventory} />
                          <button
                            type="button"
                            disabled={!connected || !affordable}
                            onClick={() => onCraftComponent(r.id)}
                            className={`flex min-h-[40px] w-full items-center justify-center rounded-xl px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
                              connected && affordable
                                ? 'bg-amber-400 text-slate-950 hover:bg-amber-300 active:scale-[0.98]'
                                : 'cursor-not-allowed bg-slate-800 text-slate-500'
                            }`}
                          >
                            {!connected
                              ? `Aproxime-se da ${stDef.shortName}`
                              : !affordable
                                ? 'Recursos insuficientes'
                                : `Fabricar +${r.outputAmount}`}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: OUTFITS / SUITS (TAILOR BENCH) */}
          {tab === 'outfits' && (
            <div className="space-y-3">
              <div
                className={`rounded-xl border p-3 text-xs ${
                  connectedStations.has('tailor_bench')
                    ? 'border-emerald-500/40 bg-emerald-950/20 text-emerald-200'
                    : 'border-amber-500/40 bg-amber-950/20 text-amber-200'
                }`}
              >
                {connectedStations.has('tailor_bench')
                  ? 'Estação de Roupas conectada! Fabrique novos trajes com resistência climática e visual exclusivo.'
                  : 'Construa e aproxime-se da Estação de Roupas (Nível 2) para fabricar novos trajes. Trajes já fabricados podem ser trocados a qualquer momento.'}
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {OUTFITS_CATALOG.map((o) => {
                  const unlocked = equipment.unlockedOutfits.includes(o.id);
                  const equipped = equipment.equippedOutfit === o.id;
                  const canCraft =
                    connectedStations.has('tailor_bench') &&
                    canAffordCraftCost(accessibleInventory, o.cost);
                  return (
                    <div
                      key={o.id}
                      className={`flex flex-col justify-between gap-3 rounded-xl border p-3.5 ${
                        equipped
                          ? 'border-emerald-400 bg-emerald-950/25'
                          : 'border-slate-800 bg-slate-900/60'
                      }`}
                    >
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="flex overflow-hidden rounded-md border border-slate-700">
                              <span
                                className="h-4 w-3"
                                style={{ backgroundColor: o.suitMain }}
                              />
                              <span className="h-4 w-2.5" style={{ backgroundColor: o.accent }} />
                              <span className="h-4 w-2" style={{ backgroundColor: o.visor }} />
                            </span>
                            <span className="text-sm font-bold text-slate-100">{o.name}</span>
                          </div>
                          {equipped && (
                            <span className="text-[11px] font-semibold text-emerald-400">
                              Equipado
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-400">{o.desc}</p>
                        <p className="text-xs font-semibold text-emerald-300">{o.bonusLabel}</p>
                      </div>

                      <div className="space-y-2 border-t border-slate-800/80 pt-2.5">
                        {!unlocked && <CostRow cost={o.cost} inventory={accessibleInventory} />}
                        <button
                          type="button"
                          disabled={equipped || (!unlocked && !canCraft)}
                          onClick={() => onCraftOrEquipOutfit(o.id)}
                          className={`flex min-h-[40px] w-full items-center justify-center rounded-xl px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
                            equipped
                              ? 'cursor-default bg-emerald-500/20 text-emerald-300'
                              : unlocked
                                ? 'bg-slate-200 text-slate-950 hover:bg-white'
                                : canCraft
                                  ? 'bg-emerald-400 text-slate-950 hover:bg-emerald-300'
                                  : 'cursor-not-allowed bg-slate-800 text-slate-500'
                          }`}
                        >
                          {equipped
                            ? 'Em Uso'
                            : unlocked
                              ? 'Vestir Traje'
                              : connectedStations.has('tailor_bench')
                                ? 'Fabricar e Vestir'
                                : 'Requer Estação de Roupas'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 4: MINING TOOLS (TOOL BENCH) */}
          {tab === 'tools' && (
            <div className="space-y-3">
              <div
                className={`rounded-xl border p-3 text-xs ${
                  connectedStations.has('tool_bench')
                    ? 'border-yellow-500/40 bg-yellow-950/20 text-yellow-200'
                    : 'border-amber-500/40 bg-amber-950/20 text-amber-200'
                }`}
              >
                {connectedStations.has('tool_bench')
                  ? 'Mesa de Ferramentas conectada! Fabrique extratores superiores para minerar mais rápido e coletar mais recursos.'
                  : 'Construa e aproxime-se da Mesa de Ferramentas (Nível 2) para fabricar novas ferramentas de mineração.'}
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {TOOLS_CATALOG.map((tool) => {
                  const unlocked = equipment.unlockedTools.includes(tool.id);
                  const equipped = equipment.equippedTool === tool.id;
                  const canCraft =
                    connectedStations.has('tool_bench') &&
                    canAffordCraftCost(accessibleInventory, tool.cost);
                  return (
                    <div
                      key={tool.id}
                      className={`flex flex-col justify-between gap-3 rounded-xl border p-3.5 ${
                        equipped
                          ? 'border-yellow-400 bg-yellow-950/20'
                          : 'border-slate-800 bg-slate-900/60'
                      }`}
                    >
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span
                              className="h-3 w-3 rounded-sm"
                              style={{ backgroundColor: tool.accentColor }}
                            />
                            <span className="text-sm font-bold text-slate-100">{tool.name}</span>
                          </div>
                          {equipped && (
                            <span className="text-[11px] font-semibold text-yellow-300">
                              Equipada
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-400">{tool.desc}</p>
                        <p className="text-xs font-semibold text-yellow-300">{tool.bonusLabel}</p>
                      </div>

                      <div className="space-y-2 border-t border-slate-800/80 pt-2.5">
                        {!unlocked && <CostRow cost={tool.cost} inventory={accessibleInventory} />}
                        <button
                          type="button"
                          disabled={equipped || (!unlocked && !canCraft)}
                          onClick={() => onCraftOrEquipTool(tool.id)}
                          className={`flex min-h-[40px] w-full items-center justify-center rounded-xl px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
                            equipped
                              ? 'cursor-default bg-yellow-500/20 text-yellow-200'
                              : unlocked
                                ? 'bg-slate-200 text-slate-950 hover:bg-white'
                                : canCraft
                                  ? 'bg-yellow-400 text-slate-950 hover:bg-yellow-300'
                                  : 'cursor-not-allowed bg-slate-800 text-slate-500'
                          }`}
                        >
                          {equipped
                            ? 'Equipada'
                            : unlocked
                              ? 'Equipar Ferramenta'
                              : connectedStations.has('tool_bench')
                                ? 'Fabricar e Equipar'
                                : 'Requer Mesa de Ferramentas'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 5: ACCESSORIES (ACCESSORY BENCH) */}
          {tab === 'accessories' && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-900/60 p-3 text-xs">
                <span
                  className={
                    connectedStations.has('accessory_bench') ? 'text-purple-200' : 'text-amber-200'
                  }
                >
                  {connectedStations.has('accessory_bench')
                    ? 'Bancada de Acessórios conectada! Fabrique mochilas extras, botas, ímãs e núcleos.'
                    : 'Requer Bancada de Acessórios (Nível 2) para fabricar. Você pode equipar até 2 acessórios simultâneos.'}
                </span>
                <span className="font-mono-num font-bold text-purple-300">
                  Slots: {equipment.equippedAccessories.length}/2
                </span>
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {ACCESSORIES_CATALOG.map((acc) => {
                  const unlocked = equipment.unlockedAccessories.includes(acc.id);
                  const equipped = equipment.equippedAccessories.includes(acc.id);
                  const canCraft =
                    connectedStations.has('accessory_bench') &&
                    canAffordCraftCost(accessibleInventory, acc.cost);
                  return (
                    <div
                      key={acc.id}
                      className={`flex flex-col justify-between gap-3 rounded-xl border p-3.5 ${
                        equipped
                          ? 'border-purple-400 bg-purple-950/25'
                          : 'border-slate-800 bg-slate-900/60'
                      }`}
                    >
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span
                              className="h-3 w-3 rounded-full"
                              style={{ backgroundColor: acc.accentColor }}
                            />
                            <span className="text-sm font-bold text-slate-100">{acc.name}</span>
                          </div>
                          {equipped && (
                            <span className="text-[11px] font-semibold text-purple-300">Ativo</span>
                          )}
                        </div>
                        <p className="text-xs text-slate-400">{acc.desc}</p>
                        <p className="text-xs font-semibold text-purple-300">{acc.bonusLabel}</p>
                      </div>

                      <div className="space-y-2 border-t border-slate-800/80 pt-2.5">
                        {!unlocked && <CostRow cost={acc.cost} inventory={accessibleInventory} />}
                        <button
                          type="button"
                          disabled={!unlocked && !canCraft}
                          onClick={() => onCraftOrToggleAccessory(acc.id)}
                          className={`flex min-h-[40px] w-full items-center justify-center rounded-xl px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
                            equipped
                              ? 'border border-purple-400/60 bg-purple-500/20 text-purple-200 hover:bg-purple-500/30'
                              : unlocked
                                ? 'bg-slate-200 text-slate-950 hover:bg-white'
                                : canCraft
                                  ? 'bg-purple-400 text-slate-950 hover:bg-purple-300'
                                  : 'cursor-not-allowed bg-slate-800 text-slate-500'
                          }`}
                        >
                          {equipped
                            ? 'Desequipar'
                            : unlocked
                              ? equipment.equippedAccessories.length >= 2
                                ? 'Substituir Slot'
                                : 'Equipar Acessório'
                              : connectedStations.has('accessory_bench')
                                ? 'Fabricar Acessório'
                                : 'Requer Bancada de Acessórios'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 6: WEAPONS (WEAPON BENCH) */}
          {tab === 'weapons' && (
            <div className="space-y-3">
              <div
                className={`rounded-xl border p-3 text-xs ${
                  connectedStations.has('weapon_bench')
                    ? 'border-pink-500/40 bg-pink-950/20 text-pink-200'
                    : 'border-amber-500/40 bg-amber-950/20 text-amber-200'
                }`}
              >
                {connectedStations.has('weapon_bench')
                  ? 'Bancada de Armas (Nível 3) conectada! Fabrique e melhore todo o seu arsenal.'
                  : 'Requer Bancada de Armas (Nível 3 · exige Mesa de Ferramentas + Circuito de Precisão) para fabricar ou melhorar armas.'}
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {WEAPONS_CATALOG.map((w) => {
                  const lvl = weapons.levels[w.id] || 0;
                  const unlocked = lvl > 0;
                  const isMax = lvl >= w.maxLevel;
                  const equipped = weapons.equipped === w.id;
                  const stats = getWeaponRuntimeStats(w.id, Math.max(1, lvl));
                  const shotsPerSec = (1 / Math.max(0.08, stats.cooldown)).toFixed(1);
                  const nextCost = !unlocked
                    ? w.craftCost
                    : !isMax
                      ? w.upgradeCosts[lvl - 1]
                      : null;
                  const canAfford = nextCost
                    ? canAffordCraftCost(accessibleInventory, nextCost)
                    : false;
                  const benchReady = connectedStations.has('weapon_bench');

                  return (
                    <div
                      key={w.id}
                      className={`flex flex-col justify-between gap-3 rounded-xl border p-3.5 ${
                        equipped
                          ? 'border-pink-400 bg-pink-950/20'
                          : 'border-slate-800 bg-slate-900/60'
                      }`}
                    >
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span
                              className="h-3 w-3 rounded-sm"
                              style={{ backgroundColor: w.color }}
                            />
                            <span className="text-sm font-bold text-slate-100">{w.name}</span>
                          </div>
                          <span className="font-mono-num text-xs font-semibold text-slate-300">
                            {unlocked ? `Nv.${lvl}/5` : 'Bloqueada'}
                          </span>
                        </div>
                        <p className="text-xs text-slate-400">{w.desc}</p>
                        <div className="font-mono-num flex flex-wrap gap-2 text-[11px] text-slate-300">
                          <span>
                            Dano {stats.damage}
                            {stats.pellets > 1 ? `×${stats.pellets}` : ''}
                          </span>
                          <span>·</span>
                          <span>Cadência {shotsPerSec}/s</span>
                          <span>·</span>
                          <span className="text-pink-300">{w.role}</span>
                        </div>
                      </div>

                      <div className="space-y-2 border-t border-slate-800/80 pt-2.5">
                        {nextCost && <CostRow cost={nextCost} inventory={accessibleInventory} />}
                        <div className="flex gap-2">
                          {unlocked && (
                            <button
                              type="button"
                              disabled={equipped}
                              onClick={() => onSelectWeapon(w.id)}
                              className={`flex min-h-[40px] flex-1 items-center justify-center rounded-xl px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
                                equipped
                                  ? 'cursor-default bg-pink-500/20 text-pink-200'
                                  : 'bg-slate-200 text-slate-950 hover:bg-white'
                              }`}
                            >
                              {equipped ? 'Equipada' : 'Equipar'}
                            </button>
                          )}
                          {nextCost ? (
                            <button
                              type="button"
                              disabled={!benchReady || !canAfford}
                              onClick={() => onCraftOrUpgradeWeapon(w.id)}
                              className={`flex min-h-[40px] flex-1 items-center justify-center rounded-xl px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
                                benchReady && canAfford
                                  ? 'bg-pink-400 text-slate-950 hover:bg-pink-300'
                                  : 'cursor-not-allowed bg-slate-800 text-slate-500'
                              }`}
                            >
                              {!benchReady
                                ? 'Requer Bancada'
                                : unlocked
                                  ? `Melhorar Nv.${lvl + 1}`
                                  : 'Fabricar'}
                            </button>
                          ) : (
                            <span className="flex min-h-[40px] flex-1 items-center justify-center rounded-xl bg-slate-800/80 text-xs font-semibold text-emerald-300">
                              Nível Máximo
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
