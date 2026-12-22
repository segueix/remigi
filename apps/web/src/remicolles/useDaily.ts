import { useEffect, useRef, useState } from 'react';
import { queueDailyResult } from '../cloud/miniGameSync';
import { dayKey } from '../dia/daily';
import { useTone } from '../series/useTone';
import { loadStore, recordResult, savePlay, type Result } from './diari';
import { series, type Play } from './progress';

/** La partida del dia. El temps corre mentre el tauler és a la vista i es desa en sortir-ne. */
export function useDaily(day: string, solution: number[][], restore: (play?: Play) => Play) {
  const [result, setResult] = useState<Result | undefined>(() => loadStore(day).daily[day]);
  const [play, setPlay] = useState<Play>(() => result
    ? { colles: solution, hints: result.hints, undos: result.undos, elapsed: result.seconds * 1000 }
    : restore(loadStore(day).play ?? undefined));
  const [sound, setSound] = useState(() => series.loadStore().sound);
  const tone = useTone(sound);
  const latest = useRef(play);
  const since = useRef<number | null>(null);
  const finished = !!result;

  const elapsed = () => latest.current.elapsed + (since.current === null ? 0 : performance.now() - since.current);

  useEffect(() => {
    if (finished) return;
    function pause() {
      if (since.current === null) return;
      latest.current = { ...latest.current, elapsed: elapsed() };
      since.current = null;
      savePlay(day, latest.current);
    }
    function resume() {
      if (document.hidden) pause();
      else since.current ??= performance.now();
    }
    resume();
    document.addEventListener('visibilitychange', resume);
    window.addEventListener('pagehide', pause);
    window.addEventListener('pageshow', resume);
    return () => {
      pause();
      document.removeEventListener('visibilitychange', resume);
      window.removeEventListener('pagehide', pause);
      window.removeEventListener('pageshow', resume);
    };
  }, [day, finished]);

  function commit(change: Partial<Play>, { finished: done = false }: { finished?: boolean }) {
    // Passada la mitjanit, la pantalla ja obre el tauler nou.
    if (result || dayKey() !== day) return;
    const next = { ...latest.current, ...change, elapsed: elapsed() };
    latest.current = next;
    since.current = done ? null : performance.now();
    setPlay(next);
    if (!done) { savePlay(day, next); return; }
    setResult(recordResult(day, next));
    queueDailyResult('remicolles', day);
    [0, 2, 4, 7].forEach((n, i) => tone(5 + n, .12 + i * .1));
  }

  function toggleSound() {
    series.saveStore({ ...series.loadStore(), sound: !sound });
    setSound(!sound);
  }

  return { play, result, sound, tone, commit, elapsed, toggleSound };
}
