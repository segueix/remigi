/**
 * El so del RemiGlífic, sintetitzat (sense fitxers), com el dels altres jocs
 * del Remigi:
 *
 * - posar una fitxa: un toc de fusta curt; tornar-la al faristol, més suau;
 * - una prova que no val o un moviment refusat: dos tocs suaus, que no fan mal;
 * - confirmar una jugada: un acord curt que puja;
 * - un robot que juga: un toc més greu, diferent per a cada seient;
 * - guanyar: una cadència curta.
 *
 * El context d'àudio es crea en el primer gest. Sense Web Audio no sona res.
 */
export interface RemiglificSound {
  unlock(): void;
  place(): void;
  lift(): void;
  reject(): void;
  confirm(): void;
  robot(seat: 'A' | 'B'): void;
  win(): void;
  setEnabled(on: boolean): void;
}

const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);

export function createRemiglificSound(enabled: boolean): RemiglificSound {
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

  /** Un toc sec de fusta (soroll curt filtrat). */
  const knock = (at: number, volume: number, freq: number) => {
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
      play((t) => knock(t, 0.55, 1700));
    },
    lift() {
      play((t) => knock(t, 0.3, 1150));
    },
    reject() {
      play((t) => {
        note(58, t, 0.12, 0.035, 'sine');
        note(55, t + 0.12, 0.18, 0.035, 'sine');
      });
    },
    confirm() {
      play((t) => [64, 67, 72].forEach((m, i) => note(m, t + i * 0.07, 0.4, 0.05)));
    },
    robot(seat) {
      play((t) => {
        knock(t, 0.5, seat === 'A' ? 900 : 1300);
        note(seat === 'A' ? 55 : 59, t + 0.02, 0.25, 0.03, 'sine');
      });
    },
    win() {
      play((t) => {
        [[60, 64, 67], [65, 69, 72], [67, 71, 74], [72, 76, 79, 84]].forEach((chord, i) =>
          chord.forEach((m) => note(m, t + 0.1 + i * 0.22, i === 3 ? 1.6 : 0.45, 0.055)),
        );
      });
    },
    setEnabled(value) {
      on = value;
    },
  };
}
