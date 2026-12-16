import type { ModeChoice } from '../components/ModeSwitch';
import {
  DIFFICULTIES,
  adaptiveLevelLabel,
  difficultyByKey,
  difficultyByRating,
  finalScores,
  suggestOpponents,
  suggestOpponentRatings,
  type DifficultyKey,
  type PlayerProfile,
  type Tile,
} from '@remigi/core';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { BoardView } from '../components/BoardView';
import {
  ChallengeIcon,
  CheckIcon,
  DailyIcon,
  DrawIcon,
  FreePlayIcon,
  LeagueIcon,
  PassIcon,
  RotateIcon,
  UndoIcon,
} from '../components/icons';
import { ResultWindow, type ResultHero } from '../components/ResultWindow';
import { PlayerMenu } from '../components/PlayerMenu';
import { RackSortButtons } from '../components/RackSortButtons';
import { RackView } from '../components/RackView';
import { TileView } from '../components/TileView';
import { useDoubleTap } from '../game/useDoubleTap';
import { useDragTile } from '../game/useDragTile';
import { botPersona, isPersonName } from '../game/bots';
import type { MissedChance } from '../game/missedChances';
import {
  insertDrawnTileIfSorted,
  orderRack,
  placeInRack,
  sortRack,
  type SortBy,
} from '../game/rackOrder';
import { loadClock, saveClock, useTurnClock, type ClockState } from '../game/useTurnClock';
import { useTurnSeconds, type TurnSeconds } from '../state/useTurnSeconds';
import { MIN_JEROGLIFICS, useJeroglifics } from '../state/useJeroglifics';
import { QuizScreen } from './QuizScreen';
import {
  findAutoMeldIndex,
  hasChanges,
  invalidMeldIndexes,
  missingOpeningPoints,
  openingPoints,
  serializeDraft,
  type Destination,
} from '../game/turnDraft';
import { BOT_DELAY_MS, useGame, type GameHandle, type GameMode, type GameSetup } from '../game/useGame';
import type { RatingChange } from '../state/gameOutcome';
import type { SavedGame } from '../state/savedGame';
import type { TileStyle } from '../state/useTileStyle';
import type { SavedGameHandle } from '../state/useSavedGame';
import type { ProfileHandle } from '../state/useProfile';
import { useRecordResult } from '../state/useRecordResult';
import { addToArchive, archiveId, setArchiveAccuracy } from '../tv/archive';
import { computeAccuracy, suggestTv, type Accuracy } from '../tv/accuracy';
import { logGame, updateLoggedGame } from '../state/gameLog';
import { encodeRecording } from '../tv/recording';
import { safeStorage } from '../musica/useMusicPrefs';
import { usePianoMusic } from '../piano/usePianoMusic';
import { firstPlayerOf, humanMoves } from '../dia/daily';
import type { GameState } from '@remigi/core';

interface Props {
  setup: GameSetup;
  /** Partida a reprendre; si no n'hi ha, se'n reparteix una de nova. */
  resume?: GameState;
  /** Autors de les jugades de la partida represa, per no perdre'n els colors. */
  resumeOwners?: SavedGame['owners'];
  /** Oportunitats perdudes de la partida represa, perquè el repàs no comenci coix. */
  resumeMisses?: SavedGame['misses'];
  /** Com tenia col·locat el faristol qui reprèn la partida. */
  resumeRackOrder?: SavedGame['rackOrder'];
  /** Amb quin criteri s'havia ordenat, si encara no s'ha retocat a mà. */
  resumeRackSortBy?: SavedGame['rackSortBy'];
  /** Les fitxes que el jugador tenia a mig col·locar quan va sortir. */
  resumeDraft?: SavedGame['draft'];
  /** La fitxa que acabava de robar. */
  resumeDrawnTileId?: SavedGame['drawnTileId'];
  /** La gravació de la partida represa, per a la Remigi TV. */
  resumeTv?: SavedGame['tv'];
  profile: ProfileHandle;
  savedGame: SavedGameHandle;
  /** Obre l'historial (les estadístiques). */
  onHistory(): void;
  tileStyle: TileStyle;
  onTileStyle(style: TileStyle): void;
  /** Mode de joc: el lliure de sempre, el repte o la lliga. */
  mode?: GameMode;
  /** Torna a la pantalla d'inici (les tres maneres de jugar). */
  onHome(): void;
  /** Passa a un altre mode des del menú del jugador (la partida es queda desada). */
  onSwitchMode?(mode: ModeChoice): void;
  /**
   * La partida s'ha acabat. Es crida una sola vegada per partida, amb la
   * configuració que s'ha jugat: el repte i la lliga hi apunten el resultat.
   */
  onFinished?(game: GameState, setup: GameSetup): void;
  /** Què diu i què ofereix el final de partida en el repte i la lliga. */
  finish?: ModeFinish | null;
  /** A dalt a la dreta, en comptes del nivell adaptatiu (repte i lliga). */
  modeLabel?: ReactNode;
  /** S'ha començat una partida lliure nova: se'n desen les preferències. */
  onFreeSetup?(setup: GameSetup): void;
  /** Obre la Remigi TV amb la partida gravada `id` (vegeu `tv/archive.ts`). */
  onWatchTv?(id: string): void;
}

/** El final de partida del repte i la lliga: el resum del mode i com continuar. */
export interface ModeFinish {
  body: ReactNode;
  /** Com ha anat, si el mode ho sap dir millor que els punts (la partida del dia). */
  hero?: ResultHero;
  /** El botó de compartir, a baix de tot de la finestra. */
  share?: ReactNode;
  primary: { label: string; run(): void };
  /**
   * Si n'hi ha, substitueix el resum sencer: la pantalla de relax entre
   * jornades de la lliga, que encadena la partida següent.
   */
  interlude?: ReactNode;
}

/** Estona que es veu l'avís de temps exhaurit abans d'apagar-se sol. */
const TIMEOUT_NOTICE_MS = 6000;

