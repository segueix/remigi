import {
  RulesError,
  applyMove,
  createEngine,
  createGame,
  type DifficultyKey,
  type GameState,
} from '@remigi/core';
import { useCallback, useEffect, useRef, useState } from 'react';
import { turnSeed } from '../dia/daily';
import { botsAdaptThisTurn } from './botAdjustment';
import { pickPersonas } from './bots';
import { addMiss, detectMissedChances, type MissedChance } from './missedChances';
import { extendRecording, resumeRecording, type EncodedRecording, type Recording } from '../tv/recording';
import { updateOwners, type TileOwners } from './meldOwners';
import {
  hasChanges,
  moveTile,
  restoreDraft,
  startTurn,
  toMove,
  type Destination,
  type SavedDraft,
  type TurnDraft,
} from './turnDraft';

/**
 * Pausa abans que un bot jugui: els tres segons que dura l'avís de «qui està
 * jugant» al mig de la pantalla, perquè el canvi de torn es vegi venir. Es pot
 * abaixar amb `VITE_BOT_DELAY` per veure partides senceres de pressa mentre es
 * desenvolupa o es fan proves automatitzades.
 */
export const BOT_DELAY_MS = Number(import.meta.env.VITE_BOT_DELAY ?? 3000);

/**
 * El motor que juga pels bots: l'única porta de la web cap a la IA (vegeu
 * docs/ENGINE.md). Sense llavor perquè cada partida real sigui diferent.
 */
const engine = createEngine();

/** Les maneres de jugar que s'ofereixen a l'inici (i la partida del dia). */
export type GameMode = 'lliure' | 'repte' | 'lliga' | 'dia';

export interface GameSetup {
  /** Mode de joc; absent (partides desades velles) val com a joc lliure. */
  mode?: GameMode;
  playerName: string;
  opponents: DifficultyKey[];
  /**
   * Noms fixos dels rivals (els de la lliga). Sense, cada partida en tria del
   * planter a l'atzar.
   */
  opponentNames?: string[];
  /**
   * A quina jornada de lliga o partida de repte correspon aquesta partida. Si
   * ja no lliga amb l'estat del mode (s'ha abandonat el repte, temporada
   * nova…), la partida desada no es reprèn.
   */
  session?: string;
  /** Força exacta dels bots, desada amb la partida. */
  opponentRatings?: number[];
  /**
   * Els rivals són automàtics: surten de l'habilitat del perfil i es tornen a
   * triar a cada partida nova. Absent (partides desades velles) val com a cert.
   */
  auto?: boolean;
  /** Ajusta la dificultat dels bots durant la partida segons com et va. */
  adaptDuringGame?: boolean;
  /**
   * Llavor fixa de la partida (la partida del dia): el mateix repartiment i el
   * mateix ordre del sac a tots els aparells, comença sempre el jugador i els
   * bots juguen amb una llavor per torn (davant de la mateixa taula, la
   * mateixa jugada).
   */
  seed?: number;
}

export interface GameHandle {
  game: GameState;
  /** Còpia de treball; només durant el torn del jugador humà. */
  draft: TurnDraft | null;
  selectedTileId: string | null;
  /** Missatge del motor quan la jugada no és legal. */
  error: string | null;
  /** Fitxes que el bot acaba de posar a la taula, per ressaltar-les. */
  highlighted: ReadonlySet<string>;
  /** Fitxa que el jugador acaba de robar del sac, per marcar-la al faristol. */
  drawnTileId: string | null;
  /** Fitxes de la taula posades pel bot de l'últim moviment (vegeu `meldOwners.ts`). */
  tileOwners: TileOwners;
  /** Cops que el jugador ha robat havent-hi jugada, per al repàs del final. */
  misses: MissedChance[];
  isHumanTurn: boolean;
  canCommit: boolean;
  selectTile(tileId: string | null): void;
  placeSelected(destination: Destination): void;
  /** Mou una fitxa concreta (l'usa l'arrossegament, que no passa per la tria). */
  moveTileTo(tileId: string, destination: Destination): void;
  commit(): void;
  draw(): void;
  /**
   * S'ha acabat el temps del torn. Si la jugada visible és legal, es confirma;
   * si no, es desfà i es roba (o es passa, si el sac és buit).
   */
  timeUp(): 'committed' | 'drew' | 'passed';
  /** Torna enrere l'últim moviment de fitxa del torn. */
  undoStep(): void;
  /** Torna enrere tots els moviments del torn. */
  resetTurn(): void;
  restart(setup?: GameSetup): void;
  /**
   * La gravació de la partida (estat inicial i moviments), per tornar-la a
   * veure a la Remigi TV. Es llegeix al moment: no provoca cap render.
   */
  recording(): Recording;
}

