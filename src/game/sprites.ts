import { getOutfitDef, getStationDef } from './crafting';
import { hash2D } from './rng';
import { ShipInteriorLayout } from './shipInterior';
import {
  BiomeType,
  ChunkData,
  MachineType,
  MobBlueprint,
  MobEntity,
  OutfitId,
  PlanetData,
  PropKind,
  ResourceId,
  ShipDecorType,
  ShipPaintId,
  SpaceAnomaly,
  SpacePirate,
  UndergroundMap,
} from './types';
import { CHUNK_SIZE, getElevationAt, SHIP_PAINTS, TILE_SIZE } from './worldGen';

function createPixelCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  return [c, ctx];
}

// =========================================================
// SURFACE CHUNK BAKER WITH MULTI-TIER 2D RELIEF & CLIFF WALLS
// =========================================================
export function bakeChunkCanvas(planet: PlanetData, chunk: ChunkData): HTMLCanvasElement {
  const size = CHUNK_SIZE * TILE_SIZE;
  const [canvas, ctx] = createPixelCanvas(size, size);
  const p = planet.palette;

  const sampleLevel = (lx: number, ly: number): { level: number; isRamp: boolean } => {
    if (lx >= 0 && lx < CHUNK_SIZE && ly >= 0 && ly < CHUNK_SIZE) {
      const idx = ly * CHUNK_SIZE + lx;
      return { level: chunk.levels[idx], isRamp: chunk.ramps[idx] };
    }
    const s = getElevationAt(planet, chunk.cx * CHUNK_SIZE + lx, chunk.cy * CHUNK_SIZE + ly);
    return { level: s.level, isRamp: s.isRamp };
  };

  for (let ly = 0; ly < CHUNK_SIZE; ly++) {
    for (let lx = 0; lx < CHUNK_SIZE; lx++) {
      const idx = ly * CHUNK_SIZE + lx;
      const tile = chunk.tiles[idx];
      const level = chunk.levels[idx];
      const isRamp = chunk.ramps[idx];
      const tx = chunk.cx * CHUNK_SIZE + lx;
      const ty = chunk.cy * CHUNK_SIZE + ly;
      const px = lx * TILE_SIZE;
      const py = ly * TILE_SIZE;

      // 1. Base tile fill
      let base = p.ground;
      if (tile === 'deepWater') base = p.deepWater;
      else if (tile === 'shallowWater') base = p.shallowWater;
      else if (tile === 'shore') base = p.shore;
      else if (tile === 'groundAlt') base = p.groundAlt;
      else if (tile === 'highland') base = p.highland;
      else if (tile === 'cliff') base = p.cliff;

      ctx.fillStyle = base;
      ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);

      // 2. Micro-texture blades, pebbles & biome surface detail
      const n1 = hash2D(tx, ty, planet.seed + 11);
      const n2 = hash2D(tx, ty, planet.seed + 29);
      const n3 = hash2D(tx, ty, planet.seed + 71);

      if (level >= 1) {
        if (n1 > 0.46) {
          ctx.fillStyle = level >= 2 ? p.highlandSpeck : p.groundSpeck;
          const sx = Math.floor(n2 * 10) + 2;
          const sy = Math.floor(((n1 * 17) % 1) * 9) + 3;
          if (planet.biome === 'lush' || planet.biome === 'oceanic') {
            // Tiny grass tufts / clover pixels
            ctx.fillRect(px + sx, py + sy, 1, 2);
            ctx.fillRect(px + sx + 2, py + sy + 1, 1, 2);
            if (n3 > 0.84) {
              // Tiny alien wildflower dot
              ctx.fillStyle = p.floraSecondary;
              ctx.fillRect(px + sx + 1, py + sy - 1, 1, 1);
            }
          } else if (planet.biome === 'desert') {
            // Wind-carved sand ripple lines
            ctx.fillRect(px + sx, py + sy, 4, 1);
            ctx.fillRect(px + sx + 1, py + sy + 1, 2, 1);
          } else if (planet.biome === 'volcanic') {
            // Basalt cracks & warm glowing seams
            ctx.fillStyle = n3 > 0.86 ? '#F97316' : 'rgba(0,0,0,0.28)';
            ctx.fillRect(px + sx, py + sy, 3, 1);
            if (n3 > 0.86) ctx.fillRect(px + sx + 1, py + sy, 1, 1);
          } else {
            ctx.fillRect(px + sx, py + sy, 2, 1);
            if (n1 > 0.76) ctx.fillRect(px + sx + 1, py + sy - 1, 1, 1);
          }
        }
        if (n2 > 0.72) {
          ctx.fillStyle = 'rgba(0,0,0,0.14)';
          ctx.fillRect(px + Math.floor(n1 * 10) + 2, py + Math.floor(n2 * 9) + 2, 2, 2);
        }
      }

      // Neighbor elevation comparisons for 2D terraced relief
      const nInfo = sampleLevel(lx, ly - 1);
      const sInfo = sampleLevel(lx, ly + 1);
      const wInfo = sampleLevel(lx - 1, ly);
      const eInfo = sampleLevel(lx + 1, ly);

      // 3. Elevated Plateau Top Rim Highlights
      if (level >= 2) {
        if (nInfo.level < level) {
          ctx.fillStyle = p.cliffTop;
          ctx.fillRect(px, py, TILE_SIZE, 2);
        }
        if (wInfo.level < level) {
          ctx.fillStyle = p.cliffTop;
          ctx.fillRect(px, py, 2, TILE_SIZE);
        }
        if (eInfo.level < level) {
          ctx.fillStyle = p.cliffFace;
          ctx.fillRect(px + TILE_SIZE - 2, py, 2, TILE_SIZE);
        }
      }

      // 4. South-facing Stratified Cliff Wall OR Walkable Ramp Steps
      if (level >= 2 && sInfo.level < level) {
        if (isRamp || sInfo.isRamp) {
          ctx.fillStyle = p.shore;
          ctx.fillRect(px + 2, py + 7, TILE_SIZE - 4, 9);
          ctx.fillStyle = 'rgba(0,0,0,0.28)';
          ctx.fillRect(px + 2, py + 9, TILE_SIZE - 4, 1);
          ctx.fillRect(px + 2, py + 12, TILE_SIZE - 4, 1);
          ctx.fillRect(px + 2, py + 15, TILE_SIZE - 4, 1);
          ctx.fillStyle = 'rgba(255,255,255,0.22)';
          ctx.fillRect(px + 3, py + 8, TILE_SIZE - 6, 1);
          ctx.fillRect(px + 3, py + 11, TILE_SIZE - 6, 1);
        } else {
          ctx.fillStyle = p.cliffTop;
          ctx.fillRect(px, py + 7, TILE_SIZE, 2);
          ctx.fillStyle = p.cliffFace;
          ctx.fillRect(px, py + 9, TILE_SIZE, 5);
          ctx.fillStyle = p.cliffFaceDark;
          ctx.fillRect(px, py + 14, TILE_SIZE, 2);
          ctx.fillRect(px + 3, py + 9, 1, 6);
          ctx.fillRect(px + 9, py + 10, 2, 5);
          ctx.fillRect(px + 14, py + 9, 1, 6);
        }
      } else if (isRamp && (nInfo.level > level || wInfo.level !== level || eInfo.level !== level)) {
        ctx.fillStyle = 'rgba(255,255,255,0.14)';
        ctx.fillRect(px + 4, py + 4, 8, 2);
        ctx.fillRect(px + 4, py + 9, 8, 2);
      }

      // 5. Cast Drop Shadows onto Lower Tiles
      if (nInfo.level > level && !(nInfo.isRamp || isRamp)) {
        ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
        ctx.fillRect(px, py, TILE_SIZE, 4);
        ctx.fillStyle = 'rgba(0, 0, 0, 0.16)';
        ctx.fillRect(px, py + 4, TILE_SIZE, 2);
      }
      if (wInfo.level > level && level >= 1) {
        ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
        ctx.fillRect(px, py, 3, TILE_SIZE);
      }

      // 6. Shoreline water foam edge
      if (tile === 'shallowWater') {
        ctx.fillStyle = p.waterShimmer;
        ctx.globalAlpha = 0.48;
        if (nInfo.level >= 1) ctx.fillRect(px, py, TILE_SIZE, 2);
        if (sInfo.level >= 1) ctx.fillRect(px, py + TILE_SIZE - 2, TILE_SIZE, 2);
        if (wInfo.level >= 1) ctx.fillRect(px, py, 2, TILE_SIZE);
        if (eInfo.level >= 1) ctx.fillRect(px + TILE_SIZE - 2, py, 2, TILE_SIZE);
        ctx.globalAlpha = 1;
      }

      // 7. Landing pad around origin (0,0)
      if (tx >= -2 && tx <= 1 && ty >= -2 && ty <= 1) {
        ctx.fillStyle = '#1E293B';
        ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
        ctx.fillStyle = '#334155';
        ctx.fillRect(px + 1, py + 1, TILE_SIZE - 2, TILE_SIZE - 2);
        ctx.fillStyle = '#475569';
        ctx.fillRect(px + 2, py + 2, TILE_SIZE - 4, TILE_SIZE - 4);
        if ((tx === -2 || tx === 1) && (ty === -2 || ty === 1)) {
          ctx.fillStyle = '#F59E0B';
          ctx.fillRect(px + 3, py + 3, 4, 4);
          ctx.fillRect(px + 9, py + 9, 4, 4);
          ctx.fillStyle = '#FEF08A';
          ctx.fillRect(px + 4, py + 4, 2, 2);
        } else {
          ctx.fillStyle = '#0F172A';
          ctx.fillRect(px + 4, py + 4, 8, 8);
          ctx.fillStyle = '#38BDF8';
          ctx.globalAlpha = 0.45;
          ctx.fillRect(px + 6, py + 6, 4, 4);
          ctx.globalAlpha = 1;
        }
      }
    }
  }

  chunk.canvas = canvas;
  return canvas;
}

// =========================================================
// UNDERGROUND CAVE & DUNGEON MAP BAKER
// =========================================================
export function bakeUndergroundCanvas(
  planet: PlanetData,
  map: UndergroundMap
): HTMLCanvasElement {
  const [canvas, ctx] = createPixelCanvas(map.width * TILE_SIZE, map.height * TILE_SIZE);
  const isDungeon = map.kind === 'DUNGEON';
  const tc = map.themeColors;

  const wallTop = tc.wallTop;
  const wallFace = tc.wall;
  const floorA = tc.floor;
  const floorB = tc.floorAlt;
  const accent = tc.accent;

  for (let y = 0; y < map.height; y++) {
    for (let x = 0; x < map.width; x++) {
      const tile = map.tiles[y * map.width + x];
      const px = x * TILE_SIZE;
      const py = y * TILE_SIZE;

      if (tile === 'wall' || tile === 'void') {
        const southTile = y < map.height - 1 ? map.tiles[(y + 1) * map.width + x] : 'wall';
        ctx.fillStyle = '#0A0D16';
        ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
        if (southTile !== 'wall' && southTile !== 'void') {
          ctx.fillStyle = wallTop;
          ctx.fillRect(px, py, TILE_SIZE, 6);
          ctx.fillStyle = wallFace;
          ctx.fillRect(px, py + 6, TILE_SIZE, 8);
          ctx.fillStyle = 'rgba(0,0,0,0.4)';
          ctx.fillRect(px, py + 14, TILE_SIZE, 2);
          if (isDungeon) {
            ctx.fillStyle = 'rgba(255,255,255,0.12)';
            ctx.fillRect(px + 2, py + 7, 5, 2);
            ctx.fillRect(px + 9, py + 10, 5, 2);
            if ((x + y) % 5 === 0) {
              ctx.fillStyle = accent;
              ctx.fillRect(px + 7, py + 8, 2, 3);
            }
          } else {
            ctx.fillStyle = 'rgba(0,0,0,0.3)';
            ctx.fillRect(px + 4, py + 7, 1, 7);
            ctx.fillRect(px + 11, py + 8, 2, 6);
            if ((x + y) % 6 === 0) {
              ctx.fillStyle = accent;
              ctx.globalAlpha = 0.45;
              ctx.fillRect(px + 6, py + 9, 2, 2);
              ctx.globalAlpha = 1;
            }
          }
        } else {
          ctx.fillStyle = wallTop;
          ctx.fillRect(px + 1, py + 1, TILE_SIZE - 2, TILE_SIZE - 2);
        }
      } else {
        ctx.fillStyle = tile === 'floorAlt' ? floorB : floorA;
        ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);

        if (isDungeon) {
          ctx.fillStyle = 'rgba(255,255,255,0.05)';
          ctx.fillRect(px, py, TILE_SIZE, 1);
          ctx.fillRect(px, py, 1, TILE_SIZE);
        } else {
          const n = hash2D(x, y, planet.seed + 99);
          if (n > 0.72) {
            ctx.fillStyle = accent;
            ctx.globalAlpha = 0.28;
            ctx.fillRect(px + Math.floor(n * 11) + 2, py + 6, 2, 2);
            ctx.globalAlpha = 1;
          }
        }

        if (y > 0 && map.tiles[(y - 1) * map.width + x] === 'wall') {
          ctx.fillStyle = 'rgba(0,0,0,0.42)';
          ctx.fillRect(px, py, TILE_SIZE, 4);
        }

        if (tile === 'exit') {
          ctx.fillStyle = '#0F172A';
          ctx.fillRect(px + 1, py + 1, TILE_SIZE - 2, TILE_SIZE - 2);
          ctx.fillStyle = accent;
          ctx.fillRect(px + 3, py + 3, TILE_SIZE - 6, 2);
          ctx.fillRect(px + 3, py + 7, TILE_SIZE - 6, 2);
          ctx.fillRect(px + 3, py + 11, TILE_SIZE - 6, 2);
          ctx.strokeStyle = '#38BDF8';
          ctx.lineWidth = 1;
          ctx.strokeRect(px + 1.5, py + 1.5, TILE_SIZE - 3, TILE_SIZE - 3);
        }
      }
    }
  }

  map.canvas = canvas;
  return canvas;
}

