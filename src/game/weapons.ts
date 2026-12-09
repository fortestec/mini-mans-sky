import { Inventory, MachineType, WeaponId, WeaponLoadout } from './types';

export interface ResourceCost {
  carbon: number;
  iron: number;
  silicon: number;
  ether: number;
  ancientCore: number;
  units: number;
}

export interface WeaponDefinition {
  id: WeaponId;
  tier: 1 | 2 | 3 | 4 | 5;
  name: string;
  shortName: string;
  role: string;
  desc: string;
  color: string;
  glowColor: string;
  maxLevel: number;
  // Base stats at Lv. 1
  baseDamage: number;
  damagePerLevel: number;
  baseCooldown: number; // sec
  cooldownPerLevel: number;
  rangeTiles: number;
  projectileSpeed: number;
  projectileLife: number;
  pelletsBase: number;
  spreadRad: number;
  special: 'none' | 'spread' | 'cryo_slow' | 'chain_arc' | 'gravity_aoe';
  craftCost: ResourceCost; // Cost to unlock (Lv 0 -> 1)
  upgradeCosts: ResourceCost[]; // Costs for Lv 1->2, 2->3, 3->4, 4->5
}

export interface MachineDefinition {
  type: MachineType;
  name: string;
  shortName: string;
  desc: string;
  unlocksLabel: string;
  accentColor: string;
  cost: ResourceCost;
}

export const DEFAULT_WEAPONS: WeaponLoadout = {
  equipped: 'pulse_laser',
  levels: {
    pulse_laser: 1,
    plasma_shotgun: 0,
    cryo_rifle: 0,
    arc_cannon: 0,
    singularity_lance: 0,
  },
};