export function GameScreen({
  setup,
  resume,
  resumeOwners,
  resumeMisses,
  resumeRackOrder,
  resumeRackSortBy,
  resumeDraft,
  resumeDrawnTileId,
  resumeTv,
  profile,
  savedGame,
  onHistory,
  tileStyle,
  onTileStyle,
  mode = 'lliure',
  onHome,
  onSwitchMode,
  onFinished,
  finish,
  modeLabel,
  onFreeSetup,
  onWatchTv,
}: Props) {
  /*
   * La configuració viva de la partida: comença amb la que arriba (nova o
   * represa) i canvia quan el menú engega una partida nova. El registre del
   * resultat i el desat fan servir aquesta, no la inicial.
   */
  const [currentSetup, setCurrentSetup] = useState(setup);
  // La música de piano de la partida del dia, la lliga i el repte (la partida lliure no en porta).
  usePianoMusic(mode === 'dia' || mode === 'lliga' || mode === 'repte' ? mode : null);
  const handle = useGame(setup, resume, resumeOwners, resumeMisses, resumeDraft, resumeDrawnTileId, resumeTv);
  const { game, draft, selectedTileId, error, highlighted, drawnTileId, isHumanTurn } = handle;
  const change = useRecordResult(
    game,
    currentSetup.opponents,
    profile,
    currentSetup.auto !== false,
    currentSetup.opponentRatings,
    mode === 'lliure',
  );

  /*
   * El final de la partida s'avisa una sola vegada: el repte i la lliga hi
   * apunten el resultat (i tenen la seva pròpia defensa contra els duplicats:
   * la sessió de la partida ha de ser la jornada o la partida que toca).
   */
  const onFinishedRef = useRef(onFinished);
  onFinishedRef.current = onFinished;
  const finishedFor = useRef<GameState | null>(null);
  const recordingOf = handle.recording;
  /* La precisió del jugador en aquesta partida (es calcula en acabar) i l'id de la gravació. */
  const [accuracy, setAccuracy] = useState<Accuracy | null>(null);
  const [tvId, setTvId] = useState<string | null>(null);
  useEffect(() => {
    if (game.status !== 'finished' || finishedFor.current === game) return;
    finishedFor.current = game;
    onFinishedRef.current?.(game, currentSetup);
    const store = safeStorage();
    const recording = recordingOf();
    const at = Date.now();
    const id = archiveId(at, recording.start.seed);
    const playedMode = currentSetup.mode ?? 'lliure';
    // La partida acabada va a l'arxiu de la Remigi TV, per tornar-la a veure…
    const archived = addToArchive(store, recording, playedMode, game.winnerId, at).some((item) => item.id === id);
    // …i a l'historial, sigui del mode que sigui.
    const human = game.players.find((player) => player.kind === 'human') ?? game.players[0];
    logGame(store, {
      id,
      at,
      mode: playedMode,
      won: game.winnerId === human.id,
      rivals: game.players.filter((player) => player.id !== human.id).map((player) => player.name),
    });
    setTvId(archived ? id : null);
    setAccuracy(null);
    // La precisió demana el motor a cada torn del jugador: a trossos, sense aturar la pantalla.
    // Encara que es tanqui la pantalla, el càlcul s'acaba i es desa a l'arxiu i a l'historial.
    void computeAccuracy(recording, human.id).then((result) => {
      if (!result) return;
      setArchiveAccuracy(store, id, result);
      updateLoggedGame(store, id, { accuracy: result.accuracy, errors: result.errors, decisions: result.decisions });
      if (finishedFor.current === game) setAccuracy(result);
    });
  }, [game, currentSetup]);
  /* L'habilitat del joc lliure arriba quan s'ha desat el perfil: també a l'historial. */
  useEffect(() => {
    if (change && tvId) updateLoggedGame(safeStorage(), tvId, { rating: change.after });
  }, [change, tvId]);
  const watchTv = tvId && onWatchTv ? () => onWatchTv(tvId) : undefined;
  /*
   * Amb jeroglífics, la invitació a la TV ja la fa el resum (vegeu `GameOver`);
   * a l'interludi entre jornades no hi ha aquesta crida, així que la nota la manté.
   */
  const accuracyNote = game.status === 'finished' && (
    <AccuracyNote accuracy={accuracy} onWatchTv={handle.misses.length > 0 ? undefined : watchTv} />
  );
  const interludeAccuracyNote = game.status === 'finished' && (
    <AccuracyNote accuracy={accuracy} onWatchTv={watchTv} />
  );
  const [menuOpen, setMenuOpen] = useState(false);
  /* El resum final es pot tancar per inspeccionar com ha quedat la taula. */
  const [resultOpen, setResultOpen] = useState(true);
  /*
   * L'ordre del faristol és del jugador: es guarda com una llista d'ids i
   * sobreviu al canvi de torn i a reprendre la partida (vegeu `rackOrder.ts`).
   */
  const [rackOrder, setRackOrder] = useState<string[]>(() => [...(resumeRackOrder ?? [])]);
  /*
   * Recordem quin botó d'ordre s'ha premut. És un ref perquè canviar-lo sempre
   * va acompanyat d'un canvi de rackOrder, que ja provoca el desat, i perquè
   * no volem tornar a executar l'efecte de la fitxa robada només per canviar
   * aquest indicador.
   */
  const rackSortBy = useRef<SortBy | null>(resumeRackSortBy ?? null);

  /*
   * Si arriba una fitxa nova, entra segons el criteri triat explícitament.
   * Si no n'hi ha cap, es manté la detecció antiga per compatibilitat amb
   * partides desades abans d'aquesta millora. Només s'insereix la nova: la
   * resta de fitxes no canvien de lloc.
   */
  useEffect(() => {
    if (!drawnTileId) return;
    setRackOrder((order) =>
      insertDrawnTileIfSorted(
        game.players[0].rack,
        order,
        drawnTileId,
        rackSortBy.current,
      ),
    );
  }, [drawnTileId, game.players]);
  /* La partida del dia es juga sempre sense rellotge: compta l'habilitat, no la pressa. */
  const [chosenTurnSeconds] = useTurnSeconds();
  const turnSeconds = mode === 'dia' ? null : chosenTurnSeconds;
  /* Avís de temps exhaurit; s'apaga sol al cap d'uns segons. */
  const [timedOut, setTimedOut] = useState<string | null>(null);
  /*
   * Has intentat acabar la jugada amb jugades invàlides. Mentre col·loques
   * fitxes, unes quantes de soles són normals (encara hi estàs treballant) i
   * no cal cap avís; només en voler enviar-les surt la «i» vermella.
   */
  const [sendTried, setSendTried] = useState(false);
  /* Els jeroglífics es poden jugar des del final de partida o des del menú. */
  const [quiz, setQuiz] = useState<'col·lecció' | null>(null);
  const jeroglifics = useJeroglifics();
  const rotation = useScreenRotation();

  /*
   * El resum final ha de tornar a vertical si la partida s'estava jugant amb
   * el bloqueig horitzontal de l'app. Això també surt de pantalla completa.
   */
  useEffect(() => {
    if (game.status === 'finished') void rotation.resetToPortrait();
  }, [game.status, rotation.resetToPortrait]);

  // La partida es desa a cada moviment, i s'esborra quan s'acaba: així es pot
  // tancar la pestanya a mitges (o anar a un altre mode) i continuar-la
  // després exactament on era, amb les fitxes a mig col·locar i la fitxa
  // acabada de robar.
  const { persist, clear } = savedGame;
  const { tileOwners, misses, draft: liveDraft, drawnTileId: liveDrawn } = handle;
  useEffect(() => {
    if (game.status === 'playing') {
      persist({
        setup: currentSetup,
        game,
        owners: [...tileOwners],
        misses,
        rackOrder,
        rackSortBy: rackSortBy.current ?? undefined,
        draft: liveDraft && hasChanges(liveDraft) ? serializeDraft(liveDraft, game) : undefined,
        drawnTileId: liveDrawn ?? undefined,
        tv: encodeRecording(recordingOf()),
      });
    } else {
      clear();
    }
  }, [game, currentSetup, tileOwners, misses, rackOrder, liveDraft, liveDrawn, persist, clear]);

  /* Cada jeroglífic nou de la partida va també a la col·lecció del menú. */
  const { add: addJeroglifics } = jeroglifics;
  useEffect(() => {
    if (misses.length > 0) addJeroglifics(misses);
  }, [misses, addJeroglifics]);

  const startNewGame = useCallback(
    (next: GameSetup) => {
      if (mode === 'lliure') onFreeSetup?.(next);
      setCurrentSetup(next);
      rackSortBy.current = null;
      setMenuOpen(false);
      setQuiz(null);
      setResultOpen(true);
      handle.restart(next);
    },
    [handle, mode, onFreeSetup],
  );

  /*
   * Amb rivals automàtics, els de la partida següent surten de l'habilitat
   * d'ARA: si guanyes, pugen; si perds, baixen. També des d'«Una altra
   * partida», que abans repetia els mateixos rivals per sempre.
   */
  const nextOpponents: DifficultyKey[] | null =
    mode === 'lliure' && currentSetup.auto !== false && profile.profile
      ? suggestOpponents(
          profile.profile,
          Math.min(3, Math.max(1, currentSetup.opponents.length)) as 1 | 2 | 3,
        )
      : null;

  /* El nivell fixat dels rivals, per dir-lo tal qual (únic si tots són iguals). */
  const fixedRivalsLabel =
    mode === 'lliure' && currentSetup.auto === false
      ? [...new Set(currentSetup.opponents)].map((key) => DIFFICULTIES[key].label).join(', ')
      : null;

  const restartAdapted = useCallback(() => {
    startNewGame(
      nextOpponents && profile.profile ? {
        ...currentSetup, opponents: nextOpponents,
        opponentRatings: suggestOpponentRatings(profile.profile, nextOpponents.length as 1 | 2 | 3),
      } : currentSetup,
    );
  }, [startNewGame, nextOpponents, currentSetup, profile.profile]);

  /*
   * La taula que es veu és la del torn en curs mentre jugues tu, i la del
   * motor la resta del temps. Els marcs de color van fitxa a fitxa (les que
   * el bot de l'últim moviment ha posat) i segueixen la fitxa per
   * identificador: moure-la durant el teu torn no li treu el marc, perquè
   * continua sent la fitxa que el bot va posar.
   */
  const board = draft ? draft.board : game.board;

  const { moveTileTo } = handle;

  /*
   * El faristol, en l'ordre del jugador: mentre et toca, el de l'esborrany (el
   * que tens a la mà ara mateix); la resta del temps, el que en sap el motor.
   */
  const rackTiles = useMemo(
    () => orderRack(draft ? draft.rack : game.players[0].rack, rackOrder),
    [draft, game, rackOrder],
  );

  /*
   * L'ordre continua sent editable a mà, però mentre no es retoca recordem
   * quin criteri s'ha triat perquè la següent fitxa entri al lloc correcte.
   */
  const sortRackBy = useCallback(
    (by: SortBy) => {
      rackSortBy.current = by;
      setRackOrder(sortRack(rackTiles, by));
    },
    [rackTiles],
  );

  /**
   * Deixa una fitxa al faristol, al forat que es digui (al final, si no se'n
   * diu cap). Serveix tant per recol·locar-hi una fitxa com per tornar-n'hi
   * una de la taula; les que ja hi eren abans del torn no es poden agafar, i
   * llavors no es toca res.
   */
  const placeOnRack = useCallback(
    (tileId: string, gap: number | null) => {
      if (draft?.locked.has(tileId)) return;
      // Un canvi manual deixa de considerar actiu l'ordre automàtic.
      rackSortBy.current = null;
      moveTileTo(tileId, { kind: 'rack' });
      setRackOrder((order) => placeInRack(rackTiles, order, tileId, gap ?? rackTiles.length));
    },
    [draft, moveTileTo, rackTiles],
  );

  /* Deixar anar una fitxa: al faristol va al lloc exacte; a la taula, com sempre. */
  const dropTile = useCallback(
    (tileId: string, destination: Destination) => {
      if (destination.kind === 'rack') placeOnRack(tileId, destination.index ?? null);
      else moveTileTo(tileId, destination);
    },
    [moveTileTo, placeOnRack],
  );

  /*
   * El doble toc no substitueix el toc normal: el primer toc continua triant
   * la fitxa. Si el segon arriba prou aviat, s'intenta una col·locació ràpida.
   */
  const { isDoubleTap, cancelTap } = useDoubleTap();

  const autoPlaceDoubleTap = useCallback(
    (tileId: string, fromRack: boolean) => {
      if (!draft) return false;
      const target = findAutoMeldIndex(draft, tileId, {
        canRearrangeBoard: game.players[0]?.hasOpened ?? false,
      });
      if (target !== null) {
        moveTileTo(tileId, { kind: 'meld', index: target });
        return true;
      }
      // Si encara no hi ha cap jugada compatible, una fitxa pròpia enceta una
      // jugada nova. Els dobles tocs següents ja la poden completar.
      if (fromRack) {
        moveTileTo(tileId, { kind: 'new' });
        return true;
      }
      return false;
    },
    [draft, game.players, moveTileTo],
  );

  /**
   * Un sol gest per a tot: si no hi ha res triat, el clic tria la fitxa; si n'hi
   * ha, el clic diu on deixar-la. Tornar a clicar la fitxa triada la desmarca.
   * El hook de punter filtra el click de compatibilitat; el teclat conserva
   * aquests handlers per seleccionar i col·locar sense gestos de punter.
   */
  const handleTileClick = useCallback(
    (tileId: string, meldIndex: number) => {
      if (!selectedTileId) return handle.selectTile(tileId);
      if (selectedTileId === tileId) return handle.selectTile(null);
      handle.placeSelected({ kind: 'meld', index: meldIndex });
    },
    [handle, selectedTileId],
  );

  /**
   * Al faristol, el mateix gest també serveix per endreçar: la fitxa triada es
   * queda just abans de la que toques, i així es pot col·locar la mà sencera
   * sense arrossegar res (que amb el dit no sempre és còmode).
   */
  const handleRackTileClick = useCallback(
    (tileId: string, index: number) => {
      if (!selectedTileId) return handle.selectTile(tileId);
      if (selectedTileId === tileId) return handle.selectTile(null);
      placeOnRack(selectedTileId, index);
    },
    [handle, placeOnRack, selectedTileId],
  );

  useEffect(cancelTap, [cancelTap, game, isHumanTurn]);

  const handlePointerTap = useCallback((tileId: string) => {
    if (!isHumanTurn || !draft) return;
    const rackIndex = rackTiles.findIndex((tile) => tile.id === tileId);
    const zone = rackIndex >= 0 ? 'rack' : 'board';
    if (isDoubleTap(tileId, zone) && autoPlaceDoubleTap(tileId, zone === 'rack')) return;
    if (zone === 'rack') handleRackTileClick(tileId, rackIndex);
    else {
      const meldIndex = draft.board.findIndex((meld) => meld.some((tile) => tile.id === tileId));
      if (meldIndex >= 0) handleTileClick(tileId, meldIndex);
    }
  }, [isHumanTurn, draft, rackTiles, isDoubleTap, autoPlaceDoubleTap, handleRackTileClick, handleTileClick]);

  const drag = useDragTile(isHumanTurn, dropTile, handlePointerTap, cancelTap);

  /**
   * Avançar: si has posat fitxes, s'acaba la jugada; si no n'has posat cap,
   * robes (o passes, amb el sac buit). És el mateix botó de sempre, que fa el
   * que toca a cada moment, i per això no s'apaga mai mentre et toqui a tu.
   */
  const advance = useCallback(() => {
    if (!handle.canCommit) {
      handle.draw();
      return;
    }
    /*
     * Amb jugades invàlides a la taula, el motor la rebutjaria segur: no s'hi
     * envia. El botó es posa tènue i surt la «i» vermella al feltre, que diu
     * què falla si la toques (vegeu `norma`).
     */
    if (handle.draft && invalidMeldIndexes(handle.draft).size > 0) {
      setSendTried(true);
      return;
    }
    handle.commit();
  }, [handle]);

  /*
   * L'avís s'apaga sol quan ja no hi ha res invàlid (has arreglat la jugada o
   * desfet els canvis) o quan canvia el torn. Si després tornes a deixar
   * fitxes soles, no surt fins que tornis a voler enviar.
   */
  const invalidCount = handle.draft ? invalidMeldIndexes(handle.draft).size : 0;
  useEffect(() => {
    if (invalidCount === 0) setSendTried(false);
  }, [invalidCount]);
  useEffect(() => {
    setSendTried(false);
  }, [handle.game.turn]);

  /*
   * El rellotge del torn corre mentre et toca i tens la taula al davant: amb
   * el menú obert o fent jeroglífics s'atura, perquè allò no és jugar.
   */
  const { timeUp } = handle;
  const onTimeUp = useCallback(() => {
    const result = timeUp();
    setTimedOut(
      result === 'committed'
        ? 'S’ha acabat el temps: la jugada era vàlida i s’ha confirmat.'
        : result === 'drew'
          ? 'S’ha acabat el temps: la jugada no era vàlida i has robat una fitxa.'
          : 'S’ha acabat el temps: la jugada no era vàlida i has passat torn.',
    );
  }, [timeUp]);

  /*
   * El temps del torn es desa cada segon (a part de la partida): en tornar a
   * una partida deixada a mitges, el torn continua amb el temps que tenia.
   */
  const [savedClock] = useState(() => (resume ? loadClock(mode) : null));
  const saveTurnClock = useCallback((clock: ClockState) => saveClock(mode, clock), [mode]);
  const secondsLeft = useTurnClock(
    turnSeconds,
    isHumanTurn && game.status === 'playing' && !menuOpen && quiz === null,
    `${game.turn}:${game.currentPlayer}`,
    onTimeUp,
    savedClock,
    saveTurnClock,
  );

  /*
   * L'avís del temps s'apaga sol al cap d'una estona. No s'espera al torn
   * següent a posta: amb rivals ràpids, el torn pot tornar de seguida i
   * llavors no s'arribaria a llegir mai per què t'has trobat una fitxa nova.
   */
  useEffect(() => {
    if (!timedOut) return;
    const timer = setTimeout(() => setTimedOut(null), TIMEOUT_NOTICE_MS);
    return () => clearTimeout(timer);
  }, [timedOut]);

  /*
   * La col·lecció de jeroglífics es juga des del menú, en qualsevol moment:
   * la partida continua viva a sota (els bots acaben la jugada) i hi tornes
   * en sortir.
   */
  if (quiz === 'col·lecció' && jeroglifics.items.length > 0) {
    return (
      <QuizScreen
        misses={jeroglifics.items}
        playerName={profile.profile?.name ?? game.players[0].name}
        closeLabel="Torna a la partida"
        onClose={() => setQuiz(null)}
      />
    );
  }

  if (game.status === 'finished' && resultOpen && finish?.interlude) {
    return (
      <>
        <div className="card precisio-interludi">{interludeAccuracyNote}</div>
        {finish.interlude}
      </>
    );
  }

  if (game.status === 'finished' && resultOpen) {
    return (
      <GameOver
        handle={handle}
        change={change}
        playerProfile={profile.profile}
        adaptive={currentSetup.auto !== false}
        nextOpponents={nextOpponents}
        fixedRivals={fixedRivalsLabel}
        misses={misses}
        onWatchTv={watchTv}
        onClose={() => setResultOpen(false)}
        onRestart={restartAdapted}
        onHistory={onHistory}
        mode={mode}
        finish={finish ?? null}
        onHome={onHome}
        accuracyNote={accuracyNote}
      />
    );
  }

  const invalid = draft ? invalidMeldIndexes(draft) : new Set<number>();
  /* La fitxa triada ve de la taula (i, per tant, es pot tornar al faristol). */
  const selectedOnBoard =
    selectedTileId !== null && !rackTiles.some((tile) => tile.id === selectedTileId);
  const needsOpening = draft !== null && !game.players[0].hasOpened;
  /*
   * La norma que s'explica a la «i» del feltre: en vermell si hi ha jugades
   * que no valen (unes fitxes soles no són cap jugada, i el vermell tot sol pot
   * passar per alt) i, si no, la de la sortida inicial mentre no has obert.
   * Dir només «en portes 0» amb fitxes a la taula desconcerta: sembla que el
   * joc no les vegi, quan el que passa és que les jugades invàlides no sumen.
   */
  const showInvalid = sendTried && invalid.size > 0;
  const norma: { text: ReactNode; urgent?: boolean } | null =
    showInvalid
      ? {
          urgent: true,
          text: needsOpening ? (
            <>
              Les jugades marcades en vermell no compten per als 30 punts de la sortida: han de
              ser <strong>grups</strong> (mateix número, colors diferents) o{' '}
              <strong>escales</strong> (mateix color, números seguits) de 3 fitxes o més, i totes
              les fitxes d’una jugada han d’anar a la mateixa caixa.
            </>
          ) : (
            <>
              Les jugades marcades en vermell no són vàlides: agrupa-les en grups o escales de 3
              fitxes o més, o torna les fitxes al faristol.
            </>
          ),
        }
      : needsOpening
        ? {
            text: (
              <>
                La primera jugada ha de sumar <strong>30 punts</strong> amb fitxes teves, en
                grups o escales de 3 fitxes o més. Fins que no hagis sortit no pots tocar les
                jugades dels altres.
              </>
            ),
          }
        : null;
  const draggedTile = drag.dragging ? findTile(draft?.board.flat(), draft?.rack, drag.dragging.tileId) : null;

  return (
    <section className="game">
      <header className="game-top">
        {/*
          Els jugadors i, a la seva dreta, el botó per tornar a l'inici. La llista
          es queda amb aquest sagnat: la publicació d'El Tauler
          (inject-tauler-link-remigi.py) la busca literalment per afegir-hi l'enllaç.
        */}
        <div className="game-top-fila">
        <ul className="players">
          {game.players.map((player, index) => {
            const isHuman = player.kind === 'human';
            const persona = isHuman ? null : botPersona(player.name);
            const inner = (
              <>
                <span className="player-name">
                  {/* L'avatar: el del bot amb els seus colors, o la teva inicial. */}
                  <span
                    className={
                      persona
                        ? isPersonName(player.name)
                          ? 'player-color inicials'
                          : 'player-color'
                        : 'player-color amb-config'
                    }
                    aria-hidden="true"
                    style={
                      persona
                        ? { background: `linear-gradient(135deg, ${persona.colors[0]}, ${persona.colors[1]})` }
                        : undefined
                    }
                  >
                    {persona ? persona.emoji : initialOf(profile.profile?.name ?? player.name)}
                  </span>
                  <span className="player-nom">
                    {isHuman ? (profile.profile?.name ?? player.name) : player.name}
                  </span>
                  {player.kind === 'ai' && (
                    <span className="tag">{currentSetup.opponentRatings?.[index - 1] !== undefined
                      ? difficultyByRating(currentSetup.opponentRatings[index - 1]).label
                      : difficultyByKey(player.aiLevel).label}</span>
                  )}
                  {!player.hasOpened && <span className="tag">sense obrir</span>}
                </span>
                <span className="muted">{player.rack.length} fitxes</span>
              </>
            );
            return (
              <li
                key={player.id}
                className={game.status === 'playing' && index === game.currentPlayer ? 'player active' : 'player'}
                /* Cada bot té color propi; aquí és on es veu de qui és cadascun. */
                data-bot={player.kind === 'ai' ? index : undefined}
              >
                {isHuman ? (
                  /* El teu jugador s'obre: nom, nivell, partida nova i historial. */
                  <button
                    type="button"
                    className="player-obre"
                    onClick={() => setMenuOpen((open) => !open)}
                    aria-expanded={menuOpen}
                    aria-label="El teu jugador i configuració"
                  >
                    {inner}
                    <span className="fletxa" aria-hidden="true">▾</span>
                  </button>
                ) : (
                  inner
                )}
              </li>
            );
          })}
        </ul>

        {/* A la dreta dels jugadors, tornar a la pàgina principal (la partida queda desada). */}
        <button
          type="button"
          className="secondary game-inici"
          onClick={onHome}
          aria-label="Torna a l’inici (la partida queda desada)"
          title="Torna a l’inici (la partida queda desada)"
        >
          <span aria-hidden="true">←</span> <span className="game-inici-text">Inici</span>
        </button>
        </div>

        {menuOpen && (
          <PlayerMenu
            profile={profile}
            current={currentSetup}
            tileStyle={tileStyle}
            onTileStyle={onTileStyle}
            jeroglifics={jeroglifics.items.length}
            onJeroglifics={() => {
              setMenuOpen(false);
              setQuiz('col·lecció');
            }}
            onNewGame={startNewGame}
            onHistory={onHistory}
            onClose={() => setMenuOpen(false)}
            mode={mode}
            onHome={onHome}
            onSwitchMode={onSwitchMode}
          />
        )}

        {/* Els canvis de torn i els errors s'anuncien als lectors de pantalla. */}
        <p className="muted turn-line" aria-live="polite">
          {game.status === 'finished' ? (
            <>
              Partida acabada · {game.bag.length} {game.bag.length === 1 ? 'fitxa' : 'fitxes'} al sac
            </>
          ) : (
            <>
              {mode === 'dia' ? (
                /*
                 * A la partida del dia compten les teves jugades, no els torns
                 * de tothom: el mateix número que surt al resultat i al rànquing.
                 */
                <>
                  {isHumanTurn
                    ? `La teva jugada ${ownMoves(game)} · et toca a tu`
                    : `${ownMoves(game) === 1 ? '1 jugada teva' : `${ownMoves(game)} jugades teves`} · juga ${game.players[game.currentPlayer].name}…`}{' '}
                  ·{' '}
                </>
              ) : (
                <>
                  Torn {game.turn} ·{' '}
                  {isHumanTurn ? 'et toca a tu' : `juga ${game.players[game.currentPlayer].name}…`} ·{' '}
                </>
              )}
              {game.bag.length} {game.bag.length === 1 ? 'fitxa' : 'fitxes'} al sac
            </>
          )}
        </p>

        {/*
          * El teu nivell, sempre a la vista: puja i baixa amb els resultats.
          * Si has fixat el nivell dels rivals, també es diu — i si no, no es
          * diu res, perquè llavors s'adapten sols al teu.
          */}
        {modeLabel ? (
          <span className="nivell-jugador nivell-mode">{modeLabel}</span>
        ) : profile.profile && (
          <span
            className="nivell-jugador"
            title={
              fixedRivalsLabel
                ? 'Has fixat el nivell dels rivals; el teu nivell continua movent-se amb els resultats'
                : 'Els rivals s’adapten al teu nivell: pugen i baixen amb tu'
            }
          >
            {currentSetup.auto !== false ? (
              profile.profile.adaptiveCalibrating === true ? (
                <>
                  <strong>Calibrant nivell</strong> · ara{' '}
                  <strong>{adaptiveLevelLabel(profile.profile)}</strong>
                </>
              ) : (
                <>
                  Nivell adaptatiu <strong>{adaptiveLevelLabel(profile.profile)}</strong>
                  {' '}· habilitat {profile.profile.rating}
                </>
              )
            ) : (
              <>Habilitat {profile.profile.rating}</>
            )}
            {fixedRivalsLabel && (
              <>
                {' '}· rivals fixats: <strong>{fixedRivalsLabel}</strong>
              </>
            )}
          </span>
        )}
      </header>

      {game.status === 'finished' && (
        <div className="row">
          <button type="button" onClick={() => setResultOpen(true)}>
            Veure resultat final
          </button>
        </div>
      )}

      <BoardView
        board={board}
        invalidIndexes={invalid}
        selectedTileId={selectedTileId}
        draggingTileId={drag.dragging?.tileId ?? null}
        over={drag.dragging?.over ?? null}
        highlighted={highlighted}
        bots={tileOwners}
        interactive={isHumanTurn}
        norma={norma}
        overlay={
          <div className="taula-avisos">
            {secondsLeft !== null && (
              <TurnClock left={secondsLeft} total={turnSeconds ?? secondsLeft} />
            )}
          </div>
        }
        onTileClick={handleTileClick}
        onTilePointerDown={drag.start}
        onMeldClick={(index) => handle.placeSelected({ kind: 'meld', index })}
        onNewMeldClick={() => handle.placeSelected({ kind: 'new' })}
      />

      {/*
        * Les normes no es pinten sota el tauler: com més fitxes hi ha, més lloc
        * els prenien. La llarga viu a la «i» del feltre (vegeu `norma` a dalt).
        * Aquí només queda, fixa i d'una sola línia, el compte de la sortida
        * inicial de 30 punts mentre no has obert.
        */}
      {needsOpening && (
        <p className="hint hint-sortida">
          {missingOpeningPoints(draft) > 0 ? (
            <>
              Sortida: en portes <strong>{openingPoints(draft)}</strong> de 30 punts
            </>
          ) : (
            <>Ja tens els 30 punts de la sortida: pots acabar la jugada.</>
          )}
        </p>
      )}

      <p className="error-slot" role="alert">
        {error && <span className="error">{error}</span>}
        {!error && timedOut && <span className="avis-temps">{timedOut}</span>}
      </p>

      <RackView
        rack={rackTiles}
        selectedTileId={selectedTileId}
        draggingTileId={drag.dragging?.tileId ?? null}
        /* El faristol sencer només s'encén quan la fitxa no va a cap lloc concret. */
        isOver={drag.dragging?.over?.kind === 'rack' && drag.dragging.over.index === undefined}
        overIndex={drag.dragging?.over?.kind === 'rack' ? drag.dragging.over.index ?? null : null}
        drawnTileId={drawnTileId}
        interactive={isHumanTurn}
        onSort={sortRackBy}
        onTileClick={handleRackTileClick}
        onTilePointerDown={drag.start}
        onReturnToRack={
          /*
           * Només si la fitxa triada és a la taula: si ja la tens a la mà, el
           * botó no faria res i el que vols és tocar on la vols deixar.
           */
          selectedOnBoard ? () => selectedTileId && placeOnRack(selectedTileId, null) : undefined
        }
      />

      {/*
        * Els botons del torn, sempre en una sola línia. El nom el porta
        * `aria-label` perquè no canviï mai: en pantalles estretes el rètol
        * s'amaga i queda la icona, com en una app. L'embolcall només pren cos
        * en apaïsat, on porta l'ordenació compacta a sobre dels botons.
        */}
      {game.status === 'playing' && (
      <div className="accions-costat">
        <div className="sort-mini" role="group" aria-label="Ordena les fitxes">
          <RackSortButtons onSort={sortRackBy} compact />
        </div>
      <div className="row actions">
        {/*
          * Un sol botó per avançar, i sempre actiu mentre et toca: si has posat
          * fitxes acaba la jugada, i si no n'has posat cap roba i passa el torn.
          * Robar deixa de ser una decisió a part —era el botó que et robava
          * fitxes sense voler— i passa a ser el que vol dir «jo ja he acabat».
          */}
        <button
          onClick={advance}
          className={showInvalid ? 'tenue' : undefined}
          disabled={!isHumanTurn}
          aria-label={handle.canCommit ? 'Acabar jugada' : 'Avançar'}
          title={
            handle.canCommit
              ? 'Acabar jugada: la taula passa pel motor i el torn s’acaba'
              : game.bag.length === 0
                ? 'Avançar: no has posat cap fitxa i el sac és buit, passes torn'
                : 'Avançar: no has posat cap fitxa, robes una fitxa i s’acaba el torn'
          }
        >
          {handle.canCommit ? <CheckIcon /> : game.bag.length === 0 ? <PassIcon /> : <DrawIcon />}
          <span className="btn-text">{handle.canCommit ? 'Acabar jugada' : 'Avançar'}</span>
        </button>
        <UndoButton
          disabled={!isHumanTurn || !handle.canCommit}
          onStep={handle.undoStep}
          onAll={handle.resetTurn}
        />
        {rotation.available && (
          <button
            className="secondary gir"
            onClick={rotation.toggle}
            aria-label="Gira la pantalla"
            title="Gira la pantalla"
            aria-pressed={rotation.locked}
          >
            <RotateIcon />
          </button>
        )}
      </div>
      </div>
      )}

      {/*
        * L'avís de torn: mentre un bot pensa (la pausa de tres segons), al mig
        * de la pantalla es veu qui està jugant, amb el seu avatar. No rep
        * clics i és decoratiu: la línia de torn ja ho anuncia als lectors de
        * pantalla.
        *
        * La clau és el torn: quan juguen dos bots seguits, l'avís del segon ha
        * de ser nou. Si React reaprofités el del primer, només en canviarien
        * el nom i els colors, i la barra ja hauria acabat d'omplir-se.
        */}
      {/* Amb el menú del jugador obert, l'avís no el tapa: el menú mana. */}
      {game.status === 'playing' && !isHumanTurn && !menuOpen && (
        <TurnNotice key={game.turn} player={game.players[game.currentPlayer]} slot={game.currentPlayer} />
      )}

      {/* Còpia que segueix el punter. No rep clics: així no tapa la destinació. */}
      {drag.dragging && draggedTile && (
        <div
          className="drag-layer"
          style={{ transform: `translate(${drag.dragging.x}px, ${drag.dragging.y}px)` }}
        >
          <TileView tile={draggedTile} floating />
        </div>
      )}
    </section>
  );
}

