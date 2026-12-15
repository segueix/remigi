import { RulesError, applyMove, type Tile } from '@remigi/core';
import { useCallback, useEffect, useRef, useState } from 'react';
import { BoardView } from '../components/BoardView';
import { CheckIcon, EyeIcon, NextIcon, PencilIcon, QuizIcon, RedoIcon, UndoIcon } from '../components/icons';
import { ResultWindow } from '../components/ResultWindow';
import { RackSortButtons } from '../components/RackSortButtons';
import { TileView, type TileMark } from '../components/TileView';
import {
  meldKeysByTile,
  movedBoardTileIds,
  solutionTileIds,
  stateFromMiss,
  type MissedChance,
  type PuzzleOutcome,
} from '../game/missedChances';
import { sortRackTiles, type SortBy } from '../game/rackOrder';
import {
  findAutoMeldIndex,
  hasChanges,
  invalidMeldIndexes,
  moveTile,
  openingPoints,
  playedTileIds,
  startTurn,
  toMove,
  type Destination,
  type TurnDraft,
} from '../game/turnDraft';
import { useDoubleTap } from '../game/useDoubleTap';
import { useDragTile } from '../game/useDragTile';
import { starText } from '../tv/stars';

interface Props {
  misses: MissedChance[];
  playerName: string;
  /** Rètol del botó de sortir: on tornes depèn d'on vens (resum o partida). */
  closeLabel: string;
  onClose(): void;
  /**
   * Un jeroglífic de la Remigi TV: en lloc de la pantalla final, en acabar (o
   * en sortir) es diu com ha anat i la retransmissió continua.
   */
  onResult?(outcome: PuzzleOutcome, hints: number): void;
  /**
   * Jeroglífic amb estrelles (el de la Remigi TV): d'entrada no es marca cap
   * fitxa, només es diu quantes fitxes del faristol es poden col·locar. Es
   * poden demanar dues pistes: on van les fitxes (requadres buits) i quines
   * fitxes de la taula cal moure. Vegeu `tv/stars.ts`.
   */
  starMode?: boolean;
  /** Què va passar en aquell torn (per defecte, «al torn N vas robar»). */
  heading?: string;
  /** De qui és el faristol (per defecte, «El teu faristol»). */
  rackLabel?: string;
  /** Ordenació del faristol al repàs de jeroglífics des de la Remigi TV. */
  rackSorting?: boolean;
  /**
   * El «Ho veus?» de la Remigi TV: com amb estrelles (cap fitxa marcada, una
   * jugada curta només s'avisa), però amb un compte enrere de `seconds` i una
   * sola pista (requadres buits on van les fitxes). Si s'acaba el temps o es
   * demana la solució, `onResult` torna de seguida a la TV, que la fa animada.
   */
  challenge?: { seconds: number };
}

/** Com està cada oportunitat: buscant-la, comprovada, o ensenyada. */
type Phase = 'prova' | 'trobada' | 'ensenyada';

/**
 * Els jeroglífics: cada cop que vas robar havent-hi una jugada que valia la pena, la taula i el
 * faristol tornen a ser exactament com eren i la jugada és teva per trobar.
 * Les fitxes que calia moure van marcades i un comptador diu quantes queden;
 * es juga igual que la partida (tocar o arrossegar), amb desfer i refer pas a
 * pas. «Comprova» pregunta al motor de sempre i després corregeix contra la
 * millor jugada: marc verd les fitxes ben col·locades, vermell les que no.
 */
