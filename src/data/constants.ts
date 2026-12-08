import type {
  AttrKey,
  CarPartKey,
  Category,
  CompoundKey,
  DriverStyle,
  HairStyle,
  HelmetPattern,
  VisorStyle,
} from '../state/types';

export const AT: [AttrKey, string, number][] = [
  ['ritmo', 'Ritmo', 0.22],
  ['ultra', 'Ultrapassagem', 0.16],
  ['defesa', 'Defesa', 0.12],
  ['pneus', 'Gestão de pneus', 0.14],
  ['quali', 'Qualificação', 0.14],
  ['chuva', 'Chuva', 0.08],
  ['consist', 'Consistência', 0.14],
];

export const STY: Record<
  DriverStyle,
  { n: string; d: string; b: Partial<Record<AttrKey, number>> }
> = {
  agressivo: {
    n: 'Agressivo',
    d: 'Arrisca mais e ganha mais. Ultrapassa bem, mas erra e gasta pneus.',
    b: { ultra: 8, ritmo: 2, consist: -6, pneus: -4 },
  },
  consistente: {
    n: 'Consistente',
    d: 'Equilibrado. Quase sempre pontua ou leva o carro para casa.',
    b: { consist: 10, pneus: 3, ultra: -2 },
  },
  tecnico: {
    n: 'Técnico',
    d: 'Difícil de ultrapassar e forte em condições adversas.',
    b: { defesa: 8, chuva: 10, ultra: -4 },
  },
};

export const PK: [CarPartKey, string, string][] = [
  ['m', 'Motor', 'Mais potência: ajuda no ritmo, velocidade final e ultrapassagens nas retas.'],
  ['ae', 'Aerodinâmica', 'Mais downforce: ajuda no ritmo e aderência em curvas rápidas.'],
  ['su', 'Suspensão', 'Mais estabilidade: reduz perda em zebras e suaviza o desgaste dos pneus.'],
  ['re', 'Confiabilidade', 'Reduz risco de quebra mecânica e superaquecimento sob uso extremo.'],
];

export const COMP: Record<
  CompoundKey,
  { n: string; pc: number; wr: number; d: string; color: string; grip: number; optTemp: number }
> = {
  s: {
    n: 'Macio',
    pc: 0.01,
    wr: 1.5,
    d: 'mais rápido, desgasta bem mais',
    color: '#e10600',
    grip: 1.08,
    optTemp: 96,
  },
  m: {
    n: 'Médio',
    pc: 0.003,
    wr: 1,
    d: 'equilibrado',
    color: '#ffd100',
    grip: 1.0,
    optTemp: 100,
  },
  h: {
    n: 'Duro',
    pc: -0.007,
    wr: 0.7,
    d: 'mais lento, dura bem mais',
    color: '#f2f2f2',
    grip: 0.93,
    optTemp: 104,
  },
  w: {
    n: 'Chuva',
    pc: 0,
    wr: 1,
    d: 'para pista molhada',
    color: '#0090ff',
    grip: 0.94,
    optTemp: 82,
  },
};

export const SETUPS: [string, string, number, number][] = [
  ['Acerto para ritmo', 'Mais veloz, mas os pneus desgastam mais.', 3, 1.15],
  ['Acerto equilibrado', 'Sem extremos.', 0, 1],
  ['Acerto para pneus', 'Pneus duram mais, um pouco mais lento.', -2, 0.85],
];

export const SEG: [keyof import('../state/types').RaceControls, string, string[]][] = [
  ['ag', 'Agressividade', ['Cauteloso', 'Normal', 'Agressivo']],
  ['df', 'Defesa', ['Normal', 'Defender']],
  ['ty', 'Pneus', ['Poupar', 'Normal', 'Atacar']],
  ['ba', 'Bateria', ['Recarregar', 'Normal', 'Usar']],
];

export const CTX: Record<keyof import('../state/types').RaceControls, string[]> = {
  ag: [
    'Menos erros e desgaste, mas menos ritmo.',
    'Ritmo e risco equilibrados.',
    'Mais ritmo e ultrapassagens, mas mais erros e desgaste de pneus.',
  ],
  df: ['Foco total no ritmo.', 'Você protege a posição, mas fica um pouco mais lento.'],
  ty: [
    'Pneus duram bem mais, mas você perde um pouco de ritmo.',
    'Desgaste normal.',
    'Mais ritmo, mas os pneus desgastam bem mais rápido.',
  ],
  ba: [
    'Recarregando a bateria. Um pouco mais lento.',
    'Uso equilibrado da bateria.',
    'Mais velocidade até a bateria acabar.',
  ],
};

export const CT: [string, string][] = [
  ['BR', 'Brasil'],
  ['AR', 'Argentina'],
  ['MX', 'México'],
  ['US', 'Estados Unidos'],
  ['CA', 'Canadá'],
  ['GB', 'Reino Unido'],
  ['FR', 'França'],
  ['DE', 'Alemanha'],
  ['IT', 'Itália'],
  ['ES', 'Espanha'],
  ['NL', 'Países Baixos'],
  ['BE', 'Bélgica'],
  ['JP', 'Japão'],
  ['AU', 'Austrália'],
  ['FI', 'Finlândia'],
  ['SE', 'Suécia'],
  ['MC', 'Mônaco'],
];

