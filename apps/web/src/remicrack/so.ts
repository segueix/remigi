/**
 * Els efectes sonors de RemiCrack, sintetitzats amb Web Audio (sense fitxers):
 * triar, intercanviar, rodar el dau, jugada no vàlida, el parpelleig del
 * motiu, el raig de cada línia, cada peça que esclata, els daus que exploten,
 * la creu, la cadena, les peces que cauen, la pista, les estrelles, guanyar i
 * perdre. Cada so es pot programar uns segons més tard (`at`, en segons des
 * d'ara) perquè vagi al compàs de l'animació.
 */

const SOUND_KEY = 'remigi:remicrack:so';

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let noise: AudioBuffer | null = null;

export function soundOn(): boolean {
  try {
    return localStorage.getItem(SOUND_KEY) !== 'no';
  } catch {
    return true;
  }
}

export function setSoundOn(on: boolean): void {
  try {
    localStorage.setItem(SOUND_KEY, on ? 'si' : 'no');
  } catch {
    // Res.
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
    master.connect(ctx.destination);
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
  void old.close().catch(() => undefined);
}

function noiseBuffer(c: AudioContext): AudioBuffer {
  if (!noise) {
    noise = c.createBuffer(1, c.sampleRate, c.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  return noise;
}

interface ToneOptions {
  type?: OscillatorType;
  freq: number;
  /** Freqüència final (glissando). */
  to?: number;
  dur: number;
  gain?: number;
  at?: number;
}

function tone({ type = 'sine', freq, to, dur, gain = 0.3, at = 0 }: ToneOptions): void {
  const c = audio();
  if (!c || !master) return;
  const t = c.currentTime + at;
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (to) osc.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g).connect(master);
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

function hiss({ dur, from, to, filter = 'bandpass', gain = 0.3, at = 0 }: NoiseOptions): void {
  const c = audio();
  if (!c || !master) return;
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
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f).connect(g).connect(master);
  src.start(t, Math.random() * 0.5);
  src.stop(t + dur + 0.02);
}

/* Do major: les notes que fan servir la cadena i les fanfàrries. */
const SCALE = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.51, 1567.98];

export const sfx = {
  /** Triar una peça. */
  select() {
    tone({ freq: 880, dur: 0.05, gain: 0.15, type: 'triangle' });
  },
  /** Dues fitxes que s'intercanvien. */
  swap() {
    hiss({ dur: 0.22, from: 600, to: 2400, gain: 0.18 });
    tone({ freq: 420, to: 620, dur: 0.16, gain: 0.08, type: 'triangle' });
  },
  /** El dau que roda: uns quants cops secs, com sobre la taula. */
  roll() {
    for (let i = 0; i < 4; i++) {
      hiss({ dur: 0.04, from: 1800 + i * 300, filter: 'highpass', gain: 0.22 - i * 0.03, at: i * 0.075 });
      tone({ freq: 190 + i * 25, dur: 0.05, gain: 0.12, type: 'square', at: i * 0.075 });
    }
  },
  /** Dos daus que xoquen. */
  clash() {
    hiss({ dur: 0.12, from: 2500, filter: 'highpass', gain: 0.3 });
    tone({ freq: 300, to: 140, dur: 0.18, gain: 0.2, type: 'square' });
  },
  /** Una jugada que no val. */
  refuse() {
    tone({ freq: 140, dur: 0.12, gain: 0.16, type: 'square' });
    tone({ freq: 118, dur: 0.14, gain: 0.16, type: 'square', at: 0.11 });
  },
  /** Cada parpelleig del motiu (més agut com més llarga és la cadena). */
  blink(chain: number, at: number) {
    tone({ freq: 660 * 2 ** ((chain - 1) / 6), dur: 0.09, gain: 0.16, type: 'square', at });
  },
  /** El raig que recorre una fila o una columna. */
  ray(at: number) {
    tone({ freq: 300, to: 1400, dur: 0.42, gain: 0.1, type: 'sawtooth', at });
    hiss({ dur: 0.42, from: 800, to: 5000, gain: 0.12, at });
  },
  /** Una peça que esclata. */
  pop(at: number) {
    tone({ freq: 500 + Math.random() * 500, to: 180, dur: 0.07, gain: 0.09, type: 'triangle', at });
  },
  /** Un dau que explota. */
  boom(at: number) {
    hiss({ dur: 0.55, from: 900, to: 80, filter: 'lowpass', gain: 0.5, at });
    tone({ freq: 120, to: 38, dur: 0.5, gain: 0.4, at });
  },
  /** La creu (escala i trio que es creuen). */
  cross(at: number) {
    for (const [i, f] of [523.25, 659.25, 783.99, 1046.5].entries()) tone({ freq: f, dur: 0.5, gain: 0.1, type: 'triangle', at: at + i * 0.03 });
  },
  /** Una cadena: una escala que puja amb cada pas. */
  chain(chain: number, at: number) {
    const base = Math.min(chain - 1, SCALE.length - 3);
    for (let i = 0; i < 3; i++) tone({ freq: SCALE[base + i]!, dur: 0.14, gain: 0.12, type: 'triangle', at: at + i * 0.07 });
  },
  /** Les peces noves que cauen i toquen a lloc. */
  land(at: number) {
    tone({ freq: 180, to: 90, dur: 0.12, gain: 0.18, at });
    hiss({ dur: 0.06, from: 400, filter: 'lowpass', gain: 0.12, at });
  },
  /** Els punts que se sumen. */
  score(at: number) {
    tone({ freq: 1318.51, dur: 0.08, gain: 0.08, type: 'triangle', at });
    tone({ freq: 1567.98, dur: 0.12, gain: 0.08, type: 'triangle', at: at + 0.06 });
  },
  /** Demanar una pista. */
  hint() {
    tone({ freq: 987.77, dur: 0.25, gain: 0.12 });
    tone({ freq: 1318.51, dur: 0.35, gain: 0.12, at: 0.12 });
  },
  /** Una estrella nova (1, 2 o 3). */
  star(stars: number, at = 0) {
    for (let i = 0; i < stars; i++) tone({ freq: SCALE[4 + i]!, dur: 0.3, gain: 0.14, type: 'triangle', at: at + i * 0.09 });
    hiss({ dur: 0.3, from: 6000, filter: 'highpass', gain: 0.06, at });
  },
  start() {
    for (const [i, f] of [523.25, 659.25, 783.99].entries()) tone({ freq: f, dur: 0.18, gain: 0.12, type: 'triangle', at: i * 0.08 });
  },
  /** Cada moviment sobrant que es converteix en punts. */
  bonus(count: number) {
    for (let i = 0; i < Math.min(count, 20); i++) tone({ freq: 1046.5 + i * 30, dur: 0.06, gain: 0.08, type: 'square', at: 0.5 + i * 0.07 });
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
