import { fbm2D, hash2D, hashString, mulberry32, pick, range } from './rng';
import {
  AtmosphereProfile,
  BiomePalette,
  BiomeType,
  BossAttackPattern,
  ChunkData,
  EconomyType,
  GalaxyInfo,
  MobBlueprint,
  MobBodyShape,
  MobEntity,
  MobHeadStyle,
  PlanetData,
  ResourceId,
  SecurityLevel,
  SellableResourceId,
  ShipPaintId,
  SpaceAnomaly,
  SpaceAsteroid,
  SpacePirate,
  StarColor,
  StarSystem,
  TileKind,
  UndergroundArchetype,
  UndergroundMap,
  UndergroundTile,
  WeatherEventProfile,
  WeatherType,
  WorldProp,
} from './types';

export const CHUNK_SIZE = 16; // 16x16 tiles per chunk
export const TILE_SIZE = 16; // 16x16 logical pixel art pixels per tile

const SYLLABLES_A = [
  'Kae', 'Vyr', 'Oru', 'Nyr', 'Tae', 'Zel', 'Sol', 'Lum', 'Aet', 'Cor', 'Bel', 'Xan', 'Iri', 'Dra', 'Vel', 'Mor',
];
const SYLLABLES_B = [
  'los', 'ria', 'vex', 'ion', 'ora', 'tis', 'mon', 'ara', 'une', 'eth', 'kar', 'sen', 'dar', 'mir', 'lux', 'pha',
];
const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'IX', 'Prime', 'Major', 'Minor'];

const PEACEFUL_PREFIX = ['Lumi', 'Aero', 'Pipo', 'Nebu', 'Kora', 'Fofo', 'Brio', 'Soli', 'Tilo', 'Miri'];
const PEACEFUL_SUFFIX = ['pod', 'morf', 'lume', 'bicho', 'caris', 'ptero', 'fino', 'ling'];

const HOSTILE_PREFIX = ['Vex', 'Pyro', 'Gelo', 'Krag', 'Nyx', 'Zeno', 'Rax', 'Dread', 'Vora', 'Skar', 'Umbra', 'Cripto'];
const HOSTILE_SUFFIX = ['gnaw', 'stalker', 'fera', 'sauro', 'drilo', 'lito', 'fang', 'claw', 'voro', 'mante'];

const BOSS_TITLES = ['Guardião', 'Colosso', 'Arconte', 'Devastador', 'Titã', 'Soberano'];

const FLORA_PREFIX = ['Fungo', 'Palma', 'Cristal', 'Samambaia', 'Cacto', 'Coral', 'Árvore', 'Esporo'];
const FLORA_SUFFIX = ['Áureo', 'Celeste', 'Estelar', 'Nebular', 'Ancião', 'Prisma', 'Rubro', 'Boreal'];

const BODY_SHAPES_PEACEFUL: MobBodyShape[] = ['quadruped', 'slime', 'beetle', 'floating_eye'];
const BODY_SHAPES_HOSTILE: MobBodyShape[] = ['arachnid', 'biped', 'quadruped', 'floating_eye', 'beetle', 'slime'];
const HEAD_STYLES_PEACEFUL: MobHeadStyle[] = ['antennae', 'crowned', 'cyclops'];
const HEAD_STYLES_HOSTILE: MobHeadStyle[] = ['horned', 'mandibles', 'cyclops', 'masked', 'crowned'];

export const RESOURCE_META: Record<
  ResourceId,
  { name: string; color: string; short: string }
> = {
  carbon: { name: 'Carbono', color: '#4ADE80', short: 'C' },
  iron: { name: 'Ferro', color: '#94A3B8', short: 'Fe' },
  silicon: { name: 'Silício', color: '#FBBF24', short: 'Si' },
  ether: { name: 'Éter', color: '#38BDF8', short: 'Et' },
  thrusterFuel: { name: 'Combustível de Nave', color: '#FB923C', short: 'Comb' },
  warpFuel: { name: 'Célula de Dobra', color: '#F472B6', short: 'Db' },
  ancientCore: { name: 'Núcleo Ancestral', color: '#C084FC', short: 'Núc' },
  refinedAlloy: { name: 'Liga Refinada', color: '#CBD5E1', short: 'Liga' },
  synthFiber: { name: 'Fibra Sintética', color: '#34D399', short: 'Fibra' },
  precisionCircuit: { name: 'Circuito de Precisão', color: '#FACC15', short: 'Circ' },
  armorWeave: { name: 'Malha Blindada', color: '#60A5FA', short: 'Malha' },
  resonantCrystal: { name: 'Cristal Ressonante', color: '#E879F9', short: 'Cris' },
};

interface BiomeTemplate {
  label: string;
  description: string;
  hazard: 'Seguro' | 'Moderado' | 'Extremo';
  tempRange: [number, number];
  weather: WeatherType;
  climateLabels: string[];
  floraDensityLabel: string;
  floraTraits: string[];
  subBiomes: string[];
  atmosphereOptions: AtmosphereProfile[];
  weatherEvent: WeatherEventProfile;
  primaryResource: ResourceId;
  secondaryResource: ResourceId;
  waterLevel: number;
  mobColors: [string, string, string][]; // primary, secondary, eye/projectile
  palettes: BiomePalette[];
}