export function newGameState(setup: GameSetup): GameState {
  // Cada partida té rivals nous: el nom viatja dins de l'estat del joc, així
  // que en reprendre una partida desada tornen exactament els mateixos.
  const personas = setup.opponentNames
    ? setup.opponentNames.map((name) => ({ name }))
    : pickPersonas(setup.opponents.length);
  // Qui fa el primer torn es sorteja: de vegades comença un rival. Amb
  // llavor fixa (la partida del dia), comença sempre el jugador.
  const playerCount = setup.opponents.length + 1;
  return createGame({
    seed: setup.seed,
    firstPlayer: setup.seed !== undefined ? 0 : Math.floor(Math.random() * playerCount),
    players: [
      { name: setup.playerName, kind: 'human' },
      ...setup.opponents.map((level, i) => ({
        name: personas[i]?.name ?? `Bot ${i + 1}`,
        kind: 'ai' as const,
        aiLevel: level,
      })),
    ],
  });
}

function isHumanTurn(game: GameState): boolean {
  return game.status === 'playing' && game.players[game.currentPlayer].kind === 'human';
}

function draftFor(game: GameState): TurnDraft | null {
  return isHumanTurn(game) ? startTurn(game, game.currentPlayer) : null;
}

/**
 * `initialGame` permet reprendre una partida desada: si no se'n passa cap,
 * se'n reparteix una de nova. `initialOwners` són els autors de les jugades que
 * ja hi ha a la taula, que es desen amb ella.
 */
