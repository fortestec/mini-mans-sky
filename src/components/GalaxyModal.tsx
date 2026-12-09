import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Compass,
  Lock,
  Navigation,
  Orbit,
  RotateCcw,
  Sparkles,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { Inventory, StarSystem, Upgrades } from '../game/types';
import {
  ECONOMY_META,
  generateSectorSystems,
  getGalaxyInfo,
  getRequiredHyperdriveForStar,
  getShipHyperdriveRange,
  RESOURCE_META,
  STAR_COLOR_META,
} from '../game/worldGen';

interface GalaxyModalProps {
  galaxySeed: string;
  currentGalaxyIndex: number;
  currentSectorX: number;
  currentSectorY: number;
  currentSystemIndex: number;
  currentPlanetIndex: number;
  discoveredPlanetIds: Set<string>;
  inventory: Inventory;
  upgrades: Upgrades;
  onClose: () => void;
  onPulseToPlanet: (planetIndex: number) => void;
  onWarpToSystem: (
    targetGalaxyIndex: number,
    targetSectorX: number,
    targetSectorY: number,
    targetSystemIndex: number,
    targetPlanetIndex: number,
    fuelCost: number
  ) => void;
}

const SECTOR_SPAN = 190;
const BASE_VIEW_W = 240;
const BASE_VIEW_H = 180;
const MIN_ZOOM = 0.34;
const MAX_ZOOM = 2.8;

function clampZoom(z: number): number {
  return Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, z));
}

