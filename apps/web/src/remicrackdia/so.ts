/**
 * El so del RemiCrack del dia, sintetitzat (sense fitxers) i suau:
 *
 * - triar o deixar una fitxa: un toc de fusta curt;
 * - arpegi de vidre a les escales i acord obert als grups del mateix número;
 * - sonar curt en escombrar la línia, més agut a cada pas de la cadena;
 * - una jugada que no combina: dos tocs greus i curts, sense res més;
 * - el final: una cadència breu.
 *
 * Res d'explosions. El context d'àudio es crea en el primer gest; sense Web
 * Audio, o amb el so apagat, no sona res.
 */
export interface RcdSound {
  unlock(): void;
  tap(): void;
  match(run: boolean, quartet: boolean, step: number, duration: number): void;
  clear(step: number, lines: number): void;
  reject(): void;
  finish(): void;
  setEnabled(on: boolean): void;
}

const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);
/** L'escala pentatònica (do major): cada pas de la cadena, la nota següent. */
const STEPS = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21];

export function createRcdSound(enabled: boolean): RcdSound {
  let ctx: AudioContext | null = null;
  let on = enabled;

  const note = (midi: number, at: number, length: number, volume: number, type: OscillatorType) => {
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.value = hz(midi);
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(volume, at + 0.015);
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
    tap() {
      play((t) => note(84, t, 0.05, 0.02, 'sine'));
    },
    match(run, quartet, step, duration) {
      const root = 60 + STEPS[Math.min(step, 5)]!;
      const notes = run ? [0, 4, 7] : quartet ? [0, 7, 12, 16] : [0, 7, 12];
      play((t) => {
        const gap = Math.min(run ? 0.145 : 0.065, duration / 4000);
        notes.forEach((interval, i) => {
          const at = t + gap * i;
          note(root + interval, at, 0.38, 0.049, 'sine');
          note(root + interval + 12, at, 0.14, 0.013, 'triangle');
        });
      });
    },
    clear(step, lines) {
      const root = 60 + STEPS[Math.min(step, 5)]!;
      play((t) => {
        note(root - 12, t, 0.22, 0.065, 'sine');
        note(root + 12, t, 0.28, 0.045, 'sine');
        note(root + 19, t + 0.075, 0.3, 0.024, 'sine');
        if (lines > 1) note(root + 24, t + 0.15, 0.28, 0.018, 'sine');
      });
    },
    reject() {
      play((t) => {
        note(50, t, 0.09, 0.03, 'sine');
        note(47, t + 0.09, 0.12, 0.03, 'sine');
      });
    },
    finish() {
      play((t) => [[60, 64, 67], [65, 69, 72], [67, 72, 76]].forEach((chord, i) => chord.forEach((m) => note(m, t + i * 0.2, i === 2 ? 1.2 : 0.4, 0.04, 'sine'))));
    },
    setEnabled(value) {
      on = value;
      if (!on && ctx) {
        void ctx.close();
        ctx = null;
      }
    },
  };
}
