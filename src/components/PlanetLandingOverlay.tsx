import React, { useEffect, useRef, useState } from 'react';
import { CloudLightning, Leaf, PawPrint, Wind } from 'lucide-react';
import { PlanetData } from '../game/types';

interface PlanetLandingOverlayProps {
  planet: PlanetData;
  visible: boolean;
  durationMs?: number;
}

const MiniPlanetSprite: React.FC<{ planet: PlanetData }> = ({ planet }) => {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, 36, 36);

    const cx = 18;
    const cy = 18;
    const r = 13;

    // Atmosphere halo
    ctx.fillStyle = planet.palette.atmosphereColor;
    for (let y = -r - 2; y <= r + 2; y++) {
      for (let x = -r - 2; x <= r + 2; x++) {
        const d = Math.hypot(x, y);
        if (d > r - 0.5 && d <= r + 2.2) {
          ctx.fillRect(cx + x, cy + y, 1, 1);
        }
      }
    }

    // Planet sphere
    for (let y = -r; y <= r; y++) {
      for (let x = -r; x <= r; x++) {
        const d = Math.hypot(x, y);
        if (d > r) continue;
        const n = Math.sin((x + planet.seed * 0.13) * 0.32) * Math.cos((y - planet.seed * 0.09) * 0.35);
        const shade = (x + y * 0.5) / r;
        let col = planet.palette.ground;
        if (n < -0.22) col = planet.palette.shallowWater;
        else if (n > 0.34) col = planet.palette.highland;
        else if (n > 0.12) col = planet.palette.floraPrimary;
        ctx.fillStyle = col;
        ctx.fillRect(cx + x, cy + y, 1, 1);
        if (shade > 0.32) {
          ctx.fillStyle = shade > 0.65 ? 'rgba(0,0,0,0.45)' : 'rgba(0,0,0,0.22)';
          ctx.fillRect(cx + x, cy + y, 1, 1);
        }
      }
    }

    if (planet.hasRing) {
      ctx.fillStyle = planet.ringColor;
      for (let x = -17; x <= 17; x++) {
        const y = Math.round(x * 0.24);
        if (Math.hypot(x, y * 2.1) > r - 1) {
          ctx.fillRect(cx + x, cy + y, 1, 2);
        }
      }
    }
  }, [planet]);

  return (
    <canvas
      ref={ref}
      width={36}
      height={36}
      className="h-11 w-11 shrink-0"
      style={{ imageRendering: 'pixelated' }}
    />
  );
};

export const PlanetLandingOverlay: React.FC<PlanetLandingOverlayProps> = ({
  planet,
  visible,
  durationMs = 7000,
}) => {
  const [entered, setEntered] = useState(false);

  useEffect(() => {
    if (!visible) {
      setEntered(false);
      return;
    }
    const raf = requestAnimationFrame(() => setEntered(true));
    return () => cancelAnimationFrame(raf);
  }, [visible, planet.id]);

  const hazardTone =
    planet.hazardLevel === 'Seguro'
      ? 'text-emerald-300'
      : planet.hazardLevel === 'Moderado'
      ? 'text-amber-300'
      : 'text-rose-300';

  return (
    <aside
      aria-live="polite"
      className={`pointer-events-none fixed top-24 right-3 z-25 w-[min(310px,calc(100vw-1.5rem))] transition-all duration-500 ease-out sm:top-20 sm:right-4 sm:w-[336px] ${
        visible && entered
          ? 'translate-x-0 opacity-100'
          : 'translate-x-5 opacity-0'
      }`}
    >
      <div
        className="overflow-hidden rounded-xl border bg-[#060A14]/45 shadow-lg backdrop-blur-sm"
        style={{
          borderColor: `${planet.palette.atmosphereColor}66`,
        }}
      >
        <div className="px-3.5 py-3 text-slate-100 [text-shadow:0_1px_3px_rgba(0,0,0,0.92)]">
          {/* Header: Mini planet + Readable Sans Title & Telemetry */}
          <div className="flex items-center gap-3">
            <MiniPlanetSprite planet={planet} />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-x-1.5 text-[11px] font-semibold tracking-wide">
                <span className="text-sky-300">Pouso Concluído</span>
                <span className="text-slate-400">·</span>
                <span className={hazardTone}>Risco {planet.hazardLevel}</span>
              </div>
              <h2 className="truncate font-sans text-base leading-tight font-bold tracking-tight text-white">
                {planet.name}
              </h2>
              <p className="font-mono-num mt-0.5 text-xs font-medium text-slate-200">
                {planet.biomeLabel} · {planet.temperatureC}°C · {planet.gravity.toFixed(2)}g
              </p>
            </div>
          </div>

          {/* Clean single-column vertical telemetry stack */}
          <div className="mt-2.5 space-y-2 border-t border-white/15 pt-2.5 font-sans text-xs leading-relaxed">
            <div className="flex items-start gap-2">
              <Wind className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sky-300" />
              <p className="text-slate-100">
                <strong className="font-semibold text-white">Atmosfera:</strong>{' '}
                {planet.atmosphere.breathable ? 'Respirável' : 'Filtro obrigatório'} ·{' '}
                <span className="text-slate-200">{planet.atmosphere.composition}</span>
              </p>
            </div>

            <div className="flex items-start gap-2">
              <CloudLightning className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-300" />
              <p className="text-slate-100">
                <strong className="font-semibold text-amber-200">Clima:</strong>{' '}
                {planet.climateLabel} —{' '}
                <span className="text-slate-200">{planet.weatherEvent.briefHint}</span>
              </p>
            </div>

            <div className="flex items-start gap-2">
              <Leaf className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-300" />
              <p className="text-slate-100">
                <strong className="font-semibold text-white">Flora & Biomas:</strong>{' '}
                {planet.floraDensityLabel} ·{' '}
                <span className="text-slate-200">{planet.subBiomes.slice(0, 2).join(', ')}</span>
              </p>
            </div>

            <div className="flex items-start gap-2">
              <PawPrint className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-300" />
              <p className="text-slate-100">
                <strong className="font-semibold text-white">Fauna:</strong>{' '}
                <span className="text-slate-200">{planet.faunaDensityLabel}</span> ·{' '}
                <span className="font-mono-num font-semibold text-emerald-300">1 pacífica</span>
                {' · '}
                <span className="font-mono-num font-semibold text-rose-300">3 hostis</span>
              </p>
            </div>
          </div>

          {/* Subtle footer hint */}
          <div className="mt-2.5 border-t border-white/10 pt-2 text-[11px] font-medium text-slate-300">
            Reabrir relatório completo: toque no nome do planeta ou{' '}
            <span className="font-semibold text-sky-300">[B]</span>
          </div>
        </div>

        {/* Auto-dismiss shrinking timeline bar */}
        <div className="h-0.5 w-full bg-white/10">
          <div
            key={`${planet.id}-${visible ? 'show' : 'hide'}`}
            className="h-full origin-left bg-sky-400/80"
            style={{
              transform: visible && entered ? 'scaleX(0)' : 'scaleX(1)',
              transitionProperty: 'transform',
              transitionTimingFunction: 'linear',
              transitionDuration: visible && entered ? `${durationMs}ms` : '0ms',
            }}
          />
        </div>
      </div>
    </aside>
  );
};