export function QuizScreen({
  misses,
  playerName,
  closeLabel,
  onClose,
  onResult,
  heading,
  rackLabel = 'El teu faristol',
  rackSorting = false,
  starMode = false,
  challenge,
}: Props) {
  /* Sense fitxes marcades d'entrada: els jeroglífics amb estrelles i el «Ho veus?». */
  const blind = starMode || challenge !== undefined;
  const maxHints = challenge ? 1 : 2;
  const [index, setIndex] = useState(0);
  const [phase, setPhase] = useState<Phase>('prova');
  /*
   * L'intent és una història de passos, no un sol estat: així desfer torna
   * enrere moviment a moviment i refer els recupera. Un moviment nou després
   * de desfer estronca el que hi havia per davant, com a tot arreu.
   */
  const [history, setHistory] = useState<TurnDraft[]>(() => [
    startTurn(stateFromMiss(misses[0], playerName), 0),
  ]);
  const [cursor, setCursor] = useState(0);
  const [rackSortBy, setRackSortBy] = useState<SortBy | null>(null);
  const [selectedTileId, setSelectedTileId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [found, setFound] = useState(0);
  const [shown, setShown] = useState(0);
  /* Cada oportunitat compta com a trobada un sol cop, corregeixis el que corregeixis. */
  const [scored, setScored] = useState(false);
  const [done, setDone] = useState(false);
  /* El gran símbol verd del mig de la pantalla, quan resols el jeroglífic. */
  const [celebrate, setCelebrate] = useState(false);
  /* Com va el jeroglífic que s'està fent (per a la Remigi TV). */
  const [outcome, setOutcome] = useState<PuzzleOutcome>('abandonat');
  /* Les pistes demanades (només amb estrelles): 0, 1 o 2. */
  const [hints, setHints] = useState(0);
  /*
   * Les estrelles d'un encert: el màxim sense pistes (3 al jeroglífic, 2 al
   * «Ho veus?»), una menys per pista (com a mínim 1).
   */
  const maxStars = challenge ? 2 : 3;
  const earnedStars = Math.max(1, maxStars - hints);
  /* Amb estrelles, una jugada vàlida però curta no es corregeix: només s'avisa. */
  const [notice, setNotice] = useState<string | null>(null);
  /*
   * El compte enrere del «Ho veus?»: segons que queden, calculats contra una
   * hora límit absoluta (si el navegador adorm la pestanya, el temps passa igual).
   */
  const [left, setLeft] = useState<number | null>(challenge?.seconds ?? null);
  const deadline = useRef(challenge ? Date.now() + challenge.seconds * 1000 : null);

  const resumeAfterStars = blind && onResult !== undefined;
  useEffect(() => {
    if (!celebrate) return;
    const timer = setTimeout(() => {
      setCelebrate(false);
      if (resumeAfterStars) onResult('resolt', hints);
    }, blind ? 2600 : 1500);
    return () => clearTimeout(timer);
  }, [celebrate, blind, resumeAfterStars, onResult, hints]);

  const miss = misses[Math.min(index, misses.length - 1)];
  const attempt = history[cursor];
  const solutionIds = solutionTileIds(miss);
  const trying = phase === 'prova' && !done;

  const ticking = left !== null && left > 0 && trying;
  useEffect(() => {
    if (!ticking || deadline.current === null) return;
    const until = deadline.current;
    const timer = setInterval(() => setLeft(Math.max(0, Math.ceil((until - Date.now()) / 1000))), 250);
    return () => clearInterval(timer);
  }, [ticking]);
  /* S'ha acabat el temps sense resoldre-ho: a la TV, que ensenya la solució. */
  const timeUp = useRef(false);
  useEffect(() => {
    if (left !== 0 || phase !== 'prova' || timeUp.current) return;
    timeUp.current = true;
    onResult?.('ensenyat', hints);
  }, [left, phase, onResult, hints]);

  const moveTileTo = useCallback(
    (tileId: string, destination: Destination) => {
      setHistory((current) => {
        const kept = current.slice(0, cursor + 1);
        return [...kept, moveTile(kept[kept.length - 1], tileId, destination)];
      });
      setCursor(cursor + 1);
      setSelectedTileId(null);
      setError(null);
      setNotice(null);
    },
    [cursor],
  );

  const placeSelected = useCallback(
    (destination: Destination) => {
      if (selectedTileId) moveTileTo(selectedTileId, destination);
    },
    [selectedTileId, moveTileTo],
  );

  /* El mateix gest que al joc: un toc tria la fitxa, el següent diu on va. */
  const tapTile = useCallback(
    (tileId: string, meldIndex: number | null) => {
      if (!trying) return;
      if (!selectedTileId) return setSelectedTileId(tileId);
      if (selectedTileId === tileId) return setSelectedTileId(null);
      placeSelected(meldIndex === null ? { kind: 'rack' } : { kind: 'meld', index: meldIndex });
    },
    [trying, selectedTileId, placeSelected],
  );

  /*
   * El doble toc, com a la partida: la fitxa va sola a la jugada on encaixa i,
   * si és del faristol i no encaixa enlloc, n'enceta una de nova. Les fitxes
   * de la taula només es reordenen si en aquell moment ja havies obert.
   */
  const { isDoubleTap, cancelTap } = useDoubleTap();
  const autoPlace = useCallback(
    (tileId: string, fromRack: boolean) => {
      const target = findAutoMeldIndex(attempt, tileId, { canRearrangeBoard: miss.hasOpened });
      if (target !== null) {
        moveTileTo(tileId, { kind: 'meld', index: target });
        return true;
      }
      if (fromRack) {
        moveTileTo(tileId, { kind: 'new' });
        return true;
      }
      return false;
    },
    [attempt, miss.hasOpened, moveTileTo],
  );

  const handlePointerTap = useCallback(
    (tileId: string) => {
      if (!trying) return;
      const fromRack = attempt.rack.some((tile) => tile.id === tileId);
      if (isDoubleTap(tileId, fromRack ? 'rack' : 'board') && autoPlace(tileId, fromRack)) return;
      if (fromRack) return tapTile(tileId, null);
      const meldIndex = attempt.board.findIndex((meld) => meld.some((tile) => tile.id === tileId));
      if (meldIndex >= 0) tapTile(tileId, meldIndex);
    },
    [trying, attempt, isDoubleTap, autoPlace, tapTile],
  );

  const drag = useDragTile(trying, moveTileTo, handlePointerTap, cancelTap);
  useEffect(cancelTap, [cancelTap, index, phase]);

  /*
   * Els clics que arriben aquí són els de teclat (els de punter els resol el
   * toc de dalt): seleccionar i col·locar sense gestos.
   */
  const handleTileClick = useCallback(
    (tileId: string, meldIndex: number | null) => {
      if (drag.consumeDragFlag()) return;
      tapTile(tileId, meldIndex);
    },
    [drag, tapTile],
  );

  const undo = useCallback(() => {
    setCursor((at) => Math.max(0, at - 1));
    setSelectedTileId(null);
    setError(null);
  }, []);

  const redo = useCallback(() => {
    setCursor((at) => Math.min(history.length - 1, at + 1));
    setSelectedTileId(null);
    setError(null);
  }, [history.length]);

  const check = useCallback(() => {
    try {
      // El motor de la partida és qui valida: cap regla duplicada aquí.
      applyMove(stateFromMiss(miss, playerName), toMove(attempt));
      // Resolt de debò (tantes fitxes com la millor jugada): el gran ✓ verd.
      const placed = playedTileIds(attempt).size;
      const complete = placed >= miss.tilesUsed;
      if (blind && !complete) {
        /*
         * Amb estrelles no es corregeix fitxa a fitxa (seria una pista de
         * franc): només es diu que és curta, i es continua buscant.
         */
        setOutcome((was) => (was === 'abandonat' ? 'curt' : was));
        setNotice(
          `Jugada vàlida, però curta: n’has col·locat ${placed} de ${miss.tilesUsed}. Continua buscant!`,
        );
        setError(null);
        setSelectedTileId(null);
        return;
      }
      setPhase('trobada');
      setCelebrate(complete);
      setOutcome((was) => (was === 'resolt' || complete ? 'resolt' : was === 'ensenyat' ? 'ensenyat' : 'curt'));
      if (!scored) {
        setFound((count) => count + 1);
        setScored(true);
      }
      setError(null);
      setSelectedTileId(null);
    } catch (caught) {
      setError(caught instanceof RulesError ? caught.message : String(caught));
    }
  }, [miss, playerName, attempt, scored, blind]);

  const reveal = useCallback(() => {
    // Al «Ho veus?», la solució la fa la TV, animada.
    if (challenge && onResult) {
      onResult('ensenyat', hints);
      return;
    }
    if (phase === 'prova') setShown((count) => count + 1);
    setOutcome((was) => (was === 'resolt' ? was : 'ensenyat'));
    setPhase('ensenyada');
    setCelebrate(false);
    setError(null);
    setSelectedTileId(null);
  }, [phase, challenge, onResult, hints]);

  /* Tornar de la correcció a l'intent, amb la història sencera intacta. */
  const amend = useCallback(() => {
    setPhase('prova');
    setError(null);
  }, []);

  const goTo = useCallback(
    (nextIndex: number) => {
      setIndex(nextIndex);
      setPhase('prova');
      setHistory([startTurn(stateFromMiss(misses[nextIndex], playerName), 0)]);
      setCursor(0);
      setScored(false);
      setOutcome('abandonat');
      setHints(0);
      setNotice(null);
      setCelebrate(false);
      setSelectedTileId(null);
      setError(null);
    },
    [misses, playerName],
  );

  const next = useCallback(() => {
    if (index + 1 < misses.length) goTo(index + 1);
    else if (onResult) onResult(outcome, hints);
    else setDone(true);
  }, [index, misses.length, goTo, onResult, outcome, hints]);

  /* Sortir: a la Remigi TV, el jeroglífic acaba com hagi quedat. */
  const close = useCallback(() => {
    if (onResult) onResult(outcome, hints);
    else onClose();
  }, [onResult, onClose, outcome, hints]);

  const askHint = useCallback(() => {
    setHints((count) => Math.min(count + 1, maxHints));
    setNotice(null);
  }, [maxHints]);

  const restartQuiz = useCallback(() => {
    setFound(0);
    setShown(0);
    setDone(false);
    goTo(0);
  }, [goTo]);

  if (done) {
    return (
      <ResultWindow
        section="tv"
        className="game-over quiz-final"
        tone={found === misses.length ? 'guanya' : 'neutre'}
        icon={<QuizIcon />}
        kicker="Remigi TV · Jeroglífics"
        title="Jeroglífics fets"
        subtitle={`${misses.length} ${misses.length === 1 ? 'jugada' : 'jugades'} per trobar`}
        figure={`${found}/${misses.length}`}
        unit="resolts"
        figureColor={found === misses.length ? 'blava' : 'negra'}
        headline={found === misses.length ? '🏅 Tots resolts!' : '🔍 Ja els has vist'}
        detail={
          <span className="quiz-resultat">
            N’has resolt <strong>{found}</strong> de <strong>{misses.length}</strong>
            {shown > 0 && <> ({shown} {shown === 1 ? 'ensenyat' : 'ensenyats'})</>}.
          </span>
        }
        extra={
          <span className="fr-detall">
            {found === misses.length
              ? 'La pròxima partida, baixa-les quan toqui!'
              : 'La pròxima vegada seran teus.'}
          </span>
        }
        actions={
          <>
            <button type="button" onClick={restartQuiz}>
              Torna-ho a provar
            </button>
            <button type="button" className="secondary" onClick={onClose}>
              {closeLabel}
            </button>
          </>
        }
      />
    );
  }

  const revealed = phase === 'ensenyada';
  const board = revealed ? miss.solution : attempt.board;
  const rackTiles = revealed
    ? miss.rack.filter((tile) => !solutionIds.has(tile.id))
    : attempt.rack;
  const rack = rackSortBy ? sortRackTiles(rackTiles, rackSortBy) : rackTiles;
  const canSortRack = (blind || rackSorting) && trying;
  const invalid = revealed ? new Set<number>() : invalidMeldIndexes(attempt);
  const highlighted = revealed
    ? solutionIds
    : phase === 'trobada'
      ? playedTileIds(attempt)
      : new Set<string>();

  /* Les fitxes marcades (la jugada a fer) que encara són al faristol. */
  const total = miss.tilesUsed;
  const rackIds = new Set(attempt.rack.map((tile) => tile.id));
  const remaining = [...solutionIds].filter((id) => rackIds.has(id)).length;
  const placedNow = playedTileIds(attempt).size;

  /*
   * La resposta és bona si baixa tantes fitxes com la millor jugada (o més),
   * encara que l'arranjament sigui un altre: partir una escala llarga en
   * dues, o fer-ho amb altres fitxes de la mà, val exactament igual. El motor
   * ja ha dit que és legal; aquí només es compara la mida.
   */
  const solved = phase === 'trobada' && placedNow >= total;

  /*
   * Els marcs. Mentre proves: turquesa a les fitxes que la jugada baixava
   * (siguin encara al faristol o ja col·locades); les de la taula no porten
   * res, que dins de la partida els marcs de taula volen dir altres coses.
   * Comprovada la jugada: tot verd si la resposta és bona; si es queda curta,
   * verd les que coincideixen amb la solució i vermell les que no, com a
   * pista. Ensenyada: els marcs d'origen (turquesa/daurat) de sempre.
   */
  const marks = new Map<string, TileMark>();
  const futureMoved = movedBoardTileIds(miss.board, miss.solution);
  let correctCount = 0;
  let wrongCount = 0;
  let matchesSolution = true;
  if (phase === 'prova') {
    if (blind) {
      // Cap fitxa marcada d'entrada; la segona pista diu quines de la taula cal moure.
      if (hints >= 2) for (const id of futureMoved) marks.set(id, 'moved');
    } else {
      for (const id of solutionIds) marks.set(id, 'played');
    }
  } else if (phase === 'trobada') {
    const attemptKeys = meldKeysByTile(attempt.board);
    const solutionKeys = meldKeysByTile(miss.solution);
    const graded = new Set([
      ...playedTileIds(attempt),
      ...movedBoardTileIds(miss.board, attempt.board),
    ]);
    for (const id of graded) {
      const same = attemptKeys.get(id) !== undefined && attemptKeys.get(id) === solutionKeys.get(id);
      if (!same) matchesSolution = false;
      const good = solved || same;
      marks.set(id, good ? 'correct' : 'wrong');
      if (good) correctCount++;
      else wrongCount++;
    }
    if (!solved) {
      for (const id of solutionIds) {
        if (rackIds.has(id)) marks.set(id, 'played');
      }
    }
  } else {
    for (const id of solutionIds) marks.set(id, 'played');
    for (const id of futureMoved) marks.set(id, 'moved');
  }
  const movedIds = revealed ? futureMoved : movedBoardTileIds(miss.board, attempt.board);

  /*
   * La pista no es pinta sota la taula (hi treia lloc a les fitxes): va a la
   * «i» del feltre, que s'obre en tocar-la. Abans de comprovar és informativa;
   * comprovada o ensenyada la jugada, verda. El compte de fitxes que queden,
   * que és el que es mira a cada moviment, va al capçal.
   */
  const pista = (
    phase === 'prova' && challenge ? (
        <>
          Amb aquest faristol es podien col·locar <strong>{total}</strong> fitxes. N’has col·locat{' '}
          <strong>{placedNow}</strong>.{' '}
          {hints === 0 ? (
            <>La pista mostra amb requadres buits on van les fitxes del faristol.</>
          ) : (
            <>Els requadres buits de la pista diuen on van les fitxes del faristol.</>
          )}
          {!miss.hasOpened && (
            <>
              {' '}
              Encara no havia obert: calen <strong>30 punts</strong> i en portes{' '}
              <strong>{openingPoints(attempt)}</strong>.
            </>
          )}
        </>
      ) : phase === 'prova' && starMode ? (
        <>
          Amb aquest faristol es poden col·locar <strong>{total}</strong> fitxes. N’has col·locat{' '}
          <strong>{placedNow}</strong>.{' '}
          {hints === 0 && <>Sense pistes, el jeroglífic val 3 estrelles.</>}
          {hints >= 1 && <>Els requadres buits de la pista diuen on van les fitxes del faristol.</>}
          {hints >= 2 &&
            (futureMoved.size > 0 ? (
              <>
                {' '}
                Les fitxes de la taula amb <strong>marc daurat</strong> s’han de moure.
              </>
            ) : (
              <> No cal moure cap fitxa de la taula.</>
            ))}
          {!miss.hasOpened && (
            <>
              {' '}
              Encara no havia obert: calen <strong>30 punts</strong> i en portes{' '}
              <strong>{openingPoints(attempt)}</strong>.
            </>
          )}
        </>
      ) : phase === 'prova' ? (
        <>
          La jugada d’aquí baixava <strong>{total}</strong>{' '}
          {total === 1 ? 'fitxa: és la' : 'fitxes: són les'} del marc turquesa
          {futureMoved.size > 0 && <> (i caldrà recol·locar fitxes de la taula)</>}.{' '}
          {remaining > 0 ? (
            <>
              Te’n queden <strong>{remaining}</strong> per col·locar.
            </>
          ) : (
            <>Totes col·locades: comprova la jugada.</>
          )}
          {!miss.hasOpened && (
            <>
              {' '}
              Encara no havies obert: calen <strong>30 punts</strong> i en portes{' '}
              <strong>{openingPoints(attempt)}</strong>.
            </>
          )}
        </>
      ) : phase === 'trobada' ? (
        solved ? (
          <>
            Perfecte!{' '}
            {placedNow > total ? (
              <>
                Has baixat <strong>{placedNow}</strong> fitxes: més i tot que la millor jugada
                que es va trobar.
              </>
            ) : matchesSolution && remaining === 0 ? (
              <>
                Les <strong>{correctCount}</strong> fitxes de la millor jugada, cadascuna al
                seu lloc.
              </>
            ) : (
              <>
                Has baixat <strong>{placedNow}</strong> fitxes — tantes com la millor jugada,
                per un altre camí igual de bo.
              </>
            )}
          </>
        ) : (
          <>
            Jugada vàlida: <strong>{correctCount}</strong>{' '}
            {correctCount === 1 ? 'fitxa ben col·locada' : 'fitxes ben col·locades'} (marc verd)
            {wrongCount > 0 && (
              <>
                , <strong>{wrongCount}</strong> en un altre lloc que la millor jugada (marc
                vermell)
              </>
            )}
            {remaining > 0 && (
              <>
                {' '}
                — i en quedaven <strong>{remaining}</strong> per baixar
              </>
            )}
            . Corregeix-la o mira la solució.
          </>
        )
      ) : (
        <>
          La jugada: es podien baixar les <strong>{solutionIds.size}</strong> fitxes de{' '}
          <strong>marc turquesa</strong>, del teu faristol
          {movedIds.size > 0 ? (
            <>
              , recol·locant les <strong>{movedIds.size}</strong> de{' '}
              <strong>marc daurat</strong> que ja eren a la taula.
            </>
          ) : (
            <>. La resta de la taula es quedava com estava.</>
          )}
        </>
      )
  );

  const lastOne = index + 1 >= misses.length;
  const finishLabel = onResult ? closeLabel : 'Acaba els jeroglífics';
  const draggedTile = drag.dragging
    ? findTile(attempt.board.flat(), attempt.rack, drag.dragging.tileId)
    : null;

  return (
    <section className="game quiz">
      <header className="game-top">
        <div className="quiz-cap">
          <span className="quiz-titol">
            <strong>{challenge ? 'Ho veus?' : 'Jeroglífic'}</strong>
            {(misses.length > 1 || !onResult) && (
              <>
                {' '}
                {index + 1} de {misses.length}
              </>
            )}
          </span>
          <span className="muted quiz-torn">
            {heading ?? `al torn ${miss.turn} vas robar`}
            {phase === 'prova' && starMode && (
              <span className="quiz-compte">
                {' '}·{' '}
                <strong>{total}</strong> fitxes per col·locar ·{' '}
                <span className="quiz-estrelles" aria-label={`Val ${3 - hints} ${3 - hints === 1 ? 'estrella' : 'estrelles'}`}>
                  {starText(3 - hints)}
                </span>
              </span>
            )}
            {phase === 'prova' && challenge && (
              <span className="quiz-compte">
                {' '}·{' '}
                <strong>{total}</strong> fitxes per col·locar ·{' '}
                <span className="quiz-estrelles" aria-label={`Val ${2 - hints} ${2 - hints === 1 ? 'estrella' : 'estrelles'}`}>
                  {starText(2 - hints, 2)}
                </span>
                {left !== null && (
                  <>
                    {' '}·{' '}
                    <span className={left <= 10 ? 'quiz-rellotge poc' : 'quiz-rellotge'} role="timer" aria-label={`Queden ${left} segons`}>
                      ⏱ {left} s
                    </span>
                  </>
                )}
              </span>
            )}
            {phase === 'prova' && !blind && (
              <span className="quiz-compte">
                {' '}·{' '}
                {remaining > 0 ? (
                  <>
                    queden <strong>{remaining}</strong> per col·locar
                  </>
                ) : (
                  <>totes col·locades</>
                )}
              </span>
            )}
          </span>
          <button type="button" className="link quiz-surt" onClick={close}>
            {onResult ? closeLabel : 'Surt dels jeroglífics'}
          </button>
        </div>
      </header>

      {blind && phase === 'prova' && hints >= 1 && <SlotsHint miss={miss} moved={hints >= 2 ? futureMoved : null} />}

      <BoardView
        board={board}
        invalidIndexes={invalid}
        selectedTileId={selectedTileId}
        draggingTileId={drag.dragging?.tileId ?? null}
        over={drag.dragging?.over ?? null}
        highlighted={highlighted}
        marks={marks}
        interactive={trying}
        norma={{ text: pista, be: phase !== 'prova', label: 'Veure la pista' }}
        onTileClick={handleTileClick}
        onTilePointerDown={drag.start}
        onMeldClick={(meldIndex) => placeSelected({ kind: 'meld', index: meldIndex })}
        onNewMeldClick={() => placeSelected({ kind: 'new' })}
      />

      <p className="error-slot" role="alert">
        {error && <span className="error">{error}</span>}
        {!error && notice && <span className="quiz-avis">{notice}</span>}
      </p>

      <section className="rack-area">
        <header className="rack-header">
          <div className="rack-tools">
            {canSortRack && (
              <>
                <span className="muted">Ordena:</span>
                <RackSortButtons onSort={setRackSortBy} />
              </>
            )}
            <span className="muted">
              {rackLabel} d’aquell moment · {rack.length}{' '}
              {rack.length === 1 ? 'fitxa' : 'fitxes'}
            </span>
          </div>
        </header>
        <div className={drag.dragging?.over?.kind === 'rack' ? 'rack over' : 'rack'} data-drop="rack">
          {rack.map((tile) => (
            <TileView
              key={tile.id}
              tile={tile}
              selected={tile.id === selectedTileId}
              dragging={tile.id === drag.dragging?.tileId}
              mark={marks.get(tile.id)}
              onClick={trying ? () => handleTileClick(tile.id, null) : undefined}
              onPointerDown={trying ? (event) => drag.start(event, tile.id) : undefined}
            />
          ))}
          {rack.length === 0 && <p className="muted">Cap fitxa per baixar.</p>}
        </div>
      </section>

      <div className="accions-costat">
        {canSortRack && (
          <div className="sort-mini" role="group" aria-label="Ordena les fitxes">
            <RackSortButtons onSort={setRackSortBy} compact />
          </div>
        )}
        <div className="row actions">
          {phase === 'prova' && (
            <>
              <button
                type="button"
                onClick={check}
                disabled={!hasChanges(attempt)}
                aria-label="Comprova la jugada"
                title="Comprova la jugada"
              >
                <CheckIcon />
                <span className="btn-text">Comprova la jugada</span>
              </button>
              <button
                type="button"
                className="secondary"
                onClick={undo}
                disabled={cursor === 0}
                aria-label="Desfés"
                title="Desfés"
              >
                <UndoIcon />
                <span className="btn-text">Desfés</span>
              </button>
              <button
                type="button"
                className="secondary"
                onClick={redo}
                disabled={cursor >= history.length - 1}
                aria-label="Refés"
                title="Refés"
              >
                <RedoIcon />
                <span className="btn-text">Refés</span>
              </button>
            </>
          )}
          {phase === 'trobada' && !solved && (
            <button
              type="button"
              className="secondary"
              onClick={amend}
              aria-label="Corregeix"
              title="Corregeix"
            >
              <PencilIcon />
              <span className="btn-text">Corregeix</span>
            </button>
          )}
          {challenge && phase === 'prova' && hints < maxHints && (
            <button
              type="button"
              className="secondary quiz-pista"
              onClick={askHint}
              aria-label="Pista: on van les fitxes (una estrella menys)"
              title="On van les fitxes (−1 ★)"
            >
              <span aria-hidden="true">💡</span>
              <span className="btn-text">Pista</span>
            </button>
          )}
          {starMode && phase === 'prova' && hints < 2 && (
            <button
              type="button"
              className="secondary quiz-pista"
              onClick={askHint}
              aria-label={hints === 0 ? 'Pista: on van les fitxes (una estrella menys)' : 'Pista: quines fitxes de la taula cal moure (una estrella menys)'}
              title={hints === 0 ? 'On van les fitxes (−1 ★)' : 'Quines fitxes cal moure (−1 ★)'}
            >
              <span aria-hidden="true">💡</span>
              <span className="btn-text">{hints === 0 ? 'Pista: on van' : 'Pista: què cal moure'}</span>
            </button>
          )}
          {(phase === 'prova' || (phase === 'trobada' && !solved)) && (
            <button
              type="button"
              className="secondary"
              onClick={reveal}
              aria-label="Mostra la solució"
              title="Mostra la solució"
            >
              <EyeIcon />
              <span className="btn-text">Mostra la solució</span>
            </button>
          )}
          {phase !== 'prova' && !(celebrate && resumeAfterStars) && (
            <button
              type="button"
              onClick={next}
              aria-label={lastOne ? finishLabel : 'Següent'}
              title={lastOne ? finishLabel : 'Següent'}
            >
              <NextIcon />
              <span className="btn-text">{lastOne ? finishLabel : 'Següent'}</span>
            </button>
          )}
        </div>
      </div>

      {/*
        * L'encert, al mig de la pantalla. Als de la TV (jeroglífic i «Ho
        * veus?»), les estrelles guanyades, que surten d'una en una; a la
        * resta, un gran ✓ verd. Quan s'acaben les estrelles, la TV continua.
        */}
      {celebrate && blind && (
        <div className="quiz-encert" aria-hidden="true">
          <div className="quiz-encert-estrelles">
            <div className="quiz-encert-fila">
              {Array.from({ length: maxStars }, (_, at) => (
                <span
                  key={at}
                  className={at < earnedStars ? 'quiz-encert-estrella plena' : 'quiz-encert-estrella'}
                  style={{ animationDelay: `${0.15 + at * 0.22}s` }}
                >
                  ★
                </span>
              ))}
            </div>
            <p>
              +{earnedStars} {earnedStars === 1 ? 'estrella' : 'estrelles'}
            </p>
          </div>
        </div>
      )}
      {celebrate && !blind && (
        <div className="quiz-encert" aria-hidden="true">
          <div className="quiz-encert-cercle">
            <CheckIcon />
          </div>
        </div>
      )}

      {/* Còpia que segueix el punter, com al joc. */}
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

/**
 * La primera pista dels jeroglífics amb estrelles: com queden les jugades que
 * canvien, amb un requadre buit a cada lloc on va una fitxa del faristol. Les
 * fitxes que ja eren a la taula s'hi veuen (amb marc daurat si cal moure-les i
 * ja s'ha demanat la segona pista). No es pot tocar: és només la silueta.
 */
function SlotsHint({ miss, moved }: { miss: MissedChance; moved: ReadonlySet<string> | null }) {
  const before = new Set(miss.board.flat().map((tile) => tile.id));
  const originalKeys = new Set(miss.board.map((meld) => meld.map((tile) => tile.id).sort().join('|')));
  const changed = miss.solution.filter((meld) => !originalKeys.has(meld.map((tile) => tile.id).sort().join('|')));
  return (
    <section className="quiz-silueta" aria-label="Pista: on van les fitxes del faristol">
      <p className="muted small">On van les fitxes: cada requadre buit és una fitxa del teu faristol.</p>
      <div className="quiz-silueta-jugades">
        {changed.map((meld) => (
          <div key={meld.map((tile) => tile.id).join('|')} className="quiz-silueta-jugada">
            {meld.map((tile) =>
              before.has(tile.id) ? (
                <TileView key={tile.id} tile={tile} mark={moved?.has(tile.id) ? 'moved' : undefined} />
              ) : (
                <span key={tile.id} className="tile quiz-buit" aria-label="Requadre buit: hi va una fitxa del faristol" />
              ),
            )}
          </div>
        ))}
      </div>
    </section>
  );
}

function findTile(board: Tile[], rack: Tile[], id: string): Tile | null {
  return board.find((t) => t.id === id) ?? rack.find((t) => t.id === id) ?? null;
}
