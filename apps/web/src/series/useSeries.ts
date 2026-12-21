import { useEffect, useRef, useState } from 'react';
import { dayKey } from '../dia/daily';
import {
  isOpen, LEVELS, nextLevel, PER_SERIES, recordFinish, starsFor, type createSeries, type Effort,
} from './progress';

// Una pausa llarga no compta com a temps de joc.
const LONGEST_THOUGHT = 120_000;

interface Options<P extends Effort> {
  series: ReturnType<typeof createSeries<P>>;
  /** La partida desada si encara és vàlida, o una de nova. */
  restore(index: number, play?: P): P;
  /** Quants passos té el repte, per comparar-ne el temps. */
  steps(index: number): number;
  /** Neteja els avisos quan s’obre un altre repte. */
  onOpen(): void;
}

/** El recorregut pels reptes: desat, estrelles, repte següent i so. */
export function useSeries<P extends Effort>({ series, restore, steps, onOpen }: Options<P>) {
  const [store, setStore] = useState(series.loadStore);
  const [progress, setProgress] = useState(series.readProgress);
  const [index, setIndex] = useState(() => isOpen(progress, progress.current) ? progress.current : nextLevel(progress, LEVELS - 1));
  const [play, setPlay] = useState(() => restore(index, store.plays[index]));
  const [won, setWon] = useState(false);
  const lastAction = useRef(performance.now());
  const audio = useRef<AudioContext | null>(null);
  useEffect(() => () => {
    void audio.current?.close();
    audio.current = null;
  }, []);

  /** Una nota de l’escala pentatònica. */
  function tone(step: number, delay = 0, volume = .07) {
    if (!store.sound) return;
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
  }

  /** Desa un canvi de la partida i, si el repte s’ha acabat, el resultat. */
  function commit(change: Partial<P>, { started, finished = false }: { started: boolean; finished?: boolean }) {
    const now = performance.now();
    const updated: P = { ...play, ...change, elapsed: play.elapsed + Math.min(now - lastAction.current, LONGEST_THOUGHT) };
    lastAction.current = now;
    const plays = { ...store.plays };
    const stars = { ...store.stars };
    const next = { ...progress, best: { ...progress.best }, days: [...progress.days], current: index,
      started: !finished && (started || updated.undos + updated.hints > 0) };
    if (finished) {
      delete plays[index];
      stars[index] = Math.max(stars[index] ?? 0, starsFor(updated));
      recordFinish(next, { day: dayKey(), level: index, hints: updated.hints, tiles: steps(index),
        seconds: Math.max(1, Math.round(updated.elapsed / 1000)) });
      // En tornar-hi, s’obre directament el següent repte pendent.
      const pending = nextLevel(next, index);
      if (pending >= 0) next.current = pending;
      setWon(true);
      [0, 2, 4, 7].forEach((n, i) => tone(5 + n, .12 + i * .1));
    } else plays[index] = updated;
    const nextStore = { ...store, plays, stars };
    setPlay(updated);
    setStore(nextStore);
    series.saveStore(nextStore);
    setProgress(next);
    series.saveProgress(next);
  }

  function open(target: number) {
    setIndex(target);
    setPlay(restore(target, store.plays[target]));
    setWon(false);
    onOpen();
    lastAction.current = performance.now();
    const updated = { ...progress, current: target, started: !!store.plays[target] };
    setProgress(updated);
    series.saveProgress(updated);
  }

  function toggleSound() {
    const updated = { ...store, sound: !store.sound };
    setStore(updated);
    series.saveStore(updated);
  }

  const number = Math.floor(index / PER_SERIES);
  return {
    index, play, won, sound: store.sound, stars: store.stars, progress, next: nextLevel(progress, index),
    group: { number, solved: Array.from({ length: PER_SERIES }, (_, i) => !!progress.best[number * PER_SERIES + i]) },
    tone, commit, open, toggleSound,
  };
}

export type SeriesState = Omit<ReturnType<typeof useSeries<Effort>>, 'commit'>;