function findTile(board: Tile[] | undefined, rack: Tile[] | undefined, id: string): Tile | null {
  return board?.find((t) => t.id === id) ?? rack?.find((t) => t.id === id) ?? null;
}

/**
 * L'avís de torn: mentre un rival pensa, al mig de la pantalla es veu qui
 * juga, amb el seu avatar i els seus colors, i una barra que s'omple amb el
 * temps que s'hi està. Així el torn dels altres es veu passar en comptes de
 * ser una estona morta mirant una taula quieta.
 */
function TurnNotice({ player, slot }: { player: GameState['players'][number]; slot: number }) {
  const persona = botPersona(player.name);
  return (
    <div className="torn-avis" aria-hidden="true" data-bot={slot}>
      <div
        className="torn-avis-caixa"
        style={{ '--pensada': `${BOT_DELAY_MS}ms` } as React.CSSProperties}
      >
        <span
          className={isPersonName(player.name) ? 'player-color torn-avatar inicials' : 'player-color torn-avatar'}
          style={{ background: `linear-gradient(135deg, ${persona.colors[0]}, ${persona.colors[1]})` }}
        >
          {persona.emoji}
        </span>
        <span className="torn-avis-text">
          <strong>{player.name}</strong>
          <span className="torn-avis-estat">
            està jugant
            <span className="punts-pensant">
              <i />
              <i />
              <i />
            </span>
          </span>
        </span>
        <span className="torn-avis-barra" />
      </div>
    </div>
  );
}

