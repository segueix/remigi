/**
 * El so del Remidoku: acords suaus sintetitzats (sense fitxers).
 *
 * - posar una fitxa: un toc curt i fluix;
 * - completar una combinació: un acord major arpegiat;
 * - una fitxa que en completa dues alhora: l'acord, una octava més amunt i
 *   amb una nota més;
 * - resoldre el tauler: una cadència curta.
 *
 * El context d'àudio es crea en el primer gest (els navegadors no deixen
 * sonar res abans). Sense Web Audio, no sona res i no passa res.
 */

export interface RemidokuSound {
  unlock(): void;
  place(): void;
  combo(count: number): void;
  solved(): void;
  setEnabled(on: boolean): void;
}

type Ctx = AudioContext;

/** Freqüència d'una nota MIDI. */
const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);

export function createRemidokuSound(enabled: boolean): RemidokuSound {
  let ctx: Ctx | null = null;
  let on = enabled;

  const note = (midi: number, at: number, length: number, volume: number, type: OscillatorType = 'triangle') => {
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.value = hz(midi);
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(volume, at + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
    osc.connect(gain).connect(ctx.destination);
    osc.onended = () => {
      osc.disconnect();
      gain.disconnect();
    };
    osc.start(at);
    osc.stop(at + length + 0.05);
  };

  const play = (fn: (now: number) => void) => {
    if (!on || !ctx) return;
    if (ctx.state === 'suspended') void ctx.resume();
    fn(ctx.currentTime + 0.01);
  };

  return {
    unlock() {
      if (!on || ctx) return;
      const Ctor =
        typeof window !== 'undefined'
          ? (window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext)
          : undefined;
      if (!Ctor) return;
      try {
        ctx = new Ctor();
      } catch {
        ctx = null;
      }
    },
    place() {
      play((t) => note(84, t, 0.12, 0.05, 'sine'));
    },
    combo(count) {
      play((t) => {
        const base = count > 1 ? 72 : 60;
        const chord = count > 1 ? [0, 4, 7, 11, 12] : [0, 4, 7];
        chord.forEach((step, i) => note(base + step, t + i * 0.06, 1.1, 0.09));
      });
    },
    solved() {
      play((t) => {
        [
          [60, 64, 67],
          [65, 69, 72],
          [67, 71, 74],
          [72, 76, 79, 84],
        ].forEach((chord, i) => chord.forEach((m) => note(m, t + i * 0.28, i === 3 ? 1.8 : 0.5, 0.07)));
      });
    },
    setEnabled(value) {
      on = value;
      if (!on && ctx) {
        void ctx.close().catch(() => undefined);
        ctx = null;
      }
    },
  };
}
