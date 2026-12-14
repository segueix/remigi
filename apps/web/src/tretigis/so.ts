/**
 * El so del Tretigis: la música de piano sense fi (vegeu `musica.ts`) i els
 * efectes (deixar anar una fitxa de cop, moure'n una, eliminar un grup).
 *
 * Fa servir les gravacions del piano de la Remigi TV (`public/tv/piano/`).
 * El context d'àudio es crea en el primer gest de la persona (els navegadors
 * no deixen sonar res abans). Sense Web Audio, no sona res i no passa res.
 */
import { sfx } from '../remicrack/so';
import { PIANO_SAMPLE_FILES } from '../tv/piano';
import { STEPS_PER_BAR, clearArpeggio, composeBar, tempoFor } from './musica';

/** Què sona: la música i els efectes, cadascun per separat. Es desa al dispositiu. */
export interface SoundSettings {
  music: boolean;
  effects: boolean;
}

export const SOUND_KEY = 'remigi:tretigis:so';

export function readSoundSettings(): SoundSettings {
  try {
    const raw = JSON.parse(localStorage.getItem(SOUND_KEY) ?? '{}') as Partial<SoundSettings>;
    return { music: raw.music !== false, effects: raw.effects !== false };
  } catch {
    return { music: true, effects: true };
  }
}

export function saveSoundSettings(settings: SoundSettings): void {
  try {
    localStorage.setItem(SOUND_KEY, JSON.stringify(settings));
  } catch {
    // Sense espai o sense permís: no es desa, però funciona igual.
  }
}

interface LoadedSample {
  midi: number;
  buffer: AudioBuffer;
}

/** Quant s'avança a programar notes (en segons) i cada quant es mira. */
const LOOKAHEAD = 0.5;
const TICK_MS = 120;
const MUSIC_VOLUME = 0.32;
const EFFECTS_VOLUME = 0.6;

export interface TretigisSound {
  /** Crea (o desperta) el context d'àudio: s'ha de cridar dins d'un gest de la persona. */
  unlock(): void;
  /** Engega la música (si està activada), al tempo del ritme de caiguda. */
  startMusic(): void;
  /** Atura la música (pausa o final), amb una baixada suau. */
  stopMusic(): void;
  /** El ritme de caiguda actual, en mil·lisegons: la música hi ajusta el tempo. */
  setFallMs(ms: number): void;
  hardDrop(): void;
  swap(): void;
  clear(chain: number, bonus: boolean): void;
  rays(axes: readonly ('row' | 'column')[]): void;
  settings(): SoundSettings;
  setSettings(settings: SoundSettings): void;
  dispose(): void;
}

