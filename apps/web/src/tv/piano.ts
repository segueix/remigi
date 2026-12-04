/**
 * La música de fons de la Remigi TV: melodies relaxants només de piano,
 * compostes aquí mateix i tocades amb un piano de debò.
 *
 * Cada retransmissió en compon una de nova a partir d'una llavor: tonalitat
 * major tranquil·la, tempo lent (52–66 ppm), una progressió d'acords amable,
 * la mà esquerra en arpegis suaus i la dreta amb una melodia cantabile de
 * notes de l'acord i passos de l'escala, amb forma A A′ B A. Tot és piano:
 * cap altre instrument, cap percussió.
 *
 * El so és el mateix piano que l'Skagenerator: el piano vertical gravat de la
 * VSCO 2 CE (CC0), en mostres de Do2 a Do7 cada Do i Sol i en dues dinàmiques
 * (`public/tv/piano/`, generades amb `tools/mostres-piano.mjs`). Cada nota
 * fa sonar la gravació més propera, afinada a l'altura que toca, i la peça
 * s'escriu amb una reverberació suau en un bucle circular perquè es repeteixi
 * sense tall.
 */

export interface PianoNote {
  /** Inici, en temps (negres) des del començament. */
  beat: number;
  /** Nota MIDI. */
  midi: number;
  /** Intensitat, de 0 a 1. */
  vel: number;
  /** Durada aproximada de la ressonància, en segons. */
  ring: number;
}

export interface PianoPiece {
  seed: number;
  /** Nom de la tonalitat, per a la pantalla («Fa major»). */
  keyName: string;
  bpm: number;
  bars: number;
  /** Durada del bucle, en segons. */
  seconds: number;
  notes: PianoNote[];
}