/** Quant cal mantenir premut «Desfer» perquè ho desfaci tot. */
const UNDO_HOLD_MS = 600;

/**
 * El botó de desfer: cada toc torna enrere un moviment, i mantenir-lo premut
 * desfà tota la jugada d'una vegada. Quan salta la pulsació llarga, el clic
 * que la segueix s'ignora perquè no desfaci res més.
 */
function UndoButton({
  disabled,
  onStep,
  onAll,
}: {
  disabled: boolean;
  onStep: () => void;
  onAll: () => void;
}) {
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const held = useRef(false);
  const cancel = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  };
  useEffect(() => cancel, []);
  return (
    <button
      className="secondary"
      disabled={disabled}
      aria-label="Desfer canvis"
      aria-description="Un toc desfà l'últim moviment; mantenir premut ho desfà tot"
      title="Desfer: un toc desfà l'últim moviment; mantén premut per desfer-ho tot"
      onPointerDown={(event) => {
        if (event.button !== 0) return;
        held.current = false;
        cancel();
        timer.current = setTimeout(() => {
          timer.current = null;
          held.current = true;
          onAll();
          navigator.vibrate?.(30);
        }, UNDO_HOLD_MS);
      }}
      onPointerUp={cancel}
      onPointerLeave={cancel}
      onPointerCancel={cancel}
      onContextMenu={(event) => event.preventDefault()}
      onClick={() => {
        if (held.current) {
          held.current = false;
          return;
        }
        onStep();
      }}
    >
      <UndoIcon />
      <span className="btn-text">Desfer</span>
    </button>
  );
}

