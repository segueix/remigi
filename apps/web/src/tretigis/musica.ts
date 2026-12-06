/**
 * La música del Tretigis: piano sense fi, compost compàs a compàs a partir
 * d'una llavor. És música pròpia, generada: un baix que salta d'octava a
 * corxeres (el motor que empeny) i una melodia en mode menor que repeteix i
 * varia un motiu, com les cançons dels jocs de fitxes que cauen. Cada 16
 * compassos canvia de to i d'harmonia, i així no cansa.
 *
 * Tot és pur i determinista (mateixa llavor i compàs, mateixes notes): el
 * programador de `so.ts` demana els compassos a mesura que sonen.
 */

/** Una nota d'un compàs. El compàs té 8 passos (corxeres) de 4/4. */
export interface MusicNote {
  /** Pas del compàs on comença (0–7). */
  step: number;
  /** Nota MIDI. */
  midi: number;
  /** Quants passos dura. */
  len: number;
  /** Intensitat (0–1). */
  vel: number;
}

export const STEPS_PER_BAR = 8;
/** Compassos de cada secció (mateix to i mateixa harmonia). */
export const SECTION_BARS = 16;

/** Escala menor harmònica (amb la sensible, que dona el caràcter). */
const MINOR = [0, 2, 3, 5, 7, 8, 11];

/** Tòniques de les seccions (MIDI de la tònica greu): La, Re, Mi, Sol, Do menors. */
const TONICS = [57, 50, 52, 55, 48] as const;

/**
 * Progressions de 4 compassos en graus (0 = i). Cada secció en tria una i la
 * fa sonar quatre vegades (16 compassos).
 */
const PROGRESSIONS: readonly (readonly number[])[] = [
  [0, 5, 3, 4], // i – VI – iv – V
  [0, 3, 4, 0], // i – iv – V – i
  [0, 6, 5, 4], // i – VII – VI – V
  [0, 2, 5, 4], // i – III – VI – V
];

/** Generador pseudoaleatori petit i determinista (mulberry32). */
function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function mix(seed: number, n: number): number {
  return (Math.imul(seed ^ 0x9e3779b9, 31) + Math.imul(n + 1, 0x85ebca6b)) >>> 0;
}

/** La nota MIDI del grau `degree` (pot passar de 7: octaves amunt) de l'escala menor de `tonic`. */
export function scaleNote(tonic: number, degree: number): number {
  const octave = Math.floor(degree / 7);
  const index = ((degree % 7) + 7) % 7;
  return tonic + octave * 12 + MINOR[index]!;
}

/** Com és la secció: to i progressió. */
export interface Section {
  tonic: number;
  progression: readonly number[];
}

export function sectionFor(seed: number, section: number): Section {
  const random = rng(mix(seed, section * 7919));
  // La primera secció sempre comença en La menor: sona igual cada vegada que es juga.
  const tonic = section === 0 ? TONICS[0] : TONICS[Math.floor(random() * TONICS.length)]!;
  const progression = PROGRESSIONS[Math.floor(random() * PROGRESSIONS.length)]!;
  return { tonic, progression };
}

/**
 * Els ritmes de la melodia d'un compàs: llistes de durades en passos que
 * sumen 8. El motiu de cada secció en tria dos (A i B).
 */
const RHYTHMS: readonly (readonly number[])[] = [
  [2, 1, 1, 2, 1, 1],
  [2, 2, 1, 1, 2],
  [1, 1, 2, 1, 1, 2],
  [3, 1, 2, 2],
  [2, 1, 1, 1, 1, 2],
  [4, 2, 2],
];

/** El motiu d'una secció: dos ritmes i els contorns (salts de grau) per a cada un. */
interface Motif {
  rhythms: [readonly number[], readonly number[]];
  contours: [number[], number[]];
}

function motifFor(seed: number, section: number): Motif {
  const random = rng(mix(seed, section * 104729 + 13));
  const pickRhythm = () => RHYTHMS[Math.floor(random() * RHYTHMS.length)]!;
  const contour = (length: number) =>
    Array.from({ length }, (_, i) => (i === 0 ? 0 : [-2, -1, -1, 1, 1, 2, 0, -3, 3][Math.floor(random() * 9)]!));
  const a = pickRhythm();
  const b = pickRhythm();
  return { rhythms: [a, b], contours: [contour(a.length), contour(b.length)] };
}

