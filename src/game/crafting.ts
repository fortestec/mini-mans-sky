import {
  AccessoryId,
  EquipmentState,
  Inventory,
  MachineType,
  OutfitId,
  ResourceId,
  ToolId,
} from './types';

export type CraftCost = Partial<Record<ResourceId | 'units', number>>;

export interface StationDefinition {
  type: MachineType;
  tier: 1 | 2 | 3;
  name: string;
  shortName: string;
  desc: string;
  unlocksLabel: string;
  accentColor: string;
  requiresStations: MachineType[];
  cost: CraftCost;
}

export interface ComponentRecipe {
  id: string;
  outputResource: ResourceId | 'shield_refill';
  outputAmount: number;
  name: string;
  desc: string;
  station: MachineType | 'hand';
  cost: CraftCost;
}

export interface OutfitDefinition {
  id: OutfitId;
  tier: 1 | 2 | 3 | 4;
  name: string;
  desc: string;
  bonusLabel: string;
  station: 'tailor_bench';
  cost: CraftCost;
  // Live gameplay bonuses
  shieldBonus: number;
  speedBonusPct: number;
  stormResistPct: number; // 0..0.75 reduction in storm shield drain
  // Visual pixel-art suit palette
  suitMain: string;
  suitBright: string;
  suitShade: string;
  accent: string;
  accentHi: string;
  visor: string;
}

export interface ToolDefinition {
  id: ToolId;
  tier: 1 | 2 | 3 | 4;
  name: string;
  desc: string;
  bonusLabel: string;
  station: 'tool_bench';
  cost: CraftCost;
  miningSpeedMult: number;
  miningYieldBonus: number;
  miningRangeBonus: number;
  accentColor: string;
}

export interface AccessoryDefinition {
  id: AccessoryId;
  tier: 1 | 2 | 3;
  name: string;
  desc: string;
  bonusLabel: string;
  station: 'accessory_bench';
  cost: CraftCost;
  backpackCapBonus: number;
  speedBonusPct: number;
  shieldBonus: number;
  scanRangeBonus: number;
  pickupRadiusMult: number;
  accentColor: string;
}

export const DEFAULT_EQUIPMENT: EquipmentState = {
  equippedOutfit: 'pioneer_suit',
  unlockedOutfits: ['pioneer_suit'],
  equippedTool: 'basic_cutter',
  unlockedTools: ['basic_cutter'],
  equippedAccessories: [],
  unlockedAccessories: [],
};

