/**
 * El piano de RemiCrack: toca en bucle una cançó (`Song`) amb Web Audio, sense
 * fitxers. Cada nota és un piano senzill (tres harmònics que s'apaguen a poc a
 * poc); la mà dreta fa la melodia i l'esquerra, l'acompanyament (vals,
 * passeig o arpegi). La segona volta, la melodia una octava amunt.
 *
 * - La nadala (`CAROL`): pròpia, en sol major i a ritme de vals; sona al camí
 *   tot el desembre.
 * - Les melodies dels capítols (`melodies.ts`): una per títol de capítol, a
 *   les partides (i al camí fora de Nadal).
 *
 * Es pot silenciar (es recorda a `remigi:remicrack:musica`) i se'n pot triar
 * el volum, de 0 a 100 (es recorda a `remigi:remicrack:volum`; per defecte 60).
 */

export const MUSIC_KEY = 'remigi:remicrack:musica';

export function musicOn(): boolean {
  try {
    return localStorage.getItem(MUSIC_KEY) !== 'no';
  } catch {
    return true;
  }
}

export function setMusicOn(on: boolean): void {
  try {
    localStorage.setItem(MUSIC_KEY, on ? 'si' : 'no');
  } catch {
    // Res.
  }
}

export const VOLUME_KEY = 'remigi:remicrack:volum';
export const DEFAULT_VOLUME = 60;
/** El guany de sortida al volum 100 (al 60 per defecte, ≈ 0,5, com abans). */
const MAX_GAIN = 0.8;

/** El volum de la música (0–100). */
export function musicVolume(): number {
  try {
    const raw = localStorage.getItem(VOLUME_KEY);
    const v = raw === null ? NaN : Number(raw);
    return Number.isFinite(v) ? Math.max(0, Math.min(100, Math.round(v))) : DEFAULT_VOLUME;
  } catch {
    return DEFAULT_VOLUME;
  }
}

/** El guany de sortida d'un volum (0–100). */
export const volumeGain = (volume: number) => Math.max(0.0001, (MAX_GAIN * Math.max(0, Math.min(100, volume))) / 100);

/** Tria el volum de la música (0–100): es recorda i, si sona, canvia de seguida. */
export function setMusicVolume(volume: number): void {
  const v = Math.max(0, Math.min(100, Math.round(volume)));
  try {
    localStorage.setItem(VOLUME_KEY, String(v));
  } catch {
    // Res.
  }
  if (!ctx || !out) return;
  try {
    out.gain.cancelScheduledValues(ctx.currentTime);
    out.gain.setTargetAtTime(volumeGain(v), ctx.currentTime, 0.05);
  } catch {
    // Res.
  }
}

/** Una nota: altura MIDI (o `null`, silenci) i durada en temps. */
export type Note = [number | null, number];

/** Com toca la mà esquerra: vals (baix i dos acords), passeig (baix, acord, quinta, acord) o arpegi (l'acord desgranat). */
export type Accompaniment = 'vals' | 'passeig' | 'arpegi';

/** Una cançó per al piano: compassos de melodia, l'acord de cada compàs (el baix primer) i el ritme. */
export interface Song {
  id: string;
  melody: readonly Note[][];
  chords: readonly number[][];
  /** Temps per compàs (3 o 4). */
  beats: number;
  tempo: number;
  left: Accompaniment;
}

// Les notes (MIDI): sol3 = 55, re4 = 62, sol4 = 67, si4 = 71, re5 = 74, sol5 = 79.
const G4 = 67, A4 = 69, B4 = 71, C5 = 72, D5 = 74, E5 = 76, Fs5 = 78, G5 = 79, A5 = 81, B5 = 83;

/** La melodia: 16 compassos de 3 temps. */
export const MELODY: readonly Note[][] = [
  [[B4, 1], [D5, 1], [G5, 1]],
  [[Fs5, 2], [E5, 1]],
  [[D5, 1], [B4, 1], [G4, 1]],
  [[A4, 3]],
  [[C5, 1], [E5, 1], [A5, 1]],
  [[G5, 2], [Fs5, 1]],
  [[E5, 1], [D5, 1], [C5, 1]],
  [[D5, 2], [null, 1]],
  [[B4, 1], [D5, 1], [G5, 1]],
  [[B5, 2], [A5, 1]],
  [[G5, 1], [E5, 1], [C5, 1]],
  [[B4, 2], [D5, 1]],
  [[E5, 1], [G5, 1], [Fs5, 1]],
  [[A5, 2], [D5, 1]],
  [[Fs5, 1.5], [E5, 0.5], [Fs5, 1]],
  [[G5, 3]],
];

