/**
 * Els efectes sonors de RemiCrack, sintetitzats amb Web Audio (sense fitxers):
 * triar, intercanviar, rodar el dau, jugada no vàlida, el parpelleig del
 * motiu, el raig de cada línia, cada peça que esclata, els daus que exploten,
 * la creu, la cadena, les peces que cauen, la pista, les estrelles, guanyar i
 * perdre. Cada so es pot programar uns segons més tard (`at`, en segons des
 * d'ara) perquè vagi al compàs de l'animació.
 *
 * Les cadenes, la creu i les estrelles sonen amb làmines de marimba (`bar`)
 * dins d'una sala petita, la mateixa per a totes (`createHall`).
 *
 * A més, cada element té el seu so quan s'activa (`ELEMENT_SFX`, un per a
 * cada `ElementEvent` del motor), i hi ha sons per a l'entrada d'un element
 * nou, el canvi de tema del fons i els darrers moviments.
 */
import type { State } from './partida';
import { isLight } from './rendiment';
import type { ClearStep, ElementEvent } from './remicrack';

const SOUND_KEY = 'remigi:remicrack:so';

// Mantén la tria durant la sessió si el navegador bloqueja el desat.
let sessionSound: boolean | undefined;
let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let noise: AudioBuffer | null = null;
/** L'entrada de la sala: el que hi entra surt net pel mesclador i, a més, amb una mica de reverberació. */
let hall: GainNode | null = null;

export function soundOn(): boolean {
  if (sessionSound !== undefined) return sessionSound;
  try {
    return localStorage.getItem(SOUND_KEY) !== 'no';
  } catch {
    return true;
  }
}

export function setSoundOn(on: boolean): void {
  try {
    localStorage.setItem(SOUND_KEY, on ? 'si' : 'no');
    sessionSound = undefined;
  } catch {
    sessionSound = on;
  }
  if (!on) stopAll();
}

function audio(): AudioContext | null {
  if (!soundOn()) return null;
  if (!ctx) {
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    try {
      ctx = new Ctor();
    } catch {
      return null;
    }
    master = ctx.createGain();
    master.gain.value = 0.45;
    // Retalla els pics de les cadenes sense canviar el volum de la música.
    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -15;
    compressor.knee.value = 12;
    compressor.ratio.value = 5;
    compressor.attack.value = 0.003;
    compressor.release.value = 0.14;
    const warmth = ctx.createBiquadFilter();
    warmth.type = 'highshelf';
    warmth.frequency.value = 3600;
    warmth.gain.value = -3;
    master.connect(warmth).connect(compressor).connect(ctx.destination);
  }
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

/** Atura tot el que hi ha programat (en apagar el so o sortir). */
export function stopAll(): void {
  if (!ctx) return;
  const old = ctx;
  ctx = null;
  master = null;
  noise = null;
  hall = null;
  void old.close().catch(() => undefined);
}

function noiseBuffer(c: AudioContext): AudioBuffer {
  if (!noise) {
    noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  return noise;
}

interface ToneOptions {
  pan?: number;
  type?: OscillatorType;
  freq: number;
  /** Freqüència final (glissando). */
  to?: number;
  dur: number;
  gain?: number;
  at?: number;
}

type AudioTarget = { context: AudioContext; output: AudioNode };

function tone({ type = 'sine', freq, to, dur, gain = 0.3, at = 0, pan }: ToneOptions, target?: AudioTarget): void {
  const c = target?.context ?? audio();
  const out = target?.output ?? master;
  if (!c || !out) return;
  const t = c.currentTime + at;
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = type;
  // Suavitza els harmònics de les ones més aspres, també als sons dels elements.
  const bright = type === 'square' || type === 'sawtooth';
  const filter = bright ? c.createBiquadFilter() : null;
  if (filter) {
    filter.frequency.setValueAtTime(Math.min(12000, freq * 6), t);
    filter.frequency.exponentialRampToValueAtTime(Math.max(250, (to ?? freq) * 1.6), t + dur);
  }
  osc.frequency.setValueAtTime(freq, t);
  if (to) osc.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + 0.008);
  g.gain.exponentialRampToValueAtTime(gain * 0.32, t + dur * 0.36);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  if (filter) osc.connect(filter).connect(g);
  else osc.connect(g);
  const stereo = pan !== undefined && c.createStereoPanner ? c.createStereoPanner() : null;
  if (stereo && pan !== undefined) {
    stereo.pan.value = pan;
    g.connect(stereo).connect(out);
  } else g.connect(out);
  // El guany ja no ha de quedar connectat al mesclador quan el so acaba.
  osc.onended = () => {
    osc.disconnect();
    stereo?.disconnect();
    filter?.disconnect();
    g.disconnect();
  };
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

interface NoiseOptions {
  dur: number;
  /** Filtre: freqüència inicial i final. */
  from: number;
  to?: number;
  filter?: BiquadFilterType;
  gain?: number;
  at?: number;
}

function hiss({ dur, from, to, filter = 'bandpass', gain = 0.3, at = 0 }: NoiseOptions, target?: AudioTarget): void {
  const c = target?.context ?? audio();
  const out = target?.output ?? master;
  if (!c || !out) return;
  const t = c.currentTime + at;
  const src = c.createBufferSource();
  src.buffer = noiseBuffer(c);
  const f = c.createBiquadFilter();
  f.type = filter;
  f.frequency.setValueAtTime(from, t);
  if (to) f.frequency.exponentialRampToValueAtTime(to, t + dur);
  f.Q.value = filter === 'bandpass' ? 1.2 : 0.7;
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + 0.01);
  g.gain.exponentialRampToValueAtTime(gain * 0.32, t + dur * 0.36);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f).connect(g).connect(out);
  src.onended = () => {
    src.disconnect();
    f.disconnect();
    g.disconnect();
  };
  src.start(t, Math.random() * 0.5);
  src.stop(t + dur + 0.02);
}