/** RNG amb llavor (mulberry32): la mateixa llavor dona la mateixa peça. */
function rng(seed: number): () => number {
  let a = seed >>> 0 || 1;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const pick = <T>(random: () => number, list: readonly T[]): T => list[Math.floor(random() * list.length)];

/** Tonalitats majors tranquil·les (la tònica, al voltant del Do central). */
const KEYS: readonly { tonic: number; name: string }[] = [
  { tonic: 60, name: 'Do major' },
  { tonic: 65, name: 'Fa major' },
  { tonic: 55, name: 'Sol major' },
  { tonic: 62, name: 'Re major' },
  { tonic: 63, name: 'Mi♭ major' },
  { tonic: 56, name: 'La♭ major' },
  { tonic: 58, name: 'Si♭ major' },
];

/** Escala major, en semitons des de la tònica. */
const MAJOR = [0, 2, 4, 5, 7, 9, 11];

/**
 * Progressions de quatre compassos (graus de l'escala, 0 = I). Totes amables:
 * res de dominants tenses al mig, i acaben en un acord que torna a la tònica.
 */
const PROGRESSIONS: readonly (readonly number[])[] = [
  [0, 4, 5, 3], // I V vi IV
  [0, 5, 3, 4], // I vi IV V
  [5, 3, 0, 4], // vi IV I V
  [0, 2, 3, 4], // I iii IV V
  [3, 0, 4, 5], // IV I V vi
  [0, 3, 5, 4], // I IV vi V
  [0, 3, 0, 4], // I IV I V
];

/** Notes de l'acord del grau (tríada, amb setena opcional per donar color). */
function chordTones(tonic: number, degree: number, seventh: boolean): number[] {
  const at = (step: number) => tonic + MAJOR[step % 7] + 12 * Math.floor(step / 7);
  const tones = [at(degree), at(degree + 2), at(degree + 4)];
  if (seventh) tones.push(at(degree + 6));
  return tones;
}

/** Compon una peça nova a partir de la llavor. */
export function composePiano(seed: number): PianoPiece {
  const random = rng(seed);
  const key = pick(random, KEYS);
  const bpm = 52 + Math.floor(random() * 15);
  const progA = pick(random, PROGRESSIONS);
  let progB = pick(random, PROGRESSIONS);
  if (progB === progA) progB = PROGRESSIONS[(PROGRESSIONS.indexOf(progA) + 3) % PROGRESSIONS.length];
  // Forma A A′ B A: setze compassos de quatre temps.
  const sections = [progA, progA, progB, progA];
  /* L'arpegi de la mà esquerra: posicions dins de la veu (fonamental, tercera, quinta, octava, desena). */
  const arpeggio = pick(random, [
    [0, 1, 2, 1, 3, 2, 1, 2], // d'anada i tornada
    [0, 2, 3, 2, 4, 3, 2, 1], // obert, amb la desena
    [0, 2, 1, 2, 3, 2, 1, 2], // ondulat
  ]);
  const seventh = random() < 0.5;
  const notes: PianoNote[] = [];
  const scale = (step: number) => key.tonic + MAJOR[((step % 7) + 7) % 7] + 12 * Math.floor(step / 7);

  /* El motiu de la melodia (ritme en temps), que es repeteix amb variacions. */
  const rhythms: readonly (readonly number[])[] = [
    [2, 1, 1],
    [1.5, 0.5, 2],
    [3, 1],
    [1, 1, 2],
    [2, 2],
  ];
  const motifA = [pick(random, rhythms), pick(random, rhythms)];
  const motifB = [pick(random, rhythms), pick(random, rhythms)];

  let melodyStep = 7 + 2; // la tercera, una octava amunt de la tònica
  sections.forEach((prog, section) => {
    prog.forEach((degree, barInSection) => {
      const bar = section * 4 + barInSection;
      const t0 = bar * 4;
      const tones = chordTones(key.tonic, degree, seventh && barInSection % 2 === 1);
      const bass = tones[0] - 24 >= 33 ? tones[0] - 24 : tones[0] - 12;

      // Mà esquerra: el baix i l'arpegi en corxeres, molt suau.
      notes.push({ beat: t0, midi: bass, vel: 0.55, ring: 3.2 });
      const third = tones[1] - tones[0];
      const fifth = tones[2] - tones[0];
      const voicing = [bass + 12, bass + 12 + third, bass + 12 + fifth, bass + 24, bass + 24 + third];
      arpeggio.forEach((position, k) => {
        notes.push({ beat: t0 + k * 0.5, midi: voicing[position], vel: k === 0 ? 0.42 : 0.3, ring: 2.4 });
      });

      // Mà dreta: notes de l'acord als temps forts, passos de l'escala entremig.
      const lastBarOfPiece = bar === 15;
      const rhythm = lastBarOfPiece ? [4] : (section === 2 ? motifB : motifA)[barInSection % 2];
      let beat = 0;
      rhythm.forEach((length, k) => {
        const strong = k === 0;
        if (strong || lastBarOfPiece) {
          // La nota de l'acord més propera a on és la melodia.
          const targets = tones.flatMap((tone) => [tone + 12, tone + 24]).filter((n) => n >= 67 && n <= 86);
          const here = scale(melodyStep);
          const target = lastBarOfPiece && degree === 0
            ? targets.reduce((best, n) => ((n - key.tonic) % 12 === 0 && Math.abs(n - here) < Math.abs(best - here) ? n : best), targets[0])
            : targets.reduce((best, n) => (Math.abs(n - here) < Math.abs(best - here) ? n : best), targets[0]);
          // Retrobar el grau de l'escala de la nota triada.
          for (let s = 0; s < 28; s++) if (scale(s) === target) melodyStep = s;
        } else {
          // Un pas de l'escala amunt o avall, sense sortir del registre cantabile.
          const move = random() < 0.5 ? 1 : -1;
          const inRange = (step: number) => scale(step) >= 64 && scale(step) <= 86;
          if (inRange(melodyStep + move)) melodyStep += move;
          else if (inRange(melodyStep - move)) melodyStep -= move;
        }
        notes.push({
          beat: t0 + beat,
          midi: scale(melodyStep),
          vel: strong ? 0.78 : 0.6,
          ring: Math.min(4, 1.2 + length * 0.7),
        });
        beat += length;
      });
    });
  });

  const seconds = (16 * 4 * 60) / bpm;
  return { seed, keyName: key.name, bpm, bars: 16, seconds, notes };
}

/* ---------- Mostres del piano ---------- */

/** Una gravació del piano: la nota on es va gravar i el so (mono). */
export interface PianoSample {
  /** Nota MIDI de la gravació. */
  midi: number;
  /** `true` per a la dinàmica forta (f), `false` per a la mitjana (mf). */
  loud: boolean;
  rate: number;
  data: Float32Array;
}

/** Les gravacions que hi ha a `public/tv/piano/` (Do i Sol, de Do2 a Do7). */
export const PIANO_SAMPLE_FILES: readonly { file: string; midi: number; loud: boolean }[] = [
  'C2', 'G2', 'C3', 'G3', 'C4', 'G4', 'C5', 'G5', 'C6', 'G6', 'C7',
].flatMap((name) => {
  const midi = (Number(name.slice(1)) + 1) * 12 + (name[0] === 'G' ? 7 : 0);
  return [false, true].map((loud) => ({ file: `${name}-${loud ? 'f' : 'mf'}.mp3`, midi, loud }));
});

/** Les notes a partir d'aquesta intensitat fan sonar la gravació forta. */
const LOUD_FROM = 0.7;

/** Durada de l'apagada de la nota quan s'aixeca el dit (l'apagador), en segons. */
const RELEASE = 0.35;

/** La gravació per tocar una nota: la de la dinàmica que toca, de l'altura més propera. */
function sampleFor(samples: readonly PianoSample[], midi: number, vel: number): PianoSample | undefined {
  const loud = vel >= LOUD_FROM;
  const layer = samples.some((s) => s.loud === loud) ? samples.filter((s) => s.loud === loud) : samples;
  let best: PianoSample | undefined;
  for (const sample of layer) {
    if (!best || Math.abs(sample.midi - midi) < Math.abs(best.midi - midi)) best = sample;
  }
  return best;
}

/* ---------- Render ---------- */

/**
 * Escriu la peça en un bucle circular de `seconds` (mono). Les cues de les
 * últimes notes continuen al principi, així el bucle no té tall.
 */
export function renderPiano(piece: PianoPiece, samples: readonly PianoSample[], sampleRate = 22050): Float32Array {
  const work = synthesize(piece, samples, sampleRate);
  let next = work.next();
  while (!next.done) next = work.next();
  return next.value;
}

/**
 * El mateix render, a trossos: cada tros dura com a molt `budgetMs` i entre
 * tros i tros es deixa respirar la pantalla. `cancelled()` atura la feina.
 */
export async function renderPianoAsync(
  piece: PianoPiece,
  samples: readonly PianoSample[],
  sampleRate = 22050,
  { budgetMs = 8, cancelled = () => false }: { budgetMs?: number; cancelled?: () => boolean } = {},
): Promise<Float32Array | null> {
  const work = synthesize(piece, samples, sampleRate);
  for (;;) {
    const until = performance.now() + budgetMs;
    let next = work.next();
    while (!next.done && performance.now() < until) next = work.next();
    if (next.done) return next.value;
    await new Promise((resolve) => setTimeout(resolve, 0));
    if (cancelled()) return null;
  }
}

/** El render, que s'atura (`yield`) després de cada nota i de cada pas de la reverberació. */
function* synthesize(piece: PianoPiece, samples: readonly PianoSample[], sampleRate: number): Generator<void, Float32Array, void> {
  const length = Math.round(piece.seconds * sampleRate);
  const data = new Float32Array(length);
  const beatSec = 60 / piece.bpm;
  const release = Math.round(RELEASE * sampleRate);
  for (const note of piece.notes) {
    const sample = sampleFor(samples, note.midi, note.vel);
    if (!sample) continue;
    // Quant avança la gravació per cada mostra de sortida: l'afinació i el canvi de freqüència.
    const step = Math.pow(2, (note.midi - sample.midi) / 12) * (sample.rate / sampleRate);
    const start = Math.round(note.beat * beatSec * sampleRate);
    const held = Math.round(note.ring * 1.4 * sampleRate);
    const total = Math.min(held + release, Math.floor((sample.data.length - 1) / step));
    // Dins de cada dinàmica, la intensitat fa la resta.
    const gain = 0.5 + 0.5 * note.vel;
    const source = sample.data;
    let j = start % length;
    let position = 0;
    for (let i = 0; i < total; i++) {
      const k = Math.floor(position);
      const frac = position - k;
      const value = source[k] + (source[k + 1] - source[k]) * frac;
      // En aixecar el dit, l'apagador la fa callar a poc a poc.
      const damper = i < held ? 1 : 0.5 + 0.5 * Math.cos(((i - held) / release) * Math.PI);
      data[j] += value * gain * damper;
      position += step;
      if (++j >= length) j = 0;
    }
    yield;
  }
  yield* reverb(data, sampleRate);
  // Normalitza amb marge: la música va de fons.
  let peak = 0;
  for (let i = 0; i < length; i++) peak = Math.max(peak, Math.abs(data[i]));
  if (peak > 0) {
    const scale = 0.8 / peak;
    for (let i = 0; i < length; i++) data[i] *= scale;
  }
  return data;
}

/** Reverberació suau (quatre filtres de pinta en paral·lel, circulars). */
function* reverb(data: Float32Array, sampleRate: number): Generator<void, void, void> {
  const length = data.length;
  const dry = Float32Array.from(data);
  const combs = [0.0297, 0.0371, 0.0411, 0.0437].map((s) => Math.round(s * sampleRate));
  const wet = new Float32Array(length);
  for (const delay of combs) {
    const buffer = new Float32Array(delay);
    let index = 0;
    // Dues voltes perquè la cua del final també entri al principi del bucle.
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < length; i++) {
        const out = buffer[index];
        buffer[index] = dry[i] + out * 0.78;
        if (++index >= delay) index = 0;
        if (pass === 1) wet[i] += out * 0.22;
      }
      yield;
    }
  }
  for (let i = 0; i < length; i++) data[i] = dry[i] * 0.8 + wet[i];
}