/** Graus de l'acord (tònica, terça, quinta) sobre el grau `root`. */
function chordDegrees(root: number): number[] {
  return [root, root + 2, root + 4];
}

/** Acosta `degree` al grau de l'acord més proper (perquè la melodia caigui bé als temps forts). */
function nearestChordTone(degree: number, chord: readonly number[]): number {
  let best = degree;
  let bestDistance = Infinity;
  for (const tone of chord) {
    for (const octave of [-7, 0, 7, 14]) {
      const candidate = tone + octave;
      const distance = Math.abs(candidate - degree);
      if (distance < bestDistance) {
        best = candidate;
        bestDistance = distance;
      }
    }
  }
  return best;
}

/**
 * Les notes del compàs `bar` (des de 0, sense fi). El baix fa corxeres d'arrel
 * i octava; la melodia segueix el motiu: compassos 1, 2 i 4 de cada frase amb
 * el ritme A, el 3 amb el B; l'última frase de la secció acaba a la tònica.
 */
export function composeBar(seed: number, bar: number): MusicNote[] {
  const sectionIndex = Math.floor(bar / SECTION_BARS);
  const inSection = bar % SECTION_BARS;
  const { tonic, progression } = sectionFor(seed, sectionIndex);
  const motif = motifFor(seed, sectionIndex);
  const root = progression[inSection % progression.length]!;
  const chord = chordDegrees(root);
  const notes: MusicNote[] = [];

  // Baix: arrel greu i octava, alternant, totes les corxeres.
  const bassRoot = scaleNote(tonic - 12, root);
  for (let step = 0; step < STEPS_PER_BAR; step++) {
    const up = step % 2 === 1;
    notes.push({ step, midi: bassRoot + (up ? 12 : 0), len: 1, vel: step % 4 === 0 ? 0.62 : 0.45 });
  }
  // Un acord suau a la mà esquerra, a cada temps fort (1 i 3).
  for (const step of [0, 4]) {
    for (const degree of chord.slice(1)) {
      notes.push({ step, midi: scaleNote(tonic, degree), len: 4, vel: 0.32 });
    }
  }

  // Melodia.
  const phraseBar = inSection % 4;
  const useB = phraseBar === 2;
  const rhythm = motif.rhythms[useB ? 1 : 0];
  const contour = motif.contours[useB ? 1 : 0];
  const random = rng(mix(seed, bar * 31 + 7));
  // Cada frase comença a l'acord, una octava amunt; la variació de la frase 2 i 4 puja un grau.
  let degree = 7 + chord[random() < 0.5 ? 0 : 2]! + (Math.floor(inSection / 4) % 2 === 1 ? 1 : 0);
  const finalBar = inSection === SECTION_BARS - 1;
  let step = 0;
  rhythm.forEach((len, i) => {
    degree += contour[i]!;
    // Que no se'n vagi massa amunt ni massa avall.
    if (degree > 15) degree -= 3;
    if (degree < 5) degree += 3;
    // Als temps forts, nota de l'acord.
    if (step % 4 === 0) degree = nearestChordTone(degree, chord);
    const last = i === rhythm.length - 1;
    const midi = finalBar && last ? scaleNote(tonic, 7) : scaleNote(tonic, degree);
    notes.push({ step, midi, len, vel: step % 4 === 0 ? 0.85 : 0.7 });
    step += len;
  });

  return notes;
}

/**
 * El tempo de la música segons el ritme de caiguda: com més de pressa cauen
 * les fitxes, més de pressa sona (de 112 a 168 negres per minut).
 */
export function tempoFor(fallMs: number): number {
  const t = Math.min(1, Math.max(0, (1000 - fallMs) / 700));
  return Math.round(112 + t * 56);
}

/** Les notes de l'arpegi quan s'elimina un grup: més amunt com més llarga és la cadena. */
export function clearArpeggio(chain: number, bonus: boolean): number[] {
  const base = 69 + Math.min(4, Math.max(0, chain - 1)) * 2; // La4, i un to més per pas de cadena
  const notes = [0, 3, 7, 12].map((interval) => base + interval);
  if (bonus) notes.push(base + 15, base + 19);
  return notes;
}