/** Volta sencera del cercle del compte enrere (2πr amb r = 15.5). */
const CLOCK_CIRCLE = 97.4;

/**
 * El compte enrere del torn, en un racó del feltre: l'anell es va buidant i,
 * als últims deu segons, tot es posa vermell i batega. No és decoració: quan
 * arriba a zero es desfà el que tinguis a mitges i es roba.
 */
function TurnClock({ left, total }: { left: number; total: number }) {
  const fraction = total > 0 ? Math.max(0, Math.min(1, left / total)) : 0;
  return (
    <div
      className={left <= 10 ? 'rellotge-torn urgent' : 'rellotge-torn'}
      role="timer"
      aria-label={`Temps del torn: ${left} segons`}
    >
      <svg viewBox="0 0 36 36" aria-hidden="true">
        <circle className="rellotge-fons" cx="18" cy="18" r="15.5" />
        <circle
          className="rellotge-arc"
          cx="18"
          cy="18"
          r="15.5"
          style={{ strokeDasharray: `${(fraction * CLOCK_CIRCLE).toFixed(1)} ${CLOCK_CIRCLE}` }}
        />
      </svg>
      <span className="rellotge-segons">{left}</span>
    </div>
  );
}

function initialOf(name: string): string {
  return name.trim().charAt(0).toUpperCase() || '?';
}

