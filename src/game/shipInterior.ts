import { canAffordCraftCost, CraftCost, getStationDef } from './crafting';
import { Inventory, MachineType, PlacedShipDecor, ShipDecorType } from './types';

export type InteriorTileKind =
  | 'void'
  | 'wall'
  | 'glass'
  | 'floor'
  | 'floorStripe'
  | 'cockpit'
  | 'airlock'
  | 'console';

export interface ShipInteriorLayout {
  hullLevel: number;
  width: number;
  height: number;
  tiles: InteriorTileKind[];
  cockpitX: number;
  cockpitY: number;
  airlockX: number;
  airlockY: number;
  consoleX: number;
  consoleY: number;
  spawnX: number;
  spawnY: number;
  roomLabels: { label: string; tx: number; ty: number }[];
}

export interface ShipDecorCatalogItem {
  type: ShipDecorType;
  name: string;
  desc: string;
  walkable: boolean;
  stationType?: MachineType;
  interactiveAction?:
    | 'cargo'
    | 'fuel'
    | 'heal'
    | 'galaxy'
    | 'trophy'
    | MachineType;
  cost: CraftCost;
  accentColor: string;
}

const makeStationDecor = (type: MachineType): ShipDecorCatalogItem => {
  const s = getStationDef(type);
  return {
    type,
    name: s.name,
    desc: s.desc,
    walkable: false,
    stationType: type,
    interactiveAction: type,
    cost: s.cost,
    accentColor: s.accentColor,
  };
};

export const SHIP_DECOR_CATALOG: ShipDecorCatalogItem[] = [
  makeStationDecor('basic_bench'),
  makeStationDecor('tool_bench'),
  makeStationDecor('tailor_bench'),
  makeStationDecor('accessory_bench'),
  makeStationDecor('weapon_bench'),
  makeStationDecor('suit_forge'),
  makeStationDecor('ship_yard'),
  {
    type: 'storage_crate',
    name: 'Baú de Carga',
    desc: 'Organiza suprimentos e abre o Porão rapidamente.',
    walkable: false,
    interactiveAction: 'cargo',
    cost: { carbon: 4, iron: 10, units: 30 },
    accentColor: '#F59E0B',
  },
  {
    type: 'fuel_bench',
    name: 'Bancada de Combustível',
    desc: 'Fabrica Combustível de Nave direto dentro da cabine.',
    walkable: false,
    interactiveAction: 'fuel',
    cost: { carbon: 6, iron: 12, silicon: 8, units: 50 },
    accentColor: '#FB923C',
  },
  {
    type: 'captain_bed',
    name: 'Cama do Explorador',
    desc: 'Descanse na cabine para restaurar 100% do escudo.',
    walkable: false,
    interactiveAction: 'heal',
    cost: { carbon: 12, iron: 8, units: 45 },
    accentColor: '#38BDF8',
  },
  {
    type: 'alien_plant',
    name: 'Vaso Alienígena',
    desc: 'Flora bioluminescente que decora e ilumina a nave.',
    walkable: false,
    cost: { carbon: 10, iron: 4, ether: 4, units: 35 },
    accentColor: '#4ADE80',
  },
  {
    type: 'plasma_lamp',
    name: 'Luminária de Plasma',
    desc: 'Emite luz suave e aconchegante no convés.',
    walkable: false,
    cost: { iron: 6, silicon: 6, ether: 4, units: 40 },
    accentColor: '#FDE047',
  },
  {
    type: 'star_rug',
    name: 'Tapete Estelar',
    desc: 'Tapete espacial caminhável para personalizar o piso.',
    walkable: true,
    cost: { carbon: 10, silicon: 4, units: 35 },
    accentColor: '#818CF8',
  },
  {
    type: 'holo_table',
    name: 'Mesa Holográfica',
    desc: 'Abre o Mapa Estelar diretamente da sua ponte.',
    walkable: false,
    interactiveAction: 'galaxy',
    cost: { iron: 10, silicon: 12, ether: 8, units: 90 },
    accentColor: '#22D3EE',
  },
  {
    type: 'crystal_pedestal',
    name: 'Pedestal de Cristal',
    desc: 'Expositor de cristais de éter coletados em planetas.',
    walkable: false,
    cost: { iron: 8, silicon: 8, ether: 10, units: 75 },
    accentColor: '#67E8F9',
  },
  {
    type: 'boss_trophy',
    name: 'Troféu de Guardião',
    desc: 'Relíquia holográfica forjada com Núcleo Ancestral de chefe.',
    walkable: false,
    interactiveAction: 'trophy',
    cost: { iron: 12, silicon: 8, ether: 8, ancientCore: 1, units: 120 },
    accentColor: '#C084FC',
  },
];

export function getDecorMeta(type: ShipDecorType): ShipDecorCatalogItem {
  return SHIP_DECOR_CATALOG.find((c) => c.type === type) || SHIP_DECOR_CATALOG[0];
}

export function canAffordDecor(inv: Inventory, item: ShipDecorCatalogItem): boolean {
  return canAffordCraftCost(inv, item.cost);
}

