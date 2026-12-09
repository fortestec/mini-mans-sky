import React, { useEffect, useRef } from 'react';
import {
  CloudLightning,
  Compass,
  HelpCircle,
  Layers,
  Leaf,
  Lock,
  ShieldAlert,
  Sparkles,
  Thermometer,
  Wind,
  X,
} from 'lucide-react';
import { drawMobBlueprintPreview, getSpacePlanetSprite } from '../game/sprites';
import { MobBlueprint, PlanetData } from '../game/types';

interface PlanetBriefingModalProps {
  planet: PlanetData;
  discoveredIds: Set<string>;
  onClose: () => void;
}

const PlanetMiniatureCanvas: React.FC<{ planet: PlanetData }> = ({ planet }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const sprite = getSpacePlanetSprite(planet);
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Subtle deep space background stars
    ctx.fillStyle = '#070B16';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    for (let i = 0; i < 18; i++) {
      const sx = ((planet.seed + i * 37) % (canvas.width - 6)) + 3;
      const sy = ((planet.seed * 3 + i * 53) % (canvas.height - 6)) + 3;
      ctx.fillStyle = i % 3 === 0 ? 'rgba(224,242,254,0.65)' : 'rgba(148,163,184,0.4)';
      ctx.fillRect(sx, sy, 1, 1);
    }

    const pad = 6;
    const drawSize = Math.min(canvas.width, canvas.height) - pad * 2;
    const dx = Math.floor((canvas.width - drawSize) / 2);
    const dy = Math.floor((canvas.height - drawSize) / 2);
    ctx.drawImage(sprite, dx, dy, drawSize, drawSize);
  }, [planet]);

  return (
    <canvas
      ref={canvasRef}
      width={96}
      height={96}
      className="pixelated h-20 w-20 shrink-0 rounded-xl border border-slate-700/80 bg-[#070B16] sm:h-24 sm:w-24"
    />
  );
};