export const WEAPONS_CATALOG: WeaponDefinition[] = [
  {
    id: 'pulse_laser',
    tier: 1,
    name: 'Laser de Pulso Mk.I',
    shortName: 'Pulso',
    role: 'Tier 1 · Precisão',
    desc: 'Disparos energéticos estáveis e rápidos. Confiável em qualquer ambiente.',
    color: '#38BDF8',
    glowColor: '#7DD3FC',
    maxLevel: 5,
    baseDamage: 16,
    damagePerLevel: 7,
    baseCooldown: 0.25,
    cooldownPerLevel: 0.022,
    rangeTiles: 7.4,
    projectileSpeed: 245,
    projectileLife: 0.62,
    pelletsBase: 1,
    spreadRad: 0,
    special: 'none',
    craftCost: { carbon: 0, iron: 0, silicon: 0, ether: 0, ancientCore: 0, units: 0 },
    upgradeCosts: [
      { carbon: 8, iron: 12, silicon: 4, ether: 0, ancientCore: 0, units: 90 },
      { carbon: 14, iron: 20, silicon: 10, ether: 6, ancientCore: 0, units: 210 },
      { carbon: 22, iron: 32, silicon: 18, ether: 12, ancientCore: 0, units: 420 },
      { carbon: 32, iron: 46, silicon: 26, ether: 22, ancientCore: 0, units: 760 },
    ],
  },
  {
    id: 'plasma_shotgun',
    tier: 2,
    name: 'Espingarda de Plasma',
    shortName: 'Plasma',
    role: 'Tier 2 · Rajada Curta',
    desc: 'Dispara um leque de 3 a 5 esferas de plasma incandescentes. Letal de perto.',
    color: '#FB923C',
    glowColor: '#FDE047',
    maxLevel: 5,
    baseDamage: 14,
    damagePerLevel: 5,
    baseCooldown: 0.48,
    cooldownPerLevel: 0.032,
    rangeTiles: 5.4,
    projectileSpeed: 220,
    projectileLife: 0.42,
    pelletsBase: 3,
    spreadRad: 0.36,
    special: 'spread',
    craftCost: { carbon: 14, iron: 22, silicon: 14, ether: 4, ancientCore: 0, units: 180 },
    upgradeCosts: [
      { carbon: 16, iron: 24, silicon: 16, ether: 8, ancientCore: 0, units: 240 },
      { carbon: 24, iron: 36, silicon: 24, ether: 14, ancientCore: 0, units: 460 },
      { carbon: 34, iron: 50, silicon: 34, ether: 24, ancientCore: 0, units: 780 },
      { carbon: 46, iron: 68, silicon: 46, ether: 36, ancientCore: 1, units: 1250 },
    ],
  },
  {
    id: 'cryo_rifle',
    tier: 3,
    name: 'Rifle Criogênico',
    shortName: 'Crio',
    role: 'Tier 3 · Longo Alcance + Gelo',
    desc: 'Projétil de gelo veloz de longo alcance que congela e desacelera inimigos em 55%.',
    color: '#22D3EE',
    glowColor: '#CFFAFE',
    maxLevel: 5,
    baseDamage: 32,
    damagePerLevel: 11,
    baseCooldown: 0.36,
    cooldownPerLevel: 0.026,
    rangeTiles: 9.6,
    projectileSpeed: 315,
    projectileLife: 0.72,
    pelletsBase: 1,
    spreadRad: 0,
    special: 'cryo_slow',
    craftCost: { carbon: 18, iron: 28, silicon: 26, ether: 14, ancientCore: 0, units: 360 },
    upgradeCosts: [
      { carbon: 20, iron: 32, silicon: 28, ether: 18, ancientCore: 0, units: 420 },
      { carbon: 28, iron: 44, silicon: 38, ether: 26, ancientCore: 0, units: 720 },
      { carbon: 40, iron: 60, silicon: 52, ether: 38, ancientCore: 1, units: 1150 },
      { carbon: 54, iron: 80, silicon: 68, ether: 54, ancientCore: 1, units: 1680 },
    ],
  },
  {
    id: 'arc_cannon',
    tier: 4,
    name: 'Canhão Voltaico',
    shortName: 'Voltaico',
    role: 'Tier 4 · Raio em Cadeia',
    desc: 'Descarga elétrica de alta voltagem que salta automaticamente para inimigos próximos.',
    color: '#A78BFA',
    glowColor: '#E9D5FF',
    maxLevel: 5,
    baseDamage: 48,
    damagePerLevel: 15,
    baseCooldown: 0.42,
    cooldownPerLevel: 0.03,
    rangeTiles: 8.8,
    projectileSpeed: 330,
    projectileLife: 0.65,
    pelletsBase: 1,
    spreadRad: 0,
    special: 'chain_arc',
    craftCost: { carbon: 24, iron: 42, silicon: 36, ether: 28, ancientCore: 1, units: 680 },
    upgradeCosts: [
      { carbon: 26, iron: 46, silicon: 40, ether: 32, ancientCore: 0, units: 720 },
      { carbon: 36, iron: 60, silicon: 52, ether: 44, ancientCore: 1, units: 1120 },
      { carbon: 48, iron: 78, silicon: 68, ether: 58, ancientCore: 1, units: 1620 },
      { carbon: 64, iron: 98, silicon: 84, ether: 76, ancientCore: 2, units: 2250 },
    ],
  },
  {
    id: 'singularity_lance',
    tier: 5,
    name: 'Lança-Singularidade',
    shortName: 'Singular.',
    role: 'Tier 5 · Lendária Explosiva',
    desc: 'Forjada com Núcleo Ancestral. Dispara orbe gravitacional com explosão em área massiva.',
    color: '#F472B6',
    glowColor: '#FDE047',
    maxLevel: 5,
    baseDamage: 84,
    damagePerLevel: 24,
    baseCooldown: 0.56,
    cooldownPerLevel: 0.038,
    rangeTiles: 9.8,
    projectileSpeed: 260,
    projectileLife: 0.85,
    pelletsBase: 1,
    spreadRad: 0,
    special: 'gravity_aoe',
    craftCost: { carbon: 34, iron: 58, silicon: 48, ether: 46, ancientCore: 2, units: 1250 },
    upgradeCosts: [
      { carbon: 38, iron: 64, silicon: 54, ether: 50, ancientCore: 1, units: 1350 },
      { carbon: 48, iron: 80, silicon: 68, ether: 66, ancientCore: 1, units: 1950 },
      { carbon: 62, iron: 98, silicon: 84, ether: 84, ancientCore: 2, units: 2650 },
      { carbon: 80, iron: 120, silicon: 104, ether: 108, ancientCore: 2, units: 3500 },
    ],
  },
];

