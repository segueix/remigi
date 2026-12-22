import { useEffect, useRef, useState } from 'react';
import { dayKey } from '../dia/daily';
import { recordFinish, type Dice, type Effort, type Series } from './progress';
import { announce, LEVELS, onAdvance } from './store';

/** El que es desa d’un joc: els resultats i les partides a mitges. */
function useSaved<P extends Effort>(series: Dice<P>) {
  const [state, setState] = useState(() => ({ store: series.loadStore(), progress: series.readProgress() }));
  // Una pausa en sortir de la pantalla desa el temps sense esperar que es torni a pintar.
  const latest = useRef(state);

  function update(next: Partial<typeof state>) {
    latest.current = { ...latest.current, ...next };
    if (next.store) series.saveStore(next.store);
    if (next.progress) series.saveProgress(next.progress);
    setState(latest.current);
  }

  /** Desa una partida a mitges. Sense partida, el tauler torna a començar. */
  function save(index: number, play: P | undefined, started = !!play) {
    const { store, progress } = latest.current;
    const plays = { ...store.plays };
    if (play) plays[index] = play;
    else delete plays[index];
    // Una pantalla que es tanca desa la partida quan ja se n’ha obert una altra. No l’hem de canviar.
    update({ store: { ...store, plays }, progress: progress.current === index ? { ...progress, started } : progress });
  }

  /** `tiles` són els passos del tauler, per comparar-ne el temps. */
  function finish(index: number, effort: Effort, tiles: number) {
    const { store, progress } = latest.current;
    const plays = { ...store.plays };
    delete plays[index];
    const next = { ...progress, best: { ...progress.best }, days: [...progress.days], current: index, started: false };
    recordFinish(next, { day: dayKey(), level: index, hints: effort.hints, tiles,
      seconds: Math.max(1, Math.round(effort.elapsed / 1000)) });
    update({ store: { ...store, plays }, progress: next });
    return next;
  }

  function open(index: number) {
    const { store, progress } = latest.current;
    update({ progress: { ...progress, current: index, started: !!store.plays[index] } });
  }

  function toggleSound() {
    const { store } = latest.current;
    update({ store: { ...store, sound: !store.sound } });
  }

  return { state, latest, update, base: { plays: state.store.plays, sound: state.store.sound, save, finish, open, toggleSound } };
}

/** El circuit d’un joc: què s’ha fet, què toca i les partides a mitges. */
export function usePath<P extends Effort>(series: Series<P>) {
  const { state, latest, update, base } = useSaved(series);
  const { reached, current, started } = state.progress;
  const last = Math.min(reached, LEVELS - 1);
  /** El mapa s’obre sol només en entrar al joc. */
  const entered = useRef(false);

  // El compte pot portar el nivell assolit en un altre dispositiu amb el joc obert.
  const refresh = useRef(() => {});
  refresh.current = () => {
    const progress = series.readProgress();
    if (progress.reached > latest.current.progress.reached) update({ progress: { ...latest.current.progress, reached: progress.reached } });
  };
  useEffect(() => onAdvance(id => { if (id === series.id) refresh.current(); }), [series.id]);

  function finish(index: number, effort: Effort, tiles: number) {
    const progress = base.finish(index, effort, tiles);
    const now = index === progress.reached ? index + 1 : progress.reached;
    // En tornar-hi, s’obre directament el nivell que toca.
    update({ progress: { ...progress, reached: now, current: Math.min(now, LEVELS - 1) } });
    if (now > progress.reached) announce(series.id);
  }

  return {
    ...base, finish, id: series.id, name: series.name, levels: LEVELS, reached, entered,
    available: (index: number) => index <= last,
    /** El nivell on s’havia quedat. */
    current: started && current <= last ? current : last,
    /** El que toca, o -1 quan el circuit és ple. */
    next: reached < LEVELS ? reached : -1,
  };
}

/** Les partides a l’atzar d’un repte d’Avui. */
export function useDice<P extends Effort>(series: Dice<P>) {
  const { state, latest, base } = useSaved(series);
  /** Un tauler que encara no s’hagi fet. Quan s’acaben, en repeteix algun. */
  function roll() {
    const { store, progress } = latest.current;
    const boards = Array.from({ length: series.levels }, (_, i) => i).filter(i => i !== progress.current);
    const fresh = boards.filter(i => !progress.best[i] && !store.plays[i]);
    const list = fresh.length ? fresh : boards;
    const index = list[Math.floor(Math.random() * list.length)];
    if (store.plays[index]) base.save(index, undefined);
    return index;
  }
  const { current, started } = state.progress;
  // Si n’hi ha una a mitges, els daus la recuperen.
  return { ...base, current, roll, resume: () => started && latest.current.store.plays[current] ? current : roll() };
}

/** El que necessiten el mapa i la finestra de victòria. */
export type LevelPath = Omit<ReturnType<typeof usePath<Effort>>, 'plays' | 'save'>;
export type DiceRolls = Omit<ReturnType<typeof useDice<Effort>>, 'plays' | 'save'>;
