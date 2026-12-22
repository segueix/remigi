import { queueDailyResult } from '../cloud/miniGameSync';
import { COLOR_LABELS, isValidMeld, type Meld, type NumberTile } from '@remigi/core';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { GestureGuide, type GuideVisit } from '../components/GestureGuide';
import { BoardView } from '../components/BoardView';
import { RackView } from '../components/RackView';
import { ResultShare, ResultWindow } from '../components/ResultWindow';
import { TileView, type TileMark } from '../components/TileView';
import { CheckIcon, RankingIcon, RemiglificIcon, UndoIcon } from '../components/icons';
import { useToday } from '../dia/useToday';
import { botPersona } from '../game/bots';
import { orderRack, placeInRack, sortRack, type SortBy } from '../game/rackOrder';
import { invalidMeldIndexes, playedTileIds, type Destination } from '../game/turnDraft';
import { useDragTile } from '../game/useDragTile';
import { holdUpdates } from '../pwa/updates';
import { catalogByVersion, challengeFor, rivalsFor, type Rival } from '../remiglific/calendari';
import { readRecord, SINGLE_VERSION, type CatalogFile, type SingleCatalog, type ReferenceGame } from '../remiglific/cataleg';
import {
  bestStreak,
  currentStreak,
  formatDuration,
  loadStore,
  pendingEarlierDay,
  resultOf,
  saveStore,
  shareDate,
  shareText,
  withPlay,
  withResult,
  type Result,
  type Store,
} from '../remiglific/desat';
import {
  CONFIRM_TEXT,
  HINT_LEVELS,
  PAIR,
  REFUSAL_TEXT,
  applyMove,
  askHint,
  boardOf,
  checkConfirm,
  confirm,
  draftOf,
  enteringTile,
  hintFor,
  newPlay,
  parsePlay,
  pendingMoves,
  phaseOf,
  robotStep,
  tilesToMove,
  totalHints,
  turnNumber,
  undo,
  type Play,
} from '../remiglific/partida';
import { levelCatalog, levelId, series, type LevelPlay } from '../remiglific/series';
import { createRemiglificSound, type RemiglificSound } from '../remiglific/so';
import { GameTop, Head, HelpDialog, LevelBar, LevelWin, NextLevel, SeriesDots, Tools } from '../series/Frame';
import { usePath } from '../series/usePath';
import { gameUrl } from '../ui/gameUrl';
import { modeShareUrl } from '../ui/shareUrl';
import { RemiglificRules } from './RemiglificAjuda';
import './Remiglific.css';

interface Props {
  preferToday?: boolean;
  onHome(): void;
  /** Obre la classificació del RemiGlífic. */
  onRanking(): void;
}

/*
 * Les pauses dels robots: el jugador veu un instant la seva jugada, després
 * entra A i, al cap d'una estona, B. A les proves de navegador (bots sense
 * pausa) es fan molt més curtes, però no desapareixen.
 */
const PACE = Number(import.meta.env.VITE_BOT_DELAY ?? 3000) === 0 ? 0.15 : 1;
const HOLD_MS = 950 * PACE;
const BETWEEN_MS = 1500 * PACE;
const RESUME_MS = 700 * PACE;
const FRESH_MS = 2600 * PACE;
const CELEBRATE_MS = 1300 * PACE;

type Loaded = { state: 'carregant' } | { state: 'error'; message: string } | { state: 'fet'; game: ReferenceGame; source: Source };
interface Source { version: number; id: number; level: number | null }

/** La partida de referència d'un dia (només es baixa el catàleg quan s'obre el joc). */
async function loadGame({ version, id, level }: Source): Promise<ReferenceGame> {
  if (level !== null) return readRecord(await levelCatalog(), id);
  const entry = catalogByVersion(version);
  if (!entry) throw new Error('No hi ha el catàleg d’aquest repte.');
  const file = (await entry.load()) as CatalogFile | SingleCatalog;
  if (file?.version !== version) throw new Error('El catàleg no és de la versió esperada.');
  return readRecord(file, id);
}

/**
 * Un sol repte puntuable al dia. Els nivells tenen un catàleg independent.
 * Aquí es decideix quin dia es juga (el d'avui, o el d'ahir si va quedar a
 * mitges) i es baixa la partida del catàleg; el joc és a `GlyphGame`.
 */
