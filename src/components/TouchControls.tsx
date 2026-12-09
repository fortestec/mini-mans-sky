import React, { useRef, useState } from 'react';
import {
  Crosshair,
  DoorOpen,
  Flame,
  Fuel,
  Hammer,
  Navigation,
  Orbit,
  Power,
  Radar,
  Rocket,
  ShieldAlert,
  Sparkles,
  Swords,
  Wrench,
} from 'lucide-react';
import { GameMode, HudActionButton } from '../game/types';

interface TouchControlsProps {
  visible: boolean;
  mode: Exclude<GameMode, 'TITLE'>;
  contextAction: HudActionButton | null;
  secondaryAction: HudActionButton | null;
  scanCooldown: number;
  directionalScanActive: boolean;
  hotbarVisible?: boolean;
  onMove: (x: number, y: number) => void;
  onMineChange: (active: boolean) => void;
  onJetpackChange: (active: boolean) => void;
  onScan: () => void;
  onToggleDirectionalScan: () => void;
  onContextAction: () => void;
  onSecondaryAction: () => void;
}

export const TouchControls: React.FC<TouchControlsProps> = ({
  visible,
  mode,
  contextAction,
  secondaryAction,
  scanCooldown,
  directionalScanActive,
  hotbarVisible = false,
  onMove,
  onMineChange,
  onJetpackChange,
  onScan,
  onToggleDirectionalScan,
  onContextAction,
  onSecondaryAction,
}) => {
  const padRef = useRef<HTMLDivElement | null>(null);
  const activePointerId = useRef<number | null>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0, active: false });
  const [minePressed, setMinePressed] = useState(false);
  const [jetPressed, setJetPressed] = useState(false);

  if (mode === 'ANIM_TAKEOFF' || mode === 'ANIM_LANDING' || mode === 'ANIM_WARP') {
    return null;
  }

  const maxRadius = 40;
  const isShip = mode === 'SURFACE_SHIP' || mode === 'SPACE';
  const isInterior = mode === 'SHIP_INTERIOR';
  const canScan = mode === 'SURFACE' || mode === 'SURFACE_SHIP' || mode === 'CAVE' || mode === 'DUNGEON';

  const updateStick = (clientX: number, clientY: number) => {
    const pad = padRef.current;
    if (!pad) return;
    const rect = pad.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxRadius) {
      dx = (dx / dist) * maxRadius;
      dy = (dy / dist) * maxRadius;
    }
    setKnob({ x: dx, y: dy, active: true });
    onMove(dx / maxRadius, dy / maxRadius);
  };

  const handleStickDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    activePointerId.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);
    updateStick(e.clientX, e.clientY);
  };

  const handleStickMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activePointerId.current !== e.pointerId) return;
    e.preventDefault();
    updateStick(e.clientX, e.clientY);
  };

  const handleStickUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activePointerId.current !== e.pointerId) return;
    e.preventDefault();
    activePointerId.current = null;
    setKnob({ x: 0, y: 0, active: false });
    onMove(0, 0);
  };

  const renderActionIcon = (type: HudActionButton['type']) => {
    switch (type) {
      case 'enter_cave':
      case 'enter_dungeon':
      case 'exit_underground':
      case 'enter_ship_interior':
      case 'exit_ship_interior':
        return <DoorOpen className="h-4 w-4 shrink-0" />;
      case 'start_engine':
        return <Power className="h-4 w-4 shrink-0" />;
      case 'refuel_ship':
        return <Fuel className="h-4 w-4 shrink-0" />;
      case 'open_ship_hangar':
        return <Wrench className="h-4 w-4 shrink-0" />;
      case 'use_surface_machine':
        return <Hammer className="h-4 w-4 shrink-0" />;
      case 'loot_anomaly':
      case 'use_decor_item':
      case 'open_chest':
        return <Sparkles className="h-4 w-4 shrink-0" />;
      case 'toggle_pulse':
        return <Navigation className="h-4 w-4 shrink-0" />;
      case 'launch_orbit':
        return <Orbit className="h-4 w-4 shrink-0" />;
      default:
        return <Rocket className="h-4 w-4 shrink-0" />;
    }
  };

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-20 flex flex-col justify-end safe-bottom safe-left safe-right">
      {/* Contextual primary + secondary buttons */}
      {(contextAction || secondaryAction) && (
        <div
          className={`flex flex-wrap items-center justify-center gap-2 px-4 ${
            !visible && hotbarVisible ? 'mb-[84px]' : 'mb-3'
          }`}
        >
          {contextAction && (
            <button
              type="button"
              onClick={onContextAction}
              className={`pointer-events-auto flex min-h-[46px] items-center gap-2 rounded-xl border bg-[#0B0E17]/92 px-4 py-2 text-xs font-semibold shadow-lg backdrop-blur-md transition-transform active:scale-95 sm:text-sm whitespace-nowrap ${
                contextAction.disabledReason
                  ? 'border-rose-500/75 text-rose-300'
                  : 'border-amber-400/75 text-amber-300'
              }`}
            >
              {contextAction.disabledReason ? (
                <ShieldAlert className="h-4 w-4 shrink-0 text-rose-400" />
              ) : (
                renderActionIcon(contextAction.type)
              )}
              <span>
                {contextAction.disabledReason
                  ? `${contextAction.label} (${contextAction.disabledReason})`
                  : contextAction.label}
              </span>
              {!visible && !contextAction.disabledReason && (
                <span className="font-mono-num text-xs text-slate-400">[F]</span>
              )}
            </button>
          )}

          {secondaryAction && (
            <button
              type="button"
              onClick={onSecondaryAction}
              className="pointer-events-auto flex min-h-[46px] items-center gap-2 rounded-xl border border-sky-400/70 bg-[#0B0E17]/92 px-4 py-2 text-xs font-semibold text-sky-300 shadow-lg backdrop-blur-md transition-transform active:scale-95 sm:text-sm whitespace-nowrap"
            >
              {renderActionIcon(secondaryAction.type)}
              <span>{secondaryAction.label}</span>
              {!visible && (
                <span className="font-mono-num text-xs text-slate-400">[R]</span>
              )}
            </button>
          )}
        </div>
      )}

      {/* Virtual Multi-Touch Gamepad (Android & Touch Devices) */}
      {visible && (
        <div className="flex items-end justify-between px-3 pb-2 sm:px-6 sm:pb-4">
          {/* Left Thumb: Virtual Analog Joystick */}
          <div
            ref={padRef}
            onPointerDown={handleStickDown}
            onPointerMove={handleStickMove}
            onPointerUp={handleStickUp}
            onPointerCancel={handleStickUp}
            aria-label="Joystick de movimento"
            className="pointer-events-auto relative flex h-[124px] w-[124px] touch-none items-center justify-center rounded-full border border-slate-500/45 bg-[#0B0E17]/65 backdrop-blur-sm"
          >
            <div className="pointer-events-none absolute top-2.5 h-2 w-0.5 bg-slate-500/50" />
            <div className="pointer-events-none absolute bottom-2.5 h-2 w-0.5 bg-slate-500/50" />
            <div className="pointer-events-none absolute left-2.5 h-0.5 w-2 bg-slate-500/50" />
            <div className="pointer-events-none absolute right-2.5 h-0.5 w-2 bg-slate-500/50" />

            <div
              style={{
                transform: `translate3d(${knob.x}px, ${knob.y}px, 0)`,
              }}
              className={`pointer-events-none flex h-12 w-12 items-center justify-center rounded-full border transition-colors ${
                knob.active
                  ? 'border-sky-300 bg-sky-500/50 shadow-md shadow-sky-500/25'
                  : 'border-slate-400/60 bg-slate-700/75'
              }`}
            >
              <div className="h-3 w-3 rounded-full bg-slate-200/80" />
            </div>
          </div>

          {/* Right Thumb: Action Cluster (hidden while peacefully walking inside cabin) */}
          {!isInterior && (
            <div className="pointer-events-auto flex items-end gap-3">
              <div className="flex flex-col items-center gap-2.5">
                {canScan && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onPointerDown={(e) => {
                        e.preventDefault();
                        onToggleDirectionalScan();
                      }}
                      aria-label="Alternar scanner direcional"
                      className={`flex h-13 w-13 flex-col items-center justify-center rounded-full border text-[10px] font-semibold backdrop-blur-sm transition-transform active:scale-90 ${
                        directionalScanActive
                          ? 'border-sky-300 bg-sky-500/35 text-white shadow-md shadow-sky-500/25'
                          : 'border-sky-400/60 bg-[#0B0E17]/80 text-sky-300'
                      }`}
                    >
                      <Crosshair className="h-5 w-5" />
                      <span className="mt-0.5 leading-none">Visor</span>
                    </button>

                    <button
                      type="button"
                      onPointerDown={(e) => {
                        e.preventDefault();
                        onScan();
                      }}
                      disabled={scanCooldown > 0}
                      aria-label="Escanear área"
                      className={`flex h-13 w-13 flex-col items-center justify-center rounded-full border text-[10px] font-semibold backdrop-blur-sm transition-transform active:scale-90 ${
                        scanCooldown > 0
                          ? 'border-slate-700 bg-[#0B0E17]/55 text-slate-500'
                          : 'border-emerald-400/60 bg-[#0B0E17]/80 text-emerald-300'
                      }`}
                    >
                      <Radar className="h-5 w-5" />
                      <span className="mt-0.5 leading-none">
                        {scanCooldown > 0 ? `${Math.ceil(scanCooldown)}s` : 'Scan'}
                      </span>
                    </button>
                  </div>
                )}

                <button
                  type="button"
                  onPointerDown={(e) => {
                    e.preventDefault();
                    e.currentTarget.setPointerCapture(e.pointerId);
                    setJetPressed(true);
                    onJetpackChange(true);
                  }}
                  onPointerUp={(e) => {
                    e.preventDefault();
                    setJetPressed(false);
                    onJetpackChange(false);
                  }}
                  onPointerCancel={() => {
                    setJetPressed(false);
                    onJetpackChange(false);
                  }}
                  aria-label="Impulso"
                  className={`flex h-14 w-14 flex-col items-center justify-center rounded-full border text-[10px] font-semibold backdrop-blur-sm transition-transform ${
                    jetPressed
                      ? 'scale-95 border-amber-300 bg-amber-500/45 text-amber-100'
                      : 'border-amber-400/60 bg-[#0B0E17]/80 text-amber-300'
                  }`}
                >
                  <Flame className="h-5 w-5" />
                  <span className="mt-0.5 leading-none">{isShip ? 'Turbo' : 'Jato'}</span>
                </button>
              </div>

              <button
                type="button"
                onPointerDown={(e) => {
                  e.preventDefault();
                  e.currentTarget.setPointerCapture(e.pointerId);
                  setMinePressed(true);
                  onMineChange(true);
                }}
                onPointerUp={(e) => {
                  e.preventDefault();
                  setMinePressed(false);
                  onMineChange(false);
                }}
                onPointerCancel={() => {
                  setMinePressed(false);
                  onMineChange(false);
                }}
                aria-label={isShip ? 'Laser da nave' : 'Atacar ou minerar'}
                className={`flex h-[70px] w-[70px] flex-col items-center justify-center rounded-full border-2 text-xs font-bold backdrop-blur-sm transition-transform ${
                  minePressed
                    ? 'scale-95 border-sky-200 bg-sky-500/55 text-white'
                    : 'border-sky-400/80 bg-[#0B0E17]/84 text-sky-300'
                }`}
              >
                {isShip ? (
                  <Crosshair className="h-6 w-6" />
                ) : (
                  <Swords className="h-6 w-6" />
                )}
                <span className="mt-1 text-[10px] leading-none">
                  {isShip ? 'Laser' : 'Ação'}
                </span>
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
