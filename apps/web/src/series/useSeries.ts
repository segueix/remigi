import { useRef, useState } from 'react';
import type { Effort } from './progress';
import { useHiddenPause } from './useHiddenPause';
import type { usePath } from './usePath';
import { useTone } from './useTone';

// Una pausa llarga no compta com a temps de joc.
const LONGEST_THOUGHT = 120_000;

/** El desat d’un circuit (`usePath`) o el de les partides a l’atzar (`useDice`). */
interface Saved<P extends Effort> extends Pick<ReturnType<typeof usePath<P>>, 'plays' | 'save' | 'open' | 'sound' | 'current'> {
  finish(index: number, effort: Effort, tiles: number): unknown;
}

interface Options<P extends Effort, S> {
  path: S & Saved<P>;
  /** La partida desada si encara és vàlida, o una de nova. */
  restore(index: number, play?: P): P;
  /** Quants passos té el nivell, per comparar-ne el temps. */
  steps(index: number): number;
  /** Neteja els avisos quan s’obre un altre nivell. */
  onOpen(): void;
}

/** La partida dels jocs amb el marc de `SeriesScreen`. */
export function useSeries<P extends Effort, S>({ path, restore, steps, onOpen }: Options<P, S>) {
  const [index, setIndex] = useState(path.current);
  const [play, setPlay] = useState(() => restore(index, path.plays[index]));
  const [won, setWon] = useState(false);
  const lastAction = useRef(performance.now());
  const tone = useTone(path.sound);
  useHiddenPause(lastAction);

  /** Desa un canvi de la partida i, si el nivell s’ha acabat, el resultat. */
  function commit(change: Partial<P>, { started, finished = false }: { started: boolean; finished?: boolean }) {
    const now = performance.now();
    const updated: P = { ...play, ...change, elapsed: play.elapsed + Math.min(now - lastAction.current, LONGEST_THOUGHT) };
    lastAction.current = now;
    setPlay(updated);
    if (!finished) {
      path.save(index, updated, started || updated.undos + updated.hints > 0);
      return;
    }
    path.finish(index, updated, steps(index));
    setWon(true);
    [0, 2, 4, 7].forEach((n, i) => tone(5 + n, .12 + i * .1));
  }

  function open(target: number) {
    path.open(target);
    setIndex(target);
    setPlay(restore(target, path.plays[target]));
    setWon(false);
    onOpen();
    lastAction.current = performance.now();
  }

  return { index, play, won, path, tone, commit, open };
}
