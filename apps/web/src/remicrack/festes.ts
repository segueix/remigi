/**
 * Les festes del calendari català a RemiCrack. El dia d'una festa, un dels
 * nivells que es juguen aquell dia (el primer nivell nou que es comença) porta
 * el nom de la festa i una fitxa especial de festa (`special: 'festa'`, amb
 * `festa`: quina). Si aquell dia no es juga, la festa no surt (no es guarda per
 * a un altre dia). Les festes tornen cada any: les de data fixa (mes i dia) i
 * les mòbils, calculades a partir de Pasqua (Dijous Gras, Carnestoltes,
 * Dimecres de Cendra).
 *
 * La fitxa de festa combina com una fitxa normal del seu color i número; quan
 * entra en un trio o una escala, fa l'efecte de la festa (`FestaEffect`) i
 * suma `POINTS.festa`. Per afegir festes: una entrada a `FESTES` (i el dibuix
 * a `RemiCrackPeces.tsx`, `FestaArt`). Vegeu `docs/REMICRACK-MES.md`.
 */

export type FestaId =
  | 'llucia'
  | 'tio'
  | 'nadal'
  | 'esteve'
  | 'innocents'
  | 'capdany'
  | 'anynou'
  | 'cavalcada'
  | 'reis'
  | 'antoni'
  | 'candelera'
  | 'dijousgras'
  | 'carnestoltes'
  | 'cendra'
  | 'eulalia'
  | 'valenti'
  | 'josep'
  | 'rams'
  | 'pasqua'
  | 'mona'
  | 'jordi'
  | 'corpus'
  | 'revetlla'
  | 'joan'
  | 'pere'
  | 'agost'
  | 'diada'
  | 'merce'
  | 'castanyada'
  | 'totsants'
  | 'marti'
  | 'cecilia'
  | 'andreu';

/**
 * Què fa la fitxa de festa en un trio o una escala:
 * - `campanades`: esborra `n` fitxes a l'atzar del tauler;
 * - `creu`: esborra la seva fila i la seva columna;
 * - `esclat`: esborra el quadrat del voltant (`r` = 2: 5×5);
 * - `color`: esborra totes les fitxes del seu color.
 */
export type FestaEffect = { kind: 'campanades'; n: number } | { kind: 'creu' } | { kind: 'esclat'; r: number } | { kind: 'color' };

export interface Festa {
  id: FestaId;
  /** El nom de la festa (es mostra al nivell). */
  name: string;
  /** El dia: `MM-DD` (cada any), o els dies respecte del diumenge de Pasqua (`pasqua`: −52, Dijous Gras). */
  date: { md: string } | { pasqua: number; days?: number };
  /** El nom de la fitxa de festa. */
  piece: string;
  /** Què és, en una frase. */
  text: string;
  /** Què fa, en una frase. */
  how: string;
  effect: FestaEffect;
}