const MobPreviewCanvas: React.FC<{ blueprint: MobBlueprint; discovered: boolean }> = ({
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
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = discovered ? '#0A101E' : '#080C17';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      ctx.save();
      ctx.scale(1.6, 1.6);
      drawMobBlueprintPreview(
        ctx,
        blueprint,
        canvas.width / 3.2,
        canvas.height / 3.2 + 2,
        discovered ? t : t * 0.4,
        !discovered,
        blueprint.habitat === 'boss' ? 0.72 : 0.95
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
      width={56}
      height={56}
      className="pixelated h-12 w-12 shrink-0 rounded-lg border border-slate-800 bg-[#080C17]"
    />
  );
};

export const PlanetBriefingModal: React.FC<PlanetBriefingModalProps> = ({
  planet,
  discoveredIds,
  onClose,
}) => {
  const floraDiscovered = discoveredIds.has(`flora:${planet.id}`);
  const peacefulDiscovered = discoveredIds.has(`fauna:${planet.peacefulMob.id}`);
  const surfaceHostileDiscovered = discoveredIds.has(`hostile:${planet.hostileSurfaceMob.id}`);
  const caveMobDiscovered = discoveredIds.has(`hostile:${planet.hostileCaveMob.id}`);
  const bossDiscovered = discoveredIds.has(`hostile:${planet.dungeonBossMob.id}`);
  const weatherDiscovered = discoveredIds.has(`weather:${planet.id}`);

  const discoveredCount = [
    floraDiscovered,
    peacefulDiscovered,
    surfaceHostileDiscovered,
    caveMobDiscovered,
    bossDiscovered,
    weatherDiscovered,
  ].filter(Boolean).length;

  const progressPct = Math.round((discoveredCount / 6) * 100);
  const revealedSubBiomeCount =
    discoveredCount >= 5 ? planet.subBiomes.length : discoveredCount >= 2 ? 2 : 1;
  const hiddenSubBiomes = Math.max(0, planet.subBiomes.length - revealedSubBiomeCount);

  const hazardTone =
    planet.hazardLevel === 'Extremo'
      ? 'text-rose-400'
      : planet.hazardLevel === 'Moderado'
        ? 'text-amber-300'
        : 'text-emerald-400';

  const creatureSlots: {
    key: string;
    role: string;
    blueprint: MobBlueprint;
    discovered: boolean;
    hint: string;
  }[] = [
    {
      key: 'peaceful',
      role: 'Fauna Pacífica',
      blueprint: planet.peacefulMob,
      discovered: peacefulDiscovered,
      hint: 'Use o Scan perto de criaturas na superfície',
    },
    {
      key: 'surface_hostile',
      role: 'Predador de Superfície',
      blueprint: planet.hostileSurfaceMob,
      discovered: surfaceHostileDiscovered,
      hint: 'Escaneie ou enfrente predadores ao ar livre',
    },
    {
      key: 'cave_mob',
      role: 'Criatura Subterrânea',
      blueprint: planet.hostileCaveMob,
      discovered: caveMobDiscovered,
      hint: 'Explore entradas de cavernas no terreno',
    },
    {
      key: 'boss',
      role: 'Guardião Ancestral',
      blueprint: planet.dungeonBossMob,
      discovered: bossDiscovered,
      hint: 'Descubra e invada uma Dungeon Ancestral',
    },
  ];

  return (
    <div
      className="fixed inset-0 z-40 flex items-end justify-center bg-black/75 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[92dvh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl border border-slate-700/80 bg-[#0C111E] shadow-2xl sm:rounded-2xl"
      >
        {/* Header: Orbital Landing Telemetry */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-800 px-5 py-4">
          <div className="flex min-w-0 items-center gap-3.5">
            <PlanetMiniatureCanvas planet={planet} />
            <div className="min-w-0">
              <div className="text-[11px] font-semibold tracking-wider text-sky-400 uppercase">
                Relatório de Pouso · Varredura Orbital
              </div>
              <h2 className="font-pixel mt-1 truncate text-base font-bold text-slate-100 sm:text-lg">
                {planet.name}
              </h2>
              <p className="font-mono-num mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-300">
                <span>{planet.biomeLabel}</span>
                <span aria-hidden="true" className="text-slate-600">·</span>
                <span className={hazardTone}>{planet.hazardLevel}</span>
                <span aria-hidden="true" className="text-slate-600">·</span>
                <span>{planet.gravity}g</span>
                <span aria-hidden="true" className="text-slate-600">·</span>
                <span>{planet.temperatureC}°C</span>
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar relatório do planeta"
            className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl text-slate-400 transition-colors hover:bg-slate-800 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="custom-scroll flex-1 space-y-4 overflow-y-auto p-4 sm:p-5">
          {/* Brief Narrative Overview */}
          <p className="text-xs leading-relaxed text-slate-300 sm:text-sm">
            {planet.description}
          </p>

          {/* Part 1: Partial Orbital Readings (Available immediately on touchdown) */}
          <div>
            <h3 className="text-xs font-semibold text-slate-300">
              Leitura Orbital Inicial (Parcial)
            </h3>
            <div className="mt-2 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-3">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-sky-300">
                  <Wind className="h-3.5 w-3.5 shrink-0" />
                  <span>Atmosfera</span>
                </div>
                <div className="mt-1.5 text-xs font-medium text-slate-100">
                  {planet.atmosphere.composition}
                </div>
                <div className="mt-0.5 text-[11px] text-slate-400">
                  Densidade {planet.atmosphere.density} · Céu {planet.atmosphere.skyToneLabel} ·{' '}
                  <span
                    className={
                      planet.atmosphere.breathable ? 'text-emerald-400' : 'text-amber-300'
                    }
                  >
                    {planet.atmosphere.breathable ? 'Respirável' : 'Exotraje obrigatório'}
                  </span>
                </div>
              </div>

              <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-3">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-300">
                  <Thermometer className="h-3.5 w-3.5 shrink-0" />
                  <span>Clima e Fenômenos</span>
                </div>
                <div className="mt-1.5 text-xs font-medium text-slate-100">
                  {planet.climateLabel}
                </div>
                <div className="mt-0.5 text-[11px] text-slate-400">
                  {planet.weatherEvent.briefHint}
                </div>
              </div>

              <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-3">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-300">
                  <Layers className="h-3.5 w-3.5 shrink-0" />
                  <span>Biomas e Regiões</span>
                </div>
                <div className="mt-1.5 text-xs font-medium text-slate-100">
                  {planet.subBiomes.slice(0, revealedSubBiomeCount).join(' · ')}
                </div>
                <div className="mt-0.5 text-[11px] text-slate-400">
                  {hiddenSubBiomes > 0
                    ? `+${hiddenSubBiomes} região(ões) ainda não mapeadas — explore para revelar`
                    : 'Todas as regiões do planeta foram cartografadas'}
                </div>
              </div>

              <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-3">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-indigo-300">
                  <Sparkles className="h-3.5 w-3.5 shrink-0" />
                  <span>Sinais Biológicos</span>
                </div>
                <div className="mt-1.5 text-xs font-medium text-slate-100">
                  Flora: {planet.floraDensityLabel} · Fauna: {planet.faunaDensityLabel}
                </div>
                <div className="mt-0.5 text-[11px] text-slate-400">
                  Espécies exatas permanecem ocultas até varredura em solo.
                </div>
              </div>
            </div>
          </div>

          {/* Part 2: Field Survey Secrets (Revealed only by exploring!) */}
          <div>
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-semibold text-slate-300">
                Pesquisa de Campo · Descubra Explorando
              </h3>
              <span className="font-mono-num text-xs font-semibold text-sky-300">
                {discoveredCount}/6 ({progressPct}%)
              </span>
            </div>

            <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
              <div
                style={{ width: `${progressPct}%` }}
                className="h-full bg-sky-400 transition-all duration-300"
              />
            </div>

            {/* Flora & Signature Weather Event */}
            <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
              <div className="flex items-start gap-2.5 rounded-xl border border-slate-800 bg-slate-900/45 p-3">
                <div
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border ${
                    floraDiscovered
                      ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                      : 'border-slate-800 bg-slate-900 text-slate-500'
                  }`}
                >
                  {floraDiscovered ? <Leaf className="h-4 w-4" /> : <Lock className="h-4 w-4" />}
                </div>
                <div className="min-w-0">
                  <div className="text-[11px] text-slate-400">Flora Dominante</div>
                  <div className="truncate text-xs font-semibold text-slate-100">
                    {floraDiscovered ? planet.floraSpeciesName : '??? · Não catalogada'}
                  </div>
                  <div className="mt-0.5 text-[11px] text-slate-400">
                    {floraDiscovered
                      ? planet.floraTrait
                      : 'Use o botão Scan próximo à vegetação local.'}
                  </div>
                </div>
              </div>

              <div className="flex items-start gap-2.5 rounded-xl border border-slate-800 bg-slate-900/45 p-3">
                <div
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border ${
                    weatherDiscovered
                      ? 'border-amber-500/40 bg-amber-500/10 text-amber-300'
                      : 'border-slate-800 bg-slate-900 text-slate-500'
                  }`}
                >
                  {weatherDiscovered ? (
                    <CloudLightning className="h-4 w-4" />
                  ) : (
                    <HelpCircle className="h-4 w-4" />
                  )}
                </div>
                <div className="min-w-0">
                  <div className="text-[11px] text-slate-400">Evento Climático Local</div>
                  <div className="truncate text-xs font-semibold text-slate-100">
                    {weatherDiscovered ? planet.weatherEvent.name : '??? · Clima não registrado'}
                  </div>
                  <div className="mt-0.5 text-[11px] text-slate-400">
                    {weatherDiscovered
                      ? planet.weatherEvent.effectSummary
                      : 'Aguarde e sobreviva a um evento climático na superfície.'}
                  </div>
                </div>
              </div>
            </div>

            {/* 4 Procedural Fauna & Hostile Signatures (Silhouettes until discovered) */}
            <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
              {creatureSlots.map((slot) => (
                <div
                  key={slot.key}
                  className="flex items-center gap-3 rounded-xl border border-slate-800 bg-slate-900/45 p-2.5"
                >
                  <MobPreviewCanvas
                    blueprint={slot.blueprint}
                    discovered={slot.discovered}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                      {slot.blueprint.hostile && (
                        <ShieldAlert className="h-3 w-3 shrink-0 text-rose-400" />
                      )}
                      <span className="truncate">{slot.role}</span>
                    </div>
                    <div className="truncate text-xs font-semibold text-slate-100">
                      {slot.discovered ? slot.blueprint.speciesName : '??? · Sinal Desconhecido'}
                    </div>
                    <div className="mt-0.5 text-[11px] text-slate-400">
                      {slot.discovered ? (
                        <span className="font-mono-num">
                          HP {slot.blueprint.maxHp} ·{' '}
                          {slot.blueprint.hostile
                            ? slot.blueprint.attackStyle === 'ranged'
                              ? 'Ataque à distância'
                              : 'Corpo-a-corpo'
                            : 'Inofensiva'}
                        </span>
                      ) : (
                        slot.hint
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Footer CTA */}
        <div className="flex items-center justify-between gap-3 border-t border-slate-800 bg-[#090D18] px-5 py-3.5">
          <span className="hidden text-xs text-slate-400 sm:inline">
            Pressione <strong className="text-slate-200">E</strong> para escanear e{' '}
            <strong className="text-slate-200">B</strong> para reabrir este relatório.
          </span>
          <button
            type="button"
            onClick={onClose}
            className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-sky-500 px-5 text-xs font-bold text-slate-950 transition-colors hover:bg-sky-400 active:scale-95 sm:w-auto whitespace-nowrap"
          >
            <Compass className="h-4 w-4" />
            <span>Explorar Planeta</span>
          </button>
        </div>
      </div>
    </div>
  );
};
