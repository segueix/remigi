import { useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent } from 'react';
import { layout, sideOf } from '../remisardana/circle';
import levels from '../remisardana/levels';
import { series, type Play } from '../remisardana/progress';
import { decode, remove, sets, solve, stretch, type Ring } from '../remisardana/puzzle';
import { numberOf } from '../remisalts/puzzle';
import { plural, SeriesScreen, TileFace, tileName } from '../series/SeriesScreen';
import { usePath } from '../series/usePath';
import { useSeries } from '../series/useSeries';
import './Remisardana.css';

const replay = (ring: Ring, route: readonly number[][]) => route.reduce(remove, ring);
const same = (a: readonly number[], b: readonly number[]) => a.length === b.length && a.every(tile => b.includes(tile));
const nameOf = (tiles: readonly number[]) => numberOf(tiles[0]) === numberOf(tiles[1]) ?
  `el grup de ${tiles.length} fitxes amb el número ${numberOf(tiles[0])}` :
  `l’escala ${tiles.map(numberOf).join('-')} de color ${tileName(tiles[0]).split(' ')[1]}`;

/** Recupera la partida només si tots els conjunts desats es podien treure. */
function restore(index: number, play?: Play): Play {
  let ring = decode(levels[index]);
  const legal = play?.route.every(tiles => {
    if (!sets(ring).some(set => same(set, tiles))) return false;
    ring = remove(ring, tiles);
    return true;
  });
  return play && legal && ring.length ? play : { route: [], hints: 0, undos: 0, elapsed: 0 };
}