// =========================================================
// 7-STATION TIERED TECH TREE (Tier 1 -> Tier 2 -> Tier 3)
// =========================================================
export const STATION_CATALOG: StationDefinition[] = [
  {
    type: 'basic_bench',
    tier: 1,
    name: 'Bancada Básica',
    shortName: 'B. Básica',
    desc: 'Primeira bancada essencial. Processa Liga Refinada e Fibra Sintética para liberar todas as outras estações.',
    unlocksLabel: 'Base do Tech Tree · Liga & Fibra',
    accentColor: '#F59E0B',
    requiresStations: [],
    cost: { carbon: 8, iron: 10, units: 20 },
  },
  {
    type: 'tool_bench',
    tier: 2,
    name: 'Mesa de Ferramentas',
    shortName: 'Ferramentas',
    desc: 'Fabrica ferramentas de mineração avançadas e o componente exclusivo Circuito de Precisão.',
    unlocksLabel: 'Ferramentas · Circuito de Precisão',
    accentColor: '#EAB308',
    requiresStations: ['basic_bench'],
    cost: { iron: 10, silicon: 8, refinedAlloy: 2, units: 55 },
  },
  {
    type: 'tailor_bench',
    tier: 2,
    name: 'Estação de Roupas',
    shortName: 'Roupas',
    desc: 'Costura trajes planetários (polar, anti-ácido, titã) e fabrica o componente exclusivo Malha Blindada.',
    unlocksLabel: 'Roupas/Trajes · Malha Blindada',
    accentColor: '#34D399',
    requiresStations: ['basic_bench'],
    cost: { carbon: 12, silicon: 6, synthFiber: 2, units: 55 },
  },
  {
    type: 'accessory_bench',
    tier: 2,
    name: 'Bancada de Acessórios',
    shortName: 'Acessórios',
    desc: 'Cria mochilas maiores, botas gravitacionais, módulos de escudo e o exclusivo Cristal Ressonante.',
    unlocksLabel: 'Acessórios · Cristal Ressonante',
    accentColor: '#A78BFA',
    requiresStations: ['basic_bench'],
    cost: { silicon: 10, ether: 6, refinedAlloy: 1, synthFiber: 1, units: 70 },
  },
  {
    type: 'weapon_bench',
    tier: 3,
    name: 'Bancada de Armas',
    shortName: 'Armas',
    desc: 'Arsenal modular para fabricar e evoluir todas as 5 armas. Depende da Mesa de Ferramentas.',
    unlocksLabel: 'Fabricação & Upgrades de Armas',
    accentColor: '#F472B6',
    requiresStations: ['tool_bench'],
    cost: { iron: 14, ether: 4, refinedAlloy: 2, precisionCircuit: 2, units: 95 },
  },
  {
    type: 'suit_forge',
    tier: 3,
    name: 'Forja de Exotraje',
    shortName: 'Forja Traje',
    desc: 'Evolui sistemas internos do Exotraje (Escudo, Jato, Scanner, Multitool). Depende da Estação de Roupas.',
    unlocksLabel: 'Upgrades do Exotraje',
    accentColor: '#38BDF8',
    requiresStations: ['tailor_bench'],
    cost: { iron: 12, silicon: 8, armorWeave: 2, units: 95 },
  },
  {
    type: 'ship_yard',
    tier: 3,
    name: 'Estação Naval',
    shortName: 'Est. Naval',
    desc: 'Engenharia pesada para evoluir Casco, Cabine, Porão e Hiperpropulsor. Depende de Ferramentas e Acessórios.',
    unlocksLabel: 'Upgrades & Pintura da Nave',
    accentColor: '#FB923C',
    requiresStations: ['tool_bench', 'accessory_bench'],
    cost: { iron: 18, precisionCircuit: 2, resonantCrystal: 2, units: 130 },
  },
];

// =========================================================
// COMPONENT & CONSUMABLE RECIPES (Cross-Station Dependency!)
// =========================================================
export const COMPONENT_RECIPES: ComponentRecipe[] = [
  {
    id: 'craft_thruster_fuel',
    outputResource: 'thrusterFuel',
    outputAmount: 1,
    name: 'Combustível de Nave',
    desc: 'Necessário para dar partida e voar com a nave.',
    station: 'hand',
    cost: { carbon: 8, silicon: 6 },
  },
  {
    id: 'craft_warp_fuel',
    outputResource: 'warpFuel',
    outputAmount: 1,
    name: 'Célula de Dobra',
    desc: 'Combustível de salto entre sistemas e galáxias.',
    station: 'hand',
    cost: { carbon: 10, ether: 8 },
  },
  {
    id: 'craft_shield_cell',
    outputResource: 'shield_refill',
    outputAmount: 1,
    name: 'Recarga de Escudo',
    desc: 'Restaura 100% do escudo do exotraje imediatamente.',
    station: 'hand',
    cost: { carbon: 6 },
  },
  {
    id: 'craft_refined_alloy',
    outputResource: 'refinedAlloy',
    outputAmount: 2,
    name: 'Liga Refinada',
    desc: 'Metal industrial fundido na Bancada Básica. Necessário para Ferramentas e Acessórios.',
    station: 'basic_bench',
    cost: { iron: 6, carbon: 4 },
  },
  {
    id: 'craft_synth_fiber',
    outputResource: 'synthFiber',
    outputAmount: 2,
    name: 'Fibra Sintética',
    desc: 'Tecido espacial sintético feito na Bancada Básica. Necessário para Roupas e Acessórios.',
    station: 'basic_bench',
    cost: { carbon: 6, silicon: 4 },
  },
  {
    id: 'craft_precision_circuit',
    outputResource: 'precisionCircuit',
    outputAmount: 2,
    name: 'Circuito de Precisão',
    desc: 'Craft exclusivo da Mesa de Ferramentas! Obrigatório para Bancada de Armas e Estação Naval.',
    station: 'tool_bench',
    cost: { refinedAlloy: 2, silicon: 6, ether: 3 },
  },
  {
    id: 'craft_armor_weave',
    outputResource: 'armorWeave',
    outputAmount: 2,
    name: 'Malha Blindada',
    desc: 'Craft exclusivo da Estação de Roupas! Obrigatório para Forja de Exotraje e trajes pesados.',
    station: 'tailor_bench',
    cost: { synthFiber: 2, iron: 6, ether: 3 },
  },
  {
    id: 'craft_resonant_crystal',
    outputResource: 'resonantCrystal',
    outputAmount: 2,
    name: 'Cristal Ressonante',
    desc: 'Craft exclusivo da Bancada de Acessórios! Obrigatório para Estação Naval e equipamentos avançados.',
    station: 'accessory_bench',
    cost: { ether: 8, silicon: 4, refinedAlloy: 1 },
  },
];