function GameOver({
  handle,
  change,
  playerProfile,
  adaptive,
  nextOpponents,
  fixedRivals,
  misses,
  onWatchTv,
  onClose,
  onRestart,
  onHistory,
  mode,
  finish,
  onHome,
  accuracyNote,
}: {
  handle: GameHandle;
  change: RatingChange | null;
  playerProfile: PlayerProfile | null;
  /** Si aquesta partida formava part del sistema adaptatiu. */
  adaptive: boolean;
  /** Rivals de la partida següent, si són automàtics (adaptats a l'habilitat). */
  nextOpponents: DifficultyKey[] | null;
  /** Etiqueta dels rivals quan estan fixats a mà. */
  fixedRivals: string | null;
  /** Oportunitats perdudes de la partida, per oferir-ne el repàs. */
  misses: MissedChance[];
  /** Obre la partida a la Remigi TV, on es fan els jeroglífics (amb temps i estrelles). */
  onWatchTv?(): void;
  /** Tanca el resum per poder inspeccionar el tauler final, sense reiniciar-lo. */
  onClose(): void;
  onRestart(): void;
  onHistory(): void;
  mode: GameMode;
  /** Resum i continuació del repte o la lliga; null en el joc lliure. */
  finish: ModeFinish | null;
  onHome(): void;
  /** La precisió de la partida (i, si cal, la invitació a mirar-la a la TV). */
  accuracyNote?: ReactNode;
}) {
  const { game } = handle;
  const free = mode === 'lliure';
  const scores = finalScores(game);
  const winner = game.players.find((player) => player.id === game.winnerId);
  const blocked = winner ? winner.rack.length > 0 : false;
  const humanWon = game.winnerId === game.players[0].id;

  /* L'avatar de cadascú, com a la tira de jugadors: bots amb el seu degradat. */
  const avatarOf = (playerId: string) => {
    const player = game.players.find((candidate) => candidate.id === playerId);
    if (!player || player.kind === 'human') {
      return { emoji: initialOf(player?.name ?? '?'), colors: null };
    }
    const persona = botPersona(player.name);
    return { emoji: persona.emoji, colors: persona.colors };
  };

  const own = scores.find((score) => score.playerId === game.players[0].id);
  const winnerAvatar = winner && !humanWon ? avatarOf(winner.id) : null;
  const detail = blocked
    ? 'Ningú no s’ha pogut desfer de totes les fitxes: la partida ha quedat bloquejada i guanya qui tenia menys punts a la mà.'
    : mode === 'dia'
      ? humanWon
        ? `T’has quedat sense fitxes en ${ownMoves(game)} ${ownMoves(game) === 1 ? 'jugada' : 'jugades'}.`
        : `${winner?.name} s’ha quedat sense fitxes; tu has fet ${ownMoves(game)} ${ownMoves(game) === 1 ? 'jugada' : 'jugades'}.`
      : humanWon
        ? `T’has quedat sense fitxes en ${game.turn} torns.`
        : `${winner?.name} s’ha quedat sense fitxes en ${game.turn} torns.`;
  /* La partida del dia ja sap explicar el seu resultat (jugades o punts a la mà). */
  const hero: ResultHero = finish?.hero ?? {
    title: 'Fi de la partida',
    subtitle: `${game.turn} torns · ${game.players.length} jugadors`,
    figure: own ? `${own.points > 0 ? '+' : ''}${own.points}` : '—',
    unit: 'punts',
    figureColor: humanWon ? 'blava' : 'vermella',
    tone: humanWon ? 'guanya' : 'perd',
    headline: humanWon ? (
      '🏆 Has guanyat!'
    ) : (
      <span className="final-guanyador">
        {winnerAvatar && (
          <span
            className={winner && isPersonName(winner.name) ? 'player-color final-avatar inicials' : 'player-color final-avatar'}
            aria-hidden="true"
            style={
              winnerAvatar.colors
                ? { background: `linear-gradient(135deg, ${winnerAvatar.colors[0]}, ${winnerAvatar.colors[1]})` }
                : undefined
            }
          >
            {winnerAvatar.emoji}
          </span>
        )}
        <span>Ha guanyat {winner?.name}</span>
      </span>
    ),
    detail,
  };

  return (
    <ResultWindow
      section={mode}
      className={humanWon ? 'game-over won' : 'game-over'}
      icon={MODE_ICONS[mode]}
      kicker={MODE_NAMES[mode]}
      {...hero}
      share={finish?.share}
      actions={
        <>
          {free ? (
            <button type="button" onClick={onRestart}>
              Una altra partida
            </button>
          ) : (
            finish && (
              <button type="button" onClick={finish.primary.run}>
                {finish.primary.label}
              </button>
            )
          )}
          <button type="button" className="secondary" onClick={onClose}>
            Veure tauler final
          </button>
          {free && (
            <button type="button" className="secondary" onClick={onHistory}>
              Historial
            </button>
          )}
          <button type="button" className="secondary" onClick={onHome}>
            Inici
          </button>
        </>
      }
    >
      <ul className="scores">
        {[...scores]
          .sort((a, b) => b.points - a.points)
          .map((score) => {
            const avatar = avatarOf(score.playerId);
            return (
              <li key={score.playerId} className={score.playerId === game.winnerId ? 'winner' : ''}>
                <span className="score-jugador">
                  <span
                    className={
                      avatar.colors && isPersonName(score.name) ? 'player-color score-avatar inicials' : 'player-color score-avatar'
                    }
                    aria-hidden="true"
                    style={
                      avatar.colors
                        ? { background: `linear-gradient(135deg, ${avatar.colors[0]}, ${avatar.colors[1]})` }
                        : undefined
                    }
                  >
                    {avatar.emoji}
                  </span>
                  <span className="score-nom">{score.name}</span>
                  {score.playerId === game.winnerId && <span aria-hidden="true">👑</span>}
                </span>
                <span className={score.points >= 0 ? 'punts points-positive' : 'punts points-negative'}>
                  {score.points > 0 ? '+' : ''}
                  {score.points}
                </span>
              </li>
            );
          })}
      </ul>

      {accuracyNote}

      {!free ? (
        <div className="final-mode">
          {finish ? finish.body : <p className="muted">Apuntant el resultat…</p>}
        </div>
      ) : adaptive && playerProfile?.adaptiveCalibrating === true ? (
        <p className="rating-change calibrant">
          <strong>Calibració en curs.</strong> Encara no tens un número d’habilitat:
          la pròxima partida continuarà buscant el teu nivell.
        </p>
      ) : adaptive && playerProfile ? (
        <p className="rating-change nivell-fixat">
          Nivell actual: <strong>{adaptiveLevelLabel(playerProfile)}</strong> · habilitat{' '}
          <strong>{playerProfile.rating}</strong>
          {change?.calibrated ? ' · Calibratge completat' : change ? (
            <span className={change.delta >= 0 ? 'points-positive' : 'points-negative'}>
              {' '}({change.delta >= 0 ? '+' : ''}{change.delta})
            </span>
          ) : null}
        </p>
      ) : change ? (
        <p className="rating-change">
          La teva habilitat: {change.before} → <strong>{change.after}</strong>{' '}
          <span className={change.delta >= 0 ? 'points-positive' : 'points-negative'}>
            ({change.delta >= 0 ? '+' : ''}
            {change.delta})
          </span>
        </p>
      ) : null}

      {/*
        * Els jeroglífics de la partida: si has robat quan hi havia una jugada
        * de dues fitxes o més per fer, el final t'ho diu i, en lloc de fer-los
        * aquí, t'ofereix mirar la partida a la Remigi TV: s'hi atura a cada
        * jeroglífic, amb estrelles. I si no t'has deixat
        * res, també es diu, que és la millor notícia de la partida.
        */}
      {misses.length > 0 ? (
        <div className="quiz-crida">
          <p>
            D’aquesta partida{' '}
            {misses.length === 1 ? (
              <>
                n’ha sortit <strong>1 jeroglífic</strong>: una jugada que se t’ha escapat.
              </>
            ) : (
              <>
                n’han sortit <strong>{misses.length} jeroglífics</strong>: jugades que se
                t’han escapat.
              </>
            )}{' '}
            {onWatchTv
              ? 'Mira la partida a la Remigi TV: s’aturarà a cada jeroglífic perquè el resolguis i guanyis estrelles.'
              : 'Els trobaràs a la Remigi TV, quan tornis a mirar la partida.'}
          </p>
          {onWatchTv && (
            <button type="button" onClick={onWatchTv}>
              <span aria-hidden="true">📺</span> Mira-la a la Remigi TV
            </button>
          )}
        </div>
      ) : (
        <p className="quiz-crida-neta">
          No se t’ha escapat cap jugada que valgués un jeroglífic. 👏
        </p>
      )}

      {!free ? null : nextOpponents ? (
        <p className="seguents-rivals">
          El joc s’adapta a tu: els pròxims rivals seran{' '}
          <strong>{playerProfile ? `${adaptiveLevelLabel(playerProfile)}${playerProfile.adaptiveCalibrating ? '' : ` · ${playerProfile.rating}`}` : nextOpponents.map((key) => DIFFICULTIES[key].label).join(', ')}</strong>.
        </p>
      ) : (
        fixedRivals && (
          <p className="seguents-rivals">
            Rivals fixats a <strong>{fixedRivals}</strong>. Per tornar als automàtics,
            canvia-ho al menú del teu jugador.
          </p>
        )
      )}
    </ResultWindow>
  );
}