export const FESTES: readonly Festa[] = [
  {
    id: 'llucia',
    name: 'Santa Llúcia',
    date: { md: '12-13' },
    piece: 'Espelma de Santa Llúcia',
    text: 'Santa Llúcia, la fira dels pessebres i la patrona de la vista.',
    how: 'En un trio o una escala, s’hi veu clar: esborra totes les fitxes del seu color.',
    effect: { kind: 'color' },
  },
  {
    id: 'tio',
    name: 'Nit de Nadal',
    date: { md: '12-24' },
    piece: 'El tió',
    text: 'La Nit de Nadal es fa cagar el tió: caga torrons, neules i regals.',
    how: 'En un trio o una escala, caga 8 regals: esborra 8 fitxes a l’atzar.',
    effect: { kind: 'campanades', n: 8 },
  },
  {
    id: 'nadal',
    name: 'Nadal',
    date: { md: '12-25' },
    piece: 'L’escudella',
    text: 'El dinar de Nadal: escudella i carn d’olla, amb galets.',
    how: 'En un trio o una escala, l’olla vessa: esborra el quadrat de 5×5 del voltant.',
    effect: { kind: 'esclat', r: 2 },
  },
  {
    id: 'esteve',
    name: 'Sant Esteve',
    date: { md: '12-26' },
    piece: 'Els canelons',
    text: 'Per Sant Esteve, canelons amb el que va sobrar de Nadal.',
    how: 'En un trio o una escala, esborra la seva fila i la seva columna.',
    effect: { kind: 'creu' },
  },
  {
    id: 'innocents',
    name: 'Sants Innocents',
    date: { md: '12-28' },
    piece: 'La innocentada',
    text: 'El dia de les innocentades, les bromes i les llufes.',
    how: 'En un trio o una escala, fa una innocentada: 6 fitxes desapareixen per sorpresa.',
    effect: { kind: 'campanades', n: 6 },
  },
  {
    id: 'capdany',
    name: 'Cap d’Any',
    date: { md: '12-31' },
    piece: 'Els dotze grans de raïm',
    text: 'L’última nit de l’any, un gra de raïm a cada campanada.',
    how: 'En un trio o una escala, sonen les dotze campanades: esborra 12 fitxes a l’atzar.',
    effect: { kind: 'campanades', n: 12 },
  },
  {
    id: 'anynou',
    name: 'Any Nou',
    date: { md: '01-01' },
    piece: 'El cava',
    text: 'Bon any! El primer dia de l’any comença amb un brindis.',
    how: 'En un trio o una escala, el tap salta: esborra el quadrat de 5×5 del voltant.',
    effect: { kind: 'esclat', r: 2 },
  },
  {
    id: 'cavalcada',
    name: 'Cavalcada de Reis',
    date: { md: '01-05' },
    piece: 'El fanalet',
    text: 'La nit del 5 de gener, la cavalcada dels Reis d’Orient amb fanalets.',
    how: 'En un trio o una escala, il·lumina la seva fila i la seva columna i les esborra.',
    effect: { kind: 'creu' },
  },
  {
    id: 'reis',
    name: 'Reis',
    date: { md: '01-06' },
    piece: 'La corona dels Reis',
    text: 'El matí de Reis, els regals (i el carbó, per als entremaliats).',
    how: 'En un trio o una escala, els Reis ho reparteixen tot: esborra totes les fitxes del seu color.',
    effect: { kind: 'color' },
  },
  {
    id: 'antoni',
    name: 'Sant Antoni',
    date: { md: '01-17' },
    piece: 'La ferradura dels Tres Tombs',
    text: 'Sant Antoni Abat, patró dels animals: els Tres Tombs, cavalls i carruatges.',
    how: 'En un trio o una escala, la cavalcada passa per la seva fila i la seva columna i les esborra.',
    effect: { kind: 'creu' },
  },
  {
    id: 'candelera',
    name: 'La Candelera',
    date: { md: '02-02' },
    piece: 'L’espelma de la Candelera',
    text: '«Per la Candelera, l’hivern és fora o entra»: espelmes beneïdes.',
    how: 'En un trio o una escala, la llum ho mostra tot: esborra totes les fitxes del seu color.',
    effect: { kind: 'color' },
  },
  {
    id: 'dijousgras',
    name: 'Dijous Gras',
    date: { pasqua: -52 },
    piece: 'La botifarra d’ou',
    text: 'El dijous llarder: botifarra d’ou, truita i coca de llardons.',
    how: 'En un trio o una escala, la paella esclata: esborra el quadrat de 5×5 del voltant.',
    effect: { kind: 'esclat', r: 2 },
  },
  {
    id: 'carnestoltes',
    name: 'Carnestoltes',
    date: { pasqua: -50, days: 4 },
    piece: 'La màscara de Carnestoltes',
    text: 'El Rei Carnestoltes mana: disfresses, rues i confeti.',
    how: 'En un trio o una escala, llança confeti: esborra 10 fitxes a l’atzar.',
    effect: { kind: 'campanades', n: 10 },
  },
  {
    id: 'cendra',
    name: 'Dimecres de Cendra',
    date: { pasqua: -46 },
    piece: 'La sardina',
    text: 'S’acaba el Carnestoltes: l’enterrament de la sardina.',
    how: 'En un trio o una escala, la sardina neda per la seva fila i la seva columna i les esborra.',
    effect: { kind: 'creu' },
  },
  {
    id: 'eulalia',
    name: 'Santa Eulàlia',
    date: { md: '02-12' },
    piece: 'La creu de Santa Eulàlia',
    text: 'La copatrona de Barcelona: gegants, castells i la festa d’hivern.',
    how: 'En un trio o una escala, la creu en aspa esborra la seva fila i la seva columna.',
    effect: { kind: 'creu' },
  },
  {
    id: 'valenti',
    name: 'Sant Valentí',
    date: { md: '02-14' },
    piece: 'La carta d’amor',
    text: 'El dia dels enamorats: cartes, cors i bombons.',
    how: 'En un trio o una escala, l’amor es reparteix: esborra totes les fitxes del seu color.',
    effect: { kind: 'color' },
  },
  {
    id: 'josep',
    name: 'Sant Josep',
    date: { md: '03-19' },
    piece: 'La crema catalana',
    text: 'Per Sant Josep, crema catalana amb el sucre cremat.',
    how: 'En un trio o una escala, el ferro roent crema el quadrat de 5×5 del voltant.',
    effect: { kind: 'esclat', r: 2 },
  },
  {
    id: 'rams',
    name: 'Diumenge de Rams',
    date: { pasqua: -7 },
    piece: 'El palmó',
    text: 'El diumenge abans de Pasqua es beneeixen palmes i palmons.',
    how: 'En un trio o una escala, el palmó escombra la seva fila i la seva columna.',
    effect: { kind: 'creu' },
  },
  {
    id: 'pasqua',
    name: 'Pasqua',
    date: { pasqua: 0 },
    piece: 'L’ou de Pasqua',
    text: 'El diumenge de Pasqua, ous pintats i xocolata.',
    how: 'En un trio o una escala, l’ou es trenca: esborra 10 fitxes a l’atzar.',
    effect: { kind: 'campanades', n: 10 },
  },
  {
    id: 'mona',
    name: 'Dilluns de Pasqua',
    date: { pasqua: 1 },
    piece: 'La mona de Pasqua',
    text: 'El padrí regala la mona al fillol: pastís, ous i plomes.',
    how: 'En un trio o una escala, la mona es reparteix: esborra el quadrat de 5×5 del voltant.',
    effect: { kind: 'esclat', r: 2 },
  },
  {
    id: 'jordi',
    name: 'Sant Jordi',
    date: { md: '04-23' },
    piece: 'La rosa i el llibre',
    text: 'Roses i llibres pels carrers: la diada del drac i de la princesa.',
    how: 'En un trio o una escala, l’espasa de Sant Jordi talla la seva fila i la seva columna.',
    effect: { kind: 'creu' },
  },
  {
    id: 'corpus',
    name: 'Corpus',
    date: { pasqua: 60 },
    piece: 'L’ou com balla',
    text: 'Per Corpus, l’ou balla damunt el brollador i els carrers fan catifes de flors.',
    how: 'En un trio o una escala, l’ou salta: esborra 8 fitxes a l’atzar.',
    effect: { kind: 'campanades', n: 8 },
  },
  {
    id: 'revetlla',
    name: 'Revetlla de Sant Joan',
    date: { md: '06-23' },
    piece: 'El petard',
    text: 'La nit més curta: fogueres, petards i coca de llardons.',
    how: 'En un trio o una escala, el petard esclata: esborra el quadrat de 5×5 del voltant.',
    effect: { kind: 'esclat', r: 2 },
  },
  {
    id: 'joan',
    name: 'Sant Joan',
    date: { md: '06-24' },
    piece: 'La coca de Sant Joan',
    text: 'L’endemà de la revetlla, coca amb fruita confitada i pinyons.',
    how: 'En un trio o una escala, la coca es talla: esborra la seva fila i la seva columna.',
    effect: { kind: 'creu' },
  },
  {
    id: 'pere',
    name: 'Sant Pere',
    date: { md: '06-29' },
    piece: 'La clau de Sant Pere',
    text: 'Sant Pere, patró dels pescadors: barques guarnides i revetlla.',
    how: 'En un trio o una escala, la clau ho obre tot: esborra totes les fitxes del seu color.',
    effect: { kind: 'color' },
  },
  {
    id: 'agost',
    name: 'Festa Major d’Agost',
    date: { md: '08-15' },
    piece: 'El drac de foc',
    text: 'A mitjan agost, festes majors: correfocs, gegants i envelats.',
    how: 'En un trio o una escala, el correfoc passa: esborra 12 fitxes a l’atzar.',
    effect: { kind: 'campanades', n: 12 },
  },
  {
    id: 'diada',
    name: 'Diada Nacional de Catalunya',
    date: { md: '09-11' },
    piece: 'La senyera',
    text: 'L’Onze de Setembre, la Diada: senyeres als balcons.',
    how: 'En un trio o una escala, les quatre barres onegen: esborra la seva fila i la seva columna.',
    effect: { kind: 'creu' },
  },
  {
    id: 'merce',
    name: 'La Mercè',
    date: { md: '09-24' },
    piece: 'El castell',
    text: 'La festa major de Barcelona: castells, gegants i focs.',
    how: 'En un trio o una escala, el castell es carrega: esborra el quadrat de 5×5 del voltant.',
    effect: { kind: 'esclat', r: 2 },
  },
  {
    id: 'castanyada',
    name: 'La Castanyada',
    date: { md: '10-31' },
    piece: 'La paperina de castanyes',
    text: 'Castanyes, moniatos i panellets: la castanyera ven a la cantonada.',
    how: 'En un trio o una escala, les castanyes esclaten al foc: esborra 10 fitxes a l’atzar.',
    effect: { kind: 'campanades', n: 10 },
  },
  {
    id: 'totsants',
    name: 'Tots Sants',
    date: { md: '11-01' },
    piece: 'El panellet',
    text: 'Per Tots Sants, panellets de pinyons i flors per recordar.',
    how: 'En un trio o una escala, el record ho omple tot: esborra totes les fitxes del seu color.',
    effect: { kind: 'color' },
  },
  {
    id: 'marti',
    name: 'Sant Martí',
    date: { md: '11-11' },
    piece: 'El vi nou',
    text: '«Per Sant Martí, mata el porc i enceta el vi»: l’estiuet de Sant Martí.',
    how: 'En un trio o una escala, la bóta vessa: esborra la seva fila i la seva columna.',
    effect: { kind: 'creu' },
  },
  {
    id: 'cecilia',
    name: 'Santa Cecília',
    date: { md: '11-22' },
    piece: 'La nota musical',
    text: 'La patrona dels músics: concerts, cobles i corals.',
    how: 'En un trio o una escala, la música sona: esborra 8 fitxes a l’atzar.',
    effect: { kind: 'campanades', n: 8 },
  },
  {
    id: 'andreu',
    name: 'Sant Andreu',
    date: { md: '11-30' },
    piece: 'El primer torró',
    text: '«Per Sant Andreu, pren la capa i vés on deus»: arriba el fred i els primers torrons.',
    how: 'En un trio o una escala, el torró es trenca: esborra el quadrat de 5×5 del voltant.',
    effect: { kind: 'esclat', r: 2 },
  },
];