/* ---------- Reproductor ---------- */

export interface PianoPlayer {
  /** Comença una peça nova en bucle. `volume`, de 0 a 100. */
  play(seed: number, volume: number): Promise<PianoPiece | null>;
  /** Apaga la música a poc a poc (es pot tornar a engegar). */
  stop(): void;
  /** Para i allibera el context d'àudio: en sortir de la pantalla. */
  dispose(): void;
}

/**
 * Baixa i descodifica les gravacions del piano. Les que no es poden carregar
 * es descarten; si no n'arriba cap, falla.
 */
export async function loadPianoSamples(context: BaseAudioContext, baseUrl: string): Promise<PianoSample[]> {
  const loaded = await Promise.all(
    PIANO_SAMPLE_FILES.map(async ({ file, midi, loud }): Promise<PianoSample | null> => {
      try {
        const response = await fetch(baseUrl + file);
        if (!response.ok) return null;
        const buffer = await context.decodeAudioData(await response.arrayBuffer());
        return { midi, loud, rate: buffer.sampleRate, data: buffer.getChannelData(0).slice() };
      } catch {
        return null;
      }
    }),
  );
  const samples = loaded.filter((sample): sample is PianoSample => sample !== null);
  if (!samples.length) throw new Error('No s’ha pogut carregar el piano');
  return samples;
}