const BIOME_TEMPLATES: Record<BiomeType, BiomeTemplate> = {
  lush: {
    label: 'Exuberante',
    description: 'Planícies férteis, platôs elevados, cavernas e flora alienígena densa.',
    hazard: 'Seguro',
    tempRange: [18, 28],
    weather: 'spores',
    climateLabels: ['Temperado Úmido', 'Brisa Botânica', 'Tropical Suave'],
    floraDensityLabel: 'Abundante e Bioluminescente',
    floraTraits: [
      'Fotossíntese estelar com pólen luminoso rico em Carbono',
      'Folhagem porosa que filtra a umidade atmosférica',
      'Raízes simbióticas que estabilizam os platôs elevados',
    ],
    subBiomes: ['Planícies Verdejantes', 'Platôs de Samambaia', 'Grutas de Raízes'],
    atmosphereOptions: [
      {
        composition: 'Nitrogênio 72% · Oxigênio 24% · Esporos Orgânicos 4%',
        density: 'Moderada',
        skyToneLabel: 'Esmeralda Luminoso',
        breathable: true,
      },
      {
        composition: 'Nitrogênio 68% · Oxigênio 27% · Vapor de Água 5%',
        density: 'Densa',
        skyToneLabel: 'Âmbar Celeste',
        breathable: true,
      },
    ],
    weatherEvent: {
      kind: 'spore_storm',
      name: 'Tempestade de Esporos Elétricos',
      briefHint: 'Frentes úmidas e cargas estáticas detectadas na troposfera',
      effectSummary: 'Rajadas de esporos luminosos e raios tropicais que recarregam o propulsor a jato mais rápido.',
      tempDeltaC: -4,
      shieldDrainPerSec: 0,
      jetpackBonus: true,
    },
    primaryResource: 'carbon',
    secondaryResource: 'iron',
    waterLevel: 0.31,
    mobColors: [
      ['#F472B6', '#FBCFE8', '#FEF08A'],
      ['#FB923C', '#FED7AA', '#EF4444'],
      ['#38BDF8', '#BAE6FD', '#F43F5E'],
      ['#A78BFA', '#DDD6FE', '#FDE047'],
    ],
    palettes: [
      {
        deepWater: '#12466B',
        shallowWater: '#1D7496',
        waterShimmer: '#60C5E8',
        shore: '#D8C48B',
        ground: '#3A7D56',
        groundAlt: '#316C4A',
        groundSpeck: '#57A371',
        highland: '#4D945F',
        highlandSpeck: '#72BA81',
        cliff: '#62A871',
        cliffFace: '#5C4B42',
        cliffFaceDark: '#3B2F2A',
        cliffTop: '#7BC489',
        floraPrimary: '#22C55E',
        floraSecondary: '#86EFAC',
        floraTrunk: '#6B442A',
        mineralPrimary: '#94A3B8',
        mineralGlow: '#38BDF8',
        ambientTint: 'rgba(46, 204, 113, 0.03)',
        weatherColor: '#BEF264',
        spaceColorA: '#2E8B57',
        spaceColorB: '#1E6F9F',
        atmosphereColor: '#6EE7B7',
      },
      {
        deepWater: '#1C3E6E',
        shallowWater: '#2C6AA0',
        waterShimmer: '#7DD3FC',
        shore: '#E3B987',
        ground: '#9E4B6C',
        groundAlt: '#873E5B',
        groundSpeck: '#C4688D',
        highland: '#B85D82',
        highlandSpeck: '#DA7DA3',
        cliff: '#CC6F94',
        cliffFace: '#5A3A4E',
        cliffFaceDark: '#382231',
        cliffTop: '#E88FB2',
        floraPrimary: '#F59E0B',
        floraSecondary: '#FDE68A',
        floraTrunk: '#5A3A4A',
        mineralPrimary: '#CBD5E1',
        mineralGlow: '#34D399',
        ambientTint: 'rgba(244, 114, 182, 0.04)',
        weatherColor: '#FDE68A',
        spaceColorA: '#B55D7F',
        spaceColorB: '#2C6AA0',
        atmosphereColor: '#F9A8D4',
      },
    ],
  },
  desert: {
    label: 'Desértico',
    description: 'Cânions de arenito em platôs, dunas áridas e ruínas soterradas.',
    hazard: 'Moderado',
    tempRange: [39, 54],
    weather: 'dust',
    climateLabels: ['Árido Escaldante', 'Seco com Ventos Quentes', 'Estépico Solar'],
    floraDensityLabel: 'Esparsa e Espinhosa',
    floraTraits: [
      'Armazena reserva mineral de Silício e água sob casca grossa',
      'Espinhos refletem a radiação solar intensa das dunas',
    ],
    subBiomes: ['Dunas Douradas', 'Mesas de Arenito', 'Fendas Soterradas'],
    atmosphereOptions: [
      {
        composition: 'Nitrogênio 64% · Dióxido de Carbono 22% · Poeira de Sílica 14%',
        density: 'Rarefeita',
        skyToneLabel: 'Ocre Solar',
        breathable: false,
      },
    ],
    weatherEvent: {
      kind: 'sandstorm',
      name: 'Tempestade de Areia Escaldante',
      briefHint: 'Correntes de vento quente e partículas abrasivas em formação',
      effectSummary: 'Ventos de sílica a +28°C reduzem a visibilidade e desgastam o escudo fora da nave ou cavernas.',
      tempDeltaC: 28,
      shieldDrainPerSec: 3.4,
      jetpackBonus: false,
    },
    primaryResource: 'silicon',
    secondaryResource: 'iron',
    waterLevel: 0.19,
    mobColors: [
      ['#DC2626', '#FCA5A5', '#FEF08A'],
      ['#D97706', '#FDE68A', '#38BDF8'],
      ['#7C3AED', '#DDD6FE', '#F97316'],
    ],
    palettes: [
      {
        deepWater: '#1E5B63',
        shallowWater: '#2C828C',
        waterShimmer: '#7AD3DB',
        shore: '#E8C587',
        ground: '#D19A56',
        groundAlt: '#BE8745',
        groundSpeck: '#E5B473',
        highland: '#C27844',
        highlandSpeck: '#DF945D',
        cliff: '#B56338',
        cliffFace: '#7D3D23',
        cliffFaceDark: '#522514',
        cliffTop: '#D98555',
        floraPrimary: '#4D9459',
        floraSecondary: '#86C97E',
        floraTrunk: '#3B6E43',
        mineralPrimary: '#EAB308',
        mineralGlow: '#FEF08A',
        ambientTint: 'rgba(245, 158, 11, 0.05)',
        weatherColor: '#FDE68A',
        spaceColorA: '#D99B52',
        spaceColorB: '#9E5634',
        atmosphereColor: '#FCD34D',
      },
    ],
  },
  frozen: {
    label: 'Glacial',
    description: 'Montanhas de gelo em degraus, cavernas cristalinas e predadores polares.',
    hazard: 'Moderado',
    tempRange: [-68, -24],
    weather: 'snow',
    climateLabels: ['Glacial Cortante', 'Tundra Congelada', 'Subzero Constante'],
    floraDensityLabel: 'Resiliente e Geada',
    floraTraits: [
      'Seiva anticongelante rica em compostos de Carbono e Éter',
      'Cristaliza geada brilhante ao redor das folhas',
    ],
    subBiomes: ['Planícies de Neve', 'Terraços Glaciais', 'Cavernas de Gelo Azul'],
    atmosphereOptions: [
      {
        composition: 'Nitrogênio 78% · Argônio 16% · Cristais de Gelo 6%',
        density: 'Moderada',
        skyToneLabel: 'Azul Boreal',
        breathable: false,
      },
    ],
    weatherEvent: {
      kind: 'blizzard',
      name: 'Nevasca Polar Extrema',
      briefHint: 'Frentes árticas capazes de derrubar a temperatura bruscamente',
      effectSummary: 'Rajadas congelantes de -35°C cobrem o visor de gelo e drenam o escudo térmico exposto.',
      tempDeltaC: -35,
      shieldDrainPerSec: 3.8,
      jetpackBonus: false,
    },
    primaryResource: 'ether',
    secondaryResource: 'iron',
    waterLevel: 0.28,
    mobColors: [
      ['#0284C7', '#BAE6FD', '#F43F5E'],
      ['#6366F1', '#C7D2FE', '#38BDF8'],
      ['#E11D48', '#FDA4AF', '#FEF08A'],
    ],
    palettes: [
      {
        deepWater: '#0F2E4D',
        shallowWater: '#1E5280',
        waterShimmer: '#93C5FD',
        shore: '#B6D5EB',
        ground: '#D6E8F5',
        groundAlt: '#C2DBEE',
        groundSpeck: '#F0F8FF',
        highland: '#B1D2EB',
        highlandSpeck: '#E6F4FF',
        cliff: '#96C1E3',
        cliffFace: '#4F6E91',
        cliffFaceDark: '#2F4661',
        cliffTop: '#D9EEFF',
        floraPrimary: '#2D6A70',
        floraSecondary: '#81D4FA',
        floraTrunk: '#4A3B3B',
        mineralPrimary: '#38BDF8',
        mineralGlow: '#BAE6FD',
        ambientTint: 'rgba(147, 197, 253, 0.05)',
        weatherColor: '#FFFFFF',
        spaceColorA: '#CFE7F7',
        spaceColorB: '#3B82F6',
        atmosphereColor: '#93C5FD',
      },
    ],
  },
  volcanic: {
    label: 'Vulcânico',
    description: 'Platôs de basalto negro, rios de magma e criaturas ígneas hostis.',
    hazard: 'Extremo',
    tempRange: [92, 185],
    weather: 'embers',
    climateLabels: ['Térmico Abrasador', 'Cinzas Incandescentes', 'Atividade Tectônica'],
    floraDensityLabel: 'Pirofítica e Mineralizada',
    floraTraits: [
      'Casca de obsidiana viva alimentada pelo calor geotérmico',
      'Emite brasas vivas ao ser cortada pelo laser',
    ],
    subBiomes: ['Basalto Negro', 'Caldeiras de Magma', 'Tubo de Lava Subterrâneo'],
    atmosphereOptions: [
      {
        composition: 'Dióxido de Enxofre 46% · Dióxido de Carbono 38% · Cinza Vulcânica 16%',
        density: 'Espessa',
        skyToneLabel: 'Carmesim Vulcânico',
        breathable: false,
      },
    ],
    weatherEvent: {
      kind: 'meteor_shower',
      name: 'Chuva de Meteoritos Ígneos',
      briefHint: 'Instabilidade tectônica e detritos incandescentes na alta atmosfera',
      effectSummary: 'Bolas de lava caem do céu marcando áreas de impacto (+45°C); detritos podem deixar Ferro e Silício!',
      tempDeltaC: 45,
      shieldDrainPerSec: 4.2,
      jetpackBonus: false,
    },
    primaryResource: 'iron',
    secondaryResource: 'ether',
    waterLevel: 0.29,
    mobColors: [
      ['#EA580C', '#FDBA74', '#FEF08A'],
      ['#DC2626', '#FCA5A5', '#FACC15'],
      ['#9333EA', '#E9D5FF', '#FB923C'],
    ],
    palettes: [
      {
        deepWater: '#B91C1C',
        shallowWater: '#EA580C',
        waterShimmer: '#FDE047',
        shore: '#443737',
        ground: '#322C30',
        groundAlt: '#272226',
        groundSpeck: '#4D4148',
        highland: '#443940',
        highlandSpeck: '#61505A',
        cliff: '#54464F',
        cliffFace: '#241D21',
        cliffFaceDark: '#140F12',
        cliffTop: '#755F6B',
        floraPrimary: '#F97316',
        floraSecondary: '#FACC15',
        floraTrunk: '#291D1E',
        mineralPrimary: '#78716C',
        mineralGlow: '#FB923C',
        ambientTint: 'rgba(234, 88, 12, 0.06)',
        weatherColor: '#FB923C',
        spaceColorA: '#3B2C32',
        spaceColorB: '#EA580C',
        atmosphereColor: '#FB923C',
      },
    ],
  },
  toxic: {
    label: 'Tóxico',
    description: 'Pântanos ácidos com fungos gigantes e cavernas de esporos.',
    hazard: 'Extremo',
    tempRange: [26, 44],
    weather: 'acidRain',
    climateLabels: ['Neblina Corrosiva', 'Pântano Químico', 'Vapor Ácido'],
    floraDensityLabel: 'Fúngica e Mutagênica',
    floraTraits: [
      'Chapéus gigantes absorvem chuva ácida e destilam Carbono puro',
      'Esporos fosforescentes pulsam quando há tempestade química',
    ],
    subBiomes: ['Brejos Corrosivos', 'Bosques de Fungos', 'Cavernas de Esporos'],
    atmosphereOptions: [
      {
        composition: 'Metano 42% · Amônia 31% · Vapor Sulfúrico 27%',
        density: 'Espessa',
        skyToneLabel: 'Verde Ácido',
        breathable: false,
      },
    ],
    weatherEvent: {
      kind: 'acid_storm',
      name: 'Chuva Ácida Corrosiva',
      briefHint: 'Nuvens saturadas de compostos sulfúricos prontas para precipitar',
      effectSummary: 'Precipitação ácida intensa corrói o exotraje rapidamente; abrigue-se na nave ou em cavernas.',
      tempDeltaC: 9,
      shieldDrainPerSec: 4.8,
      jetpackBonus: false,
    },
    primaryResource: 'carbon',
    secondaryResource: 'silicon',
    waterLevel: 0.34,
    mobColors: [
      ['#84CC16', '#ECFCCB', '#F43F5E'],
      ['#A855F7', '#E9D5FF', '#BEF264'],
      ['#10B981', '#A7F3D0', '#FACC15'],
    ],
    palettes: [
      {
        deepWater: '#365314',
        shallowWater: '#65A30D',
        waterShimmer: '#D9F99D',
        shore: '#5B6947',
        ground: '#42523D',
        groundAlt: '#364432',
        groundSpeck: '#6B825D',
        highland: '#54664B',
        highlandSpeck: '#7F9971',
        cliff: '#667A5B',
        cliffFace: '#323D2D',
        cliffFaceDark: '#1E261B',
        cliffTop: '#88A379',
        floraPrimary: '#A3E635',
        floraSecondary: '#ECFCCB',
        floraTrunk: '#4D3B54',
        mineralPrimary: '#84CC16',
        mineralGlow: '#D9F99D',
        ambientTint: 'rgba(132, 204, 22, 0.05)',
        weatherColor: '#BEF264',
        spaceColorA: '#557A35',
        spaceColorB: '#84CC16',
        atmosphereColor: '#A3E635',
      },
    ],
  },
  crystalline: {
    label: 'Cristalino',
    description: 'Terraços de ametista, minas de éter e guardiões prismáticos.',
    hazard: 'Moderado',
    tempRange: [-5, 14],
    weather: 'shards',
    climateLabels: ['Ressonância Prismática', 'Frio Mineral', 'Céu Ionizado'],
    floraDensityLabel: 'Cristalizada e Ressonante',
    floraTraits: [
      'Estruturas de silicato vivo que refratam a luz estelar',
      'Vibra harmonicamente durante tempestades magnéticas',
    ],
    subBiomes: ['Terraços de Ametista', 'Campos de Quartzo', 'Minas de Éter'],
    atmosphereOptions: [
      {
        composition: 'Hélio 48% · Néon 30% · Poeira de Éter Ionizado 22%',
        density: 'Rarefeita',
        skyToneLabel: 'Violeta Prismático',
        breathable: false,
      },
    ],
    weatherEvent: {
      kind: 'prism_storm',
      name: 'Tempestade Prismática Ionizada',
      briefHint: 'Anomalias eletromagnéticas e fragmentos brilhantes em suspensão',
      effectSummary: 'Arcos de luz prismática sobrecarregam o propulsor a jato e ampliam a energia do ambiente.',
      tempDeltaC: -8,
      shieldDrainPerSec: 1.4,
      jetpackBonus: true,
    },
    primaryResource: 'ether',
    secondaryResource: 'silicon',
    waterLevel: 0.27,
    mobColors: [
      ['#38BDF8', '#E0F2FE', '#F472B6'],
      ['#C084FC', '#F3E8FF', '#38BDF8'],
      ['#F43F5E', '#FFE4E6', '#67E8F9'],
    ],
    palettes: [
      {
        deepWater: '#312E81',
        shallowWater: '#4F46E5',
        waterShimmer: '#A5B4FC',
        shore: '#6D5B97',
        ground: '#483B73',
        groundAlt: '#3C3163',
        groundSpeck: '#715FA8',
        highland: '#5E4E91',
        highlandSpeck: '#8E7AC4',
        cliff: '#7462AD',
        cliffFace: '#2E2352',
        cliffFaceDark: '#1B1336',
        cliffTop: '#9A88D4',
        floraPrimary: '#38BDF8',
        floraSecondary: '#E0F2FE',
        floraTrunk: '#4C1D95',
        mineralPrimary: '#C084FC',
        mineralGlow: '#38BDF8',
        ambientTint: 'rgba(139, 92, 246, 0.05)',
        weatherColor: '#BAE6FD',
        spaceColorA: '#6D28D9',
        spaceColorB: '#38BDF8',
        atmosphereColor: '#A78BFA',
      },
    ],
  },
  oceanic: {
    label: 'Oceânico',
    description: 'Arquipélagos tropicais elevados cercados por mares profundos.',
    hazard: 'Seguro',
    tempRange: [21, 31],
    weather: 'spores',
    climateLabels: ['Marítimo Tropical', 'Monção Costeira', 'Brisa Salina'],
    floraDensityLabel: 'Coralina e Costeira',
    floraTraits: [
      'Palmeiras coralinas com frutos bioluminescentes ricos em Carbono',
      'Raízes filtradoras adaptadas às marés salinas',
    ],
    subBiomes: ['Ilhas Tropicais', 'Recifes Rasos', 'Grutas Submersas'],
    atmosphereOptions: [
      {
        composition: 'Nitrogênio 70% · Oxigênio 25% · Névoa Marinha 5%',
        density: 'Densa',
        skyToneLabel: 'Turquesa Oceânico',
        breathable: true,
      },
    ],
    weatherEvent: {
      kind: 'typhoon',
      name: 'Ciclone Oceânico (Tufão)',
      briefHint: 'Células de baixa pressão se formando sobre os oceanos profundos',
      effectSummary: 'Chuvas torrenciais com relâmpagos e ventos fortes varrem as ilhas sem danificar gravemente o escudo.',
      tempDeltaC: -6,
      shieldDrainPerSec: 0.8,
      jetpackBonus: false,
    },
    primaryResource: 'carbon',
    secondaryResource: 'ether',
    waterLevel: 0.42,
    mobColors: [
      ['#FB7185', '#FFE4E6', '#FEF08A'],
      ['#06B6D4', '#CFFAFE', '#F97316'],
      ['#F59E0B', '#FEF3C7', '#38BDF8'],
    ],
    palettes: [
      {
        deepWater: '#0C3B5E',
        shallowWater: '#147D9E',
        waterShimmer: '#67E8F9',
        shore: '#F2DDA4',
        ground: '#439E72',
        groundAlt: '#388760',
        groundSpeck: '#70C498',
        highland: '#58B382',
        highlandSpeck: '#83D4A7',
        cliff: '#6BC291',
        cliffFace: '#5B6270',
        cliffFaceDark: '#383E4A',
        cliffTop: '#92DEB3',
        floraPrimary: '#FB7185',
        floraSecondary: '#FECDD3',
        floraTrunk: '#7C5A3B',
        mineralPrimary: '#2DD4BF',
        mineralGlow: '#99F6E4',
        ambientTint: 'rgba(34, 211, 238, 0.03)',
        weatherColor: '#CFFAFE',
        spaceColorA: '#0284C7',
        spaceColorB: '#34D399',
        atmosphereColor: '#38BDF8',
      },
    ],
  },
  anomalous: {
    label: 'Anômalo',
    description: 'Terraços geométricos de obsidiana com dungeons ancestrais ricas em éter.',
    hazard: 'Moderado',
    tempRange: [2, 16],
    weather: 'shards',
    climateLabels: ['Anomalia Gravitacional', 'Silêncio Dimensional', 'Fluxo Quântico'],
    floraDensityLabel: 'Geométrica e Flutuante',
    floraTraits: [
      'Estruturas flutuantes mantidas por campos antigravitacionais',
      'Ressoa diretamente com os Monólitos Ancestrais do planeta',
    ],
    subBiomes: ['Terraços de Obsidiana', 'Zonas de Levitação', 'Templos Ancestrais'],
    atmosphereOptions: [
      {
        composition: 'Xenônio 54% · Partículas de Éter 34% · Gás Desconhecido 12%',
        density: 'Rarefeita',
        skyToneLabel: 'Dourado Abissal',
        breathable: false,
      },
    ],
    weatherEvent: {
      kind: 'gravity_storm',
      name: 'Tempestade Gravitacional',
      briefHint: 'Ondas gravitacionais irregulares detectadas no campo magnético',
      effectSummary: 'A gravidade despenca durante a anomalia! O propulsor a jato consome 60% menos energia e voa mais rápido.',
      tempDeltaC: -10,
      shieldDrainPerSec: 0.5,
      jetpackBonus: true,
    },
    primaryResource: 'ether',
    secondaryResource: 'iron',
    waterLevel: 0.25,
    mobColors: [
      ['#F59E0B', '#FEF08A', '#38BDF8'],
      ['#E2E8F0', '#F8FAFC', '#F43F5E'],
      ['#22D3EE', '#CFFAFE', '#FBBF24'],
    ],
    palettes: [
      {
        deepWater: '#1E293B',
        shallowWater: '#334155',
        waterShimmer: '#FBBF24',
        shore: '#64748B',
        ground: '#323A4D',
        groundAlt: '#282F40',
        groundSpeck: '#4F5A73',
        highland: '#444E66',
        highlandSpeck: '#677494',
        cliff: '#586480',
        cliffFace: '#1E2330',
        cliffFaceDark: '#11141C',
        cliffTop: '#8795B8',
        floraPrimary: '#F59E0B',
        floraSecondary: '#FEF08A',
        floraTrunk: '#1E293B',
        mineralPrimary: '#FBBF24',
        mineralGlow: '#FEF08A',
        ambientTint: 'rgba(251, 191, 36, 0.04)',
        weatherColor: '#FDE68A',
        spaceColorA: '#334155',
        spaceColorB: '#F59E0B',
        atmosphereColor: '#FBBF24',
      },
    ],
  },
};

