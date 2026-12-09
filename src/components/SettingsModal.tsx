import React, { useEffect, useState } from 'react';
import {
  Eye,
  Gamepad2,
  Keyboard,
  MousePointerClick,
  RotateCcw,
  Settings,
  Sliders,
  Volume2,
  VolumeX,
  X,
  ZoomIn,
} from 'lucide-react';
import { audio } from '../game/audio';
import {
  DEFAULT_KEY_BINDINGS,
  formatKeyCode,
  GameSettings,
  HotbarScrollMode,
  KEY_ACTION_LABELS,
  KeyActionId,
} from '../game/settings';

type SettingsTab = 'general' | 'audio' | 'shortcuts';

interface SettingsModalProps {
  settings: GameSettings;
  onUpdateSettings: (patch: Partial<GameSettings>) => void;
  onRebindKey: (action: KeyActionId, code: string) => void;
  onResetKeyBindings: () => void;
  onResetAllSettings: () => void;
  onClose: () => void;
}

const ZOOM_PRESETS = [
  { label: '70%', value: 0.7 },
  { label: '85%', value: 0.85 },
  { label: '100%', value: 1.0 },
  { label: '125%', value: 1.25 },
  { label: '150%', value: 1.5 },
  { label: '175%', value: 1.75 },
];

const SCROLL_OPTIONS: Array<{ id: HotbarScrollMode; label: string; desc: string }> = [
  { id: 'all', label: 'Slots 1–9', desc: 'Alterna armas e atalhos utilitários' },
  { id: 'weapons', label: 'Armas 1–5', desc: 'Alterna somente entre armas' },
  { id: 'off', label: 'Desativado', desc: 'Ignora a roda do mouse no jogo' },
];

