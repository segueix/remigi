import type { Hint } from './codi';

/**
 * El so del RemiCodi, sintetitzat (sense fitxers), com el del RemiDoku:
 *
 * - posar o treure una fitxa: un toc de fusta curt;
 * - validar: el clac mecànic d'un pany;
 * - els marcs, fitxa per fitxa i al ritme de la seva aparició: els verds,
 *   notes altes d'un acord major; els blaus, la nota del mig; els vermells, un
 *   toc greu i apagat. Com més encerts, més ple és l'acord;
 * - una combinació repetida: dos tocs suaus, sense gastar cap intent;
 * - endevinar el faristol: el pany que s'obre i una cadència curta;
 * - perdre: una baixada suau, sense estridències.
 *
 * El context d'àudio es crea en el primer gest. Sense Web Audio no sona res.
 */
export interface RemicodiSound {
  unlock(): void;
  place(): void;
  lift(): void;
  validate(): void;
  marks(hints: readonly Hint[], step: number): void;
  reject(): void;
  win(): void;
  lose(): void;
  setEnabled(on: boolean): void;
}

const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);

export function createRemicodiSound(enabled: boolean): RemicodiSound {
  let ctx: AudioContext | null = null;
  let on = enabled;

  const note = (midi: number, at: number, length: number, volume: number, type: OscillatorType = 'triangle') => {
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.value = hz(midi);
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(volume, at + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
    osc.connect(gain).connect(ctx.destination);
    osc.onended = () => {
      osc.disconnect();
      gain.disconnect();
    };
    osc.start(at);
    osc.stop(at + length + 0.05);
  };

  /** Un clic sec (soroll curt filtrat): el mecanisme del pany. */
  const click = (at: number, volume: number, freq: number) => {
    if (!ctx) return;
    const length = 0.05;
    const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * length), ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length) ** 3;
    const source = ctx.createBufferSource();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    source.buffer = buffer;
    filter.type = 'bandpass';
    filter.frequency.value = freq;
    filter.Q.value = 2.5;
    gain.gain.value = volume;
    source.connect(filter).connect(gain).connect(ctx.destination);
    source.onended = () => {
      source.disconnect();
      filter.disconnect();
      gain.disconnect();
    };
    source.start(at);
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
      play((t) => {
        click(t, 0.5, 1800);
        note(79, t, 0.08, 0.025, 'sine');
      });
    },
    lift() {
      play((t) => click(t, 0.3, 1200));
    },
    validate() {
      play((t) => {
        click(t, 0.8, 900);
        click(t + 0.07, 0.6, 2400);
      });
    },
    marks(hints, step) {
      // Do major, fitxa per fitxa: els verds pugen per l'acord, els blaus fan la quinta i els vermells un toc greu.
      const greens = [72, 76, 79, 84];
      play((t) => {
        let g = 0;
        hints.forEach((h, i) => {
          if (h === 'green') note(greens[g++], t + i * step, 0.5, 0.06);
          else if (h === 'blue') note(67, t + i * step, 0.35, 0.045);
          else note(48, t + i * step, 0.16, 0.03, 'sine');
        });
      });
    },
    reject() {
      play((t) => {
        note(58, t, 0.12, 0.04, 'sine');
        note(55, t + 0.12, 0.18, 0.04, 'sine');
      });
    },
    win() {
      play((t) => {
        click(t, 0.8, 700);
        click(t + 0.12, 0.7, 1500);
        [[60, 64, 67], [65, 69, 72], [67, 71, 74], [72, 76, 79, 84]].forEach((chord, i) =>
          chord.forEach((m) => note(m, t + 0.3 + i * 0.22, i === 3 ? 1.6 : 0.45, 0.06)),
        );
      });
    },
    lose() {
      play((t) => [67, 64, 60].forEach((m, i) => note(m, t + i * 0.25, 0.7, 0.045, 'sine')));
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