export function createTretigisSound(baseUrl = `${import.meta.env.BASE_URL}tv/piano/`): TretigisSound {
  let context: AudioContext | null = null;
  let master: GainNode | null = null;
  let musicBus: GainNode | null = null;
  let samples: LoadedSample[] = [];
  let loading: Promise<void> | null = null;
  let settings = readSoundSettings();
  let playing = false;
  let fallMs = 1000;
  let timer: ReturnType<typeof setInterval> | null = null;
  /* On va la música: el pas absolut (sense fi) i quan sona el següent. */
  let step = 0;
  let nextTime = 0;
  let bar = -1;
  let barNotes: ReturnType<typeof composeBar> = [];
  const seed = Math.floor(Math.random() * 2 ** 31);

  function ensureContext(): AudioContext | null {
    if (context) {
      if (context.state === 'suspended') void context.resume().catch(() => {});
      return context;
    }
    const Ctor =
      typeof window !== 'undefined'
        ? window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
        : undefined;
    if (!Ctor) return null;
    try {
      context = new Ctor();
    } catch {
      return null;
    }
    master = context.createGain();
    master.gain.value = 1;
    master.connect(context.destination);
    musicBus = context.createGain();
    musicBus.gain.value = MUSIC_VOLUME;
    musicBus.connect(master);
    loadSamples();
    return context;
  }

  /*
   * Només la dinàmica mitjana (11 gravacions, no 22), descodificades
   * directament a AudioBuffer sense còpies: al mòbil, poca memòria (la manca
   * de memòria pot fer que el sistema tanqui la pestanya). La intensitat la
   * fa el volum de cada nota.
   */
  function loadSamples() {
    if (loading || !context) return;
    const ctx = context;
    loading = Promise.all(
      PIANO_SAMPLE_FILES.filter((file) => !file.loud).map(async ({ file, midi }): Promise<LoadedSample | null> => {
        try {
          const response = await fetch(baseUrl + file);
          if (!response.ok) return null;
          const buffer = await ctx.decodeAudioData(await response.arrayBuffer());
          return { midi, buffer };
        } catch {
          return null;
        }
      }),
    ).then((list) => {
      // Sense gravacions, les notes sonen amb un oscil·lador senzill.
      samples = list.filter((sample): sample is LoadedSample => sample !== null);
    });
  }

  function sampleFor(midi: number): LoadedSample | undefined {
    let best: LoadedSample | undefined;
    for (const sample of samples) {
      if (!best || Math.abs(sample.midi - midi) < Math.abs(best.midi - midi)) best = sample;
    }
    return best;
  }

  /** Una nota de piano a l'instant `when`, que dura `seconds`. */
  function note(midi: number, when: number, seconds: number, vel: number, out: AudioNode) {
    if (!context) return;
    const sample = sampleFor(midi);
    const gain = context.createGain();
    gain.connect(out);
    const level = 0.35 + 0.55 * vel;
    const release = 0.25;
    if (sample) {
      const source = context.createBufferSource();
      source.buffer = sample.buffer;
      source.playbackRate.value = Math.pow(2, (midi - sample.midi) / 12);
      gain.gain.setValueAtTime(level, when);
      gain.gain.setValueAtTime(level, when + seconds);
      gain.gain.linearRampToValueAtTime(0, when + seconds + release);
      source.connect(gain);
      source.start(when);
      source.stop(when + seconds + release + 0.05);
    } else {
      // Mentre no arriben les gravacions (o si no arriben): un so de campaneta.
      const osc = context.createOscillator();
      osc.type = 'triangle';
      osc.frequency.value = 440 * Math.pow(2, (midi - 69) / 12);
      gain.gain.setValueAtTime(0, when);
      gain.gain.linearRampToValueAtTime(level * 0.4, when + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, when + Math.max(0.15, seconds) + release);
      osc.connect(gain);
      osc.start(when);
      osc.stop(when + seconds + release + 0.05);
    }
  }

  /** Programa les notes que toquen dins de la finestra que ve. */
  function tick() {
    if (!context || !musicBus || !playing) return;
    // Si la pestanya s'ha adormit, no s'intenta recuperar el temps perdut.
    if (nextTime < context.currentTime) nextTime = context.currentTime + 0.05;
    while (nextTime < context.currentTime + LOOKAHEAD) {
      const stepSec = 60 / tempoFor(fallMs) / 2;
      const thisBar = Math.floor(step / STEPS_PER_BAR);
      if (thisBar !== bar) {
        bar = thisBar;
        barNotes = composeBar(seed, bar);
      }
      const inBar = step % STEPS_PER_BAR;
      for (const n of barNotes) {
        if (n.step === inBar) note(n.midi, nextTime, n.len * stepSec * 0.95, n.vel, musicBus);
      }
      step += 1;
      nextTime += stepSec;
    }
  }

  function startMusic() {
    if (playing || !settings.music) return;
    const ctx = ensureContext();
    if (!ctx || !musicBus) return;
    playing = true;
    musicBus.gain.cancelScheduledValues(ctx.currentTime);
    musicBus.gain.setValueAtTime(MUSIC_VOLUME, ctx.currentTime);
    // Torna a començar al principi del compàs on era: la música continua on es va deixar.
    step -= step % STEPS_PER_BAR;
    nextTime = ctx.currentTime + 0.08;
    tick();
    timer = setInterval(tick, TICK_MS);
  }

  function stopMusic() {
    if (timer) clearInterval(timer);
    timer = null;
    if (!playing) return;
    playing = false;
    if (context && musicBus) {
      // Les notes ja programades s'esvaeixen; després es torna a obrir el volum.
      const now = context.currentTime;
      musicBus.gain.cancelScheduledValues(now);
      musicBus.gain.setValueAtTime(musicBus.gain.value, now);
      musicBus.gain.linearRampToValueAtTime(0, now + 0.4);
    }
  }

  function effect(play: (ctx: AudioContext, out: AudioNode, now: number) => void) {
    if (!settings.effects) return;
    const ctx = ensureContext();
    if (!ctx || !master) return;
    const out = ctx.createGain();
    out.gain.value = EFFECTS_VOLUME;
    out.connect(master);
    play(ctx, out, ctx.currentTime);
  }

  return {
    unlock() {
      ensureContext();
    },
    startMusic,
    stopMusic,
    setFallMs(ms) {
      fallMs = ms;
    },
    /** Un cop sec i greu: la fitxa que cau de cop. */
    hardDrop() {
      effect((ctx, out, now) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(180, now);
        osc.frequency.exponentialRampToValueAtTime(45, now + 0.16);
        gain.gain.setValueAtTime(0.9, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
        osc.connect(gain).connect(out);
        osc.start(now);
        osc.stop(now + 0.22);
        // El clac de la fitxa de plàstic: un esclat curt de soroll.
        const length = Math.round(ctx.sampleRate * 0.05);
        const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length) ** 3;
        const noise = ctx.createBufferSource();
        noise.buffer = buffer;
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 2200;
        const noiseGain = ctx.createGain();
        noiseGain.gain.value = 0.5;
        noise.connect(filter).connect(noiseGain).connect(out);
        noise.start(now);
      });
    },
    /** Un «blip» curt que puja: dues fitxes que s'intercanvien. */
    swap() {
      effect((ctx, out, now) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(620, now);
        osc.frequency.exponentialRampToValueAtTime(940, now + 0.06);
        gain.gain.setValueAtTime(0, now);
        gain.gain.linearRampToValueAtTime(0.35, now + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
        osc.connect(gain).connect(out);
        osc.start(now);
        osc.stop(now + 0.12);
      });
    },
    /** Un arpegi de piano que puja: un trio o una escala que desapareix (més amunt amb la cadena). */
    clear(chain, bonus) {
      effect((_ctx, out, now) => {
        clearArpeggio(chain, bonus).forEach((midi, i) => note(midi, now + i * 0.055, 0.35, 0.8, out));
      });
    },
    rays(axes) {
      // Mateixa síntesi del RemiCrack, al mesclador i amb els controls del Tretigis.
      if (!settings.effects) return;
      const ctx = ensureContext();
      if (!ctx || !master) return;
      const out = ctx.createGain();
      out.gain.value = 0.45;
      out.connect(master);
      [...new Set(axes)].forEach(axis => sfx.ray(0, axis, false, { context: ctx, output: out }));
      setTimeout(() => out.disconnect(), 850);
    },
    settings: () => settings,
    setSettings(next) {
      settings = next;
      saveSoundSettings(next);
      if (!next.music) stopMusic();
    },
    dispose() {
      stopMusic();
      const ctx = context;
      context = null;
      if (ctx) void ctx.close().catch(() => {});
    },
  };
}
