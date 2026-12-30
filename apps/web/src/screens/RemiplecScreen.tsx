import { useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import levels from '../remiplec/levels';
import { series, type Play } from '../remiplec/progress';
import { canFinish, clashOf, creases, decode, fold, isDone, isSet, landing, moves as movesOf, press, replay, solve, type Crease, type Sheet } from '../remiplec/puzzle';
import { plural, SeriesScreen, TileFace, tileName } from '../series/SeriesScreen';
import { usePath } from '../series/usePath';
import { useSeries } from '../series/useSeries';
import './Remiplec.css';

/** La taula que es veu al voltant del full, en caselles. */
const EDGE = .3;
/** Prop d'una ratlla, en caselles. Al mig d'una fitxa no se sap quina es vol. */
const NEAR = .42;
/** El que triga el full a girar, com al CSS. */
const TURN_MS = 340;
/** El que es veu marxar l'últim conjunt abans de la finestra de victòria. */
const LEAVE_MS = 780;

const sizeOf = ({ piles }: Sheet) => piles.flat().length;

/** Recupera la partida només si tots els plecs desats es podien fer. */
function restore(index: number, play?: Play): Play {
  let sheet: Sheet | null = decode(levels[index]);
  for (const crease of play?.moves ?? []) sheet = sheet && fold(sheet, crease);
  return play && sheet && !isDone(sheet) ? play : { moves: [], hints: 0, undos: 0, elapsed: 0 };
}

/** On es dibuixa una fitxa, en caselles de la taula, i a quina escala. */
interface Spot { x: number; y: number; k: number }
const place = ({ x, y, k }: Spot) => ({ '--x': x + EDGE, '--y': y + EDGE, '--k': k } as CSSProperties);
/** Les fitxes d'una casella, endreçades. Dues es posen de costat, quatre en quadrat i més de tres en tres. */
function pileSpots(pile: readonly number[], x: number, y: number): [number, Spot][] {
  const wide = pile.length < 2 ? 1 : pile.length < 5 ? 2 : 3, high = Math.ceil(pile.length / wide), k = 1 / wide;
  return [...pile].sort((a, b) => a - b).map((tile, i) => {
    const row = Math.floor(i / wide), across = Math.min(wide, pile.length - row * wide);
    return [tile, { x: x + (1 - across * k) / 2 + i % wide * k, y: y + (1 - high * k) / 2 + row * k, k }];
  });
}

/** On ha quedat el full damunt la taula i on és cada fitxa. Les que han marxat es queden on han fet el conjunt. */
function layout(start: Sheet, way: readonly Crease[]) {
  let sheet = start, x = 0, y = 0;
  const spots = new Map<number, Spot & { gone?: boolean }>();
  const lay = ({ cols, piles }: Sheet) => piles.forEach((pile, cell) => {
    for (const [tile, spot] of pileSpots(pile, x + cell % cols, y + Math.floor(cell / cols))) spots.set(tile, { ...spot, gone: isSet(pile) });
  });
  lay(sheet);
  for (const crease of way) {
    const { upright, shift } = landing(sheet, crease);
    if (upright) x += shift; else y += shift;
    lay(press(sheet, crease));
    sheet = fold(sheet, crease)!;
  }
  return { sheet, x, y, spots };
}

export function RemiplecScreen({ onHome }: { onHome(): void }) {
  const [message, setMessage] = useState('');
  // Cap ratlla no és la 0.
  const [tip, setTip] = useState<Crease>(0);
  /** La ratlla que hi ha sota el dit. Es veu com quedaria el full. */
  const [aim, setAim] = useState<Crease>(0);
  const [refused, setRefused] = useState({ tiles: [] as readonly number[], times: 0 });
  /** El tros de full que s'acaba de girar. La partida ja ha avançat: només és el dibuix. */
  const [turn, setTurn] = useState<{ moves: number[]; style: CSSProperties; upright: boolean } | null>(null);
  const [left, setLeft] = useState(false);
  const board = useRef<HTMLDivElement>(null);
  const finger = useRef(-1);
  const keyed = useRef(false);
  /** Fins quan gira el full. */
  const turning = useRef(0);
  const game = useSeries({ path: usePath(series), restore, steps: i => sizeOf(decode(levels[i])), onOpen: () => { clear(); finger.current = -1; } });
  const { index, play } = game;
  const { moves } = play;

  const start = useMemo(() => decode(levels[index]), [index]);
  const { sheet, x, y, spots } = useMemo(() => layout(start, moves), [start, moves]);
  const total = sizeOf(start), count = sizeOf(sheet);
  const done = isDone(sheet);
  const open = useMemo(() => movesOf(sheet), [sheet]);
  const blocked = !done && !open.length;
  const stuck = useMemo(() => !done && (blocked || !canFinish(sheet)), [done, blocked, sheet]);

  // La pista també ensenya com quedarà.
  const looking = done ? 0 : aim || tip;
  const preview = useMemo(() => {
    if (!looking || !creases(sheet).includes(looking)) return null;
    const { cols, flap: [from, to], shift, upright } = landing(sheet, looking);
    const flying = new Set(sheet.piles.flatMap((pile, cell) => {
      const k = upright ? cell % sheet.cols : Math.floor(cell / sheet.cols);
      return k >= from && k < to ? pile : [];
    }));
    const cells = press(sheet, looking).piles.map((pile, cell) => ({ pile, x: x + (upright ? shift : 0) + cell % cols, y: y + (upright ? 0 : shift) + Math.floor(cell / cols) }));
    return {
      flying,
      flap: upright ? { '--x': x + from + EDGE, '--y': y + EDGE, '--w': to - from, '--h': sheet.rows } : { '--x': x + EDGE, '--y': y + from + EDGE, '--w': sheet.cols, '--h': to - from },
      spots: new Map(cells.flatMap(({ pile, x, y }) => pileSpots(pile, x, y))),
      marks: cells.flatMap(({ pile, x, y }) => isSet(pile) ? [{ x, y, k: 1, ok: true }] : clashOf(pile) ? [{ x, y, k: 1, ok: false }] : []),
    };
  }, [sheet, x, y, looking]);

  useEffect(() => {
    setLeft(false);
    if (!game.won) return;
    const timer = window.setTimeout(() => setLeft(true), matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : LEAVE_MS);
    return () => window.clearTimeout(timer);
  }, [game.won]);
  useEffect(() => {
    // Amb el teclat, la ratlla que tenia el focus pot haver desaparegut.
    if (keyed.current && !board.current!.contains(document.activeElement)) board.current!.querySelector<HTMLElement>('.rp-crease:enabled')?.focus();
    keyed.current = false;
  }, [moves]);

  function clear() {
    setMessage('');
    setTip(0);
    setAim(0);
  }

  function bend(crease: Crease) {
    if (done) return;
    const after = fold(sheet, crease);
    if (!after) {
      const pair = press(sheet, crease).piles.map(clashOf).find(Boolean)!;
      setRefused(({ times }) => ({ tiles: pair, times: times + 1 }));
      setMessage(`El ${tileName(pair[0])} i el ${tileName(pair[1])} no poden anar junts.`);
      game.tone(0, 0, .035);
      return;
    }
    clear();
    const got = count - sizeOf(after), finished = isDone(after);
    game.tone(2, 0, .035);
    game.tone(4, .16, .035);
    // L'últim conjunt ja porta la música de la victòria.
    if (got && !finished) [7, 9].forEach((n, i) => game.tone(n, .34 + i * .08));
    turning.current = performance.now() + TURN_MS;
    const all = [...moves, crease], { flap: [from, to], upright, at } = landing(sheet, crease), low = from < at;
    setTurn({
      moves: all, upright,
      style: {
        '--x': x + EDGE + (upright ? from : 0), '--y': y + EDGE + (upright ? 0 : from),
        '--w': upright ? to - from : sheet.cols, '--h': upright ? sheet.rows : to - from,
        '--turn': (upright === low ? 180 : -180) + 'deg', transformOrigin: upright ? (low ? '100% 0' : '0 0') : low ? '0 100%' : '0 0',
      } as CSSProperties,
    });
    game.commit({ moves: all }, { started: true, finished });
  }

  function backTo(length: number) {
    if (done || length < 0 || moves.length <= length) return;
    clear();
    game.commit({ moves: moves.slice(0, length), undos: play.undos + 1 }, { started: length > 0 });
  }

  function hint() {
    if (done || tip) return;
    clear();
    const { way } = solve(sheet);
    if (way) {
      setTip(way[0]);
      setMessage('Plega per la ratlla marcada.');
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
    setMessage(`Així no podien marxar totes. Has tornat ${plural(moves.length - good, 'plec', 'plecs')} enrere, a l’últim punt bo.`);
    game.commit({ hints: play.hints + 1, undos: play.undos + 1, moves: moves.slice(0, good) }, { started: true });
  }

  /** La ratlla més propera a un punt, 0 si no n'hi ha cap a prop i null fora del full. No es miren les fitxes, que es poden estar movent. */
  function creaseAt({ clientX, clientY }: PointerEvent) {
    const box = board.current!.getBoundingClientRect(), cell = box.width / (start.cols + 2 * EDGE);
    const u = (clientX - box.left) / cell - EDGE - x, v = (clientY - box.top) / cell - EDGE - y;
    if (u < -EDGE || v < -EDGE || u > sheet.cols + EDGE || v > sheet.rows + EDGE) return null;
    const far = (crease: Crease) => Math.abs(crease > 0 ? u - crease : v + crease);
    const best = creases(sheet).sort((a, b) => far(a) - far(b))[0];
    return best && far(best) < NEAR ? best : 0;
  }
  function touch(event: PointerEvent) {
    if (done || finger.current >= 0 || event.button) return;
    const crease = creaseAt(event);
    if (crease === null) return;
    finger.current = event.pointerId;
    board.current!.setPointerCapture(event.pointerId);
    setMessage('');
    setAim(crease);
  }
  function drag(event: PointerEvent) {
    // Amb el ratolí es veu com quedaria abans de prémer, un cop el full s'ha aturat.
    const hover = finger.current < 0 && event.pointerType === 'mouse' && performance.now() > turning.current;
    if (!done && (hover || finger.current === event.pointerId)) setAim(creaseAt(event) ?? 0);
  }
  function release(event: PointerEvent) {
    if (finger.current !== event.pointerId) return;
    finger.current = -1;
    const crease = creaseAt(event);
    setAim(0);
    if (crease) bend(crease);
    else if (crease === 0 && !blocked) setMessage('Toca una ratlla, entre dues fileres.');
  }
  function cancel() {
    finger.current = -1;
    setAim(0);
  }

  const keyboard = useRef((_event: KeyboardEvent) => {});
  keyboard.current = event => {
    if (event.altKey || event.ctrlKey || event.metaKey || document.querySelector('dialog[open]')) return;
    const side = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].indexOf(event.key);
    if (side >= 0 && !done) {
      const lines = [...board.current!.querySelectorAll<HTMLElement>(`.rp-crease[data-way="${side < 2 ? 'v' : 'h'}"]`)];
      const now = lines.indexOf(document.activeElement as HTMLElement), step = side % 2 ? 1 : -1;
      lines[now < 0 ? (step > 0 ? 0 : lines.length - 1) : (now + step + lines.length) % lines.length]?.focus();
    } else if (event.key === 'Backspace') backTo(moves.length - 1);
    else return;
    event.preventDefault();
  };
  useEffect(() => {
    const listener = (event: KeyboardEvent) => keyboard.current(event);
    document.addEventListener('keydown', listener);
    return () => document.removeEventListener('keydown', listener);
  }, []);

  const rows = Array.from({ length: sheet.rows }, (_, row) => `Fila ${row + 1}: ` +
    sheet.piles.slice(row * sheet.cols, (row + 1) * sheet.cols).map(pile => pile.map(tileName).join(' amb ') || 'buit').join(', '));

  return (
    // La finestra de victòria espera que marxi l'últim conjunt.
    <SeriesScreen winTitle="Tot plegat!" game={{ ...game, won: game.won && left }} onHome={onHome}
      shape={{ cols: start.cols + 2 * EDGE, rows: start.rows + 2 * EDGE }} stuck={stuck} ratio={1 - count / total}
      left={done ? 'Full en blanc!' : plural(count, 'fitxa', 'fitxes')}
      status={message || (blocked ? 'Ja no es pot plegar més. Desfés i prova un altre ordre.' :
        stuck ? 'Així ja no poden marxar totes. Desfés i prova un altre ordre.' :
          !moves.length ? 'Toca una ratlla per plegar el full.' : '')}
      canUndo={!done && moves.length > 0} canHint={!done && !tip}
      onUndo={() => backTo(moves.length - 1)} onReset={() => backTo(0)} onHint={hint}
      help={<>
        <p>Deixa el full en blanc.</p>
        <ul>
          <li>Toca una ratlla per <strong>plegar</strong> el full. La part petita gira i cau damunt de l’altra.</li>
          <li>Les fitxes que es troben <strong>comparteixen casella</strong>. Han de ser totes del mateix número o totes del mateix color. Si no, per aquella ratlla no es pot plegar.</li>
          <li>Quan les d’una casella fan <strong>un grup o una escala</strong>, marxen. Poden haver arribat en qualsevol ordre.</li>
        </ul>
        <p>Es pot plegar per les ratlles de guions. Mantén el dit sobre una per veure com quedaria, i treu-lo del full si no la vols. Amb el teclat, les fletxes recorren les ratlles i l’espai plega.</p>
      </>}>
      <div className="rj-board rp-board" ref={board} role="group" aria-label="Full del RemiPlec" key={index}
        data-stuck={stuck || undefined}
        onPointerDown={touch} onPointerMove={drag} onPointerUp={release} onPointerCancel={cancel} onPointerLeave={() => { if (finger.current < 0) setAim(0); }}>
        <div className="rp-sheet" role="img" aria-label={rows.join('. ')}
          style={{ '--x': x + EDGE, '--y': y + EDGE, '--w': sheet.cols, '--h': sheet.rows, '--folds': moves.length } as CSSProperties} />
        {preview && <i className="rp-flap" style={preview.flap as CSSProperties} />}
        {turn?.moves === moves && <i key={'t' + moves.length} className="rp-turn" data-way={turn.upright ? 'v' : 'h'} style={turn.style} />}
        {creases(sheet).map(crease => {
          const upright = crease > 0, at = Math.abs(crease), can = open.includes(crease);
          const pair = can ? null : press(sheet, crease).piles.map(clashOf).find(Boolean)!;
          return (
            <button key={'c' + crease} type="button" className="rp-crease" data-crease={crease} data-way={upright ? 'v' : 'h'}
              data-open={(can && !done) || undefined} data-aim={crease === looking || undefined} data-tip={crease === tip || undefined} disabled={done}
              style={{ '--x': x + EDGE + (upright ? at : 0), '--y': y + EDGE + (upright ? 0 : at), '--l': upright ? sheet.rows : sheet.cols } as CSSProperties}
              aria-label={`Plega entre les ${upright ? 'columnes' : 'files'} ${at} i ${at + 1}` + (pair ? `. No es pot: ${tileName(pair[0])} amb ${tileName(pair[1])}` : '')}
              onFocus={event => { if (!keyed.current && event.currentTarget.matches(':focus-visible')) setAim(crease); }} onBlur={() => { if (finger.current < 0) setAim(0); }}
              // Els tocs arriben pel gest del full. El botó només és per al teclat i els lectors de pantalla.
              onClick={event => { if (event.detail === 0) { keyed.current = can; bend(crease); } }} />
          );
        })}
        {preview?.marks.map(({ ok, ...spot }) => <i key={`m${spot.x}-${spot.y}`} className="rp-mark" data-ok={ok || undefined} style={place(spot)} />)}
        {start.piles.flat().map(tile => {
          const { gone, ...spot } = spots.get(tile)!, flies = preview?.flying.has(tile);
          // Les fitxes que no giren ja fan lloc a les que els cauran al damunt.
          const now = (!flies && preview?.spots.get(tile)) || spot;
          return (
            <span key={tile} className="rj-tile rp-tile" data-tile={tile} data-color={Math.floor(tile / 10)} aria-hidden="true"
              data-gone={gone || undefined} data-flying={flies || undefined} data-shared={now.k < 1 || undefined} style={place(now)}>
              <TileFace tile={tile} refused={refused.tiles.includes(tile) ? refused.times : 0} />
            </span>
          );
        })}
        {preview && [...preview.flying].map(tile => {
          const spot = preview.spots.get(tile)!;
          return <span key={'g' + tile} className="rj-tile rp-ghost" data-color={Math.floor(tile / 10)} aria-hidden="true" data-shared={spot.k < 1 || undefined} style={place(spot)}><TileFace tile={tile} /></span>;
        })}
      </div>
    </SeriesScreen>
  );
}