// =========================================================
// HIGH-CRAFT PIXEL-ART EXPLORER CHARACTER SPRITE
// =========================================================
export function drawPlayerPixel(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  dir: number,
  walkPhase: number,
  isJetpacking: boolean,
  hurtFlash: number,
  time = 0,
  weaponColor = '#38BDF8',
  outfitId: OutfitId = 'pioneer_suit'
) {
  const px = Math.round(x) - 9;
  const py = Math.round(y) - 15;
  const strideSin = Math.sin(walkPhase * 10);
  const bob = isJetpacking ? -4 + Math.round(Math.sin(time * 16) * 0.7) : Math.abs(strideSin) > 0.55 ? -1 : 0;
  const leftStep = !isJetpacking && strideSin > 0.35 ? -1 : 0;
  const rightStep = !isJetpacking && strideSin < -0.35 ? -1 : 0;

  const outfit = getOutfitDef(outfitId);
  const outline = '#090D16';
  const suitMain = hurtFlash > 0 ? '#FCA5A5' : outfit.suitMain;
  const suitBright = hurtFlash > 0 ? '#FEE2E2' : outfit.suitBright;
  const suitShade = hurtFlash > 0 ? '#EF4444' : outfit.suitShade;
  const accent = hurtFlash > 0 ? '#DC2626' : outfit.accent;
  const accentHi = outfit.accentHi;
  const visorColor = outfit.visor;

  // Ground shadow (soft layered pixel ellipse)
  ctx.fillStyle = 'rgba(0,0,0,0.44)';
  ctx.fillRect(px + 4, py + 16, 10, 3);
  ctx.fillRect(px + 5, py + 15, 8, 5);

  // Jetpack flames underneath when flying
  if (isJetpacking) {
    const fl = 3 + Math.floor(Math.abs(Math.sin(time * 38)) * 4);
    ctx.fillStyle = '#EA580C';
    ctx.fillRect(px + 5, py + 15 + bob, 3, fl + 1);
    ctx.fillRect(px + 10, py + 15 + bob, 3, fl + 1);
    ctx.fillStyle = '#FACC15';
    ctx.fillRect(px + 6, py + 15 + bob, 2, fl);
    ctx.fillRect(px + 10, py + 15 + bob, 2, fl);
    ctx.fillStyle = '#FEF9C3';
    ctx.fillRect(px + 6, py + 15 + bob, 1, Math.max(1, fl - 2));
    ctx.fillRect(px + 11, py + 15 + bob, 1, Math.max(1, fl - 2));
  }

  // Dark silhouette outline pass (clean 16-bit character readability on any biome)
  ctx.fillStyle = outline;
  // Helmet outline
  ctx.fillRect(px + 4, py + 0 + bob, 10, 8);
  ctx.fillRect(px + 5, py - 1 + bob, 8, 9);
  // Torso outline
  ctx.fillRect(px + 3, py + 7 + bob, 12, 7);
  // Legs outline
  ctx.fillRect(px + 5, py + 13 + bob + leftStep, 4, 4);
  ctx.fillRect(px + 9, py + 13 + bob + rightStep, 4, 4);

  // Life-Support Jetpack Backpack
  if (dir === 2) {
    ctx.fillStyle = outline;
    ctx.fillRect(px + 12, py + 6 + bob, 5, 8);
    ctx.fillStyle = '#475569';
    ctx.fillRect(px + 13, py + 7 + bob, 3, 6);
    ctx.fillStyle = '#38BDF8';
    ctx.fillRect(px + 14, py + 8 + bob, 1, 2);
  } else if (dir === 3) {
    ctx.fillStyle = outline;
    ctx.fillRect(px + 1, py + 6 + bob, 5, 8);
    ctx.fillStyle = '#475569';
    ctx.fillRect(px + 2, py + 7 + bob, 3, 6);
    ctx.fillStyle = '#38BDF8';
    ctx.fillRect(px + 3, py + 8 + bob, 1, 2);
  }

  // Legs & Heavy Space Boots
  ctx.fillStyle = '#334155';
  ctx.fillRect(px + 6, py + 13 + bob + leftStep, 2, 2);
  ctx.fillRect(px + 10, py + 13 + bob + rightStep, 2, 2);
  ctx.fillStyle = accent;
  ctx.fillRect(px + 6, py + 15 + bob + leftStep, 2, 1);
  ctx.fillRect(px + 10, py + 15 + bob + rightStep, 2, 1);

  // Torso Exosuit Plate + Shading
  ctx.fillStyle = suitShade;
  ctx.fillRect(px + 5, py + 8 + bob, 8, 5);
  ctx.fillStyle = suitMain;
  ctx.fillRect(px + 5, py + 8 + bob, 7, 4);
  // Orange chest harness & utility belt
  ctx.fillStyle = accent;
  ctx.fillRect(px + 5, py + 11 + bob, 8, 2);
  ctx.fillStyle = accentHi;
  ctx.fillRect(px + 6, py + 11 + bob, 3, 1);
  // Shoulder pauldrons & arms
  ctx.fillStyle = suitBright;
  ctx.fillRect(px + 4, py + 8 + bob, 2, 3);
  ctx.fillRect(px + 12, py + 8 + bob, 2, 3);
  ctx.fillStyle = '#475569';
  ctx.fillRect(px + 4, py + 11 + bob, 1, 2);
  ctx.fillRect(px + 13, py + 11 + bob, 1, 2);

  // Chest reactor or Back pack detail
  if (dir === 1) {
    // Facing North: full detailed backpack on back
    ctx.fillStyle = '#334155';
    ctx.fillRect(px + 5, py + 7 + bob, 8, 6);
    ctx.fillStyle = '#64748B';
    ctx.fillRect(px + 6, py + 8 + bob, 6, 4);
    ctx.fillStyle = '#38BDF8';
    ctx.fillRect(px + 8, py + 9 + bob, 2, 2);
    ctx.fillStyle = accent;
    ctx.fillRect(px + 6, py + 12 + bob, 2, 1);
    ctx.fillRect(px + 10, py + 12 + bob, 2, 1);
  } else {
    // Glowing chest telemetry core
    ctx.fillStyle = '#38BDF8';
    ctx.fillRect(px + 8, py + 9 + bob, 2, 1);
  }

  // Visible Equipped Weapon held on side/front!
  if (dir === 3) {
    ctx.fillStyle = outline;
    ctx.fillRect(px + 13, py + 9 + bob, 6, 3);
    ctx.fillStyle = '#64748B';
    ctx.fillRect(px + 14, py + 10 + bob, 3, 1);
    ctx.fillStyle = weaponColor;
    ctx.fillRect(px + 16, py + 10 + bob, 3, 1);
  } else if (dir === 2) {
    ctx.fillStyle = outline;
    ctx.fillRect(px - 1, py + 9 + bob, 6, 3);
    ctx.fillStyle = '#64748B';
    ctx.fillRect(px + 1, py + 10 + bob, 3, 1);
    ctx.fillStyle = weaponColor;
    ctx.fillRect(px - 1, py + 10 + bob, 3, 1);
  } else if (dir === 0) {
    ctx.fillStyle = '#475569';
    ctx.fillRect(px + 13, py + 10 + bob, 2, 3);
    ctx.fillStyle = weaponColor;
    ctx.fillRect(px + 13, py + 12 + bob, 2, 2);
  }

  // Helmet Dome + Antenna + Rim Highlight
  ctx.fillStyle = suitShade;
  ctx.fillRect(px + 5, py + 1 + bob, 8, 6);
  ctx.fillStyle = suitBright;
  ctx.fillRect(px + 5, py + 1 + bob, 7, 5);
  ctx.fillRect(px + 6, py + 0 + bob, 6, 1);
  // Helmet comms antenna
  ctx.fillStyle = '#94A3B8';
  ctx.fillRect(px + 12, py - 2 + bob, 1, 3);
  ctx.fillStyle = Math.sin(time * 5) > 0 ? '#FACC15' : '#F97316';
  ctx.fillRect(px + 12, py - 3 + bob, 1, 1);

  // Curved Glass Helmet Visor with Specular Reflection
  if (dir !== 1) {
    if (dir === 0) {
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(px + 6, py + 3 + bob, 6, 3);
      ctx.fillStyle = visorColor;
      ctx.fillRect(px + 6, py + 3 + bob, 5, 2);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(px + 7, py + 3 + bob, 2, 1);
    } else if (dir === 2) {
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(px + 5, py + 3 + bob, 4, 3);
      ctx.fillStyle = visorColor;
      ctx.fillRect(px + 5, py + 3 + bob, 3, 2);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(px + 6, py + 3 + bob, 1, 1);
    } else if (dir === 3) {
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(px + 9, py + 3 + bob, 4, 3);
      ctx.fillStyle = visorColor;
      ctx.fillRect(px + 10, py + 3 + bob, 3, 2);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(px + 11, py + 3 + bob, 1, 1);
    }
  }
}

