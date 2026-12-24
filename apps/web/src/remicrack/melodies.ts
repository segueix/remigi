/**
 * Les melodies de piano dels capítols de RemiCrack: cada títol de capítol té
 * la seva. A les partides (i al camí fora de Nadal) obre la música de piano de
 * cua (`chapterPianoStart` i `piano/motor.ts`), que la desenvolupa sense fi.
 *
 * - **La història** (`STORY_TUNES`, una per capítol de la història): escrites
 *   a mà, de 8 compassos, cadascuna amb el seu caràcter (els trios, a notes
 *   repetides de tres en tres; les escales, que pugen; el desert, en menor
 *   harmònica; el Carnestoltes, un galop…).
 * - **Mode automàtic**: una melodia generada a partir del nom del títol
 *   (sempre la mateixa per al mateix títol): to, mode segons el paisatge
 *   (neu i nit, menor; volcans i desert, menor harmònica), compàs, tempo,
 *   progressió d'acords i una melodia que va a les notes de l'acord als temps
 *   forts i per graus als febles, i acaba a la tònica.
 *
 * Notació de les melodies escrites a mà: graus de l'escala separats per
 * espais (0 és la tònica, 7 l'octava, -1 la nota de sota), amb `/durada` en
 * temps si no és 1 (`4/2`, `2/.5`) i `r` per a un silenci; els compassos,
 * separats per `|`. Els acords, en xifres romanes (majúscula major,
 * minúscula menor, `°` disminuït, `7` amb sèptima).
 */
import type { ThemeId } from './fons';
import { STORY, titleOf, type ChapterTitle } from './capitols';
import type { Accompaniment, Note, Song } from './nadala';
import type { Inici } from '../piano/compositor';

export type Mode = 'major' | 'menor' | 'harmonica' | 'doria';

const SCALES: Record<Mode, readonly number[]> = {
  major: [0, 2, 4, 5, 7, 9, 11],
  menor: [0, 2, 3, 5, 7, 8, 10],
  harmonica: [0, 2, 3, 5, 7, 8, 11],
  doria: [0, 2, 3, 5, 7, 9, 10],
};
/** On cau l'arrel dels acords (la menor harmònica fa els acords de la menor natural, i el V major s'escriu en majúscula). */
const ROOTS: Record<Mode, readonly number[]> = { ...SCALES, harmonica: SCALES.menor };

/** Una melodia escrita a mà (vegeu la notació a dalt). */
export interface Tune {
  /** La tònica (MIDI): la melodia va al voltant d'aquí. */
  key: number;
  mode: Mode;
  beats: 3 | 4;
  tempo: number;
  left: Accompaniment;
  chords: string;
  melody: string;
}

/** L'altura MIDI d'un grau de l'escala (pot ser negatiu o passar de l'octava). */
export function degree(key: number, mode: Mode, d: number): number {
  const scale = SCALES[mode];
  const oct = Math.floor(d / 7);
  return key + oct * 12 + scale[((d % 7) + 7) % 7]!;
}

const NUMERALS = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];

/** Un acord en xifra romana: el baix (octava 2) i tres o quatre notes al voltant del do central. */
export function chord(key: number, mode: Mode, symbol: string): number[] {
  const m = /^(VII|VI|V|IV|III|II|I|vii|vi|v|iv|iii|ii|i)(°?)(7?)$/.exec(symbol);
  if (!m) throw new Error(`Acord desconegut: ${symbol}`);
  const [, numeral, dim, seventh] = m;
  const index = NUMERALS.indexOf(numeral!.toUpperCase());
  const upper = numeral === numeral!.toUpperCase();
  const root = (key + ROOTS[mode][index]!) % 12;
  const third = upper ? 4 : 3;
  const fifth = dim ? 6 : 7;
  const tones = [0, third, fifth, ...(seventh ? [10] : [])];
  // El baix entre el do1 i el si1 (36–47); l'acord, entre el mi3 i el re4 (52–63) i amunt.
  const bass = 36 + root;
  const voiced = tones.map((t) => {
    let n = 48 + ((root + t) % 12);
    while (n < 52) n += 12;
    return n;
  });
  return [bass, ...voiced.sort((a, b) => a - b)];
}