/** L'acord de cada compàs: el baix i les tres notes de l'acord (MIDI). */
const G = [43, 59, 62, 67];
const D = [38, 57, 62, 66];
const Am = [45, 57, 60, 64];
const Em = [40, 55, 59, 64];
const C = [36, 55, 60, 64];
const D7 = [38, 57, 60, 66];
export const CHORDS: readonly number[][] = [G, D, G, D, Am, Em, C, D7, G, Em, C, G, C, D, D7, G];

/** Temps per minut. */
export const TEMPO = 104;

/** La nadala, com a cançó. */
export const CAROL: Song = { id: 'nadala', melody: MELODY, chords: CHORDS, beats: 3, tempo: TEMPO, left: 'vals' };

const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);

let ctx: AudioContext | null = null;
let watching = false;

/** Manté el compàs i el volum del jugador mentre mira el tutorial. */
export function pauseForVideo(active: boolean) {
  watching = active;
  if (!ctx) return;
  if (watching || document.hidden) void ctx.suspend();
  else void ctx.resume();
}
let out: GainNode | null = null;
let timer: ReturnType<typeof setInterval> | null = null;
/** La cançó que sona. */
let song: Song | null = null;
/** El compàs que toca programar i quan comença (segons del context). */
let bar = 0;
let barAt = 0;
let onVisibility: (() => void) | null = null;
let onGesture: (() => void) | null = null;

/** Una nota de piano: tres harmònics amb un atac ràpid i una caiguda llarga. */
function piano(c: AudioContext, dest: AudioNode, midi: number, at: number, beats: number, gain: number, tempo = TEMPO) {
  const f = hz(midi);
  const len = Math.max(0.5, (beats * 60) / tempo + 0.6);
  // Les notes agudes s'apaguen abans, com en un piano.
  const decay = Math.max(0.6, 2.4 - (midi - 48) * 0.035);
  const env = c.createGain();
  env.gain.setValueAtTime(0.0001, at);
  env.gain.exponentialRampToValueAtTime(gain, at + 0.006);
  env.gain.exponentialRampToValueAtTime(gain * 0.45, at + 0.12);
  env.gain.exponentialRampToValueAtTime(0.0001, at + Math.min(len, decay));
  env.connect(dest);
  let remaining = 3;
  [
    [1, 1],
    [2, 0.35],
    [3, 0.12],
  ].forEach(([mult, g]) => {
    const o = c.createOscillator();
    o.type = mult === 1 ? 'triangle' : 'sine';
    o.frequency.value = f * mult!;
    o.detune.value = mult === 2 ? 3 : 0;
    const og = c.createGain();
    og.gain.value = g!;
    o.connect(og).connect(env);
    o.onended = () => {
      o.disconnect();
      og.disconnect();
      if (--remaining === 0) env.disconnect();
    };
    o.start(at);
    o.stop(at + Math.min(len, decay) + 0.05);
  });
}

/** Programa un compàs (melodia i mà esquerra) i torna quan comença el següent. */
export function scheduleBar(c: AudioContext, dest: AudioNode, tune: Song, index: number, at: number): number {
  const beat = 60 / tune.tempo;
  const n = index % tune.melody.length;
  // La segona volta, la melodia una octava amunt i més fluixa, com una caixa de música.
  const lift = Math.floor(index / tune.melody.length) % 2 === 1 ? 12 : 0;
  let t = at;
  for (const [midi, beats] of tune.melody[n]!) {
    if (midi !== null) piano(c, dest, midi + lift, t, beats, lift ? 0.16 : 0.22, tune.tempo);
    t += beats * beat;
  }
  const [bass, ...chord] = tune.chords[n % tune.chords.length]!;
  const play = (m: number, b: number, len: number, g: number) => piano(c, dest, m, at + b * beat, len, g, tune.tempo);
  if (tune.left === 'vals' || tune.beats === 3) {
    play(bass!, 0, 1, 0.2);
    for (let b = 1; b < tune.beats; b++) for (const m of chord) play(m, b, 0.8, 0.055);
  } else if (tune.left === 'passeig') {
    // Baix, acord, la quinta a baix, acord.
    play(bass!, 0, 1, 0.2);
    for (const m of chord) play(m, 1, 0.8, 0.05);
    play(bass! + 7, 2, 1, 0.16);
    for (const m of chord) play(m, 3, 0.8, 0.05);
  } else {
    // L'acord desgranat a corxeres, amunt i avall.
    play(bass!, 0, tune.beats, 0.18);
    const notes = [...chord, chord[1]!];
    for (let k = 1; k < tune.beats * 2; k++) play(notes[(k - 1) % notes.length]!, k / 2, 0.6, 0.06);
  }
  return at + tune.beats * beat;
}

