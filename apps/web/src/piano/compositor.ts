/**
 * El compositor de piano de la música dels jocs: una peça infinita, només de
 * piano de cua, composta fragment a fragment (8 compassos) mentre sona
 * l'anterior.
 *
 * És el generador del **Piano New Age de l'Skagenerator** (`piano-newage.js`,
 * Relax-New Age i Èpic-New Age) portat a TypeScript i parametritzat per un
 * estil (`Estil`, vegeu `perfils.ts`): cada joc i cada franja d'edat en tria la
 * harmonia, els ritmes, el tempo, les textures de la mà esquerra, el registre,
 * el pedal i si hi ha un tema principal que torna. Del generador original es
 * conserva el que fa que soni a música i no a notes a l'atzar:
 *
 * - Cada fragment té una melodia nova que neix del motiu de l'anterior (en
 *   canvia un interval o un ritme, l'inverteix o en fa la resposta), comença a
 *   prop de l'última nota que ha sonat i continua l'harmonia on s'havia quedat.
 * - Progressions de 8 compassos amb semicadència al compàs 4 i un acord que
 *   demana continuar al 8; cada pocs fragments modula a una tonalitat veïna
 *   passant per la seva dominant (suspesa i resolta).
 * - L'energia puja i baixa a onades lentes i tria la textura de la mà esquerra.
 * - El camí de la melodia es tria sencer (`shapePhrase`): notes de l'acord als
 *   temps forts, salts compensats, sense quedar atrapat en una nota.
 * - Amb `tema`, el tema principal (triat per memorabilitat entre 400
 *   candidats) torna cada 5–7 fragments encadenat amb respostes noves.
 *
 * A diferència de l'original, no hi ha sintetitzadors, pad ni percussió: tot ho
 * toca el piano (el doblatge del synth de l'Èpic passa a octaves del piano).
 *
 * Tot és pur i determinista: la mateixa llavor i el mateix estil donen la
 * mateixa peça. La novetat ve de la llavor, que el reproductor tria cada
 * vegada (`motor.ts`).
 */

/* ---------- Tipus ---------- */

export type Harmonia = 'newage' | 'epica' | 'classica' | 'moderna';
/** Textures de la mà esquerra (de menys a més energia, segons l'estil). */
export type Textura =
  | 'open'
  | 'roll'
  | 'arp'
  | 'arpHarmony'
  | 'wide'
  | 'pulse'
  | 'pulseChords'
  | 'full'
  | 'waltz'
  | 'alberti'
  | 'ostinato'
  | 'block';
export type Ritmes = 'newage' | 'epic' | 'sincopat' | 'cantabile' | 'minimal' | 'arcade';
export type Pols = 'triplet' | 'eighth' | 'sixteenth';

/** Com sona una peça: el que cada joc i cada edat tria del generador. */
export interface Estil {
  harmonia: Harmonia;
  /** Probabilitat que la peça comenci en major. */
  major: number;
  /** Tòniques possibles (classe de nota, 0 = Do) en major i en menor. */
  tonics: { major: readonly number[]; minor: readonly number[] };
  /** Probabilitat del compàs de 3/4 (si no, 4/4). */
  metre3: number;
  /** Tempo (negres per minut): mínim i màxim. */
  bpm: readonly [number, number];
  /** Textures de la mà esquerra, de menys a més energia. */
  textures: readonly Textura[];
  ritmes: Ritmes;
  /** Salts melòdics (0: per graus; 1: salts de quarta, quinta i octava sovint). */
  salts: number;
  /** Centre del registre de la melodia (MIDI). */
  registre: number;
  /** La nota més aguda de la melodia (MIDI). */
  sostre: number;
  /** El baix més greu (MIDI). */
  terra: number;
  /** Onades d'energia: centre, amplitud i període (en fragments). */
  energia: { centre: number; amplitud: number; periode: readonly [number, number] };
  /** Fragments de cada capítol (abans de modular). */
  capitol: readonly [number, number];
  /** Com modula: a una tonalitat veïna, sovint un to amunt, o gairebé mai. */
  modulacio: 'veina' | 'puja' | 'cap';
  /** Un tema principal que torna (només en 4/4). */
  tema: boolean;
  /** Pedal: a cada acord, a cada mig compàs o sense pedal (notes netes). */
  pedal: 'acord' | 'mig' | 'sec';
  /** El pols de les textures de pols. */
  pols: readonly Pols[];
  /** Probabilitat que la tercera frase repeteixi la primera tal qual. */
  repeticio: number;
  /** Progressions en bucle de quatre acords (com al pop i al neoclassicisme). */
  bucle: number;
  /** Intensitat de base de la melodia (velocitat MIDI) i quant hi suma l'energia. */
  velocitat: number;
  dinamica: number;
  /** Imprecisió humana del temps (segons). */
  humanitzar: number;
  /** Probabilitat d'un interludi (la mà esquerra sola) quan l'energia és baixa. */
  interludi: number;
  /** Probabilitat de canviar de compàs en un capítol nou. */
  canviCompas: number;
  /** Quant pot variar el tempo en cada capítol. */
  derivaTempo: number;
}

export interface Key {
  tonic: number;
  mode: 'major' | 'minor';
}

interface Chord {
  degree: string;
  root: number;
  tones: readonly number[];
  quality: string;
  key: Key;
}

interface Motif {
  meter: 3 | 4;
  cells: number[][];
  steps: number[];
}

interface Theme {
  notes: { beat: number; dur: number; offset: number }[];
  motif: Motif;
  score: number;
}

/** El punt de partida que un joc pot imposar (el RemiCrack, la melodia del capítol). */
export interface Inici {
  key?: Key;
  meter?: 3 | 4;
  bpm?: number;
  /** Ritme (en temps, negatiu = silenci) i graus dels dos primers compassos. */
  motif?: { cells: number[][]; degrees: number[] };
}

export interface Estat {
  estil: Estil;
  seed: number;
  index: number;
  key: Key;
  meter: 3 | 4;
  bpm: number;
  /** Si el joc imposa el tempo (el Tretigis el lliga a la velocitat de caiguda). */
  tempo: number | null;
  pulse: Pols;
  chapter: number;
  chapterLeft: number;
  progression: string[] | null;
  lastChord: Chord | null;
  motif: Motif | null;
  freshMotif: boolean;
  lastNote: number | null;
  register: number;
  phase: number;
  wave: number;
  bass: number | null;
  theme: Theme | null;
  currentTheme: Theme | null;
  themeIn: number;
  themeCount: number;
  hooks: string[] | null;
  afterTheme: boolean;
  link: { cell: number[]; steps: number[] } | null;
  pendingKey: Key | null;
}

/** Una nota del fragment, ja en segons (des de l'inici del fragment) i amb el pedal aplicat. */
export interface NotaPiano {
  time: number;
  /** Quan s'aixeca la tecla (o el pedal, si la sosté). */
  end: number;
  midi: number;
  /** Velocitat MIDI (1–127). */
  velocity: number;
  /** És de la melodia (per a la pantalla i les proves). */
  melody?: boolean;
}

export interface InfoFragment {
  index: number;
  chapter: number;
  key: string;
  nextKey: string | null;
  bpm: number;
  meter: 3 | 4;
  energy: number;
  texture: string;
  theme: boolean;
  chords: { time: number; label: string }[];
}

export interface Fragment {
  seconds: number;
  notes: NotaPiano[];
  info: InfoFragment;
}

/* ---------- Utilitats ---------- */

const SHARPS = ['Do', 'Do♯', 'Re', 'Re♯', 'Mi', 'Fa', 'Fa♯', 'Sol', 'Sol♯', 'La', 'La♯', 'Si'];
const FLATS = ['Do', 'Re♭', 'Re', 'Mi♭', 'Mi', 'Fa', 'Sol♭', 'Sol', 'La♭', 'La', 'Si♭', 'Si'];
const flatKey = (key: Key) => !(key.mode === 'major' ? [2, 4, 7, 9, 11] : [1, 4, 6, 8, 11]).includes(key.tonic);
const noteName = (pitch: number, key?: Key) => (key && !flatKey(key) ? SHARPS : FLATS)[pitch];
const SCALES = { major: [0, 2, 4, 5, 7, 9, 11], minor: [0, 2, 3, 5, 7, 8, 10] } as const;
export const BARS = 8;
const pc = (x: number) => ((x % 12) + 12) % 12;
const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));