const BIOME_LIST: BiomeType[] = [
  'lush',
  'desert',
  'frozen',
  'volcanic',
  'toxic',
  'crystalline',
  'oceanic',
  'anomalous',
];

export const STAR_COLOR_META: Record<
  StarColor,
  {
    label: string;
    shortLabel: string;
    starClass: string;
    hex: string;
    glow: string;
    securityLevel: SecurityLevel;
    securityLabel: string;
    requiredHyperdrive: number;
    enemyScale: number;
    stormCalmFactor: number;
    rareOreBonus: number;
  }
> = {
  yellow: {
    label: 'Estrela Amarela',
    shortLabel: 'Amarela',
    starClass: 'Estrela Amarela (Classe G)',
    hex: '#FDE047',
    glow: '#F59E0B',
    securityLevel: 'safe',
    securityLabel: 'Zona Segura',
    requiredHyperdrive: 1,
    enemyScale: 1.0,
    stormCalmFactor: 1.0,
    rareOreBonus: 0,
  },
  red: {
    label: 'Estrela Vermelha',
    shortLabel: 'Vermelha',
    starClass: 'Anã Vermelha (Classe M)',
    hex: '#F87171',
    glow: '#EF4444',
    securityLevel: 'contested',
    securityLabel: 'Fronteira',
    requiredHyperdrive: 2,
    enemyScale: 1.3,
    stormCalmFactor: 0.72,
    rareOreBonus: 0.012,
  },
  green: {
    label: 'Estrela Verde',
    shortLabel: 'Verde',
    starClass: 'Estrela Esmeralda (Classe E)',
    hex: '#4ADE80',
    glow: '#10B981',
    securityLevel: 'contested',
    securityLabel: 'Fronteira',
    requiredHyperdrive: 2,
    enemyScale: 1.36,
    stormCalmFactor: 0.72,
    rareOreBonus: 0.016,
  },
  blue: {
    label: 'Estrela Azul',
    shortLabel: 'Azul',
    starClass: 'Gigante Azul (Classe O)',
    hex: '#60A5FA',
    glow: '#3B82F6',
    securityLevel: 'lawless',
    securityLabel: 'Zona Sem Lei',
    requiredHyperdrive: 3,
    enemyScale: 1.75,
    stormCalmFactor: 0.5,
    rareOreBonus: 0.028,
  },
};

export const ECONOMY_META: Record<
  EconomyType,
  {
    label: string;
    shortLabel: string;
    desc: string;
    highResources: SellableResourceId[];
    lowResources: SellableResourceId[];
  }
> = {
  mining: {
    label: 'Mineração Pesada',
    shortLabel: 'Mineração',
    desc: 'Alta demanda por ligas refinadas, circuitos e combustível de extração; minérios brutos baratos.',
    highResources: ['refinedAlloy', 'precisionCircuit', 'thrusterFuel', 'ancientCore'],
    lowResources: ['iron', 'carbon'],
  },
  tech: {
    label: 'Alta Tecnologia',
    shortLabel: 'Tecnologia',
    desc: 'Paga caro por silício, microcircuitos, cristais ressonantes e malha balística.',
    highResources: ['silicon', 'precisionCircuit', 'resonantCrystal', 'armorWeave'],
    lowResources: ['carbon', 'synthFiber'],
  },
  energy: {
    label: 'Reatores & Energia',
    shortLabel: 'Energia',
    desc: 'Valoriza muito éter puro, combustível de nave, carbono e cristais ressonantes.',
    highResources: ['ether', 'thrusterFuel', 'carbon', 'resonantCrystal'],
    lowResources: ['iron', 'refinedAlloy'],
  },
  black_market: {
    label: 'Mercado Negro',
    shortLabel: 'Mercado Negro',
    desc: 'Preços extremos para núcleos ancestrais, éter e peças militares; paga pouco por recursos comuns.',
    highResources: ['ancientCore', 'ether', 'armorWeave', 'precisionCircuit'],
    lowResources: ['carbon', 'iron', 'silicon'],
  },
};

const ALL_SELLABLE_RESOURCES: SellableResourceId[] = [
  'carbon',
  'iron',
  'silicon',
  'ether',
  'thrusterFuel',
  'ancientCore',
  'refinedAlloy',
  'synthFiber',
  'precisionCircuit',
  'armorWeave',
  'resonantCrystal',
];

const ECONOMY_TYPES: EconomyType[] = ['mining', 'tech', 'energy', 'black_market'];

export function getXpForNextLevel(level: number): number {
  return Math.max(120, Math.floor(Math.max(1, level)) * 120);
}

export function getRequiredHyperdriveForStar(color: StarColor): number {
  return STAR_COLOR_META[color].requiredHyperdrive;
}

function generateSystemPriceMultipliers(
  rng: () => number,
  economyType: EconomyType,
  securityLevel: SecurityLevel
): Record<SellableResourceId, number> {
  const meta = ECONOMY_META[economyType];
  const lawlessBonus = securityLevel === 'lawless' ? 0.08 : securityLevel === 'contested' ? 0.03 : 0;
  const result = {} as Record<SellableResourceId, number>;
  for (const res of ALL_SELLABLE_RESOURCES) {
    let raw: number;
    if (meta.highResources.includes(res)) {
      raw = range(rng, 1.18, 1.52) + lawlessBonus;
    } else if (meta.lowResources.includes(res)) {
      raw = range(rng, 0.7, 0.87);
    } else {
      raw = range(rng, 0.88, 1.15);
    }
    result[res] = Number(Math.max(0.7, Math.min(1.6, raw)).toFixed(2));
  }
  return result;
}

function generateMobBlueprint(
  rng: () => number,
  planetId: string,
  tpl: BiomeTemplate,
  habitat: 'surface' | 'underground' | 'boss',
  hostile: boolean
): MobBlueprint {
  const [c1, c2, eye] = pick(rng, tpl.mobColors);
  const bodyShape = hostile
    ? pick(rng, BODY_SHAPES_HOSTILE)
    : pick(rng, BODY_SHAPES_PEACEFUL);
  const headStyle = hostile
    ? pick(rng, HEAD_STYLES_HOSTILE)
    : pick(rng, HEAD_STYLES_PEACEFUL);

  const rawName = hostile
    ? `${pick(rng, HOSTILE_PREFIX)}${pick(rng, HOSTILE_SUFFIX)}`
    : `${pick(rng, PEACEFUL_PREFIX)}${pick(rng, PEACEFUL_SUFFIX)}`;
  const speciesName =
    habitat === 'boss' ? `${pick(rng, BOSS_TITLES)} ${rawName}` : rawName;

  const isBoss = habitat === 'boss';
  const isUnderground = habitat === 'underground';

  const limbs =
    bodyShape === 'arachnid'
      ? 6
      : bodyShape === 'quadruped' || bodyShape === 'beetle'
        ? 4
        : bodyShape === 'biped'
          ? 2
          : 0;

  const attackStyle: 'none' | 'melee' | 'ranged' = !hostile
    ? 'none'
    : isBoss
      ? 'ranged'
      : rng() > 0.52
        ? 'ranged'
        : 'melee';

  const maxHp = !hostile
    ? 28
    : isBoss
      ? 220
      : isUnderground
        ? Math.round(range(rng, 58, 84))
        : Math.round(range(rng, 38, 60));

  return {
    id: `${planetId}:mob:${habitat}:${hostile ? 'h' : 'p'}`,
    speciesName,
    hostile,
    habitat,
    bodyShape,
    headStyle,
    limbs,
    hasWings: bodyShape === 'floating_eye' || (rng() > 0.62 && bodyShape !== 'slime'),
    hasSpikes: hostile && rng() > 0.35,
    hasTail: (bodyShape === 'quadruped' || bodyShape === 'biped') && rng() > 0.35,
    attackStyle,
    colorPrimary: c1,
    colorSecondary: c2,
    eyeColor: eye,
    projectileColor: eye,
    sizeScale: isBoss ? 1.55 : isUnderground ? 1.15 : hostile ? 1.05 : 0.92,
    maxHp,
    damage: !hostile ? 0 : isBoss ? 22 : isUnderground ? 14 : 10,
    speed: !hostile ? 1.25 : isBoss ? 2.15 : isUnderground ? 2.55 : 2.35,
    dropResource: isBoss ? 'ether' : isUnderground ? tpl.secondaryResource : tpl.primaryResource,
    dropAmount: isBoss ? 18 : isUnderground ? 7 : 5,
    unitReward: !hostile ? 140 : isBoss ? 300 : isUnderground ? 75 : 45,
  };
}

export const SHIP_CLASSES = [
  {
    level: 1,
    name: 'Sonda Pioneira Mk.I',
    role: 'Cápsula de Reconhecimento',
    sizeLabel: '18m · Cabine Compacta',
    scale: 1.45,
    cannons: 1,
  },
  {
    level: 2,
    name: 'Caça Estelar Mk.II',
    role: 'Interceptador com Oficina',
    sizeLabel: '26m · Cabine Média',
    scale: 1.74,
    cannons: 2,
  },
  {
    level: 3,
    name: 'Corveta Exploradora Mk.III',
    role: 'Nave com Alojamento e Lab',
    sizeLabel: '38m · Convés Amplo',
    scale: 2.05,
    cannons: 2,
  },
  {
    level: 4,
    name: 'Fragata Orbital Mk.IV',
    role: 'Nave Pesada Multi-Salas',
    sizeLabel: '54m · Ponte de Comando',
    scale: 2.38,
    cannons: 3,
  },
  {
    level: 5,
    name: 'Cruzador Estelar Mk.V',
    role: 'Nave Capitânia Intergaláctica',
    sizeLabel: '76m · Convés Colossal',
    scale: 2.72,
    cannons: 4,
  },
] as const;

