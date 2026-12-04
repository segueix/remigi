import { applyMove, createEngine, finalScores, type GameState, type Meld, type Tile } from '@remigi/core';
import { Component, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { BoardView } from '../components/BoardView';
import { TileView, type TileMark } from '../components/TileView';
import { sortRack, type SortBy } from '../game/rackOrder';
import { holdUpdates } from '../pwa/updates';
import { botEmoji } from '../game/bots';
import { jinglePlayer, composeNew, pauseMusic, resumeMusic, stopMusic } from '../musica/musica';
import { safeStorage, useMusicPrefs } from '../musica/useMusicPrefs';
import {
  closingComments,
  introComments,
  newMemory,
  picker,
  spokenName,
  turnComments,
  type Comment,
  type TurnAnalysis,
  type TurnCommentary,
} from '../tv/commentary';
import {
  analyzeTurn,
  liveMove,
  LIVE_TURN_LIMIT,
  newLiveGame,
  playMarks,
  rackDuring,
  revealSteps,
  safeApply,
  turnTiming,
} from '../tv/director';
import { decodeMove, initialState, loadHistory, replayLog, type GameLog } from '../tv/gameLog';
import { createAnnouncer, readingMs, VOICE_PAIRS, type Accent, type VoiceSource } from '../tv/matxa';
import { aboutLog, parseTvPrefs, pauseAfterTurn, TV_PREFS_KEY, type TvPrefs } from '../tv/tvPrefs';

interface Props {
  onHome(): void;
}

type Source = { kind: 'directe' } | { kind: 'historial'; log: GameLog };

const MODE_NAMES: Record<string, string> = {
  lliure: 'Joc lliure',
  repte: 'Repte',
  lliga: 'Lliga',
  dia: 'Partida del dia',
  tv: 'Remigi TV',
};

function useTvPrefs(): [TvPrefs, (next: TvPrefs) => void] {
  const [prefs, setPrefs] = useState<TvPrefs>(() => {
    try {
      return parseTvPrefs(safeStorage()?.getItem(TV_PREFS_KEY) ?? null);
    } catch {
      return parseTvPrefs(null);
    }
  });
  const update = (next: TvPrefs) => {
    setPrefs(next);
    try {
      safeStorage()?.setItem(TV_PREFS_KEY, JSON.stringify(next));
    } catch {
      // Sense emmagatzematge, les preferències duren fins que es tanqui la TV.
    }
  };
  return [prefs, update];
}

/**
 * Remigi TV: la idea de la TV d'El Tauler (Stockfish TV i la Lliga de
 * llegendes) portada al rummy. Es mira una partida —en directe, de quatre
 * bots, o una de les teves de l'historial— amb dues veus de Matxa que la
 * comenten i música composta de fons. La veu femenina narra el que passa; la
 * masculina analitza les omissions i les jugades curtes amb el motor.
 */
export function TvScreen({ onHome }: Props) {
  const [prefs, setPrefs] = useTvPrefs();
  const [source, setSource] = useState<Source | null>(null);
  const [session, setSession] = useState(0);
  const history = useMemo(() => loadHistory(safeStorage()), [source]);

  function watch(next: Source) {
    setSource(next);
    setSession((n) => n + 1);
  }

  return (
    <section className="card pantalla-mode tv">
      <div className="franja-fitxes" aria-hidden="true" />
      <div className="row mode-cap">
        <h2>📺 Remigi TV</h2>
        <button type="button" className="secondary" onClick={source ? () => setSource(null) : onHome}>
          {source ? 'Torna a la graella' : 'Inici'}
        </button>
      </div>

      {source ? (
        <TvErrorBoundary key={session} onRestart={() => watch(source)}>
          <TvBroadcast
            source={source}
            prefs={prefs}
            onPrefs={setPrefs}
            onAgain={() => watch(source)}
            onLive={() => watch({ kind: 'directe' })}
          />
        </TvErrorBoundary>
      ) : (
        <>
          <p className="muted">
            Mira una partida comentada per dues veus de Matxa, amb música de fons. Ella explica la jugada; ell
            assenyala les omissions i les jugades que es podien fer millor (les verifica el motor de Remigi).
          </p>
          <div className="row tv-graella">
            <button type="button" onClick={() => watch({ kind: 'directe' })}>
              🔴 Partida en directe
            </button>
          </div>
          <TvSettings prefs={prefs} onPrefs={setPrefs} />
          <h3>Les teves partides</h3>
          {history.length === 0 ? (
            <p className="muted">
              Encara no n’hi ha cap: quan acabis una partida, la podràs tornar a veure aquí amb comentaris.
            </p>
          ) : (
            <ul className="tv-historial">
              {history.map((log) => (
                <HistoryItem key={`${log.seed}-${log.date}`} log={log} onWatch={() => watch({ kind: 'historial', log })} />
              ))}
            </ul>
          )}
        </>
      )}
    </section>
  );
}

/**
 * Si alguna cosa de la retransmissió peta en pintar-se, no s'ha d'endur tota
 * l'app (React desmunta l'arbre sencer i la pantalla es queda en blanc): es
 * queda la TV oberta amb un botó per tornar-hi.
 */
class TvErrorBoundary extends Component<{ children: ReactNode; onRestart(): void }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: unknown) {
    console.warn('Remigi TV:', error);
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="tv-emissio">
        <p>La retransmissió s’ha interromput per un error.</p>
        <button type="button" onClick={this.props.onRestart}>
          ↺ Torna-hi
        </button>
      </div>
    );
  }
}

