import { useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import levels from '../remimoll/levels';
import { series, type Play } from '../remimoll/progress';
import { begin, canFinish, decode, DOCK, fits, isDone, moves as movesOf, replay, shipAt, solve, step, type Level, type Move, type State } from '../remimoll/puzzle';
import { plural, SeriesScreen, TileFace, tileName } from '../series/SeriesScreen';
import { usePath } from '../series/usePath';
import { useSeries } from '../series/useSeries';
import './Remimoll.css';

// El port fa 100 unitats d'ample. A dalt hi ha els vaixells, al mig el moll i a baix la cua.
const HEIGHT = 97, SEA = 13, QUAY = 53, YARD = 75;
// El que triga un vaixell ple a salpar, i el que es veu marxar l'últim abans de la finestra de victòria.
const LOADED_MS = 230, SAIL_MS = 800;

/** Recupera la partida només si tots els moviments desats es podien fer. */
function restore(index: number, play?: Play): Play {
  const level = decode(levels[index]);
  let state: State | null = begin(level);
  for (const move of play?.moves ?? []) state = state && move ? step(level, state, move) : null;
  return play && state && !isDone(level, state) ? play : { moves: [], hints: 0, undos: 0, elapsed: 0 };
}

/** On es dibuixa un vaixell o una fitxa, i a quina escala. */
interface Spot { x: number; y: number; k: number; away?: boolean }
/** El lloc de cada fitxa damunt del vaixell. Les dues primeres van a sota. */
const slotOf = (size: number, n: number) => size === 3 && n === 2 ? { x: 8.5, y: 1.5 } : { x: 2 + 13 * (n % 2), y: 14.5 - 13 * (n >> 1) };
const berthOf = (n: number): Spot => ({ x: 31 + 17.5 * n, y: 56.6, k: 1.18 });

/** El dibuix d'una situació. El vaixell `held` ja és ple, però encara és amarrat. */
function sceneOf(level: Level, state: State, held: number) {
  const { queue, ships, moorings } = level, { next, spots, cargo, dock } = state;
  let waiting = 0;
  const boats = ships.map((size, i): Spot => {
    const full = cargo[i].length === size, x = 100 / moorings * (spots[i] + .5) - 15;
    if (full && i !== held) return { x: x + 24, y: 0, k: .22, away: true };
    // Mentre no marxi el d'abans, el que ve no pot amarrar.
    if (spots[i] < 0 || (held >= 0 && i !== held && spots[i] === spots[held])) return { x: 4 + 12 * waiting++, y: 1.4, k: .31 };
    return { x, y: 15.5, k: 1 };
  });
  const tiles: Record<number, Spot> = {};
  queue.slice(next).forEach((tile, i) => { tiles[tile] = i ? { x: 2.7 + (i - 1) % 10 * 9.5, y: 77 + 9.7 * Math.floor((i - 1) / 10), k: .72 } : { x: 5, y: 56.6, k: 1.18 }; });
  dock.forEach((tile, i) => { if (tile) tiles[tile] = berthOf(i); });
  cargo.forEach((load, i) => load.forEach((tile, n) => {
    const { x, y, k, away } = boats[i], slot = slotOf(ships[i], n);
    tiles[tile] = { x: x + slot.x * k, y: y + slot.y * k, k, away };
  }));
  return { boats, tiles };
}
const at = ({ x, y, k }: Spot) => ({ '--x': x, '--y': y, '--k': k } as CSSProperties);

type Zone = { kind: 'ship' | 'berth'; n: number } | { kind: 'front' | 'quay' | 'yard' } | null;

export function RemimollScreen({ onHome }: { onHome(): void }) {
  const [message, setMessage] = useState('');
  const [tip, setTip] = useState<Move | null>(null);
  /** La fitxa del moll que s'ha triat. Si no n'hi ha cap, es carrega la que arriba. */
  const [picked, setPicked] = useState(0);
  const [refused, setRefused] = useState({ tile: 0, times: 0 });
  const [offset, setOffset] = useState<{ tile: number; x: number; y: number } | null>(null);
  // El vaixell que s'acaba d'omplir. La partida ja ha avançat: només és el dibuix.
  const [sail, setSail] = useState<{ moves: Move[] | null; ship: number; gone: boolean }>({ moves: null, ship: -1, gone: false });
  const board = useRef<HTMLDivElement>(null);
  const finger = useRef<{ id: number; x: number; y: number; zone: Zone; tile: number; dragging: boolean } | null>(null);
  const game = useSeries({ path: usePath(series), restore, steps: i => decode(levels[i]).queue.length, onOpen: () => { clear(); finger.current = null; } });
  const { index, play } = game;
  const { moves } = play;

  const level = useMemo(() => decode(levels[index]), [index]);
  const state = useMemo(() => replay(level, moves), [level, moves]);
  const { queue, ships, moorings, berths } = level, { next, cargo, dock } = state;
  const sailing = sail.moves === moves, held = sailing && !sail.gone ? sail.ship : -1;
  const scene = useMemo(() => sceneOf(level, state, held), [level, state, held]);

  const done = isDone(level, state);
  const blocked = useMemo(() => !done && !movesOf(level, state).length, [done, level, state]);
  const stuck = blocked || (!done && !canFinish(level, state));
  const arriving = queue[next] ?? 0, stored = dock.filter(tile => tile);
  // Quan ja no n'arriba cap, l'última del moll no s'ha de triar.
  const active = offset?.tile ?? (stored.includes(picked) ? picked : arriving || (stored.length === 1 ? stored[0] : 0));
  const docked = Array.from({ length: moorings }, (_, i) => shipAt(level, state, i));

  useEffect(() => {
    if (!sailing || (sail.gone && !done)) return;
    const timer = window.setTimeout(() => setSail(sail => sail.gone ? { moves: null, ship: -1, gone: false } : { ...sail, gone: true }), sail.gone ? SAIL_MS : LOADED_MS);
    return () => window.clearTimeout(timer);
  }, [sailing, sail, done]);

  function clear() {
    setMessage('');
    setTip(null);
    setPicked(0);
    setOffset(null);
  }
  function refuse(tile: number, why: string) {
    setRefused(({ times }) => ({ tile, times: times + 1 }));
    setMessage(why);
    game.tone(0, 0, .035);
  }

  function put(tile: number, to: number) {
    if (done) return;
    if (!tile) return refuse(0, 'Tria primer una fitxa del moll.');
    const after = step(level, state, { tile, to });
    if (!after) {
      return refuse(tile, to === DOCK ? 'El moll és ple. Primer n’has de carregar una fitxa.' : docked[to] < 0 ? 'Aquí ja no vindrà cap més vaixell.' :
        `Amb el ${tileName(tile)}, aquest vaixell no faria cap grup ni escala de ${ships[docked[to]]}.`);
    }
    clear();
    const ship = to === DOCK ? -1 : docked[to], full = ship >= 0 && after.cargo[ship].length === ships[ship], finished = isDone(level, after);
    game.tone(to === DOCK ? 1 : 2 + after.cargo[ship].length, 0, .05);
    // L'últim vaixell ja porta la música de la victòria.
    if (full && !finished) [7, 9].forEach((n, i) => game.tone(n, .09 + i * .08));
    const all = [...moves, { tile, to }];
    setSail({ moves: full && !matchMedia('(prefers-reduced-motion: reduce)').matches ? all : null, ship, gone: false });
    game.commit({ moves: all }, { started: true, finished });
  }
  function pick(tile: number) {
    if (done) return;
    setMessage('');
    setPicked(tile === active || tile === arriving ? 0 : tile);
    game.tone(2, 0, .04);
  }

  function backTo(length: number) {
    if (done || length < 0 || moves.length <= length) return;
    clear();
    game.commit({ moves: moves.slice(0, length), undos: play.undos + 1 }, { started: length > 0 });
  }

  function hint() {
    if (done || tip) return;
    clear();
    const { way } = solve(level, state);
    if (way) {
      const [move] = way;
      setTip(move);
      setPicked(move.tile === arriving ? 0 : move.tile);
      setMessage(move.to === DOCK ? `Deixa el ${tileName(move.tile)} al moll.` : `Carrega el ${tileName(move.tile)} al vaixell marcat.`);
      game.commit({ hints: play.hints + 1 }, { started: true });
      return;
    }
    // Un cop es perd la solució ja no torna. Busquem l'últim punt bo partint pel mig.
    let good = 0, bad = moves.length;
    while (bad - good > 1) {
      const middle = (good + bad) >> 1;
      if (solve(level, replay(level, moves.slice(0, middle))).way) good = middle;
      else bad = middle;
    }
    setMessage(`Així no es podien omplir tots. Has tornat ${plural(moves.length - good, 'moviment', 'moviments')} enrere, a l’últim punt bo.`);
    game.commit({ hints: play.hints + 1, undos: play.undos + 1, moves: moves.slice(0, good) }, { started: true });
  }

  /** Què hi ha en un punt de la pantalla. Es mira el port i no les fitxes, que es poden estar movent. */
  function zoneAt(clientX: number, clientY: number): Zone {
    const box = board.current!.getBoundingClientRect();
    const x = (clientX - box.left) / box.width * 100, y = (clientY - box.top) / box.height * HEIGHT;
    if (x < 0 || x >= 100 || y < SEA || y >= HEIGHT) return null;
    if (y < QUAY) return { kind: 'ship', n: Math.floor(x / 100 * moorings) };
    if (y >= YARD) return { kind: 'yard' };
    if (x < 24) return { kind: 'front' };
    const n = Math.floor((x - berthOf(0).x + 1.3) / 17.5);
    return n >= 0 && n < berths ? { kind: 'berth', n } : { kind: 'quay' };
  }
  const tileAt = (zone: Zone) => zone?.kind === 'front' ? arriving : zone?.kind === 'berth' ? dock[zone.n] : 0;
  function press(event: PointerEvent) {
    if (done || finger.current || event.button) return;
    const zone = zoneAt(event.clientX, event.clientY);
    if (!zone) return;
    finger.current = { id: event.pointerId, x: event.clientX, y: event.clientY, zone, tile: tileAt(zone), dragging: false };
    board.current!.setPointerCapture(event.pointerId);
  }
  function drag(event: PointerEvent) {
    const gesture = finger.current;
    if (gesture?.id !== event.pointerId || !gesture.tile || done) return;
    const x = event.clientX - gesture.x, y = event.clientY - gesture.y;
    if (!gesture.dragging && Math.hypot(x, y) < 12) return;
    if (!gesture.dragging) setMessage('');
    gesture.dragging = true;
    setOffset({ tile: gesture.tile, x, y });
  }
  function release(event: PointerEvent) {
    const gesture = finger.current;
    if (gesture?.id !== event.pointerId) return;
    finger.current = null;
    setOffset(null);
    const zone = gesture.dragging ? zoneAt(event.clientX, event.clientY) : gesture.zone;
    if (zone?.kind === 'ship') put(gesture.dragging ? gesture.tile : active, zone.n);
    else if (gesture.dragging) {
      if (gesture.tile === arriving && (zone?.kind === 'berth' || zone?.kind === 'quay')) put(arriving, DOCK);
    } else if (gesture.tile) pick(gesture.tile);
    else if (zone?.kind === 'yard') { if (arriving) refuse(arriving, `Les fitxes surten per ordre. Ara toca el ${tileName(arriving)}.`); }
    // Amb una fitxa del moll triada, tocar-ne un lloc buit la deixa on era.
    else if (stored.includes(picked)) pick(picked);
    else if (arriving) put(arriving, DOCK);
  }
  function cancel() {
    finger.current = null;
    setOffset(null);
  }

  const keyboard = useRef((_event: KeyboardEvent) => {});
  keyboard.current = event => {
    if (event.altKey || event.ctrlKey || event.metaKey || document.querySelector('dialog[open]')) return;
    const mooring = Number(event.key) - 1;
    if (event.key !== ' ' && mooring >= 0 && mooring < moorings) put(active, mooring);
    else if (event.key === '0' || event.key.toLowerCase() === 'm') { if (arriving) put(arriving, DOCK); }
    else if (event.key === 'Backspace') backTo(moves.length - 1);
    else return;
    event.preventDefault();
  };
  useEffect(() => {
    const listener = (event: KeyboardEvent) => keyboard.current(event);
    document.addEventListener('keydown', listener);
    return () => document.removeEventListener('keydown', listener);
  }, []);

  const rest = queue.length - next + stored.length;
  const waiting = ships.filter((_, i) => state.spots[i] < 0);
  // Els tocs arriben pel gest del port. Els botons només són per al teclat i els lectors de pantalla.
  const byKey = (action: () => void) => (event: { detail: number }) => { if (event.detail === 0) action(); };
  return (
    // La finestra de victòria espera que l'últim vaixell hagi salpat.
    <SeriesScreen winTitle="Tot carregat!" game={{ ...game, won: game.won && !sailing }} onHome={onHome}
      shape={{ cols: 100, rows: HEIGHT }} stuck={stuck} ratio={1 - rest / queue.length}
      left={done ? 'Bon viatge!' : plural(rest, 'fitxa', 'fitxes')}
      status={message || (blocked ? 'No queda lloc per a cap fitxa. Desfés i prova un altre ordre.' :
        stuck ? 'Així ja no es poden omplir tots els vaixells. Desfés i prova un altre repartiment.' :
          !moves.length ? 'Toca un vaixell per carregar-hi la primera fitxa, o el moll per guardar-la.' : '')}
      canUndo={!done && moves.length > 0} canHint={!done && !tip}
      onUndo={() => backTo(moves.length - 1)} onReset={() => backTo(0)} onHint={hint}
      help={<>
        <p>Carrega totes les fitxes. Cada vaixell s’ha d’omplir amb un grup o una escala.</p>
        <ul>
          <li>Les fitxes <strong>arriben per ordre</strong>. Toca un vaixell per carregar-hi la primera, o toca el <strong>moll</strong> per guardar-la fins que la vulguis. També les pots arrossegar.</li>
          <li>Els vaixells són de <strong>tres o de quatre places</strong>. Un grup és el mateix número en colors diferents. Una escala són números seguits d’un color, i les pots carregar en qualsevol ordre.</li>
          <li>Quan un vaixell és ple, <strong>salpa i n’arriba un altre</strong>. A dalt de tot veus els que esperen: el primer és el de l’esquerra.</li>
        </ul>
        <p>Una fitxa carregada ja no es pot baixar. Mira quines vindran abans d’obrir un vaixell buit, i guarda un lloc al moll. Amb el teclat, els números trien el vaixell i la M el moll.</p>
      </>}>
      <div className="rj-board rm-board" ref={board} role="group" aria-label="Port del RemiMoll" key={index}
        data-stuck={stuck || undefined} data-dragging={!!offset || undefined}
        onPointerDown={press} onPointerMove={drag} onPointerUp={release} onPointerCancel={cancel}>
        <span className="rm-sr" role="note">{waiting.length ? 'Vaixells que esperen: ' + waiting.map(size => 'de ' + size).join(', ') : 'No espera cap més vaixell'}</span>
        <i className="rm-sea" /><i className="rm-quay" /><i className="rm-yard" />
        {ships.map((size, i) => {
          const spot = scene.boats[i], mooring = docked.indexOf(i), here = mooring >= 0;
          return (
            <button key={'v' + i} type="button" className="rm-ship" data-ship={i} data-size={size} style={at(spot)} disabled={!here || done} aria-hidden={!here || undefined}
              data-away={spot.away || undefined} data-target={(here && (held < 0 || state.spots[i] !== state.spots[held]) && active > 0 && fits(size, cargo[i], active)) || undefined}
              data-tip={(here && tip?.to === mooring) || undefined}
              aria-label={`Vaixell ${mooring + 1}, de ${size} places, ` + (cargo[i].length ? 'porta ' + cargo[i].map(tileName).join(', ') : 'buit')}
              onClick={byKey(() => put(active, mooring))}>
              <Boat size={size} />
            </button>
          );
        })}
        <i className="rm-front" style={at({ x: 5, y: 56.6, k: 1.18 })} data-on={(arriving > 0 && active === arriving) || undefined} />
        <button type="button" className="rm-dock" disabled={done || !arriving || stored.length === berths} data-tip={tip?.to === DOCK || undefined}
          aria-label={`Guarda la fitxa que arriba al moll, ${plural(berths - stored.length, 'lloc lliure', 'llocs lliures')}`} onClick={byKey(() => put(arriving, DOCK))}>
          {dock.map((_, i) => <i key={i} style={at(berthOf(i))} />)}
        </button>
        {queue.map((tile, i) => {
          const spot = scene.tiles[tile], first = tile === arriving, inDock = stored.includes(tile);
          const pull = offset?.tile === tile ? offset : null;
          return (
            <button key={tile} type="button" className="rj-tile rm-tile" data-tile={tile} data-color={Math.floor(tile / 10)}
              style={{ ...at(spot), ...pull && { '--ox': pull.x + 'px', '--oy': pull.y + 'px' } } as CSSProperties}
              data-away={spot.away || undefined} data-active={(tile === active && !done) || undefined} data-held={!!pull || undefined}
              data-place={i > next ? 'queue' : first ? 'front' : inDock ? 'dock' : 'ship'} data-tip={tip?.tile === tile || undefined}
              disabled={done || !(first || inDock)} aria-pressed={first || inDock ? tile === active : undefined} aria-hidden={spot.away || undefined}
              aria-label={tileName(tile) + (first ? ', la que arriba' : inDock ? ', al moll' : i > next ? `, ${i - next} darrere la primera` : ', carregada')}
              onClick={byKey(() => pick(tile))}>
              <TileFace tile={tile} refused={refused.tile === tile ? refused.times : 0} />
            </button>
          );
        })}
      </div>
    </SeriesScreen>
  );
}

function Boat({ size }: { size: number }) {
  return (
    <svg viewBox="0 0 300 375" aria-hidden="true">
      {Array.from({ length: size }, (_, n) => {
        const { x, y } = slotOf(size, n);
        return <rect key={n} className="rm-slot" x={x * 10 + 6} y={y * 10 + 6} width="114" height="114" rx="24" />;
      })}
      <path className="rm-hull" d="M2 280h296q-4 52-34 88H36Q6 332 2 280z" />
      <path className="rm-stripe" d="M6 300h288" />
      {Array.from({ length: size }, (_, n) => <circle key={n} className="rm-port" cx={150 + (n - (size - 1) / 2) * 48} cy="332" r="11" />)}
      <path className="rm-wave" d="M-8 366q20-14 40 0t40 0 40 0 40 0 40 0 40 0 40 0 36 0" />
    </svg>
  );
}
