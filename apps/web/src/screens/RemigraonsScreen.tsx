import { useEffect, useRef, useState, type KeyboardEvent, type MouseEvent, type PointerEvent } from 'react';
import { CheckIcon } from '../components/icons';
import stairLevels from '../remigraons/levels';
import { begun, complete, finished, fits, find, isFixed, legal, near, pickAt, put, start, targetOf, tipFor, trim, wrong,
  type Level, type Paths, type Pick, type Tip } from '../remigraons/puzzle';
import { slides, stairs, type Play, type Snapshot } from '../remigraons/series';
import { SeriesScreen } from '../series/SeriesScreen';
import { useSeries } from '../series/useSeries';
import slideLevels from '../togans/levels';
import './Remigraons.css';

const colors = ['blau', 'vermell', 'groc', 'negre', 'lila', 'verd', 'taronja'];
const symbols = ['●', '◆', '▲', '■', '★', '✚', '▼'];
/** Els passos que es poden desfer. */
const MEMORY = 80;

interface Note { text: string; kind?: 'ok' | 'bad' }

/** El RemiGraons puja de l’1 al final i el Togans baixa del 6 a l’1. La resta és igual. */
export function RemigraonsScreen({ onHome, mode = 'remigraons' }: { onHome(): void; mode?: 'remigraons' | 'togans' }) {
  const down = mode === 'togans';
  const levels: Level[] = down ? slideLevels : stairLevels;
  const [pick, setPick] = useState<Pick | null>(null);
  const [tip, setTip] = useState<Tip | null>(null);
  const [note, setNote] = useState<Note | null>(null);
  const [errors, setErrors] = useState<number[]>([]);

  function restore(index: number, play?: Play): Play {
    const level = levels[index];
    const keep = (s: Snapshot): Snapshot => ({ rows: s.rows, history: s.history.filter(rows => legal(level, rows)) });
    // Els taulers acabats abans que hi hagués nivells es van desar plens. Es tornen a jugar des del principi.
    if (!play || !legal(level, play.rows) || !play.trial && finished(play.rows)) {
      return { rows: start(level), history: [], trial: null, hints: 0, undos: 0, elapsed: 0 };
    }
    const trial = play.trial && legal(level, play.trial.rows) && Array.isArray(play.trial.history) ? keep(play.trial) : null;
    return { ...play, ...keep(play), trial };
  }
  const game = useSeries({ series: down ? slides : stairs, restore, onOpen: clear,
    steps: i => levels[i].paths.length * (levels[i].paths.length - 1) - levels[i].visible.length });
  const { index, play, won } = game;
  const level = levels[index];
  const n = level.paths.length;
  const board = play.trial ?? play;
  const { rows, history } = board;
  const target = targetOf(rows, pick);
  const locked = won || errors.length > 0;
  const value = (rung: number) => down ? n - rung : rung + 1;
  const the = (rung: number) => (value(rung) === 1 ? 'l’' : 'el ') + value(rung);

  // Un gest ràpid pot passar per diverses caselles abans que es torni a pintar.
  const live = useRef({ play, pick });
  live.current = { play, pick };
  const drag = useRef<{ id: number; cell: number } | null>(null);
  const grid = useRef<HTMLDivElement>(null);

  function clear() {
    setPick(null);
    setTip(null);
    setNote(null);
    setErrors([]);
  }

  /** Desa el tauler o la prova. `back` compta un pas enrere. */
  function save(next: Snapshot, { back = false, hint = false, close }: { back?: boolean; hint?: boolean; close?: boolean } = {}) {
    const { play } = live.current;
    const change = { hints: play.hints + Number(hint), undos: play.undos + Number(back),
      ...play.trial && !close ? { trial: next } : { ...next, trial: null } };
    live.current.play = { ...play, ...change };
    const { trial } = live.current.play;
    const now = trial ?? next;
    game.commit(live.current.play, { started: !!trial || now.history.length > 0, finished: !trial && finished(now.rows) });
  }
  const moved = (from: Snapshot, rows: Paths): Snapshot => ({ rows, history: [...from.history, from.rows].slice(-MEMORY) });
  function select(next: Pick | null) {
    live.current.pick = next;
    setPick(next);
    setTip(null);
  }

  function choose(path: number, rung: number) {
    select(pickAt(level, rows, path, rung));
    setNote(null);
    game.tone(value(rung) - 1);
  }

  function place(cell: number) {
    const { play, pick } = live.current;
    const now = play.trial ?? play;
    const target = targetOf(now.rows, pick);
    if (!target || !fits(now.rows, target, cell)) return false;
    const next = put(now.rows, target.path, target.rung, cell);
    const full = complete(next[target.path]);
    select(full ? null : pick);
    game.tone(value(target.rung) - 1);
    setNote(finished(next) && play.trial ? { text: 'Tot encaixa. Prem «Conserva» per acabar.', kind: 'ok' } :
      full ? { text: 'Camí acabat! Tria un altre color.', kind: 'ok' } : null);
    save(moved(now, next));
    return true;
  }

  function touch(cell: number) {
    if (locked) return;
    const there = find(rows, cell);
    if (there) return choose(there.path, there.rung);
    if (place(cell)) return;
    setNote({ text: !target ? down ? 'Toca un 6 per començar el camí.' : 'Comença per una fitxa amb marc blanc.' :
      near(target.from, cell, n) ? 'L’últim espai ha de tocar els dos trams.' : 'Toca una casella al costat de l’última fitxa, sense diagonals.' });
  }

  /** En arrossegar, tornar per on has vingut retira l’última fitxa. */
  function slide(cell: number) {
    const { play, pick } = live.current;
    const now = play.trial ?? play;
    const target = targetOf(now.rows, pick);
    if (!target) return;
    const { path, rung, step } = target;
    if (now.rows[path][rung - 2 * step] === cell && !isFixed(level, path, rung - step)) {
      save(moved(now, put(now.rows, path, rung - step, -1)));
      setNote(null);
    } else place(cell);
  }

  function cellAt(event: PointerEvent) {
    const box = grid.current!.getBoundingClientRect();
    const x = Math.floor((event.clientX - box.left) * n / box.width), y = Math.floor((event.clientY - box.top) * n / box.height);
    return x < 0 || x >= n || y < 0 || y >= n ? -1 : x + y * n;
  }
  function press(event: PointerEvent) {
    if (!event.isPrimary || event.button || locked) return;
    const cell = cellAt(event);
    if (cell < 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { id: event.pointerId, cell };
    touch(cell);
  }
  function move(event: PointerEvent) {
    if (drag.current?.id !== event.pointerId || locked) return;
    const cell = cellAt(event), last = drag.current.cell;
    if (cell < 0 || cell === last) return;
    drag.current.cell = cell;
    const column = cell % n === last % n;
    if (column || Math.floor(cell / n) === Math.floor(last / n)) {
      const step = Math.sign(cell - last) * (column ? n : 1);
      for (let x = last + step; x !== cell; x += step) slide(x);
    }
    slide(cell);
  }
  const release = () => { drag.current = null; };
  // El toc ja s’ha processat en prémer. El clic queda per al teclat i les tecnologies de suport.
  function click(event: MouseEvent, cell: number) {
    const { nativeEvent } = event;
    if (event.detail === 0 && !(nativeEvent instanceof window.PointerEvent && nativeEvent.pointerType)) touch(cell);
  }
  function arrows(event: KeyboardEvent, cell: number) {
    const to = cell + ({ ArrowLeft: -1, ArrowRight: 1, ArrowUp: -n, ArrowDown: n }[event.key] ?? 0);
    if (to === cell) return;
    event.preventDefault();
    if (near(cell, to, n)) grid.current!.querySelector<HTMLElement>(`[data-cell="${to}"]`)?.focus();
  }

  function undo() {
    if (locked || !history.length) return;
    const before = history[history.length - 1];
    // Continua pel camí que s’acaba de desfer.
    const path = before.findIndex((cells, i) => cells.some((x, rung) => x < 0 && rows[i][rung] >= 0));
    const rung = path < 0 ? -1 : before[path].findIndex((x, i) => x < 0 && rows[path][i] >= 0);
    select(path < 0 ? null : { path, step: rung === before[path].indexOf(-1) ? 1 : -1 });
    setNote(null);
    save({ rows: before, history: history.slice(0, -1) }, { back: true });
  }
  function reset() {
    clear();
    live.current.pick = null;
    save(moved(board, start(level)), { back: true });
  }
  function erase() {
    if (!pick || !begun(level, rows, pick.path)) {
      setNote({ text: 'Toca el camí que vulguis esborrar.' });
      return;
    }
    const empty = start(level)[pick.path];
    select(null);
    setNote(null);
    save(moved(board, rows.map((cells, i) => i === pick.path ? empty : cells)), { back: true });
  }

  function hint() {
    if (tip) {
      place(tip.cell);
      return;
    }
    if (wrong(level, rows).length) {
      setNote({ text: 'Hi ha una fitxa mal posada. Prem «Comprova» o desfés la darrera jugada.', kind: 'bad' });
      save(board, { hint: true });
      return;
    }
    const next = tipFor(level, rows, pick?.path);
    if (!next) {
      setNote({ text: 'Tots els camins són acabats. Conserva la prova.' });
      return;
    }
    select({ path: next.path, step: next.step });
    setTip(next);
    const name = the(next.rung) + ' ' + colors[next.path];
    const from = value(next.rung - next.step);
    setNote({ kind: 'ok', text: name[0].toUpperCase() + name.slice(1) + (next.reason === 'casella'
      ? ' va a l’única casella lliure al costat ' + (from === 1 ? 'de l’' : 'del ') + from + '.'
      : next.reason === 'pas' ? ' només pot anar aquí per acabar el camí amb els passos justos.'
      : ' va aquí per deixar pas als altres camins.') });
    save(board, { hint: true });
  }

  function check() {
    select(null);
    const bad = wrong(level, rows);
    if (!bad.length) {
      setNote(rows.some((_, path) => begun(level, rows, path)) ? { text: 'Tot el que has posat és correcte.', kind: 'ok' } : { text: 'Traça el primer camí per començar.' });
      return;
    }
    setErrors(bad);
    setNote({ text: 'Les fitxes marcades en vermell es retiraran en dos segons.', kind: 'bad' });
  }
  const correct = useRef(() => {});
  correct.current = () => {
    setErrors([]);
    setNote({ text: 'Continua des dels trams correctes. Pots desfer la correcció.', kind: 'ok' });
    save(moved(board, trim(level, rows)), { back: true });
  };
  useEffect(() => {
    if (!errors.length) return;
    const timer = window.setTimeout(() => correct.current(), 2000);
    return () => window.clearTimeout(timer);
  }, [errors]);

  function toggleTrial(keep?: boolean) {
    select(null);
    if (keep === undefined) {
      const trial = { rows, history: [] };
      live.current.play = { ...play, trial };
      game.commit({ trial }, { started: true });
      setNote({ text: 'Fes una prova. Les fitxes noves tenen un marc discontinu.', kind: 'ok' });
      return;
    }
    setNote({ text: keep ? 'Has conservat la jugada.' : 'Has recuperat el tauler anterior.', kind: 'ok' });
    const changed = JSON.stringify(rows) !== JSON.stringify(play.rows);
    save(keep && changed ? moved(play, rows) : { rows: play.rows, history: play.history }, { back: !keep && changed, close: true });
  }

  const keyboard = useRef((_event: globalThis.KeyboardEvent) => {});
  keyboard.current = event => {
    if (!(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== 'z' || document.querySelector('dialog[open]')) return;
    event.preventDefault();
    undo();
  };
  useEffect(() => {
    const listener = (event: globalThis.KeyboardEvent) => keyboard.current(event);
    document.addEventListener('keydown', listener);
    return () => document.removeEventListener('keydown', listener);
  }, []);

  const filled = rows.flat().filter(x => x >= 0).length;
  const done = rows.filter(complete).length;
  const hidden = n - level.visible.length;
  const status = note?.text ?? (
    target ? `Posa ${the(target.rung)} ${colors[target.path]} en una casella veïna.` :
    pick ? 'Camí complet. Tria un altre color o prem «Esborra».' :
    play.trial ? 'Estàs fent una prova. Pots conservar-la o descartar-la.' :
    down ? 'Comença en un 6 i baixa fins a l’1. Omple les 36 caselles.' :
    `${level.visible.length ? `Hi ha ${hidden} arribades ocultes.` : 'Totes les arribades són ocultes.'} Traça cada escala de l’1 al ${n}.`);

  return (
    <SeriesScreen name={down ? 'Togans' : 'RemiGraons'} winTitle="Tauler complet!" game={game} onHome={onHome}
      shape={{ cols: n, rows: n }} ratio={filled / (n * n)} detail={`${n}×${n}`} left={`${done} de ${n}`} status={status} tone={note?.kind}
      canUndo={!locked && history.length > 0} canHint={!locked} canReset={!locked && rows.some((_, path) => begun(level, rows, path))}
      hint={tip ? 'Posa-la' : 'Pista'} onUndo={undo} onReset={reset} onHint={hint}
      below={<div className="st-paths" role="group" aria-label="Camins">
        {rows.map((cells, path) => {
          const full = complete(cells);
          const reached = value(full ? n - 1 : cells.indexOf(-1) - 1);
          return <button type="button" key={path} data-path={path} aria-pressed={pick?.path === path} disabled={locked} onClick={() => choose(path, 0)}
            aria-label={`Camí ${colors[path]}${full ? ' complet' : ', fins ' + (reached === 1 ? 'a l’1' : 'al ' + reached)}`}>{full ? <CheckIcon /> : reached}</button>;
        })}
      </div>}
      tools={play.trial ? <>
        <button type="button" disabled={locked} onClick={() => toggleTrial(false)}>Descarta</button>
        <button type="button" className="mj-gold" disabled={locked} onClick={() => toggleTrial(true)}>Conserva</button>
      </> : <>
        <button type="button" disabled={locked || !rows.some((_, path) => begun(level, rows, path))} onClick={erase}>Esborra</button>
        <button type="button" disabled={locked} onClick={() => toggleTrial()}>Prova</button>
        <button type="button" disabled={locked} onClick={check}>Comprova</button>
      </>}
      help={<Help n={n} down={down} back={level.visible.length > 0} />}>
      <div className="rj-board st-board" ref={grid} role="group" aria-label="Tauler de joc" data-trial={!!play.trial || undefined}
        onPointerDown={press} onPointerMove={move} onPointerUp={release} onPointerCancel={release} onLostPointerCapture={release}>
        {Array.from({ length: n * n }, (_, cell) => {
          const there = find(rows, cell);
          const label = 'ABCDEFG'[cell % n] + (Math.floor(cell / n) + 1);
          const hinted = tip?.cell === cell;
          const fixed = there && isFixed(level, there.path, there.rung);
          return <button type="button" key={cell} className="st-cell" data-cell={cell} data-path={there?.path ?? (hinted ? tip.path : undefined)}
            data-fixed={fixed || undefined} data-current={target?.from === cell || undefined} data-tip={hinted || undefined}
            data-next={hinted ? value(tip.rung) : undefined} data-bad={errors.includes(cell) || undefined}
            data-trying={there && play.trial && play.rows[there.path][there.rung] !== cell || undefined}
            aria-label={label + (there ? `, ${value(there.rung)} ${colors[there.path]}${fixed ? ', fix' : ''}` : ', buida')}
            onClick={event => click(event, cell)} onKeyDown={event => arrows(event, cell)}>
            {there && <Links cells={rows[there.path]} rung={there.rung} n={n} />}
            {there && <span className="st-tile">{value(there.rung)}<small aria-hidden="true">{symbols[there.path]}</small></span>}
          </button>;
        })}
      </div>
    </SeriesScreen>
  );
}

/** Les unions amb la fitxa de la dreta i la de sota del mateix camí. */
function Links({ cells, rung, n }: { cells: number[]; rung: number; n: number }) {
  const cell = cells[rung];
  return <>{[cells[rung - 1], cells[rung + 1]].filter(other => other > cell).map(other =>
    <i key={other} className="st-link" data-down={other - cell === n || undefined} />)}</>;
}

function Help({ n, down, back }: { n: number; down: boolean; back: boolean }) {
  const demo = n === 5 ? [0, 1, 5, 6, 7] : n === 6 ? [0, 1, 2, 6, 7, 3] : [0, 1, 2, 3, 7, 6, 5];
  return <>
    <p>{down ? 'Sis colors, sis camins. Troba on acaba cadascun.' : <>Omple el tauler de l’<strong>1</strong> al <strong>{n}</strong> amb cada color. Dedueix on acaba cada escala.</>}</p>
    <div className="st-demo" role="img" aria-label={down ? 'Un camí blau del 6 a l’1' : `Una escala blava de l’1 al ${n}`}>
      {demo.map((cell, rung) => <span key={cell} className="st-cell" data-path="0" data-fixed={!rung || undefined}
        style={{ gridArea: `${1 + Math.floor(cell / 4)} / ${cell % 4 + 1}` }}>
        <Links cells={demo} rung={rung} n={4} /><span className="st-tile">{down ? n - rung : rung + 1}</span></span>)}
    </div>
    <ul>
      <li>{down ? <>Toca un <strong>6 amb marc blanc</strong> i dibuixa el camí fins a l’<strong>1</strong>. Els números baixen sols.</>
        : <>Comença per un <strong>1</strong> i col·loca els números seguits.{back && <> Si veus un {n} amb marc blanc, també pots començar per aquest extrem.</>}</>}</li>
      <li>Arrossega el dit o toca les caselles veïnes. Pots girar, però no anar en diagonal ni passar per sobre d’una altra fitxa. Has d’omplir totes les caselles.</li>
      <li>Amb <strong>Prova</strong> pots assajar un camí i després conservar-lo o descartar-lo. <strong>Comprova</strong> retira les fitxes mal posades.</li>
    </ul>
  </>;
}
