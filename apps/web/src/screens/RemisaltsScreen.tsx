import { useEffect, useMemo, useRef, useState, type PointerEvent } from 'react';
import levels from '../remisalts/levels';
import { series, type Play } from '../remisalts/progress';
import { decode, firstTile, goodJumps, jumps, links, type Direction } from '../remisalts/puzzle';
import { place, SeriesScreen, TileFace, tileName } from '../series/SeriesScreen';
import { usePath } from '../series/usePath';
import { useSeries } from '../series/useSeries';
import './Remisalts.css';

const keys: Record<string, Direction> = { ArrowUp: 0, ArrowRight: 1, ArrowDown: 2, ArrowLeft: 3 };

/** Recupera la partida només si tots els salts desats són vàlids. */
function restore(index: number, play?: Play): Play {
  const level = decode(levels[index]);
  const legal = play && play.route[0] === level.path[0] && play.route.length < level.path.length &&
    play.route.every((cell, i) => !i || jumps(level, play.route.slice(0, i)).includes(cell));
  return legal ? play : { route: [level.path[0]], hints: 0, undos: 0, elapsed: 0 };
}

export function RemisaltsScreen({ onHome }: { onHome(): void }) {
  const [message, setMessage] = useState('');
  const [tip, setTip] = useState(-1);
  const [refused, setRefused] = useState({ cell: -1, id: 0 });
  const game = useSeries({ path: usePath(series), restore, steps: i => decode(levels[i]).path.length - 1, onOpen: clear });
  const { index, play } = game;
  const level = useMemo(() => decode(levels[index]), [index]);
  const swipe = useRef<{ x: number; y: number } | null>(null);
  const swiped = useRef(false);

  const { route } = play;
  const current = route[route.length - 1];
  const total = level.path.length;
  const left = total - route.length;
  const done = left === 0;
  const options = done ? [] : jumps(level, route);
  const stuck = !done && !options.length;

  function clear() {
    setMessage('');
    setTip(-1);
  }
  function save(change: Partial<Play>) {
    const length = (change.route ?? route).length;
    game.commit(change, { started: length > 1, finished: length === total });
  }

  function refuse(cell: number, text: string) {
    setRefused(({ id }) => ({ cell, id: id + 1 }));
    setMessage(text);
    game.tone(0, 0, .035);
  }

  function jump(cell: number) {
    if (done || cell === current) return;
    if (options.includes(cell)) {
      clear();
      // La nota puja a cada salt.
      game.tone(Math.min(route.length - 1, 14));
      save({ route: [...route, cell] });
      return;
    }
    const from = tileName(level.tiles[current]), to = tileName(level.tiles[cell]);
    const sameLine = cell % level.size === current % level.size ||
      Math.floor(cell / level.size) === Math.floor(current / level.size);
    refuse(cell, !links(level.tiles[current], level.tiles[cell]) ? `El ${from} i el ${to} no lliguen.` :
      sameLine ? 'Hi ha una altra fitxa al mig.' : 'Només pots saltar en línia recta.');
  }

  function go(direction: Direction) {
    if (done) return;
    const cell = firstTile(level, new Set(route), current, direction);
    if (cell >= 0) jump(cell);
    else refuse(current, 'No queda cap fitxa en aquesta direcció.');
  }

  function backTo(length: number) {
    if (done || length < 1 || route.length <= length) return;
    clear();
    save({ route: route.slice(0, length), undos: play.undos + 1 });
  }

  function hint() {
    if (done || tip >= 0) return;
    const good = goodJumps(level, route);
    const extra = route.length - 1 - good;
    if (extra) {
      setMessage(extra === 1 ? 'L’últim salt no porta enlloc. Desfés-lo i busca un altre camí.' :
        `Els últims ${extra} salts no porten enlloc. Has tornat a l’últim punt amb sortida.`);
      save({ hints: play.hints + 1, ...extra > 1 && { route: route.slice(0, good + 1), undos: play.undos + 1 } });
      return;
    }
    const target = level.path[route.length];
    setTip(target);
    setMessage(`Salta al ${tileName(level.tiles[target])}.`);
    save({ hints: play.hints + 1 });
  }

  const keyboard = useRef((_event: KeyboardEvent) => {});
  keyboard.current = event => {
    if (event.altKey || event.ctrlKey || event.metaKey || document.querySelector('dialog[open]')) return;
    if (event.key in keys) go(keys[event.key]);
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
    swiped.current = true;
    go(Math.abs(dx) > Math.abs(dy) ? dx > 0 ? 1 : 3 : dy > 0 ? 2 : 0);
  }

  return (
    <SeriesScreen winTitle="Tauler buidat!" game={game} onHome={onHome}
      shape={{ cols: level.size, rows: level.size }} stuck={stuck} ratio={(route.length - 1) / (total - 1)}
      left={done ? 'Tauler buidat!' : left === 1 ? 'Queda 1 salt' : `Queden ${left} salts`}
      status={message || (stuck ? 'Sense sortida. Desfés i prova un altre ordre.' :
        route.length === 1 ? 'Toca una fitxa marcada o llisca cap on vulguis saltar.' : '')}
      canUndo={!done && route.length > 1} canHint={!done && tip < 0}
      onUndo={() => backTo(route.length - 1)} onReset={() => backTo(1)} onHint={hint}
      help={<>
        <p>Salta de fitxa en fitxa fins que només en quedi una. La que deixes desapareix.</p>
        <ul>
          <li>Salta en horitzontal o vertical a la <strong>primera fitxa</strong> que trobis. No en pots passar cap per sobre.</li>
          <li>La nova fitxa ha de tenir el <strong>mateix número</strong> o ser l’anterior o la següent del <strong>mateix color</strong>.</li>
          <li>Les fitxes a què pots saltar tenen el marc clar. Toca-les, llisca el dit pel tauler o fes servir les fletxes.</li>
        </ul>
        <p>Cada nivell té una única solució. Busca les fitxes amb una sola parella possible. O hi passes ara o seran l’última.</p>
      </>}>
      <div className="rj-board" role="group" aria-label="Tauler del RemiSalts" data-stuck={stuck || undefined} key={index}
        onPointerDown={event => { swiped.current = false; swipe.current = { x: event.clientX, y: event.clientY }; }}
        onPointerUp={release} onPointerCancel={() => { swipe.current = null; }}>
        {level.tiles.map((tile, cell) => <span key={cell} className="rj-hole" style={place(cell, level.size)} data-used={!!tile || undefined} />)}
        {level.tiles.map((tile, cell) => {
          if (!tile) return null;
          const gone = cell !== current && route.includes(cell);
          const reachable = options.includes(cell);
          return (
            <button key={cell} className="rj-tile" style={place(cell, level.size)} data-cell={cell} data-color={Math.floor(tile / 10)}
              data-gone={gone || undefined} data-current={cell === current || undefined}
              data-reachable={reachable || undefined} data-tip={cell === tip || undefined}
              disabled={gone || done} aria-hidden={gone || undefined} aria-current={cell === current || undefined}
              aria-label={`${tileName(tile)}, fila ${Math.floor(cell / level.size) + 1}, columna ${cell % level.size + 1}${reachable ? ', hi pots saltar' : ''}`}
              onClick={() => { if (!swiped.current) jump(cell); }}>
              <TileFace tile={tile} refused={cell === refused.cell && message ? refused.id : 0} />
            </button>
          );
        })}
        <span className="rj-crown" style={place(current, level.size)} aria-hidden="true"><b>♛</b></span>
      </div>
    </SeriesScreen>
  );
}
