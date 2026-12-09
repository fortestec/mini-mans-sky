import React, { useState } from 'react';
import { Dices, Play, RotateCcw } from 'lucide-react';

interface TitleScreenProps {
  hasSavedGame: boolean;
  savedSeed: string;
  onContinue: () => void;
  onStartNew: (seed: string) => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  hasSavedGame,
  savedSeed,
  onContinue,
  onStartNew,
}) => {
  const [seed, setSeed] = useState(savedSeed || 'ASTRO-2026');

  const randomize = () => {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let out = 'GAL-';
    for (let i = 0; i < 5; i++) {
      out += chars[Math.floor(Math.random() * chars.length)];
    }
    setSeed(out);
  };

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-gradient-to-t from-[#070A14]/90 via-[#0B0E17]/65 to-[#070A14]/75 p-5 backdrop-blur-[2px]">
      <div className="flex w-full max-w-md flex-col items-center rounded-2xl border border-slate-700/70 bg-[#0B0E17]/92 p-6 text-center shadow-2xl backdrop-blur-md sm:p-8">
        <p className="text-xs font-medium tracking-wide text-sky-400">
          Exploração Espacial Procedural · 2D Pixel Art
        </p>

        <h1 className="font-pixel mt-2 text-3xl font-bold tracking-wider text-slate-50 sm:text-4xl">
          ASTROPIXEL
        </h1>

        <p className="mt-3 text-sm leading-relaxed text-slate-300">
          Explore planetas com relevo, voe de nave sobre a superfície, desbrava cavernas e dungeons e enfrente monstros procedurais únicos em cada mundo.
        </p>

        <div className="mt-6 w-full text-left">
          <label htmlFor="galaxy-seed-input" className="block text-xs font-medium text-slate-400">
            Seed da Galáxia
          </label>
          <div className="mt-1.5 flex items-center gap-2">
            <input
              id="galaxy-seed-input"
              type="text"
              value={seed}
              onChange={(e) => setSeed(e.target.value)}
              maxLength={18}
              className="font-mono-num min-h-[44px] flex-1 rounded-xl border border-slate-700 bg-[#070A14] px-3.5 text-sm text-slate-100 focus:border-sky-400 focus:outline-none"
            />
            <button
              type="button"
              onClick={randomize}
              aria-label="Gerar seed aleatória"
              title="Gerar seed aleatória"
              className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-slate-700 bg-slate-900 text-sky-300 transition-colors hover:border-sky-400"
            >
              <Dices className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="mt-5 flex w-full flex-col gap-2.5">
          {hasSavedGame && (
            <button
              type="button"
              onClick={onContinue}
              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-sky-500 px-5 text-sm font-bold text-slate-950 transition-transform hover:bg-sky-400 active:scale-[0.98]"
            >
              <Play className="h-4 w-4 fill-current" />
              <span>Continuar Jornada</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => onStartNew(seed.trim().toUpperCase() || 'ASTRO-2026')}
            className={`flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl px-5 text-sm font-semibold transition-transform active:scale-[0.98] ${
              hasSavedGame
                ? 'border border-slate-700 bg-slate-900/80 text-slate-100 hover:border-slate-500'
                : 'bg-sky-500 font-bold text-slate-950 hover:bg-sky-400'
            }`}
          >
            {hasSavedGame ? <RotateCcw className="h-4 w-4" /> : <Play className="h-4 w-4 fill-current" />}
            <span>{hasSavedGame ? 'Iniciar Nova Galáxia' : 'Iniciar Exploração'}</span>
          </button>
        </div>

        <p className="mt-5 text-xs text-slate-400">
          Controles otimizados para Android (toque) e navegador (WASD · Espaço · Shift · E · F · R).
        </p>
      </div>
    </div>
  );
};
