import { COLOR_LABELS, isValidMeld, randomSeed, type Meld, type NumberTile } from '@remigi/core';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { GestureGuide, type GuideVisit } from '../components/GestureGuide';
import { BoardView } from '../components/BoardView';
import { RackView } from '../components/RackView';
import { ResultShare, ResultWindow } from '../components/ResultWindow';
import { SoundToggle } from '../components/SoundToggle';
import { TileView, type TileMark } from '../components/TileView';
import { BackIcon, CheckIcon, DausIcon, HelpIcon, RankingIcon, RemiglificIcon, UndoIcon } from '../components/icons';
import { dayKey, msUntilNextDay } from '../dia/daily';
import { botPersona } from '../game/bots';
import { orderRack, placeInRack, sortRack, type SortBy } from '../game/rackOrder';
import { invalidMeldIndexes, playedTileIds, type Destination } from '../game/turnDraft';
import { useDragTile } from '../game/useDragTile';
import { holdUpdates } from '../pwa/updates';
import { runDirection } from '../remiglific/sentit';
import { drawGame } from '../remiglific/atzar';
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
  turnNumber,
  undo,
  type Play,
} from '../remiglific/partida';
import { createRemiglificSound, type RemiglificSound } from '../remiglific/so';
import { gameUrl } from '../ui/gameUrl';
import { modeShareUrl } from '../ui/shareUrl';
import { RemiglificHelp } from './RemiglificAjuda';
import './Remiglific.css';