function HistoryItem({ log, onWatch }: { log: GameLog; onWatch(): void }) {
  const winner = useMemo(() => {
    try {
      const states = replayLog(log);
      const last = states[states.length - 1];
      const name = last.players.find((player) => player.id === last.winnerId)?.name;
      return name ? spokenName(name) : null;
    } catch {
      return null;
    }
  }, [log]);
  const when = new Date(log.date);
  return (
    <li className="tv-historial-item">
      <span>
        <strong>{MODE_NAMES[log.mode] ?? log.mode}</strong>{' '}
        <span className="muted small">
          {Number.isNaN(when.getTime())
            ? ''
            : when.toLocaleString('ca', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
        </span>
        <br />
        <span className="small">{log.players.map((player) => spokenName(player.name)).join(' · ')}</span>
        {winner && <span className="small muted"> — guanya {winner}</span>}
      </span>
      <button type="button" className="secondary" onClick={onWatch}>
        ▶ Mira-la
      </button>
    </li>
  );
}

function TvSettings({ prefs, onPrefs }: { prefs: TvPrefs; onPrefs(next: TvPrefs): void }) {
  return (
    <div className="tv-config">
      <label>
        <input type="checkbox" checked={prefs.voices} onChange={(e) => onPrefs({ ...prefs, voices: e.target.checked })} />{' '}
        Veus
      </label>
      <label>
        <input type="checkbox" checked={prefs.music} onChange={(e) => onPrefs({ ...prefs, music: e.target.checked })} />{' '}
        Música
      </label>
      <label>
        <input
          type="checkbox"
          checked={prefs.speed === 2}
          onChange={(e) => onPrefs({ ...prefs, speed: e.target.checked ? 2 : 1 })}
        />{' '}
        Ràpid
      </label>
      <label>
        Accent{' '}
        <select value={prefs.accent} onChange={(e) => onPrefs({ ...prefs, accent: e.target.value as Accent })}>
          {(Object.keys(VOICE_PAIRS) as Accent[]).map((accent) => (
            <option key={accent} value={accent}>
              {VOICE_PAIRS[accent].label}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}

interface Line extends Comment {
  id: number;
}

interface Step {
  before: GameState;
  after: GameState;
  analysis: TurnAnalysis | null;
  commentary: TurnCommentary;
}

function sortedRack(rack: readonly Tile[], by: SortBy): Tile[] {
  const byId = new Map(rack.map((tile) => [tile.id, tile]));
  return sortRack(rack, by).map((id) => byId.get(id)!);
}

/** Que la pantalla no s'apagui mentre es mira (si el navegador ho permet). */
function keepScreenOn(): () => void {
  type Lock = { release(): Promise<void> };
  const nav = navigator as Navigator & { wakeLock?: { request(type: 'screen'): Promise<Lock> } };
  if (!nav.wakeLock) return () => undefined;
  let lock: Lock | null = null;
  let active = true;
  const acquire = () => {
    if (!active || document.visibilityState !== 'visible') return;
    nav.wakeLock!
      .request('screen')
      .then((granted) => {
        if (active) lock = granted;
        else void granted.release().catch(() => undefined);
      })
      .catch(() => undefined);
  };
  acquire();
  document.addEventListener('visibilitychange', acquire);
  return () => {
    active = false;
    document.removeEventListener('visibilitychange', acquire);
    void lock?.release().catch(() => undefined);
  };
}

const VOICE_NOTES: Record<VoiceSource, string> = {
  matxa: 'Veus neuronals Matxa (BSC · projecte Aina)',
  dispositiu: 'Matxa no respon: veu del dispositiu',
  cap: 'Sense veu disponible: comentaris al rètol',
};

function TvBroadcast({
  source,
  prefs,
  onPrefs,
  onAgain,
  onLive,
}: {
  source: Source;
  prefs: TvPrefs;
  onPrefs(next: TvPrefs): void;
  onAgain(): void;
  onLive(): void;
}) {
  const initial = useMemo(
    () => (source.kind === 'directe' ? newLiveGame() : initialState(source.log)),
    [source],
  );
  const [state, setState] = useState<GameState>(initial);
  /* El que es veu: la taula (pas a pas en les jugades) i el faristol del jugador del torn. */
  const [board, setBoard] = useState<Meld[]>(initial.board);
  const [boardMarks, setBoardMarks] = useState<ReadonlyMap<string, TileMark>>(new Map());
  const [highlighted, setHighlighted] = useState<ReadonlySet<string>>(new Set());
  const [shown, setShown] = useState<number>(initial.currentPlayer);
  const [rack, setRack] = useState<Tile[]>(() => initial.players[initial.currentPlayer]?.rack ?? []);
  const [rackSelected, setRackSelected] = useState<ReadonlySet<string>>(new Set());
  const [rackDrawn, setRackDrawn] = useState<string | null>(null);
  const [lines, setLines] = useState<Line[]>([]);
  const [speaking, setSpeaking] = useState<number | null>(null);
  const [caption, setCaption] = useState('Comença la retransmissió…');
  const [omissions, setOmissions] = useState<number[]>(() => initial.players.map(() => 0));
  const [paused, setPaused] = useState(false);
  const [voice, setVoice] = useState<VoiceSource | null>(null);
  const [done, setDone] = useState(false);
  const [failed, setFailed] = useState(false);
  const [musicPrefs] = useMusicPrefs();

  const pausedRef = useRef(paused);
  pausedRef.current = paused;
  const prefsRef = useRef(prefs);
  prefsRef.current = prefs;
  const announcer = useMemo(() => createAnnouncer(), []);

  /*
   * Mentre es mira la TV, una publicació nova no recarrega la pàgina (la
   * tancaria de cop): la recàrrega es fa en sortir. I la pantalla no s'apaga.
   */
  useEffect(() => holdUpdates(), []);
  useEffect(() => {
    if (done || paused) return;
    return keepScreenOn();
  }, [done, paused]);

  /* La retransmissió: un torn darrere l'altre, amb els comentaris de les dues veus. */
  useEffect(() => {
    let cancelled = false;
    let lineId = 0;
    const pick = picker();
    const analysisEngine = createEngine();
    const liveEngine = createEngine();
    const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
    const waitWhilePaused = async () => {
      while (pausedRef.current && !cancelled) await sleep(200);
    };
    /* Una espera que la pausa allarga: la imatge es queda quieta on és. */
    const hold = async (ms: number) => {
      await sleep(ms);
      await waitWhilePaused();
    };
    const request = (comment: Comment) => ({
      text: comment.text,
      accent: prefsRef.current.accent,
      speaker: comment.speaker,
      volume: 1,
    });
    const prefetch = (comments: readonly Comment[]) => {
      if (prefsRef.current.voices) comments.forEach((comment) => announcer.prefetch(request(comment)));
    };
    async function say(comment: Comment) {
      await waitWhilePaused();
      if (cancelled) return;
      const id = ++lineId;
      setLines((current) => [...current.slice(-5), { ...comment, id }]);
      setSpeaking(id);
      if (prefsRef.current.voices) setVoice(await announcer.speak(request(comment)));
      else await sleep(readingMs(comment.text) / prefsRef.current.speed);
      if (!cancelled) setSpeaking(null);
    }
    async function sayAll(comments: readonly Comment[]) {
      for (const comment of comments) {
        if (cancelled) return;
        await say(comment);
        await sleep(250);
      }
    }

    let memory = newMemory(initial.players.length);
    let index = 0;
    function makeStep(before: GameState): Step | null {
      if (before.status !== 'playing') return null;
      let after: GameState;
      if (source.kind === 'historial') {
        if (index >= source.log.moves.length) return null;
        try {
          after = applyMove(before, decodeMove(source.log.moves[index++]));
        } catch {
          return null;
        }
      } else {
        if (before.turn > LIVE_TURN_LIMIT) return null;
        try {
          after = safeApply(before, liveMove(liveEngine, before));
        } catch {
          after = safeApply(before, { type: 'draw' });
        }
      }
      const analysis = analyzeTurn(analysisEngine, before);
      let commentary: TurnCommentary;
      try {
        commentary = turnComments(before, after, analysis, memory, pick);
      } catch {
        // Un comentari que no surt no ha d'aturar la partida.
        commentary = { comments: [], caption: '', memory };
      }
      memory = commentary.memory;
      return { before, after, analysis, commentary };
    }

    /* Un torn a la pantalla: sense jugada, ràpid i entenedor; amb jugada, pas a pas. */
    async function showTurn(step: Step, prepareNext: () => void) {
      const t = turnTiming(prefsRef.current.speed);
      const { before, after, commentary, analysis } = step;
      const mover = before.currentPlayer;
      const name = spokenName(before.players[mover].name);
      const rackBefore = before.players[mover].rack;
      const played = rackBefore.length - after.players[mover].rack.length;
      const label = `Torn ${before.turn} · ${name}`;
      setState(before);
      setShown(mover);
      setBoard(before.board);
      setBoardMarks(new Map());
      setHighlighted(new Set());
      setRackDrawn(null);
      setRackSelected(new Set());

      if (played <= 0) {
        setCaption(`${label} ordena el faristol per números…`);
        setRack(sortedRack(rackBefore, 'numero'));
        await sleep(30);
        prepareNext();
        await hold(t.sortNumbers);
        if (cancelled) return;
        setCaption(`${label} ho mira per colors…`);
        setRack(sortedRack(rackBefore, 'color'));
        await hold(t.sortColors);
        if (cancelled) return;
        // Si hi havia jugada, es veuen les fitxes que podia baixar.
        const missed = new Set(analysis?.bestTileIds ?? []);
        if (commentary.comments.some((comment) => comment.kind === 'omissio')) {
          setRackSelected(new Set(rackBefore.filter((tile) => missed.has(tile.id)).map((tile) => tile.id)));
        }
        setState(after);
        setOmissions(commentary.memory.omissions);
        setCaption(`Torn ${before.turn} · ${commentary.caption || `${name} roba.`}`);
        const rackIds = new Set(rackBefore.map((tile) => tile.id));
        const drawn = after.players[mover].rack.find((tile) => !rackIds.has(tile.id));
        setRack(sortedRack(after.players[mover].rack, 'color'));
        setRackDrawn(drawn?.id ?? null);
        await sayAll(commentary.comments);
        await hold(t.drawn);
        return;
      }

      // Primer, quines fitxes surten del faristol.
      const sorted = sortedRack(rackBefore, 'color');
      const toPlay = new Set(after.board.flat().map((tile) => tile.id));
      setCaption(`${label} prepara la jugada…`);
      setRack(sorted);
      setRackSelected(new Set(sorted.filter((tile) => toPlay.has(tile.id)).map((tile) => tile.id)));
      await sleep(30);
      prepareNext();
      await hold(t.prepare);
      // Després, la taula canvia jugada a jugada.
      let previous = new Set(before.board.flat().map((tile) => tile.id));
      for (const stepBoard of revealSteps(before.board, after.board)) {
        if (cancelled) return;
        const ids = stepBoard.flat().map((tile) => tile.id);
        setBoard(stepBoard);
        setBoardMarks(playMarks(before, stepBoard));
        setHighlighted(new Set(ids.filter((id) => !previous.has(id))));
        setRack(rackDuring(sorted, stepBoard));
        previous = new Set(ids);
        await hold(t.reveal);
      }
      if (cancelled) return;
      setState(after);
      setBoard(after.board);
      setOmissions(commentary.memory.omissions);
      setCaption(`Torn ${before.turn} · ${commentary.caption}`);
      await Promise.all([sayAll(commentary.comments), hold(t.hold)]);
    }

    void (async () => {
      try {
        const voices = VOICE_PAIRS[prefsRef.current.accent];
        const intro = introComments(
          initial,
          { ella: voices.ella.intro, ell: voices.ell.intro },
          source.kind === 'directe'
            ? { kind: 'directe' }
            : { kind: 'historial', about: aboutLog(source.log.date, source.log.mode) },
          pick,
        );
        prefetch(intro);
        const introSpeech = sayAll(intro);
        await sleep(50);
        let step = makeStep(initial);
        if (step) prefetch(step.commentary.comments);
        await introSpeech;

        let last = initial;
        while (step && !cancelled) {
          await waitWhilePaused();
          if (cancelled) return;
          const current: Step = step;
          let upcoming: Step | null = null;
          await showTurn(current, () => {
            upcoming = makeStep(current.after);
            if (upcoming) prefetch(upcoming.commentary.comments);
          });
          if (cancelled) return;
          await hold(pauseAfterTurn(current.commentary.comments.length > 0, prefsRef.current.speed));
          last = current.after;
          step = upcoming;
        }
        if (cancelled) return;
        setState(last);
        setBoard(last.board);
        setBoardMarks(new Map());
        if (last.status === 'finished') {
          const closing = closingComments(last, memory, pick);
          setCaption('Final de la partida');
          prefetch(closing);
          await sayAll(closing);
        } else {
          await sayAll([{ speaker: 'ella', kind: 'final', text: 'Aquí s’acaba l’enregistrament d’aquesta partida.' }]);
        }
        if (!cancelled) setDone(true);
      } catch (error) {
        // La retransmissió no tanca mai la pantalla: s'atura i ofereix tornar-hi.
        console.warn('Remigi TV:', error);
        if (!cancelled) {
          setCaption('La retransmissió s’ha interromput.');
          setFailed(true);
          setDone(true);
        }
      }
    })();

    return () => {
      cancelled = true;
      announcer.stop();
    };
  }, [announcer, initial, source]);

  /* La música de fons, composta per a cada retransmissió (vegeu musica.ts). */
  const musicOn = prefs.music && !done;
  const musicVolume = Math.max(5, Math.round((musicPrefs.volume > 0 ? musicPrefs.volume : 60) * 0.35));
  useEffect(() => {
    if (!musicOn) {
      stopMusic(true);
      return;
    }
    let alive = true;
    void jinglePlayer()
      .then(({ R, player }) => {
        if (!alive) return;
        return player.play(composeNew(R, safeStorage(), Math.random, 64), { volume: musicVolume });
      })
      .catch(() => undefined);
    return () => {
      alive = false;
      stopMusic(true);
    };
  }, [musicOn, musicVolume]);

  useEffect(() => {
    if (!musicOn) return;
    if (paused) pauseMusic();
    else resumeMusic();
  }, [paused, musicOn]);

  /* Si es treu la veu a mitja frase, es talla. */
  useEffect(() => {
    if (!prefs.voices) announcer.stop();
  }, [prefs.voices, announcer]);

  const voices = VOICE_PAIRS[prefs.accent];
  const shownPlayer = state.players[shown];
  const scores = done && state.status === 'finished' ? finalScores(state) : null;

  return (
    <div className="tv-emissio">
      <ol className="tv-jugadors">
        {state.players.map((player, index) => (
          <li
            key={player.id}
            className={[
              'tv-jugador',
              index === state.currentPlayer && state.status === 'playing' ? 'te-torn' : '',
              player.id === state.winnerId ? 'guanyador' : '',
            ]
              .filter(Boolean)
              .join(' ')}
          >
            <span className="tv-avatar" aria-hidden="true">
              {player.kind === 'human' ? player.name.charAt(0).toUpperCase() : botEmoji(player.name)}
            </span>
            <span className="tv-jugador-nom">{spokenName(player.name)}</span>
            <span className="tv-jugador-dades small">
              {player.rack.length} fitxes{player.hasOpened ? ' · ✓' : ''}
              {omissions[index] > 0 ? ` · ⚠ ${omissions[index]}` : ''}
            </span>
          </li>
        ))}
      </ol>

      <p className="tv-retol" role="status">
        <span className="tv-directe">{source.kind === 'directe' ? '● DIRECTE' : '↺ REPETICIÓ'}</span> {caption}
        <span className="muted small"> · Sac: {state.bag.length}</span>
      </p>

      <BoardView board={board} highlighted={highlighted} marks={boardMarks} />

      {shownPlayer && (
        <div className="tv-faristol">
          <p className="small">
            Faristol de <strong>{spokenName(shownPlayer.name)}</strong> ({rack.length})
          </p>
          <div className="rack">
            {rack.map((tile) => (
              <TileView key={tile.id} tile={tile} selected={rackSelected.has(tile.id)} drawn={tile.id === rackDrawn} />
            ))}
          </div>
        </div>
      )}

      <ul className="tv-comentaris" aria-live="polite">
        {lines.map((line) => (
          <li key={line.id} className={['tv-comentari', `tv-${line.speaker}`, line.id === speaking ? 'parla' : ''].join(' ')}>
            <strong>{line.speaker === 'ella' ? voices.ella.name : voices.ell.name}:</strong> {line.text}
          </li>
        ))}
      </ul>

      {scores && (
        <ol className="tv-marcador">
          {[...scores]
            .sort((a, b) => b.points - a.points)
            .map((score) => (
              <li key={score.playerId}>
                {spokenName(score.name)}: <strong>{score.points > 0 ? `+${score.points}` : score.points}</strong>
              </li>
            ))}
        </ol>
      )}

      <div className="row tv-controls">
        {done ? (
          <>
            {failed && <p className="small">Alguna cosa ha fallat, però la TV continua oberta. Pots tornar-la a engegar.</p>}
            <button type="button" onClick={onAgain}>
              ↺ Torna-la a veure
            </button>
            <button type="button" className="secondary" onClick={onLive}>
              🔴 Una altra en directe
            </button>
          </>
        ) : (
          <button type="button" onClick={() => setPaused(!paused)} aria-pressed={paused}>
            {paused ? '▶ Continua' : '⏸ Pausa'}
          </button>
        )}
      </div>
      <TvSettings prefs={prefs} onPrefs={onPrefs} />
      {prefs.voices && voice && <p className="muted small">{VOICE_NOTES[voice]}</p>}
    </div>
  );
}