export function RemisardanaScreen({ onHome }: { onHome(): void }) {
  const [message, setMessage] = useState('');
  const [tip, setTip] = useState<number[]>([]);
  const [chosen, setChosen] = useState<number[]>([]);
  const [refused, setRefused] = useState({ tile: 0, id: 0 });
  const board = useRef<HTMLDivElement>(null);
  // La tria viu també aquí perquè un gest ràpid hi afegeix fitxes abans que es torni a pintar.
  const live = useRef<number[]>([]);
  const drag = useRef<{ id: number; start: number; previous: number[]; moved: boolean } | null>(null);
  const game = useSeries({ path: usePath(series), restore, steps: i => levels[i].length, onOpen: clear });
  const { index, play } = game;
  const { route } = play;

  const full = useMemo(() => decode(levels[index]), [index]);
  const ring = useMemo(() => replay(full, route), [full, route]);
  const side = sideOf(full.length);
  const spots = useMemo(() => {
    const places = layout(full.length, ring.map(tile => full.indexOf(tile)));
    return new Map(ring.map((tile, i) => [tile, { x: places[i].x + side / 2, y: places[i].y + side / 2 }]));
  }, [full, ring, side]);
  const done = !ring.length;
  const stuck = !done && !sets(ring).length;

  function draw(next: number[]) {
    live.current = next;
    setChosen(next);
  }
  function clear() {
    setMessage('');
    setTip([]);
    live.current = [];
    setChosen([]);
  }
  function refuse(tile: number, text: string) {
    draw([]);
    setRefused(({ id }) => ({ tile, id: id + 1 }));
    setMessage(text);
    game.tone(0, 0, .035);
  }

  function focus(place: number) {
    const tile = ring[(place + ring.length) % ring.length];
    board.current?.querySelector<HTMLButtonElement>(`[data-tile="${tile}"]`)?.focus({ preventScroll: true });
  }
  function take(tiles: number[]) {
    clear();
    const finished = tiles.length === ring.length;
    // Qui juga amb el teclat continua per la fitxa que ve després.
    if (!finished && tiles.includes(Number((document.activeElement as HTMLElement | null)?.dataset.tile))) {
      focus(ring.indexOf(tiles[tiles.length - 1]) + 1);
    }
    tiles.forEach((_, i) => game.tone(Math.min(route.length, 5) + i, i * .06));
    game.commit({ route: [...route, tiles] }, { started: true, finished });
  }
  function backTo(length: number) {
    if (done || length < 0 || route.length <= length) return;
    clear();
    game.commit({ route: route.slice(0, length), undos: play.undos + 1 }, { started: length > 0 });
  }
  function undo() {
    if (live.current.length) clear();
    else backTo(route.length - 1);
  }

  /** Amb dos tocs n’hi ha prou: el d’un extrem i el de l’altre. */
  function tap(tile: number) {
    if (done) return;
    const current = live.current;
    setMessage('');
    if (current.includes(tile)) {
      if (current.length > 2) take(current);
      else draw(current.filter(t => t !== tile));
      return;
    }
    const next = current.length ? stretch(ring, current, tile) : null;
    if (!next) {
      game.tone(0);
      draw([tile]);
      return;
    }
    // Qui les toca una a una potser en vol quatre. Si n’hi pot haver una més, esperem.
    const longer = sets(ring).some(set => set.length > next.length && next.every(t => set.includes(t)));
    if (next.length > 2 && !(current.length === 2 && next.length === 3 && longer)) take(next);
    else {
      game.tone(next.length - 1);
      draw(next);
    }
  }

  /** La fitxa que hi ha més a prop del dit. */
  function tileAt(x: number, y: number) {
    const box = board.current!.getBoundingClientRect();
    const px = (x - box.left) / box.width * side, py = (y - box.top) / box.height * side;
    let best = 0, near = .72;
    for (const [tile, spot] of spots) {
      const distance = Math.hypot(spot.x - px, spot.y - py);
      if (distance < near) [best, near] = [tile, distance];
    }
    return best;
  }

  function press(event: PointerEvent) {
    if (done || drag.current || event.button) return;
    const start = tileAt(event.clientX, event.clientY);
    if (!start) return;
    drag.current = { id: event.pointerId, start, previous: live.current, moved: false };
    board.current!.setPointerCapture(event.pointerId);
  }

  function move(event: PointerEvent) {
    const gesture = drag.current;
    if (gesture?.id !== event.pointerId) return;
    const tile = tileAt(event.clientX, event.clientY);
    if (!tile || (!gesture.moved && tile === gesture.start)) return;
    if (!gesture.moved) {
      gesture.moved = true;
      setMessage('');
      draw([gesture.start]);
    }
    const next = tile === gesture.start ? [tile] : stretch(ring, [gesture.start], tile);
    if (!next || same(next, live.current)) return;
    game.tone(next.length - 1);
    draw(next);
  }

  function release(event: PointerEvent) {
    const gesture = drag.current;
    if (gesture?.id !== event.pointerId) return;
    drag.current = null;
    if (!gesture.moved) {
      if (tileAt(event.clientX, event.clientY) === gesture.start) tap(gesture.start);
    } else if (live.current.length > 2) take(live.current);
    else refuse(gesture.start, 'Han de ser tres fitxes o més de costat que facin un grup o una escala.');
  }

  function cancel() {
    if (drag.current) draw(drag.current.previous);
    drag.current = null;
  }

  function hint() {
    if (done || tip.length) return;
    clear();
    const path = solve(ring).path;
    if (path) {
      setTip(path[0]);
      setMessage(`Treu ${nameOf(path[0])}.`);
      game.commit({ hints: play.hints + 1 }, { started: true });
      return;
    }
    // Un cop es perd la solució ja no torna: l’últim punt bo és el més llarg que encara en té.
    let good = route.length - 1;
    while (!solve(replay(full, route.slice(0, good))).path) good--;
    setMessage(`Per aquí no hi havia sortida. Has tornat ${plural(route.length - good, 'jugada', 'jugades')} enrere, a l’últim punt bo.`);
    game.commit({ hints: play.hints + 1, undos: play.undos + 1, route: route.slice(0, good) }, { started: true });
  }

  function arrows(event: ReactKeyboardEvent, tile: number) {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
    if (!step) return;
    event.preventDefault();
    focus(ring.indexOf(tile) + step);
  }

  const keyboard = useRef((_event: KeyboardEvent) => {});
  keyboard.current = event => {
    if (event.altKey || event.ctrlKey || event.metaKey || document.querySelector('dialog[open]')) return;
    if (event.key === 'Escape') draw([]);
    else if (event.key === 'Backspace') undo();
    else return;
    event.preventDefault();
  };
  useEffect(() => {
    const listener = (event: KeyboardEvent) => keyboard.current(event);
    document.addEventListener('keydown', listener);
    return () => document.removeEventListener('keydown', listener);
  }, []);

  const points = (tiles: Ring) => tiles.map(tile => { const { x, y } = spots.get(tile)!; return x.toFixed(2) + ',' + y.toFixed(2); }).join(' ');
  const gone = full.length - ring.length;
  return (
    <SeriesScreen winTitle="Sardana acabada!" game={game} onHome={onHome}
      shape={{ cols: side, rows: side }} stuck={stuck} ratio={gone / full.length}
      left={done ? 'Fet!' : plural(ring.length, 'fitxa', 'fitxes')}
      status={message || (stuck ? 'No queda cap grup ni cap escala. Desfés i prova un altre ordre.' :
        drag.current?.moved ? chosen.length > 2 ? `Deixa anar per treure’n ${chosen.length}.` : 'Continua fins a tres fitxes o més.' :
          chosen.length > 2 ? 'Torna-la a tocar per treure’n tres, o toca la següent per treure’n més.' :
            chosen.length ? 'Ara toca l’altre extrem del grup o de l’escala.' :
              !route.length ? 'Ressegueix tres fitxes o més de costat que facin un grup o una escala.' : '')}
      canUndo={!done && route.length + chosen.length > 0} canHint={!done && !tip.length}
      onUndo={undo} onReset={() => route.length ? backTo(0) : clear()} onHint={hint}
      help={<>
        <p>Treu fitxes de la rotllana fins que no en quedi cap.</p>
        <ul>
          <li>Pots treure <strong>tres fitxes o més de costat</strong> que facin un <strong>grup</strong> (el mateix número en colors diferents) o una <strong>escala</strong> (números seguits d’un color, per ordre, pujant o baixant).</li>
          <li>Ressegueix-les amb el dit, o toca la primera i l’última.</li>
          <li>Quan marxen, la rotllana es tanca i les fitxes del costat <strong>es donen la mà</strong>. Així surten grups i escales nous.</li>
        </ul>
        <p>L’ordre ho és tot. Abans de treure res, mira quines fitxes quedaran juntes. De vegades convé treure’n tres i deixar-ne una per a després.</p>
      </>}>
      <div className="rj-board sa-board" ref={board} role="group" aria-label="Rotllana del RemiSardana" key={index}
        data-stuck={stuck || undefined} data-drawing={chosen.length > 0 || undefined}
        onPointerDown={press} onPointerMove={move} onPointerUp={release} onPointerCancel={cancel}>
        <span className="sa-floor" aria-hidden="true" />
        <svg className="sa-hands" viewBox={`0 0 ${side} ${side}`} aria-hidden="true">
          {ring.length > 1 && <polygon key={ring.length} points={points(ring)} />}
          {chosen.length > 0 && <polyline points={points(chosen.length > 1 ? chosen : [chosen[0], chosen[0]])} />}
        </svg>
        {full.map(tile => {
          const spot = spots.get(tile);
          return (
            <button key={tile} type="button" className="rj-tile sa-tile" data-tile={tile} data-color={Math.floor(tile / 10)}
              // Les que marxen van cap al mig de la plaça.
              style={{ '--x': (spot?.x ?? side / 2) - .5, '--y': (spot?.y ?? side / 2) - .5 } as CSSProperties}
              data-gone={!spot || undefined} data-chosen={chosen.includes(tile) || undefined} data-tip={tip.includes(tile) || undefined}
              disabled={!spot || done} aria-hidden={!spot || undefined} aria-pressed={chosen.includes(tile)}
              aria-label={`${tileName(tile)}${spot ? `, ${ring.indexOf(tile) + 1} de ${ring.length}` : ''}`}
              onKeyDown={event => arrows(event, tile)}
              // Els tocs arriben pel gest del tauler. Aquí només hi ha el teclat i els lectors de pantalla.
              onClick={event => { if (event.detail === 0) tap(tile); }}>
              <TileFace tile={tile} refused={tile === refused.tile && message ? refused.id : 0} />
            </button>
          );
        })}
      </div>
    </SeriesScreen>
  );
}
