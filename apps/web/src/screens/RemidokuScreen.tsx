import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { COLOR_LABELS } from '@remigi/core';
import { ColorShape } from '../components/TileView';
import { holdUpdates } from '../pwa/updates';
import { preparePuzzle } from '../remidoku/prepare';
import { modeShareUrl } from '../ui/shareUrl';
import { gameUrl } from '../ui/gameUrl';
import { dayKey } from '../dia/daily';
import {
  LEVELS,
  LEVEL_ORDER,
  applyHint,
  boardTiles,
  cellPos,
  checkBoard,
  moveTile,
  nextHint,
  rackIds,
  tileKey,
  type Hint,
  type LevelId,
  type Placement,
  type Puzzle,
  type RTile,
} from '../remidoku/remidoku';
import {
  MODES,
  adventureSpec,
  clock,
  dailySpec,
  expressSpec,
  freshSeed,
  masterSpec,
  relaxSpec,
  type GameSpec,
  type ModeId,
} from '../remidoku/modes';
import { GENERATOR_VERSION, dailyStreak, loadStore, restoreBoard, saveStore, type RemidokuStore } from '../remidoku/desat';
import { hintText } from '../remidoku/pistes';
import { createRemidokuSound } from '../remidoku/so';
import './Remidoku.css';

interface Props {
  onHome(): void;
}

interface Game {
  spec: GameSpec;
  puzzle: Puzzle;
  placed: Placement;
  notes: Record<number, string[]>;
  history: { placed: Placement; notes: Record<number, string[]> }[];
  ms: number;
  hints: number;
  moves: number;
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
      <ColorShape color={tile.c} />
    </span>
  );
}

const tileLabel = (t: RTile) => `${t.n} ${COLOR_LABELS[t.c]}`;

