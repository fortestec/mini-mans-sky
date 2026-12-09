import React from 'react';
import {
  Backpack,
  CheckCircle2,
  CloudLightning,
  Compass,
  Crosshair,
  FileSearch,
  Flame,
  Fuel,
  Hammer,
  Keyboard,
  Rocket,
  Settings,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Wrench,
  X,
} from 'lucide-react';
import { formatKeyCode, KeyBindings } from '../game/settings';
import { combineInventories, getMaxPlayerCargoCapacity } from '../game/crafting';
import { EquipmentState, ExplorerStats, HudSnapshot, Inventory, Upgrades } from '../game/types';
import {
  getMaxCargoCapacity,
  getTotalCargoUsed,
  getXpForNextLevel,
  STAR_COLOR_META,
} from '../game/worldGen';

interface GameHudProps {
  hud: HudSnapshot;
  stats: ExplorerStats;
  playerInventory: Inventory;
  shipInventory: Inventory;
  equipment: EquipmentState;
  upgrades: Upgrades;
  surfaceBuildMode: boolean;
  showShortcutsHelp: boolean;
  keyBindings: KeyBindings;
  onOpenGalaxy: () => void;
  onOpenCraft: () => void;
  onOpenInventory: () => void;
  onOpenShipHangar: () => void;
  onOpenBriefing: () => void;
  onOpenSettings: () => void;
  onToggleSurfaceBuild: () => void;
  onToggleDirectionalScan: () => void;
  onToggleShortcutsHelp: () => void;
}

