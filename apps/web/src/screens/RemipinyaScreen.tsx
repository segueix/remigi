import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import levels from '../remipinya/levels';
import { series, type Play } from '../remipinya/progress';
import { decode, freeScales, isDone, isFree, isFull, solve, start, take, type Level, type State } from '../remipinya/puzzle';
import { plural, SeriesScreen, TileFace, tileName } from '../series/SeriesScreen';
import { usePath } from '../series/usePath';
import { useSeries } from '../series/useSeries';
import './Remipinya.css';

/** Quant baixa cada filera, en fitxes. El que queda a la vista ha de deixar llegir el número. */
const STEP = .64;
const GAP = .3;
const MARGIN = .12;

const replay = (level: Level, route: readonly number[]) => route.reduce((state, i) => take(level, state, i).state, start);

/** Recupera la partida només si totes les fitxes desades es podien agafar. */
function restore(index: number, play?: Play): Play {
  const level = decode(levels[index]);
  let state: State = start;
  const legal = play?.route.every(i => {
    if (!level.scales[i] || isFull(level, state) || !isFree(level, state, i)) return false;
    state = take(level, state, i).state;
    return true;
  });
  return play && legal && !isDone(level, state) ? play : { route: [], hints: 0, undos: 0, elapsed: 0 };
}