const NS: Record<string, string> = {
  BR: 'Lucas Rafael Gabriel Thiago Pedro Caio Mateus Bruno Diego Henrique|Silva Duarte Mendes Quaresma Barros Lacerda Teixeira Nogueira Carvalho Figueiredo Albuquerque Barreto',
  AR: 'Matías Santiago Facundo Nicolás Joaquín Lautaro Franco Tomás Ezequiel Bautista|Fernández Gómez Acosta Paredes Medina Sosa Benitez Herrera Molina Rojas Villalba Ledesma',
  MX: 'Alejandro Emiliano Diego Ángel Iván Rodrigo Mauricio Omar Sebastián Ricardo|Hernández Ramírez Cervantes Villarreal Ortega Guerrero Salazar Montoya Aguilar Castañeda Ibáñez Delgado',
  US: 'Jack Tyler Ryan Colton Wyatt Mason Austin Dylan Brady Logan|Carter Whitaker Bennett Sullivan Harlan Brooks Mitchell Parker Rawlins Donovan Hayes Calloway',
  CA: 'Liam Ethan Noah Mathieu Owen Connor Jacob Félix Hunter Dawson|Tremblay Gagnon MacLeod Fraser Beaulieu Campbell Roy Morrison Lavoie Henderson Pelletier Cormier',
  GB: 'Oliver Harry George Callum Jamie Rhys Freddie Archie Toby Alfie|Whitmore Ashford Hargreaves Pemberton Thornton Wakefield Cartwright Ellison Blackwood Sinclair Redmond Hollis',
  FR: 'Hugo Louis Théo Mathis Lucien Baptiste Antoine Clément Maxime Étienne|Laurent Moreau Fontaine Durand Lefèvre Girard Bonnet Marchand Delacroix Rousseau Vasseur Perrin',
  DE: 'Lukas Felix Jonas Maximilian Leon Moritz Tobias Niklas Florian Matthias|Weber Schneider Keller Brandt Hoffmann Krüger Vogel Lehmann Reuter Albrecht Sommer Hartmann',
  IT: 'Marco Luca Matteo Alessio Federico Lorenzo Davide Giulio Andrea Riccardo|Moretti Colombo Bianchi Romano Galli Conti Marini Greco Caruso Santoro Bellini Zanetti',
  ES: 'Pablo Álvaro Adrián Iker Sergio Marcos Jorge Raúl Enrique Iván|Navarro Ortiz Castillo Serrano Morales Vidal Salgado Ramos Gallego Prieto Iglesias Cabrera',
  NL: 'Daan Sem Luuk Bram Thijs Joost Ruben Stijn Milan Jesse|Bakker Visser Smit Meijer Dekker Brouwer Mulder Kuiper Vermeulen Hendriks Jacobs Postma',
  BE: 'Arthur Victor Jules Thomas Simon Axel Nathan Robin Tim Gilles|Peeters Janssens Maes Claes Willems Goossens Wouters Mertens Lambert Dubois Declercq Vandamme',
  JP: 'Haruto Ren Sora Kaito Riku Yuto Takumi Hayato Daiki Kenta|Tanaka Sato Kobayashi Nakamura Hayashi Matsuda Ishikawa Fujita Okada Yamada Kimura Ogawa',
  AU: 'Cooper Lachlan Mitchell Hayden Flynn Riley Brodie Callan Jarrah Kane|Thompson Kelly Donnelly McAllister Hargrove Pritchard Whitfield Garrity Sutherland Cassidy Tolliver Maddox',
  FI: 'Eino Onni Leevi Aatu Veeti Niilo Eetu Arttu Joona Mikko|Virtanen Korhonen Nieminen Laine Heikkinen Koskinen Salonen Lehtinen Rantanen Hakala Lindroos Mäkelä',
  SE: 'Oscar Viktor Isak Sixten Melvin Albin Anton Filip Gustav Ludvig|Lindqvist Johansson Nilsson Bergström Eklund Holmberg Sandberg Forsberg Ekström Lund Hedlund Wikström',
  MC: 'Enzo Nathan Gabriel Adrien Lorenzo Maxence Alexis Dorian Valentin Romain|Marchetti Orsini Cavalli Bertolli Pastor Lanteri Rossetti Frediani Bosio Gastaud Ravera Viale',
};

export const NM: Record<string, [string[], string[]]> = Object.fromEntries(
  Object.entries(NS).map(([k, v]) => {
    const p = v.split('|');
    return [k, [p[0].split(' '), p[1].split(' ')]];
  }),
);

const hz = (...c: string[]) =>
  c
    .map(
      (x, i) => `<rect y="${(i * 12) / c.length}" width="18" height="${12 / c.length + 0.1}" fill="${x}" />`,
    )
    .join('');

const vt = (...c: string[]) =>
  c
    .map(
      (x, i) => `<rect x="${(i * 18) / c.length}" width="${18 / c.length + 0.1}" height="12" fill="${x}" />`,
    )
    .join('');