/** Llegeix una melodia escrita a mà: compassos de notes MIDI. */
export function parseMelody(key: number, mode: Mode, text: string): Note[][] {
  return text.split('|').map((bar) =>
    bar
      .trim()
      .split(/\s+/)
      .map((token): Note => {
        const [d, len] = token.split('/');
        const beats = len ? Number(len) : 1;
        return [d === 'r' ? null : degree(key, mode, Number(d)), beats];
      }),
  );
}

export function tuneToSong(id: string, tune: Tune): Song {
  return {
    id,
    melody: parseMelody(tune.key, tune.mode, tune.melody),
    chords: tune.chords.split(/\s+/).map((c) => chord(tune.key, tune.mode, c)),
    beats: tune.beats,
    tempo: tune.tempo,
    left: tune.left,
  };
}

/** Les melodies de la història, una per capítol (en l'ordre de `STORY`). */
export const STORY_TUNES: readonly Tune[] = [
  // 1. La capsa del Remi: senzilla, en do major, per començar.
  { key: 60, mode: 'major', beats: 4, tempo: 112, left: 'passeig', chords: 'I vi IV V I IV V I', melody: '0 2 4 2 | 5/2 4/2 | 3 5 7 5 | 4/3 r | 4 2 0 2 | 3 5 3 1 | -1 1 4 1 | 0/4' },
  // 2. La riera dels comodins: un vals que salta de pedra en pedra.
  { key: 67, mode: 'major', beats: 3, tempo: 132, left: 'vals', chords: 'I V vi IV I ii V I', melody: '0 2 4 | 6/2 4 | 5 4 2 | 1/3 | 2 4 7 | 8/2 7 | 5 4 1 | 0/3' },
  // 3. El bosc de les escales: escales que pugen.
  { key: 62, mode: 'major', beats: 4, tempo: 120, left: 'arpegi', chords: 'I IV V I vi IV V I', melody: '0 1 2 3 | 4/2 3 2 | 3 4 5 6 | 7/2 4/2 | 5 6 7 8 | 7 5 4 3 | 4 3 2 1 | 0/4' },
  // 4. El poble dels trios: notes de tres en tres.
  { key: 65, mode: 'major', beats: 3, tempo: 140, left: 'vals', chords: 'I I IV V I vi V I', melody: '0 0 0 | 2 2 2 | 3 5 3 | 4/3 | 4 4 4 | 5 4 2 | 1 2 -1 | 0/3' },
  // 5. L'oasi dels daus: el desert, en menor harmònica.
  { key: 69, mode: 'harmonica', beats: 4, tempo: 100, left: 'arpegi', chords: 'i iv V i VI iv V i', melody: '4 3 2 1 | 3/3 0 | -1 1 3 4 | 4/4 | 4 5 6 4 | 3/2 2 1 | 1 -1 -3 -1 | 0/4' },
  // 6. L'arxipèlag de les fitxes: una barcarola que es gronxa.
  { key: 63, mode: 'major', beats: 3, tempo: 112, left: 'vals', chords: 'I vi IV V I IV V I', melody: '4/2 2 | 0/2 2 | 3/2 5 | 4/3 | 4/2 7 | 5/2 3 | 1 2 -1 | 0/3' },
  // 7. Els cims del faristol: ampla, de muntanya.
  { key: 60, mode: 'major', beats: 4, tempo: 92, left: 'arpegi', chords: 'I V vi IV I IV V I', melody: '0/2 4/2 | 4 5 4 1 | 2/2 5/2 | 5 3 2 0 | 0/2 7/2 | 7 8 7 5 | 4 5 4 1 | 0/4' },
  // 8. La fira de les llufes: juganera, a corxeres.
  { key: 67, mode: 'major', beats: 4, tempo: 150, left: 'passeig', chords: 'I V I V IV I V I', melody: '0/.5 2/.5 4 2 0 | -1/.5 1/.5 4 1 -1 | 0/.5 2/.5 4 7 4 | 4/2 r/2 | 3/.5 5/.5 7 5 3 | 2/.5 4/.5 7 4 2 | 1 3 4 -1 | 0/2 r/2' },
  // 9. La nit dels estels: una cançó de bressol.
  { key: 65, mode: 'major', beats: 3, tempo: 84, left: 'vals', chords: 'I IV I V vi IV V I', melody: '4/2 7 | 5/2 3 | 4/2 2 | 1/3 | 2 4 5 | 7/2 5 | 4 2 1 | 0/3' },
  // 10. La gran partida del Remigi: una marxa de festa.
  { key: 62, mode: 'major', beats: 4, tempo: 126, left: 'passeig', chords: 'I IV V I I IV V I', melody: '0 0 4/2 | 5 5 4/2 | 3 3 2 2 | 1/4 | 4 4 7/2 | 8 7 5/2 | 4 2 1 -1 | 0/4' },
  // 11. L'hivern del Pirineu: trineu en re menor.
  { key: 62, mode: 'harmonica', beats: 4, tempo: 116, left: 'passeig', chords: 'i VI iv V i VI V i', melody: '4 4 4 2 | 5/2 4/2 | 3 3 3 0 | -1/2 1/2 | 4 4 4 7 | 5/2 4 2 | 3 1 -1 1 | 0/4' },
  // 12. Els estanys glaçats: un vals que llisca.
  { key: 64, mode: 'harmonica', beats: 3, tempo: 108, left: 'vals', chords: 'i iv VII III VI iv V i', melody: '0/2 4 | 7/2 5 | 3/2 1 | 2/3 | 5/2 3 | 3/2 0 | -1 1 -1 | 0/3' },
  // 13. La fageda nevada: tranquil·la, de passeig per la neu.
  { key: 67, mode: 'major', beats: 4, tempo: 96, left: 'arpegi', chords: 'I iii IV I vi ii V I', melody: '2/2 4/2 | 4 6 4/2 | 5/2 3/2 | 4/4 | 5 4 2 0 | 1/2 3/2 | 4 3 1 -1 | 0/4' },
  // 14. La terra dels volcans: dramàtica, en do menor.
  { key: 60, mode: 'harmonica', beats: 4, tempo: 104, left: 'passeig', chords: 'i i iv V VI iv V i', melody: '0 0 2 0 | 4/2 2/2 | 3 5 3 0 | -1/4 | 5 4 2 0 | 3 1 0 -2 | 1 -1 -3 -1 | 0/4' },
  // 15. El cràter de les brases: misteriosa, en mode dòric.
  { key: 57, mode: 'doria', beats: 3, tempo: 88, left: 'vals', chords: 'i IV i IV VII IV v i', melody: '7/2 9 | 10/2 8 | 9/2 7 | 7/3 | 6 7 9 | 10/2 8 | 6/2 8 | 7/3' },
  // 16. Les illetes de la costa: onades.
  { key: 70, mode: 'major', beats: 3, tempo: 120, left: 'vals', chords: 'I IV I V vi IV V I', melody: '4 2 4 | 5 3 5 | 4/2 2 | 1/3 | 2 0 2 | 3 5 3 | 1 -1 1 | 0/3' },
  // 17. El far del cap: ampla, com la llum que gira.
  { key: 64, mode: 'major', beats: 4, tempo: 100, left: 'arpegi', chords: 'I V vi IV I V IV I', melody: '0/2 4/2 | -1 1 4/2 | 0 2 5/2 | 3/4 | 4/2 7/2 | 6 4 1/2 | 3 5 3 1 | 0/4' },
  // 18. Els arrossars del delta: pastoral, a dos temps.
  { key: 65, mode: 'major', beats: 4, tempo: 108, left: 'passeig', chords: 'I IV I V I IV V I', melody: '4 2 4 2 | 5 3 5/2 | 4 2 0 2 | 1/4 | 4 5 7 5 | 3 5 7/2 | 4 2 1 -1 | 0/4' },
  // 19. La barraca del comodí: entremaliada, en re dòric.
  { key: 62, mode: 'doria', beats: 4, tempo: 112, left: 'passeig', chords: 'i IV i VII III IV VII i', melody: '0 2 3 4 | 5/2 3/2 | 4 2 0 2 | 6/2 4/2 | 2 4 6 4 | 5 3 5 7 | 6 4 1 -1 | 0/4' },
  // 20. El Carnestoltes de les fitxes: un galop.
  { key: 67, mode: 'major', beats: 4, tempo: 152, left: 'passeig', chords: 'I V V I I IV V I', melody: '0/.5 2/.5 4/.5 7/.5 4 2 | 1/.5 3/.5 4/.5 6/.5 4/2 | 1 4 6 4 | 7/2 4/2 | 0/.5 2/.5 4/.5 7/.5 9 7 | 5/.5 7/.5 5 3 5 | 4 6 8 6 | 7/2 r/2' },
  // 21. Els ametllers en flor: un vals lent; la melodia cau de grau en grau, com els pètals, i torna a pujar amb el vent.
  { key: 62, mode: 'major', beats: 3, tempo: 96, left: 'vals', chords: 'I iii IV I vi ii V I', melody: '9/1.5 8/.5 7 | 6/2 4 | 7/1.5 5/.5 3 | 4/2 2 | 5/.5 6/.5 7 9 | 8/1.5 5/.5 3 | 4/.5 3/.5 1 -1 | 0/3' },
];

