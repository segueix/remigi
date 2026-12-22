import { useEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent, type ReactNode } from 'react';
import { ArrowIcon, CheckIcon, DailyIcon, RankingIcon, RemicollesIcon } from '../components/icons';
import { ResultShare, ResultWindow } from '../components/ResultWindow';
import { dayKey, msUntilNextDay } from '../dia/daily';
import { holdUpdates } from '../pwa/updates';
import daily from '../remicolles/daily';
import { dailyId, loadStore } from '../remicolles/diari';
import levels from '../remicolles/levels';
import { LEVELS, series, type Play } from '../remicolles/progress';
import { candidates, decode, extend, neighbours, sameColla, type Level } from '../remicolles/puzzle';
import { useDaily } from '../remicolles/useDaily';
import { formatTime } from '../remidoku/diari';
import { BoardFrame, place, plural, SeriesScreen, TileFace, tileName, type BoardProps } from '../series/SeriesScreen';
import { useSeries } from '../series/useSeries';
import { dayStreak } from '../state/playerProgress';
import { gameUrl } from '../ui/gameUrl';
import { modeShareUrl } from '../ui/shareUrl';
import './Remicolles.css';

const isColla = (level: Level, cells: number[]) => cells.length >= 3 &&
  !!cells.reduce<number[] | null>((trace, cell) => trace && cell in level.tiles ? extend(level, trace, cell) : null, []);

/** Recupera la partida només si totes les colles desades encara són vàlides. */
function restore(level: Level, play?: Play): Play {
  const cells = play?.colles.flat() ?? [];
  const legal = play && cells.length < level.tiles.length && new Set(cells).size === cells.length &&
    play.colles.every(colla => isColla(level, colla));
  return legal ? play : { colles: [], hints: 0, undos: 0, elapsed: 0 };
}

interface GameProps {
  level: Level;
  game: {
    play: Play;
    tone(step: number, delay?: number, volume?: number): void;
    commit(change: Partial<Play>, state: { started: boolean; finished: boolean }): void;
  };
  /** El marc que envolta el tauler: el dels reptes o el del dia. */
  render(board: BoardProps): ReactNode;
}