// =========================================================
// EVOLVING 5-CLASS HIGH-DETAIL PIXEL-ART SPACESHIP SPRITES
// =========================================================
export function drawSpaceshipPixel(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  thrusting: boolean,
  shadowOffsetY = 0,
  hullLevel = 1,
  engineLevel = 1,
  paintId: ShipPaintId = 'pioneer',
  extraScale = 1,
  reentryIntensity = 0 // 0..1 atmospheric reentry plasma bow shock!
) {
  const paint = SHIP_PAINTS[paintId] || SHIP_PAINTS.pioneer;
  const tier = Math.max(1, Math.min(5, hullLevel));
  const tierScale = (0.86 + (tier - 1) * 0.14) * extraScale;
  const outline = '#090D16';
  const blinkOn = Math.floor(performance.now() / 420) % 2 === 0;

  const flameOuter =
    engineLevel >= 5
      ? '#C084FC'
      : engineLevel >= 4
        ? '#F59E0B'
        : engineLevel >= 3
          ? '#22D3EE'
          : '#38BDF8';
  const flameMid = engineLevel >= 4 ? '#FDE047' : '#7DD3FC';
  const flameInner = '#FFFFFF';

  ctx.save();
  if (shadowOffsetY > 0) {
    ctx.save();
    ctx.translate(Math.round(x), Math.round(y + shadowOffsetY));
    ctx.rotate(angle);
    const shScale = (shadowOffsetY > 10 ? 0.8 : 1.0) * tierScale;
    ctx.scale(shScale, shScale);
    ctx.fillStyle = shadowOffsetY > 10 ? 'rgba(0,0,0,0.28)' : 'rgba(0,0,0,0.46)';
    const sw = 20 + tier * 5;
    const sh = 16 + tier * 5;
    ctx.fillRect(-Math.floor(sw / 2), -Math.floor(sh / 2), sw, sh);
    ctx.restore();
  }

  ctx.translate(Math.round(x), Math.round(y));
  ctx.rotate(angle);
  ctx.scale(tierScale, tierScale);

  const fLen = thrusting ? 7 + engineLevel * 2 + Math.floor(Math.random() * 5) : 0;

  const drawThrusterFlame = (tx: number, ty: number, h: number) => {
    if (!thrusting) return;
    ctx.fillStyle = flameOuter;
    ctx.fillRect(tx - fLen, ty, fLen, h);
    ctx.fillStyle = flameMid;
    const mid = Math.max(2, Math.floor(fLen * 0.68));
    ctx.fillRect(tx - mid, ty + (h > 2 ? 1 : 0), mid, Math.max(1, h - (h > 2 ? 2 : 0)));
    ctx.fillStyle = flameInner;
    const core = Math.max(2, Math.floor(fLen * 0.35));
    ctx.fillRect(tx - core, ty + Math.floor(h / 2), core, 1);
  };

  if (tier === 1) {
    // TIER 1: Sonda Pioneira Mk.I (outlined compact scout pod)
    drawThrusterFlame(-11, -2, 4);
    ctx.fillStyle = outline;
    ctx.fillRect(-12, -4, 4, 8);
    ctx.fillRect(-10, -10, 9, 20);
    ctx.fillRect(-9, -6, 21, 12);
    ctx.fillRect(10, -3, 3, 6);

    ctx.fillStyle = paint.trim;
    ctx.fillRect(-9, -9, 7, 18);
    ctx.fillStyle = paint.hull;
    ctx.fillRect(-8, -5, 17, 10);
    ctx.fillStyle = paint.hullLight;
    ctx.fillRect(-6, -4, 15, 7);
    // Panel seam groove
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.fillRect(-3, -4, 1, 8);
    ctx.fillStyle = paint.accent;
    ctx.fillRect(-7, -8, 5, 2);
    ctx.fillRect(-7, 6, 5, 2);
    ctx.fillRect(8, -2, 4, 4);
    // Thruster housing
    ctx.fillStyle = '#334155';
    ctx.fillRect(-11, -3, 3, 6);
    ctx.fillStyle = '#64748B';
    ctx.fillRect(-10, -2, 2, 4);
    // Canopy glass
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(-1, -4, 8, 8);
    ctx.fillStyle = paint.cockpit;
    ctx.fillRect(0, -3, 6, 6);
    ctx.fillStyle = '#E0F2FE';
    ctx.fillRect(2, -2, 3, 2);
    // Wingtip nav lights
    if (blinkOn) {
      ctx.fillStyle = '#EF4444';
      ctx.fillRect(-6, -9, 1, 1);
      ctx.fillStyle = '#22C55E';
      ctx.fillRect(-6, 8, 1, 1);
    }
  } else if (tier === 2) {
    // TIER 2: Caça Estelar Mk.II
    drawThrusterFlame(-14, -6, 3);
    drawThrusterFlame(-14, 3, 3);
    ctx.fillStyle = outline;
    ctx.fillRect(-15, -8, 5, 6);
    ctx.fillRect(-15, 2, 5, 6);
    ctx.fillRect(-12, -14, 12, 28);
    ctx.fillRect(-13, -6, 28, 12);
    ctx.fillRect(14, -3, 4, 6);

    ctx.fillStyle = paint.trim;
    ctx.fillRect(-11, -13, 10, 26);
    ctx.fillStyle = paint.hull;
    ctx.fillRect(-9, -12, 8, 24);
    ctx.fillStyle = paint.accent;
    ctx.fillRect(-7, -11, 4, 4);
    ctx.fillRect(-7, 7, 4, 4);
    // Twin laser cannons
    ctx.fillStyle = '#94A3B8';
    ctx.fillRect(-2, -12, 7, 2);
    ctx.fillRect(-2, 10, 7, 2);
    ctx.fillStyle = '#38BDF8';
    ctx.fillRect(4, -12, 2, 2);
    ctx.fillRect(4, 10, 2, 2);

    ctx.fillStyle = paint.hull;
    ctx.fillRect(-12, -5, 23, 10);
    ctx.fillStyle = paint.hullLight;
    ctx.fillRect(-10, -4, 24, 7);
    ctx.fillRect(14, -2, 3, 4);
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.fillRect(-5, -4, 1, 8);
    ctx.fillRect(0, -4, 1, 8);
    ctx.fillStyle = paint.accent;
    ctx.fillRect(11, -3, 3, 6);

    ctx.fillStyle = '#1E293B';
    ctx.fillRect(-14, -7, 4, 4);
    ctx.fillRect(-14, 3, 4, 4);

    ctx.fillStyle = '#0F172A';
    ctx.fillRect(0, -4, 10, 8);
    ctx.fillStyle = paint.cockpit;
    ctx.fillRect(1, -3, 8, 6);
    ctx.fillStyle = '#E0F2FE';
    ctx.fillRect(3, -2, 4, 2);
    if (blinkOn) {
      ctx.fillStyle = '#EF4444';
      ctx.fillRect(-8, -13, 2, 1);
      ctx.fillStyle = '#22C55E';
      ctx.fillRect(-8, 12, 2, 1);
    }
  } else if (tier === 3) {
    // TIER 3: Corveta Exploradora Mk.III
    drawThrusterFlame(-17, -8, 4);
    drawThrusterFlame(-17, 4, 4);
    ctx.fillStyle = outline;
    ctx.fillRect(-18, -10, 6, 7);
    ctx.fillRect(-18, 3, 6, 7);
    ctx.fillRect(-15, -18, 16, 36);
    ctx.fillRect(-15, -7, 36, 14);

    ctx.fillStyle = paint.trim;
    ctx.fillRect(-14, -17, 14, 34);
    ctx.fillStyle = paint.hull;
    ctx.fillRect(-12, -15, 11, 30);
    ctx.fillRect(-4, -11, 10, 22);
    ctx.fillStyle = paint.accent;
    ctx.fillRect(-10, -16, 8, 3);
    ctx.fillRect(-10, 13, 8, 3);
    ctx.fillRect(-2, -11, 4, 3);
    ctx.fillRect(-2, 8, 4, 3);
    ctx.fillStyle = '#E2E8F0';
    ctx.fillRect(4, -12, 8, 2);
    ctx.fillRect(4, 10, 8, 2);
    ctx.fillStyle = '#38BDF8';
    ctx.fillRect(11, -12, 2, 2);
    ctx.fillRect(11, 10, 2, 2);

    ctx.fillStyle = paint.hullLight;
    ctx.fillRect(-14, -6, 28, 12);
    ctx.fillRect(14, -4, 6, 8);
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.fillRect(-7, -6, 1, 12);
    ctx.fillRect(1, -6, 1, 12);
    ctx.fillStyle = paint.accent;
    ctx.fillRect(16, -2, 4, 4);
    // Mid reactor glow
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(-10, -3, 6, 6);
    ctx.fillStyle = '#38BDF8';
    ctx.fillRect(-8, -1, 2, 2);

    ctx.fillStyle = '#1E293B';
    ctx.fillRect(-17, -9, 5, 5);
    ctx.fillRect(-17, 4, 5, 5);

    ctx.fillStyle = '#0F172A';
    ctx.fillRect(2, -5, 11, 10);
    ctx.fillStyle = paint.cockpit;
    ctx.fillRect(3, -4, 9, 8);
    ctx.fillStyle = '#E0F2FE';
    ctx.fillRect(6, -3, 4, 3);
    if (blinkOn) {
      ctx.fillStyle = '#EF4444';
      ctx.fillRect(-10, -17, 2, 1);
      ctx.fillStyle = '#22C55E';
      ctx.fillRect(-10, 16, 2, 1);
    }
  } else if (tier === 4) {
    // TIER 4: Fragata Orbital Mk.IV
    drawThrusterFlame(-20, -10, 4);
    drawThrusterFlame(-21, -2, 4);
    drawThrusterFlame(-20, 6, 4);
    ctx.fillStyle = outline;
    ctx.fillRect(-22, -12, 7, 24);
    ctx.fillRect(-17, -21, 20, 42);
    ctx.fillRect(-18, -8, 42, 16);
    ctx.fillRect(-1, -15, 21, 7);
    ctx.fillRect(-1, 8, 21, 7);

    ctx.fillStyle = paint.trim;
    ctx.fillRect(-16, -20, 18, 40);
    ctx.fillStyle = paint.hull;
    ctx.fillRect(-14, -18, 16, 36);
    ctx.fillStyle = paint.hullLight;
    ctx.fillRect(0, -14, 18, 5);
    ctx.fillRect(0, 9, 18, 5);
    ctx.fillStyle = paint.accent;
    ctx.fillRect(14, -14, 5, 5);
    ctx.fillRect(14, 9, 5, 5);
    ctx.fillRect(-11, -19, 10, 3);
    ctx.fillRect(-11, 16, 10, 3);
    ctx.fillStyle = paint.hullLight;
    ctx.fillRect(-17, -7, 36, 14);
    ctx.fillRect(19, -4, 4, 8);
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.fillRect(-1, -7, 1, 14);
    ctx.fillRect(16, -7, 1, 14);

    ctx.fillStyle = '#0F172A';
    ctx.fillRect(-10, -4, 8, 8);
    ctx.fillStyle = '#38BDF8';
    ctx.fillRect(-8, -2, 4, 4);
    ctx.fillStyle = '#E0F2FE';
    ctx.fillRect(-7, -1, 2, 2);

    ctx.fillStyle = '#1E293B';
    ctx.fillRect(-20, -11, 5, 5);
    ctx.fillRect(-21, -3, 5, 6);
    ctx.fillRect(-20, 6, 5, 5);

    ctx.fillStyle = '#0F172A';
    ctx.fillRect(4, -6, 12, 12);
    ctx.fillStyle = paint.cockpit;
    ctx.fillRect(5, -5, 10, 10);
    ctx.fillStyle = '#E0F2FE';
    ctx.fillRect(8, -4, 5, 3);
    if (blinkOn) {
      ctx.fillStyle = '#EF4444';
      ctx.fillRect(-12, -20, 2, 2);
      ctx.fillStyle = '#22C55E';
      ctx.fillRect(-12, 18, 2, 2);
    }
  } else {
    // TIER 5: Cruzador Estelar Mk.V
    drawThrusterFlame(-24, -14, 4);
    drawThrusterFlame(-25, -6, 4);
    drawThrusterFlame(-25, 2, 4);
    drawThrusterFlame(-24, 10, 4);
    ctx.fillStyle = outline;
    ctx.fillRect(-26, -16, 8, 32);
    ctx.fillRect(-21, -24, 26, 48);
    ctx.fillRect(-22, -9, 51, 18);
    ctx.fillRect(-5, -18, 28, 9);
    ctx.fillRect(-5, 9, 28, 9);

    ctx.fillStyle = paint.trim;
    ctx.fillRect(-20, -23, 24, 46);
    ctx.fillStyle = paint.hull;
    ctx.fillRect(-18, -21, 22, 42);
    ctx.fillStyle = paint.hullLight;
    ctx.fillRect(-4, -17, 25, 7);
    ctx.fillRect(-4, 10, 25, 7);
    ctx.fillStyle = paint.accent;
    ctx.fillRect(16, -17, 6, 7);
    ctx.fillRect(16, 10, 6, 7);
    ctx.fillRect(-15, -22, 14, 3);
    ctx.fillRect(-15, 19, 14, 3);
    ctx.fillStyle = '#E2E8F0';
    ctx.fillRect(21, -15, 5, 2);
    ctx.fillRect(21, -12, 4, 2);
    ctx.fillRect(21, 10, 4, 2);
    ctx.fillRect(21, 13, 5, 2);
    ctx.fillStyle = paint.hullLight;
    ctx.fillRect(-21, -8, 44, 16);
    ctx.fillRect(23, -5, 5, 10);
    ctx.fillStyle = paint.accent;
    ctx.fillRect(22, -3, 4, 6);

    ctx.fillStyle = '#0F172A';
    ctx.fillRect(-13, -6, 12, 12);
    ctx.fillStyle = '#38BDF8';
    ctx.fillRect(-11, -4, 8, 8);
    ctx.fillStyle = '#F0F9FF';
    ctx.fillRect(-9, -2, 4, 4);

    ctx.fillStyle = '#1E293B';
    ctx.fillRect(-24, -15, 5, 5);
    ctx.fillRect(-25, -7, 5, 5);
    ctx.fillRect(-25, 2, 5, 5);
    ctx.fillRect(-24, 10, 5, 5);

    ctx.fillStyle = '#0F172A';
    ctx.fillRect(5, -7, 14, 14);
    ctx.fillStyle = paint.cockpit;
    ctx.fillRect(6, -6, 12, 12);
    ctx.fillStyle = '#E0F2FE';
    ctx.fillRect(10, -5, 6, 4);
    if (blinkOn) {
      ctx.fillStyle = '#EF4444';
      ctx.fillRect(-16, -23, 2, 2);
      ctx.fillStyle = '#22C55E';
      ctx.fillRect(-16, 21, 2, 2);
    }
  }

  // Atmospheric Reentry Blazing Plasma Bow-Shock!
  if (reentryIntensity > 0.05) {
    const frontX = 11 + tier * 3.5;
    const spanY = 9 + tier * 3.5;
    ctx.globalAlpha = Math.min(0.92, reentryIntensity);
    ctx.fillStyle = '#EA580C';
    ctx.fillRect(frontX - 2, -spanY - 2, 5, (spanY + 2) * 2);
    ctx.fillRect(frontX + 2, -spanY + 1, 3, (spanY - 1) * 2);
    ctx.fillStyle = '#FACC15';
    ctx.fillRect(frontX, -spanY + 1, 3, (spanY - 1) * 2);
    ctx.fillStyle = '#FEF9C3';
    ctx.fillRect(frontX + 1, -Math.floor(spanY * 0.6), 2, Math.floor(spanY * 1.2));
    // Sweeping plasma licks along wingtips
    ctx.fillStyle = '#FB923C';
    ctx.fillRect(frontX - 10, -spanY - 3, 10, 2);
    ctx.fillRect(frontX - 10, spanY + 1, 10, 2);
    ctx.globalAlpha = 1;
  }

  ctx.restore();
}

export function drawSpacePiratePixel(
  ctx: CanvasRenderingContext2D,
  pirate: SpacePirate,
  x: number,
  y: number
) {
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  ctx.rotate(pirate.angle);

  const flash = pirate.hitFlash > 0;
  ctx.fillStyle = '#090D16';
  ctx.fillRect(-10, -11, 12, 22);
  ctx.fillRect(-7, -5, 20, 10);
  ctx.fillStyle = flash ? '#FFFFFF' : '#7F1D1D';
  ctx.fillRect(-8, -10, 9, 20);
  ctx.fillStyle = flash ? '#FFFFFF' : '#DC2626';
  ctx.fillRect(-6, -4, 16, 8);
  ctx.fillRect(8, -2, 4, 4);
  ctx.fillStyle = '#FDE047';
  ctx.fillRect(0, -2, 5, 4);
  ctx.fillStyle = '#F97316';
  ctx.fillRect(-13, -2, 5, 4);

  ctx.restore();

  const ratio = Math.max(0, pirate.hp / pirate.maxHp);
  ctx.fillStyle = '#070A14';
  ctx.fillRect(Math.round(x) - 9, Math.round(y) - 16, 18, 3);
  ctx.fillStyle = '#EF4444';
  ctx.fillRect(Math.round(x) - 8, Math.round(y) - 15, Math.round(16 * ratio), 1);
}

