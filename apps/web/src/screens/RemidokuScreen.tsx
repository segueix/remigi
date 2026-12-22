import { queueDailyResult } from '../cloud/miniGameSync';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { GestureGuide, type GuideVisit } from '../components/GestureGuide';
import { usePianoMusic } from '../piano/usePianoMusic';
import { createPortal } from 'react-dom';
import { COLOR_LABELS } from '@remigi/core';
import { PencilIcon, RemidokuIcon } from '../components/icons';
import { ResultShare, ResultWindow } from '../components/ResultWindow';
import { holdUpdates } from '../pwa/updates';
import { preparePuzzle } from '../remidoku/prepare';
import { modeShareUrl } from '../ui/shareUrl';
import { gameUrl } from '../ui/gameUrl';
import { dayKey } from '../dia/daily';
import { useToday } from '../dia/useToday';
import {
  boardTiles,
  canPlace,
  cellPos,
  checkBoard,
  LEVELS,
  moveTile,
  rackIds,
  RACK,
  tileKey,
  type Placement,
  type Puzzle,
  type RTile,
} from '../remidoku/remidoku';
import { dailySpec, levelSpec } from '../remidoku/modes';
import { loadStore, restoreBoard, saveStore, series, streaks, type DailyResult, type LevelPlay, type SavedPlay } from '../remidoku/desat';
import { nextHint, hintText, type Hint } from '../remidoku/pistes';
import { createRemidokuSound } from '../remidoku/so';
import { RemidokuExport, RemidokuHistory } from './RemidokuHistory';
import { Clock, GameTop, Head, HelpDialog, LevelBar, LevelWin, NextLevel, SeriesDots, Tools } from '../series/Frame';
import { usePath } from '../series/usePath';
import { plural } from '../ui/format';
import { useRemidokuDrag } from './useRemidokuDrag';
import { useRemidokuSession } from './useRemidokuSession';
import { formatTime, scoreFor } from '../remidoku/ranking';
import { exportHistory, type HistoryFormat } from '../remidoku/analysis';
import './Remidoku.css';

interface Props {
  onHome(): void;
  onRanking(): void;
}

interface Game extends SavedPlay {
  puzzle: Puzzle;
  history: { placed: Placement; notes: Record<number, string[]> }[];
  finished: boolean;
}

/** La pista oberta: quin pas es veu (1, on mirar; 2, per què). */
interface OpenHint {
  hint: Hint;
  step: 1 | 2;
}

interface Pulse {
  cells: number[];
  double: boolean;
  key: number;
}

/** Una fitxa del Remidoku, amb l'estil de fitxa de l'app (clàssic o invertit). */
function RdTile({ tile }: { tile: RTile }) {
  return (
    <span className={`tile tile-${tile.c} rd-fitxa`} aria-hidden="true">
      {tile.n}
    </span>
  );
}

const tileLabel = (t: RTile) => `${t.n} ${COLOR_LABELS[t.c]}`;

export function RemidokuScreen(props: Props) {
  const guideVisit = useRef(false);
  // La música de piano del RemiDoku: minimalista, per pensar (vegeu piano/perfils.ts).
  usePianoMusic('remidoku');
  const today = useToday();
  const [past, setPast] = useState<string | null>(null);
  const [index, setIndex] = useState<number | null>(null);
  // Cada cop que s’obre un nivell, el tauler comença net.
  const [round, setRound] = useState(0);
  const path = usePath(series);
  const day = past ?? today;
  return <Board guideVisit={guideVisit} key={index === null ? day : round} {...props} today={today} day={day} path={path} index={index}
    choose={d => { setIndex(null); setPast(d === today ? null : d); }}
    onOpen={level => { path.open(level); setIndex(level); setRound(n => n + 1); }} />;
}