/* ---------- El mode automàtic: una melodia per títol ---------- */

function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}

function rand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let x = s;
    x = Math.imul(x ^ (x >>> 15), x | 1);
    x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

/** El mode de la melodia segons el paisatge del títol. */
const MODE_OF: Record<ThemeId, readonly Mode[]> = {
  paisatge: ['major', 'major', 'doria'],
  flors: ['major'],
  mar: ['major', 'major'],
  bosc: ['major', 'doria'],
  desert: ['harmonica'],
  neu: ['menor', 'major', 'doria'],
  ciutat: ['major'],
  espai: ['menor', 'doria'],
  submari: ['doria', 'menor'],
  volcans: ['harmonica', 'menor'],
  aurora: ['menor', 'doria'],
};

/** Progressions de 8 compassos (en majors i en menors), sempre acabant a la tònica. */
const MAJOR_PROGRESSIONS = ['I vi IV V I IV V I', 'I V vi IV I ii V I', 'I IV I V vi ii V I', 'I iii IV V I vi V I', 'I IV V I vi IV V I'];
const MINOR_PROGRESSIONS = ['i iv V i VI iv V i', 'i VI III VII i iv V i', 'i iv i V VI iv V i', 'i VII VI V i iv V i'];
const DORIAN_PROGRESSIONS = ['i IV i IV VII IV v i', 'i IV VII i III IV v i'];