export function drawSpaceAnomalyPixel(
  ctx: CanvasRenderingContext2D,
  anomaly: SpaceAnomaly,
  x: number,
  y: number,
  time: number
) {
  const px = Math.round(x);
  const py = Math.round(y);

  if (anomaly.kind === 'freighter') {
    ctx.fillStyle = '#090D16';
    ctx.fillRect(px - 23, py - 10, 46, 20);
    ctx.fillStyle = '#1E293B';
    ctx.fillRect(px - 22, py - 9, 44, 18);
    ctx.fillStyle = '#475569';
    ctx.fillRect(px - 19, py - 7, 16, 14);
    ctx.fillRect(px + 2, py - 6, 18, 12);
    ctx.fillStyle = '#64748B';
    ctx.fillRect(px - 18, py - 6, 14, 3);
    ctx.fillRect(px + 3, py - 5, 16, 2);
    ctx.fillStyle = '#090D16';
    ctx.fillRect(px - 3, py - 9, 5, 18);
    ctx.fillStyle = anomaly.looted ? '#475569' : '#F59E0B';
    ctx.globalAlpha = anomaly.looted ? 0.5 : 0.65 + Math.sin(time * 4) * 0.35;
    ctx.fillRect(px - 12, py - 3, 4, 6);
    ctx.fillRect(px + 10, py - 2, 4, 4);
    ctx.globalAlpha = 1;
  } else {
    const pulse = 0.5 + Math.sin(time * 3.5) * 0.45;
    ctx.fillStyle = '#090D16';
    ctx.fillRect(px - 7, py - 13, 14, 26);
    ctx.fillRect(px - 13, py - 6, 26, 12);
    ctx.fillStyle = '#334155';
    ctx.fillRect(px - 6, py - 12, 12, 24);
    ctx.fillRect(px - 12, py - 5, 24, 10);
    ctx.fillStyle = '#64748B';
    ctx.fillRect(px - 5, py - 11, 10, 2);
    ctx.fillStyle = anomaly.looted ? '#475569' : '#38BDF8';
    ctx.globalAlpha = anomaly.looted ? 0.4 : pulse;
    ctx.fillRect(px - 4, py - 4, 8, 8);
    ctx.fillStyle = '#E0F2FE';
    ctx.fillRect(px - 2, py - 2, 4, 4);
    ctx.globalAlpha = 1;
  }

  ctx.fillStyle = anomaly.looted ? '#64748B' : '#FDE047';
  ctx.font = '6px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(anomaly.looted ? 'SAQUEADO' : anomaly.name.toUpperCase(), px, py + 20);
}

// =========================================================
// UPGRADED BIOME FLORA, MINERALS, CRYSTALS, CAVES & DUNGEONS
// =========================================================
export function drawPropPixel(
  ctx: CanvasRenderingContext2D,
  biome: BiomeType,
  palette: PlanetData['palette'],
  kind: PropKind,
  variant: number,
  x: number,
  y: number,
  hitFlash: number,
  time: number,
  scanned: boolean,
  opened = false,
  windStrength = 1
) {
  const px = Math.round(x);
  const py = Math.round(y);
  const shakeX = hitFlash > 0 ? Math.round(Math.sin(time * 55) * 1.5) : 0;
  const outline = '#090D16';

  if (kind === 'caveEntrance') {
    ctx.fillStyle = 'rgba(0,0,0,0.42)';
    ctx.fillRect(px - 13, py + 2, 26, 6);
    // Outlined natural rock cavern arch
    ctx.fillStyle = outline;
    ctx.fillRect(px - 12, py - 10, 24, 14);
    ctx.fillRect(px - 9, py - 14, 18, 5);
    ctx.fillStyle = palette.cliffFaceDark;
    ctx.fillRect(px - 11, py - 9, 22, 12);
    ctx.fillStyle = palette.cliffFace;
    ctx.fillRect(px - 10, py - 10, 20, 10);
    ctx.fillRect(px - 8, py - 13, 16, 4);
    ctx.fillStyle = palette.cliffTop;
    ctx.fillRect(px - 7, py - 13, 14, 2);
    // Deep dark tunnel void + stalactites
    ctx.fillStyle = '#05070E';
    ctx.fillRect(px - 6, py - 6, 12, 9);
    ctx.fillRect(px - 5, py - 9, 10, 3);
    ctx.fillStyle = palette.cliffFace;
    ctx.fillRect(px - 4, py - 9, 2, 3);
    ctx.fillRect(px + 2, py - 9, 2, 2);
    // Pulsing underground crystal beacons
    const glow = 0.65 + Math.sin(time * 3.5) * 0.35;
    ctx.globalAlpha = glow;
    ctx.fillStyle = palette.mineralGlow;
    ctx.fillRect(px - 8, py - 4, 2, 3);
    ctx.fillRect(px + 6, py - 3, 2, 3);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(px - 8, py - 4, 1, 1);
    ctx.globalAlpha = 1;
    return;
  }

  if (kind === 'dungeonEntrance') {
    ctx.fillStyle = 'rgba(0,0,0,0.48)';
    ctx.fillRect(px - 15, py + 3, 30, 6);
    ctx.fillStyle = outline;
    ctx.fillRect(px - 13, py - 19, 26, 23);
    ctx.fillStyle = '#475569';
    ctx.fillRect(px - 11, py + 1, 22, 3);
    ctx.fillStyle = '#334155';
    ctx.fillRect(px - 12, py - 16, 5, 18);
    ctx.fillRect(px + 7, py - 16, 5, 18);
    ctx.fillRect(px - 12, py - 18, 24, 5);
    ctx.fillStyle = '#64748B';
    ctx.fillRect(px - 11, py - 18, 22, 2);
    ctx.fillRect(px - 11, py - 15, 2, 16);
    ctx.fillRect(px + 8, py - 15, 2, 16);
    // Swirling arcane portal
    ctx.fillStyle = '#070B16';
    ctx.fillRect(px - 7, py - 13, 14, 14);
    const pulse = 0.55 + Math.sin(time * 4) * 0.35;
    ctx.fillStyle = '#F59E0B';
    ctx.globalAlpha = pulse;
    ctx.fillRect(px - 10, py - 12, 1, 8);
    ctx.fillRect(px + 9, py - 12, 1, 8);
    ctx.fillRect(px - 2, py - 17, 4, 2);
    ctx.fillStyle = '#0284C7';
    ctx.fillRect(px - 5, py - 11, 10, 11);
    ctx.fillStyle = '#38BDF8';
    ctx.fillRect(px - 3, py - 9, 6, 7);
    ctx.fillStyle = '#E0F2FE';
    ctx.fillRect(px - 1, py - 7 + Math.round(Math.sin(time * 5)), 2, 3);
    ctx.globalAlpha = 1;
    return;
  }

  if (kind === 'chest') {
    ctx.fillStyle = 'rgba(0,0,0,0.42)';
    ctx.fillRect(px - 8, py + 2, 16, 4);
    const gold = variant === 1;
    ctx.fillStyle = outline;
    ctx.fillRect(px - 7, py - 7, 14, 11);
    ctx.fillStyle = opened ? '#334155' : gold ? '#B45309' : '#0369A1';
    ctx.fillRect(px - 6, py - 5, 12, 8);
    ctx.fillStyle = opened ? '#1E293B' : gold ? '#F59E0B' : '#0EA5E9';
    ctx.fillRect(px - 6, py - 6, 12, 3);
    ctx.fillStyle = opened ? '#475569' : gold ? '#FEF08A' : '#BAE6FD';
    ctx.fillRect(px - 5, py - 6, 10, 1);
    ctx.fillRect(px - 1, py - 3, 2, 3);
    if (!opened) {
      ctx.fillStyle = '#FFFFFF';
      ctx.globalAlpha = 0.5 + Math.sin(time * 5) * 0.45;
      ctx.fillRect(px - 4, py - 9, 2, 2);
      ctx.fillRect(px + 3, py - 8, 1, 1);
      ctx.globalAlpha = 1;
    }
    return;
  }

  // Ground shadow for flora/minerals/crystals/monoliths
  ctx.fillStyle = 'rgba(0,0,0,0.34)';
  ctx.fillRect(px - 7, py + 1, 14, 4);

  if (kind === 'flora') {
    const sway = Math.round(Math.sin(time * (1.8 + windStrength * 1.4) + px * 0.1) * (0.65 * windStrength));
    const prim = hitFlash > 0 ? '#FFFFFF' : palette.floraPrimary;
    const sec = hitFlash > 0 ? '#FFFFFF' : palette.floraSecondary;
    const trunk = palette.floraTrunk;

    if (biome === 'desert') {
      if (variant === 0) {
        // Outlined tall ribbed saguaro cactus with golden bloom
        ctx.fillStyle = outline;
        ctx.fillRect(px - 3 + shakeX, py - 14, 6, 17);
        ctx.fillRect(px - 8 + shakeX, py - 12, 5, 7);
        ctx.fillRect(px + 3 + shakeX, py - 10, 5, 7);
        ctx.fillStyle = prim;
        ctx.fillRect(px - 2 + shakeX, py - 13, 4, 15);
        ctx.fillRect(px - 7 + shakeX, py - 11, 3, 5);
        ctx.fillRect(px - 4 + shakeX, py - 8, 2, 2);
        ctx.fillRect(px + 4 + shakeX, py - 9, 3, 5);
        ctx.fillRect(px + 2 + shakeX, py - 6, 2, 2);
        ctx.fillStyle = sec;
        ctx.fillRect(px - 1 + shakeX, py - 12, 1, 12);
        ctx.fillStyle = '#F59E0B';
        ctx.fillRect(px - 1 + shakeX, py - 15, 2, 2);
      } else if (variant === 1) {
        // Spiky desert agave rosette
        ctx.fillStyle = outline;
        ctx.fillRect(px - 8 + shakeX, py - 6, 16, 9);
        ctx.fillStyle = prim;
        ctx.fillRect(px - 7 + shakeX, py - 4, 14, 5);
        ctx.fillRect(px - 5 + shakeX, py - 8, 10, 6);
        ctx.fillRect(px - 2 + shakeX, py - 11, 4, 5);
        ctx.fillStyle = sec;
        ctx.fillRect(px - 5 + shakeX, py - 7, 2, 4);
        ctx.fillRect(px + 3 + shakeX, py - 7, 2, 4);
        ctx.fillRect(px - 1 + shakeX, py - 10, 2, 5);
      } else {
        // Petrified sun-coral shrub
        ctx.fillStyle = outline;
        ctx.fillRect(px - 5 + shakeX, py - 10, 10, 13);
        ctx.fillStyle = trunk;
        ctx.fillRect(px - 2 + shakeX, py - 5, 4, 7);
        ctx.fillStyle = prim;
        ctx.fillRect(px - 4 + sway + shakeX, py - 9, 8, 5);
        ctx.fillStyle = '#FDE047';
        ctx.fillRect(px - 3 + sway + shakeX, py - 10, 2, 2);
        ctx.fillRect(px + 2 + sway + shakeX, py - 8, 2, 2);
      }
    } else if (biome === 'toxic') {
      if (variant === 0) {
        // Giant spotted luminescent mushroom
        ctx.fillStyle = outline;
        ctx.fillRect(px - 3 + shakeX, py - 6, 6, 9);
        ctx.fillRect(px - 9 + sway + shakeX, py - 14, 18, 9);
        ctx.fillRect(px - 6 + sway + shakeX, py - 16, 12, 3);
        ctx.fillStyle = trunk;
        ctx.fillRect(px - 2 + shakeX, py - 6, 4, 8);
        ctx.fillStyle = prim;
        ctx.fillRect(px - 8 + sway + shakeX, py - 13, 16, 7);
        ctx.fillRect(px - 5 + sway + shakeX, py - 15, 10, 3);
        ctx.fillStyle = sec;
        ctx.fillRect(px - 5 + sway + shakeX, py - 12, 3, 2);
        ctx.fillRect(px + 2 + sway + shakeX, py - 11, 3, 2);
        ctx.fillRect(px - 1 + sway + shakeX, py - 14, 2, 2);
      } else {
        // Bulbous glowing spore stalks
        ctx.fillStyle = outline;
        ctx.fillRect(px - 6 + shakeX, py - 11, 12, 14);
        ctx.fillStyle = trunk;
        ctx.fillRect(px - 4 + shakeX, py - 7, 2, 9);
        ctx.fillRect(px + 1 + shakeX, py - 9, 2, 11);
        ctx.fillStyle = prim;
        ctx.fillRect(px - 5 + sway + shakeX, py - 10, 4, 4);
        ctx.fillRect(px + 0 + sway + shakeX, py - 13, 5, 5);
        ctx.fillStyle = sec;
        ctx.fillRect(px + 1 + sway + shakeX, py - 12, 2, 2);
        ctx.fillRect(px - 4 + sway + shakeX, py - 9, 2, 1);
      }
    } else if (biome === 'frozen') {
      // Snow-laden crystalline pine & frost-fern
      ctx.fillStyle = outline;
      ctx.fillRect(px - 3 + shakeX, py - 3, 6, 6);
      ctx.fillRect(px - 8 + shakeX, py - 10, 16, 8);
      ctx.fillRect(px - 6 + shakeX, py - 15, 12, 7);
      ctx.fillRect(px - 4 + shakeX, py - 18, 8, 4);
      ctx.fillStyle = trunk;
      ctx.fillRect(px - 2 + shakeX, py - 3, 4, 5);
      ctx.fillStyle = prim;
      ctx.fillRect(px - 7 + shakeX, py - 9, 14, 6);
      ctx.fillRect(px - 5 + shakeX, py - 14, 10, 6);
      ctx.fillRect(px - 3 + shakeX, py - 17, 6, 4);
      // Frost snow caps
      ctx.fillStyle = sec;
      ctx.fillRect(px - 6 + shakeX, py - 9, 12, 2);
      ctx.fillRect(px - 4 + shakeX, py - 14, 8, 2);
      ctx.fillRect(px - 2 + shakeX, py - 17, 4, 2);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(px - 1 + shakeX, py - 17, 2, 1);
    } else if (biome === 'volcanic') {
      // Obsidian magma-veined tree / ember-fern
      ctx.fillStyle = outline;
      ctx.fillRect(px - 3 + shakeX, py - 7, 6, 10);
      ctx.fillRect(px - 8 + sway + shakeX, py - 15, 16, 9);
      ctx.fillStyle = trunk;
      ctx.fillRect(px - 2 + shakeX, py - 7, 4, 9);
      ctx.fillStyle = '#3F2E36';
      ctx.fillRect(px - 7 + sway + shakeX, py - 14, 14, 7);
      ctx.fillStyle = prim;
      ctx.fillRect(px - 5 + sway + shakeX, py - 13, 10, 4);
      ctx.fillRect(px - 1 + shakeX, py - 6, 2, 6);
      ctx.fillStyle = sec;
      ctx.fillRect(px - 3 + sway + shakeX, py - 12, 3, 2);
      ctx.fillRect(px + 2 + sway + shakeX, py - 11, 2, 2);
    } else if (biome === 'crystalline') {
      const glint = Math.sin(time * 4 + px) > 0.3;
      ctx.fillStyle = outline;
      ctx.fillRect(px - 3 + shakeX, py - 5, 6, 8);
      ctx.fillRect(px - 7 + shakeX, py - 15, 14, 11);
      ctx.fillRect(px - 4 + shakeX, py - 18, 8, 4);
      ctx.fillStyle = trunk;
      ctx.fillRect(px - 2 + shakeX, py - 5, 4, 7);
      ctx.fillStyle = prim;
      ctx.fillRect(px - 6 + shakeX, py - 14, 12, 9);
      ctx.fillRect(px - 3 + shakeX, py - 17, 6, 4);
      ctx.fillStyle = sec;
      ctx.fillRect(px - 4 + shakeX, py - 13, 3, 6);
      ctx.fillRect(px - 2 + shakeX, py - 16, 2, 3);
      if (glint) {
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(px - 3 + shakeX, py - 14, 2, 2);
      }
    } else if (biome === 'anomalous') {
      // Floating geometric golden-obsidian hex tree!
      const lev = Math.round(Math.sin(time * 3 + px * 0.2) * 1.5);
      ctx.fillStyle = outline;
      ctx.fillRect(px - 3 + shakeX, py - 5, 6, 8);
      ctx.fillRect(px - 7 + shakeX, py - 17 + lev, 14, 10);
      ctx.fillStyle = trunk;
      ctx.fillRect(px - 2 + shakeX, py - 5, 4, 7);
      ctx.fillStyle = '#1E293B';
      ctx.fillRect(px - 6 + shakeX, py - 16 + lev, 12, 8);
      ctx.fillStyle = prim;
      ctx.fillRect(px - 5 + shakeX, py - 15 + lev, 10, 2);
      ctx.fillRect(px - 5 + shakeX, py - 10 + lev, 10, 2);
      ctx.fillStyle = sec;
      ctx.fillRect(px - 2 + shakeX, py - 13 + lev, 4, 3);
    } else {
      // Lush & Oceanic: 3 detailed alien tree/palm/blossom variants!
      ctx.fillStyle = outline;
      ctx.fillRect(px - 3 + shakeX, py - 6, 6, 9);
      if (variant === 0) {
        // Tall layered alien canopy tree with glowing fruits
        ctx.fillRect(px - 9 + sway + shakeX, py - 15, 18, 10);
        ctx.fillRect(px - 6 + sway + shakeX, py - 18, 12, 4);
        ctx.fillStyle = trunk;
        ctx.fillRect(px - 2 + shakeX, py - 6, 4, 8);
        ctx.fillStyle = 'rgba(0,0,0,0.22)';
        ctx.fillRect(px + 1 + shakeX, py - 6, 1, 8);
        ctx.fillStyle = prim;
        ctx.fillRect(px - 8 + sway + shakeX, py - 14, 16, 8);
        ctx.fillRect(px - 5 + sway + shakeX, py - 17, 10, 4);
        ctx.fillStyle = sec;
        ctx.fillRect(px - 6 + sway + shakeX, py - 16, 5, 3);
        ctx.fillRect(px + 1 + sway + shakeX, py - 13, 4, 2);
        // Glowing alien blossom fruits
        ctx.fillStyle = '#FDE047';
        ctx.fillRect(px - 5 + sway + shakeX, py - 10, 2, 2);
        ctx.fillRect(px + 4 + sway + shakeX, py - 11, 2, 2);
      } else if (variant === 1) {
        // Curved palm / coral-frond tree
        ctx.fillRect(px - 8 + sway + shakeX, py - 14, 16, 7);
        ctx.fillStyle = trunk;
        ctx.fillRect(px - 2 + shakeX, py - 8, 3, 10);
        ctx.fillStyle = prim;
        ctx.fillRect(px - 7 + sway + shakeX, py - 13, 14, 5);
        ctx.fillRect(px - 9 + sway + shakeX, py - 11, 4, 3);
        ctx.fillRect(px + 5 + sway + shakeX, py - 11, 4, 3);
        ctx.fillStyle = sec;
        ctx.fillRect(px - 5 + sway + shakeX, py - 14, 10, 2);
      } else {
        // Bioluminescent twin-bulb fern bush
        ctx.fillRect(px - 7 + sway + shakeX, py - 11, 14, 10);
        ctx.fillStyle = prim;
        ctx.fillRect(px - 6 + sway + shakeX, py - 10, 12, 8);
        ctx.fillStyle = sec;
        ctx.fillRect(px - 4 + sway + shakeX, py - 9, 3, 3);
        ctx.fillRect(px + 2 + sway + shakeX, py - 8, 3, 3);
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(px - 3 + sway + shakeX, py - 9, 1, 1);
      }
    }
  } else if (kind === 'mineral') {
    ctx.fillStyle = outline;
    ctx.fillRect(px - 7 + shakeX, py - 6, 14, 10);
    ctx.fillRect(px - 5 + shakeX, py - 9, 10, 4);
    ctx.fillStyle = hitFlash > 0 ? '#FFFFFF' : palette.mineralPrimary;
    ctx.fillRect(px - 6 + shakeX, py - 5, 12, 8);
    ctx.fillRect(px - 4 + shakeX, py - 8, 8, 4);
    // Rock shading + highlight bevel
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.fillRect(px - 4 + shakeX, py - 8, 6, 2);
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.fillRect(px - 6 + shakeX, py + 1, 12, 2);
    ctx.fillRect(px + 2 + shakeX, py - 5, 4, 6);
    // Gleaming ore veins
    ctx.fillStyle = palette.mineralGlow;
    ctx.fillRect(px - 4 + shakeX, py - 5, 2, 2);
    ctx.fillRect(px + 1 + shakeX, py - 3, 2, 2);
    ctx.fillRect(px - 1 + shakeX, py - 1, 2, 1);
  } else if (kind === 'crystal') {
    const pulse = 0.8 + Math.sin(time * 4 + px) * 0.2;
    ctx.fillStyle = outline;
    ctx.fillRect(px - 7 + shakeX, py - 8, 14, 11);
    ctx.fillRect(px - 3 + shakeX, py - 15, 6, 17);
    ctx.globalAlpha = pulse;
    ctx.fillStyle = hitFlash > 0 ? '#FFFFFF' : palette.mineralGlow;
    ctx.fillRect(px - 2 + shakeX, py - 12, 4, 15);
    ctx.fillRect(px - 1 + shakeX, py - 14, 2, 2);
    ctx.fillRect(px - 6 + shakeX, py - 7, 3, 10);
    ctx.fillRect(px + 3 + shakeX, py - 8, 3, 11);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(px - 1 + shakeX, py - 12, 1, 8);
    ctx.fillRect(px - 5 + shakeX, py - 6, 1, 4);
    ctx.globalAlpha = 1;
  } else if (kind === 'monolith') {
    const hover = Math.round(Math.sin(time * 2.5) * 2);
    // Ground rune ring
    ctx.fillStyle = scanned ? 'rgba(52, 211, 153, 0.3)' : 'rgba(245, 158, 11, 0.3)';
    ctx.fillRect(px - 8, py + 1, 16, 4);
    ctx.fillStyle = outline;
    ctx.fillRect(px - 6, py - 24 + hover, 12, 24);
    ctx.fillStyle = '#1E293B';
    ctx.fillRect(px - 5, py - 22 + hover, 10, 21);
    ctx.fillStyle = '#334155';
    ctx.fillRect(px - 4, py - 23 + hover, 8, 2);
    ctx.fillRect(px - 4, py - 21 + hover, 3, 19);
    ctx.fillStyle = scanned ? '#34D399' : '#F59E0B';
    ctx.fillRect(px - 1, py - 18 + hover, 2, 2);
    ctx.fillRect(px - 1, py - 14 + hover, 2, 5);
    ctx.fillRect(px - 1, py - 7 + hover, 2, 2);
    // Orbiting energy speck
    const orbX = Math.round(Math.cos(time * 2.6) * 8);
    ctx.fillStyle = scanned ? '#6EE7B7' : '#FDE047';
    ctx.fillRect(px + orbX, py - 13 + hover, 2, 2);
  }
}