/** Quant ressona la sala i quant se'n sent. */
const HALL_SECONDS = 0.7;
const HALL_WET = 0.8;

/**
 * Una sala petita, de fusta: el so net va directe a `output` i una còpia passa
 * per una reverberació curta, feta aquí mateix (soroll que s'apaga), sense
 * cap fitxer. N'hi ha una sola per a tots els sons. En mode lleuger no hi és:
 * la convolució és el que més costa de calcular.
 */
export function createHall(c: BaseAudioContext, output: AudioNode, reverb: boolean): GainNode {
  const input = c.createGain();
  input.connect(output);
  if (!reverb) return input;
  const n = Math.floor(c.sampleRate * HALL_SECONDS);
  const ir = c.createBuffer(2, n, c.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const data = ir.getChannelData(ch);
    // El primer rebot arriba al cap de 12 ms; després, cada cop més fluix i més fosc.
    let low = 0;
    for (let i = Math.floor(c.sampleRate * 0.012); i < n; i++) {
      const t = i / n;
      low += (Math.random() * 2 - 1 - low) * (0.75 - 0.55 * t);
      data[i] = low * (1 - t) ** 3.2;
    }
  }
  const convolver = c.createConvolver();
  convolver.buffer = ir;
  const wet = c.createGain();
  wet.gain.value = HALL_WET;
  input.connect(convolver).connect(wet).connect(output);
  return input;
}

/** On sonen les notes de percussió: a la sala. */
function inHall(target?: AudioTarget): AudioTarget | undefined {
  if (target) return target;
  const c = audio();
  if (!c || !master) return undefined;
  // La baixada automàtica a lleuger també s’aplica a una partida en curs.
  // El primer toc no ha de preparar la reverberació de tota la partida.
  if (isLight()) return { context: c, output: master };
  hall ??= createHall(c, master, true);
  return { context: c, output: hall };
}

/**
 * Una nota de marimba: la làmina (la fonamental, que ressona), el parcial
 * agut de la fusta (dues octaves amunt, que s'apaga de seguida) i, amb
 * `brill`, una campaneta a sobre.
 */
function bar(freq: number, { at = 0, gain = 0.12, dur = 0.34, pan, brill = 0 }: { at?: number; gain?: number; dur?: number; pan?: number; brill?: number } = {}, target?: AudioTarget): void {
  const out = inHall(target);
  if (!out) return;
  tone({ freq, dur, gain, at, pan }, out);
  tone({ freq: freq * 3.98, dur: dur * 0.26, gain: gain * 0.34, at, pan }, out);
  if (brill) tone({ freq: freq * 2.01, dur: dur * 1.3, gain: gain * brill, type: 'triangle', at: at + 0.004, pan }, out);
}

/** Unes quantes notes seguides (arpegi). */
function arp(freqs: readonly number[], { step = 0.06, dur = 0.16, gain = 0.1, type = 'triangle' as OscillatorType, at = 0 } = {}): void {
  freqs.forEach((freq, i) => tone({ freq, dur, gain, type, at: at + i * step }));
}

/** Unes quantes notes alhora (acord). */
function chord(freqs: readonly number[], { dur = 0.4, gain = 0.07, type = 'triangle' as OscillatorType, at = 0 } = {}): void {
  for (const freq of freqs) tone({ freq, dur, gain, type, at });
}

/* Do major: les notes que fan servir la cadena i les fanfàrries. */
const SCALE = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.51, 1567.98];