// =========================================================
// OUTFITS / ROUPAS (Estação de Roupas)
// =========================================================
export const OUTFITS_CATALOG: OutfitDefinition[] = [
  {
    id: 'pioneer_suit',
    tier: 1,
    name: 'Traje Pioneiro',
    desc: 'Traje padrão de exploração espacial leve e equilibrado.',
    bonusLabel: 'Base · Sem penalidades',
    station: 'tailor_bench',
    cost: {},
    shieldBonus: 0,
    speedBonusPct: 0,
    stormResistPct: 0,
    suitMain: '#E2E8F0',
    suitBright: '#F8FAFC',
    suitShade: '#94A3B8',
    accent: '#F97316',
    accentHi: '#FDBA74',
    visor: '#38BDF8',
  },
  {
    id: 'polar_parka',
    tier: 2,
    name: 'Casaco Polar Térmico',
    desc: 'Isolamento criogênico reforçado para planetas gelados e nevascas.',
    bonusLabel: '+20 Escudo · -40% dano climático · +6% Vel.',
    station: 'tailor_bench',
    cost: { synthFiber: 3, carbon: 10, units: 120 },
    shieldBonus: 20,
    speedBonusPct: 6,
    stormResistPct: 0.4,
    suitMain: '#DBEAFE',
    suitBright: '#EFF6FF',
    suitShade: '#60A5FA',
    accent: '#0284C7',
    accentHi: '#7DD3FC',
    visor: '#FACC15',
  },
  {
    id: 'hazmat_rig',
    tier: 2,
    name: 'Traje Hazmat Anti-Ácido',
    desc: 'Vedação hermética que resiste a chuvas ácidas, tempestades de areia e esporos.',
    bonusLabel: '+30 Escudo · -55% dano climático',
    station: 'tailor_bench',
    cost: { synthFiber: 3, armorWeave: 2, silicon: 10, units: 220 },
    shieldBonus: 30,
    speedBonusPct: 4,
    stormResistPct: 0.55,
    suitMain: '#FDE047',
    suitBright: '#FEF9C3',
    suitShade: '#CA8A04',
    accent: '#10B981',
    accentHi: '#6EE7B7',
    visor: '#22D3EE',
  },
  {
    id: 'titan_plate',
    tier: 3,
    name: 'Armadura Titã Orbital',
    desc: 'Placas de liga pesada com Malha Blindada para enfrentar dungeons e chefes.',
    bonusLabel: '+70 Escudo · -60% dano climático',
    station: 'tailor_bench',
    cost: { armorWeave: 4, refinedAlloy: 4, ether: 10, units: 420 },
    shieldBonus: 70,
    speedBonusPct: 2,
    stormResistPct: 0.6,
    suitMain: '#475569',
    suitBright: '#94A3B8',
    suitShade: '#1E293B',
    accent: '#EF4444',
    accentHi: '#FCA5A5',
    visor: '#F59E0B',
  },
  {
    id: 'nebula_mantle',
    tier: 4,
    name: 'Manto Estelar Anômalo',
    desc: 'Traje lendário tecido com Cristal Ressonante e Núcleo Ancestral.',
    bonusLabel: '+95 Escudo · +16% Vel. · -75% dano climático',
    station: 'tailor_bench',
    cost: { armorWeave: 4, resonantCrystal: 3, ancientCore: 1, units: 780 },
    shieldBonus: 95,
    speedBonusPct: 16,
    stormResistPct: 0.75,
    suitMain: '#581C87',
    suitBright: '#A855F7',
    suitShade: '#2E1065',
    accent: '#F472B6',
    accentHi: '#FDE047',
    visor: '#67E8F9',
  },
];

