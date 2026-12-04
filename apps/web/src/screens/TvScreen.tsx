import {
  createEngine,
  isNumberTile,
  type GameState,
  type Meld,
  type Move,
  type PlayerState,
  type RemigiEngine,
  type Tile,
} from '@remigi/core';
import { Component, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { holdUpdates } from '../pwa/updates';
import { displayName } from '../tv/describe';
import { BoardView } from '../components/BoardView';
import { TileView } from '../components/TileView';
import { botPersona } from '../game/bots';
import {
  FirstIcon,
  MusicIcon,
  PauseIcon,
  PlayIcon,
  StepBackIcon,
  StepForwardIcon,
  TrashIcon,
  VoiceIcon,
} from '../components/icons';
import { createPianoPlayer, type PianoPlayer } from '../tv/piano';
import { safeStorage, useMusicPrefs } from '../musica/useMusicPrefs';
import {
  addToArchive,
  loadArchive,
  recordingOf,
  removeFromArchive,
  type ArchivedGame,
  type TvOrigin,
} from '../tv/archive';
import { LEVEL_NAMES, liveMove, newLiveGame, revealSteps, step, turnTiming, type BroadcastStep } from '../tv/broadcast';
import { EMPTY_MEMORY, type CommentContext, type CommentMemory, type Line } from '../tv/commentary';
import type { Recording } from '../tv/recording';
import { createAnnouncer, type Announcer, type VoiceMode } from '../tv/veus';

/**
 * La Remigi TV: partides de Remigi retransmeses amb comentaris, com la Lliga
 * de llegendes TV d'El Tauler. Es poden mirar les partides gravades (les
 * teves, de l'historial) o una partida en directe entre bots. Com al pòquer
 * per la tele, l'espectador veu tots els faristols.
 *
 * Comenten l'Èlia i en Grau amb les veus Matxa (vegeu `tv/veus.ts`) i, a
 * sota, sona música composta per l'app.
 */

interface Props {
  onHome(): void;
  /** Una partida de l'arxiu per començar a mirar-la de seguida (des del final de partida o l'historial). */
  openId?: string | null;
}

const VOICE_KEY = 'remigi:tv-veu';

const ORIGIN_NAMES: Record<TvOrigin, string> = {
  lliure: 'Joc lliure',
  repte: 'Repte',
  lliga: 'Lliga',
  dia: 'Partida del dia',
  directe: 'TV en directe',
};

const SPEAKER_NAMES: Record<Line['speaker'], string> = { elia: 'Èlia', grau: 'Grau' };

function loadVoiceMode(): VoiceMode {
  try {
    const value = localStorage.getItem(VOICE_KEY);
    return value === 'cap' ? 'cap' : 'matxa';
  } catch {
    return 'matxa';
  }
}

type Source =
  | { kind: 'arxiu'; entry: ArchivedGame; recording: Recording }
  | { kind: 'directe'; players: number; id: number };

export function TvScreen({ onHome, openId = null }: Props) {
  const store = safeStorage();
  const [archive, setArchive] = useState<ArchivedGame[]>(() => loadArchive(store));
  const [source, setSource] = useState<Source | null>(() => {
    const entry = openId ? loadArchive(store).find((item) => item.id === openId) : undefined;
    const recording = entry ? recordingOf(entry) : null;
    return entry && recording ? { kind: 'arxiu', entry, recording } : null;
  });
  const [players, setPlayers] = useState(4);
  const [notice, setNotice] = useState('');

  if (source) {
    return (
      <TvErrorBoundary
        key={source.kind === 'arxiu' ? source.entry.id : `directe-${source.id}`}
        onExit={() => {
          setArchive(loadArchive(store));
          setSource(null);
        }}
      >
        <TvViewer
          source={source}
          onExit={() => {
            setArchive(loadArchive(store));
            setSource(null);
          }}
        />
      </TvErrorBoundary>
    );
  }

  function watch(entry: ArchivedGame) {
    const recording = recordingOf(entry);
    if (!recording) {
      setNotice('Aquesta gravació no es pot llegir. L’he treta de l’arxiu.');
      setArchive(removeFromArchive(store, entry.id));
      return;
    }
    setNotice('');
    setSource({ kind: 'arxiu', entry, recording });
  }

  return (
    <section className="card pantalla-mode tv-lobby">
      <div className="franja-fitxes" aria-hidden="true" />
      <div className="row mode-cap">
        <h2>
          <span aria-hidden="true">📺</span> Remigi TV
        </h2>
        <button type="button" className="secondary" onClick={onHome}>
          ← Inici
        </button>
      </div>
      <p className="muted">
        Partides retransmeses amb els comentaris de l’Èlia i en Grau, que expliquen com va la partida i
        quines jugades s’han deixat els jugadors. Com al pòquer per la tele, tu veus tots els faristols i
        ells només el seu.
      </p>

      <h3>En directe</h3>
      <p className="muted small">Una partida nova entre bots de nivells diferents, jugada davant teu.</p>
      <fieldset className="tria">
        <legend>Jugadors</legend>
        {[2, 3, 4].map((n) => (
          <button
            key={n}
            type="button"
            className={players === n ? '' : 'secondary'}
            aria-pressed={players === n}
            onClick={() => setPlayers(n)}
          >
            {n}
          </button>
        ))}
      </fieldset>
      <div className="row">
        <button type="button" className="amb-icona" onClick={() => setSource({ kind: 'directe', players, id: Date.now() })}>
          <PlayIcon />
          Mira una partida en directe
        </button>
      </div>

      <h3>De l’historial</h3>
      {notice && (
        <p className="small" role="status">
          {notice}
        </p>
      )}
      {archive.length === 0 ? (
        <p className="muted">
          Encara no hi ha cap partida gravada. A partir d’ara, cada partida que acabis es grava aquí per
          tornar-la a veure amb comentaris.
        </p>
      ) : (
        <ul className="tv-arxiu">
          {archive.map((entry) => (
            <li key={entry.id} className="tv-arxiu-partida">
              <span className="tv-arxiu-info">
                <strong>{entry.names.map(displayName).join(' · ')}</strong>
                <span className="muted small">
                  {ORIGIN_NAMES[entry.origin]} ·{' '}
                  {new Date(entry.at).toLocaleString('ca', {
                    day: 'numeric',
                    month: 'short',
                    hour: '2-digit',
                    minute: '2-digit',
                  })}{' '}
                  · {entry.turns} moviments
                  {entry.winner >= 0 && entry.names[entry.winner] ? ` · guanya ${displayName(entry.names[entry.winner])}` : ''}
                  {entry.accuracy !== undefined ? ` · la teva precisió: ${entry.accuracy}%` : ''}
                </span>
              </span>
              <span className="tv-arxiu-accions">
                <button type="button" className="amb-icona" onClick={() => watch(entry)}>
                  <PlayIcon />
                  Mira-la
                </button>
                <button
                  type="button"
                  className="secondary"
                  aria-label="Esborra aquesta gravació"
                  onClick={() => setArchive(removeFromArchive(store, entry.id))}
                >
                  <TrashIcon />
                </button>
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/* ---------- El reproductor ---------- */

/** Temps de lectura d'una frase quan no hi ha veu (o és de rutina). */
function readingMs(line: Line): number {
  return line.quiet ? 700 : 1200 + line.text.length * 45;
}

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** El faristol ordenat per número (i, a igual número, per color), amb els jokers al final. */
function sortedByNumber(rack: readonly Tile[]): Tile[] {
  return [...rack].sort((a, b) => {
    if (!isNumberTile(a)) return 1;
    if (!isNumberTile(b)) return -1;
    return a.value === b.value ? a.color.localeCompare(b.color) : a.value - b.value;
  });
}

/**
 * La fase visible del torn que ve (vegeu `turnTiming`): ordenar el faristol
 * quan no hi ha jugada, o preparar i revelar la jugada pas a pas.
 */
type Phase =
  | { kind: 'cap' }
  | { kind: 'ordena'; by: 'numero' | 'color'; missed: ReadonlySet<string> }
  | { kind: 'prepara'; ids: ReadonlySet<string> }
  | { kind: 'revela'; board: Meld[]; ids: ReadonlySet<string>; fresh: ReadonlySet<string>; step: number; of: number };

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

/**
 * Si alguna cosa de la retransmissió peta en pintar-se, no s'ha d'endur tota
 * l'app (React desmunta l'arbre sencer i la pantalla es queda en blanc, com si
 * la TV s'hagués tancat): es queda un avís amb la sortida.
 */
class TvErrorBoundary extends Component<{ children: ReactNode; onExit(): void }, { failed: boolean }> {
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
      <section className="card pantalla-mode tv-lobby">
        <p>La retransmissió s’ha interromput per un error.</p>
        <button type="button" onClick={this.props.onExit}>
          Torna a la Remigi TV
        </button>
      </section>
    );
  }
}

/** El faristol ordenat per color i número, perquè l'espectador el llegeixi d'un cop d'ull. */
function sortedRack(rack: readonly Tile[]): Tile[] {
  return [...rack].sort((a, b) => {
    if (!isNumberTile(a)) return 1;
    if (!isNumberTile(b)) return -1;
    return a.color === b.color ? a.value - b.value : a.color.localeCompare(b.color);
  });
}

/** Avatar i nom d'un jugador (bot amb el seu emoji, humà amb la inicial). */
function PlayerBadge({ player }: { player: PlayerState }) {
  const persona = player.kind === 'ai' ? botPersona(player.name) : null;
  return (
    <span
      className="tv-avatar"
      aria-hidden="true"
      style={persona ? { background: `linear-gradient(${persona.colors[0]}, ${persona.colors[1]})` } : undefined}
    >
      {persona ? persona.emoji : player.name.charAt(0).toUpperCase()}
    </span>
  );
}

function TvViewer({ source, onExit }: { source: Source; onExit(): void }) {
  const live = source.kind === 'directe';
  const store = safeStorage();
  const start = useMemo<GameState>(
    () => (source.kind === 'arxiu' ? source.recording.start : newLiveGame(source.players)),
    [source],
  );
  const engine = useRef<RemigiEngine>(createEngine());
  /* Si és una partida del jugador, la retransmissió és la seva (vegeu `CommentContext`). */
  const context = useMemo<CommentContext>(() => {
    if (source.kind !== 'arxiu') return {};
    const human = source.recording.start.players.find((player) => player.kind === 'human');
    return { origin: source.entry.origin, focusId: human?.id };
  }, [source]);
  /* Els passos calculats fins ara, i la memòria del comentarista després de cada un. */
  const steps = useRef<BroadcastStep[]>([]);
  const memories = useRef<CommentMemory[]>([EMPTY_MEMORY]);
  const [position, setPosition] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [speaking, setSpeaking] = useState<number | null>(null);
  const [phase, setPhase] = useState<Phase>({ kind: 'cap' });
  const [stopped, setStopped] = useState('');
  const [waitingVoice, setWaitingVoice] = useState(false);
  const [voice, setVoice] = useState<VoiceMode>(loadVoiceMode);
  const [musicPrefs, setMusicPrefs] = useMusicPrefs();
  const announcer = useRef<Announcer | null>(null);
  announcer.current ??= createAnnouncer(voice, undefined, { onWaiting: setWaitingVoice });
  const saved = useRef(false);

  const state = position === 0 ? start : steps.current[position - 1].after;
  const current = position === 0 ? null : steps.current[position - 1];
  const finished = state.status === 'finished';

  /** El moviment `index` (calculant-lo si encara no s'ha fet). Null si la partida ja s'ha acabat. */
  const ensureStep = useCallback(
    (index: number): BroadcastStep | null => {
      if (index < steps.current.length) return steps.current[index];
      const before = index === 0 ? start : steps.current[index - 1].after;
      if (before.status !== 'playing') return null;
      let move: Move | undefined;
      if (source.kind === 'arxiu') {
        move = source.recording.moves[index];
        if (!move) return null;
      } else {
        try {
          move = liveMove(before, engine.current);
        } catch {
          move = { type: 'draw' }; // Si el motor falla, el bot roba: la partida no s'atura.
        }
      }
      try {
        const result = step(before, move, index, memories.current[index], undefined, context);
        steps.current.push(result.step);
        memories.current.push(result.memory);
        return result.step;
      } catch {
        return null; // Una gravació malmesa: la reproducció s'atura aquí.
      }
    },
    [source, start, context],
  );

  /* La partida en directe, un cop acabada, també queda gravada a l'arxiu. */
  useEffect(() => {
    if (!live || !finished || saved.current) return;
    saved.current = true;
    addToArchive(store, { start, moves: steps.current.map((s) => s.move) }, 'directe', state.winnerId);
  }, [live, finished, start, state.winnerId, store]);

  /*
   * Mentre es mira la TV, una publicació nova de l'app no recarrega la pàgina
   * (la tancaria de cop): la recàrrega es fa en sortir. I, mentre es
   * reprodueix, la pantalla no s'apaga.
   */
  useEffect(() => holdUpdates(), []);
  useEffect(() => (playing ? keepScreenOn() : undefined), [playing]);

  /*
   * El bucle de la retransmissió. A cada posició: es diuen els comentaris del
   * moviment que hi ha portat i, després, es mostra el moviment següent:
   *  - sense jugada possible, ràpid però entenedor: el faristol s'ordena per
   *    números, després per colors, i canvia el torn;
   *  - amb jugada, lent: les fitxes que baixaran es marquen al faristol i la
   *    taula canvia jugada a jugada. La taula final es queda a la vista.
   */
  useEffect(() => {
    if (!playing) return;
    let cancelled = false;
    const shownAt = Date.now();
    const run = async () => {
      const lines = current?.comment.lines ?? [];
      const next = ensureStep(position);
      // Les frases del moviment següent es preparen mentre sonen aquestes.
      for (const line of next?.comment.lines ?? []) {
        if (!line.quiet) announcer.current?.prepare(line.text, line.speaker);
      }
      for (let i = 0; i < lines.length && !cancelled; i++) {
        const line = lines[i];
        setSpeaking(i);
        if (voice === 'cap' || line.quiet) await wait(readingMs(line));
        else await announcer.current?.speak(line.text, line.speaker);
        if (!cancelled) await wait(250);
      }
      if (cancelled) return;
      setSpeaking(null);
      if (current?.move.type === 'play') {
        const left = turnTiming('jugada').holdPlay - (Date.now() - shownAt);
        if (left > 0) await wait(left);
      }
      if (cancelled) return;
      if (!next) {
        setPlaying(false);
        return;
      }
      if (next.move.type === 'draw') {
        const timing = turnTiming(next.comment.error ? 'oblidada' : 'sense-jugada');
        setPhase({ kind: 'ordena', by: 'numero', missed: new Set() });
        await wait(timing.sortNumbers);
        if (cancelled) return;
        setPhase({ kind: 'ordena', by: 'color', missed: new Set(next.comment.error ? next.comment.missed : []) });
        await wait(timing.sortColors);
      } else {
        const timing = turnTiming('jugada');
        const onBoard = new Set(next.before.board.flat().map((tile) => tile.id));
        const ids = new Set(next.after.board.flat().map((tile) => tile.id).filter((id) => !onBoard.has(id)));
        setPhase({ kind: 'prepara', ids });
        await wait(timing.prepare);
        const boards = revealSteps(next.before.board, next.after.board);
        let previous = onBoard;
        for (let i = 0; i < boards.length; i++) {
          if (cancelled) return;
          const board = boards[i];
          const now = board.flat().map((tile) => tile.id);
          setPhase({ kind: 'revela', board, ids, fresh: new Set(now.filter((id) => !previous.has(id))), step: i + 1, of: boards.length });
          previous = new Set(now);
          await wait(timing.reveal);
        }
      }
      if (cancelled) return;
      setPhase({ kind: 'cap' });
      setPosition(position + 1);
    };
    run().catch((error: unknown) => {
      // La retransmissió no es tanca mai sola: s'atura i es pot continuar.
      console.warn('Remigi TV:', error);
      if (!cancelled) {
        setPhase({ kind: 'cap' });
        setPlaying(false);
        setStopped('La retransmissió s’ha aturat per un error. Prem ▶ per continuar.');
      }
    });
    return () => {
      cancelled = true;
      announcer.current?.cancel();
      setPhase({ kind: 'cap' });
    };
  }, [playing, position, current, ensureStep, voice, state]);

  /*
   * La música de fons: sempre una melodia relaxant de piano, composta de nou
   * per a cada retransmissió (vegeu `tv/piano.ts`), a volum baix perquè les
   * veus es sentin.
   */
  const piano = useRef<PianoPlayer | null>(null);
  useEffect(() => {
    piano.current ??= createPianoPlayer();
    const player = piano.current;
    if (!musicPrefs.on) {
      player.stop();
      return;
    }
    void player.play(Math.floor(Math.random() * 2 ** 31) + 1, Math.round(Math.max(10, musicPrefs.volume) * 0.35));
    return () => player.stop();
    // El volum no torna a compondre: només encendre o apagar.
  }, [musicPrefs.on]);

  useEffect(
    () => () => {
      announcer.current?.cancel();
      piano.current?.dispose();
      piano.current = null;
    },
    [],
  );

  function chooseVoice(mode: VoiceMode) {
    setVoice(mode);
    announcer.current?.setMode(mode);
    try {
      localStorage.setItem(VOICE_KEY, mode);
    } catch {
      // Sense emmagatzematge, la tria dura mentre duri la pantalla.
    }
  }

  function goTo(target: number) {
    setPlaying(false);
    setSpeaking(null);
    announcer.current?.cancel();
    const index = Math.max(0, target);
    // Endavant, es calcula fins on es demana (o fins al final de la partida).
    while (steps.current.length < index && ensureStep(steps.current.length)) {
      /* calculant */
    }
    setPosition(Math.min(index, steps.current.length));
  }

  const mover = current ? current.before.currentPlayer : -1;
  const missed = new Set(current?.comment.missed ?? []);
  const highlighted = useMemo(() => {
    if (!current) return new Set<string>();
    const old = new Set(current.before.board.flat().map((tile) => tile.id));
    return new Set(current.after.board.flat().map((tile) => tile.id).filter((id) => !old.has(id)));
  }, [current]);

  /* A l'ordinador, la meitat dels jugadors a l'esquerra de la taula i l'altra meitat a la dreta. */
  const half = Math.ceil(state.players.length / 2);
  const turnPlayer = finished ? null : state.players[state.currentPlayer];
  const turnIndex = finished ? -1 : state.currentPlayer;

  /* El faristol de qui juga, segons la fase: ordenat per números o per colors, i sense el que ja ha baixat. */
  const turnRack = (rack: readonly Tile[]): Tile[] => {
    if (phase.kind === 'ordena' && phase.by === 'numero') return sortedByNumber(rack);
    if (phase.kind === 'revela') {
      const onBoard = new Set(phase.board.flat().map((tile) => tile.id));
      return sortedRack(rack.filter((tile) => !onBoard.has(tile.id)));
    }
    return sortedRack(rack);
  };
  const turnSelected = (id: string) => (phase.kind === 'prepara' || phase.kind === 'revela') && phase.ids.has(id);
  const turnMissed = (id: string) => phase.kind === 'ordena' && phase.missed.has(id);
  const board = phase.kind === 'revela' ? phase.board : state.board;
  const boardHighlighted = phase.kind === 'revela' ? phase.fresh : highlighted;
  const boardMarks = useMemo(() => {
    if (phase.kind !== 'revela') return undefined;
    return new Map([...phase.ids].map((id) => [id, 'played' as const]));
  }, [phase]);
  const turnName = turnPlayer ? displayName(turnPlayer.name) : '';
  const status =
    phase.kind === 'ordena'
      ? phase.by === 'numero'
        ? `${turnName} ordena el faristol per números…`
        : phase.missed.size > 0
          ? `${turnName} ho mira per colors… i hi havia jugada!`
          : `${turnName} ho mira per colors… no hi ha cap jugada.`
      : phase.kind === 'prepara'
        ? `${turnName} prepara la jugada: ${phase.ids.size} ${phase.ids.size === 1 ? 'fitxa' : 'fitxes'}…`
        : phase.kind === 'revela'
          ? phase.of > 1
            ? `${turnName} baixa la jugada (${phase.step} de ${phase.of})`
            : `${turnName} baixa la jugada`
          : stopped || (current ? (current.comment.lines.find((line) => line.speaker === 'elia') ?? current.comment.lines[0])?.text ?? '' : '');

  const playerCard = (player: PlayerState, index: number) => {
    const classes = ['tv-jugador'];
    if (index === state.currentPlayer && !finished) classes.push('tv-torn');
    if (index === mover) classes.push('tv-acaba');
    if (finished && player.id === state.winnerId) classes.push('tv-guanyador');
    return (
      <div key={player.id} className={classes.join(' ')}>
        <div className="tv-jugador-cap">
          <PlayerBadge player={player} />
          <span className="tv-nom">
            <strong>{displayName(player.name)}</strong>
            <span className="muted small">
              {player.kind === 'human' ? 'humà' : LEVEL_NAMES[player.aiLevel as keyof typeof LEVEL_NAMES] ?? 'bot'}
              {' · '}
              {player.rack.length} {player.rack.length === 1 ? 'fitxa' : 'fitxes'}
              {!player.hasOpened && ' · sense sortir'}
            </span>
          </span>
          {finished && player.id === state.winnerId && (
            <span className="tv-copa" aria-label="Guanyador">
              🏆
            </span>
          )}
        </div>
        <div className="tv-faristol" aria-label={`Faristol de ${displayName(player.name)}`}>
          {(index === turnIndex ? turnRack(player.rack) : sortedRack(player.rack)).map((tile) => (
            <TileView
              key={tile.id}
              tile={tile}
              selected={index === turnIndex && turnSelected(tile.id)}
              mark={(index === mover && missed.has(tile.id)) || (index === turnIndex && turnMissed(tile.id)) ? 'played' : undefined}
            />
          ))}
        </div>
      </div>
    );
  };

  const lines = current?.comment.lines ?? [];

  return (
    <section className="tv" aria-label="Remigi TV">
      <header className="tv-cap">
        <span className={live ? 'tv-insignia tv-directe' : 'tv-insignia'}>{live ? '● EN DIRECTE' : 'REPETICIÓ'}</span>
        <strong className="tv-titol">Remigi TV</strong>
        <span className="tv-dades muted small">
          Moviment {position} · {state.bag.length} al sac
        </span>
        <button type="button" className="secondary" onClick={onExit}>
          Surt
        </button>
      </header>

      {status && (
        <p className="tv-estat" role="status">
          {status}
        </p>
      )}

      <div className="tv-escena">
        <div className="tv-costat tv-esquerra">{state.players.slice(0, half).map((p, i) => playerCard(p, i))}</div>
        <div className="tv-centre">
          <div className="tv-taula">
            <BoardView board={board} highlighted={boardHighlighted} marks={boardMarks} />
          </div>
          {/* Al mòbil, sota la taula, el faristol de qui juga ara (va canviant a cada torn). */}
          <div className="tv-torn-faristol" aria-live="polite">
            {turnPlayer ? (
              <>
                <div className="tv-torn-cap">
                  <PlayerBadge player={turnPlayer} />
                  <span>
                    Juga <strong>{turnName}</strong>
                    <span className="muted small">
                      {' '}
                      · {turnPlayer.rack.length} {turnPlayer.rack.length === 1 ? 'fitxa' : 'fitxes'}
                      {!turnPlayer.hasOpened && ' · sense sortir'}
                    </span>
                  </span>
                </div>
                <div className="tv-faristol tv-faristol-gran" aria-label={`Faristol de ${turnName}`}>
                  {turnRack(turnPlayer.rack).map((tile) => (
                    <TileView
                      key={tile.id}
                      tile={tile}
                      selected={turnSelected(tile.id)}
                      mark={turnMissed(tile.id) ? 'played' : undefined}
                    />
                  ))}
                </div>
              </>
            ) : (
              <p className="tv-torn-cap">
                🏆 Guanya <strong>{displayName(state.players.find((p) => p.id === state.winnerId)?.name ?? '')}</strong>
              </p>
            )}
          </div>
        </div>
        <div className="tv-costat tv-dreta">{state.players.slice(half).map((p, i) => playerCard(p, half + i))}</div>
      </div>

      <div className="tv-controls">
        <button type="button" className="secondary" onClick={() => goTo(0)} aria-label="Al començament" title="Al començament">
          <FirstIcon />
        </button>
        <button
          type="button"
          className="secondary"
          onClick={() => goTo(position - 1)}
          aria-label="Moviment anterior"
          title="Moviment anterior"
        >
          <StepBackIcon />
        </button>
        <button
          type="button"
          onClick={() => {
            setStopped('');
            setPlaying((value) => !value);
          }}
          className="tv-reprodueix"
          aria-label={playing ? 'Pausa' : 'Reprodueix'}
          title={playing ? 'Pausa' : 'Reprodueix'}
          disabled={finished && position === steps.current.length && !playing}
        >
          {playing ? <PauseIcon /> : <PlayIcon />}
        </button>
        <button
          type="button"
          className="secondary"
          onClick={() => goTo(position + 1)}
          aria-label="Moviment següent"
          title="Moviment següent"
        >
          <StepForwardIcon />
        </button>
        <button
          type="button"
          className="secondary"
          aria-pressed={voice === 'matxa'}
          aria-label="Veus"
          title={voice === 'matxa' ? 'Apaga les veus' : 'Engega les veus'}
          onClick={() => chooseVoice(voice === 'matxa' ? 'cap' : 'matxa')}
        >
          <VoiceIcon off={voice !== 'matxa'} />
        </button>
        <button
          type="button"
          className="secondary"
          aria-pressed={musicPrefs.on}
          aria-label="Música"
          title={musicPrefs.on ? 'Apaga la música' : 'Engega la música'}
          onClick={() => setMusicPrefs({ ...musicPrefs, on: !musicPrefs.on })}
        >
          <MusicIcon off={!musicPrefs.on} />
        </button>
        {waitingVoice && voice === 'matxa' && (
          <span className="muted small tv-espera" role="status">
            Esperant la veu de Matxa…
          </span>
        )}
      </div>

      {/* Els comentaris es fan de paraula; el text, només per a qui el vulgui, a sota de tot. */}
      <details className="tv-subtitols">
        <summary>Text dels comentaris</summary>
        <div className="tv-comentaris">
          {lines.length === 0 ? (
            <p className="muted small">La partida és a punt de començar…</p>
          ) : (
            lines.map((line, i) => (
              <p
                key={i}
                className={[
                  'tv-frase',
                  `tv-${line.speaker}`,
                  speaking === i ? 'tv-parla' : '',
                  line.quiet ? 'tv-rutina' : '',
                ]
                  .filter(Boolean)
                  .join(' ')}
              >
                <span className="tv-locutor">{SPEAKER_NAMES[line.speaker]}</span> {line.text}
              </p>
            ))
          )}
          {current?.comment.error && missed.size > 0 && (
            <p className="muted small tv-nota">Les fitxes marcades al faristol són les que es podien baixar.</p>
          )}
        </div>
        {voice === 'matxa' && (
          <p className="muted small tv-avis-veu">
            Les veus Matxa (BSC · projecte Aina) es generen en línia: el text dels comentaris s’envia al seu servidor.
          </p>
        )}
      </details>
    </section>
  );
}