export const sfx = {
  /** Triar una peça. */
  select() {
    tone({ freq: 990, to: 740, dur: 0.085, gain: 0.11, type: 'triangle' });
  },
  /** Dues fitxes que s'intercanvien. */
  swap() {
    hiss({ dur: 0.22, from: 600, to: 2400, gain: 0.18 });
    tone({ freq: 330, to: 660, dur: 0.16, gain: 0.08, type: 'triangle' });
  },
  /** El dau que roda: uns quants cops secs, com sobre la taula. */
  roll() {
    for (let i = 0; i < 4; i++) {
      hiss({ dur: 0.04, from: 1800 + i * 300, filter: 'highpass', gain: 0.22 - i * 0.03, at: [0, 0.065, 0.12, 0.16][i]! });
      tone({ freq: 340 + i * 35, to: 175, dur: 0.085, gain: 0.14, type: 'triangle', at: [0, 0.065, 0.12, 0.16][i]! });
    }
  },
  /** Dos daus que xoquen. */
  clash() {
    hiss({ dur: 0.12, from: 2500, filter: 'highpass', gain: 0.22, at: 0.086 });
    tone({ freq: 390, to: 110, dur: 0.24, gain: 0.22, type: 'triangle', at: 0.086 });
  },
  /** Una jugada que no val. */
  refuse() {
    tone({ freq: 265, to: 190, dur: 0.12, gain: 0.16, type: 'triangle' });
    tone({ freq: 190, to: 133, dur: 0.14, gain: 0.14, type: 'triangle', at: 0.11 });
  },
  /** Cada parpelleig del motiu (més agut com més llarga és la cadena). */
  blink(chain: number, at: number) {
    tone({ freq: SCALE[Math.min(chain + 1, 8)]!, dur: 0.15, gain: 0.11, type: 'triangle', at });
  },
  /** La fila s'obre en estèreo. La columna cau i ressona al centre. */
  ray(at: number, axis: 'row' | 'column', die = false, target?: AudioTarget) {
    const playTone = (options: ToneOptions) => tone(options, target);
    const playHiss = (options: NoiseOptions) => hiss(options, target);
    const pitch = die ? 1.5 : 1;
    if (axis === 'row') {
      playHiss({ from: 600, to: 6500, dur: 0.34, gain: 0.21, at });
      playTone({ freq: 330 * pitch, to: 1320 * pitch, type: 'triangle', dur: 0.31, gain: 0.14, at });
      // Espurnes alternades a banda i banda, també recognoscibles en mono.
      playTone({ freq: 784 * pitch, dur: 0.24, gain: 0.105, pan: -0.5, at: at + 0.055 });
      playTone({ freq: 988 * pitch, dur: 0.26, gain: 0.09, pan: 0.55, at: at + 0.11 });
      playTone({ freq: 1318.51 * pitch, dur: 0.32, gain: 0.075, pan: -0.72, at: at + 0.165 });
      playTone({ freq: 1568 * pitch, dur: 0.33, gain: 0.06, pan: 0.78, at: at + 0.22 });
    } else {
      playHiss({ from: 4600, to: 280, dur: 0.34, gain: 0.18, at });
      playTone({ freq: 1046.5 * pitch, to: 131, type: 'triangle', dur: 0.32, gain: 0.15, at });
      playTone({ freq: 523.25 * pitch, to: 98, dur: 0.28, gain: 0.105, at: at + 0.055 });
      const hit = at + 0.19;
      playHiss({ from: 1350, to: 160, filter: 'lowpass', dur: 0.24, gain: 0.23, at: hit });
      playTone({ freq: 196, to: 65.4, dur: 0.37, gain: 0.24, at: hit });
      // Harmònic audible als altaveus petits.
      playTone({ freq: 392, to: 196, type: 'triangle', dur: 0.31, gain: 0.115, at: hit });
    }
  },
  /** Una peça que esclata: un «poc» rodó amb un espetec petit (cada una d'un to una mica diferent). */
  pop(at: number, index = 0) {
    const f = SCALE[index % 6]!;
    tone({ freq: f, to: f * 0.35, dur: 0.09, gain: 0.1, type: 'sine', at });
    tone({ freq: f * 2, to: f * 0.8, dur: 0.05, gain: 0.035, type: 'triangle', at });
    hiss({ dur: 0.05, from: 2600 + Math.random() * 1400, filter: 'highpass', gain: 0.05, at });
  },
  /** Un dau que explota: un cop sord de baix, l'esclat i uns quants trossos que cauen. */
  boom(at: number) {
    hiss({ dur: 0.65, from: 1100, to: 70, filter: 'lowpass', gain: 0.5, at });
    tone({ freq: 185, to: 48, dur: 0.6, gain: 0.42, at });
    tone({ freq: 98, to: 42, dur: 0.45, gain: 0.3, type: 'triangle', at });
    for (let i = 0; i < 3; i++) hiss({ dur: 0.03, from: 2400 + i * 700, filter: 'highpass', gain: 0.08, at: at + 0.16 + i * 0.09 });
  },
  /** Una bombeta que esclata: el vidre que es trenca, una ona de llum que s'obre i el cop que trenca les veïnes. */
  bulb(at: number) {
    for (let i = 0; i < 5; i++)
      hiss({ dur: 0.04, from: 5200 + ((i * 1300) % 3000), filter: 'highpass', gain: 0.13 - i * 0.015, at: at + i * 0.028 });
    tone({ freq: 2793.83, dur: 0.22, gain: 0.05, type: 'sine', at });
    tone({ freq: 3729.31, dur: 0.18, gain: 0.03, type: 'sine', at: at + 0.03 });
    tone({ freq: 440, to: 1760, dur: 0.32, gain: 0.07, type: 'triangle', at: at + 0.06 });
    hiss({ dur: 0.6, from: 1600, to: 90, filter: 'lowpass', gain: 0.42, at: at + 0.1 });
    tone({ freq: 110, to: 40, dur: 0.5, gain: 0.32, at: at + 0.1 });
  },
  /** Una llufa que s'enganxa: el paper que es despenja amb un fregadís, i la tonada de burla (sol-mi-la-sol-mi). */
  llufa(at: number) {
    hiss({ dur: 0.18, from: 2600, to: 5200, filter: 'bandpass', gain: 0.16, at });
    hiss({ dur: 0.12, from: 4800, to: 2400, filter: 'bandpass', gain: 0.1, at: at + 0.16 });
    arp([783.99, 659.25, 880, 783.99, 659.25], { step: 0.11, dur: 0.16, gain: 0.07, type: 'triangle', at: at + 0.12 });
    tone({ freq: 196, to: 98, dur: 0.25, gain: 0.12, at: at + 0.05 });
  },
  /** La creu (escala i trio que es creuen): l'acord obert, d'una banda a l'altra. */
  cross(at: number, target?: AudioTarget) {
    for (const [i, f] of [523.25, 659.25, 783.99, 1046.5].entries()) bar(f, { at: at + i * 0.03, gain: 0.105, dur: 0.5, pan: -0.45 + i * 0.3, brill: i === 3 ? 0.4 : 0 }, target);
  },
  /** Una cadena: una escala de marimba que puja amb cada pas, d'esquerra a dreta; a partir del tercer, amb un baix. */
  chain(chain: number, at: number, target?: AudioTarget) {
    const base = Math.min(chain - 1, SCALE.length - 3);
    for (let i = 0; i < 3; i++) bar(SCALE[base + i]!, { at: at + i * 0.07, gain: 0.095, dur: 0.3 + i * 0.05, pan: -0.4 + i * 0.4, brill: i === 2 ? 0.45 : 0 }, target);
    if (chain >= 3) tone({ freq: SCALE[base]! / 4, dur: 0.36, gain: Math.min(0.1, 0.04 + chain * 0.01), type: 'triangle', at }, inHall(target));
  },
  /** Les peces noves que cauen i toquen a lloc. */
  land(at: number) {
    tone({ freq: 240, to: 120, dur: 0.12, gain: 0.18, at });
    hiss({ dur: 0.06, from: 850, filter: 'lowpass', gain: 0.12, at });
  },
  /** Els punts que se sumen. */
  score(at: number) {
    tone({ freq: 659.25, dur: 0.19, gain: 0.065, at });
    tone({ freq: 1318.51, dur: 0.08, gain: 0.08, type: 'triangle', at });
    tone({ freq: 1567.98, dur: 0.12, gain: 0.08, type: 'triangle', at: at + 0.06 });
  },
  /** Demanar una pista. */
  hint() {
    tone({ freq: 880, to: 987.77, dur: 0.25, gain: 0.12 });
    tone({ freq: 1318.51, dur: 0.35, gain: 0.12, at: 0.12 });
  },
  /** Una estrella nova (1, 2 o 3). */
  star(stars: number, at = 0) {
    for (let i = 0; i < stars; i++) bar(SCALE[4 + i]!, { at: at + i * 0.09, gain: 0.11, dur: 0.38, brill: 0.5 });
    hiss({ dur: 0.3, from: 6000, filter: 'highpass', gain: 0.06, at });
  },
  start() {
    for (const [i, f] of [523.25, 659.25, 783.99].entries()) tone({ freq: f, dur: 0.18, gain: 0.12, type: 'triangle', at: i * 0.08 });
  },
  /** Cada moviment sobrant que es converteix en punts. */
  bonus(count: number) {
    for (let i = 0; i < Math.min(count, 20); i++) tone({ freq: SCALE[i % SCALE.length]!, dur: 0.06, gain: 0.08, type: 'square', at: 0.5 + i * 0.07 });
  },
  win(stars: number) {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51];
    notes.forEach((f, i) => tone({ freq: f, dur: 0.3, gain: 0.14, type: 'triangle', at: i * 0.11 }));
    // Al compàs de les estrelles del final, que surten com les dels jeroglífics (0,15 s + 0,22 s cadascuna).
    for (let i = 0; i < stars; i++) sfx.star(i + 1, 0.15 + i * 0.22);
  },
  lose() {
    [523.25, 466.16, 415.3, 349.23].forEach((f, i) => tone({ freq: f, dur: 0.35, gain: 0.13, type: 'triangle', at: i * 0.2 }));
  },
};