export const SHIP_PAINTS: Record<
  ShipPaintId,
  { name: string; hull: string; hullLight: string; trim: string; accent: string; cockpit: string }
> = {
  pioneer: {
    name: 'Laranja Pioneiro',
    hull: '#CBD5E1',
    hullLight: '#F8FAFC',
    trim: '#475569',
    accent: '#F97316',
    cockpit: '#0284C7',
  },
  cobalt: {
    name: 'Ciano Estelar',
    hull: '#BAE6FD',
    hullLight: '#F0F9FF',
    trim: '#1E3A5F',
    accent: '#06B6D4',
    cockpit: '#F59E0B',
  },
  crimson: {
    name: 'Carmesim Corsário',
    hull: '#E2E8F0',
    hullLight: '#F8FAFC',
    trim: '#4C1D24',
    accent: '#EF4444',
    cockpit: '#38BDF8',
  },
  imperial: {
    name: 'Dourado Imperial',
    hull: '#FEF3C7',
    hullLight: '#FFFBEB',
    trim: '#574322',
    accent: '#EAB308',
    cockpit: '#2563EB',
  },
  obsidian: {
    name: 'Obsidiana Etérea',
    hull: '#475569',
    hullLight: '#94A3B8',
    trim: '#1E1B4B',
    accent: '#A855F7',
    cockpit: '#22D3EE',
  },
};

export const CARGO_CAPACITIES = [450, 850, 1450, 2300, 3600];

export function getMaxCargoCapacity(cargoLevel: number): number {
  return CARGO_CAPACITIES[Math.max(0, Math.min(CARGO_CAPACITIES.length - 1, cargoLevel - 1))];
}

export function getShipHyperdriveRange(hyperLevel: number): number {
  // Distance in map units within sector (max sector span ~180); level 1 reaches close neighbors, level 5 reaches entire sector + intergalactic jumps!
  const ranges = [62, 95, 135, 185, 260];
  return ranges[Math.max(0, Math.min(ranges.length - 1, hyperLevel - 1))];
}

export function getTotalCargoUsed(inv: {
  carbon: number;
  iron: number;
  silicon: number;
  ether: number;
  thrusterFuel?: number;
  warpFuel: number;
  ancientCore?: number;
  refinedAlloy?: number;
  synthFiber?: number;
  precisionCircuit?: number;
  armorWeave?: number;
  resonantCrystal?: number;
}): number {
  return (
    inv.carbon +
    inv.iron +
    inv.silicon +
    inv.ether +
    (inv.thrusterFuel || 0) * 2 +
    inv.warpFuel * 4 +
    (inv.ancientCore || 0) * 3 +
    (inv.refinedAlloy || 0) * 2 +
    (inv.synthFiber || 0) * 2 +
    (inv.precisionCircuit || 0) * 2 +
    (inv.armorWeave || 0) * 2 +
    (inv.resonantCrystal || 0) * 2
  );
}

const NAMED_GALAXIES: Omit<GalaxyInfo, 'index'>[] = [
  {
    name: 'Euclides Pixel',
    archetype: 'Equilibrada',
    nebulaColorA: '#0E1B38',
    nebulaColorB: '#1E1538',
    threatMultiplier: 1.0,
  },
  {
    name: 'Hilbert Prime',
    archetype: 'Exuberante',
    nebulaColorA: '#0B2A2D',
    nebulaColorB: '#10213D',
    threatMultiplier: 1.18,
  },
  {
    name: 'Calypso Rubra',
    archetype: 'Hostil',
    nebulaColorA: '#2D111D',
    nebulaColorB: '#1D1229',
    threatMultiplier: 1.45,
  },
  {
    name: 'Eissentam Áurea',
    archetype: 'Exuberante',
    nebulaColorA: '#24200E',
    nebulaColorB: '#0E2433',
    threatMultiplier: 1.32,
  },
  {
    name: 'Budullangr Ancestral',
    archetype: 'Ancestral',
    nebulaColorA: '#1E1338',
    nebulaColorB: '#0D2638',
    threatMultiplier: 1.6,
  },
];

export function getGalaxyInfo(galaxySeedStr: string, galaxyIndex: number): GalaxyInfo {
  const idx = Math.max(0, Math.floor(galaxyIndex));
  if (idx < NAMED_GALAXIES.length) {
    return { index: idx, ...NAMED_GALAXIES[idx] };
  }
  const seed = hashString(`${galaxySeedStr}:galaxy:${idx}`);
  const rng = mulberry32(seed);
  const archetypes: GalaxyInfo['archetype'][] = ['Equilibrada', 'Exuberante', 'Hostil', 'Ancestral'];
  const nebPairs: [string, string][] = [
    ['#10233F', '#23133D'],
    ['#0D2D2B', '#181C3E'],
    ['#301324', '#161A38'],
    ['#261E0F', '#16243D'],
  ];
  const [nebA, nebB] = pick(rng, nebPairs);
  return {
    index: idx,
    name: `${pick(rng, SYLLABLES_A)}${pick(rng, SYLLABLES_B)}-${idx + 1}`,
    archetype: pick(rng, archetypes),
    nebulaColorA: nebA,
    nebulaColorB: nebB,
    threatMultiplier: Number((1.15 + Math.min(2.5, idx * 0.16)).toFixed(2)),
  };
}

export function generateSectorSystems(
  galaxySeedStr: string,
  galaxyIndex: number,
  sectorX: number,
  sectorY: number,
  count = 14
): StarSystem[] {
  const galaxy = getGalaxyInfo(galaxySeedStr, galaxyIndex);
  const sectorSeed = hashString(`${galaxySeedStr.trim() || 'ASTRO-2026'}:g${galaxyIndex}:sx${sectorX}:sy${sectorY}`);
  const rng = mulberry32(sectorSeed);
  const systems: StarSystem[] = [];
  const isOriginSector = galaxyIndex === 0 && sectorX === 0 && sectorY === 0;

  for (let sIdx = 0; sIdx < count; sIdx++) {
    const sysSeed = Math.floor(rng() * 0xffffffff);
    const sRng = mulberry32(sysSeed);
    const sectorDist = Math.hypot(sectorX, sectorY);

    let starColor: StarColor;
    if (isOriginSector && sIdx === 0) {
      starColor = 'yellow';
    } else if (sIdx === 1 || sIdx === 2) {
      // Ensure nearby yellow safe systems exist in ring 1
      starColor = sectorDist <= 1 && galaxyIndex === 0 ? 'yellow' : pick(sRng, ['yellow', 'red', 'green']);
    } else if (sIdx === 3) {
      starColor = 'red';
    } else if (sIdx === 4) {
      starColor = 'green';
    } else if (sIdx === count - 1) {
      starColor = 'blue';
    } else {
      const roll = sRng() + Math.min(0.32, sectorDist * 0.05 + galaxyIndex * 0.08);
      if (roll < 0.36) starColor = 'yellow';
      else if (roll < 0.62) starColor = 'red';
      else if (roll < 0.84) starColor = 'green';
      else starColor = 'blue';
    }

    const starMeta = STAR_COLOR_META[starColor];
    const securityLevel: SecurityLevel = starMeta.securityLevel;
    const economyType: EconomyType =
      isOriginSector && sIdx === 0
        ? 'mining'
        : securityLevel === 'lawless' && sRng() < 0.55
          ? 'black_market'
          : pick(sRng, ECONOMY_TYPES);
    const priceMultipliers = generateSystemPriceMultipliers(sRng, economyType, securityLevel);

    const sysName = `${pick(sRng, SYLLABLES_A)}${pick(sRng, SYLLABLES_B)}-${Math.floor(range(sRng, 10, 999))}`;

    // Well-spaced coordinates across the sector map (-92..92)
    let gx = 0;
    let gy = 0;
    if (isOriginSector && sIdx === 0) {
      gx = 0;
      gy = 0;
    } else {
      const ring = sIdx < 5 ? 1 : 2;
      const baseAngle =
        ring === 1
          ? ((sIdx - (isOriginSector ? 1 : 0)) / (isOriginSector ? 4 : 5)) * Math.PI * 2
          : ((sIdx - 5) / Math.max(1, count - 5)) * Math.PI * 2 + 0.35;
      const dist = ring === 1 ? range(sRng, 30, 54) : range(sRng, 64, 94);
      gx = Math.round(Math.cos(baseAngle + range(sRng, -0.22, 0.22)) * dist);
      gy = Math.round(Math.sin(baseAngle + range(sRng, -0.22, 0.22)) * dist);
    }

    const economyTier: 1 | 2 | 3 =
      securityLevel === 'lawless'
        ? 3
        : securityLevel === 'contested'
          ? sRng() > 0.45
            ? 3
            : 2
          : sRng() > 0.65 || sectorDist > 3
            ? 2
            : 1;
    const conflictLevel: 'Pacífico' | 'Moderado' | 'Alto' =
      isOriginSector && sIdx === 0
        ? 'Pacífico'
        : securityLevel === 'lawless'
          ? 'Alto'
          : securityLevel === 'contested'
            ? sRng() > 0.45
              ? 'Alto'
              : 'Moderado'
            : sRng() > 0.72
              ? 'Moderado'
              : 'Pacífico';

    // Large star systems: 4 to 7 distinct planets!
    const planetCount = isOriginSector && sIdx === 0 ? 5 : Math.floor(range(sRng, 4, 8));
    const planets: PlanetData[] = [];
    let currentOrbit = 1280;

    for (let pIdx = 0; pIdx < planetCount; pIdx++) {
      const pSeed = Math.floor(sRng() * 0xffffffff);
      const pRng = mulberry32(pSeed);

      let biome: BiomeType;
      if (isOriginSector && sIdx === 0 && pIdx === 0) {
        biome = 'lush';
      } else if (galaxy.archetype === 'Exuberante' && pRng() < 0.42) {
        biome = pRng() < 0.6 ? 'lush' : 'oceanic';
      } else if (galaxy.archetype === 'Hostil' && pRng() < 0.45) {
        biome = pRng() < 0.5 ? 'volcanic' : 'toxic';
      } else if (galaxy.archetype === 'Ancestral' && pRng() < 0.42) {
        biome = pRng() < 0.5 ? 'anomalous' : 'crystalline';
      } else {
        biome = pick(pRng, BIOME_LIST);
      }

      const tpl = BIOME_TEMPLATES[biome];
      const palette = pick(pRng, tpl.palettes);
      const pName = `${pick(pRng, SYLLABLES_A)}${pick(pRng, SYLLABLES_B)} ${pick(pRng, ROMAN)}`;
      const systemId = `${galaxySeedStr}-g${galaxyIndex}-s${sectorX}_${sectorY}-${sIdx}`;
      const planetId = `${systemId}-p${pIdx}`;

      const peacefulMob = generateMobBlueprint(pRng, planetId, tpl, 'surface', false);
      const hostileSurfaceMob = generateMobBlueprint(pRng, planetId, tpl, 'surface', true);
      const hostileCaveMob = generateMobBlueprint(pRng, planetId, tpl, 'underground', true);
      const dungeonBossMob = generateMobBlueprint(pRng, planetId, tpl, 'boss', true);

      // Scale mob stats & rewards by galaxy threat, sector distance AND star color risk!
      const scaleMult = Math.min(
        3.6,
        (galaxy.threatMultiplier + sectorDist * 0.08) * starMeta.enemyScale
      );
      for (const bp of [hostileSurfaceMob, hostileCaveMob, dungeonBossMob]) {
        bp.maxHp = Math.round(bp.maxHp * scaleMult);
        bp.damage = Math.round(bp.damage * (0.85 + scaleMult * 0.25));
        bp.unitReward = Math.round(bp.unitReward * scaleMult);
      }

      // Vast interplanetary orbital spacing!
      const orbitRadius = Math.round(currentOrbit + range(pRng, -110, 140));
      currentOrbit += 1350 + pIdx * 360;

      planets.push({
        id: planetId,
        systemId,
        index: pIdx,
        seed: pSeed,
        name: pName,
        biome,
        biomeLabel: tpl.label,
        description: tpl.description,
        hazardLevel: tpl.hazard,
        temperatureC: Math.round(range(pRng, tpl.tempRange[0], tpl.tempRange[1])),
        gravity: Number(range(pRng, 0.72, 1.35).toFixed(2)),
        weather: tpl.weather,
        atmosphere: pick(pRng, tpl.atmosphereOptions),
        climateLabel: pick(pRng, tpl.climateLabels),
        floraDensityLabel: tpl.floraDensityLabel,
        faunaDensityLabel: '4 espécies detectadas (Superfície e Subsolo)',
        subBiomes: [...tpl.subBiomes],
        floraTrait: pick(pRng, tpl.floraTraits),
        weatherEvent: { ...tpl.weatherEvent },
        palette,
        primaryResource: tpl.primaryResource,
        secondaryResource: tpl.secondaryResource,
        orbitRadius,
        orbitAngle: (pIdx / planetCount) * Math.PI * 2 + range(pRng, -0.45, 0.45),
        visualRadius: Math.round(range(pRng, 48, 76)),
        hasRing: pRng() > 0.56,
        ringColor: palette.atmosphereColor,
        floraSpeciesName: `${pick(pRng, FLORA_PREFIX)} ${pick(pRng, FLORA_SUFFIX)}`,
        peacefulMob,
        hostileSurfaceMob,
        hostileCaveMob,
        dungeonBossMob,
      });
    }

    systems.push({
      id: `${galaxySeedStr}-g${galaxyIndex}-s${sectorX}_${sectorY}-${sIdx}`,
      galaxyIndex,
      sectorX,
      sectorY,
      systemIndexInSector: sIdx,
      seed: sysSeed,
      name: sysName,
      starType: starMeta.starClass,
      starColor,
      starHex: starMeta.hex,
      starGlow: starMeta.glow,
      securityLevel,
      economyType,
      priceMultipliers,
      economyTier,
      conflictLevel,
      gx,
      gy,
      planets,
    });
  }

  return systems;
}