/** Els ritmes d'un compàs (en temps). */
const RHYTHMS: Record<3 | 4, readonly number[][]> = {
  3: [[1, 1, 1], [2, 1], [1, 2], [1, 0.5, 0.5, 1], [1.5, 0.5, 1]],
  4: [[1, 1, 1, 1], [2, 1, 1], [1, 1, 2], [2, 2], [1, 0.5, 0.5, 1, 1], [1.5, 0.5, 1, 1], [0.5, 0.5, 1, 1, 1]],
};

/** El grau de l'arrel d'un acord en xifra romana. */
const rootOf = (symbol: string) => NUMERALS.indexOf(symbol.replace(/[°7]/g, '').toUpperCase());

/** La melodia d'un títol del mode automàtic: sempre la mateixa per al mateix nom. */
export function generatedTune(title: Pick<ChapterTitle, 'name' | 'themes'>): Tune {
  const R = rand(hash(title.name));
  const pick = <T,>(list: readonly T[]) => list[Math.floor(R() * list.length)]!;
  const mode = pick(MODE_OF[title.themes[0] ?? 'paisatge']);
  const key = 60 + Math.floor(R() * 10);
  const beats: 3 | 4 = R() < 0.4 ? 3 : 4;
  const tempo = Math.round((beats === 3 ? 96 : 92) + R() * 44);
  const left: Accompaniment = beats === 3 ? 'vals' : pick(['passeig', 'arpegi'] as const);
  const chords = pick(mode === 'major' ? MAJOR_PROGRESSIONS : mode === 'doria' ? DORIAN_PROGRESSIONS : MINOR_PROGRESSIONS);
  const symbols = chords.split(' ');
  // Un motiu rítmic que es repeteix (compassos 1, 3, 5) perquè la melodia s'entengui.
  const motif = pick(RHYTHMS[beats]);
  let prev = pick([0, 2, 4]);
  const bars: string[] = [];
  symbols.forEach((symbol, bar) => {
    const last = bar === symbols.length - 1;
    if (last) {
      bars.push(`0/${beats}`);
      return;
    }
    const rhythm = bar % 2 === 0 && bar < 6 ? motif : pick(RHYTHMS[beats]);
    const root = rootOf(symbol);
    const tones = [root, root + 2, root + 4].flatMap((d) => [d - 7, d, d + 7]).filter((d) => d >= -3 && d <= 9);
    let at = 0;
    const notes = rhythm.map((len) => {
      const strong = Number.isInteger(at) && (at === 0 || (beats === 4 && at === 2));
      at += len;
      let d: number;
      if (strong) {
        // Als temps forts, la nota de l'acord més a prop (de vegades, salta a una altra).
        const sorted = [...tones].sort((a, b) => Math.abs(a - prev) - Math.abs(b - prev));
        d = R() < 0.75 ? sorted[0]! : sorted[Math.min(sorted.length - 1, 1 + Math.floor(R() * 2))]!;
      } else {
        // Als febles, un grau amunt o avall (de vegades, la mateixa).
        const r = R();
        d = prev + (r < 0.42 ? 1 : r < 0.84 ? -1 : 0);
      }
      // Al penúltim compàs, la melodia baixa cap a la tònica.
      if (bar === symbols.length - 2 && at >= beats) d = [1, -1, 4][Math.floor(R() * 3)]!;
      d = Math.max(-3, Math.min(9, d));
      prev = d;
      return len === 1 ? `${d}` : `${d}/${len}`;
    });
    bars.push(notes.join(' '));
  });
  return { key, mode, beats, tempo, left, chords, melody: bars.join(' | ') };
}