/**
 * El so de cada element quan s'activa. Tots són curts (menys de mig segon) i
 * diferents de timbre i de forma: els que ajuden, brillants i cap amunt; els
 * obstacles, sords o metàl·lics; les caselles, amb un caràcter propi.
 */
export const ELEMENT_SFX: Record<ElementEvent, (at: number) => void> = {
  // Peces que ajuden.
  comodi: (at) => {
    arp([1046.5, 1318.51, 1567.98, 2093], { step: 0.045, dur: 0.18, gain: 0.08, at });
    hiss({ dur: 0.35, from: 7000, filter: 'highpass', gain: 0.05, at: at + 0.05 });
  },
  bomba: (at) => {
    hiss({ dur: 0.7, from: 1200, to: 60, filter: 'lowpass', gain: 0.55, at });
    tone({ freq: 90, to: 30, dur: 0.6, gain: 0.45, at });
    for (let i = 0; i < 4; i++) hiss({ dur: 0.03, from: 3000, filter: 'highpass', gain: 0.12, at: at + 0.12 + i * 0.07 });
  },
  fletxa: (at) => {
    hiss({ dur: 0.25, from: 400, to: 6000, gain: 0.2, at });
    tone({ freq: 1760, to: 2637, dur: 0.12, gain: 0.07, type: 'sine', at: at + 0.18 });
  },
  llamp: (at) => {
    for (let i = 0; i < 6; i++) tone({ freq: 300 + ((i * 337) % 900), dur: 0.035, gain: 0.09, type: 'square', at: at + i * 0.03 });
    hiss({ dur: 0.3, from: 5000, filter: 'highpass', gain: 0.2, at });
  },
  numero: (at) => {
    tone({ freq: 1318.51, dur: 0.6, gain: 0.1, type: 'sine', at });
    tone({ freq: 2637, dur: 0.4, gain: 0.04, type: 'sine', at });
    tone({ freq: 1975.53, dur: 0.6, gain: 0.08, type: 'sine', at: at + 0.12 });
  },
  pinzell: (at) => {
    hiss({ dur: 0.35, from: 900, to: 3200, gain: 0.16, at });
    tone({ freq: 523.25, to: 784, dur: 0.3, gain: 0.06, type: 'triangle', at });
  },
  remoli: (at) => {
    tone({ freq: 300, to: 1100, dur: 0.22, gain: 0.08, type: 'sine', at });
    tone({ freq: 1100, to: 260, dur: 0.24, gain: 0.08, type: 'sine', at: at + 0.2 });
    hiss({ dur: 0.45, from: 600, to: 2400, gain: 0.08, at });
  },
  doble: (at) => {
    tone({ freq: 1567.98, dur: 0.07, gain: 0.1, type: 'square', at });
    tone({ freq: 2093, dur: 0.25, gain: 0.1, type: 'square', at: at + 0.08 });
    tone({ freq: 4186, dur: 0.3, gain: 0.03, type: 'sine', at: at + 0.08 });
  },
  trucat: (at) => {
    tone({ freq: 110, to: 45, dur: 0.35, gain: 0.35, at });
    tone({ freq: 400, to: 1600, dur: 0.3, gain: 0.07, type: 'sawtooth', at: at + 0.05 });
    tone({ freq: 400, to: 1200, dur: 0.3, gain: 0.07, type: 'sawtooth', at: at + 0.12 });
  },
  ou: (at) => {
    for (let i = 0; i < 3; i++) hiss({ dur: 0.025, from: 4000 + i * 900, filter: 'highpass', gain: 0.16, at: at + i * 0.045 });
  },
  'ou-obert': (at) => {
    ELEMENT_SFX.ou(at);
    tone({ freq: 1400, to: 2100, dur: 0.09, gain: 0.08, type: 'sine', at: at + 0.16 });
    tone({ freq: 1600, to: 2400, dur: 0.11, gain: 0.08, type: 'sine', at: at + 0.28 });
  },
  // Obstacles.
  bloc: (at) => {
    hiss({ dur: 0.5, from: 700, to: 90, filter: 'lowpass', gain: 0.4, at });
    tone({ freq: 75, to: 50, dur: 0.3, gain: 0.25, type: 'square', at });
  },
  caixa: (at) => {
    hiss({ dur: 0.25, from: 1500, to: 300, filter: 'lowpass', gain: 0.35, at });
    tone({ freq: 170, to: 85, dur: 0.18, gain: 0.2, type: 'triangle', at });
  },
  caixa2: (at) => {
    tone({ freq: 210, dur: 0.06, gain: 0.2, type: 'triangle', at });
    tone({ freq: 190, dur: 0.07, gain: 0.18, type: 'triangle', at: at + 0.09 });
  },
  gel: (at) => {
    hiss({ dur: 0.12, from: 6000, filter: 'highpass', gain: 0.25, at });
    tone({ freq: 2489, to: 1800, dur: 0.25, gain: 0.07, type: 'sine', at });
    tone({ freq: 3322, dur: 0.15, gain: 0.04, type: 'sine', at: at + 0.04 });
  },
  cadena: (at) => {
    tone({ freq: 233, dur: 0.12, gain: 0.12, type: 'square', at });
    tone({ freq: 349, dur: 0.1, gain: 0.08, type: 'square', at: at + 0.06 });
    hiss({ dur: 0.15, from: 4500, filter: 'highpass', gain: 0.14, at });
  },
  molsa: (at) => {
    tone({ freq: 260, to: 110, dur: 0.18, gain: 0.16, type: 'sine', at });
    hiss({ dur: 0.18, from: 500, filter: 'lowpass', gain: 0.18, at });
  },
  'molsa-creix': (at) => {
    tone({ freq: 130, to: 210, dur: 0.3, gain: 0.12, type: 'sine', at });
    tone({ freq: 160, to: 260, dur: 0.25, gain: 0.08, type: 'sine', at: at + 0.12 });
  },
  teranyina: (at) => {
    hiss({ dur: 0.22, from: 3500, to: 700, gain: 0.2, at });
    tone({ freq: 900, to: 600, dur: 0.12, gain: 0.04, type: 'sawtooth', at });
  },
  compte: (at) => {
    tone({ freq: 1500, dur: 0.03, gain: 0.06, type: 'square', at });
  },
  'compte-esclata': (at) => {
    for (let i = 0; i < 3; i++) {
      tone({ freq: 988, dur: 0.08, gain: 0.1, type: 'square', at: at + i * 0.16 });
      tone({ freq: 740, dur: 0.08, gain: 0.1, type: 'square', at: at + i * 0.16 + 0.08 });
    }
    hiss({ dur: 0.5, from: 900, to: 80, filter: 'lowpass', gain: 0.45, at: at + 0.48 });
  },
  tapada: (at) => {
    tone({ freq: 392, to: 880, dur: 0.18, gain: 0.08, type: 'sine', at });
    hiss({ dur: 0.15, from: 6000, filter: 'highpass', gain: 0.05, at: at + 0.1 });
  },
  camaleo: (at) => {
    tone({ freq: 480, to: 720, dur: 0.12, gain: 0.05, type: 'sine', at });
    tone({ freq: 720, to: 540, dur: 0.12, gain: 0.05, type: 'sine', at: at + 0.12 });
  },
  // Caselles.
  daurada: (at) => {
    chord([1318.51, 1661.22, 1975.53], { dur: 0.5, gain: 0.05, at });
    hiss({ dur: 0.4, from: 8000, filter: 'highpass', gain: 0.05, at });
  },
  bruta: (at) => {
    tone({ freq: 1700, to: 2500, dur: 0.08, gain: 0.07, type: 'sine', at });
    tone({ freq: 1900, to: 2700, dur: 0.08, gain: 0.07, type: 'sine', at: at + 0.09 });
    hiss({ dur: 0.18, from: 2500, gain: 0.08, at });
  },
  mirall: (at) => {
    for (let i = 0; i < 3; i++) tone({ freq: 2093, dur: 0.18, gain: 0.08 / (i + 1), type: 'sine', at: at + i * 0.11 });
    tone({ freq: 3136, dur: 0.16, gain: 0.04, type: 'sine', at });
  },
  portal: (at) => {
    tone({ freq: 180, to: 1500, dur: 0.3, gain: 0.08, type: 'sine', at });
    tone({ freq: 1500, to: 180, dur: 0.3, gain: 0.08, type: 'sine', at: at + 0.08 });
    hiss({ dur: 0.35, from: 300, to: 4000, gain: 0.08, at });
  },
  cinta: (at) => {
    for (let i = 0; i < 3; i++) tone({ freq: 140, dur: 0.035, gain: 0.12, type: 'square', at: at + i * 0.07 });
    hiss({ dur: 0.22, from: 300, filter: 'lowpass', gain: 0.1, at });
  },
  font: (at) => {
    for (let i = 0; i < 3; i++) tone({ freq: 320 + i * 120, to: 900 + i * 200, dur: 0.07, gain: 0.08, type: 'sine', at: at + i * 0.08 });
    for (let i = 0; i < 3; i++) hiss({ dur: 0.04, from: 2000 + i * 400, filter: 'highpass', gain: 0.14, at: at + 0.28 + i * 0.07 });
  },
  // Objectius.
  clepsidra: (at) => {
    hiss({ dur: 0.45, from: 5000, filter: 'highpass', gain: 0.06, at });
    arp([1046.5, 1567.98], { step: 0.14, dur: 0.3, gain: 0.09, type: 'sine', at: at + 0.1 });
  },
  gerro: (at) => {
    tone({ freq: 2793, dur: 0.12, gain: 0.07, type: 'sine', at });
    arp([783.99, 987.77, 1174.66, 1567.98], { step: 0.08, dur: 0.22, gain: 0.1, at: at + 0.1 });
  },
  clau: (at) => {
    for (let i = 0; i < 5; i++) tone({ freq: 3000 + ((i * 523) % 1500), dur: 0.03, gain: 0.06, type: 'square', at: at + i * 0.04 });
    tone({ freq: 196, dur: 0.12, gain: 0.15, type: 'square', at: at + 0.25 });
    arp([1046.5, 1318.51, 1567.98], { step: 0.07, dur: 0.2, gain: 0.08, at: at + 0.32 });
  },
  cofre: (at) => {
    tone({ freq: 300, dur: 0.05, gain: 0.12, type: 'square', at });
    hiss({ dur: 0.08, from: 2500, filter: 'highpass', gain: 0.14, at: at + 0.03 });
  },
  'cofre-obert': (at) => {
    tone({ freq: 110, to: 190, dur: 0.35, gain: 0.08, type: 'sawtooth', at });
    arp([1046.5, 1318.51, 1567.98, 2093, 2637], { step: 0.06, dur: 0.2, gain: 0.08, at: at + 0.3 });
  },
  // Nadal.
  bombeta: (at) => {
    // Un dring de vidre i una llum que s'encén.
    tone({ freq: 2349.32, dur: 0.25, gain: 0.07, type: 'sine', at });
    tone({ freq: 3135.96, dur: 0.3, gain: 0.04, type: 'sine', at: at + 0.04 });
    tone({ freq: 1174.66, to: 1567.98, dur: 0.18, gain: 0.05, type: 'triangle', at: at + 0.06 });
  },
  estrella: (at) => {
    // Cascavells i un acord gran que s'obre: tot el tauler esclata.
    for (let i = 0; i < 10; i++) hiss({ dur: 0.04, from: 6000 + (i % 3) * 1200, filter: 'highpass', gain: 0.1, at: at + i * 0.06 });
    hiss({ dur: 1.1, from: 1500, to: 60, filter: 'lowpass', gain: 0.45, at: at + 0.1 });
    tone({ freq: 98, to: 40, dur: 0.9, gain: 0.35, at: at + 0.1 });
    arp([783.99, 987.77, 1174.66, 1567.98, 1975.53, 2349.32], { step: 0.07, dur: 0.4, gain: 0.08, at: at + 0.2 });
    chord([392, 493.88, 587.33, 783.99], { dur: 1.4, gain: 0.05, at: at + 0.5 });
  },
  // Gener.
  llufa: (at) => {
    // Paper que es retalla: dues tisorades.
    for (let i = 0; i < 2; i++) hiss({ dur: 0.05, from: 5000, filter: 'highpass', gain: 0.12, at: at + i * 0.09 });
  },
  tortell: (at) => {
    // Una fanfàrria de Reis (trompetes en sol major), el tauler que esclata i l'acord que s'obre.
    arp([392, 493.88, 587.33, 783.99], { step: 0.11, dur: 0.22, gain: 0.09, type: 'square', at });
    tone({ freq: 783.99, dur: 0.5, gain: 0.08, type: 'square', at: at + 0.46 });
    hiss({ dur: 1.1, from: 1500, to: 60, filter: 'lowpass', gain: 0.45, at: at + 0.3 });
    tone({ freq: 98, to: 40, dur: 0.9, gain: 0.35, at: at + 0.3 });
    for (let i = 0; i < 8; i++) hiss({ dur: 0.04, from: 6500 + (i % 3) * 1000, filter: 'highpass', gain: 0.08, at: at + 0.5 + i * 0.06 });
    chord([392, 493.88, 587.33, 783.99], { dur: 1.4, gain: 0.05, at: at + 0.7 });
  },
  // Febrer.
  confeti: (at) => {
    // Confeti que s'escampa: un esclat de paper i una xiulada de festa.
    for (let i = 0; i < 5; i++) hiss({ dur: 0.04, from: 5500 + (i % 2) * 1500, filter: 'highpass', gain: 0.1, at: at + i * 0.05 });
    tone({ freq: 1318.51, to: 1760, dur: 0.18, gain: 0.05, type: 'triangle', at: at + 0.05 });
  },
  cor: (at) => {
    // El cor que esclata: dos batecs, el tauler que esclata i un acord dolç de fa major.
    tone({ freq: 110, to: 70, dur: 0.14, gain: 0.35, at });
    tone({ freq: 110, to: 70, dur: 0.14, gain: 0.3, at: at + 0.2 });
    hiss({ dur: 1.1, from: 1500, to: 60, filter: 'lowpass', gain: 0.4, at: at + 0.4 });
    arp([698.46, 880, 1046.5, 1396.91], { step: 0.09, dur: 0.4, gain: 0.06, type: 'triangle', at: at + 0.45 });
    chord([349.23, 440, 523.25, 698.46], { dur: 1.4, gain: 0.05, at: at + 0.8 });
  },
  ninot: (at) => {
    // El ninot rep un cop: un cruixit tou de neu.
    hiss({ dur: 0.18, from: 2600, to: 700, filter: 'lowpass', gain: 0.24, at });
    tone({ freq: 330, to: 220, dur: 0.14, gain: 0.06, type: 'triangle', at });
  },
  'ninot-fos': (at) => {
    // El ninot es fon: una caiguda de neu i un acord que baixa.
    hiss({ dur: 0.5, from: 3000, to: 300, filter: 'lowpass', gain: 0.3, at });
    arp([783.99, 659.25, 523.25, 392], { step: 0.08, dur: 0.25, gain: 0.07, type: 'triangle', at: at + 0.05 });
  },
  'ninot-tira': (at) => {
    // La bola de neu que vola i esclata.
    tone({ freq: 900, to: 300, dur: 0.25, gain: 0.05, type: 'sine', at });
    hiss({ dur: 0.2, from: 4000, to: 1200, filter: 'lowpass', gain: 0.25, at: at + 0.22 });
  },
  pala: (at) => {
    // La pala que rasca la neu: dos fregadissos.
    hiss({ dur: 0.22, from: 1200, to: 3200, filter: 'bandpass', gain: 0.22, at });
    hiss({ dur: 0.22, from: 1400, to: 3600, filter: 'bandpass', gain: 0.18, at: at + 0.24 });
  },
  festa: (at) => {
    // La festa: campanetes i un acord major que s'obre.
    arp([1046.5, 1318.51, 1567.98, 2093], { step: 0.07, dur: 0.35, gain: 0.07, type: 'triangle', at });
    chord([523.25, 659.25, 783.99], { dur: 0.9, gain: 0.05, at: at + 0.25 });
    for (let i = 0; i < 6; i++) hiss({ dur: 0.03, from: 6500, filter: 'highpass', gain: 0.06, at: at + 0.1 + i * 0.07 });
  },
  neu: (at) => {
    // Neu que s'esmicola: un fregadís suau i tou.
    hiss({ dur: 0.28, from: 3500, to: 900, filter: 'lowpass', gain: 0.22, at });
    hiss({ dur: 0.12, from: 6000, filter: 'highpass', gain: 0.05, at: at + 0.05 });
  },
  glac: (at) => {
    // Glaç que s'esquerda: un cruixit sec i un dring fred.
    hiss({ dur: 0.08, from: 5000, filter: 'highpass', gain: 0.3, at });
    tone({ freq: 2637, to: 1975.53, dur: 0.22, gain: 0.05, type: 'triangle', at: at + 0.02 });
    tone({ freq: 3951.07, dur: 0.18, gain: 0.03, type: 'sine', at: at + 0.06 });
  },
  bassal: (at) => {
    // Un bassal que esquitxa: una gota grossa i el xipolleig.
    tone({ freq: 880, to: 1760, dur: 0.09, gain: 0.08, type: 'sine', at });
    hiss({ dur: 0.22, from: 2400, to: 700, filter: 'lowpass', gain: 0.16, at: at + 0.03 });
  },
  boira: (at) => {
    // La boira que s'esvaeix: un buf llarg i suau.
    hiss({ dur: 0.5, from: 1200, to: 3000, filter: 'lowpass', gain: 0.12, at });
  },
  sorra: (at) => {
    // La sorra que s'escola: un fregadís granulat.
    for (let i = 0; i < 4; i++) hiss({ dur: 0.05, from: 4200, filter: 'highpass', gain: 0.12, at: at + i * 0.045 });
  },
  fulles: (at) => {
    // Fulles seques que cruixen.
    hiss({ dur: 0.06, from: 5200, filter: 'highpass', gain: 0.18, at });
    hiss({ dur: 0.18, from: 3000, to: 1500, filter: 'bandpass', gain: 0.1, at: at + 0.04 });
  },
  martell: (at) => {
    tone({ freq: 140, to: 55, dur: 0.22, gain: 0.4, type: 'square', at });
    hiss({ dur: 0.2, from: 2500, to: 300, filter: 'lowpass', gain: 0.35, at });
  },
};