export const MACHINE_CATALOG: MachineDefinition[] = [
  {
    type: 'suit_forge',
    name: 'Forja de Exotraje',
    shortName: 'Forja Traje',
    desc: 'Estação técnica obrigatória para evoluir Escudo, Jato, Scanner e Multitool.',
    unlocksLabel: 'Libera Upgrades do Traje',
    accentColor: '#38BDF8',
    cost: { carbon: 10, iron: 12, silicon: 6, ether: 0, ancientCore: 0, units: 50 },
  },
  {
    type: 'weapon_bench',
    name: 'Bancada de Armas',
    shortName: 'Banc. Armas',
    desc: 'Arsenal modular obrigatório para fabricar novas armas e melhorar cada arma até o Nv. 5.',
    unlocksLabel: 'Libera Fabricação e Upgrades de Armas',
    accentColor: '#F472B6',
    cost: { carbon: 8, iron: 14, silicon: 10, ether: 2, ancientCore: 0, units: 65 },
  },
  {
    type: 'ship_yard',
    name: 'Estação Naval',
    shortName: 'Est. Naval',
    desc: 'Unidade de engenharia obrigatória para evoluir Casco, Cabine, Propulsores, Porão e Dobra.',
    unlocksLabel: 'Libera Upgrades da Nave',
    accentColor: '#FB923C',
    cost: { carbon: 12, iron: 20, silicon: 12, ether: 6, ancientCore: 0, units: 90 },
  },
];

export function getWeaponDef(id: WeaponId): WeaponDefinition {
  return WEAPONS_CATALOG.find((w) => w.id === id) || WEAPONS_CATALOG[0];
}

export function getMachineDef(type: MachineType): MachineDefinition {
  return MACHINE_CATALOG.find((m) => m.type === type) || MACHINE_CATALOG[0];
}

export function canAffordCost(inv: Inventory, cost: ResourceCost): boolean {
  return (
    inv.carbon >= cost.carbon &&
    inv.iron >= cost.iron &&
    inv.silicon >= cost.silicon &&
    inv.ether >= cost.ether &&
    inv.ancientCore >= cost.ancientCore &&
    inv.units >= cost.units
  );
}

export function getWeaponRuntimeStats(id: WeaponId, level: number) {
  const def = getWeaponDef(id);
  const lvl = Math.max(1, Math.min(def.maxLevel, level));
  const damage = def.baseDamage + (lvl - 1) * def.damagePerLevel;
  const cooldown = Math.max(0.11, def.baseCooldown - (lvl - 1) * def.cooldownPerLevel);
  const pellets =
    def.special === 'spread' ? def.pelletsBase + (lvl >= 3 ? 1 : 0) + (lvl >= 5 ? 1 : 0) : 1;
  const aoeRadius = def.special === 'gravity_aoe' ? 2.1 + (lvl - 1) * 0.35 : 0;
  const chainTargets = def.special === 'chain_arc' ? 2 + (lvl >= 4 ? 1 : 0) : 0;
  const slowSeconds = def.special === 'cryo_slow' ? 2.2 + (lvl - 1) * 0.45 : 0;
  return {
    def,
    level: lvl,
    damage,
    cooldown,
    pellets,
    aoeRadius,
    chainTargets,
    slowSeconds,
  };
}