/** El nom i la icona de cada mode al capçal de la finestra de resultats. */
const MODE_NAMES: Record<GameMode, string> = {
  lliure: 'Joc lliure',
  repte: 'Repte',
  lliga: 'Lliga',
  dia: 'Partida del dia',
};

const MODE_ICONS: Record<GameMode, ReactNode> = {
  lliure: <FreePlayIcon />,
  repte: <ChallengeIcon />,
  lliga: <LeagueIcon />,
  dia: <DailyIcon />,
};

/**
 * Girar la pantalla des d'un botó, per a qui té el gir del mòbil blocat o vol
 * jugar en horitzontal sense remenar res: es posa l'aplicació a pantalla
 * completa (el bloqueig d'orientació ho demana) i es gira a l'orientació
 * contrària; tornar-lo a prémer ho desfà. Si el navegador no ho permet (els
 * iPhone, per exemple), el botó ni surt: girar el mòbil fa el mateix, ara que
 * el manifest ja no clava l'app en vertical.
 */
function useScreenRotation() {
  const [locked, setLocked] = useState(false);

  // TypeScript ja no declara `lock` (massa navegadors sense): es mira en viu.
  const orientation = () =>
    screen.orientation as ScreenOrientation & {
      lock?(target: 'landscape' | 'portrait'): Promise<void>;
    };

  const available = useMemo(
    () =>
      typeof screen !== 'undefined' &&
      typeof orientation()?.lock === 'function' &&
      navigator.maxTouchPoints > 0,
    [],
  );

  // Si se surt de pantalla completa (gest del sistema), el bloqueig cau sol.
  useEffect(() => {
    if (!available) return;
    const onChange = () => {
      if (!document.fullscreenElement) setLocked(false);
    };
    document.addEventListener('fullscreenchange', onChange);
    return () => document.removeEventListener('fullscreenchange', onChange);
  }, [available]);

  const resetToPortrait = useCallback(async () => {
    try {
      /*
       * El bloqueig d'orientació només funciona de manera fiable en pantalla
       * completa. Primer demanem vertical i després sortim del mode especial.
       */
      if (available && document.fullscreenElement) {
        await orientation().lock?.('portrait').catch(() => {});
      }
      if (document.fullscreenElement) await document.exitFullscreen().catch(() => {});
      if (typeof screen !== 'undefined') screen.orientation.unlock();
    } catch {
      // Si el navegador ho denega, com a mínim traiem l'estat visual de bloqueig.
    } finally {
      setLocked(false);
    }
  }, [available]);

  const toggle = useCallback(async () => {
    try {
      if (!locked) {
        await document.documentElement.requestFullscreen?.().catch(() => {});
        const target = screen.orientation.type.startsWith('portrait') ? 'landscape' : 'portrait';
        await orientation().lock?.(target);
        setLocked(true);
      } else {
        screen.orientation.unlock();
        setLocked(false);
        if (document.fullscreenElement) await document.exitFullscreen().catch(() => {});
      }
    } catch {
      // El navegador no ha volgut girar: no passa res, girar el mòbil funciona.
      setLocked(false);
    }
  }, [locked]);

  return { available, locked, toggle, resetToPortrait };
}