interface Props {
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

type Loaded = { state: 'carregant' } | { state: 'error'; message: string } | { state: 'fet'; game: ReferenceGame; version: number };

/** La partida de referència d'un dia (només es baixa el catàleg quan s'obre el joc). */
async function loadGame(version: number, id: number): Promise<ReferenceGame> {
  const entry = catalogByVersion(version);
  if (!entry) throw new Error('No hi ha el catàleg d’aquest repte.');
  const file = (await entry.load()) as CatalogFile | SingleCatalog;
  if (file?.version !== version) throw new Error('El catàleg no és de la versió esperada.');
  return readRecord(file, id);
}

/**
 * Un sol repte puntuable al dia. El dau té un catàleg independent.
 * Aquí es decideix quin dia es juga (el d'avui, o el d'ahir si va quedar a
 * mitges) i es baixa la partida del catàleg; el joc és a `GlyphGame`.
 */
export function RemiglificScreen({ onHome, onRanking }: Props) {
  const guideVisit = useRef(false);
  const [today, setToday] = useState(() => dayKey());
  useEffect(() => {
    let timer: number;
    const refresh = () => {
      window.clearTimeout(timer);
      setToday(dayKey());
      timer = window.setTimeout(refresh, Math.min(60000, msUntilNextDay() + 50));
    };
    refresh();
    document.addEventListener('visibilitychange', refresh);
    window.addEventListener('pageshow', refresh);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', refresh);
      window.removeEventListener('pageshow', refresh);
    };
  }, []);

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
    return earlier && !store.plays[today] && !store.results[today] ? earlier : today;
  });

  const source = useMemo(() => {
    const result = store.results[day];
    if (result) return { version: result.version, id: result.id };
    const saved = store.plays[day] as Partial<Play> | undefined;
    if (saved && Number.isInteger(saved.version) && Number.isInteger(saved.id)) return { version: saved.version!, id: saved.id! };
    return challengeFor(day);
    // Només en canviar de dia: la partida no canvia de repte a mig fer.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [day]);

  const [loaded, setLoaded] = useState<Loaded>({ state: 'carregant' });
  const [practice, setPractice] = useState<ReferenceGame | null>(null);
  useEffect(() => {
    let cancelled = false;
    setLoaded({ state: 'carregant' });
    loadGame(source.version, source.id)
      .then((game) => !cancelled && setLoaded({ state: 'fet', game, version: source.version }))
      .catch((error: unknown) => !cancelled && setLoaded({ state: 'error', message: error instanceof Error ? error.message : String(error) }));
    return () => {
      cancelled = true;
    };
  }, [source.version, source.id]);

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
  const ready = loaded.state === 'fet' && loaded.game.id === source.id && loaded.version === source.version;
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
      key={practice ? `dau:${practice.id}` : `${day}:${loaded.game.id}`}
      day={day}
      today={today}
      game={practice ?? loaded.game}
      version={practice ? SINGLE_VERSION : loaded.version}
      practice={practice !== null}
      onPractice={setPractice}
      store={store}
      update={update}
      sound={sound}
      otherDay={practice ? { text: 'Sense classificació', label: 'Torna al repte del dia', go: () => setPractice(null) } : otherDay}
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
  practice: boolean;
  onPractice(game: ReferenceGame | null): void;
  store: Store;
  update(fn: (s: Store) => Store): void;
  sound: RemiglificSound;
  otherDay: { text: string; label: string; go(): void } | null;
  onHome(): void;
  onRanking(): void;
}

function GlyphGame({ guideVisit, day, today, game, version, practice, onPractice, store, update, sound, otherDay, onHome, onRanking }: GameProps) {
  const single = version === SINGLE_VERSION;
  const rivals = useMemo(() => single ? null : rivalsFor(day), [day, single]);
  // El dau només comparteix la preferència de so. Els identificadors dels
  // dos catàlegs coincideixen, però les partides i els resultats no es barregen.
  const persist = practice ? undefined : update;
  const [final, setFinal] = useState<Result | null>(() => practice ? null : store.results[day] ?? null);
  const [play, setPlay] = useState<Play>(() => {
    if (practice) return newPlay(game, day, version);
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
      if (store.results[next.day]) return;
      persist?.((s) => withPlay(s, { ...next, elapsedMs: Math.round(elapsed()) }));
    },
    [persist, elapsed, store.results],
  );

  useEffect(() => {
    const saveTime = () => {
      const current = playRef.current;
      // Tirar el dau d'entrada no deixa cap repte diari pendent.
      if (!current.started || finalRef.current || phaseOf(current).kind === 'final') return;
      persist?.((s) => withPlay(s, { ...current, elapsedMs: Math.round(elapsed()) }));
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
  const [help, setHelp] = useState(false);

  // La partida actual continua disponible fins que el nou tauler està a punt.
  const [roll, setRoll] = useState<'idle' | 'loading' | 'error'>('idle');
  useEffect(() => {
    if (roll !== 'loading') return;
    let cancelled = false;
    import('../remiglific/cataleg/RemiGlific-dau.json')
      .then(({ default: catalog }) => {
        if (!cancelled) onPractice(drawGame(catalog as SingleCatalog));
      })
      .catch(() => {
        if (!cancelled) setRoll('error');
      });
    return () => { cancelled = true; };
  }, [roll, onPractice]);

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
      persist?.((s) => withResult(s, result));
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
  const [directionSeed] = useState(() => practice ? randomSeed() : Number(day.replaceAll('-', '')) * 1000 + game.id);
  const descending = useMemo(() => single ? runDirection(game.states[0].board, directionSeed) : undefined,
    [game, directionSeed, single]);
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
  const dice = single && (
    <button type="button" className={showResult ? 'fr-daus' : 'rg-daus'} onClick={() => setRoll('loading')}
      disabled={roll === 'loading'} aria-busy={roll === 'loading'}
      aria-label="Repte a l’atzar" title="Juga un altre RemiGlífic sense puntuació diària">
      <span className="fr-daus-rodo"><DausIcon /></span>
      {showResult && <span>Repte a l’atzar</span>}
    </button>
  );
  const rollError = roll === 'error' && 'No s’ha pogut obrir el repte. Torna a tirar el dau.';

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
      <header className="rg-cap">
        <button type="button" className="rg-boto-rodo" onClick={onHome} aria-label="Torna a l’inici" title="Torna a l’inici">
          <BackIcon />
        </button>
        <div className="rg-titol">
          <strong>Remi<span>Glífic</span></strong>
          <span className="rg-jugada" aria-live="polite">
            {practice ? 'Repte a l’atzar' : finished ? 'Jeroglífic resolt' : single ? 'Repte del dia' : `Jugada ${turnNumber(play)} de 3`}
          </span>
        </div>
        <div className="rg-cap-accions">
          <button type="button" className="rg-boto-rodo" onClick={() => setHelp(true)} aria-label="Com es juga" title="Com es juga">
            <HelpIcon />
          </button>
          <SoundToggle kind="effects" on={store.sound} onToggle={() => update((s) => ({ ...s, sound: !s.sound }))} className="rg-boto-rodo" />
          {!showResult && dice}
        </div>
      </header>

      {otherDay && !(practice && showResult) && (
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
        descending={descending}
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
            <span className={placedCount === PAIR ? 'rg-parella completa' : 'rg-parella'} aria-live="polite">
              {placedCount} de 2
            </span>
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

        <div className="row actions rg-botons">
          {(!single || !finished) && <>
            <button type="button" className="secondary" onClick={onUndo} disabled={!interactive || play.history.length <= 1} aria-label="Desfés" title="Desfés">
              <UndoIcon />
              <span className="btn-text">Desfés</span>
            </button>
            <button
              type="button"
              className={hintOpen ? 'secondary rg-pista oberta' : 'secondary rg-pista'}
              onClick={onHint}
              disabled={!interactive}
              aria-expanded={hintOpen}
              aria-label={level === 0 ? 'Pista' : `Pista (${level} de 2 consultades)`}
              title="Pista"
            >
              <span aria-hidden="true">💡</span>
              <span className="btn-text">Pista</span>
              {level > 0 && <span className="rg-pista-compte">{level}/2</span>}
            </button>
            <button type="button" onClick={onConfirm} disabled={!interactive} aria-label={lastTurn ? 'Acaba' : 'Confirma'} title={lastTurn ? 'Acaba' : 'Confirma'}>
              <CheckIcon />
              <span className="btn-text">{lastTurn ? 'Acaba' : 'Confirma'}</span>
            </button>
          </>}
          {final && !showResult && !celebrate && (
            <button type="button" onClick={() => setShowResult(true)}>
              Resultat
            </button>
          )}
        </div>

        {single && (
          <>
            <div className="rg-detall">
              <span className="rg-avis" role="alert">{rollError || notice}</span>
              {!rollError && !notice && <span>{finished ? 'Les dues fitxes noves tenen un marc turquesa.'
                : selected ? 'Tria el destí de la fitxa.'
                : pendingMoves(play) ? `Moviments · ${pendingMoves(play)}` : 'Toca una fitxa i després el destí.'}</span>}
              {interactive && <button className="link" type="button" disabled={play.history.length < 2} onClick={restart}>Reinicia</button>}
            </div>
            {hint && hintOpen && level >= 1 && interactive && (
              <HintPanel hint={hint} level={level} single descending={descending} onMore={moreHint} onClose={() => setHintOpen(false)} />
            )}
          </>
        )}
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

      {final && showResult && (
        <div className="rg-capa" onClick={(e) => e.target === e.currentTarget && setShowResult(false)}>
          <ResultWindow
            section="remiglific"
            className="rg-final"
            dialog="Resultat del RemiGlífic"
            icon={<RemiglificIcon />}
            kicker="RemiGlífic"
            title="Has guanyat!"
            subtitle={practice ? 'Repte a l’atzar · Sense classificació' : `${shareDate(final.day)} · repte ${final.id}`}
            figure={final.hints}
            unit={final.hints === 1 ? 'pista' : 'pistes'}
            figureColor={final.hints === 0 ? 'blava' : 'taronja'}
            headline={single ? 'Has trobat la parella!' : '🧩 Faristol buidat en tres jugades'}
            detail={rivals ? `${rivals[0].name} i ${rivals[1].name} es queden amb una fitxa cadascun.`
              : `Mínim del repte · ${hintFor(game, 0).toMove.size + PAIR} moviments`}
            extra={
              !practice && streak > 0 ? (
                <span className="rg-final-ratxa">
                  <span aria-hidden="true">🔥</span> {streak} {streak === 1 ? 'dia' : 'dies seguits'}
                </span>
              ) : undefined
            }
            stats={[
              { label: 'Pistes', value: final.hints },
              { label: 'Moviments', value: final.moves },
              { label: 'Temps', value: formatDuration(final.seconds) },
              ...(practice ? [] : [
                { label: 'Ratxa', value: streak },
                { label: 'Millor ratxa', value: best },
              ]),
            ]}
            statsClassName={practice ? undefined : 'rg-final-dades'}
            actions={
              <>
                {practice ? (
                  <button type="button" className="fr-enllac" onClick={() => onPractice(null)}>
                    <BackIcon /> Torna al repte del dia
                  </button>
                ) : (
                  <button type="button" className="fr-enllac" onClick={onRanking}>
                    <RankingIcon /> Classificació
                  </button>
                )}
                {dice}
                {rollError && <span role="alert">{rollError}</span>}
                <button type="button" className="fr-enllac" onClick={() => setShowResult(false)}>
                  Mira el tauler
                </button>
                <button type="button" className="fr-enllac" onClick={onHome}>
                  Inici
                </button>
              </>
            }
            share={!practice && (
              <ResultShare text={shareText(final, streak, url)} title="RemiGlífic · Remigi">
                Comparteix
              </ResultShare>
            )}
          />
        </div>
      )}

      {help && <RemiglificHelp single={single} onClose={() => setHelp(false)} />}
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
function HintPanel({ hint, level, single, descending, onMore, onClose }: { single?: boolean; descending?(row: Meld): boolean; hint: ReturnType<typeof hintFor>; level: number; onMore(): void; onClose(): void }) {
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
            {(descending?.(meld) ? [...meld].reverse() : meld).map((tile) =>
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

