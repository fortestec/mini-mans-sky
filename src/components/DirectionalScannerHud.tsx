import React from 'react';
import { Compass, Crosshair, Gem, Leaf, Mountain, Radar, X } from 'lucide-react';
import { DirectionalScanFilter, DirectionalScanSnapshot } from '../game/types';

interface DirectionalScannerHudProps {
  scan: DirectionalScanSnapshot;
  onSelectFilter: (filter: DirectionalScanFilter) => void;
  onClose: () => void;
}

const FILTER_OPTIONS: {
  id: DirectionalScanFilter;
  label: string;
  icon: React.ReactNode;
}[] = [
  { id: 'all', label: 'Todos', icon: <Radar className="h-3 w-3 shrink-0" /> },
  { id: 'landmarks', label: 'Cavernas', icon: <Mountain className="h-3 w-3 shrink-0" /> },
  { id: 'minerals', label: 'Minérios', icon: <Gem className="h-3 w-3 shrink-0" /> },
  { id: 'life', label: 'Vida', icon: <Leaf className="h-3 w-3 shrink-0" /> },
];

export const DirectionalScannerHud: React.FC<DirectionalScannerHudProps> = ({
  scan,
  onSelectFilter,
  onClose,
}) => {
  if (!scan.active) return null;

  const target = scan.lockedTarget;
  const activeBars = target ? Math.max(1, Math.min(5, Math.ceil(target.signalStrength * 5))) : 0;

  return (
    <aside
      aria-label="Scanner Direcional"
      className="pointer-events-none fixed top-[68px] right-2.5 z-20 w-[212px] safe-right sm:top-[64px] sm:right-4 sm:w-[238px]"
    >
      <div className="pointer-events-auto overflow-hidden rounded-xl border border-sky-400/35 bg-[#060B16]/44 shadow-lg backdrop-blur-md">
        {/* Compact Side Header: Title, Bearing & Close */}
        <div className="flex items-center justify-between gap-1.5 border-b border-white/10 px-2.5 py-1.5">
          <div className="flex min-w-0 items-center gap-1.5 text-[11px] font-semibold text-sky-200 [text-shadow:0_1px_2px_rgba(0,0,0,0.95)]">
            <Crosshair className="h-3.5 w-3.5 shrink-0 text-sky-400" />
            <span className="truncate">Visor</span>
            <span className="text-slate-400">·</span>
            <span className="font-mono-num flex shrink-0 items-center gap-0.5 text-slate-100">
              <Compass className="h-3 w-3 text-sky-300" />
              {String(scan.aimDeg).padStart(3, '0')}°
            </span>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Desligar scanner direcional"
            title="Fechar Scanner Direcional [Q]"
            className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-white/12 bg-black/25 text-slate-300 transition hover:border-rose-400/60 hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Compact 2x2 Translucent Filter Grid */}
        <div className="grid grid-cols-2 gap-1 border-b border-white/10 p-1.5">
          {FILTER_OPTIONS.map((opt) => {
            const selected = scan.filter === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => onSelectFilter(opt.id)}
                title={`Filtrar: ${opt.label} [X]`}
                className={`flex min-h-[28px] items-center justify-center gap-1 whitespace-nowrap rounded-md border px-1.5 text-[10px] font-semibold transition ${
                  selected
                    ? 'border-sky-400/75 bg-sky-500/28 text-white'
                    : 'border-white/10 bg-black/20 text-slate-200/85 hover:border-sky-400/45 hover:text-white'
                }`}
              >
                {opt.icon}
                <span>{opt.label}</span>
              </button>
            );
          })}
        </div>

        {/* Translucent Signal Telemetry Body */}
        <div className="px-2.5 py-2 text-[11px] text-slate-100 [text-shadow:0_1px_2px_rgba(0,0,0,0.95)]">
          {target ? (
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center gap-1.5">
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: target.color }}
                />
                <span className="truncate font-semibold text-white">{target.label}</span>
                {!target.discovered && (
                  <span className="shrink-0 text-[9px] font-bold uppercase tracking-wider text-amber-300">
                    Novo
                  </span>
                )}
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="font-mono-num text-[11px] font-bold text-sky-200">
                  {target.distanceTiles}m · {target.bearingLabel}
                </span>
                <div
                  className="flex items-end gap-0.5"
                  aria-label={`Intensidade do sinal: ${activeBars} de 5`}
                >
                  {[1, 2, 3, 4, 5].map((bar) => (
                    <span
                      key={bar}
                      className={`w-1 rounded-xs transition-colors ${
                        bar <= activeBars ? 'bg-emerald-400' : 'bg-white/20'
                      }`}
                      style={{ height: `${4 + bar * 2}px` }}
                    />
                  ))}
                </div>
              </div>

              {target.analyzeProgress > 0 && (
                <div className="flex flex-col gap-1 pt-0.5">
                  <span className="text-[10px] font-semibold text-sky-200">
                    Analisando sinal... {Math.round(target.analyzeProgress * 100)}%
                  </span>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/15">
                    <div
                      className="h-full bg-sky-400 transition-all duration-75"
                      style={{ width: `${Math.round(target.analyzeProgress * 100)}%` }}
                    />
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="flex flex-col gap-1 text-[11px] leading-snug text-slate-200/90">
              <span>
                {scan.offAxisHint
                  ? `${scan.offAxisHint} — gire a mira`
                  : 'Varrendo setor... aponte a mira'}
              </span>
              <span className="font-mono-num text-[10px] text-slate-300/75">
                {scan.aimBearingLabel} · [X] Filtro · [Q] Sair
              </span>
            </div>
          )}
        </div>
      </div>
    </aside>
  );
};