export const SettingsModal: React.FC<SettingsModalProps> = ({
  settings,
  onUpdateSettings,
  onRebindKey,
  onResetKeyBindings,
  onResetAllSettings,
  onClose,
}) => {
  const [tab, setTab] = useState<SettingsTab>('general');
  const [listeningAction, setListeningAction] = useState<KeyActionId | null>(null);

  useEffect(() => {
    if (!listeningAction) return;
    const handleKeyCapture = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.code === 'Escape') {
        setListeningAction(null);
        return;
      }
      // Prevent overwriting core movement / 1-9 hotbar keys accidentally
      if (
        e.code === 'KeyW' ||
        e.code === 'KeyA' ||
        e.code === 'KeyS' ||
        e.code === 'KeyD' ||
        e.code === 'Space' ||
        /^Digit[1-9]$/.test(e.code)
      ) {
        audio.playEngineFail();
        return;
      }
      onRebindKey(listeningAction, e.code);
      audio.playPickup();
      setListeningAction(null);
    };
    window.addEventListener('keydown', handleKeyCapture, true);
    return () => window.removeEventListener('keydown', handleKeyCapture, true);
  }, [listeningAction, onRebindKey]);

  const zoomPct = Math.round(settings.cameraZoom * 100);
  const volumePct = Math.round(settings.sfxVolume * 100);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Opções do AstroPixel"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#04070F]/72 p-3 backdrop-blur-sm sm:p-5"
      onClick={(e) => {
        if (e.target === e.currentTarget && !listeningAction) onClose();
      }}
    >
      <div className="flex max-h-[90dvh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-700/80 bg-[#0A0F1D]/96 text-slate-100 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-slate-800 px-4 py-3.5 sm:px-5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-sky-400/40 bg-sky-500/15 text-sky-300">
              <Settings className="h-4.5 w-4.5" />
            </div>
            <div>
              <h2 className="font-pixel text-sm font-bold tracking-wider text-slate-100">
                OPÇÕES DO JOGO
              </h2>
              <p className="text-[11px] text-slate-400">
                Câmera, áudio, atalhos do teclado e controles da hotbar
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar opções"
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-700/70 bg-slate-900/80 text-slate-300 transition-colors hover:border-slate-500 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="flex gap-1.5 border-b border-slate-800/90 bg-[#070B16]/75 px-4 py-2 sm:px-5">
          <button
            type="button"
            onClick={() => {
              setListeningAction(null);
              setTab('general');
            }}
            className={`flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
              tab === 'general'
                ? 'border-sky-400/70 bg-sky-500/20 text-sky-200'
                : 'border-transparent text-slate-400 hover:bg-slate-800/70 hover:text-slate-200'
            }`}
          >
            <Sliders className="h-3.5 w-3.5" />
            <span>Câmera & Geral</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setListeningAction(null);
              setTab('audio');
            }}
            className={`flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
              tab === 'audio'
                ? 'border-sky-400/70 bg-sky-500/20 text-sky-200'
                : 'border-transparent text-slate-400 hover:bg-slate-800/70 hover:text-slate-200'
            }`}
          >
            {settings.muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
            <span>Sons</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('shortcuts')}
            className={`flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
              tab === 'shortcuts'
                ? 'border-sky-400/70 bg-sky-500/20 text-sky-200'
                : 'border-transparent text-slate-400 hover:bg-slate-800/70 hover:text-slate-200'
            }`}
          >
            <Keyboard className="h-3.5 w-3.5" />
            <span>Atalhos</span>
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-5">
          {tab === 'general' && (
            <>
              {/* Camera Zoom Slider */}
              <section className="rounded-xl border border-slate-800 bg-[#0D1426]/85 p-3.5">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <ZoomIn className="h-4 w-4 text-sky-400" />
                    <div>
                      <h3 className="text-xs font-bold text-slate-100">
                        Zoom da Câmera (Mundo, Cabine e Nave)
                      </h3>
                      <p className="text-[11px] text-slate-400">
                        Ajuste o afastamento da câmera sem interferir no scroll da hotbar.
                      </p>
                    </div>
                  </div>
                  <span className="font-mono-num rounded-md border border-sky-400/40 bg-sky-500/15 px-2 py-0.5 text-xs font-bold text-sky-200">
                    {zoomPct}%
                  </span>
                </div>

                <input
                  type="range"
                  min={55}
                  max={185}
                  step={5}
                  value={zoomPct}
                  onChange={(e) =>
                    onUpdateSettings({ cameraZoom: Number(e.target.value) / 100 })
                  }
                  className="h-2 w-full cursor-pointer accent-sky-400"
                />

                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {ZOOM_PRESETS.map((preset) => {
                    const active = Math.abs(settings.cameraZoom - preset.value) < 0.03;
                    return (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() => onUpdateSettings({ cameraZoom: preset.value })}
                        className={`font-mono-num rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                          active
                            ? 'border-sky-400 bg-sky-500/25 text-sky-100'
                            : 'border-slate-700/80 bg-slate-900/75 text-slate-300 hover:border-slate-500'
                        }`}
                      >
                        {preset.label}
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* Mouse Wheel Hotbar Scroll Behavior */}
              <section className="rounded-xl border border-slate-800 bg-[#0D1426]/85 p-3.5">
                <div className="mb-2.5 flex items-center gap-2">
                  <MousePointerClick className="h-4 w-4 text-amber-400" />
                  <div>
                    <h3 className="text-xs font-bold text-slate-100">
                      Scroll do Mouse na Hotbar
                    </h3>
                    <p className="text-[11px] text-slate-400">
                      Gire o scroll para navegar pelos slots; clique direito ou Enter usa os utilitários (6–9).
                    </p>
                  </div>
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  {SCROLL_OPTIONS.map((opt) => {
                    const active = settings.hotbarScrollMode === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => onUpdateSettings({ hotbarScrollMode: opt.id })}
                        className={`flex flex-col items-start rounded-lg border p-2.5 text-left transition-colors ${
                          active
                            ? 'border-amber-400/80 bg-amber-500/18 text-amber-100'
                            : 'border-slate-700/75 bg-slate-900/70 text-slate-300 hover:border-slate-500'
                        }`}
                      >
                        <span className="text-xs font-bold">{opt.label}</span>
                        <span className="mt-0.5 text-[10px] leading-snug text-slate-400">
                          {opt.desc}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* Display & Interface Toggles */}
              <section className="space-y-2 rounded-xl border border-slate-800 bg-[#0D1426]/85 p-3.5">
                <div className="mb-1 flex items-center gap-2">
                  <Eye className="h-4 w-4 text-emerald-400" />
                  <h3 className="text-xs font-bold text-slate-100">Interface & Controles</h3>
                </div>

                <label className="flex cursor-pointer items-center justify-between gap-3 rounded-lg border border-slate-800/90 bg-slate-950/55 px-3 py-2.5">
                  <div>
                    <div className="text-xs font-semibold text-slate-200">
                      Exibir Guia de Atalhos na Tela
                    </div>
                    <div className="text-[10.5px] text-slate-400">
                      Cartão translúcido no canto inferior esquerdo (atalho:{' '}
                      {formatKeyCode(settings.keyBindings.shortcutsHelp)} ou ?).
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={settings.showShortcutsHelp}
                    onChange={(e) => onUpdateSettings({ showShortcutsHelp: e.target.checked })}
                    className="h-4 w-4 accent-sky-400"
                  />
                </label>

                <label className="flex cursor-pointer items-center justify-between gap-3 rounded-lg border border-slate-800/90 bg-slate-950/55 px-3 py-2.5">
                  <div>
                    <div className="text-xs font-semibold text-slate-200">
                      Resumo Automático ao Pousar em Planeta
                    </div>
                    <div className="text-[10.5px] text-slate-400">
                      Mostra o cartão lateral com atmosfera, clima e fauna por alguns segundos.
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={settings.showLandingOverlay}
                    onChange={(e) => onUpdateSettings({ showLandingOverlay: e.target.checked })}
                    className="h-4 w-4 accent-sky-400"
                  />
                </label>

                <label className="flex cursor-pointer items-center justify-between gap-3 rounded-lg border border-slate-800/90 bg-slate-950/55 px-3 py-2.5">
                  <div className="flex items-center gap-2">
                    <Gamepad2 className="h-4 w-4 shrink-0 text-sky-400" />
                    <div>
                      <div className="text-xs font-semibold text-slate-200">
                        Controles Touch na Tela
                      </div>
                      <div className="text-[10.5px] text-slate-400">
                        Exibe joystick virtual e botões de ação para telas sensíveis ao toque.
                      </div>
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={settings.showTouchControls}
                    onChange={(e) => onUpdateSettings({ showTouchControls: e.target.checked })}
                    className="h-4 w-4 accent-sky-400"
                  />
                </label>
              </section>
            </>
          )}

          {tab === 'audio' && (
            <section className="space-y-4 rounded-xl border border-slate-800 bg-[#0D1426]/85 p-4">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  {settings.muted ? (
                    <VolumeX className="h-5 w-5 text-rose-400" />
                  ) : (
                    <Volume2 className="h-5 w-5 text-sky-400" />
                  )}
                  <div>
                    <h3 className="text-xs font-bold text-slate-100">Efeitos Sonoros (SFX)</h3>
                    <p className="text-[11px] text-slate-400">
                      Ative ou silencie os sons retrô de combate, mineração, scanner e conquistas.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onUpdateSettings({ muted: !settings.muted })}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-bold transition-colors ${
                    settings.muted
                      ? 'border-rose-500/60 bg-rose-500/18 text-rose-200'
                      : 'border-emerald-400/60 bg-emerald-500/20 text-emerald-200'
                  }`}
                >
                  {settings.muted ? 'Silenciado' : 'Ativado'}
                </button>
              </div>

              <div className="border-t border-slate-800 pt-3.5">
                <div className="mb-2 flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-200">Volume Geral</span>
                  <span className="font-mono-num font-bold text-sky-300">{volumePct}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  disabled={settings.muted}
                  value={volumePct}
                  onChange={(e) =>
                    onUpdateSettings({ sfxVolume: Number(e.target.value) / 100 })
                  }
                  className="h-2 w-full cursor-pointer accent-sky-400 disabled:opacity-40"
                />
                <div className="mt-3 flex items-center justify-between gap-2">
                  <span className="text-[11px] text-slate-400">
                    Ajuste em tempo real e clique ao lado para ouvir o nível atual.
                  </span>
                  <button
                    type="button"
                    disabled={settings.muted || settings.sfxVolume <= 0}
                    onClick={() => audio.playDiscovery()}
                    className="rounded-lg border border-sky-400/55 bg-sky-500/18 px-3 py-1.5 text-xs font-semibold text-sky-200 transition-colors hover:bg-sky-500/30 disabled:opacity-40"
                  >
                    Testar Som
                  </button>
                </div>
              </div>
            </section>
          )}

          {tab === 'shortcuts' && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-[#0D1426]/85 px-3.5 py-2.5 text-[11px] text-slate-300">
                <span>
                  Clique em qualquer tecla abaixo para personalizar.{' '}
                  <strong className="text-sky-300">WASD</strong>,{' '}
                  <strong className="text-sky-300">Espaço</strong>,{' '}
                  <strong className="text-sky-300">Shift</strong> e{' '}
                  <strong className="text-amber-300">1–9 / Scroll</strong> são fixos.
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setListeningAction(null);
                    onResetKeyBindings();
                  }}
                  className="flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900/90 px-2.5 py-1 text-[11px] font-semibold text-slate-200 hover:border-amber-400/60 hover:text-amber-200"
                >
                  <RotateCcw className="h-3 w-3" />
                  <span>Padrão</span>
                </button>
              </div>

              <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                {KEY_ACTION_LABELS.map((item) => {
                  const isListening = listeningAction === item.id;
                  const currentCode =
                    settings.keyBindings[item.id] || DEFAULT_KEY_BINDINGS[item.id];
                  return (
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-2 rounded-lg border border-slate-800/90 bg-[#0D1426]/85 px-3 py-2"
                    >
                      <div className="min-w-0">
                        <div className="truncate text-xs font-semibold text-slate-200">
                          {item.label}
                        </div>
                        <div className="text-[10px] text-slate-500">{item.group}</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setListeningAction(isListening ? null : item.id)}
                        className={`font-mono-num shrink-0 rounded-md border px-2.5 py-1 text-[11px] font-bold transition-colors ${
                          isListening
                            ? 'animate-pulse border-amber-400 bg-amber-500/25 text-amber-200'
                            : 'border-slate-700 bg-slate-900/90 text-sky-300 hover:border-sky-400/70'
                        }`}
                      >
                        {isListening ? 'Tecle...' : formatKeyCode(currentCode)}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-2 border-t border-slate-800 bg-[#070B16]/85 px-4 py-3 sm:px-5">
          <button
            type="button"
            onClick={() => {
              setListeningAction(null);
              onResetAllSettings();
            }}
            className="flex items-center gap-1.5 rounded-xl border border-slate-700/80 bg-slate-900/80 px-3 py-2 text-xs font-semibold text-slate-300 transition-colors hover:border-rose-400/60 hover:text-rose-200"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Restaurar Padrões</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-sky-400/70 bg-sky-500/22 px-4 py-2 text-xs font-bold text-sky-100 transition-colors hover:bg-sky-500/32"
          >
            Concluir
          </button>
        </div>
      </div>
    </div>
  );
};
