/**
 * La música de Nadal de RemiCrack: una nadala de piano pròpia, en sol major i
 * a ritme de vals (3/4), que sona en bucle al camí i a les partides fins a
 * l'1 de gener. Es toca amb Web Audio (sense fitxers): cada nota és un piano
 * senzill (tres harmònics que s'apaguen a poc a poc), la mà dreta fa la
 * melodia i l'esquerra, el baix i l'acord del vals. Es pot silenciar (es
 * recorda a `remigi:remicrack:musica`).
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

/** Una nota: altura MIDI (o `null`, silenci) i durada en temps. */
type Note = [number | null, number];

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

const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);

let ctx: AudioContext | null = null;
let out: GainNode | null = null;
let timer: ReturnType<typeof setInterval> | null = null;
/** El compàs que toca programar i quan comença (segons del context). */
let bar = 0;
let barAt = 0;
let onVisibility: (() => void) | null = null;
let onGesture: (() => void) | null = null;

/** Una nota de piano: tres harmònics amb un atac ràpid i una caiguda llarga. */
function piano(c: AudioContext, dest: AudioNode, midi: number, at: number, beats: number, gain: number) {
  const f = hz(midi);
  const len = Math.max(0.5, (beats * 60) / TEMPO + 0.6);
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

/** Programa un compàs (melodia, baix i acord del vals) i torna quan comença el següent. */
function scheduleBar(c: AudioContext, dest: AudioNode, index: number, at: number): number {
  const beat = 60 / TEMPO;
  const n = index % MELODY.length;
  // La segona volta, la melodia una octava amunt i més fluixa, com una caixa de música.
  const lift = Math.floor(index / MELODY.length) % 2 === 1 ? 12 : 0;
  let t = at;
  for (const [midi, beats] of MELODY[n]!) {
    if (midi !== null) piano(c, dest, midi + lift, t, beats, lift ? 0.16 : 0.22);
    t += beats * beat;
  }
  const [bass, ...chord] = CHORDS[n]!;
  piano(c, dest, bass!, at, 1, 0.2);
  for (const b of [1, 2]) for (const m of chord) piano(c, dest, m, at + b * beat, 0.8, 0.055);
  return at + 3 * beat;
}

/** Comença a sonar la nadala (si no sona ja). Necessita un gest del jugador per sonar al navegador. */
export function startCarol(): void {
  if (typeof window === 'undefined' || timer) return;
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
  out.gain.exponentialRampToValueAtTime(0.5, c.currentTime + 1.5);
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
      barAt = scheduleBar(c, dest, bar, barAt);
      bar++;
      // Un compàs de silenci entre volta i volta.
      if (bar % MELODY.length === 0) barAt += (3 * 60) / TEMPO;
    }
  }, 250);
  // Amb l'app amagada, la música s'atura on és.
  onVisibility = () => {
    if (!ctx) return;
    if (document.hidden) void ctx.suspend();
    else void ctx.resume();
  };
  document.addEventListener('visibilitychange', onVisibility);
  // Si el navegador no la deixa sonar encara, en el primer toc.
  onGesture = () => {
    if (ctx?.state === 'suspended' && !document.hidden) void ctx.resume();
  };
  window.addEventListener('pointerdown', onGesture);
  if (c.state === 'suspended') void c.resume();
}

/** Atura la nadala (s'apaga en mig segon). */
export function stopCarol(): void {
  if (timer) clearInterval(timer);
  timer = null;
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

/** Sona la nadala ara mateix? (per a les proves) */
export const carolPlaying = () => timer !== null;