export function RemipinyaScreen({ onHome }: { onHome(): void }) {
  const [message, setMessage] = useState('');
  const [tip, setTip] = useState(-1);
  const [refused, setRefused] = useState({ scale: -1, id: 0 });
  const game = useSeries({ path: usePath(series), restore, steps: i => decode(levels[i]).scales.length, onOpen: clear });
  const { index, play } = game;
  const { route } = play;
  const level = useMemo(() => decode(levels[index]), [index]);

  // El lloc de cada fitxa al faristol. Les que han marxat es queden on eren quan han fet la combinació.
  const { state, places, gone, cleared } = useMemo(() => {
    const places = new Map<number, number>();
    const gone = new Set<number>();
    let state: State = start, cleared = false;
    for (const i of route) {
      const next = take(level, state, i);
      next.landed.forEach((tile, place) => places.set(tile, place));
      next.gone.forEach(tile => gone.add(tile));
      state = next.state;
      state.rack.forEach((tile, place) => places.set(tile, place));
      cleared = next.gone.size > 0;
    }
    return { state, places, gone, cleared };
  }, [level, route]);

  const total = level.scales.length;
  const left = total - gone.size;
  const done = isDone(level, state);
  const full = isFull(level, state);
  const stuck = !done && (full || !freeScales(level, state).length);
  const lastSlot = state.rack.length === level.slots - 1;

  // El faristol és sota la pinya i es dibuixa al mateix tauler perquè les fitxes hi baixin.
  const cols = Math.max(level.cols, level.slots);
  const top = MARGIN + STEP * (level.rows - 1) + 1 + GAP;
  const at = (x: number, y: number) => ({ '--x': x, '--y': y }) as CSSProperties;
  const rackAt = (place: number) => at((cols - level.slots) / 2 + place, top);

  function clear() {
    setMessage('');
    setTip(-1);
  }

  function pick(i: number) {
    if (done || state.taken.has(i)) return;
    if (full || !isFree(level, state, i)) {
      setRefused(({ id }) => ({ scale: i, id: id + 1 }));
      setMessage(full ? 'El faristol és ple. Desfés per fer-hi lloc.' : `El ${tileName(level.scales[i].tile)} té una altra fitxa a sobre.`);
      game.tone(0, 0, .035);
      return;
    }
    clear();
    const next = take(level, state, i);
    const finished = isDone(level, next.state);
    game.tone(next.gone.size ? 7 : 2);
    if (next.gone.size && !finished) game.tone(11, .09);
    game.commit({ route: [...route, i] }, { started: true, finished });
  }

  function backTo(length: number) {
    if (done || length < 0 || route.length <= length) return;
    clear();
    game.commit({ route: route.slice(0, length), undos: play.undos + 1 }, { started: length > 0 });
  }

  function hint() {
    if (done || tip >= 0) return;
    const path = solve(level, state).path;
    if (path) {
      setTip(path[0]);
      setMessage(`Agafa el ${tileName(level.scales[path[0]].tile)}.`);
      game.commit({ hints: play.hints + 1 }, { started: true });
      return;
    }
    // Un cop es perd la solució ja no torna. Busquem l’últim punt bo partint pel mig.
    let good = 0, bad = route.length;
    while (bad - good > 1) {
      const middle = (good + bad) >> 1;
      if (solve(level, replay(level, route.slice(0, middle))).path) good = middle;
      else bad = middle;
    }
    clear();
    setMessage(`Per aquí no hi havia sortida. Has tornat ${plural(route.length - good, 'fitxa', 'fitxes')} enrere, a l’últim punt bo.`);
    game.commit({ hints: play.hints + 1, undos: play.undos + 1, route: route.slice(0, good) }, { started: true });
  }

  const keyboard = useRef((_event: KeyboardEvent) => {});
  keyboard.current = event => {
    if (event.key !== 'Backspace' || event.altKey || event.ctrlKey || event.metaKey || document.querySelector('dialog[open]')) return;
    backTo(route.length - 1);
    event.preventDefault();
  };
  useEffect(() => {
    const listener = (event: KeyboardEvent) => keyboard.current(event);
    document.addEventListener('keydown', listener);
    return () => document.removeEventListener('keydown', listener);
  }, []);

  return (
    <SeriesScreen winTitle="Pinya desfullada!" game={game} onHome={onHome}
      shape={{ cols, rows: top + 1 }} stuck={stuck} ratio={gone.size / total}
      detail={`Faristol ${state.rack.length}/${level.slots}`}
      left={done ? 'Fet!' : plural(left, 'fitxa', 'fitxes')}
      status={message || (full ? 'El faristol és ple. Desfés i prova un altre ordre.' :
        stuck ? 'Han quedat fitxes soles al faristol. Desfés i prova un altre ordre.' :
          !route.length ? 'Toca una fitxa que no en tingui cap a sobre.' :
            lastSlot && !done ? 'Compte! Només queda un lloc al faristol.' : '')}
      canUndo={!done && route.length > 0} canHint={!done && tip < 0}
      onUndo={() => backTo(route.length - 1)} onReset={() => backTo(0)} onHint={hint}
      help={<>
        <p>Desfulla la pinya fitxa a fitxa fins que no en quedi cap.</p>
        <ul>
          <li>Pots agafar les fitxes que <strong>no en tenen cap a sobre</strong>. Són les que es veuen il·luminades.</li>
          <li>Cada fitxa va al faristol. Quan n’hi ha <strong>tres o més</strong> que fan un grup o una escala, marxen soles. No cal que estiguin de costat.</li>
          <li>Si el faristol <strong>s’omple</strong>, no pots continuar. Desfés i prova un altre ordre.</li>
        </ul>
        <p>Una mateixa fitxa pot completar alhora un grup i una escala. Mira què hi ha a sota abans d’agafar-ne una i vigila de no gastar les que et faran falta.</p>
      </>}>
      <div className="rj-board py-board" role="group" aria-label="Tauler del RemiPinya" key={index}
        data-stuck={stuck || undefined} data-tight={lastSlot || undefined} data-cleared={cleared || undefined}>
        <span className="py-rack" aria-hidden="true" style={{ ...rackAt(0), '--slots': level.slots } as CSSProperties}>
          {Array.from({ length: level.slots }, (_, i) => <i key={i} />)}
        </span>
        {level.scales.map(({ tile, row, x }, i) => {
          const taken = state.taken.has(i);
          const away = gone.has(tile);
          const free = !taken && isFree(level, state, i);
          const where = away ? undefined : taken ? 'rack' : free ? 'free' : 'covered';
          return (
            <button key={tile} type="button" className="rj-tile py-tile" data-scale={i} data-tile={tile} data-color={Math.floor(tile / 10)}
              data-place={where} data-gone={away || undefined} data-tip={i === tip || undefined}
              style={{ ...taken ? rackAt(places.get(tile)!) : at((cols - level.cols + x) / 2, MARGIN + row * STEP), zIndex: taken ? 20 : row + 1 }}
              disabled={taken || done} aria-hidden={away || undefined}
              aria-label={`${tileName(tile)}, ${taken ? 'al faristol' : `filera ${row + 1}${free ? '' : ', tapada'}`}`}
              onClick={() => pick(i)}>
              <TileFace tile={tile} refused={i === refused.scale && message ? refused.id : 0} />
            </button>
          );
        })}
      </div>
    </SeriesScreen>
  );
}