/** Generador pseudoaleatori de l'Skagenerator (mulberry32 amb llavor). */
export function rng(seed: number): () => number {
  let a = seed >>> 0 || 1;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (Math.imul(t ^ (t >>> 7), 61 | t) ^ t) as number;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const pick = <T>(r: () => number, list: readonly T[]): T => list[Math.floor(r() * list.length)];
function weighted(r: () => number, table: Record<string, number>): string {
  const entries = Object.entries(table).filter(([, w]) => w > 0);
  const total = entries.reduce((s, [, w]) => s + w, 0);
  let x = r() * total;
  for (const [key, w] of entries) {
    x -= w;
    if (x <= 0) return key;
  }
  return entries[entries.length - 1][0];
}

/* ---------- Harmonia ---------- */

const TRIAD = [0, 4, 7];
const MINOR = [0, 3, 7];
const SUS4T = [0, 5, 7];
const DOM7 = [0, 4, 7, 10];
const MAJ7 = [0, 4, 7, 11];
const ADD9 = [0, 4, 7, 14];
const M7 = [0, 3, 7, 10];
const M9 = [0, 3, 7, 10, 14];
const MADD9 = [0, 3, 7, 14];
const SUS4 = [0, 5, 7, 14];
const SUS2 = [0, 2, 7, 12];

type Degrees = Record<'major' | 'minor', Record<string, [number, number[][]]>>;
type Moves = Record<'major' | 'minor', Record<string, Record<string, number>>>;
type Cadences = Record<'major' | 'minor', { mid: string[]; end: string[]; start: string[] }>;

/** New age (Relax): colors add9, maj7, sus i m7. */
const DEGREES_NEWAGE: Degrees = {
  major: { I: [0, [ADD9, MAJ7, SUS2]], ii: [2, [M7, M9]], iii: [4, [M7]], IV: [5, [MAJ7, ADD9]], V: [7, [SUS4, ADD9]], vi: [9, [M7, M9, MADD9]], bVII: [10, [ADD9]] },
  minor: { i: [0, [M9, MADD9, M7]], bIII: [3, [MAJ7, ADD9]], iv: [5, [M7, M9]], v: [7, [M7]], bVI: [8, [MAJ7, ADD9]], bVII: [10, [ADD9, SUS2]] },
};
/** Èpic: tríades netes i la quarta suspesa que es resol, com una fanfàrria. */
const DEGREES_EPIC: Degrees = {
  major: { I: [0, [TRIAD]], ii: [2, [MINOR]], iii: [4, [MINOR]], IV: [5, [TRIAD]], V: [7, [TRIAD, SUS4T]], vi: [9, [MINOR]], bVII: [10, [TRIAD]] },
  minor: { i: [0, [MINOR]], bIII: [3, [TRIAD]], iv: [5, [MINOR]], v: [7, [MINOR]], bVI: [8, [TRIAD]], bVII: [10, [TRIAD]] },
};
/** Clàssica: tríades i la dominant amb sèptima (també en menor, amb la sensible). */
const DEGREES_CLASSIC: Degrees = {
  major: { I: [0, [TRIAD]], ii: [2, [MINOR, M7]], iii: [4, [MINOR]], IV: [5, [TRIAD]], V: [7, [DOM7, TRIAD]], vi: [9, [MINOR]] },
  minor: { i: [0, [MINOR]], iv: [5, [MINOR]], V: [7, [DOM7, TRIAD]], bVI: [8, [TRIAD]], bIII: [3, [TRIAD]], bVII: [10, [TRIAD]] },
};
/** Moderna (neoclàssica i pop de piano): quintes obertes, add9 i sus2. */
const DEGREES_MODERN: Degrees = {
  major: { I: [0, [ADD9, SUS2, TRIAD]], ii: [2, [M7]], iii: [4, [M7]], IV: [5, [ADD9, MAJ7, SUS2]], V: [7, [SUS4, ADD9, TRIAD]], vi: [9, [MADD9, M7]] },
  minor: { i: [0, [MADD9, M7, MINOR]], bIII: [3, [ADD9, TRIAD]], iv: [5, [M7, MADD9]], v: [7, [M7]], bVI: [8, [MAJ7, ADD9]], bVII: [10, [ADD9, SUS2]] },
};

const MOVES_NEWAGE: Moves = {
  major: {
    I: { IV: 3, vi: 3, V: 2, ii: 1.5, iii: 1, bVII: 0.6 },
    ii: { V: 3, IV: 1.5, vi: 1, I: 0.7 },
    iii: { vi: 3, IV: 2.5, ii: 0.8 },
    IV: { I: 2.5, V: 2, ii: 1, vi: 1.6, iii: 0.6 },
    V: { vi: 2.5, I: 2.5, IV: 1.5 },
    vi: { IV: 3, ii: 1.5, V: 1.5, iii: 1, I: 1 },
    bVII: { IV: 2, I: 2 },
  },
  minor: {
    i: { bVI: 3, bVII: 2, iv: 2, bIII: 2, v: 1 },
    bIII: { bVII: 2, bVI: 2, iv: 1.5, i: 1 },
    iv: { bVII: 2, i: 2, bVI: 1, v: 1 },
    v: { bVI: 2.5, i: 2, iv: 1 },
    bVI: { bVII: 3, bIII: 2, i: 1.5, iv: 1.5 },
    bVII: { i: 3, bIII: 2, bVI: 1 },
  },
};
const MOVES_EPIC: Moves = {
  major: { ...MOVES_NEWAGE.major, I: { IV: 3, V: 2.5, vi: 2, bVII: 1.5, ii: 0.5, iii: 0.4 }, IV: { I: 2.5, V: 2.5, vi: 1.4, ii: 0.6, bVII: 0.8 }, bVII: { IV: 2, I: 2.5 } },
  minor: { ...MOVES_NEWAGE.minor, i: { bVI: 3, bVII: 2.5, iv: 1.5, bIII: 2, v: 0.6 } },
};
/** Funcional: la dominant resol, el ii i el IV preparen la dominant. */
const MOVES_CLASSIC: Moves = {
  major: {
    I: { IV: 3, V: 2.5, vi: 2, ii: 1.5, iii: 0.5 },
    ii: { V: 4, IV: 0.5 },
    iii: { vi: 3, IV: 2 },
    IV: { V: 3, I: 2, ii: 1.5 },
    V: { I: 4, vi: 1.5 },
    vi: { ii: 2.5, IV: 2.5, V: 1 },
  },
  minor: {
    i: { iv: 3, V: 2.5, bVI: 2, bIII: 1.2, bVII: 0.8 },
    iv: { V: 3, i: 2, bVII: 1 },
    V: { i: 4, bVI: 1.5 },
    bVI: { iv: 2, V: 2.5, bIII: 1 },
    bIII: { bVI: 2, iv: 2, bVII: 1 },
    bVII: { bIII: 3, i: 1 },
  },
};
/** Moderna: el bucle I–V–vi–IV i les seves rotacions; en menor, i–♭VI–♭III–♭VII. */
const MOVES_MODERN: Moves = {
  major: {
    I: { V: 3, IV: 2, vi: 2, iii: 0.6 },
    ii: { IV: 1.5, V: 2, I: 1 },
    iii: { vi: 2, IV: 2.5 },
    IV: { I: 3, V: 2, vi: 1, ii: 0.6 },
    V: { vi: 3, I: 1.5, IV: 1.5 },
    vi: { IV: 3.5, V: 1.5, I: 1, ii: 0.6 },
  },
  minor: {
    i: { bVI: 3.5, bVII: 2, bIII: 1.5, iv: 1.5, v: 0.6 },
    bIII: { bVII: 3, bVI: 1.5, iv: 1 },
    iv: { i: 2, bVI: 1.5, bVII: 1.5, v: 0.6 },
    v: { bVI: 2, i: 1.5 },
    bVI: { bIII: 3, bVII: 2.5, i: 1, iv: 1 },
    bVII: { i: 3, bVI: 1.5, bIII: 1 },
  },
};
const CADENCE_NEWAGE: Cadences = {
  major: { mid: ['V', 'IV', 'iii', 'ii'], end: ['V', 'IV', 'ii', 'bVII'], start: ['I', 'vi', 'IV'] },
  minor: { mid: ['v', 'bVII', 'iv', 'bVI'], end: ['bVII', 'v', 'iv', 'bVI'], start: ['i', 'bVI', 'bIII', 'iv'] },
};
/** Clàssica: semicadència al 4 i, al 8, la dominant (o la cadència perfecta, que tanca el període). */
const CADENCE_CLASSIC: Cadences = {
  major: { mid: ['V', 'ii', 'IV'], end: ['V', 'I'], start: ['I', 'vi', 'IV'] },
  minor: { mid: ['V', 'iv', 'bVI'], end: ['V', 'i'], start: ['i', 'iv', 'bVI'] },
};
const CADENCE_MODERN: Cadences = {
  major: { mid: ['IV', 'V', 'vi', 'I', 'iii'], end: ['IV', 'V', 'vi', 'ii'], start: ['I', 'vi', 'IV'] },
  minor: { mid: ['bVII', 'bIII', 'bVI', 'iv', 'v'], end: ['bVII', 'bVI', 'iv', 'v', 'bIII'], start: ['i', 'bVI', 'iv'] },
};

const TABLES: Record<Harmonia, { degrees: Degrees; moves: Moves; cadence: Cadences; theme: Record<'major' | 'minor', string[]>; dominant: Record<'major' | 'minor', string> }> = {
  newage: { degrees: DEGREES_NEWAGE, moves: MOVES_NEWAGE, cadence: CADENCE_NEWAGE, theme: { major: ['I', 'bVII', 'IV', 'V'], minor: ['i', 'bVI', 'bVII', 'v'] }, dominant: { major: 'V', minor: 'v' } },
  epica: { degrees: DEGREES_EPIC, moves: MOVES_EPIC, cadence: CADENCE_NEWAGE, theme: { major: ['I', 'bVII', 'IV', 'V'], minor: ['i', 'bVI', 'bVII', 'v'] }, dominant: { major: 'V', minor: 'v' } },
  classica: { degrees: DEGREES_CLASSIC, moves: MOVES_CLASSIC, cadence: CADENCE_CLASSIC, theme: { major: ['I', 'vi', 'IV', 'V'], minor: ['i', 'bVI', 'iv', 'V'] }, dominant: { major: 'V', minor: 'V' } },
  moderna: { degrees: DEGREES_MODERN, moves: MOVES_MODERN, cadence: CADENCE_MODERN, theme: { major: ['I', 'vi', 'IV', 'V'], minor: ['i', 'bVI', 'bIII', 'bVII'] }, dominant: { major: 'V', minor: 'v' } },
};
const TONIC = { major: 'I', minor: 'i' } as const;

function quality(tones: readonly number[]): string {
  const names: Record<string, string> = {
    '0,4,7,11': 'maj7', '0,4,7,14': 'add9', '0,3,7,10': 'm7', '0,3,7,10,14': 'm9', '0,3,7,14': 'm(add9)', '0,5,7,14': 'sus4',
    '0,2,7,12': 'sus2', '0,4,7': '', '0,4,7,10': '7', '0,3,7': 'm', '0,5,7': 'sus4',
  };
  return names[tones.join(',')] ?? '';
}
const chordLabel = (chord: Chord) => `${noteName(chord.root, chord.key)}${chord.quality ? ' ' + chord.quality : ''}`;

function makeChord(key: Key, degree: string, r: () => number, harmonia: Harmonia, keep?: readonly number[] | null): Chord {
  const [offset, colors] = TABLES[harmonia].degrees[key.mode][degree];
  const tones = keep && colors.includes(keep as number[]) ? keep : pick(r, colors);
  return { degree, root: pc(key.tonic + offset), tones, quality: quality(tones), key: { ...key } };
}

/** Progressió de 8 compassos amb les cadències al seu lloc i que continuï des de l'acord anterior. */
export function progression(r: () => number, mode: 'major' | 'minor', from: string | null, harmonia: Harmonia, loop = 0): string[] {
  const { moves: table, cadence } = TABLES[harmonia];
  const moves = table[mode];
  const cad = cadence[mode];
  for (let attempt = 0; attempt < 400; attempt++) {
    const list: string[] = [];
    const starts = cad.start.filter((d) => !from || moves[from]?.[d]);
    let degree = from && starts.length ? weighted(r, Object.fromEntries(starts.map((d) => [d, moves[from][d]]))) : TONIC[mode];
    list.push(degree);
    const bucle = r() < loop;
    for (let bar = 1; bar < BARS; bar++) {
      if (bucle && bar >= 4) degree = list[bar - 4];
      else degree = weighted(r, moves[degree]);
      list.push(degree);
    }
    if (bucle && !moves[list[3]]?.[list[0]]) continue;
    if (!cad.mid.includes(list[3]) || !cad.end.includes(list[7])) continue;
    if (!bucle && list[4] !== list[0] && r() < 0.5) continue; // la segona frase sol tornar a començar com la primera
    if (new Set(list).size < 3) continue;
    return list;
  }
  if (harmonia === 'classica') return mode === 'major' ? ['I', 'IV', 'ii', 'V', 'I', 'vi', 'IV', 'V'] : ['i', 'iv', 'bVI', 'V', 'i', 'iv', 'bVI', 'V'];
  return mode === 'major' ? ['I', 'V', 'vi', 'IV', 'I', 'V', 'vi', 'IV'] : ['i', 'bVI', 'bIII', 'bVII', 'i', 'bVI', 'bIII', 'bVII'];
}

/** Varia una progressió coneguda (un o dos acords) sense trencar les cadències ni l'encadenament. */
function varyProgression(r: () => number, mode: 'major' | 'minor', list: string[], from: string | null, harmonia: Harmonia): string[] {
  const moves = TABLES[harmonia].moves[mode];
  const cad = TABLES[harmonia].cadence[mode];
  for (let attempt = 0; attempt < 60; attempt++) {
    const next = list.slice();
    const changes = 1 + (r() < 0.4 ? 1 : 0);
    for (let n = 0; n < changes; n++) {
      const bar = 1 + Math.floor(r() * (BARS - 1));
      next[bar] = weighted(r, moves[next[bar - 1]]);
    }
    const ok =
      next.every((d, i) => i === 0 || moves[next[i - 1]]?.[d]) &&
      cad.mid.includes(next[3]) &&
      cad.end.includes(next[7]) &&
      (!from || moves[from]?.[next[0]]);
    if (ok) return next;
  }
  return list;
}

/* ---------- Ritmes de la melodia ---------- */

type CellSet = Record<'flow' | 'calm' | 'half' | 'end', number[][]>;
/** Ritmes d'un compàs (en temps; negatiu = silenci). Cada estil té els seus. */
const CELLS: Record<Ritmes, Partial<Record<3 | 4, CellSet>>> = {
  newage: {
    4: {
      flow: [[2, 1, 1], [1, 1, 2], [1.5, 0.5, 2], [1, 0.5, 0.5, 2], [0.5, 0.5, 1, 2], [1, 1, 1, 1], [1.5, 0.5, 1, 1], [1, 2, 1], [2, 0.5, 0.5, 1], [0.5, 1, 0.5, 2]],
      calm: [[2, 2], [3, 1], [2, 1, 1], [1.5, 0.5, 2], [1, 3]],
      half: [[1, 1, 2], [2, 2], [1.5, 0.5, 2], [0.5, 0.5, 1, 2], [3, 1]],
      end: [[3, -1], [2, 1, -1], [2, -2], [1, 2, -1], [1.5, 0.5, -2]],
    },
    3: {
      flow: [[2, 1], [1, 1, 1], [1.5, 0.5, 1], [1, 2], [0.5, 0.5, 2], [1, 0.5, 0.5]],
      calm: [[2, 1], [3], [1, 2]],
      half: [[1, 2], [2, 1], [0.5, 0.5, 2], [3]],
      end: [[2, -1], [1, 1, -1], [3]],
    },
  },
  epic: {
    4: {
      flow: [[3, 1], [2, 1, 1], [1.5, 0.5, 2], [1, 1, 2], [2, 2], [0.5, 0.5, 1, 2], [1, 0.5, 0.5, 2], [2, 0.5, 0.5, 1]],
      calm: [[3, 1], [2, 2], [2, 1, 1], [1.5, 0.5, 2]],
      half: [[2, 2], [3, 1], [1, 1, 2], [1.5, 0.5, 2]],
      end: [[3, 1], [2, 1, 1], [2, 2], [3, -1]],
    },
  },
  sincopat: {
    4: {
      flow: [[1.5, 1.5, 1], [0.5, 1, 0.5, 2], [1, 0.5, 1, 1.5], [0.5, 0.5, 0.5, 0.5, 2], [1.5, 0.5, 1.5, 0.5], [2, 0.5, 1.5], [0.75, 0.75, 0.5, 2]],
      calm: [[1.5, 2.5], [3, 1], [1.5, 1.5, 1], [2.5, 1.5]],
      half: [[1.5, 2.5], [0.5, 1, 2.5], [1.5, 0.5, 2]],
      end: [[1.5, 2.5], [3, -1], [1.5, 1, -1.5]],
    },
    3: {
      flow: [[1.5, 1.5], [0.5, 1, 1.5], [1, 0.5, 1.5], [1.5, 0.5, 1]],
      calm: [[1.5, 1.5], [3], [2, 1]],
      half: [[1.5, 1.5], [1, 2]],
      end: [[2, -1], [1.5, -1.5], [3]],
    },
  },
  cantabile: {
    4: {
      flow: [[2, 1, 1], [1, 1, 2], [1.5, 0.5, 2], [1, 1, 1, 1], [3, 1], [2, 2], [1.5, 0.5, 1, 1]],
      calm: [[2, 2], [3, 1], [4]],
      half: [[2, 2], [3, 1], [1, 1, 2]],
      end: [[3, -1], [4], [2, 2]],
    },
    3: {
      flow: [[2, 1], [1, 1, 1], [1.5, 0.5, 1], [1, 2]],
      calm: [[2, 1], [3]],
      half: [[2, 1], [3]],
      end: [[3], [2, -1]],
    },
  },
  minimal: {
    4: {
      flow: [[2, 2], [3, 1], [1, 1, 2], [4], [1.5, 0.5, 2]],
      calm: [[4], [3, 1], [2, 2]],
      half: [[4], [2, 2]],
      end: [[4], [3, -1], [2, -2]],
    },
    3: {
      flow: [[3], [2, 1], [1, 2]],
      calm: [[3], [2, 1]],
      half: [[3]],
      end: [[3], [2, -1]],
    },
  },
  arcade: {
    4: {
      flow: [[0.5, 0.5, 1, 0.5, 0.5, 1], [1, 0.5, 0.5, 1, 1], [0.5, 0.5, 0.5, 0.5, 1, 1], [1, 1, 0.5, 0.5, 1], [0.5, 1, 0.5, 1, 1]],
      calm: [[1, 1, 2], [1, 1, 1, 1], [2, 1, 1]],
      half: [[1, 1, 2], [0.5, 0.5, 1, 2]],
      end: [[1, 1, 2], [2, 1, -1], [1, 1, 1, -1]],
    },
  },
};
const cellsFor = (ritmes: Ritmes, meter: 3 | 4): CellSet => CELLS[ritmes][meter] ?? CELLS.newage[meter]!;
const noteCount = (cell: readonly number[]) => cell.filter((d) => d > 0).length;

function randomSteps(r: () => number, count: number, leap: number): number[] {
  const steps = [0];
  const shape = r();
  for (let i = 1; i < count; i++) {
    // Amb salts: comença sovint amb una quinta amunt (com l'Èpic).
    if (leap > 0.5 && i === 1 && r() < leap - 0.2) {
      steps.push(pick(r, [4, 4, 3, 7]));
      continue;
    }
    const size =
      r() < leap * 0.6
        ? r() < 0.45 ? 2 : r() < 0.8 ? 3 + Math.floor(r() * 2) : 0
        : r() < 0.58 ? 1 : r() < 0.7 ? 2 : r() < 0.5 ? 0 : 3 + Math.floor(r() * 2);
    // Forma: arc (puja i baixa), descendent o ona.
    const up = shape < 0.45 ? i < count * 0.55 : shape < 0.75 ? r() < 0.3 : i % 3 !== 0;
    steps.push(up ? size : -size);
  }
  return steps;
}

function newMotif(r: () => number, meter: 3 | 4, calm: boolean, estil: Estil): Motif {
  const pool = cellsFor(estil.ritmes, meter)[calm ? 'calm' : 'flow'];
  const cells = [pick(r, pool).slice(), pick(r, pool).slice()];
  return { meter, cells, steps: randomSteps(r, noteCount(cells[0]) + noteCount(cells[1]), estil.salts) };
}

/** Cada fragment, una melodia nova: el motiu de l'anterior amb una o dues transformacions. */
function mutateMotif(r: () => number, motif: Motif, calm: boolean, estil: Estil): Motif {
  const m: Motif = { meter: motif.meter, cells: motif.cells.map((c) => c.slice()), steps: motif.steps.slice() };
  const cells = cellsFor(estil.ritmes, m.meter);
  const count = 1 + (r() < 0.45 ? 1 : 0);
  for (let n = 0; n < count; n++) {
    const op = weighted(r, { interval: 4, rhythm: 3, invert: 1.2, answer: 1.5 });
    if (op === 'interval') {
      for (let k = 0; k < 1 + Math.floor(r() * 2); k++) {
        const i = 1 + Math.floor(r() * Math.max(1, m.steps.length - 1));
        if (i < m.steps.length) m.steps[i] = clamp(m.steps[i] + (r() < 0.5 ? -1 : 1), -4, 4);
      }
    } else if (op === 'rhythm') {
      const bar = r() < 0.5 ? 0 : 1;
      const pool = cells[calm ? 'calm' : 'flow'];
      let cell = pick(r, pool);
      for (let k = 0; k < 6 && cell.join() === m.cells[bar].join(); k++) cell = pick(r, pool);
      const before = noteCount(m.cells[0]);
      const old = bar === 0 ? m.steps.slice(0, before) : m.steps.slice(before);
      const fresh = randomSteps(r, noteCount(cell), estil.salts);
      const merged = fresh.map((s, i) => (i < old.length && r() < 0.7 ? old[i] : s));
      m.cells[bar] = cell.slice();
      m.steps = bar === 0 ? [...merged, ...m.steps.slice(before)] : [...m.steps.slice(0, before), ...merged];
      m.steps[0] = 0;
    } else if (op === 'invert') {
      m.steps = m.steps.map((s, i) => (i ? -s : 0));
    } else {
      // Resposta: el segon compàs del motiu passa a ser el primer, i se'n fa un de nou.
      const pool = cells[calm ? 'calm' : 'flow'];
      const before = noteCount(m.cells[0]);
      const tail = m.steps.slice(before);
      m.cells = [m.cells[1], pick(r, pool).slice()];
      const total = noteCount(m.cells[0]) + noteCount(m.cells[1]);
      m.steps = [0, ...tail.slice(1), ...randomSteps(r, noteCount(m.cells[1]), estil.salts)].slice(0, total);
      while (m.steps.length < total) m.steps.push(r() < 0.5 ? 1 : -1);
    }
  }
  if (m.steps.join() === motif.steps.join() && m.cells.map((c) => c.join()).join('|') === motif.cells.map((c) => c.join()).join('|')) {
    const i = Math.max(1, m.steps.length - 1);
    m.steps[i] = clamp(m.steps[i] + (m.steps[i] > 0 ? -1 : 1), -4, 4);
  }
  return m;
}

/** Graus de l'escala ↔ notes MIDI (grau 0 = la tònica al voltant del Do central). */
function scaleMap(key: Key) {
  const scale = SCALES[key.mode];
  const base = 60 + (key.tonic > 6 ? key.tonic - 12 : key.tonic);
  const toMidi = (deg: number) => base + 12 * Math.floor(deg / 7) + scale[((deg % 7) + 7) % 7];
  const toDeg = (midi: number) => {
    let best = 0;
    let gap = Infinity;
    const guess = Math.round(((midi - base) * 7) / 12);
    for (let d = guess - 3; d <= guess + 3; d++) {
      const g = Math.abs(toMidi(d) - midi);
      if (g < gap) {
        gap = g;
        best = d;
      }
    }
    return best;
  };
  return { toMidi, toDeg };
}
const chordPcs = (chord: Pick<Chord, 'root' | 'tones'>) => chord.tones.map((t) => pc(chord.root + t));

/** Nota de l'acord més propera (preferint la direcció del moviment). */
function snapToChord(midi: number, chord: Pick<Chord, 'root' | 'tones'>, direction: number): number {
  const pcs = chordPcs(chord);
  let best = midi;
  let gap = Infinity;
  for (let m = midi - 4; m <= midi + 4; m++) {
    if (!pcs.includes(pc(m))) continue;
    const g = Math.abs(m - midi) + (direction && Math.sign(m - midi) === -Math.sign(direction) ? 0.4 : 0);
    if (g < gap) {
      gap = g;
      best = m;
    }
  }
  return best;
}
/** Dissonància dura: mig to per sobre d'una nota de l'acord (p. ex. Fa damunt de Mi). */
const harsh = (midi: number, chord: Pick<Chord, 'root' | 'tones'>) => chordPcs(chord).some((p) => pc(midi - p) === 1);

/* ---------- El tema principal ---------- */

const HOOK_CELLS = [[1.5, 0.5, 2], [1, 0.5, 0.5, 2], [0.5, 0.5, 1, 2], [1.5, 0.5, 1, 1], [2, 1, 1], [1, 1, 2], [0.75, 0.25, 1, 2]];
const RESPONSE_CELLS = [[1, 0.5, 0.5, 1, 1], [0.5, 0.5, 1, 0.5, 0.5, 1], [1, 1, 1, 1], [0.5, 0.5, 1, 1, 1], [1.5, 0.5, 1, 1], [1, 0.5, 0.5, 0.5, 0.5, 1]];
const CADENCE_CELLS = [[2, 2], [3, 1], [1, 1, 2], [1.5, 0.5, 2]];

/** L'harmonia del tema en Do major (arrel i tríada de cada compàs). */
function themeHarmony(harmonia: Harmonia) {
  const table = TABLES[harmonia];
  return table.theme.major.map((d) => {
    const [root, colors] = table.degrees.major[d];
    return { root, tones: colors[0].slice(0, 3) };
  });
}

/**
 * Forma del tema: motiu (ritme reconeixible, salt amunt i baixada per graus),
 * el motiu repetit un grau més avall, una resposta que puja fins a la nota més
 * alta (un sol cop, cap als dos terços) i una cadència a la dominant.
 */
function themeCandidate(r: () => number, harmonia: Harmonia) {
  const { toMidi, toDeg } = scaleMap({ tonic: 0, mode: 'major' });
  const harmony = themeHarmony(harmonia);
  const cellA = pick(r, HOOK_CELLS);
  const cellC = pick(r, RESPONSE_CELLS);
  const cellD = pick(r, CADENCE_CELLS);
  const degs: number[] = [];
  let d = toDeg(pick(r, [64, 67, 67, 72]));
  cellA.forEach((_, i) => {
    if (i === 1) d += pick(r, [4, 4, 5, 3, 7]);
    else if (i > 1) d -= pick(r, [1, 1, 1, 2]);
    degs.push(d);
  });
  const shift = pick(r, [-1, -1, 0, -2, 1]);
  degs.push(...degs.slice(0, cellA.length).map((x) => x + shift));
  const top = Math.max(...degs) + pick(r, [1, 1, 2, 3]);
  d = degs[degs.length - 1];
  const climb = cellC.length;
  const peakAt = Math.min(climb - 1, Math.max(1, Math.round(climb * pick(r, [0.6, 0.7, 0.8]))));
  for (let i = 0; i < climb; i++) {
    d = i === peakAt ? top : i < peakAt ? d + Math.max(1, Math.round((top - d) / (peakAt - i + 1))) : d - pick(r, [1, 2]);
    if (i < peakAt && d >= top) d = top - 1;
    degs.push(d);
  }
  const goal = pick(r, [4, 4, 1, 6, 8]);
  for (let i = 0; i < cellD.length; i++) {
    const left = cellD.length - i;
    d = i === cellD.length - 1 ? goal : d + Math.round((goal - d) / left) || -1;
    degs.push(d);
  }
  const rhythm = [...cellA, ...cellA, ...cellC, ...cellD];
  const notes: { beat: number; dur: number; midi: number }[] = [];
  let beat = 0;
  rhythm.forEach((dur, i) => {
    const chord = harmony[Math.floor(beat / 4)];
    let midi = toMidi(degs[i]);
    const strong = Math.abs(beat - Math.round(beat)) < 1e-6 && Math.round(beat) % 2 === 0;
    const clash = chordPcs(chord).some((p) => pc(midi - p) === 1 || (pc(p - midi) === 1 && !(SCALES.major as readonly number[]).includes(pc(midi))));
    if (strong || dur >= 1.5 || harsh(midi, chord) || clash) midi = snapToChord(midi, chord, notes.length ? midi - notes[notes.length - 1].midi : 0);
    notes.push({ beat, dur, midi });
    beat += dur;
  });
  return { notes, cells: [cellA, cellA], hook: cellA.length };
}

/** Memorabilitat: extensió cantable, salt inicial, pic únic als dos terços, salts compensats, pocs girs. */
function themeScore(theme: ReturnType<typeof themeCandidate>): number {
  const p = theme.notes.map((n) => n.midi);
  const iv = p.slice(1).map((x, i) => x - p[i]);
  const range = Math.max(...p) - Math.min(...p);
  let score = -Math.max(0, range - 14) * 0.6 - Math.max(0, 7 - range) * 0.6;
  const steps = iv.filter((x) => Math.abs(x) <= 2).length / iv.length;
  score += steps >= 0.5 ? 1 : -(0.5 - steps) * 8;
  if (iv[0] >= 5 && iv[0] <= 9) score += 2;
  const peak = Math.max(...p);
  const at = p.indexOf(peak);
  const pos = theme.notes[at].beat / 16;
  if (p.filter((x) => x === peak).length === 1) score += 1.5;
  if (pos >= 0.5 && pos <= 0.8) score += 1.5;
  let turns = 0;
  let last = 0;
  iv.forEach((x, i) => {
    if (Math.abs(x) >= 5 && i + 1 < iv.length && Math.sign(iv[i + 1]) === -Math.sign(x) && Math.abs(iv[i + 1]) <= 2) score += 0.6;
    if (Math.abs(x) === 6) score -= 1.5;
    if (Math.abs(x) > 9) score -= 1;
    if (x && last && Math.sign(x) !== Math.sign(last)) turns++;
    if (x) last = x;
  });
  score -= Math.max(0, turns - 5) * 0.5;
  for (let i = 2; i < p.length; i++) if (p[i] === p[i - 1] && p[i] === p[i - 2]) score -= 1;
  if (pc(p[p.length - 1]) === 7) score += 1;
  if (theme.cells[0].some((d) => d === 1.5 || d === 0.75)) score += 0.5;
  score += Math.min(1, new Set(iv.map(Math.abs)).size / 6);
  return score;
}

export function createTheme(seed: number, harmonia: Harmonia, excluded: readonly string[] = []): Theme {
  const r = rng((seed ^ 0x7e3a11) >>> 0);
  let best: ReturnType<typeof themeCandidate> | null = null;
  let bestScore = -Infinity;
  for (let i = 0; i < 400; i++) {
    const c = themeCandidate(r, harmonia);
    const score = themeScore(c) + r() * 1.2;
    if (excluded.includes(c.cells[0].join()) || c.notes[1].midi <= c.notes[0].midi) continue;
    if (score > bestScore) {
      best = c;
      bestScore = score;
    }
  }
  const chosen = best ?? themeCandidate(r, harmonia);
  const { toDeg } = scaleMap({ tonic: 0, mode: 'major' });
  const head = chosen.notes.slice(0, chosen.hook * 2).map((n) => toDeg(n.midi));
  return {
    score: Math.round(bestScore * 10) / 10,
    notes: chosen.notes.map((n) => ({ beat: n.beat, dur: n.dur, offset: n.midi - 60 })),
    motif: { meter: 4, cells: chosen.cells.map((c) => c.slice()), steps: head.map((x, i) => (i ? x - head[i - 1] : 0)) },
  };
}

/** El tema a la tonalitat del moment, a l'octava del registre i a prop de l'última nota. */
function themeNotes(theme: Theme, key: Key, lastNote: number | null, harmonia: Harmonia, low: number, high: number) {
  const base = 60 + (key.tonic > 6 ? key.tonic - 12 : key.tonic);
  const minor: Record<number, number> = { 4: 3, 9: 8, 11: 10 };
  const table = TABLES[harmonia];
  const raw = theme.notes.map((n) => {
    let off = n.offset;
    if (key.mode === 'minor') {
      const o = Math.floor(off / 12);
      const p = pc(off);
      off = o * 12 + (minor[p] ?? p);
    }
    let midi = base + off;
    if (key.mode === 'minor' && (n.beat % 2 === 0 || n.dur >= 1.5)) {
      const degree = table.theme.minor[Math.floor(n.beat / 4)];
      const [distance, colors] = table.degrees.minor[degree];
      midi = snapToChord(midi, { root: key.tonic + distance, tones: colors[0] }, 0);
    }
    return { ...n, midi };
  });
  const mean = raw.reduce((s, n) => s + n.midi, 0) / raw.length;
  const options = [-12, 0, 12, 24].filter((k) => raw.every((n) => n.midi + k >= low && n.midi + k <= high));
  const list = options.length ? options : [0];
  const centre = (low + high) / 2;
  const shift = list.reduce((a, k) => {
    const cost = (x: number) => (lastNote != null ? Math.abs(raw[0].midi + x - lastNote) : Math.abs(mean + x - centre));
    return cost(k) < cost(a) ? k : a;
  }, list[0]);
  return raw.map((n) => ({ beat: n.beat, dur: n.dur, midi: n.midi + shift }));
}

/* ---------- Estat de la peça ---------- */

export function createState(estil: Estil, seed: number = Math.floor(Math.random() * 2 ** 31), inici: Inici = {}): Estat {
  const r = rng(seed);
  const mode: Key['mode'] = r() < estil.major ? 'major' : 'minor';
  const key: Key = inici.key ?? { tonic: pick(r, estil.tonics[mode]), mode };
  const meter: 3 | 4 = inici.meter ?? (r() < estil.metre3 ? 3 : 4);
  const [lo, hi] = estil.bpm;
  const bpm = Math.round(clamp(inici.bpm ?? lo + r() * (hi - lo) * 0.6, lo, hi));
  const theme = estil.tema && meter === 4 ? createTheme(seed >>> 0, estil.harmonia) : null;
  let motif: Motif | null = theme ? theme.motif : null;
  if (inici.motif && inici.motif.cells.length >= 2) {
    const d = inici.motif.degrees;
    motif = {
      meter,
      cells: inici.motif.cells.slice(0, 2).map((c) => c.slice()),
      steps: d.map((x, i) => (i ? clamp(x - d[i - 1], -5, 5) : 0)),
    };
    const total = noteCount(motif.cells[0]) + noteCount(motif.cells[1]);
    motif.steps = motif.steps.slice(0, total);
    while (motif.steps.length < total) motif.steps.push(r() < 0.5 ? 1 : -1);
  }
  const [p0, p1] = estil.energia.periode;
  return {
    estil,
    seed: seed >>> 0,
    index: 0,
    key,
    meter,
    bpm,
    tempo: null,
    pulse: pick(r, estil.pols),
    chapter: 1,
    chapterLeft: estil.capitol[0] + Math.floor(r() * (estil.capitol[1] - estil.capitol[0] + 1)),
    progression: null,
    lastChord: null,
    motif,
    freshMotif: false,
    lastNote: null,
    register: estil.registre,
    phase: -Math.PI / 2 + r() * 0.7,
    wave: p0 + r() * (p1 - p0),
    bass: null,
    theme,
    currentTheme: null,
    themeIn: 2,
    themeCount: 0,
    hooks: null,
    afterTheme: false,
    link: null,
    pendingKey: null,
  };
}

export const keyName = (key: Key) => `${noteName(key.tonic, key)} ${key.mode === 'major' ? 'major' : 'menor'}`;

function nextKey(r: () => number, key: Key, estil: Estil): Key {
  const lift = estil.modulacio === 'puja';
  const options: [number, Key['mode'], number][] =
    estil.harmonia === 'classica'
      ? key.mode === 'major'
        ? [[7, 'major', 3], [5, 'major', 2.5], [9, 'minor', 2], [2, 'minor', 1]]
        : [[3, 'major', 3], [5, 'minor', 2], [7, 'minor', 1.5], [0, 'major', 1]]
      : lift
        ? key.mode === 'major'
          ? [[2, 'major', 3], [5, 'major', 2], [7, 'major', 2], [9, 'minor', 1], [10, 'major', 1], [3, 'major', 1]]
          : [[3, 'major', 3], [2, 'minor', 1.5], [8, 'major', 1.5], [5, 'minor', 1]]
        : key.mode === 'major'
          ? [[5, 'major', 3], [7, 'major', 2.5], [9, 'minor', 2.5], [2, 'major', 1.5], [8, 'major', 1], [10, 'major', 1]]
          : [[3, 'major', 3], [5, 'minor', 2], [7, 'minor', 1.5], [0, 'major', 1.2], [2, 'minor', 1]];
  const choice = options[Number(weighted(r, Object.fromEntries(options.map((o, i) => [i, o[2]]))))];
  return { tonic: pc(key.tonic + choice[0]), mode: choice[1] };
}

const TEXTURE_NAMES: Record<Textura, string> = {
  open: 'Acords oberts',
  roll: 'Acords arpegiats',
  arp: 'Arpegis',
  arpHarmony: 'Arpegis i melodia harmonitzada',
  wide: 'Arpegis amplis i melodia en octaves',
  pulse: 'Pols de piano',
  pulseChords: 'Pols i acords',
  full: 'Tota la força: pols, acords i melodia en octaves',
  waltz: 'Vals',
  alberti: 'Baix d’Alberti',
  ostinato: 'Ostinato',
  block: 'Acords plens',
};

/* ---------- Un fragment ---------- */

interface MelodyNote {
  beat: number;
  dur: number;
  note: number;
  bar: number;
  strong: boolean;
}

/**
 * Tria un camí per la frase sencera. Conserva el dibuix del motiu, però
 * anticipa la cadència i evita quedar atrapat en una mateixa nota o saltar de
 * registre.
 */
function shapePhrase(
  melody: MelodyNote[],
  chordAt: (beat: number) => Chord,
  key: Key,
  low: number,
  high: number,
  lastNote: number | null,
  leapy: boolean,
) {
  interface Path {
    pitch: number | null;
    cost: number;
    step: number;
    prev: Path | null;
  }
  let paths: Path[] = [{ pitch: lastNote, cost: 0, step: 0, prev: null }];
  for (const [i, n] of melody.entries()) {
    const chord = chordAt(n.beat);
    const tones = chordPcs(chord);
    const end = !melody[i + 1] || (n.bar < 4 && melody[i + 1].bar >= 4);
    const held = chordAt(n.beat + n.dur - 0.001);
    const contour = i ? Math.sign(n.note - melody[i - 1].note) : 0;
    const next: Path[] = [];
    for (let pitch = low - 2; pitch <= high + 2; pitch++) {
      const member = tones.includes(pc(pitch));
      if (!member && (end || n.strong || n.dur >= 1 || harsh(pitch, chord) || !(SCALES[key.mode] as readonly number[]).includes(pc(pitch - key.tonic)))) continue;
      let cost = Math.abs(pitch - n.note);
      if (held !== chord && !chordPcs(held).includes(pc(pitch))) cost += 9;
      if (end && !chord.tones.slice(0, 3).includes(pc(pitch - chord.root))) cost += 4;
      let best: Path | null = null;
      for (const prev of paths) {
        const step = pitch - (prev.pitch ?? pitch);
        const span = Math.abs(step);
        const allowLeap = leapy || (n.strong && n.bar % 2 === 0 && n.dur >= 1);
        let score = prev.cost + cost + Math.max(0, span - (allowLeap ? 5 : 3)) ** 2 * 0.7;
        if (leapy && i === 0 && span > 7) score += 12;
        if (span === 7 && allowLeap && i > 0) score -= 2;
        if (span === 6) score += 5;
        if (prev.pitch != null && !step) score += prev.prev && !prev.step ? 12 : 1.8;
        if (contour && Math.sign(step) !== contour) score += 1.3;
        if (Math.abs(prev.step) >= 5 && (step * prev.step >= 0 || span > 3)) score += 3;
        if (!best || score < best.cost) best = { pitch, cost: score, step, prev };
      }
      if (best) next.push(best);
    }
    if (!next.length) return;
    paths = next;
  }
  let path: Path | null = paths.reduce((a, b) => (a.cost <= b.cost ? a : b));
  for (let i = melody.length - 1; i >= 0 && path; i--, path = path.prev) melody[i].note = path.pitch ?? melody[i].note;
}

/** Compon el fragment següent i avança l'estat. */
export function composeFragment(state: Estat): Fragment {
  const estil = state.estil;
  const r = rng((state.seed ^ Math.imul(state.index + 1, 0x9e3779b1)) >>> 0);
  const index = state.index;
  const key = { ...state.key };
  const meter = state.meter;
  const bpm = state.tempo ?? state.bpm;
  const harmonia = estil.harmonia;
  const table = TABLES[harmonia];
  const cells = cellsFor(estil.ritmes, meter);
  const leapy = estil.salts > 0.5;
  const spb = 60 / bpm;
  const barBeats = meter;
  const total = BARS * barBeats;
  const withTheme = !!state.theme && meter === 4;
  const themeNow = withTheme && state.themeIn <= 0;
  const buildUp = withTheme && state.themeIn === 1;
  const { centre, amplitud } = estil.energia;
  const wave = clamp(centre + amplitud * Math.sin(state.phase + (index * 2 * Math.PI) / state.wave) + (r() - 0.5) * 0.14, 0.05, 0.98);
  const echo = withTheme && state.afterTheme;
  const call = state.currentTheme ?? state.theme;
  const turn = state.themeCount;
  const hooks = state.hooks ?? (call ? [call.motif.cells[0].join()] : []);
  const answerTheme = themeNow && call ? (turn % 4 === 3 && state.theme ? state.theme : createTheme(state.seed ^ Math.imul(turn + 1, 0x85ebca6b), harmonia, hooks)) : null;
  const energy = themeNow ? Math.max(0.92, wave) : buildUp ? 0.58 + 0.14 * wave : echo ? 0.53 + 0.13 * wave : withTheme ? Math.min(0.78, wave) : wave;
  const calm = energy < 0.34;
  const interlude = index > 2 && calm && r() < estil.interludi && !buildUp;
  const textures = estil.textures;
  const texture: Textura = textures[clamp(Math.floor(energy * textures.length), 0, textures.length - 1)];

  // Harmonia: la de l'últim capítol (variada) o una de nova, sempre continuant des de l'acord anterior.
  const from = state.lastChord && state.lastChord.key.tonic === key.tonic && state.lastChord.key.mode === key.mode && table.moves[key.mode][state.lastChord.degree] ? state.lastChord.degree : null;
  let degrees: string[];
  if (themeNow) degrees = [...table.theme[key.mode], ...table.theme[key.mode]];
  else if (withTheme && (echo || state.pendingKey)) degrees = progression(r, key.mode, null, harmonia, estil.bucle);
  else if (state.progression && from && r() < 0.7) degrees = varyProgression(r, key.mode, state.progression, from, harmonia);
  else degrees = progression(r, key.mode, from, harmonia, estil.bucle);
  const chords = degrees.map((d) => makeChord(key, d, r, harmonia, themeNow ? table.degrees[key.mode][d][1][0] : null));

  // L'últim fragment del capítol acaba a la dominant de la tonalitat nova (primer suspesa i després resolta).
  const lift = buildUp && state.chapterLeft > 1 && key.mode === 'major' && estil.modulacio === 'puja' && r() < 0.45;
  const modulating = (state.chapterLeft <= 1 && estil.modulacio !== 'cap') || lift;
  const upcoming: Key | null = lift ? { tonic: pc(key.tonic + 2), mode: 'major' } : modulating ? nextKey(r, key, estil) : null;
  const halves: Chord[][] = chords.map((c) => [c]);
  const plain = harmonia === 'epica' || harmonia === 'classica';
  if (upcoming || buildUp) {
    const destination = upcoming ?? key;
    const dom = pc(destination.tonic + 7);
    const resolved = harmonia === 'classica' ? DOM7 : plain ? TRIAD : destination.mode === 'major' ? ADD9 : DOM7;
    halves[BARS - 1] = [
      { degree: 'V', root: dom, tones: plain ? SUS4T : SUS4, quality: 'sus4', key: destination },
      { degree: 'V', root: dom, tones: resolved, quality: quality(resolved), key: destination },
    ];
  } else if (!themeNow && r() < 0.35) {
    // De tant en tant, el darrer compàs es parteix en dos acords (p. ex. ii–V).
    const last = chords[BARS - 1];
    const moves = table.moves[key.mode];
    const before = Object.keys(moves).filter((d) => moves[d][last.degree] && d !== last.degree);
    if (before.length) halves[BARS - 1] = [makeChord(key, pick(r, before), r, harmonia), last];
  }
  // La semicadència sovint fa la quarta suspesa que es resol (sus4 → acord).
  if (plain && !themeNow && chords[3].tones.length === 3 && chords[3].tones[1] === 4 && ['V', 'IV', 'bVII'].includes(chords[3].degree) && r() < 0.45)
    halves[3] = [{ ...chords[3], tones: SUS4T, quality: 'sus4' }, chords[3]];
  const bars = halves.map((list, bar) => list.map((chord, i) => ({ chord, start: bar * barBeats + (i * barBeats) / list.length, beats: barBeats / list.length })));
  const chordAt = (beat: number) => {
    const bar = bars[Math.min(BARS - 1, Math.max(0, Math.floor(beat / barBeats)))];
    return (bar.find((h) => beat >= h.start - 1e-6 && beat < h.start + h.beats - 1e-6) ?? bar[bar.length - 1]).chord;
  };

  // Motiu: el de l'anterior transformat (o un de nou en començar un capítol nou o canviar de compàs).
  let motif: Motif;
  if (!state.motif || state.motif.meter !== meter) motif = newMotif(r, meter, calm, estil);
  else if (index === 0) motif = { ...state.motif, cells: state.motif.cells.map((c) => c.slice()), steps: state.motif.steps.slice() };
  else if (state.freshMotif && r() < 0.55) motif = newMotif(r, meter, calm, estil);
  else motif = mutateMotif(r, state.motif, calm, estil);

  const { toMidi, toDeg } = scaleMap(key);
  const register = clamp(Math.round(state.register + (energy - 0.5) * 6 + (r() - 0.5) * 3), estil.registre - 4, estil.registre + 6);
  const high = Math.min(estil.sostre, register + (leapy ? 10 : 11));
  const low = Math.max(57, register - 8);
  const melody: MelodyNote[] = [];
  let deg = toDeg(state.lastNote != null ? clamp(state.lastNote, low + 2, high - 2) : register);
  if (state.lastNote != null) {
    const gap = toDeg(register) - deg;
    if (Math.abs(gap) > 2) deg += Math.sign(gap);
  }
  const startDeg = deg;
  interface Segment {
    bars: [number, number];
    cells: number[][];
    steps: number[] | null;
    anchor: number | null;
    target?: 'mid' | 'end';
    rest?: boolean;
  }
  const repeatFirst = r() < estil.repeticio;
  const segments: Segment[] = [
    { bars: [0, 1], cells: motif.cells, steps: motif.steps, anchor: startDeg },
    { bars: [2, 3], cells: [motif.cells[0], pick(r, cells.half)], steps: motif.steps, anchor: startDeg + pick(r, [0, 0, 1, -1]), target: 'mid' },
    repeatFirst
      ? { bars: [4, 5], cells: motif.cells, steps: motif.steps, anchor: startDeg }
      : {
          bars: [4, 5],
          cells: r() < 0.7 ? motif.cells : [motif.cells[1], motif.cells[0]],
          steps: r() < 0.3 ? motif.steps.map((s, i) => (i ? -s : 0)) : motif.steps,
          anchor: startDeg + pick(r, [2, 1, 3, -1, 2]),
        },
    { bars: [6, 7], cells: [pick(r, cells[calm ? 'calm' : 'flow']), pick(r, cells.end)], steps: null, anchor: null, target: 'end' },
  ];
  if (withTheme && !themeNow) {
    // El setè compàs deixa el ritme que recollirà el fragment següent.
    if (state.link && !echo && state.link.cell.reduce((s, d) => s + Math.abs(d), 0) === barBeats) {
      const entry = segments[interlude ? 2 : 0];
      entry.cells = [state.link.cell, motif.cells[1]];
      entry.steps = [...state.link.steps, ...motif.steps.slice(noteCount(motif.cells[0]))];
    }
    if (buildUp && call) {
      segments[2].cells = call.motif.cells;
      segments[2].steps = call.motif.steps;
    }
  }
  if (interlude) segments[0].rest = segments[1].rest = true;
  let prev = toMidi(startDeg);
  let lastDir = 0;
  for (const seg of segments) {
    let beat = seg.bars[0] * barBeats;
    let noteIndex = 0;
    const flat = seg.cells.flatMap((cell, ci) => cell.map((d) => ({ d, bar: seg.bars[ci] })));
    let d = seg.anchor != null ? seg.anchor : toDeg(prev);
    for (let k = 0; k < flat.length; k++) {
      const dur = flat[k].d;
      if (dur < 0 || seg.rest) {
        beat += Math.abs(dur);
        continue;
      }
      const chord = chordAt(beat);
      const finalBar = !!seg.target && flat[k].bar === seg.bars[1];
      if (seg.steps && !finalBar) d += noteIndex === 0 && seg.anchor != null ? 0 : seg.steps[noteIndex] ?? (r() < 0.5 ? 1 : -1);
      else if (!seg.steps && !finalBar) d += pick(r, [1, -1, -1, 2, -2, 0]);
      else {
        // Aproximació a la nota de repòs: per graus conjunts cap a una nota de l'acord del compàs.
        const goal = seg.target === 'end' ? toDeg(register) + pick(r, [0, -1, 1, -2]) : toDeg(register) + pick(r, [1, 2, 0, 3]);
        const remaining = flat.slice(k).filter((x) => x.d > 0).length;
        d += clamp(Math.round((goal - d) / Math.max(1, remaining)), -2, 2) || (remaining > 1 ? pick(r, [1, -1]) : 0);
      }
      let midi = toMidi(d);
      if (midi > high) {
        d -= 7;
        midi = toMidi(d);
      }
      if (midi < low) {
        d += 7;
        midi = toMidi(d);
      }
      const onBeat = Math.abs(beat - Math.round(beat)) < 1e-6 && (Math.round(beat) % barBeats === 0 || (barBeats === 4 && Math.round(beat) % barBeats === 2));
      const isLast = finalBar && flat.slice(k + 1).every((x) => x.d < 0);
      if (onBeat || dur >= 1.5 || isLast || (harsh(midi, chord) && dur >= 0.75)) midi = snapToChord(midi, chord, midi - prev);
      if (Math.abs(midi - prev) > (leapy ? 12 : 9)) midi = snapToChord(midi + (midi > prev ? -12 : 12), chord, 0);
      const repeated = melody.length >= 2 && melody[melody.length - 1].note === prev && melody[melody.length - 2].note === prev;
      if (midi === prev && repeated) {
        const dir = lastDir || (r() < 0.5 ? 1 : -1);
        const pcs = chordPcs(chord);
        for (let m = prev + dir; Math.abs(m - prev) <= 5; m += dir)
          if (pcs.includes(pc(m))) {
            midi = m;
            break;
          }
      }
      midi = clamp(midi, low - 2, high);
      if (!melody.length && state.lastNote != null && Math.abs(midi - state.lastNote) > 7) {
        const alt = midi + (midi > state.lastNote ? -12 : 12);
        if (alt >= low - 3 && alt <= high) midi = alt;
      }
      d = toDeg(midi);
      lastDir = Math.sign(midi - prev) || lastDir;
      melody.push({ beat, dur, note: midi, bar: Math.floor(beat / barBeats), strong: onBeat });
      prev = midi;
      beat += dur;
      noteIndex++;
    }
  }

  if (themeNow && call && answerTheme) {
    melody.length = 0;
    const first = themeNotes(call, key, state.lastNote, harmonia, 58, estil.sostre);
    const second = themeNotes(answerTheme, key, first[first.length - 1].midi, harmonia, 58, estil.sostre);
    for (const [half, notes] of [first, second].entries()) {
      const phrase = notes.map((n) => {
        const beat = n.beat + half * 16;
        return { beat, dur: n.dur, note: n.midi, bar: Math.floor(beat / 4), strong: beat % 2 === 0 };
      });
      if (half) shapePhrase(phrase, chordAt, key, 60, estil.sostre, melody[melody.length - 1].note, true);
      melody.push(...phrase);
    }
  }
  // Abans del tema, l'últim compàs es queda sense melodia.
  if (buildUp) for (let i = melody.length - 1; i >= 0; i--) if (melody[i].beat >= total - barBeats) melody.splice(i, 1);
  if (echo && call) {
    // Augmentació del primer compàs del tema: el piano el canta al doble de durada.
    const opening = themeNotes(call, key, state.lastNote, harmonia, 58, estil.sostre).filter((n) => n.beat < 4);
    const answer = opening.map((n) => ({ beat: n.beat * 2, dur: n.dur * 2, note: n.midi, bar: Math.floor(n.beat / 2), strong: Number.isInteger(n.beat) }));
    const cut = melody.findIndex((n) => n.beat >= 8);
    melody.splice(0, cut < 0 ? melody.length : cut, ...answer);
  }
  if (!themeNow) shapePhrase(melody, chordAt, key, low, high, state.lastNote, leapy);

  /* ── Mà esquerra ── */
  interface Hit {
    beat: number;
    dur: number;
    note: number;
    velocity: number;
  }
  const left: Hit[] = [];
  const pedalChanges: number[] = [];
  let bass = state.bass ?? Math.max(estil.terra, 43);
  const vel = (base: number, accent = 0) => clamp(Math.round(base + energy * 16 + accent + (r() - 0.5) * 8), 18, 100);
  for (const bar of bars)
    for (const half of bar) {
      const c = half.chord;
      let root = 36 + pc(c.root - 36);
      if (root < 38) root += 12;
      const options = [root - 12, root, root + 12].filter((n) => n >= estil.terra && n <= 52);
      bass = (options.length ? options : [root]).reduce((b, n) => (Math.abs(n - bass) < Math.abs(b - bass) ? n : b), options[0] ?? root);
      const third = c.tones.includes(4) ? 4 : c.tones.includes(3) ? 3 : c.tones.includes(5) ? 5 : 2;
      const color = c.tones.includes(14) ? 14 : c.tones.includes(11) ? 11 : c.tones.includes(10) ? 10 : 12;
      const tones = [bass, bass + 7, bass + color, bass + 12 + third, bass + 19, bass + 24].filter((n) => n <= 67);
      const start = half.start;
      const beats = half.beats;
      pedalChanges.push(start);
      if (estil.pedal === 'mig' && beats >= 4) pedalChanges.push(start + beats / 2);
      // Tríada tancada al registre mitjà (vals, Alberti, acords).
      const pcs = chordPcs(c);
      const close: number[] = [];
      for (let n = 52; n <= 72 && close.length < 3; n++) if (pcs.slice(0, 3).includes(pc(n)) && (!close.length || n - close[close.length - 1] >= 2)) close.push(n);
      while (close.length < 3) close.push(close[close.length - 1] + 12);
      if (texture === 'pulse' || texture === 'pulseChords' || texture === 'full') {
        // Pols de piano: l'octava del baix repetida a cada subdivisió i, amb més energia, acords tancats.
        const sub = state.pulse === 'triplet' ? 1 / 3 : state.pulse === 'sixteenth' ? 0.25 : 0.5;
        const count = Math.round(beats / sub);
        const stab: number[] = [];
        for (let n = 53; n <= 66 && stab.length < 3; n++) if (pcs.includes(pc(n)) && (!stab.length || n - stab[stab.length - 1] >= 3)) stab.push(n);
        for (let i = 0; i < count; i++) {
          const t = start + i * sub;
          const onBeat = Math.abs(t - Math.round(t)) < 1e-6;
          const rise = buildUp && t >= total - 2 * barBeats;
          const swell = rise ? Math.round((t - (total - 2 * barBeats)) * 2.6) : 0;
          left.push({ beat: t, dur: sub * 0.85, note: bass + 12, velocity: vel(onBeat ? 42 : 32, (i === 0 ? 6 : 0) + swell) });
          if (onBeat || texture === 'full') left.push({ beat: t, dur: onBeat ? Math.min(1, beats) * 0.95 : sub * 0.85, note: bass, velocity: vel(onBeat ? 46 : 30, (i === 0 ? 6 : 0) + swell) });
          if (!rise && texture !== 'pulse' && (onBeat || (texture === 'full' && Math.abs(((t - start) % 1) - 0.5) < 1e-6)))
            for (const n of stab) left.push({ beat: t + 0.01, dur: onBeat ? 0.45 : 0.3, note: n, velocity: vel(onBeat ? 34 : 28) });
        }
        continue;
      }
      left.push({ beat: start, dur: beats, note: bass, velocity: vel(46, 6) });
      if (texture === 'open') {
        left.push({ beat: start, dur: beats, note: tones[1], velocity: vel(34) });
        if (beats >= 2) left.push({ beat: start + (barBeats === 3 ? 1 : beats / 2), dur: beats / 2, note: tones[3] ?? tones[2], velocity: vel(32) });
      } else if (texture === 'roll') {
        tones.slice(1, 4).forEach((n, i) => left.push({ beat: start + 0.12 * (i + 1), dur: beats - 0.12 * (i + 1), note: n, velocity: vel(32 - i * 2) }));
        if (beats === 4) left.push({ beat: start + 2.5, dur: 1.5, note: tones[2], velocity: vel(28) });
      } else if (texture === 'waltz') {
        // Vals: el baix al primer temps i l'acord als altres (en 4/4, baix–acord–quinta–acord).
        for (let b = 1; b < beats; b++) {
          if (barBeats === 4 && b === 2) {
            left.push({ beat: start + b, dur: 1, note: bass + 7 <= 55 ? bass + 7 : bass - 5, velocity: vel(38) });
            continue;
          }
          for (const n of close) left.push({ beat: start + b + 0.005, dur: 0.8, note: n, velocity: vel(b === 1 ? 30 : 27) });
        }
      } else if (texture === 'alberti') {
        // Alberti: greu–agut–mitjà–agut a corxeres (el baix sosté la fonamental a sota).
        const [a, b2, c2] = close;
        const pattern = [a, c2, b2, c2];
        for (let i = 1; i < beats * 2; i++) left.push({ beat: start + i * 0.5, dur: 0.55, note: pattern[i % 4], velocity: vel(28, i % 2 ? 0 : 3) });
      } else if (texture === 'ostinato') {
        // Ostinato: el mateix dibuix de quatre notes a cada compàs, com un rellotge que no canvia.
        const cell = [tones[1], tones[2], tones[3] ?? tones[2] + 5, tones[2]];
        for (let i = 1; i < beats * 2; i++) left.push({ beat: start + i * 0.5, dur: 0.9, note: cell[i % 4], velocity: vel(26, i % 4 === 0 ? 3 : 0) });
      } else if (texture === 'block') {
        // Acords plens a cada temps (un himne).
        for (let b = 0; b < beats; b++) {
          if (b) left.push({ beat: start + b, dur: 0.95, note: bass, velocity: vel(36) });
          for (const n of close) left.push({ beat: start + b + 0.008, dur: 0.95, note: n, velocity: vel(b ? 29 : 33) });
        }
      } else {
        const sixteenth = texture === 'wide' && bpm <= 74;
        const step = sixteenth ? 0.25 : 0.5;
        const count = Math.round(beats / step);
        const shapes =
          barBeats === 3
            ? [[0, 1, 2, 3, 2, 1], [0, 1, 3, 2, 3, 1], [0, 2, 3, 4, 3, 2]]
            : [[0, 1, 2, 3, 4, 3, 2, 1], [0, 1, 2, 1, 3, 1, 2, 1], [0, 2, 3, 4, 1, 2, 3, 2], [0, 1, 3, 4, 5, 4, 3, 1]];
        const shape = sixteenth ? [0, 1, 2, 3, 4, 5, 4, 3, 2, 3, 4, 5, 4, 3, 2, 1] : shapes[(state.chapter + index) % shapes.length];
        for (let i = 1; i < count; i++) {
          const n = tones[Math.min(tones.length - 1, shape[i % shape.length])];
          left.push({ beat: start + i * step, dur: Math.min(step * 1.6, beats - i * step), note: n, velocity: vel(30, i % (barBeats === 3 ? 2 : 4) === 0 ? 4 : 0) });
        }
      }
    }

  /* ── Mà dreta: la melodia, harmonitzada o en octaves quan l'energia puja ── */
  const right: (Hit & { melody?: boolean })[] = [];
  const shapeVel = (beat: number) => {
    const x = (beat % (total / 2)) / (total / 2);
    return Math.sin(Math.PI * x) * (beat < total / 2 ? 8 : 11) - 5 * x ** 4;
  };
  const harmonize = texture === 'arpHarmony' || texture === 'wide' || texture === 'pulseChords' || texture === 'full' || texture === 'block' || texture === 'alberti';
  const octaves = texture === 'wide' || texture === 'full' || (themeNow && energy > 0.9);
  for (const n of melody) {
    const phrasing = themeNow ? (n.beat < 16 ? -5 : 4) : echo && n.beat < 8 ? -4 : 0;
    const velocity = clamp(Math.round(estil.velocitat + phrasing + energy * estil.dinamica + shapeVel(n.beat) + (n.strong ? 5 : 0) + (r() - 0.5) * 8), 24, 118);
    right.push({ beat: n.beat, dur: n.dur, note: n.note, velocity, melody: true });
    const chord = chordAt(n.beat);
    if (harmonize && n.dur >= 1 && n.strong) {
      const below = [3, 4, 5, 7, 8, 9].map((i) => n.note - i).find((m) => chordPcs(chord).includes(pc(m)) && m > 55);
      if (below) right.push({ beat: n.beat + 0.015, dur: n.dur, note: below, velocity: velocity - 15 });
    }
    if (octaves && n.dur >= 0.5 && n.note - 12 > 55) right.push({ beat: n.beat, dur: n.dur, note: n.note - 12, velocity: velocity - 11 });
  }

  /* ── En segons, amb el pedal ── */
  const seconds = total * spb;
  const at = (beat: number) => clamp(beat * spb, 0, seconds);
  const jitter = (amount: number) => (r() - 0.5) * 2 * amount;
  const changes = pedalChanges.map(at).sort((a, b) => a - b);
  // El pedal s'aixeca just en canviar d'acord i es torna a prémer de seguida (pedal sincopat).
  const pedalOn = estil.pedal !== 'sec' && texture !== 'pulse' && texture !== 'pulseChords' && texture !== 'full';
  const release = (end: number) => {
    if (!pedalOn) return end;
    for (let i = 0; i < changes.length; i++) {
      const down = changes[i] + 0.1;
      const up = i + 1 < changes.length ? changes[i + 1] + 0.015 : seconds + 0.015;
      if (end >= down && end < up) return up;
    }
    return end;
  };
  const notes: NotaPiano[] = [];
  const add = (list: (Hit & { melody?: boolean })[], swing: number) => {
    for (const n of list) {
      const time = clamp(at(n.beat) + (n.beat > 0 ? jitter(swing) : 0), 0, seconds - 0.05);
      const off = Math.max(time + 0.05, at(n.beat + n.dur) - 0.01);
      notes.push({ time, end: Math.max(off, release(off)), midi: n.note, velocity: n.velocity, ...(n.melody ? { melody: true } : {}) });
    }
  };
  add(left, estil.humanitzar * 0.7);
  add(right, estil.humanitzar);
  notes.sort((a, b) => a.time - b.time);

  /* ── Estat per al fragment següent ── */
  const lastMelody = melody[melody.length - 1];
  const lastHalf = bars[BARS - 1][bars[BARS - 1].length - 1];
  const info: InfoFragment = {
    index,
    chapter: state.chapter,
    key: keyName(key),
    nextKey: upcoming ? keyName(upcoming) : null,
    bpm,
    meter,
    energy: Math.round(energy * 100) / 100,
    texture: themeNow ? 'Tema principal' : buildUp ? 'Preparant el tema…' : interlude ? 'Interludi' : TEXTURE_NAMES[texture],
    theme: themeNow,
    chords: bars.flatMap((bar) => bar.map((h) => ({ time: h.start * spb, label: chordLabel(h.chord) }))),
  };
  state.index++;
  state.motif = themeNow && answerTheme ? answerTheme.motif : motif;
  state.freshMotif = false;
  if (withTheme) {
    if (themeNow && answerTheme) {
      const rhythm = answerTheme.motif.cells[0].join();
      state.hooks = answerTheme === state.theme ? [rhythm] : [...hooks, rhythm];
      state.currentTheme = answerTheme;
      state.themeCount = turn + 1;
    }
    const link = melody.filter((n) => n.bar === 6);
    state.link = link.length ? { cell: link.map((n) => n.dur), steps: link.map((n, i) => (i ? toDeg(n.note) - toDeg(link[i - 1].note) : 0)) } : null;
    state.afterTheme = themeNow;
    state.pendingKey = upcoming;
    state.themeIn = themeNow ? 4 + Math.floor(r() * 3) : state.themeIn - 1;
  }
  state.lastNote = lastMelody ? lastMelody.note : state.lastNote;
  state.bass = bass;
  state.register = clamp(Math.round(register * 0.7 + estil.registre * 0.3), estil.registre - 3, estil.registre + 5);
  state.progression = degrees;
  state.lastChord = lastHalf.chord;
  state.chapterLeft--;
  if (upcoming) {
    // Capítol nou: tonalitat nova (el primer acord serà la tònica), de vegades amb un altre compàs i tempo.
    state.key = upcoming;
    state.chapter++;
    state.chapterLeft = estil.capitol[0] + Math.floor(r() * (estil.capitol[1] - estil.capitol[0] + 1));
    state.progression = null;
    state.freshMotif = !withTheme;
    const domDegree = table.dominant[upcoming.mode];
    state.lastChord = { degree: domDegree, key: upcoming, root: pc(upcoming.tonic + 7), tones: TRIAD, quality: '' };
    const [lo, hi] = estil.bpm;
    if (estil.modulacio === 'puja') state.bpm = clamp(state.bpm + pick(r, [2, 3, 4, -3, 0]), lo, hi);
    else state.bpm = clamp(state.bpm + Math.round((r() - 0.5) * 2 * estil.derivaTempo), lo, hi);
    if (!withTheme && r() < estil.canviCompas) state.meter = state.meter === 4 ? 3 : 4;
    if (estil.pols.length > 1 && !buildUp && !themeNow && r() < 0.35) state.pulse = pick(r, estil.pols.filter((p) => p !== state.pulse));
    const [p0, p1] = estil.energia.periode;
    state.wave = clamp(state.wave + (r() - 0.5) * 3, p0, p1);
  } else if (state.chapterLeft <= 0) {
    state.chapterLeft = estil.capitol[0];
  }
  return { seconds, notes, info };
}