export function generateSpaceAnomalies(system: StarSystem): SpaceAnomaly[] {
  const rng = mulberry32(system.seed ^ 0xa90a11);
  const anomalies: SpaceAnomaly[] = [];
  const maxOrbit = system.planets[system.planets.length - 1]?.orbitRadius || 5000;
  const count = 3 + Math.floor(rng() * 3);

  const names = [
    'Cargueiro Abandonado',
    'Sonda Ancestral',
    'Relíquia Orbital',
    'Destroços de Fragata',
    'Farol de Dobra',
  ];

  for (let i = 0; i < count; i++) {
    const angle = rng() * Math.PI * 2;
    const dist = range(rng, 950, maxOrbit + 450);
    const kind = i % 2 === 0 ? 'freighter' : 'beacon';
    anomalies.push({
      id: `${system.id}:anom:${i}`,
      x: Math.cos(angle) * dist,
      y: Math.sin(angle) * dist,
      kind,
      name: `${pick(rng, names)} #${i + 1}`,
      looted: false,
      rewardUnits: Math.round((180 + rng() * 180) * system.economyTier),
      rewardEther: Math.round(10 + rng() * 14),
    });
  }
  return anomalies;
}

export function generateSpacePirates(system: StarSystem): SpacePirate[] {
  const rng = mulberry32(system.seed ^ 0x91aa7e);
  const pirates: SpacePirate[] = [];
  const starMeta = STAR_COLOR_META[system.starColor];
  const count =
    system.securityLevel === 'lawless'
      ? 7
      : system.securityLevel === 'contested'
        ? 4
        : system.conflictLevel === 'Moderado'
          ? 3
          : 2;
  const maxOrbit = system.planets[system.planets.length - 1]?.orbitRadius || 5000;

  for (let i = 0; i < count; i++) {
    const angle = rng() * Math.PI * 2;
    const dist = range(rng, 1650, maxOrbit);
    const hp = Math.round((55 + system.galaxyIndex * 20) * starMeta.enemyScale);
    pirates.push({
      id: `${system.id}:pirate:${i}`,
      x: Math.cos(angle) * dist,
      y: Math.sin(angle) * dist,
      vx: 0,
      vy: 0,
      angle: rng() * Math.PI * 2,
      hp,
      maxHp: hp,
      fireCooldown: 1 + rng(),
      hitFlash: 0,
      rewardUnits: Math.round((140 + system.galaxyIndex * 55) * starMeta.enemyScale),
    });
  }
  return pirates;
}

export interface ElevationSample {
  elev: number;
  level: number; // 0 = water, 1 = plain/shore, 2 = hill plateau, 3 = high mesa
  tile: TileKind;
  isRamp: boolean;
}

export function getElevationAt(planet: PlanetData, tx: number, ty: number): ElevationSample {
  const tpl = BIOME_TEMPLATES[planet.biome];
  const scale = 0.044;
  let elev = fbm2D(tx * scale, ty * scale, planet.seed, 4, 2.05, 0.5);
  const moist = fbm2D(tx * 0.07 + 400, ty * 0.07 - 400, planet.seed ^ 0x9e3779b9, 3);
  const rampNoise = fbm2D(tx * 0.14 - 200, ty * 0.14 + 200, planet.seed ^ 0x55aa33, 2);

  // Guarantee flat level-1 walkable landing zone around spawn (0, 0) for larger ships
  const distOrigin = Math.hypot(tx, ty);
  if (distOrigin < 12) {
    const t = Math.max(0, 1 - distOrigin / 12);
    const target = Math.max(tpl.waterLevel + 0.12, 0.48);
    elev = elev * (1 - t * 0.92) + target * (t * 0.92);
  }

  const w = tpl.waterLevel;
  let tile: TileKind;
  let level: number;

  if (elev < w - 0.06) {
    tile = 'deepWater';
    level = 0;
  } else if (elev < w) {
    tile = 'shallowWater';
    level = 0;
  } else if (elev < w + 0.05) {
    tile = 'shore';
    level = 1;
  } else if (elev >= 0.72) {
    tile = 'cliff';
    level = 3;
  } else if (elev >= 0.59) {
    tile = 'highland';
    level = 2;
  } else {
    tile = moist > 0.52 ? 'groundAlt' : 'ground';
    level = 1;
  }

  // Natural walkable ramps/slopes along plateau transitions
  const isRamp = level >= 2 && rampNoise > 0.64;

  return { elev, level, tile, isRamp };
}

export function getTileAt(planet: PlanetData, tx: number, ty: number): TileKind {
  return getElevationAt(planet, tx, ty).tile;
}

export function canStepBetween(
  planet: PlanetData,
  fromTx: number,
  fromTy: number,
  toTx: number,
  toTy: number,
  isJetpacking: boolean
): boolean {
  const from = getElevationAt(planet, fromTx, fromTy);
  const to = getElevationAt(planet, toTx, toTy);

  if (to.tile === 'deepWater' && !isJetpacking) return false;
  if (isJetpacking) return true; // Jetpack flies cleanly over cliffs and water!

  const diff = Math.abs(to.level - from.level);
  if (diff === 0) return true;
  if (diff === 1) {
    // Allow stepping between water (0) and shore (1) smoothly
    if (from.level === 0 || to.level === 0) return to.tile !== 'deepWater';
    // Stepping between level 1<->2 or 2<->3 requires a natural ramp/slope!
    return from.isRamp || to.isRamp;
  }
  return false;
}

export function isTileWalkable(tile: TileKind, isJetpacking = false): boolean {
  if (isJetpacking) return true;
  return tile !== 'deepWater';
}

export function generateChunk(
  planet: PlanetData,
  cx: number,
  cy: number,
  minedPropIds: Set<string>,
  discoveredIds: Set<string>,
  securityLevel: SecurityLevel = 'safe'
): ChunkData {
  const rareOreBoost =
    securityLevel === 'lawless' ? 0.022 : securityLevel === 'contested' ? 0.011 : 0;
  const rareYieldBonus =
    securityLevel === 'lawless' ? 3 : securityLevel === 'contested' ? 1 : 0;
  const tiles: TileKind[] = new Array(CHUNK_SIZE * CHUNK_SIZE);
  const levels: number[] = new Array(CHUNK_SIZE * CHUNK_SIZE);
  const ramps: boolean[] = new Array(CHUNK_SIZE * CHUNK_SIZE);
  const props: WorldProp[] = [];
  const mobs: MobEntity[] = [];

  for (let ly = 0; ly < CHUNK_SIZE; ly++) {
    for (let lx = 0; lx < CHUNK_SIZE; lx++) {
      const tx = cx * CHUNK_SIZE + lx;
      const ty = cy * CHUNK_SIZE + ly;
      const sample = getElevationAt(planet, tx, ty);
      const idx = ly * CHUNK_SIZE + lx;
      tiles[idx] = sample.tile;
      levels[idx] = sample.level;
      ramps[idx] = sample.isRamp;

      const distSpawn = Math.hypot(tx, ty);
      if (distSpawn < 7.2) continue;

      if (sample.level >= 1) {
        const r = hash2D(tx, ty, planet.seed + 777);
        const r2 = hash2D(tx, ty, planet.seed + 1337);
        const propId = `${planet.id}:${tx},${ty}`;
        if (minedPropIds.has(propId)) continue;

        // Rare, far-apart macro-grid Caves (at most 1 per 60x60 tile region, >= 38 tiles from spawn)
        const caveCell = getMacroLandmarkInCell(planet, tx, ty, 'cave');
        if (caveCell && caveCell.tx === tx && caveCell.ty === ty && sample.tile !== 'shore') {
          const arch = pickUndergroundArchetype(planet.biome, caveCell.seed);
          const archMeta = UNDERGROUND_ARCHETYPES[arch];
          props.push({
            id: `cave:${planet.id}:${tx},${ty}`,
            kind: 'caveEntrance',
            variant: caveCell.seed % 2,
            x: tx + 0.5,
            y: ty + 0.5,
            hp: 9999,
            maxHp: 9999,
            resource: 'ether',
            yieldAmount: 0,
            solid: false,
            radius: 0.6,
            scanned: discoveredIds.has(`cave:${planet.id}:${tx},${ty}`),
            hitFlash: 0,
            label: `${archMeta.cavePrefix} (${archMeta.label})`,
            entranceSeed: caveCell.seed,
          });
          continue;
        }

        // Very rare, distant macro-grid Ancient Dungeons (at most 1 per 88x88 tile region, >= 58 tiles from spawn)
        const dungeonCell = getMacroLandmarkInCell(planet, tx, ty, 'dungeon');
        if (dungeonCell && dungeonCell.tx === tx && dungeonCell.ty === ty && sample.tile !== 'shore') {
          const arch = pickUndergroundArchetype(planet.biome, dungeonCell.seed);
          const archMeta = UNDERGROUND_ARCHETYPES[arch];
          props.push({
            id: `dungeon:${planet.id}:${tx},${ty}`,
            kind: 'dungeonEntrance',
            variant: dungeonCell.seed % 2,
            x: tx + 0.5,
            y: ty + 0.5,
            hp: 9999,
            maxHp: 9999,
            resource: 'ether',
            yieldAmount: 0,
            solid: false,
            radius: 0.7,
            scanned: discoveredIds.has(`dungeon:${planet.id}:${tx},${ty}`),
            hitFlash: 0,
            label: `${archMeta.dungeonPrefix} Ancestral`,
            entranceSeed: dungeonCell.seed,
          });
          continue;
        }

        // Monolith
        if (r > 0.994 && sample.tile !== 'shore') {
          props.push({
            id: propId,
            kind: 'monolith',
            variant: Math.floor(r2 * 2),
            x: tx + 0.5,
            y: ty + 0.5,
            hp: 9999,
            maxHp: 9999,
            resource: 'ether',
            yieldAmount: 0,
            solid: true,
            radius: 0.45,
            scanned: discoveredIds.has(`monolith:${propId}`),
            hitFlash: 0,
            label: 'Monólito Ancestral',
          });
          continue;
        }

        // Crystals (more abundant on high plateaus and in high-risk star zones!)
        const crystalThresh = (sample.level >= 2 ? 0.97 : 0.98) - rareOreBoost;
        if (r > crystalThresh) {
          props.push({
            id: propId,
            kind: 'crystal',
            variant: Math.floor(r2 * 2),
            x: tx + 0.5,
            y: ty + 0.5,
            hp: 40,
            maxHp: 40,
            resource: planet.biome === 'desert' ? 'silicon' : 'ether',
            yieldAmount: 5 + Math.floor(r2 * 4) + (sample.level >= 2 ? 2 : 0) + rareYieldBonus,
            solid: true,
            radius: 0.36,
            scanned: false,
            hitFlash: 0,
            label: planet.biome === 'desert' ? 'Cristal de Silício' : 'Cristal de Éter',
          });
          continue;
        }

        // Minerals
        if (r > 0.946 - rareOreBoost * 0.6 && sample.tile !== 'shore') {
          const rareThreshold =
            securityLevel === 'lawless' ? 0.24 : securityLevel === 'contested' ? 0.34 : 0.42;
          const res: ResourceId =
            securityLevel === 'lawless' && r2 > 0.82
              ? 'ether'
              : r2 > rareThreshold
                ? planet.secondaryResource
                : 'iron';
          props.push({
            id: propId,
            kind: 'mineral',
            variant: Math.floor(r2 * 3),
            x: tx + 0.5,
            y: ty + 0.5,
            hp: 34,
            maxHp: 34,
            resource: res,
            yieldAmount: 6 + Math.floor(r2 * 5) + rareYieldBonus,
            solid: true,
            radius: 0.38,
            scanned: false,
            hitFlash: 0,
            label: `Rocha de ${RESOURCE_META[res].name}`,
          });
          continue;
        }

        // Flora
        const floraThreshold =
          planet.biome === 'lush' || planet.biome === 'toxic'
            ? 0.885
            : planet.biome === 'oceanic' || planet.biome === 'frozen'
              ? 0.915
              : 0.935;

        if (r > floraThreshold && sample.tile !== 'shore') {
          props.push({
            id: propId,
            kind: 'flora',
            variant: Math.floor(r2 * 3),
            x: tx + 0.5,
            y: ty + 0.5,
            hp: 26,
            maxHp: 26,
            resource: planet.biome === 'crystalline' ? 'silicon' : 'carbon',
            yieldAmount: 5 + Math.floor(r2 * 5),
            solid: true,
            radius: 0.34,
            scanned: discoveredIds.has(`flora:${planet.id}`),
            hitFlash: 0,
            label: planet.floraSpeciesName,
          });
        }
      }
    }
  }

  // Deterministic Surface Mobs (Peaceful + Hostile per chunk)
  const chunkRng = mulberry32(
    (planet.seed ^ Math.imul(cx, 73856093) ^ Math.imul(cy, 19349663)) >>> 0
  );

  // Peaceful creature spawn
  if (chunkRng() < 0.62) {
    const lx = Math.floor(chunkRng() * (CHUNK_SIZE - 2)) + 1;
    const ly = Math.floor(chunkRng() * (CHUNK_SIZE - 2)) + 1;
    if (levels[ly * CHUNK_SIZE + lx] >= 1) {
      const tx = cx * CHUNK_SIZE + lx + 0.5;
      const ty = cy * CHUNK_SIZE + ly + 0.5;
      if (Math.hypot(tx, ty) > 5) {
        mobs.push({
          id: `pmob:${planet.id}:${cx},${cy}`,
          blueprint: planet.peacefulMob,
          x: tx,
          y: ty,
          vx: 0,
          vy: 0,
          hp: planet.peacefulMob.maxHp,
          maxHp: planet.peacefulMob.maxHp,
          dir: Math.floor(chunkRng() * 4),
          animTimer: chunkRng() * 4,
          aiTimer: 1 + chunkRng() * 2,
          attackCooldown: 0,
          hitFlash: 0,
          aiState: 'idle',
          scanned: discoveredIds.has(`fauna:${planet.peacefulMob.id}`),
        });
      }
    }
  }

  // Hostile surface monster spawn (keep immediate ship pad safe: dist > 11)
  const hostileChance =
    planet.hazardLevel === 'Extremo' ? 0.72 : planet.hazardLevel === 'Moderado' ? 0.56 : 0.45;
  if (chunkRng() < hostileChance) {
    const lx = Math.floor(chunkRng() * (CHUNK_SIZE - 2)) + 1;
    const ly = Math.floor(chunkRng() * (CHUNK_SIZE - 2)) + 1;
    if (levels[ly * CHUNK_SIZE + lx] >= 1) {
      const tx = cx * CHUNK_SIZE + lx + 0.5;
      const ty = cy * CHUNK_SIZE + ly + 0.5;
      if (Math.hypot(tx, ty) > 10.5) {
        mobs.push({
          id: `hmob:${planet.id}:${cx},${cy}`,
          blueprint: planet.hostileSurfaceMob,
          x: tx,
          y: ty,
          vx: 0,
          vy: 0,
          hp: planet.hostileSurfaceMob.maxHp,
          maxHp: planet.hostileSurfaceMob.maxHp,
          dir: Math.floor(chunkRng() * 4),
          animTimer: chunkRng() * 4,
          aiTimer: 0.8 + chunkRng() * 2,
          attackCooldown: 0.5,
          hitFlash: 0,
          aiState: 'wander',
          scanned: discoveredIds.has(`hostile:${planet.hostileSurfaceMob.id}`),
        });
      }
    }
  }

  return {
    key: `${cx},${cy}`,
    cx,
    cy,
    tiles,
    levels,
    ramps,
    props,
    mobs,
    canvas: null,
  };
}