/** La melodia (escrita a mà o generada) del títol d'un capítol. */
export function chapterTune(chapter: number): Tune {
  const c = Math.max(1, Math.floor(chapter));
  return c <= STORY.length && STORY_TUNES[c - 1] ? STORY_TUNES[c - 1]! : generatedTune(titleOf(c));
}

const songs = new Map<string, Song>();

/** La cançó del títol d'un capítol (per al piano de `nadala.ts`); els capítols amb el mateix títol, la mateixa. */
export function chapterSong(chapter: number): Song {
  const c = Math.max(1, Math.floor(chapter));
  const id = c <= STORY.length ? `historia-${c}` : `titol-${titleOf(c).name}`;
  const known = songs.get(id);
  if (known) return known;
  const song = tuneToSong(id, chapterTune(c));
  songs.set(id, song);
  return song;
}

/**
 * El punt de partida de la música de piano d'un capítol (`piano/motor.ts`): la
 * peça comença al to, el mode, el compàs i el tempo de la melodia del capítol,
 * i el seu motiu és el dels dos primers compassos (ritme i graus). A partir
 * d'aquí el compositor la desenvolupa sense fi.
 */
export function chapterPianoStart(chapter: number): Inici {
  const tune = chapterTune(chapter);
  const bars = tune.melody.split('|').slice(0, 2).map((bar) => bar.trim().split(/\s+/));
  const cells: number[][] = [];
  const degrees: number[] = [];
  for (const bar of bars) {
    const cell: number[] = [];
    for (const token of bar) {
      const [d, len] = token.split('/');
      const beats = len ? Number(len) : 1;
      if (d === 'r') cell.push(-beats);
      else {
        cell.push(beats);
        degrees.push(Number(d));
      }
    }
    cells.push(cell);
  }
  const fits = cells.length === 2 && cells.every((c) => Math.abs(c.reduce((s, x) => s + Math.abs(x), 0) - tune.beats) < 1e-6) && degrees.length >= 2;
  return {
    key: { tonic: ((tune.key % 12) + 12) % 12, mode: tune.mode === 'major' ? 'major' : 'minor' },
    meter: tune.beats,
    bpm: tune.tempo,
    ...(fits ? { motif: { cells, degrees } } : {}),
  };
}