// =========================================================
// UPGRADED PROCEDURAL PIXEL-ART CREATURES & MONSTERS
// =========================================================
export function drawMobBlueprintPreview(
  ctx: CanvasRenderingContext2D,
  bp: MobBlueprint,
  x: number,
  y: number,
  time: number,
  silhouetteOnly = false,
  scaleMult = 1
) {
  const fakeMob: MobEntity = {
    id: bp.id,
    blueprint: bp,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    hp: bp.maxHp,
    maxHp: bp.maxHp,
    dir: 0,
    animTimer: time,
    aiTimer: 1,
    attackCooldown: 0,
    hitFlash: 0,
    aiState: 'idle',
    scanned: !silhouetteOnly,
  };
  drawProceduralMobPixel(ctx, fakeMob, x, y, time, silhouetteOnly, scaleMult);
}

export function drawProceduralMobPixel(
  ctx: CanvasRenderingContext2D,
  mob: MobEntity,
  x: number,
  y: number,
  time: number,
  silhouetteOnly = false,
  scaleMult = 1
) {
  const bp = mob.blueprint;
  const flash = mob.hitFlash > 0;
  const outline = '#090D16';
  const c1 = silhouetteOnly ? '#1E293B' : flash ? '#FFFFFF' : bp.colorPrimary;
  const c2 = silhouetteOnly ? '#334155' : flash ? '#F8FAFC' : bp.colorSecondary;
  const eye = silhouetteOnly ? '#475569' : flash ? '#FFFFFF' : bp.eyeColor;

  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));

  // Boss glowing threat aura
  if (bp.habitat === 'boss' && !silhouetteOnly) {
    const pulse = 0.22 + Math.sin(time * 4) * 0.12;
    ctx.fillStyle = bp.eyeColor;
    ctx.globalAlpha = pulse;
    ctx.fillRect(-13 * bp.sizeScale * scaleMult, 0, 26 * bp.sizeScale * scaleMult, 5 * scaleMult);
    ctx.globalAlpha = 1;
  }

  // Ground shadow
  const shW = Math.round(12 * bp.sizeScale * scaleMult);
  ctx.fillStyle = 'rgba(0,0,0,0.42)';
  ctx.fillRect(-Math.floor(shW / 2), Math.round(2 * scaleMult), shW, Math.round(3 * scaleMult));

  ctx.scale(bp.sizeScale * scaleMult, bp.sizeScale * scaleMult);

  const bob =
    bp.bodyShape === 'floating_eye'
      ? Math.round(Math.sin(time * 4 + mob.animTimer) * 2) - 4
      : Math.abs(Math.sin(mob.animTimer * 7)) > 0.5
        ? -1
        : 0;
  const stride = Math.round(Math.sin(mob.animTimer * 10));
  const eyeOff = mob.dir === 2 ? -2 : mob.dir === 3 ? 2 : 0;

  // Optional Animated Wings (outlined)
  if (bp.hasWings) {
    const flap = Math.round(Math.sin(time * 14 + mob.animTimer) * 2);
    ctx.fillStyle = outline;
    ctx.fillRect(-12, -9 + bob + flap, 7, 6);
    ctx.fillRect(5, -9 + bob + flap, 7, 6);
    ctx.fillStyle = c2;
    ctx.fillRect(-11, -8 + bob + flap, 5, 4);
    ctx.fillRect(6, -8 + bob + flap, 5, 4);
    ctx.fillStyle = c1;
    ctx.fillRect(-10, -7 + bob + flap, 3, 2);
    ctx.fillRect(7, -7 + bob + flap, 3, 2);
  }

  // Optional Wagging Tail
  if (bp.hasTail) {
    const wag = Math.round(Math.sin(time * 6 + mob.animTimer));
    const tx = mob.dir === 2 ? 5 : -9;
    ctx.fillStyle = outline;
    ctx.fillRect(tx - 1, -4 + bob + wag, 5, 4);
    ctx.fillStyle = c2;
    ctx.fillRect(tx, -3 + bob + wag, 3, 2);
  }

  // Articulated Limbs
  ctx.fillStyle = outline;
  if (bp.bodyShape === 'arachnid') {
    for (let i = -1; i <= 1; i++) {
      const ly = -2 + i * 2 + (i % 2 === 0 ? stride : -stride);
      ctx.fillRect(-9, ly, 4, 2);
      ctx.fillRect(-10, ly + 1, 2, 3);
      ctx.fillRect(5, ly, 4, 2);
      ctx.fillRect(8, ly + 1, 2, 3);
      if (!silhouetteOnly) {
        ctx.fillStyle = c2;
        ctx.fillRect(-8, ly, 2, 1);
        ctx.fillRect(6, ly, 2, 1);
        ctx.fillStyle = outline;
      }
    }
  } else if (bp.limbs >= 4) {
    ctx.fillRect(-6, 0 + stride, 3, 4);
    ctx.fillRect(-2, 0 - stride, 3, 4);
    ctx.fillRect(1, 0 + stride, 3, 4);
    ctx.fillRect(4, 0 - stride, 3, 4);
    if (!silhouetteOnly) {
      ctx.fillStyle = c2;
      ctx.fillRect(-5, 1 + stride, 1, 2);
      ctx.fillRect(5, 1 - stride, 1, 2);
    }
  } else if (bp.limbs === 2) {
    ctx.fillRect(-4, 0 + stride, 3, 4);
    ctx.fillRect(1, 0 - stride, 3, 4);
    if (!silhouetteOnly) {
      ctx.fillStyle = c2;
      ctx.fillRect(-3, 1 + stride, 1, 2);
      ctx.fillRect(2, 1 - stride, 1, 2);
    }
  }

  // Core Outlined & Shaded Body Archetypes
  if (bp.bodyShape === 'slime') {
    const squish = Math.sin(time * 5 + mob.animTimer) > 0 ? 1 : 0;
    ctx.fillStyle = outline;
    ctx.fillRect(-7 - squish, -6 + bob, 14 + squish * 2, 9);
    ctx.fillRect(-5, -10 + bob, 10, 5);
    ctx.fillStyle = c1;
    ctx.fillRect(-6 - squish, -5 + bob, 12 + squish * 2, 7);
    ctx.fillRect(-4, -9 + bob, 8, 4);
    ctx.fillStyle = c2;
    ctx.fillRect(-4, -8 + bob, 5, 2);
    if (!silhouetteOnly) {
      // Translucent floating slime bubble highlight
      ctx.fillStyle = '#FFFFFF';
      ctx.globalAlpha = 0.55;
      ctx.fillRect(-3, -7 + bob, 2, 1);
      ctx.fillRect(2, -3 + bob, 1, 1);
      ctx.globalAlpha = 1;
    }
  } else if (bp.bodyShape === 'biped') {
    ctx.fillStyle = outline;
    ctx.fillRect(-6, -12 + bob, 12, 13);
    ctx.fillRect(-8, -8 + bob, 16, 7);
    ctx.fillStyle = c1;
    ctx.fillRect(-5, -11 + bob, 10, 11);
    ctx.fillStyle = c2;
    ctx.fillRect(-3, -9 + bob, 6, 6);
    // Muscular arms with claws
    ctx.fillStyle = c1;
    ctx.fillRect(-7, -7 + bob, 2, 5);
    ctx.fillRect(5, -7 + bob, 2, 5);
    if (!silhouetteOnly) {
      ctx.fillStyle = '#F8FAFC';
      ctx.fillRect(-7, -2 + bob, 2, 1);
      ctx.fillRect(5, -2 + bob, 2, 1);
    }
  } else if (bp.bodyShape === 'floating_eye') {
    ctx.fillStyle = outline;
    ctx.fillRect(-7, -9 + bob, 14, 10);
    ctx.fillRect(-5, -11 + bob, 10, 14);
    ctx.fillStyle = c1;
    ctx.fillRect(-6, -8 + bob, 12, 8);
    ctx.fillRect(-4, -10 + bob, 8, 12);
    ctx.fillStyle = c2;
    ctx.fillRect(-3, -9 + bob, 5, 2);
    // Psychic trailing tendrils
    ctx.fillRect(-4, 2 + bob + stride, 2, 4);
    ctx.fillRect(-1, 2 + bob - stride, 2, 5);
    ctx.fillRect(2, 2 + bob + stride, 2, 4);
  } else if (bp.bodyShape === 'beetle') {
    ctx.fillStyle = outline;
    ctx.fillRect(-8, -7 + bob, 16, 9);
    ctx.fillRect(-5, -10 + bob, 10, 4);
    ctx.fillStyle = c1;
    ctx.fillRect(-7, -6 + bob, 14, 7);
    ctx.fillRect(-4, -9 + bob, 8, 3);
    ctx.fillStyle = c2;
    ctx.fillRect(-1, -9 + bob, 2, 9);
    if (!silhouetteOnly) {
      ctx.fillStyle = 'rgba(255,255,255,0.3)';
      ctx.fillRect(-5, -6 + bob, 3, 2);
      ctx.fillRect(2, -6 + bob, 3, 2);
    }
  } else if (bp.bodyShape === 'arachnid') {
    ctx.fillStyle = outline;
    ctx.fillRect(-7, -8 + bob, 14, 9);
    ctx.fillRect(-4, -10 + bob, 8, 4);
    ctx.fillStyle = c1;
    ctx.fillRect(-6, -7 + bob, 12, 7);
    ctx.fillStyle = c2;
    ctx.fillRect(-3, -9 + bob, 6, 4);
  } else {
    // Quadruped beast with shaded flank & head crest
    ctx.fillStyle = outline;
    ctx.fillRect(-8, -8 + bob, 16, 9);
    ctx.fillRect(-5, -10 + bob, 10, 4);
    ctx.fillStyle = c1;
    ctx.fillRect(-7, -7 + bob, 14, 7);
    ctx.fillRect(-4, -9 + bob, 8, 3);
    ctx.fillStyle = c2;
    ctx.fillRect(-4, -8 + bob, 6, 2);
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.fillRect(-7, -2 + bob, 14, 2);
  }

  // Dorsal Spikes
  if (bp.hasSpikes) {
    ctx.fillStyle = outline;
    ctx.fillRect(-5, -12 + bob, 3, 3);
    ctx.fillRect(-1, -13 + bob, 3, 4);
    ctx.fillRect(3, -12 + bob, 3, 3);
    ctx.fillStyle = c2;
    ctx.fillRect(-4, -11 + bob, 2, 2);
    ctx.fillRect(0, -12 + bob, 2, 3);
    ctx.fillRect(4, -11 + bob, 2, 2);
  }

  // Head Ornamentation
  if (bp.headStyle === 'horned') {
    ctx.fillStyle = outline;
    ctx.fillRect(-8, -13 + bob, 4, 6);
    ctx.fillRect(4, -13 + bob, 4, 6);
    ctx.fillStyle = silhouetteOnly ? '#334155' : '#F8FAFC';
    ctx.fillRect(-7, -12 + bob, 2, 4);
    ctx.fillRect(5, -12 + bob, 2, 4);
  } else if (bp.headStyle === 'crowned') {
    ctx.fillStyle = silhouetteOnly ? '#334155' : '#FACC15';
    ctx.fillRect(-5, -13 + bob, 10, 2);
    ctx.fillRect(-5, -15 + bob, 2, 2);
    ctx.fillRect(-1, -15 + bob, 2, 2);
    ctx.fillRect(3, -15 + bob, 2, 2);
  } else if (bp.headStyle === 'antennae') {
    ctx.fillStyle = c2;
    ctx.fillRect(-4, -12 + bob, 1, 4);
    ctx.fillRect(3, -12 + bob, 1, 4);
    ctx.fillStyle = eye;
    ctx.fillRect(-5, -14 + bob, 2, 2);
    ctx.fillRect(3, -14 + bob, 2, 2);
  } else if (bp.headStyle === 'mandibles') {
    ctx.fillStyle = silhouetteOnly ? '#334155' : '#F8FAFC';
    ctx.fillRect(-5 + eyeOff, -1 + bob, 2, 3);
    ctx.fillRect(3 + eyeOff, -1 + bob, 2, 3);
  } else if (bp.headStyle === 'masked') {
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(-5 + eyeOff, -8 + bob, 10, 4);
  }

  // Expressive Eyes with Pupils
  if (!silhouetteOnly) {
    ctx.fillStyle = eye;
    if (bp.headStyle === 'cyclops' || bp.bodyShape === 'floating_eye') {
      ctx.fillRect(-3 + eyeOff, -7 + bob, 6, 4);
      ctx.fillStyle = '#090D16';
      ctx.fillRect(-1 + eyeOff, -6 + bob, 2, 2);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(-2 + eyeOff, -7 + bob, 1, 1);
    } else {
      ctx.fillRect(-4 + eyeOff, -7 + bob, 3, 2);
      ctx.fillRect(1 + eyeOff, -7 + bob, 3, 2);
      ctx.fillStyle = '#090D16';
      ctx.fillRect(-3 + eyeOff, -7 + bob, 1, 2);
      ctx.fillRect(2 + eyeOff, -7 + bob, 1, 2);
    }
  } else {
    ctx.fillStyle = '#64748B';
    ctx.fillRect(-2, -6 + bob, 4, 2);
  }

  ctx.restore();

  if (!silhouetteOnly) {
    // HP bar above damaged or boss mobs
    if (mob.hp < mob.maxHp || bp.habitat === 'boss') {
      const bw = bp.habitat === 'boss' ? 26 : 16;
      const ratio = Math.max(0, mob.hp / mob.maxHp);
      const hy = Math.round(y - 17 * bp.sizeScale * scaleMult);
      ctx.fillStyle = '#070A14';
      ctx.fillRect(Math.round(x - bw / 2), hy, bw, 3);
      ctx.fillStyle = bp.hostile ? '#EF4444' : '#34D399';
      ctx.fillRect(Math.round(x - bw / 2) + 1, hy + 1, Math.round((bw - 2) * ratio), 1);
    }

    if (mob.scanned && !bp.hostile) {
      ctx.fillStyle = '#34D399';
      ctx.fillRect(Math.round(x) - 1, Math.round(y - 15 * bp.sizeScale * scaleMult), 2, 2);
    }
  }
}

