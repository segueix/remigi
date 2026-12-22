import { useRef, useState } from 'react';
import { dayKey } from '../dia/daily';
import { isOpen, nextLevel, recordFinish, starsFor, type Effort, type Series } from './progress';

/** Els nivells d’un joc: què està obert, què s’ha resolt i les partides a mitges. */
export function usePath<P extends Effort>(series: Series<P>) {
  const { levels } = series;
  const [state, setState] = useState(() => ({ store: series.loadStore(), progress: series.readProgress() }));
  // Una pausa en sortir de la pantalla desa el temps sense esperar que es torni a pintar.
  const latest = useRef(state);

  function update(next: Partial<typeof state>) {
    latest.current = { ...latest.current, ...next };
    if (next.store) series.saveStore(next.store);
    if (next.progress) series.saveProgress(next.progress);
    setState(latest.current);
  }

  /** Desa una partida a mitges. Sense partida, el nivell torna a començar. */
  function save(index: number, play: P | undefined, started = !!play) {
    const { store, progress } = latest.current;
    const plays = { ...store.plays };
    if (play) plays[index] = play;
    else delete plays[index];
    // Una pantalla que es tanca desa la partida quan ja s’ha obert un altre nivell. No l’hem de canviar.
    const elsewhere = progress.current !== index && isOpen(progress, progress.current, levels);
    update({ store: { ...store, plays }, progress: elsewhere ? progress : { ...progress, current: index, started } });
  }

  /** `tiles` són els passos del nivell, per comparar-ne el temps. */
  function finish(index: number, effort: Effort, tiles: number) {
    const { store, progress } = latest.current;
    const plays = { ...store.plays };
    delete plays[index];
    const next = { ...progress, best: { ...progress.best }, days: [...progress.days], current: index, started: false };
    recordFinish(next, { day: dayKey(), level: index, hints: effort.hints, tiles,
      seconds: Math.max(1, Math.round(effort.elapsed / 1000)) });
    // En tornar-hi, s’obre directament el següent nivell pendent.
    const pending = nextLevel(next, index, levels);
    if (pending >= 0) next.current = pending;
    update({
      store: { ...store, plays, stars: { ...store.stars, [index]: Math.max(store.stars[index] ?? 0, starsFor(effort)) } },
      progress: next,
    });
  }

  function open(index: number) {
    const { store, progress } = latest.current;
    update({ progress: { ...progress, current: index, started: !!store.plays[index] } });
  }

  function toggleSound() {
    const { store } = latest.current;
    update({ store: { ...store, sound: !store.sound } });
  }

  const { store, progress } = state;
  /** Un nivell començat abans que hi hagués ordre es pot acabar. */
  const available = (index: number) => isOpen(progress, index, levels) || !!store.plays[index];
  return {
    levels, progress, stars: store.stars, plays: store.plays, sound: store.sound, available,
    solved: Object.keys(progress.best).length,
    /** El nivell on s’havia quedat. */
    current: available(progress.current) ? progress.current : Math.max(0, nextLevel(progress, levels - 1, levels)),
    next: (from: number) => nextLevel(progress, from, levels),
    save, finish, open, toggleSound,
  };
}

/** El que necessiten el selector i la finestra de victòria. */
export type LevelPath = Omit<ReturnType<typeof usePath<Effort>>, 'plays' | 'save'>;