// =========================================================
// TOOLS / FERRAMENTAS (Mesa de Ferramentas)
// =========================================================
export const TOOLS_CATALOG: ToolDefinition[] = [
  {
    id: 'basic_cutter',
    tier: 1,
    name: 'Cortador de Campo Mk.I',
    desc: 'Ferramenta inicial de coleta de flora e minérios básicos.',
    bonusLabel: 'Mineração 1.0x',
    station: 'tool_bench',
    cost: {},
    miningSpeedMult: 1.0,
    miningYieldBonus: 0,
    miningRangeBonus: 0,
    accentColor: '#94A3B8',
  },
  {
    id: 'plasma_pick',
    tier: 2,
    name: 'Picareta de Plasma',
    desc: 'Feixe térmico concentrado que acelera a extração de rochas e cristais.',
    bonusLabel: '+45% Vel. Mineração · +2 Recurso/nó',
    station: 'tool_bench',
    cost: { refinedAlloy: 3, silicon: 8, units: 130 },
    miningSpeedMult: 1.45,
    miningYieldBonus: 2,
    miningRangeBonus: 0.6,
    accentColor: '#FB923C',
  },
  {
    id: 'titanium_drill',
    tier: 3,
    name: 'Broca Sônica de Titânio',
    desc: 'Usa Circuitos de Precisão para pulverizar depósitos densos em segundos.',
    bonusLabel: '+95% Vel. Mineração · +4 Recurso/nó · +1.2m Alcance',
    station: 'tool_bench',
    cost: { refinedAlloy: 4, precisionCircuit: 3, ether: 10, units: 340 },
    miningSpeedMult: 1.95,
    miningYieldBonus: 4,
    miningRangeBonus: 1.2,
    accentColor: '#FACC15',
  },
  {
    id: 'quantum_extractor',
    tier: 4,
    name: 'Extrator Quântico',
    desc: 'Ferramenta suprema com Cristal Ressonante e Núcleo Ancestral.',
    bonusLabel: '+165% Vel. Mineração · +7 Recurso/nó · +2.0m Alcance',
    station: 'tool_bench',
    cost: { precisionCircuit: 4, resonantCrystal: 3, ancientCore: 1, units: 680 },
    miningSpeedMult: 2.65,
    miningYieldBonus: 7,
    miningRangeBonus: 2.0,
    accentColor: '#22D3EE',
  },
];