/** Com a molt, tants sons d'element en un mateix pas (perquè no se saturi). */
export const MAX_ELEMENT_SOUNDS = 4;

/** Els sons dels elements d'un pas, un rere l'altre (0,08 s), a partir de `at`. */
export function playElements(events: readonly ElementEvent[] | undefined, at = 0): void {
  if (!events?.length) return;
  [...new Set(events)].slice(0, MAX_ELEMENT_SOUNDS).forEach((e, i) => ELEMENT_SFX[e](at + i * 0.08));
}

/** Sons de la partida que no són d'un element. */
export const sfxMore = {
  /** L'entrada d'un nivell que estrena un element: una petita fanfàrria. */
  novetat() {
    arp([783.99, 1046.5, 1318.51, 1567.98, 2093], { step: 0.07, dur: 0.22, gain: 0.09, at: 0.25 });
    chord([1046.5, 1318.51, 1567.98], { dur: 0.6, gain: 0.04, at: 0.6 });
  },
  /** Un tema de fons nou (cada 10 nivells): un acord que s'obre. */
  tema() {
    chord([261.63, 392, 523.25], { dur: 1.2, gain: 0.05, type: 'sine' });
    arp([659.25, 783.99, 1046.5], { step: 0.15, dur: 0.5, gain: 0.05, type: 'sine', at: 0.2 });
  },
  /** Una ajuda que es fa servir (o +3 moviments). */
  ajuda() {
    arp([659.25, 880, 1174.66], { step: 0.06, dur: 0.18, gain: 0.09 });
  },
  /** El regal del dia o una ajuda guanyada. */
  regal() {
    for (let i = 0; i < 6; i++) hiss({ dur: 0.04, from: 7000, filter: 'highpass', gain: 0.08, at: i * 0.08 });
    arp([1046.5, 1318.51, 1567.98, 2093], { step: 0.09, dur: 0.3, gain: 0.08, at: 0.1 });
  },
  /** Queden pocs moviments (3, 2, 1): un batec. */
  alerta(left: number) {
    tone({ freq: 195 + (3 - left) * 35, to: 104, dur: 0.1, gain: 0.18, at: 0 });
    tone({ freq: 195 + (3 - left) * 35, to: 104, dur: 0.12, gain: 0.14, at: 0.14 });
  },
};

