import { useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import { flushSync } from 'react-dom';
import levels from '../remieruga/levels';
import { series, type Play } from '../remieruga/progress';
import { begin, canBite, canFinish, decode, digests, isDone, MUSHROOM, replay, solve, step, wayTo, type Level, type State } from '../remieruga/puzzle';
import { place, plural, SeriesScreen, TileFace, tileName } from '../series/SeriesScreen';
import { usePath } from '../series/usePath';
import { useSeries } from '../series/useSeries';
import './Remieruga.css';

const keys: Record<string, [number, number]> = { ArrowUp: [0, -1], ArrowRight: [1, 0], ArrowDown: [0, 1], ArrowLeft: [-1, 0] };
// Cada passa del dibuix, i el que triga la papallona a marxar abans de la finestra de victòria.
const STEP_MS = 95, FLY_MS = 1100;

const stay = (path: readonly number[]) => path.join();

/** Afegeix unes passes al camí. Si l'eruga torna on ja era sense haver menjat, la volta no hi queda. */
function extend(level: Level, route: readonly number[], way: readonly number[]) {
  let state = begin(level);
  const now: number[] = [];
  let since = new Map([[stay(state.path), 0]]);
  for (const to of [...route, ...way]) {
    if (state.left[to]) since = new Map();
    state = step(level, state, to)!;
    now.push(to);
    const before = since.get(stay(state.path));
    if (before === undefined) since.set(stay(state.path), now.length);
    else {
      now.length = before;
      for (const [path, length] of since) if (length > before) since.delete(path);
    }
  }
  return now;
}

/** Recupera la partida només si totes les passes desades es podien fer. */
function restore(index: number, play?: Play): Play {
  const level = decode(levels[index]);
  let state: State | null = begin(level);
  for (const to of play?.route ?? []) state = state && Number.isInteger(to) ? step(level, state, to) : null;
  return play && state && !isDone(state) ? play : { route: [], hints: 0, undos: 0, elapsed: 0 };
}

/** L'eruga i on es veu cada fitxa. Les que ja s'ha acabat de menjar es queden on han fet la combinació. */
interface View { state: State; at: Record<number, number>; look: [number, number] }
const open = (level: Level): View => ({
  state: begin(level), look: [0, 0],
  at: Object.fromEntries(level.cells.flatMap((tile, cell) => tile > 0 ? [[tile, cell]] : [])),
});
function advance(level: Level, { state, at }: View, to: number): View {
  const { path, body, left } = state;
  const places = { ...at };
  // En menjar, la fitxa queda al lloc d'on ve el cap. Si no, cada fitxa va on era la d'abans.
  const eaten = left[to] ? [left[to], ...body] : body;
  eaten.forEach((tile, i) => { places[tile] = path[i]; });
  const next = step(level, state, to)!;
  next.body.forEach((tile, i) => { places[tile] = next.path[i + 1]; });
  return { state: next, at: places, look: [to % level.cols - path[0] % level.cols, Math.floor(to / level.cols) - Math.floor(path[0] / level.cols)] };
}

/** Quantes passes hi havia en acabar cada mos. */
function bitesOf(level: Level, route: readonly number[]) {
  let state = begin(level);
  return route.flatMap((to, i) => {
    const bite = state.left[to] > 0;
    state = step(level, state, to)!;
    return bite ? [i + 1] : [];
  });
}

export function RemierugaScreen({ onHome }: { onHome(): void }) {
  const [message, setMessage] = useState('');
  /** Les passes que ha marcat la pista. */
  const [tip, setTip] = useState<readonly number[]>([]);
  const [refused, setRefused] = useState({ tile: 0, times: 0 });
  // Les passes que es veuen fer. La partida ja ha avançat: només és el dibuix.
  const [walk, setWalk] = useState<{ route: number[] | null; frames: View[]; step: number }>({ route: null, frames: [], step: 0 });
  const board = useRef<HTMLDivElement>(null);
  const finger = useRef<{ id: number; x: number; y: number; cell: number; dragging: boolean } | null>(null);
  const game = useSeries({ path: usePath(series), restore, steps: i => decode(levels[i]).cells.filter(tile => tile > 0).length, onOpen: () => { clear(); finger.current = null; } });
  const { index, play } = game;
  const { route } = play;

  const level = useMemo(() => decode(levels[index]), [index]);
  const { cols, cells } = level;
  const now = useMemo(() => route.reduce((view, to) => advance(level, view, to), open(level)), [level, route]);
  const { state } = now;
  const { path, body, left } = state;
  const tiles = useMemo(() => cells.filter(tile => tile > 0), [cells]);
  const moving = walk.route === route && walk.step < walk.frames.length;
  const { state: drawn, at, look } = moving ? walk.frames[Math.min(walk.step, walk.frames.length - 1)] : now;

  const done = isDone(state);
  const hungry = useMemo(() => !done && !canBite(level, state), [done, level, state]);
  const stuck = hungry || (!done && !canFinish(body, left));
  // La parella de darrere el cap, quan només li falta una fitxa.
  const ready = drawn.body.length > 1 && drawn.left.some(tile => tile && digests([tile, drawn.body[0], drawn.body[1]]));

  useEffect(() => {
    if (!moving) return;
    const last = walk.step === walk.frames.length - 1;
    const timer = window.setTimeout(() => setWalk(walk => ({ ...walk, step: walk.step + 1 })), last ? done ? FLY_MS : 0 : STEP_MS);
    return () => window.clearTimeout(timer);
  }, [moving, walk, done]);

  function clear() {
    setMessage('');
    setTip([]);
    setRefused({ tile: 0, times: 0 });
  }

  function refuse(tile: number, why: string) {
    setRefused(({ times }) => ({ tile, times: times + 1 }));
    setMessage(why);
    game.tone(0, 0, .035);
  }

  /** Fa unes passes que ja sabem que són bones. */
  function go(way: readonly number[]) {
    if (done || !way.length) return;
    const frames: View[] = [];
    let view = now;
    for (const to of way) {
      const bite = view.state.left[to] > 0, wait = frames.length * STEP_MS / 1000;
      const next = advance(level, view, to);
      if (bite) game.tone(3, wait, .05);
      // L'últim mos ja porta la música de la victòria.
      if (bite && next.state.body.length < view.state.body.length && !isDone(next.state)) [7, 9].forEach((n, i) => game.tone(n, wait + .08 + i * .08));
      frames.push(next);
      view = next;
    }
    const onTip = way.every((to, i) => tip[i] === to) ? tip.slice(way.length) : [];
    clear();
    setTip(onTip);
    const after = extend(level, route, way), finished = isDone(view.state);
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) setWalk({ route: after, frames: [], step: 0 });
    else setWalk({ route: after, frames, step: 0 });
    game.commit({ route: after }, { started: true, finished });
  }

  function backTo(length: number) {
    if (done || length < 0 || route.length <= length) return;
    clear();
    game.commit({ route: route.slice(0, length), undos: play.undos + 1 }, { started: length > 0 });
  }
  /** Desfà el tros caminat des de l'últim mos o, si no n'hi ha cap, el mos i el camí que hi portava. */
  const undo = () => backTo(bitesOf(level, route).filter(length => length < route.length).pop() ?? 0);

  function hint() {
    if (done || tip.length) return;
    clear();
    const { way } = solve(level, state);
    if (way) {
      const bite = way.findIndex(to => left[to]);
      setTip(way.slice(0, bite + 1));
      setMessage(`Ves a buscar el ${tileName(left[way[bite]])}${bite ? ' pel camí marcat' : ''}.`);
      game.commit({ hints: play.hints + 1 }, { started: true });
      return;
    }
    // Un cop es perd la solució ja no torna. Busquem l'últim punt bo partint pel mig.
    let good = 0, bad = route.length;
    while (bad - good > 1) {
      const middle = (good + bad) >> 1;
      if (solve(level, replay(level, route.slice(0, middle))).way) good = middle;
      else bad = middle;
    }
    const bites = bitesOf(level, route).filter(length => length > good).length;
    setMessage(`Així no s’ho podia menjar tot. Has tornat ${bites ? plural(bites, 'mos', 'mossos') : 'unes passes'} enrere, a l’últim punt bo.`);
    game.commit({ hints: play.hints + 1, undos: play.undos + 1, route: route.slice(0, good) }, { started: true });
  }

  /** Va cap a una casella pel camí més curt, o pel que ha marcat la pista. */
  function goTo(cell: number) {
    if (done || cell === path[0]) return;
    if (cells[cell] === MUSHROOM) return refuse(0, 'L’eruga no pot passar pels bolets.');
    const marked = tip.indexOf(cell);
    if (marked >= 0) return go(tip.slice(0, marked + 1));
    const way = wayTo(level, state, cell);
    if (path.includes(cell) && way?.length !== 1) return refuse(0, 'L’eruga no pot passar per sobre d’ella mateixa.');
    if (!way) return refuse(left[cell], left[cell] ? 'L’eruga no arriba a aquesta fitxa. Fes-li lloc o menja’n una altra.' : 'L’eruga no hi pot arribar des d’aquí.');
    go(way);
  }

  function cellAt(x: number, y: number) {
    const box = board.current!.getBoundingClientRect();
    const col = Math.floor((x - box.left) / box.width * cols), row = Math.floor((y - box.top) / box.height * cells.length / cols);
    return col < 0 || row < 0 || col >= cols || row >= cells.length / cols ? -1 : row * cols + col;
  }
  function press(event: PointerEvent) {
    if (done || finger.current || event.button) return;
    const cell = cellAt(event.clientX, event.clientY);
    if (cell < 0) return;
    // Qui juga de pressa no ha d'esperar que l'eruga s'aturi.
    setWalk({ route: null, frames: [], step: 0 });
    finger.current = { id: event.pointerId, x: event.clientX, y: event.clientY, cell, dragging: false };
    board.current!.setPointerCapture(event.pointerId);
  }
  function move(event: PointerEvent) {
    const gesture = finger.current;
    if (gesture?.id !== event.pointerId || done) return;
    const { clientX: x, clientY: y } = event;
    const cell = cellAt(x, y);
    if (!gesture.dragging && cell === gesture.cell) return;
    // Amb un gest ràpid, el dit es pot saltar caselles.
    const pieces = Math.ceil(Math.hypot(x - gesture.x, y - gesture.y) / (board.current!.clientWidth / cols / 3));
    const passed = gesture.dragging ? [] : [gesture.cell];
    for (let i = 1; i <= pieces; i++) passed.push(cellAt(gesture.x + (x - gesture.x) * i / pieces, gesture.y + (y - gesture.y) * i / pieces));
    Object.assign(gesture, { x, y, dragging: true });
    const way: number[] = [];
    let view = state;
    for (const to of passed) {
      if (to < 0 || to === view.path[0] || isDone(view)) continue;
      // En diagonal, l'eruga hi va per la casella buida del costat.
      const next = step(level, view, to) ? [to] : view.path.includes(to) || cells[to] === MUSHROOM ? null : wayTo(level, view, to);
      if (!next || next.length > 2) continue;
      way.push(...next);
      view = replay(level, next, view);
    }
    // El moviment següent ha de trobar l'eruga on és ara.
    if (way.length) flushSync(() => go(way));
  }
  function release(event: PointerEvent) {
    const gesture = finger.current;
    if (gesture?.id !== event.pointerId) return;
    finger.current = null;
    if (!gesture.dragging) goTo(gesture.cell);
  }

  const keyboard = useRef((_event: KeyboardEvent) => {});
  keyboard.current = event => {
    if (event.altKey || event.ctrlKey || event.metaKey || document.querySelector('dialog[open]')) return;
    if (event.key in keys) {
      const [dx, dy] = keys[event.key], to = path[0] + dx + dy * cols;
      const inside = path[0] % cols + dx >= 0 && path[0] % cols + dx < cols && to >= 0 && to < cells.length;
      if (inside && step(level, state, to)) go([to]);
      else if (!done) refuse(0, inside && cells[to] === MUSHROOM ? 'L’eruga no pot passar pels bolets.' : 'L’eruga no pot anar cap allà.');
    } else if (event.key === 'Backspace') undo();
    else return;
    event.preventDefault();
  };
  useEffect(() => {
    const listener = (event: KeyboardEvent) => keyboard.current(event);
    document.addEventListener('keydown', listener);
    return () => document.removeEventListener('keydown', listener);
  }, []);

  const rest = left.filter(tile => tile).length + body.length;
  const where = (cell: number) => `fila ${Math.floor(cell / cols) + 1}, columna ${cell % cols + 1}`;
  return (
    // La finestra de victòria espera que la papallona hagi sortit.
    <SeriesScreen winTitle="Ja és papallona!" game={{ ...game, won: game.won && !moving }} onHome={onHome}
      shape={{ cols, rows: cells.length / cols }} stuck={stuck} ratio={1 - rest / tiles.length}
      left={done ? 'Papallona!' : plural(rest, 'fitxa', 'fitxes')}
      status={message || (hungry ? 'L’eruga ja no arriba a cap fitxa. Desfés i prova un altre camí.' :
        stuck ? 'Aquestes fitxes ja no es poden repartir totes. Desfés i prova un altre ordre.' :
          !route.length ? 'Toca una fitxa perquè l’eruga hi vagi, o arrossega-la pel camí que vulguis.' : '')}
      canUndo={!done && route.length > 0} canHint={!done && !tip.length}
      onUndo={undo} onReset={() => backTo(0)} onHint={hint}
      help={<>
        <p>L’eruga ha de menjar i pair totes les fitxes per ser papallona.</p>
        <ul>
          <li>Toca una casella i <strong>hi va pel camí més curt</strong>. També la pots arrossegar per on vulguis que passi, o fer servir les fletxes del teclat.</li>
          <li>Cada fitxa que es menja li queda <strong>just darrere el cap</strong> i la fa més llarga. No pot passar pels bolets ni per sobre d’ella mateixa.</li>
          <li>Quan <strong>les tres últimes</strong> fan un grup (el mateix número en colors diferents) o una escala (números seguits d’un color, pujant o baixant), les paeix i s’escurça.</li>
        </ul>
        <p>Pots deixar fitxes a mig fer i acabar-les després: quan paeix les del davant, les de darrere tornen a quedar al costat del cap. Una vora daurada marca la parella que només espera una fitxa.</p>
      </>}>
      <div className="rj-board re-board" ref={board} role="group" aria-label="Tauler del RemiEruga" key={index}
        data-stuck={stuck || undefined} data-still={!moving || undefined}
        onPointerDown={press} onPointerMove={move} onPointerUp={release} onPointerCancel={() => { finger.current = null; }}>
        {cells.map((tile, cell) => tile === MUSHROOM
          ? <span key={cell} className="rj-hole re-mushroom" style={place(cell, cols)} role="img" aria-label={'Bolet, ' + where(cell)}><i /></span>
          : <span key={cell} className="rj-hole re-grass" style={place(cell, cols)} data-way={tip.slice(0, -1).includes(cell) || undefined} />)}
        {tiles.map(tile => {
          const cell = at[tile], eaten = drawn.body.indexOf(tile), waiting = drawn.left.includes(tile), gone = eaten < 0 && !waiting;
          return (
            <button key={tile} type="button" className="rj-tile re-tile" data-tile={tile} data-color={Math.floor(tile / 10)} style={place(cell, cols)}
              data-eaten={!waiting || undefined} data-gone={gone || undefined} data-ready={(ready && eaten >= 0 && eaten < 2) || undefined}
              data-tip={(waiting && tip.length > 0 && cell === tip[tip.length - 1]) || undefined}
              disabled={gone || done} aria-hidden={gone || undefined}
              aria-label={tileName(tile) + (waiting ? ', ' + where(cell) : `, a l’eruga, ${eaten + 1} darrere el cap`)}
              // Els tocs arriben pel gest del tauler. Aquí només hi ha el teclat i els lectors de pantalla.
              onClick={event => { if (event.detail === 0) goTo(cell); }}>
              <TileFace tile={tile} refused={refused.tile === tile ? refused.times : 0} />
            </button>
          );
        })}
        <span className="re-head" role="img" aria-label={(done ? 'Papallona, ' : 'Cap de l’eruga, ') + where(drawn.path[0])}
          data-cell={drawn.path[0]} data-done={isDone(drawn) || undefined} data-sad={stuck && !moving || undefined}
          style={{ ...place(drawn.path[0], cols), '--lx': look[0], '--ly': look[1] } as CSSProperties}>
          <Head key={refused.tile ? 0 : refused.times} refused={!refused.tile && refused.times > 0} />
        </span>
      </div>
    </SeriesScreen>
  );
}

function Head({ refused }: { refused: boolean }) {
  return (
    <svg viewBox="0 0 100 100" aria-hidden="true" data-refused={refused || undefined}>
      <g className="re-wings">
        <path d="M50 52C30 4-10 2-6 32c2 18 26 26 56 24zM50 52C70 4 110 2 106 32c-2 18-26 26-56 24z" />
        <path d="M50 54C20 54 4 70 14 86c10 14 30 0 36-24zM50 54c30 0 46 16 36 32-10 14-30 0-36-24z" />
      </g>
      <path className="re-feelers" d="M38 24Q34 6 22 5M62 24Q66 6 78 5" />
      <circle className="re-face" cx="50" cy="54" r="38" />
      <g className="re-eyes"><circle cx="36" cy="50" r="11" /><circle cx="64" cy="50" r="11" /></g>
      <g className="re-pupils"><circle cx="36" cy="50" r="5.5" /><circle cx="64" cy="50" r="5.5" /></g>
      <path className="re-smile" d="M38 71q12 10 24 0" />
      <path className="re-frown" d="M39 76q11-9 22 0" />
    </svg>
  );
}