// =========================================================
// UPGRADED SPACE PLANET SPRITE BAKER (CLOUDS, CAPS, RICH ATMOSPHERE!)
// =========================================================
const planetSpriteCache = new Map<string, HTMLCanvasElement>();

export function getSpacePlanetSprite(planet: PlanetData): HTMLCanvasElement {
  const cached = planetSpriteCache.get(planet.id);
  if (cached) return cached;

  const r = planet.visualRadius;
  const pad = planet.hasRing ? Math.ceil(r * 0.85) : 14;
  const w = (r + pad) * 2;
  const h = (r + 14) * 2;
  const cx = Math.floor(w / 2);
  const cy = Math.floor(h / 2);
  const [canvas, ctx] = createPixelCanvas(w, h);

  // Back Ring Half
  if (planet.hasRing) {
    ctx.fillStyle = planet.ringColor;
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r - pad + 2; dx <= r + pad - 2; dx++) {
        const rx = dx / (r * 1.65);
        const ry = (dy - dx * 0.18) / (r * 0.42);
        const dist = rx * rx + ry * ry;
        if (dist > 0.64 && dist < 1.0 && dy < dx * 0.18) {
          ctx.globalAlpha = dist > 0.85 ? 0.55 : dist > 0.74 ? 0.25 : 0.42;
          ctx.fillRect(cx + dx, cy + dy, 1, 1);
        }
      }
    }
    ctx.globalAlpha = 1;
  }

  // Multi-Layered Atmospheric Rayleigh Scattering Halo
  for (let dy = -r - 8; dy <= r + 8; dy++) {
    for (let dx = -r - 8; dx <= r + 8; dx++) {
      const d = Math.hypot(dx, dy);
      if (d > r + 8 || d < r - 1) continue;
      const t = 1 - (d - (r - 1)) / 9;
      ctx.fillStyle = planet.palette.atmosphereColor;
      ctx.globalAlpha = t * t * 0.48;
      ctx.fillRect(cx + dx, cy + dy, 1, 1);
    }
  }
  ctx.globalAlpha = 1;

  // Planet Surface Sphere + Polar Caps + Swirling Cloud Bands + Terminator Shading
  const hasPolarCaps =
    planet.biome === 'lush' || planet.biome === 'oceanic' || planet.biome === 'frozen';
  const hasClouds = planet.atmosphere.density !== 'Rarefeita';

  for (let dy = -r; dy <= r; dy++) {
    for (let dx = -r; dx <= r; dx++) {
      const d = Math.hypot(dx, dy);
      if (d > r) continue;

      const lat = Math.abs(dy) / r;
      const nx = Math.floor((dx + r) * 0.14);
      const ny = Math.floor((dy + r) * 0.18);
      const n = hash2D(nx, ny, planet.seed + 505);
      const n2 = hash2D(Math.floor(dx * 0.07), Math.floor(dy * 0.09), planet.seed + 909);
      const terrainVal = n * 0.45 + n2 * 0.55;

      let col = terrainVal > 0.48 ? planet.palette.spaceColorA : planet.palette.spaceColorB;

      // Polar ice caps
      if (hasPolarCaps && lat > 0.78 + (n - 0.5) * 0.14) {
        col = '#E0F2FE';
      }
      // Volcanic glowing lava cracks on night/dark sides
      if (planet.biome === 'volcanic' && n > 0.82 && n2 > 0.58) {
        col = '#F97316';
      }
      // Crystalline / anomalous bright veins
      if ((planet.biome === 'crystalline' || planet.biome === 'anomalous') && n > 0.86) {
        col = planet.palette.mineralGlow;
      }

      ctx.fillStyle = col;
      ctx.fillRect(cx + dx, cy + dy, 1, 1);

      // Swirling pixel cloud bands drifting across latitude!
      if (hasClouds) {
        const cloudVal = hash2D(
          Math.floor((dx + dy * 0.35) * 0.09),
          Math.floor(dy * 0.24),
          planet.seed + 1777
        );
        if (cloudVal > 0.72) {
          ctx.fillStyle =
            planet.biome === 'toxic'
              ? '#D9F99D'
              : planet.biome === 'volcanic'
                ? '#FCA5A5'
                : '#F8FAFC';
          ctx.globalAlpha = 0.42;
          ctx.fillRect(cx + dx, cy + dy, 1, 1);
          ctx.globalAlpha = 1;
        }
      }

      // Directional sunlight & atmospheric limb rim lighting
      const light = (-dx * 0.65 - dy * 0.65) / r;
      if (light < -0.35) {
        ctx.fillStyle = 'rgba(5, 8, 18, 0.68)';
        ctx.fillRect(cx + dx, cy + dy, 1, 1);
      } else if (light < 0.04 && (dx + dy) % 2 === 0) {
        ctx.fillStyle = 'rgba(7, 10, 20, 0.36)';
        ctx.fillRect(cx + dx, cy + dy, 1, 1);
      } else if (light > 0.58 && d > r - 4) {
        // Bright sunlit atmospheric crescent rim!
        ctx.fillStyle = planet.palette.atmosphereColor;
        ctx.globalAlpha = 0.55;
        ctx.fillRect(cx + dx, cy + dy, 1, 1);
        ctx.globalAlpha = 1;
      } else if (light > 0.68) {
        ctx.fillStyle = 'rgba(255,255,255,0.22)';
        ctx.fillRect(cx + dx, cy + dy, 1, 1);
      }
    }
  }

  // Front Ring Half
  if (planet.hasRing) {
    ctx.fillStyle = planet.ringColor;
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r - pad + 2; dx <= r + pad - 2; dx++) {
        const rx = dx / (r * 1.65);
        const ry = (dy - dx * 0.18) / (r * 0.42);
        const dist = rx * rx + ry * ry;
        if (dist > 0.64 && dist < 1.0 && dy >= dx * 0.18) {
          ctx.globalAlpha = dist > 0.85 ? 0.78 : dist > 0.74 ? 0.38 : 0.56;
          ctx.fillRect(cx + dx, cy + dy, 1, 1);
        }
      }
    }
    ctx.globalAlpha = 1;
  }

  planetSpriteCache.set(planet.id, canvas);
  return canvas;
}

