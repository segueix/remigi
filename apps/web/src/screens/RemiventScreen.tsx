import { useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import { ArrowIcon } from '../components/icons';
import levels from '../remivent/levels';
import { series, type Play } from '../remivent/progress';
import { blow, canClear, decode, ROCK, search, tilesLeft, winds, type Board, type Wind } from '../remivent/puzzle';
import { place, plural, SeriesScreen, TileFace, tileName } from '../series/SeriesScreen';
import { usePath } from '../series/usePath';
import { useSeries } from '../series/useSeries';
import './Remivent.css';

const keys: Record<string, Wind> = { ArrowUp: 0, ArrowRight: 1, ArrowDown: 2, ArrowLeft: 3 };
const names = ['cap amunt', 'cap a la dreta', 'cap avall', 'cap a l’esquerra'];
// Als botons, l’ordre de les fletxes del teclat.
const buttons: Wind[] = [3, 0, 2, 1];
const third = 'fent servir el mínim de vents';

const replay = (board: Board, route: readonly Wind[]) => route.reduce((now, wind) => blow(now, wind).board, board);

/** Recupera la partida només si tots els vents desats movien alguna fitxa. */
function restore(index: number, play?: Play): Play {
  let { board } = decode(levels[index]);
  const legal = play?.route.every(wind => {
    if (!winds.includes(wind) || !tilesLeft(board)) return false;
    const next = blow(board, wind);
    board = next.board;
    return next.moved;
  });
  return play && legal && tilesLeft(board) ? play : { route: [], hints: 0, undos: 0, elapsed: 0 };
}

export function RemiventScreen({ onHome }: { onHome(): void }) {
  const [message, setMessage] = useState('');
  const [tip, setTip] = useState(-1);
  const [refused, setRefused] = useState(0);
  const game = useSeries({ path: usePath(series), restore, steps: i => decode(levels[i]).shortest, onOpen: clear });
  const { index, play } = game;
  const { route } = play;
  const level = useMemo(() => decode(levels[index]), [index]);
  const swipe = useRef<{ x: number; y: number } | null>(null);

  // On és cada fitxa. Les que han marxat es queden on han fet la combinació.
  const { board, cells, gone } = useMemo(() => {
    const cells = new Map<number, number>();
    const gone = new Set<number>();
    const locate = (now: Board) => now.forEach((tile, cell) => { if (tile > 0) cells.set(tile, cell); });
    let board = level.board;
    locate(board);
    for (const wind of route) {
      const next = blow(board, wind);
      locate(next.landed);
      for (const cell of next.gone) gone.add(next.landed[cell]);
      board = next.board;
    }
    return { board, cells, gone };
  }, [level, route]);

  const total = cells.size;
  const left = total - gone.size;
  const done = left === 0;
  const stuck = useMemo(() => tilesLeft(board) > 0 && !canClear(board), [board]);

  function clear() {
    setMessage('');
    setTip(-1);
    setRefused(0);
  }

  function push(wind: Wind) {
    if (done) return;
    const next = blow(board, wind);
    if (!next.moved) {
      setRefused(n => n + 1);
      setMessage(`Cap fitxa no es pot moure ${names[wind]}.`);
      game.tone(0, 0, .035);
      return;
    }
    clear();
    const finished = !tilesLeft(next.board);
    game.tone(next.gone.size ? 7 : 2);
    if (next.gone.size && !finished) game.tone(11, .09);
    const now = [...route, wind];
    // La tercera estrella compta els vents de més, no els assajos desfets.
    game.commit({ route: now, undos: finished ? now.length - level.shortest : 0 }, { started: true, finished });
  }

  function backTo(length: number) {
    if (done || route.length <= length) return;
    clear();
    game.commit({ route: route.slice(0, length) }, { started: length > 0 });
  }

  function hint() {
    if (done || tip >= 0) return;
    const path = search(board).path;
    if (path) {
      setTip(path[0]);
      setMessage(`Fes bufar el vent ${names[path[0]]}.`);
      game.commit({ hints: play.hints + 1 }, { started: true });
      return;
    }
    // Un cop es perd la solució ja no torna. Busquem l’últim punt bo partint pel mig.
    let good = 0, bad = route.length;
    while (bad - good > 1) {
      const middle = (good + bad) >> 1;
      if (search(replay(level.board, route.slice(0, middle))).path) good = middle;
      else bad = middle;
    }
    clear();
    setMessage(`Així sobraran fitxes. Has tornat ${plural(route.length - good, 'vent', 'vents')} enrere, a l’últim punt amb sortida.`);
    game.commit({ hints: play.hints + 1, route: route.slice(0, good) }, { started: true });
  }

  const keyboard = useRef((_event: KeyboardEvent) => {});
  keyboard.current = event => {
    if (event.altKey || event.ctrlKey || event.metaKey || document.querySelector('dialog[open]')) return;
    if (event.key in keys) push(keys[event.key]);
    else if (event.key === 'Backspace') backTo(route.length - 1);
    else return;
    event.preventDefault();
  };
  useEffect(() => {
    const listener = (event: KeyboardEvent) => keyboard.current(event);
    document.addEventListener('keydown', listener);
    return () => document.removeEventListener('keydown', listener);
  }, []);

  function release(event: PointerEvent) {
    const start = swipe.current;
    swipe.current = null;
    if (!start) return;
    const dx = event.clientX - start.x, dy = event.clientY - start.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
    push(Math.abs(dx) > Math.abs(dy) ? dx > 0 ? 1 : 3 : dy > 0 ? 2 : 0);
  }

  return (
    <SeriesScreen winTitle="Cel net!" game={game} onHome={onHome}
      shape={{ cols: level.size, rows: level.size }} stuck={stuck} ratio={gone.size / total}
      detail={`Vents ${route.length}/${level.shortest}`}
      left={done ? 'Cel net!' : plural(left, 'fitxa', 'fitxes')}
      status={message || (stuck ? 'Aquestes fitxes ja no es poden ajuntar. Desfés i prova un altre vent.' :
        !route.length ? 'Llisca el dit pel tauler cap on vulguis que bufi el vent.' : '')}
      canUndo={!done && route.length > 0} canHint={!done && tip < 0}
      onUndo={() => backTo(route.length - 1)} onReset={() => backTo(0)} onHint={hint}
      third={{ rule: third, result: extra => extra ? plural(extra, 'vent de més', 'vents de més') : 'els vents justos' }}
      tools={buttons.map(wind => <button key={wind} type="button" className="rv-wind" data-wind={wind} data-tip={wind === tip || undefined}
        disabled={done} aria-label={'Bufa ' + names[wind]} onClick={() => push(wind)}><ArrowIcon /></button>)}
      help={<>
        <p>Fes bufar el vent fins que no quedi cap fitxa al tauler.</p>
        <ul>
          <li>El vent empeny <strong>totes les fitxes alhora</strong> fins que topen amb la vora, una pedra o una altra fitxa.</li>
          <li>Quan s’aturen, marxen les combinacions de <strong>tres fitxes o més en línia recta</strong>: el mateix número en colors diferents o una escala del mateix color, pujant o baixant.</li>
          <li>Llisca el dit pel tauler, toca una fletxa o fes servir les del teclat.</li>
        </ul>
        <p>No facis marxar una fitxa que necessitis per a una altra combinació. A dalt veus els vents que portes i el mínim possible. Els que desfàs no compten.</p>
      </>}>
      <div className="rj-board rv-board" role="group" aria-label="Tauler del RemiVent" data-stuck={stuck || undefined} key={index}
        onPointerDown={event => { swipe.current = { x: event.clientX, y: event.clientY }; }}
        onPointerUp={release} onPointerCancel={() => { swipe.current = null; }}>
        {level.board.map((tile, cell) => <span key={cell} className={tile === ROCK ? 'rj-hole rv-rock' : 'rj-hole'} style={place(cell, level.size)}
          {...tile === ROCK && { role: 'img', 'aria-label': `Pedra, ${where(cell, level.size)}` }} />)}
        {[...cells].map(([tile, cell]) => (
          <span key={tile} className="rj-tile rv-tile" role="img" style={place(cell, level.size)} data-tile={tile} data-cell={cell}
            data-color={Math.floor(tile / 10)} data-gone={gone.has(tile) || undefined} aria-hidden={gone.has(tile) || undefined}
            aria-label={`${tileName(tile)}, ${where(cell, level.size)}`}>
            <TileFace tile={tile} refused={gone.has(tile) ? 0 : refused} />
          </span>
        ))}
        {route.length > 0 && <span className="rv-gust" key={route.length} aria-hidden="true"
          style={{ '--turn': (route[route.length - 1] - 1) * 90 + 'deg' } as CSSProperties}><i /><i /><i /></span>}
      </div>
    </SeriesScreen>
  );
}

const where = (cell: number, size: number) => `fila ${Math.floor(cell / size) + 1}, columna ${cell % size + 1}`;