/** Comença a sonar una cançó (si ja en sonava una altra, la canvia). Necessita un gest del jugador per sonar al navegador. */
export function startSong(tune: Song): void {
  if (typeof window === 'undefined') return;
  if (timer && song?.id === tune.id) return;
  if (timer) stopSong();
  song = tune;
  const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return;
  try {
    ctx = new Ctor();
  } catch {
    ctx = null;
    return;
  }
  const c = ctx;
  out = c.createGain();
  out.gain.setValueAtTime(0.0001, c.currentTime);
  out.gain.exponentialRampToValueAtTime(volumeGain(musicVolume()), c.currentTime + 1.5);
  // Un filtre suau i un eco curt, perquè soni com un piano en una sala.
  const tone = c.createBiquadFilter();
  tone.type = 'lowpass';
  tone.frequency.value = 3800;
  const echo = c.createDelay();
  echo.delayTime.value = 0.23;
  const back = c.createGain();
  back.gain.value = 0.22;
  out.connect(tone);
  tone.connect(c.destination);
  tone.connect(echo);
  echo.connect(back).connect(echo);
  back.connect(c.destination);
  bar = 0;
  barAt = c.currentTime + 0.3;
  const dest = out;
  timer = setInterval(() => {
    // Programa el que sonarà el proper segon i mig.
    while (barAt < c.currentTime + 1.5) {
      barAt = scheduleBar(c, dest, tune, bar, barAt);
      bar++;
      // Un compàs de silenci entre volta i volta.
      if (bar % tune.melody.length === 0) barAt += (tune.beats * 60) / tune.tempo;
    }
  }, 250);
  // Amb l'app amagada, la música s'atura on és.
  onVisibility = () => {
    if (!ctx) return;
    if (document.hidden || watching) void ctx.suspend();
    else void ctx.resume();
  };
  document.addEventListener('visibilitychange', onVisibility);
  // Si el navegador no la deixa sonar encara, en el primer toc.
  onGesture = () => {
    if (ctx?.state === 'suspended' && !watching && !document.hidden) void ctx.resume();
  };
  window.addEventListener('pointerdown', onGesture);
  if (watching) void c.suspend();
  else if (c.state === 'suspended') void c.resume();
}

/** Atura la música (s'apaga en mig segon). */
export function stopSong(): void {
  if (timer) clearInterval(timer);
  timer = null;
  song = null;
  if (onVisibility) document.removeEventListener('visibilitychange', onVisibility);
  if (onGesture) window.removeEventListener('pointerdown', onGesture);
  onVisibility = null;
  onGesture = null;
  const c = ctx;
  const g = out;
  ctx = null;
  out = null;
  if (!c) return;
  try {
    g?.gain.cancelScheduledValues(c.currentTime);
    g?.gain.setValueAtTime(Math.max(0.0001, g.gain.value), c.currentTime);
    g?.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + 0.5);
  } catch {
    // Res.
  }
  setTimeout(() => void c.close().catch(() => undefined), 600);
}

/** Comença a sonar la nadala. */
export const startCarol = () => startSong(CAROL);
/** Atura la música. */
export const stopCarol = () => stopSong();

/** Sona alguna cançó ara mateix? (per a les proves) */
export const carolPlaying = () => timer !== null;
/** Quina cançó sona (per a les proves). */
export const playingSong = () => (timer ? song?.id ?? null : null);