// =========================================================
// WALKABLE SPACESHIP INTERIOR & CUSTOM DECOR PIXEL SPRITES
// =========================================================
export function drawShipInteriorMap(
  ctx: CanvasRenderingContext2D,
  layout: ShipInteriorLayout,
  paintId: ShipPaintId,
  ox: number,
  oy: number,
  time: number,
  planetAtmosphereColor: string
) {
  const paint = SHIP_PAINTS[paintId] || SHIP_PAINTS.pioneer;

  for (let y = 0; y < layout.height; y++) {
    for (let x = 0; x < layout.width; x++) {
      const tile = layout.tiles[y * layout.width + x];
      if (tile === 'void') continue;
      const px = Math.round(ox + x * TILE_SIZE);
      const py = Math.round(oy + y * TILE_SIZE);

      if (tile === 'wall') {
        ctx.fillStyle = '#090D16';
        ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
        ctx.fillStyle = paint.trim;
        ctx.fillRect(px + 1, py + 1, TILE_SIZE - 2, TILE_SIZE - 2);
        ctx.fillStyle = paint.hull;
        ctx.fillRect(px + 2, py + 2, TILE_SIZE - 4, 4);
        // Subtle rivet / seam
        ctx.fillStyle = 'rgba(0,0,0,0.38)';
        ctx.fillRect(px + 2, py + 11, TILE_SIZE - 4, 2);
        if ((x + y) % 3 === 0) {
          ctx.fillStyle = paint.accent;
          ctx.fillRect(px + 6, py + 7, 4, 2);
        }
      } else if (tile === 'glass') {
        // Panoramic starship cockpit viewport glass!
        ctx.fillStyle = '#090D16';
        ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
        ctx.fillStyle = planetAtmosphereColor;
        ctx.globalAlpha = 0.28;
        ctx.fillRect(px + 1, py + 2, TILE_SIZE - 2, TILE_SIZE - 4);
        ctx.globalAlpha = 1;
        ctx.fillStyle = '#0EA5E9';
        ctx.globalAlpha = 0.45;
        ctx.fillRect(px + 1, py + 3, TILE_SIZE - 2, 7);
        ctx.globalAlpha = 1;
        // Twinkling outside stars / glass sheen
        ctx.fillStyle = '#E0F2FE';
        ctx.fillRect(px + 3 + ((x * 5) % 8), py + 4, 2, 1);
        ctx.fillStyle = paint.hull;
        ctx.fillRect(px, py + TILE_SIZE - 3, TILE_SIZE, 3);
      } else {
        // Walkable metallic cabin floor
        ctx.fillStyle = (x + y) % 2 === 0 ? '#182032' : '#1D273B';
        ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
        ctx.fillStyle = 'rgba(255,255,255,0.04)';
        ctx.fillRect(px, py, TILE_SIZE, 1);
        ctx.fillRect(px, py, 1, TILE_SIZE);

        if (tile === 'floorStripe') {
          ctx.fillStyle = paint.accent;
          ctx.globalAlpha = 0.25;
          ctx.fillRect(px + 6, py, 4, TILE_SIZE);
          ctx.globalAlpha = 1;
        }

        // Top wall contact shadow
        if (y > 0) {
          const north = layout.tiles[(y - 1) * layout.width + x];
          if (north === 'wall' || north === 'glass') {
            ctx.fillStyle = 'rgba(0,0,0,0.38)';
            ctx.fillRect(px, py, TILE_SIZE, 3);
          }
        }

        if (tile === 'cockpit') {
          // Pilot Chair + Glowing Flight Dash
          ctx.fillStyle = '#0F172A';
          ctx.fillRect(px + 1, py + 1, 14, 5);
          ctx.fillStyle = Math.sin(time * 4) > 0 ? '#38BDF8' : '#22D3EE';
          ctx.fillRect(px + 3, py + 2, 4, 2);
          ctx.fillStyle = '#F59E0B';
          ctx.fillRect(px + 9, py + 2, 4, 2);
          // Captain's chair
          ctx.fillStyle = paint.accent;
          ctx.fillRect(px + 4, py + 7, 8, 7);
          ctx.fillStyle = '#1E293B';
          ctx.fillRect(px + 5, py + 8, 6, 4);
        } else if (tile === 'airlock') {
          // Airlock Exit Hatch with hazard stripes
          ctx.fillStyle = '#0F172A';
          ctx.fillRect(px + 1, py + 1, 14, 14);
          ctx.fillStyle = '#334155';
          ctx.fillRect(px + 2, py + 2, 12, 12);
          ctx.fillStyle = '#F59E0B';
          ctx.fillRect(px + 2, py + 12, 4, 2);
          ctx.fillRect(px + 10, py + 12, 4, 2);
          ctx.fillStyle = '#38BDF8';
          ctx.fillRect(px + 6, py + 5, 4, 5);
          ctx.fillStyle = '#E0F2FE';
          ctx.fillRect(px + 7, py + 9, 2, 2);
        } else if (tile === 'console') {
          // Built-in Ship Fuel & Hangar Console
          ctx.fillStyle = '#090D16';
          ctx.fillRect(px + 1, py + 2, 14, 12);
          ctx.fillStyle = '#334155';
          ctx.fillRect(px + 2, py + 3, 12, 10);
          ctx.fillStyle = '#0F172A';
          ctx.fillRect(px + 3, py + 4, 10, 5);
          ctx.fillStyle = '#FB923C';
          ctx.fillRect(px + 4, py + 5, 4, 3);
          ctx.fillStyle = '#38BDF8';
          ctx.fillRect(px + 9, py + 5, 3, 2);
          ctx.fillStyle = '#4ADE80';
          ctx.fillRect(px + 4, py + 10, 2, 2);
        }
      }
    }
  }
}

