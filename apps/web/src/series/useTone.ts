import { useEffect, useRef } from 'react';

/** Una nota de l’escala pentatònica, si el so és obert. */
export function useTone(on: boolean) {
  const audio = useRef<AudioContext | null>(null);
  useEffect(() => () => {
    void audio.current?.close();
    audio.current = null;
  }, []);

  return function tone(step: number, delay = 0, volume = .07) {
    if (!on) return;
    try {
      const ctx = audio.current ??= new AudioContext();
      if (ctx.state === 'suspended') void ctx.resume();
      const oscillator = ctx.createOscillator(), gain = ctx.createGain(), at = ctx.currentTime + delay;
      oscillator.type = 'triangle';
      oscillator.frequency.value = 220 * 2 ** (([0, 2, 4, 7, 9][step % 5] + 12 * Math.floor(step / 5)) / 12);
      gain.gain.setValueAtTime(volume, at);
      gain.gain.exponentialRampToValueAtTime(.0001, at + .3);
      oscillator.connect(gain).connect(ctx.destination);
      oscillator.start(at);
      oscillator.stop(at + .32);
    } catch { /* El navegador no permet reproduir so. */ }
  };
}