// =========================================================
// ACCESSORIES / ACESSÓRIOS (Bancada de Acessórios — 2 Slots!)
// =========================================================
export const ACCESSORIES_CATALOG: AccessoryDefinition[] = [
  {
    id: 'pack_tactical',
    tier: 1,
    name: 'Mochila Tática',
    desc: 'Compartimentos reforçados que expandem o inventário pessoal do explorador.',
    bonusLabel: '+120 Capacidade na Mochila',
    station: 'accessory_bench',
    cost: { synthFiber: 3, refinedAlloy: 2, units: 110 },
    backpackCapBonus: 120,
    speedBonusPct: 0,
    shieldBonus: 0,
    scanRangeBonus: 0,
    pickupRadiusMult: 1,
    accentColor: '#F59E0B',
  },
  {
    id: 'pack_quantum',
    tier: 3,
    name: 'Mochila Dimensional',
    desc: 'Compressão subespacial para carregar expedições inteiras longe da nave.',
    bonusLabel: '+280 Capacidade na Mochila',
    station: 'accessory_bench',
    cost: { synthFiber: 4, resonantCrystal: 3, armorWeave: 2, units: 420 },
    backpackCapBonus: 280,
    speedBonusPct: 0,
    shieldBonus: 0,
    scanRangeBonus: 0,
    pickupRadiusMult: 1,
    accentColor: '#C084FC',
  },
  {
    id: 'boots_grav',
    tier: 2,
    name: 'Botas Gravitacionais',
    desc: 'Micropropulsores nas solas aumentam agilidade em terreno acidentado e tempestades.',
    bonusLabel: '+22% Velocidade a pé',
    station: 'accessory_bench',
    cost: { refinedAlloy: 3, precisionCircuit: 2, units: 210 },
    backpackCapBonus: 0,
    speedBonusPct: 22,
    shieldBonus: 0,
    scanRangeBonus: 0,
    pickupRadiusMult: 1,
    accentColor: '#38BDF8',
  },
  {
    id: 'core_aegis',
    tier: 2,
    name: 'Núcleo Égide',
    desc: 'Amuleto gerador que projeta uma camada extra de proteção energética.',
    bonusLabel: '+50 Escudo Máximo',
    station: 'accessory_bench',
    cost: { resonantCrystal: 2, armorWeave: 2, units: 260 },
    backpackCapBonus: 0,
    speedBonusPct: 0,
    shieldBonus: 50,
    scanRangeBonus: 0,
    pickupRadiusMult: 1,
    accentColor: '#34D399',
  },
  {
    id: 'visor_omni',
    tier: 2,
    name: 'Visor Analítico Omni',
    desc: 'Amplia drasticamente o raio do scanner para localizar cavernas e dungeons raras.',
    bonusLabel: '+55% Alcance do Scanner',
    station: 'accessory_bench',
    cost: { precisionCircuit: 2, resonantCrystal: 2, units: 240 },
    backpackCapBonus: 0,
    speedBonusPct: 0,
    shieldBonus: 0,
    scanRangeBonus: 45,
    pickupRadiusMult: 1,
    accentColor: '#22D3EE',
  },
  {
    id: 'magnet_coil',
    tier: 1,
    name: 'Bobina Magnética',
    desc: 'Atrai automaticamente drops de monstros e cristais a longa distância.',
    bonusLabel: '+130% Raio de Coleta · +40 Mochila',
    station: 'accessory_bench',
    cost: { refinedAlloy: 2, silicon: 8, ether: 4, units: 150 },
    backpackCapBonus: 40,
    speedBonusPct: 0,
    shieldBonus: 0,
    scanRangeBonus: 0,
    pickupRadiusMult: 2.3,
    accentColor: '#F472B6',
  },
];

// =========================================================
// HELPERS & AGGREGATED GEAR BONUSES
// =========================================================
export function isStationType(value: string): value is MachineType {
  return STATION_CATALOG.some((s) => s.type === value);
}

export function getStationDef(type: MachineType): StationDefinition {
  return STATION_CATALOG.find((s) => s.type === type) || STATION_CATALOG[0];
}

export function getOutfitDef(id: OutfitId): OutfitDefinition {
  return OUTFITS_CATALOG.find((o) => o.id === id) || OUTFITS_CATALOG[0];
}

export function getToolDef(id: ToolId): ToolDefinition {
  return TOOLS_CATALOG.find((t) => t.id === id) || TOOLS_CATALOG[0];
}

export function getAccessoryDef(id: AccessoryId): AccessoryDefinition {
  return ACCESSORIES_CATALOG.find((a) => a.id === id) || ACCESSORIES_CATALOG[0];
}

export function getEquipmentBonuses(eq: EquipmentState) {
  const outfit = getOutfitDef(eq.equippedOutfit);
  const tool = getToolDef(eq.equippedTool);
  let backpackCapBonus = 0;
  let speedBonusPct = outfit.speedBonusPct;
  let shieldBonus = outfit.shieldBonus;
  let scanRangeBonus = 0;
  let pickupRadiusMult = 1;

  for (const accId of eq.equippedAccessories) {
    const acc = getAccessoryDef(accId);
    backpackCapBonus += acc.backpackCapBonus;
    speedBonusPct += acc.speedBonusPct;
    shieldBonus += acc.shieldBonus;
    scanRangeBonus += acc.scanRangeBonus;
    pickupRadiusMult = Math.max(pickupRadiusMult, acc.pickupRadiusMult);
  }

  return {
    outfit,
    tool,
    backpackCapBonus,
    speedMult: 1 + speedBonusPct / 100,
    shieldBonus,
    stormResistPct: outfit.stormResistPct,
    miningSpeedMult: tool.miningSpeedMult,
    miningYieldBonus: tool.miningYieldBonus,
    miningRangeBonus: tool.miningRangeBonus,
    scanRangeBonus,
    pickupRadiusMult,
  };
}