// Physically larger, richer walkable ship interior as shipHullLevel grows from 1 to 5!
export function getShipInteriorLayout(hullLevel: number): ShipInteriorLayout {
  const lvl = Math.max(1, Math.min(5, hullLevel));

  // Dimensions grow cleanly with every Hull upgrade!
  const specs: Record<number, { w: number; h: number }> = {
    1: { w: 11, h: 9 },
    2: { w: 13, h: 11 },
    3: { w: 15, h: 13 },
    4: { w: 17, h: 14 },
    5: { w: 19, h: 15 },
  };
  const { w, h } = specs[lvl];
  const tiles: InteriorTileKind[] = new Array(w * h).fill('void');
  const cx = Math.floor(w / 2);

  const setTile = (x: number, y: number, kind: InteriorTileKind) => {
    if (x >= 0 && x < w && y >= 0 && y < h) {
      tiles[y * w + x] = kind;
    }
  };

  // Sculpt aerodynamic starship cabin silhouette (narrower cockpit nose, wider mid-hull wings, rear airlock)
  for (let y = 1; y < h - 1; y++) {
    let halfSpan = Math.floor((w - 2) / 2);
    if (y === 1) {
      halfSpan = Math.max(2, Math.floor(halfSpan * 0.48));
    } else if (y === 2) {
      halfSpan = Math.max(3, Math.floor(halfSpan * 0.72));
    } else if (y === h - 2) {
      halfSpan = Math.max(2, Math.floor(halfSpan * 0.62));
    }

    for (let x = cx - halfSpan; x <= cx + halfSpan; x++) {
      const isCenterStripe = x === cx;
      setTile(x, y, isCenterStripe ? 'floorStripe' : 'floor');
    }
  }

  // Surround every floor tile with metallic bulkhead walls (and front panoramic glass canopy!)
  const copy = [...tiles];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (copy[y * w + x] !== 'void') continue;
      let touchesFloor = false;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx;
          const ny = y + dy;
          if (nx >= 0 && nx < w && ny >= 0 && ny < h) {
            const nt = copy[ny * w + nx];
            if (nt === 'floor' || nt === 'floorStripe') {
              touchesFloor = true;
            }
          }
        }
      }
      if (touchesFloor) {
        // Front cockpit viewport glass at top edge
        if (y === 0 && Math.abs(x - cx) <= Math.max(1, lvl)) {
          setTile(x, y, 'glass');
        } else {
          setTile(x, y, 'wall');
        }
      }
    }
  }

  // Core built-in stations
  const cockpitX = cx;
  const cockpitY = 1;
  const airlockX = cx;
  const airlockY = h - 2;
  const consoleX = Math.max(2, cx - Math.floor((w - 4) / 2) + 1);
  const consoleY = Math.floor(h / 2);

  setTile(cockpitX, cockpitY, 'cockpit');
  setTile(airlockX, airlockY, 'airlock');
  setTile(consoleX, consoleY, 'console');

  const roomLabels: { label: string; tx: number; ty: number }[] = [
    { label: 'COCKPIT', tx: cockpitX, ty: cockpitY + 1 },
    { label: 'COMPORTA', tx: airlockX, ty: airlockY - 1 },
  ];
  if (lvl >= 2) {
    roomLabels.push({ label: 'OFICINA', tx: consoleX + 1, ty: consoleY });
  }
  if (lvl >= 3) {
    roomLabels.push({ label: 'ALOJAMENTO', tx: w - 4, ty: Math.floor(h / 2) });
  }
  if (lvl >= 5) {
    roomLabels.push({ label: 'GALERIA CAPITÂNIA', tx: cx, ty: Math.floor(h / 2) });
  }

  return {
    hullLevel: lvl,
    width: w,
    height: h,
    tiles,
    cockpitX,
    cockpitY,
    airlockX,
    airlockY,
    consoleX,
    consoleY,
    spawnX: airlockX + 0.5,
    spawnY: airlockY - 0.8,
    roomLabels,
  };
}

export function isInteriorTileWalkable(
  layout: ShipInteriorLayout,
  tx: number,
  ty: number,
  decorations: PlacedShipDecor[]
): boolean {
  if (tx < 0 || tx >= layout.width || ty < 0 || ty >= layout.height) return false;
  const tile = layout.tiles[ty * layout.width + tx];
  if (tile === 'void' || tile === 'wall' || tile === 'glass' || tile === 'console') return false;

  for (const d of decorations) {
    if (d.tx === tx && d.ty === ty) {
      const meta = getDecorMeta(d.type);
      if (!meta.walkable) return false;
    }
  }
  return true;
}

export function canPlaceDecorAt(
  layout: ShipInteriorLayout,
  tx: number,
  ty: number,
  decorations: PlacedShipDecor[]
): boolean {
  if (tx < 0 || tx >= layout.width || ty < 0 || ty >= layout.height) return false;
  const tile = layout.tiles[ty * layout.width + tx];
  if (tile !== 'floor' && tile !== 'floorStripe') return false;

  // Keep immediate cockpit & airlock doorways unobstructed
  if (Math.hypot(tx - layout.cockpitX, ty - layout.cockpitY) < 1.5) return false;
  if (Math.hypot(tx - layout.airlockX, ty - layout.airlockY) < 1.5) return false;
  if (tx === layout.consoleX && ty === layout.consoleY) return false;

  // Cannot stack two items on the exact same tile
  if (decorations.some((d) => d.tx === tx && d.ty === ty)) return false;

  return true;
}