/** El tauler i els gestos, iguals als reptes i a la partida del dia. */
function CollesGame({ level, game, render }: GameProps) {
  const [message, setMessage] = useState('');
  const [tip, setTip] = useState<number[]>([]);
  const [trace, setTrace] = useState<number[]>([]);
  const [refused, setRefused] = useState({ cell: -1, id: 0 });
  const { play } = game;
  const { cols, tiles } = level;
  const rows = tiles.length / cols;
  const board = useRef<HTMLDivElement>(null);
  // El traç viu també aquí perquè un gest ràpid hi afegeix fitxes abans que es torni a pintar.
  const live = useRef<number[]>([]);
  const drag = useRef<{ id: number; x: number; y: number; start: number; previous: number[]; moved: boolean } | null>(null);

  const { colles } = play;
  const used = useMemo(() => new Set(colles.flat()), [colles]);
  const left = tiles.length - used.size;
  const done = left === 0;
  const options = useMemo(() => candidates(level, used), [level, used]);
  const stuck = !done && !options.length;

  function draw(next: number[]) {
    live.current = next;
    setTrace(next);
  }
  function clear() {
    setMessage('');
    setTip([]);
    live.current = [];
    setTrace([]);
  }
  function save(change: Partial<Play>) {
    const next = change.colles ?? colles;
    game.commit(change, { started: next.length > 0, finished: next.flat().length === tiles.length });
  }
  function refuse(cell: number, text: string) {
    setRefused(({ id }) => ({ cell, id: id + 1 }));
    setMessage(text);
    game.tone(0, 0, .035);
  }

  function join(cells: number[]) {
    clear();
    cells.forEach((_, i) => game.tone(Math.min(colles.length, 5) + i, i * .06));
    save({ colles: [...colles, cells] });
  }
  function dissolve(next: number[][]) {
    if (done || next.length === colles.length) return;
    clear();
    save({ colles: next, undos: play.undos + 1 });
  }

  /** Tocant les fitxes una a una es pot allargar el traç per tots dos caps. */
  function tap(cell: number) {
    if (done) return;
    if (used.has(cell)) {
      dissolve(colles.filter(colla => !colla.includes(cell)));
      return;
    }
    const current = live.current;
    const last = current[current.length - 1];
    if (cell === last || cell === current[0]) {
      if (current.length >= 3) join(current);
      else draw(current.filter(c => c !== cell));
      return;
    }
    if (current.includes(cell)) return;
    const reversed = [...current].reverse();
    const next = extend(level, current, cell) ?? extend(level, reversed, cell);
    if (next) {
      setMessage('');
      game.tone(next.length - 1);
      draw(next);
    } else if ([last, current[0]].some(end => neighbours(level, end).includes(cell))) {
      refuse(cell, `El ${tileName(tiles[cell])} no encaixa amb aquest traç.`);
    } else {
      // Una fitxa que no toca el traç en comença un altre.
      setMessage('');
      game.tone(0);
      draw([cell]);
    }
  }

  /** La casella que hi ha sota el dit, sense comptar-ne les cantonades. */
  function cellAt(x: number, y: number, tolerance: number) {
    const box = board.current!.getBoundingClientRect();
    const cx = (x - box.left) / box.width * cols, cy = (y - box.top) / box.height * rows;
    const col = Math.floor(cx), row = Math.floor(cy);
    if (col < 0 || row < 0 || col >= cols || row >= rows) return -1;
    return Math.max(Math.abs(cx - col - .5), Math.abs(cy - row - .5)) <= tolerance ? row * cols + col : -1;
  }

  function press(event: PointerEvent) {
    if (done || drag.current || event.button) return;
    const start = cellAt(event.clientX, event.clientY, .5);
    if (start < 0) return;
    drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY, start, previous: live.current, moved: false };
    board.current!.setPointerCapture(event.pointerId);
  }

  function move(event: PointerEvent) {
    const gesture = drag.current;
    if (gesture?.id !== event.pointerId || used.has(gesture.start)) return;
    const size = board.current!.clientWidth / cols;
    const dx = event.clientX - gesture.x, dy = event.clientY - gesture.y;
    const steps = Math.ceil(Math.hypot(dx, dy) / (size / 6));
    for (let i = 1; i <= steps; i++) {
      const cell = cellAt(gesture.x + dx * i / steps, gesture.y + dy * i / steps, .38);
      if (cell < 0) continue;
      if (!gesture.moved) {
        if (cell === gesture.start) continue;
        gesture.moved = true;
        setMessage('');
        draw([gesture.start]);
      }
      const current = live.current;
      if (cell === current[current.length - 2]) draw(current.slice(0, -1));
      else {
        const next = used.has(cell) ? null : extend(level, current, cell);
        if (next) {
          game.tone(next.length - 1);
          draw(next);
        }
      }
    }
    gesture.x = event.clientX;
    gesture.y = event.clientY;
  }

  function release(event: PointerEvent) {
    const gesture = drag.current;
    if (gesture?.id !== event.pointerId) return;
    drag.current = null;
    if (!gesture.moved) {
      if (cellAt(event.clientX, event.clientY, .5) === gesture.start) tap(gesture.start);
      return;
    }
    const cells = live.current;
    if (cells.length >= 3) join(cells);
    else {
      draw([]);
      refuse(gesture.start, 'Una colla necessita tres fitxes o més.');
    }
  }

  function cancel() {
    if (drag.current) draw(drag.current.previous);
    drag.current = null;
  }

  function hint() {
    if (done || tip.length) return;
    const wrong = colles.filter(colla => !level.solution.some(good => sameColla(good, colla)));
    clear();
    if (wrong.length) {
      setMessage(wrong.length === 1 ? 'He desfet una colla que no encaixava amb la resta.' :
        `He desfet ${wrong.length} colles que no encaixaven amb la resta.`);
      save({ colles: colles.filter(colla => !wrong.includes(colla)), hints: play.hints + 1, undos: play.undos + 1 });
      return;
    }
    // Es mostra la colla més fàcil de deduir: la que té la fitxa amb menys alternatives.
    const choices = (colla: number[]) => Math.min(...colla.map(cell => options.filter(o => o.includes(cell)).length));
    const target = level.solution.filter(colla => !used.has(colla[0])).sort((a, b) => choices(a) - choices(b))[0];
    const key = target.find(cell => options.filter(o => o.includes(cell)).length === choices(target))!;
    setTip(target);
    setMessage(choices(target) === 1 ? `El ${tileName(tiles[key])} només té aquesta colla possible.` : 'Aquestes fitxes van juntes.');
    save({ hints: play.hints + 1 });
  }

  function arrows(event: ReactKeyboardEvent, cell: number) {
    const x = cell % cols;
    const target = { ArrowUp: cell - cols, ArrowDown: cell + cols, ArrowLeft: x ? cell - 1 : -1, ArrowRight: x < cols - 1 ? cell + 1 : -1 }[event.key];
    if (target === undefined) return;
    event.preventDefault();
    board.current?.querySelector<HTMLButtonElement>(`[data-cell="${target}"]`)?.focus();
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

  function undo() {
    if (live.current.length) clear();
    else dissolve(colles.slice(0, -1));
  }

  const points = (cells: number[]) => cells.map(c => `${c % cols + .5},${Math.floor(c / cols) + .5}`).join(' ');
  return render({
    shape: { cols, rows }, stuck, ratio: used.size / tiles.length,
    left: done ? 'Tothom té colla!' : left === 1 ? 'Queda 1 fitxa' : `Queden ${left} fitxes`,
    status: message || (stuck ? 'No surt cap més colla. Desfés-ne alguna i torna-ho a provar.' :
      colles.length || trace.length ? '' : 'Ressegueix amb el dit tres fitxes o més que facin un grup o una escala.'),
    action: trace.length >= 3 && !drag.current && <button onClick={() => join(live.current)}><CheckIcon /> Fes la colla</button>,
    canUndo: !done && colles.length + trace.length > 0, canHint: !done && !tip.length,
    onUndo: undo, onReset: () => colles.length ? dissolve([]) : clear(), onHint: hint,
    help: <>
      <p>Reparteix totes les fitxes en colles. No se’n pot quedar cap de sola.</p>
      <ul>
        <li>Una colla és un <strong>grup</strong> del mateix número en tres o quatre colors diferents, o una <strong>escala</strong> de tres números seguits o més del mateix color.</li>
        <li>Les fitxes s’han de tocar. Ressegueix-les amb el dit en horitzontal o vertical. Pots girar. Les escales, per ordre, pujant o baixant.</li>
        <li>També les pots tocar una a una i prémer <strong>Fes la colla</strong>. Si toques una colla feta, es desfà.</li>
      </ul>
      <p>Hi ha una única solució. Comença per les fitxes que només poden anar amb una colla. Sovint són a les cantonades.</p>
    </>,
    children: (
      <div className="rj-board" ref={board} role="group" aria-label="Tauler del RemiColles" data-drawing={trace.length > 0 || undefined}
        onPointerDown={press} onPointerMove={move} onPointerUp={release} onPointerCancel={cancel}>
        <svg className="rj-links" viewBox={`0 0 ${cols} ${rows}`} aria-hidden="true">
          {colles.map(colla => <g key={colla.join()}><polyline points={points(colla)} /><polyline points={points(colla)} /></g>)}
          {trace.length > 0 && <polyline className="rj-trace" points={points(trace.length > 1 ? trace : [trace[0], trace[0]])} />}
        </svg>
        {tiles.map((tile, cell) => (
          <button key={cell} className="rj-tile" style={place(cell, cols)} data-cell={cell} data-color={Math.floor(tile / 10)}
            data-joined={used.has(cell) || undefined} data-traced={trace.includes(cell) || undefined} data-tip={tip.includes(cell) || undefined}
            disabled={done} aria-pressed={trace.includes(cell)}
            aria-label={`${tileName(tile)}, fila ${Math.floor(cell / cols) + 1}, columna ${cell % cols + 1}${used.has(cell) ? ', amb ' + plural(colles.find(c => c.includes(cell))!.length - 1, 'fitxa', 'fitxes') : ''}`}
            onKeyDown={event => arrows(event, cell)}
            // Els tocs arriben pel gest del tauler. Aquí només hi ha el teclat i els lectors de pantalla.
            onClick={event => { if (event.detail === 0) tap(cell); }}>
            <TileFace tile={tile} refused={cell === refused.cell && message ? refused.id : 0} />
          </button>
        ))}
      </div>
    ),
  });
}