// Una veu per grup d'impactes. Els daus i els efectes de temporada tenen
// veu pròpia fins i tot quan la resta de sons del pas ja han omplert el límit.
export function playClear(
  state: Pick<State, 'clearing' | 'lines' | 'blasts' | 'burstKind' | 'burstAt'> & Partial<Pick<State, 'impacts'>>,
  step: Pick<ClearStep, 'diceAt' | 'events' | 'construction'>,
  growMs: number,
) {
  const dice = new Set(step.diceAt.map(p => p.row + ',' + p.col));
  let lastPop = -Infinity, lastDie = -Infinity, index = 0;
  for (const [k, ms] of [...state.clearing].sort((a, b) => a[1] - b[1])) {
    if (dice.has(k)) {
      if (ms - lastDie < 85) continue;
      lastDie = ms;
      sfx.boom(ms / 1000);
    } else if (ms - lastPop >= 40) {
      // Alterna els timbres existents segons l’origen de la línia.
      if (lastPop === -Infinity) index = Number(k.split(',')[1] ?? 0) % 6;
      lastPop = ms;
      sfx.pop(ms / 1000, index++);
    }
  }
  // Agrupa només els raigs gairebé simultanis del mateix eix. Una creu conserva tots dos sons.
  const lastRay = { row: -Infinity, column: -Infinity };
  for (const line of [...state.lines].sort((a, b) => a.delay - b.delay)) {
    const axis = line.id[0] === 'r' ? 'row' : 'column';
    if (line.delay - lastRay[axis] < 80) continue;
    lastRay[axis] = line.delay;
    sfx.ray(line.delay / 1000, axis, line.byDie);
  }
  if (step.construction) sfx.cross(0);
  const own = new Set<ElementEvent>();
  const last = new Map<ElementEvent, number>();
  for (const b of [...state.blasts].sort((a, b) => a.delay - b.delay)) {
    const kind = b.kind ?? 'bombeta';
    own.add(kind);
    if (b.delay - (last.get(kind) ?? -Infinity) < 90) continue;
    last.set(kind, b.delay);
    (kind === 'llufa' ? sfx.llufa : kind === 'confeti' ? ELEMENT_SFX.confeti : sfx.bulb)(b.delay / 1000);
  }
  if (state.burstKind) {
    own.add(state.burstKind);
    const at = (state.burstAt ?? 0) / 1000;
    ELEMENT_SFX[state.burstKind](at);
    const peak = at + growMs / 1000;
    tone({ freq: 230, to: 52, dur: 0.55, gain: 0.32, at: peak });
    arp([1568, 1976, 2349, 3136], { at: peak, step: 0.065, dur: 0.42, gain: 0.045, type: 'sine' });
  }
  // El raig no sempre toca la primera peça en començar el pas.
  const touches = [...(state.impacts?.values() ?? []), ...state.clearing.values()];
  const first = touches.length ? Math.min(...touches) : 0;
  playElements(step.events?.filter(e => !own.has(e)), Math.max(50, first) / 1000);
}