/**
 * Les jugades del jugador (el primer de la llista) fins al torn actual,
 * inclòs si li toca: el número que compta a la partida del dia.
 */
function ownMoves(game: GameState): number {
  const players = game.players.length;
  return humanMoves(game.turn, players, firstPlayerOf(game.turn, game.currentPlayer, players));
}

/**
 * La precisió del jugador al final de la partida: de les vegades que hi havia
 * jugada, quantes n'ha encertat (el criteri d'en Grau a la Remigi TV). Amb
 * prou errades, proposa mirar la partida comentada.
 */
function AccuracyNote({ accuracy, onWatchTv }: { accuracy: Accuracy | null; onWatchTv?: () => void }) {
  if (!accuracy) {
    return (
      <p className="precisio muted" role="status">
        Calculant la precisió…
      </p>
    );
  }
  const tv = suggestTv(accuracy.accuracy) && onWatchTv;
  return (
    <div className="precisio" role="status">
      <p>
        <span aria-hidden="true">🎯</span> Precisió: <strong>{accuracy.accuracy}%</strong>
        <span className="muted small">
          {' '}
          ·{' '}
          {accuracy.decisions === 0
            ? 'cap torn amb jugada possible'
            : `${accuracy.errors} ${accuracy.errors === 1 ? 'errada' : 'errades'} en ${accuracy.decisions} ${
                accuracy.decisions === 1 ? 'torn amb jugada' : 'torns amb jugada'
              }`}
        </span>
      </p>
      {tv && (
        <button type="button" className="secondary" onClick={onWatchTv}>
          <span aria-hidden="true">📺</span> Mira-la comentada a la Remigi TV
        </button>
      )}
    </div>
  );
}