export function RemiglificScreen({ onHome, onRanking, preferToday }: Props) {
  const guideVisit = useRef(false);
  const today = useToday();
  const path = usePath(series);
  const [level, setLevel] = useState<number | null>(null);
  /** Reobrir el mateix nivell també en comença una partida nova. */
  const [round, setRound] = useState(0);

  const [store, setStore] = useState(() => loadStore(today));
  const storeRef = useRef(store);
  const update = useCallback((fn: (s: Store) => Store) => {
    const next = fn(storeRef.current);
    storeRef.current = next;
    saveStore(next);
    setStore(next);
  }, []);

  /* Si el d'ahir va quedar a mitges i el d'avui no s'ha començat, s'obre el d'ahir per acabar-lo. */
  const [day, setDay] = useState(() => {
    const earlier = pendingEarlierDay(store, today);
    return !preferToday && earlier && !store.plays[today] && !store.results[today] ? earlier : today;
  });

  const source = useMemo<Source>(() => {
    if (level !== null) return { version: SINGLE_VERSION, id: levelId(level), level };
    const result = store.results[day];
    if (result) return { version: result.version, id: result.id, level };
    const saved = store.plays[day] as Partial<Play> | undefined;
    if (saved && Number.isInteger(saved.version) && Number.isInteger(saved.id)) return { version: saved.version!, id: saved.id!, level };
    return { ...challengeFor(day), level };
    // Només en canviar de dia o de nivell: la partida no canvia de repte a mig fer.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [day, level]);

  const [loaded, setLoaded] = useState<Loaded>({ state: 'carregant' });
  useEffect(() => {
    let cancelled = false;
    setLoaded({ state: 'carregant' });
    loadGame(source)
      .then((game) => !cancelled && setLoaded({ state: 'fet', game, source }))
      .catch((error: unknown) => !cancelled && setLoaded({ state: 'error', message: error instanceof Error ? error.message : String(error) }));
    return () => {
      cancelled = true;
    };
  }, [source]);

  const [sound] = useState(() => createRemiglificSound(store.sound));
  useEffect(() => sound.setEnabled(store.sound), [sound, store.sound]);
  useEffect(() => () => sound.setEnabled(false), [sound]);
  useEffect(() => holdUpdates(), []);

  const earlier = pendingEarlierDay(store, today);
  const otherDay =
    day !== today
      ? { text: `Repte del ${shareDate(day).slice(0, 5)}: compta per a aquell dia.`, label: 'Ves al d’avui', go: () => setDay(today) }
      : earlier && earlier !== day
        ? { text: `Tens a mitges el repte del ${shareDate(earlier).slice(0, 5)}.`, label: 'Acaba’l', go: () => setDay(earlier) }
        : null;

  /*
   * En canviar de dia, la partida carregada encara és la de l'altre dia fins
   * que arriba la nova: no es mostra (ni es desa res) amb un repte que no és
   * el del dia triat.
   */
  const ready = loaded.state === 'fet' && loaded.source === source;
  if (!ready) {
    return (
      <section className="game rg rg-carregant" aria-busy={loaded.state !== 'error'}>
        {loaded.state !== 'error' ? (
          <p className="muted" role="status">
            Preparant el RemiGlífic…
          </p>
        ) : (
          <div className="rg-error" role="alert">
            <p>No s’ha pogut obrir el repte. {loaded.message}</p>
            <button type="button" onClick={onHome}>
              Torna a l’inici
            </button>
          </div>
        )}
      </section>
    );
  }

  return (
    <GlyphGame
      guideVisit={guideVisit}
      key={level === null ? `${day}:${loaded.game.id}` : `nivell:${round}`}
      day={day}
      today={today}
      game={loaded.game}
      version={loaded.source.version}
      level={level}
      path={path}
      onOpen={(index) => { path.open(index); setLevel(index); setRound((n) => n + 1); }}
      onToday={() => { setDay(today); setLevel(null); }}
      store={store}
      update={update}
      sound={sound}
      otherDay={level === null ? otherDay : null}
      onHome={onHome}
      onRanking={onRanking}
    />
  );
}

interface GameProps {
  guideVisit: GuideVisit;
  day: string;
  today: string;
  game: ReferenceGame;
  version: number;
  /** El nivell obert. Sense nivell, es juga el repte del dia. */
  level: number | null;
  path: ReturnType<typeof usePath<LevelPlay>>;
  onOpen(index: number): void;
  onToday(): void;
  store: Store;
  update(fn: (s: Store) => Store): void;
  sound: RemiglificSound;
  otherDay: { text: string; label: string; go(): void } | null;
  onHome(): void;
  onRanking(): void;
}

function GlyphGame({ guideVisit, day, today, game, version, level: levelIndex, path, onOpen, onToday, store, update, sound, otherDay, onHome, onRanking }: GameProps) {
  const single = version === SINGLE_VERSION;
  const rivals = useMemo(() => single ? null : rivalsFor(day), [day, single]);
  const inLevels = levelIndex !== null;
  /** Els moviments mínims: les fitxes de la taula que cal moure i la parella. */
  const minimum = useMemo(() => hintFor(game, 0).toMove.size + PAIR, [game]);
  const effortOf = (p: Play, ms: number, moves: number) =>
    ({ hints: totalHints(p), undos: Math.max(0, moves - minimum), elapsed: Math.round(ms) });
  // Els identificadors dels dos catàlegs coincideixen. Per això els nivells es desen a part.
  const keep = (p: Play, ms: number) => {
    if (inLevels) path.save(levelIndex, { ...effortOf(p, ms, pendingMoves(p)), play: { ...p, elapsedMs: Math.round(ms) } }, p.started);
    else update((s) => withPlay(s, { ...p, elapsedMs: Math.round(ms) }));
  };
  const keepRef = useRef(keep);
  keepRef.current = keep;
  const persist = useCallback((p: Play, ms: number) => keepRef.current(p, ms), []);
  const [final, setFinal] = useState<Result | null>(() => inLevels ? null : store.results[day] ?? null);
  const [play, setPlay] = useState<Play>(() => {
    if (inLevels) return parsePlay(path.plays[levelIndex]?.play, game) ?? newPlay(game, day, version);
    const done = store.results[day];
    if (done) {
      // Ja resolt: la solució final del jugador (o la de referència, si no es va desar).
      const end = game.states[game.steps.length];
      const ids = (tiles: readonly { id: string }[]) => tiles.map((t) => t.id);
      return {
        ...newPlay(game, day, version),
        step: game.steps.length,
        board: done.board ?? end.board.map(ids),
        player: ids(end.player),
        botA: ids(end.botA),
        botB: ids(end.botB),
        history: [],
        rackOrder: ids(end.player),
      };
    }
    return parsePlay(store.plays[day], game) ?? newPlay(game, day, version);
  });
  const playRef = useRef(play);
  playRef.current = play;
  const finalRef = useRef(final);
  finalRef.current = final;
  const phase = phaseOf(play);
  const finished = final !== null || phase.kind === 'final';

  /* ---------- El rellotge: temps actiu, només al torn humà i amb la pantalla visible ---------- */
  const [visible, setVisible] = useState(() => typeof document === 'undefined' || document.visibilityState !== 'hidden');
  const clock = useRef({ ms: play.elapsedMs, since: null as number | null });
  const elapsed = useCallback(() => clock.current.ms + (clock.current.since !== null ? performance.now() - clock.current.since : 0), []);
  const running = phase.kind === 'jugador' && play.started && visible && !finished;
  useEffect(() => {
    if (!running) return;
    clock.current = { ms: clock.current.ms, since: performance.now() };
    return () => {
      clock.current = { ms: elapsed(), since: null };
    };
  }, [running, elapsed]);

  const commit = useCallback(
    (next: Play) => {
      playRef.current = next;
      setPlay(next);
      if (!inLevels && store.results[next.day]) return;
      persist(next, elapsed());
    },
    [persist, elapsed, inLevels, store.results],
  );

  useEffect(() => {
    const saveTime = () => {
      const current = playRef.current;
      // Obrir un nivell d'entrada no deixa cap repte diari pendent.
      if (!current.started || finalRef.current || phaseOf(current).kind === 'final') return;
      persist(current, elapsed());
    };
    const onVisibility = () => {
      const shown = document.visibilityState !== 'hidden';
      setVisible(shown);
      if (!shown) saveTime();
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      saveTime();
    };
  }, [persist, elapsed]);

  /** La primera interacció de joc (també una pista) engega el rellotge. */
  const touch = useCallback((p: Play): Play => (p.started ? p : { ...p, started: true }), []);

  /* ---------- Avisos i ressaltats ---------- */
  const [notice, setNotice] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  /** Les fitxes que acaben d'entrar (salt) i el rival que les ha posat (marc del seu color). */
  const [fresh, setFresh] = useState<Set<string>>(() => new Set());
  const [botTiles, setBotTiles] = useState<Map<string, number>>(() => new Map());
  /** Les fitxes que un robot ha canviat de combinació en entrar (marc daurat, un moment). */
  const [regrouped, setRegrouped] = useState<Set<string>>(() => new Set());
  const [celebrate, setCelebrate] = useState(false);
  const [showResult, setShowResult] = useState(() => final !== null);
  const [hintOpen, setHintOpen] = useState(false);
  const help = useRef<HTMLDialogElement>(null);
  const chooser = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    if (fresh.size === 0 && regrouped.size === 0) return;
    const timer = window.setTimeout(() => {
      setFresh(new Set());
      setRegrouped(new Set());
    }, FRESH_MS);
    return () => window.clearTimeout(timer);
  }, [fresh, regrouped]);

  /* ---------- Els robots ---------- */
  const justConfirmed = useRef(false);
  useEffect(() => {
    const current = phaseOf(play);
    if (current.kind !== 'robot' || final) return;
    const delay = current.seat === 'B' ? BETWEEN_MS : justConfirmed.current ? HOLD_MS : RESUME_MS;
    const timer = window.setTimeout(() => {
      justConfirmed.current = false;
      const before = playRef.current;
      if (phaseOf(before).kind !== 'robot') return;
      const tile = enteringTile(game, before.step);
      const next = robotStep(before, game);
      setRegrouped(tilesToMove(boardOf(before.board), boardOf(next.board)));
      if (tile) {
        setFresh(new Set([tile.id]));
        setBotTiles((map) => new Map(map).set(tile.id, current.seat === 'A' ? 1 : 2));
      }
      sound.robot(current.seat);
      commit(next);
    }, delay);
    return () => window.clearTimeout(timer);
    // La intervenció depèn només del pas: es torna a programar si es recarrega a mig fer.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [play.step, final]);

  /* ---------- Interacció del torn humà ---------- */
  const draft = draftOf(play);
  const interactive = phase.kind === 'jugador' && !finished && draft !== null;
  const rackTiles: NumberTile[] = useMemo(() => {
    if (draft) return orderRack(draft.rack, play.rackOrder) as NumberTile[];
    return orderRack(boardOf([play.player])[0] ?? [], play.rackOrder) as NumberTile[];
  }, [draft, play.player, play.rackOrder]);

  const doMove = useCallback(
    (tileId: string, destination: Destination) => {
      const current = touch(playRef.current);
      const fromRack = draftOf(current)?.rack.some((t) => t.id === tileId) ?? false;
      setSelected(null);
      sound.unlock();
      // Endreçar el faristol: només l'ordre, no és cap moviment.
      if (fromRack && destination.kind === 'rack') {
        if (single) return;
        const d = draftOf(current)!;
        const gap = destination.index ?? d.rack.length;
        commit({ ...current, rackOrder: placeInRack(d.rack, current.rackOrder, tileId, gap) });
        setNotice(null);
        return;
      }
      const result = applyMove(current, tileId, destination);
      if (result.refused) {
        if (result.refused !== 'res') {
          setNotice(REFUSAL_TEXT[result.refused]);
          sound.reject();
        }
        if (current !== playRef.current) commit(current);
        return;
      }
      let next = result.play;
      if (destination.kind === 'rack') {
        const d = draftOf(next)!;
        next = { ...next, rackOrder: placeInRack(d.rack, next.rackOrder, tileId, destination.index ?? d.rack.length) };
        sound.lift();
      } else {
        sound.place();
      }
      setNotice(null);
      setBotTiles(new Map());
      commit(next);
    },
    [commit, sound, touch, single],
  );

  const tap = useCallback(
    (tileId: string) => {
      if (!interactive || !draft) return;
      sound.unlock();
      if (!selected) {
        setSelected(tileId);
        if (!play.started) commit(touch(play));
        return;
      }
      if (selected === tileId) return setSelected(null);
      const inRack = draft.rack.findIndex((t) => t.id === tileId);
      if (inRack >= 0) {
        if (single && draft.rack.some((t) => t.id === selected)) return setSelected(tileId);
        const index = rackTiles.findIndex((t) => t.id === tileId);
        return doMove(selected, { kind: 'rack', index });
      }
      const meld = draft.board.findIndex((m) => m.some((t) => t.id === tileId));
      if (meld >= 0) doMove(selected, { kind: 'meld', index: meld });
    },
    [interactive, draft, selected, rackTiles, doMove, sound, play, commit, touch, single],
  );

  const drag = useDragTile(interactive, doMove, tap, () => undefined);
  const handleTileClick = useCallback(
    (tileId: string) => {
      if (drag.consumeDragFlag()) return;
      tap(tileId);
    },
    [drag, tap],
  );

  const placeSelected = (destination: Destination) => {
    if (selected) doMove(selected, destination);
  };

  const onUndo = () => {
    if (!interactive) return;
    const next = undo(touch(play));
    setSelected(null);
    setNotice(null);
    if (next.history.length !== play.history.length) sound.lift();
    commit(next);
  };

  const restart = () => {
    if (!interactive || play.history.length < 2) return;
    setSelected(null);
    setNotice(null);
    sound.lift();
    // Equival a desfer tots els passos. Es conserven el temps i les pistes.
    commit({ ...play, history: play.history.slice(0, 1), rackOrder: [...play.player] });
  };

  const onSort = (by: SortBy) => {
    if (!draft) return;
    commit({ ...touch(play), rackOrder: sortRack(draft.rack, by) });
  };

  const turn = phase.kind === 'jugador' ? phase.turn : null;
  const level = turn !== null ? play.hints[turn] : 0;
  const onHint = () => {
    if (turn === null || finished) return;
    sound.unlock();
    if (hintOpen) return setHintOpen(false);
    if (level === 0) commit(askHint(play));
    setHintOpen(true);
  };
  const moreHint = () => {
    if (turn === null || level >= HINT_LEVELS) return;
    commit(askHint(play));
  };
  // Una pista oberta es tanca en canviar de torn.
  useEffect(() => setHintOpen(false), [turn]);

  const busy = useRef(false);
  useEffect(() => {
    busy.current = false;
  }, [play.step]);
  const onConfirm = () => {
    if (!interactive || busy.current) return;
    sound.unlock();
    const current = touch(playRef.current);
    const check = checkConfirm(current);
    if (!check.ok) {
      setNotice(CONFIRM_TEXT[check.problem!](check.placed));
      sound.reject();
      if (current !== playRef.current) commit(current);
      return;
    }
    busy.current = true;
    const placed = playedTileIds(draftOf(current)!);
    const next = confirm(current);
    setSelected(null);
    setNotice(null);
    setHintOpen(false);
    setBotTiles(new Map());
    setFresh(placed);
    justConfirmed.current = true;
    if (phaseOf(next).kind === 'final') {
      // El rellotge s'atura aquí: el temps de la celebració no compta.
      const seconds = elapsed() / 1000;
      clock.current = { ms: elapsed(), since: null };
      const result: Result = resultOf(next, seconds);
      playRef.current = next;
      setPlay(next);
      if (inLevels) path.finish(levelIndex, effortOf(next, seconds * 1000, result.moves), PAIR);
      else {
        update((s) => withResult(s, result));
        queueDailyResult('remiglific', day);
      }
      finalRef.current = result;
      setFinal(result);
      setCelebrate(true);
      sound.win();
      window.setTimeout(() => {
        setCelebrate(false);
        setShowResult(true);
      }, CELEBRATE_MS);
      return;
    }
    sound.confirm();
    commit(next);
  };

  /* ---------- Què es veu ---------- */
  const board: Meld[] = draft ? draft.board : boardOf(play.board);
  const invalid = draft ? invalidMeldIndexes(draft) : new Set<number>();
  const placedCount = draft ? playedTileIds(draft).size : finished ? PAIR : 0;
  const hint = useMemo(() => turn !== null ? hintFor(game, turn) : null, [game, turn]);
  const marks = new Map<string, TileMark>();
  if (hint && level >= 2) for (const id of hint.toMove) marks.set(id, 'moved');
  for (const id of regrouped) marks.set(id, 'moved');
  if (single) {
    const placed = draft ? playedTileIds(draft) : game.steps[0].added.map((t) => t.id);
    for (const id of placed) marks.set(id, 'played');
  }
  const lastTurn = turn === 2;
  const counts = { A: play.botA.length, B: play.botB.length };
  const streak = currentStreak(store.results, today);
  const best = bestStreak(store.results);
  const url = modeShareUrl(gameUrl(), 'remiglific');
  const draggedTile = drag.dragging ? [...board.flat(), ...rackTiles].find((t) => t.id === drag.dragging!.tileId) ?? null : null;
  const status =
    finished
      ? 'Has buidat el faristol!'
      : phase.kind === 'robot' && rivals
        ? `Juga ${rivals[phase.seat === 'A' ? 0 : 1].name}…`
        : 'Et toca: posa dues fitxes.';

  return (
    <section className={['game', 'rg', single && 'rg-unica', phase.kind === 'robot' ? 'rg-robots' : ''].filter(Boolean).join(' ')} aria-label="RemiGlífic">
      {single && interactive && !play.started && !pendingMoves(play) && (
        <GestureGuide game="remiglific" visit={guideVisit} gestures={(second) => {
          // Allargar una jugada visible o començar-ne una. No busquem la parella guanyadora.
          const candidates = second ? board.flat() : rackTiles;
          const steps = candidates.flatMap(tile => board.flatMap((row, i) => {
            if (row.includes(tile)) return [];
            const extended = [...row, tile].sort((a, b) =>
              a.kind === 'number' && b.kind === 'number' ? a.value - b.value : 0);
            if (!isValidMeld(extended)) return [];
            return [{
              from: `.rg-unica [data-tile="${tile.id}"]`,
              to: `.rg-unica .board [data-drop="meld:${i}"]`,
              piece: <TileView tile={tile} floating />,
            }];
          }));
          // Si no es pot allargar cap fila, comencem-ne una amb una fitxa diferent a cada visita.
          const start = second ? (board.find(row => row.length > 3) ?? board[0])[0] : rackTiles[0];
          return [...steps, {
            from: `.rg-unica [data-tile="${start.id}"]`, to: '.rg-unica .new-meld',
            piece: <TileView tile={start} floating />,
          }];
        }} />
      )}
      <Head>
        <GameTop name="RemiGlífic" onHome={onHome} onRanking={onRanking} sound={store.sound}
          onSound={() => update((s) => ({ ...s, sound: !s.sound }))} onHelp={() => help.current?.showModal()} />
        <LevelBar path={path} index={levelIndex} onOpen={onOpen} chooser={chooser}
          today={{ day: today, done: !!store.results[today], open: onToday, label: day === today ? undefined : `Repte · ${shareDate(day).slice(0, 5)}` }}
          detail={single ? undefined : finished ? 'Resolt' : `Jugada ${turnNumber(play)} de 3`}
          left={`${placedCount} de ${PAIR}`} ratio={single || finished ? placedCount / PAIR : (turnNumber(play) - 1) / 3} />
      </Head>

      {otherDay && (
        <p className="rg-altre-dia">
          <span>{otherDay.text}</span>
          <button type="button" className="link" onClick={otherDay.go}>
            {otherDay.label}
          </button>
        </p>
      )}

      {rivals && (
        <div className="rg-rivals" aria-label="Rivals">
          {rivals.map((rival: Rival, i) => (
            <RivalChip key={rival.seat} rival={rival} seat={i + 1} count={counts[rival.seat]} active={phase.kind === 'robot' && phase.seat === rival.seat} />
          ))}
          <span className="rg-estat" role="status">
            {status}
          </span>
        </div>
      )}

      {!single && hint && hintOpen && level >= 1 && interactive && (
        <HintPanel hint={hint} level={level} onMore={moreHint} onClose={() => setHintOpen(false)} />
      )}

      <BoardView
        board={board}
        invalidIndexes={invalid}
        selectedTileId={selected}
        draggingTileId={drag.dragging?.tileId ?? null}
        over={drag.dragging?.over ?? null}
        highlighted={fresh}
        marks={marks}
        bots={botTiles}
        interactive={interactive}
        onTileClick={(tileId) => handleTileClick(tileId)}
        onTilePointerDown={drag.start}
        onMeldClick={(index) => placeSelected({ kind: 'meld', index })}
        onNewMeldClick={() => placeSelected({ kind: 'new' })}
      />

      <div className="rg-controls">
        {single && (
          <div className="rg-objectiu-breu">
            <strong>{finished ? 'Parella trobada!' : 'Baixa exactament dues fitxes'}</strong>
            <span>{final ? `${final.moves} moviments` : `Moviments · ${pendingMoves(play)}`}</span>
          </div>
        )}
        {!single && <p className="error-slot rg-avis" role="alert">
          {notice && <span className="quiz-avis">{notice}</span>}
        </p>}

        <div className="rg-faristol">
          {single ? (
            <div className={drag.dragging?.over?.kind === 'rack' ? 'rack over' : 'rack'} data-drop="rack" role="group" aria-label="Faristol">
              <div className="rg-llocs">
                {game.states[0].player.map((tile) =>
                  rackTiles.some((t) => t.id === tile.id) ? (
                    <TileView key={tile.id} tile={tile} selected={selected === tile.id}
                      dragging={drag.dragging?.tileId === tile.id}
                      onClick={interactive ? () => handleTileClick(tile.id) : undefined}
                      onPointerDown={interactive ? (e) => drag.start(e, tile.id) : undefined} />
                  ) : (
                    <button type="button" className="rg-forat" key={tile.id} disabled={!interactive}
                      aria-label={`Torna la fitxa ${tile.value} ${COLOR_LABELS[tile.color]} al faristol`}
                      onClick={() => doMove(tile.id, { kind: 'rack' })}>
                      {interactive && <UndoIcon />}
                    </button>
                  ),
                )}
              </div>
            </div>
          ) : (
            <>
              <span className={placedCount === PAIR ? 'rg-parella completa' : 'rg-parella'} aria-label={`${placedCount} de 2 fitxes baixades`}>
                {placedCount} de 2
              </span>
              <RackView
                rack={rackTiles}
                selectedTileId={selected}
                draggingTileId={drag.dragging?.tileId ?? null}
                isOver={drag.dragging?.over?.kind === 'rack'}
                overIndex={drag.dragging?.over?.kind === 'rack' ? drag.dragging.over.index ?? null : null}
                interactive={interactive}
                onSort={onSort}
                onTileClick={(tileId) => handleTileClick(tileId)}
                onTilePointerDown={drag.start}
                onReturnToRack={() => placeSelected({ kind: 'rack' })}
              />
            </>
          )}
        </div>

        {single && (
          <>
            <div className="rg-detall">
              <span className="rg-avis" role="alert">{notice}</span>
              {!notice && <span>{finished ? 'Les dues fitxes noves tenen un marc turquesa.'
                : selected ? 'Tria el destí de la fitxa.' : 'Toca una fitxa i després el destí.'}</span>}
            </div>
            {hint && hintOpen && level >= 1 && interactive && (
              <HintPanel hint={hint} level={level} single onMore={moreHint} onClose={() => setHintOpen(false)} />
            )}
          </>
        )}

        <div className="rg-botons">
          {finished ? !inLevels && final && !celebrate && (
            <div className="mj mj-tools"><button type="button" className="mj-gold" onClick={() => setShowResult(true)}>Mostra el resultat</button></div>
          ) : (
            <Tools onUndo={onUndo} onHint={onHint} onReset={restart} canUndo={interactive && play.history.length > 1} canHint={interactive}
              hint={hintOpen ? 'Tanca' : level ? `Pista ${level}/${HINT_LEVELS}` : 'Pista'}>
              <button type="button" className="mj-gold" onClick={onConfirm} disabled={!interactive}><CheckIcon /> {lastTurn ? 'Acaba' : 'Confirma'}</button>
            </Tools>
          )}
          {inLevels && <SeriesDots path={path} index={levelIndex} />}
        </div>
      </div>

      {celebrate && (
        <div className="quiz-encert" aria-hidden="true">
          <div className="quiz-encert-cercle">
            <CheckIcon />
          </div>
        </div>
      )}

      {drag.dragging && draggedTile && (
        <div className="drag-layer" style={{ transform: `translate(${drag.dragging.x}px, ${drag.dragging.y}px)` }}>
          <TileView tile={draggedTile} floating />
        </div>
      )}

      {inLevels && final && showResult && <LevelWin path={path} index={levelIndex} title="Parella trobada!"
        effort={effortOf(play, final.seconds * 1000, final.moves)} third={`${final.moves} moviments (mínim ${minimum})`}
        chooser={chooser} onOpen={onOpen} onHome={onHome} />}

      {!inLevels && final && showResult && (
        <div className="mj-overlay" onClick={(e) => e.target === e.currentTarget && setShowResult(false)}>
          <ResultWindow
            section="remiglific"
            className="rg-final"
            dialog="Resultat del RemiGlífic"
            icon={<RemiglificIcon />}
            kicker="RemiGlífic"
            title="Has guanyat!"
            subtitle={`${shareDate(final.day)} · repte ${final.id}`}
            figure={final.hints}
            unit={final.hints === 1 ? 'pista' : 'pistes'}
            figureColor={final.hints === 0 ? 'blava' : 'taronja'}
            headline={single ? 'Has trobat la parella!' : '🧩 Faristol buidat en tres jugades'}
            detail={rivals ? `${rivals[0].name} i ${rivals[1].name} es queden amb una fitxa cadascun.`
              : `Mínim del repte · ${minimum} moviments`}
            extra={
              streak > 0 ? (
                <span className="rg-final-ratxa">
                  <span aria-hidden="true">🔥</span> {streak} {streak === 1 ? 'dia' : 'dies seguits'}
                </span>
              ) : undefined
            }
            stats={[
              { label: 'Pistes', value: final.hints },
              { label: 'Moviments', value: final.moves },
              { label: 'Temps', value: formatDuration(final.seconds) },
              { label: 'Ratxa', value: streak },
              { label: 'Millor ratxa', value: best },
            ]}
            statsClassName="rg-final-dades"
            actions={
              <>
                <NextLevel path={path} onOpen={onOpen} />
                <button type="button" className="fr-enllac" onClick={onRanking}>
                  <RankingIcon /> Classificació
                </button>
                <button type="button" className="fr-enllac" onClick={() => setShowResult(false)}>
                  Mira el tauler
                </button>
                <button type="button" className="fr-enllac" onClick={onHome}>
                  Inici
                </button>
              </>
            }
            share={(
              <ResultShare text={shareText(final, streak, url)} title="RemiGlífic · Remigi">
                Comparteix
              </ResultShare>
            )}
          />
        </div>
      )}

      <HelpDialog box={help} third="si no fas cap moviment de més">
        <RemiglificRules single={single} />
      </HelpDialog>
    </section>
  );
}

/** Un rival: l'avatar, el nom i les fitxes tapades que li queden. */
function RivalChip({ rival, seat, count, active }: { rival: Rival; seat: number; count: number; active: boolean }) {
  const persona = botPersona(rival.name);
  return (
    <span className={active ? 'rg-rival actiu' : 'rg-rival'} data-bot={seat} aria-label={`${rival.name}: ${count} ${count === 1 ? 'fitxa' : 'fitxes'}${active ? ', juga ara' : ''}`}>
      <span className="rg-rival-avatar" style={{ background: `linear-gradient(180deg, ${persona.colors[0]}, ${persona.colors[1]})` }} aria-hidden="true">
        {persona.emoji}
      </span>
      <span className="rg-rival-nom">{rival.name}</span>
      <span className="rg-rival-fitxes" aria-hidden="true">
        {Array.from({ length: count }, (_, i) => (
          <span key={i} className="rg-revers" />
        ))}
      </span>
      <span className="rg-rival-compte" aria-hidden="true">
        {count}
      </span>
    </span>
  );
}

/**
 * Les pistes del torn: la forma de les combinacions que canvien, amb buits on
 * van les fitxes del faristol, i (la segona) les fitxes de la taula que convé
 * moure, amb marc daurat aquí i a la taula. No toquen l'esborrany.
 */
function HintPanel({ hint, level, single, onMore, onClose }: { single?: boolean; hint: ReturnType<typeof hintFor>; level: number; onMore(): void; onClose(): void }) {
  if (single && level === 1) {
    const runs = hint.shape.filter((m) => m[0].kind === 'number' && m[1].kind === 'number' && m[0].value !== m[1].value).length;
    const groups = hint.shape.length - runs;
    const shapes = [
      groups && `${groups} ${groups === 1 ? 'grup' : 'grups'}`,
      runs && `${runs} ${runs === 1 ? 'escala' : 'escales'}`,
    ].filter(Boolean).join(' i ');
    return (
      <section className="quiz-silueta rg-silueta" aria-label="Pista">
        <p>Amb les combinacions que canvien has de formar {shapes}.</p>
        <div className="rg-silueta-accions">
          <button type="button" className="link" onClick={onMore}>Segona pista</button>
          <button type="button" className="link" onClick={onClose}>Amaga la pista</button>
        </div>
      </section>
    );
  }
  return (
    <section className="quiz-silueta rg-silueta" aria-label="Pista">
      <p className="muted small">
        {level >= 2
          ? 'Les fitxes amb marc daurat són les de la taula que convé moure.'
          : 'Així queden les combinacions que canvien. Cada requadre buit és una fitxa del teu faristol.'}
      </p>
      <div className="quiz-silueta-jugades">
        {hint.shape.map((meld) => (
          <div key={meld.map((t) => t.id).join('|')} className="quiz-silueta-jugada">
            {meld.map((tile) =>
              hint.slots.has(tile.id) ? (
                <span key={tile.id} className="tile quiz-buit" aria-label="Requadre buit: hi va una fitxa del faristol" />
              ) : (
                <TileView key={tile.id} tile={tile} mark={level >= 2 && hint.toMove.has(tile.id) ? 'moved' : undefined} />
              ),
            )}
          </div>
        ))}
      </div>
      <div className="rg-silueta-accions">
        {level < 2 && (
          <button type="button" className="link" onClick={onMore}>
            Segona pista: què cal moure
          </button>
        )}
        <button type="button" className="link" onClick={onClose}>
          Amaga la pista
        </button>
      </div>
    </section>
  );
}