export function drawShipDecorPixel(
  ctx: CanvasRenderingContext2D,
  type: ShipDecorType,
  px: number,
  py: number,
  time: number
) {
  const x = Math.round(px);
  const y = Math.round(py);

  if (type === 'star_rug') {
    // Walkable cosmic carpet
    ctx.fillStyle = '#312E81';
    ctx.fillRect(x + 1, y + 1, 14, 14);
    ctx.fillStyle = '#4F46E5';
    ctx.fillRect(x + 2, y + 2, 12, 12);
    ctx.fillStyle = '#FDE047';
    ctx.fillRect(x + 4, y + 4, 2, 2);
    ctx.fillRect(x + 10, y + 9, 2, 2);
    ctx.fillStyle = '#C7D2FE';
    ctx.fillRect(x + 7, y + 7, 2, 2);
    return;
  }

  // Contact shadow for furniture
  ctx.fillStyle = 'rgba(0,0,0,0.38)';
  ctx.fillRect(x + 2, y + 13, 12, 3);

  if (type === 'storage_crate') {
    ctx.fillStyle = '#090D16';
    ctx.fillRect(x + 1, y + 3, 14, 11);
    ctx.fillStyle = '#B45309';
    ctx.fillRect(x + 2, y + 4, 12, 9);
    ctx.fillStyle = '#F59E0B';
    ctx.fillRect(x + 2, y + 4, 12, 3);
    ctx.fillStyle = '#FDE68A';
    ctx.fillRect(x + 6, y + 7, 4, 2);
  } else if (type === 'fuel_bench') {
    ctx.fillStyle = '#090D16';
    ctx.fillRect(x + 1, y + 2, 14, 12);
    ctx.fillStyle = '#475569';
    ctx.fillRect(x + 2, y + 3, 12, 10);
    ctx.fillStyle = '#FB923C';
    ctx.fillRect(x + 3, y + 4, 4, 6);
    ctx.fillStyle = '#FDE047';
    ctx.fillRect(x + 4, y + 5, 2, 3);
    ctx.fillStyle = '#38BDF8';
    ctx.fillRect(x + 9, y + 5, 4, 3);
  } else if (type === 'basic_bench') {
    // Tier 1 Basic Workbench (warm timber + steel vise + amber lamp)
    ctx.fillStyle = 'rgba(245, 158, 11, 0.14)';
    ctx.fillRect(x - 1, y - 1, 18, 17);
    ctx.fillStyle = '#090D16';
    ctx.fillRect(x + 1, y + 2, 14, 13);
    ctx.fillStyle = '#78350F';
    ctx.fillRect(x + 2, y + 3, 12, 11);
    ctx.fillStyle = '#D97706';
    ctx.fillRect(x + 2, y + 3, 12, 4);
    ctx.fillStyle = '#FDE68A';
    ctx.fillRect(x + 3, y + 4, 5, 1);
    // Steel anvil & glowing status core
    ctx.fillStyle = '#94A3B8';
    ctx.fillRect(x + 9, y + 4, 4, 3);
    ctx.fillStyle = '#475569';
    ctx.fillRect(x + 3, y + 8, 10, 5);
    ctx.fillStyle = Math.sin(time * 4) > 0 ? '#FBBF24' : '#F59E0B';
    ctx.fillRect(x + 6, y + 9, 4, 2);
  } else if (type === 'tool_bench') {
    // Tier 2 Precision Tool Bench (yellow hazard trim + laser drill + circuit board)
    ctx.fillStyle = 'rgba(234, 179, 8, 0.16)';
    ctx.fillRect(x - 2, y - 2, 20, 19);
    ctx.fillStyle = '#090D16';
    ctx.fillRect(x + 1, y + 2, 14, 13);
    ctx.fillStyle = '#334155';
    ctx.fillRect(x + 2, y + 3, 12, 11);
    ctx.fillStyle = '#CA8A04';
    ctx.fillRect(x + 2, y + 3, 12, 3);
    ctx.fillStyle = '#FACC15';
    ctx.fillRect(x + 3, y + 4, 4, 1);
    ctx.fillRect(x + 9, y + 4, 4, 1);
    // Green circuit schematic & pulsing drill bit
    ctx.fillStyle = '#15803D';
    ctx.fillRect(x + 3, y + 7, 5, 5);
    ctx.fillStyle = '#4ADE80';
    ctx.fillRect(x + 4, y + 8, 3, 1);
    ctx.fillRect(x + 4, y + 10, 2, 1);
    ctx.fillStyle = Math.sin(time * 7) > 0 ? '#FEF08A' : '#38BDF8';
    ctx.fillRect(x + 10, y + 7, 3, 4);
  } else if (type === 'tailor_bench') {
    // Tier 2 Exo-Tailor Loom Station (emerald weave loom + hanging suit fabric)
    ctx.fillStyle = 'rgba(16, 185, 129, 0.16)';
    ctx.fillRect(x - 2, y - 2, 20, 19);
    ctx.fillStyle = '#090D16';
    ctx.fillRect(x + 1, y + 1, 14, 14);
    ctx.fillStyle = '#1E293B';
    ctx.fillRect(x + 2, y + 2, 12, 12);
    // Top loom crossbar
    ctx.fillStyle = '#059669';
    ctx.fillRect(x + 3, y + 2, 10, 2);
    // Glowing synth-fiber threads + armor weave panel
    ctx.fillStyle = '#34D399';
    ctx.fillRect(x + 4, y + 5, 8, 6);
    ctx.fillStyle = '#A7F3D0';
    ctx.fillRect(x + 5, y + 6, 2, 4);
    ctx.fillRect(x + 9, y + 6, 2, 4);
    ctx.fillStyle = Math.sin(time * 5) > 0 ? '#FFFFFF' : '#6EE7B7';
    ctx.fillRect(x + 7, y + 7, 2, 2);
  } else if (type === 'accessory_bench') {
    // Tier 2 Tech & Accessory Bench (violet crystal resonator & lens rig)
    ctx.fillStyle = 'rgba(168, 85, 247, 0.18)';
    ctx.fillRect(x - 2, y - 3, 20, 20);
    ctx.fillStyle = '#090D16';
    ctx.fillRect(x + 1, y + 2, 14, 13);
    ctx.fillStyle = '#312E81';
    ctx.fillRect(x + 2, y + 3, 12, 11);
    ctx.fillStyle = '#7E22CE';
    ctx.fillRect(x + 3, y + 4, 10, 3);
    const hb = Math.round(Math.sin(time * 5) * 1);
    ctx.fillStyle = '#C084FC';
    ctx.fillRect(x + 6, y + 5 + hb, 4, 5);
    ctx.fillStyle = '#F5D0FE';
    ctx.fillRect(x + 7, y + 6 + hb, 2, 2);
    ctx.fillStyle = '#38BDF8';
    ctx.fillRect(x + 3, y + 9, 2, 3);
    ctx.fillRect(x + 11, y + 9, 2, 3);
  } else if (type === 'suit_forge') {
    // Exosuit Upgrade Forge (cyan armor hologram + glowing core)
    ctx.fillStyle = 'rgba(56, 189, 248, 0.16)';
    ctx.fillRect(x - 2, y - 3, 20, 20);
    ctx.fillStyle = '#090D16';
    ctx.fillRect(x + 1, y + 1, 14, 14);
    ctx.fillStyle = '#334155';
    ctx.fillRect(x + 2, y + 3, 12, 11);
    ctx.fillStyle = '#0284C7';
    ctx.fillRect(x + 3, y + 2, 10, 4);
    ctx.fillStyle = '#38BDF8';
    ctx.fillRect(x + 4, y + 6, 8, 5);
    ctx.fillStyle = Math.sin(time * 5) > 0 ? '#E0F2FE' : '#7DD3FC';
    ctx.fillRect(x + 6, y + 7, 4, 3);
  } else if (type === 'weapon_bench') {
    // Modular Weapon Arsenal Bench (pink/violet laser emitter + rack)
    ctx.fillStyle = 'rgba(244, 114, 182, 0.16)';
    ctx.fillRect(x - 2, y - 3, 20, 20);
    ctx.fillStyle = '#090D16';
    ctx.fillRect(x + 1, y + 2, 14, 13);
    ctx.fillStyle = '#334155';
    ctx.fillRect(x + 2, y + 3, 12, 11);
    ctx.fillStyle = '#BE185D';
    ctx.fillRect(x + 3, y + 4, 10, 3);
    ctx.fillStyle = '#F472B6';
    ctx.fillRect(x + 3, y + 8, 8, 2);
    ctx.fillStyle = Math.sin(time * 6) > 0 ? '#FDE047' : '#FBCFE8';
    ctx.fillRect(x + 11, y + 8, 2, 2);
  } else if (type === 'ship_yard') {
    // Starship Engineering Yard Console (orange/amber hull schematic bay)
    ctx.fillStyle = 'rgba(251, 146, 60, 0.18)';
    ctx.fillRect(x - 3, y - 4, 22, 22);
    ctx.fillStyle = '#090D16';
    ctx.fillRect(x + 0, y + 1, 16, 14);
    ctx.fillStyle = '#334155';
    ctx.fillRect(x + 1, y + 2, 14, 12);
    ctx.fillStyle = '#EA580C';
    ctx.fillRect(x + 2, y + 3, 12, 4);
    ctx.fillStyle = '#FB923C';
    ctx.fillRect(x + 3, y + 8, 10, 4);
    const pulse = Math.sin(time * 4) > 0;
    ctx.fillStyle = pulse ? '#FEF08A' : '#38BDF8';
    ctx.fillRect(x + 6, y + 4, 4, 2);
    ctx.fillRect(x + 5, y + 9, 6, 2);
  } else if (type === 'captain_bed') {
    ctx.fillStyle = '#090D16';
    ctx.fillRect(x + 2, y + 1, 12, 14);
    ctx.fillStyle = '#334155';
    ctx.fillRect(x + 3, y + 2, 10, 12);
    // Pillow
    ctx.fillStyle = '#F8FAFC';
    ctx.fillRect(x + 4, y + 3, 8, 3);
    // Blanket
    ctx.fillStyle = '#0284C7';
    ctx.fillRect(x + 4, y + 6, 8, 7);
    ctx.fillStyle = '#38BDF8';
    ctx.fillRect(x + 4, y + 6, 8, 2);
  } else if (type === 'alien_plant') {
    // Pot
    ctx.fillStyle = '#090D16';
    ctx.fillRect(x + 4, y + 8, 8, 6);
    ctx.fillStyle = '#B45309';
    ctx.fillRect(x + 5, y + 9, 6, 4);
    // Bioluminescent leaves
    ctx.fillStyle = '#15803D';
    ctx.fillRect(x + 3, y + 4, 10, 5);
    ctx.fillStyle = '#4ADE80';
    ctx.fillRect(x + 4, y + 2, 8, 5);
    ctx.fillStyle = Math.sin(time * 3) > 0 ? '#A7F3D0' : '#38BDF8';
    ctx.fillRect(x + 6, y + 1, 4, 2);
  } else if (type === 'plasma_lamp') {
    // Warm glow halo
    ctx.fillStyle = 'rgba(253, 224, 71, 0.14)';
    ctx.fillRect(x - 6, y - 6, 28, 28);
    ctx.fillStyle = '#090D16';
    ctx.fillRect(x + 5, y + 2, 6, 12);
    ctx.fillStyle = '#64748B';
    ctx.fillRect(x + 6, y + 10, 4, 3);
    ctx.fillStyle = '#FACC15';
    ctx.fillRect(x + 6, y + 3, 4, 7);
    ctx.fillStyle = '#FEF9C3';
    ctx.fillRect(x + 7, y + 4, 2, 4);
  } else if (type === 'holo_table') {
    ctx.fillStyle = 'rgba(34, 211, 238, 0.15)';
    ctx.fillRect(x - 3, y - 4, 22, 22);
    ctx.fillStyle = '#090D16';
    ctx.fillRect(x + 1, y + 4, 14, 10);
    ctx.fillStyle = '#334155';
    ctx.fillRect(x + 2, y + 5, 12, 8);
    // Hologram floating planet
    const hb = Math.round(Math.sin(time * 4) * 1.2);
    ctx.fillStyle = '#06B6D4';
    ctx.fillRect(x + 5, y + 1 + hb, 6, 6);
    ctx.fillStyle = '#A5F3FC';
    ctx.fillRect(x + 6, y + 2 + hb, 3, 3);
  } else if (type === 'crystal_pedestal') {
    ctx.fillStyle = '#090D16';
    ctx.fillRect(x + 4, y + 8, 8, 6);
    ctx.fillStyle = '#475569';
    ctx.fillRect(x + 5, y + 9, 6, 4);
    ctx.fillStyle = '#0284C7';
    ctx.fillRect(x + 5, y + 2, 6, 7);
    ctx.fillStyle = '#67E8F9';
    ctx.fillRect(x + 6, y + 1, 4, 6);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(x + 7, y + 2, 1, 3);
  } else if (type === 'boss_trophy') {
    // Prestigious purple/gold relic halo
    ctx.fillStyle = 'rgba(192, 132, 252, 0.2)';
    ctx.fillRect(x - 4, y - 4, 24, 24);
    ctx.fillStyle = '#090D16';
    ctx.fillRect(x + 3, y + 8, 10, 6);
    ctx.fillStyle = '#B45309';
    ctx.fillRect(x + 4, y + 9, 8, 4);
    ctx.fillStyle = '#FACC15';
    ctx.fillRect(x + 5, y + 8, 6, 2);
    // Floating Ancient Core crystal crown
    const hb = Math.round(Math.sin(time * 4.5) * 1.4);
    ctx.fillStyle = '#9333EA';
    ctx.fillRect(x + 4, y + 1 + hb, 8, 6);
    ctx.fillStyle = '#E9D5FF';
    ctx.fillRect(x + 6, y + 2 + hb, 4, 3);
    ctx.fillStyle = '#FDE047';
    ctx.fillRect(x + 7, y + 0 + hb, 2, 1);
  }
}

export function drawLootDropPixel(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  z: number,
  color: string,
  rarity: 'common' | 'rare' | 'epic' | 'legendary',
  kind: 'resource' | 'units',
  resource: ResourceId | undefined,
  time: number
) {
  const px = Math.round(x);
  const bob = Math.sin(time * 6 + x * 0.2) * 1.5;
  const py = Math.round(y - z + bob);

  // Rarity vertical light beam for Rare / Epic / Legendary drops!
  if (rarity !== 'common') {
    const beamH = rarity === 'legendary' ? 28 : rarity === 'epic' ? 20 : 13;
    const beamColor =
      rarity === 'legendary'
        ? 'rgba(192, 132, 252, 0.42)'
        : rarity === 'epic'
          ? 'rgba(244, 114, 182, 0.36)'
          : 'rgba(56, 189, 248, 0.3)';
    ctx.fillStyle = beamColor;
    ctx.fillRect(px - 2, py - beamH, 4, beamH + 2);
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.fillRect(px - 1, py - beamH + 4, 2, beamH - 4);
  }

  // Ground shadow
  ctx.fillStyle = 'rgba(0,0,0,0.42)';
  ctx.fillRect(px - 3, Math.round(y) + 2, 6, 2);

  // Crisp outlined pixel pickup sprite
  ctx.fillStyle = '#090D16';
  ctx.fillRect(px - 4, py - 4, 8, 8);

  if (kind === 'units') {
    // Golden coin diamond
    ctx.fillStyle = '#F59E0B';
    ctx.fillRect(px - 3, py - 3, 6, 6);
    ctx.fillStyle = '#FEF08A';
    ctx.fillRect(px - 2, py - 2, 3, 3);
  } else if (resource === 'ancientCore') {
    // Legendary glowing Ancient Core orb!
    ctx.fillStyle = '#9333EA';
    ctx.fillRect(px - 3, py - 3, 6, 6);
    ctx.fillStyle = '#E879F9';
    ctx.fillRect(px - 2, py - 2, 4, 4);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(px - 1, py - 1, 2, 2);
  } else if (resource === 'thrusterFuel' || resource === 'warpFuel') {
    // Fuel canister
    ctx.fillStyle = color;
    ctx.fillRect(px - 3, py - 3, 6, 6);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(px - 1, py - 2, 2, 4);
  } else {
    // Mineral / Crystal shard
    ctx.fillStyle = color;
    ctx.fillRect(px - 3, py - 3, 6, 6);
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.fillRect(px - 2, py - 2, 2, 2);
  }
}

// =========================================================
// OUTDOOR PLANETARY UPGRADE MACHINE SPRITES (20x20 footprint)
// =========================================================
export function drawSurfaceMachinePixel(
  ctx: CanvasRenderingContext2D,
  type: MachineType,
  cx: number,
  cy: number,
  time: number
) {
  const x = Math.round(cx) - 8;
  const y = Math.round(cy) - 10;

  // Metallic foundation plate on planet ground
  ctx.fillStyle = 'rgba(0,0,0,0.42)';
  ctx.fillRect(x - 2, y + 12, 20, 5);
  ctx.fillStyle = '#1E293B';
  ctx.fillRect(x - 1, y + 10, 18, 5);
  ctx.fillStyle = '#475569';
  ctx.fillRect(x, y + 11, 16, 3);

  // Draw the high-craft machine module on top of the foundation
  drawShipDecorPixel(ctx, type, x, y - 1, time);

  // Floating beacon antenna / hologram above outdoor machine so it stands out on terrain
  const beaconColor = getStationDef(type).accentColor;
  const blink = Math.sin(time * 5 + cx * 0.1) > 0;
  ctx.fillStyle = '#94A3B8';
  ctx.fillRect(x + 13, y - 5, 1, 5);
  ctx.fillStyle = blink ? '#FFFFFF' : beaconColor;
  ctx.fillRect(x + 12, y - 7, 3, 2);
}