export const GameHud: React.FC<GameHudProps> = ({
  hud,
  stats,
  playerInventory,
  shipInventory,
  equipment,
  upgrades,
  surfaceBuildMode,
  showShortcutsHelp,
  keyBindings,
  onOpenGalaxy,
  onOpenCraft,
  onOpenInventory,
  onOpenShipHangar,
  onOpenBriefing,
  onOpenSettings,
  onToggleSurfaceBuild,
  onToggleDirectionalScan,
  onToggleShortcutsHelp,
}) => {
  const isAnimating =
    hud.mode === 'ANIM_TAKEOFF' || hud.mode === 'ANIM_LANDING' || hud.mode === 'ANIM_WARP';

  if (isAnimating) {
    const isReentry = hud.mode === 'ANIM_LANDING';
    return (
      <div className="pointer-events-none fixed inset-x-0 bottom-10 z-30 flex justify-center px-4">
        <div
          className={`flex flex-col items-center gap-1.5 rounded-2xl border bg-[#070B16]/90 px-6 py-3.5 text-center shadow-2xl backdrop-blur-md ${
            isReentry ? 'border-orange-400/55' : 'border-sky-400/50'
          }`}
        >
          <span
            className={`font-pixel text-xs font-bold tracking-wider sm:text-sm ${
              isReentry ? 'text-orange-300' : 'text-sky-300'
            }`}
          >
            {hud.transitionBanner || 'EM TRÂNSITO...'}
          </span>
          {hud.atmospherePhaseLabel && (
            <span className="text-[11px] font-semibold tracking-wide text-slate-200">
              {hud.atmospherePhaseLabel}
            </span>
          )}
          <span className="font-mono-num text-[11px] text-slate-400">
            {hud.altitudeKm !== null ? (
              <>
                Altitude <strong className="text-sky-300">{hud.altitudeKm} km</strong> ·{' '}
              </>
            ) : null}
            Galáxia {hud.galaxyName} · {hud.sectorLabel}
          </span>
        </div>
      </div>
    );
  }

  const shieldPct = Math.max(0, Math.min(100, Math.round((hud.shield / hud.maxShield) * 100)));
  const jetPct = Math.max(0, Math.min(100, Math.round((hud.jetpack / hud.maxJetpack) * 100)));
  const fuelPct = Math.max(0, Math.min(100, Math.round(hud.shipFuel)));
  const playerLevel = Math.max(1, stats.level || 1);
  const playerXp = Math.max(0, stats.xp || 0);
  const xpForNext = getXpForNextLevel(playerLevel);
  const xpPct = Math.max(0, Math.min(100, Math.round((playerXp / xpForNext) * 100)));
  const starMeta = STAR_COLOR_META[hud.starColor] || STAR_COLOR_META.yellow;
  const securityToneClass =
    hud.securityLevel === 'lawless'
      ? 'text-rose-400'
      : hud.securityLevel === 'contested'
        ? 'text-amber-300'
        : 'text-emerald-400';
  const inventory = combineInventories(playerInventory, hud.nearShip ? shipInventory : null);
  const playerCargoUsed = getTotalCargoUsed(playerInventory);
  const playerCargoMax = getMaxPlayerCargoCapacity(equipment);
  const playerCargoFull = playerCargoUsed >= playerCargoMax;
  const shipCargoUsed = getTotalCargoUsed(shipInventory);
  const shipCargoMax = getMaxCargoCapacity(upgrades.shipCargoLevel);
  const canOpenBriefing = hud.mode !== 'SPACE';
  const showShipFuel =
    hud.mode === 'SURFACE_SHIP' || hud.mode === 'SHIP_INTERIOR' || hud.mode === 'SPACE';
  const showWeatherBanner =
    (hud.mode === 'SURFACE' || hud.mode === 'SURFACE_SHIP') &&
    hud.weatherPhase !== 'calm' &&
    hud.weatherAlert !== null;

  return (
    <header className="pointer-events-none fixed inset-x-0 top-0 z-20 safe-top safe-left safe-right">
      <div className="mx-auto flex max-w-7xl items-start justify-between gap-2 px-2.5 pt-1 sm:px-4 sm:pt-2">
        {/* Left: Location, Star Zone, Level/XP & Vitals */}
        <div className="pointer-events-auto flex min-w-0 flex-col gap-1.5 rounded-xl border border-slate-700/60 bg-[#0B0E17]/86 px-3 py-2 backdrop-blur-md">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
            {canOpenBriefing ? (
              <button
                type="button"
                onClick={onOpenBriefing}
                title="Abrir Relatório do Planeta (B)"
                className="group flex min-w-0 items-center gap-1.5 text-left transition-colors hover:text-sky-300"
              >
                <h1 className="font-pixel truncate text-xs font-bold tracking-wide text-slate-100 group-hover:text-sky-300 sm:text-sm">
                  {hud.mode === 'SHIP_INTERIOR' ? `Cabine · ${hud.planetName}` : hud.planetName}
                </h1>
                <FileSearch className="h-3.5 w-3.5 shrink-0 text-sky-400/80 group-hover:text-sky-300" />
              </button>
            ) : (
              <h1 className="font-pixel truncate text-xs font-bold tracking-wide text-slate-100 sm:text-sm">
                Sistema {hud.systemName}
              </h1>
            )}
            <span
              className="flex items-center gap-1 text-[11px] font-semibold whitespace-nowrap"
              title={`${starMeta.label} · ${starMeta.securityLabel} (Hiperpropulsor Nv. ${starMeta.requiredHyperdrive}+)`}
            >
              <span
                className="inline-block h-2 w-2 shrink-0 rounded-full"
                style={{
                  backgroundColor: hud.starHex,
                  boxShadow: `0 0 6px ${hud.starHex}`,
                }}
              />
              <span className={securityToneClass}>{starMeta.securityLabel}</span>
            </span>
            <span className="hidden text-xs text-slate-400 sm:inline whitespace-nowrap">
              · {hud.zoneSubtitle}
            </span>
          </div>

          <div className="flex items-center gap-2 text-[11px] text-slate-300 sm:hidden">
            <span className="truncate">{hud.zoneSubtitle}</span>
          </div>

          {/* Shield, Jetpack, Fuel & Cargo compact strip */}
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <div className="flex items-center gap-1.5" title="Escudo">
              <Shield className="h-3.5 w-3.5 shrink-0 text-sky-400" />
              <div className="h-1.5 w-12 overflow-hidden rounded-full bg-slate-800 sm:w-16">
                <div
                  style={{ width: `${shieldPct}%` }}
                  className={`h-full transition-all duration-150 ${
                    shieldPct < 30 ? 'bg-rose-500' : 'bg-sky-400'
                  }`}
                />
              </div>
              <span className="font-mono-num text-[11px] text-slate-300">{shieldPct}%</span>
            </div>

            {showShipFuel ? (
              <div className="flex items-center gap-1.5" title="Combustível da Nave">
                <Fuel
                  className={`h-3.5 w-3.5 shrink-0 ${
                    fuelPct <= 15 ? 'text-rose-400' : 'text-orange-400'
                  }`}
                />
                <div className="h-1.5 w-12 overflow-hidden rounded-full bg-slate-800 sm:w-16">
                  <div
                    style={{ width: `${fuelPct}%` }}
                    className={`h-full transition-all duration-150 ${
                      fuelPct <= 15 ? 'bg-rose-500' : 'bg-orange-400'
                    }`}
                  />
                </div>
                <span
                  className={`font-mono-num text-[11px] ${
                    fuelPct <= 15 ? 'font-bold text-rose-400' : 'text-orange-200'
                  }`}
                >
                  {fuelPct}%
                </span>
                {hud.mode === 'SURFACE_SHIP' && (
                  <span
                    className={`font-mono-num text-[10px] font-bold tracking-wide ${
                      hud.shipIgnitionProgress > 0
                        ? 'text-amber-300'
                        : hud.shipEngineRunning
                          ? 'text-emerald-300'
                          : 'text-rose-300'
                    }`}
                  >
                    {hud.shipIgnitionProgress > 0
                      ? 'LIGANDO'
                      : hud.shipEngineRunning
                        ? 'MOTOR ON'
                        : 'MOTOR OFF'}
                  </span>
                )}
              </div>
            ) : (
              <div className="flex items-center gap-1.5" title="Energia do Jato / Turbo">
                <Flame className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                <div className="h-1.5 w-10 overflow-hidden rounded-full bg-slate-800 sm:w-14">
                  <div
                    style={{ width: `${jetPct}%` }}
                    className="h-full bg-amber-400 transition-all duration-150"
                  />
                </div>
              </div>
            )}

            <span
              className={`font-mono-num text-[11px] ${
                playerCargoFull ? 'font-bold text-rose-400' : 'text-sky-300'
              }`}
              title="Mochila do Explorador"
            >
              Mochila {playerCargoUsed}/{playerCargoMax}
            </span>
            {hud.nearShip ? (
              <span
                className="font-mono-num text-[11px] text-emerald-300"
                title="Porão da Nave acessível (perto da nave)"
              >
                · Nave {shipCargoUsed}/{shipCargoMax}
              </span>
            ) : hud.shipDistanceTiles !== null ? (
              <span
                className="font-mono-num text-[11px] text-slate-400"
                title="Distância até a nave"
              >
                · Nave {hud.shipDistanceTiles}m
              </span>
            ) : null}
          </div>

          {/* Discreet Explorer Level & XP Progress Strip */}
          <div
            className="flex items-center gap-2 text-[10px]"
            title={`Nível ${playerLevel} · ${playerXp}/${xpForNext} XP · Bônus passivo: +${(playerLevel - 1) * 4} Escudo Máximo`}
          >
            <span className="font-mono-num shrink-0 font-bold text-violet-300">
              Nv. {playerLevel}
            </span>
            <div className="h-1 flex-1 overflow-hidden rounded-full bg-slate-800/90">
              <div
                style={{ width: `${xpPct}%` }}
                className="h-full bg-gradient-to-r from-violet-500 to-sky-400 transition-all duration-300"
              />
            </div>
            <span className="font-mono-num shrink-0 text-slate-400">
              {playerXp}/{xpForNext} XP
            </span>
          </div>
        </div>

        {/* Center-Right: Quick Resource Summary (desktop) */}
        <div className="pointer-events-auto hidden items-center gap-2.5 rounded-xl border border-slate-700/60 bg-[#0B0E17]/86 px-3.5 py-2 text-xs text-slate-300 backdrop-blur-md lg:flex">
          <span className="font-mono-num">
            <span className="text-emerald-400">C</span> {inventory.carbon}
          </span>
          <span aria-hidden="true" className="text-slate-600">·</span>
          <span className="font-mono-num">
            <span className="text-slate-300">Fe</span> {inventory.iron}
          </span>
          <span aria-hidden="true" className="text-slate-600">·</span>
          <span className="font-mono-num">
            <span className="text-amber-400">Si</span> {inventory.silicon}
          </span>
          <span aria-hidden="true" className="text-slate-600">·</span>
          <span className="font-mono-num">
            <span className="text-sky-400">Et</span> {inventory.ether}
          </span>
          <span aria-hidden="true" className="text-slate-600">·</span>
          <span className="font-mono-num" title="Combustível de Nave pronto">
            <span className="text-orange-400">CN</span> {inventory.thrusterFuel}
          </span>
          <span aria-hidden="true" className="text-slate-600">·</span>
          <span className="font-mono-num font-semibold text-amber-300">
            {inventory.units} U
          </span>
        </div>

        {/* Right: Action Buttons (>=44px touch targets) */}
        <div className="pointer-events-auto flex items-center gap-1.5">
          {(hud.mode === 'SURFACE' ||
            hud.mode === 'SURFACE_SHIP' ||
            hud.mode === 'CAVE' ||
            hud.mode === 'DUNGEON') && (
            <button
              type="button"
              onClick={onToggleDirectionalScan}
              aria-label="Alternar Scanner Direcional"
              title="Scanner Direcional (Q) · Trocar Filtro (X)"
              className={`flex min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 rounded-xl border px-2.5 text-xs font-semibold backdrop-blur-md transition-colors active:scale-95 ${
                hud.directionalScan.active
                  ? 'border-sky-400 bg-sky-500/28 text-sky-100 shadow-sm shadow-sky-500/20'
                  : 'border-slate-700/70 bg-[#0B0E17]/88 text-slate-100 hover:border-sky-400/70 hover:text-sky-300'
              }`}
            >
              <Crosshair className="h-4 w-4 shrink-0 text-sky-400" />
              <span className="hidden sm:inline whitespace-nowrap">Visor</span>
            </button>
          )}

          {hud.mode === 'SURFACE' && (
            <button
              type="button"
              onClick={onToggleSurfaceBuild}
              aria-label="Construir máquinas na superfície"
              title="Construir Máquinas de Upgrade (V)"
              className={`flex min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 rounded-xl border px-2.5 text-xs font-semibold backdrop-blur-md transition-colors active:scale-95 ${
                surfaceBuildMode
                  ? 'border-amber-400 bg-amber-500/25 text-amber-200'
                  : 'border-slate-700/70 bg-[#0B0E17]/88 text-slate-100 hover:border-amber-400/70 hover:text-amber-300'
              }`}
            >
              <Hammer className="h-4 w-4 shrink-0 text-amber-400" />
              <span className="hidden sm:inline whitespace-nowrap">Construir</span>
            </button>
          )}

          <button
            type="button"
            onClick={onOpenGalaxy}
            aria-label="Abrir Mapa Estelar"
            title="Mapa Estelar Infinito (M)"
            className="flex min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 rounded-xl border border-slate-700/70 bg-[#0B0E17]/88 px-2.5 text-xs font-semibold text-slate-100 backdrop-blur-md transition-colors hover:border-sky-400/70 hover:text-sky-300 active:scale-95"
          >
            <Compass className="h-4 w-4 shrink-0 text-sky-400" />
            <span className="hidden sm:inline whitespace-nowrap">Galáxia</span>
          </button>

          <button
            type="button"
            onClick={onOpenShipHangar}
            aria-label="Abrir Hangar da Nave"
            title="Hangar e Especificações da Nave (H)"
            className="flex min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 rounded-xl border border-slate-700/70 bg-[#0B0E17]/88 px-2.5 text-xs font-semibold text-slate-100 backdrop-blur-md transition-colors hover:border-orange-400/70 hover:text-orange-300 active:scale-95"
          >
            <Rocket className="h-4 w-4 shrink-0 text-orange-400" />
            <span className="hidden sm:inline whitespace-nowrap">Nave</span>
          </button>

          <button
            type="button"
            onClick={onOpenCraft}
            aria-label="Abrir Oficina de Craft"
            title="Oficina de Craft, Bancadas, Roupas e Ferramentas (K)"
            className="flex min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 rounded-xl border border-amber-400/65 bg-amber-500/18 px-2.5 text-xs font-semibold text-amber-200 backdrop-blur-md transition-colors hover:bg-amber-500/30 active:scale-95"
          >
            <Wrench className="h-4 w-4 shrink-0 text-amber-300" />
            <span className="hidden sm:inline whitespace-nowrap">Craft</span>
          </button>

          <button
            type="button"
            onClick={onOpenInventory}
            aria-label="Abrir Inventário e Codex"
            title="Mochila, Porão da Nave e Codex (I)"
            className="flex min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 rounded-xl border border-slate-700/70 bg-[#0B0E17]/88 px-2.5 text-xs font-semibold text-slate-100 backdrop-blur-md transition-colors hover:border-sky-400/70 hover:text-sky-300 active:scale-95"
          >
            <Backpack className="h-4 w-4 shrink-0 text-sky-400" />
            <span className="hidden sm:inline whitespace-nowrap">Inventário</span>
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            aria-label="Abrir Opções do Jogo"
            title={`Opções: Zoom, Atalhos, Sons e Controles (${formatKeyCode(keyBindings.settings)})`}
            className="flex min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 rounded-xl border border-slate-700/70 bg-[#0B0E17]/88 px-2.5 text-xs font-semibold text-slate-200 backdrop-blur-md transition-colors hover:border-sky-400/70 hover:text-sky-300 active:scale-95"
          >
            <Settings className="h-4 w-4 shrink-0 text-slate-300" />
            <span className="hidden md:inline whitespace-nowrap">Opções</span>
          </button>
        </div>
      </div>

      {/* Ship Engine Ignition Sequence Bar */}
      {hud.mode === 'SURFACE_SHIP' && hud.shipIgnitionProgress > 0 && (
        <div className="mt-2.5 flex justify-center px-4">
          <div className="flex w-64 flex-col items-center gap-1.5 rounded-xl border border-amber-400/60 bg-[#0B0E17]/92 px-4 py-2 shadow-xl backdrop-blur-md">
            <div className="flex w-full items-center justify-between text-[11px] font-semibold text-amber-200">
              <span>AQUECENDO PROPULSORES...</span>
              <span className="font-mono-num">{Math.round(hud.shipIgnitionProgress * 100)}%</span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
              <div
                style={{ width: `${Math.round(hud.shipIgnitionProgress * 100)}%` }}
                className="h-full bg-gradient-to-r from-orange-500 to-amber-300 transition-all duration-75"
              />
            </div>
          </div>
        </div>
      )}

      {/* Euphoric Rare Cave / Ancient Dungeon Discovery Banner */}
      {hud.landmarkCelebration && (
        <div className="mt-3 flex justify-center px-4">
          <div
            className={`flex flex-col items-center gap-1 rounded-2xl border-2 px-6 py-3 text-center shadow-2xl backdrop-blur-md ${
              hud.landmarkCelebration.kind === 'dungeon'
                ? 'border-amber-400/85 bg-gradient-to-b from-[#1E1409]/95 to-[#0B0E17]/95 text-amber-100'
                : 'border-violet-400/85 bg-gradient-to-b from-[#140E26]/95 to-[#0B0E17]/95 text-violet-100'
            }`}
          >
            <div className="flex items-center gap-2">
              <Sparkles
                className={`h-4 w-4 shrink-0 ${
                  hud.landmarkCelebration.kind === 'dungeon' ? 'text-amber-300' : 'text-violet-300'
                }`}
              />
              <span
                className={`font-pixel text-xs font-bold tracking-wider sm:text-sm ${
                  hud.landmarkCelebration.kind === 'dungeon' ? 'text-amber-300' : 'text-violet-300'
                }`}
              >
                {hud.landmarkCelebration.title}
              </span>
              <Sparkles
                className={`h-4 w-4 shrink-0 ${
                  hud.landmarkCelebration.kind === 'dungeon' ? 'text-amber-300' : 'text-violet-300'
                }`}
              />
            </div>
            <span className="text-xs font-medium text-slate-200">
              {hud.landmarkCelebration.subtitle}
            </span>
            <span className="font-mono-num text-xs font-bold text-amber-300">
              +{hud.landmarkCelebration.reward} U · Localização Registrada
            </span>
          </div>
        </div>
      )}

      {/* Live Biome Weather Event Alert Strip (with real gameplay effects & Shelter indicator) */}
      {showWeatherBanner && !hud.landmarkCelebration && !surfaceBuildMode && (
        <div className="mt-2 flex justify-center px-4">
          <div
            className={`flex max-w-xl flex-col items-center gap-0.5 rounded-xl border px-3.5 py-1.5 text-[11px] font-semibold shadow-lg backdrop-blur-sm ${
              hud.isSheltered && hud.weatherIntensity > 0.32
                ? 'border-emerald-400/55 bg-[#0A1612]/90 text-emerald-200'
                : hud.weatherPhase === 'active'
                  ? 'border-amber-400/55 bg-[#160D09]/90 text-amber-200'
                  : 'border-sky-400/45 bg-[#0B0E17]/88 text-sky-200'
            }`}
          >
            <div className="flex flex-wrap items-center justify-center gap-2">
              {hud.isSheltered && hud.weatherIntensity > 0.32 ? (
                <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
              ) : (
                <CloudLightning
                  className={`h-3.5 w-3.5 shrink-0 ${
                    hud.weatherPhase === 'active' ? 'text-amber-400' : 'text-sky-400'
                  }`}
                />
              )}
              <span className="truncate">{hud.weatherAlert}</span>
              <span aria-hidden="true" className="text-slate-500">·</span>
              <span className="font-mono-num shrink-0 text-slate-200">{hud.currentTempC}°C</span>
              {hud.isSheltered && hud.weatherIntensity > 0.32 && (
                <>
                  <span aria-hidden="true" className="text-slate-500">·</span>
                  <span className="font-bold text-emerald-300">ABRIGADO</span>
                </>
              )}
            </div>
            {hud.activeWeatherEffects.length > 0 && (
              <div className="text-[10px] font-medium text-slate-300">
                {hud.activeWeatherEffects.join(' · ')}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Live Ship Landing Zone Validator Banner while Flying */}
      {hud.mode === 'SURFACE_SHIP' && hud.shipEngineRunning && hud.landingStatus && (
        <div className="mt-2 flex justify-center px-4">
          <div
            className={`flex items-center gap-2 rounded-lg border px-3 py-1 text-[11px] font-semibold shadow-md backdrop-blur-sm ${
              hud.landingStatus.canLand
                ? 'border-emerald-400/55 bg-[#081611]/88 text-emerald-300'
                : 'border-rose-400/55 bg-[#1A0B10]/88 text-rose-300'
            }`}
          >
            {hud.landingStatus.canLand ? (
              <>
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                <span>POUSO LIBERADO · Área plana e segura</span>
              </>
            ) : (
              <>
                <ShieldAlert className="h-3.5 w-3.5 shrink-0 text-rose-400" />
                <span>POUSO BLOQUEADO · {hud.landingStatus.reason}</span>
              </>
            )}
          </div>
        </div>
      )}

      {/* Active Pulse Drive navigation banner in Space */}
      {hud.mode === 'SPACE' && hud.pulseActive && hud.navTargetName && (
        <div className="mt-2 flex justify-center px-4">
          <div className="font-mono-num rounded-lg border border-pink-400/50 bg-[#0B0E17]/85 px-3 py-1 text-[11px] font-semibold text-pink-300 backdrop-blur-sm">
            MOTOR DE PULSO → {hud.navTargetName}{' '}
            {hud.navTargetDist !== null ? `(${(hud.navTargetDist / 1000).toFixed(1)}k u)` : ''}
          </div>
        </div>
      )}

      {/* Optional Toggleable Keyboard Shortcuts Overlay */}
      {showShortcutsHelp && (
        <aside
          aria-label="Guia de Atalhos do Teclado"
          className="pointer-events-auto fixed bottom-3.5 left-3.5 z-20 w-[274px] rounded-xl border border-slate-600/60 bg-[#070B16]/72 p-3 text-[11px] text-slate-200 shadow-2xl backdrop-blur-md"
        >
          <div className="mb-2 flex items-center justify-between gap-2 border-b border-slate-700/60 pb-1.5">
            <div className="flex items-center gap-1.5 font-semibold text-sky-200">
              <Keyboard className="h-3.5 w-3.5 text-sky-400" />
              <span>Atalhos do Teclado</span>
            </div>
            <button
              type="button"
              onClick={onToggleShortcutsHelp}
              aria-label="Fechar atalhos"
              title={`Ocultar atalhos (${formatKeyCode(keyBindings.shortcutsHelp)} ou ?)`}
              className="flex h-6 w-6 items-center justify-center rounded-md text-slate-400 transition-colors hover:bg-slate-800/80 hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-[10.5px]">
            <div><span className="font-mono-num font-bold text-sky-300">WASD</span> Mover</div>
            <div><span className="font-mono-num font-bold text-sky-300">Espaço</span> Atacar/Minerar</div>
            <div><span className="font-mono-num font-bold text-sky-300">Shift</span> Jato / Turbo</div>
            <div>
              <span className="font-mono-num font-bold text-sky-300">
                {formatKeyCode(keyBindings.interact)} / {formatKeyCode(keyBindings.secondary)}
              </span>{' '}
              Interagir
            </div>
            <div><span className="font-mono-num font-bold text-amber-300">1–9 / Scroll</span> Hotbar</div>
            <div><span className="font-mono-num font-bold text-emerald-300">Botão Dir.</span> Usar Slot</div>
            <div>
              <span className="font-mono-num font-bold text-sky-300">
                {formatKeyCode(keyBindings.directionalScan)} / {formatKeyCode(keyBindings.filterScan)}
              </span>{' '}
              Visor
            </div>
            <div>
              <span className="font-mono-num font-bold text-sky-300">
                {formatKeyCode(keyBindings.scan)}
              </span>{' '}
              Scan Pulso
            </div>
            <div>
              <span className="font-mono-num font-bold text-amber-300">
                {formatKeyCode(keyBindings.build)} / {formatKeyCode(keyBindings.decor)}
              </span>{' '}
              Construir
            </div>
            <div>
              <span className="font-mono-num font-bold text-amber-300">
                {formatKeyCode(keyBindings.craft)} / {formatKeyCode(keyBindings.inventory)}
              </span>{' '}
              Craft / Inv
            </div>
            <div>
              <span className="font-mono-num font-bold text-sky-300">
                {formatKeyCode(keyBindings.galaxy)} / {formatKeyCode(keyBindings.ship)}
              </span>{' '}
              Mapa / Nave
            </div>
            <div>
              <span className="font-mono-num font-bold text-sky-300">
                {formatKeyCode(keyBindings.settings)}
              </span>{' '}
              Opções
            </div>
          </div>
        </aside>
      )}
    </header>
  );
};