// =========================================================
// RARE MACRO-GRID LANDMARK PLACEMENT & UNDERGROUND ARCHETYPES
// =========================================================
interface UndergroundArchetypeDef {
  label: string;
  cavePrefix: string;
  dungeonPrefix: string;
  themeColors: {
    wall: string;
    wallTop: string;
    floor: string;
    floorAlt: string;
    accent: string;
  };
  caveBossName: string;
  caveBossShape: MobBodyShape;
  caveBossHead: MobHeadStyle;
  caveBossPattern: BossAttackPattern;
  bossColors: [string, string, string];
}

export const UNDERGROUND_ARCHETYPES: Record<UndergroundArchetype, UndergroundArchetypeDef> = {
  crystal: {
    label: 'Cristalina',
    cavePrefix: 'Gruta Cristalina',
    dungeonPrefix: 'Santuário de Quartzo',
    themeColors: {
      wall: '#162544',
      wallTop: '#263F6E',
      floor: '#0F1B33',
      floorAlt: '#132240',
      accent: '#38BDF8',
    },
    caveBossName: 'Colosso de Prisma',
    caveBossShape: 'beetle',
    caveBossHead: 'crowned',
    caveBossPattern: 'spread',
    bossColors: ['#38BDF8', '#0284C7', '#E0F2FE'],
  },
  magma: {
    label: 'Magmática',
    cavePrefix: 'Fenda Magmática',
    dungeonPrefix: 'Forja Vulcânica',
    themeColors: {
      wall: '#2D1615',
      wallTop: '#4A201A',
      floor: '#1B1112',
      floorAlt: '#241414',
      accent: '#F97316',
    },
    caveBossName: 'Titã de Obsidiana',
    caveBossShape: 'quadruped',
    caveBossHead: 'horned',
    caveBossPattern: 'charge',
    bossColors: ['#EA580C', '#7C2D12', '#FDE047'],
  },
  fungal: {
    label: 'Fúngica',
    cavePrefix: 'Caverna Fúngica',
    dungeonPrefix: 'Catacumba de Esporos',
    themeColors: {
      wall: '#1B2D26',
      wallTop: '#274639',
      floor: '#12201C',
      floorAlt: '#162923',
      accent: '#4ADE80',
    },
    caveBossName: 'Micélio Soberano',
    caveBossShape: 'slime',
    caveBossHead: 'antennae',
    caveBossPattern: 'nova',
    bossColors: ['#22C55E', '#15803D', '#BEF264'],
  },
  abyssal: {
    label: 'Abissal',
    cavePrefix: 'Abismo Submerso',
    dungeonPrefix: 'Templo Abissal',
    themeColors: {
      wall: '#102A3A',
      wallTop: '#1B4258',
      floor: '#0B1C29',
      floorAlt: '#0E2434',
      accent: '#2DD4BF',
    },
    caveBossName: 'Leviatã das Profundezas',
    caveBossShape: 'floating_eye',
    caveBossHead: 'cyclops',
    caveBossPattern: 'spiral',
    bossColors: ['#14B8A6', '#0F766E', '#99F6E4'],
  },
  clockwork: {
    label: 'Mecânica',
    cavePrefix: 'Galeria Autômata',
    dungeonPrefix: 'Cidadela Mecânica',
    themeColors: {
      wall: '#2A241A',
      wallTop: '#473B28',
      floor: '#1A1712',
      floorAlt: '#211D16',
      accent: '#FBBF24',
    },
    caveBossName: 'Sentinela Ômega',
    caveBossShape: 'biped',
    caveBossHead: 'masked',
    caveBossPattern: 'spread',
    bossColors: ['#D97706', '#78350F', '#38BDF8'],
  },
  shadow: {
    label: 'Sombria',
    cavePrefix: 'Fosso Sombrio',
    dungeonPrefix: 'Cripta do Vazio',
    themeColors: {
      wall: '#231634',
      wallTop: '#3A2357',
      floor: '#140E21',
      floorAlt: '#1A112B',
      accent: '#C084FC',
    },
    caveBossName: 'Espectro do Vazio',
    caveBossShape: 'arachnid',
    caveBossHead: 'mandibles',
    caveBossPattern: 'nova',
    bossColors: ['#9333EA', '#4C1D95', '#F43F5E'],
  },
};

const ALL_ARCHETYPES: UndergroundArchetype[] = [
  'crystal',
  'magma',
  'fungal',
  'abyssal',
  'clockwork',
  'shadow',
];

export function pickUndergroundArchetype(biome: BiomeType, seed: number): UndergroundArchetype {
  // Biome-weighted so worlds feel coherent, yet still have exciting rare variety
  const preferred: Record<BiomeType, UndergroundArchetype[]> = {
    lush: ['fungal', 'crystal', 'abyssal', 'clockwork'],
    desert: ['clockwork', 'magma', 'crystal', 'shadow'],
    frozen: ['crystal', 'abyssal', 'shadow', 'clockwork'],
    volcanic: ['magma', 'shadow', 'clockwork', 'crystal'],
    toxic: ['fungal', 'shadow', 'abyssal', 'magma'],
    crystalline: ['crystal', 'clockwork', 'shadow', 'abyssal'],
    oceanic: ['abyssal', 'crystal', 'fungal', 'clockwork'],
    anomalous: ALL_ARCHETYPES,
  };
  const pool = preferred[biome] || ALL_ARCHETYPES;
  return pool[Math.abs(seed) % pool.length];
}

function getMacroLandmarkInCell(
  planet: PlanetData,
  tx: number,
  ty: number,
  kind: 'cave' | 'dungeon'
): { tx: number; ty: number; seed: number } | null {
  const cellSize = kind === 'cave' ? 60 : 88;
  const margin = kind === 'cave' ? 10 : 14;
  const minSpawnDist = kind === 'cave' ? 36 : 58;
  const salt = kind === 'cave' ? 0x2c4a91 : 0x7d1e5b;
  const spawnChance = kind === 'cave' ? 0.68 : 0.58;

  const mx = Math.floor(tx / cellSize);
  const my = Math.floor(ty / cellSize);
  const roll = hash2D(mx, my, planet.seed ^ salt);
  if (roll > spawnChance) return null;

  const rx = hash2D(mx, my, (planet.seed ^ salt) + 19);
  const ry = hash2D(mx, my, (planet.seed ^ salt) + 73);
  const ltx = mx * cellSize + margin + Math.floor(rx * (cellSize - margin * 2));
  const lty = my * cellSize + margin + Math.floor(ry * (cellSize - margin * 2));

  if (Math.hypot(ltx, lty) < minSpawnDist) return null;

  const seed =
    ((planet.seed ^ Math.imul(ltx, 73856093) ^ Math.imul(lty, 19349663) ^ salt) >>> 0) || 1;
  return { tx: ltx, ty: lty, seed };
}