export const FESTA = Object.fromEntries(FESTES.map((f) => [f.id, f])) as Record<FestaId, Festa>;
export const isFestaId = (v: unknown): v is FestaId => typeof v === 'string' && v in FESTA;

/** El diumenge de Pasqua d'un any (calendari gregorià; algoritme anònim de Meeus/Jones/Butcher). */
export function easter(year: number): Date {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(year, month - 1, day);
}

/** El dia d'una data (`AAAA-MM-DD`, hora local). */
export const dayKey = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

/** La festa d'un dia, si n'hi ha (les de data fixa passen davant de les mòbils). */
export function festaOf(date: Date): Festa | null {
  const md = dayKey(date).slice(5);
  const fixed = FESTES.find((f) => 'md' in f.date && f.date.md === md);
  if (fixed) return fixed;
  const day = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const sunday = easter(date.getFullYear());
  const offset = Math.round((day.getTime() - sunday.getTime()) / 86_400_000);
  return FESTES.find((f) => 'pasqua' in f.date && offset >= f.date.pasqua && offset < f.date.pasqua + (f.date.days ?? 1)) ?? null;
}

/** On es recorda quin nivell porta la festa d'avui. */
export const FESTA_KEY = 'remigi:remicrack:festa';

export interface FestaMark {
  day: string;
  level: number;
}

/**
 * La festa d'un nivell que es comença ara. El primer nivell nou (`fresh`: el
 * que toca, no un de repetit) que es comença el dia d'una festa la porta, i
 * també si es torna a provar el mateix dia. Torna la festa i la marca que cal
 * desar (o `null` si no canvia).
 */
export function festaForLevel(level: number, fresh: boolean, date: Date, mark: FestaMark | null): { festa: Festa | null; mark: FestaMark | null } {
  const festa = festaOf(date);
  if (!festa) return { festa: null, mark: null };
  const day = dayKey(date);
  if (mark?.day === day) return { festa: mark.level === level ? festa : null, mark: null };
  if (!fresh) return { festa: null, mark: null };
  return { festa, mark: { day, level } };
}

export function readFestaMark(): FestaMark | null {
  try {
    const raw = JSON.parse(localStorage.getItem(FESTA_KEY) ?? 'null') as FestaMark | null;
    return raw && typeof raw.day === 'string' && Number.isInteger(raw.level) ? raw : null;
  } catch {
    return null;
  }
}

export function writeFestaMark(mark: FestaMark): void {
  try {
    localStorage.setItem(FESTA_KEY, JSON.stringify(mark));
  } catch {
    // Res.
  }
}