export const FL: Record<string, string> = {
  BR: '<rect width="18" height="12" fill="#009b3a" /><polygon points="9,1.5 16.5,6 9,10.5 1.5,6" fill="#fedf00" /><circle cx="9" cy="6" r="3" fill="#002776" />',
  AR: hz('#74acdf', '#fff', '#74acdf'),
  MX: vt('#006847', '#fff', '#ce1126'),
  US:
    hz('#b22234', '#fff', '#b22234', '#fff', '#b22234', '#fff', '#b22234') +
    '<rect width="8" height="6.5" fill="#3c3b6e" />',
  CA: vt('#d80621', '#fff', '#d80621') + '<circle cx="9" cy="6" r="2" fill="#d80621" />',
  GB: '<rect width="18" height="12" fill="#012169" /><rect y="4.5" width="18" height="3" fill="#fff" /><rect x="7.5" width="3" height="12" fill="#fff" /><rect y="5.2" width="18" height="1.6" fill="#c8102e" /><rect x="8.2" width="1.6" height="12" fill="#c8102e" />',
  FR: vt('#0055a4', '#fff', '#ef4135'),
  DE: hz('#000', '#dd0000', '#ffce00'),
  IT: vt('#009246', '#fff', '#ce2b37'),
  ES: '<rect width="18" height="12" fill="#aa151b" /><rect y="3" width="18" height="6" fill="#f1bf00" />',
  NL: hz('#ae1c28', '#fff', '#21468b'),
  BE: vt('#000', '#fae042', '#ed2939'),
  JP: '<rect width="18" height="12" fill="#fff" /><circle cx="9" cy="6" r="3.4" fill="#bc002d" />',
  AU: '<rect width="18" height="12" fill="#012169" /><circle cx="13" cy="7" r="2" fill="#fff" />',
  FI: '<rect width="18" height="12" fill="#fff" /><rect y="4.5" width="18" height="3" fill="#003580" /><rect x="5" width="3" height="12" fill="#003580" />',
  SE: '<rect width="18" height="12" fill="#006aa7" /><rect y="4.5" width="18" height="3" fill="#fecc00" /><rect x="5" width="3" height="12" fill="#fecc00" />',
  MC: hz('#ce1126', '#fff'),
};

export const CN = (c: Category) => (c === 'F1' ? 'Apex Pro' : 'Apex Acesso');

// Pilot & Helmet Customization Palettes
export const SKIN_TONES: { label: string; color: string }[] = [
  { label: 'Claro', color: '#f4d1b8' },
  { label: 'Médio Claro', color: '#e5b38c' },
  { label: 'Dourado', color: '#c98e62' },
  { label: 'Moreno', color: '#9c6540' },
  { label: 'Escuro', color: '#6b4128' },
  { label: 'Profundo', color: '#452818' },
];

export const HAIR_COLORS: { label: string; color: string }[] = [
  { label: 'Preto', color: '#1b1d22' },
  { label: 'Castanho', color: '#4f321e' },
  { label: 'Loiro', color: '#c89e4b' },
  { label: 'Ruivo', color: '#9e3e22' },
  { label: 'Grisalho', color: '#8f96a3' },
];

export const HAIR_STYLES: { id: HairStyle; label: string }[] = [
  { id: 'short', label: 'Curto Clássico' },
  { id: 'fade', label: 'Fade Esportivo' },
  { id: 'curly', label: 'Cacheado' },
  { id: 'long', label: 'Longo' },
  { id: 'buzz', label: 'Raspado' },
  { id: 'beard_short', label: 'Curto + Barba' },
  { id: 'beard_full', label: 'Fade + Barba Cheia' },
];

export const HELMET_PATTERNS: { id: HelmetPattern; label: string }[] = [
  { id: 'classic', label: 'Clássico (Faixa Central)' },
  { id: 'wings', label: 'Asas Laterais' },
  { id: 'geometric', label: 'Geométrico / Moderno' },
  { id: 'gradient', label: 'Degradê' },
  { id: 'minimal', label: 'Minimalista' },
];

export const VISOR_STYLES: { id: VisorStyle; label: string; fill: string; highlight: string }[] = [
  { id: 'smoke', label: 'Preto Fumê', fill: '#14171f', highlight: '#4a5568' },
  { id: 'blue', label: 'Espelhada Azul', fill: '#0b57d0', highlight: '#60a5fa' },
  { id: 'gold', label: 'Espelhada Dourada', fill: '#c48a0a', highlight: '#fde047' },
  { id: 'red', label: 'Espelhada Vermelha', fill: '#c8102e', highlight: '#fb7185' },
  { id: 'clear', label: 'Transparente (Chuva)', fill: '#94a3b8', highlight: '#e2e8f0' },
];

export const HELMET_SWATCHES = [
  '#e10600',
  '#ffd100',
  '#0090ff',
  '#00b894',
  '#f8fafc',
  '#111827',
  '#ff6b00',
  '#8b5cf6',
  '#ec4899',
  '#10b981',
];

export const POINTS_TABLE = [25, 18, 15, 12, 10, 8, 6, 4, 2, 1];