export function findNearestUndiscoveredLandmark(
  planet: PlanetData,
  fromX: number,
  fromY: number,
  maxDist: number,
  discoveredIds: Set<string>
): { kind: 'cave' | 'dungeon'; tx: number; ty: number; dist: number; dirLabel: string } | null {
  let best: { kind: 'cave' | 'dungeon'; tx: number; ty: number; dist: number } | null = null;

  for (const kind of ['cave', 'dungeon'] as const) {
    const cellSize = kind === 'cave' ? 60 : 88;
    const minMx = Math.floor((fromX - maxDist) / cellSize);
    const maxMx = Math.floor((fromX + maxDist) / cellSize);
    const minMy = Math.floor((fromY - maxDist) / cellSize);
    const maxMy = Math.floor((fromY + maxDist) / cellSize);

    for (let my = minMy; my <= maxMy; my++) {
      for (let mx = minMx; mx <= maxMx; mx++) {
        const probeX = mx * cellSize + 1;
        const probeY = my * cellSize + 1;
        const lm = getMacroLandmarkInCell(planet, probeX, probeY, kind);
        if (!lm) continue;
        const id = `${kind}:${planet.id}:${lm.tx},${lm.ty}`;
        if (discoveredIds.has(id)) continue;

        const elev = getElevationAt(planet, lm.tx, lm.ty);
        if (elev.level < 1 || elev.tile === 'shore') continue;

        const dist = Math.hypot(lm.tx + 0.5 - fromX, lm.ty + 0.5 - fromY);
        if (dist <= maxDist && (!best || dist < best.dist)) {
          best = { kind, tx: lm.tx, ty: lm.ty, dist };
        }
      }
    }
  }

  if (!best) return null;
  const ang = Math.atan2(best.ty - fromY, best.tx - fromX);
  const dirs = ['Leste', 'Sudeste', 'Sul', 'Sudoeste', 'Oeste', 'Noroeste', 'Norte', 'Nordeste'];
  const idx = ((Math.round((ang / (Math.PI * 2)) * 8) % 8) + 8) % 8;
  return { ...best, dirLabel: dirs[idx] };
}

export function findLandmarksInRange(
  planet: PlanetData,
  fromX: number,
  fromY: number,
  maxDist: number,
  discoveredIds: Set<string>
): Array<{
  id: string;
  kind: 'cave' | 'dungeon';
  tx: number;
  ty: number;
  dist: number;
  angle: number;
  dirLabel: string;
  discovered: boolean;
}> {
  const results: Array<{
    id: string;
    kind: 'cave' | 'dungeon';
    tx: number;
    ty: number;
    dist: number;
    angle: number;
    dirLabel: string;
    discovered: boolean;
  }> = [];
  const dirs = ['Leste', 'Sudeste', 'Sul', 'Sudoeste', 'Oeste', 'Noroeste', 'Norte', 'Nordeste'];

  for (const kind of ['cave', 'dungeon'] as const) {
    const cellSize = kind === 'cave' ? 60 : 88;
    const minMx = Math.floor((fromX - maxDist) / cellSize);
    const maxMx = Math.floor((fromX + maxDist) / cellSize);
    const minMy = Math.floor((fromY - maxDist) / cellSize);
    const maxMy = Math.floor((fromY + maxDist) / cellSize);

    for (let my = minMy; my <= maxMy; my++) {
      for (let mx = minMx; mx <= maxMx; mx++) {
        const probeX = mx * cellSize + 1;
        const probeY = my * cellSize + 1;
        const lm = getMacroLandmarkInCell(planet, probeX, probeY, kind);
        if (!lm) continue;
        const elev = getElevationAt(planet, lm.tx, lm.ty);
        if (elev.level < 1 || elev.tile === 'shore') continue;

        const tx = lm.tx + 0.5;
        const ty = lm.ty + 0.5;
        const dist = Math.hypot(tx - fromX, ty - fromY);
        if (dist > maxDist) continue;

        const id = `${kind}:${planet.id}:${lm.tx},${lm.ty}`;
        const angle = Math.atan2(ty - fromY, tx - fromX);
        const idx = ((Math.round((angle / (Math.PI * 2)) * 8) % 8) + 8) % 8;
        results.push({
          id,
          kind,
          tx,
          ty,
          dist,
          angle,
          dirLabel: dirs[idx],
          discovered: discoveredIds.has(id),
        });
      }
    }
  }

  results.sort((a, b) => a.dist - b.dist);
  return results;
}

// Consistent Cave Guardian per archetype (similar caves share the same signature cave boss!)
function generateArchetypeCaveBoss(
  archetype: UndergroundArchetype,
  planet: PlanetData
): MobBlueprint {
  const def = UNDERGROUND_ARCHETYPES[archetype];
  const [c1, c2, eye] = def.bossColors;
  const limbs =
    def.caveBossShape === 'arachnid'
      ? 6
      : def.caveBossShape === 'quadruped' || def.caveBossShape === 'beetle'
        ? 4
        : def.caveBossShape === 'biped'
          ? 2
          : 0;

  return {
    id: `caveboss:${archetype}:${planet.id}`,
    speciesName: def.caveBossName,
    hostile: true,
    habitat: 'boss',
    isCaveBoss: true,
    bodyShape: def.caveBossShape,
    headStyle: def.caveBossHead,
    limbs,
    hasWings: def.caveBossShape === 'floating_eye' || archetype === 'shadow',
    hasSpikes: archetype === 'magma' || archetype === 'crystal' || archetype === 'shadow',
    hasTail: def.caveBossShape === 'quadruped' || def.caveBossShape === 'biped',
    attackStyle: 'ranged',
    bossPattern: def.caveBossPattern,
    colorPrimary: c1,
    colorSecondary: c2,
    eyeColor: eye,
    projectileColor: def.themeColors.accent,
    sizeScale: 1.42,
    maxHp: 170,
    damage: 18,
    speed: 2.25,
    dropResource: 'ether',
    dropAmount: 14,
    unitReward: 260,
  };
}

// Exclusive One-of-a-Kind Boss for EVERY single Ancient Dungeon!
function generateExclusiveDungeonBoss(
  entranceId: string,
  entranceSeed: number,
  archetype: UndergroundArchetype,
  planet: PlanetData
): MobBlueprint {
  const rng = mulberry32((entranceSeed ^ planet.seed ^ 0x9e3779b9) >>> 0);
  const def = UNDERGROUND_ARCHETYPES[archetype];

  const shapes: MobBodyShape[] = ['arachnid', 'biped', 'quadruped', 'floating_eye', 'beetle', 'slime'];
  const heads: MobHeadStyle[] = ['horned', 'crowned', 'cyclops', 'mandibles', 'masked', 'antennae'];
  const patterns: BossAttackPattern[] = ['spread', 'nova', 'charge', 'spiral'];

  const bodyShape = pick(rng, shapes);
  const headStyle = pick(rng, heads);
  const bossPattern = pick(rng, patterns);

  const uniqueColors: [string, string, string][] = [
    def.bossColors,
    ['#F43F5E', '#881337', '#FDE047'],
    ['#A855F7', '#581C87', '#38BDF8'],
    ['#EAB308', '#713F12', '#FEF08A'],
    ['#06B6D4', '#164E63', '#F472B6'],
    ['#10B981', '#064E3B', '#A7F3D0'],
    ['#F97316', '#7C2D12', '#E0F2FE'],
  ];
  const [c1, c2, eye] = pick(rng, uniqueColors);

  const title = pick(rng, [
    'Arconte',
    'Soberano',
    'Colosso',
    'Devastador',
    'Guardião',
    'Senhor',
    'Titã',
    'Imperador',
  ]);
  const rootName = `${pick(rng, HOSTILE_PREFIX)}${pick(rng, HOSTILE_SUFFIX)}`;
  const epithet = pick(rng, [
    'das Cinzas',
    'de Prisma',
    'do Abismo',
    'Ancestral',
    'de Éter',
    'do Vazio',
    'Solar',
    'Ômega',
  ]);

  const limbs =
    bodyShape === 'arachnid'
      ? 6
      : bodyShape === 'quadruped' || bodyShape === 'beetle'
        ? 4
        : bodyShape === 'biped'
          ? 2
          : 0;

  return {
    id: `dungeonboss:${entranceId}`,
    speciesName: `${title} ${rootName} ${epithet}`,
    hostile: true,
    habitat: 'boss',
    isCaveBoss: false,
    bodyShape,
    headStyle,
    limbs,
    hasWings: rng() > 0.42 && bodyShape !== 'slime',
    hasSpikes: rng() > 0.25,
    hasTail: rng() > 0.35 && bodyShape !== 'floating_eye' && bodyShape !== 'slime',
    attackStyle: 'ranged',
    bossPattern,
    colorPrimary: c1,
    colorSecondary: c2,
    eyeColor: eye,
    projectileColor: eye,
    sizeScale: 1.62 + rng() * 0.2,
    maxHp: Math.round(range(rng, 250, 340)),
    damage: Math.round(range(rng, 21, 29)),
    speed: Number(range(rng, 2.05, 2.55).toFixed(2)),
    dropResource: 'ether',
    dropAmount: Math.round(range(rng, 20, 30)),
    unitReward: Math.round(range(rng, 420, 580)),
  };
}

// =========================================================
// PROCEDURAL CAVE GENERATOR (Archetype-themed + Cave Boss!)
// =========================================================
export function generateCaveMap(
  planet: PlanetData,
  entranceId: string,
  entranceSeed: number,
  returnSurfaceX: number,
  returnSurfaceY: number,
  discoveredIds: Set<string>
): UndergroundMap {
  const width = 44;
  const height = 44;
  const tiles: UndergroundTile[] = new Array(width * height).fill('wall');
  const rng = mulberry32((planet.seed ^ entranceSeed ^ 0xca7e) >>> 0);
  const archetype = pickUndergroundArchetype(planet.biome, entranceSeed);
  const archDef = UNDERGROUND_ARCHETYPES[archetype];
  const caveBoss = generateArchetypeCaveBoss(archetype, planet);

  const setT = (x: number, y: number, t: UndergroundTile) => {
    if (x > 1 && x < width - 2 && y > 1 && y < height - 2) {
      tiles[y * width + x] = t;
    }
  };

  // Carve guaranteed connected winding caverns using random walkers from center
  const spawnX = Math.floor(width / 2);
  const spawnY = Math.floor(height / 2);
  const floorCells: { x: number; y: number }[] = [];

  for (let w = 0; w < 6; w++) {
    let wx = spawnX;
    let wy = spawnY;
    for (let step = 0; step < 115; step++) {
      const brush = rng() > 0.6 ? 2 : 1;
      for (let dy = -brush; dy <= brush; dy++) {
        for (let dx = -brush; dx <= brush; dx++) {
          if (dx * dx + dy * dy <= brush * brush + 1) {
            const nx = wx + dx;
            const ny = wy + dy;
            if (nx > 2 && nx < width - 3 && ny > 2 && ny < height - 3) {
              if (tiles[ny * width + nx] === 'wall') {
                tiles[ny * width + nx] = rng() > 0.65 ? 'floorAlt' : 'floor';
                floorCells.push({ x: nx, y: ny });
              }
            }
          }
        }
      }
      const dir = Math.floor(rng() * 4);
      if (dir === 0) wx = Math.min(width - 5, wx + 1);
      else if (dir === 1) wx = Math.max(4, wx - 1);
      else if (dir === 2) wy = Math.min(height - 5, wy + 1);
      else wy = Math.max(4, wy - 1);
    }
  }

  // Exit portal right at spawn
  setT(spawnX, spawnY, 'exit');

  const props: WorldProp[] = [];
  const mobs: MobEntity[] = [];

  // Sort floor cells by distance from entrance for smart boss & chest placement
  const sorted = [...floorCells].sort(
    (a, b) => Math.hypot(b.x - spawnX, b.y - spawnY) - Math.hypot(a.x - spawnX, a.y - spawnY)
  );

  const used = new Set<string>([`${spawnX},${spawnY}`]);

  // Spawn Archetype Cave Guardian Boss in the deepest cavern chamber!
  if (sorted.length > 0) {
    const bossCell = sorted[0];
    used.add(`${bossCell.x},${bossCell.y}`);
    mobs.push({
      id: `${entranceId}:caveboss`,
      blueprint: caveBoss,
      x: bossCell.x + 0.5,
      y: bossCell.y + 0.5,
      vx: 0,
      vy: 0,
      hp: caveBoss.maxHp,
      maxHp: caveBoss.maxHp,
      dir: 0,
      animTimer: 0,
      aiTimer: 0.7,
      attackCooldown: 1,
      hitFlash: 0,
      aiState: 'wander',
      scanned: discoveredIds.has(`hostile:${caveBoss.id}`),
    });
  }

  // Place 2 rich treasure chests in deep cavern pockets
  for (let c = 0; c < 2 && c * 14 + 3 < sorted.length; c++) {
    const cell = sorted[c * 14 + 3];
    used.add(`${cell.x},${cell.y}`);
    props.push({
      id: `${entranceId}:chest:${c}`,
      kind: 'chest',
      variant: c === 0 ? 1 : 0,
      x: cell.x + 0.5,
      y: cell.y + 0.5,
      hp: 999,
      maxHp: 999,
      resource: 'ether',
      yieldAmount: 16,
      solid: false,
      radius: 0.45,
      scanned: false,
      opened: false,
      hitFlash: 0,
      label: c === 0 ? 'Cofre da Caverna' : 'Depósito Raro',
    });
  }

  // Populate rich glowing crystals, minerals, and subterranean hostile mobs
  let mobCount = 0;
  for (const cell of floorCells) {
    const key = `${cell.x},${cell.y}`;
    if (used.has(key)) continue;
    const dist = Math.hypot(cell.x - spawnX, cell.y - spawnY);
    if (dist < 4) continue;

    const r = rng();
    if (r < 0.048) {
      used.add(key);
      props.push({
        id: `${entranceId}:cry:${cell.x},${cell.y}`,
        kind: 'crystal',
        variant: Math.floor(rng() * 2),
        x: cell.x + 0.5,
        y: cell.y + 0.5,
        hp: 38,
        maxHp: 38,
        resource: 'ether',
        yieldAmount: 7 + Math.floor(rng() * 5),
        solid: true,
        radius: 0.36,
        scanned: false,
        hitFlash: 0,
        label: 'Veio de Éter Subterrâneo',
      });
    } else if (r < 0.09) {
      used.add(key);
      const res: ResourceId = rng() > 0.5 ? 'silicon' : 'iron';
      props.push({
        id: `${entranceId}:min:${cell.x},${cell.y}`,
        kind: 'mineral',
        variant: Math.floor(rng() * 3),
        x: cell.x + 0.5,
        y: cell.y + 0.5,
        hp: 34,
        maxHp: 34,
        resource: res,
        yieldAmount: 8 + Math.floor(rng() * 5),
        solid: true,
        radius: 0.38,
        scanned: false,
        hitFlash: 0,
        label: `Minério de ${RESOURCE_META[res].name}`,
      });
    } else if (r < 0.108 && dist > 6 && mobCount < 8) {
      used.add(key);
      mobCount++;
      mobs.push({
        id: `${entranceId}:mob:${mobCount}`,
        blueprint: planet.hostileCaveMob,
        x: cell.x + 0.5,
        y: cell.y + 0.5,
        vx: 0,
        vy: 0,
        hp: planet.hostileCaveMob.maxHp,
        maxHp: planet.hostileCaveMob.maxHp,
        dir: 0,
        animTimer: rng() * 4,
        aiTimer: 1,
        attackCooldown: 0.5,
        hitFlash: 0,
        aiState: 'wander',
        scanned: discoveredIds.has(`hostile:${planet.hostileCaveMob.id}`),
      });
    }
  }

  return {
    id: entranceId,
    kind: 'CAVE',
    archetype,
    archetypeLabel: archDef.label,
    themeColors: archDef.themeColors,
    name: `${archDef.cavePrefix} de ${planet.name}`,
    width,
    height,
    tiles,
    spawnX: spawnX + 0.5,
    spawnY: spawnY + 1.4,
    returnSurfaceX,
    returnSurfaceY,
    props,
    mobs,
    canvas: null,
  };
}