/**
 * Un reproductor de Web Audio; sense Web Audio o sense les gravacions del
 * piano, no sona res (i no passa res).
 */
export function createPianoPlayer(baseUrl = `${import.meta.env.BASE_URL}tv/piano/`): PianoPlayer {
  let context: AudioContext | null = null;
  let samples: Promise<PianoSample[]> | null = null;
  let source: AudioBufferSourceNode | null = null;
  let gain: GainNode | null = null;
  let token = 0;

  function stop() {
    token++;
    const ctx = context;
    const node = source;
    const level = gain;
    source = null;
    gain = null;
    if (!ctx || !node || !level) return;
    try {
      level.gain.setTargetAtTime(0, ctx.currentTime, 0.4);
      node.stop(ctx.currentTime + 1.5);
    } catch {
      // Ja estava aturat.
    }
  }

  return {
    async play(seed, volume) {
      stop();
      const mine = ++token;
      const Ctor =
        typeof window !== 'undefined'
          ? window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
          : undefined;
      if (!Ctor) return null;
      try {
        context ??= new Ctor();
        if (context.state === 'suspended') await context.resume().catch(() => {});
        // Les gravacions es baixen una sola vegada (i el service worker les desa).
        samples ??= loadPianoSamples(context, baseUrl).catch((error) => {
          samples = null;
          throw error;
        });
        const recordings = await samples;
        if (mine !== token || !context) return null;
        const piece = composePiano(seed);
        // A trossos, perquè el render no aturi la pantalla.
        const audio = await renderPianoAsync(piece, recordings, 22050, { cancelled: () => mine !== token });
        if (!audio || mine !== token || !context) return null;
        const buffer = context.createBuffer(1, audio.length, 22050);
        buffer.getChannelData(0).set(audio);
        source = context.createBufferSource();
        source.buffer = buffer;
        source.loop = true;
        gain = context.createGain();
        gain.gain.value = 0;
        gain.gain.setTargetAtTime(Math.max(0, Math.min(1, volume / 100)), context.currentTime, 1.2);
        source.connect(gain).connect(context.destination);
        source.start();
        return piece;
      } catch {
        return null;
      }
    },
    stop,
    dispose() {
      stop();
      const ctx = context;
      context = null;
      if (ctx) void ctx.close().catch(() => {});
    },
  };
}
