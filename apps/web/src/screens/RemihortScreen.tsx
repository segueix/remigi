import { useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import levels from '../remihort/levels';
import { series, type Play } from '../remihort/progress';
import { canFinish, canSow, decode, isDone, isRipe, moves as movesOf, replay, scatter, solve, sow, type Beds } from '../remihort/puzzle';
import { plural, SeriesScreen, TileFace, tileName } from '../series/SeriesScreen';
import { usePath } from '../series/usePath';
import { useSeries } from '../series/useSeries';
import './Remihort.css';

// L'hort fa 100 unitats d'ample. A dalt hi ha els solcs i a baix la caixa de la collita.
const HEIGHT = 97, TOP = 5, FLOOR = 67, FIELD = 77, CELL = 12.6;
// El que triguen les fitxes a caure, i el que es veu marxar l'última collita abans de la finestra de victòria.
const LAND_MS = 420, REAP_MS = 620;

const sizeOf = (beds: Beds) => beds.reduce((sum, bed) => sum + bed.length, 0);

/** Recupera la partida només si totes les sembrades desades es podien fer. */
function restore(index: number, play?: Play): Play {
  let beds: Beds | null = decode(levels[index]);
  for (const at of play?.moves ?? []) beds = beds && sow(beds, at);
  return play && beds && !isDone(beds) ? play : { moves: [], hints: 0, undos: 0, elapsed: 0 };
}

/** On es dibuixa una fitxa, i a quina escala. */
interface Spot { x: number; y: number; k: number }
/** La fitxa número `n` d'un solc que en té `load`. Si no hi caben, s'encongeixen totes. */
function bedSpot(count: number, at: number, n: number, load: number): Spot {
  const wide = Math.min(13, 100 / count - .9), size = Math.min(wide, (FLOOR - TOP) / load);
  return { x: 100 / count * (at + .5) - size / 2, y: FLOOR - size * (n + 1), k: size / CELL };
}
/** Les collites s'endrecen a la caixa de tres en tres. */
const crateSpot = (set: number, n: number): Spot => ({ x: 4.6 + set % 3 * 31 + n * 6.5, y: set < 3 ? 80.8 : 87.8, k: .52 });
const place = ({ x, y, k }: Spot) => ({ '--x': x, '--y': y, '--k': k } as CSSProperties);

/** Les collites fetes, per ordre, amb les fitxes endreçades. */
function harvestsOf(from: Beds, way: readonly number[]) {
  const sets: number[][] = [];
  way.reduce((beds, at) => {
    sets.push(...scatter(beds, at).filter(isRipe).map(bed => [...bed].sort((a, b) => a - b)));
    return sow(beds, at)!;
  }, from);
  return sets;
}

export function RemihortScreen({ onHome }: { onHome(): void }) {
  const [message, setMessage] = useState('');
  const [tip, setTip] = useState(-1);
  /** El solc que hi ha sota el dit. Es veu on cauran les fitxes. */
  const [aim, setAim] = useState(-1);
  const [refused, setRefused] = useState({ tiles: [] as readonly number[], times: 0 });
  // La sembrada que acaba de fer una collita. La partida ja ha avançat: només és el dibuix.
  const [reap, setReap] = useState<{ moves: number[] | null; gone: boolean }>({ moves: null, gone: false });
  const board = useRef<HTMLDivElement>(null);
  const finger = useRef(-1);
  const game = useSeries({ path: usePath(series), restore, steps: i => sizeOf(decode(levels[i])), onOpen: () => { clear(); finger.current = -1; } });
  const { index, play } = game;
  const { moves } = play;

  const start = useMemo(() => decode(levels[index]), [index]);
  const beds = useMemo(() => replay(start, moves), [start, moves]);
  const total = sizeOf(start), left = sizeOf(beds), count = beds.length;
  const reaping = reap.moves === moves, held = reaping && !reap.gone;
  /** Les últimes fitxes sembrades, per ordre de caiguda. */
  const falling = useMemo(() => moves.length ? replay(start, moves.slice(0, -1))[moves[moves.length - 1]] : [], [start, moves]);
  const spots = useMemo(() => {
    // Fins que no han caigut totes, la collita encara és al solc.
    const before = held ? moves.slice(0, -1) : moves;
    const shown = held ? scatter(replay(start, before), moves[moves.length - 1]) : beds;
    const spots: Record<number, Spot & { picked?: boolean }> = {};
    shown.forEach((bed, at) => bed.forEach((tile, n) => { spots[tile] = bedSpot(count, at, n, bed.length); }));
    harvestsOf(start, before).forEach((set, i) => set.forEach((tile, n) => { spots[tile] = { ...crateSpot(i, n), picked: true }; }));
    return spots;
  }, [start, moves, beds, held, count]);

  const done = isDone(beds);
  const blocked = !done && !movesOf(beds).length;
  const stuck = useMemo(() => !done && (blocked || !canFinish(beds)), [done, blocked, beds]);
  // La pista també ensenya on cauran.
  const looking = done ? -1 : aim >= 0 ? aim : tip;
  const landing = looking >= 0 && canSow(beds, looking) ? scatter(beds, looking) : null;

  useEffect(() => {
    if (!reaping || (reap.gone && !done)) return;
    const timer = window.setTimeout(() => setReap(reap => reap.gone ? { moves: null, gone: false } : { ...reap, gone: true }), reap.gone ? REAP_MS : LAND_MS);
    return () => window.clearTimeout(timer);
  }, [reaping, reap, done]);

  function clear() {
    setMessage('');
    setTip(-1);
    setAim(-1);
  }

  function plant(at: number) {
    if (done) return;
    const after = sow(beds, at);
    if (!after) {
      const load = beds[at].length, room = count - 1 - at;
      if (load) setRefused(({ times }) => ({ tiles: beds[at], times: times + 1 }));
      setMessage(!load ? 'Aquest solc és buit.' : !room ? 'Des de l’últim solc ja no es pot sembrar.' :
        `Hi ha ${load} fitxes i a la dreta només ${room === 1 ? 'queda 1 solc' : `queden ${room} solcs`}.`);
      game.tone(0, 0, .035);
      return;
    }
    clear();
    const got = left - sizeOf(after), finished = isDone(after);
    beds[at].forEach((_, i) => game.tone(1 + i, i * .055, .035));
    // L'última collita ja porta la música de la victòria.
    if (got && !finished) [7, 9].forEach((n, i) => game.tone(n, .3 + i * .08));
    const all = [...moves, at];
    setReap({ moves: got && !matchMedia('(prefers-reduced-motion: reduce)').matches ? all : null, gone: false });
    game.commit({ moves: all }, { started: true, finished });
  }

  function backTo(length: number) {
    if (done || length < 0 || moves.length <= length) return;
    clear();
    game.commit({ moves: moves.slice(0, length), undos: play.undos + 1 }, { started: length > 0 });
  }

  function hint() {
    if (done || tip >= 0) return;
    clear();
    const { way } = solve(beds);
    if (way) {
      setTip(way[0]);
      setMessage('Sembra el solc marcat.');
      game.commit({ hints: play.hints + 1 }, { started: true });
      return;
    }
    // Un cop es perd la solució ja no torna. Busquem l'últim punt bo partint pel mig.
    let good = 0, bad = moves.length;
    while (bad - good > 1) {
      const middle = (good + bad) >> 1;
      if (solve(replay(start, moves.slice(0, middle))).way) good = middle;
      else bad = middle;
    }
    setMessage(`Així no es podien collir totes. Has tornat ${plural(moves.length - good, 'sembrada', 'sembrades')} enrere, a l’últim punt bo.`);
    game.commit({ hints: play.hints + 1, undos: play.undos + 1, moves: moves.slice(0, good) }, { started: true });
  }

  /** El solc que hi ha en un punt de la pantalla. Es mira l'hort i no les fitxes, que es poden estar movent. */
  function bedAt({ clientX, clientY }: PointerEvent) {
    const box = board.current!.getBoundingClientRect();
    const x = (clientX - box.left) / box.width, y = (clientY - box.top) / box.height * HEIGHT;
    return x < 0 || x >= 1 || y < 0 || y >= FIELD ? -1 : Math.floor(x * count);
  }
  function press(event: PointerEvent) {
    if (done || finger.current >= 0 || event.button) return;
    const at = bedAt(event);
    if (at < 0) return;
    finger.current = event.pointerId;
    board.current!.setPointerCapture(event.pointerId);
    setMessage('');
    setAim(at);
  }
  function drag(event: PointerEvent) {
    // Amb el ratolí es veu on cauran abans de prémer.
    if (!done && (finger.current === event.pointerId || (finger.current < 0 && event.pointerType === 'mouse'))) setAim(bedAt(event));
  }
  function release(event: PointerEvent) {
    if (finger.current !== event.pointerId) return;
    finger.current = -1;
    const at = bedAt(event);
    setAim(-1);
    if (at >= 0) plant(at);
  }
  function cancel() {
    finger.current = -1;
    setAim(-1);
  }

  const keyboard = useRef((_event: KeyboardEvent) => {});
  keyboard.current = event => {
    if (event.altKey || event.ctrlKey || event.metaKey || document.querySelector('dialog[open]')) return;
    const at = Number(event.key) - 1, turn = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
    if (event.key !== ' ' && at >= 0 && at < count) plant(at);
    else if (turn && !done) {
      const buttons = [...board.current!.querySelectorAll<HTMLElement>('.rh-bed')], now = buttons.indexOf(document.activeElement as HTMLElement);
      buttons[now < 0 ? (turn > 0 ? 0 : count - 1) : (now + turn + count) % count].focus();
    } else if (event.key === 'Backspace') backTo(moves.length - 1);
    else return;
    event.preventDefault();
  };
  useEffect(() => {
    const listener = (event: KeyboardEvent) => keyboard.current(event);
    document.addEventListener('keydown', listener);
    return () => document.removeEventListener('keydown', listener);
  }, []);

  return (
    // La finestra de victòria espera que l'última collita sigui a la caixa.
    <SeriesScreen winTitle="Tot collit!" game={{ ...game, won: game.won && !reaping }} onHome={onHome}
      shape={{ cols: 100, rows: HEIGHT }} stuck={stuck} ratio={1 - left / total}
      left={done ? 'Bona collita!' : plural(left, 'fitxa', 'fitxes')}
      status={message || (blocked ? 'Ja no es pot sembrar cap solc. Desfés i prova un altre ordre.' :
        stuck ? 'Així ja no es poden collir totes. Desfés i prova un altre ordre.' :
          !moves.length ? 'Toca un solc. Les seves fitxes cauran als de la dreta.' : '')}
      canUndo={!done && moves.length > 0} canHint={!done && tip < 0}
      onUndo={() => backTo(moves.length - 1)} onReset={() => backTo(0)} onHint={hint}
      help={<>
        <p>Cull totes les fitxes de l’hort.</p>
        <ul>
          <li>Toca un solc per <strong>sembrar-lo</strong>. Les seves fitxes cauen, una a cada un, als solcs de la dreta: la de baix al del costat i la de dalt al de més lluny.</li>
          <li>Quan totes les fitxes d’un solc fan <strong>un grup o una escala</strong>, les culls. Poden estar en qualsevol ordre, però no n’hi pot haver cap de més.</li>
          <li>Les fitxes no tornen mai cap a l’esquerra. Un solc només es pot sembrar si a la dreta n’hi ha un <strong>per a cada fitxa</strong>. Són els que tenen una fletxa.</li>
        </ul>
        <p>Mantén el dit sobre un solc per veure on cauran les fitxes. Si el treus de l’hort, no se sembra res. Amb el teclat, els números sembren cada solc i les fletxes els recorren.</p>
      </>}>
      <div className="rj-board rh-board" ref={board} role="group" aria-label="Hort del RemiHort" key={index}
        data-stuck={stuck || undefined}
        onPointerDown={press} onPointerMove={drag} onPointerUp={release} onPointerCancel={cancel} onPointerLeave={() => { if (finger.current < 0) setAim(-1); }}>
        <i className="rh-crate" />
        {beds.map((bed, at) => {
          const open = canSow(beds, at) && !done;
          return (
            <button key={'s' + at} type="button" className="rh-bed" data-bed={at} data-open={open || undefined} disabled={done}
              style={{ '--x': 100 / count * at, '--w': 100 / count } as CSSProperties}
              data-aim={(landing && at === looking) || undefined} data-tip={at === tip || undefined}
              data-ripe={(landing && isRipe(landing[at])) || undefined}
              aria-label={`Solc ${at + 1}, ` + (bed.length ? 'de baix a dalt: ' + bed.map(tileName).join(', ') : 'buit') + (bed.length && !open ? '. No es pot sembrar' : '')}
              onFocus={event => { if (event.currentTarget.matches(':focus-visible')) setAim(at); }} onBlur={() => { if (finger.current < 0) setAim(-1); }}
              // Els tocs arriben pel gest de l'hort. El botó només és per al teclat i els lectors de pantalla.
              onClick={event => { if (event.detail === 0) plant(at); }}>
              <i>{open && '➜'}</i>
            </button>
          );
        })}
        {landing && beds[looking].map((tile, i) => {
          const at = looking + 1 + i;
          return <i key={'g' + tile} className="rh-ghost" data-color={Math.floor(tile / 10)} style={place(bedSpot(count, at, beds[at].length, landing[at].length))}>{tile % 10}</i>;
        })}
        {start.flat().map(tile => {
          const { picked, ...spot } = spots[tile], order = falling.indexOf(tile);
          return (
            <span key={tile} className="rj-tile rh-tile" data-tile={tile} data-color={Math.floor(tile / 10)} aria-hidden="true"
              data-picked={picked || undefined} data-fall={(order >= 0 && !picked) || undefined}
              data-lift={(landing && beds[looking].includes(tile)) || undefined}
              style={{ ...place(spot), '--d': order >= 0 && !picked ? order : 0 } as CSSProperties}>
              <TileFace tile={tile} refused={refused.tiles.includes(tile) ? refused.times : 0} />
            </span>
          );
        })}
      </div>
    </SeriesScreen>
  );
}