// =========================================================
// PROCEDURAL DUNGEON GENERATOR (Exclusive Boss per Dungeon!)
// =========================================================
export function generateDungeonMap(
  planet: PlanetData,
  entranceId: string,
  entranceSeed: number,
  returnSurfaceX: number,
  returnSurfaceY: number,
  discoveredIds: Set<string>
): UndergroundMap {
  const width = 50;
  const height = 50;
  const tiles: UndergroundTile[] = new Array(width * height).fill('wall');
  const rng = mulberry32((planet.seed ^ entranceSeed ^ 0xd009e0) >>> 0);
  const archetype = pickUndergroundArchetype(planet.biome, entranceSeed);
  const archDef = UNDERGROUND_ARCHETYPES[archetype];
  const uniqueBoss = generateExclusiveDungeonBoss(entranceId, entranceSeed, archetype, planet);

  interface Room {
    x: number;
    y: number;
    w: number;
    h: number;
    cx: number;
    cy: number;
  }

  const rooms: Room[] = [];
  for (let attempt = 0; attempt < 42 && rooms.length < 8; attempt++) {
    const rw = Math.floor(range(rng, 7, 11));
    const rh = Math.floor(range(rng, 7, 11));
    const rx = Math.floor(range(rng, 3, width - rw - 4));
    const ry = Math.floor(range(rng, 3, height - rh - 4));

    const overlaps = rooms.some(
      (r) => rx < r.x + r.w + 2 && rx + rw + 2 > r.x && ry < r.y + r.h + 2 && ry + rh + 2 > r.y
    );
    if (overlaps) continue;

    rooms.push({
      x: rx,
      y: ry,
      w: rw,
      h: rh,
      cx: Math.floor(rx + rw / 2),
      cy: Math.floor(ry + rh / 2),
    });

    for (let y = ry; y < ry + rh; y++) {
      for (let x = rx; x < rx + rw; x++) {
        tiles[y * width + x] = (x + y) % 2 === 0 ? 'floor' : 'floorAlt';
      }
    }
  }

  if (rooms.length < 2) {
    rooms.push({ x: 8, y: 8, w: 9, h: 9, cx: 12, cy: 12 });
    rooms.push({ x: 26, y: 26, w: 11, h: 11, cx: 31, cy: 31 });
    for (const r of rooms) {
      for (let y = r.y; y < r.y + r.h; y++) {
        for (let x = r.x; x < r.x + r.w; x++) {
          tiles[y * width + x] = 'floor';
        }
      }
    }
  }

  const carveCorridor = (x1: number, y1: number, x2: number, y2: number) => {
    let x = x1;
    let y = y1;
    while (x !== x2) {
      for (let dy = -1; dy <= 1; dy++) {
        if (y + dy > 1 && y + dy < height - 2) {
          tiles[(y + dy) * width + x] = 'floor';
        }
      }
      x += x < x2 ? 1 : -1;
    }
    while (y !== y2) {
      for (let dx = -1; dx <= 1; dx++) {
        if (x + dx > 1 && x + dx < width - 2) {
          tiles[y * width + (x + dx)] = 'floor';
        }
      }
      y += y < y2 ? 1 : -1;
    }
  };

  for (let i = 1; i < rooms.length; i++) {
    carveCorridor(rooms[i - 1].cx, rooms[i - 1].cy, rooms[i].cx, rooms[i].cy);
  }

  const startRoom = rooms[0];
  tiles[startRoom.cy * width + startRoom.cx] = 'exit';

  let bossRoom = rooms[rooms.length - 1];
  let bestDist = 0;
  for (let i = 1; i < rooms.length; i++) {
    const d = Math.hypot(rooms[i].cx - startRoom.cx, rooms[i].cy - startRoom.cy);
    if (d > bestDist) {
      bestDist = d;
      bossRoom = rooms[i];
    }
  }

  const props: WorldProp[] = [];
  const mobs: MobEntity[] = [];

  rooms.forEach((room, rIdx) => {
    if (room === startRoom) return;

    if (room === bossRoom) {
      props.push({
        id: `${entranceId}:boss-chest`,
        kind: 'chest',
        variant: 1,
        x: room.cx + 0.5,
        y: room.y + 2 + 0.5,
        hp: 999,
        maxHp: 999,
        resource: 'ether',
        yieldAmount: 28,
        solid: false,
        radius: 0.5,
        scanned: false,
        opened: false,
        hitFlash: 0,
        label: 'Relíquia do Guardião',
      });

      mobs.push({
        id: `${entranceId}:boss`,
        blueprint: uniqueBoss,
        x: room.cx + 0.5,
        y: room.cy + 0.5,
        vx: 0,
        vy: 0,
        hp: uniqueBoss.maxHp,
        maxHp: uniqueBoss.maxHp,
        dir: 0,
        animTimer: 0,
        aiTimer: 0.6,
        attackCooldown: 1,
        hitFlash: 0,
        aiState: 'wander',
        scanned: discoveredIds.has(`hostile:${uniqueBoss.id}`),
      });
    } else {
      if (rIdx % 2 === 1) {
        props.push({
          id: `${entranceId}:chest:${rIdx}`,
          kind: 'chest',
          variant: 0,
          x: room.cx + 0.5,
          y: room.cy + 0.5,
          hp: 999,
          maxHp: 999,
          resource: 'ether',
          yieldAmount: 14,
          solid: false,
          radius: 0.45,
          scanned: false,
          opened: false,
          hitFlash: 0,
          label: 'Baú Ancestral',
        });
      } else {
        props.push({
          id: `${entranceId}:cry:${rIdx}`,
          kind: 'crystal',
          variant: 0,
          x: room.cx + 0.5,
          y: room.cy + 0.5,
          hp: 40,
          maxHp: 40,
          resource: 'ether',
          yieldAmount: 10,
          solid: true,
          radius: 0.36,
          scanned: false,
          hitFlash: 0,
          label: 'Cristal da Ruína',
        });
      }

      const guards = 1 + (rIdx % 2);
      for (let g = 0; g < guards; g++) {
        mobs.push({
          id: `${entranceId}:guard:${rIdx}:${g}`,
          blueprint: planet.hostileCaveMob,
          x: room.x + 2 + g * 3 + 0.5,
          y: room.y + 2 + 0.5,
          vx: 0,
          vy: 0,
          hp: planet.hostileCaveMob.maxHp,
          maxHp: planet.hostileCaveMob.maxHp,
          dir: 0,
          animTimer: rng() * 4,
          aiTimer: 1,
          attackCooldown: 0.6,
          hitFlash: 0,
          aiState: 'wander',
          scanned: discoveredIds.has(`hostile:${planet.hostileCaveMob.id}`),
        });
      }
    }
  });

  const relicWord = `${pick(rng, SYLLABLES_A)}${pick(rng, SYLLABLES_B)}`;
  return {
    id: entranceId,
    kind: 'DUNGEON',
    archetype,
    archetypeLabel: archDef.label,
    themeColors: archDef.themeColors,
    name: `${archDef.dungeonPrefix} de ${relicWord}`,
    width,
    height,
    tiles,
    spawnX: startRoom.cx + 0.5,
    spawnY: startRoom.cy + 1.5,
    returnSurfaceX,
    returnSurfaceY,
    props,
    mobs,
    canvas: null,
  };
}

export function generateSpaceAsteroids(system: StarSystem): SpaceAsteroid[] {
  const rng = mulberry32(system.seed ^ 0x51a7e5);
  const asteroids: SpaceAsteroid[] = [];
  const maxOrbit = system.planets[system.planets.length - 1]?.orbitRadius || 6000;
  const count = 155;

  for (let i = 0; i < count; i++) {
    const angle = rng() * Math.PI * 2;
    // Cluster 60% into scenic asteroid belts between orbits, 40% scattered in deep space
    let dist: number;
    if (i < 90 && system.planets.length >= 2) {
      const p = system.planets[i % (system.planets.length - 1)];
      const pNext = system.planets[(i % (system.planets.length - 1)) + 1];
      const mid = (p.orbitRadius + pNext.orbitRadius) * 0.5;
      dist = mid + range(rng, -260, 260);
    } else {
      dist = range(rng, 520, maxOrbit + 750);
    }

    const x = Math.cos(angle) * dist;
    const y = Math.sin(angle) * dist;

    const tooClose = system.planets.some((p) => {
      const px = Math.cos(p.orbitAngle) * p.orbitRadius;
      const py = Math.sin(p.orbitAngle) * p.orbitRadius;
      return Math.hypot(x - px, y - py) < p.visualRadius + 140;
    });
    if (tooClose) continue;

    const rType = rng();
    const etherCut =
      system.securityLevel === 'lawless'
        ? 0.48
        : system.securityLevel === 'contested'
          ? 0.6
          : 0.72;
    const ironCut =
      system.securityLevel === 'lawless'
        ? 0.24
        : system.securityLevel === 'contested'
          ? 0.32
          : 0.4;
    const resource: ResourceId = rType > etherCut ? 'ether' : rType > ironCut ? 'iron' : 'silicon';
    const radius = Math.round(range(rng, 10, 22));
    asteroids.push({
      id: `${system.id}:ast:${i}`,
      x,
      y,
      radius,
      hp: Math.round(24 + radius * 1.1),
      maxHp: Math.round(24 + radius * 1.1),
      resource,
      variant: Math.floor(rng() * 3),
      angle: rng() * Math.PI * 2,
      rotSpeed: range(rng, -0.7, 0.7),
      hitFlash: 0,
    });
  }
  return asteroids;
}
