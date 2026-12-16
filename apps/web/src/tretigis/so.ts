/**
 * El so del Tretigis: la música de piano sense fi i els efectes (deixar anar
 * una fitxa de cop, moure'n una, eliminar un grup).
 *
 * La música és la de tots els jocs (`piano/motor.ts`): piano de cua, una peça
 * nova cada partida, per a l'edat triada a la configuració, amb el tempo lligat
 * a la velocitat de caiguda (`tempoFor`). Els efectes fan servir les
 * gravacions del piano de la Remigi TV (`public/tv/piano/`).
 * El context d'àudio es crea en el primer gest de la persona (els navegadors
 * no deixen sonar res abans). Sense Web Audio, no sona res i no passa res.
 */
import { sfx } from '../remicrack/so';
import { PIANO_SAMPLE_FILES } from '../tv/piano';
import { currentMusicPrefs } from '../musica/useMusicPrefs';
import { pianoEngine } from '../piano/motor';
import { clearArpeggio, tempoFor } from './musica';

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

const EFFECTS_VOLUME = 0.6;

export interface TretigisSound {
  /** Crea (o desperta) el context d'àudio: s'ha de cridar dins d'un gest de la persona. */
  unlock(): void;
  /** Engega la música (si està activada), al tempo del ritme de caiguda. */
  startMusic(): void;
  /** Atura la música: en pausa es queda on és; al final, s'esvaeix (i la partida següent en tindrà una de nova). */
  stopMusic(pause?: boolean): void;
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
  let samples: LoadedSample[] = [];
  let loading: Promise<void> | null = null;
  let settings = readSoundSettings();
  let playing = false;
  let fallMs = 1000;
  /** Cada partida, una peça nova (la pausa no en comença cap). */
  let game = 0;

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

  /** Comença (o reprèn després de la pausa) la música de la partida. */
  function startMusic() {
    if (!settings.music) return;
    const prefs = currentMusicPrefs();
    const engine = pianoEngine();
    engine.hold('tretigis-pausa', false);
    engine.claim({ joc: 'tretigis', edat: prefs.edat, volume: prefs.volume, tempo: tempoFor(fallMs), variant: String(game) });
    engine.setTempo(tempoFor(fallMs));
    playing = true;
  }

  /** Atura la música: en pausa es queda on és; si no, s'esvaeix. */
  function stopMusic(pause = false) {
    if (!playing) return;
    const engine = pianoEngine();
    if (pause) {
      engine.hold('tretigis-pausa', true);
      return;
    }
    playing = false;
    game++;
    engine.hold('tretigis-pausa', false);
    engine.release('tretigis');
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
      if (playing) pianoEngine().setTempo(tempoFor(ms));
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