export const GalaxyModal: React.FC<GalaxyModalProps> = ({
  galaxySeed,
  currentGalaxyIndex,
  currentSectorX,
  currentSectorY,
  currentSystemIndex,
  currentPlanetIndex,
  discoveredPlanetIds,
  inventory,
  upgrades,
  onClose,
  onPulseToPlanet,
  onWarpToSystem,
}) => {
  const [viewGalaxyIdx, setViewGalaxyIdx] = useState(currentGalaxyIndex);
  const [viewSectorX, setViewSectorX] = useState(currentSectorX);
  const [viewSectorY, setViewSectorY] = useState(currentSectorY);
  const [selectedSystemIdx, setSelectedSystemIdx] = useState(currentSystemIndex);

  const viewGalaxy = useMemo(
    () => getGalaxyInfo(galaxySeed, viewGalaxyIdx),
    [galaxySeed, viewGalaxyIdx]
  );

  const currentSystems = useMemo(
    () => generateSectorSystems(galaxySeed, currentGalaxyIndex, currentSectorX, currentSectorY),
    [galaxySeed, currentGalaxyIndex, currentSectorX, currentSectorY]
  );
  const viewSystems = useMemo(
    () => generateSectorSystems(galaxySeed, viewGalaxyIdx, viewSectorX, viewSectorY),
    [galaxySeed, viewGalaxyIdx, viewSectorX, viewSectorY]
  );

  const originSystem = currentSystems[currentSystemIndex] || currentSystems[0];
  const selectedSystem: StarSystem = viewSystems[selectedSystemIdx] || viewSystems[0];

  const originWorldX = currentSectorX * SECTOR_SPAN + originSystem.gx;
  const originWorldY = currentSectorY * SECTOR_SPAN + originSystem.gy;

  // Continuous camera pan & zoom over the infinite galaxy grid
  const [camX, setCamX] = useState<number>(originWorldX);
  const [camY, setCamY] = useState<number>(originWorldY);
  const [zoom, setZoom] = useState<number>(1);
  const [isDragging, setIsDragging] = useState<boolean>(false);

  const mapBoxRef = useRef<HTMLDivElement | null>(null);
  const camRef = useRef({ x: camX, y: camY, zoom });
  camRef.current = { x: camX, y: camY, zoom };

  const pointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const dragStartRef = useRef<{ x: number; y: number; camX: number; camY: number } | null>(null);
  const pinchStartRef = useRef<{ dist: number; zoom: number; midWorldX: number; midWorldY: number } | null>(null);
  const didDragRef = useRef<boolean>(false);

  const isSameGalaxy = viewGalaxyIdx === currentGalaxyIndex;
  const isSameSector = isSameGalaxy && viewSectorX === currentSectorX && viewSectorY === currentSectorY;
  const isCurrentSystem = isSameSector && selectedSystemIdx === currentSystemIndex;

  // Real astronomical distance across sectors (1 sector = 190 AL)
  const hyperRange = getShipHyperdriveRange(upgrades.shipHyperdriveLevel);
  const jumpDistAL = useMemo(() => {
    if (!isSameGalaxy) return 9999;
    const dx = (viewSectorX - currentSectorX) * SECTOR_SPAN + (selectedSystem.gx - originSystem.gx);
    const dy = (viewSectorY - currentSectorY) * SECTOR_SPAN + (selectedSystem.gy - originSystem.gy);
    return Math.round(Math.hypot(dx, dy));
  }, [isSameGalaxy, viewSectorX, currentSectorX, viewSectorY, currentSectorY, selectedSystem, originSystem]);

  // Star Color Tier & Intergalactic Hyperdrive rules
  const selectedStarMeta = STAR_COLOR_META[selectedSystem.starColor];
  const selectedEconomyMeta = ECONOMY_META[selectedSystem.economyType];
  const requiredStarHyper = getRequiredHyperdriveForStar(selectedSystem.starColor);
  const starHyperUnlocked = upgrades.shipHyperdriveLevel >= requiredStarHyper;
  const intergalacticUnlocked = upgrades.shipHyperdriveLevel >= 3;
  const fuelCost = !isSameGalaxy
    ? upgrades.shipHyperdriveLevel >= 5
      ? 1
      : 2
    : jumpDistAL > 140
      ? 2
      : 1;

  const inRange = isCurrentSystem
    ? true
    : !isSameGalaxy
      ? intergalacticUnlocked
      : jumpDistAL <= hyperRange;

  const canAffordFuel = isCurrentSystem || inventory.warpFuel >= fuelCost;
  const canJump = !isCurrentSystem && starHyperUnlocked && inRange && canAffordFuel;

  // Compute SVG viewBox & visible sectors dynamically from camera + zoom
  const viewW = BASE_VIEW_W / zoom;
  const viewH = BASE_VIEW_H / zoom;
  const viewMinX = camX - viewW / 2;
  const viewMinY = camY - viewH / 2;

  const centerSectorX = Math.round(camX / SECTOR_SPAN);
  const centerSectorY = Math.round(camY / SECTOR_SPAN);
  const minSx = Math.max(centerSectorX - 2, Math.floor((viewMinX - 95) / SECTOR_SPAN));
  const maxSx = Math.min(centerSectorX + 2, Math.ceil((viewMinX + viewW + 95) / SECTOR_SPAN));
  const minSy = Math.max(centerSectorY - 2, Math.floor((viewMinY - 95) / SECTOR_SPAN));
  const maxSy = Math.min(centerSectorY + 2, Math.ceil((viewMinY + viewH + 95) / SECTOR_SPAN));

  const visibleSectors = useMemo(() => {
    const list: { sx: number; sy: number; systems: StarSystem[] }[] = [];
    for (let sy = minSy; sy <= maxSy; sy++) {
      for (let sx = minSx; sx <= maxSx; sx++) {
        list.push({
          sx,
          sy,
          systems: generateSectorSystems(galaxySeed, viewGalaxyIdx, sx, sy),
        });
      }
    }
    return list;
  }, [galaxySeed, viewGalaxyIdx, minSx, maxSx, minSy, maxSy]);

  const zoomAtClientPoint = useCallback((factor: number, clientX?: number, clientY?: number) => {
    const el = mapBoxRef.current;
    const { x: curX, y: curY, zoom: curZoom } = camRef.current;
    const nextZoom = clampZoom(curZoom * factor);
    if (Math.abs(nextZoom - curZoom) < 0.0005) return;

    if (el && clientX !== undefined && clientY !== undefined) {
      const rect = el.getBoundingClientRect();
      const nx = (clientX - rect.left) / Math.max(1, rect.width) - 0.5;
      const ny = (clientY - rect.top) / Math.max(1, rect.height) - 0.5;
      const curW = BASE_VIEW_W / curZoom;
      const curH = BASE_VIEW_H / curZoom;
      const nextW = BASE_VIEW_W / nextZoom;
      const nextH = BASE_VIEW_H / nextZoom;
      const worldUnderMouseX = curX + nx * curW;
      const worldUnderMouseY = curY + ny * curH;
      setCamX(worldUnderMouseX - nx * nextW);
      setCamY(worldUnderMouseY - ny * nextH);
    }
    setZoom(nextZoom);
  }, []);

  // Non-passive wheel listener so scrolling over the map zooms cleanly without scrolling the modal
  useEffect(() => {
    const el = mapBoxRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const factor = e.deltaY < 0 ? 1.18 : 1 / 1.18;
      zoomAtClientPoint(factor, e.clientX, e.clientY);
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [zoomAtClientPoint]);

  const handleMapPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button')) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pointersRef.current.size === 1) {
      didDragRef.current = false;
      setIsDragging(true);
      dragStartRef.current = {
        x: e.clientX,
        y: e.clientY,
        camX: camRef.current.x,
        camY: camRef.current.y,
      };
      pinchStartRef.current = null;
    } else if (pointersRef.current.size === 2) {
      const pts = Array.from(pointersRef.current.values());
      const dist = Math.max(10, Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y));
      const midX = (pts[0].x + pts[1].x) / 2;
      const midY = (pts[0].y + pts[1].y) / 2;
      const rect = e.currentTarget.getBoundingClientRect();
      const nx = (midX - rect.left) / Math.max(1, rect.width) - 0.5;
      const ny = (midY - rect.top) / Math.max(1, rect.height) - 0.5;
      const curW = BASE_VIEW_W / camRef.current.zoom;
      const curH = BASE_VIEW_H / camRef.current.zoom;
      pinchStartRef.current = {
        dist,
        zoom: camRef.current.zoom,
        midWorldX: camRef.current.x + nx * curW,
        midWorldY: camRef.current.y + ny * curH,
      };
      dragStartRef.current = null;
      didDragRef.current = true;
    }
  };

  const handleMapPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!pointersRef.current.has(e.pointerId)) return;
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const rect = e.currentTarget.getBoundingClientRect();

    if (pointersRef.current.size === 2 && pinchStartRef.current) {
      const pts = Array.from(pointersRef.current.values());
      const dist = Math.max(10, Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y));
      const nextZoom = clampZoom(pinchStartRef.current.zoom * (dist / pinchStartRef.current.dist));
      const midX = (pts[0].x + pts[1].x) / 2;
      const midY = (pts[0].y + pts[1].y) / 2;
      const nx = (midX - rect.left) / Math.max(1, rect.width) - 0.5;
      const ny = (midY - rect.top) / Math.max(1, rect.height) - 0.5;
      const nextW = BASE_VIEW_W / nextZoom;
      const nextH = BASE_VIEW_H / nextZoom;
      setZoom(nextZoom);
      setCamX(pinchStartRef.current.midWorldX - nx * nextW);
      setCamY(pinchStartRef.current.midWorldY - ny * nextH);
      return;
    }

    if (pointersRef.current.size === 1 && dragStartRef.current) {
      const dxPx = e.clientX - dragStartRef.current.x;
      const dyPx = e.clientY - dragStartRef.current.y;
      if (Math.hypot(dxPx, dyPx) > 5) {
        didDragRef.current = true;
      }
      const curW = BASE_VIEW_W / camRef.current.zoom;
      const curH = BASE_VIEW_H / camRef.current.zoom;
      setCamX(dragStartRef.current.camX - (dxPx / Math.max(1, rect.width)) * curW);
      setCamY(dragStartRef.current.camY - (dyPx / Math.max(1, rect.height)) * curH);
    }
  };

  const handleMapPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    pointersRef.current.delete(e.pointerId);
    if (pointersRef.current.size === 0) {
      setIsDragging(false);
      dragStartRef.current = null;
      pinchStartRef.current = null;
    } else if (pointersRef.current.size === 1) {
      const remaining = Array.from(pointersRef.current.values())[0];
      dragStartRef.current = {
        x: remaining.x,
        y: remaining.y,
        camX: camRef.current.x,
        camY: camRef.current.y,
      };
      pinchStartRef.current = null;
    }
  };

  const recenterOnPlayer = () => {
    setViewGalaxyIdx(currentGalaxyIndex);
    setViewSectorX(currentSectorX);
    setViewSectorY(currentSectorY);
    setSelectedSystemIdx(currentSystemIndex);
    setCamX(originWorldX);
    setCamY(originWorldY);
    setZoom(1);
  };

  const uiScale = Math.pow(1 / zoom, 0.78);
  const showRecenterBtn =
    !isSameGalaxy ||
    Math.hypot(camX - originWorldX, camY - originWorldY) > 36 ||
    Math.abs(zoom - 1) > 0.12;

  return (
    <div
      className="fixed inset-0 z-40 flex items-end justify-center bg-black/75 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[92dvh] w-full max-w-5xl flex-col overflow-hidden rounded-t-3xl border border-slate-700/80 bg-[#0D1220] shadow-2xl sm:rounded-2xl"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-4 border-b border-slate-800 px-5 py-3.5">
          <div className="min-w-0">
            <h2 className="font-pixel text-sm font-bold text-slate-100 sm:text-base">
              Mapa Estelar Infinito
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              Universo <span className="font-mono-num text-slate-200">{galaxySeed}</span> · Galáxia #{viewGalaxy.index + 1} ({viewGalaxy.name}) · Setor [{viewSectorX}, {viewSectorY}] ·{' '}
              <span className="font-mono-num text-pink-300">{inventory.warpFuel} Db</span> · Alcance{' '}
              <span className="font-mono-num text-sky-300">{hyperRange} AL</span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar mapa estelar"
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-slate-400 transition-colors hover:bg-slate-800 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="custom-scroll grid flex-1 grid-cols-1 gap-4 overflow-y-auto p-4 sm:p-5 lg:grid-cols-12">
          {/* Left: Infinite Galaxy & Sector Navigator */}
          <div className="flex flex-col gap-3 lg:col-span-6">
            {/* Galaxy Selector Bar */}
            <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-900/60 px-3 py-2">
              <button
                type="button"
                disabled={viewGalaxyIdx === 0}
                onClick={() => {
                  setViewGalaxyIdx((g) => Math.max(0, g - 1));
                  setViewSectorX(0);
                  setViewSectorY(0);
                  setSelectedSystemIdx(0);
                  setCamX(0);
                  setCamY(0);
                  setZoom(1);
                }}
                className="flex min-h-[38px] min-w-[38px] items-center justify-center rounded-lg border border-slate-700 bg-[#0B0E17] text-slate-200 disabled:opacity-35"
                aria-label="Galáxia anterior"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>

              <div className="min-w-0 text-center">
                <div className="truncate text-xs font-bold text-slate-100">
                  Galáxia #{viewGalaxy.index + 1}: {viewGalaxy.name}
                </div>
                <div className="text-[11px] text-slate-400">
                  Tipo {viewGalaxy.archetype} · Ameaça {viewGalaxy.threatMultiplier}x
                  {isSameGalaxy ? ' · Atual' : ''}
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setViewGalaxyIdx((g) => g + 1);
                  setViewSectorX(0);
                  setViewSectorY(0);
                  setSelectedSystemIdx(0);
                  setCamX(0);
                  setCamY(0);
                  setZoom(1);
                }}
                className="flex min-h-[38px] min-w-[38px] items-center justify-center rounded-lg border border-slate-700 bg-[#0B0E17] text-sky-300 hover:border-sky-400"
                aria-label="Próxima galáxia"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>

            {/* Interactive Zoomable & Pannable Infinite Multi-Sector Star Map */}
            <div
              ref={mapBoxRef}
              onPointerDown={handleMapPointerDown}
              onPointerMove={handleMapPointerMove}
              onPointerUp={handleMapPointerUp}
              onPointerCancel={handleMapPointerUp}
              className={`relative aspect-[4/3] w-full touch-none select-none overflow-hidden rounded-xl border border-slate-800 ${
                isDragging ? 'cursor-grabbing' : 'cursor-grab'
              }`}
              style={{
                background: `radial-gradient(circle at 35% 30%, ${viewGalaxy.nebulaColorA}, #070A14 70%, ${viewGalaxy.nebulaColorB})`,
              }}
            >
              {/* Center back to player location */}
              {showRecenterBtn && (
                <button
                  type="button"
                  onClick={recenterOnPlayer}
                  className="absolute top-2.5 left-2.5 z-10 flex min-h-[36px] items-center gap-1.5 rounded-lg border border-amber-400/50 bg-[#0B0E17]/90 px-2.5 py-1.5 text-[11px] font-semibold text-amber-300 backdrop-blur-sm transition hover:bg-amber-500/20"
                >
                  <Compass className="h-3.5 w-3.5 shrink-0" />
                  <span>Minha Posição</span>
                </button>
              )}

              {/* Zoom In / Out / Reset Controls */}
              <div className="absolute top-2.5 right-2.5 z-10 flex flex-col items-center gap-1 rounded-xl border border-slate-700/80 bg-[#0B0E17]/88 p-1 backdrop-blur-sm">
                <button
                  type="button"
                  onClick={() => zoomAtClientPoint(1.32)}
                  disabled={zoom >= MAX_ZOOM - 0.01}
                  title="Aproximar (Zoom In)"
                  aria-label="Aproximar mapa estelar"
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-200 transition hover:bg-slate-800 hover:text-sky-300 disabled:opacity-35"
                >
                  <ZoomIn className="h-4 w-4" />
                </button>
                <span className="font-mono-num select-none text-[10px] font-bold text-slate-400">
                  {Math.round(zoom * 100)}%
                </span>
                <button
                  type="button"
                  onClick={() => zoomAtClientPoint(1 / 1.32)}
                  disabled={zoom <= MIN_ZOOM + 0.01}
                  title="Afastar (Zoom Out)"
                  aria-label="Afastar mapa estelar"
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-200 transition hover:bg-slate-800 hover:text-sky-300 disabled:opacity-35"
                >
                  <ZoomOut className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={recenterOnPlayer}
                  title="Resetar zoom e centralizar"
                  aria-label="Resetar zoom"
                  className="flex h-8 w-8 items-center justify-center rounded-lg border-t border-slate-800 pt-0.5 text-slate-300 transition hover:bg-slate-800 hover:text-amber-300"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </button>
              </div>

              {/* Bottom subtle interaction hint */}
              <div className="pointer-events-none absolute bottom-2 left-2.5 z-10 rounded-md bg-[#070A14]/70 px-2 py-0.5 text-[10px] text-slate-400 backdrop-blur-[2px]">
                Arraste para explorar · Scroll ou pinça para zoom
              </div>

              <svg
                className="h-full w-full"
                viewBox={`${viewMinX} ${viewMinY} ${viewW} ${viewH}`}
              >
                {/* Continuous Infinite Sector Grid Boundaries */}
                {visibleSectors.map(({ sx, sy }) => {
                  const bx = sx * SECTOR_SPAN - SECTOR_SPAN / 2;
                  const by = sy * SECTOR_SPAN - SECTOR_SPAN / 2;
                  const isSelectedSector = sx === viewSectorX && sy === viewSectorY;
                  return (
                    <g key={`sec-${sx}_${sy}`}>
                      <rect
                        x={bx}
                        y={by}
                        width={SECTOR_SPAN}
                        height={SECTOR_SPAN}
                        fill="none"
                        stroke={
                          isSelectedSector
                            ? 'rgba(56,189,248,0.16)'
                            : 'rgba(148,163,184,0.08)'
                        }
                        strokeWidth={0.9 * uiScale}
                      />
                      {zoom < 1.15 && (
                        <text
                          x={bx + 6 * uiScale}
                          y={by + 11 * uiScale}
                          fontSize={5.8 * uiScale}
                          fill={isSelectedSector ? 'rgba(125,211,252,0.55)' : 'rgba(148,163,184,0.34)'}
                          fontFamily="monospace"
                        >
                          [{sx},{sy}]
                        </text>
                      )}
                    </g>
                  );
                })}

                {/* Full Astronomical Hyperdrive Range Circle (now spans across neighboring sectors!) */}
                {isSameGalaxy && (
                  <circle
                    cx={originWorldX}
                    cy={originWorldY}
                    r={hyperRange}
                    fill="rgba(56,189,248,0.045)"
                    stroke="rgba(56,189,248,0.34)"
                    strokeWidth={1 * uiScale}
                    strokeDasharray={`${3.2 * uiScale} ${3.2 * uiScale}`}
                  />
                )}

                {/* Warp Route Lines to all reachable systems across visible sectors */}
                {isSameGalaxy &&
                  visibleSectors.map(({ sx, sy, systems }) =>
                    systems.map((sys, idx) => {
                      const isOrigin =
                        sx === currentSectorX && sy === currentSectorY && idx === currentSystemIndex;
                      if (isOrigin) return null;
                      const wx = sx * SECTOR_SPAN + sys.gx;
                      const wy = sy * SECTOR_SPAN + sys.gy;
                      const dist = Math.hypot(wx - originWorldX, wy - originWorldY);
                      if (dist > hyperRange) return null;
                      const reqHyp = getRequiredHyperdriveForStar(sys.starColor);
                      const starUnlocked = upgrades.shipHyperdriveLevel >= reqHyp;
                      const isSel =
                        sx === viewSectorX && sy === viewSectorY && idx === selectedSystemIdx;
                      return (
                        <line
                          key={`line-${sys.id}`}
                          x1={originWorldX}
                          y1={originWorldY}
                          x2={wx}
                          y2={wy}
                          stroke={
                            isSel
                              ? starUnlocked
                                ? 'rgba(56,189,248,0.82)'
                                : 'rgba(251,113,133,0.65)'
                              : starUnlocked
                                ? 'rgba(148,163,184,0.2)'
                                : 'rgba(248,113,113,0.12)'
                          }
                          strokeWidth={(isSel ? 1.5 : 0.75) * uiScale}
                        />
                      );
                    })
                  )}

                {/* Star System Nodes across all visible sectors */}
                {visibleSectors.map(({ sx, sy, systems }) =>
                  systems.map((sys, idx) => {
                    const wx = sx * SECTOR_SPAN + sys.gx;
                    const wy = sy * SECTOR_SPAN + sys.gy;
                    const isSelected =
                      sx === viewSectorX && sy === viewSectorY && idx === selectedSystemIdx;
                    const isCurrent =
                      isSameGalaxy &&
                      sx === currentSectorX &&
                      sy === currentSectorY &&
                      idx === currentSystemIndex;
                    const dist = isSameGalaxy
                      ? Math.hypot(wx - originWorldX, wy - originWorldY)
                      : 9999;
                    const reqHyp = getRequiredHyperdriveForStar(sys.starColor);
                    const starUnlocked = upgrades.shipHyperdriveLevel >= reqHyp;
                    const reachable =
                      isCurrent ||
                      (starUnlocked &&
                        (!isSameGalaxy ? intergalacticUnlocked : dist <= hyperRange));
                    const showLabel = zoom >= 0.56 || isSelected || isCurrent || reachable;

                    return (
                      <g
                        key={sys.id}
                        onClick={() => {
                          if (didDragRef.current) return;
                          setViewSectorX(sx);
                          setViewSectorY(sy);
                          setSelectedSystemIdx(idx);
                        }}
                        className="cursor-pointer"
                      >
                        <circle cx={wx} cy={wy} r={13 * uiScale} fill="transparent" />
                        {isSelected && (
                          <circle
                            cx={wx}
                            cy={wy}
                            r={9.8 * uiScale}
                            fill="none"
                            stroke="#38BDF8"
                            strokeWidth={1.5 * uiScale}
                          />
                        )}
                        {isCurrent && (
                          <circle
                            cx={wx}
                            cy={wy}
                            r={7.2 * uiScale}
                            fill="none"
                            stroke="#F59E0B"
                            strokeWidth={1.3 * uiScale}
                          />
                        )}
                        <circle
                          cx={wx}
                          cy={wy}
                          r={(reachable ? 4.4 : 3.3) * uiScale}
                          fill={sys.starHex}
                          opacity={reachable ? 1 : 0.48}
                        />
                        {showLabel && (
                          <text
                            x={wx}
                            y={wy + 11.5 * uiScale}
                            textAnchor="middle"
                            fontSize={6.1 * uiScale}
                            fill={isSelected ? '#F8FAFC' : reachable ? '#CBD5E1' : '#64748B'}
                            fontFamily="monospace"
                          >
                            {sys.name}
                          </text>
                        )}
                        {zoom >= 1.45 && (
                          <text
                            x={wx}
                            y={wy + 17.8 * uiScale}
                            textAnchor="middle"
                            fontSize={4.8 * uiScale}
                            fill={
                              sys.securityLevel === 'lawless'
                                ? '#FDA4AF'
                                : sys.securityLevel === 'contested'
                                  ? '#FCD34D'
                                  : '#6EE7B7'
                            }
                            fontFamily="monospace"
                            opacity={0.85}
                          >
                            {sys.planets.length}p · {STAR_COLOR_META[sys.starColor].securityLabel}
                          </text>
                        )}
                      </g>
                    );
                  })
                )}
              </svg>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 rounded-xl border border-slate-800 bg-slate-900/50 px-3.5 py-2.5 text-[11px] text-slate-300">
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-[#FDE047]" />
                <span>Amarela · Segura (Nv.1)</span>
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-[#F87171]" />
                <span className="h-2.5 w-2.5 rounded-full bg-[#4ADE80]" />
                <span>Fronteira (Nv.2)</span>
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-[#60A5FA]" />
                <span>Azul · Sem Lei (Nv.3)</span>
              </span>
            </div>
          </div>

          {/* Right: Selected System Info, Warp Button & Planets */}
          <div className="flex flex-col gap-3 lg:col-span-6">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className="inline-block h-3 w-3 shrink-0 rounded-full"
                    style={{
                      backgroundColor: selectedSystem.starHex,
                      boxShadow: `0 0 8px ${selectedSystem.starHex}`,
                    }}
                  />
                  <h3 className="font-pixel text-sm font-bold text-slate-100">
                    {selectedSystem.name}
                  </h3>
                  <span
                    className={`text-xs font-bold ${
                      selectedSystem.securityLevel === 'lawless'
                        ? 'text-rose-400'
                        : selectedSystem.securityLevel === 'contested'
                          ? 'text-amber-300'
                          : 'text-emerald-400'
                    }`}
                  >
                    {selectedStarMeta.securityLabel}
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-slate-400">
                  {selectedSystem.starType} · {selectedSystem.planets.length} planetas · Economia{' '}
                  <strong className="text-slate-200">{selectedEconomyMeta.label}</strong>
                </p>
                <p className="font-mono-num mt-0.5 text-xs text-slate-400">
                  Hiperpropulsor:{' '}
                  <span className={starHyperUnlocked ? 'text-emerald-400' : 'text-rose-400'}>
                    Nv. {upgrades.shipHyperdriveLevel}/{requiredStarHyper}{' '}
                    {starHyperUnlocked ? '· Liberado' : '· Bloqueado'}
                  </span>
                  {!isCurrentSystem && isSameGalaxy ? (
                    <>
                      {' '}
                      · Distância {jumpDistAL}/{hyperRange} AL
                    </>
                  ) : null}
                </p>
              </div>

              {!isCurrentSystem && (
                <button
                  type="button"
                  disabled={!canJump}
                  onClick={() =>
                    onWarpToSystem(
                      viewGalaxyIdx,
                      viewSectorX,
                      viewSectorY,
                      selectedSystemIdx,
                      0,
                      fuelCost
                    )
                  }
                  className={`flex min-h-[44px] items-center gap-1.5 rounded-xl px-4 text-xs font-semibold transition-colors whitespace-nowrap ${
                    canJump
                      ? !isSameGalaxy
                        ? 'bg-pink-500 text-slate-950 hover:bg-pink-400 active:scale-95'
                        : 'bg-sky-500 text-slate-950 hover:bg-sky-400 active:scale-95'
                      : 'cursor-not-allowed bg-slate-800 text-slate-500'
                  }`}
                >
                  {!starHyperUnlocked ? (
                    <>
                      <Lock className="h-4 w-4" />
                      <span>Requer Nv. {requiredStarHyper}</span>
                    </>
                  ) : !inRange ? (
                    <>
                      <Lock className="h-4 w-4" />
                      <span>Fora de Alcance</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-4 w-4" />
                      <span>
                        {!isSameGalaxy ? `Saltar Galáxia (${fuelCost} Db)` : `Dobra (${fuelCost} Db)`}
                      </span>
                    </>
                  )}
                </button>
              )}
            </div>

            {!isCurrentSystem && !starHyperUnlocked && (
              <p className="text-xs text-rose-300">
                {selectedStarMeta.label} ({selectedStarMeta.securityLabel}) exige Hiperpropulsor Nível{' '}
                {requiredStarHyper}. Evolua na Estação Naval para desbloquear esta zona estelar!
              </p>
            )}

            {!isCurrentSystem && starHyperUnlocked && !inRange && (
              <p className="text-xs text-amber-300">
                {!isSameGalaxy
                  ? 'Melhore o Hiperpropulsor da Nave para o Nível 3 na Estação Naval para atravessar o núcleo entre Galáxias.'
                  : `Distância de ${jumpDistAL} AL excede o alcance atual (${hyperRange} AL). Melhore o Hiperpropulsor na Estação Naval ou salte em etapas!`}
              </p>
            )}

            {!isCurrentSystem && starHyperUnlocked && inRange && !canAffordFuel && (
              <p className="text-xs text-amber-300">
                Você precisa de {fuelCost} Célula(s) de Dobra. Fabrique na aba Carga da Mochila.
              </p>
            )}

            {/* Planet List */}
            <div className="flex flex-col divide-y divide-slate-800/80 rounded-xl border border-slate-800 bg-slate-900/40">
              {selectedSystem.planets.map((planet) => {
                const isHere = isCurrentSystem && planet.index === currentPlanetIndex;
                const visited = discoveredPlanetIds.has(`planet:${planet.id}`);
                const orbitKm = (planet.orbitRadius / 1000).toFixed(1);

                return (
                  <div
                    key={planet.id}
                    className="flex items-center justify-between gap-3 px-3.5 py-3"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <div
                        style={{
                          background: `radial-gradient(circle at 32% 32%, ${planet.palette.spaceColorA}, ${planet.palette.spaceColorB} 75%, #070A14)`,
                          boxShadow: `0 0 0 1px ${planet.palette.atmosphereColor}55`,
                        }}
                        className="h-9 w-9 shrink-0 rounded-full"
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="truncate text-sm font-semibold text-slate-100">
                            {planet.name}
                          </span>
                          {isHere && (
                            <span className="text-[11px] font-medium text-amber-300 whitespace-nowrap">
                              · Órbita Atual
                            </span>
                          )}
                        </div>
                        <div className="mt-0.5 text-xs text-slate-400">
                          <span>{planet.biomeLabel}</span>
                          <span aria-hidden="true"> · </span>
                          <span className="font-mono-num">{orbitKm}k u</span>
                          <span aria-hidden="true"> · </span>
                          <span>{RESOURCE_META[planet.primaryResource].name}</span>
                          {visited && (
                            <>
                              <span aria-hidden="true"> · </span>
                              <span className="text-emerald-400">Visitado</span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    {isCurrentSystem ? (
                      <button
                        type="button"
                        onClick={() => onPulseToPlanet(planet.index)}
                        className="flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-lg border border-sky-500/50 bg-sky-500/10 px-3 text-xs font-semibold text-sky-300 transition-colors hover:bg-sky-500/20 whitespace-nowrap"
                      >
                        <Navigation className="h-3.5 w-3.5" />
                        <span>Voar (Pulso)</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={!canJump}
                        onClick={() =>
                          onWarpToSystem(
                            viewGalaxyIdx,
                            viewSectorX,
                            viewSectorY,
                            selectedSystemIdx,
                            planet.index,
                            fuelCost
                          )
                        }
                        className={`flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
                          canJump
                            ? 'border-slate-700 bg-[#0B0E17] text-slate-200 hover:border-sky-400 hover:text-sky-300'
                            : 'cursor-not-allowed border-slate-800 bg-slate-900 text-slate-600'
                        }`}
                      >
                        <Orbit className="h-3.5 w-3.5" />
                        <span>Rota Dobra</span>
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