interface DailyProps extends Props {
  guideVisit: GuideVisit;
  today: string;
  day: string;
  choose(d: string): void;
  path: ReturnType<typeof usePath<LevelPlay>>;
  /** El nivell obert, o `null` al repte d’un dia. */
  index: number | null;
  onOpen(index: number): void;
}

function Board({ guideVisit, onHome, onRanking, today, day, choose, path, index, onOpen }: DailyProps) {
  const inLevel = index !== null;
  const help = useRef<HTMLDialogElement>(null);
  const chooser = useRef<HTMLDialogElement>(null);
  const [store, setStore] = useState(() => loadStore(today));
  const spec = useMemo(() => index === null ? dailySpec(day) : levelSpec(index), [day, index]);
  const [levelResult, setLevelResult] = useState<DailyResult>();
  const [game, setGame] = useState<Game | null>(null);
  const [retry, setRetry] = useState(0);
  const [failed, setFailed] = useState(false);
  const result = inLevel ? levelResult : store.daily[day] ?? store.archive[day];
  const mode = inLevel ? 'practice' : day === today ? 'daily' : 'archive';
  const [shown, setShown] = useState(!!result);
  // La sessió desa la partida quan canvia. Amb una funció nova a cada pintada, desaria sense parar.
  const { save } = path;
  const saver = useRef(save);
  saver.current = save;
  const saveLevel = useCallback((play: SavedPlay) => {
    if (index !== null) saver.current(index, { ...play, undos: 0, elapsed: play.elapsedMs ?? 0 });
  }, [index]);
  const { elapsed, record, flush, finishSession, snapshot, pauseForGuide } = useRemidokuSession(game, store, spec, mode, saveLevel);
  const stats = useMemo(() => streaks(store.daily, today), [store.daily, today]);
  const [target, setTarget] = useState<number | null>(null);
  const [selected, setSelected] = useState<number | null>(null);
  const [notesMode, setNotesMode] = useState(false);
  const [openHint, setOpenHint] = useState<OpenHint | null>(null);
  const [pulse, setPulse] = useState<Pulse | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [sound] = useState(() => createRemidokuSound(store.sound));
  useEffect(() => {
    sound.setEnabled(store.sound);
    return () => sound.setEnabled(false);
  }, [sound, store.sound]);
  useEffect(() => holdUpdates(), []);
  useEffect(() => {
    window.scrollTo(0, 0);
    return preparePuzzle(spec, (puzzle) => {
      if (!puzzle) return setFailed(true);
      if (result) {
        // Un repte ja resolt ensenya la solució.
        const free = new Set(puzzle.pool.keys());
        const placed: Placement = {};
        puzzle.solution.forEach((tile, cell) => {
          const id = tile && [...free].find(i => tileKey(puzzle.pool[i]) === tileKey(tile));
          if (id === null || id === undefined) return;
          free.delete(id);
          placed[cell] = id;
        });
        setGame({ ...restoreBoard(puzzle, spec), ...result, placed, puzzle, history: [], finished: true });
        return;
      }
      const saved = index === null ? store.games[day] : path.plays[index];
      setGame({ ...restoreBoard(puzzle, spec, saved), puzzle, history: [], finished: false });
    });
    // El tauler només es prepara en obrir-lo. En acabar, es queda com l’ha deixat el jugador.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [spec, retry]);
  // El resultat espera que s’acabi l’últim gest. Així el toc no arriba als botons.
  useEffect(() => {
    if (!result) return;
    const timer = window.setTimeout(() => setShown(true), 450);
    return () => window.clearTimeout(timer);
  }, [result]);

  /* ---------- Jugar ---------- */
  const puzzle = game?.puzzle;
  const placement = game?.placed;
  const check = useMemo(() => puzzle && placement ? checkBoard(puzzle, placement) : null, [puzzle, placement]);
  const tiles = useMemo(() => puzzle && placement ? boardTiles(puzzle, placement) : [], [puzzle, placement]);
  const rack = useMemo(() => puzzle && placement ? rackIds(puzzle, placement) : [], [puzzle, placement]);
  const cellOf = useCallback((id: number) => {
    const entry = Object.entries(placement ?? {}).find(([, v]) => v === id);
    return entry ? Number(entry[0]) : undefined;
  }, [placement]);

  const finish = useCallback((g: Game) => {
    sound.solved();
    const completed = { seconds: Math.max(1, Math.ceil(elapsed() / 1000)), hints: g.hints, moves: g.moves, minimum: g.puzzle.pool.length };
    finishSession(g, completed);
    if (index !== null) {
      setLevelResult(completed);
      path.finish(index, { hints: g.hints, undos: g.moves - completed.minimum, elapsed: completed.seconds * 1000 }, completed.minimum);
      return;
    }
    const group = day === today ? 'daily' : 'archive';
    const games = { ...store.games };
    delete games[day];
    const next = { ...store, games, [group]: { ...store[group], [day]: completed } };
    saveStore(next);
    if (group === 'daily') queueDailyResult('remidoku', day);
    setStore(next);
  }, [sound, store, today, day, index, path, elapsed, finishSession]);

  // El moviment ja és efectiu quan comença la transició. Els botons queden
  // al lloc i només s'anima la fitxa, sense esperar abans del següent gest.
  const board = useRef<HTMLDivElement>(null);
  const transition = useRef<{ from: number; to: number; drag: boolean } | null>(null);
  useLayoutEffect(() => {
    const step = transition.current;
    transition.current = null;
    if (!step || !board.current || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const origin = board.current.children[step.from] as HTMLElement;
    const target = board.current.children[step.to] as HTMLElement;
    const x = origin.offsetLeft - target.offsetLeft, y = origin.offsetTop - target.offsetTop;
    const slide = (cell: HTMLElement, dx: number, dy: number) => {
      cell.querySelector('.rd-fitxa')?.animate?.(
        [{ translate: `${dx}px ${dy}px` }, { translate: '0px 0px' }],
        { duration: 135, easing: 'ease-out' },
      );
    };
    if (!step.drag) slide(target, x, y);
    slide(origin, -x, -y);
  }, [placement]);

  /** Aplica un canvi de fitxes: historial, combinacions noves, so i final. */
  const commit = useCallback(
    (id: number, movedTo: number, kind: 'move' | 'drag' | 'assist' = 'move') => {
      if (!game || game.finished || (!inLevel && dayKey() !== today)) return;
      const placed = moveTile(game.puzzle, game.placed, id, movedTo);
      record(placed === game.placed ? 'invalid' : kind, id, movedTo);
      if (placed === game.placed) {
        const clue = game.puzzle.clues[movedTo];
        setMessage(clue && game.puzzle.pool[id].n !== clue
          ? `Aquí només hi va un ${clue}. Tria una altra fitxa o un altre destí.`
          : cellOf(id) === undefined ? 'Del faristol, tria una casella buida.'
          : 'Comprova el número de les dues caselles abans de fer el canvi.');
        setTarget(null);
        setSelected(null);
        return;
      }
      const from = cellOf(id);
      if (from !== undefined && movedTo !== RACK) transition.current = { from, to: movedTo, drag: kind === 'drag' };
      const before = check!;
      const after = checkBoard(game.puzzle, placed);
      const fresh = after.statuses
        .map((s, i) => (s === 'ok' && before.statuses[i] !== 'ok' ? i : -1))
        .filter((i) => i >= 0);
      const next: Game = {
        ...game,
        placed,
        history: [...game.history, { placed: game.placed, notes: game.notes }].slice(-200),
        moves: game.moves + 1,
        finished: after.solved,
      };
      // Una fitxa posada treu els candidats apuntats a la seva casella.
      if (next.notes[movedTo]) {
        next.notes = { ...next.notes };
        delete next.notes[movedTo];
      }
      setMessage(null);
      setTarget(null);
      setGame(next);
      setSelected(null);
      setOpenHint(null);
      setPulse(null);
      if (fresh.length && before.errorCells.size > 0) {
        const double = fresh.filter((i) => game.puzzle.runs[i].includes(movedTo)).length >= 2;
        setPulse({ cells: [...new Set(fresh.flatMap((i) => game.puzzle.runs[i]))], double, key: Date.now() });
        if (!after.solved) sound.combo(double ? 2 : 1);
      } else sound.place();
      if (after.solved) finish(next);
    },
    [game, check, finish, sound, today, inLevel, record, cellOf],
  );

  const clearFocus = () => {
    setOpenHint(null);
    setSelected(null);
    setMessage(null);
    setTarget(null);
  };

  const markNote = (cell: number, id: number) => {
    if (!game || game.placed[cell] !== undefined) return;
    const clue = game.puzzle.clues[cell];
    if (clue && game.puzzle.pool[id].n !== clue) return setMessage(`Aquí només hi va un ${clue}.`);
    const key = tileKey(game.puzzle.pool[id]);
    const list = game.notes[cell] ?? [];
    if (!list.includes(key) && list.length >= 6) {
      setMessage('Ja hi ha sis notes. Torna a tocar una candidata per treure-la.');
      return;
    }
    record('note', id, cell);
    const notes = { ...game.notes, [cell]: list.includes(key) ? list.filter((k) => k !== key) : [...list, key] };
    if (!notes[cell].length) delete notes[cell];
    setGame({ ...game, notes, history: [...game.history, { placed: game.placed, notes: game.notes }].slice(-200) });
  };

  const tapCell = (cell: number) => {
    if (!game || game.finished || !game.puzzle.open[cell]) return;
    sound.unlock();
    setMessage(null);
    setOpenHint(null);
    const there = game.placed[cell];
    if (notesMode) {
      if (there !== undefined) setMessage('Les notes només es poden posar en caselles buides.');
      else if (selected !== null) markNote(cell, selected);
      else setTarget(target === cell ? null : cell);
      return;
    }
    if (selected !== null) {
      if (there === selected) return setSelected(null);
      commit(selected, cell);
    } else if (there !== undefined) {
      if (target !== null) commit(there, target);
      else setSelected(there);
    } else setTarget(target === cell ? null : cell);
  };

  const tapRackTile = (id: number) => {
    if (!game) return;
    sound.unlock();
    setMessage(null);
    setOpenHint(null);
    if (target !== null) {
      if (notesMode) markNote(target, id);
      else commit(id, target);
    } else setSelected((s) => (s === id ? null : id));
  };

  const { handlers, ghost } = useRemidokuDrag(id => {
    sound.unlock();
    clearFocus();
    setPulse(null);
    setSelected(id);
  }, (id, cell) => {
    if (!game || notesMode) return;
    sound.unlock();
    commit(id, cell, 'drag');
  });

  const undo = () => {
    if (!game || !game.history.length || game.finished) return;
    record('undo');
    const prev = game.history[game.history.length - 1];
    setGame({ ...game, placed: prev.placed, notes: prev.notes, history: game.history.slice(0, -1) });
    clearFocus();
    setPulse(null);
  };

  const restart = () => {
    if (!game || game.finished) return;
    record('restart');
    setGame({
      ...game,
      placed: { ...game.puzzle.start },
      notes: {},
      history: [...game.history, { placed: game.placed, notes: game.notes }].slice(-200),
    });
    clearFocus();
    setPulse(null);
  };

  const askHint = () => {
    if (!game || game.finished) return;
    setSelected(null);
    setNotesMode(false);
    setMessage(null);
    setTarget(null);
    sound.unlock();
    if (!openHint) {
      const hint = nextHint(game.puzzle, game.placed);
      if (!hint) return;
      record('hint', hint.id, hint.to);
      setOpenHint({ hint, step: 1 });
      setGame({ ...game, hints: game.hints + 1 });
      return;
    }
    if (openHint.step === 1) {
      setOpenHint({ ...openHint, step: 2 });
      return;
    }
    const h = openHint.hint;
    commit(h.id, h.to, 'assist');
  };

  const toggleSound = () => {
    const next = { ...store, sound: !store.sound };
    sound.setEnabled(next.sound);
    sound.unlock();
    setStore(next);
    if (!game || result || inLevel) saveStore(next);
  };

  const shareText = result
    ? `RemiDoku · ${day} · ${result.seconds ? scoreFor(result) + ' punts · ' + formatTime(result.seconds) + ' · ' : ''}${result.moves} moviments · ${result.hints ? result.hints + (result.hints === 1 ? ' pista' : ' pistes') : 'sense pistes'}\nRatxa de ${stats.current} ${stats.current === 1 ? 'dia' : 'dies'} · ${modeShareUrl(gameUrl(), 'remidoku')}`
    : '';

  const minimum = result?.minimum ?? puzzle?.pool.length ?? 0;
  const downloadHistory = useCallback((format: HistoryFormat) => {
    exportHistory(store, today, format, snapshot());
  }, [store, today, snapshot]);
  const total = puzzle?.pool.length ?? 0;
  const done = result ? total : total - rack.length;
  const date = (d: string) => d.split('-').reverse().join('/');
  const header = (
    <Head>
      <GameTop name="RemiDoku" onHome={onHome} onRanking={onRanking} sound={store.sound} onSound={toggleSound} onHelp={() => help.current?.showModal()} />
      <LevelBar path={path} index={index} chooser={chooser} onOpen={level => { flush(false); onOpen(level); }}
        left={total ? `${done} de ${total}` : ''} ratio={total ? done / total : 0}
        detail={inLevel ? `${LEVELS[spec.level].size} × ${LEVELS[spec.level].size}` :
          result ? !!result.seconds && <time>{formatTime(result.seconds)}</time> : <Clock elapsed={elapsed} />}
        today={{ day: today, done: !!store.daily[today], label: day === today ? undefined : date(day).slice(0, 5), open: () => { flush(false); choose(today); } }}>
        <RemidokuHistory today={today} day={day} store={store} onExport={downloadHistory}
          choose={d => { flush(false); chooser.current?.close(); choose(d); }} />
      </LevelBar>
    </Head>
  );
  const score = result && scoreFor(result);
  const dialogs = <>
    {!inLevel && result && shown && <div className="mj-overlay">
      <ResultWindow
        section="remidoku"
        className="rd-final"
        dialog="Trencaclosques resolt"
        icon={<RemidokuIcon />}
        kicker="RemiDoku"
        title={day === today ? 'Repte del dia' : 'Repte anterior'}
        subtitle={date(day)}
        figure={score ?? result.moves}
        unit={score !== undefined ? 'punts' : 'moviments'}
        figureClassName="rd-score"
        headline={result.moves === minimum && !result.hints ? 'Perfecte!' : 'Resolt!'}
        detail={day === today && stats.current > 0 ? 'Ratxa de ' + plural(stats.current, 'dia', 'dies') : undefined}
        stats={[
          { label: 'Moviments', value: result.moves },
          ...(minimum ? [{ label: 'Mínim', value: minimum }] : []),
          { label: 'Pistes', value: result.hints },
          ...(result.seconds !== undefined ? [{ label: 'Temps', value: formatTime(result.seconds) }] : []),
        ]}
        statsClassName="rd-final-dades"
        actions={<>
          <NextLevel path={path} onOpen={onOpen} />
          {day === today ? <button type="button" onClick={onRanking}>Classificació</button>
            : <button type="button" onClick={() => choose(today)}>Repte del dia</button>}
          <button type="button" onClick={() => setShown(false)}>Mira el tauler</button>
          <button type="button" onClick={onHome}>Inici</button>
        </>}
        share={<ResultShare text={shareText} title="RemiDoku · Remigi">Comparteix</ResultShare>}
      />
    </div>}
    {index !== null && result && <LevelWin path={path} index={index} title="Resolt!" chooser={chooser} onOpen={onOpen} onHome={onHome}
      effort={{ hints: result.hints, undos: result.moves - minimum, elapsed: (result.seconds ?? 0) * 1000 }}
      third={result.moves > minimum ? plural(result.moves - minimum, 'moviment de més', 'moviments de més') : 'sense moviments de més'} />}
    <HelpDialog box={help} music third="sense moviments de més"><Rules /></HelpDialog>
  </>;

  if (!game) return (
    <section className="rd rd-preparant">
      {/* La capçalera és el segon fill a les dues vistes. Així el selector continua obert quan arriba el tauler. */}
      {null}
      {header}
      {dialogs}
      <div className="rd-carregant">
        {failed ? <button type="button" onClick={() => { setFailed(false); setRetry(retry + 1); }}>
          Torna a preparar el repte
        </button> : <p role="status"><span className="rd-carregant-fitxes" aria-hidden="true"><i /><i /><i /></span>Preparant el tauler…</p>}
      </div>
    </section>
  );

  const p = game.puzzle;

  const hint = openHint?.hint;
  const hintTxt = hint ? hintText(p, hint) : null;
  const sourceCell = openHint?.step === 2 ? hint?.from : undefined;
  const marked = openHint?.step === 1 || hint?.to === RACK ? hint?.from ?? hint?.to : hint?.to;
  const selectedCell = selected !== null ? cellOf(selected) : undefined;
  const focusCell = target ?? selectedCell;
  const track = new Set(focusCell === undefined ? [] : p.runs.filter((r) => r.includes(focusCell)).flat());
  const pulseCells = new Set(pulse?.cells ?? []);

  let status: string;
  if (game.finished) status = '';
  else if (message) status = message;
  else if (hintTxt) status = openHint!.step === 1 ? hintTxt.look : hintTxt.why;
  else if (target !== null) status = notesMode
    ? 'Toca les fitxes del faristol per afegir o treure notes aquí.'
    : 'Tria una fitxa que encaixi amb la casella.';
  else if (selected !== null && notesMode && selectedCell === undefined)
    status = `Apunta el ${tileLabel(p.pool[selected])} com a candidat: toca una casella buida.`;
  else if (selected !== null)
    status = selectedCell === undefined ? 'Toca una casella buida per posar-hi la fitxa.'
      : 'Tria un destí marcat o arrossega la fitxa al faristol o prem «Retira».';
  else if (notesMode) status = 'Tria una fitxa del faristol i una casella buida per apuntar-hi una nota.';
  else if (!game.moves) status = 'El número blanc és fix. Tria el color. Arrossega o toca la fitxa i el destí.';
  else if (check?.errorCells.size) status = 'Revisa les fitxes marcades. En cada tira amb conflicte, almenys una ha de canviar.';
  else status = 'Fes escales ascendents o agrupa el mateix número en colors diferents.';

  return (
    <section className="rd rd-joc" data-no-app-swipe>
      {!game.finished && !game.moves && !game.hints && !Object.keys(game.notes).length && (
        <GestureGuide game="remidoku" visit={guideVisit} onActive={pauseForGuide} gestures={(second) => {
          // Primer el número blanc, després una casella lliure. Sense consultar la solució.
          const cells = p.open.map((_, cell) => cell).filter(cell => p.open[cell]);
          const priority = (cell: number) => Number(second ? !p.clues[cell] : !!p.clues[cell]);
          cells.sort((a, b) => priority(b) - priority(a));
          return cells.flatMap(cell => {
            const id = rack.find(tile => canPlace(p, game.placed, tile, RACK, cell));
            return id === undefined ? [] : [{
              from: `.rd-faristol-fitxa[data-fitxa="${id}"] .rd-fitxa`,
              to: `.rd-tauler [data-cela="${cell}"]`,
              piece: <RdTile tile={p.pool[id]} />,
            }];
          });
        }} />
      )}
      {header}
      {dialogs}
      {createPortal(<div className="rd-ghost" ref={ghost} aria-hidden="true" />, document.body)}
      <div className="rd-taula">
        <div className="rd-esquerra">
          <div
            ref={board}
            className="rd-tauler"
            role="grid"
            aria-label="Tauler del Remidoku"
            style={{ '--n': p.size } as CSSProperties}
            data-resolt={game.finished ? 'true' : undefined}
          >
            {p.open.map((open, cell) => {
              const { row, col } = cellPos(p, cell);
              if (!open) return <span key={cell} className="rd-casella fosca" aria-hidden="true" />;
              const tile = tiles[cell];
              const notes = !tile ? (game.notes[cell] ?? []) : [];
              const classes = ['rd-casella'];
              const clue = p.clues[cell];
              if (clue) classes.push('numerada');
              if (tile) classes.push('mobil');
              if (check?.errorCells.has(cell)) classes.push('error');
              const legal = !notesMode && selected !== null && canPlace(p, game.placed, selected, selectedCell ?? RACK, cell);
              if (legal) classes.push('veina');
              else if (selectedCell === undefined && track.has(cell)) classes.push('tira');
              if (focusCell === cell || sourceCell === cell) classes.push('triada');
              if (marked === cell) classes.push('pista');
              if (pulseCells.has(cell) && !check?.errorCells.has(cell)) classes.push(pulse?.double ? 'pols doble' : 'pols');
              const label = `Fila ${row}, columna ${col}: ${check?.errorCells.has(cell) ? 'revisa, ' : ''}${
                tile ? `${tileLabel(tile)}${clue ? ', número fix' : ''}` : clue ? `pista ${clue}, buida` : notes.length ? `buida, candidats ${notes.length}` : 'buida'
              }`;
              return (
                <button
                  key={cell}
                  type="button"
                  role="gridcell"
                  className={classes.join(' ')}
                  aria-label={label}
                  aria-selected={focusCell === cell}
                  data-cela={cell}
                  data-clue={clue}
                  aria-description={legal ? tile ? 'Intercanvia les fitxes' : 'Mou aquí' : undefined}
                  {...handlers(notesMode ? undefined : game.placed[cell], () => tapCell(cell))}
                >
                  {tile ? (
                    <RdTile key={pulseCells.has(cell) ? pulse?.key : 0} tile={tile} />
                  ) : <>{clue && <span className="rd-number" aria-hidden="true">{clue}</span>}{notes.length ? (
                    <span className="rd-notes" aria-hidden="true">
                      {notes.slice(0, 6).map((k) => {
                        const [c, n] = k.split(':');
                        return (
                          <span key={k} className={`rd-nota tile-${c}`}>
                            {n}
                          </span>
                        );
                      })}
                    </span>
                  ) : null}</>}
                </button>
              );
            })}
          </div>
        </div>

        <div className="rd-dreta">
          <p className={`rd-missatge${hintTxt ? ' pista' : ''}${game.finished ? ' resolt' : ''}${notesMode ? ' notes' : ''}`} role="status">
            {status}
          </p>

          <div className="rd-faristol-cap">
            <span>Faristol</span>
            <span className="rd-etiqueta">{game.moves} {game.moves === 1 ? 'moviment' : 'moviments'} · Mínim {minimum}</span>
          </div>
          <div
            className="rd-faristol"
            data-return={selectedCell !== undefined || hint?.to === RACK ? true : undefined}
            role="listbox"
            aria-label="Faristol"
          >
            {rack.map((id) => (
              <button
                key={id}
                type="button"
                role="option"
                data-fitxa={id}
                className={`rd-faristol-fitxa${selected === id || (openHint?.step === 2 && hint?.id === id) ? ' triada' : ''}`}
                aria-selected={selected === id}
                aria-label={tileLabel(p.pool[id])}
                {...handlers(notesMode ? undefined : id, () => tapRackTile(id))}
              >
                <RdTile tile={p.pool[id]} />
              </button>
            ))}
          </div>
          {!result ? <Tools onUndo={undo} onHint={askHint} onReset={restart} canUndo={game.history.length > 0} canHint
            canReset={Object.keys(game.placed).length > Object.keys(p.start).length || Object.keys(game.notes).length > 0}
            hint={!openHint ? 'Pista' : openHint.step === 1 ? 'Mostra' : 'Fes-ho'}>
            <button type="button" disabled={selectedCell === undefined}
              onClick={() => { if (selected !== null) commit(selected, RACK); }}>Retira</button>
            <button type="button" aria-pressed={notesMode} onClick={() => { clearFocus(); setNotesMode((v) => !v); }}><PencilIcon /> Notes</button>
          </Tools> : !inLevel && <div className="mj mj-tools"><button type="button" className="mj-gold" onClick={() => setShown(true)}>Mostra el resultat</button></div>}
          {index !== null && <SeriesDots path={path} index={index} />}
        </div>
      </div>
    </section>
  );
}

/** Les regles, amb fitxes de debò. */
function Rules() {
  const ex = (list: [RTile['c'], number][]) => list.map(([c, n]) => ({ c, n }));
  return (
    <>
      <p>
        Posa totes les fitxes del faristol al tauler. Cada tira de <strong>tres o quatre caselles</strong>, en fila o en
        columna, ha de ser una combinació del Remigi:
      </p>
      <div className="rd-regla">
        <span className="rd-exemple">
          {ex([
            ['blue', 3],
            ['blue', 4],
            ['blue', 5],
          ]).map((t, i) => (
            <RdTile key={i} tile={t} />
          ))}
        </span>
        <span>
          <strong>Escala</strong>: mateix color i números seguits, pujant cap a la dreta o cap avall.
        </span>
      </div>
      <div className="rd-regla">
        <span className="rd-exemple">
          {ex([
            ['red', 7],
            ['blue', 7],
            ['orange', 7],
          ]).map((t, i) => (
            <RdTile key={i} tile={t} />
          ))}
        </span>
        <span>
          <strong>Trio</strong> (o quartet): mateix número i colors diferents.
        </span>
      </div>
      <ul>
        <li>Tothom té el mateix tauler fins a mitjanit, hora de Barcelona.</li>
        <li>Arrossega una fitxa o toca primer la fitxa i després el destí. Del faristol només es va a un buit.</li>
        <li>El número blanc és una pista fixa. Només s’hi admet aquell número. Dedueix-ne el color.</li>
        <li>Mou les fitxes lliurement o intercanvia-les respectant els números fixos. Arrossega-les al faristol o selecciona’n una i prem «Retira». «Desfés» recula pas a pas.</li>
        <li>Al selector de nivells trobaràs «Altres dies», amb els reptes anteriors. Només el d’avui compta per a la ratxa i la classificació.</li>
        <li>Als encreuaments cal completar les dues tires. Quan hagis posat totes les fitxes, el vermell indicarà quines convé revisar. Si un color es repeteix en un grup, es marquen les dues còpies.</li>
        <li>Les notes són gratuïtes. Cada pista compta en obrir-la. Desfer o reiniciar no esborra els moviments ni les pistes acumulats.</li>
        <li>L’índex parteix de 10.000 punts multiplicats pel mínim de moviments i dividits pels moviments fets més els segons de joc dividits per deu. Les pistes no resten punts. El temps compta mentre el tauler és visible.</li>
      </ul>
    </>
  );
}