function Series({ onHome, onDaily }: { onHome(): void; onDaily(): void }) {
  // Cada cop que s’obre un repte, el tauler comença net.
  const [round, setRound] = useState(0);
  const game = useSeries({ series, steps: i => decode(levels[i]).tiles.length, onOpen: () => setRound(n => n + 1),
    restore: (index, play) => restore(decode(levels[index]), play) });
  const level = useMemo(() => decode(levels[game.index]), [game.index]);
  return <CollesGame key={round} level={level} game={game} render={board => (
    <SeriesScreen {...board} name="Colles" winTitle="Tothom té colla!" game={game} onHome={onHome}
      extra={<button onClick={onDaily} aria-label="Repte del dia"><DailyIcon /></button>} />
  )} />;
}

function Clock({ elapsed }: { elapsed(): number }) {
  const [, tick] = useState(0);
  useEffect(() => {
    const timer = window.setInterval(() => tick(n => n + 1), 500);
    return () => window.clearInterval(timer);
  }, []);
  return <time>{formatTime(Math.floor(elapsed() / 1000))}</time>;
}

function Daily({ day, onHome, onRanking, onSeries }: { day: string; onHome(): void; onRanking(): void; onSeries(): void }) {
  const level = useMemo(() => decode(daily[dailyId(day)]), [day]);
  const game = useDaily(day, level.solution, play => restore(level, play));
  const { result } = game;
  const [shown, setShown] = useState(!!result);
  // El resultat espera que s’acabi l’últim gest. Així el toc no arriba als botons.
  useEffect(() => {
    if (!result) return;
    const timer = window.setTimeout(() => setShown(true), 450);
    return () => window.clearTimeout(timer);
  }, [result]);
  const date = day.split('-').reverse().join('/');
  const hints = result?.hints ? plural(result.hints, 'pista', 'pistes') : 'Sense pistes';
  const run = result ? dayStreak(Object.keys(loadStore(day).daily), day).current : 0;

  return <>
    <CollesGame level={level} game={game} render={board => (
      <BoardFrame {...board} name="Colles" sound={game.sound} onSound={game.toggleSound} onHome={onHome}
        extra={<button onClick={onRanking} aria-label="Classificació del RemiColles"><RankingIcon /></button>}
        info={<span className="rj-day"><strong>Avui · {date.slice(0, 5)}</strong>
          {result ? <time>{formatTime(result.seconds)}</time> : <Clock elapsed={game.elapsed} />}</span>}
        action={result ? <button onClick={() => setShown(true)}>Mostra el resultat</button> : board.action}
        footer={<button className="rj-more" onClick={onSeries}>{LEVELS} reptes per practicar <ArrowIcon /></button>}
        help={<>{board.help}
          <p>Tothom té el mateix tauler. El de dilluns és el més petit i el de diumenge, el més gran. A la classificació passa davant qui fa servir menys pistes i, després, qui triga menys.</p></>} />
    )} />
    {result && shown && <div className="rj-overlay">
      <ResultWindow section="remicolles" icon={<RemicollesIcon />} kicker="RemiColles" dialog="Resultat del RemiColles"
        title="Repte del dia" subtitle={date} figure={formatTime(result.seconds)} unit="temps" headline="Tothom té colla!"
        detail={[hints, result.undos ? plural(result.undos, 'cop enrere', 'cops enrere') : 'sense fer cap pas enrere'].join(' · ')}
        stats={[{ label: 'Pistes', value: result.hints }, { label: 'Ratxa', value: plural(run, 'dia', 'dies') }]}
        actions={<>
          <button onClick={() => setShown(false)}>Veure el tauler</button>
          <button onClick={onRanking}>Classificació</button>
          <button onClick={onSeries}>{LEVELS} reptes</button>
          <button onClick={onHome}>Inici</button>
        </>}
        share={<ResultShare title="RemiColles" text={`RemiColles · ${date}\n${hints} en ${formatTime(result.seconds)}\n${modeShareUrl(gameUrl(), 'remicolles')}`} />} />
    </div>}
  </>;
}

export function RemicollesScreen({ onHome, onRanking }: { onHome(): void; onRanking(): void }) {
  const [practice, setPractice] = useState(false);
  const [day, setDay] = useState(dayKey);
  useEffect(() => {
    let timer: number;
    function refresh() {
      window.clearTimeout(timer);
      setDay(dayKey());
      timer = window.setTimeout(refresh, Math.min(60_000, msUntilNextDay() + 50));
    }
    refresh();
    document.addEventListener('visibilitychange', refresh);
    window.addEventListener('pageshow', refresh);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', refresh);
      window.removeEventListener('pageshow', refresh);
    };
  }, []);
  useEffect(() => holdUpdates(), []);
  return practice
    ? <Series onHome={onHome} onDaily={() => setPractice(false)} />
    : <Daily key={day} day={day} onHome={onHome} onRanking={onRanking} onSeries={() => setPractice(true)} />;
}