export function getMaxPlayerCargoCapacity(eq: EquipmentState): number {
  return 200 + getEquipmentBonuses(eq).backpackCapBonus;
}

export function combineInventories(playerInv: Inventory, shipInv: Inventory | null): Inventory {
  if (!shipInv) return playerInv;
  return {
    carbon: playerInv.carbon + shipInv.carbon,
    iron: playerInv.iron + shipInv.iron,
    silicon: playerInv.silicon + shipInv.silicon,
    ether: playerInv.ether + shipInv.ether,
    thrusterFuel: playerInv.thrusterFuel + shipInv.thrusterFuel,
    warpFuel: playerInv.warpFuel + shipInv.warpFuel,
    ancientCore: playerInv.ancientCore + shipInv.ancientCore,
    refinedAlloy: playerInv.refinedAlloy + shipInv.refinedAlloy,
    synthFiber: playerInv.synthFiber + shipInv.synthFiber,
    precisionCircuit: playerInv.precisionCircuit + shipInv.precisionCircuit,
    armorWeave: playerInv.armorWeave + shipInv.armorWeave,
    resonantCrystal: playerInv.resonantCrystal + shipInv.resonantCrystal,
    units: playerInv.units,
  };
}

export function canAffordCraftCost(inv: Inventory, cost: CraftCost): boolean {
  for (const [key, req] of Object.entries(cost)) {
    if (!req || req <= 0) continue;
    const k = key as keyof Inventory;
    if ((inv[k] || 0) < req) return false;
  }
  return true;
}

export function deductCraftCostFromPools(
  playerInv: Inventory,
  shipInv: Inventory,
  canUseShip: boolean,
  cost: CraftCost
): { nextPlayer: Inventory; nextShip: Inventory; ok: boolean } {
  const pool = combineInventories(playerInv, canUseShip ? shipInv : null);
  if (!canAffordCraftCost(pool, cost)) {
    return { nextPlayer: playerInv, nextShip: shipInv, ok: false };
  }

  const nextPlayer: Inventory = { ...playerInv };
  const nextShip: Inventory = { ...shipInv };

  for (const [key, req] of Object.entries(cost)) {
    if (!req || req <= 0) continue;
    const k = key as keyof Inventory;
    if (k === 'units') {
      nextPlayer.units = Math.max(0, nextPlayer.units - req);
      continue;
    }
    const takeFromPlayer = Math.min(nextPlayer[k], req);
    nextPlayer[k] -= takeFromPlayer;
    const rem = req - takeFromPlayer;
    if (rem > 0 && canUseShip) {
      nextShip[k] = Math.max(0, nextShip[k] - rem);
    }
  }

  return { nextPlayer, nextShip, ok: true };
}

export function getMissingStationReqs(
  stationType: MachineType,
  builtStations: Set<MachineType>
): MachineType[] {
  const def = getStationDef(stationType);
  return def.requiresStations.filter((req) => !builtStations.has(req));
}

export function formatCraftCostParts(
  cost: CraftCost,
  inventory?: Inventory
): { key: keyof Inventory; amount: number; short: string; label: string; hasEnough: boolean }[] {
  const labels: Record<keyof Inventory, string> = {
    carbon: 'C',
    iron: 'Fe',
    silicon: 'Si',
    ether: 'Et',
    thrusterFuel: 'Comb',
    warpFuel: 'Db',
    ancientCore: 'Núc',
    refinedAlloy: 'Liga',
    synthFiber: 'Fibra',
    precisionCircuit: 'Circ',
    armorWeave: 'Malha',
    resonantCrystal: 'Cris',
    units: 'U',
  };
  const out: {
    key: keyof Inventory;
    amount: number;
    short: string;
    label: string;
    hasEnough: boolean;
  }[] = [];
  for (const [k, v] of Object.entries(cost)) {
    if (!v || v <= 0) continue;
    const key = k as keyof Inventory;
    const short = labels[key];
    out.push({
      key,
      amount: v,
      short,
      label: short,
      hasEnough: inventory ? (inventory[key] || 0) >= v : true,
    });
  }
  return out;
}