export function useGame(
  initialSetup: GameSetup,
  initialGame?: GameState,
  initialOwners?: readonly (readonly [string, number])[],
  initialMisses?: readonly MissedChance[],
  /** El torn a mig fer de la partida represa (fitxes a mig col·locar). */
  initialDraft?: SavedDraft,
  /** La fitxa que el jugador acabava de robar, per tornar-la a marcar. */
  initialDrawnTileId?: string,
  /** La gravació desada amb la partida represa (Remigi TV). */
  initialRecording?: EncodedRecording,
): GameHandle {
  const setupRef = useRef(initialSetup);
  const [game, setGame] = useState<GameState>(() => initialGame ?? newGameState(initialSetup));
  /*
   * Una partida represa continua exactament on era: si el jugador havia
   * deixat fitxes a mig col·locar, hi tornen a ser (si el desat lliga amb la
   * partida; si no, el torn comença net).
   */
  const [draft, setDraft] = useState<TurnDraft | null>(
    () => (initialGame && initialDraft ? restoreDraft(game, initialDraft) : null) ?? draftFor(game),
  );
  /*
   * Els esborranys anteriors del torn, un per moviment: desfer pas a pas els
   * va traient d'aquí. Una partida represa comença sense història (desfer
   * llavors torna a l'inici del torn).
   */
  const [history, setHistory] = useState<TurnDraft[]>([]);
  /* La partida per a la qual es va fer l'esborrany: en represa, no s'ha de refer. */
  const draftGame = useRef(game);
  const [selectedTileId, setSelectedTileId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [highlighted, setHighlighted] = useState<ReadonlySet<string>>(new Set());
  const [drawnTileId, setDrawnTileId] = useState<string | null>(() =>
    initialDrawnTileId && game.players[0]?.rack.some((tile) => tile.id === initialDrawnTileId)
      ? initialDrawnTileId
      : null,
  );
  /*
   * D'una partida represa se'n saben els autors si es van desar; d'una de més
   * antiga, no, i llavors les jugades que ja hi havia es queden sense marc en
   * comptes de posar-n'hi un d'inventat.
   */
  const [tileOwners, setTileOwners] = useState<TileOwners>(() => new Map(initialOwners ?? []));
  const [misses, setMisses] = useState<MissedChance[]>(() => [...(initialMisses ?? [])]);

  /*
   * La gravació per a la Remigi TV: cada estat nou de la partida s'hi apunta
   * com a moviment (vegeu `tv/recording.ts`). Una partida represa continua la
   * gravació desada, si lliga; si no, es grava des d'on es reprèn. Viu en
   * referències perquè gravar no ha de provocar cap render.
   */
  const recordingRef = useRef<Recording | null>(null);
  const recordedRef = useRef<GameState | null>(null);
  if (recordingRef.current === null) {
    recordingRef.current = initialGame ? resumeRecording(initialRecording, game) : { start: game, moves: [] };
    recordedRef.current = game;
  }
  useEffect(() => {
    recordingRef.current = extendRecording(recordingRef.current, recordedRef.current, game);
    recordedRef.current = game;
  }, [game]);
  const recording = useCallback(() => recordingRef.current!, []);

  // Cada vegada que el motor avança, el torn comença de zero.
  useEffect(() => {
    if (draftGame.current === game) return;
    draftGame.current = game;
    setDraft(draftFor(game));
    setHistory([]);
    setSelectedTileId(null);
    setError(null);
  }, [game]);

  // Torn dels bots. El temporitzador es cancel·la si l'estat canvia abans
  // d'hora, i la comprovació dins de `setGame` evita jugar dos cops el mateix
  // torn (React executa els efectes dues vegades en mode estricte).
  useEffect(() => {
    if (game.status !== 'playing' || isHumanTurn(game)) return;
    const timer = setTimeout(() => {
      setGame((current) => {
        if (current.status !== 'playing' || isHumanTurn(current)) return current;
        const before = new Set(current.board.flat().map((tile) => tile.id));
        const mover = current.currentPlayer;
        const seed = setupRef.current.seed;
        const turnEngine = seed !== undefined ? createEngine({ seed: turnSeed(seed, current.turn) }) : engine;
        const decision = turnEngine.play(current, {
          playerIndex: mover,
          rating: setupRef.current.opponentRatings?.[mover - 1],
          rubberBanding: botsAdaptThisTurn(setupRef.current, current),
        });
        const next = applyMove(current, decision.move);
        setHighlighted(new Set(next.board.flat().map((t) => t.id).filter((id) => !before.has(id))));
        setTileOwners((owners) => updateOwners(owners, current.board, next.board, mover));
        return next;
      });
    }, BOT_DELAY_MS);
    return () => clearTimeout(timer);
  }, [game]);

  const selectTile = useCallback((tileId: string | null) => {
    setSelectedTileId(tileId);
    setError(null);
  }, []);

  const moveTileTo = useCallback(
    (tileId: string, destination: Destination) => {
      setSelectedTileId(null);
      setError(null);
      if (!draft) return;
      const next = moveTile(draft, tileId, destination);
      if (next === draft) return;
      setHistory((past) => [...past, draft]);
      setDraft(next);
    },
    [draft],
  );

  const placeSelected = useCallback(
    (destination: Destination) => {
      if (selectedTileId) moveTileTo(selectedTileId, destination);
    },
    [selectedTileId, moveTileTo],
  );

  const commit = useCallback(() => {
    if (!draft) return;
    try {
      const next = applyMove(game, toMove(draft));
      setTileOwners((owners) => updateOwners(owners, game.board, next.board, game.currentPlayer));
      setGame(next);
      setHighlighted(new Set());
      // La fitxa robada deixa de ser «la que acabes de robar» quan tornes a jugar.
      setDrawnTileId(null);
    } catch (caught) {
      setError(caught instanceof RulesError ? caught.message : String(caught));
    }
  }, [draft, game]);

  /**
   * Roba una fitxa (o passa, si el sac és buit) i tanca el torn.
   *
   * `discardDraft` només l'engega el final del temps. La resta del temps,
   * robar amb fitxes a mig col·locar les descartaria en silenci: la robada
   * s'aplica sobre l'estat del motor, que no ha vist l'esborrany, i el torn
   * següent totes les fitxes col·locades tornarien de cop al faristol amb la
   * robada — la sensació de «m'han donat quatre fitxes». Com a la taula de
   * debò: primer es desfà (o s'acaba) la jugada, i llavors es roba.
   */
  const drawTile = useCallback(
    (discardDraft: boolean) => {
      if (!discardDraft && draft && hasChanges(draft)) {
        setError(
          'Tens fitxes a mig col·locar: acaba la jugada o desfés els canvis abans de robar.',
        );
        return;
      }
      try {
        const player = game.currentPlayer;
        const before = new Set(game.players[player].rack.map((tile) => tile.id));
        const next = applyMove(game, { type: 'draw' });
        /*
         * Robar (o passar) havent-hi jugada que valgués la pena és deixar
         * escapar jeroglífics: se'n guarden els grups interrelacionats (sense
         * repetir el mateix grup torn rere torn, vegeu `addMiss`). Només compta
         * per a l'humà, que és l'únic que roba des d'aquí: els bots ja roben
         * expressament quan el seu nivell «no veu» la jugada.
         */
        if (game.players[player].kind === 'human') {
          const found = detectMissedChances(game, player);
          if (found.length > 0) {
            setMisses((current) => found.reduce((acc, miss) => addMiss(acc, miss), current));
          }
        }
        /*
         * Amb el sac buit, «robar» és passar torn: no hi ha cap fitxa nova, i
         * llavors el que toca és treure la marca de la de l'últim cop.
         */
        const drawn = next.players[player].rack.find((tile) => !before.has(tile.id));
        setDrawnTileId(drawn?.id ?? null);
        setGame(next);
        setHighlighted(new Set());
      } catch (caught) {
        setError(caught instanceof RulesError ? caught.message : String(caught));
      }
    },
    [game, draft],
  );

  const draw = useCallback(() => drawTile(false), [drawTile]);

  /*
   * S'ha acabat el temps. Primer provem exactament la taula que el jugador té
   * davant: si el motor l'accepta, el torn es confirma com si hagués premut
   * «Acabar jugada». Només si no hi ha canvis o la jugada no és legal es
   * recupera el comportament antic de desfer i robar/passsar.
   */
  const timeUp = useCallback((): 'committed' | 'drew' | 'passed' => {
    if (draft && hasChanges(draft)) {
      try {
        const next = applyMove(game, toMove(draft));
        setTileOwners((owners) => updateOwners(owners, game.board, next.board, game.currentPlayer));
        setGame(next);
        setHighlighted(new Set());
        setDrawnTileId(null);
        return 'committed';
      } catch {
        // La jugada visible no és legal: el temps exhaurit la desfà.
      }
    }

    const result = game.bag.length > 0 ? 'drew' : 'passed';
    drawTile(true);
    return result;
  }, [draft, game, drawTile]);

  const resetTurn = useCallback(() => {
    setDraft(draftFor(game));
    setHistory([]);
    setSelectedTileId(null);
    setError(null);
  }, [game]);

  const undoStep = useCallback(() => {
    const previous = history[history.length - 1];
    if (!previous) {
      resetTurn();
      return;
    }
    setDraft(previous);
    setHistory(history.slice(0, -1));
    setSelectedTileId(null);
    setError(null);
  }, [history, resetTurn]);

  const restart = useCallback((setup?: GameSetup) => {
    if (setup) setupRef.current = setup;
    setHighlighted(new Set());
    setDrawnTileId(null);
    setTileOwners(new Map());
    setMisses([]);
    setGame(newGameState(setupRef.current));
  }, []);

  return {
    game,
    draft,
    selectedTileId,
    error,
    highlighted,
    drawnTileId,
    tileOwners,
    misses,
    isHumanTurn: isHumanTurn(game),
    canCommit: draft !== null && hasChanges(draft),
    selectTile,
    placeSelected,
    moveTileTo,
    commit,
    draw,
    timeUp,
    undoStep,
    resetTurn,
    restart,
    recording,
  };
}