export function RemidokuScreen({ onHome }: Props) {
  const [store, setStore] = useState<RemidokuStore>(() => loadStore());
  const [game, setGame] = useState<Game | null>(null);
  const [loading, setLoading] = useState<string | null>(null);
  const cancelStart = useRef<(() => void) | null>(null);
  const [target, setTarget] = useState<number | null>(null);
  const [selected, setSelected] = useState<number | null>(null);
  const [notesMode, setNotesMode] = useState(false);
  const [openHint, setOpenHint] = useState<OpenHint | null>(null);
  const [pulse, setPulse] = useState<Pulse | null>(null);
  const [relaxLevel, setRelaxLevel] = useState<LevelId>(store.saved.relax?.spec.level ?? 'normal');
  const [changeRelax, setChangeRelax] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [shareNote, setShareNote] = useState<string | null>(null);
  const [sound] = useState(() => createRemidokuSound(store.sound));
  const today = dayKey();

  const inGame = game !== null && !game.finished;
  useEffect(() => (inGame ? holdUpdates() : undefined), [inGame]);
  useEffect(() => {
    sound.setEnabled(store.sound);
    return () => sound.setEnabled(false);
  }, [sound, store.sound]);
  useEffect(() => () => cancelStart.current?.(), []);
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [game?.spec]);

  const updateStore = useCallback((fn: (s: RemidokuStore) => RemidokuStore) => {
    setStore((prev) => {
      const next = fn(prev);
      saveStore(next);
      return next;
    });
  }, []);

  /* ---------- Rellotge ---------- */
  const lastTick = useRef<number>(0);
  useEffect(() => {
    if (!inGame) return;
    lastTick.current = performance.now();
    const resumeClock = () => { lastTick.current = performance.now(); };
    document.addEventListener('visibilitychange', resumeClock);
    const id = window.setInterval(() => {
      const now = performance.now();
      const dt = now - lastTick.current;
      lastTick.current = now;
      if (document.visibilityState !== 'visible') return;
      setGame((g) => (g && !g.finished ? { ...g, ms: g.ms + Math.min(dt, 2000) } : g));
    }, 500);
    return () => {
      document.removeEventListener('visibilitychange', resumeClock);
      window.clearInterval(id);
    };
  }, [inGame]);

  /* ---------- Desar la partida a mitges ---------- */
  /*
   * Es desa de seguida que canvia el tauler (fitxes, notes, pistes); el temps
   * només fa desar cada pocs segons, perquè no s'escrigui a cada tic.
   */
  const lastSaved = useRef<{ game: Game | null; ms: number }>({ game: null, ms: 0 });
  useEffect(() => {
    if (!game || game.finished) return;
    const prev = lastSaved.current;
    const boardChanged =
      !prev.game ||
      prev.game.spec !== game.spec ||
      prev.game.placed !== game.placed ||
      prev.game.notes !== game.notes ||
      prev.game.hints !== game.hints;
    if (!boardChanged && game.ms - prev.ms < 5000) return;
    lastSaved.current = { game, ms: game.ms };
    updateStore((s) => ({
      ...s,
      saved: {
        ...s.saved,
        [game.spec.mode]: {
          v: GENERATOR_VERSION,
          spec: game.spec,
          placed: game.placed,
          notes: game.notes,
          ms: game.ms,
          hints: game.hints,
          moves: game.moves,
        },
      },
    }));
  }, [game, updateStore]);

  /* ---------- Començar ---------- */
  const start = useCallback(
    (spec: GameSpec, resume = true) => {
      sound.unlock();
      cancelStart.current?.();
      setTarget(null);
      setLoading(spec.label);
      setSelected(null);
      setNotesMode(false);
      setOpenHint(null);
      setPulse(null);
      setMessage(null);
      setShareNote(null);
      cancelStart.current = preparePuzzle(spec, (puzzle) => {
        if (!puzzle) {
          setGame(null);
          setLoading(null);
          setMessage('No s’ha pogut preparar el tauler. Torna-ho a provar.');
          return;
        }
        const saved = resume ? store.saved[spec.mode] : undefined;
        const same = saved && saved.spec.seed === spec.seed && saved.spec.level === spec.level && saved.spec.day === spec.day;
        setGame({
          spec,
          puzzle,
          ...(same ? restoreBoard(puzzle, saved) : { placed: { ...puzzle.start }, notes: {} }),
          history: [],
          ms: same ? saved.ms : 0,
          hints: same ? saved.hints : 0,
          moves: same ? saved.moves : 0,
          finished: false,
        });
        setLoading(null);
        setChangeRelax(false);
      });
    },
    [sound, store.saved],
  );

  const specFor = (mode: ModeId): GameSpec => {
    const saved = store.saved[mode];
    if (mode === 'diari') return dailySpec(dayKey());
    if (saved && !(changeRelax && mode === 'relax')) return saved.spec;
    if (mode === 'aventura') return adventureSpec(store.adventure + 1);
    if (mode === 'relax') return relaxSpec(relaxLevel, freshSeed());
    if (mode === 'mestre') return masterSpec(freshSeed());
    return expressSpec(freshSeed());
  };

  /* ---------- Jugar ---------- */
  // L'actualització del cronòmetre no canvia el tauler.
  const puzzle = game?.puzzle;
  const placement = game?.placed;
  const check = useMemo(() => puzzle && placement ? checkBoard(puzzle, placement) : null, [puzzle, placement]);
  const tiles = useMemo(() => puzzle && placement ? boardTiles(puzzle, placement) : [], [puzzle, placement]);
  const rack = useMemo(() => puzzle && placement ? rackIds(puzzle, placement) : [], [puzzle, placement]);
  const cellOf = (id: number) => {
    const entry = Object.entries(placement ?? {}).find(([, v]) => v === id);
    return entry ? Number(entry[0]) : undefined;
  };

  const finish = useCallback(
    (g: Game) => {
      sound.solved();
      updateStore((s) => {
        const saved = { ...s.saved };
        delete saved[g.spec.mode];
        const next: RemidokuStore = { ...s, saved };
        if (g.spec.mode === 'diari' && g.spec.day && !s.daily[g.spec.day])
          next.daily = { ...s.daily, [g.spec.day]: { ms: Math.round(g.ms), hints: g.hints } };
        if (g.spec.mode === 'aventura' && g.spec.stage) next.adventure = Math.max(s.adventure, g.spec.stage);
        if (g.spec.mode === 'relax') next.relaxSolved = s.relaxSolved + 1;
        if (g.spec.mode === 'mestre') next.masterSolved = s.masterSolved + 1;
        if (g.spec.mode === 'expres' && (s.expressBest === null || g.ms < s.expressBest)) next.expressBest = Math.round(g.ms);
        return next;
      });
    },
    [sound, updateStore],
  );

  /** Aplica un canvi de fitxes: historial, combinacions noves, so i final. */
  const commit = useCallback(
    (placed: Placement, movedTo: number | null, extra: Partial<Game> = {}) => {
      if (!game) return;
      const before = check!;
      const after = checkBoard(game.puzzle, placed);
      const fresh = after.statuses
        .map((s, i) => (s === 'ok' && before.statuses[i] !== 'ok' ? i : -1))
        .filter((i) => i >= 0);
      const next: Game = {
        ...game,
        ...extra,
        placed,
        history: [...game.history, { placed: game.placed, notes: game.notes }].slice(-200),
        moves: game.moves + 1,
        finished: after.solved,
      };
      // Una fitxa posada treu els candidats apuntats a la seva casella.
      if (movedTo !== null && next.notes[movedTo]) {
        next.notes = { ...next.notes };
        delete next.notes[movedTo];
      }
      setMessage(null);
      setTarget(null);
      setGame(next);
      setSelected(null);
      setOpenHint(null);
      setPulse(null);
      if (fresh.length) {
        const double = movedTo !== null && fresh.filter((i) => game.puzzle.runs[i].includes(movedTo)).length >= 2;
        setPulse({ cells: [...new Set(fresh.flatMap((i) => game.puzzle.runs[i]))], double, key: Date.now() });
        if (!after.solved) sound.combo(double ? 2 : 1);
      } else if (movedTo !== null) sound.place();
      if (after.solved) finish(next);
    },
    [game, check, finish, sound],
  );

  const clearFocus = () => {
    setOpenHint(null);
    setSelected(null);
    setMessage(null);
    setTarget(null);
  };

  const markNote = (cell: number, id: number) => {
    if (!game || game.placed[cell] !== undefined || game.puzzle.fixed.includes(cell)) return;
    const key = tileKey(game.puzzle.pool[id]);
    const list = game.notes[cell] ?? [];
    if (!list.includes(key) && list.length >= 6) {
      setMessage('Ja hi ha sis notes. Torna a tocar una candidata per treure-la.');
      return;
    }
    const notes = { ...game.notes, [cell]: list.includes(key) ? list.filter((k) => k !== key) : [...list, key] };
    if (!notes[cell].length) delete notes[cell];
    setGame({ ...game, notes, history: [...game.history, { placed: game.placed, notes: game.notes }].slice(-200) });
  };

  const tapCell = (cell: number) => {
    if (!game || game.finished || !game.puzzle.open[cell]) return;
    sound.unlock();
    setMessage(null);
    setOpenHint(null);
    const p = game.puzzle;
    if (p.fixed.includes(cell)) {
      setMessage('La vora daurada indica una fitxa fixa. Tria’n una de mòbil.');
      return;
    }
    const there = game.placed[cell];
    if (notesMode) {
      if (there !== undefined) setMessage('Les notes només es poden posar en caselles buides.');
      else if (selected !== null) markNote(cell, selected);
      else setTarget(target === cell ? null : cell);
      return;
    }
    if (selected !== null) {
      if (there === selected) return setSelected(null);
      commit(moveTile(p, game.placed, selected, cell), cell);
    } else if (there !== undefined) {
      if (target !== null) commit(moveTile(p, game.placed, there, target), target);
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
      else commit(moveTile(game.puzzle, game.placed, id, target), target);
    } else setSelected((s) => (s === id ? null : id));
  };

  const toRack = () => {
    if (!game || selected === null || cellOf(selected) === undefined) return;
    commit(moveTile(game.puzzle, game.placed, selected, 'rack'), null);
  };

  const undo = () => {
    if (!game || !game.history.length || game.finished) return;
    const prev = game.history[game.history.length - 1];
    setGame({ ...game, placed: prev.placed, notes: prev.notes, history: game.history.slice(0, -1) });
    clearFocus();
    setPulse(null);
  };

  const restart = () => {
    if (!game || game.finished) return;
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
    if (!openHint) {
      const hint = nextHint(game.puzzle, game.placed);
      setOpenHint({ hint, step: 1 });
      setGame({ ...game, hints: game.hints + 1 });
      return;
    }
    if (openHint.step === 1) {
      setOpenHint({ ...openHint, step: 2 });
      return;
    }
    const h = openHint.hint;
    if (h.kind === 'deduccio') commit(applyHint(game.puzzle, game.placed, h.cell, h.tile), h.cell);
    else if ((h.kind === 'fora-de-lloc' || h.kind === 'error') && h.cell !== null && game.placed[h.cell] !== undefined)
      commit(moveTile(game.puzzle, game.placed, game.placed[h.cell], 'rack'), null);
    else setOpenHint(null);
  };

  const leaveGame = () => {
    if (game && !game.finished) {
      const mode = game.spec.mode;
      updateStore((s) => {
        const play = s.saved[mode];
        return play ? { ...s, saved: { ...s.saved, [mode]: { ...play, ms: game.ms } } } : s;
      });
    }
    clearFocus();
    setGame(null);
  };

  const toggleSound = () => {
    sound.setEnabled(!store.sound);
    sound.unlock();
    updateStore((s) => ({ ...s, sound: !s.sound }));
  };

  const share = async () => {
    if (!game) return;
    const text = `He resolt el Remidoku diari (${game.spec.day}) en ${clock(game.ms)}${
      game.hints ? ` amb ${game.hints} ${game.hints === 1 ? 'pista' : 'pistes'}` : ' sense pistes'
    } 🧩\nUna fitxa. Dues jugades. Una única solució.\n${modeShareUrl(gameUrl(), 'remidoku')}`;
    try {
      if (typeof navigator.share === 'function') {
        await navigator.share({ text, title: 'Remidoku · Remigi' });
        return;
      }
      await navigator.clipboard.writeText(text);
      setShareNote('Copiat! Enganxa-ho on vulguis.');
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return;
      setShareNote('No s’ha pogut compartir.');
    }
  };

  const next = () => {
    if (!game) return;
    const m = game.spec.mode;
    if (m === 'aventura') start(adventureSpec((game.spec.stage ?? store.adventure) + 1), false);
    else if (m === 'relax') start(relaxSpec(game.spec.level, freshSeed()), false);
    else if (m === 'mestre') start(masterSpec(freshSeed()), false);
    else if (m === 'expres') start(expressSpec(freshSeed()), false);
    else setGame(null);
  };

  /* ---------- Capçalera ---------- */
  const header = (
    <div className="row mode-cap rd-cap">
      <h2>Remidoku</h2>
      <div className="rd-cap-botons">
        <button
          type="button"
          className="secondary rd-so"
          aria-pressed={store.sound}
          aria-label={store.sound ? 'So activat' : 'So desactivat'}
          title={store.sound ? 'Apaga el so' : 'Engega el so'}
          onClick={toggleSound}
        >
          <span aria-hidden="true">{store.sound ? '🔊' : '🔇'}</span>
        </button>
        {loading ? (
          <button type="button" className="secondary" onClick={() => {
            cancelStart.current?.();
            setLoading(null);
            setGame(null);
          }}>Cancel·la</button>
        ) : game ? (
          <button type="button" className="secondary" onClick={leaveGame}>
            ← Modalitats
          </button>
        ) : (
          <button type="button" className="secondary" onClick={onHome}>
            ← Inici
          </button>
        )}
      </div>
    </div>
  );

  if (loading)
    return (
      <section className="rd">
        {header}
        <div className="rd-carrega" role="status">
          Preparant el tauler… <span className="rd-carrega-nom">{loading}</span>
        </div>
      </section>
    );

  /* ---------- Menú de modalitats ---------- */
  if (!game) {
    const todayDone = store.daily[today];
    const streak = dailyStreak(store.daily, today);
    const status: Record<ModeId, string> = {
      diari: todayDone
        ? `Resolt avui en ${clock(todayDone.ms)}${streak > 1 ? ` · ${streak} dies seguits` : ''}`
        : `Avui: ${LEVELS[dailySpec(today).level].name}${streak ? ` · ${streak} ${streak === 1 ? 'dia' : 'dies'} seguits` : ''}`,
      aventura: `Nivell ${store.adventure + 1} · ${LEVELS[adventureSpec(store.adventure + 1).level].name}`,
      relax: store.saved.relax && !changeRelax ? LEVELS[store.saved.relax.spec.level].name : store.relaxSolved ? `${store.relaxSolved} resolts` : 'Sense rellotge',
      mestre: store.masterSolved ? `${store.masterSolved} resolts` : 'Per a qui ja en sap',
      expres: store.expressBest ? `Millor temps: ${clock(store.expressBest)}` : 'D’un a tres minuts',
    };
    return (
      <section className="rd">
        {header}
        <p className="rd-lema">Una fitxa. Dues jugades. Una única solució.</p>
        {message && (
          <p className="rd-avis" role="alert">
            {message}
          </p>
        )}
        <ul className="rd-modes">
          {MODES.map((mode) => {
            const resumable = !(mode.id === 'relax' && changeRelax) && !!store.saved[mode.id] && (mode.id !== 'diari' || store.saved.diari?.spec.day === today);
            const done = mode.id === 'diari' && !!todayDone;
            return (
              <li key={mode.id} className={`rd-mode rd-mode-${mode.id}`}>
                <div className="rd-mode-text">
                  <strong>{mode.name}</strong>
                  <span>{mode.text}</span>
                  <span className="rd-mode-estat">{status[mode.id]}</span>
                </div>
                {mode.id === 'relax' && store.saved.relax && (
                  <div className="rd-canvi">
                    <button type="button" className="secondary" onClick={() => setChangeRelax(!changeRelax)}>
                      {changeRelax ? 'Conserva la partida' : 'Canvia de nivell'}
                    </button>
                    {changeRelax && <span>«Juga» substituirà la partida de Relax desada.</span>}
                  </div>
                )}
                {mode.id === 'relax' && !resumable && (
                  <div className="rd-nivells" role="radiogroup" aria-label="Dificultat del relax">
                    {LEVEL_ORDER.map((id) => (
                      <button
                        key={id}
                        type="button"
                        role="radio"
                        aria-checked={relaxLevel === id}
                        className={relaxLevel === id ? 'triat' : ''}
                        onClick={() => setRelaxLevel(id)}
                      >
                        {LEVELS[id].name}
                      </button>
                    ))}
                  </div>
                )}
                <button
                  type="button"
                  className="primary rd-mode-juga"
                  disabled={done}
                  aria-label={`${resumable ? 'Continua' : 'Juga'}: ${mode.name}`}
                  onClick={() => start(specFor(mode.id))}
                >
                  {done ? 'Fet ✓' : resumable ? 'Continua' : 'Juga'}
                </button>
              </li>
            );
          })}
        </ul>
        <ComEsJugaRemidoku />
      </section>
    );
  }

  /* ---------- Partida ---------- */
  const p = game.puzzle;
  const hintCells = new Set<number>();
  if (openHint) {
    const h = openHint.hint;
    if (h.kind === 'error') {
      if (openHint.step === 2 && h.cell !== null) hintCells.add(h.cell);
      else p.runs[h.run].forEach((c) => hintCells.add(c));
    }
    if ((h.kind === 'deduccio' || h.kind === 'fora-de-lloc') && h.cell !== null) hintCells.add(h.cell);
  }
  const hintTxt = openHint ? hintText(p, openHint.hint) : null;
  const sourceCell = openHint?.step === 2 && openHint.hint.kind === 'deduccio' ? openHint.hint.source : undefined;
  const selectedCell = selected !== null ? cellOf(selected) : undefined;
  const focusCell = target ?? selectedCell;
  const track = new Set(focusCell === undefined ? [] : p.runs.filter((r) => r.includes(focusCell)).flat());
  const pulseCells = new Set(pulse?.cells ?? []);
  const total = p.runs.length;
  const done = check?.done ?? 0;

  let status: string;
  if (game.finished) status = 'Resolt! Totes les combinacions lliguen.';
  else if (message) status = message;
  else if (hintTxt) status = openHint!.step === 1 ? hintTxt.look : hintTxt.why;
  else if (target !== null) status = notesMode
    ? 'Toca les fitxes del faristol per afegir o treure notes aquí.'
    : 'Tria una fitxa del faristol o una de mòbil per omplir la casella marcada.';
  else if (selected !== null && notesMode && selectedCell === undefined)
    status = `Apunta el ${tileLabel(p.pool[selected])} com a candidat: toca una casella buida.`;
  else if (selected !== null)
    status = `On va el ${tileLabel(p.pool[selected])}? Toca una casella${selectedCell !== undefined ? ' o «Al faristol»' : ''}.`;
  else if (notesMode) status = 'Mode notes: tria una fitxa del faristol i toca les caselles on podria anar.';
  else if (check && check.errorCells.size) status = 'Revisa les tires vermelles. Pots moure una fitxa o intercanviar-ne dues.';
  else if (!rack.length) status = 'Intercanvia les fitxes mòbils fins que totes les tires lliguin.';
  else status = 'Toca una casella buida per veure les seves tires o tria una fitxa per començar.';

  return (
    <section className="rd rd-joc" data-no-app-swipe>
      {header}
      <div className="rd-barra">
        <span className="rd-etiqueta">{game.spec.label}</span>
        <span className="rd-progres" aria-label={`Combinacions fetes: ${done} de ${total}`}>
          <span className="rd-progres-text">
            {done} / {total}
          </span>
          <span className="rd-progres-barra" aria-hidden="true">
            <span style={{ width: `${(done / Math.max(1, total)) * 100}%` }} />
          </span>
        </span>
        {game.spec.mode === 'expres' && (
          <span className="rd-temps" aria-label="Temps">
            {clock(game.ms)}
            {game.spec.par ? <small> / {clock(game.spec.par * 1000)}</small> : null}
          </span>
        )}
      </div>

      <div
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
          const fixed = p.fixed.includes(cell);
          const notes = !tile ? (game.notes[cell] ?? []) : [];
          const classes = ['rd-casella'];
          if (fixed) classes.push('fixa');
          if (tile && !fixed) classes.push('mobil');
          if (check?.errorCells.has(cell)) classes.push('error');
          else if (check?.okCells.has(cell)) classes.push('ok');
          if (track.has(cell)) classes.push('tira');
          if (focusCell === cell || sourceCell === cell) classes.push('triada');
          if (hintCells.has(cell)) classes.push('pista');
          if (pulseCells.has(cell)) classes.push(pulse?.double ? 'pols doble' : 'pols');
          const label = `Fila ${row}, columna ${col}: ${
            tile ? `${tileLabel(tile)}${fixed ? ', fixa' : ''}` : notes.length ? `buida, candidats ${notes.length}` : 'buida'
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
              onClick={() => tapCell(cell)}
            >
              {tile ? (
                <RdTile key={pulseCells.has(cell) ? pulse?.key : 0} tile={tile} />
              ) : notes.length ? (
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
              ) : null}
            </button>
          );
        })}
      </div>

      <p className={`rd-missatge${hintTxt ? ' pista' : ''}${game.finished ? ' resolt' : ''}`} role="status">
        {status}
      </p>

      {game.finished ? (
        <Final game={game} store={store} onNext={next} onMenu={() => setGame(null)} onShare={share} shareNote={shareNote} />
      ) : (
        <>
          <div className="rd-faristol-cap">
            <span>Faristol</span>
            <span>{rack.length ? `${rack.length} ${rack.length === 1 ? 'fitxa' : 'fitxes'} per posar` : 'Buit'}</span>
          </div>
          <div
            className={`rd-faristol${selectedCell !== undefined ? ' rebre' : ''}`}
            role="listbox"
            aria-label="Faristol"
            onClick={(e) => {
              if (e.target === e.currentTarget) toRack();
            }}
          >
            {rack.map((id) => (
              <button
                key={id}
                type="button"
                role="option"
                className={`rd-faristol-fitxa${selected === id ? ' triada' : ''}`}
                aria-selected={selected === id}
                aria-label={tileLabel(p.pool[id])}
                onClick={() => tapRackTile(id)}
              >
                <RdTile tile={p.pool[id]} />
              </button>
            ))}
          </div>
          <div className="rd-accions">
            <button type="button" className="secondary" onClick={undo} disabled={!game.history.length}>
              Desfés
            </button>
            <button type="button" className="secondary" aria-pressed={notesMode} onClick={() => { clearFocus(); setNotesMode((v) => !v); }}>
              Notes
            </button>
            {selectedCell !== undefined ? (
              <button type="button" className="secondary" onClick={toRack}>
                Al faristol
              </button>
            ) : (
              <button type="button" className="secondary" onClick={restart}>
                Reinicia
              </button>
            )}
            <button type="button" className="primary rd-pista" onClick={askHint}>
              {!openHint ? 'Pista' : openHint.step === 1 ? 'Per què?' : hintTxt?.canApply ? 'Fes-ho' : 'D’acord'}
            </button>
          </div>
          <ComEsJugaRemidoku />
        </>
      )}
    </section>
  );
}

function Final({
  game,
  store,
  onNext,
  onMenu,
  onShare,
  shareNote,
}: {
  game: Game;
  store: RemidokuStore;
  onNext(): void;
  onMenu(): void;
  onShare(): void;
  shareNote: string | null;
}) {
  const m = game.spec.mode;
  const nextLabel =
    m === 'aventura' ? `Nivell ${(game.spec.stage ?? store.adventure) + 1}` : m === 'diari' ? null : 'Un altre';
  return (
    <div className="rd-final" role="dialog" aria-label="Trencaclosques resolt">
      <strong className="rd-final-titol">Resolt!</strong>
      <dl className="rd-final-dades">
        <div>
          <dt>Temps</dt>
          <dd>{clock(game.ms)}</dd>
        </div>
        <div>
          <dt>Pistes</dt>
          <dd>{game.hints}</dd>
        </div>
        <div>
          <dt>Moviments</dt>
          <dd>{game.moves}</dd>
        </div>
      </dl>
      {m === 'expres' && game.spec.par && (
        <p className="rd-final-nota">
          {game.ms <= game.spec.par * 1000 ? 'Dins del temps de referència!' : `Referència: ${clock(game.spec.par * 1000)}.`}{' '}
          {store.expressBest ? `Millor temps: ${clock(store.expressBest)}.` : ''}
        </p>
      )}
      {m === 'diari' && <p className="rd-final-nota">Demà, un repte nou.</p>}
      <div className="rd-final-botons">
        {m === 'diari' && (
          <button type="button" className="primary" onClick={onShare}>
            Comparteix
          </button>
        )}
        {nextLabel && (
          <button type="button" className="primary" onClick={onNext}>
            {nextLabel}
          </button>
        )}
        <button type="button" className="secondary" onClick={onMenu}>
          Modalitats
        </button>
      </div>
      {shareNote && <p className="rd-final-nota">{shareNote}</p>}
    </div>
  );
}

/** Les regles, amb fitxes de debò. */
function ComEsJugaRemidoku() {
  const ex = (list: [RTile['c'], number][]) => list.map(([c, n]) => ({ c, n }));
  return (
    <details className="rd-regles">
      <summary>Com es juga</summary>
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
        <li>Toca una casella i després una fitxa, o a l’inrevés. Toca dues fitxes mòbils per intercanviar-les.</li>
        <li>On es creuen una fila i una columna, la fitxa fa les dues combinacions alhora.</li>
        <li>
          Les fitxes amb <strong>vora daurada</strong> són pistes fixes. Les altres del tauler es poden moure: alguna fa
          una combinació correcta però va en un altre lloc.
        </li>
        <li>
          <strong>Marc verd</strong>: combinació feta. <strong>Marc vermell</strong>: no lliga.
        </li>
        <li>
          <strong>Notes</strong>: apunta a les caselles les fitxes que hi podrien anar. <strong>Pista</strong>: primer
          et diu on mirar, després per què, i al final, si vols, ho fa.
        </li>
        <li>Hi ha com a màxim dues còpies de cada fitxa. Pots desfer els moviments, fins i tot si reinicies el tauler.</li>
        <li>Cada tauler té una sola solució i s’hi arriba raonant.</li>
      </ul>
    </details>
  );
}
